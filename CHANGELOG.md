# Changelog

All notable changes to **StudyFlow** are documented in this file.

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
