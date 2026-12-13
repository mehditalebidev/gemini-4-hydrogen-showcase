# Tidepool Tactics

Build a zero-build, single-file turn-based marine ecology hex strategy game (**Tidepool Tactics**) styled as a **Naturalist Watercolor Field Plate** (`#e6f1ee` seafoam mist, `#f4f8f6` cream paper cards, `#103b3a` kelp teal, `#e06346` coral vermilion, `#c9932c` tide gold; Georgia serif species titles, Gill Sans/Optima labels, monospace telemetry).

## Core Mechanics & Interaction
- **37-Cell Radius-3 SVG Hex Reef** with 3 point-symmetric reef contour maps (*Crescent Atoll*, *Twin Lagoons*, *Stepped Shelf*) across 3 elevation bands: **Basin**, **Shelf**, and **Crest**.
- **12-Turn Shifting Tide Cycle** (3 turns per phase: **Low Tide → Rising Tide → High Tide → Ebbing Tide**), dynamically flooding elevation bands with animated SVG water overlays and triggering High Tide pulses.
- **4 Marine Species** with custom botanical-plate SVG silhouettes, hover/focus tactical previews, and deterministic adjacency rules:
  1. **Kelp**: Anchors in Basin/Shelf (or flooded Crest), yields +2 biomass/turn when flooded, and sprouts a 1-vitality Basin spore at High Tide.
  2. **Barnacle**: Colonizes any cell, gains +1 Shield per adjacent friendly Barnacle (max +2), and harvests +2 biomass on exposed Crest.
  3. **Sea Star** (1-turn cooldown): Strikes 1 adjacent enemy for −2 damage on placement (converting 1-vitality Kelp/Barnacle) and pulses −1 at High Tide.
  4. **Anemone**: Deals −1 sting damage to newly placed adjacent enemies and yields +2 biomass/turn in flooded Shelf water.
- **AI Opponent**: 3 difficulty tiers (*Tidal Novice*, *Reef Tactician* heuristic lookahead, *Abyssal Master* 2-ply Alpha-Beta search), plus Undo Move, Pass Turn, Field Guide modal, and instant New Match.

## Web APIs & Constraints
- Inline SVG hex grid & specimen art, gesture-gated **Web Audio API** (marimba clicks, strike plucks, tide-shift swells, end arpeggio with mute toggle), and `localStorage` (`gemini-4-hydrogen:tidepool-tactics:*`) for career wins/losses/draws/streak/best margin and settings.
- Responsive from 390px mobile to 1440px+ desktop, keyboard accessible (`1`–`4` species shortcuts, hex focus/Enter), and `prefers-reduced-motion` compliant.
