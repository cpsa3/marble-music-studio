#!/usr/bin/env python3
"""
Cross-platform idempotent setup for qiuqiao/SOFA Mandarin singing forced aligner.

Works uniformly on macOS, Linux, and Windows using Python's standard library (zero bash/curl/unzip
dependencies):
  1. Clones `qiuqiao/SOFA` into `models/SOFA` if absent
  2. Downloads & safely extracts `v1.0.0_mandarin_singing.ckpt` (with zip-slip containment guard)
  3. Patches `modules/utils/load_wav.py` to use `soundfile.read` (compatible with torchaudio>=2.10)
  4. Patches `modules/rmvpe/spec.py` so `mel_basis` matches CUDA / MPS / CPU tensor devices

Usage:
  npm run setup:sofa
  python pipeline/setup_sofa.py
"""

from __future__ import annotations

import argparse
import shutil
import subprocess
import sys
import urllib.request
import zipfile
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent
SOFA_REPO_URL = "https://github.com/qiuqiao/SOFA.git"
SOFA_CKPT_URL = "https://github.com/qiuqiao/SOFA/releases/download/v1.0.0/v1.0.0_mandarin_singing.zip"
CKPT_FILENAME = "v1.0.0_mandarin_singing.ckpt"

LOAD_WAV_PATCH = '''import importlib
import librosa
import torch


def check_and_import(package_name):
    try:
        module = importlib.import_module(package_name)
        globals()[package_name] = module
        print(f"'{package_name}' installed and imported.")
        return True, module
    except ImportError:
        print(f"'{package_name}' not installed.")
        return False, None


installed_torchaudio, torchaudio = check_and_import("torchaudio")
resample_transform_dict = {}


def load_wav(path, device, sample_rate=None):
    import soundfile as sf
    data, sr = sf.read(str(path), dtype="float32", always_2d=True)
    waveform = torch.from_numpy(data.T)
    if sample_rate != sr and sample_rate is not None:
        if installed_torchaudio:
            global resample_transform_dict
            if sr not in resample_transform_dict:
                resample_transform_dict[sr] = torchaudio.transforms.Resample(sr, sample_rate)
            waveform = resample_transform_dict[sr](waveform)
        else:
            w, _ = librosa.load(path, sr=sample_rate, mono=True)
            return torch.from_numpy(w).to(device)
    return waveform[0].to(device)
'''


def safe_extract_zip(zip_path: Path, target_dir: Path) -> list[Path]:
    """Extract a zip archive into target_dir while rejecting path-traversal (zip-slip) entries."""
    target_real = target_dir.resolve()
    target_real.mkdir(parents=True, exist_ok=True)
    extracted: list[Path] = []
    with zipfile.ZipFile(zip_path, "r") as zf:
        for info in zf.infolist():
            dest = (target_real / info.filename).resolve()
            try:
                dest.relative_to(target_real)
            except ValueError as exc:
                raise ValueError(f"Unsafe zip entry outside target directory: {info.filename}") from exc
            if info.is_dir():
                dest.mkdir(parents=True, exist_ok=True)
                continue
            dest.parent.mkdir(parents=True, exist_ok=True)
            with zf.open(info, "r") as src, open(dest, "wb") as dst:
                shutil.copyfileobj(src, dst)
            extracted.append(dest)
    return extracted


def apply_sofa_patches(sofa_dir: Path) -> dict[str, bool]:
    """Apply cross-platform soundfile & GPU-device patches idempotently to an existing SOFA checkout."""
    load_wav_py = sofa_dir / "modules" / "utils" / "load_wav.py"
    load_wav_py.parent.mkdir(parents=True, exist_ok=True)
    load_wav_py.write_text(LOAD_WAV_PATCH, encoding="utf-8")

    spec_py = sofa_dir / "modules" / "rmvpe" / "spec.py"
    spec_patched = False
    if spec_py.is_file():
        txt = spec_py.read_text(encoding="utf-8")
        old = "mel_output = torch.matmul(self.mel_basis, magnitude)"
        new = "mel_output = torch.matmul(self.mel_basis.to(magnitude.device), magnitude)"
        if old in txt:
            spec_py.write_text(txt.replace(old, new), encoding="utf-8")
            spec_patched = True
            print("[SOFA Setup] Applied cross-device (CUDA/MPS/CPU) patch to modules/rmvpe/spec.py")
        elif new in txt:
            print("[SOFA Setup] modules/rmvpe/spec.py device patch already applied")
        else:
            print("[SOFA Setup] Warning: upstream modules/rmvpe/spec.py changed; mel_basis line not found")
    else:
        print(f"[SOFA Setup] Warning: {spec_py} not found; skipped mel_basis patch")
    return {"load_wav": True, "spec": spec_patched}


def download_file(url: str, dest: Path) -> None:
    dest.parent.mkdir(parents=True, exist_ok=True)
    tmp = dest.with_suffix(dest.suffix + ".part")
    req = urllib.request.Request(url, headers={"User-Agent": "marble-music-studio/1.0"})
    try:
        with urllib.request.urlopen(req, timeout=120) as resp, open(tmp, "wb") as out:
            shutil.copyfileobj(resp, out)
        tmp.replace(dest)
    except BaseException:
        if tmp.exists():
            tmp.unlink()
        raise


def main() -> None:
    parser = argparse.ArgumentParser(description="Cross-platform setup for qiuqiao/SOFA Mandarin singing forced aligner")
    parser.add_argument("--sofa-dir", type=Path, default=ROOT_DIR / "models" / "SOFA", help="Target SOFA directory")
    parser.add_argument("--patch-only", action="store_true", help="Only apply patches to an existing SOFA directory")
    args = parser.parse_args()

    sofa_dir = args.sofa_dir.resolve()
    ckpt_dir = sofa_dir / "ckpt"
    ckpt_file = ckpt_dir / CKPT_FILENAME

    if not args.patch_only:
        sofa_dir.parent.mkdir(parents=True, exist_ok=True)
        if not sofa_dir.exists():
            git_bin = shutil.which("git")
            if not git_bin:
                sys.exit("[SOFA Setup ERROR] `git` executable not found in PATH.")
            print(f"[SOFA Setup] Cloning qiuqiao/SOFA into {sofa_dir} ...", flush=True)
            subprocess.run([git_bin, "clone", "--depth", "1", SOFA_REPO_URL, str(sofa_dir)], check=True)

        if not ckpt_file.is_file():
            print(f"[SOFA Setup] Downloading Mandarin singing checkpoint ({CKPT_FILENAME}) ...", flush=True)
            zip_path = ckpt_dir / "ckpt.zip"
            download_file(SOFA_CKPT_URL, zip_path)
            try:
                safe_extract_zip(zip_path, ckpt_dir)
            finally:
                if zip_path.exists():
                    zip_path.unlink()

    apply_sofa_patches(sofa_dir)
    print(f"[SOFA Setup] Ready: {ckpt_file}", flush=True)


if __name__ == "__main__":
    main()
