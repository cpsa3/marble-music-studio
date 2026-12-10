# Changelog

All notable changes to **Marble Music Studio** are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.0.0] - 2026-12-10

Initial public open-source release on a clean, copyright-free Git history.

### Added
- **6 Orthogonal True-Physics 3D Stage Templates (`M1`～`M6`)**:
  - `M1` (`vertical-cascade`): 9:16 24° oblique studio hand-journal cascade with sculpted 3D props, die-cut stickers, and embedded karaoke cards (`15/15` automated gate).
  - `M2` (`horizontal-runner`): 16:9 side-scroll parallax journal (`14/14` automated gate).
  - `M3` (`paper-diorama`, `luminous-glass`, `ink-musicbox`): Cycles 2K walnut shadowbox & terraced mechanism stages.
  - `M4` (`rain-lotus-mirror`, `orbital-astrolabe`): Cycles 2K dual-state pond with live GPU caustics and brass orbital astrolabe.
  - `M5` (`coaster-3d`): True 3D XYZ open sky coaster with drone chase & portal climax.
  - `M6` (`cyber-pulse-highway`): Three.js `0.187` linear HDR `CinemaOpticalPipeline` with dispersion, selective SSR, and 7× shutter blur.
- **100% Copyright-Free Built-In Demos (`demos/`) & Private Creator Vault**:
  - Bundled 3 reproducible copyright-free/public-domain demos (`summer-breeze`, `shuidiaogetou`, `nocturne-etude`) with instant audio playback.
  - Complete **Private Creator Vault** decoupling (`MARBLE_VAULT_DIR`, `.env.local`, `--vault`) and declarative single-song `theme.json` override protocol so users can create with local/copyrighted music outside the public repo.
- **Unified Single-Command CLI (`npm run studio --`) & Zero-Python Local Importer**:
  - 12 subcommands (`preview`, `render`, `recommend`, `audit`, `shots`, `covers`, `import`, `init`, `vault`, `styles`, `align`, `doctor`).
  - Zero-Python local `.mp3 / .wav / .flac / .ogg / .m4a / .mid` (+ optional `.lrc`) spectral onset analysis, standalone MIDI PCM WAV synthesis, ephemeral staging, and Vault scaffolding.
- **Multilingual Lyrics, Style Recommender & i18n**:
  - Script-aware tokenizer (`engine/audio/lyricTokenizer.js`) supporting CJK, English contractions, Japanese morae, Korean Hangul, accented European Latin (including NFD), Cyrillic, and Greek, plus Mode 1 (aligned) and Mode 2 (unlabeled LRC) karaoke timing.
  - Bilingual (`ZH/EN/JA`) mood lexicon with Unicode word boundaries and pure-instrumental acoustic DNA recommendation.
  - Dynamic script-aware badges, archway plaques, ending cards, and PIL cover palettes across all renderers.
- **Cross-Platform Runtime, GPU & Stratified Python Dependencies**:
  - Automatic PyTorch `cuda -> mps -> cpu` and Blender Cycles `OPTIX -> CUDA -> HIP -> METAL -> ONEAPI -> CPU` detection.
  - Cross-platform font stacks (macOS / Linux Noto / Windows YaHei & Segoe UI) and pinned `pipeline/requirements-core.txt` (zero PyTorch) vs. `pipeline/requirements-ai.txt`.
  - Cross-platform Node wrappers (`setup_sofa.py`, `run_covers.mjs`, `run_setup_sofa.mjs`) replacing shell-only helpers.
- **Zero-Bundler GitHub Pages Packager, 3-OS CI & Community Governance**:
  - `npm run build:pages` (`pipeline/build_pages.mjs`) packages a ~11.8 MB subpath-safe static Web Studio bundle (`dist/`) with auto-traced Three.js ESM + Draco WASM and pre-generated `api/catalog.json` (zero `node_modules`).
  - 3-OS GitHub Actions CI (`.github/workflows/ci.yml`: Ubuntu Node 20/22, macOS Node 20, Windows Node 20, plus Ubuntu Python Core PIL/SciPy job) and automated GitHub Pages deployment (`.github/workflows/pages.yml`).
  - Bilingual `README.md` (Chinese-first) / `README.en.md`, `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `SECURITY.md`, Issue/PR templates, `LICENSE` (MIT), and `THIRD_PARTY_NOTICES.md`.

### Security
- Loopback-only (`127.0.0.1`) local Studio HTTP server with dotfile blocking, traversal & Windows backslash blocking, NUL-byte filtering, and symlink/junction escape prevention.
- Strict repository-boundary containment (including `..`-prefixed paths and dangling symlinks) on Vault initialization, media import, and Pages output builds.
- Zip-Slip archive path validation in optional SOFA weight extraction (`pipeline/setup_sofa.py`) and zero shell-interpolated subprocess calls across the CLI and pipeline.
