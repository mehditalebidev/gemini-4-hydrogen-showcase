Build **Tumbler Vault**, a zero-build static playable cutaway pin-tumbler lockpicking game in vanilla HTML, CSS, and JavaScript.

### Core Concept & Mechanics
- **Interactive SVG Cutaway**: Render a precision brass-and-steel lock cylinder with an end-view rotating **Plug Face & Tension Wrench**, **Shear Line**, **Helical Springs** (dynamic polyline compression), **Key Pins**, **Driver Pins**, **Hook Pick**, and a retracting **Locking Bolt**.
- **Real Binding-Order Physics**: Each lock has a hidden binding-order permutation across `4` to `7` chambers. Applying **Tension Torque** (`20%–84%`) binds the next un-set chamber in sequence while non-binding chambers remain springy. Lifting a pin past the shear tolerance triggers an **Overset** rattle and drops pins; dropping tension below `8%` resets set pins.
- **Three Distinct Pin Types**:
  - **Standard**: Crisp shear-line click when lifted cleanly to shear.
  - **Spool**: Drops into a **~6° False Set** at its narrow waist, then requires easing torque into the `12%–44%` **Counter-Rotation** window while lifting to clear the bottom flange.
  - **Serrated**: Catches on 2–3 shallow grooves with sharp micro-ticks before seating at the true shear line.
- **Escalating Grades & Daily Vault**: Five grades (*Brass Padlock* 4-pin → *Reserve Bank Vault* 7-pin) plus a deterministic **Daily Vault** seeded from today's `YYYY-MM-DD` date via `Mulberry32`.
- **X-Ray Cutaway vs Blind Listen Mode**: Toggle a machined inspection shield over the chambers to crack locks purely by sound, plug rotation, and tension feedback.

### Audio, Controls & Persistence
- **Procedural Web Audio**: Synthesize metallic pick slides, spring buzzes, binding scrapes, serration ticks, false-set clunks, counter-rotation creaks, overset rattles, and bolt snap chimes (`AudioContext` initialized only inside user gestures).
- **Ergonomic Input**: Full keyboard (`W`/`S` or `↑`/`↓` torque, `A`/`D` or `←`/`→` or `1–7` chamber, `Space` lift), direct SVG pointer drag, and mobile touch controls (`390px`–`1440px+` responsive).
- **LocalStorage**: Persist personal best times per grade, daily streak, total cracked count, audio mute, and mode under `gemini-4-hydrogen:tumbler-vault:*`.

### Visual Identity — Horological Vault Cutaway (Dark)
- Gunmetal steel (`#111418` / `#1c2128`), burnished brass (`#e5b94c` / `#b78928`), phosphor emerald confirmation (`#3ee88b`), crimson overset warning (`#e8534a`), and `tabular-nums` monospace telemetry.
