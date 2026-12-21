<div align="center">
  <img src="assets/icon.png" alt="StudyFlow Icon" width="88" height="88" />
  <h1>StudyFlow</h1>
  <p><strong>An always-on-top, offline-first Liquid Glass desktop study &amp; STEM productivity suite for Windows.</strong></p>

  <p>
    <img src="https://img.shields.io/badge/Version-1.1.0-38bdf8?style=flat-square" alt="Version 1.1.0" />
    <img src="https://img.shields.io/badge/Platform-Windows%2010%20%2F%2011-0ea5e9?style=flat-square&logo=windows" alt="Windows 10/11" />
    <img src="https://img.shields.io/badge/Built%20with-Electron%2041-818cf8?style=flat-square&logo=electron" alt="Electron 41" />
    <img src="https://img.shields.io/badge/Offline--First-100%25%20Local-34d399?style=flat-square" alt="Offline-First" />
    <img src="https://img.shields.io/badge/License-ISC-c084fc?style=flat-square" alt="ISC License" />
  </p>

  <p>
    <a href="#visual-showcase">Screenshots</a> •
    <a href="#key-features">Features</a> •
    <a href="#global-hotkeys">Hotkeys</a> •
    <a href="#download--installation">Download</a> •
    <a href="#development--building">Build from Source</a> •
    <a href="#project-architecture">Architecture</a>
  </p>
</div>

---

## Why StudyFlow?

Studying from lecture videos, textbooks, PDFs, and code editors usually means constantly Alt-Tabbing between a timer, file folders, calculator, grapher, periodic table, screenshot editor, music player, and task list. **StudyFlow `v1.1.0`** brings all of them into one lightweight, **always-on-top Liquid Glass** Windows desktop suite that runs **100% locally offline** with zero cloud accounts, zero telemetry, and zero subscriptions.

---

## Visual Showcase

### 1. Study Hub, Analytics, Dynamic Island &amp; Corner Video Clock

| Full Study Hub (Focus &amp; Controls) | 12-Week Subject Study Analytics | Clear Mist Light Theme &amp; All 6 Tools |
| :---: | :---: | :---: |
| <img src="docs/screenshots/focus-hub.png" alt="StudyFlow v1.0.0 Focus Hub" width="250" /> | <img src="docs/screenshots/analytics-heatmap.png" alt="12-Week Study Analytics Heatmap and Subject Breakdown" width="250" /> | <img src="docs/screenshots/light-theme-mist.png" alt="Clear Mist Light Theme with All 6 Tools" width="250" /> |

<div align="center">
  <p><strong>Dynamic Island Pill (<code>Ctrl+Shift+5</code>) &amp; Corner Video Clock (<code>Ctrl+Shift+6</code>)</strong> — freely resizable with saved custom sizes &amp; <code>Ctrl+Scroll</code></p>
  <img src="docs/screenshots/dynamic-island.png" alt="Dynamic Island Pill" width="520" />
  &nbsp;&nbsp;
  <img src="docs/screenshots/corner-clock.png" alt="Corner Video Clock" width="220" />
</div>

### 2. Multi-Select Study Shelf, Tasks &amp; Markdown Quick Notes

| Multi-Select Quick Shelf (`Ctrl+Shift+1`) | Categorized Tasks &amp; Nested Subtasks | Markdown Quick Notes (Preview &amp; Checklists) |
| :---: | :---: | :---: |
| <img src="docs/screenshots/quick-shelf.png" alt="Multi-Select Quick Study Shelf Pop-Out" width="260" /> | <img src="docs/screenshots/tasks-subtasks.png" alt="Categorized Tasks and Auto-Completing Subtasks" width="245" /> | <img src="docs/screenshots/markdown-notes.png" alt="Sanitized Markdown Quick Notes Preview" width="245" /> |

### 3. Offline STEM Calculator, Pro Grapher, 14-Section Guide &amp; Periodic Table

| STEM Calculator &amp; Pro Grapher (`Ctrl+Shift+2`) | 14-Section Interactive Syntax Guide (`F1`) |
| :---: | :---: |
| <img src="docs/screenshots/quick-calc.png" alt="STEM Calculator and Pro Offline Grapher" width="440" /> | <img src="docs/screenshots/calc-guide.png" alt="Searchable 14-Section Calculator Guide" width="420" /> |

<div align="center">
  <p><strong>Compact 118-Element Periodic Table (<code>Ctrl+Shift+3</code>)</strong> — exact 1:1 symmetric tiles, zero scrolling, 4 themes</p>
  <img src="docs/screenshots/periodic-table.png" alt="Compact 118-Element Periodic Table" width="560" />
</div>

### 4. STEM Spotlight &amp; Screen Whiteboard

<div align="center">
  <p><strong>Universal STEM Spotlight (<code>Ctrl+Shift+Space</code>)</strong> — instant offline search across Math, 118 Elements &amp; Workspace</p>
  <img src="docs/screenshots/spotlight.png" alt="Lean 3-Source Universal STEM Spotlight" width="460" />
</div>

<div align="center">
  <p><strong>Screen Whiteboard (<code>Ctrl+Shift+4</code>)</strong> — Draw, Control PC (<code>V</code>), Region Snip-to-Shelf (<code>S</code>) &amp; Color Wheel Studio</p>
  <img src="docs/screenshots/whiteboard-studio.png" alt="Screen Whiteboard with Region Snip and Color Wheel Studio" width="760" />
</div>

---

## Key Features

### 1. Three Seamless Window Modes, Battery Saver & Multi-Monitor Recovery
- **Full Study Hub**: 5-tab Liquid Glass workspace (`Focus`, `Shelves`, `Audio`, `Tools`, `Tasks`) across **4 themes** (`Obsidian`, `Prism`, `Clear Mist`, `Emerald`) with custom theme-matched dropdown menus and consistent contrast across every pop-out window.
- **Dynamic Island Pill (`Ctrl+Shift+5`)**: Floating frosted pill with live progress ring, system clock & battery telemetry, media controls, size presets (`S`, `M`, `L`, `XL`), live slider & `Ctrl+Scroll` scaling, and **Saved Custom Sizes**.
- **Corner Video Clock (`Ctrl+Shift+6`)**: Ultra-clear transparent corner timer built to sit unobtrusively over lecture videos, with 4-corner snapping, adjustable opacity, anchor-preserving size presets (`XS`, `S`, `M`, `L`, `XL`), and `Ctrl+Scroll` live scaling.
- **Battery Saver (`Reduce Blur & Transparency`)**: Optional `.perf-mode` toggle in Settings replaces heavy blur passes with crisp translucent surfaces across all 4 themes.
- **Multi-Monitor & DPI Failsafe**: Strict work-area bounds clamping on launch and live display changes, single-instance lock, and a **Reset All Window Positions** command in Settings and the System Tray.

### 2. Pomodoro Timers, Unlimited Flip-Clock Stopwatch & Subject Analytics
- Built-in Pomodoro presets (`25m`, `50m`, `5m`, `15m`), **Manual & Saved Custom Timer** chips, optional **Auto-Cycle**, and opt-in **Auto-Minimize Hub on Focus Start**.
- **Unlimited Flip-Clock Stopwatch** that counts upward with no cap and logs sessions directly to your daily goal & streak.
- **Subject-Tagged Study Analytics (`Focus → Analytics`)**: Tag sessions by Shelf/Subject (`study-sessions.json`) and view a pure-SVG **12-Week Study Consistency Heatmap** with hover tooltips, daily/weekly **Subject Breakdown** bars, and 1-click **Export CSV / Export `.md`**.

### 3. Multi-Select Quick Study Shelf (`Ctrl+Shift+1`) — Hold & Drop IN & OUT
- Organize files, folders, links, and text snippets across multiple color-coded study shelves, synced live in both directions with the main Hub.
- **True Multi-Selection**: `Click` selects one item, `Ctrl+Click` toggles, `Shift+Click` selects a contiguous range, `Ctrl+A` selects all visible items, and `Esc` clears selection.
- **Batch Drag IN & Native Multi-Item Drag OUT**: Drop multiple files/folders simultaneously in one atomic save, or drag all selected local files out together via Electron `startDrag({ files })` to Explorer, Desktop, Discord, Chrome, or Office (mixed URL/missing items are skipped gracefully with a status notice).
- **Atomic Bulk Delete & Missing-Item Recovery**: Remove all selected items at once via **`Remove Selected`** or `Delete`/`Backspace`. Moved or deleted local paths show a **`Missing`** badge with 1-click **`Fix`** (relocate) and **`Remove`** buttons.
- Export any shelf to a structured **Markdown + `./assets/` images** bundle.

### 4. Complete Offline STEM Calculator (`Ctrl+Shift+2`), Pro Grapher & 12-Section Guide (`F1`)
Zero external math or charting libraries — powered by modular, safe AST engines under `modules/` (zero `eval()` / `new Function()`):
- **Free-Form Equation & System Solver (`solver.js`)**: Natural implicit multiplication (`2x`, `3(x-1)`, `xy`), rational/radical/absolute/trig/exp/log equations with automatic **pole & extraneous-root rejection** (`(x^2-1)/(x-1)=3`, `sqrt(x+3)=x-1`, `1/x=0`), and 2–3 variable **linear (RREF)** & **nonlinear (multi-start damped Newton)** systems.
- **Inline Combinatorics & Discrete Systems (`BigInt`)**: Natural `C`/`P` syntax (`3Cx=3`, `yC3=20`, `12Cx=12C(x+4)`, `(n+1)C3=2*nC2`, `nP2=56`, `n!/(n-2)!=30`, `xCy=10; xPy=60`) with strict lexer disambiguation so `cos`, `pi`, `phi`, and `m*c^2` never conflict.
- **Target Expression Evaluation (`=>` / `?`) & Invariant Detection**: Solve and evaluate targets in one line (e.g., `xCy=10; xPy=60 => x+y`, `(x+y)P2=90; (x-y)C2=6 => x*y`, `1/x+x=5 => x^2+1/x^2`, and underdetermined invariants like `2x+3y=10 => 4x+6y` → `20`).
- **Full Number Theory (`number-theory.js`)**: Deterministic 64-bit `isPrime`, `factor`, `divisors`, `tau`, `sigma`, `classify`, `phi`, `mu`, `omega`, `fib`, `digitSum`, variadic `gcd`/`lcm`, `egcd`, `diophantine`, `mod`/`modPow`/`modInv`/`modSolve`, `crt`, `legendre`/`jacobi`, Base-N (`toBin`/`toHex`/`toOct`/`toBase`/`fromBase`), and bitwise ops.
- **Grades 10–12 STEM & Mechanics (`stem-math.js`, `mechanics.js`, `units.js`)**: Trig/Triangles (`SSS/SAS/ASA/AAS/SSA`), `polyDiv`/`polyRoots` (Durand-Kerner)/`parabola`, N×N matrices/`det`/`inv`/`rref`/`cramer`/`linprog`, 1- & 2-var stats (`quartiles`, `pearson`, `spearman`, `linreg`), Normal/Binomial distributions (`invnorm`), Calculus (`lim`, `diff`, `diff2`, `diffN`, `tangent`, singularity-guarded `int`, `riemann`, `areaBetween`, `volX`, `extrema`, `motion`, `euler` ODE), Complex (`demoivre`, `croots`), 3D vectors & solid geometry, Mechanics (`suvat`, `projectile`, `resultant`, `lami`, `incline`, `circular`, `energy`, `power`), and case-sensitive inline **Unit Conversions** (`25 C to K`, `12 eV to J`, `90 km/h to m/s`, `2 atm to kPa`, wavelength↔frequency, electrical, data) + compact **Units Drawer**.
- **Calculator QoL**: `Ans` recall, persistent variable assignment (`k := 9.81`), **`STD / SCI / ENG`** (SI prefixes), **`DEC / FRAC`** toggles, and persistent **History** drawer.
- **Pro Offline Grapher (`grapher.js`)**: HiDPI DPR-scaled `<canvas>` supporting multi-curve persistence (show/hide/delete), explicit curves with **asymptote & jump discontinuity breaks**, implicit conics (Marching Squares), inequalities, parametric, polar, ODE slope fields (click canvas to trace Euler curve), Argand diagrams, `f'(x)`/`f''(x)`/`∫ Area` toggles, clickable snap dots (roots, intercepts, extrema, intersections), wheel zoom, pan, **Reset**, **Fit Y**, **`π-Axis`**, **Copy PNG**, and **Save to Shelf**.
- **Offline Chemistry (`chemistry.js`)**: Exact atomic masses from all 118 elements, case-sensitive formula parser (nested `()`/`[]`, hydrates `.`/`·`, ionic charges), exact `BigInt` rational equation balancer (`balance`), `molar`, `moles`/`mass`, `molarity`/`dilute`, `gas` (PV=nRT with inline units), and `ph` (strong + exact quadratic weak acid/base).
- **Offline Electricity & Magnetism (`em.js`)**: `rser`/`rpar`, `cser`/`cpar`, `ohm`, `vdiv`, `kirchhoff`/`kvl` (RREF), `rc`, `rlc`, `coulomb`, `lorentz` (with `proton`/`electron` presets & cyclotron `r, T, f`), `wireforce`, `bwire`, `bloop`, `bsolenoid`, `mflux`, `faraday`, and `transformer`.
- **Searchable 14-Section Interactive Guide (`? Guide` / `F1`)**: Exact syntax, rules, examples, expected outputs, and 1-click **`Copy`**, **`Try →`**, and **`Graph →`** buttons — now including **Section 13: Chemistry** and **Section 14: Electricity & Magnetism**.

### 5. Compact 118-Element Periodic Table (`Ctrl+Shift+3`)
- All **118 elements** displayed simultaneously in mathematically symmetric 1:1 square tiles with **zero scrolling**, themed cleanly across all 4 themes.
- Full inspector: atomic mass, oxidation states, electronegativity, 1st ionization energy, atomic radius, melting/boiling points (`°C ⇄ K`), density, electron shells, superscript configuration, block/period/group, discovery year, and real-world uses.
- `Family / Phase / Block` views, clickable legend filtering, search, and click-to-pin (also pinnable directly from Spotlight).

### 6. Screen Whiteboard (`Ctrl+Shift+4`) — Draw, Control PC, Snip-to-Shelf & Color Wheel
- Pre-warmed zero-delay overlay with **Clear (transparent)**, **White**, and **Dark** boards + toggleable grid.
- **Control PC Mode (`V`)**: Click, pause, or scrub videos underneath while keeping annotations visible.
- **Region Snip-to-Shelf (`S`, image-only, zero OCR)**: Drag a rectangle over any region of the active display (HiDPI scaled, composited with your drawings) with floating **Copy PNG**, **Save to Shelf**, **Save As…**, and **Cancel** buttons.
- **Color Wheel Studio**: Interactive HSV wheel, Brightness & Opacity sliders (`10%–100%`), editable **HEX / R / G / B** fields, recent colors, and bounded **40-snapshot Undo/Redo** memory cap.

### 7. Universal Offline STEM Spotlight (`Ctrl+Shift+Space`)
- Lightweight, instant Liquid Glass command palette closing on `Esc` or blur, searching **3 local sources only** (no Formula/Constants/Pinout Vault):
  1. **Live Math, Equations, Combinatorics, Number Theory & Unit Conversions** (`Enter` copies, `Shift+Enter` opens in Calculator).
  2. **118 Elements** (`Enter` opens pinned in Periodic Table).
  3. **Personal Workspace** (Study Shelves, Tasks, Quick Notes).

### 8. Course-Safe Audio, Tasks, Markdown Quick Notes & Crash-Safe Storage
- **Unified Audio Control Center**: Course-Safe default (`pcAudioBridgeEnabled = false` so no PowerShell runs at startup alongside protected course platforms), opt-in WinRT media & CoreAudio per-app mixer, **My Audio** multi-shelf groups & linked local folders, and synthesized offline Ambience (Rain, Brown Noise, Ocean, Fireplace) + optional streams.
- **Categorized Tasks & Auto-Completing Subtasks**: Nested subtasks auto-complete parent tasks when all children are checked.
- **Markdown Quick Notes + Offline KaTeX**: Toggle sanitized zero-XSS **Preview** with headings, bold/italic, inline/fenced code, lists, interactive `- [ ]` checklists, **`Ctrl+T`** timestamp insertion, and **100% offline KaTeX LaTeX math** (`$F=qvB$`, `$$...$$`) in both the main Hub and floating Tasks & Notes pop-out.
- **Crash-Safe Atomic Persistence**: Writes via `<file>.tmp` + `fsync` + retry rename with 3 rolling `.bak` backups and automatic recovery, plus **Export / Import Full Backup (`.json`)** in Settings.

---

## Global Hotkeys

All shortcuts work globally across Windows and can be rebound or disabled in **Settings → Global Hotkeys** (amber `⚠` indicator warns immediately if another app has claimed a shortcut):

| Default Shortcut | Action |
| :---: | :--- |
| `Ctrl+Shift+1` | Toggle **Quick Study Shelf** (Multi-Select Drag IN / OUT) |
| `Ctrl+Shift+2` | Toggle **Quick STEM Calculator & Pro Grapher** |
| `Ctrl+Shift+3` | Toggle **Compact 118-Element Periodic Table** |
| `Ctrl+Shift+4` | Toggle **Screen Whiteboard** (`V`: Control PC, `S`: Snip-to-Shelf, `Ctrl+S`: Save PNG) |
| `Ctrl+Shift+5` | Toggle **Dynamic Island Pill** |
| `Ctrl+Shift+6` | Toggle **Corner Video Clock** |
| `Ctrl+Shift+7` | Toggle **Quick Tasks & Notes** (Floating Checklist & Markdown) |
| `Ctrl+Shift+Space` | Toggle **Universal Offline STEM Spotlight** |
| `F1` | Open **14-Section Calculator & Syntax Guide** |

---

## Download & Installation

Download the latest Windows binaries from the **[Releases](https://github.com/M7md-3mr/StudyFlow/releases)** page:

| Package | Best For | Data Storage | Windows Startup |
| :--- | :--- | :--- | :--- |
| **`StudyFlow-Setup-1.1.0.exe`** | Daily installation on your PC | `%APPDATA%\studyflow\` | Starts quietly in System Tray on boot (all hotkeys active; toggle anytime in Tray or Settings) |
| **`StudyFlow-Portable-1.1.0.exe`** | USB / zero-install / quick testing | `StudyFlow-Data/` next to `.exe` | Optional (toggle anytime in System Tray or Settings) |

> **System Requirements**: Windows 10 or Windows 11 (64-bit). 100% offline after download.

---

## Development & Building

Requires **Node.js 20+** and **npm** on Windows:

```bash
# 1. Clone the repository
git clone https://github.com/M7md-3mr/StudyFlow.git
cd StudyFlow

# 2. Install dependencies
npm install

# 3. Run the automated STEM math & solver test suite (zero deps)
node tests/verify-math.js

# 4. Launch in development mode
npm start

# 5. Build Portable and/or NSIS Setup installers (output in dist/)
npm run dist
npm run dist:portable
npm run dist:setup
```

---

## Project Architecture

```text
StudyFlow/
├── main.js                   # Electron main process, atomic storage, multi-monitor clamping, IPC & tray
├── preload.js                # Secure contextBridge API for the main Hub window
├── popout-preload.js         # ContextBridge API for floating pop-out windows
├── overlay-preload.js        # ContextBridge API for Whiteboard & Region Snip overlay
├── index.html                # Main app views (Hub, Dynamic Island, Corner Clock & dialogs)
├── renderer.js               # Hub state, timers, analytics, Markdown notes, audio, tasks & settings
├── styles.css                # Liquid Glass design system (4 themes & Battery Saver .perf-mode)
├── shelf-window.html/.js     # Multi-select Quick Study Shelf (batch Drag IN/OUT, atomic delete)
├── calc-window.html/.js      # Quick STEM Calculator, Units Drawer, History & expandable Pro Grapher
├── calc-guide.html/.js       # Searchable 14-section Calculator & Syntax Guide (Copy / Try / Graph)
├── periodic-window.html/.js  # Compact 118-element square Periodic Table & rich inspector
├── spotlight-window.html/.js # Lean 3-source Universal Offline STEM Spotlight palette
├── notes-window.html/.js     # Floating Quick Tasks & Markdown+KaTeX Notes pop-out (live synced)
├── overlay.html/.js          # Screen Whiteboard, Control PC pass-through, Snip-to-Shelf & Color Wheel
├── modules/
│   ├── calculator.js         # Unified STEM dispatcher (Ans, :=, STD/SCI/ENG, DEC/FRAC)
│   ├── chemistry.js          # Molar mass, BigInt rational balancer, gas laws, molarity & pH
│   ├── em.js                 # DC/RC/RLC circuits, Kirchhoff, Coulomb, Lorentz, B-fields & Faraday
│   ├── markdown.js           # Unified zero-XSS Markdown + offline KaTeX renderer
│   ├── solver.js             # Safe AST parser, inline C/P, free-form equations, systems & invariants
│   ├── number-theory.js      # BigInt Miller-Rabin, Pollard rho, egcd, Diophantine, CRT, Base-N
│   ├── stem-math.js          # Trig, poly, matrices, LP, stats, distributions, calculus, vectors
│   ├── mechanics.js          # suvat, projectile, resultant, lami, incline, circular, energy, power
│   ├── units.js              # Case-sensitive inline unit converter & wavelength↔frequency bridge
│   ├── grapher.js            # DPR-scaled multi-mode Canvas grapher (asymptote break, Marching Squares)
│   └── glass-select.js       # Reusable theme-matched Liquid Glass dropdown component
├── vendor/
│   └── katex/                # Local offline KaTeX JS, CSS & 20 .woff2 fonts (zero CDN)
├── data/
│   └── stem-data.js          # Physical & chemical properties for all 118 elements
├── workers/
│   └── windows-bridge.ps1    # Persistent hidden NDJSON PowerShell bridge (Media & CoreAudio)
├── scripts/
│   └── embed-icon.js         # Offline PE icon & exact 32-bit RT_GROUP_ICON patcher
├── tests/
│   └── verify-math.js        # Zero-dependency automated STEM math & solver test suite
├── assets/                   # Application icons (.ico / .png) & NSIS sidebar bitmap
└── docs/screenshots/         # Showcase screenshots embedded in this README
```

---

## Contributing & License

- Contributions, bug reports, and feature ideas are welcome! See [CONTRIBUTING.md](CONTRIBUTING.md) and [CHANGELOG.md](CHANGELOG.md).
- Released under the [ISC License](LICENSE).
