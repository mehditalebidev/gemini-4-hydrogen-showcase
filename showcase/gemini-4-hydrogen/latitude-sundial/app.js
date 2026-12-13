(() => {
  "use strict";

  const STORAGE_KEY_PLACES = "gemini-4-hydrogen:latitude-sundial:saved-places";
  const STORAGE_KEY_PREFS = "gemini-4-hydrogen:latitude-sundial:prefs";
  const SVG_NS = "http://www.w3.org/2000/svg";
  const DEG = Math.PI / 180;
  const RAD = 180 / Math.PI;

  const OFFLINE_CITIES = [
    { name: "Lisbon", country: "Portugal", lat: 38.7223, lon: -9.1393, tz: 0, timezone: "Europe/Lisbon" },
    { name: "Greenwich", country: "United Kingdom", lat: 51.4779, lon: -0.0015, tz: 0, timezone: "Europe/London" },
    { name: "Tokyo", country: "Japan", lat: 35.6762, lon: 139.6503, tz: 9, timezone: "Asia/Tokyo" },
    { name: "Cairo", country: "Egypt", lat: 30.0444, lon: 31.2357, tz: 2, timezone: "Africa/Cairo" },
    { name: "Reykjavik", country: "Iceland", lat: 64.1466, lon: -21.9426, tz: 0, timezone: "Atlantic/Reykjavik" },
    { name: "Nairobi", country: "Kenya", lat: -1.2921, lon: 36.8219, tz: 3, timezone: "Africa/Nairobi" },
    { name: "Sydney", country: "Australia", lat: -33.8688, lon: 151.2093, tz: 10, timezone: "Australia/Sydney" },
    { name: "Quito", country: "Ecuador", lat: -0.1807, lon: -78.4678, tz: -5, timezone: "America/Guayaquil" },
    { name: "Buenos Aires", country: "Argentina", lat: -34.6037, lon: -58.3816, tz: -3, timezone: "America/Argentina/Buenos_Aires" },
    { name: "New York", country: "United States", lat: 40.7128, lon: -74.006, tz: -5, timezone: "America/New_York" },
    { name: "Paris", country: "France", lat: 48.8566, lon: 2.3522, tz: 1, timezone: "Europe/Paris" },
    { name: "Rome", country: "Italy", lat: 41.9028, lon: 12.4964, tz: 1, timezone: "Europe/Rome" },
    { name: "Jaipur", country: "India", lat: 26.9124, lon: 75.7873, tz: 5.5, timezone: "Asia/Kolkata" },
    { name: "Singapore", country: "Singapore", lat: 1.3521, lon: 103.8198, tz: 8, timezone: "Asia/Singapore" },
    { name: "Cape Town", country: "South Africa", lat: -33.9249, lon: 18.4241, tz: 2, timezone: "Africa/Johannesburg" },
    { name: "Tromsø", country: "Norway", lat: 69.6492, lon: 18.9553, tz: 1, timezone: "Europe/Oslo" },
    { name: "Ushuaia", country: "Argentina", lat: -54.8019, lon: -68.303, tz: -3, timezone: "America/Argentina/Ushuaia" },
    { name: "Mexico City", country: "Mexico", lat: 19.4326, lon: -99.1332, tz: -6, timezone: "America/Mexico_City" },
    { name: "Rio de Janeiro", country: "Brazil", lat: -22.9068, lon: -43.1729, tz: -3, timezone: "America/Sao_Paulo" },
    { name: "Istanbul", country: "Turkey", lat: 41.0082, lon: 28.9784, tz: 3, timezone: "Europe/Istanbul" },
    { name: "Tehran", country: "Iran", lat: 35.6892, lon: 51.389, tz: 3.5, timezone: "Asia/Tehran" },
    { name: "Beijing", country: "China", lat: 39.9042, lon: 116.4074, tz: 8, timezone: "Asia/Shanghai" },
    { name: "Honolulu", country: "United States", lat: 21.3069, lon: -157.8583, tz: -10, timezone: "Pacific/Honolulu" },
    { name: "Anchorage", country: "United States", lat: 61.2181, lon: -149.9003, tz: -9, timezone: "America/Anchorage" },
    { name: "Marrakech", country: "Morocco", lat: 31.6295, lon: -7.9811, tz: 1, timezone: "Africa/Casablanca" },
    { name: "Athens", country: "Greece", lat: 37.9838, lon: 23.7275, tz: 2, timezone: "Europe/Athens" },
    { name: "Lima", country: "Peru", lat: -12.0464, lon: -77.0428, tz: -5, timezone: "America/Lima" },
    { name: "Auckland", country: "New Zealand", lat: -36.8509, lon: 174.7645, tz: 12, timezone: "Pacific/Auckland" },
    { name: "Samarkand", country: "Uzbekistan", lat: 39.6542, lon: 66.9597, tz: 5, timezone: "Asia/Samarkand" },
    { name: "Longyearbyen", country: "Svalbard", lat: 78.2232, lon: 15.6267, tz: 1, timezone: "Arctic/Longyearbyen" }
  ];

  const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const MONTH_DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  const MONTH_START_DOY = [1, 32, 60, 91, 121, 152, 182, 213, 244, 274, 305, 335];

  const ROMAN_HOURS = {
    0: "XII", 1: "I", 2: "II", 3: "III", 4: "IV", 5: "V", 6: "VI",
    7: "VII", 8: "VIII", 9: "IX", 10: "X", 11: "XI", 12: "XII",
    13: "I", 14: "II", 15: "III", 16: "IV", 17: "V", 18: "VI",
    19: "VII", 20: "VIII", 21: "IX", 22: "X", 23: "XI"
  };

  // Application State
  const state = {
    name: "Lisbon, Portugal",
    lat: 38.7223,
    lon: -9.1393,
    tz: 0,
    dst: false,
    day: 172,
    timeMin: 615, // 10:15 AM — casts a dramatic morning shadow across the dial
    roman: true,
    polarHours: false,
    dataSource: "offline", // "live" | "offline"
    animating: false,
    savedPlaces: []
  };

  let animFrameId = null;
  let lastFrameTime = 0;
  let searchAbort = null;
  let diurnalArcCache = [];

  // DOM References
  const el = {
    topbarCoords: document.getElementById("topbar-coords"),
    activePlaceTitle: document.getElementById("active-place-title"),
    dataSourceBadge: document.getElementById("data-source-badge"),
    hemisphereBadge: document.getElementById("hemisphere-badge"),
    sundialSvg: document.getElementById("sundial-svg"),
    analemmaSvg: document.getElementById("analemma-svg"),
    equatorNotice: document.getElementById("equator-notice"),
    btnAnimate: document.getElementById("btn-animate"),
    btnAnimateLabel: document.getElementById("btn-animate-label"),
    btnNow: document.getElementById("btn-now"),
    btnNumerals: document.getElementById("btn-numerals"),
    btnDownloadSvg: document.getElementById("btn-download-svg"),
    btnShareLink: document.getElementById("btn-share-link"),
    btnSavePlace: document.getElementById("btn-save-place"),
    telSolarTime: document.getElementById("tel-solar-time"),
    telClockTime: document.getElementById("tel-clock-time"),
    telAltitude: document.getElementById("tel-altitude"),
    telAzimuth: document.getElementById("tel-azimuth"),
    telDeclination: document.getElementById("tel-declination"),
    telSunEvents: document.getElementById("tel-sun-events"),
    citySearchForm: document.getElementById("city-search-form"),
    citySearchInput: document.getElementById("city-search-input"),
    searchStatus: document.getElementById("search-status"),
    searchResults: document.getElementById("search-results"),
    savedPlacesWrap: document.getElementById("saved-places-wrap"),
    savedPlacesList: document.getElementById("saved-places-list"),
    sliderLat: document.getElementById("slider-lat"),
    sliderLon: document.getElementById("slider-lon"),
    sliderTime: document.getElementById("slider-time"),
    sliderDay: document.getElementById("slider-day"),
    sliderTz: document.getElementById("slider-tz"),
    outLat: document.getElementById("out-lat"),
    outLon: document.getElementById("out-lon"),
    outTime: document.getElementById("out-time"),
    outDay: document.getElementById("out-day"),
    outTz: document.getElementById("out-tz"),
    daySeasonLabel: document.getElementById("day-season-label"),
    timeSliderTicks: document.getElementById("time-slider-ticks"),
    chkDst: document.getElementById("chk-dst"),
    chkPolarHours: document.getElementById("chk-polar-hours"),
    meridianNote: document.getElementById("meridian-note"),
    eotBadge: document.getElementById("eot-badge"),
    eotTotal: document.getElementById("eot-total"),
    eotEcc: document.getElementById("eot-ecc"),
    eotObl: document.getElementById("eot-obl"),
    eotExplanation: document.getElementById("eot-explanation")
  };

  /* ------------------------------------------------------------------------
     Utility & Formatting Helpers
  ------------------------------------------------------------------------ */
  function clamp(val, min, max) {
    return Math.min(max, Math.max(min, val));
  }

  function wrapMinutes(mins) {
    const m = mins % 1440;
    return m < 0 ? m + 1440 : m;
  }

  function formatHHMM(totalMinutes) {
    const wrapped = wrapMinutes(Math.round(totalMinutes));
    const h = Math.floor(wrapped / 60);
    const m = wrapped % 60;
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
  }

  function formatLat(lat) {
    const dir = lat >= 0 ? "N" : "S";
    return `${Math.abs(lat).toFixed(2)}° ${dir}`;
  }

  function formatLon(lon) {
    const dir = lon >= 0 ? "E" : "W";
    return `${Math.abs(lon).toFixed(2)}° ${dir}`;
  }

  function formatSigned(val, decimals = 1, unit = "") {
    const sign = val >= 0 ? "+" : "−";
    return `${sign}${Math.abs(val).toFixed(decimals)}${unit}`;
  }

  function dayOfYearToDateLabel(doy) {
    let remaining = clamp(Math.round(doy), 1, 365);
    for (let i = 0; i < 12; i++) {
      if (remaining <= MONTH_DAYS[i]) {
        return `${MONTH_NAMES[i]} ${remaining}`;
      }
      remaining -= MONTH_DAYS[i];
    }
    return "Dec 31";
  }

  function dateToDayOfYear(date) {
    const start = new Date(date.getFullYear(), 0, 0);
    const diff = date - start;
    const oneDay = 1000 * 60 * 60 * 24;
    return clamp(Math.floor(diff / oneDay), 1, 365);
  }

  function compassCardinal(azDeg) {
    const dirs = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"];
    const idx = Math.round((((azDeg % 360) + 360) % 360) / 22.5) % 16;
    return dirs[idx];
  }

  function getStandardTzOffsetHours(ianaZone, fallbackLon) {
    if (ianaZone && typeof Intl !== "undefined" && Intl.DateTimeFormat) {
      try {
        // Sample January 15 (standard time in Northern Hemisphere) and July 15; pick the smaller offset to approximate standard non-DST time
        const jan = new Date(Date.UTC(2026, 0, 15, 12, 0, 0));
        const jul = new Date(Date.UTC(2026, 6, 15, 12, 0, 0));
        const parseOffset = (d) => {
          const parts = new Intl.DateTimeFormat("en-US", {
            timeZone: ianaZone,
            timeZoneName: "shortOffset"
          }).formatToParts(d);
          const tzPart = parts.find((p) => p.type === "timeZoneName");
          if (!tzPart) return null;
          const m = tzPart.value.match(/GMT([+-])(\d{1,2})(?::(\d{2}))?/i);
          if (!m) return tzPart.value === "GMT" || tzPart.value === "UTC" ? 0 : null;
          const sign = m[1] === "-" ? -1 : 1;
          const hrs = parseInt(m[2], 10);
          const mins = m[3] ? parseInt(m[3], 10) : 0;
          return sign * (hrs + mins / 60);
        };
        const offJan = parseOffset(jan);
        const offJul = parseOffset(jul);
        if (offJan !== null && offJul !== null) {
          return Math.min(offJan, offJul);
        }
        if (offJan !== null) return offJan;
      } catch (_) {
        // Fall through to longitude approximation
      }
    }
    return Math.round(fallbackLon / 15);
  }

  function createSvgEl(tag, attrs = {}) {
    const node = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) {
      node.setAttribute(k, String(v));
    }
    return node;
  }

  function escapeXml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  /* ------------------------------------------------------------------------
     Solar Ephemeris & Gnomonic Mathematics (Spencer 1971 / Spherical Astronomy)
  ------------------------------------------------------------------------ */
  function computeSolarDayData(dayOfYear, clockMinutes = 720) {
    const gamma = (2 * Math.PI / 365) * (dayOfYear - 1 + ((clockMinutes / 60) - 12) / 24);

    // Solar declination in radians (Spencer 1971)
    const declRad =
      0.006918 -
      0.399912 * Math.cos(gamma) +
      0.070257 * Math.sin(gamma) -
      0.006758 * Math.cos(2 * gamma) +
      0.000907 * Math.sin(2 * gamma) -
      0.002697 * Math.cos(3 * gamma) +
      0.00148 * Math.sin(3 * gamma);

    // Equation of Time in minutes (Spencer 1971)
    const eotMin =
      229.18 *
      (0.000075 +
        0.001868 * Math.cos(gamma) -
        0.032077 * Math.sin(gamma) -
        0.014615 * Math.cos(2 * gamma) -
        0.040849 * Math.sin(2 * gamma));

    // Analytical decomposition into Eccentricity & Axial Obliquity components
    const meanAnomaly = (2 * Math.PI / 365.2422) * (dayOfYear - 3.5);
    const trueEclipticLon =
      (2 * Math.PI / 365.2422) * (dayOfYear - 80.2) + 0.03342 * Math.sin(meanAnomaly);
    const eotEcc = -7.655 * Math.sin(meanAnomaly);
    const eotObl = 9.873 * Math.sin(2 * trueEclipticLon);

    return {
      gamma,
      declRad,
      declDeg: declRad * RAD,
      eotMin,
      eotEcc,
      eotObl
    };
  }

  function computeEphemeris(dayOfYear, clockMinutes, latDeg, lonDeg, tzHours, dstEnabled) {
    const solar = computeSolarDayData(dayOfYear, clockMinutes);
    const latRad = latDeg * DEG;
    const dstMin = dstEnabled ? 60 : 0;
    const stdMeridianDeg = tzHours * 15;
    const lonCorrectionMin = 4 * (lonDeg - stdMeridianDeg);

    // Apparent Solar Time (minutes from midnight)
    const apparentSolarMin = clockMinutes - dstMin + lonCorrectionMin + solar.eotMin;
    const hourAngleRad = ((apparentSolarMin / 60) - 12) * 15 * DEG;

    const sinAlt =
      Math.sin(latRad) * Math.sin(solar.declRad) +
      Math.cos(latRad) * Math.cos(solar.declRad) * Math.cos(hourAngleRad);
    const altRad = Math.asin(clamp(sinAlt, -1, 1));
    const altDeg = altRad * RAD;

    // Horizontal coordinates (East, North, Up) -> Azimuth clockwise from True North
    const east = -Math.cos(solar.declRad) * Math.sin(hourAngleRad);
    const north =
      Math.cos(latRad) * Math.sin(solar.declRad) -
      Math.sin(latRad) * Math.cos(solar.declRad) * Math.cos(hourAngleRad);
    const azRad = (Math.atan2(east, north) + 2 * Math.PI) % (2 * Math.PI);
    const azDeg = azRad * RAD;

    return {
      ...solar,
      latRad,
      dstMin,
      stdMeridianDeg,
      lonCorrectionMin,
      apparentSolarMin,
      hourAngleRad,
      altRad,
      altDeg,
      east,
      north,
      up: sinAlt,
      azRad,
      azDeg
    };
  }

  function computeDaylightEvents(dayOfYear, latDeg, lonDeg, tzHours, dstEnabled) {
    const noonData = computeSolarDayData(dayOfYear, 720);
    const latRad = latDeg * DEG;
    const dstMin = dstEnabled ? 60 : 0;
    const lonCorrectionMin = 4 * (lonDeg - tzHours * 15);
    const solarNoonClockMin = 720 + dstMin - lonCorrectionMin - noonData.eotMin;

    // Include -0.833° atmospheric refraction + solar disc radius for true civil sunrise/sunset
    const zen = 90.833 * DEG;
    const cosH0 =
      (Math.cos(zen) - Math.sin(latRad) * Math.sin(noonData.declRad)) /
      (Math.cos(latRad) * Math.cos(noonData.declRad));

    if (cosH0 <= -1) {
      return {
        mode: "midnight-sun",
        solarNoonClockMin,
        sunriseClockMin: null,
        sunsetClockMin: null,
        daylightMin: 1440
      };
    }
    if (cosH0 >= 1) {
      return {
        mode: "polar-night",
        solarNoonClockMin,
        sunriseClockMin: null,
        sunsetClockMin: null,
        daylightMin: 0
      };
    }

    const H0Deg = Math.acos(clamp(cosH0, -1, 1)) * RAD;
    const halfDayMin = H0Deg * 4;
    return {
      mode: "normal",
      solarNoonClockMin,
      sunriseClockMin: solarNoonClockMin - halfDayMin,
      sunsetClockMin: solarNoonClockMin + halfDayMin,
      daylightMin: halfDayMin * 2
    };
  }

  /**
   * Computes true horizontal sundial hour-line angle clockwise from North (+y)
   * using tan(theta) = sin(phi) * tan(H), properly placed in all 4 quadrants.
   */
  function computeHourLineAngleFromNorth(latDeg, hourFromMidnight) {
    const phi = latDeg * DEG;
    const H = (hourFromMidnight - 12) * 15 * DEG;
    const sinAbsPhi = Math.sin(Math.abs(phi));
    const xDir = sinAbsPhi * Math.sin(H);
    const yDir = (latDeg >= 0 ? 1 : -1) * Math.cos(H);
    return Math.atan2(xDir, yDir);
  }

  /* ------------------------------------------------------------------------
     Interactive SVG Sundial Renderer
  ------------------------------------------------------------------------ */
  function renderSundial() {
    const svg = el.sundialSvg;
    svg.textContent = "";

    const cx = 320;
    const cy = 320;
    const R_OUTER = 254;
    const R_COMPASS = 240;
    const R_SKY = 223;
    const R_CHAPTER_OUT = 204;
    const R_CHAPTER_IN = 168;
    const R_PLATE = 168;

    const eph = computeEphemeris(
      state.day,
      state.timeMin,
      state.lat,
      state.lon,
      state.tz,
      state.dst
    );
    const events = computeDaylightEvents(state.day, state.lat, state.lon, state.tz, state.dst);
    const absLat = Math.abs(state.lat);
    const hemiDir = state.lat >= 0 ? 1 : -1; // +1 = North (+y astronomical, -y SVG), -1 = South

    // Defs for engraved paper gradients, sun glow, and shadow clip
    const defs = createSvgEl("defs");

    const plateGrad = createSvgEl("radialGradient", { id: "plate-grad", cx: "45%", cy: "40%", r: "65%" });
    plateGrad.appendChild(createSvgEl("stop", { offset: "0%", "stop-color": "#fcf9f0" }));
    plateGrad.appendChild(createSvgEl("stop", { offset: "70%", "stop-color": "#f3ebd7" }));
    plateGrad.appendChild(createSvgEl("stop", { offset: "100%", "stop-color": "#e5dac0" }));
    defs.appendChild(plateGrad);

    const brassGrad = createSvgEl("linearGradient", { id: "brass-grad", x1: "0%", y1: "0%", x2: "100%", y2: "100%" });
    brassGrad.appendChild(createSvgEl("stop", { offset: "0%", "stop-color": "#e3aa4d" }));
    brassGrad.appendChild(createSvgEl("stop", { offset: "50%", "stop-color": "#c47d1a" }));
    brassGrad.appendChild(createSvgEl("stop", { offset: "100%", "stop-color": "#8b540b" }));
    defs.appendChild(brassGrad);

    const sunGlow = createSvgEl("radialGradient", { id: "sun-glow", cx: "50%", cy: "50%", r: "50%" });
    sunGlow.appendChild(createSvgEl("stop", { offset: "0%", "stop-color": "#ffd269", "stop-opacity": "0.95" }));
    sunGlow.appendChild(createSvgEl("stop", { offset: "55%", "stop-color": "#c47d1a", "stop-opacity": "0.4" }));
    sunGlow.appendChild(createSvgEl("stop", { offset: "100%", "stop-color": "#c47d1a", "stop-opacity": "0" }));
    defs.appendChild(sunGlow);

    const plateClip = createSvgEl("clipPath", { id: "plate-clip" });
    plateClip.appendChild(createSvgEl("circle", { cx, cy, r: R_CHAPTER_OUT }));
    defs.appendChild(plateClip);

    svg.appendChild(defs);

    // Subtle twilight/night wash when sun is below horizon
    if (eph.altDeg <= 0) {
      svg.appendChild(
        createSvgEl("circle", {
          cx,
          cy,
          r: R_OUTER + 6,
          fill: "rgba(28, 43, 69, 0.08)"
        })
      );
    }

    // Outer Engraved Almanac Rings
    svg.appendChild(
      createSvgEl("circle", {
        cx,
        cy,
        r: R_OUTER,
        fill: "#faf6eb",
        stroke: "#1c2b45",
        "stroke-width": 1.6
      })
    );
    svg.appendChild(
      createSvgEl("circle", {
        cx,
        cy,
        r: R_COMPASS,
        fill: "#f4efe2",
        stroke: "#c8bea8",
        "stroke-width": 1
      })
    );
    svg.appendChild(
      createSvgEl("circle", {
        cx,
        cy,
        r: R_CHAPTER_OUT,
        fill: "url(#plate-grad)",
        stroke: "#1c2b45",
        "stroke-width": 1.4
      })
    );
    svg.appendChild(
      createSvgEl("circle", {
        cx,
        cy,
        r: R_CHAPTER_IN,
        fill: "none",
        stroke: "#a79b82",
        "stroke-width": 0.9
      })
    );
    svg.appendChild(
      createSvgEl("circle", {
        cx,
        cy,
        r: 96,
        fill: "none",
        stroke: "#d5cbb5",
        "stroke-width": 0.8,
        "stroke-dasharray": "3 4"
      })
    );

    // Compass Degree Ticks & Cardinal Bearings
    const compassGroup = createSvgEl("g", { class: "compass-ring" });
    for (let deg = 0; deg < 360; deg += 5) {
      const rad = deg * DEG;
      const isCardinal = deg % 90 === 0;
      const isMajor = deg % 30 === 0;
      const r1 = R_OUTER;
      const r2 = isCardinal ? R_COMPASS - 3 : isMajor ? R_OUTER - 8 : R_OUTER - 4;
      compassGroup.appendChild(
        createSvgEl("line", {
          x1: cx + r1 * Math.sin(rad),
          y1: cy - r1 * Math.cos(rad),
          x2: cx + r2 * Math.sin(rad),
          y2: cy - r2 * Math.cos(rad),
          stroke: isCardinal ? "#1c2b45" : "#8d826c",
          "stroke-width": isCardinal ? 1.5 : isMajor ? 1 : 0.65
        })
      );
    }

    const cardinals = [
      { deg: 0, label: "N", color: "#2e7d6b", size: 13 },
      { deg: 45, label: "NE", color: "#525e70", size: 9.5 },
      { deg: 90, label: "E", color: "#1c2b45", size: 12 },
      { deg: 135, label: "SE", color: "#525e70", size: 9.5 },
      { deg: 180, label: "S", color: "#2e7d6b", size: 13 },
      { deg: 225, label: "SW", color: "#525e70", size: 9.5 },
      { deg: 270, label: "W", color: "#1c2b45", size: 12 },
      { deg: 315, label: "NW", color: "#525e70", size: 9.5 }
    ];
    for (const c of cardinals) {
      const rad = c.deg * DEG;
      const rLbl = R_OUTER + 14;
      const tx = cx + rLbl * Math.sin(rad);
      const ty = cy - rLbl * Math.cos(rad) + 4;
      const t = createSvgEl("text", {
        x: tx,
        y: ty,
        "text-anchor": "middle",
        fill: c.color,
        "font-size": c.size,
        "font-weight": c.deg % 90 === 0 ? "700" : "600",
        "font-family": "Palatino, Georgia, serif"
      });
      t.textContent = c.label;
      compassGroup.appendChild(t);
    }
    svg.appendChild(compassGroup);

    // North-South & East-West Engraved Crosshairs
    svg.appendChild(
      createSvgEl("line", {
        x1: cx,
        y1: cy - R_CHAPTER_OUT,
        x2: cx,
        y2: cy + R_CHAPTER_OUT,
        stroke: "#c8bea8",
        "stroke-width": 1,
        "stroke-dasharray": "4 3"
      })
    );
    svg.appendChild(
      createSvgEl("line", {
        x1: cx - R_CHAPTER_OUT,
        y1: cy,
        x2: cx + R_CHAPTER_OUT,
        y2: cy,
        stroke: "#c8bea8",
        "stroke-width": 1,
        "stroke-dasharray": "4 3"
      })
    );

    // Hour Lines & Chapter Ring Numerals
    const showAll24 = state.polarHours || absLat > 62;
    const startH = showAll24 ? 0 : 4;
    const endH = showAll24 ? 23 : 20;

    const hourGroup = createSvgEl("g", { "clip-path": "url(#plate-clip)" });

    // Quarter-hour & half-hour ticks on the chapter ring
    const stepQuarter = 0.25;
    for (let h = startH; h <= endH; h += stepQuarter) {
      const isWholeHour = Math.abs(h - Math.round(h)) < 0.001;
      const isHalfHour = Math.abs((h * 2) - Math.round(h * 2)) < 0.001;
      if (isWholeHour) continue;
      const theta = computeHourLineAngleFromNorth(state.lat, h);
      const rOut = R_CHAPTER_OUT;
      const rIn = isHalfHour ? R_CHAPTER_IN - 6 : R_CHAPTER_OUT - 9;
      hourGroup.appendChild(
        createSvgEl("line", {
          x1: cx + rOut * Math.sin(theta),
          y1: cy - rOut * Math.cos(theta),
          x2: cx + rIn * Math.sin(theta),
          y2: cy - rIn * Math.cos(theta),
          stroke: isHalfHour ? "#8e846f" : "#b8ae99",
          "stroke-width": isHalfHour ? 0.9 : 0.6
        })
      );
    }

    // Whole hour radial lines & Roman/Arabic labels
    for (let h = startH; h <= endH; h += 1) {
      if (showAll24 && h === 24) continue;
      const theta = computeHourLineAngleFromNorth(state.lat, h);
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);
      const isNoon = h === 12;

      hourGroup.appendChild(
        createSvgEl("line", {
          x1: cx + (isNoon ? 0 : 18) * sinT,
          y1: cy - (isNoon ? 0 : 18) * cosT,
          x2: cx + R_CHAPTER_OUT * sinT,
          y2: cy - R_CHAPTER_OUT * cosT,
          stroke: isNoon ? "#2e7d6b" : "#1c2b45",
          "stroke-width": isNoon ? 1.7 : 1.05,
          "stroke-opacity": isNoon ? 0.95 : 0.72
        })
      );

      // Numeral inside chapter ring (skipped near equator where lines collapse)
      if (absLat >= 2 || isNoon || h === 6 || h === 18) {
        const rNum = (R_CHAPTER_OUT + R_CHAPTER_IN) / 2;
        const nx = cx + rNum * sinT;
        const ny = cy - rNum * cosT;
        const label = state.roman ? ROMAN_HOURS[h % 24] : String(h);
        const rotDeg = (theta * RAD);
        const keepUpright = Math.abs(rotDeg) > 95 ? rotDeg + 180 : rotDeg;

        const txt = createSvgEl("text", {
          x: nx,
          y: ny + 4,
          "text-anchor": "middle",
          fill: isNoon ? "#2e7d6b" : "#1c2b45",
          "font-size": isNoon ? 14 : 11.5,
          "font-weight": isNoon ? "700" : "600",
          "font-family": state.roman ? "Palatino, Georgia, serif" : "ui-monospace, monospace",
          transform: `rotate(${keepUpright.toFixed(2)} ${nx.toFixed(2)} ${ny.toFixed(2)})`
        });
        txt.textContent = label;
        hourGroup.appendChild(txt);
      }
    }
    svg.appendChild(hourGroup);

    // Diurnal Sun Path Arc across Sky Perimeter (R_SKY)
    const minSlider = Number(el.sliderTime.min);
    const maxSlider = Number(el.sliderTime.max);
    diurnalArcCache = [];
    const arcSegments = [];
    let activeSeg = [];

    for (let m = 0; m <= 1440; m += 10) {
      const sample = computeEphemeris(state.day, m, state.lat, state.lon, state.tz, state.dst);
      const sx = cx + R_SKY * Math.sin(sample.azRad);
      const sy = cy - R_SKY * Math.cos(sample.azRad);
      if (m >= minSlider && m <= maxSlider) {
        diurnalArcCache.push({ min: m, x: sx, y: sy, altDeg: sample.altDeg });
      }
      if (sample.altDeg > 0) {
        activeSeg.push(`${sx.toFixed(1)},${sy.toFixed(1)}`);
      } else if (activeSeg.length > 1) {
        arcSegments.push(activeSeg);
        activeSeg = [];
      } else {
        activeSeg = [];
      }
    }
    if (activeSeg.length > 1) {
      arcSegments.push(activeSeg);
    }

    for (const seg of arcSegments) {
      svg.appendChild(
        createSvgEl("polyline", {
          points: seg.join(" "),
          fill: "none",
          stroke: "#c47d1a",
          "stroke-width": 2.4,
          "stroke-opacity": 0.72,
          "stroke-linecap": "round"
        })
      );
    }

    // Sunrise & Sunset Dots on Sky Ring
    if (events.mode === "normal") {
      const riseEph = computeEphemeris(state.day, events.sunriseClockMin, state.lat, state.lon, state.tz, state.dst);
      const setEph = computeEphemeris(state.day, events.sunsetClockMin, state.lat, state.lon, state.tz, state.dst);
      for (const [pt, lbl] of [[riseEph, "Rise"], [setEph, "Set"]]) {
        const px = cx + R_SKY * Math.sin(pt.azRad);
        const py = cy - R_SKY * Math.cos(pt.azRad);
        svg.appendChild(
          createSvgEl("circle", {
            cx: px,
            cy: py,
            r: 4,
            fill: "#faf6eb",
            stroke: "#c47d1a",
            "stroke-width": 1.6
          })
        );
        const t = createSvgEl("text", {
          x: px + (px < cx ? -10 : 10),
          y: py + 3,
          "text-anchor": px < cx ? "end" : "start",
          fill: "#8b540b",
          "font-size": 8.5,
          "font-family": "ui-monospace, monospace"
        });
        t.textContent = lbl;
        svg.appendChild(t);
      }
    }

    // Gnomon Geometry & Live Cast Shadow
    const gBaseLen = 104; // physical length along meridian on dial plate
    const effectiveAngle = Math.max(absLat, 1.5);
    const zTipReal = gBaseLen * Math.tan(effectiveAngle * DEG);
    const zTipVisual = Math.min(zTipReal, 150);

    // Base point B on plate (North for Northern hemisphere, South for Southern)
    const bx = cx;
    const by = cy - hemiDir * gBaseLen;

    // 3D-projected visual tip so the user sees the brass triangular fin rising from the plate
    const tipVisX = cx + zTipVisual * 0.22;
    const tipVisY = by - zTipVisual * 0.12;

    if (eph.altDeg > 0.2) {
      // Exact 3D ray intersection of gnomon tip T = (0, hemiDir * gBaseLen, zTipReal) onto z = 0
      const up = Math.max(eph.up, 0.015);
      const xShadow = -(zTipReal / up) * eph.east;
      const yShadow = hemiDir * gBaseLen - (zTipReal / up) * eph.north; // North-positive

      // Convert shadow vector from origin O to SVG coords (cx + x, cy - y)
      const tipLen = Math.hypot(xShadow, yShadow);
      const edgeScale = tipLen > R_PLATE ? R_PLATE / tipLen : 1;
      const sxClip = cx + xShadow * edgeScale;
      const syClip = cy - yShadow * edgeScale;

      // Full cast shadow triangle O -> B -> S_clipped
      const shadowGroup = createSvgEl("g", { "clip-path": "url(#plate-clip)" });
      shadowGroup.appendChild(
        createSvgEl("polygon", {
          points: `${cx},${cy} ${bx},${by} ${sxClip.toFixed(2)},${syClip.toFixed(2)}`,
          fill: "rgba(28, 43, 69, 0.23)"
        })
      );

      // Razor-sharp time-telling shadow edge O -> S
      shadowGroup.appendChild(
        createSvgEl("line", {
          x1: cx,
          y1: cy,
          x2: sxClip.toFixed(2),
          y2: syClip.toFixed(2),
          stroke: "#1c2b45",
          "stroke-width": 2.6,
          "stroke-linecap": "round"
        })
      );

      // Nodus pin shadow dot (if tip falls inside dial plate)
      if (tipLen <= R_PLATE) {
        shadowGroup.appendChild(
          createSvgEl("circle", {
            cx: sxClip,
            cy: syClip,
            r: 3.4,
            fill: "#c47d1a",
            stroke: "#1c2b45",
            "stroke-width": 1
          })
        );
      }
      svg.appendChild(shadowGroup);

      // Golden solar sightline from Sun Disc -> Visual Gnomon Tip -> Shadow Tip
      const sunX = cx + R_SKY * Math.sin(eph.azRad);
      const sunY = cy - R_SKY * Math.cos(eph.azRad);
      svg.appendChild(
        createSvgEl("line", {
          x1: sunX,
          y1: sunY,
          x2: tipVisX,
          y2: tipVisY,
          stroke: "#c47d1a",
          "stroke-width": 1.1,
          "stroke-dasharray": "4 4",
          "stroke-opacity": 0.65
        })
      );
      if (tipLen <= R_PLATE) {
        svg.appendChild(
          createSvgEl("line", {
            x1: tipVisX,
            y1: tipVisY,
            x2: sxClip,
            y2: syClip,
            stroke: "#c47d1a",
            "stroke-width": 1.1,
            "stroke-dasharray": "3 3",
            "stroke-opacity": 0.55
          })
        );
      }
    }

    // Draw Standing Brass Gnomon Triangle (O -> B -> T_vis)
    const gnomonGroup = createSvgEl("g", { class: "gnomon-fin" });
    if (absLat >= 1.5) {
      gnomonGroup.appendChild(
        createSvgEl("polygon", {
          points: `${cx},${cy} ${bx},${by} ${tipVisX.toFixed(2)},${tipVisY.toFixed(2)}`,
          fill: "url(#brass-grad)",
          "fill-opacity": 0.88,
          stroke: "#1c2b45",
          "stroke-width": 1.4,
          "stroke-linejoin": "round"
        })
      );
    }
    // Sub-style anchor line O -> B on the plate
    gnomonGroup.appendChild(
      createSvgEl("line", {
        x1: cx,
        y1: cy,
        x2: bx,
        y2: by,
        stroke: "#1c2b45",
        "stroke-width": 2.4,
        "stroke-linecap": "round"
      })
    );
    // Brass Pivot Center
    gnomonGroup.appendChild(
      createSvgEl("circle", {
        cx,
        cy,
        r: 4.5,
        fill: "#c47d1a",
        stroke: "#1c2b45",
        "stroke-width": 1.4
      })
    );
    svg.appendChild(gnomonGroup);

    // Interactive Sun Handle on Sky Ring
    const sunX = cx + R_SKY * Math.sin(eph.azRad);
    const sunY = cy - R_SKY * Math.cos(eph.azRad);
    const sunGroup = createSvgEl("g", { class: "sun-handle" });

    if (eph.altDeg > 0) {
      sunGroup.appendChild(createSvgEl("circle", { cx: sunX, cy: sunY, r: 22, fill: "url(#sun-glow)" }));
      sunGroup.appendChild(
        createSvgEl("circle", {
          cx: sunX,
          cy: sunY,
          r: 10,
          fill: "#ffd269",
          stroke: "#c47d1a",
          "stroke-width": 2
        })
      );
      sunGroup.appendChild(createSvgEl("circle", { cx: sunX, cy: sunY, r: 3.5, fill: "#1c2b45" }));
    } else {
      sunGroup.appendChild(
        createSvgEl("circle", {
          cx: sunX,
          cy: sunY,
          r: 8.5,
          fill: "#eae2cf",
          stroke: "#3a4a66",
          "stroke-width": 1.8,
          "stroke-dasharray": "3 2"
        })
      );
    }
    svg.appendChild(sunGroup);

    // Corner Spandrel Vignettes (outside the R=254 outer ring)
    renderDialCorners(svg, eph, absLat);
  }

  function renderDialCorners(svg, eph, absLat) {
    // Top-Left: Latitude & Hemisphere
    const tl = createSvgEl("g");
    const tlTitle = createSvgEl("text", { x: 16, y: 24, fill: "#2e7d6b", "font-size": 9.5, "font-weight": 700, "letter-spacing": "0.1em" });
    tlTitle.textContent = "LATITUDE (φ)";
    const tlVal = createSvgEl("text", { x: 16, y: 42, fill: "#1c2b45", "font-size": 14, "font-weight": 700, "font-family": "ui-monospace, monospace" });
    tlVal.textContent = formatLat(state.lat);
    tl.append(tlTitle, tlVal);
    svg.appendChild(tl);

    // Top-Right: Equation of Time
    const tr = createSvgEl("g");
    const trTitle = createSvgEl("text", { x: 624, y: 24, "text-anchor": "end", fill: "#2e7d6b", "font-size": 9.5, "font-weight": 700, "letter-spacing": "0.1em" });
    trTitle.textContent = "EQUATION OF TIME";
    const trVal = createSvgEl("text", { x: 624, y: 42, "text-anchor": "end", fill: "#1c2b45", "font-size": 14, "font-weight": 700, "font-family": "ui-monospace, monospace" });
    trVal.textContent = `${formatSigned(eph.eotMin, 1)}m`;
    tr.append(trTitle, trVal);
    svg.appendChild(tr);

    // Bottom-Left: True-Scale Gnomon Profile Diagram
    const bl = createSvgEl("g", { transform: "translate(16, 540)" });
    bl.appendChild(createSvgEl("rect", { x: 0, y: 0, width: 106, height: 84, rx: 4, fill: "#faf6eb", stroke: "#c8bea8", "stroke-width": 1 }));
    const blLabel = createSvgEl("text", { x: 8, y: 15, fill: "#2e7d6b", "font-size": 8.5, "font-weight": 700, "letter-spacing": "0.08em" });
    blLabel.textContent = "GNOMON ANGLE";
    bl.appendChild(blLabel);

    const gx0 = 14;
    const gy0 = 70;
    const maxW = 74;
    const maxH = 44;
    const tanA = Math.tan(clamp(absLat, 1, 88) * DEG);
    let triW = maxW;
    let triH = triW * tanA;
    if (triH > maxH) {
      triH = maxH;
      triW = triH / tanA;
    }
    triW = Math.max(triW, 8);
    bl.appendChild(
      createSvgEl("polygon", {
        points: `${gx0},${gy0} ${gx0 + triW},${gy0} ${gx0 + triW},${gy0 - triH}`,
        fill: "rgba(196, 125, 26, 0.28)",
        stroke: "#1c2b45",
        "stroke-width": 1.3
      })
    );
    const angTxt = createSvgEl("text", { x: 98, y: 72, "text-anchor": "end", fill: "#1c2b45", "font-size": 11, "font-weight": 700, "font-family": "ui-monospace, monospace" });
    angTxt.textContent = `${absLat.toFixed(1)}°`;
    bl.appendChild(angTxt);
    svg.appendChild(bl);

    // Bottom-Right: Live Solar Altitude Gauge
    const br = createSvgEl("g", { transform: "translate(518, 540)" });
    br.appendChild(createSvgEl("rect", { x: 0, y: 0, width: 106, height: 84, rx: 4, fill: "#faf6eb", stroke: "#c8bea8", "stroke-width": 1 }));
    const brLabel = createSvgEl("text", { x: 98, y: 15, "text-anchor": "end", fill: "#2e7d6b", "font-size": 8.5, "font-weight": 700, "letter-spacing": "0.08em" });
    brLabel.textContent = "SOLAR ALT (α)";
    br.appendChild(brLabel);

    const ax0 = 16;
    const ay0 = 68;
    const arm = 48;
    br.appendChild(createSvgEl("line", { x1: ax0, y1: ay0, x2: ax0 + arm, y2: ay0, stroke: "#8d826c", "stroke-width": 1.2 }));
    const altR = clamp(eph.altDeg, -30, 90) * DEG;
    const sx = ax0 + arm * Math.cos(altR);
    const sy = ay0 - arm * Math.sin(altR);
    br.appendChild(
      createSvgEl("line", {
        x1: ax0,
        y1: ay0,
        x2: sx,
        y2: sy,
        stroke: eph.altDeg > 0 ? "#c47d1a" : "#3a4a66",
        "stroke-width": 1.8
      })
    );
    br.appendChild(
      createSvgEl("circle", {
        cx: sx,
        cy: sy,
        r: 3.5,
        fill: eph.altDeg > 0 ? "#ffd269" : "#eae2cf",
        stroke: eph.altDeg > 0 ? "#c47d1a" : "#3a4a66",
        "stroke-width": 1.3
      })
    );
    const altTxt = createSvgEl("text", { x: 98, y: 72, "text-anchor": "end", fill: "#1c2b45", "font-size": 11, "font-weight": 700, "font-family": "ui-monospace, monospace" });
    altTxt.textContent = `${formatSigned(eph.altDeg, 1, "°")}`;
    br.appendChild(altTxt);
    svg.appendChild(br);
  }

  /* ------------------------------------------------------------------------
     Interactive Figure-8 Analemma Renderer
  ------------------------------------------------------------------------ */
  function renderAnalemma() {
    const svg = el.analemmaSvg;
    svg.textContent = "";

    const W = 380;
    const H = 250;
    const padL = 44;
    const padR = 20;
    const padT = 22;
    const padB = 34;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;

    const mapX = (eot) => padL + ((eot + 18) / 36) * plotW;
    const mapY = (decl) => padT + ((26 - decl) / 52) * plotH;

    // Gridlines: EoT (-15..+15) & Declination (-23.4, 0, +23.4)
    const xZero = mapX(0);
    const yZero = mapY(0);

    for (const m of [-15, -10, -5, 0, 5, 10, 15]) {
      const gx = mapX(m);
      svg.appendChild(
        createSvgEl("line", {
          x1: gx,
          y1: padT,
          x2: gx,
          y2: H - padB,
          stroke: m === 0 ? "#1c2b45" : "#d8ceba",
          "stroke-width": m === 0 ? 1.1 : 0.7,
          "stroke-dasharray": m === 0 ? "none" : "2 3"
        })
      );
      if (m % 5 === 0) {
        const lbl = createSvgEl("text", {
          x: gx,
          y: H - padB + 13,
          "text-anchor": "middle",
          fill: "#525e70",
          "font-size": 8.5,
          "font-family": "ui-monospace, monospace"
        });
        lbl.textContent = m === 0 ? "0m" : `${m > 0 ? "+" : ""}${m}`;
        svg.appendChild(lbl);
      }
    }

    for (const [d, name] of [[23.44, "+23.4°"], [0, "0° Eq"], [-23.44, "−23.4°"]]) {
      const gy = mapY(d);
      svg.appendChild(
        createSvgEl("line", {
          x1: padL,
          y1: gy,
          x2: W - padR,
          y2: gy,
          stroke: d === 0 ? "#1c2b45" : "#d8ceba",
          "stroke-width": d === 0 ? 1.1 : 0.7,
          "stroke-dasharray": d === 0 ? "none" : "3 3"
        })
      );
      const lbl = createSvgEl("text", {
        x: padL - 6,
        y: gy + 3,
        "text-anchor": "end",
        fill: "#525e70",
        "font-size": 8.5,
        "font-family": "ui-monospace, monospace"
      });
      lbl.textContent = name;
      svg.appendChild(lbl);
    }

    // Axis captions
    const slowTxt = createSvgEl("text", { x: padL + 2, y: H - 5, fill: "#7c4c0a", "font-size": 8.5, "font-style": "italic" });
    slowTxt.textContent = "← Sun Slow (trails clock)";
    const fastTxt = createSvgEl("text", { x: W - padR - 2, y: H - 5, "text-anchor": "end", fill: "#1c5749", "font-size": 8.5, "font-style": "italic" });
    fastTxt.textContent = "Sun Fast (leads clock) →";
    svg.append(slowTxt, fastTxt);

    // Figure-8 Loop Path across all 365 days
    const pts = [];
    for (let d = 1; d <= 365; d++) {
      const s = computeSolarDayData(d, 720);
      pts.push(`${mapX(s.eotMin).toFixed(1)},${mapY(s.declDeg).toFixed(1)}`);
    }
    pts.push(pts[0]);
    svg.appendChild(
      createSvgEl("polyline", {
        points: pts.join(" "),
        fill: "none",
        stroke: "#2e7d6b",
        "stroke-width": 2,
        "stroke-linejoin": "round"
      })
    );

    // Month markers on the loop
    for (let m = 0; m < 12; m++) {
      const doy = MONTH_START_DOY[m];
      const s = computeSolarDayData(doy, 720);
      const mx = mapX(s.eotMin);
      const my = mapY(s.declDeg);
      svg.appendChild(createSvgEl("circle", { cx: mx, cy: my, r: 2.3, fill: "#1c2b45" }));
      const offsetX = s.eotMin >= 0 ? 6 : -6;
      const anchor = s.eotMin >= 0 ? "start" : "end";
      const lbl = createSvgEl("text", {
        x: mx + offsetX,
        y: my + 3,
        "text-anchor": anchor,
        fill: "#3a4a66",
        "font-size": 8,
        "font-family": "ui-monospace, monospace"
      });
      lbl.textContent = MONTH_NAMES[m];
      svg.appendChild(lbl);
    }

    // Active Day Glowing Marker
    const todayData = computeSolarDayData(state.day, state.timeMin);
    const ax = mapX(todayData.eotMin);
    const ay = mapY(todayData.declDeg);

    svg.appendChild(
      createSvgEl("line", {
        x1: xZero,
        y1: ay,
        x2: ax,
        y2: ay,
        stroke: "#c47d1a",
        "stroke-width": 1,
        "stroke-dasharray": "2 2"
      })
    );
    svg.appendChild(
      createSvgEl("circle", {
        cx: ax,
        cy: ay,
        r: 7.5,
        fill: "rgba(196, 125, 26, 0.25)"
      })
    );
    svg.appendChild(
      createSvgEl("circle", {
        cx: ax,
        cy: ay,
        r: 4.5,
        fill: "#c47d1a",
        stroke: "#1c2b45",
        "stroke-width": 1.3
      })
    );
  }

  /* ------------------------------------------------------------------------
     Printable Cut-and-Fold SVG Sundial Generator
  ------------------------------------------------------------------------ */
  function buildPrintableSundialSVG() {
    const absLat = Math.abs(state.lat);
    const cx = 400;
    const cy = 345;
    const R_OUT = 258;
    const R_NUM = 232;
    const R_IN = 205;
    const isNorth = state.lat >= 0;
    const showAll24 = state.polarHours || absLat > 62;
    const startH = showAll24 ? 0 : 4;
    const endH = showAll24 ? 23 : 20;

    let hourLinesSvg = "";
    for (let h = startH; h <= endH; h += 0.5) {
      const isWhole = Math.abs(h - Math.round(h)) < 0.001;
      const theta = computeHourLineAngleFromNorth(state.lat, h);
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);
      const rStart = isWhole ? (h === 12 ? 0 : 28) : R_IN;
      const x1 = (cx + rStart * sinT).toFixed(2);
      const y1 = (cy - rStart * cosT).toFixed(2);
      const x2 = (cx + R_OUT * sinT).toFixed(2);
      const y2 = (cy - R_OUT * cosT).toFixed(2);

      hourLinesSvg += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#1c2b45" stroke-width="${isWhole ? (h === 12 ? 2 : 1.2) : 0.7}" stroke-opacity="${isWhole ? 0.9 : 0.6}"/>`;

      if (isWhole && (absLat >= 2 || h === 12 || h === 6 || h === 18)) {
        const nx = cx + R_NUM * sinT;
        const ny = cy - R_NUM * cosT;
        const label = state.roman ? ROMAN_HOURS[h % 24] : String(h);
        const rot = theta * RAD;
        const upright = Math.abs(rot) > 95 ? rot + 180 : rot;
        hourLinesSvg += `<text x="${nx.toFixed(2)}" y="${(ny + 4).toFixed(2)}" text-anchor="middle" font-family="Palatino, Georgia, serif" font-size="${h === 12 ? 16 : 13}" font-weight="${h === 12 ? "bold" : "normal"}" fill="#1c2b45" transform="rotate(${upright.toFixed(2)} ${nx.toFixed(2)} ${ny.toFixed(2)})">${label}</text>`;
      }
    }

    // Gnomon slot length along meridian
    const slotLen = 165;
    const slotY2 = isNorth ? cy - slotLen : cy + slotLen;

    // Cut-and-Fold Gnomon Template Geometry (below dial plate)
    const gnomonBase = 240;
    const clampedDeg = clamp(absLat, 2, 74);
    const gnomonHeight = gnomonBase * Math.tan(clampedDeg * DEG);
    const scaledBase = gnomonHeight > 220 ? 220 / Math.tan(clampedDeg * DEG) : gnomonBase;
    const scaledHeight = scaledBase * Math.tan(clampedDeg * DEG);

    const gxLeft = 400 - scaledBase / 2;
    const gxRight = 400 + scaledBase / 2;
    const gyBase = 965;
    const gyTop = gyBase - scaledHeight;
    const tabH = 26;

    const lonCorr = 4 * (state.lon - state.tz * 15);
    const corrLabel = `${lonCorr >= 0 ? "+" : ""}${lonCorr.toFixed(1)} min vs UTC${state.tz >= 0 ? "+" : ""}${state.tz}`;

    return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 1060" width="800" height="1060">
  <rect width="800" height="1060" fill="#ffffff"/>
  <rect x="22" y="22" width="756" height="1016" fill="none" stroke="#1c2b45" stroke-width="1.5"/>
  <rect x="28" y="28" width="744" height="1004" fill="none" stroke="#a79b82" stroke-width="0.7"/>

  <text x="400" y="56" text-anchor="middle" font-family="Palatino, Georgia, serif" font-size="22" font-weight="bold" fill="#1c2b45" letter-spacing="2">HORIZONTAL LATITUDE SUNDIAL</text>
  <text x="400" y="76" text-anchor="middle" font-family="ui-monospace, monospace" font-size="11.5" fill="#2e7d6b">${escapeXml(state.name)} · ${escapeXml(formatLat(state.lat))}, ${escapeXml(formatLon(state.lon))} · Meridian Corr: ${escapeXml(corrLabel)}</text>

  <!-- Dial Plate -->
  <circle cx="${cx}" cy="${cy}" r="${R_OUT + 12}" fill="none" stroke="#1c2b45" stroke-width="1.4" stroke-dasharray="6 4"/>
  <circle cx="${cx}" cy="${cy}" r="${R_OUT}" fill="#fcfaf4" stroke="#1c2b45" stroke-width="1.8"/>
  <circle cx="${cx}" cy="${cy}" r="${R_IN}" fill="none" stroke="#1c2b45" stroke-width="1"/>
  <line x1="${cx - R_OUT}" y1="${cy}" x2="${cx + R_OUT}" y2="${cy}" stroke="#a79b82" stroke-width="0.8" stroke-dasharray="4 4"/>
  <line x1="${cx}" y1="${cy - R_OUT}" x2="${cx}" y2="${cy + R_OUT}" stroke="#a79b82" stroke-width="0.8" stroke-dasharray="4 4"/>

  ${hourLinesSvg}

  <!-- Gnomon Mount Line -->
  <line x1="${cx}" y1="${cy}" x2="${cx}" y2="${slotY2}" stroke="#2e7d6b" stroke-width="2.6"/>
  <circle cx="${cx}" cy="${cy}" r="4" fill="#1c2b45"/>
  <text x="${cx + 8}" y="${(cy + slotY2) / 2}" font-family="ui-monospace, monospace" font-size="9.5" fill="#2e7d6b" transform="rotate(-90 ${cx + 8} ${(cy + slotY2) / 2})" text-anchor="middle">GLUE GNOMON BASE HERE</text>

  <!-- Compass Orientations -->
  <text x="${cx}" y="${cy - R_OUT - 18}" text-anchor="middle" font-family="Palatino, Georgia, serif" font-size="14" font-weight="bold" fill="#1c2b45">N (True North)</text>
  <text x="${cx}" y="${cy + R_OUT + 28}" text-anchor="middle" font-family="Palatino, Georgia, serif" font-size="14" font-weight="bold" fill="#1c2b45">S (True South)</text>
  <text x="${cx - R_OUT - 16}" y="${cy + 5}" text-anchor="end" font-family="Palatino, Georgia, serif" font-size="14" font-weight="bold" fill="#1c2b45">W</text>
  <text x="${cx + R_OUT + 16}" y="${cy + 5}" text-anchor="start" font-family="Palatino, Georgia, serif" font-size="14" font-weight="bold" fill="#1c2b45">E</text>

  <!-- Cut-and-Fold Gnomon Triangle Section -->
  <line x1="60" y1="658" x2="740" y2="658" stroke="#a79b82" stroke-width="1"/>
  <text x="400" y="684" text-anchor="middle" font-family="Palatino, Georgia, serif" font-size="16" font-weight="bold" fill="#1c2b45">CUT-AND-FOLD GNOMON STYLE (${absLat.toFixed(1)}° ELEVATION)</text>
  <text x="400" y="702" text-anchor="middle" font-family="Palatino, Georgia, serif" font-size="11.5" fill="#525e70">Cut along solid navy outline · Fold glue tabs along dashed verdigris lines · Mount upright with ${isNorth ? "high edge toward North" : "high edge toward South"}</text>

  <!-- Gnomon Triangle + Fold Tabs -->
  <polygon points="${gxLeft.toFixed(2)},${gyBase} ${gxRight.toFixed(2)},${gyBase} ${gxRight.toFixed(2)},${gyTop.toFixed(2)}" fill="#f4efe2" stroke="#1c2b45" stroke-width="1.8"/>
  <polygon points="${gxLeft.toFixed(2)},${gyBase} ${gxRight.toFixed(2)},${gyBase} ${(gxRight - 14).toFixed(2)},${gyBase + tabH} ${(gxLeft + 14).toFixed(2)},${gyBase + tabH}" fill="none" stroke="#1c2b45" stroke-width="1.4"/>
  <line x1="${gxLeft.toFixed(2)}" y1="${gyBase}" x2="${gxRight.toFixed(2)}" y2="${gyBase}" stroke="#2e7d6b" stroke-width="1.8" stroke-dasharray="6 4"/>
  <text x="400" y="${gyBase + 17}" text-anchor="middle" font-family="ui-monospace, monospace" font-size="9.5" fill="#2e7d6b">FOLD TAB (GLUE TO SUB-STYLE LINE)</text>
  <text x="${(gxLeft + 46).toFixed(2)}" y="${gyBase - 10}" font-family="ui-monospace, monospace" font-size="12" font-weight="bold" fill="#1c2b45">θ = ${absLat.toFixed(1)}°</text>
  ${absLat < 2 ? `<text x="400" y="${gyBase - 40}" text-anchor="middle" font-family="Palatino, Georgia, serif" font-size="11" fill="#c47d1a">Note: Near the equator (|φ| &lt; 2°), horizontal gnomon style lies nearly flat.</text>` : ""}

  <text x="400" y="1020" text-anchor="middle" font-family="ui-monospace, monospace" font-size="10" fill="#525e70">Generated by Latitude Sundial · Built with Gemini 4 Hydrogen · mehditalebi.dev</text>
</svg>`;
  }

  /* ------------------------------------------------------------------------
     State Synchronization, Telemetry, & Controls
  ------------------------------------------------------------------------ */
  function updateUI() {
    const absLat = Math.abs(state.lat);

    // Automatically unlock 24h slider if polar latitude or explicitly toggled
    const use24 = state.polarHours || absLat > 62;
    const minT = use24 ? 0 : 240;
    const maxT = use24 ? 1435 : 1320;
    el.sliderTime.min = String(minT);
    el.sliderTime.max = String(maxT);
    state.timeMin = clamp(state.timeMin, minT, maxT);

    el.timeSliderTicks.innerHTML = use24
      ? "<span>00:00</span><span>12:00</span><span>23:55</span>"
      : "<span>04:00</span><span>13:00</span><span>22:00</span>";

    const eph = computeEphemeris(
      state.day,
      state.timeMin,
      state.lat,
      state.lon,
      state.tz,
      state.dst
    );
    const events = computeDaylightEvents(state.day, state.lat, state.lon, state.tz, state.dst);

    // Headers & Badges
    el.topbarCoords.textContent = `${formatLat(state.lat)}, ${formatLon(state.lon)}`;
    el.activePlaceTitle.textContent = state.name;
    el.dataSourceBadge.dataset.mode = state.dataSource;
    el.dataSourceBadge.textContent =
      state.dataSource === "live" ? "Live Open-Meteo data" : "Sample / Offline catalog";

    const hemiLabel = absLat < 1
      ? "Equatorial Zone · Degenerate Horizontal"
      : state.lat >= 0
      ? `Northern Dial · Gnomon ${absLat.toFixed(1)}°`
      : `Southern Dial · Gnomon ${absLat.toFixed(1)}°`;
    el.hemisphereBadge.textContent = hemiLabel;
    el.equatorNotice.hidden = absLat >= 2;

    // Sliders & Outputs
    el.sliderLat.value = state.lat.toFixed(1);
    el.sliderLon.value = state.lon.toFixed(1);
    el.sliderTime.value = String(Math.round(state.timeMin));
    el.sliderDay.value = String(state.day);
    el.sliderTz.value = String(state.tz);
    el.chkDst.checked = state.dst;
    el.chkPolarHours.checked = state.polarHours;

    el.outLat.textContent = formatLat(state.lat);
    el.outLon.textContent = formatLon(state.lon);
    el.outTime.textContent = formatHHMM(state.timeMin) + (state.dst ? " DST" : "");
    const dateStr = dayOfYearToDateLabel(state.day);
    el.outDay.textContent = `Day ${state.day} (${dateStr})`;
    el.daySeasonLabel.textContent = `${dateStr} · Day ${state.day}`;
    el.outTz.textContent = `UTC${state.tz >= 0 ? "+" : ""}${state.tz.toFixed(1)}h (${(state.tz * 15).toFixed(1)}°)`;

    const lonDiffMin = 4 * (state.lon - state.tz * 15);
    el.meridianNote.textContent =
      `Standard meridian ${(state.tz * 15).toFixed(1)}° vs place ${state.lon.toFixed(2)}° → longitude shift ${formatSigned(lonDiffMin, 1)} min.`;

    // Telemetry Readouts
    el.telSolarTime.textContent = formatHHMM(eph.apparentSolarMin);
    el.telClockTime.textContent = formatHHMM(state.timeMin);
    el.telAltitude.textContent =
      eph.altDeg > 0
        ? formatSigned(eph.altDeg, 1, "°")
        : `${formatSigned(eph.altDeg, 1, "°")} (Night)`;
    el.telAzimuth.textContent = `${eph.azDeg.toFixed(1)}° ${compassCardinal(eph.azDeg)}`;
    el.telDeclination.textContent = formatSigned(eph.declDeg, 2, "°");

    if (events.mode === "midnight-sun") {
      el.telSunEvents.textContent = `24h Day · Noon ${formatHHMM(events.solarNoonClockMin)}`;
    } else if (events.mode === "polar-night") {
      el.telSunEvents.textContent = `Polar Night · Noon ${formatHHMM(events.solarNoonClockMin)}`;
    } else {
      el.telSunEvents.textContent = `${formatHHMM(events.sunriseClockMin)} · ${formatHHMM(events.solarNoonClockMin)} · ${formatHHMM(events.sunsetClockMin)}`;
    }

    // Equation of Time & Analemma Explanation
    el.eotBadge.textContent = `${formatSigned(eph.eotMin, 1)} min`;
    el.eotTotal.textContent = `${formatSigned(eph.eotMin, 1)} min`;
    el.eotEcc.textContent = `${formatSigned(eph.eotEcc, 1)} min`;
    el.eotObl.textContent = `${formatSigned(eph.eotObl, 1)} min`;

    const leadOrTrail =
      Math.abs(eph.eotMin) < 0.25
        ? "almost exactly aligns with mean clock noon"
        : eph.eotMin > 0
        ? `leads mean clock noon by ${eph.eotMin.toFixed(1)} min (the sundial runs fast)`
        : `trails mean clock noon by ${Math.abs(eph.eotMin).toFixed(1)} min (the sundial runs slow)`;
    el.eotExplanation.textContent = `On ${dateStr}, the true sun ${leadOrTrail}. Combined with Earth's elliptical orbit (${formatSigned(eph.eotEcc, 1)}m) and 23.44° axial tilt (${formatSigned(eph.eotObl, 1)}m), solar noon shifts across the year along this figure-8 analemma.`;

    // Toggle Buttons
    el.btnNumerals.setAttribute("aria-pressed", String(state.roman));
    el.btnNumerals.textContent = state.roman ? "Roman Numerals" : "Arabic Numerals";

    // Highlight active preset chips
    document.querySelectorAll("[data-preset]").forEach((btn) => {
      const match = state.name.toLowerCase().startsWith(btn.dataset.preset.toLowerCase());
      btn.classList.toggle("is-active", match);
    });
    document.querySelectorAll("[data-day]").forEach((btn) => {
      btn.classList.toggle("is-active", Number(btn.dataset.day) === state.day);
    });

    renderSundial();
    renderAnalemma();
    syncUrlHash();
  }

  /* ------------------------------------------------------------------------
     URL Hash State & LocalStorage Persistence
  ------------------------------------------------------------------------ */
  function syncUrlHash() {
    const params = new URLSearchParams();
    params.set("lat", state.lat.toFixed(4));
    params.set("lon", state.lon.toFixed(4));
    params.set("day", String(state.day));
    params.set("time", String(Math.round(state.timeMin)));
    params.set("tz", String(state.tz));
    params.set("name", state.name);
    if (state.dst) params.set("dst", "1");
    const hash = `#${params.toString()}`;
    if (window.location.hash !== hash) {
      history.replaceState(null, "", hash);
    }
  }

  function hydrateFromUrlAndStorage() {
    try {
      const rawPlaces = localStorage.getItem(STORAGE_KEY_PLACES);
      if (rawPlaces) {
        const parsed = JSON.parse(rawPlaces);
        if (Array.isArray(parsed)) state.savedPlaces = parsed;
      }
      const rawPrefs = localStorage.getItem(STORAGE_KEY_PREFS);
      if (rawPrefs) {
        const prefs = JSON.parse(rawPrefs);
        if (typeof prefs.roman === "boolean") state.roman = prefs.roman;
      }
    } catch (_) {
      // Ignore storage errors
    }

    if (window.location.hash && window.location.hash.length > 1) {
      const params = new URLSearchParams(window.location.hash.slice(1));
      const lat = parseFloat(params.get("lat"));
      const lon = parseFloat(params.get("lon"));
      const day = parseInt(params.get("day"), 10);
      const time = parseInt(params.get("time"), 10);
      const tz = parseFloat(params.get("tz"));
      const name = params.get("name");
      if (Number.isFinite(lat)) state.lat = clamp(lat, -89, 89);
      if (Number.isFinite(lon)) state.lon = clamp(lon, -180, 180);
      if (Number.isFinite(day)) state.day = clamp(day, 1, 365);
      if (Number.isFinite(time)) state.timeMin = clamp(time, 0, 1439);
      if (Number.isFinite(tz)) state.tz = clamp(tz, -12, 14);
      if (name) state.name = name;
      state.dst = params.get("dst") === "1";
    }
  }

  function persistSavedPlaces() {
    try {
      localStorage.setItem(STORAGE_KEY_PLACES, JSON.stringify(state.savedPlaces));
    } catch (_) {
      // Ignore quota errors
    }
  }

  function renderSavedPlaces() {
    const wrap = el.savedPlacesWrap;
    const list = el.savedPlacesList;
    list.textContent = "";
    if (!state.savedPlaces.length) {
      wrap.hidden = true;
      return;
    }
    wrap.hidden = false;

    state.savedPlaces.forEach((place, idx) => {
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = "chip";
      chip.textContent = `${place.name} `;

      const rem = document.createElement("span");
      rem.className = "chip-remove";
      rem.title = `Remove ${place.name}`;
      rem.textContent = "×";
      rem.addEventListener("click", (ev) => {
        ev.stopPropagation();
        state.savedPlaces.splice(idx, 1);
        persistSavedPlaces();
        renderSavedPlaces();
      });

      chip.appendChild(rem);
      chip.addEventListener("click", () => {
        applyPlace({
          name: place.name,
          lat: place.lat,
          lon: place.lon,
          tz: place.tz,
          source: place.source || "offline"
        });
      });
      list.appendChild(chip);
    });
  }

  /* ------------------------------------------------------------------------
     City Search (Open-Meteo Geocoding API + 30-City Offline Fallback)
  ------------------------------------------------------------------------ */
  function applyPlace({ name, lat, lon, tz, source }) {
    state.name = name;
    state.lat = clamp(lat, -89, 89);
    state.lon = clamp(lon, -180, 180);
    state.tz = Number.isFinite(tz) ? tz : Math.round(lon / 15);
    state.dataSource = source;
    el.searchResults.hidden = true;
    updateUI();
  }

  function searchOfflineCatalog(query) {
    const q = query.trim().toLowerCase();
    return OFFLINE_CITIES.filter(
      (c) => c.name.toLowerCase().includes(q) || c.country.toLowerCase().includes(q)
    ).slice(0, 6);
  }

  function renderSearchResults(items, source) {
    const ul = el.searchResults;
    ul.textContent = "";
    if (!items.length) {
      ul.hidden = true;
      return;
    }

    items.forEach((item) => {
      const li = document.createElement("li");
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "search-result-btn";
      btn.setAttribute("role", "option");

      const left = document.createElement("span");
      const region = item.admin1 ? `, ${item.admin1}` : "";
      const fullName = item.country ? `${item.name}${region}, ${item.country}` : item.name;
      left.textContent = fullName;

      const right = document.createElement("span");
      right.className = "search-result-meta";
      right.textContent = `${formatLat(item.lat)} · ${formatLon(item.lon)}`;

      btn.append(left, right);
      btn.addEventListener("click", () => {
        applyPlace({
          name: item.country ? `${item.name}, ${item.country}` : item.name,
          lat: item.lat,
          lon: item.lon,
          tz: item.tz,
          source
        });
        el.searchStatus.textContent =
          source === "live"
            ? `Loaded live coordinates for ${item.name} via Open-Meteo.`
            : `Loaded ${item.name} from offline 30-city catalog.`;
      });
      li.appendChild(btn);
      ul.appendChild(li);
    });

    ul.hidden = false;
  }

  async function runCitySearch(query) {
    const q = query.trim();
    if (!q) {
      el.searchResults.hidden = true;
      el.searchStatus.textContent = "";
      return;
    }

    if (searchAbort) searchAbort.abort();
    searchAbort = new AbortController();
    const timeoutId = setTimeout(() => searchAbort.abort(), 5500);

    el.searchStatus.textContent = "Searching Open-Meteo global geocoder…";
    try {
      const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=6&language=en&format=json`;
      const res = await fetch(url, { signal: searchAbort.signal });
      clearTimeout(timeoutId);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      const results = Array.isArray(data.results) ? data.results : [];

      if (!results.length) {
        const offlineHits = searchOfflineCatalog(q);
        if (offlineHits.length) {
          renderSearchResults(offlineHits, "offline");
          el.searchStatus.textContent = "No remote match; showing offline catalog matches.";
        } else {
          el.searchResults.hidden = true;
          el.searchStatus.textContent = `No locations found for "${q}".`;
        }
        return;
      }

      const mapped = results.map((r) => ({
        name: r.name,
        admin1: r.admin1,
        country: r.country || "",
        lat: r.latitude,
        lon: r.longitude,
        tz: getStandardTzOffsetHours(r.timezone, r.longitude)
      }));
      renderSearchResults(mapped, "live");
      el.searchStatus.textContent = `Found ${mapped.length} live result${mapped.length > 1 ? "s" : ""} (Open-Meteo). Select one below:`;
    } catch (err) {
      clearTimeout(timeoutId);
      if (err && err.name === "AbortError") {
        // Timeout or superseded; fall back if offline results exist
      }
      const offlineHits = searchOfflineCatalog(q);
      if (offlineHits.length) {
        renderSearchResults(offlineHits, "offline");
        el.searchStatus.textContent = "Offline / API unreachable — using 30-city offline catalog.";
      } else {
        el.searchResults.hidden = true;
        el.searchStatus.textContent = "Offline / API unreachable and no match in 30-city catalog. Use sliders below.";
      }
      state.dataSource = "offline";
      updateUI();
    }
  }

  /* ------------------------------------------------------------------------
     Pointer Dragging on Sundial & Clicking on Analemma
  ------------------------------------------------------------------------ */
  function attachInteractiveHandlers() {
    // Drag Sun along Diurnal Arc on SVG Dial
    let isDraggingDial = false;

    const updateTimeFromPointer = (clientX, clientY) => {
      if (!diurnalArcCache.length) return;
      const rect = el.sundialSvg.getBoundingClientRect();
      const px = ((clientX - rect.left) / rect.width) * 640;
      const py = ((clientY - rect.top) / rect.height) * 640;

      let best = diurnalArcCache[0];
      let bestDist = Infinity;
      for (const sample of diurnalArcCache) {
        const d = (sample.x - px) ** 2 + (sample.y - py) ** 2;
        if (d < bestDist) {
          bestDist = d;
          best = sample;
        }
      }
      state.timeMin = best.min;
      updateUI();
    };

    el.sundialSvg.addEventListener("pointerdown", (ev) => {
      stopAnimation();
      isDraggingDial = true;
      el.sundialSvg.classList.add("is-dragging");
      el.sundialSvg.setPointerCapture(ev.pointerId);
      updateTimeFromPointer(ev.clientX, ev.clientY);
    });

    el.sundialSvg.addEventListener("pointermove", (ev) => {
      if (!isDraggingDial) return;
      updateTimeFromPointer(ev.clientX, ev.clientY);
    });

    const endDrag = (ev) => {
      if (!isDraggingDial) return;
      isDraggingDial = false;
      el.sundialSvg.classList.remove("is-dragging");
      if (el.sundialSvg.hasPointerCapture(ev.pointerId)) {
        el.sundialSvg.releasePointerCapture(ev.pointerId);
      }
    };
    el.sundialSvg.addEventListener("pointerup", endDrag);
    el.sundialSvg.addEventListener("pointercancel", endDrag);

    // Click Analemma to Jump to Nearest Day of Year
    el.analemmaSvg.addEventListener("click", (ev) => {
      const rect = el.analemmaSvg.getBoundingClientRect();
      const px = ((ev.clientX - rect.left) / rect.width) * 380;
      const py = ((ev.clientY - rect.top) / rect.height) * 250;

      const padL = 44;
      const padR = 20;
      const padT = 22;
      const padB = 34;
      const plotW = 380 - padL - padR;
      const plotH = 250 - padT - padB;

      let bestDay = state.day;
      let bestDist = Infinity;
      for (let d = 1; d <= 365; d++) {
        const s = computeSolarDayData(d, 720);
        const ax = padL + ((s.eotMin + 18) / 36) * plotW;
        const ay = padT + ((26 - s.declDeg) / 52) * plotH;
        const dist = (ax - px) ** 2 + (ay - py) ** 2;
        if (dist < bestDist) {
          bestDist = dist;
          bestDay = d;
        }
      }
      state.day = bestDay;
      updateUI();
    });
  }

  /* ------------------------------------------------------------------------
     Animation Loop ("Animate Day")
  ------------------------------------------------------------------------ */
  function startAnimation() {
    if (state.animating) return;
    state.animating = true;
    el.btnAnimate.setAttribute("aria-pressed", "true");
    el.btnAnimateLabel.textContent = "Pause Day";
    el.btnAnimate.querySelector(".btn-icon").textContent = "❚❚";
    lastFrameTime = performance.now();

    const step = (now) => {
      if (!state.animating) return;
      const dt = Math.min((now - lastFrameTime) / 1000, 0.1);
      lastFrameTime = now;
      const minT = Number(el.sliderTime.min);
      const maxT = Number(el.sliderTime.max);
      state.timeMin += dt * 95; // ~95 solar minutes per second
      if (state.timeMin > maxT) state.timeMin = minT;
      updateUI();
      animFrameId = requestAnimationFrame(step);
    };
    animFrameId = requestAnimationFrame(step);
  }

  function stopAnimation() {
    if (!state.animating) return;
    state.animating = false;
    if (animFrameId) cancelAnimationFrame(animFrameId);
    animFrameId = null;
    el.btnAnimate.setAttribute("aria-pressed", "false");
    el.btnAnimateLabel.textContent = "Animate Day";
    el.btnAnimate.querySelector(".btn-icon").textContent = "▶";
  }

  /* ------------------------------------------------------------------------
     Control Event Wiring
  ------------------------------------------------------------------------ */
  function wireControls() {
    el.citySearchForm.addEventListener("submit", (ev) => {
      ev.preventDefault();
      runCitySearch(el.citySearchInput.value);
    });

    // Quick Meridian Presets
    document.querySelectorAll("[data-preset]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const hit = OFFLINE_CITIES.find(
          (c) => c.name.toLowerCase() === btn.dataset.preset.toLowerCase()
        );
        if (hit) {
          applyPlace({
            name: `${hit.name}, ${hit.country}`,
            lat: hit.lat,
            lon: hit.lon,
            tz: hit.tz,
            source: "offline"
          });
          el.searchStatus.textContent = `Loaded ${hit.name} from offline catalog.`;
        }
      });
    });

    // Seasonal Day Presets
    document.querySelectorAll("[data-day]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.day = Number(btn.dataset.day);
        updateUI();
      });
    });

    // Sliders
    el.sliderLat.addEventListener("input", () => {
      state.lat = parseFloat(el.sliderLat.value);
      state.name = `Custom (${formatLat(state.lat)}, ${formatLon(state.lon)})`;
      state.dataSource = "offline";
      updateUI();
    });

    el.sliderLon.addEventListener("input", () => {
      state.lon = parseFloat(el.sliderLon.value);
      state.tz = Math.round(state.lon / 15);
      state.name = `Custom (${formatLat(state.lat)}, ${formatLon(state.lon)})`;
      state.dataSource = "offline";
      updateUI();
    });

    el.sliderTime.addEventListener("input", () => {
      stopAnimation();
      state.timeMin = parseFloat(el.sliderTime.value);
      updateUI();
    });

    el.sliderDay.addEventListener("input", () => {
      state.day = parseInt(el.sliderDay.value, 10);
      updateUI();
    });

    el.sliderTz.addEventListener("input", () => {
      state.tz = parseFloat(el.sliderTz.value);
      updateUI();
    });

    el.chkDst.addEventListener("change", () => {
      state.dst = el.chkDst.checked;
      updateUI();
    });

    el.chkPolarHours.addEventListener("change", () => {
      state.polarHours = el.chkPolarHours.checked;
      updateUI();
    });

    // Toolbar Actions
    el.btnAnimate.addEventListener("click", () => {
      if (state.animating) stopAnimation();
      else startAnimation();
    });

    el.btnNow.addEventListener("click", () => {
      stopAnimation();
      const now = new Date();
      state.day = dateToDayOfYear(now);
      state.timeMin = now.getHours() * 60 + now.getMinutes();
      updateUI();
    });

    el.btnNumerals.addEventListener("click", () => {
      state.roman = !state.roman;
      try {
        localStorage.setItem(STORAGE_KEY_PREFS, JSON.stringify({ roman: state.roman }));
      } catch (_) {
        // Ignore storage errors
      }
      updateUI();
    });

    el.btnDownloadSvg.addEventListener("click", () => {
      const svgContent = buildPrintableSundialSVG();
      const blob = new Blob([svgContent], { type: "image/svg+xml;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      const slug = state.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "") || "custom";
      a.href = url;
      a.download = `latitude-sundial-${slug}.svg`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    });

    el.btnShareLink.addEventListener("click", async () => {
      syncUrlHash();
      const url = window.location.href;
      const orig = el.btnShareLink.textContent;
      try {
        await navigator.clipboard.writeText(url);
        el.btnShareLink.textContent = "Link Copied!";
      } catch (_) {
        el.btnShareLink.textContent = "URL Updated!";
      }
      setTimeout(() => {
        el.btnShareLink.textContent = orig;
      }, 1800);
    });

    el.btnSavePlace.addEventListener("click", () => {
      const exists = state.savedPlaces.some(
        (p) => Math.abs(p.lat - state.lat) < 0.01 && Math.abs(p.lon - state.lon) < 0.01
      );
      if (!exists) {
        state.savedPlaces.unshift({
          name: state.name.split(",")[0],
          lat: Number(state.lat.toFixed(4)),
          lon: Number(state.lon.toFixed(4)),
          tz: state.tz,
          source: state.dataSource
        });
        if (state.savedPlaces.length > 8) state.savedPlaces.pop();
        persistSavedPlaces();
        renderSavedPlaces();
      }
    });
  }

  /* ------------------------------------------------------------------------
     Bootstrap
  ------------------------------------------------------------------------ */
  function init() {
    hydrateFromUrlAndStorage();
    renderSavedPlaces();
    attachInteractiveHandlers();
    wireControls();
    updateUI();
  }

  init();
})();
