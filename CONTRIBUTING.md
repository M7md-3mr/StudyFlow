# Contributing to StudyFlow

Thank you for your interest in improving **StudyFlow**!

## Reporting Bugs or Suggesting Features
- Open an issue using the **Bug Report** or **Feature Request** template.
- For bugs, include your Windows version (`10` or `11`), build type (`Portable` or `Setup`), version number (e.g., `v5.4.0`), and clear steps to reproduce.

## Local Development Setup
```bash
git clone https://github.com/M7md-3mr/StudyFlow.git
cd StudyFlow
npm install
npm start
```

## Pull Request Guidelines
1. Keep the app **100% offline-first** and lightweight (avoid heavy runtime dependencies).
2. Match the **Liquid Glass** design system across all 4 themes (`Obsidian`, `Prism`, `Clear Mist`, `Emerald`).
3. Verify zero syntax errors across all JS files (`node --check <file>`) and test both **Portable** and **Setup** builds (`npm run dist`) before submitting.
4. Never commit `node_modules/`, `dist/`, `.eb-cache/`, or personal `StudyFlow-Data/` files.
