# Orthographic Carver

Build **Orthographic Carver**, a zero-build static 3D WebGL spatial geometry puzzle game styled as a light **Architectural Drafting Blueprint**.

## Concept & Interaction Model
- Present a solid 4×4×4 architectural voxel block in a raw WebGL1 3D drafting stage with directional studio lighting, baked per-vertex corner ambient occlusion, exposed cobalt drafting edges, and a Canvas 2D fallback.
- Support smooth drag-to-orbit, scroll/pinch zoom, 90° rotation steps, and orthographic camera snap presets (`ISO`, `FRONT`, `RIGHT`, `TOP`) that narrow FOV to align with true orthographic views.
- Direct 3D ray-AABB voxel picking: click/tap to **Carve** away a voxel (with plaster-chip particles), or switch to **Restore** / right-click / `Shift+Click` to replace a voxel onto any face or the base plinth, plus **Undo**, **Reset**, and **Hint**.
- Pair the 3D stage with a Third-Angle **3-View Orthographic Blueprint Sheet** (`TOP`, `FRONT`, `RIGHT`) showing matched cells (cobalt), extra cells needing carving (amber dashed), and over-carved missing cells (vermilion `!`). Hovering any 2D blueprint cell projects a highlight beam through the corresponding 4-voxel column/row in 3D.

## Content, Algorithms & Persistence
- Include 14 handcrafted single-component architectural puzzles, a seeded **Daily** and **Random** procedural generator using constructive subtraction with 6-connectivity BFS and non-triviality checks, and par-based star scoring computed from the 3-shadow maximal hull.
- Support URL hash sharing (`#p=<16-hex>`) encoding the 64-voxel state.
- Synthesize chisel, restore, tick, and harmonic completion audio via Web Audio API inside user gestures, and persist solved stars, best cuts, streak, and mute state in `localStorage` (`gemini-4-hydrogen:orthographic-carver:*`).

## Visual Identity
- Light architectural vellum (`#e9eff7`) with 16px/64px millimeter drafting grid lines, deep cobalt drafting ink (`#163b7a`), vermilion cut accents (`#d9483b`), warm pencil labels (`#5a6e8c`), monospace title blocks, and responsive layout from 390px mobile to 1440px+ desktop.
