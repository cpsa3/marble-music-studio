# Security Policy

## Supported Versions

Security fixes are maintained on the latest `1.x` release line on `main`.

| Version | Supported |
| :--- | :---: |
| `1.0.x` | Yes |
| `< 1.0.0` | No |

---

## Security Architecture & Boundaries

Marble Music Studio runs locally on the user's machine. Key security invariants we actively test in `npm test` include:

1. **Local Studio HTTP Server (`pipeline/studioServer.mjs`)**:
   - Binds to `127.0.0.1` by default (loopback only).
   - Blocks dotfiles (`.git`, `.env.local`), `..` traversal, Windows backslash (`\`) traversal, NUL bytes, and symlink escapes outside the repository / mounted Private Vault root.
2. **CLI & Private Vault Isolation (`bin/marble-studio.mjs`, `engine/audio/localMediaImporter.mjs`)**:
   - Refuses to initialize a Private Vault or import user media inside the public repository (including `..`-prefixed directories and dangling symlinks).
   - Invokes external binaries (`ffmpeg`, Python, Chromium, OS browser launchers) strictly with argument arrays (`execFileSync` / `spawnSync` / `spawn`) — never shell-interpolated command strings.
3. **Optional SOFA Weight Extraction (`pipeline/setup_sofa.py`)**:
   - Enforces Zip-Slip path containment before extracting downloaded archives.
   - Optional Tier 2 AI alignment (`npm run setup:sofa` / `npm run align`) downloads upstream code and PyTorch `.ckpt` checkpoints from third-party GitHub Releases (`qiuqiao/SOFA`) and runs them locally on user request; only enable Tier 2 if you trust that upstream release.

---

## Reporting a Vulnerability

Please **do not** report security vulnerabilities in public GitHub Issues.

Instead, report vulnerabilities privately via **GitHub Security Advisories** (**Security -> Advisories -> Report a vulnerability** in this repository). Include:

- Affected file(s) and version/commit SHA
- Minimal reproduction steps or proof-of-concept
- Expected impact and any suggested remediation

We will acknowledge reports within 72 hours and coordinate a fix and disclosure timeline with you.
