(() => {
  'use strict';

  const STORAGE_KEY = 'gemini-4-hydrogen:plotter-hatch:settings';
  const SHEET_W = 210; // A4 width in mm
  const SHEET_H = 297; // A4 height in mm
  const SAMPLE_W = 280; // Exact 210:297 ratio
  const SAMPLE_H = 396;
  const SPECIMEN_W = 560;
  const SPECIMEN_H = 792;

  const INK_PRESETS = {
    cobalt: { label: 'Riso Cobalt', primary: '#1a45e5', secondary: '#1a45e5' },
    magenta: { label: 'Riso Magenta', primary: '#e12d78', secondary: '#e12d78' },
    black: { label: 'Carbon Black', primary: '#1a1a1a', secondary: '#1a1a1a' },
    dual: { label: 'Dual-Pass Riso', primary: '#1a45e5', secondary: '#e12d78' }
  };

  const DEFAULT_SETTINGS = {
    specimen: 'fern',
    mode: 'spiral',
    density: 56,
    contrast: 52,
    amplitude: 62,
    strokeWidthMm: 0.35,
    ink: 'cobalt',
    speed: 3,
    marginMm: 16,
    underlayOpacity: 0,
    invert: false,
    showTravel: true,
    showGantry: true
  };

  const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Application State
  let settings = loadSettings();
  let sourceImage = null; // HTMLCanvasElement or HTMLImageElement
  let sourceLabel = 'Fern Study';
  let isCustomFile = false;
  let customObjectUrl = null;

  let sampledGrid = null; // Float32Array [0..1] darkness (0=white, 1=black)
  let sampledCanvas = document.createElement('canvas');
  sampledCanvas.width = SAMPLE_W;
  sampledCanvas.height = SAMPLE_H;

  let plotData = {
    layers: [],
    segments: [], // Flattened timeline of { layerIdx, color, x1, y1, x2, y2, len, penDown, cumEnd }
    totalTimelineDist: 0,
    pathCount: 0,
    nodeCount: 0,
    penDownMm: 0,
    penUpMm: 0,
    estSeconds: 0,
    computeMs: 0
  };

  let animState = {
    playing: !reducedMotion,
    progress: reducedMotion ? 1 : 0, // 0..1 along totalTimelineDist
    lastFrameTime: 0,
    rafId: 0
  };

  let recomputeTimer = 0;
  let toastTimer = 0;
  let paperPatternCanvas = createPaperGrainTile();

  // DOM References
  const dom = {
    canvas: document.getElementById('plotter-canvas'),
    stage: document.getElementById('canvas-stage'),
    dragOverlay: document.getElementById('drag-overlay'),
    dropZone: document.getElementById('drop-zone'),
    fileInput: document.getElementById('file-input'),
    dropTitle: document.getElementById('drop-title'),
    dropSub: document.getElementById('drop-sub'),
    sourceInfo: document.getElementById('source-info'),
    computeTime: document.getElementById('compute-time'),
    inkName: document.getElementById('ink-name'),
    toast: document.getElementById('status-toast'),

    specimenBtns: Array.from(document.querySelectorAll('[data-specimen]')),
    modeTabs: Array.from(document.querySelectorAll('[data-mode]')),
    inkBtns: Array.from(document.querySelectorAll('[data-ink]')),
    speedBtns: Array.from(document.querySelectorAll('[data-speed]')),

    sliderDensity: document.getElementById('slider-density'),
    sliderContrast: document.getElementById('slider-contrast'),
    sliderAmplitude: document.getElementById('slider-amplitude'),
    sliderStroke: document.getElementById('slider-stroke'),
    sliderMargin: document.getElementById('slider-margin'),
    sliderUnderlay: document.getElementById('slider-underlay'),

    valDensity: document.getElementById('val-density'),
    valContrast: document.getElementById('val-contrast'),
    valAmplitude: document.getElementById('val-amplitude'),
    valStroke: document.getElementById('val-stroke'),
    valMargin: document.getElementById('val-margin'),
    valUnderlay: document.getElementById('val-underlay'),

    chkInvert: document.getElementById('chk-invert'),
    chkTravel: document.getElementById('chk-travel'),
    chkGantry: document.getElementById('chk-gantry'),

    btnPlay: document.getElementById('btn-play'),
    iconPlay: document.getElementById('icon-play'),
    iconPause: document.getElementById('icon-pause'),
    btnRestart: document.getElementById('btn-restart'),
    btnComplete: document.getElementById('btn-complete'),
    scrubRange: document.getElementById('scrub-range'),
    progressPct: document.getElementById('progress-pct'),

    statPaths: document.getElementById('stat-paths'),
    statDist: document.getElementById('stat-dist'),
    statNodes: document.getElementById('stat-nodes'),
    statTime: document.getElementById('stat-time'),

    btnDownloadSvg: document.getElementById('btn-download-svg'),
    btnCopySvg: document.getElementById('btn-copy-svg'),
    btnReset: document.getElementById('btn-reset')
  };

  const ctx = dom.canvas.getContext('2d');

  // --- Utilities ---
  function clamp(v, min, max) {
    return v < min ? min : v > max ? max : v;
  }

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function loadSettings() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return { ...DEFAULT_SETTINGS };
      const parsed = JSON.parse(raw);
      return { ...DEFAULT_SETTINGS, ...parsed };
    } catch (_) {
      return { ...DEFAULT_SETTINGS };
    }
  }

  function saveSettings() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch (_) {
      // Ignore storage quota / privacy mode errors
    }
  }

  function showToast(msg) {
    dom.toast.textContent = msg;
    dom.toast.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      dom.toast.classList.remove('is-visible');
    }, 2200);
  }

  function createPaperGrainTile() {
    const tile = document.createElement('canvas');
    tile.width = 96;
    tile.height = 96;
    const tctx = tile.getContext('2d');
    const img = tctx.createImageData(96, 96);
    const rng = mulberry32(1337);
    for (let i = 0; i < img.data.length; i += 4) {
      const n = (rng() - 0.5) * 16;
      img.data[i] = 247 + n;
      img.data[i + 1] = 245 + n;
      img.data[i + 2] = 242 + n;
      img.data[i + 3] = 255;
    }
    tctx.putImageData(img, 0, 0);
    return tile;
  }

  // --- Procedural Built-in Specimens ---
  function generateSpecimenCanvas(id) {
    const c = document.createElement('canvas');
    c.width = SPECIMEN_W;
    c.height = SPECIMEN_H;
    const g = c.getContext('2d');
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, SPECIMEN_W, SPECIMEN_H);

    if (id === 'fern') {
      drawFernSpecimen(g, SPECIMEN_W, SPECIMEN_H);
    } else if (id === 'ridge') {
      drawRidgeSpecimen(g, SPECIMEN_W, SPECIMEN_H);
    } else {
      drawLighthouseSpecimen(g, SPECIMEN_W, SPECIMEN_H);
    }
    return c;
  }

  function drawFernSpecimen(g, w, h) {
    // Subtle botanical archival ring frame
    g.save();
    g.strokeStyle = '#5b5b5b';
    g.lineWidth = 2.5;
    g.beginPath();
    g.arc(w * 0.5, h * 0.49, w * 0.39, 0, Math.PI * 2);
    g.stroke();

    g.strokeStyle = '#9a9a9a';
    g.lineWidth = 1.2;
    g.beginPath();
    g.arc(w * 0.5, h * 0.49, w * 0.365, 0, Math.PI * 2);
    g.stroke();

    // Soft atmospheric shadow halo behind frond
    const halo = g.createRadialGradient(w * 0.5, h * 0.48, 25, w * 0.5, h * 0.48, w * 0.34);
    halo.addColorStop(0, 'rgba(0,0,0,0.09)');
    halo.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = halo;
    g.fillRect(0, 0, w, h);

    // Draw main fern frond + secondary sprig
    function paintFrond(startX, startY, endX, endY, ctrlX, ctrlY, pairs, maxLen, scale) {
      const steps = 80;
      const pts = [];
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const mt = 1 - t;
        const x = mt * mt * startX + 2 * mt * t * ctrlX + t * t * endX;
        const y = mt * mt * startY + 2 * mt * t * ctrlY + t * t * endY;
        pts.push({ x, y, t });
      }

      // Pinnae (leaflets) along stem
      for (let p = 1; p <= pairs; p++) {
        const u = 0.08 + (p / (pairs + 1)) * 0.86;
        const idx = Math.min(steps - 1, Math.floor(u * steps));
        const curr = pts[idx];
        const next = pts[idx + 1];
        const tx = next.x - curr.x;
        const ty = next.y - curr.y;
        const baseAngle = Math.atan2(ty, tx);

        // Taper envelope
        const env = Math.sin(Math.pow(u, 0.72) * Math.PI) * (1 - u * 0.25);
        const len = maxLen * env * scale;

        for (let side = -1; side <= 1; side += 2) {
          const pinAngle = baseAngle + side * (1.06 - u * 0.28);
          const tipX = curr.x + Math.cos(pinAngle) * len;
          const tipY = curr.y + Math.sin(pinAngle) * len;
          const midX = (curr.x + tipX) * 0.5 + Math.cos(pinAngle - side * 0.35) * len * 0.14;
          const midY = (curr.y + tipY) * 0.5 + Math.sin(pinAngle - side * 0.35) * len * 0.14;

          const grad = g.createLinearGradient(curr.x, curr.y, tipX, tipY);
          grad.addColorStop(0, '#101010');
          grad.addColorStop(0.55, '#343434');
          grad.addColorStop(1, '#787878');

          const halfW = (9.5 * env + 2.2) * scale;
          const nx = -Math.sin(pinAngle) * halfW;
          const ny = Math.cos(pinAngle) * halfW;

          g.fillStyle = grad;
          g.beginPath();
          g.moveTo(curr.x, curr.y);
          g.quadraticCurveTo(midX + nx, midY + ny, tipX, tipY);
          g.quadraticCurveTo(midX - nx * 0.75, midY - ny * 0.75, curr.x, curr.y);
          g.closePath();
          g.fill();

          // Leaflet central rib highlight/crease
          g.strokeStyle = '#0d0d0d';
          g.lineWidth = Math.max(0.8, 1.8 * env * scale);
          g.beginPath();
          g.moveTo(curr.x, curr.y);
          g.quadraticCurveTo(midX, midY, tipX, tipY);
          g.stroke();
        }
      }

      // Main rachis stem
      for (let i = 0; i < steps; i++) {
        g.strokeStyle = '#111111';
        g.lineWidth = Math.max(1.2, (1 - i / steps) * 6.5 * scale);
        g.lineCap = 'round';
        g.beginPath();
        g.moveTo(pts[i].x, pts[i].y);
        g.lineTo(pts[i + 1].x, pts[i + 1].y);
        g.stroke();
      }
    }

    paintFrond(w * 0.33, h * 0.80, w * 0.65, h * 0.17, w * 0.42, h * 0.45, 22, 138, 1.0);
    paintFrond(w * 0.33, h * 0.80, w * 0.21, h * 0.44, w * 0.25, h * 0.63, 12, 62, 0.78);

    // Unfurling fiddlehead spiral near base
    g.strokeStyle = '#1a1a1a';
    g.lineCap = 'round';
    let fx = w * 0.35;
    let fy = h * 0.78;
    g.beginPath();
    g.moveTo(fx, fy);
    for (let t = 0; t <= 1; t += 0.02) {
      const ang = t * Math.PI * 3.4 - 1.2;
      const rad = (1 - t) * 28 + 2;
      const px = w * 0.44 + Math.cos(ang) * rad;
      const py = h * 0.69 + Math.sin(ang) * rad;
      g.lineWidth = 4.2 * (1 - t * 0.65);
      g.lineTo(px, py);
    }
    g.stroke();
    g.restore();
  }

  function drawRidgeSpecimen(g, w, h) {
    // Multi-octave value noise + ridged multifractal hillshade
    const perm = new Uint8Array(512);
    const rng = mulberry32(4209);
    for (let i = 0; i < 256; i++) perm[i] = i;
    for (let i = 255; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = perm[i];
      perm[i] = perm[j];
      perm[j] = tmp;
    }
    for (let i = 0; i < 256; i++) perm[i + 256] = perm[i];

    function noise2D(x, y) {
      const xi = Math.floor(x) & 255;
      const yi = Math.floor(y) & 255;
      const xf = x - Math.floor(x);
      const yf = y - Math.floor(y);
      const u = xf * xf * (3 - 2 * xf);
      const v = yf * yf * (3 - 2 * yf);
      const aa = perm[perm[xi] + yi] / 255;
      const ab = perm[perm[xi] + yi + 1] / 255;
      const ba = perm[perm[xi + 1] + yi] / 255;
      const bb = perm[perm[xi + 1] + yi + 1] / 255;
      const x1 = aa + u * (ba - aa);
      const x2 = ab + u * (bb - ab);
      return x1 + v * (x2 - x1);
    }

    function fbm(x, y) {
      let val = 0;
      let amp = 0.52;
      let freq = 1;
      for (let o = 0; o < 5; o++) {
        const n = noise2D(x * freq, y * freq);
        const ridge = 1 - Math.abs(n * 2 - 1);
        val += ridge * ridge * amp;
        freq *= 2.05;
        amp *= 0.5;
      }
      return val;
    }

    const padX = 46;
    const padY = 64;
    const boxW = w - padX * 2;
    const boxH = h - padY * 2;
    const img = g.createImageData(boxW, boxH);
    const elev = new Float32Array(boxW * boxH);

    for (let y = 0; y < boxH; y++) {
      for (let x = 0; x < boxW; x++) {
        const nx = (x / boxW) * 3.1 + 1.2;
        const ny = (y / boxH) * 4.2 + 0.7;
        const radial = Math.hypot((x / boxW - 0.5) * 1.4, (y / boxH - 0.5) * 1.4);
        const dome = Math.max(0, 1 - radial * 0.72);
        elev[y * boxW + x] = fbm(nx, ny) * 0.75 + dome * 0.45;
      }
    }

    // Hillshade + contour terraces
    for (let y = 1; y < boxH - 1; y++) {
      for (let x = 1; x < boxW - 1; x++) {
        const i = y * boxW + x;
        const e = elev[i];
        const dx = (elev[i + 1] - elev[i - 1]) * 18;
        const dy = (elev[i + boxW] - elev[i - boxW]) * 18;
        // NW sun vector
        const shade = clamp(0.68 - dx * 0.55 - dy * 0.55, 0.08, 0.96);
        // Subtle contour terrace line
        const contourDist = Math.abs(((e * 12) % 1) - 0.5);
        const terrace = contourDist < 0.065 ? 0.42 : 1.0;
        const lum = Math.round(clamp(shade * terrace * (0.45 + e * 0.55), 0.05, 0.98) * 255);
        const p = i * 4;
        img.data[p] = lum;
        img.data[p + 1] = lum;
        img.data[p + 2] = lum;
        img.data[p + 3] = 255;
      }
    }
    g.putImageData(img, padX, padY);

    // Clean border around terrain plate
    g.strokeStyle = '#222222';
    g.lineWidth = 3;
    g.strokeRect(padX, padY, boxW, boxH);
  }

  function drawLighthouseSpecimen(g, w, h) {
    g.save();
    // Concentric sun & atmospheric sky bands
    const sunX = w * 0.5;
    const sunY = h * 0.35;
    const sky = g.createRadialGradient(sunX, sunY, 22, sunX, sunY, w * 0.55);
    sky.addColorStop(0, '#ffffff');
    sky.addColorStop(0.22, '#f0f0f0');
    sky.addColorStop(0.5, '#b6b6b6');
    sky.addColorStop(0.82, '#5a5a5a');
    sky.addColorStop(1, '#262626');
    g.fillStyle = sky;
    g.fillRect(36, 48, w - 72, h * 0.62);

    // Radiating light beams from lantern room
    g.fillStyle = 'rgba(255, 255, 255, 0.72)';
    g.beginPath();
    g.moveTo(sunX, sunY);
    g.lineTo(36, h * 0.14);
    g.lineTo(36, h * 0.36);
    g.closePath();
    g.fill();

    g.beginPath();
    g.moveTo(sunX, sunY);
    g.lineTo(w - 36, h * 0.14);
    g.lineTo(w - 36, h * 0.36);
    g.closePath();
    g.fill();

    // Bold lighthouse tower with dark stripes
    const topY = h * 0.38;
    const botY = h * 0.72;
    const topHalf = 22;
    const botHalf = 48;

    g.save();
    g.beginPath();
    g.moveTo(sunX - topHalf, topY);
    g.lineTo(sunX + topHalf, topY);
    g.lineTo(sunX + botHalf, botY);
    g.lineTo(sunX - botHalf, botY);
    g.closePath();
    g.clip();

    const towerGrad = g.createLinearGradient(sunX - botHalf, 0, sunX + botHalf, 0);
    towerGrad.addColorStop(0, '#1e1e1e');
    towerGrad.addColorStop(0.35, '#dedede');
    towerGrad.addColorStop(0.7, '#ffffff');
    towerGrad.addColorStop(1, '#4a4a4a');
    g.fillStyle = towerGrad;
    g.fillRect(sunX - botHalf, topY, botHalf * 2, botY - topY);

    // Stripes
    g.fillStyle = 'rgba(18, 18, 18, 0.84)';
    const bandH = (botY - topY) / 5;
    for (let b = 0; b < 5; b += 2) {
      g.fillRect(sunX - botHalf - 10, topY + b * bandH, botHalf * 2 + 20, bandH);
    }
    g.restore();

    // Tower outline & gallery deck
    g.strokeStyle = '#111111';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(sunX - topHalf, topY);
    g.lineTo(sunX + topHalf, topY);
    g.lineTo(sunX + botHalf, botY);
    g.lineTo(sunX - botHalf, botY);
    g.closePath();
    g.stroke();

    // Lantern gallery & cupola dome
    g.fillStyle = '#181818';
    g.fillRect(sunX - 30, topY - 8, 60, 10);
    g.fillStyle = '#ffffff';
    g.fillRect(sunX - 18, topY - 38, 36, 30);
    g.strokeRect(sunX - 18, topY - 38, 36, 30);
    g.fillStyle = '#141414';
    g.beginPath();
    g.arc(sunX, topY - 38, 22, Math.PI, 0);
    g.closePath();
    g.fill();

    // Cliff headland
    g.fillStyle = '#1a1a1a';
    g.beginPath();
    g.moveTo(36, h * 0.72);
    g.lineTo(w * 0.34, h * 0.69);
    g.lineTo(w * 0.44, h * 0.65);
    g.lineTo(w * 0.58, h * 0.66);
    g.lineTo(w * 0.70, h * 0.72);
    g.lineTo(w - 36, h * 0.75);
    g.lineTo(w - 36, h * 0.80);
    g.lineTo(36, h * 0.80);
    g.closePath();
    g.fill();

    // Ocean swells
    g.fillStyle = '#ffffff';
    g.fillRect(36, h * 0.78, w - 72, h * 0.15);
    for (let row = 0; row < 8; row++) {
      const y = h * 0.795 + row * 16;
      g.strokeStyle = row % 2 === 0 ? '#181818' : '#555555';
      g.lineWidth = 3.2 - row * 0.2;
      g.beginPath();
      for (let x = 42; x <= w - 42; x += 6) {
        const wy = y + Math.sin(x * 0.045 + row * 1.1) * 5.5;
        if (x === 42) g.moveTo(x, wy);
        else g.lineTo(x, wy);
      }
      g.stroke();
    }

    // Frame border
    g.strokeStyle = '#1a1a1a';
    g.lineWidth = 3;
    g.strokeRect(36, 48, w - 72, h - 96);
    g.restore();
  }

  // --- Image Sampling & Tone Mapping ---
  function rebuildSampleGrid() {
    if (!sourceImage) return;
    const sctx = sampledCanvas.getContext('2d', { willReadFrequently: true });
    sctx.fillStyle = '#ffffff';
    sctx.fillRect(0, 0, SAMPLE_W, SAMPLE_H);

    const marginPxX = (settings.marginMm / SHEET_W) * SAMPLE_W;
    const marginPxY = (settings.marginMm / SHEET_H) * SAMPLE_H;
    const availW = SAMPLE_W - marginPxX * 2;
    const availH = SAMPLE_H - marginPxY * 2;

    const srcW = sourceImage.naturalWidth || sourceImage.width;
    const srcH = sourceImage.naturalHeight || sourceImage.height;
    const scale = Math.min(availW / srcW, availH / srcH);
    const drawW = srcW * scale;
    const drawH = srcH * scale;
    const dx = marginPxX + (availW - drawW) * 0.5;
    const dy = marginPxY + (availH - drawH) * 0.5;

    sctx.drawImage(sourceImage, dx, dy, drawW, drawH);

    const imgData = sctx.getImageData(0, 0, SAMPLE_W, SAMPLE_H).data;
    const grid = new Float32Array(SAMPLE_W * SAMPLE_H);

    const contrastNorm = (settings.contrast - 50) / 45;
    const gain = Math.pow(2.5, contrastNorm * 1.45);
    const invert = settings.invert;

    for (let i = 0; i < grid.length; i++) {
      const p = i * 4;
      const lum = (0.299 * imgData[p] + 0.587 * imgData[p + 1] + 0.114 * imgData[p + 2]) / 255;
      let dark = invert ? lum : 1 - lum;
      // S-curve contrast around midtone
      dark = 0.5 + (dark - 0.5) * gain;
      grid[i] = clamp(dark, 0, 1);
    }
    sampledGrid = grid;
  }

  function sampleDarknessMm(xMm, yMm) {
    const gx = (xMm / SHEET_W) * (SAMPLE_W - 1);
    const gy = (yMm / SHEET_H) * (SAMPLE_H - 1);
    if (gx < 0 || gx >= SAMPLE_W - 1 || gy < 0 || gy >= SAMPLE_H - 1) return 0;
    const x0 = Math.floor(gx);
    const y0 = Math.floor(gy);
    const fx = gx - x0;
    const fy = gy - y0;
    const idx = y0 * SAMPLE_W + x0;
    const d00 = sampledGrid[idx];
    const d10 = sampledGrid[idx + 1];
    const d01 = sampledGrid[idx + SAMPLE_W];
    const d11 = sampledGrid[idx + SAMPLE_W + 1];
    return (d00 * (1 - fx) + d10 * fx) * (1 - fy) + (d01 * (1 - fx) + d11 * fx) * fy;
  }

  // --- Vectorization Algorithm 1: Modulated Spiral ---
  function vectorizeSpiral() {
    const margin = settings.marginMm;
    const workW = SHEET_W - margin * 2;
    const workH = SHEET_H - margin * 2;
    const cx = SHEET_W * 0.5;
    const cy = SHEET_H * 0.5;
    const maxR = Math.min(workW, workH) * 0.49;

    const pitch = 4.2 - (settings.density / 100) * 3.05; // 1.15mm .. 3.9mm
    const b = pitch / (Math.PI * 2);
    const ds = 0.55;
    const ampScale = (settings.amplitude / 100) * pitch * 0.62;

    function buildSpiralPath(offsetX, offsetY, phaseShift, darkPower, minDark) {
      const pts = [];
      let theta = 0.7;
      let phase = phaseShift;
      for (let guard = 0; guard < 60000; guard++) {
        const r = b * theta;
        if (r > maxR) break;
        const cosT = Math.cos(theta);
        const sinT = Math.sin(theta);
        const bx = cx + cosT * r + offsetX;
        const by = cy + sinT * r + offsetY;

        const d = sampleDarknessMm(bx, by);
        const dEff = d < minDark ? 0 : Math.pow((d - minDark) / (1 - minDark), darkPower);

        const freq = 1.65 + 2.85 * dEff;
        phase += freq * ds;
        const offset = Math.sin(phase) * (ampScale * dEff);

        pts.push({
          x: clamp(bx + cosT * offset, 4, SHEET_W - 4),
          y: clamp(by + sinT * offset, 4, SHEET_H - 4)
        });

        theta += ds / Math.max(r, 1.8);
      }
      return [pts];
    }

    const preset = INK_PRESETS[settings.ink];
    if (settings.ink === 'dual') {
      return [
        { id: 'layer-1-cobalt', colorHex: preset.primary, paths: buildSpiralPath(0, 0, 0, 1.05, 0.04) },
        { id: 'layer-2-magenta', colorHex: preset.secondary, paths: buildSpiralPath(0.4, 0.25, Math.PI * 0.65, 1.45, 0.22) }
      ];
    }
    return [
      { id: 'layer-1-plot', colorHex: preset.primary, paths: buildSpiralPath(0, 0, 0, 1.12, 0.03) }
    ];
  }

  // --- Vectorization Algorithm 2: Continuous TSP Stipple (Importance + Relaxation + NN + 2-Opt) ---
  function vectorizeTSP() {
    const margin = settings.marginMm;
    const workW = SHEET_W - margin * 2;
    const workH = SHEET_H - margin * 2;
    const targetTotal = Math.round(420 + (settings.density / 100) * 1880); // 420..2300

    function buildTSPTour(count, minDark, maxDark, seed) {
      const rng = mulberry32(seed);
      const xStart = Math.floor((margin / SHEET_W) * SAMPLE_W);
      const xEnd = Math.ceil(((SHEET_W - margin) / SHEET_W) * SAMPLE_W);
      const yStart = Math.floor((margin / SHEET_H) * SAMPLE_H);
      const yEnd = Math.ceil(((SHEET_H - margin) / SHEET_H) * SAMPLE_H);
      const cols = Math.max(1, xEnd - xStart);
      const rows = Math.max(1, yEnd - yStart);
      const totalCells = cols * rows;

      const cdf = new Float64Array(totalCells);
      let sum = 0;
      for (let ry = 0; ry < rows; ry++) {
        const sy = yStart + ry;
        for (let rx = 0; rx < cols; rx++) {
          const sx = xStart + rx;
          const d = sampledGrid[sy * SAMPLE_W + sx];
          let w = 0;
          if (d >= minDark && d <= maxDark) {
            const norm = (d - minDark) / Math.max(0.05, maxDark - minDark);
            w = Math.pow(norm, 1.5) + 0.01;
          }
          sum += w;
          cdf[ry * cols + rx] = sum;
        }
      }

      if (sum <= 0.001) return [];

      const n = Math.min(count, 2400);
      const px = new Float32Array(n);
      const py = new Float32Array(n);

      // Stratified CDF sampling
      for (let i = 0; i < n; i++) {
        const target = ((i + rng()) / n) * sum;
        let lo = 0;
        let hi = totalCells - 1;
        while (lo < hi) {
          const mid = (lo + hi) >>> 1;
          if (cdf[mid] < target) lo = mid + 1;
          else hi = mid;
        }
        const ry = Math.floor(lo / cols);
        const rx = lo - ry * cols;
        const sx = xStart + rx + rng();
        const sy = yStart + ry + rng();
        px[i] = (sx / SAMPLE_W) * SHEET_W;
        py[i] = (sy / SAMPLE_H) * SHEET_H;
      }

      // Fast spatial-hash Voronoi repulsion (3 passes) to evenly space stipples
      const cellSize = Math.max(2.4, Math.sqrt((workW * workH) / Math.max(n, 1)) * 1.15);
      const gridCols = Math.max(1, Math.ceil(SHEET_W / cellSize));
      const gridRows = Math.max(1, Math.ceil(SHEET_H / cellSize));
      const head = new Int32Array(gridCols * gridRows);
      const next = new Int32Array(n);

      for (let iter = 0; iter < 3; iter++) {
        head.fill(-1);
        for (let i = 0; i < n; i++) {
          const gx = clamp(Math.floor(px[i] / cellSize), 0, gridCols - 1);
          const gy = clamp(Math.floor(py[i] / cellSize), 0, gridRows - 1);
          const bucket = gy * gridCols + gx;
          next[i] = head[bucket];
          head[bucket] = i;
        }

        for (let i = 0; i < n; i++) {
          const x = px[i];
          const y = py[i];
          const gx = clamp(Math.floor(x / cellSize), 0, gridCols - 1);
          const gy = clamp(Math.floor(y / cellSize), 0, gridRows - 1);
          const localD = sampleDarknessMm(x, y);
          const desiredDist = cellSize * (0.85 - 0.45 * localD);
          let fx = 0;
          let fy = 0;

          for (let oy = -1; oy <= 1; oy++) {
            const ny = gy + oy;
            if (ny < 0 || ny >= gridRows) continue;
            for (let ox = -1; ox <= 1; ox++) {
              const nx = gx + ox;
              if (nx < 0 || nx >= gridCols) continue;
              let j = head[ny * gridCols + nx];
              while (j !== -1) {
                if (j !== i) {
                  const dx = x - px[j];
                  const dy = y - py[j];
                  const d2 = dx * dx + dy * dy;
                  if (d2 > 0.0001 && d2 < desiredDist * desiredDist) {
                    const dist = Math.sqrt(d2);
                    const push = (desiredDist - dist) / dist;
                    fx += dx * push * 0.28;
                    fy += dy * push * 0.28;
                  }
                }
                j = next[j];
              }
            }
          }
          px[i] = clamp(x + fx, margin, SHEET_W - margin);
          py[i] = clamp(y + fy, margin, SHEET_H - margin);
        }
      }

      // Nearest-Neighbor initial TSP path
      const tour = new Int32Array(n);
      const visited = new Uint8Array(n);
      let startIdx = 0;
      let bestStartScore = Infinity;
      for (let i = 0; i < n; i++) {
        const s = px[i] + py[i];
        if (s < bestStartScore) {
          bestStartScore = s;
          startIdx = i;
        }
      }
      tour[0] = startIdx;
      visited[startIdx] = 1;

      for (let step = 1; step < n; step++) {
        const prev = tour[step - 1];
        const x0 = px[prev];
        const y0 = py[prev];
        let bestJ = -1;
        let bestD2 = Infinity;
        for (let j = 0; j < n; j++) {
          if (visited[j]) continue;
          const dx = px[j] - x0;
          const dy = py[j] - y0;
          const d2 = dx * dx + dy * dy;
          if (d2 < bestD2) {
            bestD2 = d2;
            bestJ = j;
          }
        }
        tour[step] = bestJ;
        visited[bestJ] = 1;
      }

      // Fast 2-opt tour uncrossing with 60ms time budget
      const tStart = performance.now();
      const maxPasses = 16;
      for (let pass = 0; pass < maxPasses; pass++) {
        let improved = false;
        for (let i = 0; i < n - 3; i++) {
          if ((i & 63) === 0 && performance.now() - tStart > 60) {
            pass = maxPasses;
            break;
          }
          const a = tour[i];
          const b = tour[i + 1];
          const ax = px[a];
          const ay = py[a];
          const bx = px[b];
          const by = py[b];
          const dab = Math.hypot(bx - ax, by - ay);

          for (let j = i + 2; j < n - 1; j++) {
            const c = tour[j];
            const d = tour[j + 1];
            const cx = px[c];
            const cy = py[c];
            // Triangle inequality quick reject
            if (Math.abs(cx - ax) > dab + Math.abs(px[d] - cx) && Math.abs(cy - ay) > dab + Math.abs(py[d] - cy)) {
              continue;
            }
            const dcd = Math.hypot(px[d] - cx, py[d] - cy);
            const dac = Math.hypot(cx - ax, cy - ay);
            if (dac >= dab + dcd) continue;
            const dbd = Math.hypot(px[d] - bx, py[d] - by);
            if (dac + dbd + 0.005 < dab + dcd) {
              // Reverse segment i+1 .. j
              let l = i + 1;
              let r = j;
              while (l < r) {
                const tmp = tour[l];
                tour[l] = tour[r];
                tour[r] = tmp;
                l++;
                r--;
              }
              improved = true;
              break;
            }
          }
        }
        if (!improved) break;
      }

      // Convert tour to polyline with optional expressive organic wobble from Amplitude slider
      const wobble = (settings.amplitude / 100) * 0.75;
      const pts = [];
      for (let i = 0; i < n; i++) {
        const idx = tour[i];
        const x = px[idx];
        const y = py[idx];
        pts.push({ x, y });
        if (wobble > 0.12 && i < n - 1) {
          const nextIdx = tour[i + 1];
          const mx = (x + px[nextIdx]) * 0.5;
          const my = (y + py[nextIdx]) * 0.5;
          const dx = px[nextIdx] - x;
          const dy = py[nextIdx] - y;
          const len = Math.hypot(dx, dy);
          if (len > 2.2) {
            const sign = i % 2 === 0 ? 1 : -1;
            pts.push({
              x: clamp(mx + (-dy / len) * wobble * sign, margin, SHEET_W - margin),
              y: clamp(my + (dx / len) * wobble * sign, margin, SHEET_H - margin)
            });
          }
        }
      }
      return pts.length > 1 ? [pts] : [];
    }

    const preset = INK_PRESETS[settings.ink];
    if (settings.ink === 'dual') {
      const n1 = Math.round(targetTotal * 0.56);
      const n2 = Math.round(targetTotal * 0.54);
      return [
        { id: 'layer-1-cobalt', colorHex: preset.primary, paths: buildTSPTour(n1, 0.12, 0.72, 101) },
        { id: 'layer-2-magenta', colorHex: preset.secondary, paths: buildTSPTour(n2, 0.45, 1.0, 202) }
      ];
    }
    return [
      { id: 'layer-1-plot', colorHex: preset.primary, paths: buildTSPTour(targetTotal, 0.08, 1.0, 77) }
    ];
  }

  // --- Vectorization Algorithm 3: Contour & Crosshatch (3x3 Sobel + RDP + Hatch) ---
  function rdpSimplify(pts, eps) {
    if (pts.length <= 2) return pts;
    const first = pts[0];
    const last = pts[pts.length - 1];
    const dx = last.x - first.x;
    const dy = last.y - first.y;
    const lenSq = dx * dx + dy * dy;

    let maxDist = 0;
    let index = 0;
    for (let i = 1; i < pts.length - 1; i++) {
      let dist;
      if (lenSq < 1e-8) {
        dist = Math.hypot(pts[i].x - first.x, pts[i].y - first.y);
      } else {
        const t = ((pts[i].x - first.x) * dx + (pts[i].y - first.y) * dy) / lenSq;
        const projX = first.x + t * dx;
        const projY = first.y + t * dy;
        dist = Math.hypot(pts[i].x - projX, pts[i].y - projY);
      }
      if (dist > maxDist) {
        maxDist = dist;
        index = i;
      }
    }

    if (maxDist > eps) {
      const left = rdpSimplify(pts.slice(0, index + 1), eps);
      const right = rdpSimplify(pts.slice(index), eps);
      return left.slice(0, -1).concat(right);
    }
    return [first, last];
  }

  function greedyOrderPolylines(polylines) {
    if (polylines.length <= 1) return polylines;
    const n = polylines.length;
    const used = new Uint8Array(n);
    const ordered = [];
    let curX = 0;
    let curY = 0;

    for (let step = 0; step < n; step++) {
      let bestIdx = -1;
      let bestDist2 = Infinity;
      let reverse = false;

      for (let i = 0; i < n; i++) {
        if (used[i]) continue;
        const poly = polylines[i];
        const s = poly[0];
        const e = poly[poly.length - 1];
        const ds = (s.x - curX) * (s.x - curX) + (s.y - curY) * (s.y - curY);
        if (ds < bestDist2) {
          bestDist2 = ds;
          bestIdx = i;
          reverse = false;
        }
        const de = (e.x - curX) * (e.x - curX) + (e.y - curY) * (e.y - curY);
        if (de < bestDist2) {
          bestDist2 = de;
          bestIdx = i;
          reverse = true;
        }
      }

      used[bestIdx] = 1;
      const chosen = reverse ? polylines[bestIdx].slice().reverse() : polylines[bestIdx];
      ordered.push(chosen);
      const tail = chosen[chosen.length - 1];
      curX = tail.x;
      curY = tail.y;
    }
    return ordered;
  }

  function vectorizeSobel() {
    const margin = settings.marginMm;
    const minX = margin;
    const maxX = SHEET_W - margin;
    const minY = margin;
    const maxY = SHEET_H - margin;

    // 1. 3x3 Gaussian blur + 3x3 Sobel gradient magnitude
    const w = SAMPLE_W;
    const h = SAMPLE_H;
    const blur = new Float32Array(w * h);
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const i = y * w + x;
        blur[i] = (
          sampledGrid[i - w - 1] + 2 * sampledGrid[i - w] + sampledGrid[i - w + 1] +
          2 * sampledGrid[i - 1] + 4 * sampledGrid[i] + 2 * sampledGrid[i + 1] +
          sampledGrid[i + w - 1] + 2 * sampledGrid[i + w] + sampledGrid[i + w + 1]
        ) / 16;
      }
    }

    const mag = new Float32Array(w * h);
    const dir = new Uint8Array(w * h); // 0:H, 1:45, 2:V, 3:135
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const i = y * w + x;
        const gx =
          -blur[i - w - 1] + blur[i - w + 1] +
          -2 * blur[i - 1] + 2 * blur[i + 1] +
          -blur[i + w - 1] + blur[i + w + 1];
        const gy =
          -blur[i - w - 1] - 2 * blur[i - w] - blur[i - w + 1] +
          blur[i + w - 1] + 2 * blur[i + w] + blur[i + w + 1];

        mag[i] = Math.hypot(gx, gy);
        let ang = (Math.atan2(gy, gx) * 180) / Math.PI;
        if (ang < 0) ang += 180;
        if (ang < 22.5 || ang >= 157.5) dir[i] = 0;
        else if (ang < 67.5) dir[i] = 1;
        else if (ang < 112.5) dir[i] = 2;
        else dir[i] = 3;
      }
    }

    // Non-maximum suppression & threshold
    const edgeThresh = 0.22 + (1 - settings.contrast / 100) * 0.42;
    const edgeMap = new Uint8Array(w * h);
    const gxMin = Math.ceil((minX / SHEET_W) * w) + 1;
    const gxMax = Math.floor((maxX / SHEET_W) * w) - 1;
    const gyMin = Math.ceil((minY / SHEET_H) * h) + 1;
    const gyMax = Math.floor((maxY / SHEET_H) * h) - 1;

    for (let y = gyMin; y <= gyMax; y++) {
      for (let x = gxMin; x <= gxMax; x++) {
        const i = y * w + x;
        const m = mag[i];
        if (m < edgeThresh) continue;
        let m1 = 0;
        let m2 = 0;
        const d = dir[i];
        if (d === 0) {
          m1 = mag[i - 1];
          m2 = mag[i + 1];
        } else if (d === 1) {
          m1 = mag[i - w + 1];
          m2 = mag[i + w - 1];
        } else if (d === 2) {
          m1 = mag[i - w];
          m2 = mag[i + w];
        } else {
          m1 = mag[i - w - 1];
          m2 = mag[i + w + 1];
        }
        if (m >= m1 && m >= m2) edgeMap[i] = 1;
      }
    }

    // Trace connected ridge pixels into smooth polylines
    const visited = new Uint8Array(w * h);
    const contourPaths = [];
    const nOffsets = [-w, -w + 1, 1, w + 1, w, w - 1, -1, -w - 1];

    for (let y = gyMin; y <= gyMax; y++) {
      for (let x = gxMin; x <= gxMax; x++) {
        const start = y * w + x;
        if (!edgeMap[start] || visited[start]) continue;

        const chain = [];
        let curr = start;
        let guard = 0;
        while (curr !== -1 && guard++ < 4000) {
          visited[curr] = 1;
          const cy = Math.floor(curr / w);
          const cx = curr - cy * w;
          chain.push({
            x: (cx / (w - 1)) * SHEET_W,
            y: (cy / (h - 1)) * SHEET_H
          });

          let nextCell = -1;
          for (let k = 0; k < 8; k++) {
            const nb = curr + nOffsets[k];
            if (edgeMap[nb] && !visited[nb]) {
              nextCell = nb;
              break;
            }
          }
          curr = nextCell;
        }

        if (chain.length >= 4) {
          contourPaths.push(rdpSimplify(chain, 0.3));
        }
      }
    }

    // 2. Directional Crosshatch Passes
    const pitch = 4.5 - (settings.density / 100) * 3.15; // 1.35mm..4.18mm
    const wobbleAmp = (settings.amplitude / 100) * 0.42;
    const hatchPaths = [];

    function generateHatchPass(angleDeg, spacing, threshold, phaseSeed) {
      const rad = (angleDeg * Math.PI) / 180;
      const ux = Math.cos(rad);
      const uy = Math.sin(rad);
      const vx = -uy;
      const vy = ux;
      const cx = SHEET_W * 0.5;
      const cy = SHEET_H * 0.5;
      const diag = Math.hypot(SHEET_W - margin * 2, SHEET_H - margin * 2) * 0.55;
      const stepAlong = 0.72;

      for (let u = -diag; u <= diag; u += spacing) {
        let active = null;
        let tWave = phaseSeed + u * 0.9;
        for (let v = -diag; v <= diag; v += stepAlong) {
          const px = cx + vx * u + ux * v;
          const py = cy + vy * u + uy * v;
          if (px < minX || px > maxX || py < minY || py > maxY) {
            if (active && active.length >= 2) hatchPaths.push(rdpSimplify(active, 0.18));
            active = null;
            continue;
          }
          const d = sampleDarknessMm(px, py);
          if (d >= threshold) {
            tWave += stepAlong * 1.4;
            const wOff = wobbleAmp > 0.02 ? Math.sin(tWave) * wobbleAmp * d : 0;
            const pt = {
              x: clamp(px + vx * wOff, minX, maxX),
              y: clamp(py + vy * wOff, minY, maxY)
            };
            if (!active) active = [pt];
            else active.push(pt);
          } else if (active) {
            if (active.length >= 2) hatchPaths.push(rdpSimplify(active, 0.18));
            active = null;
          }
        }
        if (active && active.length >= 2) hatchPaths.push(rdpSimplify(active, 0.18));
      }
    }

    generateHatchPass(45, pitch, 0.24, 0.0);
    generateHatchPass(-45, pitch * 1.15, 0.54, 2.1);
    if (settings.density >= 65) {
      generateHatchPass(0, pitch * 1.35, 0.78, 4.2);
    }

    const preset = INK_PRESETS[settings.ink];
    if (settings.ink === 'dual') {
      return [
        { id: 'layer-1-cobalt', colorHex: preset.primary, paths: greedyOrderPolylines(hatchPaths) },
        { id: 'layer-2-magenta', colorHex: preset.secondary, paths: greedyOrderPolylines(contourPaths) }
      ];
    }
    return [
      { id: 'layer-1-plot', colorHex: preset.primary, paths: greedyOrderPolylines(contourPaths.concat(hatchPaths)) }
    ];
  }

  // --- Vectorize Pipeline & Telemetry Compilation ---
  function runVectorization(autoRestart) {
    if (!sampledGrid) return;
    const t0 = performance.now();

    let layers;
    if (settings.mode === 'spiral') layers = vectorizeSpiral();
    else if (settings.mode === 'tsp') layers = vectorizeTSP();
    else layers = vectorizeSobel();

    const segments = [];
    let pathCount = 0;
    let nodeCount = 0;
    let penDownMm = 0;
    let penUpMm = 0;
    let totalTimelineDist = 0;
    let penX = settings.marginMm;
    let penY = settings.marginMm;

    for (let l = 0; l < layers.length; l++) {
      const layer = layers[l];
      for (let p = 0; p < layer.paths.length; p++) {
        const poly = layer.paths[p];
        if (!poly || poly.length < 2) continue;
        pathCount++;
        nodeCount += poly.length;

        // Travel move from previous pen position to poly[0]
        const travel = Math.hypot(poly[0].x - penX, poly[0].y - penY);
        if (travel > 0.01) {
          penUpMm += travel;
          totalTimelineDist += travel;
          segments.push({
            layerIdx: l,
            color: layer.colorHex,
            x1: penX,
            y1: penY,
            x2: poly[0].x,
            y2: poly[0].y,
            len: travel,
            penDown: false,
            cumEnd: totalTimelineDist
          });
        }

        for (let k = 1; k < poly.length; k++) {
          const a = poly[k - 1];
          const b = poly[k];
          const d = Math.hypot(b.x - a.x, b.y - a.y);
          if (d < 1e-4) continue;
          penDownMm += d;
          totalTimelineDist += d;
          segments.push({
            layerIdx: l,
            color: layer.colorHex,
            x1: a.x,
            y1: a.y,
            x2: b.x,
            y2: b.y,
            len: d,
            penDown: true,
            cumEnd: totalTimelineDist
          });
        }

        const lastPt = poly[poly.length - 1];
        penX = lastPt.x;
        penY = lastPt.y;
      }
    }

    const estSeconds = Math.round(penDownMm / 45 + penUpMm / 120 + pathCount * 0.08);
    const computeMs = Math.round(performance.now() - t0);

    plotData = {
      layers,
      segments,
      totalTimelineDist,
      pathCount,
      nodeCount,
      penDownMm,
      penUpMm,
      estSeconds,
      computeMs
    };

    updateTelemetryUI();

    if (reducedMotion) {
      animState.progress = 1;
      animState.playing = false;
    } else if (autoRestart) {
      animState.progress = 0;
      animState.playing = true;
    } else {
      animState.progress = clamp(animState.progress, 0, 1);
    }

    syncPlaybackUI();
    renderCanvas();
  }

  function scheduleRecompute(autoRestart) {
    clearTimeout(recomputeTimer);
    recomputeTimer = setTimeout(() => {
      rebuildSampleGrid();
      runVectorization(autoRestart);
    }, 35);
  }

  function updateTelemetryUI() {
    dom.computeTime.textContent = `${plotData.computeMs} ms`;
    dom.statPaths.textContent = plotData.pathCount.toLocaleString();
    dom.statDist.textContent = `${(plotData.penDownMm / 1000).toFixed(2)} m`;
    dom.statNodes.textContent = plotData.nodeCount.toLocaleString();

    const mins = Math.floor(plotData.estSeconds / 60);
    const secs = plotData.estSeconds % 60;
    dom.statTime.textContent = `${mins}:${secs < 10 ? '0' : ''}${secs}`;
  }

  // --- Canvas 2D Plotter & Virtual Gantry Renderer ---
  function resizeCanvasIfNeeded() {
    const rect = dom.stage.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const pad = 16;
    const availW = Math.max(240, rect.width - pad);
    const availH = Math.max(260, rect.height - pad);
    const aspect = SHEET_W / SHEET_H;

    let cssW = availW;
    let cssH = cssW / aspect;
    if (cssH > availH) {
      cssH = availH;
      cssW = cssH * aspect;
    }
    cssW = Math.floor(cssW);
    cssH = Math.floor(cssH);

    const targetW = Math.floor(cssW * dpr);
    const targetH = Math.floor(cssH * dpr);
    if (dom.canvas.width !== targetW || dom.canvas.height !== targetH) {
      dom.canvas.width = targetW;
      dom.canvas.height = targetH;
      dom.canvas.style.width = `${cssW}px`;
      dom.canvas.style.height = `${cssH}px`;
    }
    return { cssW, cssH, dpr };
  }

  function renderCanvas() {
    const { cssW, cssH, dpr } = resizeCanvasIfNeeded();
    ctx.save();
    ctx.scale(dpr, dpr);

    // Clear with subtle drop-shadow backdrop
    ctx.clearRect(0, 0, cssW, cssH);

    // Paper Sheet Background (#f7f5f2 + cotton rag grain)
    ctx.fillStyle = '#f7f5f2';
    ctx.fillRect(0, 0, cssW, cssH);

    const pat = ctx.createPattern(paperPatternCanvas, 'repeat');
    if (pat) {
      ctx.save();
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = pat;
      ctx.fillRect(0, 0, cssW, cssH);
      ctx.restore();
    }

    // Sheet border
    ctx.strokeStyle = '#cbc5b9';
    ctx.lineWidth = 1;
    ctx.strokeRect(0.5, 0.5, cssW - 1, cssH - 1);

    const pxPerMm = cssW / SHEET_W;
    const mPx = settings.marginMm * pxPerMm;

    // Optional Ghost Source Underlay
    if (settings.underlayOpacity > 0 && sourceImage) {
      ctx.save();
      ctx.globalAlpha = settings.underlayOpacity / 100;
      const availW = cssW - mPx * 2;
      const availH = cssH - mPx * 2;
      const srcW = sourceImage.naturalWidth || sourceImage.width;
      const srcH = sourceImage.naturalHeight || sourceImage.height;
      const sc = Math.min(availW / srcW, availH / srcH);
      const dw = srcW * sc;
      const dh = srcH * sc;
      ctx.drawImage(sourceImage, mPx + (availW - dw) * 0.5, mPx + (availH - dh) * 0.5, dw, dh);
      ctx.restore();
    }

    // Printable Margin Registration Crop Marks
    ctx.save();
    ctx.strokeStyle = 'rgba(28, 29, 32, 0.18)';
    ctx.lineWidth = 1;
    const tick = 7;
    const corners = [
      [mPx, mPx, 1, 1],
      [cssW - mPx, mPx, -1, 1],
      [mPx, cssH - mPx, 1, -1],
      [cssW - mPx, cssH - mPx, -1, -1]
    ];
    for (let i = 0; i < corners.length; i++) {
      const [cx, cy, sx, sy] = corners[i];
      ctx.beginPath();
      ctx.moveTo(cx, cy + sy * tick);
      ctx.lineTo(cx, cy);
      ctx.lineTo(cx + sx * tick, cy);
      ctx.stroke();
    }
    ctx.restore();

    // Draw Vector Segments up to current timeline progress
    const targetDist = animState.progress * plotData.totalTimelineDist;
    const segs = plotData.segments;
    let penX = settings.marginMm;
    let penY = settings.marginMm;
    let penIsDown = false;
    let activeColor = INK_PRESETS[settings.ink].primary;

    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const strokePx = Math.max(0.55, settings.strokeWidthMm * pxPerMm);

    // Batch contiguous pen-down segments of the same color for crisp, fast rendering
    let batchColor = null;
    let batchOpen = false;

    function flushBatch() {
      if (batchOpen) {
        ctx.stroke();
        batchOpen = false;
      }
    }

    // Optional faint pen-up travel lines first
    if (settings.showTravel) {
      ctx.save();
      ctx.strokeStyle = 'rgba(26, 69, 229, 0.12)';
      ctx.lineWidth = 0.65;
      ctx.setLineDash([2.5, 3]);
      ctx.beginPath();
      for (let i = 0; i < segs.length; i++) {
        const s = segs[i];
        const prevCum = s.cumEnd - s.len;
        if (prevCum >= targetDist) break;
        if (s.penDown) continue;
        const frac = s.cumEnd <= targetDist ? 1 : clamp((targetDist - prevCum) / s.len, 0, 1);
        const ex = s.x1 + (s.x2 - s.x1) * frac;
        const ey = s.y1 + (s.y2 - s.y1) * frac;
        ctx.moveTo(s.x1 * pxPerMm, s.y1 * pxPerMm);
        ctx.lineTo(ex * pxPerMm, ey * pxPerMm);
      }
      ctx.stroke();
      ctx.restore();
    }

    // Pen-down inked strokes
    ctx.save();
    ctx.globalAlpha = settings.ink === 'dual' ? 0.86 : 0.94;
    ctx.lineWidth = strokePx;

    for (let i = 0; i < segs.length; i++) {
      const s = segs[i];
      const prevCum = s.cumEnd - s.len;
      if (prevCum >= targetDist) break;

      const isFull = s.cumEnd <= targetDist;
      const frac = isFull ? 1 : clamp((targetDist - prevCum) / s.len, 0, 1);
      const ex = s.x1 + (s.x2 - s.x1) * frac;
      const ey = s.y1 + (s.y2 - s.y1) * frac;

      penX = ex;
      penY = ey;
      penIsDown = s.penDown;
      activeColor = s.color;

      if (!s.penDown) {
        flushBatch();
        continue;
      }

      if (!batchOpen || batchColor !== s.color) {
        flushBatch();
        batchColor = s.color;
        ctx.strokeStyle = batchColor;
        ctx.beginPath();
        ctx.moveTo(s.x1 * pxPerMm, s.y1 * pxPerMm);
        batchOpen = true;
      } else {
        // Ensure continuous subpath if jumped
        const prevSeg = segs[i - 1];
        if (!prevSeg || !prevSeg.penDown || Math.abs(prevSeg.x2 - s.x1) > 0.01 || Math.abs(prevSeg.y2 - s.y1) > 0.01) {
          ctx.moveTo(s.x1 * pxPerMm, s.y1 * pxPerMm);
        }
      }
      ctx.lineTo(ex * pxPerMm, ey * pxPerMm);
    }
    flushBatch();
    ctx.restore();

    // Virtual Pen-Plotter Gantry Overlay
    if (settings.showGantry && plotData.totalTimelineDist > 0) {
      const isComplete = animState.progress >= 0.9999;
      const gx = (isComplete ? 8 : penX) * pxPerMm;
      const gy = (isComplete ? 8 : penY) * pxPerMm;

      ctx.save();
      // Horizontal gantry rail
      ctx.strokeStyle = 'rgba(28, 29, 32, 0.14)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.lineTo(cssW, gy);
      ctx.stroke();

      // Subtle vertical carriage guide
      ctx.strokeStyle = 'rgba(28, 29, 32, 0.09)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, cssH);
      ctx.stroke();

      // Pen carriage ring
      ctx.fillStyle = penIsDown && !isComplete ? activeColor : '#8a8d94';
      ctx.beginPath();
      ctx.arc(gx, gy, 3.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = penIsDown && !isComplete ? activeColor : 'rgba(28, 29, 32, 0.5)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(gx, gy, penIsDown && !isComplete ? 8 : 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
  }

  // --- Animation Loop ---
  function tick(now) {
    if (!animState.lastFrameTime) animState.lastFrameTime = now;
    const dt = Math.min(0.05, (now - animState.lastFrameTime) / 1000);
    animState.lastFrameTime = now;

    if (animState.playing && plotData.totalTimelineDist > 0) {
      // Base plotter speed ~ 160 mm/s * speed multiplier
      const mmPerSec = 160 * settings.speed;
      animState.progress = clamp(
        animState.progress + (mmPerSec * dt) / plotData.totalTimelineDist,
        0,
        1
      );
      syncPlaybackUI();
      renderCanvas();

      if (animState.progress >= 1) {
        animState.playing = false;
        syncPlaybackUI();
      }
    }

    animState.rafId = requestAnimationFrame(tick);
  }

  function syncPlaybackUI() {
    const pct = Math.round(animState.progress * 100);
    dom.scrubRange.value = String(Math.round(animState.progress * 1000));
    dom.progressPct.textContent = `${pct}%`;

    const showPlay = !animState.playing;
    dom.iconPlay.hidden = !showPlay;
    dom.iconPause.hidden = showPlay;
    dom.btnPlay.setAttribute('aria-label', showPlay ? 'Play plotting animation' : 'Pause plotting animation');
  }

  // --- SVG Serialization & Export ---
  function buildPlotterSVG() {
    const lines = [
      '<?xml version="1.0" encoding="UTF-8"?>',
      `<svg xmlns="http://www.w3.org/2000/svg" width="${SHEET_W}mm" height="${SHEET_H}mm" viewBox="0 0 ${SHEET_W} ${SHEET_H}">`,
      `  <title>Plotter Hatch — ${escapeXml(sourceLabel)} (${settings.mode})</title>`
    ];

    for (let l = 0; l < plotData.layers.length; l++) {
      const layer = plotData.layers[l];
      if (!layer.paths.length) continue;
      lines.push(
        `  <g id="${layer.id}" fill="none" stroke="${layer.colorHex}" stroke-width="${settings.strokeWidthMm.toFixed(2)}" stroke-linecap="round" stroke-linejoin="round">`
      );
      for (let p = 0; p < layer.paths.length; p++) {
        const poly = layer.paths[p];
        if (poly.length < 2) continue;
        const cmds = [`M${poly[0].x.toFixed(2)} ${poly[0].y.toFixed(2)}`];
        for (let k = 1; k < poly.length; k++) {
          cmds.push(`L${poly[k].x.toFixed(2)} ${poly[k].y.toFixed(2)}`);
        }
        lines.push(`    <path d="${cmds.join(' ')}" />`);
      }
      lines.push('  </g>');
    }
    lines.push('</svg>');
    return lines.join('\n');
  }

  function escapeXml(str) {
    return String(str).replace(/[<>&"']/g, (c) => {
      switch (c) {
        case '<': return '&lt;';
        case '>': return '&gt;';
        case '&': return '&amp;';
        case '"': return '&quot;';
        default: return '&apos;';
      }
    });
  }

  function downloadSVG() {
    const svgText = buildPlotterSVG();
    const blob = new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const safeSlug = sourceLabel.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'plot';
    a.href = url;
    a.download = `plotter-hatch-${safeSlug}-${settings.mode}.svg`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast(`Exported ${a.download}`);
  }

  async function copySVG() {
    const svgText = buildPlotterSVG();
    try {
      await navigator.clipboard.writeText(svgText);
      showToast('SVG copied to clipboard');
    } catch (_) {
      showToast('Clipboard unavailable — use Download SVG');
    }
  }

  // --- Local Image Loading ---
  function loadLocalFile(file) {
    if (!file) return;
    const validTypes = ['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'];
    if (file.type && !validTypes.includes(file.type)) {
      showToast('Please drop a PNG, JPG, WebP, or SVG file');
      return;
    }

    if (customObjectUrl) {
      URL.revokeObjectURL(customObjectUrl);
      customObjectUrl = null;
    }

    const url = URL.createObjectURL(file);
    customObjectUrl = url;
    const img = new Image();
    img.onload = () => {
      sourceImage = img;
      isCustomFile = true;
      sourceLabel = file.name;
      dom.sourceInfo.textContent = `${img.naturalWidth}×${img.naturalHeight}px`;
      dom.dropTitle.textContent = file.name;
      dom.dropSub.textContent = `Loaded locally (${img.naturalWidth}×${img.naturalHeight}px)`;
      dom.specimenBtns.forEach((b) => b.classList.remove('is-active'));
      rebuildSampleGrid();
      runVectorization(true);
      showToast('Loaded local image in browser');
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      customObjectUrl = null;
      showToast('Could not decode image file');
    };
    img.src = url;
  }

  function selectSpecimen(id, autoRestart) {
    settings.specimen = id;
    isCustomFile = false;
    const labels = {
      fern: 'Fern Study',
      ridge: 'Topo Ridge',
      lighthouse: 'Lighthouse'
    };
    sourceLabel = labels[id] || 'Specimen';
    sourceImage = generateSpecimenCanvas(id);
    dom.sourceInfo.textContent = 'Procedural';
    dom.dropTitle.textContent = 'Drop PNG, JPG, WebP, or SVG';
    dom.dropSub.textContent = 'or click to choose local file';

    dom.specimenBtns.forEach((b) => {
      b.classList.toggle('is-active', b.dataset.specimen === id);
    });
    saveSettings();
    rebuildSampleGrid();
    runVectorization(autoRestart);
  }

  // --- UI Synchronization & Event Binding ---
  function applySettingsToControls() {
    dom.modeTabs.forEach((tab) => {
      const active = tab.dataset.mode === settings.mode;
      tab.classList.toggle('is-active', active);
      tab.setAttribute('aria-selected', active ? 'true' : 'false');
    });

    dom.inkBtns.forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.ink === settings.ink);
    });
    dom.inkName.textContent = INK_PRESETS[settings.ink].label;

    dom.speedBtns.forEach((btn) => {
      btn.classList.toggle('is-active', Number(btn.dataset.speed) === settings.speed);
    });

    dom.sliderDensity.value = String(settings.density);
    dom.valDensity.textContent = `${settings.density}%`;

    dom.sliderContrast.value = String(settings.contrast);
    dom.valContrast.textContent = `${settings.contrast}%`;

    dom.sliderAmplitude.value = String(settings.amplitude);
    dom.valAmplitude.textContent = `${settings.amplitude}%`;

    dom.sliderStroke.value = String(settings.strokeWidthMm);
    dom.valStroke.textContent = `${Number(settings.strokeWidthMm).toFixed(2)} mm`;

    dom.sliderMargin.value = String(settings.marginMm);
    dom.valMargin.textContent = `${settings.marginMm} mm`;

    dom.sliderUnderlay.value = String(settings.underlayOpacity);
    dom.valUnderlay.textContent = `${settings.underlayOpacity}%`;

    dom.chkInvert.checked = Boolean(settings.invert);
    dom.chkTravel.checked = Boolean(settings.showTravel);
    dom.chkGantry.checked = Boolean(settings.showGantry);
  }

  function bindEvents() {
    // Specimen buttons
    dom.specimenBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        selectSpecimen(btn.dataset.specimen, true);
      });
    });

    // Algorithm mode tabs
    dom.modeTabs.forEach((tab) => {
      tab.addEventListener('click', () => {
        settings.mode = tab.dataset.mode;
        saveSettings();
        applySettingsToControls();
        runVectorization(true);
      });
    });

    // Ink buttons
    dom.inkBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        settings.ink = btn.dataset.ink;
        saveSettings();
        applySettingsToControls();
        runVectorization(false);
      });
    });

    // Sliders requiring vector recompute
    dom.sliderDensity.addEventListener('input', (e) => {
      settings.density = Number(e.target.value);
      dom.valDensity.textContent = `${settings.density}%`;
      saveSettings();
      scheduleRecompute(false);
    });

    dom.sliderContrast.addEventListener('input', (e) => {
      settings.contrast = Number(e.target.value);
      dom.valContrast.textContent = `${settings.contrast}%`;
      saveSettings();
      scheduleRecompute(false);
    });

    dom.sliderAmplitude.addEventListener('input', (e) => {
      settings.amplitude = Number(e.target.value);
      dom.valAmplitude.textContent = `${settings.amplitude}%`;
      saveSettings();
      scheduleRecompute(false);
    });

    dom.sliderMargin.addEventListener('input', (e) => {
      settings.marginMm = Number(e.target.value);
      dom.valMargin.textContent = `${settings.marginMm} mm`;
      saveSettings();
      scheduleRecompute(false);
    });

    // Visual-only sliders & toggles (instant render, no recompute)
    dom.sliderStroke.addEventListener('input', (e) => {
      settings.strokeWidthMm = Number(e.target.value);
      dom.valStroke.textContent = `${settings.strokeWidthMm.toFixed(2)} mm`;
      saveSettings();
      renderCanvas();
    });

    dom.sliderUnderlay.addEventListener('input', (e) => {
      settings.underlayOpacity = Number(e.target.value);
      dom.valUnderlay.textContent = `${settings.underlayOpacity}%`;
      saveSettings();
      renderCanvas();
    });

    dom.chkInvert.addEventListener('change', (e) => {
      settings.invert = e.target.checked;
      saveSettings();
      scheduleRecompute(false);
    });

    dom.chkTravel.addEventListener('change', (e) => {
      settings.showTravel = e.target.checked;
      saveSettings();
      renderCanvas();
    });

    dom.chkGantry.addEventListener('change', (e) => {
      settings.showGantry = e.target.checked;
      saveSettings();
      renderCanvas();
    });

    // Playback controls
    dom.btnPlay.addEventListener('click', () => {
      if (animState.progress >= 1) {
        animState.progress = 0;
        animState.playing = true;
      } else {
        animState.playing = !animState.playing;
      }
      syncPlaybackUI();
      renderCanvas();
    });

    dom.btnRestart.addEventListener('click', () => {
      animState.progress = 0;
      animState.playing = true;
      syncPlaybackUI();
      renderCanvas();
    });

    dom.btnComplete.addEventListener('click', () => {
      animState.progress = 1;
      animState.playing = false;
      syncPlaybackUI();
      renderCanvas();
    });

    dom.speedBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        settings.speed = Number(btn.dataset.speed);
        saveSettings();
        applySettingsToControls();
      });
    });

    dom.scrubRange.addEventListener('input', (e) => {
      animState.playing = false;
      animState.progress = Number(e.target.value) / 1000;
      syncPlaybackUI();
      renderCanvas();
    });

    // File input & Drag-and-Drop
    dom.dropZone.addEventListener('click', () => dom.fileInput.click());
    dom.dropZone.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        dom.fileInput.click();
      }
    });

    dom.fileInput.addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (file) loadLocalFile(file);
      dom.fileInput.value = '';
    });

    let dragDepth = 0;
    window.addEventListener('dragenter', (e) => {
      e.preventDefault();
      dragDepth++;
      dom.dropZone.classList.add('is-dragover');
      dom.dragOverlay.classList.add('is-visible');
    });

    window.addEventListener('dragover', (e) => {
      e.preventDefault();
    });

    window.addEventListener('dragleave', (e) => {
      e.preventDefault();
      dragDepth = Math.max(0, dragDepth - 1);
      if (dragDepth === 0) {
        dom.dropZone.classList.remove('is-dragover');
        dom.dragOverlay.classList.remove('is-visible');
      }
    });

    window.addEventListener('drop', (e) => {
      e.preventDefault();
      dragDepth = 0;
      dom.dropZone.classList.remove('is-dragover');
      dom.dragOverlay.classList.remove('is-visible');
      const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (file) loadLocalFile(file);
    });

    // Export & Reset
    dom.btnDownloadSvg.addEventListener('click', downloadSVG);
    dom.btnCopySvg.addEventListener('click', copySVG);
    dom.btnReset.addEventListener('click', () => {
      settings = { ...DEFAULT_SETTINGS };
      saveSettings();
      applySettingsToControls();
      selectSpecimen(settings.specimen, true);
      showToast('Studio reset to defaults');
    });

    // Keyboard shortcuts
    window.addEventListener('keydown', (e) => {
      if (e.code === 'Space' && !['INPUT', 'TEXTAREA', 'BUTTON'].includes(document.activeElement.tagName)) {
        e.preventDefault();
        dom.btnPlay.click();
      }
    });

    window.addEventListener('resize', renderCanvas);
  }

  // --- Boot ---
  function init() {
    applySettingsToControls();
    bindEvents();
    selectSpecimen(settings.specimen, !reducedMotion);
    animState.rafId = requestAnimationFrame(tick);
  }

  init();
})();
