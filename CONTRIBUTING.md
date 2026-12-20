# Contributing to StudyFlow

Thank you for your interest in improving **StudyFlow**!

## Reporting Bugs or Suggesting Features
- Open an issue using the **Bug Report** or **Feature Request** template.
- For bugs, include your Windows version (`10` or `11`), build type (`Portable` or `Setup`), version number (e.g., `v1.0.0`), display scaling (e.g., `100%`, `125%`, `150%`), and clear steps to reproduce.

## Local Development Setup
```bash
git clone https://github.com/M7md-3mr/StudyFlow.git
cd StudyFlow
npm install
node tests/verify-math.js
npm start
```

## Pull Request Guidelines
1. Keep the app **100% offline-first** and lightweight (zero external CDNs, cloud APIs, or heavy runtime dependencies).
2. Match the **Liquid Glass** design system and `.perf-mode` across all 4 themes (`Obsidian`, `Prism`, `Clear Mist`, `Emerald`).
3. Verify zero syntax errors across all JS files (`node --check <file>`), run `node tests/verify-math.js` for math/solver changes, and test the **Portable** (`npm run dist:portable`) or **Setup** (`npm run dist:setup`) build before submitting.
4. Never commit `node_modules/`, `dist/`, `release/`, `out/`, `.eb-cache/`, `*.bak`, `*.tmp`, `.env*`, or personal `StudyFlow-Data/` files.
