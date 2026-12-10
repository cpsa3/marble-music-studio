#!/usr/bin/env python3
"""
V4 Deterministic Material ASMR Micro-SFX (Foley) Synthesizer for Marble Music Studio.

Synthesizes sample-accurate (48 kHz stereo float32) tactile micro-percussion pitched
harmonically to each hit's MIDI note and obstacle material (Song porcelain clink,
guzheng silk pluck, rosewood marimba, oil-paper raindrop, bamboo fan snap, clay pop),
with subtle spatial stereo panning matching the marble's horizontal screen coordinate.

Designed to sit delicately underneath the master track (~ -19.5 dB) so the viewer's
auditory cortex locks visual marble impacts to physical sound production without ever
competing with the original vocals or triggering clipping.
"""

from __future__ import annotations

import argparse
import json
import math
from pathlib import Path

import numpy as np
from scipy.io import wavfile


def midi_to_hz(midi: float) -> float:
    return 440.0 * (2.0 ** ((midi - 69.0) / 12.0))


def bandpass_noise(rng: np.random.Generator, n: int, sr: int, f_lo: float, f_hi: float) -> np.ndarray:
    """Deterministic zero-phase FFT bandpass-filtered white noise burst."""
    if n <= 4:
        return np.zeros(n, dtype=np.float64)
    x = rng.standard_normal(n)
    spec = np.fft.rfft(x)
    freqs = np.fft.rfftfreq(n, 1.0 / sr)
    # Smooth cosine-tapered passband to avoid metallic ringing
    mask = np.zeros_like(freqs)
    in_band = (freqs >= f_lo) & (freqs <= f_hi)
    if np.any(in_band):
        center = 0.5 * (f_lo + f_hi)
        half_w = max(1.0, 0.5 * (f_hi - f_lo))
        dist = np.abs(freqs[in_band] - center) / half_w
        mask[in_band] = 0.5 * (1.0 + np.cos(np.pi * np.clip(dist, 0.0, 1.0)))
    y = np.fft.irfft(spec * mask, n=n)
    mx = float(np.max(np.abs(y))) + 1e-9
    return y / mx


def clamp_pleasant_midi(midi: float, lo: float = 64.0, hi: float = 86.0) -> float:
    m = float(midi)
    while m < lo:
        m += 12.0
    while m > hi:
        m -= 12.0
    return m


def synth_hit(hit_type: str, midi: float, strength: float, is_strong: bool, sr: int, seed: int, timbre: str = "auto") -> np.ndarray:
    """Synthesize a single tactile, material-matched micro-SFX impulse (mono float64)."""
    rng = np.random.default_rng(seed)
    dur_s = 0.34 if timbre == "nocturne_grand_piano" else (0.28 if timbre in ("crystal_harp", "brass_horology") else 0.22)
    n = int(round(dur_s * sr))
    t = np.arange(n, dtype=np.float64) / sr
    # Smooth 1.2ms attack ramp to prevent digital clicks
    atk = np.minimum(1.0, t / 0.0012)
    amp = (0.72 + 0.38 * float(np.clip(strength, 0.2, 1.0))) * (1.16 if is_strong else 0.90)

    # V8.0 Dedicated Style-Linked Acoustic Timbres!
    if timbre == "wooden_marimba":
        # S4 Paper Diorama: warm laminated rosewood/birch marimba + sunlit glass wind-chime on strong hits!
        f0 = midi_to_hz(clamp_pleasant_midi(midi + 12.0, 58.0, 82.0))
        sig = (
            0.74 * np.sin(2.0 * np.pi * f0 * t) * np.exp(-t * 17.5)
            + 0.20 * np.sin(2.0 * np.pi * (f0 * 3.98) * t + 0.25) * np.exp(-t * 58.0)
            + 0.12 * np.sin(2.0 * np.pi * (f0 * 2.0) * t + 0.1) * np.exp(-t * 36.0)
        )
        mallet = bandpass_noise(rng, n, sr, 950.0, 2900.0) * np.exp(-t * 170.0) * 0.22
        sig += mallet
        if is_strong:
            # Delicate glass wind-chime ("风铃") harmonic shimmer
            fc = midi_to_hz(clamp_pleasant_midi(midi + 24.0, 79.0, 96.0))
            sig += (
                0.22 * np.sin(2.0 * np.pi * fc * t) * np.exp(-t * 14.0)
                + 0.10 * np.sin(2.0 * np.pi * (fc * 2.756) * t) * np.exp(-t * 38.0)
            )
        sig = sig * atk * amp
        mx = float(np.max(np.abs(sig))) + 1e-9
        return (sig / mx) * (0.68 if is_strong else 0.52)

    if timbre == "brass_horology":
        # S2 Obsidian Horology: Swiss watch escapement detent click + warm satin-brass Helmholtz pipe chime!
        f0 = midi_to_hz(clamp_pleasant_midi(midi + 12.0, 62.0, 84.0))
        tube = (
            0.64 * np.sin(2.0 * np.pi * f0 * t) * np.exp(-t * 13.5)
            + 0.24 * np.sin(2.0 * np.pi * (f0 * 2.0) * t + 0.3) * np.exp(-t * 28.0)
            + 0.14 * np.sin(2.0 * np.pi * (f0 * 3.01) * t + 0.8) * np.exp(-t * 48.0)
        )
        escapement_tick = bandpass_noise(rng, n, sr, 3600.0, 8200.0) * np.exp(-t * 340.0) * 0.34
        sig = (tube + escapement_tick) * atk * amp
        mx = float(np.max(np.abs(sig))) + 1e-9
        return (sig / mx) * (0.68 if is_strong else 0.52)

    if timbre == "crystal_harp":
        # S8 Orbital Astrolabe: shimmering quartz crystal harp + celestial celesta octave overtone!
        f0 = midi_to_hz(clamp_pleasant_midi(midi + 12.0, 67.0, 91.0))
        sig = (
            0.58 * np.sin(2.0 * np.pi * f0 * t) * np.exp(-t * 10.5)
            + 0.26 * np.sin(2.0 * np.pi * (f0 * 2.0) * t + 0.2) * np.exp(-t * 18.0)
            + 0.16 * np.sin(2.0 * np.pi * (f0 * 2.756) * t + 0.6) * np.exp(-t * 36.0)
            + 0.08 * np.sin(2.0 * np.pi * (f0 * 4.0) * t) * np.exp(-t * 54.0)
        )
        sparkle = bandpass_noise(rng, n, sr, 4200.0, 9200.0) * np.exp(-t * 280.0) * 0.20
        sig = (sig + sparkle) * atk * amp
        mx = float(np.max(np.abs(sig))) + 1e-9
        return (sig / mx) * (0.68 if is_strong else 0.52)

    if timbre == "raindrop_kalimba":
        # S5 Jiangnan Rain-Lotus Mirror: authentic Minnaert water-droplet upward chirp + warm hollow kalimba tine + bamboo tap!
        f0 = midi_to_hz(clamp_pleasant_midi(midi + 12.0, 65.0, 86.0))
        f_sweep = f0 * (0.78 + 0.54 * (1.0 - np.exp(-t * 62.0)))
        phase = 2.0 * np.pi * np.cumsum(f_sweep) / sr
        droplet = 0.42 * np.sin(phase) * np.exp(-t * 38.0)
        kalimba = (
            0.56 * np.sin(2.0 * np.pi * f0 * t) * np.exp(-t * 14.5)
            + 0.20 * np.sin(2.0 * np.pi * (f0 * 2.92) * t + 0.25) * np.exp(-t * 42.0)
            + 0.08 * np.sin(2.0 * np.pi * (f0 * 5.40) * t + 0.6) * np.exp(-t * 82.0)
        )
        tine_pluck = bandpass_noise(rng, n, sr, 2200.0, 5400.0) * np.exp(-t * 250.0) * 0.16
        sig = kalimba + droplet + tine_pluck
        if is_strong:
            # Subtle hollow bamboo shishi-odoshi resonance on downbeats!
            fb = midi_to_hz(clamp_pleasant_midi(midi, 52.0, 67.0))
            sig += 0.22 * np.sin(2.0 * np.pi * fb * t) * np.exp(-t * 28.0)
        sig = sig * atk * amp
        mx = float(np.max(np.abs(sig))) + 1e-9
        return (sig / mx) * (0.68 if is_strong else 0.52)

    if timbre == "nocturne_grand_piano":
        # Concert Grand Piano (used by Moonlit Nocturne & classical piano themes):
        #   1) Authentic felt-hammer grand piano modal harmonics (slight string stiffness inharmonicity B=0.00032)
        #   2) Intimate wooden keybed tactile "thock" (soft felt-hammer strike)
        #   3) Soft harp-body air resonance + restrained high harmonic shimmer on C7 crimson leading tones!
        if hit_type == "pianoBass":
            f0 = midi_to_hz(clamp_pleasant_midi(midi, 41.0, 56.0))
            decay = 8.2
        elif hit_type == "pianoSparkle":
            f0 = midi_to_hz(clamp_pleasant_midi(midi, 67.0, 90.0))
            decay = 13.5
        else:
            f0 = midi_to_hz(clamp_pleasant_midi(midi, 53.0, 82.0))
            decay = 10.2

        # Real concert-grand string inharmonicity: f_k = k * f0 * sqrt(1 + B * k^2)
        B = 0.00032
        sig = np.zeros(n, dtype=np.float64)
        for k, weight in ((1, 0.62), (2, 0.26), (3, 0.13), (4, 0.065), (5, 0.030)):
            fk = k * f0 * math.sqrt(1.0 + B * k * k)
            if fk < sr * 0.45:
                sig += weight * np.sin(2.0 * np.pi * fk * t + 0.18 * k) * np.exp(-t * (decay * (0.85 + 0.38 * k)))

        # Intimate wooden keybed felt-hammer "thock" (420..1850 Hz warm woody transient)
        wood_thock = bandpass_noise(rng, n, sr, 420.0, 1850.0) * np.exp(-t * 195.0) * 0.26
        felt_touch = bandpass_noise(rng, n, sr, 1800.0, 4400.0) * np.exp(-t * 280.0) * 0.10
        sig += wood_thock + felt_touch

        if hit_type == "pianoCrimson":
            # Subtle crystalline bell-overtone sigh on C7 E♮ leading-tone accents
            f_hi = midi_to_hz(clamp_pleasant_midi(midi + 12.0, 76.0, 88.0))
            sig += 0.20 * np.sin(2.0 * np.pi * f_hi * t) * np.exp(-t * 7.8)

        sig = sig * atk * amp
        mx = float(np.max(np.abs(sig))) + 1e-9
        gain = 0.66 if is_strong else (0.46 if hit_type in ("pianoBass", "pianoSparkle") else 0.54)
        return (sig / mx) * gain

    if timbre == "crystal_shatter":
        # V12 S7 Smash-Hit Crystal Gothic Corridor:
        #   1) Heavy mirror-steel ball impact sub-thud (weight & velocity!)
        #   2) Pitched musical crystal-glass prism chime (1 : 2.32 : 4.18 glass-bar modal harmonics!)
        #   3) Deterministic cascading micro-glass shard tinkles (ASMR crystalline scatter tail!)
        f0 = midi_to_hz(clamp_pleasant_midi(midi + 12.0, 67.0, 91.0))
        # Crisp crystal glass body chime locked to exact vocal/melody pitch
        glass_chime = (
            0.52 * np.sin(2.0 * np.pi * f0 * t) * np.exp(-t * 14.5)
            + 0.24 * np.sin(2.0 * np.pi * (f0 * 2.32) * t + 0.3) * np.exp(-t * 28.0)
            + 0.14 * np.sin(2.0 * np.pi * (f0 * 4.18) * t + 0.9) * np.exp(-t * 54.0)
        )
        # Heavy steel-ball contact click + restrained sub-bass impact weight
        f_sub = 98.0 + 48.0 * np.exp(-t * 70.0)
        sub_phase = 2.0 * np.pi * np.cumsum(f_sub) / sr
        steel_weight = 0.28 * np.sin(sub_phase) * np.exp(-t * 36.0)
        strike_crack = bandpass_noise(rng, n, sr, 3400.0, 9800.0) * np.exp(-t * 290.0) * 0.34
        sig = glass_chime + steel_weight + strike_crack

        # Cascading micro-crystal shard tinkles (6..9 delicate shimmering pings staggered across 8..135ms!)
        shard_count = 9 if is_strong else 6
        for k in range(shard_count):
            delay_s = 0.008 + float(rng.uniform(0.0, 0.115))
            f_sh = f0 * float(rng.choice([1.5, 2.0, 2.5, 3.0, 3.5, 4.0])) * float(rng.uniform(0.985, 1.015))
            f_sh = min(11500.0, max(1800.0, f_sh))
            dt_sh = np.maximum(0.0, t - delay_s)
            mask_sh = t >= delay_s
            sh_amp = float(rng.uniform(0.055, 0.115)) * (1.25 if is_strong else 1.0)
            sig += np.where(mask_sh, sh_amp * np.sin(2.0 * np.pi * f_sh * dt_sh) * np.exp(-dt_sh * 58.0), 0.0)

        sig = sig * atk * amp
        mx = float(np.max(np.abs(sig))) + 1e-9
        return (sig / mx) * (0.72 if is_strong else 0.54)

    if timbre == "synth_pluck":
        # S7 Cyber-Voxel Coaster: crisp 8-bit retro pixel chiptune transient (band-limited 25% pulse) + sleek FM cyber-synth pluck!
        f0 = midi_to_hz(clamp_pleasant_midi(midi + 12.0, 60.0, 84.0))
        # Band-limited 8-bit pulse harmonics (warm retro arcade crunch without harsh aliasing!)
        chip_pulse = (
            0.44 * np.sin(2.0 * np.pi * f0 * t)
            + 0.24 * np.sin(2.0 * np.pi * (f0 * 2.0) * t + 0.35)
            + 0.14 * np.sin(2.0 * np.pi * (f0 * 3.0) * t + 0.15)
            + 0.08 * np.sin(2.0 * np.pi * (f0 * 5.0) * t)
        ) * np.exp(-t * 34.0)
        # Sleek glassy cyber FM pluck body
        mod = 1.85 * np.exp(-t * 36.0) * np.sin(2.0 * np.pi * (f0 * 2.0) * t)
        fm_body = 0.56 * np.sin(2.0 * np.pi * f0 * t + mod) * np.exp(-t * 17.5)
        sub_punch = 0.20 * np.sin(2.0 * np.pi * (f0 * 0.5) * t) * np.exp(-t * 30.0)
        tactile_click = bandpass_noise(rng, n, sr, 2800.0, 7400.0) * np.exp(-t * 310.0) * 0.24
        sig = chip_pulse + fm_body + sub_punch + tactile_click
        if is_strong:
            # Iconic 8-bit arcade fast octave-up 18ms arpeggio sparkle on strong accents!
            f_hi = midi_to_hz(clamp_pleasant_midi(midi + 24.0, 72.0, 96.0))
            arp_env = np.where(t >= 0.018, np.exp(-(t - 0.018) * 28.0), 0.0)
            sig += 0.28 * (
                0.72 * np.sin(2.0 * np.pi * f_hi * t)
                + 0.28 * np.sin(2.0 * np.pi * (f_hi * 3.0) * t)
            ) * arp_env
        sig = sig * atk * amp
        mx = float(np.max(np.abs(sig))) + 1e-9
        return (sig / mx) * (0.68 if is_strong else 0.52)

    if hit_type in ("porcelain", "koiBowl"):
        # Authentic Song porcelain ceramic plate Chladni modal ratios (1 : 2.756 : 5.404)
        f0 = midi_to_hz(clamp_pleasant_midi(midi + 12.0, 69.0, 88.0))
        body = (
            0.62 * np.sin(2.0 * np.pi * f0 * t) * np.exp(-t * 24.0)
            + 0.26 * np.sin(2.0 * np.pi * (f0 * 2.756) * t + 0.4) * np.exp(-t * 58.0)
            + 0.10 * np.sin(2.0 * np.pi * (f0 * 5.404) * t + 1.1) * np.exp(-t * 115.0)
        )
        tap = bandpass_noise(rng, n, sr, 3400.0, 7600.0) * np.exp(-t * 290.0) * 0.28
        sig = body + tap
        if hit_type == "koiBowl":
            # Tiny crystalline water-droplet upward chirp inside the porcelain pond bowl
            f_drop = f0 * (0.78 + 0.56 * (1.0 - np.exp(-t * 55.0)))
            phase = 2.0 * np.pi * np.cumsum(f_drop) / sr
            sig += 0.24 * np.sin(phase) * np.exp(-t * 42.0)

    elif hit_type == "porcelainBar":
        # Silk-string guzheng / ceramic chime bar pluck
        f0 = midi_to_hz(clamp_pleasant_midi(midi + 12.0, 62.0, 84.0))
        sig = (
            0.58 * np.sin(2.0 * np.pi * f0 * t) * np.exp(-t * 16.5)
            + 0.26 * np.sin(2.0 * np.pi * (f0 * 2.0) * t + 0.2) * np.exp(-t * 32.0)
            + 0.12 * np.sin(2.0 * np.pi * (f0 * 3.0) * t + 0.7) * np.exp(-t * 56.0)
            + 0.05 * np.sin(2.0 * np.pi * (f0 * 4.0) * t) * np.exp(-t * 88.0)
        )
        pluck = bandpass_noise(rng, n, sr, 2400.0, 6200.0) * np.exp(-t * 210.0) * 0.24
        sig += pluck

    elif hit_type == "xylophone":
        # Warm rosewood marimba / xylophone bar (classic 1 : 3.98 overtone)
        f0 = midi_to_hz(clamp_pleasant_midi(midi + 12.0, 60.0, 84.0))
        sig = (
            0.70 * np.sin(2.0 * np.pi * f0 * t) * np.exp(-t * 20.0)
            + 0.22 * np.sin(2.0 * np.pi * (f0 * 3.98) * t + 0.3) * np.exp(-t * 68.0)
            + 0.10 * np.sin(2.0 * np.pi * (f0 * 2.0) * t) * np.exp(-t * 45.0)
        )
        mallet = bandpass_noise(rng, n, sr, 1300.0, 3600.0) * np.exp(-t * 185.0) * 0.22
        sig += mallet

    elif hit_type in ("oilUmbrella", "umbrella", "lotus"):
        # Crisp raindrop hitting taut oil-paper canopy or lotus water bead
        f0 = midi_to_hz(clamp_pleasant_midi(midi + 12.0, 67.0, 86.0))
        # Upward water-bead resonance sweep + soft papery membrane tap
        f_sweep = f0 * (0.86 + 0.42 * (1.0 - np.exp(-t * 68.0)))
        phase = 2.0 * np.pi * np.cumsum(f_sweep) / sr
        drop = 0.50 * np.sin(phase) * np.exp(-t * 46.0)
        paper = (
            0.34 * np.sin(2.0 * np.pi * (240.0 + (seed % 50)) * t) * np.exp(-t * 78.0)
            + 0.26 * bandpass_noise(rng, n, sr, 1800.0, 5200.0) * np.exp(-t * 240.0)
        )
        sig = drop + paper

    elif hit_type == "fan":
        # Crisp bamboo-rib & silk folding fan snap + subtle pitched wood-block knock
        f0 = midi_to_hz(clamp_pleasant_midi(midi + 12.0, 64.0, 84.0))
        wood = (
            0.52 * np.sin(2.0 * np.pi * f0 * t) * np.exp(-t * 34.0)
            + 0.20 * np.sin(2.0 * np.pi * (f0 * 2.42) * t) * np.exp(-t * 74.0)
        )
        snap = bandpass_noise(rng, n, sr, 1900.0, 5600.0) * np.exp(-t * 220.0) * 0.34
        sig = wood + snap

    elif hit_type == "drum":
        # Tactile hand-drum / soft clay percussion thump + rim click
        f_mem = 118.0 + 115.0 * np.exp(-t * 62.0)
        phase = 2.0 * np.pi * np.cumsum(f_mem) / sr
        mem = 0.68 * np.sin(phase) * np.exp(-t * 28.0)
        rim = bandpass_noise(rng, n, sr, 2100.0, 4800.0) * np.exp(-t * 240.0) * 0.30
        sig = mem + rim

    else:
        # Soft-clay kalimba / glass-bead pop (strawberry, peony, flower, heart, cloud, moon, butterfly, tomato)
        f0 = midi_to_hz(clamp_pleasant_midi(midi + 12.0, 65.0, 86.0))
        sig = (
            0.66 * np.sin(2.0 * np.pi * f0 * t) * np.exp(-t * 26.0)
            + 0.20 * np.sin(2.0 * np.pi * (f0 * 2.0) * t + 0.3) * np.exp(-t * 58.0)
            + 0.20 * bandpass_noise(rng, n, sr, 2200.0, 5400.0) * np.exp(-t * 260.0)
        )

    sig = sig * atk * amp
    # Peak-normalize individual grain gently before summing so material loudness stays balanced
    mx = float(np.max(np.abs(sig))) + 1e-9
    return (sig / mx) * (0.68 if is_strong else 0.52)


def main() -> None:
    parser = argparse.ArgumentParser(description="Synthesize deterministic 48kHz stereo ASMR Foley WAV for Marble Music Studio")
    parser.add_argument("--hits-json", type=Path, required=True, help="JSON file containing planned obstacle hits")
    parser.add_argument("--start", type=float, default=0.0, help="Clip start time in seconds")
    parser.add_argument("--duration", type=float, required=True, help="Output WAV duration in seconds")
    parser.add_argument("--out", type=Path, required=True, help="Output 48kHz stereo WAV path")
    parser.add_argument("--sr", type=int, default=48000, help="Sample rate (default 48000)")
    parser.add_argument("--timbre", type=str, default="auto", help="Style-linked acoustic timbre (auto|porcelain_guzheng|brass_horology|wooden_marimba|crystal_harp|raindrop_kalimba|synth_pluck)")
    args = parser.parse_args()

    hits = json.loads(args.hits_json.read_text(encoding="utf-8"))
    sr = args.sr
    total_samples = max(sr, int(round(args.duration * sr)))
    buf = np.zeros((total_samples, 2), dtype=np.float64)

    placed = 0
    for idx, h in enumerate(hits):
        rel_t = float(h["time"]) - args.start
        if rel_t < -0.02 or rel_t >= args.duration - 0.01:
            continue
        start_samp = max(0, int(round(rel_t * sr)))
        if start_samp >= total_samples:
            continue

        hit_type = str(h.get("type", "porcelain"))
        midi = float(h.get("midi", 64))
        strength = float(h.get("strength", 0.75))
        is_strong = bool(h.get("isStrong", False))
        source = str(h.get("source", "vocal"))
        x_px = float(h.get("x", 540.0))
        stage_w = float(h.get("stageWidth", 1080.0))

        grain = synth_hit(hit_type, midi, strength, is_strong, sr, seed=idx * 97 + 13, timbre=args.timbre)
        # Instrumental lead spans have no singing voice, so lift micro-foley gently (+2.2 dB)
        if source == "lead":
            grain *= 1.28

        # Gentle natural stereo panning matching marble horizontal screen position (max +/-34%)
        if "pan" in h and h["pan"] is not None:
            pan = max(-0.34, min(0.34, float(h["pan"]) * 0.34))
        else:
            half_w = max(1.0, stage_w * 0.5)
            pan = max(-0.34, min(0.34, ((x_px - half_w) / half_w) * 0.34))
        angle = (pan + 1.0) * (math.pi * 0.25)
        gain_l = math.cos(angle)
        gain_r = math.sin(angle)

        end_samp = min(total_samples, start_samp + len(grain))
        seg = grain[: end_samp - start_samp]
        buf[start_samp:end_samp, 0] += seg * gain_l
        buf[start_samp:end_samp, 1] += seg * gain_r
        placed += 1

    # Soft-clip & normalize peak to -6 dBFS so downstream FFmpeg mixing is predictable across all songs
    peak = float(np.max(np.abs(buf)))
    if peak > 1e-6:
        buf = np.tanh(buf / max(peak, 1.0) * 1.15)
        peak2 = float(np.max(np.abs(buf))) + 1e-9
        buf = (buf / peak2) * 0.50

    args.out.parent.mkdir(parents=True, exist_ok=True)
    pcm16 = np.clip(np.round(buf * 32767.0), -32768, 32767).astype(np.int16)
    wavfile.write(str(args.out), sr, pcm16)
    print(f"[Foley V8] Synthesized {placed} tactile ASMR hits (timbre={args.timbre}) -> {args.out} ({args.duration:.2f}s @ {sr}Hz)", flush=True)


if __name__ == "__main__":
    main()
