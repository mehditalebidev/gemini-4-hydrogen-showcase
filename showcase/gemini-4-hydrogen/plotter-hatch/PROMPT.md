# Plotter Hatch — Local Pen-Plotter Vector Studio

Build **Plotter Hatch**, a zero-dependency, 100% browser-local image-to-vector pen-plotter studio styled as a light Risograph & Swiss drafting table (`#f7f5f2` cotton rag paper, `#1c1d20` charcoal ink, `#1a45e5` Riso Cobalt, `#e12d78` Riso Magenta, Helvetica Neue + monospace readouts).

## Core Experience & Pre-Seeded Launch
- Open directly into a live animated A4 (`210×297 mm`) plot using 3 procedurally generated grayscale specimens (*Fern Study*, *Topo Ridge*, *Lighthouse*) so the virtual gantry and pen nib are immediately drawing on first load.
- Support 100% local drag-and-drop and file picking for `.png`, `.jpg`, `.jpeg`, `.webp`, and `.svg` decoded onto an offscreen Canvas (`100% local · processed in browser` badge; zero network transfers).

## Vectorization Modes & Tuning
1. **Modulated Spiral**: Single continuous Archimedes spiral whose perpendicular wave frequency and amplitude modulate with bilinear grayscale darkness.
2. **Continuous TSP Stipple**: Stratified CDF importance stippling + spatial-hash Voronoi repulsion connected into a single non-lifting path via Nearest-Neighbor + bounded 2-opt tour uncrossing.
3. **Sobel Hatch**: 3×3 Gaussian-smoothed Sobel gradient magnitude with non-maximum suppression, ridge tracing, Ramer-Douglas-Peucker simplification, multi-angle thresholded crosshatching, and greedy stroke ordering.
- Controls for Line Density/Pitch, Contrast/Threshold, Amplitude/Jitter, Pen Nib Width (`mm`), and Risograph Ink presets (Cobalt, Magenta, Carbon Black, Dual-Pass Riso separating layers into Cobalt + Magenta).

## Virtual Plotter Preview & SVG Export
- Render crisp Canvas 2D output with procedural paper-grain texture, margin registration crop marks, optional pen-up travel lines, ghost source underlay, and a live articulated gantry carriage.
- Provide Play/Pause (`Space`), Restart, Instant Complete, `1× / 3× / 8×` speed, interactive scrubber, and live telemetry (paths, pen-down meters, node count, estimated plot duration).
- Export clean AxiDraw/Inkscape-ready `<svg width="210mm" height="297mm" viewBox="0 0 210 297">` files with grouped `<g>` layers and `0.01 mm` path precision, persisting settings in `localStorage`.
