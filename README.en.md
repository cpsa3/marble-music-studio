<div align="center">

# Marble Music Studio

**Drop in any song and generate beat-accurate physics marble music videos in 30 seconds — from 2.5D hand-journals to 3D stages.**

[简体中文](./README.md) · **English**

<p>
  <a href="https://github.com/cpsa3/marble-music-studio/actions/workflows/ci.yml"><img src="https://github.com/cpsa3/marble-music-studio/actions/workflows/ci.yml/badge.svg" alt="CI Status" /></a>
  <a href="./CHANGELOG.md"><img src="https://img.shields.io/badge/release-v1.0.0-0ea5e9.svg?style=flat-square" alt="Release v1.0.0" /></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/License-MIT-10b981.svg?style=flat-square" alt="License: MIT" /></a>
</p>

<p>
  <a href="#demos">Audio Demos</a> ·
  <a href="#quick-start">Quickstart</a> ·
  <a href="#gallery">More Stages &amp; Studio</a> ·
  <a href="#philosophy">Philosophy</a> ·
  <a href="#architecture">Architecture</a> ·
  <a href="#private-vault">Private Vault</a> ·
  <a href="#cli">CLI Reference</a>
</p>

</div>

<table>
  <tr>
    <td align="center" width="33.3%">
      <img src="./docs/assets/demo-style-journal.webp" alt="2.5D Vertical Hand-Journal animated preview" /><br />
      <sub><b>2.5D Vertical Hand-Journal</b><br />9:16 vertical · 5 sticker palettes, die-cut props &amp; word-level karaoke</sub>
    </td>
    <td align="center" width="33.3%">
      <img src="./docs/assets/demo-style-crystal.webp" alt="Optical Crystal Corridor animated preview" /><br />
      <sub><b>Optical Crystal Corridor</b><br />Three.js linear HDR crystal shatter, wet obsidian SSR &amp; finale glass curtain</sub>
    </td>
    <td align="center" width="33.3%">
      <img src="./docs/assets/demo-style-lotus.webp" alt="Rain Lotus Water Mirror animated preview" /><br />
      <sub><b>Rain Lotus Water Mirror</b><br />Cycles 2K dual-state pond, golden mandala chord arcs &amp; live GPU caustics</sub>
    </td>
  </tr>
</table>

<div align="center">
  <sub>All three animated previews above are rendered directly by the engine with zero post-production</sub>
</div>

---

<a id="demos"></a>

## Audio-Synced Live Demos (Click Unmute in Player)

<details open name="marble-demos">
<summary><b>1 / 3 · Rain Lotus Water Mirror (45s with Audio · Open by Default)</b></summary>

https://github.com/user-attachments/assets/868e8a2b-1c1d-4706-bac2-aa14d1f294d3

</details>

<details name="marble-demos">
<summary><b>2 / 3 · 2.5D Vertical Hand-Journal (40s with Audio · Click to Switch)</b></summary>

https://github.com/user-attachments/assets/d50d98aa-be99-4d90-8d7d-46aab17a6636

</details>

<details name="marble-demos">
<summary><b>3 / 3 · Optical Crystal Corridor (45s with Audio · Click to Switch)</b></summary>

https://github.com/user-attachments/assets/8c7b0349-8610-4c62-b9e0-5bd2ce65c143

</details>

<sub>Note: The three audio-synced videos above are for technical demonstration only; all music copyrights belong to their respective owners. This public repository ships only 3 copyright-free built-in demos.</sub>

---

<a id="quick-start"></a>

## Quickstart

> **Prerequisite**: Node.js ≥ 20 (macOS / Linux / Windows; no Python required for the Web Studio or core 60fps MP4 rendering).

### 1. Live Browser Studio (Recommended First Step)

```bash
git clone https://github.com/cpsa3/marble-music-studio.git
cd marble-music-studio
npm install
npm run dev
# Open http://127.0.0.1:8765/web/
```

Play the 3 built-in copyright-free demos immediately, switch live across all 9 visual styles, or drag any local `.mp3 / .wav / .mid / .lrc` onto the upload dropzone (processed locally in the browser, never uploaded).

### 2. Direct CLI Rendering

```bash
# Recommend Top-3 visual styles and the 45s climax window from audio features
npm run studio -- recommend ./song.mp3 --lrc ./song.lrc

# Export a 60fps 1080p BT.709 MP4 directly
npm run studio -- render ./song.mp3 --lrc ./song.lrc \
  --style auto --aspect 9:16 --clip 45 --out ./output.mp4
```

---

<a id="gallery"></a>

## More Stages & Studio

Beyond the three vertical flagship styles above, the engine also ships orbital, widescreen 16:9, and live browser studio views:

<table>
  <tr>
    <td align="center" width="36%">
      <img src="./docs/assets/gallery-s8-astrolabe.webp" alt="Mechanical Orbital Astrolabe" height="360" /><br />
      <sub><b>Mechanical Orbital Astrolabe</b><br />Cycles-baked brass concentric rings &amp; harmonic chord geometry</sub>
    </td>
    <td align="center" width="64%">
      <img src="./docs/assets/gallery-m2-scroll.webp" alt="16:9 Horizontal Hand-Journal Scroll" height="360" /><br />
      <sub><b>16:9 Horizontal Parallax Scroll</b><br />Widescreen hand-journal ribbon with HUD karaoke for YouTube / Bilibili</sub>
    </td>
  </tr>
</table>

<br />

<div align="center">
  <img src="./docs/assets/studio-workspace.webp" alt="Interactive Browser Studio Workspace" width="860" />
  <br />
  <sub>Interactive Web Studio — Built-in demo playback, client-side audio/MIDI dropzone, acoustic style matching &amp; live switching across 9 engines</sub>
</div>

<details>
<summary><b>All 9 Visual Modes CLI Reference &amp; 3 Built-In Copyright-Free Demos</b></summary>

<br />

#### 6 Stage Templates (9 Visual Modes)

| Template | Stage Archetype | `--mode` / `--style` IDs | Aspect | Rendering Pipeline |
| :---: | :--- | :--- | :---: | :--- |
| **M1** | Vertical Hand-Journal Cascade | `vertical-cascade` (5 sticker themes) | `9:16` | `graphic-25d` (`15/15` gates) |
| **M2** | Horizontal Timeline Scroll | `horizontal-runner` | `16:9` | `graphic-25d` (`14/14` gates) |
| **M3** | Terraced Diorama / Mechanism | `paper-diorama` · `luminous-glass` · `ink-musicbox` | `9:16` | `cycles-baked` / `procedural-v7` |
| **M4** | Orbital Sanctuary / Water Mirror | `rain-lotus-mirror` · `orbital-astrolabe` | `9:16` | `cycles-baked` |
| **M5** | Open 3D Sky Coaster | `coaster-3d` | `9:16` | `procedural-v7` |
| **M6** | High-Speed Crystal Corridor | `cyber-pulse-highway` | `9:16` | `cinema-optical` |

#### 3 Built-In Copyright-Free Demos (`demos/`)

| Slug | Title | Audio & Lyrics Source | Default Theme | License |
| :--- | :--- | :--- | :--- | :--- |
| `summer-breeze` | Summer Breeze | Original guitar + kalimba + original lyrics (60s) | `botanical-summer` | CC0-1.0 / MIT |
| `shuidiaogetou` | 水调歌头 | Original pentatonic guzheng + Su Shi (1076 AD) poem (62s) | `ink-porcelain` | CC0-1.0 / Public Domain |
| `nocturne-etude` | Moonlit Etude | Original F-minor piano etude, instrumental (70s) | `moonlit-nocturne` | CC0-1.0 / MIT |

*(All 3 demos can be deterministically regenerated via `python3 pipeline/generate_demos.py`.)*

</details>

---

<a id="philosophy"></a>

## Design Philosophy

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./docs/assets/philosophy-en-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="./docs/assets/philosophy-en-light.svg" />
  <img src="./docs/assets/philosophy-en-light.svg" alt="Marble Music Studio Four Core Design Principles" width="100%" />
</picture>

1. **Notes First, Solve Back**: Standard audio visualizers pulse vaguely with volume, and forward physics simulations drift off-beat within seconds. This engine parses millisecond note and lyric timestamps first, then inversely solves Newtonian parabolas, impact bumper angles, and camera arcs so every hit lands on time.
2. **Gates Over Guesswork**: Visual taste is subjective, but broken frames are objective. Before exporting, a 15-point automated audit rejects overlapping lyrics, geometry clipping, out-of-frame impacts, and sync drift.
3. **Baked Stage × Live HDR**: Per-frame offline path tracing takes hours for a 60fps clip, while pure procedural WebGL often looks flat. Static and dual-state 2K environments are baked once in Blender Cycles (~3 minutes), then driven at 60fps by Three.js linear HDR optics and live water caustics.
4. **Open Engine, Local Vault**: The public repository carries only code and 3 copyright-free demos. Personal or commercial songs live in an external Private Creator Vault directory so you can pull upstream engine updates without ever polluting Git history.

---

<a id="architecture"></a>

## System Architecture

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./docs/assets/architecture-en-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="./docs/assets/architecture-en-light.svg" />
  <img src="./docs/assets/architecture-en-light.svg" alt="Marble Music Studio Four-Layer Architecture" width="100%" />
</picture>

Core solvers and renderers live in `engine/` as native ESM shared between the live browser studio and headless offline renderer, keeping preview and final 60fps output frame-identical.

---

<a id="private-vault"></a>

## Using Your Own Music (Private Vault)

Keep copyrighted audio, lyrics, and per-song declarative `theme.json` overrides outside the open-source repository and link the folder via git-ignored `.env.local`:

```bash
# 1) Create and link an external vault directory
npm run studio -- init ../marble-private-vault --link

# 2) Import local audio or MIDI (+ optional LRC lyrics)
npm run studio -- import ./my-song.mp3 --lrc ./my-song.lrc

# 3) Preview or render by slug (exports stay inside the vault's output/)
npm run studio -- preview my-song
npm run studio -- render my-song --style auto --auto-clip
```

See **[docs/PRIVATE_VAULT_GUIDE.md](./docs/PRIVATE_VAULT_GUIDE.md)** for directory layout and `theme.json` override syntax.

---

<a id="cli"></a>

## CLI Reference & Advanced

| Task | Command |
| :--- | :--- |
| Diagnose local runtime (Node / FFmpeg / Chrome / Python / Vault) | `npm run studio -- doctor` |
| List all built-in styles and mode IDs | `npm run studio -- styles` |
| Capture an 8-frame 4×2 framing check strip (~10s) | `npm run studio -- shots summer-breeze --style paper-diorama` |
| Run 15-point layout and beat-sync release audit | `npm run studio -- audit summer-breeze --mode vertical-cascade` |
| Generate 9:16 / 3:4 / 16:9 cover cards (requires Python Tier 1) | `npm run studio -- covers ./output.mp4 --song summer-breeze` |
| Build static GitHub Pages bundle into `dist/` (~11.8 MB) | `npm run build:pages` |
| Run full automated regression test suite | `npm test` |

<details>
<summary><b>Optional Python Tiers (Tier 1 / Tier 2) &amp; Multi-GPU Auto-Detection</b></summary>

<br />

| Tier | Install Command | Size | What It Adds |
| :--- | :--- | :---: | :--- |
| **Tier 0 · Default** | `npm install` | ~150 MB | Web Studio, GitHub Pages, CLI `preview` / `recommend` / `audit` / `import` / `render` |
| **Tier 1 · Python Core** | `pip install -r pipeline/requirements-core.txt` | ~100 MB | Physics Foley synthesis (`synth_foley.py`), 3-platform cover cards (`generate_covers.py`), demo synth |
| **Tier 2 · Python AI** | `pip install -r pipeline/requirements-ai.txt` + `npm run setup:sofa` | ~3 GB | Demucs 4-stem vocal separation + SOFA forced singing alignment (`npm run studio -- align`) |

PyTorch falls back automatically across `CUDA -> Apple MPS -> CPU`; Blender Cycles baking falls back across `OptiX -> CUDA -> HIP -> Metal -> oneAPI -> CPU` (`CYCLES_BACKEND=AUTO`).

</details>

<details>
<summary><b>GitHub Pages Deployment, Non-Goals &amp; Open Adapter</b></summary>

<br />

- **Deploy Static Web Studio**: Fork or push to GitHub, set **Settings -> Pages -> Source** to **GitHub Actions**, and push to `main` (or trigger **Deploy Live Web Studio to GitHub Pages** manually). `pipeline/build_pages.mjs` emits a subpath-safe `dist/` bundle with auto-traced Three.js ESM + Draco WASM and zero `node_modules`.
- **Non-Goals**: Not a general-purpose NLE timeline editor, not a hosted multi-tenant SaaS renderer, never bundles copyrighted audio/lyrics/weights, and never uses Cycles for per-frame offline movie rendering.
- **Open Director Adapter**: See **[docs/ENGINE_ADAPTER.md](./docs/ENGINE_ADAPTER.md)** and `.mv-studio.yaml`.

</details>

---

**Community & License** · Contributions welcome for new sticker palettes, stage renderers, and tokenizers: [Contributing](./CONTRIBUTING.md) · [Code of Conduct](./CODE_OF_CONDUCT.md) · [Security](./SECURITY.md) · [Changelog](./CHANGELOG.md) · [Third-Party Notices](./THIRD_PARTY_NOTICES.md)

Source code under [MIT License](./LICENSE) · Pre-baked 3D assets (`assets/baked/`) under CC-BY-4.0 · Built-in demos (`demos/`) under CC0-1.0 / Public Domain.
