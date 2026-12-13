Build **Transient Slicer** (`transient-slicer`), a zero-dependency local browser drum sampler and DSP transient slicer styled as a tactile hardware drum machine.

### Core Concept & Capabilities
- **100% Local Audio Studio**: Drag-and-drop or file-pick local `.wav`, `.mp3`, `.ogg`, or `.webm` files decoded via `AudioContext.decodeAudioData` completely client-side with a clear `100% LOCAL · NEVER UPLOADED` indicator.
- **Pre-Seeded 4-Bar Synthesized Packs**: On first load, synthesize three 4-bar 44.1 kHz `Float32Array` sample packs (*Funk Break*, *Kalimba Arp*, *Modular Perc*) in pure math (without touching `AudioContext` until user gesture) so the OLED waveform, detected slices, and sequencer groove are immediately live.
- **Spectral-Flux Onset DSP**: Implement an in-place radix-2 Cooley-Tukey FFT (`1024` window, `256` hop) computing log-compressed, high-frequency-weighted spectral flux plus short-time RMS energy delta, adaptive local median thresholding, minimum inter-onset distance (`85ms`), user-tunable **Sensitivity**, and **Zero-Crossing Snap** (`±6ms`) producing up to 16 slices (`S01`–`S16`).
- **Interactive OLED & Per-Slice Inspector**: Render the waveform, optional flux novelty curve, active slice shading, and draggable boundary flags (`S01`–`S16`) on a DPR-scaled Canvas 2D OLED display with zoom/pan, split/merge, full loop audition, and per-slice pitch (`-12` to `+12 st`), decay, trim in/out, gain, and reverse controls.
- **16-Pad Sampler & 16-Step Sequencer**: Map `S01`–`S16` to a 4×4 rubber pad matrix playable by touch/mouse or keyboard (`1–4 / Q–R / A–F / Z–V`), paired with a lookahead Web Audio 16-step polyphonic pattern sequencer (`Space` play/stop, BPM, swing, mono choke) and `localStorage` persistence (`gemini-4-hydrogen:transient-slicer:*`).
- **Pure JS WAV Export**: Encode 16-bit PCM RIFF WAV files for individual processed slices or the full kit with RIFF `cue ` and `LIST/adtl/labl` slice markers.

### Visual Identity
- Matte graphite chassis (`#1c1e22`), brushed aluminum bezels (`#2a2e35`), recessed dark OLED screen (`#0c1014`) with electric cyan waveform (`#28e5ff`) and amber flux/markers (`#f5a623`), and tactile rubber pads (`#262930`) lighting up in Akai-coral (`#ff5a36`) and amber (`#f5a623`).
- Hardware silk-screen labels in condensed sans (`DIN Alternate` / `Bahnschrift`) and numeric telemetry in `ui-monospace`, responsive from 390px mobile to desktop with reduced-motion and keyboard focus support.
