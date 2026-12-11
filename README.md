<div align="center">
  <img src="assets/icon.png" alt="StudyFlow Icon" width="88" height="88" />
  <h1>StudyFlow</h1>
  <p><strong>An always-on-top, offline-first Liquid Glass desktop study &amp; STEM productivity suite for Windows.</strong></p>

  <p>
    <img src="https://img.shields.io/badge/Version-5.4.0-38bdf8?style=flat-square" alt="Version 5.4.0" />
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

Studying from lecture videos, textbooks, PDFs, and code editors usually means constantly Alt-Tabbing between a timer, file folders, calculator, periodic table, screenshot editor, music player, and task list. **StudyFlow** brings all of them into one lightweight, **always-on-top Liquid Glass** Windows desktop companion that works **100% locally offline** with zero cloud accounts or subscriptions.

---

## Visual Showcase

### 1. Study Hub, Resizable Dynamic Island Pill & Transparent Corner Video Clock

| Full Study Hub (Focus & Controls) | Categorized Tasks & Nested Subtasks | Clear Mist Light Liquid Glass Theme |
| :---: | :---: | :---: |
| <img src="docs/screenshots/focus-hub.png" alt="StudyFlow Focus Hub" width="250" /> | <img src="docs/screenshots/tasks-subtasks.png" alt="Categorized Tasks and Subtasks" width="250" /> | <img src="docs/screenshots/light-theme-mist.png" alt="Clear Mist Light Theme and Glass Dropdowns" width="250" /> |

<div align="center">
  <p><strong>Dynamic Island Pill (<code>Ctrl+Shift+5</code>) &amp; Corner Video Clock (<code>Ctrl+Shift+6</code>)</strong> — freely resizable with saved custom sizes &amp; <code>Ctrl+Scroll</code></p>
  <img src="docs/screenshots/dynamic-island.png" alt="Dynamic Island Pill" width="520" />
  &nbsp;&nbsp;
  <img src="docs/screenshots/corner-clock.png" alt="Corner Video Clock" width="220" />
</div>

### 2. Floating STEM & Study Pop-Out Tools

| Quick Study Shelf (`Ctrl+Shift+1`) | Quick Equation Calculator (`Ctrl+Shift+2`) | Full Equations & Syntax Guide (`? Guide`) |
| :---: | :---: | :---: |
| <img src="docs/screenshots/quick-shelf.png" alt="Quick Study Shelf Pop-Out" width="245" /> | <img src="docs/screenshots/quick-calc.png" alt="Quick Calculator with History" width="265" /> | <img src="docs/screenshots/calc-guide.png" alt="Complete Equations and Syntax Guide" width="285" /> |

| Compact 118-Element Periodic Table (`Ctrl+Shift+3`) | Screen Whiteboard — Control PC & Color Wheel (`Ctrl+Shift+4`) |
| :---: | :---: |
| <img src="docs/screenshots/periodic-table.png" alt="Compact 118-Element Periodic Table" width="420" /> | <img src="docs/screenshots/whiteboard-studio.png" alt="Screen Whiteboard with Color Wheel Studio" width="420" /> |

---

## Key Features

### 1. Three Seamless Window Modes & Saved Custom Sizes
- **Full Study Hub**: 5-tab Liquid Glass workspace (`Focus`, `Shelves`, `Audio`, `Tools`, `Tasks`) across **4 themes** (`Obsidian`, `Prism`, `Clear Mist`, `Emerald`) with custom theme-matched **Liquid Glass dropdown menus**.
- **Dynamic Island Pill (`Ctrl+Shift+5`)**: Floating frosted pill with live progress ring, system clock & battery telemetry, media deck, Hold & Drop support, size presets (`S`, `M`, `L`, `XL`), live slider & `Ctrl+Scroll` resizing, and **Saved Custom Sizes**.
- **Corner Video Clock (`Ctrl+Shift+6`)**: Ultra-clear transparent corner timer designed to sit unobtrusively over lecture videos, with 4-corner snapping, adjustable opacity, anchor-preserving size presets (`XS`, `S`, `M`, `L`, `XL`), `Ctrl+Scroll` live scaling, and **Saved Custom Sizes**.

### 2. Pomodoro Timers & Unlimited Flip-Clock Stopwatch
- Built-in Pomodoro presets (`25m`, `50m`, `5m`, `15m`) + **Manual & Saved Custom Timer** chips + optional Pomodoro **Auto-Cycle**.
- **Unlimited Flip-Clock Stopwatch** that counts upward without any cap and logs elapsed study time directly into your daily goal & streak.

### 3. Quick Floating Study Shelf (`Ctrl+Shift+1`) — Hold & Drop IN & OUT
- Organize files, folders, links, and text clips across multiple color-coded study shelves (`Physics`, `Hardware / ESP32`, `Research`, or custom shelves).
- Summon the compact floating **Quick Shelf** anywhere with `Ctrl+Shift+1`, synced live in both directions with the main hub.
- **Drag IN** files, folders, URLs, or text snippets; **Drag OUT** natively to Windows Explorer, Chrome, Discord, Word, or PowerPoint; **Launch All** items as a one-click workspace or export an entire shelf to a structured **Markdown + images** bundle.

### 4. Smart Equation & Scientific Calculator (`Ctrl+Shift+2`) + Full Interactive Guide
- **Equation Solver (`=`)**: Solves linear, quadratic (exact real/complex roots + discriminant Δ + parabola vertex), cubic (exact analytical), higher-degree polynomials, trig, exponential, and logarithmic equations.
- **Calculus**: Definite integrals `int(f(x), a, b)` (Simpson's Rule) and numerical derivatives `diff(f(x), x0)` (5-point stencil).
- **Complex Numbers & AC Phasors (`i` / `j`)**: Automatically outputs Rectangular (`a + bi`), Polar (`r ∠ θ°`), and Conjugate (`a - bi`).
- **28 Scientific Functions & 16 Built-in Math/Physics Constants** (`pi`, `e`, `c`, `g`, `G`, `h`, `hbar`, `mu0`, `eps0`, `qe`, `me`, `mp`, `kb`, `na`, `r`, `ans`) + automatic exact fractions & π-multiples.
- **Full History Drawer & Interactive Guide (`? Guide` / `F1`)**: Persistent 60-entry history with 1-click Clear, plus a searchable 7-section reference window with 42 clickable **`Copy`** & **`Try →`** live examples.

### 5. Compact 118-Element Periodic Table (`Ctrl+Shift+3`)
- All **118 elements** displayed simultaneously in mathematically symmetric 1:1 square tiles with **zero scrolling**.
- Full scientific inspector for every element: atomic mass, oxidation states, electronegativity, 1st ionization energy (`kJ/mol`), atomic radius (`pm`), melting & boiling points with **`°C ⇄ K`** toggle, density, electron shells, superscript electron configuration, block/period/group, discovery year, and real-world uses.
- Switch coloring between **`Family` / `Phase` / `Block`**, filter by clicking any legend item, search by name/symbol/number/uses, and click any element to **Pin** it while copying.

### 6. Screen Whiteboard (`Ctrl+Shift+4`) — Draw, Control PC & Color Wheel Studio
- Pre-warmed zero-delay overlay with **Clear (transparent)**, **White**, and **Dark** boards + toggleable grid.
- **Control PC Mode (`V`)**: Seamlessly click, pause, or scrub videos and apps underneath while keeping your annotations visible on screen, then switch back to **Draw** anytime.
- **Color Wheel Studio**: Interactive HSV Color Wheel, Brightness slider, **Opacity / Alpha** slider (`10%–100%`, saved per stroke), live editable **HEX / R / G / B** inputs, and recent custom colors.
- Pen, Highlighter, Line, Arrow, Rectangle, Ellipse, Multi-line Text, Eraser, Undo/Redo, collapsible draggable dock, and 1-click Save & Copy PNG (`Ctrl+S`).

### 7. Unified Audio Control Center
- **PC Media & Per-App Windows Volume Mixer**: Control Spotify, Chrome, Edge, VLC, and per-app Windows audio levels via WinRT GSMTC & CoreAudio.
- **My Audio Multi-Shelf Groups & Linked Folders**: Link entire local music/lecture folders as browsable playlists.
- **Offline Ambience Mixer**: Layered synthesized Rain, Warm Brown Noise, Ocean Waves, Fireplace, plus optional Lo-Fi streams.

### 8. Categorized Tasks, Auto-Completing Subtasks & Quick Notes
- Organize tasks across `All`, `Study`, `Tasks`, `Projects`, and custom color-coded categories.
- Add nested **Subtasks** inside any task — completing every subtask automatically marks the parent task complete (and unchecking reopens it).
- Built-in persistent **Quick Notes** scratchpad and **Multi-Slot Study Clipboard**.

---

## Global Hotkeys

All shortcuts work globally across Windows and can be customized or disabled via **Settings → Global Hotkeys** (click any box and press your key combo):

| Default Shortcut | Action |
| :---: | :--- |
| `Ctrl+Shift+1` | Toggle **Quick Study Shelf** (Drag IN / OUT) |
| `Ctrl+Shift+2` | Toggle **Quick Equation Calculator** (`F1` opens Full Guide) |
| `Ctrl+Shift+3` | Toggle **Compact 118-Element Periodic Table** |
| `Ctrl+Shift+4` | Toggle **Screen Whiteboard** (`V` toggles Draw / Control PC) |
| `Ctrl+Shift+5` | Toggle **Dynamic Island Pill** |
| `Ctrl+Shift+6` | Toggle **Corner Video Clock** |

---

## Download & Installation

Download the latest Windows binaries from the **[Releases](https://github.com/M7md-3mr/StudyFlow/releases)** page:

| Package | Best For | Data Storage | Windows Startup |
| :--- | :--- | :--- | :--- |
| **`StudyFlow-Setup-5.4.0.exe`** | Daily installation on your PC | `%APPDATA%\studyflow\` | Starts quietly in System Tray on boot (all hotkeys active; toggle anytime in Tray or Settings) |
| **`StudyFlow-Portable-5.4.0.exe`** | USB / zero-install / quick testing | `StudyFlow-Data/` next to `.exe` | Optional (toggle anytime in System Tray or Settings) |

> **System Requirements**: Windows 10 or Windows 11 (64-bit). No internet connection required after download.

---

## Development & Building

Requires **Node.js 20+** and **npm** on Windows:

```bash
# 1. Clone the repository
git clone https://github.com/M7md-3mr/StudyFlow.git
cd StudyFlow

# 2. Install dependencies
npm install

# 3. Launch in development mode
npm start

# 4. Build both Portable and NSIS Setup installers (output in dist/)
npm run dist

# Or build a single target:
npm run dist:portable
npm run dist:setup
```

---

## Project Architecture

```text
StudyFlow/
├── main.js                 # Electron main process, windows, global hotkeys, IPC, tray & startup
├── preload.js              # Secure contextBridge API for the main window
├── popout-preload.js       # ContextBridge API for floating pop-out windows
├── overlay-preload.js      # ContextBridge API for the full-screen Whiteboard overlay
├── index.html              # Main app views (Hub, Dynamic Island, Corner Clock & dialogs)
├── renderer.js             # Hub state, timers, shelves, audio, tasks, sizing & glass dropdowns
├── styles.css              # Liquid Glass design system (4 themes & custom dropdowns)
├── shelf-window.html/.js   # Compact Quick Study Shelf pop-out (Drag IN / OUT + live sync)
├── calc-window.html/.js    # Quick Equation Calculator pop-out & persistent History drawer
├── calc-guide.html/.js     # Detailed 7-section Calculator & Equations Guide (42 live examples)
├── periodic-window.html/.js# Compact 118-element square Periodic Table & rich inspector
├── overlay.html/.js        # Screen Whiteboard with Control PC pass-through & Color Wheel Studio
├── modules/
│   └── calculator.js       # Zero-dependency math, equation, calculus & complex solver engine
├── data/
│   └── stem-data.js        # Verified physical & chemical properties for all 118 elements
├── workers/
│   └── windows-bridge.ps1  # Background Windows bridge for WinRT media & CoreAudio mixer
├── assets/                 # Application icons (.ico / .png)
└── docs/screenshots/       # Showcase screenshots embedded in this README
```

---

## Contributing & License

- Contributions, bug reports, and feature ideas are welcome! See [CONTRIBUTING.md](CONTRIBUTING.md) and [CHANGELOG.md](CHANGELOG.md).
- Released under the [ISC License](LICENSE).
