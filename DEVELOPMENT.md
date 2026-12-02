# Abyssal Current — Development Log

## Phase 01–12: First playable version

- **01 — Project foundation:** Established a no-dependency HTML/CSS/JavaScript project with a single entry point and separated level data, game rules, audio, and interface code.
- **02 — Visual identity:** Added a dark bioluminescent reef palette, animated ambient particles, responsive reef cells, glowing charge nodes, and underwater atmospheric lighting.
- **03 — Main menu:** Added Begin Descent, Continue, level selection, How to Play, Settings, Credits, and working modals.
- **04 — Core game engine:** Added deterministic game state, move history, selection, pause-aware timing, outcomes, and tide-cycle state.
- **05 — Reef grid:** Added a responsive 5 × 5 shelf, vertical rails, selectable cells, and valid/invalid target states.
- **06 — Manometer nodes:** Added uniquely identified charge nodes, selection, adjacent movement, legal swaps, and charge-specific visuals.
- **07 — Charge and rail rules:** Game logic prevents repeated charges on a rail, including after swaps; invalid moves produce a clear warning.
- **08 — Pressure network:** Added five rail-fed tanks, predictable charge-based pressure calculations, gauges, and stable target bands.
- **09 — Blowout prevention:** Safety thresholds detect tank breaches; three-node rail overload triggers a recoverable failure, while stable networks complete the level and unlock progress.
- **10 — Calcifying tide barriers:** Added visible repeating open/closed cycles and move restrictions for sealed rails on later trials.
- **11 — Player interaction:** Added click/touch selection, pointer-drag movement, keyboard movement, undo, restart, pause, move/time telemetry, and sound/reduced-motion settings.
- **12 — First playable version:** Added four progressively introduced trials, a tutorial field manual, level completion, retry/restart/recovery, score and best-move recording, and local progress saving.

## Running locally

Open `index.html` in a modern browser. No build step or external runtime dependency is needed. The optional Google Fonts connection falls back to system fonts when offline.

## Known limitations

- Levels use the same compact five-rail grid dimensions; additional mechanics and content are reserved for later development.
- Audio begins after the first user interaction, as required by browser autoplay policies.
