(() => {
  "use strict";

  // =========================================================================
  // Constants & Presets
  // =========================================================================
  const STORAGE_PRESETS_KEY = "gemini-4-hydrogen:chladni-plate:presets";
  const STORAGE_SETTINGS_KEY = "gemini-4-hydrogen:chladni-plate:settings";
  const FIELD_RES = 192;
  const MAX_GRAINS = 18000;
  const MIN_FREQ = 120;
  const MAX_FREQ = 1600;

  const PRESETS = {
    tudor: { label: "Tudor Rose", m: 3, n: 5, balance: 1.0, shape: "square" },
    maltese: { label: "Maltese Cross", m: 2, n: 6, balance: -1.0, shape: "square" },
    hex: { label: "Hex Lattice", m: 4, n: 7, balance: 1.0, shape: "square" },
    cathedral: { label: "Cathedral", m: 5, n: 8, balance: -1.0, shape: "square" },
    sweep: { label: "Harmonic Sweep", sweep: true }
  };

  // =========================================================================
  // DOM References
  // =========================================================================
  const el = {
    plateCanvas: document.getElementById("plateCanvas"),
    plateFrame: document.getElementById("plateFrame"),
    scopeCanvas: document.getElementById("scopeCanvas"),
    statusBadge: document.getElementById("statusBadge"),
    statusText: document.getElementById("statusText"),
    readoutMode: document.getElementById("readoutMode"),
    readoutFreq: document.getElementById("readoutFreq"),
    readoutShape: document.getElementById("readoutShape"),
    rmsReadout: document.getElementById("rmsReadout"),
    scopeLabel: document.getElementById("scopeLabel"),
    scopePeak: document.getElementById("scopePeak"),
    micNotice: document.getElementById("micNotice"),
    srcDemoBtn: document.getElementById("srcDemoBtn"),
    srcMicBtn: document.getElementById("srcMicBtn"),
    audioToggleBtn: document.getElementById("audioToggleBtn"),
    audioToggleText: document.getElementById("audioToggleText"),
    volumeSlider: document.getElementById("volumeSlider"),
    shapeSquareBtn: document.getElementById("shapeSquareBtn"),
    shapeCircleBtn: document.getElementById("shapeCircleBtn"),
    toolBrushBtn: document.getElementById("toolBrushBtn"),
    toolBowBtn: document.getElementById("toolBowBtn"),
    freqSlider: document.getElementById("freqSlider"),
    freqValue: document.getElementById("freqValue"),
    modeMSlider: document.getElementById("modeMSlider"),
    modeMValue: document.getElementById("modeMValue"),
    modeNSlider: document.getElementById("modeNSlider"),
    modeNValue: document.getElementById("modeNValue"),
    driveSlider: document.getElementById("driveSlider"),
    driveValue: document.getElementById("driveValue"),
    balanceSlider: document.getElementById("balanceSlider"),
    balanceValue: document.getElementById("balanceValue"),
    dampingSlider: document.getElementById("dampingSlider"),
    dampingValue: document.getElementById("dampingValue"),
    grainsSlider: document.getElementById("grainsSlider"),
    grainsValue: document.getElementById("grainsValue"),
    scatterBtn: document.getElementById("scatterBtn"),
    savePresetBtn: document.getElementById("savePresetBtn"),
    exportPngBtn: document.getElementById("exportPngBtn"),
    copyLinkBtn: document.getElementById("copyLinkBtn"),
    savedPresetsWrap: document.getElementById("savedPresetsWrap"),
    savedPresetsList: document.getElementById("savedPresetsList"),
    sweepPresetBtn: document.getElementById("sweepPresetBtn"),
    presetChips: Array.from(document.querySelectorAll(".preset-chip[data-preset]")),
    stepButtons: Array.from(document.querySelectorAll(".step-btn[data-step]"))
  };

  // =========================================================================
  // Application State
  // =========================================================================
  const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

  const state = {
    source: "demo", // "demo" | "mic"
    micStatus: "idle", // "idle" | "active" | "denied" | "unavailable"
    shape: "square", // "square" | "circle"
    tool: "brush", // "brush" | "bow"
    m: 3,
    n: 5,
    balance: 1.0,
    freq: 355,
    drive: 0.74,
    damping: 0.84,
    grainCount: 14000,
    activePreset: "tudor",
    sweepActive: false,
    sweepFreq: 355,
    sweepDir: 1,
    audioEnabled: false,
    volume: 0.35,
    resonanceMatch: 1.0,
    liveRms: 0.68,
    bowEnergy: 0,
    bowX: 0,
    bowY: 0,
    pointerDown: false,
    pointerShift: false,
    pointerX: 0,
    pointerY: 0,
    prevPointerX: 0,
    prevPointerY: 0,
    savedPresets: []
  };

  // =========================================================================
  // Mathematics: Bessel Functions (Miller's Algorithm) & Eigenmode Catalog
  // =========================================================================
  function besselJ(order, x) {
    if (x < 0) x = -x;
    if (x < 1e-6) return order === 0 ? 1 : 0;

    const top = Math.max(order, Math.ceil(x)) + 28;
    const M = top % 2 === 0 ? top : top + 1;
    const vals = new Float64Array(M + 2);
    vals[M] = 1e-30;
    vals[M + 1] = 0;

    for (let k = M; k >= 1; k--) {
      let next = (2 * k / x) * vals[k] - vals[k + 1];
      if (Math.abs(next) > 1e100) {
        const scale = 1e-100;
        for (let i = k - 1; i <= M; i++) vals[i] *= scale;
        next *= scale;
      }
      vals[k - 1] = next;
    }

    let norm = vals[0];
    for (let k = 2; k <= M; k += 2) {
      norm += 2 * vals[k];
    }
    return norm !== 0 ? vals[order] / norm : 0;
  }

  function besselJPrime(order, x) {
    if (order === 0) return -besselJ(1, x);
    return 0.5 * (besselJ(order - 1, x) - besselJ(order + 1, x));
  }

  // Precompute free-edge circular plate zeros J'_n(alpha) = 0 for n=0..9, m=1..10
  const besselRoots = Array.from({ length: 10 }, (_, n) => {
    const roots = [];
    let x = n === 0 ? 2.0 : Math.max(0.5, n * 0.9);
    const step = 0.25;
    let prevVal = besselJPrime(n, x);
    while (roots.length < 10 && x < 65) {
      const nx = x + step;
      const val = besselJPrime(n, nx);
      if (prevVal === 0 || (prevVal < 0 && val > 0) || (prevVal > 0 && val < 0)) {
        // Bisection refinement
        let lo = x;
        let hi = nx;
        let flo = prevVal;
        for (let iter = 0; iter < 24; iter++) {
          const mid = 0.5 * (lo + hi);
          const fmid = besselJPrime(n, mid);
          if ((flo <= 0 && fmid <= 0) || (flo >= 0 && fmid >= 0)) {
            lo = mid;
            flo = fmid;
          } else {
            hi = mid;
          }
        }
        roots.push(0.5 * (lo + hi));
      }
      x = nx;
      prevVal = val;
    }
    return roots;
  });

  function modeToFreq(m, n) {
    return Math.round(Math.min(MAX_FREQ, Math.max(MIN_FREQ, 100 + 7.5 * (m * m + n * n))));
  }

  // Build lookup list of distinct modes for frequency-to-mode mapping
  const modeCatalogue = [];
  for (let m = 1; m <= 10; m++) {
    for (let n = m; n <= 10; n++) {
      modeCatalogue.push({ m, n, freq: modeToFreq(m, n) });
    }
  }
  modeCatalogue.sort((a, b) => a.freq - b.freq);

  function findNearestModes(freq) {
    let best = modeCatalogue[0];
    let second = modeCatalogue[1];
    let bestDist = Infinity;
    let secondDist = Infinity;

    for (let i = 0; i < modeCatalogue.length; i++) {
      const entry = modeCatalogue[i];
      const d = Math.abs(entry.freq - freq);
      if (d < bestDist) {
        second = best;
        secondDist = bestDist;
        best = entry;
        bestDist = d;
      } else if (d < secondDist) {
        second = entry;
        secondDist = d;
      }
    }
    return { best, second, bestDist, secondDist };
  }

  // =========================================================================
  // Standing Wave Field Cache
  // =========================================================================
  const fieldBuffer = new Float32Array(FIELD_RES * FIELD_RES);
  let fieldDirty = true;

  function computeFieldInto(target, m, n, balance, shape) {
    let maxAbs = 0;
    const effBalance = (shape === "square" && m === n && balance < -0.75) ? 0.35 : balance;
    const angOrder = Math.max(0, n - 1);
    const radialIdx = Math.max(0, Math.min(9, m - 1));
    const alpha = besselRoots[angOrder]?.[radialIdx] || Math.PI * (m + angOrder * 0.5);

    for (let iy = 0; iy < FIELD_RES; iy++) {
      const v = (iy / (FIELD_RES - 1)) * 2 - 1; // [-1, 1]
      const y01 = iy / (FIELD_RES - 1);
      const rowOff = iy * FIELD_RES;

      for (let ix = 0; ix < FIELD_RES; ix++) {
        const u = (ix / (FIELD_RES - 1)) * 2 - 1; // [-1, 1]
        const x01 = ix / (FIELD_RES - 1);
        let z = 0;

        if (shape === "square") {
          z =
            Math.cos(n * Math.PI * x01) * Math.cos(m * Math.PI * y01) +
            effBalance * Math.cos(m * Math.PI * x01) * Math.cos(n * Math.PI * y01);
        } else {
          const r = Math.hypot(u, v);
          if (r <= 1.04) {
            const theta = Math.atan2(v, u);
            const jVal = besselJ(angOrder, alpha * Math.min(1, r));
            if (angOrder === 0) {
              z = jVal;
            } else {
              z = jVal * (Math.cos(angOrder * theta) + effBalance * 0.35 * Math.sin(angOrder * theta));
            }
          } else {
            z = 0;
          }
        }

        target[rowOff + ix] = z;
        const az = Math.abs(z);
        if (az > maxAbs) maxAbs = az;
      }
    }

    const invMax = maxAbs > 1e-5 ? 1 / maxAbs : 1;
    for (let i = 0; i < target.length; i++) {
      target[i] *= invMax;
    }
  }

  function rebuildFieldIfNeeded() {
    if (!fieldDirty) return;
    computeFieldInto(fieldBuffer, state.m, state.n, state.balance, state.shape);
    fieldDirty = false;
  }

  function sampleFieldWithGrad(px, py) {
    // px, py in [-1, 1]
    const gx = Math.max(0.5, Math.min(FIELD_RES - 1.5, (px + 1) * 0.5 * (FIELD_RES - 1)));
    const gy = Math.max(0.5, Math.min(FIELD_RES - 1.5, (py + 1) * 0.5 * (FIELD_RES - 1)));
    const ix = Math.floor(gx);
    const iy = Math.floor(gy);
    const fx = gx - ix;
    const fy = gy - iy;
    const idx = iy * FIELD_RES + ix;

    const z00 = fieldBuffer[idx];
    const z10 = fieldBuffer[idx + 1];
    const z01 = fieldBuffer[idx + FIELD_RES];
    const z11 = fieldBuffer[idx + FIELD_RES + 1];

    const z0 = z00 + (z10 - z00) * fx;
    const z1 = z01 + (z11 - z01) * fx;
    const z = z0 + (z1 - z0) * fy;

    const dzdx = (z10 - z00) * (1 - fy) + (z11 - z01) * fy;
    const dzdy = (z01 - z00) * (1 - fx) + (z11 - z10) * fx;

    return { z, dzdx, dzdy };
  }

  // =========================================================================
  // Sand Grain Simulation (Float32Arrays)
  // =========================================================================
  const grainX = new Float32Array(MAX_GRAINS);
  const grainY = new Float32Array(MAX_GRAINS);
  const grainVx = new Float32Array(MAX_GRAINS);
  const grainVy = new Float32Array(MAX_GRAINS);
  const grainShade = new Uint8Array(MAX_GRAINS);
  const grainSize = new Float32Array(MAX_GRAINS);

  // Fast deterministic-quality PRNG (Mulberry32) for consistent speed
  let rngSeed = 0x47454d34;
  function rand() {
    rngSeed |= 0;
    rngSeed = (rngSeed + 0x6d2b79f5) | 0;
    let t = Math.imul(rngSeed ^ (rngSeed >>> 15), 1 | rngSeed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  function scatterAllGrains() {
    for (let i = 0; i < MAX_GRAINS; i++) {
      if (state.shape === "circle") {
        const r = 0.06 + 0.89 * Math.sqrt(rand());
        const a = rand() * Math.PI * 2;
        grainX[i] = r * Math.cos(a);
        grainY[i] = r * Math.sin(a);
      } else {
        grainX[i] = (rand() * 2 - 1) * 0.94;
        grainY[i] = (rand() * 2 - 1) * 0.94;
      }
      grainVx[i] = (rand() - 0.5) * 0.008;
      grainVy[i] = (rand() - 0.5) * 0.008;
      const s = rand();
      grainShade[i] = s < 0.28 ? 0 : s < 0.82 ? 1 : 2;
      grainSize[i] = 0.85 + rand() * 0.75;
    }
  }

  function stepSandPhysics() {
    rebuildFieldIfNeeded();

    const count = state.grainCount;
    const isReduced = reducedMotionQuery.matches;
    const damping = state.damping;
    const effectiveDrive = Math.min(
      1.35,
      state.drive * (state.source === "mic" ? Math.max(0.05, state.liveRms * 1.45) : 1.0) + state.bowEnergy
    );

    const resGain = 0.48 + 0.52 * state.resonanceMatch;
    const kickScale = (isReduced ? 0.0045 : 0.0115) * effectiveDrive * (1.25 - 0.35 * resGain);
    const gradScale = (isReduced ? 0.012 : 0.032) * effectiveDrive * resGain;
    const offResJitter = (1 - state.resonanceMatch) * 0.0045 * effectiveDrive;

    const pointerActive = state.pointerDown;
    const useBow = pointerActive && (state.tool === "bow" || state.pointerShift);
    const useBrush = pointerActive && !useBow;
    const ptrVx = (state.pointerX - state.prevPointerX) * 0.45;
    const ptrVy = (state.pointerY - state.prevPointerY) * 0.45;

    for (let i = 0; i < count; i++) {
      let x = grainX[i];
      let y = grainY[i];
      let vx = grainVx[i] * damping;
      let vy = grainVy[i] * damping;

      // Sample standing wave Z(x,y)
      const { z, dzdx, dzdy } = sampleFieldWithGrad(x, y);
      const absZ = Math.abs(z);

      if (effectiveDrive > 0.015) {
        // Push grains off antinodes with Brownian scatter proportional to |Z|
        const energy = Math.pow(absZ, 1.08);
        const kick = energy * kickScale + offResJitter;
        if (kick > 0.00018) {
          vx += (rand() - 0.5) * kick;
          vy += (rand() - 0.5) * kick;

          // Gentle acoustic radiation drift down |Z|^2 gradient toward Z=0 nodal line
          const signZ = z >= 0 ? 1 : -1;
          vx -= signZ * dzdx * gradScale * (0.45 + absZ);
          vy -= signZ * dzdy * gradScale * (0.45 + absZ);
        }
      }

      // Interactive bow excitation ripple
      if (state.bowEnergy > 0.02) {
        const dxB = x - state.bowX;
        const dyB = y - state.bowY;
        const distSqB = dxB * dxB + dyB * dyB;
        if (distSqB < 0.22) {
          const falloff = 1 - Math.sqrt(distSqB / 0.22);
          const bowKick = 0.018 * state.bowEnergy * falloff;
          vx += (rand() - 0.5) * bowKick;
          vy += (rand() - 0.5) * bowKick;
        }
      }

      // Interactive finger/brush scatter
      if (useBrush) {
        const dx = x - state.pointerX;
        const dy = y - state.pointerY;
        const distSq = dx * dx + dy * dy;
        const radius = 0.16;
        if (distSq < radius * radius) {
          const dist = Math.sqrt(distSq) + 1e-4;
          const force = (1 - dist / radius) * 0.028;
          vx += (dx / dist) * force + ptrVx * 0.55 + (rand() - 0.5) * 0.012;
          vy += (dy / dist) * force + ptrVy * 0.55 + (rand() - 0.5) * 0.012;
        }
      }

      // Clamp velocity for stability
      const speedSq = vx * vx + vy * vy;
      if (speedSq > 0.0036) {
        const inv = 0.06 / Math.sqrt(speedSq);
        vx *= inv;
        vy *= inv;
      }

      x += vx;
      y += vy;

      // Plate boundary containment
      if (state.shape === "square") {
        const limit = 0.945;
        if (x > limit) {
          x = limit - (x - limit) * 0.3;
          vx = -Math.abs(vx) * 0.45;
        } else if (x < -limit) {
          x = -limit + (-limit - x) * 0.3;
          vx = Math.abs(vx) * 0.45;
        }
        if (y > limit) {
          y = limit - (y - limit) * 0.3;
          vy = -Math.abs(vy) * 0.45;
        } else if (y < -limit) {
          y = -limit + (-limit - y) * 0.3;
          vy = Math.abs(vy) * 0.45;
        }
      } else {
        const r = Math.hypot(x, y);
        const outerLimit = 0.945;
        const innerLimit = 0.055; // central knurled clamp nut
        if (r > outerLimit) {
          const nx = x / r;
          const ny = y / r;
          x = nx * outerLimit;
          y = ny * outerLimit;
          const dot = vx * nx + vy * ny;
          if (dot > 0) {
            vx -= 1.45 * dot * nx;
            vy -= 1.45 * dot * ny;
          }
        } else if (r < innerLimit && r > 1e-5) {
          const nx = x / r;
          const ny = y / r;
          x = nx * innerLimit;
          y = ny * innerLimit;
          vx += nx * 0.004;
          vy += ny * 0.004;
        }
      }

      grainX[i] = x;
      grainY[i] = y;
      grainVx[i] = vx;
      grainVy[i] = vy;
    }

    state.prevPointerX = state.pointerX;
    state.prevPointerY = state.pointerY;
    state.bowEnergy *= 0.91;
  }

  // =========================================================================
  // Brass Plate Offscreen Cache & Canvas 2D Rendering
  // =========================================================================
  const plateCtx = el.plateCanvas.getContext("2d", { alpha: false });
  const plateBgCanvas = document.createElement("canvas");
  const plateBgCtx = plateBgCanvas.getContext("2d", { alpha: false });
  let cachedBgSize = 0;
  let cachedBgShape = "";

  function drawBrassBolt(ctx, cx, cy, r, angle) {
    ctx.save();
    ctx.translate(cx, cy);

    // Shadow recess
    ctx.beginPath();
    ctx.arc(0, 1.5, r * 1.25, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(18, 12, 4, 0.55)";
    ctx.fill();

    // Screw head
    const grad = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r);
    grad.addColorStop(0, "#f2d68a");
    grad.addColorStop(0.6, "#b88732");
    grad.addColorStop(1, "#5c3f12");
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.lineWidth = Math.max(1, r * 0.14);
    ctx.strokeStyle = "#3a2709";
    ctx.stroke();

    // Screw slot
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.moveTo(-r * 0.68, 0);
    ctx.lineTo(r * 0.68, 0);
    ctx.lineWidth = Math.max(1.5, r * 0.22);
    ctx.strokeStyle = "#2b1c07";
    ctx.stroke();
    ctx.restore();
  }

  function drawRoundedRectPath(ctx, x, y, w, h, r) {
    if (typeof ctx.roundRect === "function") {
      ctx.roundRect(x, y, w, h, r);
      return;
    }
    const cr = Math.min(r, w * 0.5, h * 0.5);
    ctx.moveTo(x + cr, y);
    ctx.arcTo(x + w, y, x + w, y + h, cr);
    ctx.arcTo(x + w, y + h, x, y + h, cr);
    ctx.arcTo(x, y + h, x, y, cr);
    ctx.arcTo(x, y, x + w, y, cr);
    ctx.closePath();
  }

  function renderPlateBackground(ctx, size, shape) {
    // Felt acoustic bench backdrop
    const benchGrad = ctx.createRadialGradient(
      size * 0.5,
      size * 0.5,
      size * 0.1,
      size * 0.5,
      size * 0.5,
      size * 0.72
    );
    benchGrad.addColorStop(0, "#211c18");
    benchGrad.addColorStop(1, "#12100e");
    ctx.fillStyle = benchGrad;
    ctx.fillRect(0, 0, size, size);

    const pad = size * 0.045;
    const plateSpan = size - pad * 2;
    const cx = size * 0.5;
    const cy = size * 0.5;

    ctx.save();
    // Plate drop shadow on felt bench
    ctx.shadowColor = "rgba(0, 0, 0, 0.72)";
    ctx.shadowBlur = size * 0.045;
    ctx.shadowOffsetY = size * 0.015;

    if (shape === "square") {
      const rCorner = size * 0.016;
      ctx.beginPath();
      drawRoundedRectPath(ctx, pad, pad, plateSpan, plateSpan, rCorner);
      ctx.fillStyle = "#8a621c";
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.arc(cx, cy, plateSpan * 0.5, 0, Math.PI * 2);
      ctx.fillStyle = "#8a621c";
      ctx.fill();
    }
    ctx.restore();

    // Clip to plate interior for brushed brass finish
    ctx.save();
    if (shape === "square") {
      ctx.beginPath();
      drawRoundedRectPath(ctx, pad, pad, plateSpan, plateSpan, size * 0.016);
      ctx.clip();
    } else {
      ctx.beginPath();
      ctx.arc(cx, cy, plateSpan * 0.5, 0, Math.PI * 2);
      ctx.clip();
    }

    // Rich brushed brass radial-anisotropic gradient
    const brassGrad = ctx.createRadialGradient(
      size * 0.36,
      size * 0.32,
      size * 0.04,
      cx,
      cy,
      plateSpan * 0.72
    );
    brassGrad.addColorStop(0, "#d7ad56");
    brassGrad.addColorStop(0.42, "#b98a35");
    brassGrad.addColorStop(0.82, "#926820");
    brassGrad.addColorStop(1, "#624312");
    ctx.fillStyle = brassGrad;
    ctx.fillRect(pad, pad, plateSpan, plateSpan);

    // Subtle dark bronze patina vignette near rim
    const patinaGrad = ctx.createRadialGradient(cx, cy, plateSpan * 0.25, cx, cy, plateSpan * 0.68);
    patinaGrad.addColorStop(0, "rgba(0, 0, 0, 0)");
    patinaGrad.addColorStop(1, "rgba(24, 15, 5, 0.42)");
    ctx.fillStyle = patinaGrad;
    ctx.fillRect(pad, pad, plateSpan, plateSpan);

    // Brushed lathe concentric hairlines
    ctx.strokeStyle = "rgba(255, 240, 198, 0.032)";
    ctx.lineWidth = Math.max(0.8, size / 900);
    for (let r = size * 0.05; r < plateSpan * 0.72; r += size * 0.008) {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Fine engraved axis crosshairs (barely visible)
    ctx.strokeStyle = "rgba(38, 25, 8, 0.2)";
    ctx.lineWidth = Math.max(1, size / 750);
    ctx.beginPath();
    ctx.moveTo(cx, pad);
    ctx.lineTo(cx, pad + plateSpan);
    ctx.moveTo(pad, cy);
    ctx.lineTo(pad + plateSpan, cy);
    ctx.stroke();

    ctx.restore();

    // Outer chamfered brass rim highlight
    ctx.save();
    ctx.lineWidth = Math.max(2, size * 0.004);
    ctx.strokeStyle = "rgba(244, 212, 138, 0.42)";
    if (shape === "square") {
      ctx.beginPath();
      drawRoundedRectPath(ctx, pad + 1, pad + 1, plateSpan - 2, plateSpan - 2, size * 0.016);
      ctx.stroke();

      // 4 corner brass slotted screws
      const inset = pad + plateSpan * 0.042;
      const far = pad + plateSpan - plateSpan * 0.042;
      const boltR = size * 0.011;
      drawBrassBolt(ctx, inset, inset, boltR, 0.55);
      drawBrassBolt(ctx, far, inset, boltR, -0.4);
      drawBrassBolt(ctx, inset, far, boltR, -0.8);
      drawBrassBolt(ctx, far, far, boltR, 0.35);

      // Subtle central stem shadow
      ctx.beginPath();
      ctx.arc(cx, cy, size * 0.012, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(42, 28, 10, 0.25)";
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.arc(cx, cy, plateSpan * 0.5 - 1, 0, Math.PI * 2);
      ctx.stroke();

      // Subtle perimeter degree ticks
      ctx.strokeStyle = "rgba(42, 28, 10, 0.38)";
      ctx.lineWidth = Math.max(1, size / 700);
      const outerR = plateSpan * 0.5;
      for (let deg = 0; deg < 360; deg += 15) {
        const rad = (deg * Math.PI) / 180;
        const tickLen = deg % 45 === 0 ? size * 0.016 : size * 0.009;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(rad) * (outerR - tickLen), cy + Math.sin(rad) * (outerR - tickLen));
        ctx.lineTo(cx + Math.cos(rad) * (outerR - 2), cy + Math.sin(rad) * (outerR - 2));
        ctx.stroke();
      }

      // Central knurled brass mounting nut
      drawBrassBolt(ctx, cx, cy, size * 0.022, 0.42);
    }
    ctx.restore();
  }

  function ensurePlateBgCache(size) {
    if (cachedBgSize === size && cachedBgShape === state.shape) return;
    plateBgCanvas.width = size;
    plateBgCanvas.height = size;
    renderPlateBackground(plateBgCtx, size, state.shape);
    cachedBgSize = size;
    cachedBgShape = state.shape;
  }

  const SAND_SHADES = ["#cfc3a8", "#f5eedc", "#fffaf0"];

  function renderSandGrains(ctx, size) {
    const pad = size * 0.045;
    const halfSpan = (size - pad * 2) * 0.5;
    const cx = size * 0.5;
    const cy = size * 0.5;
    const scalePx = size / 900;
    const count = state.grainCount;

    for (let bucket = 0; bucket < 3; bucket++) {
      ctx.fillStyle = SAND_SHADES[bucket];
      for (let i = 0; i < count; i++) {
        if (grainShade[i] !== bucket) continue;
        const sx = cx + grainX[i] * halfSpan;
        const sy = cy + grainY[i] * halfSpan;
        const sz = grainSize[i] * scalePx;
        ctx.fillRect(sx, sy, sz, sz);
      }
    }
  }

  function renderPlateFrame() {
    const size = el.plateCanvas.width;
    ensurePlateBgCache(size);
    plateCtx.drawImage(plateBgCanvas, 0, 0);

    // Subtle bow excitation ring visual feedback
    if (state.bowEnergy > 0.03) {
      const pad = size * 0.045;
      const halfSpan = (size - pad * 2) * 0.5;
      const bx = size * 0.5 + state.bowX * halfSpan;
      const by = size * 0.5 + state.bowY * halfSpan;
      plateCtx.save();
      plateCtx.beginPath();
      plateCtx.arc(bx, by, (1.1 - state.bowEnergy * 0.6) * size * 0.08, 0, Math.PI * 2);
      plateCtx.strokeStyle = `rgba(255, 244, 210, ${Math.min(0.45, state.bowEnergy * 0.55)})`;
      plateCtx.lineWidth = Math.max(1.5, size / 450);
      plateCtx.stroke();
      plateCtx.restore();
    }

    renderSandGrains(plateCtx, size);
  }

  function resizePlateCanvas() {
    const rect = el.plateCanvas.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const target = Math.max(360, Math.min(1200, Math.round(rect.width * dpr)));
    if (el.plateCanvas.width !== target || el.plateCanvas.height !== target) {
      el.plateCanvas.width = target;
      el.plateCanvas.height = target;
    }
  }

  // =========================================================================
  // Web Audio: Live Mic Pitch Extraction + Brass Plate Synth
  // =========================================================================
  let audioCtx = null;
  let synthMasterGain = null;
  let synthOsc1 = null;
  let synthOsc2 = null;
  let synthOsc3 = null;
  let synthFilter = null;

  let micStream = null;
  let micSource = null;
  let micAnalyser = null;
  let micTimeBuffer = null;
  let smoothedMicFreq = 440;
  let smoothedMicRms = 0;

  function ensureAudioContext() {
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return null;
    if (!audioCtx) {
      audioCtx = new AudioCtor();
    }
    if (audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function initBrassSynth() {
    const ctx = ensureAudioContext();
    if (!ctx || synthMasterGain) return;

    synthFilter = ctx.createBiquadFilter();
    synthFilter.type = "lowpass";
    synthFilter.frequency.value = 2200;
    synthFilter.Q.value = 1.4;

    synthMasterGain = ctx.createGain();
    synthMasterGain.gain.value = 0;

    const g1 = ctx.createGain();
    const g2 = ctx.createGain();
    const g3 = ctx.createGain();
    g1.gain.value = 0.72;
    g2.gain.value = 0.2;
    g3.gain.value = 0.08;

    synthOsc1 = ctx.createOscillator();
    synthOsc1.type = "sine";
    synthOsc1.frequency.value = state.freq;

    synthOsc2 = ctx.createOscillator();
    synthOsc2.type = "sine";
    synthOsc2.frequency.value = state.freq * 2.0;

    // Characteristic inharmonic plate overtone
    synthOsc3 = ctx.createOscillator();
    synthOsc3.type = "triangle";
    synthOsc3.frequency.value = state.freq * 2.756;

    synthOsc1.connect(g1);
    synthOsc2.connect(g2);
    synthOsc3.connect(g3);
    g1.connect(synthFilter);
    g2.connect(synthFilter);
    g3.connect(synthFilter);
    synthFilter.connect(synthMasterGain);
    synthMasterGain.connect(ctx.destination);

    synthOsc1.start();
    synthOsc2.start();
    synthOsc3.start();
  }

  function updateSynthAudio() {
    if (!audioCtx || !synthMasterGain) return;
    const now = audioCtx.currentTime;
    const activeFreq = state.sweepActive ? state.sweepFreq : state.freq;

    synthOsc1.frequency.setTargetAtTime(activeFreq, now, 0.03);
    synthOsc2.frequency.setTargetAtTime(activeFreq * 2.0, now, 0.03);
    synthOsc3.frequency.setTargetAtTime(Math.min(4800, activeFreq * 2.756), now, 0.03);
    synthFilter.frequency.setTargetAtTime(Math.min(5200, activeFreq * 3.4), now, 0.05);

    const targetGain =
      state.audioEnabled && state.source !== "mic"
        ? state.volume * 0.24 * (0.35 + 0.65 * state.drive) + state.bowEnergy * 0.14
        : state.audioEnabled
          ? state.bowEnergy * 0.16
          : 0;

    synthMasterGain.gain.setTargetAtTime(Math.min(0.32, targetGain), now, 0.04);
  }

  function triggerBowPluck() {
    if (!state.audioEnabled) return;
    initBrassSynth();
    updateSynthAudio();
  }

  // Normalized difference / autocorrelation pitch detector (80Hz - 1600Hz)
  function detectPitch(buffer, sampleRate) {
    const size = buffer.length;
    let sumSq = 0;
    for (let i = 0; i < size; i++) {
      const s = buffer[i];
      sumSq += s * s;
    }
    const rms = Math.sqrt(sumSq / size);
    if (rms < 0.012) {
      return { rms, freq: 0, clarity: 0 };
    }

    const minLag = Math.max(16, Math.floor(sampleRate / MAX_FREQ));
    const maxLag = Math.min(Math.floor(size * 0.45), Math.ceil(sampleRate / 80));
    const windowSize = Math.floor(size * 0.5);

    let bestLag = -1;
    let bestCorr = 0;
    const corrArr = new Float32Array(maxLag + 2);

    for (let lag = minLag; lag <= maxLag; lag++) {
      let num = 0;
      let denA = 0;
      let denB = 0;
      for (let i = 0; i < windowSize; i += 2) {
        const a = buffer[i];
        const b = buffer[i + lag];
        num += a * b;
        denA += a * a;
        denB += b * b;
      }
      const denom = Math.sqrt(denA * denB);
      const corr = denom > 1e-8 ? num / denom : 0;
      corrArr[lag] = corr;
      if (corr > bestCorr) {
        bestCorr = corr;
        bestLag = lag;
      }
    }

    if (bestLag <= minLag || bestLag >= maxLag || bestCorr < 0.52) {
      return { rms, freq: 0, clarity: bestCorr };
    }

    // Parabolic interpolation around peak lag
    const yL = corrArr[bestLag - 1];
    const yC = corrArr[bestLag];
    const yR = corrArr[bestLag + 1];
    const denom = 2 * (yL - 2 * yC + yR);
    const delta = Math.abs(denom) > 1e-6 ? (yL - yR) / denom : 0;
    const refinedLag = bestLag + Math.max(-0.5, Math.min(0.5, delta));

    const freq = sampleRate / refinedLag;
    return { rms, freq, clarity: bestCorr };
  }

  async function enableMicrophone() {
    const ctx = ensureAudioContext();
    if (!ctx || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      handleMicFailure("unavailable", "Microphone API unavailable in this browser — using Demo Signal.");
      return;
    }

    try {
      let stream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: false,
            noiseSuppression: false,
            autoGainControl: false
          }
        });
      } catch (_constraintErr) {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      }

      stopMicrophoneStream();
      micStream = stream;
      micSource = ctx.createMediaStreamSource(stream);
      micAnalyser = ctx.createAnalyser();
      micAnalyser.fftSize = 4096;
      micAnalyser.smoothingTimeConstant = 0.65;
      micSource.connect(micAnalyser);
      micTimeBuffer = new Float32Array(micAnalyser.fftSize);

      state.source = "mic";
      state.micStatus = "active";
      state.sweepActive = false;
      el.micNotice.hidden = true;
      syncUI();
    } catch (err) {
      const denied = err && (err.name === "NotAllowedError" || err.name === "PermissionDeniedError");
      handleMicFailure(
        denied ? "denied" : "unavailable",
        denied
          ? "Microphone access was denied — Demo Signal remains active so you can explore freely."
          : "No microphone detected — Demo Signal remains active."
      );
    }
  }

  function stopMicrophoneStream() {
    if (micSource) {
      try {
        micSource.disconnect();
      } catch (_e) {}
      micSource = null;
    }
    if (micAnalyser) {
      try {
        micAnalyser.disconnect();
      } catch (_e) {}
      micAnalyser = null;
    }
    if (micStream) {
      micStream.getTracks().forEach((t) => t.stop());
      micStream = null;
    }
  }

  function handleMicFailure(status, message) {
    stopMicrophoneStream();
    state.source = "demo";
    state.micStatus = status;
    el.micNotice.textContent = message;
    el.micNotice.hidden = false;
    syncUI();
  }

  function switchToDemo() {
    stopMicrophoneStream();
    state.source = "demo";
    state.micStatus = "idle";
    el.micNotice.hidden = true;
    syncUI();
  }

  // =========================================================================
  // Oscilloscope Renderer
  // =========================================================================
  const scopeCtx = el.scopeCanvas.getContext("2d");
  let synthPhase = 0;

  function renderScope(dt) {
    const w = el.scopeCanvas.width;
    const h = el.scopeCanvas.height;

    scopeCtx.fillStyle = "#0e0c0a";
    scopeCtx.fillRect(0, 0, w, h);

    // Subtle center reticle
    scopeCtx.strokeStyle = "rgba(212, 168, 79, 0.14)";
    scopeCtx.lineWidth = 1;
    scopeCtx.beginPath();
    scopeCtx.moveTo(0, h * 0.5);
    scopeCtx.lineTo(w, h * 0.5);
    scopeCtx.stroke();

    scopeCtx.beginPath();
    scopeCtx.strokeStyle = state.source === "mic" ? "#6dc48c" : "#e4bc6a";
    scopeCtx.lineWidth = 1.6;

    if (state.source === "mic" && micAnalyser && micTimeBuffer) {
      const step = Math.floor(micTimeBuffer.length / w);
      for (let x = 0; x < w; x++) {
        const sample = micTimeBuffer[x * step] || 0;
        const y = h * 0.5 - sample * (h * 1.45);
        if (x === 0) scopeCtx.moveTo(x, y);
        else scopeCtx.lineTo(x, y);
      }
    } else {
      const activeFreq = state.sweepActive ? state.sweepFreq : state.freq;
      const cycles = 2.2 + (activeFreq / MAX_FREQ) * 8.5;
      const amp = (0.14 + state.drive * 0.34) * h;
      synthPhase += dt * (reducedMotionQuery.matches ? 2.5 : 10.5);
      for (let x = 0; x < w; x++) {
        const t = (x / w) * Math.PI * 2 * cycles + synthPhase;
        const wave = Math.sin(t) * 0.8 + Math.sin(t * 2.0) * 0.2;
        const y = h * 0.5 - wave * amp;
        if (x === 0) scopeCtx.moveTo(x, y);
        else scopeCtx.lineTo(x, y);
      }
    }
    scopeCtx.stroke();
  }

  // =========================================================================
  // Frequency / Mode Coupling & Sweep
  // =========================================================================
  function applyFrequency(freq, fromUserSlider = false) {
    const clamped = Math.max(MIN_FREQ, Math.min(MAX_FREQ, Math.round(freq)));
    state.freq = clamped;
    const { best, bestDist } = findNearestModes(clamped);

    // Resonance Q-factor: sharpest at exact modal resonance
    state.resonanceMatch = Math.exp(-(bestDist * bestDist) / (2 * 24 * 24));

    if (best.m !== state.m || best.n !== state.n) {
      state.m = best.m;
      state.n = best.n;
      fieldDirty = true;
    }

    if (fromUserSlider) {
      state.activePreset = "";
      state.sweepActive = false;
    }
  }

  function applyModes(m, n, updateFreq = true) {
    state.m = Math.max(1, Math.min(10, Math.round(m)));
    state.n = Math.max(1, Math.min(10, Math.round(n)));
    fieldDirty = true;
    state.activePreset = "";
    state.sweepActive = false;
    if (updateFreq) {
      state.freq = modeToFreq(state.m, state.n);
      state.resonanceMatch = 1.0;
    }
  }

  function applyPreset(key) {
    const preset = PRESETS[key];
    if (!preset) return;
    state.activePreset = key;

    if (preset.sweep) {
      state.sweepActive = true;
      state.sweepFreq = Math.max(220, Math.min(1320, state.freq));
      state.sweepDir = 1;
      if (state.source === "mic") switchToDemo();
    } else {
      state.sweepActive = false;
      state.m = preset.m;
      state.n = preset.n;
      state.balance = preset.balance;
      state.shape = preset.shape;
      state.freq = modeToFreq(preset.m, preset.n);
      state.resonanceMatch = 1.0;
      fieldDirty = true;
    }
    syncUI();
    syncHashFromState();
  }

  // =========================================================================
  // LocalStorage & URL Hash Persistence
  // =========================================================================
  function loadSavedPresets() {
    try {
      const raw = localStorage.getItem(STORAGE_PRESETS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          state.savedPresets = parsed.slice(0, 12);
        }
      }
    } catch (_e) {
      state.savedPresets = [];
    }
  }

  function persistSavedPresets() {
    try {
      localStorage.setItem(STORAGE_PRESETS_KEY, JSON.stringify(state.savedPresets));
    } catch (_e) {}
  }

  function saveSettings() {
    try {
      localStorage.setItem(
        STORAGE_SETTINGS_KEY,
        JSON.stringify({
          grainCount: state.grainCount,
          damping: state.damping,
          volume: state.volume
        })
      );
    } catch (_e) {}
  }

  function loadSettings() {
    try {
      const raw = localStorage.getItem(STORAGE_SETTINGS_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (typeof parsed.grainCount === "number") {
        state.grainCount = Math.max(6000, Math.min(MAX_GRAINS, parsed.grainCount));
      }
      if (typeof parsed.damping === "number") {
        state.damping = Math.max(0.65, Math.min(0.95, parsed.damping));
      }
      if (typeof parsed.volume === "number") {
        state.volume = Math.max(0, Math.min(1, parsed.volume));
      }
    } catch (_e) {}
  }

  function syncHashFromState() {
    const params = new URLSearchParams();
    params.set("m", String(state.m));
    params.set("n", String(state.n));
    params.set("shape", state.shape);
    params.set("b", state.balance.toFixed(2));
    try {
      history.replaceState(null, "", `#${params.toString()}`);
    } catch (_e) {}
  }

  function loadFromUrlHash() {
    const hash = window.location.hash.replace(/^#/, "");
    if (!hash) return false;
    const params = new URLSearchParams(hash);
    const m = parseInt(params.get("m") || "", 10);
    const n = parseInt(params.get("n") || "", 10);
    const shape = params.get("shape");
    const b = parseFloat(params.get("b") || "");

    let applied = false;
    if (Number.isInteger(m) && m >= 1 && m <= 10) {
      state.m = m;
      applied = true;
    }
    if (Number.isInteger(n) && n >= 1 && n <= 10) {
      state.n = n;
      applied = true;
    }
    if (shape === "square" || shape === "circle") {
      state.shape = shape;
      applied = true;
    }
    if (!Number.isNaN(b) && b >= -1 && b <= 1) {
      state.balance = b;
      applied = true;
    }
    if (applied) {
      state.freq = modeToFreq(state.m, state.n);
      state.activePreset = "";
      state.resonanceMatch = 1.0;
      fieldDirty = true;
    }
    return applied;
  }

  function renderSavedPresets() {
    if (state.savedPresets.length === 0) {
      el.savedPresetsWrap.hidden = true;
      el.savedPresetsList.innerHTML = "";
      return;
    }
    el.savedPresetsWrap.hidden = false;
    el.savedPresetsList.innerHTML = "";

    state.savedPresets.forEach((item, idx) => {
      const wrap = document.createElement("div");
      wrap.className = "saved-item";

      const loadBtn = document.createElement("button");
      loadBtn.type = "button";
      loadBtn.className = "saved-item__load";
      loadBtn.textContent = `${item.shape === "circle" ? "◯" : "□"} (${item.m},${item.n})`;
      loadBtn.title = `Load ${item.shape} plate (${item.m}, ${item.n}) at ${item.freq} Hz`;
      loadBtn.addEventListener("click", () => {
        state.sweepActive = false;
        state.activePreset = "";
        state.m = item.m;
        state.n = item.n;
        state.shape = item.shape;
        state.balance = typeof item.balance === "number" ? item.balance : 1;
        state.freq = item.freq || modeToFreq(item.m, item.n);
        state.resonanceMatch = 1.0;
        fieldDirty = true;
        syncUI();
        syncHashFromState();
      });

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "saved-item__del";
      delBtn.setAttribute("aria-label", `Delete saved preset (${item.m}, ${item.n})`);
      delBtn.textContent = "×";
      delBtn.addEventListener("click", () => {
        state.savedPresets.splice(idx, 1);
        persistSavedPresets();
        renderSavedPresets();
      });

      wrap.appendChild(loadBtn);
      wrap.appendChild(delBtn);
      el.savedPresetsList.appendChild(wrap);
    });
  }

  // =========================================================================
  // High-Resolution PNG Export
  // =========================================================================
  function exportHighResPng() {
    const expSize = 1400;
    const expCanvas = document.createElement("canvas");
    expCanvas.width = expSize;
    expCanvas.height = expSize;
    const expCtx = expCanvas.getContext("2d", { alpha: false });

    renderPlateBackground(expCtx, expSize, state.shape);
    renderSandGrains(expCtx, expSize);

    // Subtle engraved plate caption in bottom-right felt margin
    const activeFreq = Math.round(state.sweepActive ? state.sweepFreq : state.freq);
    expCtx.fillStyle = "rgba(228, 188, 106, 0.72)";
    expCtx.font = "22px ui-monospace, Menlo, monospace";
    expCtx.textAlign = "right";
    expCtx.fillText(
      `CHLADNI (${state.m}, ${state.n}) · ${activeFreq} Hz · ${state.shape.toUpperCase()}`,
      expSize - 36,
      expSize - 24
    );

    const link = document.createElement("a");
    link.download = `chladni-plate-${state.shape}-m${state.m}-n${state.n}.png`;
    link.href = expCanvas.toDataURL("image/png");
    link.click();
  }

  // =========================================================================
  // UI Synchronization
  // =========================================================================
  function syncUI() {
    const displayFreq = Math.round(state.sweepActive ? state.sweepFreq : state.freq);

    // Status pill
    el.statusBadge.classList.remove("status-pill--mic", "status-pill--warn");
    if (state.source === "mic" && state.micStatus === "active") {
      el.statusBadge.classList.add("status-pill--mic");
      el.statusText.textContent = "MIC · LIVE";
    } else if (state.micStatus === "denied" || state.micStatus === "unavailable") {
      el.statusBadge.classList.add("status-pill--warn");
      el.statusText.textContent = "MIC BLOCKED · DEMO";
    } else if (state.sweepActive) {
      el.statusText.textContent = "DEMO · SWEEPING";
    } else {
      el.statusText.textContent = "DEMO · RESONANT";
    }

    // Source toggle buttons
    const isMic = state.source === "mic";
    el.srcDemoBtn.classList.toggle("is-active", !isMic);
    el.srcDemoBtn.setAttribute("aria-pressed", String(!isMic));
    el.srcMicBtn.classList.toggle("is-active", isMic);
    el.srcMicBtn.setAttribute("aria-pressed", String(isMic));

    // Readouts
    el.readoutMode.textContent = `(${state.m}, ${state.n})`;
    el.readoutFreq.textContent = `${displayFreq} Hz`;
    el.readoutShape.textContent = state.shape === "square" ? "SQUARE PLATE" : "CIRCULAR PLATE";
    el.scopeLabel.textContent = isMic ? "MICROPHONE INPUT" : state.sweepActive ? "HARMONIC SWEEP" : "SYNTHETIC EXCITATION";
    el.scopePeak.textContent = `${displayFreq.toFixed(1)} Hz`;
    el.rmsReadout.textContent = `RMS ${(isMic ? state.liveRms : state.drive * 0.92).toFixed(2)}`;

    // Audio toggle
    el.audioToggleBtn.setAttribute("aria-pressed", String(state.audioEnabled));
    el.audioToggleText.textContent = state.audioEnabled ? "Plate Tone: On" : "Plate Tone: Off";
    el.volumeSlider.value = String(Math.round(state.volume * 100));

    // Shape buttons
    el.shapeSquareBtn.classList.toggle("is-active", state.shape === "square");
    el.shapeSquareBtn.setAttribute("aria-pressed", String(state.shape === "square"));
    el.shapeCircleBtn.classList.toggle("is-active", state.shape === "circle");
    el.shapeCircleBtn.setAttribute("aria-pressed", String(state.shape === "circle"));

    // Tool buttons
    el.toolBrushBtn.classList.toggle("is-active", state.tool === "brush");
    el.toolBrushBtn.setAttribute("aria-pressed", String(state.tool === "brush"));
    el.toolBowBtn.classList.toggle("is-active", state.tool === "bow");
    el.toolBowBtn.setAttribute("aria-pressed", String(state.tool === "bow"));

    // Preset chips
    el.presetChips.forEach((chip) => {
      const key = chip.getAttribute("data-preset");
      chip.classList.toggle("is-active", key === state.activePreset);
    });

    // Sliders
    el.freqSlider.value = String(displayFreq);
    el.freqValue.textContent = `${displayFreq} Hz`;
    el.modeMSlider.value = String(state.m);
    el.modeMValue.textContent = String(state.m);
    el.modeNSlider.value = String(state.n);
    el.modeNValue.textContent = String(state.n);
    el.driveSlider.value = String(Math.round(state.drive * 100));
    el.driveValue.textContent = `${Math.round(state.drive * 100)}%`;

    el.balanceSlider.value = String(state.balance);
    el.balanceValue.textContent = `${state.balance >= 0 ? "+" : ""}${state.balance.toFixed(2)}`;
    el.dampingSlider.value = String(state.damping);
    el.dampingValue.textContent = state.damping.toFixed(2);
    el.grainsSlider.value = String(state.grainCount);
    el.grainsValue.textContent = state.grainCount.toLocaleString("en-US");
  }

  // =========================================================================
  // Event Binding
  // =========================================================================
  function canvasEventToPlateCoords(evt) {
    const rect = el.plateCanvas.getBoundingClientRect();
    const padRatio = 0.045;
    const normX = (evt.clientX - rect.left) / rect.width;
    const normY = (evt.clientY - rect.top) / rect.height;
    const px = ((normX - padRatio) / (1 - 2 * padRatio)) * 2 - 1;
    const py = ((normY - padRatio) / (1 - 2 * padRatio)) * 2 - 1;
    return {
      x: Math.max(-1, Math.min(1, px)),
      y: Math.max(-1, Math.min(1, py))
    };
  }

  function bindEvents() {
    el.plateCanvas.addEventListener("pointerdown", (e) => {
      el.plateCanvas.setPointerCapture(e.pointerId);
      const pos = canvasEventToPlateCoords(e);
      state.pointerDown = true;
      state.pointerShift = e.shiftKey;
      state.pointerX = pos.x;
      state.pointerY = pos.y;
      state.prevPointerX = pos.x;
      state.prevPointerY = pos.y;

      if (state.tool === "bow" || e.shiftKey) {
        state.bowEnergy = 1.0;
        state.bowX = pos.x;
        state.bowY = pos.y;
        triggerBowPluck();
      }
    });

    el.plateCanvas.addEventListener("pointermove", (e) => {
      if (!state.pointerDown) return;
      const pos = canvasEventToPlateCoords(e);
      state.pointerShift = e.shiftKey;
      state.pointerX = pos.x;
      state.pointerY = pos.y;

      if (state.tool === "bow" || e.shiftKey) {
        state.bowEnergy = Math.min(1.0, state.bowEnergy + 0.35);
        state.bowX = pos.x;
        state.bowY = pos.y;
      }
    });

    const releasePointer = () => {
      state.pointerDown = false;
      state.pointerShift = false;
    };
    el.plateCanvas.addEventListener("pointerup", releasePointer);
    el.plateCanvas.addEventListener("pointercancel", releasePointer);

    // Source switch
    el.srcDemoBtn.addEventListener("click", switchToDemo);
    el.srcMicBtn.addEventListener("click", enableMicrophone);

    // Audio synthesizer toggle & volume
    el.audioToggleBtn.addEventListener("click", () => {
      state.audioEnabled = !state.audioEnabled;
      if (state.audioEnabled) {
        initBrassSynth();
      }
      updateSynthAudio();
      syncUI();
    });

    el.volumeSlider.addEventListener("input", () => {
      state.volume = Number(el.volumeSlider.value) / 100;
      if (state.audioEnabled) initBrassSynth();
      updateSynthAudio();
      saveSettings();
    });

    // Tool toggle
    el.toolBrushBtn.addEventListener("click", () => {
      state.tool = "brush";
      syncUI();
    });
    el.toolBowBtn.addEventListener("click", () => {
      state.tool = "bow";
      syncUI();
    });

    // Shape switch
    el.shapeSquareBtn.addEventListener("click", () => {
      if (state.shape === "square") return;
      state.shape = "square";
      state.activePreset = "";
      fieldDirty = true;
      scatterAllGrains();
      syncUI();
      syncHashFromState();
    });

    el.shapeCircleBtn.addEventListener("click", () => {
      if (state.shape === "circle") return;
      state.shape = "circle";
      state.activePreset = "";
      fieldDirty = true;
      scatterAllGrains();
      syncUI();
      syncHashFromState();
    });

    // Presets
    el.presetChips.forEach((chip) => {
      chip.addEventListener("click", () => {
        const key = chip.getAttribute("data-preset");
        if (key) applyPreset(key);
      });
    });

    // Frequency & mode sliders
    el.freqSlider.addEventListener("input", () => {
      if (state.source === "mic") switchToDemo();
      applyFrequency(Number(el.freqSlider.value), true);
      updateSynthAudio();
      syncUI();
      syncHashFromState();
    });

    el.modeMSlider.addEventListener("input", () => {
      if (state.source === "mic") switchToDemo();
      applyModes(Number(el.modeMSlider.value), state.n, true);
      updateSynthAudio();
      syncUI();
      syncHashFromState();
    });

    el.modeNSlider.addEventListener("input", () => {
      if (state.source === "mic") switchToDemo();
      applyModes(state.m, Number(el.modeNSlider.value), true);
      updateSynthAudio();
      syncUI();
      syncHashFromState();
    });

    el.stepButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        if (state.source === "mic") switchToDemo();
        const [axis, deltaStr] = btn.getAttribute("data-step").split(":");
        const delta = parseInt(deltaStr, 10);
        if (axis === "m") applyModes(state.m + delta, state.n, true);
        else applyModes(state.m, state.n + delta, true);
        updateSynthAudio();
        syncUI();
        syncHashFromState();
      });
    });

    el.driveSlider.addEventListener("input", () => {
      state.drive = Number(el.driveSlider.value) / 100;
      updateSynthAudio();
      syncUI();
    });

    // Calibration controls
    el.balanceSlider.addEventListener("input", () => {
      state.balance = Number(el.balanceSlider.value);
      state.activePreset = "";
      fieldDirty = true;
      syncUI();
      syncHashFromState();
    });

    el.dampingSlider.addEventListener("input", () => {
      state.damping = Number(el.dampingSlider.value);
      saveSettings();
      syncUI();
    });

    el.grainsSlider.addEventListener("input", () => {
      state.grainCount = Number(el.grainsSlider.value);
      saveSettings();
      syncUI();
    });

    // Bench actions
    el.scatterBtn.addEventListener("click", () => {
      scatterAllGrains();
    });

    el.savePresetBtn.addEventListener("click", () => {
      const freq = Math.round(state.sweepActive ? state.sweepFreq : state.freq);
      const exists = state.savedPresets.some(
        (p) => p.m === state.m && p.n === state.n && p.shape === state.shape && Math.abs(p.balance - state.balance) < 0.05
      );
      if (!exists) {
        state.savedPresets.unshift({
          m: state.m,
          n: state.n,
          shape: state.shape,
          balance: Number(state.balance.toFixed(2)),
          freq
        });
        if (state.savedPresets.length > 10) state.savedPresets.pop();
        persistSavedPresets();
        renderSavedPresets();
      }
      const orig = el.savePresetBtn.textContent;
      el.savePresetBtn.textContent = "Saved!";
      setTimeout(() => {
        el.savePresetBtn.textContent = orig;
      }, 1100);
    });

    el.exportPngBtn.addEventListener("click", exportHighResPng);

    el.copyLinkBtn.addEventListener("click", async () => {
      syncHashFromState();
      const url = window.location.href;
      try {
        await navigator.clipboard.writeText(url);
        el.copyLinkBtn.textContent = "Link Copied";
      } catch (_e) {
        el.copyLinkBtn.textContent = "Hash Updated";
      }
      setTimeout(() => {
        el.copyLinkBtn.textContent = "Copy Link";
      }, 1300);
    });

    window.addEventListener("resize", resizePlateCanvas);
    window.addEventListener("hashchange", () => {
      if (loadFromUrlHash()) {
        syncUI();
      }
    });
  }

  // =========================================================================
  // Main Animation Loop
  // =========================================================================
  let lastTs = performance.now();
  let uiTickCounter = 0;

  function tick(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
    lastTs = now;

    // 1. Live Microphone signal processing
    if (state.source === "mic" && micAnalyser && micTimeBuffer && audioCtx) {
      micAnalyser.getFloatTimeDomainData(micTimeBuffer);
      const { rms, freq, clarity } = detectPitch(micTimeBuffer, audioCtx.sampleRate);
      smoothedMicRms = smoothedMicRms * 0.78 + rms * 0.22;
      state.liveRms = Math.min(1.2, smoothedMicRms * 5.0);

      if (freq >= 85 && freq <= MAX_FREQ && clarity > 0.54) {
        smoothedMicFreq = smoothedMicFreq * 0.72 + freq * 0.28;
        applyFrequency(smoothedMicFreq, false);
      }
    }

    // 2. Demo Harmonic Sweep progression
    if (state.source === "demo" && state.sweepActive) {
      const rate = reducedMotionQuery.matches ? 28 : 68;
      state.sweepFreq += state.sweepDir * rate * dt;
      if (state.sweepFreq >= 1320) {
        state.sweepFreq = 1320;
        state.sweepDir = -1;
      } else if (state.sweepFreq <= 220) {
        state.sweepFreq = 220;
        state.sweepDir = 1;
      }
      applyFrequency(state.sweepFreq, false);
    }

    // 3. Step sand physics & update audio/UI
    stepSandPhysics();
    renderPlateFrame();
    renderScope(dt);
    updateSynthAudio();

    uiTickCounter++;
    if (uiTickCounter % 4 === 0 && (state.sweepActive || state.source === "mic")) {
      syncUI();
    }

    requestAnimationFrame(tick);
  }

  // =========================================================================
  // Bootstrap
  // =========================================================================
  function init() {
    loadSettings();
    loadSavedPresets();
    loadFromUrlHash();
    resizePlateCanvas();
    scatterAllGrains();
    bindEvents();
    renderSavedPresets();
    syncUI();
    requestAnimationFrame(tick);
  }

  init();
})();
