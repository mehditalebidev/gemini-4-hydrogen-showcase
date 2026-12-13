# Gemini 4 Hydrogen Showcase

Ten original, zero-build, English-language web applications, acoustic instruments, scientific explorables, and playable games built with **Gemini 4 Hydrogen** for [mehditalebi.dev](https://mehditalebi.dev/).

- **Live Showcase Index:** <https://mehditalebi.dev/showcase/gemini-4-hydrogen/>
- **Portfolio Matrix:** [ideas.md](./ideas.md)

## Projects

| # | Project | Domain | Format | Live URL |
|---|---|---|---|---|
| 01 | [Chladni Plate](./showcase/gemini-4-hydrogen/chladni-plate/) | Acoustics & Wave Physics | Interactive instrument | <https://mehditalebi.dev/showcase/gemini-4-hydrogen/chladni-plate/> |
| 02 | [Latitude Sundial](./showcase/gemini-4-hydrogen/latitude-sundial/) | Astronomy & Horology | Interactive explorable | <https://mehditalebi.dev/showcase/gemini-4-hydrogen/latitude-sundial/> |
| 03 | [Transient Slicer](./showcase/gemini-4-hydrogen/transient-slicer/) | Music & Audio DSP | Local file studio | <https://mehditalebi.dev/showcase/gemini-4-hydrogen/transient-slicer/> |
| 04 | [Orthographic Carver](./showcase/gemini-4-hydrogen/orthographic-carver/) | Spatial Geometry | Playable 3D game | <https://mehditalebi.dev/showcase/gemini-4-hydrogen/orthographic-carver/> |
| 05 | [Cognate Atlas](./showcase/gemini-4-hydrogen/cognate-atlas/) | Historical Linguistics | Interactive explorable | <https://mehditalebi.dev/showcase/gemini-4-hydrogen/cognate-atlas/> |
| 06 | [Tidepool Tactics](./showcase/gemini-4-hydrogen/tidepool-tactics/) | Marine Ecology | Playable strategy game | <https://mehditalebi.dev/showcase/gemini-4-hydrogen/tidepool-tactics/> |
| 07 | [Tumbler Vault](./showcase/gemini-4-hydrogen/tumbler-vault/) | Mechanical Security | Playable tactile game | <https://mehditalebi.dev/showcase/gemini-4-hydrogen/tumbler-vault/> |
| 08 | [Plotter Hatch](./showcase/gemini-4-hydrogen/plotter-hatch/) | Pen Plotting & Craft | Local image-to-SVG tool | <https://mehditalebi.dev/showcase/gemini-4-hydrogen/plotter-hatch/> |
| 09 | [Illusion Bench](./showcase/gemini-4-hydrogen/illusion-bench/) | Cognitive Psychology | Calibration lab | <https://mehditalebi.dev/showcase/gemini-4-hydrogen/illusion-bench/> |
| 10 | [Extraction Compass](./showcase/gemini-4-hydrogen/extraction-compass/) | Culinary Chemistry | Interactive simulator | <https://mehditalebi.dev/showcase/gemini-4-hydrogen/extraction-compass/> |

## Running Locally

Serve from the repository root over HTTP so `/showcase/gemini-4-hydrogen/{slug}/` subpath routing and Web Audio / `getUserMedia` secure-context features work identically to production:

```bash
python3 -m http.server 8788
```

Then open <http://localhost:8788/showcase/gemini-4-hydrogen/>.

## Deploying

```bash
npx wrangler deploy
```
