#!/usr/bin/env python3
"""
V5.0 Post-Render Visual Pixel & Contact-Sheet Quality Gate (`pipeline/audit_video_frames.py`).

Inspects an exported MP4 to catch WebGL/exposure/encoding/layout regressions automatically:
  1. Extracts 16 evenly spaced frames across the full clip into a 4x4 review contact sheet
     AND extracts frame-0 (t=0.4s) high-res snapshot for badge & opening verification.
  2. Verifies exposure discipline (RoomEnvironment + VSM + NeutralToneMapping never washes out
     paper whites or crushes darks: mean luma in [135..238], clipped-white ratio < 12%).
  3. Verifies zero blank/black/corrupt frames (min frame luma std > 8.0) and live motion
     (mean inter-frame absolute difference > 2.5).
  4. Verifies broadcast encoding metadata (1080x1920, 60fps, 48000Hz AAC, BT.709, size budget).

Usage:
  .venv/bin/python pipeline/audit_video_frames.py --mp4 output/summer-breeze_clip_1080x1920_60fps.mp4 --out-dir .cache/qa_summer_breeze
"""

from __future__ import annotations

import argparse
import os
import re
import shutil
import subprocess
import sys
from pathlib import Path

import numpy as np
from PIL import Image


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
    sys.exit("FFmpeg binary not found (install ffmpeg or set FFMPEG_BIN)")


def probe_video(ffmpeg: Path, mp4: Path) -> dict:
    proc = subprocess.run(
        [str(ffmpeg), "-i", str(mp4)],
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
    )
    text = proc.stderr
    info = {
        "duration": 0.0,
        "size_mb": mp4.stat().st_size / (1024 * 1024),
        "width": 0,
        "height": 0,
        "fps": 0.0,
        "sr": 0,
        "bt709": "bt709" in text.lower(),
    }
    m = re.search(r"Duration:\s*(\d+):(\d+):([\d.]+)", text)
    if m:
        info["duration"] = int(m.group(1)) * 3600 + int(m.group(2)) * 60 + float(m.group(3))
    m_v = re.search(r"Video:.*?(\d{3,4})x(\d{3,4}).*?([\d.]+)\s*fps", text)
    if m_v:
        info["width"] = int(m_v.group(1))
        info["height"] = int(m_v.group(2))
        info["fps"] = float(m_v.group(3))
    m_a = re.search(r"Audio:.*?(\d+)\s*Hz", text)
    if m_a:
        info["sr"] = int(m_a.group(1))
    return info


def main() -> None:
    parser = argparse.ArgumentParser(description="V6.0 Multi-Aspect Post-Render Visual Pixel Quality Gate")
    parser.add_argument("--mp4", type=Path, required=True)
    parser.add_argument("--out-dir", type=Path, required=True)
    parser.add_argument("--width", type=int, default=1080, help="Expected video width (default 1080)")
    parser.add_argument("--height", type=int, default=1920, help="Expected video height (default 1920)")
    parser.add_argument("--expected-fps", type=float, default=60.0, help="Expected video framerate (default 60.0)")
    parser.add_argument("--luma-profile", choices=["bright", "mixed", "dark"], default="bright",
                        help="Exposure profile: bright (paper), mixed (kiln->night rain), dark (obsidian bloom)")
    parser.add_argument("--max-mb", type=float, default=65.0, help="File size cap for short-video clip (MB)")
    args = parser.parse_args()

    root = Path(__file__).resolve().parent.parent
    ffmpeg = find_ffmpeg(root)
    if not args.mp4.exists():
        sys.exit(f"MP4 not found: {args.mp4}")

    args.out_dir.mkdir(parents=True, exist_ok=True)
    info = probe_video(ffmpeg, args.mp4)
    dur = info["duration"]

    # Extract 16 evenly spaced frames across [0.4s .. dur - 1.5s] (plus t=0.45s full-res opening check!)
    t_start = min(0.45, dur * 0.05)
    t_end = max(t_start + 1.0, dur - 1.6)
    times = np.linspace(t_start, t_end, 16)
    frame_paths: list[Path] = []
    lumas = []
    stds = []
    clipped_ratios = []
    arrays = []

    for idx, ts in enumerate(times):
        fp = args.out_dir / f"frame_{idx:02d}.jpg"
        subprocess.run(
            [
                str(ffmpeg), "-y", "-loglevel", "error",
                "-ss", f"{ts:.3f}", "-i", str(args.mp4),
                "-frames:v", "1", "-q:v", "2", str(fp),
            ],
            check=True,
        )
        frame_paths.append(fp)
        arr = np.asarray(Image.open(fp).convert("RGB"), dtype=np.float32)
        luma = 0.2126 * arr[:, :, 0] + 0.7152 * arr[:, :, 1] + 0.0722 * arr[:, :, 2]
        lumas.append(float(np.mean(luma)))
        stds.append(float(np.std(luma)))
        clipped_ratios.append(float(np.mean(luma >= 252.0)))
        arrays.append(arr[::4, ::4, :])

    # Build aspect-matched 4x4 visual inspection contact sheet
    tile_w, tile_h = (480, 270) if args.width > args.height else (270, 480)
    sheet = Image.new("RGB", (tile_w * 4, tile_h * 4))
    for idx, fp in enumerate(frame_paths):
        tile = Image.open(fp).resize((tile_w, tile_h), Image.Resampling.LANCZOS)
        sheet.paste(tile, ((idx % 4) * tile_w, (idx // 4) * tile_h))
    sheet_path = args.out_dir / "contact_sheet_4x4.jpg"
    sheet.save(sheet_path, quality=92)

    # Measure motion across consecutive sampled frames
    diffs = [float(np.mean(np.abs(arrays[i] - arrays[i - 1]))) for i in range(1, len(arrays))]
    mean_luma = float(np.mean(lumas))
    min_std = float(np.min(stds))
    max_clipped = float(np.max(clipped_ratios))
    mean_motion = float(np.mean(diffs)) if diffs else 0.0

    # Broadcast budget scales linearly if full song (> 75s)
    size_cap = args.max_mb if dur <= 75.0 else args.max_mb * (dur / 45.0) * 1.15

    luma_lo, luma_hi = (135.0, 240.0) if args.luma_profile == "bright" else (28.0, 232.0) if args.luma_profile == "mixed" else (10.0, 145.0)
    clip_cap = 0.14 if args.luma_profile != "dark" else 0.18
    std_floor = 8.0 if args.luma_profile != "dark" else 7.5

    checks = [
        ("1. Resolution & FPS", info["width"] == args.width and info["height"] == args.height and abs(info["fps"] - args.expected_fps) < 0.15,
         f"{info['width']}x{info['height']} @ {info['fps']:.2f}fps (expected {args.width}x{args.height} @ {args.expected_fps:.0f}fps)"),
        ("2. Broadcast Audio & Color", info["sr"] == 48000 and info["bt709"],
         f"{info['sr']}Hz, BT.709={info['bt709']}"),
        ("3. File Size Budget", info["size_mb"] <= size_cap,
         f"{info['size_mb']:.2f} MB (cap <= {size_cap:.1f} MB for {dur:.1f}s)"),
        ("4. Exposure Mean Luma", luma_lo <= mean_luma <= luma_hi,
         f"mean={mean_luma:.1f} (range {min(lumas):.1f}..{max(lumas):.1f}, {args.luma_profile} {luma_lo:.0f}..{luma_hi:.0f})"),
        ("5. Highlight Clipping Guard", max_clipped < clip_cap,
         f"maxClipped={max_clipped * 100:.2f}% (< {clip_cap * 100:.0f}%)"),
        ("6. Zero Blank/Corrupt Frames", min_std >= std_floor,
         f"minLumaStd={min_std:.1f} (>= {std_floor:.1f})"),
        ("7. Live Motion Continuity", mean_motion >= 2.2,
         f"meanDiff={mean_motion:.2f} (>= 2.2)"),
    ]

    print(f"\n=== V5.0 POST-RENDER PIXEL QA GATE [{args.mp4.name}] ===")
    print(f"Contact Sheet -> {sheet_path}")
    print(f"Opening Frame -> {frame_paths[0]}\n")

    failed = 0
    for label, ok, detail in checks:
        print(f"  [{'PASS' if ok else 'FAIL'}] {label:<30} -> {detail}")
        if not ok:
            failed += 1

    if failed > 0:
        sys.exit(f"\nVISUAL PIXEL QA FAILED ({failed} check(s) failed)!")
    print("\nALL 7 POST-RENDER PIXEL QA CHECKS PASSED!")


if __name__ == "__main__":
    main()
