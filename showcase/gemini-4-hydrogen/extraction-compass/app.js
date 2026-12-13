(function () {
  "use strict";

  const STORAGE_KEY_JOURNAL = "gemini-4-hydrogen:extraction-compass:journal";
  const STORAGE_KEY_STATE = "gemini-4-hydrogen:extraction-compass:state";

  const METHODS = {
    v60: {
      id: "v60",
      label: "V60 Pour-Over",
      shortTitle: "V60 Cutaway",
      mode: "filter",
      retention: 2.0,
      refGrind: 620,
      refTime: 165,
      refRatio: 16.0,
      kBase: 0.0085,
      channelThreshold: 430,
      idealEY: [19.0, 22.0],
      idealTDS: [1.25, 1.48],
      chartTDS: [0.95, 1.80],
      bounds: {
        dose: [10, 45, 0.5],
        water: [150, 750, 2],
        grind: [320, 1050, 5],
        temp: [85, 100, 0.5],
        time: [90, 300, 1]
      },
      defaults: {
        dose: 18,
        water: 288,
        grind: 620,
        temp: 94,
        roast: "light",
        time: 165
      }
    },
    espresso: {
      id: "espresso",
      label: "9-Bar Espresso",
      shortTitle: "9-Bar Portafilter",
      mode: "espresso",
      retention: 2.0,
      refGrind: 270,
      refTime: 28,
      refRatio: 4.0,
      kBase: 0.045,
      channelThreshold: 215,
      idealEY: [18.5, 21.8],
      idealTDS: [8.0, 11.5],
      chartTDS: [6.0, 13.0],
      bounds: {
        dose: [14, 24, 0.5],
        water: [48, 125, 1],
        grind: [180, 420, 5],
        temp: [85, 100, 0.5],
        time: [15, 50, 1]
      },
      defaults: {
        dose: 18,
        water: 72,
        grind: 270,
        temp: 93,
        roast: "medium",
        time: 28
      }
    },
    aeropress: {
      id: "aeropress",
      label: "AeroPress",
      shortTitle: "AeroPress Chamber",
      mode: "filter",
      retention: 1.85,
      refGrind: 540,
      refTime: 120,
      refRatio: 16.0,
      kBase: 0.0115,
      channelThreshold: 360,
      idealEY: [18.8, 22.0],
      idealTDS: [1.28, 1.54],
      chartTDS: [0.95, 1.80],
      bounds: {
        dose: [11, 30, 0.5],
        water: [120, 360, 2],
        grind: [300, 900, 5],
        temp: [85, 100, 0.5],
        time: [45, 240, 1]
      },
      defaults: {
        dose: 16,
        water: 256,
        grind: 540,
        temp: 92,
        roast: "medium",
        time: 120
      }
    },
    french_press: {
      id: "french_press",
      label: "French Press",
      shortTitle: "French Press Carafe",
      mode: "filter",
      retention: 2.0,
      refGrind: 880,
      refTime: 240,
      refRatio: 16.0,
      kBase: 0.0046,
      channelThreshold: 600,
      idealEY: [18.5, 21.8],
      idealTDS: [1.25, 1.50],
      chartTDS: [0.95, 1.80],
      bounds: {
        dose: [12, 60, 0.5],
        water: [180, 950, 5],
        grind: [520, 1100, 5],
        temp: [85, 100, 0.5],
        time: [120, 420, 1]
      },
      defaults: {
        dose: 22,
        water: 352,
        grind: 880,
        temp: 95,
        roast: "dark",
        time: 240
      }
    }
  };

  const ROAST_META = {
    light: { label: "Light", solubility: 0.90, hint: "Dense · 0.90× rate", bedColor: "#8b5734", rimColor: "#a86c43" },
    medium: { label: "Medium", solubility: 1.00, hint: "Balanced · 1.00× rate", bedColor: "#5c341d", rimColor: "#754428" },
    dark: { label: "Dark", solubility: 1.13, hint: "Porous · 1.13× rate", bedColor: "#331c10", rimColor: "#482817" }
  };

  const EY_MAX = 28.0;
  const CHART_EY_RANGE = [14.0, 26.0];
  const CHART_BOX = { x: 64, y: 24, w: 468, h: 316 };

  const SEED_RECIPES = [
    {
      id: "seed-guji-v60",
      bean: "Ethiopia Guji Washed — Lot #14",
      notes: "Jasmine blossom, white peach, bergamot sweetness",
      rating: 5,
      method: "v60",
      dose: 18,
      water: 288,
      grind: 620,
      temp: 94,
      roast: "light",
      time: 165,
      ey: 20.3,
      tds: 1.45,
      createdAt: "2026-12-10T09:15:00.000Z"
    },
    {
      id: "seed-huila-espresso",
      bean: "Colombia Huila Pink Bourbon",
      notes: "Toasted hazelnut, blood orange crema, syrupy finish",
      rating: 5,
      method: "espresso",
      dose: 18,
      water: 72,
      grind: 270,
      temp: 93,
      roast: "medium",
      time: 28,
      ey: 20.1,
      tds: 10.03,
      createdAt: "2026-12-11T14:20:00.000Z"
    },
    {
      id: "seed-kenya-aeropress",
      bean: "Kenya Nyeri AA — Othaya",
      notes: "Blackcurrant, raw cane sugar, crisp clean body",
      rating: 4,
      method: "aeropress",
      dose: 16,
      water: 256,
      grind: 540,
      temp: 92,
      roast: "medium",
      time: 120,
      ey: 20.6,
      tds: 1.46,
      createdAt: "2026-12-12T10:40:00.000Z"
    }
  ];

  // Application State
  const state = {
    method: "v60",
    dose: 18,
    water: 288,
    grind: 620,
    temp: 94,
    roast: "light",
    time: 165,
    trail: [],
    selectedRating: 4,
    timer: {
      running: false,
      elapsed: 0,
      rafId: null,
      lastTickMs: 0,
      lastCountdownBeep: -1
    },
    audio: {
      enabled: false,
      ctx: null,
      pumpGain: null,
      pumpOsc1: null,
      pumpOsc2: null,
      nextDripAt: 0
    }
  };

  // DOM References
  const el = {
    audioToggleBtn: document.getElementById("audioToggleBtn"),
    audioToggleLabel: document.getElementById("audioToggleLabel"),
    audioWave1: document.getElementById("audioWave1"),
    audioWave2: document.getElementById("audioWave2"),
    audioMuteSlash: document.getElementById("audioMuteSlash"),
    brewChartSvg: document.getElementById("brewChartSvg"),
    chartZones: document.getElementById("chartZones"),
    chartGrid: document.getElementById("chartGrid"),
    sweetSpotPolygon: document.getElementById("sweetSpotPolygon"),
    chartZoneLabels: document.getElementById("chartZoneLabels"),
    crosshairTrail: document.getElementById("crosshairTrail"),
    crosshairGroup: document.getElementById("crosshairGroup"),
    guideLineX: document.getElementById("guideLineX"),
    guideLineY: document.getElementById("guideLineY"),
    crosshairHalo: document.getElementById("crosshairHalo"),
    crosshairDot: document.getElementById("crosshairDot"),
    crosshairBadge: document.getElementById("crosshairBadge"),
    crosshairBadgeText: document.getElementById("crosshairBadgeText"),
    chartScaleSubtitle: document.getElementById("chartScaleSubtitle"),
    brewerStageTitle: document.getElementById("brewerStageTitle"),
    brewPhaseLabel: document.getElementById("brewPhaseLabel"),
    liquidColorPill: document.getElementById("liquidColorPill"),
    brewerStaticScene: document.getElementById("brewerStaticScene"),
    brewerAnimatedLayer: document.getElementById("brewerAnimatedLayer"),
    timerClockDisplay: document.getElementById("timerClockDisplay"),
    timerTargetDisplay: document.getElementById("timerTargetDisplay"),
    timerProgressFill: document.getElementById("timerProgressFill"),
    timerToggleBtn: document.getElementById("timerToggleBtn"),
    timerResetBtn: document.getElementById("timerResetBtn"),
    methodTabs: Array.from(document.querySelectorAll(".method-tab")),
    metricEy: document.getElementById("metricEy"),
    metricEyTarget: document.getElementById("metricEyTarget"),
    metricTds: document.getElementById("metricTds"),
    metricTdsTarget: document.getElementById("metricTdsTarget"),
    metricYield: document.getElementById("metricYield"),
    metricRatio: document.getElementById("metricRatio"),
    sensoryBadge: document.getElementById("sensoryBadge"),
    metricCupNote: document.getElementById("metricCupNote"),
    adviceText: document.getElementById("adviceText"),
    resetMethodBtn: document.getElementById("resetMethodBtn"),
    doseSlider: document.getElementById("doseSlider"),
    waterSlider: document.getElementById("waterSlider"),
    grindSlider: document.getElementById("grindSlider"),
    tempSlider: document.getElementById("tempSlider"),
    timeSlider: document.getElementById("timeSlider"),
    doseVal: document.getElementById("doseVal"),
    waterVal: document.getElementById("waterVal"),
    grindVal: document.getElementById("grindVal"),
    tempVal: document.getElementById("tempVal"),
    timeVal: document.getElementById("timeVal"),
    inlineRatioBadge: document.getElementById("inlineRatioBadge"),
    grindDesc: document.getElementById("grindDesc"),
    roastSolubilityHint: document.getElementById("roastSolubilityHint"),
    roastButtons: Array.from(document.querySelectorAll(".seg-btn[data-roast]")),
    chemSolids: document.getElementById("chemSolids"),
    chemRetained: document.getElementById("chemRetained"),
    chemChanneling: document.getElementById("chemChanneling"),
    chemBevRatio: document.getElementById("chemBevRatio"),
    journalForm: document.getElementById("journalForm"),
    beanNameInput: document.getElementById("beanNameInput"),
    tastingNotesInput: document.getElementById("tastingNotesInput"),
    starButtons: Array.from(document.querySelectorAll(".star-btn[data-star]")),
    journalCards: document.getElementById("journalCards"),
    exportJsonBtn: document.getElementById("exportJsonBtn"),
    exportMdBtn: document.getElementById("exportMdBtn")
  };

  function clamp(val, min, max) {
    return Math.min(max, Math.max(min, val));
  }

  function roundStep(val, step) {
    return Math.round(val / step) * step;
  }

  function formatTime(seconds) {
    const s = Math.max(0, Math.round(seconds));
    const mins = Math.floor(s / 60);
    const rem = s % 60;
    return `${mins}:${String(rem).padStart(2, "0")}`;
  }

  function describeGrind(um) {
    if (um <= 250) return "Fine Espresso";
    if (um <= 360) return "Espresso / Moka";
    if (um <= 500) return "Fine-Medium";
    if (um <= 680) return "Medium Pour-Over";
    if (um <= 850) return "Medium-Coarse";
    return "Coarse Immersion";
  }

  // Mass-Balance & Extraction Kinetics Model
  function computeBrewPhysics(params) {
    const m = METHODS[params.method];
    const roastInfo = ROAST_META[params.roast];
    const dose = params.dose;
    const water = params.water;
    const grind = params.grind;
    const temp = params.temp;
    const time = params.time;

    const retainedWater = dose * m.retention;
    const liquidYield = Math.max(8, water - retainedWater);
    const brewRatio = water / dose;
    const bevRatio = liquidYield / dose;

    const tempFactor = Math.exp(0.024 * (temp - 93));
    const grindFactor = Math.pow(m.refGrind / grind, 0.72);
    const ratioExp = m.mode === "espresso" ? 0.22 : 0.16;
    const ratioFactor = Math.pow(Math.max(0.25, brewRatio / m.refRatio), ratioExp);

    // Channeling risk when grinding finer than brewer threshold
    let channelingRisk = 0.03;
    let channelingEfficiency = 1.0;
    if (grind < m.channelThreshold) {
      const deficit = (m.channelThreshold - grind) / m.channelThreshold;
      channelingRisk = clamp(0.08 + deficit * 1.45, 0.04, 0.92);
      channelingEfficiency = 1.0 - deficit * 0.22;
    } else if (grind > m.refGrind * 1.38) {
      channelingRisk = 0.06;
    }

    const kEff = m.kBase * roastInfo.solubility * tempFactor * grindFactor * ratioFactor * channelingEfficiency;
    const rawEY = EY_MAX * (1 - Math.exp(-kEff * time));
    const ey = clamp(rawEY, 11.0, 26.8);

    const dissolvedSolids = dose * (ey / 100);
    const tds = (dissolvedSolids / liquidYield) * 100;

    // Sensory Classification
    const [eyMin, eyMax] = m.idealEY;
    const [tdsMin, tdsMax] = m.idealTDS;

    let sensoryLabel = "Balanced Sweet Spot";
    let sensoryClass = "zone-sweet";
    let cupNote = "Caramel · Juicy · Clean";

    if (channelingRisk >= 0.42) {
      sensoryLabel = "Astringent / Channeling";
      sensoryClass = "zone-bitter";
      cupNote = "Dry tannins · Uneven flow";
    } else if (ey < eyMin - 0.3) {
      if (tds > tdsMax + 0.08) {
        sensoryLabel = "Sour / Intense";
        sensoryClass = "zone-sour";
        cupNote = "Sharp citrus · Syrupy";
      } else if (tds < tdsMin - 0.06) {
        sensoryLabel = "Hollow / Under-Extracted";
        sensoryClass = "zone-weak";
        cupNote = "Tea-like · Tart · Thin";
      } else {
        sensoryLabel = "Bright / Sour / Under";
        sensoryClass = "zone-sour";
        cupNote = "Lemon acidity · Salty";
      }
    } else if (ey > eyMax + 0.3) {
      if (tds < tdsMin - 0.06) {
        sensoryLabel = "Bitter / Hollow";
        sensoryClass = "zone-bitter";
        cupNote = "Ashy · Watery finish";
      } else {
        sensoryLabel = "Astringent / Bitter";
        sensoryClass = "zone-bitter";
        cupNote = "Dark roast char · Drying";
      }
    } else if (tds > tdsMax + 0.06) {
      sensoryLabel = "Rich / Heavy-Bodied";
      sensoryClass = "zone-sweet";
      cupNote = "Velvety · Concentrated";
    } else if (tds < tdsMin - 0.05) {
      sensoryLabel = "Hollow / Over-Diluted";
      sensoryClass = "zone-weak";
      cupNote = "Sweet but light-bodied";
    }

    // Actionable Next-Shot Dial-In Advice
    const targetEY = (eyMin + eyMax) / 2;
    const targetTDS = (tdsMin + tdsMax) / 2;
    const eyDelta = targetEY - ey;
    const tdsDelta = targetTDS - tds;

    const adviceParts = [];
    if (channelingRisk >= 0.42) {
      const targetGrind = Math.round(m.channelThreshold + 35);
      adviceParts.push(`Grind coarser toward ${targetGrind} µm to clear channeling and dry astringency`);
    } else if (Math.abs(eyDelta) <= 1.2 && Math.abs(tdsDelta) <= (m.mode === "espresso" ? 1.2 : 0.11)) {
      adviceParts.push("Right in the sweet spot. Lock this recipe into your Tasting Journal or nudge water ±10g to tune body.");
    } else {
      if (eyDelta > 1.2) {
        const grindDrop = Math.min(Math.round(eyDelta * (m.mode === "espresso" ? 18 : 42)), Math.max(15, grind - m.bounds.grind[0]));
        const timeAdd = Math.round(eyDelta * (m.mode === "espresso" ? 4 : 12));
        if (grindDrop >= 15) {
          adviceParts.push(`Grind ${grindDrop} µm finer (${grind - grindDrop} µm) or extend contact time +${timeAdd}s to pull out sweetness`);
        } else {
          adviceParts.push(`Raise water temp +2°C or extend contact time +${timeAdd}s to boost extraction`);
        }
      } else if (eyDelta < -1.2) {
        const grindLift = Math.round(Math.abs(eyDelta) * (m.mode === "espresso" ? 18 : 45));
        const timeCut = Math.round(Math.abs(eyDelta) * (m.mode === "espresso" ? 3 : 10));
        adviceParts.push(`Grind ${grindLift} µm coarser (${Math.min(m.bounds.grind[1], grind + grindLift)} µm) or trim time -${timeCut}s to curb bitterness`);
      }

      const tdsTol = m.mode === "espresso" ? 1.1 : 0.09;
      if (tdsDelta > tdsTol) {
        const waterCut = Math.round(water * 0.08);
        adviceParts.push(`reduce brew water by ~${waterCut}g to thicken body`);
      } else if (tdsDelta < -tdsTol) {
        const waterAdd = Math.round(water * 0.09);
        adviceParts.push(`add ~${waterAdd}g brew water to open up clarity`);
      }
    }

    let advice = adviceParts.join(", and ");
    if (advice && !advice.endsWith(".")) advice += ".";
    advice = advice.charAt(0).toUpperCase() + advice.slice(1);

    return {
      ey,
      tds,
      liquidYield,
      retainedWater,
      dissolvedSolids,
      brewRatio,
      bevRatio,
      channelingRisk,
      sensoryLabel,
      sensoryClass,
      cupNote,
      advice
    };
  }

  // Reverse-solve Water Weight & Grind Size when user drags crosshair on the chart
  function reverseSolveFromChart(targetEY, targetTDS) {
    const m = METHODS[state.method];
    const [eyLo, eyHi] = CHART_EY_RANGE;
    const [tdsLo, tdsHi] = m.chartTDS;

    const clampedEY = clamp(targetEY, eyLo + 0.2, eyHi - 0.2);
    const clampedTDS = clamp(targetTDS, tdsLo + 0.05, tdsHi - 0.05);

    // 1. Mass balance solves Beverage Yield -> Water Weight
    const desiredYield = (clampedEY / clampedTDS) * state.dose;
    const desiredWater = desiredYield + state.dose * m.retention;
    const [wMin, wMax, wStep] = m.bounds.water;
    const nextWater = roundStep(clamp(desiredWater, wMin, wMax), wStep);

    // 2. Kinetic inversion solves Grind Size (and falls back to Time if grind hits clamp)
    const roastInfo = ROAST_META[state.roast];
    const tempFactor = Math.exp(0.024 * (state.temp - 93));
    const brewRatio = nextWater / state.dose;
    const ratioExp = m.mode === "espresso" ? 0.22 : 0.16;
    const ratioFactor = Math.pow(Math.max(0.25, brewRatio / m.refRatio), ratioExp);

    const kNeeded = -Math.log(1 - clamp(clampedEY / EY_MAX, 0.15, 0.94)) / Math.max(10, state.time);
    const denom = m.kBase * roastInfo.solubility * tempFactor * ratioFactor;
    const neededGrindFactor = clamp(kNeeded / Math.max(1e-6, denom), 0.2, 4.0);
    const rawGrind = m.refGrind / Math.pow(neededGrindFactor, 1 / 0.72);

    const [gMin, gMax, gStep] = m.bounds.grind;
    const nextGrind = roundStep(clamp(rawGrind, gMin, gMax), gStep);

    state.water = nextWater;
    state.grind = nextGrind;

    // If grind hit a hard bound, adapt contact time cleanly so crosshair follows pointer closely
    if (rawGrind < gMin || rawGrind > gMax) {
      const actualGrindFactor = Math.pow(m.refGrind / nextGrind, 0.72);
      const actualK = denom * actualGrindFactor;
      const neededTime = -Math.log(1 - clamp(clampedEY / EY_MAX, 0.15, 0.94)) / Math.max(1e-6, actualK);
      const [tMin, tMax, tStep] = m.bounds.time;
      state.time = roundStep(clamp(neededTime, tMin, tMax), tStep);
    }
  }

  // Coordinate mapping for SVG Chart
  function chartToCoords(ey, tds, methodObj) {
    const [eyMin, eyMax] = CHART_EY_RANGE;
    const [tdsMin, tdsMax] = methodObj.chartTDS;
    const nx = clamp((ey - eyMin) / (eyMax - eyMin), 0, 1);
    const ny = clamp((tds - tdsMin) / (tdsMax - tdsMin), 0, 1);
    return {
      x: CHART_BOX.x + nx * CHART_BOX.w,
      y: CHART_BOX.y + CHART_BOX.h - ny * CHART_BOX.h
    };
  }

  function coordsToChart(svgX, svgY, methodObj) {
    const [eyMin, eyMax] = CHART_EY_RANGE;
    const [tdsMin, tdsMax] = methodObj.chartTDS;
    const nx = clamp((svgX - CHART_BOX.x) / CHART_BOX.w, 0, 1);
    const ny = clamp((CHART_BOX.y + CHART_BOX.h - svgY) / CHART_BOX.h, 0, 1);
    return {
      ey: eyMin + nx * (eyMax - eyMin),
      tds: tdsMin + ny * (tdsMax - tdsMin)
    };
  }

  function renderChartBackdrop() {
    const m = METHODS[state.method];
    const [eyMin, eyMax] = CHART_EY_RANGE;
    const [tdsMin, tdsMax] = m.chartTDS;
    const [idealEyMin, idealEyMax] = m.idealEY;
    const [idealTdsMin, idealTdsMax] = m.idealTDS;

    el.chartScaleSubtitle.textContent =
      m.mode === "espresso"
        ? "Espresso Scale (6.0–13.0% TDS) · Drag crosshair to reverse-solve"
        : "Filter Scale (0.95–1.80% TDS) · Drag crosshair to reverse-solve";

    // Zone Tints
    const leftSweet = chartToCoords(idealEyMin, idealTdsMax, m);
    const rightSweet = chartToCoords(idealEyMax, idealTdsMin, m);
    const underWidth = Math.max(0, leftSweet.x - CHART_BOX.x);
    const overX = rightSweet.x;
    const overWidth = Math.max(0, CHART_BOX.x + CHART_BOX.w - overX);

    el.chartZones.innerHTML = `
      <rect x="${CHART_BOX.x}" y="${CHART_BOX.y}" width="${underWidth.toFixed(1)}" height="${CHART_BOX.h}" fill="#7bc47f" fill-opacity="0.065"/>
      <rect x="${overX.toFixed(1)}" y="${CHART_BOX.y}" width="${overWidth.toFixed(1)}" height="${CHART_BOX.h}" fill="#c95b49" fill-opacity="0.075"/>
    `;

    // Grid lines & Ticks
    const gridParts = [];
    for (let ey = 14; ey <= 26; ey += 2) {
      const pt = chartToCoords(ey, tdsMin, m);
      gridParts.push(`<line x1="${pt.x.toFixed(1)}" y1="${CHART_BOX.y}" x2="${pt.x.toFixed(1)}" y2="${CHART_BOX.y + CHART_BOX.h}" stroke="rgba(242,231,213,0.09)" stroke-width="1"/>`);
      gridParts.push(`<text x="${pt.x.toFixed(1)}" y="${CHART_BOX.y + CHART_BOX.h + 18}" text-anchor="middle" class="tick-label">${ey}%</text>`);
    }

    const tdsSteps = m.mode === "espresso" ? [6, 7, 8, 9, 10, 11, 12, 13] : [1.0, 1.15, 1.3, 1.45, 1.6, 1.75];
    tdsSteps.forEach((tds) => {
      if (tds < tdsMin || tds > tdsMax) return;
      const pt = chartToCoords(eyMin, tds, m);
      gridParts.push(`<line x1="${CHART_BOX.x}" y1="${pt.y.toFixed(1)}" x2="${CHART_BOX.x + CHART_BOX.w}" y2="${pt.y.toFixed(1)}" stroke="rgba(242,231,213,0.09)" stroke-width="1"/>`);
      const label = m.mode === "espresso" ? `${tds.toFixed(0)}%` : `${tds.toFixed(2)}%`;
      gridParts.push(`<text x="${CHART_BOX.x - 8}" y="${(pt.y + 3.5).toFixed(1)}" text-anchor="end" class="tick-label">${label}</text>`);
    });
    el.chartGrid.innerHTML = gridParts.join("");

    // Ideal Sweet-Spot Polygon (slightly chamfered specialty coffee target polygon)
    const p1 = chartToCoords(idealEyMin, idealTdsMin + (idealTdsMax - idealTdsMin) * 0.18, m);
    const p2 = chartToCoords(idealEyMin + 0.5, idealTdsMax, m);
    const p3 = chartToCoords(idealEyMax, idealTdsMax - (idealTdsMax - idealTdsMin) * 0.14, m);
    const p4 = chartToCoords(idealEyMax - 0.5, idealTdsMin, m);
    el.sweetSpotPolygon.setAttribute(
      "points",
      `${p1.x.toFixed(1)},${p1.y.toFixed(1)} ${p2.x.toFixed(1)},${p2.y.toFixed(1)} ${p3.x.toFixed(1)},${p3.y.toFixed(1)} ${p4.x.toFixed(1)},${p4.y.toFixed(1)}`
    );

    // Quadrant Labels
    const centerSweet = chartToCoords((idealEyMin + idealEyMax) / 2, (idealTdsMin + idealTdsMax) / 2, m);
    const topLeft = chartToCoords(16.1, tdsMin + (tdsMax - tdsMin) * 0.86, m);
    const topRight = chartToCoords(23.9, tdsMin + (tdsMax - tdsMin) * 0.86, m);
    const botLeft = chartToCoords(16.1, tdsMin + (tdsMax - tdsMin) * 0.12, m);
    const botRight = chartToCoords(23.9, tdsMin + (tdsMax - tdsMin) * 0.12, m);

    el.chartZoneLabels.innerHTML = `
      <text x="${topLeft.x.toFixed(1)}" y="${topLeft.y.toFixed(1)}" text-anchor="middle" fill="#7bc47f" fill-opacity="0.72">Strong · Sour</text>
      <text x="${topRight.x.toFixed(1)}" y="${topRight.y.toFixed(1)}" text-anchor="middle" fill="#c95b49" fill-opacity="0.75">Strong · Bitter</text>
      <text x="${botLeft.x.toFixed(1)}" y="${botLeft.y.toFixed(1)}" text-anchor="middle" fill="#7bc47f" fill-opacity="0.65">Weak · Under</text>
      <text x="${botRight.x.toFixed(1)}" y="${botRight.y.toFixed(1)}" text-anchor="middle" fill="#c95b49" fill-opacity="0.68">Weak · Over</text>
      <text x="${centerSweet.x.toFixed(1)}" y="${(centerSweet.y + 3).toFixed(1)}" text-anchor="middle" fill="#e2a856" fill-opacity="0.88">Ideal Sweet Spot</text>
    `;
  }

  function updateChartCrosshair(physics, recordTrail) {
    const m = METHODS[state.method];
    const pt = chartToCoords(physics.ey, physics.tds, m);

    el.guideLineX.setAttribute("y1", pt.y.toFixed(1));
    el.guideLineX.setAttribute("y2", pt.y.toFixed(1));
    el.guideLineY.setAttribute("x1", pt.x.toFixed(1));
    el.guideLineY.setAttribute("x2", pt.x.toFixed(1));

    el.crosshairHalo.setAttribute("cx", pt.x.toFixed(1));
    el.crosshairHalo.setAttribute("cy", pt.y.toFixed(1));
    el.crosshairDot.setAttribute("cx", pt.x.toFixed(1));
    el.crosshairDot.setAttribute("cy", pt.y.toFixed(1));

    const badgeW = 132;
    const badgeH = 24;
    let bx = pt.x + 14;
    let by = pt.y - 30;
    if (bx + badgeW > CHART_BOX.x + CHART_BOX.w - 4) bx = pt.x - badgeW - 14;
    if (by < CHART_BOX.y + 4) by = pt.y + 12;

    el.crosshairBadge.setAttribute("transform", `translate(${bx.toFixed(1)}, ${by.toFixed(1)})`);
    const tdsStr = m.mode === "espresso" ? physics.tds.toFixed(1) : physics.tds.toFixed(2);
    el.crosshairBadgeText.textContent = `${physics.ey.toFixed(1)}% · ${tdsStr}%`;

    if (recordTrail) {
      const last = state.trail[state.trail.length - 1];
      if (!last || Math.hypot(last.x - pt.x, last.y - pt.y) > 4) {
        state.trail.push({ x: pt.x, y: pt.y });
        if (state.trail.length > 14) state.trail.shift();
      }
    }
    el.crosshairTrail.setAttribute(
      "points",
      state.trail.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ")
    );
  }

  // Color of liquid beverage based on TDS%
  function getBeverageHex(tds, mode) {
    const norm = mode === "espresso"
      ? clamp((tds - 6.0) / 6.5, 0, 1)
      : clamp((tds - 0.95) / 0.85, 0, 1);

    // Interpolate from light amber (#c77b36) to deep espresso mahogany (#2c1409)
    const r = Math.round(199 - norm * 155);
    const g = Math.round(123 - norm * 103);
    const b = Math.round(54 - norm * 45);
    return `rgb(${r}, ${g}, ${b})`;
  }

  function renderBrewerCutaway(physics) {
    const m = METHODS[state.method];
    const roast = ROAST_META[state.roast];
    const liquidColor = getBeverageHex(physics.tds, m.mode);
    const doseNorm = clamp((state.dose - m.bounds.dose[0]) / (m.bounds.dose[1] - m.bounds.dose[0]), 0, 1);
    const progress = clamp(state.timer.elapsed / Math.max(1, state.time), 0, 1);
    const activePour = state.timer.running || (state.method === "v60" && state.timer.elapsed === 0);

    el.brewerStageTitle.textContent = m.shortTitle;
    el.liquidColorPill.textContent = `${m.mode === "espresso" ? physics.tds.toFixed(1) : physics.tds.toFixed(2)}% TDS`;
    el.liquidColorPill.style.borderColor = liquidColor;

    if (state.method === "v60") {
      const bedH = 12 + doseNorm * 14;
      const fillFrac = state.timer.running ? Math.max(0.14, progress) : 0.56;
      const carafeWaterH = 54 * fillFrac;
      const carafeY = 258 - carafeWaterH;

      el.brewerStaticScene.innerHTML = `
        <!-- Gooseneck Spout -->
        <path d="M214 28 C192 28, 178 44, 152 54 L147 47 C171 38, 185 20, 214 19 Z" fill="url(#kettleMetal)" stroke="#7c6352" stroke-width="1"/>
        <!-- Glass Carafe -->
        <path d="M98 158 L72 246 Q68 262 86 264 L194 264 Q212 262 208 246 L182 158 Z" fill="rgba(242,231,213,0.04)" stroke="rgba(242,231,213,0.35)" stroke-width="1.6"/>
        <!-- Brewed Liquid inside Carafe -->
        <path d="M${(97 - fillFrac * 18).toFixed(1)} ${carafeY.toFixed(1)} L76 247 Q73 259 88 260 L192 260 Q207 259 204 247 L${(183 + fillFrac * 18).toFixed(1)} ${carafeY.toFixed(1)} Z" fill="${liquidColor}" fill-opacity="0.9"/>
        <!-- V60 Cone & Filter Paper -->
        <polygon points="82,70 198,70 151,158 129,158" fill="rgba(242,231,213,0.08)" stroke="rgba(242,231,213,0.45)" stroke-width="1.6"/>
        <polygon points="89,74 191,74 148,154 132,154" fill="#e9dcc7" fill-opacity="0.16" stroke="#e9dcc7" stroke-opacity="0.35" stroke-width="1"/>
        <!-- Collar -->
        <rect x="114" y="154" width="52" height="7" rx="3" fill="#5e412f" stroke="rgba(242,231,213,0.28)" stroke-width="1"/>
        <!-- Coffee Bed -->
        <polygon points="${(118 - doseNorm * 7).toFixed(1)},${(136 - bedH * 0.4).toFixed(1)} ${(162 + doseNorm * 7).toFixed(1)},${(136 - bedH * 0.4).toFixed(1)} 147,152 133,152" fill="${roast.bedColor}" stroke="${roast.rimColor}" stroke-width="1"/>
        <!-- Slurry Surface -->
        <ellipse cx="140" cy="116" rx="26" ry="4" fill="${liquidColor}" fill-opacity="0.52"/>
        <!-- Glass Highlights -->
        <path d="M88 188 L78 242" stroke="url(#glassShine)" stroke-width="3" stroke-linecap="round"/>
      `;

      el.brewerAnimatedLayer.innerHTML = activePour ? `
        <!-- Pour Stream -->
        <path d="M149 52 Q142 84 140 116" stroke="#d8cfc2" stroke-opacity="0.72" stroke-width="2.6" fill="none" stroke-linecap="round"/>
        <!-- Dripping Brew into Carafe -->
        <circle cx="140" cy="162" r="2.6" fill="${liquidColor}" class="anim-drip"/>
        <circle cx="140" cy="176" r="2.2" fill="${liquidColor}" class="anim-drip" style="animation-delay:0.45s"/>
        <!-- Steam -->
        <path d="M118 64 Q112 52 120 40" stroke="#f2e7d5" stroke-opacity="0.3" stroke-width="1.5" fill="none" class="anim-steam"/>
        <path d="M162 62 Q168 50 159 38" stroke="#f2e7d5" stroke-opacity="0.28" stroke-width="1.5" fill="none" class="anim-steam" style="animation-delay:0.9s"/>
      ` : `
        <circle cx="140" cy="166" r="2.3" fill="${liquidColor}" fill-opacity="0.8"/>
      `;
    } else if (state.method === "espresso") {
      const puckH = 14 + doseNorm * 10;
      const puckTop = 104 - puckH * 0.5;
      const cupFill = state.timer.running ? Math.max(0.18, progress) : 0.72;
      const shotTop = 248 - 38 * cupFill;

      el.brewerStaticScene.innerHTML = `
        <!-- Grouphead -->
        <rect x="86" y="28" width="108" height="36" rx="5" fill="#46372e" stroke="rgba(242,231,213,0.34)" stroke-width="1.5"/>
        <rect x="98" y="64" width="84" height="10" rx="2" fill="#70594b"/>
        <!-- 9-Bar Pressure Gauge -->
        <circle cx="218" cy="46" r="16" fill="#17110d" stroke="#d97a38" stroke-width="1.5"/>
        <line x1="218" y1="46" x2="226" y2="38" stroke="#e2a856" stroke-width="1.8" stroke-linecap="round"/>
        <text x="218" y="57" text-anchor="middle" class="tick-label" style="font-size:7px;">9 BAR</text>
        <!-- Portafilter Basket & Puck -->
        <path d="M92 78 L188 78 L180 124 Q140 132 100 124 Z" fill="#2e231c" stroke="#967a67" stroke-width="1.8"/>
        <rect x="102" y="${puckTop.toFixed(1)}" width="76" height="${puckH.toFixed(1)}" rx="2" fill="${roast.bedColor}" stroke="${roast.rimColor}" stroke-width="1"/>
        <!-- Handle -->
        <rect x="188" y="92" width="66" height="12" rx="6" fill="#3a271c" stroke="rgba(242,231,213,0.22)" stroke-width="1"/>
        <!-- Dual Spout -->
        <path d="M126 127 L126 146 M154 127 L154 146" stroke="#967a67" stroke-width="4" stroke-linecap="round"/>
        <!-- Demitasse Cup -->
        <path d="M98 194 L182 194 L173 246 Q140 258 107 246 Z" fill="rgba(242,231,213,0.06)" stroke="rgba(242,231,213,0.48)" stroke-width="1.8"/>
        <path d="M181 206 C198 206, 198 232, 177 232" fill="none" stroke="rgba(242,231,213,0.45)" stroke-width="3"/>
        <!-- Espresso + Crema -->
        <path d="M104 ${shotTop.toFixed(1)} L176 ${shotTop.toFixed(1)} L171 243 Q140 254 109 243 Z" fill="${liquidColor}"/>
        <rect x="104" y="${shotTop.toFixed(1)}" width="72" height="7" rx="3" fill="url(#cremaGrad)"/>
      `;

      el.brewerAnimatedLayer.innerHTML = `
        <path d="M126 146 L126 ${shotTop.toFixed(1)}" stroke="#c96f2e" stroke-width="${state.timer.running ? 2.8 : 1.6}" stroke-opacity="${state.timer.running ? 0.92 : 0.45}"/>
        <path d="M154 146 L154 ${shotTop.toFixed(1)}" stroke="#c96f2e" stroke-width="${state.timer.running ? 2.8 : 1.6}" stroke-opacity="${state.timer.running ? 0.92 : 0.45}"/>
        ${state.timer.running ? `<circle cx="126" cy="175" r="2.2" fill="#e2a856" class="anim-drip"/><circle cx="154" cy="166" r="2.2" fill="#e2a856" class="anim-drip" style="animation-delay:0.35s"/>` : ""}
      `;
    } else if (state.method === "aeropress") {
      const plungerY = state.timer.running ? 56 + progress * 48 : 66;
      const bedH = 12 + doseNorm * 10;
      const cupFill = state.timer.running ? Math.max(0.15, progress) : 0.62;
      const mugTop = 252 - 46 * cupFill;

      el.brewerStaticScene.innerHTML = `
        <!-- Chamber -->
        <rect x="98" y="64" width="84" height="96" rx="4" fill="rgba(242,231,213,0.06)" stroke="rgba(242,231,213,0.42)" stroke-width="1.6"/>
        <!-- Slurry inside Chamber -->
        <rect x="101" y="${(plungerY + 26).toFixed(1)}" width="78" height="${Math.max(12, 148 - plungerY - 26).toFixed(1)}" fill="${liquidColor}" fill-opacity="0.45"/>
        <!-- Plunger & Rubber Seal -->
        <rect x="132" y="${(plungerY - 34).toFixed(1)}" width="16" height="44" fill="#4f4036" stroke="rgba(242,231,213,0.3)" stroke-width="1"/>
        <rect x="108" y="${(plungerY - 38).toFixed(1)}" width="64" height="8" rx="3" fill="#3a2d25" stroke="rgba(242,231,213,0.35)" stroke-width="1"/>
        <rect x="100" y="${(plungerY + 10).toFixed(1)}" width="80" height="14" rx="3" fill="#231b17" stroke="#d97a38" stroke-opacity="0.55" stroke-width="1.2"/>
        <!-- Coffee Bed & Filter Cap -->
        <rect x="101" y="${(155 - bedH).toFixed(1)}" width="78" height="${bedH.toFixed(1)}" fill="${roast.bedColor}"/>
        <rect x="94" y="158" width="92" height="10" rx="3" fill="#2a211c" stroke="rgba(242,231,213,0.35)" stroke-width="1.2"/>
        <!-- Mug -->
        <path d="M96 190 L184 190 L180 252 Q140 262 100 252 Z" fill="rgba(242,231,213,0.05)" stroke="rgba(242,231,213,0.42)" stroke-width="1.6"/>
        <path d="M184 202 C204 202, 204 238, 182 238" fill="none" stroke="rgba(242,231,213,0.42)" stroke-width="3"/>
        <path d="M100 ${mugTop.toFixed(1)} L180 ${mugTop.toFixed(1)} L178 250 Q140 259 102 250 Z" fill="${liquidColor}" fill-opacity="0.9"/>
      `;
      el.brewerAnimatedLayer.innerHTML = `
        <line x1="140" y1="168" x2="140" y2="${mugTop.toFixed(1)}" stroke="${liquidColor}" stroke-width="${state.timer.running ? 3 : 1.5}" stroke-opacity="0.8"/>
        ${state.timer.running ? `<circle cx="140" cy="176" r="2.5" fill="${liquidColor}" class="anim-drip"/>` : ""}
      `;
    } else {
      // French Press
      const plungerY = state.timer.running && progress > 0.78 ? 84 + ((progress - 0.78) / 0.22) * 116 : 74;
      const bedH = 18 + doseNorm * 14;
      el.brewerStaticScene.innerHTML = `
        <!-- Glass Beaker -->
        <rect x="86" y="70" width="108" height="176" rx="8" fill="rgba(242,231,213,0.04)" stroke="rgba(242,231,213,0.44)" stroke-width="1.7"/>
        <path d="M194 98 C216 98, 216 196, 194 196" fill="none" stroke="rgba(242,231,213,0.38)" stroke-width="4"/>
        <!-- Steeped Coffee -->
        <rect x="89" y="106" width="102" height="137" rx="4" fill="${liquidColor}" fill-opacity="0.85"/>
        <!-- Grounds Bed at Bottom -->
        <rect x="89" y="${(243 - bedH).toFixed(1)}" width="102" height="${bedH.toFixed(1)}" rx="3" fill="${roast.bedColor}" stroke="${roast.rimColor}" stroke-width="1"/>
        <!-- Lid & Plunger Rod -->
        <rect x="82" y="62" width="116" height="10" rx="4" fill="#5e493b" stroke="rgba(242,231,213,0.35)" stroke-width="1.2"/>
        <circle cx="140" cy="36" r="9" fill="#d97a38" stroke="#f2e7d5" stroke-width="1.2"/>
        <line x1="140" y1="45" x2="140" y2="${plungerY.toFixed(1)}" stroke="#b8a690" stroke-width="2.5"/>
        <!-- Stainless Mesh Filter -->
        <rect x="91" y="${plungerY.toFixed(1)}" width="98" height="6" rx="2" fill="#9a8775" stroke="#f2e7d5" stroke-opacity="0.4" stroke-width="1"/>
      `;
      el.brewerAnimatedLayer.innerHTML = state.timer.running ? `
        <path d="M116 58 Q110 44 118 32" stroke="#f2e7d5" stroke-opacity="0.28" stroke-width="1.5" fill="none" class="anim-steam"/>
        <path d="M164 58 Q170 44 162 32" stroke="#f2e7d5" stroke-opacity="0.28" stroke-width="1.5" fill="none" class="anim-steam" style="animation-delay:0.8s"/>
      ` : "";
    }
  }

  function getBrewPhaseText() {
    const t = state.timer.elapsed;
    const total = state.time;
    if (!state.timer.running && t === 0) {
      return `Ready · 0:00 / ${formatTime(total)}`;
    }
    if (t >= total) {
      return `Complete · Drawdown Finished`;
    }
    const frac = t / Math.max(1, total);
    if (state.method === "v60") {
      if (frac < 0.24) return "Phase 1 · Bloom & Degas";
      if (frac < 0.68) return "Phase 2 · Pulse Pour";
      return "Phase 3 · Final Drawdown";
    }
    if (state.method === "espresso") {
      if (frac < 0.22) return "Phase 1 · Pre-Infusion";
      return "Phase 2 · 9-Bar Extraction";
    }
    if (state.method === "aeropress") {
      if (frac < 0.72) return "Phase 1 · Immersion Steep";
      return "Phase 2 · Gentle Air Press";
    }
    if (frac < 0.78) return "Phase 1 · Crust & Steep";
    return "Phase 2 · Plunge & Settle";
  }

  // Synthesized Web Audio (Created ONLY inside User Gesture)
  function ensureAudioContext() {
    if (!state.audio.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      state.audio.ctx = new AudioCtx();
    }
    if (state.audio.ctx.state === "suspended") {
      state.audio.ctx.resume();
    }
    return state.audio.ctx;
  }

  function playTone(freq, duration, gainLevel, type) {
    if (!state.audio.enabled || !state.audio.ctx) return;
    const ctx = state.audio.ctx;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || "sine";
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainLevel, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function playDripPlink(tds) {
    if (!state.audio.enabled || !state.audio.ctx) return;
    const ctx = state.audio.ctx;
    const now = ctx.currentTime;
    const baseFreq = 620 + Math.random() * 240 - Math.min(180, tds * 15);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.45, now + 0.045);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.028, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.065);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.075);
  }

  function startPumpHum() {
    if (!state.audio.enabled || !state.audio.ctx || state.audio.pumpGain) return;
    const ctx = state.audio.ctx;
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 240;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.028, ctx.currentTime + 0.25);

    const osc1 = ctx.createOscillator();
    osc1.type = "triangle";
    osc1.frequency.value = 98;
    const osc2 = ctx.createOscillator();
    osc2.type = "sine";
    osc2.frequency.value = 196;

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    osc1.start();
    osc2.start();

    state.audio.pumpGain = gain;
    state.audio.pumpOsc1 = osc1;
    state.audio.pumpOsc2 = osc2;
  }

  function stopPumpHum() {
    if (!state.audio.pumpGain || !state.audio.ctx) return;
    const ctx = state.audio.ctx;
    const g = state.audio.pumpGain;
    const o1 = state.audio.pumpOsc1;
    const o2 = state.audio.pumpOsc2;
    try {
      g.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.06);
      setTimeout(() => {
        try {
          o1.stop();
          o2.stop();
          g.disconnect();
        } catch (_) {}
      }, 220);
    } catch (_) {}
    state.audio.pumpGain = null;
    state.audio.pumpOsc1 = null;
    state.audio.pumpOsc2 = null;
  }

  function updateAudioButtonUI() {
    el.audioToggleBtn.setAttribute("aria-pressed", String(state.audio.enabled));
    el.audioToggleLabel.textContent = state.audio.enabled ? "Audio On" : "Audio Off";
    el.audioWave1.hidden = !state.audio.enabled;
    el.audioWave2.hidden = !state.audio.enabled;
    el.audioMuteSlash.hidden = state.audio.enabled;
  }

  function stopTimer(resetElapsed) {
    state.timer.running = false;
    if (state.timer.rafId !== null) {
      cancelAnimationFrame(state.timer.rafId);
      state.timer.rafId = null;
    }
    stopPumpHum();
    if (resetElapsed) {
      state.timer.elapsed = 0;
      state.timer.lastCountdownBeep = -1;
    }
    el.timerToggleBtn.textContent = state.timer.elapsed > 0 && state.timer.elapsed < state.time ? "Resume" : "Start Brew";
    updateTimerUI();
  }

  function updateTimerUI() {
    const pct = clamp((state.timer.elapsed / Math.max(1, state.time)) * 100, 0, 100);
    el.timerClockDisplay.textContent = formatTime(state.timer.elapsed);
    el.timerTargetDisplay.textContent = formatTime(state.time);
    el.timerProgressFill.style.width = `${pct.toFixed(1)}%`;
    el.brewPhaseLabel.textContent = getBrewPhaseText();
  }

  function tickTimer(nowMs) {
    if (!state.timer.running) return;
    const dt = Math.min(0.25, (nowMs - state.timer.lastTickMs) / 1000);
    state.timer.lastTickMs = nowMs;
    state.timer.elapsed = Math.min(state.time, state.timer.elapsed + dt);

    const remaining = Math.ceil(state.time - state.timer.elapsed);
    if (remaining <= 3 && remaining >= 1 && remaining !== state.timer.lastCountdownBeep) {
      state.timer.lastCountdownBeep = remaining;
      playTone(587.33, 0.14, 0.045, "sine");
    }

    if (state.audio.enabled && state.method !== "espresso" && nowMs >= state.audio.nextDripAt) {
      const physics = computeBrewPhysics(state);
      playDripPlink(physics.tds);
      state.audio.nextDripAt = nowMs + 280 + Math.random() * 260;
    }

    updateTimerUI();
    renderBrewerCutaway(computeBrewPhysics(state));

    if (state.timer.elapsed >= state.time) {
      playTone(523.25, 0.35, 0.06, "triangle");
      setTimeout(() => playTone(659.25, 0.45, 0.055, "triangle"), 110);
      stopTimer(false);
      el.timerToggleBtn.textContent = "Brew Done";
      return;
    }

    state.timer.rafId = requestAnimationFrame(tickTimer);
  }

  // Sync Slider Bounds & Values
  function syncControlsToState() {
    const m = METHODS[state.method];
    const applyBounds = (input, [min, max, step], val) => {
      input.min = String(min);
      input.max = String(max);
      input.step = String(step);
      input.value = String(val);
    };

    applyBounds(el.doseSlider, m.bounds.dose, state.dose);
    applyBounds(el.waterSlider, m.bounds.water, state.water);
    applyBounds(el.grindSlider, m.bounds.grind, state.grind);
    applyBounds(el.tempSlider, m.bounds.temp, state.temp);
    applyBounds(el.timeSlider, m.bounds.time, state.time);

    el.doseVal.textContent = state.dose.toFixed(1);
    el.waterVal.textContent = String(Math.round(state.water));
    el.grindVal.textContent = String(Math.round(state.grind));
    el.tempVal.textContent = state.temp % 1 === 0 ? String(state.temp) : state.temp.toFixed(1);
    el.timeVal.textContent = formatTime(state.time);

    el.inlineRatioBadge.textContent = `1:${(state.water / state.dose).toFixed(1)}`;
    el.grindDesc.textContent = describeGrind(state.grind);
    el.roastSolubilityHint.textContent = ROAST_META[state.roast].hint;

    el.methodTabs.forEach((btn) => {
      const active = btn.dataset.method === state.method;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-selected", String(active));
    });

    el.roastButtons.forEach((btn) => {
      btn.classList.toggle("is-active", btn.dataset.roast === state.roast);
    });
  }

  function renderAll(recordTrail) {
    const m = METHODS[state.method];
    const physics = computeBrewPhysics(state);

    syncControlsToState();
    renderChartBackdrop();
    updateChartCrosshair(physics, Boolean(recordTrail));
    renderBrewerCutaway(physics);
    updateTimerUI();

    el.metricEy.textContent = `${physics.ey.toFixed(1)}%`;
    el.metricEyTarget.textContent = `Ideal ${m.idealEY[0].toFixed(1)}–${m.idealEY[1].toFixed(1)}%`;
    el.metricTds.textContent = m.mode === "espresso" ? `${physics.tds.toFixed(1)}%` : `${physics.tds.toFixed(2)}%`;
    el.metricTdsTarget.textContent =
      m.mode === "espresso"
        ? `Ideal ${m.idealTDS[0].toFixed(1)}–${m.idealTDS[1].toFixed(1)}%`
        : `Ideal ${m.idealTDS[0].toFixed(2)}–${m.idealTDS[1].toFixed(2)}%`;

    el.metricYield.textContent = `${Math.round(physics.liquidYield)}g`;
    el.metricRatio.textContent =
      m.mode === "espresso"
        ? `Cup 1:${physics.bevRatio.toFixed(1)} · In 1:${physics.brewRatio.toFixed(1)}`
        : `Ratio 1:${physics.brewRatio.toFixed(1)}`;

    el.sensoryBadge.textContent = physics.sensoryLabel;
    el.sensoryBadge.className = `sensory-badge ${physics.sensoryClass}`;
    el.metricCupNote.textContent = physics.cupNote;
    el.adviceText.textContent = physics.advice;

    el.chemSolids.textContent = `${physics.dissolvedSolids.toFixed(2)} g`;
    el.chemRetained.textContent = `${physics.retainedWater.toFixed(1)} g (${m.retention.toFixed(2)} g/g)`;
    const riskPct = Math.round(physics.channelingRisk * 100);
    const riskWord = riskPct >= 42 ? "High" : riskPct >= 20 ? "Moderate" : "Low";
    el.chemChanneling.textContent = `${riskWord} (${riskPct}%)`;
    el.chemBevRatio.textContent = `1:${physics.bevRatio.toFixed(1)} cup`;

    saveCurrentState();
  }

  function saveCurrentState() {
    try {
      const payload = {
        method: state.method,
        dose: state.dose,
        water: state.water,
        grind: state.grind,
        temp: state.temp,
        roast: state.roast,
        time: state.time
      };
      localStorage.setItem(STORAGE_KEY_STATE, JSON.stringify(payload));
    } catch (_) {}
  }

  function loadSavedState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_STATE);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (!parsed || !METHODS[parsed.method]) return;
      const m = METHODS[parsed.method];
      state.method = parsed.method;
      state.dose = clamp(Number(parsed.dose) || m.defaults.dose, m.bounds.dose[0], m.bounds.dose[1]);
      state.water = clamp(Number(parsed.water) || m.defaults.water, m.bounds.water[0], m.bounds.water[1]);
      state.grind = clamp(Number(parsed.grind) || m.defaults.grind, m.bounds.grind[0], m.bounds.grind[1]);
      state.temp = clamp(Number(parsed.temp) || m.defaults.temp, m.bounds.temp[0], m.bounds.temp[1]);
      state.time = clamp(Number(parsed.time) || m.defaults.time, m.bounds.time[0], m.bounds.time[1]);
      state.roast = ROAST_META[parsed.roast] ? parsed.roast : m.defaults.roast;
    } catch (_) {}
  }

  function switchMethod(methodId) {
    if (!METHODS[methodId]) return;
    stopTimer(true);
    const d = METHODS[methodId].defaults;
    state.method = methodId;
    state.dose = d.dose;
    state.water = d.water;
    state.grind = d.grind;
    state.temp = d.temp;
    state.roast = d.roast;
    state.time = d.time;
    state.trail = [];
    renderAll(true);
  }

  // Tasting Journal Storage & Rendering
  function readJournal() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_JOURNAL);
      if (!raw) {
        localStorage.setItem(STORAGE_KEY_JOURNAL, JSON.stringify(SEED_RECIPES));
        return SEED_RECIPES.slice();
      }
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
      return SEED_RECIPES.slice();
    }
  }

  function writeJournal(entries) {
    try {
      localStorage.setItem(STORAGE_KEY_JOURNAL, JSON.stringify(entries));
    } catch (_) {}
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function renderJournal() {
    const entries = readJournal();
    if (!entries.length) {
      el.journalCards.innerHTML = `<p class="panel-subtitle">No saved recipes yet. Dial in a shot above and save it to your roastery log.</p>`;
      return;
    }

    el.journalCards.innerHTML = entries
      .map((item) => {
        const m = METHODS[item.method] || METHODS.v60;
        const stars = "★".repeat(item.rating || 4) + "☆".repeat(5 - (item.rating || 4));
        const tdsDisplay = m.mode === "espresso" ? Number(item.tds).toFixed(1) : Number(item.tds).toFixed(2);
        return `
          <article class="recipe-card" data-id="${escapeHtml(item.id)}">
            <div class="recipe-card-top">
              <h3 class="recipe-bean">${escapeHtml(item.bean)}</h3>
              <span class="recipe-stars" aria-label="${item.rating} of 5 stars">${stars}</span>
            </div>
            <div class="recipe-specs">${escapeHtml(m.label)} · ${item.dose}g → ${item.water}g · ${item.grind}µm · ${item.temp}°C · ${formatTime(item.time)}</div>
            <div class="recipe-telemetry">EY ${Number(item.ey).toFixed(1)}% · TDS ${tdsDisplay}% · ${escapeHtml(ROAST_META[item.roast]?.label || "Medium")}</div>
            ${item.notes ? `<p class="recipe-notes">${escapeHtml(item.notes)}</p>` : ""}
            <div class="recipe-card-actions">
              <button type="button" class="btn btn-secondary load-recipe-btn" data-id="${escapeHtml(item.id)}">Load Recipe</button>
              <button type="button" class="btn-delete delete-recipe-btn" data-id="${escapeHtml(item.id)}" aria-label="Delete ${escapeHtml(item.bean)}">Remove</button>
            </div>
          </article>
        `;
      })
      .join("");
  }

  function downloadFile(filename, content, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  // Event Binding
  function bindEvents() {
    el.methodTabs.forEach((btn) => {
      btn.addEventListener("click", () => switchMethod(btn.dataset.method));
    });

    el.resetMethodBtn.addEventListener("click", () => switchMethod(state.method));

    const bindRange = (slider, key) => {
      slider.addEventListener("input", () => {
        state[key] = Number(slider.value);
        if (key === "time") {
          state.timer.elapsed = Math.min(state.timer.elapsed, state.time);
        }
        renderAll(true);
      });
    };

    bindRange(el.doseSlider, "dose");
    bindRange(el.waterSlider, "water");
    bindRange(el.grindSlider, "grind");
    bindRange(el.tempSlider, "temp");
    bindRange(el.timeSlider, "time");

    el.roastButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        state.roast = btn.dataset.roast;
        renderAll(true);
      });
    });

    // Interactive SVG Crosshair Dragging
    let dragging = false;
    const pointerToSvg = (evt) => {
      const rect = el.brewChartSvg.getBoundingClientRect();
      const scaleX = 560 / Math.max(1, rect.width);
      const scaleY = 400 / Math.max(1, rect.height);
      return {
        x: (evt.clientX - rect.left) * scaleX,
        y: (evt.clientY - rect.top) * scaleY
      };
    };

    const applyPointerSolve = (evt) => {
      const svgPt = pointerToSvg(evt);
      const target = coordsToChart(svgPt.x, svgPt.y, METHODS[state.method]);
      reverseSolveFromChart(target.ey, target.tds);
      renderAll(true);
    };

    el.brewChartSvg.addEventListener("pointerdown", (evt) => {
      dragging = true;
      el.crosshairGroup.classList.add("is-dragging");
      el.brewChartSvg.setPointerCapture(evt.pointerId);
      applyPointerSolve(evt);
    });

    el.brewChartSvg.addEventListener("pointermove", (evt) => {
      if (!dragging) return;
      applyPointerSolve(evt);
    });

    const endDrag = () => {
      if (!dragging) return;
      dragging = false;
      el.crosshairGroup.classList.remove("is-dragging");
    };
    el.brewChartSvg.addEventListener("pointerup", endDrag);
    el.brewChartSvg.addEventListener("pointercancel", endDrag);

    // Keyboard arrow support on SVG crosshair
    el.crosshairGroup.addEventListener("keydown", (evt) => {
      const m = METHODS[state.method];
      const physics = computeBrewPhysics(state);
      const eyStep = 0.25;
      const tdsStep = m.mode === "espresso" ? 0.22 : 0.03;
      let nextEY = physics.ey;
      let nextTDS = physics.tds;
      if (evt.key === "ArrowLeft") nextEY -= eyStep;
      else if (evt.key === "ArrowRight") nextEY += eyStep;
      else if (evt.key === "ArrowUp") nextTDS += tdsStep;
      else if (evt.key === "ArrowDown") nextTDS -= tdsStep;
      else return;

      evt.preventDefault();
      reverseSolveFromChart(nextEY, nextTDS);
      renderAll(true);
    });

    // Brew Timer & Audio
    el.audioToggleBtn.addEventListener("click", () => {
      state.audio.enabled = !state.audio.enabled;
      if (state.audio.enabled) {
        ensureAudioContext();
        playTone(659.25, 0.12, 0.04, "sine");
        if (state.timer.running && state.method === "espresso") startPumpHum();
      } else {
        stopPumpHum();
      }
      updateAudioButtonUI();
    });

    el.timerToggleBtn.addEventListener("click", () => {
      if (state.audio.enabled) ensureAudioContext();
      if (state.timer.running) {
        stopTimer(false);
        return;
      }
      if (state.timer.elapsed >= state.time) {
        state.timer.elapsed = 0;
        state.timer.lastCountdownBeep = -1;
      }
      state.timer.running = true;
      state.timer.lastTickMs = performance.now();
      state.audio.nextDripAt = performance.now() + 180;
      el.timerToggleBtn.textContent = "Pause";
      if (state.audio.enabled && state.method === "espresso") {
        startPumpHum();
      }
      state.timer.rafId = requestAnimationFrame(tickTimer);
    });

    el.timerResetBtn.addEventListener("click", () => {
      stopTimer(true);
      renderBrewerCutaway(computeBrewPhysics(state));
    });

    // Star Rating Picker
    el.starButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        state.selectedRating = Number(btn.dataset.star);
        el.starButtons.forEach((b) => {
          b.classList.toggle("is-lit", Number(b.dataset.star) <= state.selectedRating);
        });
      });
    });

    // Save Recipe to Journal
    el.journalForm.addEventListener("submit", (evt) => {
      evt.preventDefault();
      const bean = el.beanNameInput.value.trim();
      if (!bean) return;
      const physics = computeBrewPhysics(state);
      const entries = readJournal();
      const newEntry = {
        id: `brew-${Date.now()}`,
        bean,
        notes: el.tastingNotesInput.value.trim(),
        rating: state.selectedRating,
        method: state.method,
        dose: state.dose,
        water: state.water,
        grind: state.grind,
        temp: state.temp,
        roast: state.roast,
        time: state.time,
        ey: Number(physics.ey.toFixed(1)),
        tds: Number(physics.tds.toFixed(2)),
        createdAt: new Date().toISOString()
      };
      entries.unshift(newEntry);
      writeJournal(entries);
      el.beanNameInput.value = "";
      el.tastingNotesInput.value = "";
      renderJournal();
    });

    // Load / Delete Journal Cards
    el.journalCards.addEventListener("click", (evt) => {
      const loadBtn = evt.target.closest(".load-recipe-btn");
      if (loadBtn) {
        const entries = readJournal();
        const item = entries.find((entry) => entry.id === loadBtn.dataset.id);
        if (!item || !METHODS[item.method]) return;
        stopTimer(true);
        state.method = item.method;
        state.dose = item.dose;
        state.water = item.water;
        state.grind = item.grind;
        state.temp = item.temp;
        state.roast = ROAST_META[item.roast] ? item.roast : "medium";
        state.time = item.time;
        state.trail = [];
        renderAll(true);
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }

      const delBtn = evt.target.closest(".delete-recipe-btn");
      if (delBtn) {
        const filtered = readJournal().filter((entry) => entry.id !== delBtn.dataset.id);
        writeJournal(filtered);
        renderJournal();
      }
    });

    // Exports
    el.exportJsonBtn.addEventListener("click", () => {
      const physics = computeBrewPhysics(state);
      const payload = {
        exportedAt: new Date().toISOString(),
        activeBrew: {
          method: METHODS[state.method].label,
          doseGrams: state.dose,
          waterGrams: state.water,
          grindMicrons: state.grind,
          tempCelsius: state.temp,
          roast: state.roast,
          contactSeconds: state.time,
          extractionYieldPct: Number(physics.ey.toFixed(2)),
          tdsPct: Number(physics.tds.toFixed(2)),
          liquidYieldGrams: Math.round(physics.liquidYield),
          sensoryProfile: physics.sensoryLabel
        },
        journal: readJournal()
      };
      downloadFile("extraction-compass-recipes.json", JSON.stringify(payload, null, 2), "application/json");
    });

    el.exportMdBtn.addEventListener("click", () => {
      const m = METHODS[state.method];
      const physics = computeBrewPhysics(state);
      const entries = readJournal();
      const lines = [
        `# Extraction Compass — Brew Card`,
        ``,
        `## Active Recipe (${m.label})`,
        `- **Dose:** ${state.dose} g (${ROAST_META[state.roast].label} roast)`,
        `- **Water:** ${state.water} g (Ratio \`1:${physics.brewRatio.toFixed(1)}\`)`,
        `- **Grind:** ${state.grind} µm (${describeGrind(state.grind)})`,
        `- **Temperature:** ${state.temp} °C`,
        `- **Contact Time:** ${formatTime(state.time)} (${state.time}s)`,
        `- **Extraction Yield (EY):** ${physics.ey.toFixed(1)}%`,
        `- **Strength (TDS):** ${m.mode === "espresso" ? physics.tds.toFixed(1) : physics.tds.toFixed(2)}%`,
        `- **Liquid Beverage Yield:** ${Math.round(physics.liquidYield)} g`,
        `- **Sensory Profile:** ${physics.sensoryLabel} — _${physics.cupNote}_`,
        `- **Dial-In Note:** ${physics.advice}`,
        ``,
        `## Tasting Journal (${entries.length} Saved)`,
        ...entries.map((e) => {
          const methodName = METHODS[e.method]?.label || e.method;
          return `- **${e.bean}** (${"★".repeat(e.rating)}) — ${methodName}, ${e.dose}g → ${e.water}g, ${e.grind}µm, ${e.temp}°C, ${formatTime(e.time)} | EY ${e.ey}% · TDS ${e.tds}%${e.notes ? ` — _${e.notes}_` : ""}`;
        })
      ];
      downloadFile("extraction-compass-brew-card.md", lines.join("\n"), "text/markdown");
    });
  }

  // Initialize immediately into pre-seeded V60 Pour-Over
  loadSavedState();
  updateAudioButtonUI();
  bindEvents();
  renderJournal();
  renderAll(true);
})();
