# Contributing to Marble Music Studio

Thank you for your interest in contributing to **Marble Music Studio**! This guide covers our development workflow, architectural boundaries, copyright rules, and automated release gates.

---

## 1. Local Setup (30 Seconds, Zero Python Required)

Requirements: **Node.js >= 20** (Python 3.10+ is only needed for optional Foley/cover/AI scripts).

```bash
git clone https://github.com/cpsa3/marble-music-studio.git
cd marble-music-studio
npm install
npm test
npm run dev
# Open http://127.0.0.1:8765/web/
```

Check your environment status anytime with:

```bash
npm run studio -- doctor
```

---

## 2. Hard Boundaries (Please Read Before Opening a PR)

1. **Zero Copyrighted Content**: Never commit copyrighted audio (`.mp3`, `.wav`, `.flac`), commercial song lyrics, commercial song titles/artist regexes, or proprietary model weights into this repository. Keep personal/copyrighted tracks strictly in a local **Private Creator Vault** outside this repository (see [docs/PRIVATE_VAULT_GUIDE.md](./docs/PRIVATE_VAULT_GUIDE.md)).
2. **Zero Personal Machine Paths or Secrets**: Never commit `.env.local`, personal filesystem paths, or tokens.
3. **Isomorphic Zero-Build Browser Core**: Everything under `web/` and `engine/*.js` (except Node-only `*.mjs` helpers) must remain pure standard ES Modules that load directly in modern browsers AND package cleanly via `npm run build:pages`.
4. **Stay Within Project Scope**: We focus tightly on **true-physics choreography × cinema-grade 3D stages × music synchronization**. Please open an issue before proposing unrelated timeline-editor or backend features.

---

## 3. High-Impact Contribution Areas

- **New M1/M2 Visual Themes & Stickers**: Declarative color palettes, props, and SVG stickers.
- **New 3D Stage Templates / Renderers**: Following our decoupled solver + renderer + `audit_plan.mjs` gate architecture.
- **Multilingual Lyric Tokenization & Style Lexicons**: Additional European/Asian script edge cases in `engine/audio/lyricTokenizer.js` and `engine/planner/styleRecommender.js`.
- **Cross-Platform Polish**: Windows / Linux Chrome, font, GPU, and CLI improvements.

---

## 4. Verification Checklist Before Submitting a PR

Run these locally and confirm all pass with zero dirty untracked files:

```bash
# 1. Full physics, layout, HTTP security, multilingual, and CLI test suite
npm test

# 2. Static GitHub Pages bundle build
npm run build:pages

# 3. Ensure no accidental __pycache__ or temp outputs were left behind
git status
```

Use clear commit messages (e.g., `feat(cli): ...`, `fix(physics): ...`, `docs(readme): ...`) and describe the user-visible impact plus test evidence in your Pull Request.
