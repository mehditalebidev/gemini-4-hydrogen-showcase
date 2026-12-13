# Extraction Compass

Build a zero-build static culinary chemistry workbench and interactive coffee extraction simulator (`index.html`, `./style.css`, `./app.js`) with no external CDNs, fonts, or libraries.

## Core Concept & Physics
- Model mass-balance coffee extraction across four methods (**V60 Pour-Over**, **9-Bar Espresso**, **AeroPress**, **French Press**), driven by Dose (`g`), Water Weight (`g`, live `1:X.X` ratio), Grind Size (`200–1100 µm`), Water Temp (`85–100°C`), Roast Level (*Light*, *Medium*, *Dark*), and Contact Time (`s`).
- Compute first-order extraction kinetics `EY = EY_max * (1 - exp(-k_eff * t))` with surface-area scaling, Arrhenius-like temperature solubility, roast porosity, channeling risk below method micron thresholds, grounds water retention (`~1.85–2.0 g/g`), Liquid Beverage Yield (`g`), and `TDS % = EY * (Dose / Yield)`.
- Classify the cup into live **Sensory Profiles** (*Balanced Sweet Spot*, *Bright / Sour / Under*, *Astringent / Bitter*, *Hollow / Over-Diluted*, *Astringent / Channeling*) and generate quantitative **Next-Shot Dial-In Advice**.

## Interactive Stage & Audio
- Render an interactive SVG **Brew Control Chart** (`EY %` vs `TDS %`) that rescales dynamically between Filter (`0.95–1.80%`) and Espresso (`6.0–13.0%`) modes, featuring an Ideal Sweet-Spot Polygon, sensory zone tints, trail polyline, and a draggable/keyboard-navigable crosshair that **reverse-solves** Water Weight and Grind Size in real time.
- Pair the chart with an animated SVG **Brewer Cutaway** (V60 cone & carafe, 9-Bar portafilter, AeroPress, French Press) whose grounds bed, pour/crema streams, and beverage color respond to roast and `TDS %`, plus a live **Brew Timer** with phase indicators.
- Synthesize subtle Web Audio API drip plinks, 9-bar pump hum, and completion chimes strictly after user gesture.
- Persist a pre-seeded **Tasting Journal** in `localStorage` (`gemini-4-hydrogen:extraction-compass:*`) with star ratings, one-click recipe reload, and `.json` / `.md` brew card export.

## Visual Identity
- **Roastery & Chemex Workbench (Dark)**: deep espresso umber (`#1e1612`), roasted walnut panels (`#281e18`), warm parchment (`#f2e7d5`), copper crema (`#d97a38`), caramel gold (`#e2a856`), sour-citrus (`#7bc47f`), and bitter-char (`#c95b49`) tints.
- Pair clean sans-serif labels with `ui-monospace` (`tabular-nums`) metrics, opening pre-seeded in V60 Pour-Over (`18g → 288g, 620µm, 94°C`), responsive from 390px to 1440px+ with `prefers-reduced-motion` support.
