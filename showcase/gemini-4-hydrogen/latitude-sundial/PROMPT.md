# Latitude Sundial — Reusable Prompt

Build a zero-build static web application (`index.html`, `./style.css`, `./app.js`) that simulates a true horizontal sundial, solar ephemeris, and Equation of Time analemma for any point on Earth, with a one-click printable cut-and-fold SVG template.

## Core Interaction & Capabilities
- **Global Place Search & Offline Catalog**: Query the keyless CORS Open-Meteo Geocoding API (`https://geocoding-api.open-meteo.com/v1/search`) with a 30-city offline catalog fallback (Lisbon, Greenwich, Tokyo, Cairo, Reykjavik, Nairobi, Sydney, Quito, Longyearbyen, etc.). Clearly badge the active source as `"Live Open-Meteo data"` or `"Sample / Offline catalog"`.
- **Latitude & Longitude Controls**: Direct `-89°..+89°` latitude and `-180°..+180°` longitude sliders plus progressive-disclosure timezone, DST, and 24-hour polar range controls.
- **Solar Ephemeris & Gnomonics**: Compute Spencer solar declination `δ`, Equation of Time `EoT` (with eccentricity and axial obliquity decomposition), apparent solar time, solar altitude `α`, solar azimuth `A`, sunrise/noon/sunset times, and horizontal hour-line angles via `tan(θ) = sin(φ) · tan(H)`.
- **Interactive SVG Dial & Analemma**: Render a compass-oriented SVG dial plate with dynamic hour lines, Roman/Arabic numerals toggle, elevated brass gnomon fin, live ray-cast gnomon shadow, corner gnomon-profile and altitude vignettes, and a draggable sun along its diurnal arc plus an `"Animate Day"` loop. Include a clickable Figure-8 Analemma SVG to jump to any day of year (`1–365`).
- **Export & Persistence**: Generate and download a self-contained printable SVG sundial plate + cut-and-fold gnomon triangle angled to `|φ|°`. Persist saved places in `localStorage` (`gemini-4-hydrogen:latitude-sundial:*`) and sync coordinates/date/time in the URL hash.

## Visual Identity — Engraved Celestial Almanac (Light)
- **Palette**: Warm vellum `#f4efe2`, card ivory `#faf6eb`, engraved rules `#c8bea8`, Prussian navy ink `#1c2b45`, verdigris copper `#2e7d6b`, burnished sun-amber `#c47d1a`.
- **Typography**: System Palatino/Georgia serif for headings and Roman dial numerals; `ui-monospace` with tabular numerals for coordinates, EoT, and azimuth/altitude telemetry.
- **Chrome & Accessibility**: Open pre-seeded on Lisbon (`38.72° N`) casting a live shadow; responsive from 390px to 1440px+ with `:focus-visible` outlines and `prefers-reduced-motion` support.
