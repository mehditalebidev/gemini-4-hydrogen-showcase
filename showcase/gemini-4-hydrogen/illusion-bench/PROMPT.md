Build **Illusion Bench**, a zero-build static cognitive psychology & visual psychophysics calibration lab using HTML5 Canvas 2D, inline SVG, and `localStorage`.

### Concept & Experiments
Implement 6 interactive method-of-adjustment perceptual experiments inside a responsive, high-DPI Canvas 2D stage:
1. **01 · Müller-Lyer Length Bias**: Match an inward-winged (`>───<`) shaft to an outward-winged (`<───>`) reference shaft with subtle per-trial horizontal jitter; reveal exact pixel deltas and projection drop-lines.
2. **02 · Ebbinghaus Size Contrast**: Match a vermilion disc surrounded by large rings to one surrounded by small rings; reveal caliper tangent lines and a true-radius overlay ring.
3. **03 · Simultaneous Luminance Contrast**: Match a gray target patch on bright plaster to one on deep ink; reveal a continuous neutral-gray bridge bar across the border.
4. **04 · Café Wall Mortar Tilt**: Compensate alternating illusory wedge tilt across staggered bricks (`0, 0.24, 0.48, 0.24...`) with mid-gray mortar until rows look parallel; include an optional `0.00°` Straight-Edge Ruler reveal and mortar/stagger parameters.
5. **05 · Ponzo Perspective Tunnel**: Match an upper bar near the vanishing apex of converging rails to a lower reference bar; reveal vertical plumb lines.
6. **06 · Vertical-Horizontal (T-Bisection) Bias**: Match a vertical stem rising from a horizontal crossbar's midpoint; reveal a `1:1` square compass overlay.

### Interaction, Psychophysics & Export
- Open immediately into **01 · Müller-Lyer** with a randomized starting offset, bidirectional canvas pointer dragging + tactile slider + fine nudge buttons, and masked numerical truth during blind calibration.
- Clicking **Lock & Reveal Truth** overlays crisp geometric measurement guides, records signed `%` bias and physical delta (`px`, `L*`, or `°`), and displays a 1-sentence cognitive mechanism note.
- Maintain a live **Perceptual Bias Profile** (Mean Susceptibility `%`, Strongest Illusion, Sharpest Calibration, 6-axis SVG radar chart, and trial history) persisted under `gemini-4-hydrogen:illusion-bench:profile-v1`, plus one-click **Download Calibration Card (.svg)** export.

### Visual Identity
- **Bauhaus Perception Laboratory (Light)**: museum plaster `#eceae4`, light paper `#f6f4ee`, drafting ink `#181818`, vermilion `#d63329`, cobalt `#1d56b8`, cadmium `#e8b824`, crisp `2px` borders, zero mushy shadows, geometric sans headings (`Futura, "Century Gothic", "Trebuchet MS", sans-serif`), and `ui-monospace` numerical readouts.
