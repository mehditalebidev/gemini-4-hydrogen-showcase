(() => {
  'use strict';

  // --- Constants & Storage Keys ---
  const STORAGE_KEY = 'gemini-4-hydrogen:tumbler-vault:stats';

  const Y_BIBLE_TOP = 54;
  const Y_SHEAR = 166;
  const Y_KEY_TIP_REST = 248;
  const MAX_LIFT = 62;
  const DRIVER_LEN = 48;
  const KEY_BITTING_POOL = [34, 39, 44, 49, 54, 59];

  const TENSION_MIN_BIND = 20;
  const TENSION_MAX_BIND = 84;
  const COUNTER_ROT_MIN = 12;
  const COUNTER_ROT_MAX = 44;

  const GRADES = [
    {
      id: '1',
      badge: 'GRADE I',
      name: 'Brass Padlock',
      chambers: 4,
      types: ['standard', 'standard', 'standard', 'standard'],
      oversetTol: 8.0,
      dropExtraOnOverset: false,
      sub: '4 Standard Pins · Single Shear Click'
    },
    {
      id: '2',
      badge: 'GRADE II',
      name: 'Shop Deadbolt',
      chambers: 5,
      types: ['standard', 'standard', 'standard', 'spool', 'spool'],
      oversetTol: 7.5,
      dropExtraOnOverset: false,
      sub: '3 Standard + 2 Spool Pins · False Set & Counter-Rotation'
    },
    {
      id: '3',
      badge: 'GRADE III',
      name: "Watchmaker's Cabinet",
      chambers: 5,
      types: ['spool', 'spool', 'serrated', 'serrated', 'serrated'],
      oversetTol: 7.0,
      dropExtraOnOverset: false,
      sub: '2 Spool + 3 Serrated Pins · Micro-Ticks vs True Shear'
    },
    {
      id: '4',
      badge: 'GRADE IV',
      name: 'Diplomatic Briefcase',
      chambers: 6,
      types: ['standard', 'standard', 'spool', 'spool', 'serrated', 'serrated'],
      oversetTol: 6.5,
      dropExtraOnOverset: true,
      sub: '6 Mixed Security Pins · Tighter Shear Tolerance'
    },
    {
      id: '5',
      badge: 'GRADE V',
      name: 'Reserve Bank Vault',
      chambers: 7,
      types: ['standard', 'spool', 'spool', 'spool', 'serrated', 'serrated', 'serrated'],
      oversetTol: 6.2,
      dropExtraOnOverset: true,
      sub: '7 High-Security Pins · Precision Tension Discipline'
    },
    {
      id: 'daily',
      badge: 'DAILY VAULT',
      name: 'Daily Vault',
      chambers: 6,
      types: ['standard', 'spool', 'spool', 'serrated', 'serrated', 'serrated'],
      oversetTol: 6.5,
      dropExtraOnOverset: true,
      sub: '6-Pin Daily Seeded Challenge · Deterministic Bitting'
    }
  ];

  // --- Deterministic PRNG for Daily Vault & Reproducible Bitting ---
  function getTodayDateString() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function hashString(str) {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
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

  function shuffleWithRng(arr, rng) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  }

  // --- LocalStorage Persistence ---
  function loadStats() {
    const fallback = {
      bestTimes: {},
      totalCracked: 0,
      dailyStreak: 0,
      lastDailyDate: null,
      soundEnabled: true,
      blindMode: false
    };
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      return {
        bestTimes: parsed.bestTimes && typeof parsed.bestTimes === 'object' ? parsed.bestTimes : {},
        totalCracked: Number(parsed.totalCracked) || 0,
        dailyStreak: Number(parsed.dailyStreak) || 0,
        lastDailyDate: typeof parsed.lastDailyDate === 'string' ? parsed.lastDailyDate : null,
        soundEnabled: parsed.soundEnabled !== false,
        blindMode: Boolean(parsed.blindMode)
      };
    } catch {
      return fallback;
    }
  }

  function saveStats() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(stats));
    } catch {
      // Storage unavailable (private browsing / quota)
    }
  }

  // --- Procedural Web Audio Synthesizer ---
  class LockAudio {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.noiseBuf = null;
      this.enabled = true;
      this.lastScrapeTime = 0;
      this.lastSpringTime = 0;
      this.lastCreakTime = 0;
    }

    ensure() {
      if (!this.enabled) return null;
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.48;
        this.master.connect(this.ctx.destination);

        // 0.35s white noise buffer for metallic transients & scrapes
        const len = Math.floor(this.ctx.sampleRate * 0.35);
        this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const data = this.noiseBuf.getChannelData(0);
        for (let i = 0; i < len; i++) {
          data[i] = Math.random() * 2 - 1;
        }
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    playNoiseBurst(freq, q, duration, gainVal, type = 'bandpass') {
      const ctx = this.ensure();
      if (!ctx || !this.noiseBuf) return;
      const now = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuf;

      const filter = ctx.createBiquadFilter();
      filter.type = type;
      filter.frequency.setValueAtTime(freq, now);
      filter.Q.setValueAtTime(q, now);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(gainVal, now + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      src.connect(filter);
      filter.connect(g);
      g.connect(this.master);
      src.start(now);
      src.stop(now + duration + 0.02);
    }

    playTone(freqStart, freqEnd, duration, gainVal, oscType = 'triangle') {
      const ctx = this.ensure();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      osc.type = oscType;
      osc.frequency.setValueAtTime(freqStart, now);
      if (freqEnd !== freqStart) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);
      }
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(gainVal, now + 0.003);
      g.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(g);
      g.connect(this.master);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    }

    playPickMove() {
      this.playNoiseBurst(2600, 4.5, 0.028, 0.14);
      this.playTone(950, 720, 0.022, 0.05, 'sine');
    }

    playSpringProbe() {
      const ctx = this.ensure();
      if (!ctx) return;
      if (ctx.currentTime - this.lastSpringTime < 0.09) return;
      this.lastSpringTime = ctx.currentTime;
      this.playNoiseBurst(1600, 2.2, 0.045, 0.07);
      this.playTone(390, 440, 0.04, 0.035, 'triangle');
    }

    playBindScrape() {
      const ctx = this.ensure();
      if (!ctx) return;
      if (ctx.currentTime - this.lastScrapeTime < 0.08) return;
      this.lastScrapeTime = ctx.currentTime;
      this.playNoiseBurst(1150, 5.5, 0.06, 0.16);
      this.playTone(210, 180, 0.055, 0.06, 'sawtooth');
    }

    playSerrationTick() {
      this.playNoiseBurst(3700, 6.0, 0.032, 0.25);
      this.playTone(2350, 1500, 0.03, 0.14, 'triangle');
    }

    playShearClick() {
      // Solid brass-on-steel shear click: crisp transient + hollow body resonance
      this.playNoiseBurst(2100, 3.8, 0.045, 0.34);
      this.playTone(1350, 880, 0.055, 0.22, 'triangle');
      this.playTone(320, 160, 0.065, 0.18, 'sine');
    }

    playFalseSetClunk() {
      this.playNoiseBurst(780, 2.5, 0.09, 0.38);
      this.playTone(260, 115, 0.11, 0.32, 'triangle');
      this.playTone(980, 620, 0.05, 0.14, 'sine');
    }

    playCounterRotateCreak() {
      const ctx = this.ensure();
      if (!ctx) return;
      if (ctx.currentTime - this.lastCreakTime < 0.11) return;
      this.lastCreakTime = ctx.currentTime;
      this.playNoiseBurst(920, 4.8, 0.055, 0.12);
      this.playTone(310, 265, 0.05, 0.06, 'sine');
    }

    playOversetRattle() {
      this.playNoiseBurst(1400, 1.8, 0.14, 0.36);
      this.playTone(460, 140, 0.13, 0.24, 'sawtooth');
      setTimeout(() => {
        this.playNoiseBurst(2400, 3.0, 0.06, 0.18);
      }, 65);
    }

    playUnlockSnap() {
      // Heavy spring bolt throw + satisfying metallic chord
      this.playNoiseBurst(1800, 2.0, 0.12, 0.45);
      this.playTone(190, 95, 0.18, 0.35, 'triangle');
      setTimeout(() => {
        this.playNoiseBurst(3100, 3.5, 0.09, 0.32);
        this.playTone(587.33, 587.33, 0.28, 0.14, 'sine');
        this.playTone(880, 880, 0.34, 0.12, 'sine');
      }, 85);
      setTimeout(() => {
        this.playTone(1174.66, 1174.66, 0.42, 0.1, 'sine');
      }, 170);
    }
  }

  // --- DOM References ---
  const elGradeTabs = document.getElementById('grade-tabs');
  const elVaultBadge = document.getElementById('vault-grade-badge');
  const elVaultName = document.getElementById('vault-name');
  const elVaultSub = document.getElementById('vault-sub');
  const elMetricPins = document.getElementById('metric-pins');
  const elMetricAngle = document.getElementById('metric-angle');
  const elMetricTime = document.getElementById('metric-time');
  const elTactilePill = document.getElementById('tactile-pill');
  const elTactileText = document.getElementById('tactile-text');
  const elPinPips = document.getElementById('pin-pips');

  const elSvgFrame = document.getElementById('svg-frame');
  const elLockSvg = document.getElementById('lock-svg');
  const elChambersLayer = document.getElementById('chambers-layer');
  const elLabelsLayer = document.getElementById('chamber-labels-layer');
  const elBlindShutter = document.getElementById('blind-shutter');
  const elHookPick = document.getElementById('hook-pick');
  const elPlugRotor = document.getElementById('plug-face-rotor');
  const elLockingBolt = document.getElementById('locking-bolt');
  const elShearLine = document.getElementById('shear-line');
  const elShearFlash = document.getElementById('shear-flash');
  const elDialTorque = document.getElementById('dial-torque-text');
  const elDialState = document.getElementById('dial-state-text');
  const elCutawayWrench = document.getElementById('cutaway-wrench');

  const elOnboardingCue = document.getElementById('onboarding-cue');
  const elVictoryOverlay = document.getElementById('victory-overlay');
  const elVictoryTitle = document.getElementById('victory-title');
  const elVictoryTime = document.getElementById('victory-time');
  const elVictoryBest = document.getElementById('victory-best');
  const elVictoryOversets = document.getElementById('victory-oversets');

  const elBtnMode = document.getElementById('btn-mode');
  const elModeLabel = document.getElementById('mode-label');
  const elBtnAudio = document.getElementById('btn-audio');
  const elAudioLabel = document.getElementById('audio-label');
  const elBtnManual = document.getElementById('btn-manual');
  const elManualDrawer = document.getElementById('manual-drawer');

  const elSliderTension = document.getElementById('slider-tension');
  const elTensionBadge = document.getElementById('tension-zone-badge');
  const elActiveChamberReadout = document.getElementById('active-chamber-readout');
  const elPickHeightReadout = document.getElementById('pick-height-readout');
  const elChamberQuickBtns = document.getElementById('chamber-quick-btns');
  const elBtnHoldLift = document.getElementById('btn-hold-lift');
  const elSliderLift = document.getElementById('slider-lift');

  const elStatTotal = document.getElementById('stat-total');
  const elStatStreak = document.getElementById('stat-streak');
  const elLedgerRecords = document.getElementById('ledger-records');

  // --- Application State ---
  const stats = loadStats();
  const audio = new LockAudio();
  audio.enabled = stats.soundEnabled;

  let currentGradeId = '1';
  let seedNonce = 1;
  let lock = null;

  // Dynamic input state
  const keysHeld = new Set();
  let pointerHoldLift = false;
  let manualLiftOverride = null; // when dragging precision slider or SVG directly
  let svgDragState = null;

  // Dynamic simulation state
  let tension = 0; // 0..100
  let activeChamber = 0;
  let pickX = 0;
  let pickLift = 0; // 0..MAX_LIFT
  let plugAngle = 0;
  let targetPlugAngle = 0;
  let boltSlide = 0;
  let shearFlashAlpha = 0;
  let shearFlashColor = '#3ee88b';
  let zeroTensionTimer = 0;
  let serrationStallTimer = 0;
  let timerRunning = false;
  let startPerfTime = 0;
  let elapsedMs = 0;
  let hasInteracted = false;
  let lastStatusMsg = '';
  let lastStatusTone = 'neutral';

  // SVG element cache for current lock chambers
  let chamberViews = [];

  // --- Lock Generation ---
  function createLock(gradeId) {
    const spec = GRADES.find((g) => g.id === gradeId) || GRADES[0];
    const isDaily = spec.id === 'daily';
    const today = getTodayDateString();
    const rng = isDaily
      ? mulberry32(hashString(`tumbler-vault-daily-${today}`))
      : mulberry32(hashString(`${spec.id}-${Date.now()}-${seedNonce++}-${Math.random()}`));

    const count = spec.chambers;
    const types = shuffleWithRng(spec.types, rng);
    const bindingOrder = shuffleWithRng(
      Array.from({ length: count }, (_, i) => i),
      rng
    );

    const span = 470;
    const step = span / count;

    const chambers = [];
    for (let i = 0; i < count; i++) {
      const cx = 235 + step * (i + 0.5);
      const bittingIdx = Math.floor(rng() * KEY_BITTING_POOL.length);
      const keyPinLen = KEY_BITTING_POOL[bittingIdx];
      const shearLift = (Y_KEY_TIP_REST - keyPinLen) - Y_SHEAR;
      const type = types[i];

      let serrations = [];
      if (type === 'serrated') {
        const serCount = count >= 7 ? 3 : 2;
        if (serCount === 2) {
          serrations = [Math.max(5, shearLift - 16), Math.max(8, shearLift - 7.5)];
        } else {
          serrations = [
            Math.max(4, shearLift - 20),
            Math.max(7, shearLift - 12.5),
            Math.max(10, shearLift - 5.5)
          ];
        }
      }

      chambers.push({
        index: i,
        cx,
        type,
        keyPinLen,
        driverLen: DRIVER_LEN,
        shearLift,
        falseSetLift: type === 'spool' ? Math.max(4, shearLift - 18.5) : 0,
        serrations,
        caughtSerrationIdx: -1,
        caughtSerrationLift: 0,
        inFalseSet: false,
        set: false,
        keyLift: 0,
        driverLift: 0,
        bindTouchCooldown: 0
      });
    }

    return {
      spec,
      isDaily,
      dailyDate: today,
      chambers,
      bindingOrder,
      oversetTol: spec.oversetTol,
      oversets: 0,
      unlocked: false
    };
  }

  // --- SVG Construction ---
  function svgEl(tag, attrs = {}) {
    const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [k, v] of Object.entries(attrs)) {
      el.setAttribute(k, String(v));
    }
    return el;
  }

  function buildSpringPoints(cx, topY, bottomY) {
    const coils = 7;
    const width = 9;
    const pts = [`${cx},${topY}`];
    const span = Math.max(6, bottomY - topY);
    const step = span / (coils * 2);
    for (let k = 1; k < coils * 2; k++) {
      const x = k % 2 === 1 ? cx - width : cx + width;
      const y = topY + k * step;
      pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
    }
    pts.push(`${cx},${bottomY.toFixed(1)}`);
    return pts.join(' ');
  }

  function buildDriverShape(ch) {
    const g = svgEl('g');
    const w = 22;
    const half = w / 2;
    const h = ch.driverLen;

    if (ch.type === 'standard') {
      g.appendChild(
        svgEl('rect', {
          x: -half,
          y: 0,
          width: w,
          height: h,
          rx: 2,
          fill: 'url(#grad-brass-pin)',
          stroke: '#6c4d10',
          'stroke-width': 1
        })
      );
    } else if (ch.type === 'spool') {
      // Spool: top flange 11px, narrow waist 26px, bottom flange 11px
      const waistW = 11;
      const hw = waistW / 2;
      const d = [
        `M ${-half} 0`,
        `L ${half} 0`,
        `L ${half} 11`,
        `L ${hw} 13`,
        `L ${hw} ${h - 13}`,
        `L ${half} ${h - 11}`,
        `L ${half} ${h}`,
        `L ${-half} ${h}`,
        `L ${-half} ${h - 11}`,
        `L ${-hw} ${h - 13}`,
        `L ${-hw} 13`,
        `L ${-half} 11 Z`
      ].join(' ');
      g.appendChild(
        svgEl('path', {
          d,
          fill: 'url(#grad-driver-spool)',
          stroke: '#5e420b',
          'stroke-width': 1
        })
      );
    } else {
      // Serrated driver pin with crisp grooves
      g.appendChild(
        svgEl('rect', {
          x: -half,
          y: 0,
          width: w,
          height: h,
          rx: 2,
          fill: 'url(#grad-driver-serrated)',
          stroke: '#4b5563',
          'stroke-width': 1
        })
      );
      const grooveYs = [16, 25, 34, 41];
      for (const gy of grooveYs) {
        g.appendChild(
          svgEl('rect', {
            x: -half,
            y: gy,
            width: w,
            height: 2.2,
            fill: '#1e242c'
          })
        );
      }
    }

    return g;
  }

  function buildKeyPinShape(ch) {
    const g = svgEl('g');
    const w = 22;
    const half = w / 2;
    const h = ch.keyPinLen;
    // Chamfered top + conical bottom tip that engages the hook pick
    const d = [
      `M ${-half + 2} 0`,
      `L ${half - 2} 0`,
      `L ${half} 3`,
      `L ${half} ${h - 8}`,
      `L 2.5 ${h}`,
      `L -2.5 ${h}`,
      `L ${-half} ${h - 8}`,
      `L ${-half} 3 Z`
    ].join(' ');

    g.appendChild(
      svgEl('path', {
        d,
        fill: 'url(#grad-brass-pin)',
        stroke: '#6c4d10',
        'stroke-width': 1
      })
    );
    return g;
  }

  function renderChamberDom() {
    elChambersLayer.innerHTML = '';
    elLabelsLayer.innerHTML = '';
    chamberViews = [];

    for (const ch of lock.chambers) {
      const cx = ch.cx;
      // Chamber bore in upper housing + plug
      elChambersLayer.appendChild(
        svgEl('rect', {
          x: cx - 15,
          y: Y_BIBLE_TOP - 4,
          width: 30,
          height: Y_KEY_TIP_REST - Y_BIBLE_TOP + 6,
          rx: 3,
          fill: 'url(#grad-chamber-bore)',
          stroke: '#272f3a',
          'stroke-width': 1
        })
      );

      // Helical spring
      const spring = svgEl('polyline', {
        fill: 'none',
        stroke: '#94a3b8',
        'stroke-width': 1.7,
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round'
      });
      elChambersLayer.appendChild(spring);

      // Driver pin group
      const driverGroup = buildDriverShape(ch);
      elChambersLayer.appendChild(driverGroup);

      // Key pin group
      const keyGroup = buildKeyPinShape(ch);
      elChambersLayer.appendChild(keyGroup);

      // Subtle shear marker dot per chamber
      const shearDot = svgEl('circle', {
        cx,
        cy: Y_SHEAR,
        r: 3.2,
        fill: '#2e3642',
        opacity: 0.75
      });
      elChambersLayer.appendChild(shearDot);

      // Active chamber column highlight along keyway bottom
      const colHighlight = svgEl('rect', {
        x: cx - 17,
        y: 274,
        width: 34,
        height: 18,
        rx: 4,
        fill: '#1b2028',
        stroke: '#323c4a',
        'stroke-width': 1
      });
      elLabelsLayer.appendChild(colHighlight);

      const labelText = svgEl('text', {
        x: cx,
        y: 286.5,
        'text-anchor': 'middle',
        fill: '#9aa5b4',
        'font-size': 10.5,
        'font-weight': 700,
        'font-family': 'ui-monospace, monospace'
      });
      labelText.textContent = String(ch.index + 1);
      elLabelsLayer.appendChild(labelText);

      // Transparent column hitbox for click/tap chamber selection & drag lifting
      const hitbox = svgEl('rect', {
        x: cx - 26,
        y: 44,
        width: 52,
        height: 254,
        fill: 'transparent',
        cursor: 'pointer'
      });
      hitbox.dataset.chamber = String(ch.index);
      elLabelsLayer.appendChild(hitbox);

      chamberViews.push({
        spring,
        driverGroup,
        keyGroup,
        shearDot,
        colHighlight,
        labelText
      });
    }
  }

  function renderGradeTabs() {
    elGradeTabs.innerHTML = '';
    for (const g of GRADES) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'grade-tab';
      btn.setAttribute('role', 'tab');
      const isSelected = g.id === currentGradeId;
      btn.setAttribute('aria-selected', String(isSelected));
      if (isSelected) btn.classList.add('is-active');
      if (g.id === 'daily') btn.classList.add('is-daily');

      const best = stats.bestTimes[g.id];
      const checkHtml = best
        ? `<span class="grade-check">✓ ${formatTime(best)}</span>`
        : '';
      const label = g.id === 'daily' ? `★ Daily Vault` : `${g.badge.replace('GRADE ', '')} · ${g.name}`;
      btn.innerHTML = `<span>${label}</span>${checkHtml}`;
      btn.addEventListener('click', () => {
        audio.ensure();
        selectGrade(g.id);
      });
      elGradeTabs.appendChild(btn);
    }
  }

  function renderChamberQuickButtons() {
    elChamberQuickBtns.innerHTML = '';
    elPinPips.innerHTML = '';
    for (const ch of lock.chambers) {
      const qBtn = document.createElement('button');
      qBtn.type = 'button';
      qBtn.className = 'chamber-q-btn';
      qBtn.textContent = String(ch.index + 1);
      qBtn.setAttribute('aria-label', `Chamber ${ch.index + 1}`);
      qBtn.addEventListener('click', () => {
        audio.ensure();
        setActiveChamber(ch.index);
      });
      elChamberQuickBtns.appendChild(qBtn);

      const pip = document.createElement('button');
      pip.type = 'button';
      pip.className = 'pin-pip';
      pip.textContent = String(ch.index + 1);
      pip.setAttribute('aria-label', `Jump to chamber ${ch.index + 1}`);
      pip.addEventListener('click', () => {
        audio.ensure();
        setActiveChamber(ch.index);
      });
      elPinPips.appendChild(pip);
    }
  }

  function renderLedger() {
    elStatTotal.textContent = String(stats.totalCracked);
    elStatStreak.textContent = `${stats.dailyStreak} ${stats.dailyStreak === 1 ? 'day' : 'days'}`;
    elLedgerRecords.innerHTML = '';
    for (const g of GRADES) {
      const row = document.createElement('div');
      row.className = 'ledger-row';
      const best = stats.bestTimes[g.id];
      row.innerHTML = `
        <span>${g.id === 'daily' ? '★ Daily Vault' : `${g.badge} · ${g.name}`}</span>
        <span class="mono">${best ? formatTime(best) : '—'}</span>
      `;
      elLedgerRecords.appendChild(row);
    }
  }

  // --- Helpers ---
  function formatTime(ms) {
    const totalTenths = Math.floor(ms / 100);
    const tenths = totalTenths % 10;
    const totalSecs = Math.floor(totalTenths / 10);
    const secs = totalSecs % 60;
    const mins = Math.floor(totalSecs / 60);
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
  }

  function clamp(v, min, max) {
    return Math.min(max, Math.max(min, v));
  }

  function setStatus(msg, tone = 'neutral') {
    if (msg === lastStatusMsg && tone === lastStatusTone) return;
    lastStatusMsg = msg;
    lastStatusTone = tone;
    elTactileText.textContent = msg;
    elTactilePill.className = 'tactile-pill';
    if (tone !== 'neutral') {
      elTactilePill.classList.add(`state-${tone}`);
    }
  }

  function markInteracted() {
    if (hasInteracted) return;
    hasInteracted = true;
    elOnboardingCue.classList.add('is-hidden');
  }

  function startTimerIfNeeded() {
    if (!timerRunning && !lock.unlocked) {
      timerRunning = true;
      startPerfTime = performance.now() - elapsedMs;
    }
  }

  function getActiveBindingChamberIndex() {
    for (const idx of lock.bindingOrder) {
      if (!lock.chambers[idx].set) return idx;
    }
    return -1;
  }

  function getFalseSetChamber() {
    return lock.chambers.find((c) => c.inFalseSet && !c.set) || null;
  }

  function setActiveChamber(idx) {
    const next = clamp(idx, 0, lock.chambers.length - 1);
    if (next !== activeChamber) {
      activeChamber = next;
      pickLift = 0;
      manualLiftOverride = null;
      elSliderLift.value = '0';
      audio.playPickMove();
      markInteracted();
    }
  }

  function setTensionValue(val) {
    const next = clamp(val, 0, 100);
    if (Math.abs(next - tension) > 0.1) {
      markInteracted();
      if (next > 5) startTimerIfNeeded();
    }
    tension = next;
    elSliderTension.value = String(Math.round(tension));
  }

  function triggerOverset(ch, reason) {
    lock.oversets += 1;
    audio.playOversetRattle();
    ch.set = false;
    ch.inFalseSet = false;
    ch.caughtSerrationIdx = -1;
    ch.caughtSerrationLift = 0;
    ch.keyLift = 0;
    ch.driverLift = 0;

    let extraMsg = '';
    if (lock.spec.dropExtraOnOverset) {
      // Drop one other already-set chamber to raise stakes on Grades IV/V/Daily
      const setPeers = lock.chambers.filter((c) => c.set && c.index !== ch.index);
      if (setPeers.length > 0) {
        const victim = setPeers[setPeers.length - 1];
        victim.set = false;
        victim.inFalseSet = false;
        victim.caughtSerrationIdx = -1;
        victim.caughtSerrationLift = 0;
        victim.driverLift = 0;
        extraMsg = ` & dropped #${victim.index + 1}`;
      }
    }

    pickLift = 0;
    manualLiftOverride = null;
    pointerHoldLift = false;
    elBtnHoldLift.classList.remove('is-lifting');
    elSliderLift.value = '0';

    shearFlashColor = '#e8534a';
    shearFlashAlpha = 1;
    elSvgFrame.classList.remove('shake-overset');
    void elSvgFrame.offsetWidth;
    elSvgFrame.classList.add('shake-overset');

    setStatus(`${reason} on Chamber ${ch.index + 1}${extraMsg}!`, 'overset');
  }

  function dropAllPinsForZeroTension() {
    let droppedAny = false;
    for (const ch of lock.chambers) {
      if (ch.set || ch.inFalseSet || ch.caughtSerrationIdx >= 0) {
        droppedAny = true;
      }
      ch.set = false;
      ch.inFalseSet = false;
      ch.caughtSerrationIdx = -1;
      ch.caughtSerrationLift = 0;
      ch.driverLift = Math.min(ch.driverLift, ch.keyLift);
    }
    if (droppedAny) {
      audio.playOversetRattle();
      setStatus('Tension dropped to 0% — set pins fell back down.', 'overset');
    }
  }

  function completeLock() {
    lock.unlocked = true;
    timerRunning = false;
    targetPlugAngle = 45;
    audio.playUnlockSnap();
    shearFlashColor = '#3ee88b';
    shearFlashAlpha = 1;
    setStatus('VAULT OPENED — All chambers cleared!', 'set');

    const finalMs = Math.max(100, Math.round(elapsedMs));
    const prevBest = stats.bestTimes[lock.spec.id];
    const isNewBest = !prevBest || finalMs < prevBest;
    if (isNewBest) {
      stats.bestTimes[lock.spec.id] = finalMs;
    }
    stats.totalCracked += 1;

    if (lock.isDaily) {
      const today = lock.dailyDate;
      if (stats.lastDailyDate !== today) {
        // Check yesterday for streak continuity
        const yDate = new Date();
        yDate.setDate(yDate.getDate() - 1);
        const yStr = `${yDate.getFullYear()}-${String(yDate.getMonth() + 1).padStart(2, '0')}-${String(yDate.getDate()).padStart(2, '0')}`;
        if (stats.lastDailyDate === yStr) {
          stats.dailyStreak += 1;
        } else {
          stats.dailyStreak = 1;
        }
        stats.lastDailyDate = today;
      }
    }

    saveStats();
    renderGradeTabs();
    renderLedger();

    elVictoryTitle.textContent = lock.isDaily
      ? `Daily Vault (${lock.dailyDate}) Cracked`
      : `${lock.spec.name} Cracked`;
    elVictoryTime.textContent = formatTime(finalMs);
    elVictoryBest.textContent = isNewBest
      ? `${formatTime(finalMs)} ★`
      : formatTime(stats.bestTimes[lock.spec.id]);
    elVictoryOversets.textContent = String(lock.oversets);

    const nextBtn = document.getElementById('btn-next-vault');
    const curIdx = GRADES.findIndex((g) => g.id === currentGradeId);
    nextBtn.textContent = curIdx < GRADES.length - 1 ? 'Next Vault →' : 'Replay Grade I →';

    setTimeout(() => {
      if (lock && lock.unlocked) {
        elVictoryOverlay.hidden = false;
      }
    }, 520);
  }

  // --- Load / Reset Grade ---
  function loadLock(gradeId) {
    currentGradeId = gradeId;
    lock = createLock(gradeId);
    activeChamber = 0;
    pickX = lock.chambers[0].cx;
    pickLift = 0;
    manualLiftOverride = null;
    tension = 0;
    plugAngle = 0;
    targetPlugAngle = 0;
    boltSlide = 0;
    shearFlashAlpha = 0;
    zeroTensionTimer = 0;
    serrationStallTimer = 0;
    timerRunning = false;
    elapsedMs = 0;
    pointerHoldLift = false;

    elSliderTension.value = '0';
    elSliderLift.value = '0';
    elBtnHoldLift.classList.remove('is-lifting');
    elVictoryOverlay.hidden = true;

    elVaultBadge.textContent = lock.isDaily ? `DAILY · ${lock.dailyDate}` : lock.spec.badge;
    elVaultBadge.classList.toggle('is-daily', lock.isDaily);
    elVaultName.textContent = lock.spec.name;
    elVaultSub.textContent = lock.spec.sub;

    renderGradeTabs();
    renderChamberDom();
    renderChamberQuickButtons();
    updateBlindModeVisual();
    setStatus('Apply Tension (W/↑ or slider), probe chambers (A/D or tap), then Lift (Space/Hold).', 'neutral');
  }

  function selectGrade(gradeId) {
    loadLock(gradeId);
  }

  function resetCurrentLock() {
    for (const ch of lock.chambers) {
      ch.caughtSerrationIdx = -1;
      ch.caughtSerrationLift = 0;
      ch.inFalseSet = false;
      ch.set = false;
      ch.keyLift = 0;
      ch.driverLift = 0;
    }
    lock.oversets = 0;
    lock.unlocked = false;
    activeChamber = 0;
    pickLift = 0;
    manualLiftOverride = null;
    tension = 0;
    plugAngle = 0;
    targetPlugAngle = 0;
    boltSlide = 0;
    elapsedMs = 0;
    timerRunning = false;
    zeroTensionTimer = 0;
    serrationStallTimer = 0;
    elSliderTension.value = '0';
    elSliderLift.value = '0';
    elVictoryOverlay.hidden = true;
    setStatus('Pins & tension reset. Apply torque to begin.', 'neutral');
  }

  function updateBlindModeVisual() {
    elBlindShutter.setAttribute('opacity', stats.blindMode ? '1' : '0');
    elBtnMode.setAttribute('aria-pressed', String(stats.blindMode));
    elModeLabel.textContent = stats.blindMode ? 'Blind Listen' : 'X-Ray Cutaway';
    const dot = elBtnMode.querySelector('.dot');
    dot.classList.toggle('is-blind', stats.blindMode);
  }

  function updateAudioButtonVisual() {
    elBtnAudio.setAttribute('aria-pressed', String(audio.enabled));
    elAudioLabel.textContent = audio.enabled ? 'Audio On' : 'Muted';
    document.getElementById('audio-wave-1').style.opacity = audio.enabled ? '1' : '0.2';
    document.getElementById('audio-wave-2').style.opacity = audio.enabled ? '1' : '0.2';
  }

  // --- Main Physics & Animation Loop ---
  let lastFrameTime = performance.now();

  function tick(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameTime) / 1000));
    lastFrameTime = now;

    if (timerRunning && !lock.unlocked) {
      elapsedMs = now - startPerfTime;
    }

    // 1. Keyboard Torque Ramp
    if (!lock.unlocked) {
      let torqueDelta = 0;
      if (keysHeld.has('KeyW') || keysHeld.has('ArrowUp')) torqueDelta += 52 * dt;
      if (keysHeld.has('KeyS') || keysHeld.has('ArrowDown')) torqueDelta -= 52 * dt;
      if (torqueDelta !== 0) {
        setTensionValue(tension + torqueDelta);
      }
    }

    // 2. Check Zero-Tension Pin Drop
    if (!lock.unlocked) {
      const hasAnyProgress = lock.chambers.some((c) => c.set || c.inFalseSet || c.caughtSerrationIdx >= 0);
      if (hasAnyProgress && tension < 8) {
        zeroTensionTimer += dt;
        if (zeroTensionTimer >= 0.24) {
          dropAllPinsForZeroTension();
          zeroTensionTimer = 0;
        }
      } else {
        zeroTensionTimer = 0;
      }
    }

    // 3. Pick Lift Control
    if (serrationStallTimer > 0) {
      serrationStallTimer = Math.max(0, serrationStallTimer - dt);
    }

    const holdingLiftKey = keysHeld.has('Space') || pointerHoldLift;
    if (!lock.unlocked) {
      const ch = lock.chambers[activeChamber];
      const activeBindIdx = getActiveBindingChamberIndex();
      const isBound = ch.index === activeBindIdx && tension >= TENSION_MIN_BIND && tension <= TENSION_MAX_BIND;

      if (manualLiftOverride !== null) {
        pickLift = clamp(manualLiftOverride, 0, MAX_LIFT);
        if (pickLift > 2) startTimerIfNeeded();
      } else if (holdingLiftKey) {
        startTimerIfNeeded();
        markInteracted();
        // Slow down smoothly on binding pins or during serration stalls for precision feel
        let liftSpeed = 48;
        if (isBound) liftSpeed = 30;
        if (ch.inFalseSet && tension > COUNTER_ROT_MAX) liftSpeed = 10;
        if (serrationStallTimer > 0) liftSpeed = 6;
        pickLift = clamp(pickLift + liftSpeed * dt, 0, MAX_LIFT);
        elSliderLift.value = String(((pickLift / MAX_LIFT) * 100).toFixed(1));
      } else {
        pickLift = Math.max(0, pickLift - 125 * dt);
        elSliderLift.value = String(((pickLift / MAX_LIFT) * 100).toFixed(1));
      }

      // 4. Pin Physics for Active Chamber
      const falseSetCh = getFalseSetChamber();
      const effectiveBindIdx = falseSetCh ? falseSetCh.index : activeBindIdx;
      const minBindNeeded = ch.inFalseSet ? COUNTER_ROT_MIN : TENSION_MIN_BIND;
      const inBindWindow = tension >= minBindNeeded && tension <= TENSION_MAX_BIND;
      const isOverTorqued = tension > TENSION_MAX_BIND;

      ch.keyLift = pickLift;

      // Over-torque jam risk on high lift
      if (isOverTorqued && pickLift > 14 && ch.index === effectiveBindIdx) {
        audio.playBindScrape();
        setStatus(`Over-torqued (${Math.round(tension)}%)! Ease tension below 84% to avoid jamming.`, 'overset');
        if (pickLift > ch.shearLift - 2) {
          triggerOverset(ch, 'Over-torque jam');
        }
      } else if (ch.set) {
        // Already set: key pin moves freely up to shear line; pushing past oversets
        ch.driverLift = ch.shearLift;
        if (pickLift > ch.shearLift + lock.oversetTol && tension >= 14 && serrationStallTimer <= 0) {
          triggerOverset(ch, 'Overset');
        } else if (pickLift > 4 && serrationStallTimer <= 0) {
          setStatus(`Chamber ${ch.index + 1} already set — feels light & loose.`, 'set');
        }
      } else if (ch.index === effectiveBindIdx && inBindWindow) {
        // Active binding chamber!
        if (pickLift > ch.driverLift) {
          // Spool false-set gate check
          if (ch.type === 'spool') {
            if (!ch.inFalseSet && pickLift >= ch.falseSetLift) {
              ch.inFalseSet = true;
              ch.driverLift = ch.falseSetLift;
              audio.playFalseSetClunk();
              serrationStallTimer = 0.24;
              setStatus(
                `FALSE SET on Chamber ${ch.index + 1}! Ease tension (12%–44%) + Lift for counter-rotation.`,
                'false-set'
              );
            } else if (ch.inFalseSet) {
              if (tension > COUNTER_ROT_MAX) {
                // Too much tension to counter-rotate the spool lip
                ch.driverLift = Math.min(ch.shearLift - 4.5, Math.max(ch.driverLift, ch.falseSetLift));
                ch.keyLift = Math.min(pickLift, ch.driverLift);
                pickLift = ch.keyLift;
                audio.playBindScrape();
                setStatus(
                  `Spool lip locked at ${Math.round(tension)}% torque! Ease tension to 12%–44% while lifting.`,
                  'false-set'
                );
              } else if (tension >= COUNTER_ROT_MIN) {
                // Counter-rotating smoothly!
                ch.driverLift = pickLift;
                audio.playCounterRotateCreak();
                setStatus(`Counter-rotating Chamber ${ch.index + 1}... keep lifting gently!`, 'false-set');
                if (ch.driverLift >= ch.shearLift - 0.8 && ch.driverLift <= ch.shearLift + lock.oversetTol) {
                  ch.set = true;
                  ch.inFalseSet = false;
                  ch.driverLift = ch.shearLift;
                  serrationStallTimer = 0.32;
                  audio.playShearClick();
                  shearFlashColor = '#3ee88b';
                  shearFlashAlpha = 0.9;
                  setStatus(`Chamber ${ch.index + 1} spool cleared & SET!`, 'set');
                }
              }
            } else {
              // Lifting spool before reaching false set
              ch.driverLift = pickLift;
              if (pickLift > 3) {
                audio.playBindScrape();
                setStatus(`Chamber ${ch.index + 1} binding — lifting...`, 'bind');
              }
            }
          } else if (ch.type === 'serrated') {
            ch.driverLift = pickLift;
            // Check serration notches
            for (let s = 0; s < ch.serrations.length; s++) {
              if (s > ch.caughtSerrationIdx && ch.driverLift >= ch.serrations[s]) {
                ch.caughtSerrationIdx = s;
                ch.caughtSerrationLift = ch.serrations[s];
                serrationStallTimer = 0.16;
                plugAngle += 0.35;
                audio.playSerrationTick();
                setStatus(
                  `Chamber ${ch.index + 1} serration micro-tick (${s + 1}/${ch.serrations.length}) — keep lifting!`,
                  'bind'
                );
              }
            }
            if (ch.driverLift >= ch.shearLift - 0.8 && ch.driverLift <= ch.shearLift + lock.oversetTol) {
              ch.set = true;
              ch.driverLift = ch.shearLift;
              serrationStallTimer = 0.32;
              audio.playShearClick();
              shearFlashColor = '#3ee88b';
              shearFlashAlpha = 0.9;
              setStatus(`Chamber ${ch.index + 1} seated cleanly at shear!`, 'set');
            } else if (pickLift > 3 && ch.caughtSerrationIdx < 0) {
              audio.playBindScrape();
              setStatus(`Chamber ${ch.index + 1} binding — lift carefully past serrations.`, 'bind');
            }
          } else {
            // Standard pin
            ch.driverLift = pickLift;
            if (ch.driverLift >= ch.shearLift - 0.8 && ch.driverLift <= ch.shearLift + lock.oversetTol) {
              ch.set = true;
              ch.driverLift = ch.shearLift;
              serrationStallTimer = 0.32;
              audio.playShearClick();
              shearFlashColor = '#3ee88b';
              shearFlashAlpha = 0.9;
              setStatus(`Chamber ${ch.index + 1} SET! Crisp shear click.`, 'set');
            } else if (pickLift > 3) {
              audio.playBindScrape();
              setStatus(`Chamber ${ch.index + 1} binding — lift to shear line.`, 'bind');
            }
          }

          // Check overset if user continues lifting past shear+tol
          if (ch.keyLift > ch.shearLift + lock.oversetTol && (!ch.set || serrationStallTimer <= 0)) {
            triggerOverset(ch, 'Overset');
          }
        } else if (pickLift > 3 && ch.index === effectiveBindIdx) {
          audio.playBindScrape();
          setStatus(`Chamber ${ch.index + 1} feels tight & binding.`, 'bind');
        }
      } else {
        // Non-binding or insufficient tension: springy behavior
        if (!ch.set) {
          ch.driverLift = Math.max(pickLift, ch.caughtSerrationLift || 0);
          if (ch.inFalseSet) ch.driverLift = Math.max(ch.driverLift, ch.falseSetLift);
        }
        if (pickLift > 4) {
          audio.playSpringProbe();
          if (tension < TENSION_MIN_BIND) {
            setStatus(`Chamber ${ch.index + 1} springy — apply ≥20% tension to bind pins.`, 'neutral');
          } else {
            setStatus(`Chamber ${ch.index + 1} springy (not binding yet). Probe another chamber.`, 'neutral');
          }
        }
      }

      // 5. Passive relaxation for all chambers
      for (const other of lock.chambers) {
        if (other.index !== activeChamber) {
          other.keyLift = Math.max(0, other.keyLift - 140 * dt);
        }
        if (other.set) {
          other.driverLift = other.shearLift;
        } else if (other.inFalseSet) {
          other.driverLift = Math.max(other.keyLift, other.falseSetLift);
        } else if (other.caughtSerrationIdx >= 0 && tension >= 15) {
          other.driverLift = Math.max(other.keyLift, other.caughtSerrationLift);
        } else if (other.index !== activeChamber) {
          other.driverLift = other.keyLift;
        }
      }

      // Check victory
      if (lock.chambers.every((c) => c.set)) {
        completeLock();
      }
    }

    // 6. Compute Target Plug Angle & Bolt Throw
    if (lock.unlocked) {
      targetPlugAngle = 45;
      boltSlide += (-40 - boltSlide) * Math.min(1, dt * 14);
    } else {
      const setCount = lock.chambers.filter((c) => c.set).length;
      const falseSetCh = getFalseSetChamber();
      if (falseSetCh && tension >= 8) {
        // Dramatic 6° false set; counter-rotates smoothly back toward 2° as it climbs to shear
        const progress = clamp(
          (falseSetCh.driverLift - falseSetCh.falseSetLift) /
            Math.max(1, falseSetCh.shearLift - falseSetCh.falseSetLift),
          0,
          1
        );
        targetPlugAngle = 6.0 - progress * 3.8;
      } else if (tension >= 12) {
        targetPlugAngle = (setCount / lock.chambers.length) * 2.4 + (tension / 100) * 0.6;
      } else {
        targetPlugAngle = 0;
      }
      boltSlide += (0 - boltSlide) * Math.min(1, dt * 10);
    }
    plugAngle += (targetPlugAngle - plugAngle) * Math.min(1, dt * 16);

    // 7. Smooth Pick Horizontal Glide
    const targetPickX = lock.chambers[activeChamber].cx;
    pickX += (targetPickX - pickX) * Math.min(1, dt * 22);

    if (shearFlashAlpha > 0) {
      shearFlashAlpha = Math.max(0, shearFlashAlpha - dt * 2.6);
    }

    renderFrame();
    requestAnimationFrame(tick);
  }

  function renderFrame() {
    // Update SVG Chambers
    const activeBindIdx = getActiveBindingChamberIndex();

    for (let i = 0; i < lock.chambers.length; i++) {
      const ch = lock.chambers[i];
      const view = chamberViews[i];

      const keyBottomY = Y_KEY_TIP_REST - ch.keyLift;
      const keyTopY = keyBottomY - ch.keyPinLen;
      const driverBottomY = (Y_KEY_TIP_REST - ch.keyPinLen) - ch.driverLift;
      const driverTopY = driverBottomY - ch.driverLen;

      view.keyGroup.setAttribute('transform', `translate(${ch.cx}, ${keyTopY.toFixed(2)})`);
      view.driverGroup.setAttribute('transform', `translate(${ch.cx}, ${driverTopY.toFixed(2)})`);
      view.spring.setAttribute('points', buildSpringPoints(ch.cx, Y_BIBLE_TOP, Math.max(Y_BIBLE_TOP + 6, driverTopY)));

      if (ch.set) {
        view.shearDot.setAttribute('fill', '#3ee88b');
        view.shearDot.setAttribute('opacity', '1');
      } else if (ch.inFalseSet) {
        view.shearDot.setAttribute('fill', '#f2a93b');
        view.shearDot.setAttribute('opacity', '1');
      } else {
        view.shearDot.setAttribute('fill', '#2e3642');
        view.shearDot.setAttribute('opacity', '0.7');
      }

      const isCurrent = i === activeChamber;
      view.colHighlight.setAttribute('stroke', isCurrent ? '#e5b94c' : ch.set ? '#3ee88b' : '#323c4a');
      view.colHighlight.setAttribute('fill', isCurrent ? 'rgba(229,185,76,0.16)' : '#1b2028');
      view.labelText.setAttribute('fill', isCurrent ? '#e5b94c' : ch.set ? '#3ee88b' : '#9aa5b4');
    }

    // Hook Pick position (tip aligned with pickX and keyBottomY)
    // Pick tip apex in SVG path is at x=277, y=245
    const pickDx = pickX - 277;
    const pickDy = -pickLift + 3;
    elHookPick.setAttribute('transform', `translate(${pickDx.toFixed(2)}, ${pickDy.toFixed(2)})`);

    // Plug End-Face Rotation & Wrench Flex
    const flexAngle = (tension / 100) * 1.8;
    elPlugRotor.setAttribute('transform', `rotate(${(plugAngle + flexAngle).toFixed(2)} 92 176)`);
    elCutawayWrench.setAttribute('transform', `translate(0, ${(flexAngle * 0.8).toFixed(2)})`);
    elLockingBolt.setAttribute('transform', `translate(${boltSlide.toFixed(2)}, 0)`);

    // Shear Flash
    elShearFlash.setAttribute('stroke', shearFlashColor);
    elShearFlash.setAttribute('opacity', shearFlashAlpha.toFixed(2));
    elShearLine.setAttribute('stroke', lock.unlocked ? '#3ee88b' : '#8b96a6');

    // Dial Telemetry
    elDialTorque.textContent = `TORQUE ${Math.round(tension)}%`;
    if (lock.unlocked) {
      elDialState.textContent = 'UNLOCKED';
      elDialState.setAttribute('fill', '#3ee88b');
    } else if (getFalseSetChamber()) {
      elDialState.textContent = 'FALSE SET';
      elDialState.setAttribute('fill', '#f2a93b');
    } else if (tension >= TENSION_MIN_BIND && tension <= TENSION_MAX_BIND && activeBindIdx >= 0) {
      elDialState.textContent = 'BINDING';
      elDialState.setAttribute('fill', '#e5b94c');
    } else if (tension > TENSION_MAX_BIND) {
      elDialState.textContent = 'OVER-TORQUE';
      elDialState.setAttribute('fill', '#e8534a');
    } else {
      elDialState.textContent = 'LOCKED';
      elDialState.setAttribute('fill', '#6b7686');
    }

    // Top Telemetry Bar
    const setCount = lock.chambers.filter((c) => c.set).length;
    elMetricPins.textContent = `${setCount} / ${lock.chambers.length}`;
    elMetricAngle.textContent = `${plugAngle.toFixed(1)}°`;
    elMetricAngle.classList.toggle('is-false-set', Boolean(getFalseSetChamber()) && !lock.unlocked);
    elMetricAngle.classList.toggle('is-unlocked', lock.unlocked);
    elMetricTime.textContent = formatTime(elapsedMs);

    // Tension Badge
    const tRound = Math.round(tension);
    elTensionBadge.className = 'zone-badge';
    if (tRound === 0) {
      elTensionBadge.textContent = 'Idle (0%)';
    } else if (tRound < TENSION_MIN_BIND) {
      elTensionBadge.textContent = `Light (${tRound}%)`;
      if (getFalseSetChamber() && tRound >= COUNTER_ROT_MIN) {
        elTensionBadge.textContent = `Counter-Rot (${tRound}%)`;
        elTensionBadge.classList.add('is-counter');
      }
    } else if (tRound <= COUNTER_ROT_MAX && getFalseSetChamber()) {
      elTensionBadge.textContent = `Counter-Rot (${tRound}%)`;
      elTensionBadge.classList.add('is-counter');
    } else if (tRound <= TENSION_MAX_BIND) {
      elTensionBadge.textContent = `Binding (${tRound}%)`;
      elTensionBadge.classList.add('is-bind');
    } else {
      elTensionBadge.textContent = `Over-Torque (${tRound}%)`;
      elTensionBadge.classList.add('is-over');
    }

    // Pick Readouts
    elActiveChamberReadout.textContent = `Chamber ${activeChamber + 1}`;
    elPickHeightReadout.textContent = `Lift ${Math.round((pickLift / MAX_LIFT) * 100)}%`;

    // Chamber Quick Buttons & Pips
    const qBtns = elChamberQuickBtns.children;
    const pips = elPinPips.children;
    for (let i = 0; i < lock.chambers.length; i++) {
      const ch = lock.chambers[i];
      if (qBtns[i]) {
        qBtns[i].classList.toggle('is-active', i === activeChamber);
        qBtns[i].classList.toggle('is-set', ch.set);
      }
      if (pips[i]) {
        pips[i].classList.toggle('is-current', i === activeChamber);
        pips[i].classList.toggle('is-set', ch.set);
        pips[i].classList.toggle('is-false-set', ch.inFalseSet && !ch.set);
      }
    }
  }

  // --- Input Event Listeners ---
  function initEventListeners() {
    // Keyboard controls
    window.addEventListener('keydown', (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const tag = document.activeElement && document.activeElement.tagName;
      const inRange = tag === 'INPUT' && document.activeElement.type === 'range';

      if (e.code === 'Space') {
        if (tag === 'BUTTON') return; // let focused button activate naturally
        e.preventDefault();
        audio.ensure();
        keysHeld.add('Space');
        elBtnHoldLift.classList.add('is-lifting');
        return;
      }

      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code) && !inRange) {
        e.preventDefault();
      }

      audio.ensure();

      if (e.code === 'KeyA' || (!inRange && e.code === 'ArrowLeft')) {
        setActiveChamber(activeChamber - 1);
      } else if (e.code === 'KeyD' || (!inRange && e.code === 'ArrowRight')) {
        setActiveChamber(activeChamber + 1);
      } else if (e.code === 'KeyW' || (!inRange && e.code === 'ArrowUp')) {
        keysHeld.add(e.code);
      } else if (e.code === 'KeyS' || (!inRange && e.code === 'ArrowDown')) {
        keysHeld.add(e.code);
      } else if (e.key >= '1' && e.key <= '7') {
        const idx = Number(e.key) - 1;
        if (idx < lock.chambers.length) setActiveChamber(idx);
      } else if (e.code === 'KeyR') {
        resetCurrentLock();
      } else if (e.code === 'KeyX') {
        toggleBlindMode();
      } else if (e.code === 'KeyM') {
        toggleAudio();
      }
    });

    window.addEventListener('keyup', (e) => {
      keysHeld.delete(e.code);
      if (e.code === 'Space') {
        elBtnHoldLift.classList.remove('is-lifting');
      }
    });

    window.addEventListener('blur', () => {
      keysHeld.clear();
      pointerHoldLift = false;
      elBtnHoldLift.classList.remove('is-lifting');
    });

    // SVG Direct Interaction (Click chamber to select, drag up to lift, drag left dial for tension)
    function svgPoint(clientX, clientY) {
      const rect = elLockSvg.getBoundingClientRect();
      return {
        x: ((clientX - rect.left) / rect.width) * 860,
        y: ((clientY - rect.top) / rect.height) * 360
      };
    }

    elLockSvg.addEventListener('pointerdown', (e) => {
      if (lock.unlocked) return;
      audio.ensure();
      const pt = svgPoint(e.clientX, e.clientY);
      elLockSvg.setPointerCapture(e.pointerId);

      if (pt.x < 176) {
        // Tension dial drag
        svgDragState = {
          mode: 'tension',
          pointerId: e.pointerId,
          startY: pt.y,
          startTension: tension
        };
      } else {
        // Find nearest chamber
        let bestIdx = activeChamber;
        let bestDist = Infinity;
        for (const ch of lock.chambers) {
          const d = Math.abs(pt.x - ch.cx);
          if (d < bestDist) {
            bestDist = d;
            bestIdx = ch.index;
          }
        }
        setActiveChamber(bestIdx);
        svgDragState = {
          mode: 'lift',
          pointerId: e.pointerId,
          startY: pt.y,
          startLift: pickLift
        };
      }
    });

    elLockSvg.addEventListener('pointermove', (e) => {
      if (!svgDragState || svgDragState.pointerId !== e.pointerId) return;
      const pt = svgPoint(e.clientX, e.clientY);
      if (svgDragState.mode === 'tension') {
        const delta = (svgDragState.startY - pt.y) * 0.7;
        setTensionValue(svgDragState.startTension + delta);
      } else if (svgDragState.mode === 'lift') {
        const delta = (svgDragState.startY - pt.y) * 0.75;
        manualLiftOverride = clamp(svgDragState.startLift + delta, 0, MAX_LIFT);
        elSliderLift.value = String(((manualLiftOverride / MAX_LIFT) * 100).toFixed(1));
      }
    });

    const endSvgDrag = (e) => {
      if (!svgDragState || svgDragState.pointerId !== e.pointerId) return;
      if (svgDragState.mode === 'lift') {
        manualLiftOverride = null;
      }
      svgDragState = null;
    };
    elLockSvg.addEventListener('pointerup', endSvgDrag);
    elLockSvg.addEventListener('pointercancel', endSvgDrag);

    // Control Deck Sliders & Buttons
    elSliderTension.addEventListener('input', () => {
      audio.ensure();
      setTensionValue(Number(elSliderTension.value));
    });

    document.getElementById('btn-tension-down').addEventListener('click', () => {
      audio.ensure();
      setTensionValue(tension - 6);
    });

    document.getElementById('btn-tension-up').addEventListener('click', () => {
      audio.ensure();
      setTensionValue(tension + 6);
    });

    document.getElementById('btn-release-tension').addEventListener('click', () => {
      audio.ensure();
      setTensionValue(0);
    });

    document.getElementById('btn-prev-chamber').addEventListener('click', () => {
      audio.ensure();
      setActiveChamber(activeChamber - 1);
    });

    document.getElementById('btn-next-chamber').addEventListener('click', () => {
      audio.ensure();
      setActiveChamber(activeChamber + 1);
    });

    // Hold to Lift button
    elBtnHoldLift.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      audio.ensure();
      manualLiftOverride = null;
      pointerHoldLift = true;
      elBtnHoldLift.classList.add('is-lifting');
    });
    const releaseHoldLift = () => {
      pointerHoldLift = false;
      elBtnHoldLift.classList.remove('is-lifting');
    };
    elBtnHoldLift.addEventListener('pointerup', releaseHoldLift);
    elBtnHoldLift.addEventListener('pointerleave', releaseHoldLift);
    elBtnHoldLift.addEventListener('pointercancel', releaseHoldLift);

    // Precision Lift Slider
    elSliderLift.addEventListener('input', () => {
      audio.ensure();
      manualLiftOverride = (Number(elSliderLift.value) / 100) * MAX_LIFT;
      markInteracted();
    });
    elSliderLift.addEventListener('change', () => {
      // Keep manual override while dragged; double click or release button drops if desired,
      // wait: letting precision slider stay where user sets it is great for serration/spool micro-control!
      // When they switch chambers or press Hold/Space, manualLiftOverride clears cleanly.
    });

    // Header & Action Buttons
    function toggleBlindMode() {
      stats.blindMode = !stats.blindMode;
      saveStats();
      updateBlindModeVisual();
      setStatus(
        stats.blindMode
          ? 'Blind Listen Mode active — rely on sound, plug rotation, and tension feedback.'
          : 'X-Ray Cutaway active — internal pins & shear line visible.',
        'neutral'
      );
    }

    function toggleAudio() {
      audio.enabled = !audio.enabled;
      stats.soundEnabled = audio.enabled;
      saveStats();
      if (audio.enabled) audio.ensure();
      updateAudioButtonVisual();
    }

    elBtnMode.addEventListener('click', () => {
      audio.ensure();
      toggleBlindMode();
    });

    elBtnAudio.addEventListener('click', () => {
      toggleAudio();
    });

    elBtnManual.addEventListener('click', () => {
      const opening = elManualDrawer.hidden;
      elManualDrawer.hidden = !opening;
      elBtnManual.setAttribute('aria-expanded', String(opening));
    });

    document.getElementById('btn-reset').addEventListener('click', () => {
      audio.ensure();
      resetCurrentLock();
    });

    document.getElementById('btn-new-seed').addEventListener('click', () => {
      audio.ensure();
      loadLock(currentGradeId);
    });

    document.getElementById('btn-next-vault').addEventListener('click', () => {
      audio.ensure();
      const idx = GRADES.findIndex((g) => g.id === currentGradeId);
      const next = GRADES[(idx + 1) % GRADES.length];
      selectGrade(next.id);
    });

    document.getElementById('btn-replay-vault').addEventListener('click', () => {
      audio.ensure();
      loadLock(currentGradeId);
    });
  }

  // --- Boot ---
  updateAudioButtonVisual();
  renderLedger();
  loadLock('1');
  initEventListeners();
  requestAnimationFrame(tick);
})();
