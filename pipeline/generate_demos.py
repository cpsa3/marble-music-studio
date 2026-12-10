#!/usr/bin/env python3
"""
Deterministic Generator for 3 100% Copyright-Free Built-In OSS Demos (`demos/`).

All melodies, chord progressions, arrangements, and audio waveforms are original
algorithmic compositions licensed under MIT / CC0-1.0 (with public-domain 1076 AD
Song Dynasty lyrics by Su Shi for `shuidiaogetou`), guaranteeing zero third-party
copyright exposure and instant 30-second out-of-the-box playback after `git clone`.

Generated demos:
  1. `demos/summer-breeze/`  - Original warm acoustic guitar + kalimba + original lyrics (60s)
  2. `demos/shuidiaogetou/`  - Original pentatonic guzheng + Su Shi (1076 AD, Public Domain) lyrics (62s)
  3. `demos/nocturne-etude/` - Original F-minor classical piano etude, pure instrumental (70s)
"""

from __future__ import annotations

import json
import math
import os
import shutil
import subprocess
import tempfile
from pathlib import Path

import mido
import numpy as np
from scipy.io import wavfile


ROOT_DIR = Path(__file__).resolve().parent.parent
DEMOS_DIR = ROOT_DIR / "demos"
SR = 44100


def midi_to_hz(m: float) -> float:
    return 440.0 * (2.0 ** ((m - 69.0) / 12.0))


def load_local_env(root: Path = ROOT_DIR) -> dict[str, str]:
    env_path = root / ".env.local"
    out: dict[str, str] = {}
    if not env_path.is_file():
        return out
    for raw in env_path.read_text(encoding="utf-8").splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        k, v = line.split("=", 1)
        k, v = k.strip(), v.strip()
        if len(v) >= 2 and ((v[0] == '"' and v[-1] == '"') or (v[0] == "'" and v[-1] == "'")):
            v = v[1:-1]
        if k:
            out[k] = v
    return out


def find_ffmpeg(root: Path = ROOT_DIR) -> str:
    local_env = load_local_env(root)
    explicit = os.environ["FFMPEG_BIN"] if "FFMPEG_BIN" in os.environ else local_env.get("FFMPEG_BIN")
    exe_name = "ffmpeg.exe" if os.name == "nt" else "ffmpeg"
    for c in [
        explicit,
        str(root / "node_modules" / "ffmpeg-static" / exe_name),
        shutil.which("ffmpeg"),
    ]:
        if c and Path(c).is_file():
            return str(c)
    raise RuntimeError("ffmpeg binary not found; install ffmpeg or set FFMPEG_BIN")


def simple_stereo_reverb(sig: np.ndarray, wet: float = 0.22) -> np.ndarray:
    """Warm, lightweight stereo multi-tap algorithmic reverb (zero external deps)."""
    out = sig.copy()
    taps_l = [(0.029, 0.34), (0.047, 0.26), (0.071, 0.19), (0.113, 0.13), (0.167, 0.08)]
    taps_r = [(0.031, 0.33), (0.053, 0.25), (0.079, 0.18), (0.121, 0.12), (0.179, 0.08)]
    rev_l = np.zeros(len(sig), dtype=np.float64)
    rev_r = np.zeros(len(sig), dtype=np.float64)
    for delay_s, gain in taps_l:
        d = int(delay_s * SR)
        if d < len(sig):
            rev_l[d:] += sig[:-d, 0] * gain
    for delay_s, gain in taps_r:
        d = int(delay_s * SR)
        if d < len(sig):
            rev_r[d:] += sig[:-d, 1] * gain
    # Gentle low-pass smoothing on reverb tail
    kernel = np.ones(11, dtype=np.float64) / 11.0
    rev_l = np.convolve(rev_l, kernel, mode="same")
    rev_r = np.convolve(rev_r, kernel, mode="same")
    out[:, 0] = (1.0 - wet) * sig[:, 0] + wet * rev_l
    out[:, 1] = (1.0 - wet) * sig[:, 1] + wet * rev_r
    return out


def add_stereo(buf: np.ndarray, mono: np.ndarray, start_s: float, pan: float = 0.0) -> None:
    i0 = int(round(start_s * SR))
    if i0 >= len(buf) or i0 + len(mono) <= 0:
        return
    src_start = max(0, -i0)
    dst_start = max(0, i0)
    n = min(len(mono) - src_start, len(buf) - dst_start)
    if n <= 0:
        return
    ang = (max(-1.0, min(1.0, pan)) + 1.0) * (math.pi * 0.25)
    gl, gr = math.cos(ang), math.sin(ang)
    seg = mono[src_start : src_start + n]
    buf[dst_start : dst_start + n, 0] += seg * gl
    buf[dst_start : dst_start + n, 1] += seg * gr


def synth_piano_note(midi: int, dur: float, vel: float = 0.7, bright: float = 1.0) -> np.ndarray:
    n = max(128, int((dur + 0.55) * SR))
    t = np.arange(n, dtype=np.float64) / SR
    f0 = midi_to_hz(midi)
    B = 0.00028
    sig = np.zeros(n, dtype=np.float64)
    harmonics = [(1, 0.62, 2.2), (2, 0.28 * bright, 3.6), (3, 0.14 * bright, 5.2), (4, 0.06 * bright, 7.5), (5, 0.025 * bright, 10.5)]
    for k, amp, dec in harmonics:
        fk = k * f0 * math.sqrt(1.0 + B * k * k)
        if fk < SR * 0.45:
            sig += amp * np.sin(2.0 * math.pi * fk * t + 0.15 * k) * np.exp(-t * dec)
    atk = np.minimum(1.0, t / 0.008)
    rel_start = max(0.05, dur)
    rel = np.where(t > rel_start, np.exp(-(t - rel_start) * 7.5), 1.0)
    return sig * atk * rel * (vel * 0.30)


def synth_guzheng_note(midi: int, dur: float, vel: float = 0.72) -> np.ndarray:
    n = max(128, int((dur + 0.75) * SR))
    t = np.arange(n, dtype=np.float64) / SR
    f0 = midi_to_hz(midi)
    # Subtle expressive pitch bend on silk string attack
    bend = 1.0 + 0.009 * np.exp(-t * 24.0)
    phase = 2.0 * math.pi * f0 * np.cumsum(bend) / SR
    sig = (
        0.58 * np.sin(phase) * np.exp(-t * 2.4)
        + 0.28 * np.sin(2.0 * phase + 0.3) * np.exp(-t * 4.5)
        + 0.16 * np.sin(3.0 * phase + 0.7) * np.exp(-t * 7.5)
        + 0.08 * np.sin(5.0 * phase) * np.exp(-t * 14.0)
    )
    atk = np.minimum(1.0, t / 0.004)
    return sig * atk * (vel * 0.30)


def synth_kalimba_guitar(midi: int, dur: float, vel: float = 0.72) -> np.ndarray:
    n = max(128, int((dur + 0.45) * SR))
    t = np.arange(n, dtype=np.float64) / SR
    f0 = midi_to_hz(midi)
    sig = (
        0.65 * np.sin(2.0 * math.pi * f0 * t) * np.exp(-t * 3.4)
        + 0.24 * np.sin(2.0 * math.pi * f0 * 2.0 * t + 0.2) * np.exp(-t * 6.8)
        + 0.10 * np.sin(2.0 * math.pi * f0 * 3.0 * t) * np.exp(-t * 11.5)
        + 0.05 * np.sin(2.0 * math.pi * f0 * 5.2 * t) * np.exp(-t * 24.0)
    )
    atk = np.minimum(1.0, t / 0.005)
    return sig * atk * (vel * 0.29)


def synth_kick(vel: float = 0.7) -> np.ndarray:
    n = int(0.22 * SR)
    t = np.arange(n, dtype=np.float64) / SR
    freq = 54.0 + 96.0 * np.exp(-t * 34.0)
    phase = 2.0 * math.pi * np.cumsum(freq) / SR
    return np.sin(phase) * np.exp(-t * 16.0) * (vel * 0.36)


def synth_snare(rng: np.random.Generator, vel: float = 0.5) -> np.ndarray:
    n = int(0.16 * SR)
    t = np.arange(n, dtype=np.float64) / SR
    noise = rng.standard_normal(n) * np.exp(-t * 26.0) * 0.55
    body = np.sin(2.0 * math.pi * 195.0 * t) * np.exp(-t * 28.0) * 0.45
    return (noise + body) * (vel * 0.22)


def synth_shaker(rng: np.random.Generator, vel: float = 0.35) -> np.ndarray:
    n = int(0.06 * SR)
    t = np.arange(n, dtype=np.float64) / SR
    raw = rng.standard_normal(n)
    hp = np.diff(raw, prepend=0.0)
    return hp * np.exp(-t * 52.0) * (vel * 0.14)


def write_midi_file(notes: list[dict], bpm: float, out_mid: Path) -> None:
    mid = mido.MidiFile(ticks_per_beat=480)
    tr = mido.MidiTrack()
    mid.tracks.append(tr)
    tempo = mido.bpm2tempo(bpm)
    tr.append(mido.MetaMessage("set_tempo", tempo=tempo, time=0))
    events = []
    for n in notes:
        t0 = max(0.0, float(n["time"]))
        t1 = t0 + max(0.10, float(n.get("duration", 0.22)))
        m = max(36, min(96, int(round(n["midi"]))))
        vel = max(40, min(127, int(round(n.get("strength", 0.75) * 115))))
        events.append((t0, 1, m, vel))
        events.append((t1, 0, m, 0))
    events.sort(key=lambda x: (x[0], x[1]))
    sec_per_tick = (60.0 / bpm) / 480.0
    prev_tick = 0
    for t_sec, is_on, m, vel in events:
        tick = int(round(t_sec / sec_per_tick))
        dt = max(0, tick - prev_tick)
        prev_tick = tick
        msg_type = "note_on" if is_on else "note_off"
        tr.append(mido.Message(msg_type, note=m, velocity=vel, time=dt))
    mid.save(str(out_mid))


def encode_mp3(buf: np.ndarray, out_mp3: Path, ffmpeg: str) -> None:
    peak = float(np.max(np.abs(buf))) + 1e-9
    norm = np.clip((buf / peak) * 0.88, -1.0, 1.0)
    pcm = (norm * 32767.0).astype(np.int16)
    with tempfile.TemporaryDirectory() as td:
        wav_p = Path(td) / "mix.wav"
        wavfile.write(str(wav_p), SR, pcm)
        subprocess.run(
            [ffmpeg, "-y", "-loglevel", "error", "-i", str(wav_p), "-c:a", "libmp3lame", "-b:a", "128k", "-ar", "44100", str(out_mp3)],
            check=True,
        )


def fmt_lrc_time(sec: float) -> str:
    m = int(sec // 60)
    s = sec - m * 60
    return f"[{m:02d}:{s:05.2f}]"


def build_chart(duration: float, bpm: float, vocal_notes: list[dict], drum_notes: list[dict]) -> dict:
    # Normalize pitchNorm cleanly across melody pitch span
    midis = [n["midi"] for n in vocal_notes] or [60, 72]
    lo, hi = min(midis), max(midis)
    span = max(12.0, float(hi - lo))
    for n in vocal_notes:
        n["pitchNorm"] = round(max(0.02, min(0.98, (n["midi"] - lo) / span)), 4)

    hybrid = sorted(vocal_notes + drum_notes, key=lambda x: x["time"])
    return {
        "version": 3,
        "engine": "marble-demo-synth-v1",
        "duration": round(duration, 3),
        "bpm": bpm,
        "tracks": {
            "vocal_melody": vocal_notes,
            "hybrid": hybrid,
            "drums_pure": drum_notes,
        },
    }


def make_summer_breeze(ffmpeg: str) -> dict:
    """Demo 1: Original warm acoustic summer pop arrangement + 100% original lyrics (60s, 104 BPM)."""
    slug = "summer-breeze"
    out_dir = DEMOS_DIR / slug
    out_dir.mkdir(parents=True, exist_ok=True)
    bpm = 104.0
    beat = 60.0 / bpm
    duration = 60.0
    buf = np.zeros((int(duration * SR), 2), dtype=np.float64)
    rng = np.random.default_rng(202601)

    # C major bright progression: C - G - Am - F (2 bars per cycle, 12 cycles across 60s)
    chords = [
        (48, [60, 64, 67, 72]),
        (43, [59, 62, 67, 71]),
        (45, [60, 64, 69, 72]),
        (41, [60, 65, 69, 72]),
    ]
    drum_notes = []
    for bar in range(26):
        t_bar = bar * 4 * beat
        if t_bar >= duration - 1.2:
            break
        bass_m, arp = chords[bar % 4]
        is_chorus = 10 <= bar <= 21
        amp_scale = 1.18 if is_chorus else 0.84
        # Warm acoustic bass + chord arpeggio
        add_stereo(buf, synth_piano_note(bass_m, 2.2 * beat, vel=0.52 * amp_scale, bright=0.6), t_bar, -0.15)
        for step in range(8):
            ts = t_bar + step * 0.5 * beat
            if ts >= duration - 0.8:
                break
            m = arp[step % len(arp)] + (12 if is_chorus and step in (3, 7) else 0)
            add_stereo(buf, synth_kalimba_guitar(m, 0.55 * beat, vel=0.34 * amp_scale), ts, -0.35 if step % 2 == 0 else 0.35)
        # Groove percussion (intensifies strongly in chorus bars 10..21 for clear acoustic climax!)
        for b in range(4):
            tb = t_bar + b * beat
            if tb >= duration - 0.8:
                break
            if b in (0, 2) and bar >= 2:
                add_stereo(buf, synth_kick(0.75 if is_chorus else 0.50), tb, 0.0)
                drum_notes.append({"time": round(tb, 4), "strength": 0.92 if is_chorus else 0.68, "pitchNorm": 0.15, "midi": 36, "isStrong": True, "source": "kick"})
            if b in (1, 3) and bar >= 4:
                add_stereo(buf, synth_snare(rng, 0.65 if is_chorus else 0.42), tb, 0.05)
                drum_notes.append({"time": round(tb, 4), "strength": 0.82 if is_chorus else 0.58, "pitchNorm": 0.55, "midi": 38, "isStrong": is_chorus, "source": "snare"})
            if is_chorus:
                add_stereo(buf, synth_shaker(rng, 0.55), tb + 0.5 * beat, 0.25 if b % 2 else -0.25)

    # 100% original copyright-free lyrics with exact syllable beat offsets
    lyric_lines = [
        (4.0,  "盛夏微风 拂过窗台屋檐", [64, 67, 69, 67, 64, 62, 64, 67, 69, 67]),
        (8.8,  "蝉鸣轻落 像翻开旧日手账", [67, 72, 71, 69, 67, 64, 67, 69, 72, 71, 67]),
        (13.8, "午后阳光 洒满青色巷口", [69, 72, 74, 72, 69, 67, 64, 67, 69, 67]),
        (18.5, "吉他弦音 敲醒温柔晴空", [64, 67, 69, 72, 71, 69, 67, 64, 62, 60]),
        (24.2, "忽然云起 细雨轻敲彩伞", [67, 69, 72, 74, 76, 74, 72, 69, 72, 74]),
        (28.8, "雨滴成诗 思念溢出纸页间", [76, 79, 76, 74, 72, 74, 76, 74, 72, 69, 67]),
        (33.8, "彩虹穿过 远方金色麦浪", [72, 74, 76, 79, 76, 74, 72, 69, 72, 74]),
        (38.4, "窗台蝴蝶 停在手账花香", [76, 79, 81, 79, 76, 74, 72, 74, 76, 72]),
        (44.0, "满地小黄花 陪夏日到晚霞", [74, 76, 74, 72, 69, 67, 69, 72, 74, 76, 74]),
        (49.0, "把这段旋律 折进温柔夏天", [67, 69, 72, 74, 76, 72, 69, 67, 64, 67, 72]),
    ]

    vocal_notes = []
    lrc_rows = ["[ti:Summer Breeze]", "[ar:Marble Studio Original]"]
    # Intro instrumental melody (0.8s..3.5s)
    for k, m in enumerate([60, 64, 67, 72, 71, 67, 64]):
        t = 0.8 + k * 0.44
        add_stereo(buf, synth_kalimba_guitar(m, 0.45, vel=0.78), t, 0.0)
        vocal_notes.append({"time": round(t, 4), "midi": m, "strength": 0.78, "isStrong": k % 2 == 0, "duration": 0.36, "source": "lead"})

    for line_idx, (t_start, text, pitches) in enumerate(lyric_lines):
        lrc_rows.append(f"{fmt_lrc_time(t_start)} {text}")
        chars = [c for c in text if not c.isspace()]
        is_chorus = 24.0 <= t_start <= 46.0
        step = 0.405 if len(chars) <= 10 else 0.385
        for ci, ch in enumerate(chars):
            t_ch = t_start + ci * step
            m = pitches[ci % len(pitches)]
            vel = 0.94 if is_chorus else 0.78
            add_stereo(buf, synth_kalimba_guitar(m, step * 1.4, vel=vel), t_ch, 0.08 * math.sin(ci))
            if is_chorus and ci % 2 == 0:
                add_stereo(buf, synth_piano_note(m + 12, step * 1.1, vel=0.35, bright=1.2), t_ch, -0.18)
            vocal_notes.append({
                "time": round(t_ch, 4),
                "midi": m,
                "char": ch,
                "lineIndex": line_idx,
                "strength": round(0.92 if is_chorus else 0.78, 3),
                "isStrong": ci % 3 == 0 or is_chorus,
                "duration": round(step * 0.95, 3),
                "source": "vocal",
            })
        # Leave natural scenic bridge breaths after lines 3 & 7; gentle fill on medium gaps
        t_line_end = t_start + len(chars) * step
        next_start = lyric_lines[line_idx + 1][0] if line_idx + 1 < len(lyric_lines) else 53.5
        gap_between = next_start - t_line_end
        if line_idx not in (3, 7) and 0.85 <= gap_between < 1.35:
            t_fill = t_line_end + gap_between * 0.45
            m_fill = pitches[-1] + (2 if line_idx % 2 == 0 else -2)
            add_stereo(buf, synth_kalimba_guitar(m_fill, 0.48, vel=0.62), t_fill, 0.20)
            vocal_notes.append({
                "time": round(t_fill, 4),
                "midi": m_fill,
                "strength": 0.72,
                "isStrong": False,
                "duration": 0.35,
                "source": "lead",
            })

    # Outro gentle chimes (53.5s..58.5s)
    for k, m in enumerate([72, 71, 67, 64, 67, 72, 76, 72]):
        t = 53.5 + k * 0.65
        add_stereo(buf, synth_kalimba_guitar(m, 0.85, vel=0.68), t, 0.0)
        vocal_notes.append({"time": round(t, 4), "midi": m, "strength": 0.72, "isStrong": k % 2 == 0, "duration": 0.52, "source": "lead"})

    vocal_notes.sort(key=lambda x: x["time"])
    buf = simple_stereo_reverb(buf, wet=0.22)
    encode_mp3(buf, out_dir / "audio.mp3", ffmpeg)
    write_midi_file(vocal_notes, bpm, out_dir / "melody.mid")
    (out_dir / "lyrics.lrc").write_text("\n".join(lrc_rows) + "\n", encoding="utf-8")
    (out_dir / "chart.json").write_text(json.dumps(build_chart(duration, bpm, vocal_notes, drum_notes), ensure_ascii=False), encoding="utf-8")
    song_meta = {
        "slug": slug,
        "title": "Summer Breeze",
        "artist": "Marble Studio Original",
        "license": "CC0-1.0 / MIT",
        "themeId": "botanical-summer",
        "coverTheme": "botanical-summer",
        "sealChar": "夏",
        "gravity": 2550,
        "seed": 202607,
        "sensitivity": 0.88,
        "minGap": 0.14,
        "audioFile": "audio.mp3",
        "lyricsFile": "lyrics.lrc",
        "chartFile": "chart.json",
        "midiFile": "melody.mid",
        "highlight": {"start": 18.0, "duration": 38.0},
    }
    (out_dir / "song.json").write_text(json.dumps(song_meta, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    return song_meta


def make_shuidiaogetou(ffmpeg: str) -> dict:
    """Demo 2: Original D-pentatonic guzheng arrangement + Su Shi (1076 AD, Public Domain) poem (62s, 88 BPM)."""
    slug = "shuidiaogetou"
    out_dir = DEMOS_DIR / slug
    out_dir.mkdir(parents=True, exist_ok=True)
    bpm = 88.0
    beat = 60.0 / bpm
    duration = 62.0
    buf = np.zeros((int(duration * SR), 2), dtype=np.float64)
    rng = np.random.default_rng(202602)

    # D major pentatonic: D(62) E(64) F#(66) A(69) B(71) D5(74) E5(76) F#5(78) A5(81)
    chords = [
        (50, [62, 66, 69, 74]),
        (47, [59, 62, 66, 71]),
        (43, [59, 62, 67, 71]),
        (45, [64, 69, 71, 76]),
    ]
    drum_notes = []
    for bar in range(23):
        t_bar = bar * 4 * beat
        if t_bar >= duration - 1.5:
            break
        bass_m, arp = chords[bar % 4]
        is_climax = 9 <= bar <= 18
        amp = 1.22 if is_climax else 0.82
        add_stereo(buf, synth_guzheng_note(bass_m, 2.4 * beat, vel=0.50 * amp), t_bar, -0.20)
        for step in range(8):
            ts = t_bar + step * 0.5 * beat
            if ts >= duration - 1.0:
                break
            m = arp[step % len(arp)] + (12 if is_climax and step in (2, 6) else 0)
            add_stereo(buf, synth_guzheng_note(m, 0.7 * beat, vel=0.30 * amp), ts, -0.4 if step % 2 == 0 else 0.4)
        for b in range(4):
            tb = t_bar + b * beat
            if tb >= duration - 1.0:
                break
            if b == 0 and bar >= 2:
                add_stereo(buf, synth_kick(0.72 if is_climax else 0.44), tb, 0.0)
                drum_notes.append({"time": round(tb, 4), "strength": 0.90 if is_climax else 0.62, "pitchNorm": 0.12, "midi": 36, "isStrong": True, "source": "kick"})
            if b == 2 and is_climax:
                add_stereo(buf, synth_snare(rng, 0.45), tb, 0.05)
                drum_notes.append({"time": round(tb, 4), "strength": 0.76, "pitchNorm": 0.50, "midi": 38, "isStrong": False, "source": "snare"})

    # Public Domain lyrics: 苏轼《水调歌头》(1076 AD, Song Dynasty)
    poem_lines = [
        (4.2,  "明月几时有 把酒问青天", [69, 71, 74, 71, 69, 66, 64, 66, 69, 74]),
        (9.2,  "不知天上宫阙 今夕是何年", [74, 76, 78, 76, 74, 71, 69, 71, 74, 71, 69]),
        (14.6, "我欲乘风归去 又恐琼楼玉宇", [66, 69, 71, 74, 76, 74, 71, 69, 66, 64, 66, 69]),
        (20.4, "起舞弄清影 何似在人间", [69, 71, 74, 76, 74, 71, 69, 66, 64, 62]),
        (26.2, "转朱阁 低绮户 照无眠", [74, 76, 78, 76, 74, 71, 74, 76, 78]),
        (31.4, "人有悲欢离合 月有阴晴圆缺", [78, 81, 78, 76, 74, 71, 74, 76, 78, 76, 74, 71]),
        (37.4, "此事古难全 清风映江南烟雨", [71, 74, 76, 74, 71, 69, 71, 74, 76, 78, 74, 71]),
        (43.6, "但愿人长久 千里共婵娟", [74, 76, 78, 81, 78, 76, 74, 71, 74, 74]),
        (49.2, "青瓷映月色 碧波流照人间", [69, 71, 74, 76, 74, 71, 69, 66, 64, 62]),
    ]

    vocal_notes = []
    lrc_rows = ["[ti:水调歌头 · 明月几时有]", "[ar:北宋·苏轼（公版诗词） · 原创古筝编曲]"]
    for k, m in enumerate([62, 66, 69, 74, 71, 69, 66, 64]):
        t = 0.8 + k * 0.40
        add_stereo(buf, synth_guzheng_note(m, 0.55, vel=0.76), t, 0.0)
        vocal_notes.append({"time": round(t, 4), "midi": m, "strength": 0.78, "isStrong": k % 2 == 0, "duration": 0.36, "source": "lead"})

    for line_idx, (t_start, text, pitches) in enumerate(poem_lines):
        lrc_rows.append(f"{fmt_lrc_time(t_start)} {text}")
        chars = [c for c in text if not c.isspace()]
        is_climax = 26.0 <= t_start <= 48.0
        step = 0.39 if len(chars) <= 10 else 0.35
        for ci, ch in enumerate(chars):
            t_ch = t_start + ci * step
            m = pitches[ci % len(pitches)]
            vel = 0.94 if is_climax else 0.78
            add_stereo(buf, synth_guzheng_note(m, step * 1.6, vel=vel), t_ch, 0.1 * math.cos(ci))
            vocal_notes.append({
                "time": round(t_ch, 4),
                "midi": m,
                "char": ch,
                "lineIndex": line_idx,
                "strength": round(0.92 if is_climax else 0.78, 3),
                "isStrong": ci % 3 == 0 or is_climax,
                "duration": round(step * 0.95, 3),
                "source": "vocal",
            })

    for k, m in enumerate([74, 71, 69, 66, 64, 62, 69, 74]):
        t = 54.4 + k * 0.78
        add_stereo(buf, synth_guzheng_note(m, 1.1, vel=0.68), t, 0.0)
        vocal_notes.append({"time": round(t, 4), "midi": m, "strength": 0.72, "isStrong": k % 2 == 0, "duration": 0.55, "source": "lead"})

    vocal_notes.sort(key=lambda x: x["time"])
    buf = simple_stereo_reverb(buf, wet=0.28)
    encode_mp3(buf, out_dir / "audio.mp3", ffmpeg)
    write_midi_file(vocal_notes, bpm, out_dir / "melody.mid")
    (out_dir / "lyrics.lrc").write_text("\n".join(lrc_rows) + "\n", encoding="utf-8")
    (out_dir / "chart.json").write_text(json.dumps(build_chart(duration, bpm, vocal_notes, drum_notes), ensure_ascii=False), encoding="utf-8")
    song_meta = {
        "slug": slug,
        "title": "水调歌头",
        "artist": "苏轼（公版） · 原创古筝编曲",
        "license": "CC0-1.0 / Public Domain",
        "themeId": "ink-porcelain",
        "coverTheme": "ink-porcelain",
        "sealChar": "月",
        "gravity": 2600,
        "seed": 202602,
        "sensitivity": 0.88,
        "minGap": 0.14,
        "audioFile": "audio.mp3",
        "lyricsFile": "lyrics.lrc",
        "chartFile": "chart.json",
        "midiFile": "melody.mid",
        "highlight": {"start": 20.0, "duration": 38.0},
    }
    (out_dir / "song.json").write_text(json.dumps(song_meta, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    return song_meta


def make_nocturne_etude(ffmpeg: str) -> dict:
    """Demo 3: Original F-minor classical piano etude, pure instrumental (60s, 92 BPM)."""
    slug = "nocturne-etude"
    out_dir = DEMOS_DIR / slug
    out_dir.mkdir(parents=True, exist_ok=True)
    bpm = 92.0
    beat = 60.0 / bpm
    duration = 70.0
    buf = np.zeros((int(duration * SR), 2), dtype=np.float64)
    rng = np.random.default_rng(202603)

    # F harmonic minor progression: Fm - Db - Bbm - C7
    chords = [
        (41, [53, 56, 60, 65]),
        (37, [49, 53, 56, 61]),
        (46, [53, 58, 61, 65]),
        (48, [52, 55, 58, 64]),
    ]
    # Expressive original melody motif in Fm (right-hand piano)
    verse_motif = [65, 68, 72, 70, 68, 67, 65, 63, 65, 68, 70, 68, 67, 64, 60, 64]
    climax_motif = [77, 75, 73, 72, 73, 75, 77, 80, 79, 77, 75, 73, 72, 70, 68, 72]

    vocal_notes = []
    drum_notes = []
    for bar in range(26):
        t_bar = 0.8 + bar * 4 * beat
        if t_bar >= duration - 1.5:
            break
        bass_m, arp = chords[bar % 4]
        is_climax = 10 <= bar <= 19
        amp = 1.24 if is_climax else 0.80
        # Left-hand nocturne broken-chord arpeggio
        add_stereo(buf, synth_piano_note(bass_m, 3.2 * beat, vel=0.58 * amp, bright=0.65), t_bar, -0.28)
        for step in range(8):
            ts = t_bar + step * 0.5 * beat
            if ts >= duration - 0.8:
                break
            add_stereo(buf, synth_piano_note(arp[step % len(arp)], 0.85 * beat, vel=0.34 * amp, bright=0.85), ts, -0.22 + 0.06 * (step % 4))

        # Right-hand lyrical lead with expressive classical phrase cadences & 2 section-transition pedal holds!
        motif = climax_motif if is_climax else verse_motif
        if bar in (9, 19):
            # Expressive 2.1s classical section transition (left-hand pedal chord sustains while melody breathes!)
            offsets = [0.0, 0.55]
        elif bar % 2 == 1:
            # Cadence bar: melodic arrival on beat 1..2, then warm left-hand sustain breath
            offsets = [0.0, 0.55, 1.15, 1.80]
        elif is_climax:
            offsets = [0.0, 0.42, 0.84, 1.26, 1.68, 2.10, 2.52, 2.94, 3.40]
        else:
            offsets = [0.0, 0.55, 1.10, 1.65, 2.20, 2.80, 3.40]
        for k, off in enumerate(offsets):
            tn = t_bar + off * beat
            if tn >= duration - 1.0:
                break
            m = motif[(bar * 3 + k) % len(motif)]
            vel = 0.96 if is_climax else 0.76
            add_stereo(buf, synth_piano_note(m, 0.78 * beat, vel=vel, bright=1.18 if is_climax else 0.92), tn, 0.18)
            vocal_notes.append({
                "time": round(tn, 4),
                "midi": m,
                "strength": round(0.95 if is_climax else 0.76, 3),
                "isStrong": k in (0, 4) or is_climax,
                "duration": round(0.45 * beat, 3),
                "source": "lead",
            })

        # Subtle pulse in climax for acoustic energy contrast & highlight detector
        if is_climax:
            for b in (0, 2):
                tb = t_bar + b * beat
                if tb < duration - 1.0:
                    add_stereo(buf, synth_kick(0.55), tb, 0.0)
                    drum_notes.append({"time": round(tb, 4), "strength": 0.86, "pitchNorm": 0.14, "midi": 36, "isStrong": True, "source": "kick"})
            for b in (1, 3):
                tb = t_bar + b * beat
                if tb < duration - 1.0:
                    add_stereo(buf, synth_shaker(rng, 0.42), tb, 0.15)
                    drum_notes.append({"time": round(tb, 4), "strength": 0.65, "pitchNorm": 0.62, "midi": 42, "isStrong": False, "source": "snare"})

    vocal_notes.sort(key=lambda x: x["time"])
    buf = simple_stereo_reverb(buf, wet=0.30)
    encode_mp3(buf, out_dir / "audio.mp3", ffmpeg)
    write_midi_file(vocal_notes, bpm, out_dir / "melody.mid")
    (out_dir / "chart.json").write_text(json.dumps(build_chart(duration, bpm, vocal_notes, drum_notes), ensure_ascii=False), encoding="utf-8")
    song_meta = {
        "slug": slug,
        "title": "Moonlit Etude",
        "artist": "Marble Studio Original (Instrumental)",
        "license": "CC0-1.0 / MIT",
        "themeId": "moonlit-nocturne",
        "coverTheme": "moonlit-nocturne",
        "foleyTimbre": "nocturne_grand_piano",
        "sealChar": "月",
        "gravity": 3000,
        "seed": 202603,
        "sensitivity": 0.88,
        "minGap": 0.14,
        "audioFile": "audio.mp3",
        "lyricsFile": None,
        "chartFile": "chart.json",
        "midiFile": "melody.mid",
        "highlight": {"start": 18.0, "duration": 38.0},
    }
    (out_dir / "song.json").write_text(json.dumps(song_meta, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    return song_meta


def main() -> None:
    ffmpeg = find_ffmpeg()
    DEMOS_DIR.mkdir(parents=True, exist_ok=True)
    metas = [
        make_summer_breeze(ffmpeg),
        make_shuidiaogetou(ffmpeg),
        make_nocturne_etude(ffmpeg),
    ]
    index = {
        "defaultSong": "summer-breeze",
        "songs": [
            {
                "slug": m["slug"],
                "title": m["title"],
                "artist": m["artist"],
                "themeId": m["themeId"],
                "license": m["license"],
            }
            for m in metas
        ],
    }
    (DEMOS_DIR / "index.json").write_text(json.dumps(index, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    for m in metas:
        mp3_kb = (DEMOS_DIR / m["slug"] / "audio.mp3").stat().st_size / 1024
        print(f"[Demo OK] demos/{m['slug']} ({m['title']}) -> audio.mp3 {mp3_kb:.1f} KB")


if __name__ == "__main__":
    main()
