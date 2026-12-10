#!/usr/bin/env python3
"""
V3 Mandarin Singing Forced Alignment Pipeline using `qiuqiao/SOFA`.

Aligns separated Demucs `vocals.wav` directly to every Chinese character in `.lrc`
using SOFA's neural Mandarin singing model (`v1.0.0_mandarin_singing.ckpt`),
extracting the exact consonant/vowel boundaries and psychoacoustic P-center
(perceptual beat center) for every single sung Chinese character!
"""

from __future__ import annotations

import argparse
import json
import os
import re
import subprocess
import sys
import time
from pathlib import Path

import librosa
import mido
import numpy as np
import soundfile as sf
import textgrid
from pypinyin import Style, lazy_pinyin


def load_sofa_dict(dict_path: Path) -> dict[str, list[str]]:
    mapping = {}
    for line in dict_path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line:
            continue
        parts = line.split()
        if len(parts) >= 2:
            mapping[parts[0]] = parts[1:]
    return mapping


def parse_lrc_lines(lrc_path: Path) -> list[dict]:
    tag_re = re.compile(r"\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\]")
    credit_re = re.compile(r"^(词|曲|编曲|作词|作曲|制作人|混音|和声|吉他|弦乐)[:：]")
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
        for m in tags:
            t = int(m.group(1)) * 60 + int(m.group(2)) + int((m.group(3) or "0").ljust(3, "0")[:3]) / 1000.0
            if t < 1.5:
                continue
            chars = re.findall(r"[\u4e00-\u9fff]", txt)
            if chars:
                rows.append({"time": t, "text": txt, "chars": chars})
    rows.sort(key=lambda r: r["time"])
    return rows


def chars_to_sofa_pinyin(chars: list[str], vocab: dict[str, list[str]]) -> list[tuple[str, str]]:
    """Convert Chinese characters to valid opencpop-extension pinyin tokens."""
    # Common Mandarin polyphone disambiguations (e.g. "了" after verb-complement vs "了结")
    text = "".join(chars)
    raw_pys = list(lazy_pinyin(text, style=Style.NORMAL, v_to_u=False, errors=lambda x: ["a"] * len(x)))
    for phrase, offset, fixed_py in [
        ("晕开了", 2, "le"),
        ("开不了", 2, "liao"),
        ("去不了", 2, "liao"),
        ("了然", 0, "liao"),
    ]:
        start = 0
        while True:
            idx = text.find(phrase, start)
            if idx < 0:
                break
            if idx + offset < len(raw_pys):
                raw_pys[idx + offset] = fixed_py
            start = idx + 1
    pairs = []
    for ch, py in zip(chars, raw_pys):
        py_clean = re.sub(r"[^a-z]", "", py.lower())
        if py_clean == "ju":
            py_clean = "ju"
        if py_clean not in vocab:
            # Handle ü -> v or common opencpop variants
            alt = py_clean.replace("u", "v")
            if alt in vocab:
                py_clean = alt
            elif py_clean.startswith(("j", "q", "x", "y")) and py_clean.endswith("u") and (py_clean[:-1] + "v") in vocab:
                py_clean = py_clean[:-1] + "v"
            else:
                # Safe closest fallback
                py_clean = "a"
        pairs.append((ch, py_clean))
    return pairs


def export_standard_midi(melody_notes: list[dict], drum_hits: list[dict], bpm: float, midi_path: Path) -> None:
    mid = mido.MidiFile(ticks_per_beat=480)
    tempo = mido.bpm2tempo(max(40.0, bpm))

    t_mel = mido.MidiTrack()
    mid.tracks.append(t_mel)
    t_mel.append(mido.MetaMessage("set_tempo", tempo=tempo, time=0))
    t_mel.append(mido.MetaMessage("track_name", name="SOFA Aligned Vocal & Lead Melody (V3)", time=0))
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
    print(f"[MIDI V3] Saved SOFA-aligned MIDI -> {midi_path}", flush=True)


def main():
    parser = argparse.ArgumentParser(description="Run SOFA Mandarin singing forced alignment on Demucs vocals")
    parser.add_argument("--sofa-dir", type=Path, required=True)
    parser.add_argument("--ckpt", type=Path, required=True)
    parser.add_argument("--vocals", type=Path, required=True)
    parser.add_argument("--other", type=Path, default=None, help="Optional Demucs accompaniment stem for rich intro/interlude/outro lead notes")
    parser.add_argument("--lrc", type=Path, required=True)
    parser.add_argument("--chart", type=Path, required=True)
    parser.add_argument("--midi", type=Path, required=True)
    parser.add_argument("--pyin-cache", type=Path, required=True)
    parser.add_argument("--work-dir", type=Path, required=True)
    args = parser.parse_args()

    t_all = time.time()
    dict_path = args.sofa_dir / "dictionary" / "opencpop-extension.txt"
    vocab = load_sofa_dict(dict_path)
    lrc_rows = parse_lrc_lines(args.lrc)
    print(f"[SOFA] Loaded {len(vocab)} pinyin entries, {len(lrc_rows)} lyric lines", flush=True)

    # Load separated pure vocals (44.1kHz mono for SOFA)
    y_voc, sr = librosa.load(str(args.vocals), sr=44100, mono=True)
    total_dur = len(y_voc) / sr

    seg_dir = args.work_dir / "segments"
    seg_dir.mkdir(parents=True, exist_ok=True)
    # Clean previous segments
    for f in seg_dir.glob("*"):
        if f.is_file():
            f.unlink()
    tg_dir = seg_dir / "TextGrid"
    if tg_dir.exists():
        for f in tg_dir.glob("*"):
            if f.is_file():
                f.unlink()

    seg_meta = []
    for idx, row in enumerate(lrc_rows):
        t0 = row["time"]
        raw_next = lrc_rows[idx + 1]["time"] if idx + 1 < len(lrc_rows) else min(total_dur, t0 + 7.5)
        # Keep generous breath margin BEFORE line start, but cut strictly before next line starts
        # so trailing syllables never bleed onto the next phrase's opening downbeat!
        seg_start = max(0.0, t0 - 0.28)
        if idx + 1 < len(lrc_rows) and (raw_next - t0) < 8.8:
            seg_end = min(total_dur, raw_next - 0.05)
        else:
            seg_end = min(total_dur, t0 + 8.2)
        if seg_end <= seg_start + 0.5:
            continue

        pairs = chars_to_sofa_pinyin(row["chars"], vocab)
        seg_id = f"line_{idx:03d}"
        s0 = int(round(seg_start * sr))
        s1 = int(round(seg_end * sr))
        sf.write(str(seg_dir / f"{seg_id}.wav"), y_voc[s0:s1], sr, subtype="PCM_16")
        (seg_dir / f"{seg_id}.lab").write_text(" ".join(py for _, py in pairs), encoding="utf-8")
        seg_meta.append({
            "id": seg_id,
            "lineIndex": idx,
            "segStart": seg_start,
            "segEnd": seg_end,
            "lrcTime": t0,
            "text": row["text"],
            "pairs": pairs,
        })

    print(f"[SOFA] Prepared {len(seg_meta)} audio+lab segments -> running SOFA inference ...", flush=True)
    cmd = [
        sys.executable,
        str(args.sofa_dir / "infer.py"),
        "--ckpt", str(args.ckpt),
        "--folder", str(seg_dir),
        "--dictionary", str(dict_path),
        "--out_formats", "textgrid",
    ]
    env = dict(os.environ)
    env["PYTHONPATH"] = str(args.sofa_dir)
    subprocess.run(cmd, cwd=str(args.sofa_dir), env=env, check=True)

    # Load cached pYIN contour (22050Hz, hop=256) for exact MIDI pitch assignment
    pyin_data = np.load(str(args.pyin_cache))
    f0 = pyin_data["f0"]
    sr_pyin, hop_pyin = 22050, 256
    midi_contour = np.where(np.isnan(f0), np.nan, librosa.hz_to_midi(np.where(np.isnan(f0), 220.0, f0)))

    # Precompute high-resolution (~5.8ms) vocal RMS & onset envelopes for acoustic self-healing
    hop_v = 256
    voc_rms_env = librosa.feature.rms(y=y_voc, frame_length=1024, hop_length=hop_v)[0]
    voc_ons_env = librosa.onset.onset_strength(y=y_voc, sr=sr, hop_length=hop_v)

    def instant_voc_rms(t_sec: float) -> float:
        """Tight [-12ms, +28ms] vocal RMS right at the hit instant (never leaks into next syllable)."""
        a0 = max(0, int(round((t_sec - 0.012) * sr)))
        a1 = min(len(y_voc), max(a0 + 256, int(round((t_sec + 0.028) * sr))))
        return float(np.sqrt(np.mean(y_voc[a0:a1] ** 2))) if a1 > a0 else 0.0

    def find_vocal_rise(t_start: float, t_end: float, rms_thresh: float = 0.036) -> float | None:
        """Find first real vocal attack inside [t_start, t_end] where vocal RMS crosses rms_thresh."""
        f0_i = max(0, int(round(t_start * sr / hop_v)))
        f1_i = min(len(voc_rms_env) - 1, int(round(t_end * sr / hop_v)))
        for fi in range(f0_i, f1_i + 1):
            if voc_rms_env[fi] >= rms_thresh:
                # Refine within [fi-2, fi+3] toward local onset peak so hit lands on perceived P-center
                lo = max(f0_i, fi - 2)
                hi = min(f1_i, fi + 4)
                best_f = lo + int(np.argmax(voc_ons_env[lo:hi + 1]))
                # Ensure chosen frame itself has real vocal energy
                if voc_rms_env[best_f] < rms_thresh * 0.65:
                    best_f = fi
                return (best_f * hop_v) / sr
        return None

    def find_onset_peak_in(t_a: float, t_b: float, prefer_t: float | None = None) -> float | None:
        """Find strongest vocal onset peak in [t_a, t_b], mildly favoring prefer_t when close."""
        if t_b <= t_a + 0.03:
            return None
        f0_i = max(0, int(round(t_a * sr / hop_v)))
        f1_i = min(len(voc_ons_env) - 1, int(round(t_b * sr / hop_v)))
        if f1_i <= f0_i:
            return None
        seg_o = voc_ons_env[f0_i:f1_i + 1].copy()
        seg_r = voc_rms_env[f0_i:f1_i + 1]
        # Mask pure silence frames
        seg_o = np.where(seg_r >= 0.020, seg_o, 0.0)
        if float(np.max(seg_o)) <= 0.0:
            return None
        if prefer_t is not None:
            ts = (np.arange(f0_i, f1_i + 1) * hop_v) / sr
            weight = np.exp(-0.5 * ((ts - prefer_t) / 0.085) ** 2)
            best_rel = int(np.argmax(seg_o * (0.55 + 0.45 * weight)))
        else:
            best_rel = int(np.argmax(seg_o))
        return ((f0_i + best_rel) * hop_v) / sr

    # Parse every SOFA TextGrid -> exact per-character vowel P-center timestamp!
    sofa_vocal_notes = []
    last_midi = 62
    repaired_silent = 0
    repaired_collapsed = 0
    for meta in seg_meta:
        tg_file = tg_dir / f"{meta['id']}.TextGrid"
        if not tg_file.exists():
            tg_file = seg_dir / f"{meta['id']}.TextGrid"
        if not tg_file.exists():
            print(f"[SOFA WARN] Missing TextGrid for {meta['id']}", flush=True)
            continue

        tg = textgrid.TextGrid.fromFile(str(tg_file))
        words_tier = next((t for t in tg.tiers if "word" in t.name.lower()), tg.tiers[0])
        phones_tier = next((t for t in tg.tiers if "phone" in t.name.lower()), tg.tiers[-1])

        word_intervals = [iv for iv in words_tier if iv.mark.strip() and iv.mark.strip() not in ("SP", "AP", "sil", "sp")]
        phone_intervals = [iv for iv in phones_tier if iv.mark.strip() and iv.mark.strip() not in ("SP", "AP", "sil", "sp")]

        # Strictly match phones INSIDE [w_iv.minTime, w_iv.maxTime] (never swallow next word's consonant!)
        line_notes = []
        for w_idx, w_iv in enumerate(word_intervals):
            ch = meta["pairs"][w_idx][0] if w_idx < len(meta["pairs"]) else w_iv.mark.strip()
            py = w_iv.mark.strip()

            sub_phones = [
                p for p in phone_intervals
                if p.minTime >= w_iv.minTime - 0.0015 and p.maxTime <= w_iv.maxTime + 0.0015
            ]

            word_start_abs = meta["segStart"] + float(w_iv.minTime)
            word_end_abs = meta["segStart"] + float(w_iv.maxTime)

            if len(sub_phones) >= 2:
                # In Mandarin opencpop dictionary, phone[0] is initial consonant and phone[1] is vowel nucleus.
                # Clamp consonant duration to <= 0.20s so an anomalous consonant stretch never delays the hit!
                raw_vowel_abs = meta["segStart"] + float(sub_phones[1].minTime)
                vowel_start_abs = min(raw_vowel_abs, word_start_abs + 0.20)
                hit_time = word_start_abs * 0.15 + vowel_start_abs * 0.85
            else:
                vowel_start_abs = word_start_abs
                hit_time = word_start_abs

            raw_dur = max(0.0, word_end_abs - word_start_abs)
            vowel_dur = max(0.0, word_end_abs - vowel_start_abs)
            dur = max(0.05, min(2.2, raw_dur))
            s0 = max(0, int(round(vowel_start_abs * sr)))
            s1 = min(len(y_voc), max(s0 + 512, int(round(min(word_end_abs + 0.08, vowel_start_abs + 0.20) * sr))))
            local_rms = float(np.sqrt(np.mean(y_voc[s0:s1] ** 2))) if s1 > s0 else 0.0
            inst_rms = instant_voc_rms(hit_time)

            # Repair collapsed/silent trailing word (e.g. SOFA stretches prev word over both syllables and dumps last word at clip end)
            if (raw_dur < 0.045 or local_rms < 0.024) and line_notes and (line_notes[-1]["wordEnd"] - line_notes[-1]["vowelStart"]) > 0.70:
                prev = line_notes[-1]
                scan_a = prev["vowelStart"] + 0.30
                scan_b = min(word_start_abs - 0.05, prev["wordEnd"] - 0.06)
                if scan_b > scan_a + 0.12:
                    repaired_t = find_onset_peak_in(scan_a, scan_b)
                    if repaired_t is not None:
                        word_start_abs = repaired_t - 0.03
                        vowel_start_abs = repaired_t
                        hit_time = repaired_t
                        word_end_abs = max(repaired_t + 0.35, prev["wordEnd"])
                        prev["wordEnd"] = round(word_start_abs, 4)
                        prev["duration"] = round(max(0.15, prev["wordEnd"] - prev["time"]), 3)
                        dur = max(0.18, word_end_abs - hit_time)
                        raw_dur = dur
                        vowel_dur = dur
                        s0 = max(0, int(round(hit_time * sr)))
                        s1 = min(len(y_voc), s0 + int(0.18 * sr))
                        local_rms = float(np.sqrt(np.mean(y_voc[s0:s1] ** 2))) if s1 > s0 else 0.05
                        inst_rms = instant_voc_rms(hit_time)

            # Guard A: Repair ANY syllable (line-opening OR mid-line zero-initial like '而'/'晕' after pause)
            # that fires in vocal silence before the singer actually opens the note!
            if inst_rms < 0.022 and raw_dur >= 0.14:
                scan_hi = min(word_end_abs - 0.035, hit_time + 0.28)
                if scan_hi > hit_time + 0.04:
                    rise_t = find_vocal_rise(hit_time + 0.03, scan_hi, rms_thresh=0.034)
                    if rise_t is not None and rise_t - hit_time >= 0.038:
                        hit_time = rise_t
                        vowel_start_abs = rise_t
                        word_start_abs = min(word_start_abs, rise_t - 0.02)
                        inst_rms = instant_voc_rms(hit_time)
                        s0 = max(0, int(round(hit_time * sr)))
                        s1 = min(len(y_voc), s0 + int(0.16 * sr))
                        local_rms = float(np.sqrt(np.mean(y_voc[s0:s1] ** 2))) if s1 > s0 else local_rms
                        repaired_silent += 1

            # Lookup exact median pYIN MIDI pitch during the stable vowel core!
            fr0 = max(0, int(round(vowel_start_abs * sr_pyin / hop_pyin)))
            fr1 = min(len(midi_contour), max(fr0 + 4, int(round(min(word_end_abs, vowel_start_abs + 0.35) * sr_pyin / hop_pyin))))
            sl = midi_contour[fr0:fr1]
            valid = sl[~np.isnan(sl)]
            if len(valid) > 0:
                midi_val = int(round(float(np.median(valid))))
                last_midi = midi_val
            else:
                midi_val = last_midi

            line_notes.append({
                "time": round(hit_time, 4),
                "wordStart": round(word_start_abs, 4),
                "vowelStart": round(vowel_start_abs, 4),
                "wordEnd": round(word_end_abs, 4),
                "duration": round(max(0.10, dur), 3),
                "midi": int(midi_val),
                "char": ch,
                "pinyin": py,
                "lineIndex": meta["lineIndex"],
                "charIndex": w_idx,
                "rms": local_rms,
                "_instRms": inst_rms,
                "_vowelDur": vowel_dur,
                "_rawDur": raw_dur,
                "source": "vocal",
            })

        # Guard B: Repair collapsed-first / stretched-second adjacent syllable pair
        # (e.g. SOFA jams first syllable into leading silence [vowelDur=3ms, instRms=0.005] and stretches next syllable over BOTH!)
        # Require true vowel collapse or silence (never touch genuine loud 16th-note ornaments).
        for j in range(len(line_notes) - 1):
            a = line_notes[j]
            b = line_notes[j + 1]
            a_collapsed = (a["_instRms"] < 0.024 and (a["_vowelDur"] < 0.060 or a["_rawDur"] < 0.145))
            if a_collapsed and (b["time"] - a["time"]) < 0.195 and b["_rawDur"] > 0.46:
                a_rise = find_vocal_rise(a["time"] + 0.02, min(b["wordEnd"] - 0.26, a["time"] + 0.30), rms_thresh=0.032)
                if a_rise is not None:
                    b_peak = find_onset_peak_in(
                        a_rise + 0.21,
                        min(b["wordEnd"] - 0.10, a_rise + 0.46),
                        prefer_t=a_rise + 0.285,
                    )
                    if b_peak is not None and b_peak - a_rise >= 0.20:
                        a["time"] = round(a_rise, 4)
                        a["vowelStart"] = round(a_rise, 4)
                        a["wordStart"] = round(a_rise - 0.04, 4)
                        a["wordEnd"] = round(b_peak - 0.03, 4)
                        a["duration"] = round(max(0.16, a["wordEnd"] - a["wordStart"]), 3)
                        a["_instRms"] = instant_voc_rms(a_rise)
                        b["time"] = round(b_peak, 4)
                        b["vowelStart"] = round(b_peak, 4)
                        b["wordStart"] = round(b_peak - 0.03, 4)
                        b["duration"] = round(max(0.16, b["wordEnd"] - b["wordStart"]), 3)
                        b["_instRms"] = instant_voc_rms(b_peak)
                        repaired_collapsed += 1

        sofa_vocal_notes.extend(line_notes)

    if repaired_silent or repaired_collapsed:
        print(f"[SOFA HEAL] Guard A snapped {repaired_silent} silent onsets; Guard B split {repaired_collapsed} collapsed pairs", flush=True)

    # Sort & guard cross-segment overlaps (enforce >= 0.155s minimum separation only across adjacent segments)
    sofa_vocal_notes.sort(key=lambda x: x["time"])
    clean_vocal = []
    for n in sofa_vocal_notes:
        if clean_vocal and n["time"] - clean_vocal[-1]["time"] < 0.145:
            if n["lineIndex"] == clean_vocal[-1]["lineIndex"]:
                # Inside same phrase: genuine fast sung pair! Keep at least 145ms separation
                n["time"] = round(clean_vocal[-1]["time"] + 0.145, 4)
            elif n["charIndex"] == 0:
                # Never drop a new phrase's opening downbeat: pull previous line's trailing syllable slightly earlier
                clean_vocal[-1]["time"] = round(min(clean_vocal[-1]["time"], n["time"] - 0.15), 4)
            else:
                continue
        clean_vocal.append(n)

    # Guard C: Repeated-lyric acoustic consensus self-healing!
    # When the same lyric line repeats across Chorus 1/2/3 with identical vocal rhythm (RMS corr >= 0.86),
    # detect single-character SOFA slips (> 60ms from sibling consensus) and snap cleanly onto the true onset.
    lines_by_idx: dict[int, list[dict]] = {}
    for n in clean_vocal:
        lines_by_idx.setdefault(n["lineIndex"], []).append(n)
    groups_by_text: dict[str, list[list[dict]]] = {}
    for l_idx in sorted(lines_by_idx.keys()):
        ln = lines_by_idx[l_idx]
        txt = "".join(x["char"] for x in ln)
        if len(txt) >= 4:
            groups_by_text.setdefault(txt, []).append(ln)

    def xcorr_vocal_shift(t1s: float, t1e: float, t2_guess: float, rad_sec: float = 1.4) -> tuple[float, float]:
        f1s = max(0, int(round(t1s * sr / hop_v)))
        f1e = min(len(voc_rms_env), int(round(t1e * sr / hop_v)))
        if f1e - f1s < 20:
            return t2_guess - t1s, 0.0
        ref = voc_rms_env[f1s:f1e] - float(np.mean(voc_rms_env[f1s:f1e]))
        ref_norm = float(np.linalg.norm(ref)) + 1e-9
        f2c = int(round(t2_guess * sr / hop_v))
        rad = int(round(rad_sec * sr / hop_v))
        best_lag, best_corr = 0, -1.0
        for lag in range(-rad, rad + 1):
            s = f2c + lag
            e = s + len(ref)
            if s < 0 or e > len(voc_rms_env):
                continue
            seg = voc_rms_env[s:e]
            seg0 = seg - float(np.mean(seg))
            c = float(np.dot(ref, seg0)) / (ref_norm * (float(np.linalg.norm(seg0)) + 1e-9))
            if c > best_corr:
                best_corr = c
                best_lag = lag
        return ((f2c + best_lag) * hop_v) / sr - t1s, best_corr

    repaired_consensus = 0
    for txt, occs in groups_by_text.items():
        if len(occs) < 2:
            continue
        # Compute pairwise acoustic shift & correlation matrix
        n_occ = len(occs)
        shifts = {}
        corrs = {}
        for i in range(n_occ):
            t1s = occs[i][0]["time"] - 0.16
            t1e = occs[i][-1]["time"] + 0.55
            for j in range(n_occ):
                if i == j or len(occs[i]) != len(occs[j]):
                    continue
                sh, cc = xcorr_vocal_shift(t1s, t1e, occs[j][0]["time"] - 0.16)
                shifts[(i, j)] = sh
                corrs[(i, j)] = cc

        # Snapshot original times before consensus adjustment so order of iteration doesn't bias results
        orig_times = [[x["time"] for x in occ] for occ in occs]
        for i in range(n_occ):
            siblings = [j for j in range(n_occ) if j != i and corrs.get((j, i), 0.0) >= 0.86]
            if not siblings:
                continue
            L = len(occs[i])
            for c_idx in range(L):
                cur_t = orig_times[i][c_idx]
                preds = [orig_times[j][c_idx] + shifts[(j, i)] for j in siblings]
                if len(preds) >= 2:
                    # 3+ identical takes: robust median across all high-corr takes
                    target_t = float(np.median(preds + [cur_t]))
                else:
                    # Exactly 2 high-corr takes: only override when sibling aligns clearly better acoustically
                    sib_t = preds[0]
                    if abs(cur_t - sib_t) <= 0.055:
                        continue
                    f_cur = min(len(voc_ons_env) - 1, max(0, int(round(cur_t * sr / hop_v))))
                    f_sib = min(len(voc_ons_env) - 1, max(0, int(round(sib_t * sr / hop_v))))
                    ons_cur = float(np.max(voc_ons_env[max(0, f_cur - 4):min(len(voc_ons_env), f_cur + 5)]))
                    ons_sib = float(np.max(voc_ons_env[max(0, f_sib - 4):min(len(voc_ons_env), f_sib + 5)]))
                    rms_cur = instant_voc_rms(cur_t)
                    rms_sib = instant_voc_rms(sib_t)
                    # Prefer sibling if cur is silent OR sibling sits on a noticeably stronger local vocal onset
                    if rms_cur < 0.022 <= rms_sib or (ons_sib > ons_cur * 1.25 and rms_sib >= 0.025):
                        target_t = sib_t
                    else:
                        continue
                if abs(cur_t - target_t) > 0.055:
                    # Refine slightly within +/-28ms of consensus onto actual local vocal onset peak
                    refined = find_onset_peak_in(target_t - 0.028, target_t + 0.028, prefer_t=target_t)
                    final_t = refined if (refined is not None and instant_voc_rms(refined) >= 0.020) else target_t
                    # Guard monotonicity with neighbors
                    lo_bound = occs[i][c_idx - 1]["time"] + 0.145 if c_idx > 0 else final_t - 0.5
                    hi_bound = orig_times[i][c_idx + 1] - 0.145 if c_idx + 1 < L else final_t + 0.5
                    if lo_bound <= final_t <= hi_bound:
                        occs[i][c_idx]["time"] = round(final_t, 4)
                        occs[i][c_idx]["vowelStart"] = round(final_t, 4)
                        repaired_consensus += 1

    if repaired_consensus:
        print(f"[SOFA HEAL] Guard C healed {repaired_consensus} repeated-chorus outlier syllables via acoustic consensus", flush=True)

    # Re-sort after consensus healing & clean temporary internal fields
    clean_vocal.sort(key=lambda x: x["time"])

    # Normalize strengths & fold isolated pYIN octave glitches
    max_rms = max((x["rms"] for x in clean_vocal), default=0.1) or 0.1
    med_midi = float(np.median([x["midi"] for x in clean_vocal])) if clean_vocal else 62.0
    for idx, n in enumerate(clean_vocal):
        if n["midi"] < med_midi - 9:
            n["midi"] += 12
        elif n["midi"] > med_midi + 15:
            n["midi"] -= 12
        st = min(1.0, max(0.45, (n["rms"] / max_rms) * 1.35))
        n["strength"] = round(float(st), 3)
        n["isStrong"] = bool(n["charIndex"] == 0 or st > 0.72 or (idx > 0 and n["time"] - clean_vocal[idx - 1]["time"] > 0.65))
        n.pop("rms", None)
        n.pop("_instRms", None)
        n.pop("_vowelDur", None)
        n.pop("_rawDur", None)

    # Merge SOFA vocal characters with rich instrumental lead notes (intro/interlude/outro from Demucs other.wav) & drums
    existing_chart = json.loads(args.chart.read_text(encoding="utf-8"))
    drum_hits = existing_chart["tracks"]["drums_pure"]

    filtered_lead = []
    if args.other and args.other.exists():
        y_oth, sr_oth = librosa.load(str(args.other), sr=22050, mono=True)
        oenv_global = librosa.onset.onset_strength(y=y_oth, sr=sr_oth, hop_length=256)
        global_p85 = float(np.percentile(oenv_global, 85)) + 1e-6
        # Find all non-vocal instrumental spans (intro, true post-vocal interludes, outro up to music fadeout)
        inst_spans = []
        if clean_vocal:
            if clean_vocal[0]["time"] > 4.2:
                inst_spans.append(("intro", 3.60, clean_vocal[0]["time"] - 0.42))
            for k in range(len(clean_vocal) - 1):
                gap = clean_vocal[k + 1]["time"] - clean_vocal[k]["time"]
                if gap >= 3.0:
                    # Guard D: Give peak_pick ~0.25s pre-context while instant_voc_rms (>0.045) blocks held vocals!
                    sa = max(clean_vocal[k]["time"] + 0.52, clean_vocal[k].get("wordEnd", clean_vocal[k]["time"]) - 0.25)
                    sb = clean_vocal[k + 1]["time"] - 0.42
                    if sb - sa >= 0.75:
                        inst_spans.append(("interlude", sa, sb))
            last_v = clean_vocal[-1]["time"]
            last_we = clean_vocal[-1].get("wordEnd", last_v)
            if total_dur - last_v > 3.0:
                # Track real outro music until gentle fadeout, with 0.32s pre-context for peak_pick
                sa_out = max(last_v + 0.52, last_we - 0.32)
                inst_spans.append(("outro", sa_out, max(sa_out, total_dur - 4.2)))

        for span_name, sa, sb in inst_spans:
            if sb <= sa + 0.70:
                continue
            seg = y_oth[int(sa * sr_oth):int(sb * sr_oth)]
            if len(seg) < 4096:
                continue
            oenv = librosa.onset.onset_strength(y=seg, sr=sr_oth, hop_length=256)
            # Floor local normalization with global_p85 so quiet pads never amplify sub-1.0 noise into fake hits!
            p95 = max(float(np.percentile(oenv, 95)), global_p85 * 1.45) + 1e-6
            oenv_norm = oenv / p95
            is_short_fill = (span_name == "interlude" and (sb - sa) < 4.0)
            pick_delta = 0.22 if is_short_fill else 0.15
            # Wait=24 frames (~0.278s) aligns naturally to eighth-note arpeggios without clutter
            peaks = librosa.util.peak_pick(
                oenv_norm, pre_max=7, post_max=7, pre_avg=13, post_avg=13, delta=pick_delta, wait=24
            )
            chroma = librosa.feature.chroma_cqt(y=seg, sr=sr_oth, hop_length=256)
            rms_floor = 0.0055 if span_name == "outro" else 0.015
            min_raw_oenv = (global_p85 * 1.65) if is_short_fill else (0.85 if span_name == "outro" else max(1.00, global_p85 * 1.25))
            for p_idx in peaks:
                raw_o = float(oenv[int(p_idx)])
                if raw_o < min_raw_oenv:
                    continue
                t_abs = sa + (int(p_idx) * 256) / sr_oth
                # Never drop a lead hit on top of active held singing in vocals.wav!
                if instant_voc_rms(t_abs) > 0.045:
                    continue
                s0 = max(0, int(t_abs * sr_oth))
                s1 = min(len(y_oth), s0 + int(0.18 * sr_oth))
                r = float(np.sqrt(np.mean(y_oth[s0:s1] ** 2))) if s1 > s0 else 0.0
                if r < rms_floor:
                    continue
                if filtered_lead and t_abs - filtered_lead[-1]["time"] < 0.28:
                    continue
                c_frame = min(chroma.shape[1] - 1, int(p_idx) + 2)
                pc = int(np.argmax(chroma[:, c_frame]))
                # Place in warm middle-high melody register (MIDI 60..71)
                midi_guess = 60 + pc
                st = min(0.95, max(0.55, float(oenv_norm[int(p_idx)]) * 0.72 + 0.25))
                filtered_lead.append({
                    "time": round(t_abs, 4),
                    "duration": 0.36,
                    "midi": midi_guess,
                    "strength": round(st, 3),
                    "isStrong": bool(st > 0.74 or (not filtered_lead) or (t_abs - filtered_lead[-1]["time"] > 0.75)),
                    "source": "lead",
                })
        print(f"[SOFA] Extracted {len(filtered_lead)} Demucs accompaniment lead notes across {len(inst_spans)} instrumental spans", flush=True)
    else:
        lead_notes = [x for x in existing_chart["tracks"]["vocal_melody"] if x.get("source") == "lead"]
        for ln in lead_notes:
            if all(abs(ln["time"] - v["time"]) > 0.55 for v in clean_vocal):
                filtered_lead.append(ln)

    combined_melody = sorted(clean_vocal + filtered_lead, key=lambda x: x["time"])

    # Normalize pitchNorm across combined track
    midis = [x["midi"] for x in combined_melody]
    lo, hi = float(np.percentile(midis, 5)), float(np.percentile(midis, 95))
    span = max(8.0, hi - lo)
    for x in combined_melody:
        x["pitchNorm"] = round(max(0.0, min(1.0, (x["midi"] - lo) / span)), 3)

    hybrid = list(combined_melody)
    for d in drum_hits:
        if d.get("isStrong") and all(abs(d["time"] - m["time"]) > 0.30 for m in combined_melody):
            hybrid.append(d)
    hybrid.sort(key=lambda x: x["time"])

    bpm = existing_chart.get("bpm", 71.1)
    export_standard_midi(combined_melody, drum_hits, bpm, args.midi)

    chart_v3 = {
        "version": 3,
        "engine": "demucs-htdemucs + SOFA-mandarin-forced-alignment",
        "title": existing_chart.get("title", args.lrc.stem),
        "duration": existing_chart.get("duration", round(total_dur, 3)),
        "bpm": bpm,
        "tracks": {
            "vocal_melody": combined_melody,
            "hybrid": hybrid,
            "drums_pure": drum_hits,
        },
    }
    args.chart.write_text(json.dumps(chart_v3, ensure_ascii=False), encoding="utf-8")

    print(
        f"\n[SOFA V3 DONE in {time.time() - t_all:.1f}s] "
        f"Aligned {len(clean_vocal)} Mandarin characters + {len(filtered_lead)} lead notes = {len(combined_melody)} total!",
        flush=True,
    )
    print("\n=== SOFA CHARACTER-BY-CHARACTER AUDIT: LINE 1 ===")
    for n in [x for x in clean_vocal if x["lineIndex"] == 0]:
        print(
            f"  「{n['char']}」({n['pinyin']:>6s})  word={n['wordStart']:6.3f}s  vowel={n['vowelStart']:6.3f}s  "
            f"hit={n['time']:6.3f}s  dur={n['duration']:.2f}s  {librosa.midi_to_note(n['midi']):>4s}"
        )
    print("\n=== SOFA CHARACTER-BY-CHARACTER AUDIT: LINE 9 ===")
    for n in [x for x in clean_vocal if x["lineIndex"] == 8]:
        print(
            f"  「{n['char']}」({n['pinyin']:>6s})  word={n['wordStart']:6.3f}s  vowel={n['vowelStart']:6.3f}s  "
            f"hit={n['time']:6.3f}s  dur={n['duration']:.2f}s  {librosa.midi_to_note(n['midi']):>4s}"
        )


if __name__ == "__main__":
    main()
