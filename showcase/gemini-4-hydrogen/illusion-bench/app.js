(() => {
  'use strict';

  const STORAGE_KEY = 'gemini-4-hydrogen:illusion-bench:profile-v1';

  const EXPERIMENTS = [
    {
      id: 'muller-lyer',
      num: '01',
      shortName: 'Müller-Lyer',
      title: 'Müller-Lyer Length Bias',
      prompt: 'Adjust the lower inward-winged segment until it looks identical in length to the upper outward-winged segment.',
      sliderLabel: 'Lower Segment Length',
      mechanism: 'Misapplied depth-constancy scaling interprets outward fins as receding corners and inward fins as protruding edges.',
      min: -35,
      max: 35,
      step: 0.5,
      unit: '%',
      dragAxis: 'x',
      sampleBias: 15.5,
      defaults: { wingAngle: 38, jitter: true }
    },
    {
      id: 'ebbinghaus',
      num: '02',
      shortName: 'Ebbinghaus',
      title: 'Ebbinghaus Size Contrast',
      prompt: 'Adjust the right vermilion disc (surrounded by large rings) until it matches the left disc in diameter.',
      sliderLabel: 'Right Disc Diameter',
      mechanism: 'Relative size contrast compresses or expands the apparent diameter of a target against neighboring contour scales.',
      min: -35,
      max: 35,
      step: 0.5,
      unit: '%',
      dragAxis: 'x',
      sampleBias: 13.0,
      defaults: { inducerStyle: 'solid' }
    },
    {
      id: 'luminance',
      num: '03',
      shortName: 'Luminance',
      title: 'Simultaneous Luminance Contrast',
      prompt: 'Adjust the right gray patch (on bright plaster) until its brightness matches the left patch (on dark ink).',
      sliderLabel: 'Right Patch Lightness',
      mechanism: 'Lateral inhibition in retinal ganglion cells amplifies luminance differences across high-contrast boundaries.',
      min: -30,
      max: 30,
      step: 0.5,
      unit: '%',
      dragAxis: 'x',
      sampleBias: 12.5,
      defaults: { refGray: 50, shape: 'square' }
    },
    {
      id: 'cafe-wall',
      num: '04',
      shortName: 'Café Wall',
      title: 'Café Wall Mortar Tilt',
      prompt: 'Compensate the alternating row tilt until the horizontal mortar lines appear strictly parallel.',
      sliderLabel: 'Counter-Tilt Compensation',
      mechanism: 'Irradiation and asymmetric luminance border integration along mid-gray mortar induce local illusory tilt wedges.',
      min: -3.5,
      max: 3.5,
      step: 0.05,
      unit: '°',
      dragAxis: 'x',
      sampleBias: 14.0,
      defaults: { mortarTone: 'gray', stagger: 'peak', showRuler: false }
    },
    {
      id: 'ponzo',
      num: '05',
      shortName: 'Ponzo',
      title: 'Ponzo Perspective Tunnel',
      prompt: 'Adjust the upper horizontal bar inside the converging rails until it matches the lower bar in width.',
      sliderLabel: 'Upper Bar Width',
      mechanism: 'Linear perspective cues trigger constancy scaling, causing objects nearer the vanishing point to appear wider.',
      min: -40,
      max: 40,
      step: 0.5,
      unit: '%',
      dragAxis: 'x',
      sampleBias: -17.5,
      defaults: { convergence: 'steep', sleepers: true }
    },
    {
      id: 't-bisection',
      num: '06',
      shortName: 'T-Bisection',
      title: 'Vertical-Horizontal T-Bisection',
      prompt: 'Adjust the vertical stem rising from the midpoint until its length matches the horizontal crossbar.',
      sliderLabel: 'Vertical Stem Length',
      mechanism: 'Bisection and anisotropic visual-field elongation cause vertical lines bisecting horizontals to be overestimated.',
      min: -35,
      max: 35,
      step: 0.5,
      unit: '%',
      dragAxis: 'y',
      sampleBias: -13.5,
      defaults: { orientation: 'inverted-t', serifs: false }
    }
  ];

  const COLORS = {
    plaster: '#eceae4',
    plasterLight: '#f9f8f4',
    ink: '#181818',
    inkMuted: '#68655e',
    vermilion: '#d63329',
    cobalt: '#1d56b8',
    cadmium: '#e8b824',
    mortarGray: '#85837d',
    mortarLight: '#d2cfc6'
  };

  function createEmptyProfile() {
    const profile = {};
    for (const exp of EXPERIMENTS) {
      profile[exp.id] = {
        trials: [],
        settings: { ...exp.defaults }
      };
    }
    return profile;
  }

  function loadProfile() {
    const base = createEmptyProfile();
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return base;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return base;
      for (const exp of EXPERIMENTS) {
        const saved = parsed[exp.id];
        if (saved && typeof saved === 'object') {
          if (Array.isArray(saved.trials)) {
            base[exp.id].trials = saved.trials.filter(
              (t) => t && typeof t.biasPct === 'number' && Number.isFinite(t.biasPct)
            );
          }
          if (saved.settings && typeof saved.settings === 'object') {
            base[exp.id].settings = { ...exp.defaults, ...saved.settings };
          }
        }
      }
    } catch (_) {
      // Ignore malformed storage and fall back to fresh profile.
    }
    return base;
  }

  function saveProfile(profile) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
    } catch (_) {
      // Storage quota or privacy mode; keep working in memory.
    }
  }

  function pickInitialValue(exp) {
    // Pick a non-zero starting offset outside the typical perceptual match zone so every trial needs real calibration.
    const span = exp.max - exp.min;
    const sign = Math.random() < 0.5 ? -1 : 1;
    const minOff = span * 0.12;
    const maxOff = span * 0.34;
    const raw = sign * (minOff + Math.random() * (maxOff - minOff));
    return snapToStep(clamp(raw, exp.min, exp.max), exp.step);
  }

  function clamp(v, min, max) {
    return Math.min(max, Math.max(min, v));
  }

  function snapToStep(v, step) {
    const inv = 1 / step;
    return Math.round(v * inv) / inv;
  }

  function formatSigned(val, decimals = 1, suffix = '%') {
    const rounded = Number(val.toFixed(decimals));
    const sign = rounded > 0 ? '+' : '';
    return `${sign}${rounded.toFixed(decimals)}${suffix}`;
  }

  function getExpStats(expId) {
    const trials = state.profile[expId].trials;
    if (!trials.length) return null;
    const n = trials.length;
    const meanSigned = trials.reduce((acc, t) => acc + t.biasPct, 0) / n;
    const meanAbs = trials.reduce((acc, t) => acc + Math.abs(t.biasPct), 0) / n;
    return { n, meanSigned, meanAbs, latest: trials[n - 1] };
  }

  const state = {
    currentIdx: 0,
    val: 0,
    jitterX: 0,
    revealed: false,
    peekTruth: false,
    labDrawerOpen: false,
    mobileProfileOpen: false,
    profile: loadProfile(),
    canvasW: 640,
    canvasH: 400,
    dpr: window.devicePixelRatio || 1,
    dragging: false,
    dragStartX: 0,
    dragStartY: 0,
    dragStartVal: 0
  };

  // DOM Elements
  const el = {
    topbarStepBadge: document.getElementById('topbar-step-badge'),
    mobileProfileToggle: document.getElementById('mobile-profile-toggle'),
    mobileProfileCount: document.getElementById('mobile-profile-count'),
    stepperList: document.getElementById('stepper-list'),
    expCode: document.getElementById('exp-code'),
    expTitle: document.getElementById('exp-title'),
    expPrompt: document.getElementById('exp-prompt'),
    canvas: document.getElementById('stimulus-canvas'),
    trialBadge: document.getElementById('trial-badge'),
    canvasHint: document.getElementById('canvas-hint'),
    revealBanner: document.getElementById('reveal-banner'),
    revealBias: document.getElementById('reveal-bias'),
    revealDelta: document.getElementById('reveal-delta'),
    revealMean: document.getElementById('reveal-mean'),
    revealMechanism: document.getElementById('reveal-mechanism'),
    sliderLabel: document.getElementById('slider-label'),
    liveReadout: document.getElementById('live-readout'),
    slider: document.getElementById('calibration-slider'),
    nudgeDown: document.getElementById('nudge-down'),
    nudgeUp: document.getElementById('nudge-up'),
    lockRevealBtn: document.getElementById('lock-reveal-btn'),
    newTrialBtn: document.getElementById('new-trial-btn'),
    nextExpBtn: document.getElementById('next-exp-btn'),
    labOptionsToggle: document.getElementById('lab-options-toggle'),
    labOptionsDrawer: document.getElementById('lab-options-drawer'),
    quickExpTools: document.getElementById('quick-exp-tools'),
    expSpecificControls: document.getElementById('exp-specific-controls'),
    trialLogCount: document.getElementById('trial-log-count'),
    trialLogList: document.getElementById('trial-log-list'),
    profilePanel: document.getElementById('profile-panel'),
    profileProgress: document.getElementById('profile-progress'),
    kpiMean: document.getElementById('kpi-mean'),
    kpiStrongest: document.getElementById('kpi-strongest'),
    kpiSharpest: document.getElementById('kpi-sharpest'),
    radarSvg: document.getElementById('radar-svg'),
    profileScoreList: document.getElementById('profile-score-list'),
    downloadSvgBtn: document.getElementById('download-svg-btn'),
    demoBaselineBtn: document.getElementById('demo-baseline-btn'),
    resetProfileBtn: document.getElementById('reset-profile-btn')
  };

  const ctx = el.canvas.getContext('2d');

  function currentExp() {
    return EXPERIMENTS[state.currentIdx];
  }

  function currentSettings() {
    return state.profile[currentExp().id].settings;
  }

  function startTrial(randomizeVal = true) {
    const exp = currentExp();
    state.revealed = false;
    state.peekTruth = false;
    if (randomizeVal) {
      state.val = pickInitialValue(exp);
    }
    state.jitterX = (Math.random() - 0.5) * 34;
    syncAllUI();
    drawStimulus();
  }

  function selectExperiment(index) {
    state.currentIdx = clamp(index, 0, EXPERIMENTS.length - 1);
    startTrial(true);
  }

  function computeMeasurement(exp, val) {
    const s = getScale();
    if (exp.id === 'muller-lyer') {
      const refPx = Math.round(210 * s);
      const adjPx = Math.round(refPx * (1 + val / 100));
      return {
        biasPct: Number(val.toFixed(1)),
        deltaText: `${adjPx - refPx >= 0 ? '+' : ''}${adjPx - refPx} px (${adjPx} vs ${refPx})`
      };
    }
    if (exp.id === 'ebbinghaus') {
      const refDiam = Math.round(56 * s);
      const adjDiam = Math.round(refDiam * (1 + val / 100));
      return {
        biasPct: Number(val.toFixed(1)),
        deltaText: `${adjDiam - refDiam >= 0 ? '+' : ''}${adjDiam - refDiam} px ⌀ (${adjDiam} vs ${refDiam})`
      };
    }
    if (exp.id === 'luminance') {
      const refGray = currentSettings().refGray || 50;
      const adjGray = refGray + val;
      return {
        biasPct: Number(val.toFixed(1)),
        deltaText: `${adjGray.toFixed(1)}% vs ${refGray}% L*`
      };
    }
    if (exp.id === 'cafe-wall') {
      // Normalize 1.0° counter-tilt = 10.0% susceptibility index for unified cross-illusion radar scaling.
      const biasPct = Number((val * 10).toFixed(1));
      return {
        biasPct,
        deltaText: `${val >= 0 ? '+' : ''}${val.toFixed(2)}° mortar skew`
      };
    }
    if (exp.id === 'ponzo') {
      const refPx = Math.round(150 * s);
      const adjPx = Math.round(refPx * (1 + val / 100));
      return {
        biasPct: Number(val.toFixed(1)),
        deltaText: `${adjPx - refPx >= 0 ? '+' : ''}${adjPx - refPx} px (${adjPx} vs ${refPx})`
      };
    }
    // t-bisection
    const refPx = Math.round(210 * s);
    const adjPx = Math.round(refPx * (1 + val / 100));
    return {
      biasPct: Number(val.toFixed(1)),
      deltaText: `${adjPx - refPx >= 0 ? '+' : ''}${adjPx - refPx} px (${adjPx} vs ${refPx})`
    };
  }

  function lockAndReveal() {
    if (state.revealed) return;
    const exp = currentExp();
    const { biasPct, deltaText } = computeMeasurement(exp, state.val);
    state.revealed = true;
    state.peekTruth = true;

    const record = {
      id: Date.now(),
      biasPct,
      deltaText,
      rawVal: state.val,
      timestamp: new Date().toISOString()
    };

    state.profile[exp.id].trials.push(record);
    saveProfile(state.profile);
    syncAllUI();
    drawStimulus();
  }

  function getScale() {
    return Math.min(state.canvasW / 700, state.canvasH / 430);
  }

  function resizeCanvas() {
    const frame = el.canvas.parentElement;
    if (!frame) return;
    const rect = frame.getBoundingClientRect();
    if (rect.width < 10 || rect.height < 10) return;
    state.dpr = window.devicePixelRatio || 1;
    state.canvasW = rect.width;
    state.canvasH = rect.height;
    el.canvas.width = Math.round(rect.width * state.dpr);
    el.canvas.height = Math.round(rect.height * state.dpr);
    drawStimulus();
  }

  // Drawing Helpers
  function drawCrispLine(x1, y1, x2, y2, color, width) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = 'butt';
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  function drawTag(text, x, y, bg = COLORS.plaster, fg = COLORS.ink) {
    ctx.save();
    ctx.font = '700 11px ui-monospace, Menlo, Consolas, monospace';
    const padX = 5;
    const w = ctx.measureText(text).width + padX * 2;
    const h = 18;
    ctx.fillStyle = bg;
    ctx.fillRect(x - w / 2, y - h / 2, w, h);
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x - w / 2, y - h / 2, w, h);
    ctx.fillStyle = fg;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x, y + 0.5);
    ctx.restore();
  }

  function drawDimensionBracket(x1, x2, y, label, color, tickDir = -1) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.8;
    const tick = 8 * tickDir;
    ctx.beginPath();
    ctx.moveTo(x1, y);
    ctx.lineTo(x1, y + tick);
    ctx.moveTo(x2, y);
    ctx.lineTo(x2, y + tick);
    ctx.moveTo(x1, y + tick);
    ctx.lineTo(x2, y + tick);
    ctx.stroke();
    drawTag(label, (x1 + x2) / 2, y + tick * 2.1, color, '#ffffff');
    ctx.restore();
  }

  function drawMullerLyer(w, h, s) {
    const settings = currentSettings();
    const angleRad = ((settings.wingAngle || 38) * Math.PI) / 180;
    const jitter = settings.jitter ? state.jitterX * s : 0;

    const refLen = 210 * s;
    const adjLen = refLen * (1 + state.val / 100);
    const fin = 34 * s;
    const dx = Math.cos(angleRad) * fin;
    const dy = Math.sin(angleRad) * fin;

    const y1 = h * 0.35;
    const y2 = h * 0.67;
    const cx1 = w * 0.5 + jitter;
    const cx2 = w * 0.5 - jitter;

    const x1L = cx1 - refLen / 2;
    const x1R = cx1 + refLen / 2;
    const x2L = cx2 - adjLen / 2;
    const x2R = cx2 + adjLen / 2;

    const hideWings = state.revealed && state.peekTruth === false;
    const wingAlpha = state.revealed ? (hideWings ? 0.08 : 0.25) : 1;

    // Wings
    ctx.save();
    ctx.globalAlpha = wingAlpha;
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = Math.max(2, 3 * s);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Top: outward-flaring (<--->)
    ctx.beginPath();
    ctx.moveTo(x1L - dx, y1 - dy);
    ctx.lineTo(x1L, y1);
    ctx.lineTo(x1L - dx, y1 + dy);
    ctx.moveTo(x1R + dx, y1 - dy);
    ctx.lineTo(x1R, y1);
    ctx.lineTo(x1R + dx, y1 + dy);
    ctx.stroke();

    // Bottom: inward-folding (>---<)
    ctx.beginPath();
    ctx.moveTo(x2L + dx, y2 - dy);
    ctx.lineTo(x2L, y2);
    ctx.lineTo(x2L + dx, y2 + dy);
    ctx.moveTo(x2R - dx, y2 - dy);
    ctx.lineTo(x2R, y2);
    ctx.lineTo(x2R - dx, y2 + dy);
    ctx.stroke();
    ctx.restore();

    // Shafts
    const shaftW = Math.max(2.5, 3.6 * s);
    drawCrispLine(x1L, y1, x1R, y1, COLORS.ink, shaftW);
    drawCrispLine(x2L, y2, x2R, y2, COLORS.vermilion, shaftW);

    drawTag('REF A', Math.max(38, x1L - fin - 26 * s), y1);
    drawTag('ADJ B', Math.max(38, x2L - 32 * s), y2, COLORS.vermilion, '#ffffff');

    if (state.revealed) {
      // Draw exact reference projection centered on B so overhang is unmistakable
      const refOnBL = cx2 - refLen / 2;
      const refOnBR = cx2 + refLen / 2;
      ctx.save();
      ctx.setLineDash([5, 4]);
      ctx.strokeStyle = COLORS.cobalt;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(refOnBL, y2 - 38 * s);
      ctx.lineTo(refOnBL, y2 + 24 * s);
      ctx.moveTo(refOnBR, y2 - 38 * s);
      ctx.lineTo(refOnBR, y2 + 24 * s);
      ctx.stroke();
      ctx.restore();

      drawDimensionBracket(x1L, x1R, y1 - 14 * s, `${Math.round(refLen)} px`, COLORS.cobalt, -1);
      drawDimensionBracket(x2L, x2R, y2 + 16 * s, `${Math.round(adjLen)} px`, COLORS.vermilion, 1);
    }
  }

  function drawEbbinghaus(w, h, s) {
    const settings = currentSettings();
    const isOutline = settings.inducerStyle === 'outline';
    const cy = h * 0.52;
    const cx1 = w * 0.28;
    const cx2 = w * 0.72;

    const rRef = 26 * s;
    const rAdj = rRef * (1 + state.val / 100);

    const hideInducers = state.revealed && state.peekTruth === false;
    const inducerAlpha = state.revealed ? (hideInducers ? 0.06 : 0.16) : 1;

    ctx.save();
    ctx.globalAlpha = inducerAlpha;

    // Small inducers around left reference (8 circles)
    const nSmall = 8;
    const dSmall = 50 * s;
    const rSmall = 10.5 * s;
    for (let i = 0; i < nSmall; i++) {
      const a = (i / nSmall) * Math.PI * 2;
      const ix = cx1 + Math.cos(a) * dSmall;
      const iy = cy + Math.sin(a) * dSmall;
      ctx.beginPath();
      ctx.arc(ix, iy, rSmall, 0, Math.PI * 2);
      if (isOutline) {
        ctx.strokeStyle = COLORS.ink;
        ctx.lineWidth = Math.max(1.8, 2.4 * s);
        ctx.stroke();
      } else {
        ctx.fillStyle = COLORS.ink;
        ctx.fill();
      }
    }

    // Large inducers around right adjustable (6 circles)
    const nLarge = 6;
    const dLarge = 98 * s;
    const rLarge = 47 * s;
    for (let i = 0; i < nLarge; i++) {
      const a = (i / nLarge) * Math.PI * 2 + Math.PI / 6;
      const ix = cx2 + Math.cos(a) * dLarge;
      const iy = cy + Math.sin(a) * dLarge;
      ctx.beginPath();
      ctx.arc(ix, iy, rLarge, 0, Math.PI * 2);
      if (isOutline) {
        ctx.strokeStyle = COLORS.ink;
        ctx.lineWidth = Math.max(1.8, 2.6 * s);
        ctx.stroke();
      } else {
        ctx.fillStyle = COLORS.ink;
        ctx.fill();
      }
    }
    ctx.restore();

    // Central vermilion target discs
    ctx.fillStyle = COLORS.vermilion;
    ctx.beginPath();
    ctx.arc(cx1, cy, rRef, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.arc(cx2, cy, rAdj, 0, Math.PI * 2);
    ctx.fill();

    drawTag('REF A', cx1, h - 22 * s);
    drawTag('ADJ B', cx2, h - 22 * s, COLORS.vermilion, '#ffffff');

    if (state.revealed) {
      // Caliper tangent lines + true reference ring overlaid on adjustable disc
      ctx.save();
      ctx.strokeStyle = COLORS.cobalt;
      ctx.lineWidth = 1.8;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(cx1, cy - rRef);
      ctx.lineTo(cx2 + rRef + 26 * s, cy - rRef);
      ctx.moveTo(cx1, cy + rRef);
      ctx.lineTo(cx2 + rRef + 26 * s, cy + rRef);
      ctx.stroke();

      ctx.setLineDash([]);
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(cx2, cy, rRef, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      drawTag(`⌀ ${Math.round(rRef * 2)} px`, cx1, 46 * s, COLORS.cobalt, '#ffffff');
      drawTag(`⌀ ${Math.round(rAdj * 2)} px`, cx2, 46 * s, COLORS.vermilion, '#ffffff');
    }
  }

  function drawLuminance(w, h, s) {
    const settings = currentSettings();
    const refGray = settings.refGray || 50;
    const adjGray = clamp(refGray + state.val, 5, 95);
    const isCircle = settings.shape === 'circle';

    const refRgb = Math.round((refGray / 100) * 255);
    const adjRgb = Math.round((adjGray / 100) * 255);

    const pad = 22 * s;
    const topY = 44 * s;
    const panelH = h - topY - 34 * s;
    const halfW = (w - pad * 2) / 2;

    // Left dark surround
    ctx.fillStyle = '#141414';
    ctx.fillRect(pad, topY, halfW, panelH);

    // Right bright surround
    ctx.fillStyle = '#fcfbf8';
    ctx.fillRect(pad + halfW, topY, halfW, panelH);
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 2;
    ctx.strokeRect(pad, topY, halfW * 2, panelH);

    const patchSize = Math.min(halfW * 0.44, panelH * 0.44);
    const cx1 = pad + halfW / 2;
    const cx2 = pad + halfW * 1.5;
    const cy = topY + panelH / 2;

    const drawPatch = (cx, rgbVal) => {
      ctx.fillStyle = `rgb(${rgbVal},${rgbVal},${rgbVal})`;
      if (isCircle) {
        ctx.beginPath();
        ctx.arc(cx, cy, patchSize / 2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillRect(cx - patchSize / 2, cy - patchSize / 2, patchSize, patchSize);
      }
    };

    drawPatch(cx1, refRgb);
    drawPatch(cx2, adjRgb);

    drawTag('REF A', cx1, h - 18 * s);
    drawTag('ADJ B', cx2, h - 18 * s, COLORS.vermilion, '#ffffff');

    if (state.revealed && state.peekTruth !== false) {
      // Neutral gray bridge at exact Reference luminance connecting both patches
      const bridgeH = patchSize * 0.42;
      ctx.fillStyle = `rgb(${refRgb},${refRgb},${refRgb})`;
      ctx.fillRect(cx1, cy - bridgeH / 2, cx2 - cx1, bridgeH);
      ctx.strokeStyle = COLORS.cobalt;
      ctx.lineWidth = 2;
      ctx.strokeRect(cx1, cy - bridgeH / 2, cx2 - cx1, bridgeH);

      drawTag(`L* ${refGray.toFixed(1)}%`, cx1, topY + 20 * s, COLORS.cobalt, '#ffffff');
      drawTag(`L* ${adjGray.toFixed(1)}%`, cx2, topY + 20 * s, COLORS.vermilion, '#ffffff');
    }
  }

  function drawCafeWall(w, h, s) {
    const settings = currentSettings();
    const rows = 7;
    const bh = 36 * s;
    const bw = 62 * s;
    const mortarW = Math.max(1.8, 2.6 * s);

    const wallW = Math.min(w - 44 * s, bw * 8.2);
    const wallH = rows * bh;
    const x0 = (w - wallW) / 2;
    const y0 = (h - wallH) / 2 + 8 * s;
    const cx = w / 2;

    let mortarColor = COLORS.mortarGray;
    if (settings.mortarTone === 'light') mortarColor = COLORS.mortarLight;
    if (settings.mortarTone === 'ink') mortarColor = COLORS.ink;

    const staggerSet =
      settings.stagger === 'half'
        ? [0, 0.5, 0, 0.5, 0, 0.5, 0]
        : settings.stagger === 'aligned'
          ? [0, 0, 0, 0, 0, 0, 0]
          : [0, 0.24, 0.48, 0.24, 0, 0.24, 0.48];

    // Slope multipliers counter the local wedge direction of [0, 0.24, 0.48, 0.24, 0, 0.24, 0.48]
    const boundaryMul = [0, -1, -1, 1, 1, -1, -1, 0];
    const slopeTan = Math.tan((state.val * Math.PI) / 180);

    const yAt = (bIdx, x) => y0 + bIdx * bh + boundaryMul[bIdx] * slopeTan * (x - cx);

    // Fill mortar base
    ctx.fillStyle = mortarColor;
    ctx.fillRect(x0, y0, wallW, wallH);

    // Draw each row clipped to its trapezoidal strip so mortar thickness stays uniform
    for (let r = 0; r < rows; r++) {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(x0, yAt(r, x0) + mortarW * 0.5);
      ctx.lineTo(x0 + wallW, yAt(r, x0 + wallW) + mortarW * 0.5);
      ctx.lineTo(x0 + wallW, yAt(r + 1, x0 + wallW) - mortarW * 0.5);
      ctx.lineTo(x0, yAt(r + 1, x0) - mortarW * 0.5);
      ctx.closePath();
      ctx.clip();

      const offsetPx = staggerSet[r] * bw;
      const startCol = -2;
      const endCol = Math.ceil(wallW / bw) + 2;
      for (let c = startCol; c < endCol; c++) {
        const bx = x0 + c * bw + offsetPx;
        const isBlack = ((c % 2) + 2) % 2 === 0;
        ctx.fillStyle = isBlack ? COLORS.ink : '#f7f5ef';
        ctx.fillRect(bx, y0 - 40, bw + 0.5, wallH + 80);
      }
      ctx.restore();
    }

    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 2;
    ctx.strokeRect(x0, y0, wallW, wallH);

    // Optional Straight-Edge Ruler (or revealed truth)
    if (settings.showRuler || state.revealed) {
      ctx.save();
      for (let b = 1; b < rows; b++) {
        const trueY = y0 + b * bh;
        ctx.strokeStyle = state.revealed ? COLORS.vermilion : COLORS.cobalt;
        ctx.lineWidth = 1.8;
        ctx.setLineDash([7, 4]);
        ctx.beginPath();
        ctx.moveTo(x0 - 14 * s, trueY);
        ctx.lineTo(x0 + wallW + 14 * s, trueY);
        ctx.stroke();
      }
      ctx.restore();
      drawTag(
        state.revealed ? `0.00° TRUE LEVEL (SKEW: ${formatSigned(state.val, 2, '°')})` : '0.00° STRAIGHT-EDGE GUIDE',
        cx,
        y0 - 16 * s,
        state.revealed ? COLORS.vermilion : COLORS.cobalt,
        '#ffffff'
      );
    }
  }

  function drawPonzo(w, h, s) {
    const settings = currentSettings();
    const cx = w * 0.5;
    const yTop = h * 0.14;
    const yBot = h * 0.88;
    const hwTop = settings.convergence === 'moderate' ? 88 * s : 52 * s;
    const hwBot = 250 * s;

    // Perspective sleepers
    if (settings.sleepers) {
      ctx.save();
      ctx.strokeStyle = '#c9c5ba';
      ctx.lineWidth = Math.max(1.5, 2 * s);
      const count = 8;
      for (let i = 0; i <= count; i++) {
        const t = Math.pow(i / count, 1.45);
        const y = yTop + t * (yBot - yTop);
        const hw = hwTop + t * (hwBot - hwTop);
        ctx.beginPath();
        ctx.moveTo(cx - hw, y);
        ctx.lineTo(cx + hw, y);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Converging rails
    const railW = Math.max(2.5, 3.6 * s);
    drawCrispLine(cx - hwBot, yBot, cx - hwTop, yTop, COLORS.ink, railW);
    drawCrispLine(cx + hwBot, yBot, cx + hwTop, yTop, COLORS.ink, railW);

    const wRef = 150 * s;
    const wAdj = wRef * (1 + state.val / 100);
    const yRef = h * 0.72;
    const yAdj = h * 0.30;
    const barThick = Math.max(6, 8.5 * s);

    // Lower reference bar
    drawCrispLine(cx - wRef / 2, yRef, cx + wRef / 2, yRef, COLORS.cobalt, barThick);
    // Upper adjustable bar
    drawCrispLine(cx - wAdj / 2, yAdj, cx + wAdj / 2, yAdj, COLORS.vermilion, barThick);

    drawTag('ADJ B', cx + wAdj / 2 + 34 * s, yAdj, COLORS.vermilion, '#ffffff');
    drawTag('REF A', cx + wRef / 2 + 34 * s, yRef, COLORS.cobalt, '#ffffff');

    if (state.revealed && state.peekTruth !== false) {
      ctx.save();
      ctx.strokeStyle = COLORS.cobalt;
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(cx - wRef / 2, yRef);
      ctx.lineTo(cx - wRef / 2, yAdj - 20 * s);
      ctx.moveTo(cx + wRef / 2, yRef);
      ctx.lineTo(cx + wRef / 2, yAdj - 20 * s);
      ctx.stroke();
      ctx.restore();

      drawTag(`${Math.round(wAdj)} px`, cx, yAdj - 20 * s, COLORS.vermilion, '#ffffff');
      drawTag(`${Math.round(wRef)} px`, cx, yRef + 22 * s, COLORS.cobalt, '#ffffff');
    }
  }

  function drawTBisection(w, h, s) {
    const settings = currentSettings();
    const lRef = 210 * s;
    const lAdj = lRef * (1 + state.val / 100);
    const strokeW = Math.max(3, 4.5 * s);
    const rotated = settings.orientation === 'rotated-l';

    if (!rotated) {
      const cx = w * 0.5;
      const baseY = h * 0.78;
      const xL = cx - lRef / 2;
      const xR = cx + lRef / 2;
      const topY = baseY - lAdj;

      // Horizontal reference bar
      drawCrispLine(xL, baseY, xR, baseY, COLORS.ink, strokeW);
      // Vertical adjustable stem
      drawCrispLine(cx, baseY, cx, topY, COLORS.vermilion, strokeW);

      if (settings.serifs) {
        const sr = 7 * s;
        drawCrispLine(xL, baseY - sr, xL, baseY + sr, COLORS.ink, 2);
        drawCrispLine(xR, baseY - sr, xR, baseY + sr, COLORS.ink, 2);
        drawCrispLine(cx - sr, topY, cx + sr, topY, COLORS.vermilion, 2);
      }

      // Junction dot
      ctx.fillStyle = COLORS.cadmium;
      ctx.beginPath();
      ctx.arc(cx, baseY, 4.5 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      drawTag('REF A', xR + 34 * s, baseY);
      drawTag('ADJ B', cx + 38 * s, topY, COLORS.vermilion, '#ffffff');

      if (state.revealed && state.peekTruth !== false) {
        const trueTopY = baseY - lRef;
        ctx.save();
        ctx.strokeStyle = COLORS.cobalt;
        ctx.lineWidth = 1.8;
        ctx.setLineDash([5, 4]);
        ctx.strokeRect(xL, trueTopY, lRef, lRef);
        ctx.restore();
        drawTag(`1:1 = ${Math.round(lRef)} px`, xL + 46 * s, trueTopY - 14 * s, COLORS.cobalt, '#ffffff');
        drawTag(`${Math.round(lAdj)} px`, cx - 44 * s, topY, COLORS.vermilion, '#ffffff');
      }
    } else {
      // Rotated 90° (├): vertical reference bar bisected by horizontal adjustable stem
      const baseX = w * 0.34;
      const cy = h * 0.52;
      const yT = cy - lRef / 2;
      const yB = cy + lRef / 2;
      const rightX = baseX + lAdj;

      drawCrispLine(baseX, yT, baseX, yB, COLORS.ink, strokeW);
      drawCrispLine(baseX, cy, rightX, cy, COLORS.vermilion, strokeW);

      ctx.fillStyle = COLORS.cadmium;
      ctx.beginPath();
      ctx.arc(baseX, cy, 4.5 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      drawTag('REF A', baseX, yB + 22 * s);
      drawTag('ADJ B', rightX + 34 * s, cy, COLORS.vermilion, '#ffffff');

      if (state.revealed && state.peekTruth !== false) {
        const trueRightX = baseX + lRef;
        ctx.save();
        ctx.strokeStyle = COLORS.cobalt;
        ctx.lineWidth = 1.8;
        ctx.setLineDash([5, 4]);
        ctx.strokeRect(baseX, yT, lRef, lRef);
        ctx.restore();
        drawTag(`1:1 = ${Math.round(lRef)} px`, trueRightX, yT - 14 * s, COLORS.cobalt, '#ffffff');
        drawTag(`${Math.round(lAdj)} px`, rightX, cy + 22 * s, COLORS.vermilion, '#ffffff');
      }
    }
  }

  function drawStimulus() {
    const w = state.canvasW;
    const h = state.canvasH;
    const s = getScale();

    ctx.save();
    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    // Subtle Bauhaus architectural drafting grid
    ctx.strokeStyle = 'rgba(24, 24, 24, 0.045)';
    ctx.lineWidth = 1;
    const gridStep = Math.max(24, Math.round(36 * s));
    for (let x = gridStep; x < w; x += gridStep) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = gridStep; y < h; y += gridStep) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    const exp = currentExp();
    if (exp.id === 'muller-lyer') drawMullerLyer(w, h, s);
    else if (exp.id === 'ebbinghaus') drawEbbinghaus(w, h, s);
    else if (exp.id === 'luminance') drawLuminance(w, h, s);
    else if (exp.id === 'cafe-wall') drawCafeWall(w, h, s);
    else if (exp.id === 'ponzo') drawPonzo(w, h, s);
    else if (exp.id === 't-bisection') drawTBisection(w, h, s);

    ctx.restore();
  }

  // UI Syncing
  function renderStepper() {
    el.stepperList.innerHTML = '';
    EXPERIMENTS.forEach((exp, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `step-tab${idx === state.currentIdx ? ' active' : ''}`;
      btn.setAttribute('role', 'tab');
      btn.setAttribute('aria-selected', String(idx === state.currentIdx));

      const left = document.createElement('span');
      left.className = 'step-tab-left';
      const num = document.createElement('span');
      num.className = 'step-num';
      num.textContent = exp.num;
      const name = document.createElement('span');
      name.className = 'step-name';
      name.textContent = exp.shortName;
      left.append(num, name);
      btn.appendChild(left);

      const stats = getExpStats(exp.id);
      if (stats) {
        const pill = document.createElement('span');
        pill.className = 'step-score-pill';
        pill.textContent = formatSigned(stats.meanSigned, 1, '%');
        btn.appendChild(pill);
      }

      btn.addEventListener('click', () => selectExperiment(idx));
      el.stepperList.appendChild(btn);
    });
  }

  function renderQuickTools() {
    const exp = currentExp();
    const settings = currentSettings();
    el.quickExpTools.innerHTML = '';

    if (exp.id === 'cafe-wall') {
      const rulerBtn = document.createElement('button');
      rulerBtn.type = 'button';
      rulerBtn.className = `tool-chip${settings.showRuler ? ' active' : ''}`;
      rulerBtn.textContent = settings.showRuler ? 'Straight-Edge Ruler: ON' : 'Straight-Edge Ruler: OFF';
      rulerBtn.addEventListener('click', () => {
        settings.showRuler = !settings.showRuler;
        saveProfile(state.profile);
        renderQuickTools();
        drawStimulus();
      });
      el.quickExpTools.appendChild(rulerBtn);
    } else if (state.revealed) {
      const toggleBtn = document.createElement('button');
      toggleBtn.type = 'button';
      toggleBtn.className = `tool-chip${state.peekTruth ? ' active' : ''}`;
      toggleBtn.textContent = state.peekTruth ? 'Overlay Guides: ON' : 'Overlay Guides: OFF';
      toggleBtn.addEventListener('click', () => {
        state.peekTruth = !state.peekTruth;
        renderQuickTools();
        drawStimulus();
      });
      el.quickExpTools.appendChild(toggleBtn);
    }
  }

  function renderSpecificControls() {
    const exp = currentExp();
    const settings = currentSettings();
    el.expSpecificControls.innerHTML = '';

    const addSelect = (label, key, options) => {
      const wrap = document.createElement('label');
      wrap.className = 'control-group';
      const span = document.createElement('span');
      span.textContent = label;
      const select = document.createElement('select');
      for (const opt of options) {
        const o = document.createElement('option');
        o.value = String(opt.value);
        o.textContent = opt.label;
        if (String(settings[key]) === String(opt.value)) o.selected = true;
        select.appendChild(o);
      }
      select.addEventListener('change', (e) => {
        const raw = e.target.value;
        settings[key] = raw === 'true' ? true : raw === 'false' ? false : Number.isFinite(Number(raw)) && raw !== '' ? Number(raw) : raw;
        saveProfile(state.profile);
        renderQuickTools();
        drawStimulus();
      });
      wrap.append(span, select);
      el.expSpecificControls.appendChild(wrap);
    };

    if (exp.id === 'muller-lyer') {
      addSelect('Fin Angle', 'wingAngle', [
        { value: 38, label: '38° Classic' },
        { value: 26, label: '26° Acute' },
        { value: 52, label: '52° Wide' }
      ]);
      addSelect('Column Offset Jitter', 'jitter', [
        { value: true, label: 'Enabled' },
        { value: false, label: 'Centered' }
      ]);
    } else if (exp.id === 'ebbinghaus') {
      addSelect('Inducer Style', 'inducerStyle', [
        { value: 'solid', label: 'Solid Ink Discs' },
        { value: 'outline', label: 'Contour Rings' }
      ]);
    } else if (exp.id === 'luminance') {
      addSelect('Reference Gray (L*)', 'refGray', [
        { value: 50, label: '50% Mid-Gray' },
        { value: 42, label: '42% Darker' },
        { value: 58, label: '58% Lighter' }
      ]);
      addSelect('Target Shape', 'shape', [
        { value: 'square', label: 'Square Patch' },
        { value: 'circle', label: 'Circular Disc' }
      ]);
    } else if (exp.id === 'cafe-wall') {
      addSelect('Mortar Tone', 'mortarTone', [
        { value: 'gray', label: 'Classic Mid-Gray' },
        { value: 'light', label: 'Soft Plaster' },
        { value: 'ink', label: 'Pure Ink (Nulls Illusion)' }
      ]);
      addSelect('Brick Stagger', 'stagger', [
        { value: 'peak', label: 'Peak Zigzag (0.24)' },
        { value: 'half', label: 'Symmetric Half (0.50)' },
        { value: 'aligned', label: 'Aligned Columns (0.00)' }
      ]);
    } else if (exp.id === 'ponzo') {
      addSelect('Rail Convergence', 'convergence', [
        { value: 'steep', label: 'Steep Corridor' },
        { value: 'moderate', label: 'Moderate Corridor' }
      ]);
      addSelect('Perspective Sleepers', 'sleepers', [
        { value: true, label: 'Visible' },
        { value: false, label: 'Hidden' }
      ]);
    } else if (exp.id === 't-bisection') {
      addSelect('Figure Orientation', 'orientation', [
        { value: 'inverted-t', label: 'Inverted T (┴)' },
        { value: 'rotated-l', label: 'Rotated T (├)' }
      ]);
      addSelect('End Serifs', 'serifs', [
        { value: false, label: 'Flush Caps' },
        { value: true, label: 'Cross Ticks' }
      ]);
    }
  }

  function renderTrialLog() {
    const exp = currentExp();
    const trials = state.profile[exp.id].trials;
    el.trialLogCount.textContent = String(trials.length);
    el.trialLogList.innerHTML = '';

    if (!trials.length) {
      const li = document.createElement('li');
      li.className = 'trial-log-item';
      li.textContent = 'No locked trials yet.';
      el.trialLogList.appendChild(li);
      return;
    }

    trials.slice().reverse().forEach((t, idx) => {
      const li = document.createElement('li');
      li.className = 'trial-log-item';
      const num = trials.length - idx;
      const left = document.createElement('span');
      left.textContent = `Trial #${num} · ${t.deltaText}`;
      const right = document.createElement('strong');
      right.textContent = formatSigned(t.biasPct, 1, '%');
      li.append(left, right);
      el.trialLogList.appendChild(li);
    });
  }

  function renderRadarChart(scoresMap) {
    const svg = el.radarSvg;
    svg.innerHTML = '';
    const ns = 'http://www.w3.org/2000/svg';
    const cx = 140;
    const cy = 115;
    const maxR = 76;
    const maxScale = 30;

    const createSvgEl = (tag, attrs) => {
      const node = document.createElementNS(ns, tag);
      for (const [k, v] of Object.entries(attrs)) {
        node.setAttribute(k, String(v));
      }
      return node;
    };

    // Concentric hexagons (10%, 20%, 30%)
    [10, 20, 30].forEach((level) => {
      const r = (level / maxScale) * maxR;
      const pts = EXPERIMENTS.map((_, i) => {
        const a = -Math.PI / 2 + (i / 6) * Math.PI * 2;
        return `${(cx + Math.cos(a) * r).toFixed(1)},${(cy + Math.sin(a) * r).toFixed(1)}`;
      }).join(' ');
      svg.appendChild(
        createSvgEl('polygon', {
          points: pts,
          fill: 'none',
          stroke: level === 30 ? '#181818' : '#b8b4a8',
          'stroke-width': level === 30 ? '1.5' : '1'
        })
      );
    });

    // Axes & Labels
    const dataPoints = [];
    EXPERIMENTS.forEach((exp, i) => {
      const a = -Math.PI / 2 + (i / 6) * Math.PI * 2;
      const x2 = cx + Math.cos(a) * maxR;
      const y2 = cy + Math.sin(a) * maxR;
      svg.appendChild(
        createSvgEl('line', {
          x1: cx,
          y1: cy,
          x2: x2.toFixed(1),
          y2: y2.toFixed(1),
          stroke: '#9f9b90',
          'stroke-width': '1'
        })
      );

      const lx = cx + Math.cos(a) * (maxR + 18);
      const ly = cy + Math.sin(a) * (maxR + 14);
      const label = createSvgEl('text', {
        x: lx.toFixed(1),
        y: ly.toFixed(1),
        'text-anchor': Math.abs(Math.cos(a)) < 0.2 ? 'middle' : Math.cos(a) > 0 ? 'start' : 'end',
        'dominant-baseline': 'middle',
        'font-family': 'ui-monospace, monospace',
        'font-size': '9',
        'font-weight': '700',
        fill: '#181818'
      });
      label.textContent = `${exp.num} ${exp.shortName.slice(0, 5).toUpperCase()}`;
      svg.appendChild(label);

      const stats = scoresMap[exp.id];
      const mag = stats ? Math.min(maxScale, stats.meanAbs) : 0;
      const dr = (mag / maxScale) * maxR;
      dataPoints.push({
        x: cx + Math.cos(a) * dr,
        y: cy + Math.sin(a) * dr,
        hasData: Boolean(stats)
      });
    });

    const hasAny = dataPoints.some((p) => p.hasData);
    if (hasAny) {
      svg.appendChild(
        createSvgEl('polygon', {
          points: dataPoints.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' '),
          fill: 'rgba(214, 51, 41, 0.25)',
          stroke: '#d63329',
          'stroke-width': '2'
        })
      );
      dataPoints.forEach((p) => {
        if (!p.hasData) return;
        svg.appendChild(
          createSvgEl('circle', {
            cx: p.x.toFixed(1),
            cy: p.y.toFixed(1),
            r: '3.5',
            fill: '#1d56b8',
            stroke: '#181818',
            'stroke-width': '1.2'
          })
        );
      });
    }
  }

  function renderProfilePanel() {
    const scoresMap = {};
    const completed = [];

    EXPERIMENTS.forEach((exp) => {
      const st = getExpStats(exp.id);
      scoresMap[exp.id] = st;
      if (st) {
        completed.push({ exp, ...st });
      }
    });

    const countText = `${completed.length} / 6`;
    el.profileProgress.textContent = countText;
    el.mobileProfileCount.textContent = `${completed.length}/6`;

    if (completed.length > 0) {
      const overallMean = completed.reduce((s, c) => s + c.meanAbs, 0) / completed.length;
      const strongest = completed.reduce((a, b) => (b.meanAbs > a.meanAbs ? b : a));
      const sharpest = completed.reduce((a, b) => (b.meanAbs < a.meanAbs ? b : a));

      el.kpiMean.textContent = `${overallMean.toFixed(1)}%`;
      el.kpiStrongest.textContent = `${strongest.exp.shortName} (${strongest.meanAbs.toFixed(1)}%)`;
      el.kpiSharpest.textContent = `${sharpest.exp.shortName} (${sharpest.meanAbs.toFixed(1)}%)`;
    } else {
      el.kpiMean.textContent = '—';
      el.kpiStrongest.textContent = 'Pending';
      el.kpiSharpest.textContent = 'Pending';
    }

    renderRadarChart(scoresMap);

    el.profileScoreList.innerHTML = '';
    EXPERIMENTS.forEach((exp, idx) => {
      const st = scoresMap[exp.id];
      const item = document.createElement('button');
      item.type = 'button';
      item.className = `score-item${idx === state.currentIdx ? ' active' : ''}`;

      const left = document.createElement('div');
      const title = document.createElement('span');
      title.className = 'score-item-title';
      title.textContent = `${exp.num} · ${exp.shortName}`;
      const sub = document.createElement('span');
      sub.className = 'score-item-sub';
      sub.textContent = st ? `${st.n} trial${st.n > 1 ? 's' : ''} locked` : 'Uncalibrated';
      left.append(title, sub);

      const val = document.createElement('span');
      val.className = 'score-item-val';
      val.textContent = st ? formatSigned(st.meanSigned, 1, '%') : '—';

      item.append(left, val);
      item.addEventListener('click', () => selectExperiment(idx));
      el.profileScoreList.appendChild(item);
    });
  }

  function syncAllUI() {
    const exp = currentExp();
    const trials = state.profile[exp.id].trials;
    const stats = getExpStats(exp.id);

    el.topbarStepBadge.textContent = `${exp.num} / 06`;
    el.expCode.textContent = `EXP ${exp.num}`;
    el.expTitle.textContent = exp.title;
    el.expPrompt.textContent = exp.prompt;
    el.sliderLabel.textContent = exp.sliderLabel;

    el.slider.min = String(exp.min);
    el.slider.max = String(exp.max);
    el.slider.step = String(exp.step);
    el.slider.value = String(state.val);
    el.slider.disabled = state.revealed;
    el.nudgeDown.disabled = state.revealed;
    el.nudgeUp.disabled = state.revealed;

    const trialNum = state.revealed ? trials.length : trials.length + 1;
    el.trialBadge.textContent = `Trial ${trialNum}`;
    el.canvas.style.cursor = state.revealed
      ? 'default'
      : exp.dragAxis === 'y'
        ? 'ns-resize'
        : 'ew-resize';

    if (state.revealed) {
      const m = computeMeasurement(exp, state.val);
      el.liveReadout.textContent = `Locked · ${formatSigned(m.biasPct, 1, '%')}`;
      el.canvasHint.textContent = 'Truth revealed — click New Trial to recalibrate';
      el.revealBanner.hidden = false;
      el.revealBias.textContent = formatSigned(m.biasPct, 1, '%');
      el.revealDelta.textContent = m.deltaText;
      el.revealMean.textContent = stats ? `${formatSigned(stats.meanSigned, 1, '%')} (n=${stats.n})` : '—';
      el.revealMechanism.textContent = `Mechanism: ${exp.mechanism}`;
      el.lockRevealBtn.disabled = true;
      el.lockRevealBtn.textContent = 'Truth Revealed';
    } else {
      el.liveReadout.textContent = 'Blind Calibration Active';
      el.canvasHint.textContent = exp.dragAxis === 'y'
        ? 'Drag vertically on canvas or use slider'
        : 'Drag horizontally on canvas or use slider';
      el.revealBanner.hidden = true;
      el.lockRevealBtn.disabled = false;
      el.lockRevealBtn.textContent = 'Lock & Reveal Truth';
    }

    renderStepper();
    renderQuickTools();
    renderSpecificControls();
    renderTrialLog();
    renderProfilePanel();
  }

  function updateValue(nextVal) {
    if (state.revealed) return;
    const exp = currentExp();
    state.val = snapToStep(clamp(nextVal, exp.min, exp.max), exp.step);
    el.slider.value = String(state.val);
    drawStimulus();
  }

  // SVG Calibration Certificate Generator
  function escapeXml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function downloadCalibrationSvg() {
    const completed = [];
    const rows = EXPERIMENTS.map((exp) => {
      const st = getExpStats(exp.id);
      if (st) completed.push({ exp, ...st });
      return { exp, st };
    });

    const overallMean = completed.length
      ? `${(completed.reduce((a, c) => a + c.meanAbs, 0) / completed.length).toFixed(1)}%`
      : 'PENDING';
    const strongest = completed.length
      ? completed.reduce((a, b) => (b.meanAbs > a.meanAbs ? b : a))
      : null;
    const sharpest = completed.length
      ? completed.reduce((a, b) => (b.meanAbs < a.meanAbs ? b : a))
      : null;
    const dateStr = new Date().toISOString().slice(0, 10);

    const rowSvg = rows
      .map((row, idx) => {
        const y = 212 + idx * 58;
        const mag = row.st ? Math.min(30, row.st.meanAbs) : 0;
        const barW = Math.round((mag / 30) * 260);
        const valText = row.st ? formatSigned(row.st.meanSigned, 1, '%') : 'PENDING';
        const trialText = row.st ? `n=${row.st.n}` : '0 trials';
        return `
  <rect x="40" y="${y}" width="820" height="48" fill="#f6f4ee" stroke="#181818" stroke-width="2"/>
  <rect x="40" y="${y}" width="52" height="48" fill="${row.st ? '#181818' : '#dfdccf'}" stroke="#181818" stroke-width="2"/>
  <text x="66" y="${y + 29}" text-anchor="middle" font-family="ui-monospace, monospace" font-size="14" font-weight="800" fill="${row.st ? '#e8b824' : '#181818'}">${row.exp.num}</text>
  <text x="108" y="${y + 22}" font-family="Futura, 'Trebuchet MS', sans-serif" font-size="14" font-weight="800" fill="#181818">${escapeXml(row.exp.title.toUpperCase())}</text>
  <text x="108" y="${y + 39}" font-family="ui-monospace, monospace" font-size="11" fill="#55534d">${escapeXml(trialText)}</text>
  <rect x="460" y="${y + 15}" width="260" height="18" fill="#eceae4" stroke="#181818" stroke-width="1.5"/>
  <rect x="460" y="${y + 15}" width="${barW}" height="18" fill="${mag > 16 ? '#d63329' : '#1d56b8'}"/>
  <text x="844" y="${y + 29}" text-anchor="end" font-family="ui-monospace, monospace" font-size="15" font-weight="800" fill="#181818">${escapeXml(valText)}</text>`;
      })
      .join('\n');

    const svgContent = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="900" height="620" viewBox="0 0 900 620">
  <rect width="900" height="620" fill="#eceae4"/>
  <rect x="16" y="16" width="868" height="588" fill="none" stroke="#181818" stroke-width="3"/>
  <rect x="40" y="38" width="820" height="78" fill="#f6f4ee" stroke="#181818" stroke-width="2"/>
  <circle cx="72" cy="77" r="14" fill="#d63329" stroke="#181818" stroke-width="2"/>
  <polygon points="106,63 122,91 90,91" fill="#e8b824" stroke="#181818" stroke-width="2"/>
  <rect x="130" y="63" width="26" height="26" fill="#1d56b8" stroke="#181818" stroke-width="2"/>
  <text x="174" y="72" font-family="Futura, 'Trebuchet MS', sans-serif" font-size="22" font-weight="800" letter-spacing="2" fill="#181818">ILLUSION BENCH // CALIBRATION CARD</text>
  <text x="174" y="95" font-family="ui-monospace, monospace" font-size="12" fill="#55534d">BAUHAUS PERCEPTION LABORATORY · ISSUED ${dateStr} · CALIBRATED ${completed.length}/6</text>

  <rect x="40" y="130" width="264" height="64" fill="#e8b824" stroke="#181818" stroke-width="2"/>
  <text x="56" y="152" font-family="ui-monospace, monospace" font-size="11" font-weight="700" fill="#181818">MEAN SUSCEPTIBILITY</text>
  <text x="56" y="180" font-family="ui-monospace, monospace" font-size="22" font-weight="800" fill="#181818">${escapeXml(overallMean)}</text>

  <rect x="318" y="130" width="264" height="64" fill="#f6f4ee" stroke="#181818" stroke-width="2"/>
  <text x="334" y="152" font-family="ui-monospace, monospace" font-size="11" font-weight="700" fill="#55534d">STRONGEST ILLUSION</text>
  <text x="334" y="178" font-family="ui-monospace, monospace" font-size="15" font-weight="800" fill="#d63329">${escapeXml(strongest ? `${strongest.exp.shortName} (${strongest.meanAbs.toFixed(1)}%)` : 'PENDING')}</text>

  <rect x="596" y="130" width="264" height="64" fill="#f6f4ee" stroke="#181818" stroke-width="2"/>
  <text x="612" y="152" font-family="ui-monospace, monospace" font-size="11" font-weight="700" fill="#55534d">SHARPEST CALIBRATION</text>
  <text x="612" y="178" font-family="ui-monospace, monospace" font-size="15" font-weight="800" fill="#1d56b8">${escapeXml(sharpest ? `${sharpest.exp.shortName} (${sharpest.meanAbs.toFixed(1)}%)` : 'PENDING')}</text>

  ${rowSvg}

  <line x1="40" y1="566" x2="860" y2="566" stroke="#181818" stroke-width="2"/>
  <text x="40" y="588" font-family="ui-monospace, monospace" font-size="11" fill="#55534d">Built with Gemini 4 Hydrogen · https://mehditalebi.dev/</text>
  <text x="860" y="588" text-anchor="end" font-family="ui-monospace, monospace" font-size="11" font-weight="700" fill="#181818">SCALE: 0% – 30% ABS BIAS</text>
</svg>`;

    const blob = new Blob([svgContent], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'illusion-bench-calibration-card.svg';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function fillSampleBaseline() {
    for (const exp of EXPERIMENTS) {
      if (!state.profile[exp.id].trials.length) {
        const jitter = (Math.random() - 0.5) * 2.4;
        const val = Number((exp.sampleBias + jitter).toFixed(1));
        state.profile[exp.id].trials.push({
          id: Date.now() + Math.floor(Math.random() * 1000),
          biasPct: val,
          deltaText: 'Sample psychophysics baseline',
          rawVal: exp.id === 'cafe-wall' ? Number((val / 10).toFixed(2)) : val,
          timestamp: new Date().toISOString()
        });
      }
    }
    saveProfile(state.profile);
    syncAllUI();
  }

  function resetProfile() {
    state.profile = createEmptyProfile();
    saveProfile(state.profile);
    startTrial(true);
  }

  // Event Wiring
  el.slider.addEventListener('input', (e) => {
    updateValue(parseFloat(e.target.value));
  });

  el.nudgeDown.addEventListener('click', (e) => {
    const exp = currentExp();
    const mult = e.shiftKey ? 4 : 1;
    updateValue(state.val - exp.step * mult);
  });

  el.nudgeUp.addEventListener('click', (e) => {
    const exp = currentExp();
    const mult = e.shiftKey ? 4 : 1;
    updateValue(state.val + exp.step * mult);
  });

  el.lockRevealBtn.addEventListener('click', lockAndReveal);
  el.newTrialBtn.addEventListener('click', () => startTrial(true));
  el.nextExpBtn.addEventListener('click', () => {
    selectExperiment((state.currentIdx + 1) % EXPERIMENTS.length);
  });

  el.labOptionsToggle.addEventListener('click', () => {
    state.labDrawerOpen = !state.labDrawerOpen;
    el.labOptionsDrawer.hidden = !state.labDrawerOpen;
    el.labOptionsToggle.setAttribute('aria-expanded', String(state.labDrawerOpen));
    el.labOptionsToggle.textContent = state.labDrawerOpen
      ? '▾ Lab Parameters & Trial History'
      : '▸ Lab Parameters & Trial History';
  });

  el.mobileProfileToggle.addEventListener('click', () => {
    state.mobileProfileOpen = !state.mobileProfileOpen;
    el.profilePanel.classList.toggle('mobile-collapsed', !state.mobileProfileOpen);
    el.mobileProfileToggle.setAttribute('aria-expanded', String(state.mobileProfileOpen));
    if (state.mobileProfileOpen) {
      el.profilePanel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  });

  el.downloadSvgBtn.addEventListener('click', downloadCalibrationSvg);
  el.demoBaselineBtn.addEventListener('click', fillSampleBaseline);
  el.resetProfileBtn.addEventListener('click', resetProfile);

  // Direct Canvas Pointer Dragging
  el.canvas.addEventListener('pointerdown', (e) => {
    if (state.revealed) return;
    state.dragging = true;
    state.dragStartX = e.clientX;
    state.dragStartY = e.clientY;
    state.dragStartVal = state.val;
    el.canvas.setPointerCapture(e.pointerId);
  });

  el.canvas.addEventListener('pointermove', (e) => {
    if (!state.dragging || state.revealed) return;
    const exp = currentExp();
    const span = exp.max - exp.min;
    const deltaPx =
      exp.dragAxis === 'y'
        ? state.dragStartY - e.clientY
        : e.clientX - state.dragStartX;
    const refPx = exp.dragAxis === 'y' ? state.canvasH * 0.65 : state.canvasW * 0.65;
    const deltaVal = (deltaPx / Math.max(140, refPx)) * span;
    updateValue(state.dragStartVal + deltaVal);
  });

  const stopDrag = (e) => {
    if (!state.dragging) return;
    state.dragging = false;
    try {
      el.canvas.releasePointerCapture(e.pointerId);
    } catch (_) {
      // Ignore if pointer capture already ended.
    }
  };

  el.canvas.addEventListener('pointerup', stopDrag);
  el.canvas.addEventListener('pointercancel', stopDrag);

  // Resize observer
  if (typeof ResizeObserver !== 'undefined') {
    const ro = new ResizeObserver(() => resizeCanvas());
    ro.observe(el.canvas.parentElement);
  }
  window.addEventListener('resize', resizeCanvas);

  // Init
  if (window.innerWidth <= 1080) {
    el.profilePanel.classList.add('mobile-collapsed');
  }
  resizeCanvas();
  startTrial(true);
})();
