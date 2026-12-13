Build a zero-build static web instrument called **Chladni Plate** (`index.html`, `./style.css`, `./app.js`) that models acoustic standing-wave nodal patterns on a vibrating brass plate dusted with luminous ivory quartz sand.

Core Physics & Simulation:
- Simulate 6,000–18,000 (default 14,000) sand grains in typed `Float32Array` buffers on Canvas 2D at 60 fps.
- Precompute a 192×192 standing-wave potential field for square plates (`Z(x,y) = cos(nπx)cos(mπy) + b·cos(mπx)cos(nπy)`) and circular plates (`J_n(α_{n,m}·r)·cos(nθ)` computed via Miller's downward Bessel recurrence and bisected free-edge zeros `J'_n(α) = 0`).
- Drive grains proportionally to `|Z(x,y)|` with Brownian scatter and `-∇|Z|` radiation drift so grains migrate from antinodes into crisp nodal lines; support both **Brush Sand** (finger scatter) and **Bow Plate** (localized acoustic excitation) pointer interactions.

Acoustic Input, Synthesis & Presets:
- **Live Microphone** (`getUserMedia` + `AnalyserNode`): extract RMS amplitude and fundamental frequency (80–1600 Hz) via normalized autocorrelation with parabolic lag interpolation, mapping live pitch/whistles onto `(m, n)` resonant modes and rendering a live oscilloscope trace.
- **Demo Signal Fallback**: open immediately into a pre-seeded *Tudor Rose (3, 5)* state with curated presets (*Maltese Cross*, *Hex Lattice*, *Cathedral*, *Harmonic Sweep*), manual Frequency / `(m, n)` / Drive controls, and clear mic-permission status notices.
- **Plate Synthesizer**: Web Audio API sine + octave + 2.756× inharmonic plate overtone synth created only on user gesture, synced to frequency with mute and volume controls.
- Persist saved `(m, n, shape, b)` plates in `localStorage` (`gemini-4-hydrogen:chladni-plate:*`), sync shareable `#m=...&n=...&shape=...` URL hashes, and export 1400×1400 `.png` snapshots.

Visual Identity — Brass Acoustic Bench (Dark):
- Warm charcoal-slate `#141210` / `#1c1815` felt bench, brushed brass plate (`#d7ad56` / `#b98a35` / `#624312`) with slotted corner screws or central knurled clamp, ivory sand (`#f5eedc`), Georgia serif headings, and monospace Hz telemetry.
- Responsive from 390px mobile to 1440px+ desktop with `:focus-visible` outlines and `prefers-reduced-motion` support.
