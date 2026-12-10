/**
 * Zero-Dependency Pure-JS Standard MIDI File (.mid) Parser.
 * Supports SMF Format 0 & Format 1, tempo maps (Meta 0x51), multi-track note extraction,
 * and automatic lead-melody track selection (ignoring channel 9 percussion when choosing melody).
 */

function readVarLen(view, state, endPos) {
  let value = 0;
  let byte = 0;
  let count = 0;
  do {
    if (state.pos >= endPos) {
      throw new Error('MIDI 文件损坏：可变长度数值（VLQ）在音轨末尾提前截断');
    }
    if (count >= 4) {
      throw new Error('MIDI 文件损坏：可变长度数值（VLQ）超过标准 4 字节上限');
    }
    byte = view.getUint8(state.pos++);
    value = ((value << 7) | (byte & 0x7f)) >>> 0;
    count += 1;
  } while (byte & 0x80);
  return value;
}

/**
 * Parse a Standard MIDI File ArrayBuffer into timed note events.
 * @param {ArrayBuffer} arrayBuffer
 * @returns {{ bpm: number, duration: number, tracks: Array<{ name: string, notes: Array }>, melodyHits: Array }}
 */
export function parseMidiArrayBuffer(arrayBuffer) {
  if (!arrayBuffer || arrayBuffer.byteLength < 14) {
    throw new Error('不是有效的 Standard MIDI (.mid) 文件（文件过短或已损坏）');
  }
  const view = new DataView(arrayBuffer);
  const state = { pos: 0 };

  const headerId = String.fromCharCode(
    view.getUint8(0), view.getUint8(1), view.getUint8(2), view.getUint8(3)
  );
  if (headerId !== 'MThd') {
    throw new Error('不是有效的 Standard MIDI (.mid) 文件');
  }
  const headerLen = view.getUint32(4);
  if (headerLen < 6 || 8 + headerLen > view.byteLength) {
    throw new Error('MIDI 文件头长度无效或文件已截断');
  }
  const trackCount = view.getUint16(10);
  const division = view.getUint16(12);
  if (division === 0) {
    throw new Error('MIDI 文件损坏：ticksPerBeat (division) 不能为 0');
  }
  if (division & 0x8000) {
    throw new Error('暂不支持 SMPTE 时间码 MIDI');
  }
  const ticksPerBeat = division;
  state.pos = 8 + headerLen;

  const tempoChanges = [{ tick: 0, usPerBeat: 500000 }]; // default 120 BPM
  const parsedTracks = [];

  for (let tr = 0; tr < trackCount && state.pos + 8 <= view.byteLength; tr++) {
    const chunkId = String.fromCharCode(
      view.getUint8(state.pos), view.getUint8(state.pos + 1),
      view.getUint8(state.pos + 2), view.getUint8(state.pos + 3)
    );
    const chunkLen = view.getUint32(state.pos + 4);
    state.pos += 8;
    const endPos = Math.min(view.byteLength, state.pos + chunkLen);

    if (chunkId !== 'MTrk') {
      state.pos = endPos;
      continue;
    }

    let absTick = 0;
    let runningStatus = 0;
    let trackName = `Track ${tr + 1}`;
    const openNotes = new Map();
    const notes = [];
    let drumCount = 0;

    while (state.pos < endPos) {
      const delta = readVarLen(view, state, endPos);
      absTick += delta;
      if (state.pos >= endPos) break;

      let status = view.getUint8(state.pos);
      if (status < 0x80) {
        if (!runningStatus) break;
        status = runningStatus;
      } else {
        state.pos++;
        if (status < 0xf0) runningStatus = status;
      }

      if (status === 0xff) {
        // Meta event
        if (state.pos >= endPos) break;
        const metaType = view.getUint8(state.pos++);
        const len = readVarLen(view, state, endPos);
        if (state.pos + len > endPos) {
          throw new Error('MIDI 文件损坏：Meta 事件长度超出音轨边界');
        }
        if (metaType === 0x51 && len === 3) {
          const us =
            (view.getUint8(state.pos) << 16) |
            (view.getUint8(state.pos + 1) << 8) |
            view.getUint8(state.pos + 2);
          if (us > 0) {
            tempoChanges.push({ tick: absTick, usPerBeat: us });
          }
        } else if (metaType === 0x03 && len > 0) {
          const bytes = new Uint8Array(arrayBuffer, state.pos, len);
          trackName = new TextDecoder('utf-8', { fatal: false }).decode(bytes).trim() || trackName;
        }
        state.pos += len;
      } else if (status === 0xf0 || status === 0xf7) {
        const len = readVarLen(view, state, endPos);
        if (state.pos + len > endPos) {
          throw new Error('MIDI 文件损坏：SysEx 事件长度超出音轨边界');
        }
        state.pos += len;
      } else {
        const type = status & 0xf0;
        const channel = status & 0x0f;
        if (type === 0x90 || type === 0x80) {
          if (state.pos + 2 > endPos) break;
          const note = view.getUint8(state.pos++);
          const vel = view.getUint8(state.pos++);
          const key = (channel << 7) | note;
          if (type === 0x90 && vel > 0) {
            if (channel === 9) drumCount++;
            openNotes.set(key, { tick: absTick, note, vel, channel });
          } else {
            const started = openNotes.get(key);
            if (started) {
              openNotes.delete(key);
              notes.push({
                tick: started.tick,
                durTicks: Math.max(20, absTick - started.tick),
                midi: started.note,
                vel: started.vel,
                channel: started.channel,
              });
            }
          }
        } else if (type === 0xa0 || type === 0xb0 || type === 0xe0) {
          state.pos = Math.min(endPos, state.pos + 2);
        } else if (type === 0xc0 || type === 0xd0) {
          state.pos = Math.min(endPos, state.pos + 1);
        } else {
          // Malformed / unsupported status byte: bail out of track instead of spinning
          break;
        }
      }
    }

    // Flush any dangling open notes
    for (const started of openNotes.values()) {
      notes.push({
        tick: started.tick,
        durTicks: ticksPerBeat / 2,
        midi: started.note,
        vel: started.vel,
        channel: started.channel,
      });
    }

    state.pos = endPos;
    if (notes.length > 0) {
      notes.sort((a, b) => a.tick - b.tick);
      parsedTracks.push({
        name: trackName,
        isDrum: drumCount > notes.length * 0.6,
        notes,
      });
    }
  }

  // Build tick -> seconds converter from sorted tempo map
  tempoChanges.sort((a, b) => a.tick - b.tick);
  const tempoMap = [];
  let accSec = 0;
  let lastTick = 0;
  let lastUs = 500000;
  for (const tc of tempoChanges) {
    accSec += ((tc.tick - lastTick) / ticksPerBeat) * (lastUs / 1_000_000);
    tempoMap.push({ tick: tc.tick, sec: accSec, usPerBeat: tc.usPerBeat });
    lastTick = tc.tick;
    lastUs = tc.usPerBeat;
  }

  function tickToSec(tick) {
    let entry = tempoMap[0];
    for (let i = 1; i < tempoMap.length; i++) {
      if (tempoMap[i].tick <= tick) entry = tempoMap[i];
      else break;
    }
    return entry.sec + ((tick - entry.tick) / ticksPerBeat) * (entry.usPerBeat / 1_000_000);
  }

  // Score tracks to pick the cleanest lead melody (non-drum, highest average pitch, monophonic-ish)
  const melodicTracks = parsedTracks.filter((t) => !t.isDrum);
  const chosenTrack = (melodicTracks.length > 0 ? melodicTracks : parsedTracks).reduce((best, cur) => {
    if (!best) return cur;
    const avgPitch = (tr) => tr.notes.reduce((s, n) => s + n.midi, 0) / tr.notes.length;
    const score = (tr) => avgPitch(tr) * 1.4 + Math.min(400, tr.notes.length) * 0.12;
    return score(cur) > score(best) ? cur : best;
  }, null);

  if (!chosenTrack) {
    throw new Error('MIDI 文件中未找到音符轨');
  }

  // Collapse simultaneous chord notes -> keep highest melody note per timestamp!
  const timed = [];
  for (const n of chosenTrack.notes) {
    const t = tickToSec(n.tick);
    const dur = Math.max(0.1, tickToSec(n.tick + n.durTicks) - t);
    if (timed.length > 0 && t - timed[timed.length - 1].time < 0.06) {
      // Chord: pick top melody pitch!
      if (n.midi > timed[timed.length - 1].midi) {
        timed[timed.length - 1] = { time: t, midi: n.midi, duration: dur, vel: n.vel };
      }
    } else {
      timed.push({ time: t, midi: n.midi, duration: dur, vel: n.vel });
    }
  }

  const midis = timed.map((x) => x.midi);
  const minMidi = Math.min(...midis);
  const maxMidi = Math.max(...midis);
  const span = Math.max(8, maxMidi - minMidi);

  const melodyHits = timed.map((n, idx) => ({
    time: Number(n.time.toFixed(4)),
    midi: n.midi,
    duration: Number(n.duration.toFixed(3)),
    pitchNorm: Number(Math.max(0, Math.min(1, (n.midi - minMidi) / span)).toFixed(3)),
    strength: Number(Math.max(0.35, Math.min(1, n.vel / 115)).toFixed(3)),
    source: 'midi',
    isStrong: n.vel > 92 || idx === 0 || (n.time - timed[idx - 1].time > 0.65),
  }));

  const firstBpm = Math.round((60_000_000 / (tempoMap[0]?.usPerBeat || 500000)) * 10) / 10;
  const maxDur = melodyHits.length > 0 ? melodyHits[melodyHits.length - 1].time + 1.5 : 10;

  return {
    bpm: firstBpm,
    duration: maxDur,
    trackName: chosenTrack.name,
    melodyHits,
  };
}
