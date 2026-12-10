#!/usr/bin/env python3
"""
V2 Studio-Grade AI Stem Separation + LRC-Guided Vowel-Peak Melody Extractor.

Upgrades over V1:
1. Removes `backtrack=True` (which pulled hits 60-120ms early onto unvoiced breath/consonants)
   and aligns every vocal hit precisely to the sung VOWEL onset peak!
2. Auto-loads sibling `.lrc` (or `--lrc`) to constrain each sung phrase to its true syllable count
   (eliminating 1.5x-1.9x vibrato/harmony over-triggering -> ~1.00x crisp 1-char-1-bounce feel!).
3. Caches pYIN pitch contours alongside Demucs stems so re-tuning takes <3 seconds.
4. Produces clean Standard MIDI (`.mid`) + rich `.chart.json` with exact MIDI pitches & tracks.
"""

from __future__ import annotations

import argparse
import json
import os
import re
import shutil
import subprocess
import time
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent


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


def find_ffmpeg(root: Path = ROOT_DIR) -> str | None:
    local_env = load_local_env(root)
    explicit = os.environ["FFMPEG_BIN"] if "FFMPEG_BIN" in os.environ else local_env.get("FFMPEG_BIN")
    exe_name = "ffmpeg.exe" if os.name == "nt" else "ffmpeg"
    for candidate in [
        explicit,
        str(root / "node_modules" / "ffmpeg-static" / exe_name),
        shutil.which("ffmpeg"),
    ]:
        if candidate and Path(candidate).is_file():
            return str(candidate)
    return None


def resolve_torch_device(requested: str = "auto", torch_module=None) -> str:
    """Resolve PyTorch compute device across Linux/Windows NVIDIA CUDA, macOS Apple Silicon MPS, and CPU."""
    req = (requested or "auto").strip().lower()
    if req and req != "auto":
        return req
    if torch_module is None:
        import torch as torch_module  # type: ignore
    if hasattr(torch_module, "cuda") and torch_module.cuda.is_available():
        return "cuda"
    mps_backend = getattr(getattr(torch_module, "backends", None), "mps", None)
    if mps_backend is not None and mps_backend.is_available():
        return "mps"
    return "cpu"


def decode_to_wav(input_path: Path, wav_path: Path) -> None:
    if wav_path.exists() and wav_path.stat().st_mtime >= input_path.stat().st_mtime:
        return
    wav_path.parent.mkdir(parents=True, exist_ok=True)
    ffmpeg = find_ffmpeg()
    if ffmpeg:
        subprocess.run(
            [
                ffmpeg,
                "-y",
                "-loglevel", "error",
                "-i", str(input_path),
                "-ar", "44100",
                "-ac", "2",
                "-c:a", "pcm_s16le",
                str(wav_path),
            ],
            check=True,
        )
        return
    afconvert = shutil.which("afconvert")
    if afconvert:
        subprocess.run(
            [
                afconvert,
                "-f", "WAVE",
                "-d", "LEI16@44100",
                "-c", "2",
                str(input_path),
                str(wav_path),
            ],
            check=True,
        )
        return
    raise FileNotFoundError("FFmpeg binary not found for audio decoding (install ffmpeg or set FFMPEG_BIN)")


def separate_stems(wav_path: Path, stems_dir: Path, device_req: str = "auto") -> dict[str, Path]:
    stem_names = ["drums", "bass", "other", "vocals"]
    paths = {name: stems_dir / f"{name}.wav" for name in stem_names}
    if all(p.exists() for p in paths.values()):
        print(f"[Demucs] Using cached stems in {stems_dir}", flush=True)
        return paths

    import librosa
    import numpy as np
    import soundfile as sf
    import torch
    from demucs.apply import apply_model
    from demucs.pretrained import get_model

    stems_dir.mkdir(parents=True, exist_ok=True)
    t0 = time.time()
    device = resolve_torch_device(device_req, torch_module=torch)
    print(f"[Demucs] Loading htdemucs on device={device} ...", flush=True)
    model = get_model("htdemucs")
    model.to(device)
    model.eval()

    audio, sr = sf.read(str(wav_path), dtype="float32", always_2d=True)
    if sr != model.samplerate:
        audio = np.stack(
            [librosa.resample(audio[:, ch], orig_sr=sr, target_sr=model.samplerate) for ch in range(audio.shape[1])],
            axis=1,
        )
        sr = model.samplerate

    wav_tensor = torch.from_numpy(audio.T).unsqueeze(0)
    ref = wav_tensor.mean(dim=1, keepdim=True)
    mean = ref.mean()
    std = ref.std() + 1e-8
    norm_tensor = (wav_tensor - mean) / std

    print(f"[Demucs] Separating {audio.shape[0]/sr:.1f}s stereo track ...", flush=True)
    with torch.no_grad():
        sources = apply_model(
            model,
            norm_tensor.to(device),
            shifts=1,
            split=True,
            overlap=0.25,
            progress=False,
        )[0].cpu()

    sources = sources * std + mean
    for idx, name in enumerate(model.sources):
        out_path = stems_dir / f"{name}.wav"
        sf.write(str(out_path), sources[idx].numpy().T, sr, subtype="PCM_16")
        paths[name] = out_path

    print(f"[Demucs] Done in {time.time() - t0:.1f}s -> {stems_dir}", flush=True)
    return paths


def parse_lrc_lines(lrc_path: Path | None) -> list[dict]:
    if not lrc_path or not lrc_path.exists():
        return []
    import unicodedata

    tag_re = re.compile(r"\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\]")
    credit_re = re.compile(
        r"^(作词|作曲|编曲|制作人|演唱|词|曲|混音|监制|发行|和声|吉他|贝斯|录音|母带|出品|企划|文案|统筹|版权|弦乐|OP|SP|Lyrics|Music|Composer|Arranged|Arrangement|Produced|Producer|Mixed|Mastering|Vocals?|Guitar|Bass|Strings|Written\s+by|Performed\s+by)\s*[:：]",
        re.IGNORECASE,
    )
    rows = []
    for raw in lrc_path.read_text(encoding="utf-8", errors="ignore").splitlines():
        line = raw.strip()
        if not line:
            continue
        tags = list(tag_re.finditer(line))
        if not tags:
            continue
        txt = tag_re.sub("", line).strip()
        if not txt or credit_re.match(txt):
            continue
        txt_nfc = unicodedata.normalize("NFC", txt)
        for m in tags:
            t = int(m.group(1)) * 60 + int(m.group(2)) + int((m.group(3) or "0").ljust(3, "0")[:3]) / 1000.0
            if t < 1.5:
                continue  # skip 00:00 title line
            # Count sung tokens across CJK Hanzi, Japanese Kana morae (excluding `・`/`゠`),
            # Korean Hangul, and Latin/European/Cyrillic/Greek/alphanumeric words (excluding `×`/`÷`).
            wide_syl = len(re.findall(
                r"[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff\uac00-\ud7af]ー*|[\u3041-\u3096\u309d-\u309f\u30a1-\u30fa\u30fd-\u30ff\u31f0-\u31ff][\u3099\u309aゃゅょぁぃぅぇぉャュョァィゥェォー]*",
                txt_nfc,
            ))
            word_tokens = len(re.findall(
                r"[A-Za-z0-9\u00C0-\u00D6\u00D8-\u00F6\u00F8-\u024F\u0370-\u04FF]+(?:['’][A-Za-z0-9\u00C0-\u00D6\u00D8-\u00F6\u00F8-\u024F\u0370-\u04FF]+)*",
                txt_nfc,
            ))
            syllables = wide_syl + word_tokens
            if syllables > 0:
                rows.append({"time": t, "text": txt, "syllables": syllables})
    rows.sort(key=lambda r: r["time"])
    return rows


def median_filter_1d(arr, k: int = 7):
    import numpy as np
    pad = k // 2
    out = arr.copy()
    n = len(arr)
    for i in range(n):
        lo = max(0, i - pad)
        hi = min(n, i + pad + 1)
        win = arr[lo:hi]
        valid = win[~np.isnan(win)]
        if len(valid) > 0:
            out[i] = float(np.median(valid))
    return out


def load_or_compute_pyin(y, sr: int, hop: int, cache_file: Path):
    import librosa
    import numpy as np
    if cache_file.exists():
        data = np.load(str(cache_file))
        print(f"[Vocals] Loaded cached pYIN contour from {cache_file.name}", flush=True)
        return data["f0"], data["voiced_flag"], data["voiced_prob"]

    t0 = time.time()
    print("[Vocals] Running pYIN pitch contour tracking ...", flush=True)
    f0, voiced_flag, voiced_prob = librosa.pyin(
        y,
        fmin=librosa.note_to_hz("C3"),
        fmax=librosa.note_to_hz("C6"),
        sr=sr,
        frame_length=2048,
        hop_length=hop,
    )
    cache_file.parent.mkdir(parents=True, exist_ok=True)
    np.savez_compressed(str(cache_file), f0=f0, voiced_flag=voiced_flag, voiced_prob=voiced_prob)
    print(f"[Vocals] pYIN complete & cached in {time.time() - t0:.1f}s", flush=True)
    return f0, voiced_flag, voiced_prob


def extract_vocal_notes(
    vocals_path: Path,
    cache_dir: Path,
    lrc_rows: list[dict],
    sr_proc: int = 22050,
    hop: int = 256,
):
    """
    Extract vowel-peak aligned vocal melody notes, guided by LRC syllable counts
    so every sung Chinese character maps ~1:1 to a crisp musical marble bounce!
    """
    import librosa
    import numpy as np
    t0 = time.time()
    y, sr = librosa.load(str(vocals_path), sr=sr_proc, mono=True)
    duration = len(y) / sr

    rms = librosa.feature.rms(y=y, frame_length=2048, hop_length=hop)[0]
    rms_max = float(np.max(rms)) + 1e-9
    rms_db = 20.0 * np.log10(np.maximum(rms, 1e-9) / rms_max)
    frame_times = librosa.frames_to_time(np.arange(len(rms)), sr=sr, hop_length=hop)

    # Vowel-formant focused Mel band (260Hz .. 3400Hz) -> suppresses unvoiced sibilant/breath noise!
    S_vowel = librosa.feature.melspectrogram(
        y=y, sr=sr, n_fft=2048, hop_length=hop, n_mels=64, fmin=260, fmax=3400
    )
    S_db = librosa.power_to_db(S_vowel, ref=np.max)
    onset_env = librosa.onset.onset_strength(S=S_db, sr=sr, hop_length=hop, aggregate=np.median)
    onset_env = onset_env / (float(np.max(onset_env)) + 1e-9)

    # Upward RMS energy jump (positive derivative of dB envelope -> catches true vowel starts, ignores fading tails!)
    rms_smooth = np.convolve(rms, np.array([0.2, 0.3, 0.3, 0.2]), mode="same")
    rms_rise = np.maximum(0.0, np.diff(rms_smooth, prepend=rms_smooth[0]))
    rms_rise = rms_rise / (float(np.max(rms_rise)) + 1e-9)

    f0, voiced_flag, voiced_prob = load_or_compute_pyin(y, sr, hop, cache_dir / "pyin_cache.npz")
    n_frames = min(len(rms), len(f0), len(onset_env))
    rms = rms[:n_frames]
    rms_db = rms_db[:n_frames]
    rms_rise = rms_rise[:n_frames]
    onset_env = onset_env[:n_frames]
    f0 = f0[:n_frames]
    voiced_prob = voiced_prob[:n_frames]
    frame_times = frame_times[:n_frames]

    midi_raw = np.full(n_frames, np.nan, dtype=np.float32)
    valid_f0 = (~np.isnan(f0)) & (rms_db > -28.0)
    midi_raw[valid_f0] = librosa.hz_to_midi(f0[valid_f0])
    midi_smooth = median_filter_1d(midi_raw, k=7)
    vocal_active = (rms_db > -26.5) & (voiced_prob > 0.14)

    # Composite vowel-attack salience signal: strong when BOTH formant flux & voiced RMS rise!
    salience = onset_env * 0.65 + rms_rise * 0.55
    salience = salience * np.where(rms_db > -25.0, 1.0, 0.0) * np.clip(voiced_prob * 2.4 + 0.25, 0.0, 1.0)

    # Pitch-change novelty (catches legato vowel-to-vowel melody jumps >= 1 semitone)
    midi_round = np.where(np.isnan(midi_smooth), -1, np.round(midi_smooth)).astype(np.int32)
    pitch_jump_bonus = np.zeros(n_frames, dtype=np.float32)
    for fr in range(6, n_frames - 6):
        p_prev = midi_round[fr - 4]
        p_now = midi_round[fr + 2]
        if p_prev > 0 and p_now > 0 and abs(p_now - p_prev) >= 1 and rms_db[fr] > -24.0:
            # Verify sustained new note (not a 1-frame glitch)
            if np.sum(midi_round[fr + 1:fr + 7] == p_now) >= 4:
                pitch_jump_bonus[fr] = 0.26

    combined_env = salience + pitch_jump_bonus
    combined_env = combined_env / (float(np.max(combined_env)) + 1e-9)

    # Collect rich pool of vowel-peak candidates (NO backtrack -> lands RIGHT on the sung vowel beat!)
    cand_frames = librosa.onset.onset_detect(
        onset_envelope=combined_env,
        sr=sr,
        hop_length=hop,
        pre_max=3,
        post_max=3,
        pre_avg=8,
        post_avg=6,
        delta=0.045,
        wait=12,  # ~139ms min candidate spacing
        backtrack=False,
    )

    def refine_to_vowel_peak(fr: int) -> tuple[float, float]:
        """Nudge +0..+2 frames if vowel RMS is still climbing cleanly -> zero early breath trigger!"""
        best_fr = fr
        for k in range(fr, min(n_frames - 1, fr + 3)):
            if rms[k + 1] > rms[k] * 1.18 and rms_db[k] < -14.0:
                best_fr = k + 1
            else:
                break
        # Score penalizes fading sustained tails where energy is dropping
        prev_e = float(np.mean(rms[max(0, best_fr - 4):best_fr + 1]))
        next_e = float(np.mean(rms[best_fr:min(n_frames, best_fr + 5)]))
        tail_penalty = 0.55 if next_e < prev_e * 0.72 else 1.0
        score = float(combined_env[fr]) * tail_penalty * (0.6 + 0.4 * (rms[best_fr] / rms_max))
        return float(frame_times[best_fr]), score

    all_cands = []
    for fr in cand_frames:
        fr = int(fr)
        if fr >= n_frames:
            continue
        hi = min(n_frames, fr + 10)
        if float(np.max(rms_db[fr:hi])) < -24.5:
            continue
        if float(np.max(voiced_prob[fr:hi])) < 0.20:
            continue
        t_v, sc = refine_to_vowel_peak(fr)
        all_cands.append((t_v, sc))

    # --- LRC-Guided Line-by-Line Exact Syllable Selection ---
    selected_events = []  # (time, score)

    if lrc_rows:
        for i, row in enumerate(lrc_rows):
            t_start = row["time"]
            raw_next = lrc_rows[i + 1]["time"] if i + 1 < len(lrc_rows) else min(duration, t_start + 7.0)
            # Cap window before long instrumental breaks so interlude isn't pulled into last lyric
            t_end = min(raw_next - 0.08, t_start + 7.2)
            if t_end <= t_start + 0.4:
                continue

            target_n = row["syllables"]
            win_cands = [c for c in all_cands if (t_start - 0.14) <= c[0] < t_end]

            # Greedy top-salience selection with min separation 0.185s until we hit target_n!
            win_cands_by_score = sorted(win_cands, key=lambda x: x[1], reverse=True)
            chosen = []
            min_sep = 0.185 if target_n <= 13 else 0.165
            for cand in win_cands_by_score:
                if len(chosen) >= target_n:
                    break
                if all(abs(cand[0] - ch[0]) >= min_sep for ch in chosen):
                    chosen.append(cand)

            # If a soft/whispered or legato phrase fell short of target_n - 1, use line-relative dB floor!
            if len(chosen) < max(2, target_n - 1):
                chosen.sort(key=lambda x: x[0])
                f0_w = max(0, int(round(t_start * sr / hop)))
                f1_w = min(n_frames - 1, int(round(t_end * sr / hop)))
                line_rms = rms_db[f0_w:f1_w + 1]
                line_peak_db = float(np.max(line_rms)) if len(line_rms) > 0 else -25.0
                line_floor_db = max(-42.0, line_peak_db - 18.0)

                # Local vowel-onset envelope (not gated by global -25 dB threshold!)
                local_env = onset_env * 0.65 + rms_rise * 0.55 + pitch_jump_bonus
                extra_pts = []
                for fr in range(f0_w + 2, f1_w - 2):
                    if rms_db[fr] < line_floor_db:
                        continue
                    if local_env[fr] > local_env[fr - 1] and local_env[fr] >= local_env[fr + 1]:
                        t_e = float(frame_times[fr])
                        sc_e = float(local_env[fr]) * (0.5 + 0.5 * max(0.0, (rms_db[fr] - line_floor_db) / 18.0))
                        extra_pts.append((t_e, sc_e))
                extra_pts.sort(key=lambda x: x[1], reverse=True)
                for ep in extra_pts:
                    if len(chosen) >= target_n:
                        break
                    if all(abs(ep[0] - ch[0]) >= min_sep for ch in chosen):
                        chosen.append(ep)

            chosen.sort(key=lambda x: x[0])
            selected_events.extend(chosen)
    else:
        # Fallback without LRC: clean salience threshold + 0.19s min spacing
        by_score = sorted(all_cands, key=lambda x: x[1], reverse=True)
        for cand in by_score:
            if cand[1] < 0.09:
                continue
            if all(abs(cand[0] - ch[0]) >= 0.19 for ch in selected_events):
                selected_events.append(cand)

    # Final chronological sort & cross-boundary dedup (>= 0.175s)
    selected_events.sort(key=lambda x: x[0])
    merged = []
    for ev in selected_events:
        if merged and ev[0] - merged[-1][0] < 0.175:
            if ev[1] > merged[-1][1]:
                merged[-1] = ev
            continue
        merged.append(ev)

    # Normalize salience strengths cleanly to [0.40 .. 1.00]
    max_sc = max((x[1] for x in merged), default=1.0) or 1.0
    notes = []
    last_midi = 62
    for idx, (t_ev, sc) in enumerate(merged):
        fr = int(round(t_ev * sr / hop))
        next_t = merged[idx + 1][0] if idx + 1 < len(merged) else min(duration, t_ev + 0.8)
        end_fr = min(n_frames, max(fr + 7, int(round(min(t_ev + 0.22, next_t) * sr / hop))))
        pitch_slice = midi_smooth[min(n_frames - 1, fr + 1):end_fr]
        valid = pitch_slice[~np.isnan(pitch_slice)]
        if len(valid) > 0:
            midi_val = int(round(float(np.median(valid))))
            last_midi = midi_val
        else:
            midi_val = last_midi

        dur_end = next_t
        max_fr = min(n_frames, int(round(next_t * sr / hop)))
        for k in range(fr + 4, max_fr):
            if rms_db[k] < -29.0:
                dur_end = float(frame_times[k])
                break

        norm_str = float(min(1.0, max(0.40, (sc / max_sc) * 1.15)))
        notes.append({
            "time": round(float(t_ev), 4),
            "midi": int(midi_val),
            "duration": round(float(max(0.14, min(2.0, dur_end - t_ev))), 3),
            "strength": round(norm_str, 3),
            "source": "vocal",
            "isStrong": bool(norm_str > 0.68 or idx == 0 or (t_ev - merged[idx - 1][0] > 0.62)),
        })

    # Octave-error protection around singer's median vocal register
    if notes:
        med_midi = float(np.median([n["midi"] for n in notes]))
        for n in notes:
            if n["midi"] < med_midi - 9:
                n["midi"] += 12
            elif n["midi"] > med_midi + 15:
                n["midi"] -= 12

    print(f"[Vocals] Extracted {len(notes)} vowel-aligned vocal notes in {time.time() - t0:.1f}s", flush=True)
    return notes, vocal_active, frame_times, duration


def extract_instrumental_lead(
    other_path: Path,
    vocal_active,
    lrc_rows: list[dict],
    sr_proc: int = 22050,
    hop: int = 256,
):
    """
    Extract crisp guitar / wind-chime / strings lead notes from `other` stem
    ONLY inside clear non-vocal instrumental sections (intro, interlude, outro).
    """
    import librosa
    import numpy as np
    y, sr = librosa.load(str(other_path), sr=sr_proc, mono=True)
    rms = librosa.feature.rms(y=y, frame_length=2048, hop_length=hop)[0]
    rms_max = float(np.max(rms)) + 1e-9
    rms_db = 20.0 * np.log10(np.maximum(rms, 1e-9) / rms_max)

    # Mask out all active singing windows (+-0.55s buffer) so lead never intrudes on vocals
    n_v = len(vocal_active)
    dilate_f = int(round(0.55 * sr / hop))
    blocked = np.zeros(n_v, dtype=bool)
    for idx in np.where(vocal_active)[0]:
        blocked[max(0, idx - dilate_f):min(n_v, idx + dilate_f + 1)] = True

    S_mel = librosa.feature.melspectrogram(
        y=y, sr=sr, n_fft=2048, hop_length=hop, n_mels=64, fmin=150, fmax=5500
    )
    onset_env = librosa.onset.onset_strength(S=librosa.power_to_db(S_mel, ref=np.max), sr=sr, hop_length=hop)
    onset_env = onset_env / (float(np.max(onset_env)) + 1e-9)
    chroma = librosa.feature.chroma_cqt(y=y, sr=sr, hop_length=hop)

    onset_frames = librosa.onset.onset_detect(
        onset_envelope=onset_env,
        sr=sr,
        hop_length=hop,
        pre_max=4,
        post_max=4,
        pre_avg=14,
        post_avg=8,
        delta=0.11,
        wait=24,  # ~280ms clean musical arpeggio spacing
        backtrack=False,
    )

    notes = []
    for fr in onset_frames:
        fr = int(fr)
        if fr >= len(rms) or fr >= n_v or blocked[fr]:
            continue
        if rms_db[fr] < -30.0:
            continue
        t_ev = float(librosa.frames_to_time(fr, sr=sr, hop_length=hop))
        if t_ev < 0.25:
            continue
        ch_slice = chroma[:, fr:min(chroma.shape[1], fr + 6)]
        pc = int(np.argmax(np.mean(ch_slice, axis=1)))
        strength = float(min(1.0, max(0.38, onset_env[fr] * 1.45)))
        notes.append({
            "time": round(t_ev, 4),
            "midi": 60 + pc,
            "duration": 0.35,
            "strength": round(strength, 3),
            "source": "lead",
            "isStrong": bool(strength > 0.62),
        })

    print(f"[Lead] Extracted {len(notes)} clean instrumental lead notes (intro/interlude/outro)", flush=True)
    return notes


def extract_pure_drums(drums_path: Path, sr_proc: int = 22050, hop: int = 256):
    import librosa
    import numpy as np
    y, sr = librosa.load(str(drums_path), sr=sr_proc, mono=True)
    rms = librosa.feature.rms(y=y, frame_length=1024, hop_length=hop)[0]
    rms_max = float(np.max(rms)) + 1e-9

    S_kick = librosa.feature.melspectrogram(y=y, sr=sr, n_fft=2048, hop_length=hop, n_mels=16, fmin=35, fmax=170)
    S_snare = librosa.feature.melspectrogram(y=y, sr=sr, n_fft=2048, hop_length=hop, n_mels=48, fmin=220, fmax=5500)
    env_kick = librosa.onset.onset_strength(S=librosa.power_to_db(S_kick, ref=np.max), sr=sr, hop_length=hop)
    env_snare = librosa.onset.onset_strength(S=librosa.power_to_db(S_snare, ref=np.max), sr=sr, hop_length=hop)
    env_kick = env_kick / (float(np.max(env_kick)) + 1e-9)
    env_snare = env_snare / (float(np.max(env_snare)) + 1e-9)
    env_all = np.maximum(env_kick * 1.15, env_snare)

    tempo_arr, _ = librosa.beat.beat_track(onset_envelope=env_all, sr=sr, hop_length=hop)
    bpm = float(np.atleast_1d(tempo_arr)[0])
    while bpm > 130:
        bpm /= 2.0

    onset_frames = librosa.onset.onset_detect(
        onset_envelope=env_all,
        sr=sr,
        hop_length=hop,
        pre_max=4,
        post_max=4,
        pre_avg=10,
        post_avg=8,
        delta=0.11,
        wait=20,  # ~232ms
        backtrack=False,
    )

    hits = []
    for fr in onset_frames:
        fr = int(fr)
        if fr >= len(rms) or rms[fr] < rms_max * 0.045:
            continue
        t_ev = float(librosa.frames_to_time(fr, sr=sr, hop_length=hop))
        kv = float(env_kick[fr])
        sv = float(env_snare[fr])
        is_snare = sv >= kv * 0.92
        strength = min(1.0, max(0.35, max(kv, sv) * 1.25))
        hits.append({
            "time": round(t_ev, 4),
            "midi": 38 if is_snare else 36,
            "duration": 0.22,
            "strength": round(strength, 3),
            "source": "snare" if is_snare else "kick",
            "isStrong": bool(is_snare or strength > 0.68),
        })

    print(f"[Drums] Extracted {len(hits)} pure studio drum hits (BPM≈{bpm:.1f})", flush=True)
    return hits, bpm


def add_pitch_norms(notes: list[dict]) -> list[dict]:
    import numpy as np
    if not notes:
        return notes
    midis = [n["midi"] for n in notes]
    lo = float(np.percentile(midis, 5))
    hi = float(np.percentile(midis, 95))
    span = max(8.0, hi - lo)
    out = []
    for n in notes:
        item = dict(n)
        item["pitchNorm"] = round(max(0.0, min(1.0, (n["midi"] - lo) / span)), 3)
        out.append(item)
    return out


def export_standard_midi(melody_notes: list[dict], drum_hits: list[dict], bpm: float, midi_path: Path) -> None:
    import mido
    mid = mido.MidiFile(ticks_per_beat=480)
    tempo = mido.bpm2tempo(max(40.0, bpm))

    t_mel = mido.MidiTrack()
    mid.tracks.append(t_mel)
    t_mel.append(mido.MetaMessage("set_tempo", tempo=tempo, time=0))
    t_mel.append(mido.MetaMessage("track_name", name="AI Vocal & Lead Melody (V2)", time=0))
    t_mel.append(mido.Message("program_change", program=0, channel=0, time=0))

    raw_msgs = []
    for n in melody_notes:
        t_on = int(round(mido.second2tick(n["time"], 480, tempo)))
        t_off = max(t_on + 40, int(round(mido.second2tick(n["time"] + n.get("duration", 0.25), 480, tempo))))
        vel = max(50, min(127, int(round(n["strength"] * 120))))
        raw_msgs.append((t_on, 1, mido.Message("note_on", note=int(n["midi"]), velocity=vel, channel=0)))
        raw_msgs.append((t_off, 0, mido.Message("note_off", note=int(n["midi"]), velocity=0, channel=0)))
    raw_msgs.sort(key=lambda x: (x[0], x[1]))
    prev_tick = 0
    for tick, _, msg in raw_msgs:
        msg.time = max(0, tick - prev_tick)
        t_mel.append(msg)
        prev_tick = tick

    t_drm = mido.MidiTrack()
    mid.tracks.append(t_drm)
    t_drm.append(mido.MetaMessage("track_name", name="AI Pure Drums", time=0))
    drm_msgs = []
    for d in drum_hits:
        t_on = int(round(mido.second2tick(d["time"], 480, tempo)))
        vel = max(55, min(127, int(round(d["strength"] * 122))))
        drm_msgs.append((t_on, 1, mido.Message("note_on", note=int(d["midi"]), velocity=vel, channel=9)))
        drm_msgs.append((t_on + 80, 0, mido.Message("note_off", note=int(d["midi"]), velocity=0, channel=9)))
    drm_msgs.sort(key=lambda x: (x[0], x[1]))
    prev_tick = 0
    for tick, _, msg in drm_msgs:
        msg.time = max(0, tick - prev_tick)
        t_drm.append(msg)
        prev_tick = tick

    mid.save(str(midi_path))
    print(f"[MIDI] Saved standard MIDI -> {midi_path}", flush=True)


def main():
    parser = argparse.ArgumentParser(description="V2 AI stem separation + LRC-guided vowel-peak melody extractor")
    parser.add_argument("audio", type=Path, help="Input MP3/M4A/WAV file")
    parser.add_argument("--lrc", type=Path, default=None, help="Optional LRC file (auto-detected if sibling exists)")
    parser.add_argument("--cache-dir", type=Path, default=None, help="Cache directory for stems & pYIN")
    parser.add_argument("--out-chart", type=Path, default=None, help="Output .chart.json path")
    parser.add_argument("--out-midi", type=Path, default=None, help="Output .mid path")
    parser.add_argument("--device", type=str, default="auto", help="PyTorch device: auto (cuda->mps->cpu), cuda, mps, or cpu")
    args = parser.parse_args()

    audio_path = args.audio.resolve()
    lrc_path = args.lrc.resolve() if args.lrc else audio_path.with_suffix(".lrc")
    cache_dir = (args.cache_dir or (audio_path.parent / ".stem_cache" / audio_path.stem)).resolve()
    out_chart = (args.out_chart or audio_path.with_suffix(".chart.json")).resolve()
    out_midi = (args.out_midi or audio_path.with_name(f"{audio_path.stem}_AI主旋律.mid")).resolve()

    lrc_rows = parse_lrc_lines(lrc_path if lrc_path.exists() else None)
    print(f"[LRC] Loaded {len(lrc_rows)} sung lyric lines from {lrc_path.name if lrc_path.exists() else 'none'}", flush=True)

    wav_path = cache_dir / "source_44k.wav"
    decode_to_wav(audio_path, wav_path)
    stems = separate_stems(wav_path, cache_dir / "stems", device_req=args.device)

    vocal_notes, vocal_active, _, duration = extract_vocal_notes(stems["vocals"], cache_dir, lrc_rows)
    lead_notes = extract_instrumental_lead(stems["other"], vocal_active, lrc_rows)
    drum_hits, bpm = extract_pure_drums(stems["drums"])

    # Combine vocal notes + clean non-vocal instrumental lead
    vocal_melody = sorted(vocal_notes + lead_notes, key=lambda x: x["time"])
    clean_melody = []
    for n in vocal_melody:
        if clean_melody and n["time"] - clean_melody[-1]["time"] < 0.17:
            if n["source"] == "vocal" and clean_melody[-1]["source"] != "vocal":
                clean_melody[-1] = n
            continue
        clean_melody.append(n)

    hybrid = list(clean_melody)
    for d in drum_hits:
        if d["isStrong"] and all(abs(d["time"] - m["time"]) > 0.30 for m in clean_melody):
            hybrid.append(d)
    hybrid.sort(key=lambda x: x["time"])

    clean_melody = add_pitch_norms(clean_melody)
    drum_hits = add_pitch_norms(drum_hits)
    hybrid = add_pitch_norms(hybrid)

    export_standard_midi(clean_melody, drum_hits, bpm, out_midi)

    chart = {
        "version": 2,
        "engine": "demucs-htdemucs + vowel-peak + lrc-1to1",
        "title": audio_path.stem,
        "duration": round(duration, 3),
        "bpm": round(bpm, 2),
        "tracks": {
            "vocal_melody": clean_melody,
            "hybrid": hybrid,
            "drums_pure": drum_hits,
        },
    }
    out_chart.write_text(json.dumps(chart, ensure_ascii=False), encoding="utf-8")
    print(f"[Chart V2] Saved {out_chart} (vocal_melody={len(clean_melody)}, hybrid={len(hybrid)}, drums={len(drum_hits)})", flush=True)

    # Full line-by-line 1:1 audit!
    if lrc_rows:
        print("\n=== V2 LINE-BY-LINE 1:1 AUDIT (CHARS vs HITS) ===")
        tot_c, tot_h = 0, 0
        for i, row in enumerate(lrc_rows):
            t0 = row["time"]
            t1 = lrc_rows[i + 1]["time"] if i + 1 < len(lrc_rows) else t0 + 7.0
            t1 = min(t1 - 0.08, t0 + 7.2)
            cnt = len([x for x in clean_melody if (t0 - 0.15) <= x["time"] < t1])
            tot_c += row["syllables"]
            tot_h += cnt
            print(f"  {t0:6.2f}s..{t1:6.2f}s | chars={row['syllables']:2d} | hits={cnt:2d} (ratio={cnt/row['syllables']:.2f}) | {row['text'][:14]}")
        print(f"  TOTAL: chars={tot_c}, hits={tot_h} (overall ratio={tot_h/max(1,tot_c):.2f}x)")


if __name__ == "__main__":
    main()
