# Changelog

All notable changes to **StudyFlow** are documented in this file.

## [1.1.0] — 2026-12-21
### Added
- **Offline LaTeX Math Rendering in Markdown Quick Notes (KaTeX)**: Bundled `vendor/katex/` (`katex.min.js`, `katex.min.css`, and 20 `.woff2` fonts) locally with zero CDN links and unified rendering across both the main Hub and floating Tasks & Notes pop-out (`modules/markdown.js`). Supports single- & multi-line `$$...$$` display blocks and conservative `$...$` inline math (leaving currency like `$5 to $10` untouched), protects fenced & inline code blocks, enforces `trust: false` and zero-XSS HTML escaping, and keeps interactive `- [ ]` checklists and `Ctrl+T` timestamps across all 4 themes and `.perf-mode`.
- **Offline Chemistry Module (`modules/chemistry.js`)**: Uses exact atomic masses directly from `data/stem-data.js` (now UMD-compatible for Node & Browser) and exact `BigInt` rational nullspace arithmetic. Includes case-sensitive formula parsing with nested `()`/`[]`, hydrates (`.`/`·`), and ionic charges; `molar`, `balance` (`->`, `=>`, `=` + ionic charge balance), `moles`/`mass`, `molarity`/`dilute`, `gas` (PV=nRT with inline units `kPa`/`Pa`/`bar`/`mmHg`/`atm`, `mL`/`m3`/`L`, `C`/`F`/`K`), and `ph` (strong + exact quadratic weak acid/base).
- **Offline Electricity & Magnetism Module (`modules/em.js`)**: Exact SI physical constants and solvers for `rser`, `rpar`, `cser`, `cpar`, `ohm`, `vdiv`, `kirchhoff`/`kvl` (using `SM.matRref`), `rc`, `rlc`, `coulomb`, `lorentz` (`particle=proton|electron` presets + cyclotron `r, T, f`), `wireforce`, `bwire`, `bloop`, `bsolenoid`, `mflux` (`θ` relative to normal), `faraday`, and `transformer`.
- **Spotlight, 14-Section Guide & Expanded Verification Suite**: Intercepted Chemistry & E&M before `hasEqOp` in `modules/calculator.js` so there is zero conflict with `C`/`P` combinatorics or equation solving; enabled instant Chemistry/E&M evaluation in Spotlight (`Chem`/`E&M` badges); expanded `? Guide` (`F1`) from 12 to **14 searchable sections**; and expanded `tests/verify-math.js` with Chemistry, E&M, lexer non-interference, and Markdown+KaTeX/XSS tests.

## [1.0.0] — 2026-12-20
### Added
- **Multi-Select Quick Study Shelf Overhaul**: ID-based `Click`, `Ctrl+Click`, `Shift+Click`, `Ctrl+A`, `Esc` selection, symmetrical selection bar (`Remove Selected`, `Clear`), atomic batch Drag IN, Electron `startDrag({ file, files, icon })` multi-item Drag OUT with skipped-item feedback, atomic bulk delete (`Delete`/`Backspace`), and missing-item `Missing` badge + 1-click **Relocate** (`Fix`). Removed **Launch All**.
- **Complete Offline STEM Calculator Engine (`modules/*`)**: Zero-dependency `number-theory.js`, `units.js`, `mechanics.js`, `stem-math.js`, `solver.js`, and unified `calculator.js` dispatcher supporting free-form equations (with pole & extraneous root rejection), discrete `BigInt` inline combinatorics (`3Cx=3`, `xCy=10; xPy=60 => x+y`, `(x+y)P2=90; (x-y)C2=6 => x*y`), linear/nonlinear 2–3 variable systems, invariant detection (`2x+3y=10 => 4x+6y`), number theory, matrices/LP, stats/distributions, calculus/ODEs, complex numbers, mechanics, smart unit conversions, `Ans`, variable assignment (`:=`), and `STD/SCI/ENG` + `DEC/FRAC`.
- **Pro Offline Grapher (`modules/grapher.js`) & 12-Section Guide**: DPR-scaled `<canvas>` grapher with multi-curve persistence, explicit asymptote breaking, implicit conics (Marching Squares), inequalities, parametric, polar, slope fields + click-to-trace Euler curves, Argand diagrams, `f'`/`f''`/integral shading, snap dots, zoom/pan/auto-fit Y/π-axis, Copy PNG, and Save to Shelf. Expanded `? Guide` (`F1`) into 12 searchable sections with `Copy`, `Try →`, and `Graph →`.
- **Universal Offline STEM Spotlight (`Ctrl+Shift+Space`)**: Lean 3-source Liquid Glass command palette (Live Math/Units, 118 Elements pinned in Periodic Table, and Shelves/Tasks/Notes — zero Formula Vault).
- **Whiteboard Region Snip-to-Shelf (`S`)**: High-DPI image-only capture (zero OCR) composited with annotations, floating **Copy PNG / Save to Shelf / Save As... / Cancel** bar, and bounded 40-snapshot Undo/Redo cap.
- **Markdown Quick Notes & Subject Study Analytics**: Sanitized zero-XSS Markdown Preview toggle with interactive checklists, `Ctrl+T` timestamp insertion, relative `./assets/` Shelf Markdown export, subject-tagged sessions (`study-sessions.json`), pure-SVG 12-week heatmap, subject breakdown bars, and CSV/Markdown report export.
- **Floating Quick Tasks & Notes Pop-Out (`Ctrl+Shift+7`)**: Always-on-top `notes-window` completing a symmetrical `2 × 3` Tools grid with live bidirectional sync to the main Hub, subtasks, Active Goal pinning, interactive Markdown checklists, and `Ctrl+T` timestamps.
- **Core Reliability & Battery Saver Mode**: Single-instance lock, `clampBoundsToVisibleDisplay` multi-monitor/DPI recovery + Tray **Reset All Window Positions**, atomic writes (`tmp` + `fsync` + retry rename + 3 `.bak` copies) + full backup Export/Import, global hotkey conflict amber warnings, opt-in **Auto-Minimize Hub on Focus Start**, and **Reduce Blur & Transparency** (`.perf-mode`) across all 4 themes.

### Removed
- Removed **Launch All** button/IPC from Study Shelf.
- Confirmed zero Formula/Constants/Pinout Vault files (`formulas-data.js`).

## [5.4.0] — 2026-12-11
### Added
- **Course-Safe Default (Zero Background PowerShell / Process Queries)**: Disabled automatic PowerShell Audio Bridge spawning at startup and during Corner Clock ↔ Dynamic Island/Hub resizing (`0` `powershell.exe` / `csc.exe` / process enumeration calls by default). Added an optional `PC Media & App Audio Bridge` toggle in Settings and the Audio tab so StudyFlow runs seamlessly alongside protected course platforms.
- **Rich System Tray Right-Click Menu**: Fixed Windows right-click menu handling and added direct Tray actions for Show/Hide, Start/Pause & Reset Timer, switching views (Full Hub / Dynamic Island / Corner Clock), launching any Quick Tool (Shelf, Calculator, Guide, Periodic Table, Whiteboard), toggling Always on Top / Windows Startup, and clean Quit.
- **Deep Performance & Memory Optimization**:
  - Replaced continuous `filter: blur(42px)` orb passes with GPU-friendly radial gradients and froze all CSS animations & clock DOM ticks while hidden in Tray (`0%` idle GPU/CPU).
  - Replaced eager 5-window startup pre-warming with Smart Lazy Pop-Outs + 4-minute idle auto-hibernation.
  - Lazy-started `windows-bridge.ps1`, removed unused OCR WinRT loads, added `active`/`idle` polling pause, and added a parent-PID watchdog so zero orphan PowerShell processes remain.
  - Trimmed 54 unused Chromium locale packs (`electronLanguages: ["en-US"]`) for smaller installers and faster installs.
- **Silent System Tray Startup (`--startup`)**: Windows Startup launches StudyFlow quietly in the System Tray (hidden from the screen & taskbar) with all global hotkeys (`Ctrl+Shift+1..6`) ready immediately on demand; existing startup entries auto-migrate to `--startup`.
- **Custom Liquid Glass Dropdown Menus**: Replaced all native OS `<select>` menus (`Task Category`, `Open StudyFlow As`, `Close Button Behavior`) with theme-aware Liquid Glass popovers supporting all 4 themes (`Obsidian`, `Prism`, `Clear Mist`, `Emerald`), glowing category color dots, top-layer `<dialog>` positioning, viewport auto-flip, and keyboard navigation (`↑/↓`, `Enter`, `Esc`).
- **High-DPI Liquid Glass App Icon & Setup Sidebar**: Rebuilt Windows-native multi-resolution `icon.ico` (`16–64px` 32-bit DIB + `256px` PNG) with exact 32-bit PE resource patching and fixed NSIS shortcut descriptions.

## [5.3.0] — 2026-12-11
### Added
- **Dynamic Island Pill & Corner Video Clock Hotkeys**: Added global shortcuts `Ctrl+Shift+5` (Dynamic Island Pill) and `Ctrl+Shift+6` (Corner Video Clock), customizable in Settings and accessible from the System Tray.
- **Full Size Studio & Saved Custom Sizes**: Added built-in size presets (`S/M/L/XL` for Dynamic Island; `XS/S/M/L/XL` for Corner Clock), fine-tune scale sliders, `+ Save Size` custom presets, on-widget size cycler pills, and live `Ctrl + Scroll` anchor-preserving resizing.
### Removed
- Removed the separate standalone `timer-island` pop-out window in favor of enhancing the native Dynamic Island Pill and Corner Video Clock.

## [5.2.0] — 2026-12-08
### Fixed
- Fixed Windows Portable startup visibility so the window immediately opens visibly on screen instead of starting behind Explorer in the taskbar.
- Fixed domain-restricted nonlinear equations (e.g., `ln(x) + x = 2`) in the calculator solver.
### Added
- **Automatic Windows Startup for Setup Builds**: Installed builds automatically enable `Start with Windows` on first run, with 1-click toggle synced between the System Tray and Settings.
- **Compact Square Periodic Table**: Refined to `644 × 492` with exact 1:1 symmetric `31 × 31px` element tiles and a square hero card.
- **Comprehensive 7-Section Calculator Guide**: Expanded with 42 verified `Try →` & `Copy` examples covering all 28 functions, all 16 constants, calculus, complex numbers, STEM formulas, and operator precedence.

## [5.1.0] — 2026-12-08
### Fixed
- Fixed `? Guide` button reliability by pre-warming the guide window, isolating header drag regions, using `ipcMain.handle`, and enforcing Z-order above pop-outs.
### Changed
- Redesigned **Quick Study Shelf** into a compact `392 × 396` Liquid Glass floating dock with drag-over glass overlay and arrow-key navigation.
- Enriched all **118 Periodic Table elements** with melting/boiling points (`°C ⇄ K`), density, atomic radius, 1st ionization energy, electron shells, superscript configurations, block/period/group, discovery year, real-world uses, `Family / Phase / Block` color views, clickable legend filtering, and click-to-pin.

## [5.0.0] — 2026-12-08
### Added
- **Whiteboard Screen Control (`Control PC` / `V`)**: Click-through mode to control videos/apps underneath while annotations remain visible.
- **Whiteboard Color Wheel Studio**: HSV color wheel, Brightness slider, Opacity/Alpha slider, live HEX / R / G / B inputs, and recent colors.
- **Quick Floating Study Shelf (`Ctrl+Shift+1`)**: Instant Drag IN & Drag OUT pop-out with two-way live sync to the main hub.
- **Task Categories & Auto-Completing Subtasks**: Custom color-coded categories + `All` filter and nested subtasks that automatically complete the parent task when all subtasks finish.
- **Quick Calculator History Drawer, Clear & Equations Guide**.
### Removed
- Removed `Laws & Pinouts` (Spotlight), `Local Screen OCR`, and the legacy full-size Casio panel for a leaner, faster suite.
