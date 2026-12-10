[English](./README.md) | [简体中文](./README_CN.md)

# Marble Music Studio

**Multi-Style True-Physics Marble Music Video Studio** — spanning **2.5D hand-journal cascades & 16:9 parallax scrolls (`M1`～`M2`, 5 built-in sticker themes)** through **7 immersive 3D stages (`M3`～`M6`: Blender Cycles 2K HDR pre-baked dual-state dioramas, water mirrors, orbital astrolabes & Three.js `0.187` linear HDR optical corridors)**, backed by **15-point automated layout/sync gates** and **60fps `48kHz BT.709` deterministic offline rendering** in an isomorphic zero-build ESM engine.

> **100% Copyright-Free Out of the Box**: Ships with 3 original / public-domain demos (`demos/`) with instant playable audio, and supports clean **Private Creator Vault** mounting (`MARBLE_VAULT_DIR`) for your own local/copyrighted music without ever polluting Git.

---

## Architecture Overview

```mermaid
flowchart LR
  IN["Local Audio / MIDI / LRC<br/>(Built-in Demos or Private Vault)"] --> ANA["Acoustic Onset &amp; Multilingual<br/>Tokenizer (ZH/EN/JA/KO/EU)"]
  ANA --> REC["Style Recommender &amp;<br/>Golden Highlight Detector"]
  ANA --> SOL["6 Newtonian Inverse-Physics<br/>Solvers (M1～M6)"]
  REC --> SOL
  SOL --> GATE["15-Point Automated Gate<br/>(Sync / Bounds / Zero-Overlap)"]
  GATE --> REN["2.5D Hand-Journal + Three.js<br/>3D / Cycles 2K Baked Stages"]
  REN --> WEB["Interactive Web Studio<br/>(Local Dev &amp; GitHub Pages)"]
  REN --> VID["60fps 1080p BT.709 MP4 +<br/>Optional Foley &amp; 3-Platform Covers"]
```

---

## 6 Mature Stage Templates (`M1`～`M6`)

| Template | Archetype | Representative Styles / Modes | Craft Tier |
| :---: | :--- | :--- | :--- |
| **M1** | **Vertical Hand-Journal Cascade** | `vertical-cascade` (9:16 24° studio oblique, sculpted 3D props, die-cut stickers, embedded karaoke cards) | `graphic-25d` (`15/15` gate) |
| **M2** | **Horizontal Timeline Runner** | `horizontal-runner` (16:9 side-scroll parallax journal, HUD karaoke) | `graphic-25d` (`14/14` gate) |
| **M3** | **Terraced Diorama / Mechanism Stage** | `paper-diorama` (S4 Cycles walnut shadowbox) · `luminous-glass` (S2) · `ink-musicbox` (S1) | `cycles-baked` / `procedural-v7` |
| **M4** | **Orbital Sanctuary / Water Mirror** | `rain-lotus-mirror` (S5 Cycles pond + live GPU caustics) · `orbital-astrolabe` (S8 Cycles brass astrolabe) | `cycles-baked` |
| **M5** | **Open 3D Sky Coaster** | `coaster-3d` (S3 true XYZ drone chase & portal climax) | `procedural-v7` |
| **M6** | **High-Speed Crystal Corridor** | `cyber-pulse-highway` (S7 glass dispersion + selective SSR + 7× linear HDR shutter blur) | `cinema-optical` |

---

## 30-Second Quickstart (Zero Python Required)

Requirements: **Node.js >= 20** (macOS / Linux / Windows).

```bash
git clone https://github.com/cpsa3/marble-music-studio.git
cd marble-music-studio
npm install
npm run dev
# Open http://127.0.0.1:8765/web/
```

In the browser Studio you can immediately play all 3 built-in copyright-free demos (`Summer Breeze`, `水调歌头`, `Moonlit Etude`), switch live across all 9 visual modes (from `M1`～`M2` 2.5D hand-journal styles to `M3`～`M6` 3D stages), or **drag & drop any local `.mp3 / .wav / .mid / .lrc`** file directly onto the Studio upload dropzone (100% local in-browser processing, zero uploads).

---

## Built-In Copyright-Free Demos (`demos/`)

| Slug | Title | Type | Theme | License |
| :--- | :--- | :--- | :--- | :--- |
| `summer-breeze` | Summer Breeze | Original acoustic guitar + kalimba + original English lyrics (60s) | `botanical-summer` | CC0-1.0 / MIT |
| `shuidiaogetou` | 水调歌头 | Original pentatonic guzheng + Su Shi (1076 AD) lyrics (62s) | `ink-porcelain` | CC0-1.0 / Public Domain |
| `nocturne-etude` | Moonlit Etude | Original F-minor piano etude, pure instrumental (70s) | `moonlit-nocturne` | CC0-1.0 / MIT |

All 3 demos are deterministically reproducible via `python3 pipeline/generate_demos.py`.

---

## Unified Single-Command CLI (`npm run studio --`)

Pass **any local `.mp3 / .wav / .flac / .ogg / .m4a / .mid` (+ optional `.lrc`)** directly — no manual `songs/index.json` editing, zero repo pollution, and zero Python required:

```bash
# Check local environment (Node, FFmpeg, Chrome, optional Python Core/AI, Vault)
npm run studio -- doctor

# List all built-in Style Packs (S1～S8) & modes
npm run studio -- styles

# Preview any local song + LRC immediately in the browser Studio
npm run studio -- preview ./my-song.mp3 --lrc ./my-song.lrc --open

# Auto-recommend Top-3 styles + 45s golden highlight window from any local file
npm run studio -- recommend ./my-song.mp3 --lrc ./my-song.lrc

# Run 15-point physics & layout gates on any demo or local track
npm run studio -- audit summer-breeze --mode vertical-cascade
npm run studio -- audit ./my-song.mp3 --lrc ./my-song.lrc --style auto

# One-command 60fps 1080p BT.709 render directly from any local audio/MIDI + LRC
npm run studio -- render ./my-song.mp3 --lrc ./my-song.lrc --style auto --aspect 9:16 --clip 45 --out ./my-marble.mp4

# Capture diagnostic keyframe contact strips or generate 3-platform covers
npm run studio -- shots summer-breeze --style paper-diorama
npm run studio -- covers ./my-marble.mp4 --song summer-breeze
```

Run the full automated regression suite (physics/layout gates, HTTP security, multilingual tokenization, CLI, and static Pages packager):

```bash
npm test
```

---

## Deploy Live Web Studio to GitHub Pages

Marble Music Studio includes a **zero-bundler static packager** (`pipeline/build_pages.mjs`) and a ready-to-use GitHub Actions deployment workflow (`.github/workflows/pages.yml`):

```bash
# Build self-contained static bundle into ./dist (~11.8 MB, zero node_modules, subpath-safe)
npm run build:pages
```

To host your own live interactive demo on GitHub Pages:
1. Push this repository to GitHub.
2. Open **Settings -> Pages -> Build and deployment -> Source** and select **GitHub Actions**.
3. Push to `main` or manually trigger the **Deploy Live Web Studio to GitHub Pages** workflow.

The static bundle automatically traces only the required Three.js ESM modules + Draco WASM decoder into `vendor/three/`, pre-generates `api/catalog.json`, includes `.nojekyll`, and works cleanly under any root domain or project subpath (`https://<user>.github.io/<repo>/`).

---

## Private Creator Vault (Using Your Own Copyrighted Songs Safely)

Produce videos with your own local/copyrighted music, lyrics, and single-song declarative `theme.json` overrides strictly **outside** the open-source repository:

```bash
# 1. Scaffold & link a Private Vault outside the OSS repository
npm run studio -- init ../marble-private-vault --link

# 2. Import any local MP3/WAV/FLAC/MIDI (+ optional LRC) with instant zero-Python chart analysis
npm run studio -- import ./my-song.mp3 --lrc ./my-song.lrc

# 3. Preview, audit, or render directly by slug
npm run studio -- vault
npm run studio -- preview my-song
npm run studio -- render my-song --style auto --auto-clip
```

- Full Vault schema & `theme.json` override protocol: **[docs/PRIVATE_VAULT_GUIDE.md](./docs/PRIVATE_VAULT_GUIDE.md)**
- Optional AI-director integration via `.mv-studio.yaml`: **[docs/ENGINE_ADAPTER.md](./docs/ENGINE_ADAPTER.md)**

---

## Optional Python Tiers (Core vs. AI)

| Tier | Install Command | Size | What It Unlocks |
| :--- | :--- | :---: | :--- |
| **Tier 0 · Zero Python** | `npm install` | ~150 MB | Full Web Studio, GitHub Pages, CLI `preview`/`recommend`/`audit`/`import`/`render` |
| **Tier 1 · Python Core** | `pip install -r pipeline/requirements-core.txt` | ~100 MB (no PyTorch) | Physics Foley synthesis (`synth_foley.py`), 3-platform PIL cover generator (`generate_covers.py`), demo synth (`generate_demos.py`) |
| **Tier 2 · Python AI** | `pip install -r pipeline/requirements-ai.txt` + `npm run setup:sofa` | ~3 GB (CUDA / MPS / CPU) | Demucs 4-stem separation + SOFA singing-voice forced alignment (`npm run studio -- align`) |

GPU acceleration auto-detects **CUDA -> Apple MPS -> CPU** for PyTorch and **OptiX -> CUDA -> HIP -> Metal -> oneAPI -> CPU** for Blender Cycles baking (`CYCLES_BACKEND=AUTO`).

---

## Non-Goals (Scope Guardrail)

To keep the engine sharp, maintainable, and fast, Marble Music Studio intentionally does **not** aim to become:
- A general-purpose multi-track NLE / timeline video editor.
- A hosted multi-tenant SaaS or cloud video rendering backend.
- A repository bundling copyrighted commercial audio, lyrics, or proprietary model weights.
- A per-frame offline Cycles movie renderer (Cycles is reserved strictly for ~3-minute static/dual-state scene baking consumed by the 60fps Three.js optical pipeline).

---

## Community, Security & License

- **Contributing**: See [CONTRIBUTING.md](./CONTRIBUTING.md) and [CODE_OF_CONDUCT.md](./CODE_OF_CONDUCT.md).
- **Security**: See [SECURITY.md](./SECURITY.md) for local server isolation invariants and private vulnerability reporting.
- **Release History**: See [CHANGELOG.md](./CHANGELOG.md).
- **Licensing**:
  - **Code**: [MIT License](./LICENSE)
  - **Pre-Baked 3D Assets (`assets/baked/`)**: CC-BY-4.0
  - **Built-In Demos (`demos/`)**: CC0-1.0 / Public Domain
  - **Third-Party Notices**: [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md)
