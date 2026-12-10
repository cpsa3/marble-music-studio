<div align="center">

# 🎵 Marble Music Studio

**Drop in any song — generate zero-miss, true-physics marble music videos in 30 seconds**

[简体中文](./README.md) · **English**

<p>
  <a href="#quick-start"><img src="https://img.shields.io/badge/⚡%2030s%20Quickstart-Zero%20Python%20Core-2563eb?style=for-the-badge" alt="30s Quickstart" /></a>
  <a href="#gallery"><img src="https://img.shields.io/badge/🎨%20Visual%20Gallery-2.5D%20Journal%20%2B%203D%20Stages-d97706?style=for-the-badge" alt="Visual Gallery" /></a>
</p>

<p>
  <a href="https://github.com/cpsa3/marble-music-studio/actions/workflows/ci.yml"><img src="https://github.com/cpsa3/marble-music-studio/actions/workflows/ci.yml/badge.svg" alt="CI Status" /></a>
  <a href="./CHANGELOG.md"><img src="https://img.shields.io/badge/release-v1.0.0-0ea5e9.svg?style=flat-square" alt="Release v1.0.0" /></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/License-MIT-10b981.svg?style=flat-square" alt="License: MIT" /></a>
  <img src="https://img.shields.io/badge/Node.js-%3E%3D20-339933.svg?style=flat-square" alt="Node.js >= 20" />
  <img src="https://img.shields.io/badge/Modes-9%20Visual%20Engines%20(2.5D%20%2B%203D)-8b5cf6.svg?style=flat-square" alt="9 Visual Engines" />
  <img src="https://img.shields.io/badge/OS-macOS%20%7C%20Linux%20%7C%20Windows-475569.svg?style=flat-square" alt="Cross Platform" />
</p>

<p>
  <a href="#why">Why It Exists</a> ·
  <a href="#gallery">Visual Gallery</a> ·
  <a href="#quick-start">30s Quickstart</a> ·
  <a href="#cli">CLI Cheat Sheet</a> ·
  <a href="#private-vault">Private Vault</a> ·
  <a href="#architecture">Architecture</a>
</p>

</div>

<div align="center">
  <img src="./docs/assets/demo-hero.webp" alt="Marble Music Studio live rendered 3-panel showcase: M1 2.5D Hand-Journal, S7 Crystal Shatter Corridor, S5 Rain Lotus Water Mirror" width="800" />
  <br />
  <sub>🎬 <b>100% live engine renders</b> — Left: <code>M1</code> 2.5D Hand-Journal · Center: <code>S7</code> Optical Crystal Shatter Corridor · Right: <code>S5</code> Rain Lotus Water Mirror</sub>
</div>

---

<a id="why"></a>

## Why Marble Music Studio?

Most audio visualizers merely pulse randomly with volume, while hand-keyframing synchronized marble physics in Blender or After Effects takes days. **Marble Music Studio** unites **inverse Newtonian physics choreography**, **2.5D hand-journal layout craft**, and **Blender Cycles 2K baked + Three.js linear HDR 3D stages** into one zero-build studio.

> [!IMPORTANT]
> **First Principle: Notes First, Physics Inversely Solved** — Instead of dropping a marble and hoping it hits the beat, the engine parses millisecond note/lyric timings first and **inversely solves exact Newtonian parabolas, impact bumper angles, and camera trajectories**, verified by automated 15-point layout/sync release gates.

| Pain Point | Common Failure Mode | Marble Music Studio |
| :--- | :--- | :--- |
| **Loose beat sync** | Random bouncing drifts out of rhythm within seconds | **6 inverse-physics solvers (`M1`～`M6`)** with 15-point automated sync, framing & zero-overlap gates |
| **Single visual template** | One repetitive aesthetic regardless of song mood | **9 live-switchable modes (2.5D hand-journal + 3D stages)** with acoustic DNA Top-3 style recommendation |
| **Copyright contamination** | Bundling commercial songs in OSS or losing workflow for personal tracks | **3 copyright-free demos built-in** + cleanly decoupled external **Private Creator Vault** (`MARBLE_VAULT_DIR`) |

---

<a id="gallery"></a>

## Live Visual Gallery (2.5D Hand-Journal + 3D Stage Universe)

All clips below are rendered directly by the engine with zero post-production (3 animated flagship previews below; the public repository ships with 3 copyright-free demos and mounts any personal music via a decoupled local Private Vault):

<table>
  <tr>
    <td align="center" width="33.3%">
      <img src="./docs/assets/demo-style-journal.webp" alt="M1 2.5D Vertical Hand-Journal Cascade animated preview" /><br />
      <sub><b>M1 · 2.5D Vertical Hand-Journal</b><br /><code>vertical-cascade</code> (9:16) · 5 sticker palettes, die-cut props &amp; embedded karaoke cards</sub>
    </td>
    <td align="center" width="33.3%">
      <img src="./docs/assets/demo-style-crystal.webp" alt="S7 High-Speed Crystal Corridor animated preview" /><br />
      <sub><b>M6 · S7 Optical Crystal Corridor</b><br /><code>cyber-pulse-highway</code> · Three.js linear HDR crystal shatter, wet obsidian SSR &amp; finale glass curtain</sub>
    </td>
    <td align="center" width="33.3%">
      <img src="./docs/assets/demo-style-lotus.webp" alt="S5 Rain Lotus Water Mirror animated preview" /><br />
      <sub><b>M4 · S5 Rain Lotus Water Mirror</b><br /><code>rain-lotus-mirror</code> · Cycles 2K dual-state pond, golden mandala chords &amp; live GPU caustics</sub>
    </td>
  </tr>
</table>

<table>
  <tr>
    <td align="center" width="36%">
      <img src="./docs/assets/gallery-s8-astrolabe.webp" alt="S8 Mechanical Orbital Astrolabe" height="360" /><br />
      <sub><b>M4 · S8 Mechanical Astrolabe</b><br /><code>orbital-astrolabe</code> · Cycles 18K brass concentric rings &amp; harmonic chord trails</sub>
    </td>
    <td align="center" width="64%">
      <img src="./docs/assets/gallery-m2-scroll.webp" alt="M2 16:9 Horizontal Hand-Journal Scroll" height="360" /><br />
      <sub><b>M2 · 16:9 Horizontal Parallax Scroll</b><br /><code>horizontal-runner</code> · Landscape hand-journal ribbon with HUD karaoke for YouTube / Bilibili</sub>
    </td>
  </tr>
</table>

<br />

<div align="center">
  <img src="./docs/assets/studio-workspace.webp" alt="Interactive Browser Studio Workspace" width="860" />
  <br />
  <sub>🖥️ <b>Zero-Python Interactive Web Studio</b> — Play built-in demos, drag &amp; drop local MP3/WAV/MIDI/LRC (100% client-side), inspect AI style recommendations, and switch live across all 9 engines</sub>
</div>

<details>
<summary><b>📋 Expand: All 6 Stage Templates (M1～M6) &amp; 3 Copyright-Free Demos</b></summary>

<br />

| Template | Archetype | Implemented Styles / Modes | Aspect | Craft Tier |
| :---: | :--- | :--- | :---: | :--- |
| **M1** | **Vertical Hand-Journal Cascade** | `vertical-cascade` (5 built-in sticker themes) | `9:16` | `graphic-25d` (`15/15` gate) |
| **M2** | **Horizontal Timeline Runner** | `horizontal-runner` (parallax journal + HUD karaoke) | `16:9` | `graphic-25d` (`14/14` gate) |
| **M3** | **Terraced Diorama / Mechanism** | `paper-diorama` (S4) · `luminous-glass` (S2) · `ink-musicbox` (S1) | `9:16` | `cycles-baked` / `procedural-v7` |
| **M4** | **Orbital Sanctuary / Water Mirror** | `rain-lotus-mirror` (S5) · `orbital-astrolabe` (S8) | `9:16` | `cycles-baked` |
| **M5** | **Open 3D Sky Coaster** | `coaster-3d` (S3 true XYZ drone chase &amp; portals) | `9:16` | `procedural-v7` |
| **M6** | **High-Speed Crystal Corridor** | `cyber-pulse-highway` (S7 linear HDR + SSR + 7× shutter blur) | `9:16` | `cinema-optical` |

| Demo Slug | Title | Type | Theme | License |
| :--- | :--- | :--- | :--- | :--- |
| `summer-breeze` | Summer Breeze | Original guitar + kalimba + original lyrics (60s) | `botanical-summer` | CC0-1.0 / MIT |
| `shuidiaogetou` | 水调歌头 | Original pentatonic guzheng + Su Shi (1076 AD) poem (62s) | `ink-porcelain` | CC0-1.0 / Public Domain |
| `nocturne-etude` | Moonlit Etude | Original F-minor piano etude, instrumental (70s) | `moonlit-nocturne` | CC0-1.0 / MIT |

</details>

---

<a id="quick-start"></a>

## 30-Second Quickstart

> **Prerequisite**: **Node.js >= 20** (macOS / Linux / Windows; **zero Python required** for Web Studio and core CLI rendering).

### Path A · Live Browser Studio (30 Seconds)

```bash
git clone https://github.com/cpsa3/marble-music-studio.git
cd marble-music-studio
npm install
npm run dev
# Open http://127.0.0.1:8765/web/
```

Play all 3 built-in demos, switch live across all 9 visual engines, or **drag & drop any local `.mp3 / .wav / .mid / .lrc`** onto the Studio upload dropzone (100% local in-browser processing, zero uploads).

### Path B · One-Command 60fps MP4 From Any Local Song

```bash
# Preview any local audio/MIDI + optional LRC immediately
npm run studio -- preview ./my-song.mp3 --lrc ./my-song.lrc --open

# Auto-recommend Top-3 styles + 45s golden highlight window
npm run studio -- recommend ./my-song.mp3 --lrc ./my-song.lrc

# Render 60fps 1080p BT.709 MP4 directly (zero manual config)
npm run studio -- render ./my-song.mp3 --lrc ./my-song.lrc \
  --style auto --aspect 9:16 --clip 45 --out ./my-marble.mp4
```

<a id="private-vault"></a>

### Path C · Private Creator Vault (Using Your Own Copyrighted Songs Safely)

Keep private/copyrighted audio, lyrics, and declarative per-song `theme.json` overrides strictly **outside** the open-source repo:

```bash
npm run studio -- init ../marble-private-vault --link
npm run studio -- import ./my-song.mp3 --lrc ./my-song.lrc
npm run studio -- vault
npm run studio -- render my-song --style auto --auto-clip
```

See **[docs/PRIVATE_VAULT_GUIDE.md](./docs/PRIVATE_VAULT_GUIDE.md)** for full schema & `theme.json` override documentation.

---

<a id="cli"></a>

## CLI Cheat Sheet

| Goal | Command |
| :--- | :--- |
| **Inspect local environment** (Node / FFmpeg / Chrome / Python / Vault) | `npm run studio -- doctor` |
| **List all built-in Style Packs & modes** | `npm run studio -- styles` |
| **Capture fast 8-frame 4×2 visual contact strip** | `npm run studio -- shots summer-breeze --style paper-diorama` |
| **Run 15-point physics & layout release gates** | `npm run studio -- audit summer-breeze --mode vertical-cascade` |
| **Quick 6s 60fps 1080p sample render** | `npm run studio -- render summer-breeze --style paper-diorama --start 15 --duration 6 --no-covers --out /tmp/demo_6s.mp4` |
| **Generate 3-platform cover cards** (requires Python Tier 1) | `npm run studio -- covers /tmp/demo_6s.mp4 --song summer-breeze` |
| **Build zero-bundler static GitHub Pages site (`dist/`)** | `npm run build:pages` |
| **Run full automated regression suite** | `npm test` |

---

<a id="architecture"></a>

## Engineering & Advanced Guides

<details>
<summary><b>🏗️ System Architecture &amp; 15-Point Automated Gates</b></summary>

<br />

```mermaid
flowchart TD
  subgraph S1["1 · Input &amp; Acoustic Analysis (Zero Python / Optional AI)"]
    direction LR
    IN["Local Audio / MIDI / LRC<br/>(Demos or Private Vault)"] --> ANA["Onset Detection &amp; Multilingual<br/>Tokenizer (ZH / EN / JA / KO / EU)"]
    ANA --> REC["Acoustic DNA Recommender &amp;<br/>45s Highlight Detector"]
  end

  subgraph S2["2 · Inverse-Physics Solvers &amp; Automated Gates"]
    direction LR
    SOL["6 Orthogonal Physics Solvers<br/>(M1～M6)"] --> GATE["15-Point Automated Gates<br/>(Sync / Bounds / Zero-Overlap)"]
  end

  subgraph S3["3 · Rendering &amp; Dual Delivery"]
    direction LR
    REN["9 Visual Engines<br/>(2.5D Hand-Journal + Three.js 3D / Cycles 2K)"] --> WEB["Interactive Web Studio<br/>(Local Dev &amp; GitHub Pages)"]
    REN --> VID["60fps 1080p BT.709 MP4 +<br/>Optional Foley &amp; 3-Platform Covers"]
  end

  S1 --> S2 --> S3
```

</details>

<details>
<summary><b>🐍 Optional Python Tiers (Core vs. AI) &amp; Multi-GPU Auto-Detection</b></summary>

<br />

| Tier | Install Command | Size | What It Unlocks |
| :--- | :--- | :---: | :--- |
| **Tier 0 · Zero Python** | `npm install` | ~150 MB | Full Web Studio, GitHub Pages, CLI `preview` / `recommend` / `audit` / `import` / `render` |
| **Tier 1 · Python Core** | `pip install -r pipeline/requirements-core.txt` | ~100 MB (no PyTorch) | Physics Foley synthesis (`synth_foley.py`), 3-platform PIL cover cards (`generate_covers.py`), demo synth |
| **Tier 2 · Python AI** | `pip install -r pipeline/requirements-ai.txt` + `npm run setup:sofa` | ~3 GB (CUDA / MPS / CPU) | Demucs 4-stem separation + SOFA singing-voice forced alignment (`npm run studio -- align`) |

Auto-detects **CUDA -> Apple MPS -> CPU** for PyTorch and **OptiX -> CUDA -> HIP -> Metal -> oneAPI -> CPU** for Blender Cycles baking (`CYCLES_BACKEND=AUTO`).

</details>

<details>
<summary><b>☁️ Deploy Live Web Studio to GitHub Pages</b></summary>

<br />

1. Fork or push this repository to GitHub.
2. Open **Settings -> Pages -> Build and deployment -> Source** and choose **GitHub Actions**.
3. Push to `main` or manually trigger **Deploy Live Web Studio to GitHub Pages** — `pipeline/build_pages.mjs` builds a subpath-safe ~11.8 MB static bundle (`dist/`) with auto-traced Three.js ESM + Draco WASM and zero `node_modules`.

</details>

<details>
<summary><b>🧭 Non-Goals &amp; Open Engine Adapter</b></summary>

<br />

- **Non-Goals**: Not a general-purpose NLE timeline editor, not a hosted multi-tenant SaaS renderer, never bundles copyrighted audio/lyrics/weights, and reserves Cycles strictly for ~3-minute static/dual-state scene baking rather than per-frame offline movie rendering.
- **Open Adapter**: See **[docs/ENGINE_ADAPTER.md](./docs/ENGINE_ADAPTER.md)** and `.mv-studio.yaml`.

</details>

---

## Community, Security & License

- **Contributing**: [CONTRIBUTING.md](./CONTRIBUTING.md) · [CODE_OF_CONDUCT.md](./CODE_OF_CONDUCT.md)
- **Security**: [SECURITY.md](./SECURITY.md)
- **Changelog**: [CHANGELOG.md](./CHANGELOG.md)
- **Licensing**: Code under [MIT](./LICENSE) · Pre-Baked 3D Assets (`assets/baked/`) under CC-BY-4.0 · Built-In Demos (`demos/`) under CC0-1.0 / Public Domain · See [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md).
