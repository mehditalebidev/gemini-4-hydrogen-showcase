# Cognate Atlas — Prompt

Build **Cognate Atlas**, an interactive historical linguistics graph explorable tracing Proto-Indo-European (PIE) roots across English, German, Latin, French, Ancient Greek, Sanskrit, and Persian.

## Concept & Capabilities
- **Hybrid Radial-Force SVG Graph**: Open immediately seeded on `*ph₂tḗr` (*father / Vater / pater / père / patḗr / pitṛ́ / pedar*) with a central PIE root medallion and branch-clustered cognate nodes. Support node dragging, background pan/wheel zoom, keyboard activation, and a toggle between **Root Tree** and **16-Root Atlas** constellation view.
- **Curated 16-Root Offline Atlas**: Embed 16 PIE roots (`*ph₂tḗr`, `*méh₂tēr`, `*bʰer-`, `*ped-`, `*h₂stḗr`, `*wódr̥`, `*kʷel-`, `*weyd-`, `*gʰóstis`, `*néh₂us`, `*dʰwer-`, `*h₃reǵ-`, `*tréyes`, `*ḱr̥nom`, `*déḱm̥`, `*ǵénh₁-`) and 120+ verified cognates with IPA transcriptions, sound-shift edge pills, and loanword vs. inherited paths.
- **Keyless CORS Live Wiktionary Lookup**: Query English Wiktionary (`action=parse&origin=*` and `rest_v1/page/definition`) using safe `DOMParser` text extraction to retrieve live definitions, etymology paragraphs, PIE roots, and cognates. Display a `"Live Wiktionary data"` badge when fetched live and an `"Offline / Sample data"` badge whenever showing curated fallback data or when Wiktionary is offline/missing.
- **Grimm's Law Walkthrough**: Include an interactive 5-step explorer (`P → F`, `T → TH`, `K → H`, `D → T`, `G → K`) that jumps to the corresponding root, highlights shifted edges, explains articulatory phonetics, and optionally plays a subtle Web Audio API harp chime (initialized strictly on user gesture).
- **Shareable URL & Discovery Log**: Sync `#root=` / `#word=` / `#grimm=` in the URL hash and persist discovered roots and bookmarked words under `localStorage` (`gemini-4-hydrogen:cognate-atlas:*`).

## Visual Identity — Illuminated Philology Broadsheet
- **Palette**: Warm archival newsprint `#faf6eb`, paper card `#fdfaf2`, iron-gall ink `#241c15`, rubricated ochre `#b5451b`, sage olive `#4f6b4b`, and 1px hairline rules `#d9cfba`.
- **Typography**: `"Iowan Old Style", "Bookman Old Style", Georgia, serif` for editorial folio entries and PIE/IPA forms; `ui-monospace, monospace` for language codes, sound-shift tags, and data provenance badges.
- **Constraints**: Zero-build static HTML/CSS/JS with `./`-relative paths, no external CDNs or service workers, responsive from 390px mobile to 1440px+ desktop, respecting `prefers-reduced-motion`.
