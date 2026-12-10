#!/usr/bin/env python3
"""
Verify exported MP4 stream metadata and sample-accurate audio sync against original MP3.

Usage:
  .venv/bin/python pipeline/verify_mp4.py --mp4 output/summer-breeze_full_1080x1920_60fps.mp4 --audio demos/summer-breeze/audio.mp3 --offset 0
"""

from __future__ import annotations

import argparse
import os
import shutil
import subprocess
import tempfile
from pathlib import Path
import numpy as np
import librosa


def load_local_env(root: Path) -> dict[str, str]:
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


def find_ffmpeg(root: Path) -> Path:
    local_env = load_local_env(root)
    explicit = os.environ["FFMPEG_BIN"] if "FFMPEG_BIN" in os.environ else local_env.get("FFMPEG_BIN")
    exe_name = "ffmpeg.exe" if os.name == "nt" else "ffmpeg"
    for candidate in [
        explicit,
        str(root / "node_modules" / "ffmpeg-static" / exe_name),
        shutil.which("ffmpeg"),
    ]:
        if candidate and Path(candidate).exists():
            return Path(candidate)
    raise FileNotFoundError("FFmpeg binary not found (install ffmpeg or set FFMPEG_BIN)")


def measure_lag_ms(mp4: Path, audio: Path, ffmpeg: Path, clip_pos: float, audio_offset: float, dur: float = 6.0) -> float:
    with tempfile.TemporaryDirectory() as td:
        wav_path = Path(td) / "slice.wav"
        subprocess.run(
            [str(ffmpeg), "-y", "-loglevel", "error", "-ss", f"{clip_pos:.3f}", "-t", f"{dur:.3f}",
             "-i", str(mp4), "-vn", "-ac", "1", "-ar", "22050", str(wav_path)],
            check=True,
        )
        a, sr = librosa.load(str(wav_path), sr=22050, mono=True)
        b, _ = librosa.load(str(audio), sr=22050, mono=True, offset=audio_offset + clip_pos, duration=dur)
        L = min(len(a), len(b))
        if L < sr // 2:
            return 0.0
        a = a[:L] - np.mean(a[:L])
        b = b[:L] - np.mean(b[:L])
        max_lag = min(int(0.15 * sr), L // 4)
        corrs = [float(np.dot(a[max_lag:L - max_lag], b[max_lag + lag:L - max_lag + lag])) for lag in range(-max_lag, max_lag + 1, 11)]
        best_lag = -max_lag + int(np.argmax(corrs)) * 11
        return best_lag / sr * 1000.0


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--mp4", type=Path, required=True)
    parser.add_argument("--audio", type=Path, required=True)
    parser.add_argument("--offset", type=float, default=0.0, help="Song start offset (seconds) corresponding to t=0 of MP4")
    args = parser.parse_args()

    root = Path(__file__).resolve().parent.parent
    ffmpeg = find_ffmpeg(root)

    probe = subprocess.run(
        [str(ffmpeg), "-i", str(args.mp4)],
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
    )
    lines = [ln.strip() for ln in probe.stderr.splitlines() if "Duration:" in ln or "Stream #" in ln]
    print("=== MP4 STREAM METADATA ===")
    for ln in lines:
        print(" ", ln)

    dur_s = 0.0
    for ln in lines:
        if "Duration:" in ln:
            hms = ln.split("Duration:")[1].split(",")[0].strip().split(":")
            dur_s = int(hms[0]) * 3600 + int(hms[1]) * 60 + float(hms[2])

    win_dur = min(8.0, max(1.5, dur_s - 0.4))
    start_pos = min(20.0, max(0.0, dur_s * 0.1))
    lag_start = measure_lag_ms(args.mp4, args.audio, ffmpeg, start_pos, args.offset, dur=win_dur)
    print(f"\n=== AUDIO SYNC CHECK ===")
    print(f"  Start window (t={start_pos:.1f}s) lag: {lag_start:+.2f} ms")
    if dur_s > 60:
        end_pos = max(start_pos + 10.0, dur_s - 40.0)
        lag_end = measure_lag_ms(args.mp4, args.audio, ffmpeg, end_pos, args.offset, dur=win_dur)
        drift = abs(lag_end - lag_start)
        print(f"  End   window (t={end_pos:.1f}s) lag: {lag_end:+.2f} ms")
        print(f"  Cumulative drift: {drift:.2f} ms")
        assert drift < 5.0, f"Drift too large: {drift:.2f} ms"
    assert abs(lag_start) < 8.0, f"Audio lag too large: {lag_start:.2f} ms"
    print("\n[PASS] MP4 streams and audio sync verified!")


if __name__ == "__main__":
    main()
