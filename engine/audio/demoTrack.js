/**
 * Built-in "Summer Breeze" Original Copyright-Free Demo Track Synthesizer (`demoTrack.js`).
 * Synthesizes a 52-second stereo AudioBuffer offline using Web Audio API:
 * - Warm acoustic plucked guitar intro (rolls down the curved musical-staff bridge)
 * - Gentle kalimba / music-box summer verse melody (xylophone bars)
 * - Crisp acoustic drums & bright marimba groove (drum pads)
 * - Rainy evening chord chorus with shimmer bells (clouds & umbrellas)
 * - Golden meadow & floral finale (yellow flowers & hearts)
 *
 * Users can replace this immediately by dragging & dropping ANY local MP3/WAV/M4A/MIDI file!
 */

export const DEFAULT_DEMO_TITLE = 'Summer Breeze';
export const DEFAULT_DEMO_ARTIST = 'Marble Studio Original Demo';

export const DEFAULT_DEMO_LRC = `[00:05.20] 盛夏微风 拂过窗台屋檐
[00:10.40] 蝉鸣轻落 像翻开旧日手账
[00:15.80] 午后阳光 洒满青色巷口
[00:20.60] 吉他弦音 敲醒整片温柔晴空
[00:25.80] 忽然云起 落雨滴答敲打伞面
[00:31.20] 细雨成诗 思念溢出纸页之间
[00:36.60] 乌云散去 微风卷起远方麦浪
[00:41.80] 满地小黄花 陪着夏日晃到晚霞
[00:46.80] 把这一段旋律 折进温柔的夏天`;

function midiToFreq(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

/**
 * Warm plucked acoustic guitar / kalimba voice.
 */
function schedulePluck(ctx, dest, time, midi, duration, velocity = 0.25, brightness = 2400) {
  const freq = midiToFreq(midi);
  const osc1 = ctx.createOscillator();
  const osc2 = ctx.createOscillator();
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();

  osc1.type = 'triangle';
  osc2.type = 'sine';
  osc1.frequency.setValueAtTime(freq, time);
  osc2.frequency.setValueAtTime(freq * 2, time);

  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(Math.min(7200, brightness + freq * 1.8), time);
  filter.frequency.exponentialRampToValueAtTime(Math.max(320, freq * 1.4), time + duration);

  gain.gain.setValueAtTime(0.0001, time);
  gain.gain.linearRampToValueAtTime(velocity, time + 0.009);
  gain.gain.exponentialRampToValueAtTime(0.0008, time + duration);

  const overtoneGain = ctx.createGain();
  overtoneGain.gain.setValueAtTime(0.26, time);

  osc1.connect(filter);
  osc2.connect(overtoneGain);
  overtoneGain.connect(filter);
  filter.connect(gain);
  gain.connect(dest);

  osc1.start(time);
  osc2.start(time);
  osc1.stop(time + duration + 0.03);
  osc2.stop(time + duration + 0.03);
}

/**
 * Music-box / celesta bell lead voice (crisp marble-hit feel).
 */
function scheduleBell(ctx, dest, time, midi, duration, velocity = 0.24) {
  const freq = midiToFreq(midi);
  const osc = ctx.createOscillator();
  const harmonic = ctx.createOscillator();
  const hGain = ctx.createGain();
  const env = ctx.createGain();

  osc.type = 'sine';
  harmonic.type = 'triangle';
  osc.frequency.setValueAtTime(freq, time);
  harmonic.frequency.setValueAtTime(freq * 3, time);

  hGain.gain.setValueAtTime(0.14, time);
  hGain.gain.exponentialRampToValueAtTime(0.001, time + Math.min(0.28, duration));

  env.gain.setValueAtTime(0.0001, time);
  env.gain.linearRampToValueAtTime(velocity, time + 0.005);
  env.gain.exponentialRampToValueAtTime(0.0008, time + duration);

  osc.connect(env);
  harmonic.connect(hGain);
  hGain.connect(env);
  env.connect(dest);

  osc.start(time);
  harmonic.start(time);
  osc.stop(time + duration + 0.04);
  harmonic.stop(time + duration + 0.04);
}

/**
 * Soft warm pad chord for emotional depth.
 */
function schedulePadChord(ctx, dest, time, midis, duration, velocity = 0.055) {
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(1150, time);

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, time);
  env.gain.linearRampToValueAtTime(velocity, time + 0.35);
  env.gain.setValueAtTime(velocity * 0.85, Math.max(time + 0.4, time + duration - 0.5));
  env.gain.exponentialRampToValueAtTime(0.0008, time + duration);

  filter.connect(env);
  env.connect(dest);

  for (const m of midis) {
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(midiToFreq(m), time);
    osc.connect(filter);
    osc.start(time);
    osc.stop(time + duration + 0.05);
  }
}

/**
 * Soft acoustic kick drum.
 */
function scheduleKick(ctx, dest, time, velocity = 0.36) {
  const osc = ctx.createOscillator();
  const env = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(135, time);
  osc.frequency.exponentialRampToValueAtTime(44, time + 0.14);

  env.gain.setValueAtTime(velocity, time);
  env.gain.exponentialRampToValueAtTime(0.001, time + 0.22);

  osc.connect(env);
  env.connect(dest);
  osc.start(time);
  osc.stop(time + 0.24);
}

/**
 * Soft brush snare / rim click.
 */
function scheduleSnare(ctx, dest, noiseBuf, time, velocity = 0.14) {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(2200, time);
  filter.Q.setValueAtTime(1.1, time);

  const env = ctx.createGain();
  env.gain.setValueAtTime(velocity, time);
  env.gain.exponentialRampToValueAtTime(0.001, time + 0.12);

  src.connect(filter);
  filter.connect(env);
  env.connect(dest);
  src.start(time);
  src.stop(time + 0.13);
}

/**
 * Subtle warm stereo delay/reverb bus.
 */
function createWarmBus(ctx) {
  const master = ctx.createGain();
  master.gain.value = 0.88;

  const delayL = ctx.createDelay(0.5);
  const delayR = ctx.createDelay(0.5);
  delayL.delayTime.value = 0.21;
  delayR.delayTime.value = 0.31;

  const fbL = ctx.createGain();
  const fbR = ctx.createGain();
  fbL.gain.value = 0.22;
  fbR.gain.value = 0.2;

  const damp = ctx.createBiquadFilter();
  damp.type = 'lowpass';
  damp.frequency.value = 2600;

  const wet = ctx.createGain();
  wet.gain.value = 0.26;

  const merger = ctx.createChannelMerger(2);

  master.connect(ctx.destination);
  master.connect(damp);
  damp.connect(delayL);
  damp.connect(delayR);
  delayL.connect(fbL);
  fbL.connect(delayR);
  delayR.connect(fbR);
  fbR.connect(delayL);
  delayL.connect(merger, 0, 0);
  delayR.connect(merger, 0, 1);
  merger.connect(wet);
  wet.connect(ctx.destination);

  return master;
}

/**
 * Generate the built-in 52-second summer nostalgic demo track.
 * Returns { audioBuffer, duration, bpmEstimate, hits }
 */
export async function generateDemoTrack() {
  const sampleRate = 44100;
  const bpm = 96;
  const beat = 60 / bpm; // 0.625s per quarter note
  const totalBeats = 82; // ~51.25s
  const duration = totalBeats * beat + 1.5;

  const ctx = new OfflineAudioContext(2, Math.ceil(sampleRate * duration), sampleRate);
  const master = createWarmBus(ctx);

  // Noise buffer for gentle brush percussion
  const noiseBuf = ctx.createBuffer(1, sampleRate * 0.25, sampleRate);
  const nd = noiseBuf.getChannelData(0);
  for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;

  // Classic warm Pop-Ballad progression in C major / G major nostalgic feel (I - V - vi - iii - IV - I - ii - V)
  const chords = [
    { root: 48, notes: [60, 64, 67, 71] }, // Cmaj7
    { root: 43, notes: [59, 62, 67, 71] }, // G/B
    { root: 45, notes: [57, 60, 64, 69] }, // Am7
    { root: 40, notes: [55, 59, 64, 67] }, // Em7
    { root: 41, notes: [57, 60, 65, 69] }, // Fmaj7
    { root: 48, notes: [55, 60, 64, 67] }, // C/G
    { root: 50, notes: [57, 62, 65, 69] }, // Dm7
    { root: 43, notes: [55, 59, 62, 67] }, // G7sus
  ];

  // Expressive original summer pentatonic melody phrases (in beats relative to bar start)
  // Section 0 (beats 0..6): Guitar intro while marble rolls along the curved musical-staff bridge
  const introNotes = [
    [0.0, 60], [0.5, 64], [1.0, 67], [1.5, 72],
    [2.0, 71], [2.5, 67], [3.0, 64], [3.5, 67],
    [4.0, 69], [4.5, 64], [5.0, 67], [5.5, 72],
  ];
  for (const [b, m] of introNotes) {
    schedulePluck(ctx, master, 0.25 + b * beat, m, 1.35, 0.21, 2100);
  }
  schedulePadChord(ctx, master, 0.25, [48, 60, 64, 67], 3.8, 0.045);

  const hits = [];

  // Musical motif patterns per 4-beat bar [offsetInBeats, midi, durBeats, strong]
  const barMotifs = [
    // Verse A (beats 6..22): Xylophone bright nostalgia
    [[0, 76, 0.9, true], [1.0, 74, 0.6, false], [1.5, 72, 0.7, false], [2.25, 74, 0.7, true], [3.0, 76, 1.0, false]],
    [[0, 79, 1.0, true], [1.0, 76, 0.6, false], [1.5, 74, 0.8, false], [2.5, 72, 0.8, true], [3.25, 74, 0.7, false]],
    [[0, 72, 0.8, true], [0.75, 74, 0.6, false], [1.5, 76, 0.9, true], [2.5, 79, 0.8, false], [3.25, 76, 0.7, false]],
    [[0, 74, 1.0, true], [1.0, 72, 0.7, false], [1.75, 69, 0.8, false], [2.75, 67, 1.1, true]],

    // Pre-chorus / Drum Pad groove (beats 22..38): Rhythmic bouncy dance
    [[0, 76, 0.5, true], [0.5, 76, 0.45, false], [1.0, 79, 0.5, true], [1.5, 76, 0.45, false], [2.0, 74, 0.5, true], [2.5, 76, 0.45, false], [3.0, 79, 0.8, true]],
    [[0, 81, 0.6, true], [0.75, 79, 0.5, false], [1.5, 76, 0.6, true], [2.0, 74, 0.5, false], [2.5, 72, 0.5, false], [3.0, 74, 0.9, true]],
    [[0, 72, 0.5, true], [0.5, 74, 0.45, false], [1.0, 76, 0.55, true], [1.5, 79, 0.45, false], [2.0, 81, 0.6, true], [2.75, 79, 0.5, false], [3.25, 76, 0.6, false]],
    [[0, 79, 0.8, true], [1.0, 76, 0.6, false], [1.75, 74, 0.5, false], [2.25, 76, 0.6, true], [3.0, 79, 0.9, true]],

    // Rainy Chorus (beats 38..62): Clouds & Umbrellas soaring lyrical hooks
    [[0, 84, 1.0, true], [1.0, 83, 0.6, false], [1.5, 79, 0.8, true], [2.5, 76, 0.7, false], [3.25, 79, 0.7, false]],
    [[0, 81, 0.9, true], [1.0, 79, 0.6, false], [1.5, 76, 0.7, false], [2.25, 74, 0.8, true], [3.0, 76, 0.9, false]],
    [[0, 79, 0.8, true], [0.75, 81, 0.6, false], [1.5, 84, 0.9, true], [2.5, 83, 0.7, false], [3.25, 79, 0.7, false]],
    [[0, 81, 0.9, true], [1.0, 79, 0.6, false], [1.75, 76, 0.7, true], [2.5, 74, 0.6, false], [3.25, 72, 0.7, false]],
    [[0, 76, 0.7, true], [0.75, 79, 0.6, false], [1.5, 81, 0.8, true], [2.25, 79, 0.6, false], [3.0, 84, 1.0, true]],
    [[0, 83, 0.8, true], [1.0, 79, 0.7, false], [1.75, 76, 0.7, false], [2.5, 74, 1.2, true]],

    // Golden Floral Outro (beats 62..82): Warm flowers & floating hearts
    [[0, 76, 0.8, true], [0.75, 79, 0.55, false], [1.5, 84, 0.9, true], [2.5, 81, 0.7, false], [3.25, 79, 0.7, false]],
    [[0, 76, 0.7, true], [0.75, 74, 0.55, false], [1.5, 72, 0.8, true], [2.25, 74, 0.6, false], [3.0, 76, 0.9, false]],
    [[0, 79, 0.8, true], [0.75, 76, 0.6, false], [1.5, 74, 0.8, true], [2.5, 72, 0.7, false], [3.25, 74, 0.7, false]],
    [[0, 76, 0.9, true], [1.0, 74, 0.6, false], [1.75, 72, 0.9, true], [2.75, 79, 1.1, true]],
    [[0, 72, 2.2, true]],
  ];

  const baseStartBeat = 6.0;
  for (let bar = 0; bar < barMotifs.length; bar++) {
    const barStart = 0.25 + (baseStartBeat + bar * 4) * beat;
    const chord = chords[bar % chords.length];
    const isDrumSection = bar >= 4 && bar < 16;
    const isChorus = bar >= 8 && bar < 14;
    const isOutro = bar >= 14;

    // Warm backing pad & acoustic arpeggio
    schedulePadChord(ctx, master, barStart, [chord.root, ...chord.notes], 4 * beat, isChorus ? 0.068 : 0.048);
    for (let step = 0; step < 8; step++) {
      if (bar === barMotifs.length - 1 && step > 2) break;
      const t = barStart + step * 0.5 * beat;
      const arpNote = step === 0 ? chord.root : chord.notes[step % chord.notes.length];
      schedulePluck(ctx, master, t, arpNote, 0.85, isChorus ? 0.14 : 0.12, 1800);
    }

    // Light acoustic percussion
    if (isDrumSection) {
      scheduleKick(ctx, master, barStart, isChorus ? 0.34 : 0.26);
      scheduleSnare(ctx, master, noiseBuf, barStart + 1 * beat, 0.11);
      scheduleKick(ctx, master, barStart + 2 * beat, 0.26);
      scheduleKick(ctx, master, barStart + 2.5 * beat, 0.19);
      scheduleSnare(ctx, master, noiseBuf, barStart + 3 * beat, 0.13);
    }

    // Lead melody notes -> Exact marble bounce hits!
    for (const [offsetB, midi, durB, strong] of barMotifs[bar]) {
      const t = barStart + offsetB * beat;
      const dur = Math.max(0.35, durB * beat * 1.18);
      if (isChorus || isOutro) {
        scheduleBell(ctx, master, t, midi, dur * 1.25, strong ? 0.27 : 0.21);
        schedulePluck(ctx, master, t, midi - 12, dur, 0.11, 2400);
      } else {
        scheduleBell(ctx, master, t, midi, dur, strong ? 0.24 : 0.19);
      }

      const pitchNorm = Math.max(0, Math.min(1, (midi - 67) / 18));
      hits.push({
        time: t,
        strength: strong ? 0.92 : 0.64,
        pitchNorm,
        isStrong: strong,
      });
    }
  }

  const audioBuffer = await ctx.startRendering();
  return {
    audioBuffer,
    duration: audioBuffer.duration,
    bpmEstimate: bpm,
    hits,
  };
}
