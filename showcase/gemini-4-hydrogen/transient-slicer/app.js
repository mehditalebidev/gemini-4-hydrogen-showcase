(() => {
  'use strict';

  const STORAGE_KEY = 'gemini-4-hydrogen:transient-slicer:v1';
  const DEFAULT_SAMPLE_RATE = 44100;
  const MAX_SLICES = 16;
  const FFT_SIZE = 1024;
  const HOP_SIZE = 256;

  const PAD_KEYS = ['1', '2', '3', '4', 'q', 'w', 'e', 'r', 'a', 's', 'd', 'f', 'z', 'x', 'c', 'v'];
  const PAD_KEY_LABELS = ['1', '2', '3', '4', 'Q', 'W', 'E', 'R', 'A', 'S', 'D', 'F', 'Z', 'X', 'C', 'V'];

  // ---------------------------------------------------------------------------
  // Deterministic PRNG & Synthesized 4-Bar Sample Packs (No AudioContext on load)
  // ---------------------------------------------------------------------------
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

  function addKick(buf, start, sr, fStart, fEnd, dur, gain) {
    const len = Math.min(buf.length - start, Math.floor(dur * sr));
    let phase = 0;
    for (let i = 0; i < len; i++) {
      const t = i / sr;
      const env = Math.exp(-t / (dur * 0.28));
      const freq = fEnd + (fStart - fEnd) * Math.exp(-t / 0.028);
      phase += (2 * Math.PI * freq) / sr;
      const click = i < sr * 0.004 ? Math.sin((i / (sr * 0.004)) * Math.PI) * 0.45 : 0;
      const body = Math.tanh(Math.sin(phase) * 1.45) * env;
      buf[start + i] += (body + click) * gain;
    }
  }

  function addSnare(buf, start, sr, toneFreq, dur, snapGain, bodyGain, rand) {
    const len = Math.min(buf.length - start, Math.floor(dur * sr));
    let phase = 0;
    let lp = 0;
    for (let i = 0; i < len; i++) {
      const t = i / sr;
      const bodyEnv = Math.exp(-t / 0.055);
      const noiseEnv = Math.exp(-t / (dur * 0.32));
      const f = toneFreq * (1 + 0.6 * Math.exp(-t / 0.015));
      phase += (2 * Math.PI * f) / sr;
      const white = rand() * 2 - 1;
      lp = lp * 0.35 + white * 0.65;
      const hpNoise = white - lp * 0.55;
      const body = Math.sin(phase) * bodyEnv * bodyGain;
      const snap = hpNoise * noiseEnv * snapGain;
      buf[start + i] += body + snap;
    }
  }

  function addHat(buf, start, sr, dur, gain, rand, open = false) {
    const len = Math.min(buf.length - start, Math.floor(dur * sr));
    let prev = 0;
    let prev2 = 0;
    for (let i = 0; i < len; i++) {
      const t = i / sr;
      const env = Math.exp(-t / (open ? dur * 0.42 : dur * 0.24));
      const white = rand() * 2 - 1;
      const metal =
        Math.sin(2 * Math.PI * 3180 * t) * 0.22 +
        Math.sin(2 * Math.PI * 4820 * t) * 0.22 +
        Math.sin(2 * Math.PI * 6910 * t) * 0.18;
      const raw = white * 0.72 + metal;
      // 2nd-order simple high-pass character
      const hp = raw - 1.35 * prev + 0.45 * prev2;
      prev2 = prev;
      prev = raw;
      buf[start + i] += Math.tanh(hp * 0.8) * env * gain;
    }
  }

  function addRim(buf, start, sr, freq, gain) {
    const dur = 0.095;
    const len = Math.min(buf.length - start, Math.floor(dur * sr));
    for (let i = 0; i < len; i++) {
      const t = i / sr;
      const env = Math.exp(-t / 0.016);
      const sig =
        Math.sin(2 * Math.PI * freq * t) * 0.6 +
        Math.sin(2 * Math.PI * freq * 2.41 * t) * 0.35;
      buf[start + i] += Math.tanh(sig * 1.5) * env * gain;
    }
  }

  function addFunkBass(buf, start, sr, freq, dur, gain) {
    const len = Math.min(buf.length - start, Math.floor(dur * sr));
    let lp = 0;
    for (let i = 0; i < len; i++) {
      const t = i / sr;
      const env = Math.min(1, t / 0.004) * Math.exp(-t / (dur * 0.45));
      const saw = ((t * freq) % 1) * 2 - 1;
      const sub = Math.sin(2 * Math.PI * freq * t);
      const raw = saw * 0.55 + sub * 0.65;
      const cutoff = 0.08 + 0.35 * Math.exp(-t / 0.06);
      lp += cutoff * (raw - lp);
      buf[start + i] += lp * env * gain;
    }
  }

  function addKalimba(buf, start, sr, freq, dur, gain, rand) {
    const len = Math.min(buf.length - start, Math.floor(dur * sr));
    for (let i = 0; i < len; i++) {
      const t = i / sr;
      const atk = Math.min(1, t / 0.0025);
      const env1 = Math.exp(-t / (dur * 0.42));
      const env2 = Math.exp(-t / 0.085);
      const env3 = Math.exp(-t / 0.032);
      const thumb = (rand() * 2 - 1) * Math.exp(-t / 0.0045) * 0.25;
      const tine =
        Math.sin(2 * Math.PI * freq * t) * env1 * 0.78 +
        Math.sin(2 * Math.PI * freq * 2.92 * t) * env2 * 0.28 +
        Math.sin(2 * Math.PI * freq * 5.42 * t) * env3 * 0.14;
      buf[start + i] += (tine + thumb) * atk * gain;
    }
  }

  function addFMHit(buf, start, sr, carrier, modFreq, index, dur, gain) {
    const len = Math.min(buf.length - start, Math.floor(dur * sr));
    for (let i = 0; i < len; i++) {
      const t = i / sr;
      const atk = Math.min(1, t / 0.002);
      const env = Math.exp(-t / (dur * 0.34));
      const modEnv = Math.exp(-t / (dur * 0.18));
      const mod = Math.sin(2 * Math.PI * modFreq * t) * index * modEnv;
      const sig = Math.sin(2 * Math.PI * carrier * t + mod);
      buf[start + i] += sig * atk * env * gain;
    }
  }

  function addBongo(buf, start, sr, fStart, fEnd, dur, gain) {
    const len = Math.min(buf.length - start, Math.floor(dur * sr));
    let phase = 0;
    for (let i = 0; i < len; i++) {
      const t = i / sr;
      const env = Math.min(1, t / 0.002) * Math.exp(-t / (dur * 0.32));
      const f = fEnd + (fStart - fEnd) * Math.exp(-t / 0.022);
      phase += (2 * Math.PI * f) / sr;
      const sig = Math.tanh(Math.sin(phase) * 1.3 + Math.sin(phase * 1.52) * 0.25);
      buf[start + i] += sig * env * gain;
    }
  }

  function normalizePeak(buf, target = 0.9) {
    let peak = 0;
    for (let i = 0; i < buf.length; i++) {
      const a = Math.abs(buf[i]);
      if (a > peak) peak = a;
    }
    if (peak > 1e-6) {
      const s = target / peak;
      for (let i = 0; i < buf.length; i++) buf[i] *= s;
    }
    return buf;
  }

  const PACK_DEFS = {
    funk: {
      id: 'funk',
      label: 'FUNK BREAK · 115 BPM',
      bpm: 115,
      swing: 0.12,
      seedPattern: [
        [0, 1], [1], [1], [0], [2, 1], [1], [3], [1],
        [0, 1], [4], [0, 1], [1], [2, 5], [1], [6], [7]
      ],
      build(sr = DEFAULT_SAMPLE_RATE) {
        const rand = mulberry32(104729);
        const beatSec = 60 / 115;
        const totalBeats = 16; // 4 bars
        const buf = new Float32Array(Math.floor(totalBeats * beatSec * sr));
        const at = (beat) => Math.floor(beat * beatSec * sr);

        // 16 distinct percussive/bass events across 4 bars for rich slicing
        const events = [
          () => addKick(buf, at(0.0), sr, 155, 48, 0.36, 0.95),
          () => addHat(buf, at(0.5), sr, 0.09, 0.52, rand, false),
          () => addSnare(buf, at(1.0), sr, 188, 0.26, 0.72, 0.45, rand),
          () => addRim(buf, at(1.75), sr, 760, 0.55),
          () => addKick(buf, at(2.5), sr, 148, 46, 0.32, 0.9),
          () => addSnare(buf, at(3.0), sr, 194, 0.24, 0.68, 0.42, rand),
          () => addHat(buf, at(3.75), sr, 0.28, 0.56, rand, true),
          () => addFunkBass(buf, at(4.5), sr, 73.42, 0.34, 0.75),
          () => addKick(buf, at(5.5), sr, 152, 47, 0.35, 0.92),
          () => addSnare(buf, at(6.5), sr, 185, 0.25, 0.76, 0.46, rand),
          () => addHat(buf, at(7.5), sr, 0.10, 0.52, rand, false),
          () => addFunkBass(buf, at(8.5), sr, 98.0, 0.32, 0.76),
          () => addKick(buf, at(9.5), sr, 158, 49, 0.34, 0.94),
          () => addSnare(buf, at(10.5), sr, 198, 0.28, 0.78, 0.44, rand),
          () => addRim(buf, at(11.75), sr, 910, 0.6),
          () => addSnare(buf, at(13.0), sr, 190, 0.34, 0.82, 0.48, rand)
        ];
        events.forEach((fn) => fn());
        // Add final cymbal tail hit at beat 14.5 so bar 4 feels complete
        addHat(buf, at(14.5), sr, 0.45, 0.55, rand, true);
        return normalizePeak(buf, 0.92);
      }
    },
    kalimba: {
      id: 'kalimba',
      label: 'KALIMBA ARP · 116 BPM',
      bpm: 116,
      swing: 0.06,
      seedPattern: [
        [0], [2], [4], [5], [1, 3], [6], [7], [4],
        [8], [10], [11], [9], [12, 1], [13], [14], [15]
      ],
      build(sr = DEFAULT_SAMPLE_RATE) {
        const rand = mulberry32(88213);
        const beatSec = 60 / 116;
        const buf = new Float32Array(Math.floor(16 * beatSec * sr));
        const at = (beat) => Math.floor(beat * beatSec * sr);

        // D Dorian pentatonic thumb piano notes (Hz)
        const notes = [
          [0.0, 293.66, 0.46],
          [1.0, 349.23, 0.42],
          [2.0, 440.0, 0.44],
          [3.0, 523.25, 0.45],
          [4.0, 587.33, 0.48],
          [5.0, 440.0, 0.42],
          [6.0, 392.0, 0.44],
          [7.0, 349.23, 0.42],
          [8.0, 329.63, 0.46],
          [9.0, 440.0, 0.44],
          [10.0, 523.25, 0.46],
          [11.0, 659.25, 0.48],
          [12.0, 587.33, 0.5],
          [13.0, 523.25, 0.44],
          [14.0, 440.0, 0.44],
          [15.0, 349.23, 0.52]
        ];
        notes.forEach(([beat, freq, dur], idx) => {
          addKalimba(buf, at(beat), sr, freq, dur, idx % 4 === 0 ? 0.85 : 0.7, rand);
        });
        return normalizePeak(buf, 0.9);
      }
    },
    modular: {
      id: 'modular',
      label: 'MODULAR PERC · 124 BPM',
      bpm: 124,
      swing: 0.04,
      seedPattern: [
        [0], [3], [1], [4], [2], [5], [6], [3],
        [0, 7], [8], [9], [10], [2, 11], [12], [13], [14]
      ],
      build(sr = DEFAULT_SAMPLE_RATE) {
        const rand = mulberry32(41907);
        const beatSec = 60 / 124;
        const buf = new Float32Array(Math.floor(16 * beatSec * sr));
        const at = (beat) => Math.floor(beat * beatSec * sr);

        addKick(buf, at(0.0), sr, 190, 44, 0.34, 0.95);
        addFMHit(buf, at(1.0), sr, 620, 915, 3.8, 0.25, 0.72);
        addBongo(buf, at(2.0), sr, 340, 210, 0.24, 0.82);
        addHat(buf, at(3.0), sr, 0.08, 0.58, rand, false);
        addBongo(buf, at(4.0), sr, 460, 290, 0.22, 0.82);
        addFMHit(buf, at(5.0), sr, 420, 1180, 4.5, 0.28, 0.74);
        addKick(buf, at(6.0), sr, 240, 52, 0.3, 0.9);
        addRim(buf, at(7.0), sr, 1120, 0.68);
        addFMHit(buf, at(8.0), sr, 880, 310, 5.2, 0.34, 0.78);
        addSnare(buf, at(9.0), sr, 210, 0.22, 0.74, 0.36, rand);
        addBongo(buf, at(10.0), sr, 290, 170, 0.25, 0.82);
        addHat(buf, at(11.0), sr, 0.26, 0.62, rand, true);
        addFMHit(buf, at(12.0), sr, 510, 765, 3.2, 0.26, 0.76);
        addKick(buf, at(13.0), sr, 165, 42, 0.32, 0.92);
        addBongo(buf, at(14.0), sr, 540, 330, 0.22, 0.82);
        addFMHit(buf, at(15.0), sr, 1040, 1520, 4.0, 0.35, 0.74);

        return normalizePeak(buf, 0.92);
      }
    }
  };

  // ---------------------------------------------------------------------------
  // DSP: Radix-2 Cooley-Tukey FFT + Spectral Flux Onset Detector + Zero-Cross
  // ---------------------------------------------------------------------------
  const HANN = (() => {
    const w = new Float32Array(FFT_SIZE);
    for (let i = 0; i < FFT_SIZE; i++) {
      w[i] = 0.5 * (1 - Math.cos((2 * Math.PI * i) / (FFT_SIZE - 1)));
    }
    return w;
  })();

  function fftInPlace(re, im) {
    const n = re.length;
    for (let i = 1, j = 0; i < n; i++) {
      let bit = n >> 1;
      for (; j & bit; bit >>= 1) j ^= bit;
      j ^= bit;
      if (i < j) {
        const tr = re[i];
        re[i] = re[j];
        re[j] = tr;
        const ti = im[i];
        im[i] = im[j];
        im[j] = ti;
      }
    }
    for (let len = 2; len <= n; len <<= 1) {
      const ang = (-2 * Math.PI) / len;
      const wlenRe = Math.cos(ang);
      const wlenIm = Math.sin(ang);
      for (let i = 0; i < n; i += len) {
        let wRe = 1;
        let wIm = 0;
        const half = len >> 1;
        for (let j = 0; j < half; j++) {
          const uRe = re[i + j];
          const uIm = im[i + j];
          const vRe = re[i + j + half] * wRe - im[i + j + half] * wIm;
          const vIm = re[i + j + half] * wIm + im[i + j + half] * wRe;
          re[i + j] = uRe + vRe;
          im[i + j] = uIm + vIm;
          re[i + j + half] = uRe - vRe;
          im[i + j + half] = uIm - vIm;
          const nextWRe = wRe * wlenRe - wIm * wlenIm;
          wIm = wRe * wlenIm + wIm * wlenRe;
          wRe = nextWRe;
        }
      }
    }
  }

  function computeSpectralNovelty(mono) {
    const numFrames = Math.max(1, Math.floor((mono.length - FFT_SIZE) / HOP_SIZE) + 1);
    const halfBins = FFT_SIZE >> 1;
    const re = new Float32Array(FFT_SIZE);
    const im = new Float32Array(FFT_SIZE);
    const prevMag = new Float32Array(halfBins);
    const flux = new Float32Array(numFrames);
    const rms = new Float32Array(numFrames);
    const energyDelta = new Float32Array(numFrames);

    let prevRms = 0;
    for (let f = 0; f < numFrames; f++) {
      const offset = f * HOP_SIZE;
      let sumSq = 0;
      for (let i = 0; i < FFT_SIZE; i++) {
        const s = offset + i < mono.length ? mono[offset + i] : 0;
        sumSq += s * s;
        re[i] = s * HANN[i];
        im[i] = 0;
      }
      const frameRms = Math.sqrt(sumSq / FFT_SIZE);
      rms[f] = frameRms;
      energyDelta[f] = Math.max(0, frameRms - prevRms);
      prevRms = frameRms;

      fftInPlace(re, im);

      let frameFlux = 0;
      for (let k = 1; k < halfBins; k++) {
        const mag = Math.hypot(re[k], im[k]);
        const logMag = Math.log1p(12 * mag);
        const diff = logMag - prevMag[k];
        if (diff > 0) {
          // High-frequency weighting sharpens crisp drum/pluck transients
          frameFlux += diff * (1 + (0.65 * k) / halfBins);
        }
        prevMag[k] = logMag;
      }
      flux[f] = frameFlux;
    }

    // Normalize both flux and energy delta robustly
    let maxFlux = 1e-6;
    let maxED = 1e-6;
    for (let f = 0; f < numFrames; f++) {
      if (flux[f] > maxFlux) maxFlux = flux[f];
      if (energyDelta[f] > maxED) maxED = energyDelta[f];
    }

    const novelty = new Float32Array(numFrames);
    for (let f = 0; f < numFrames; f++) {
      novelty[f] = 0.76 * (flux[f] / maxFlux) + 0.24 * (energyDelta[f] / maxED);
    }

    return { novelty, rms, numFrames };
  }

  function snapToZeroCrossing(mono, sampleIdx, sampleRate) {
    const clamped = Math.max(1, Math.min(mono.length - 2, sampleIdx));
    const radius = Math.round(0.006 * sampleRate); // ±6ms
    const lo = Math.max(1, clamped - radius);
    const hi = Math.min(mono.length - 1, clamped + radius);

    let bestIdx = clamped;
    let bestScore = Infinity;

    for (let i = lo; i <= hi; i++) {
      const a = mono[i - 1];
      const b = mono[i];
      const distPenalty = Math.abs(i - clamped) * 0.0001;
      // Prefer upward zero-crossing first, then any zero-crossing, then smallest amplitude
      if (a <= 0 && b > 0) {
        const score = Math.abs(b) + distPenalty;
        if (score < bestScore) {
          bestScore = score;
          bestIdx = i;
        }
      } else if ((a >= 0 && b < 0) || (a <= 0 && b >= 0)) {
        const score = Math.abs(b) + 0.01 + distPenalty;
        if (score < bestScore) {
          bestScore = score;
          bestIdx = i;
        }
      }
    }
    return bestIdx;
  }

  function detectOnsets(mono, sampleRate, noveltyData, sensitivity, zeroCrossSnap) {
    const { novelty, rms, numFrames } = noveltyData;
    const medianRadius = 10;
    const scratch = [];

    // Map sensitivity (5..98) to adaptive threshold multiplier + noise floor delta
    const normSens = (sensitivity - 5) / 93;
    const multiplier = 2.75 - normSens * 1.9;
    const delta = 0.16 - normSens * 0.142;
    const minGateRms = 0.007;

    const peaks = [];
    for (let f = 0; f < numFrames; f++) {
      const lo = Math.max(0, f - medianRadius);
      const hi = Math.min(numFrames - 1, f + medianRadius);
      scratch.length = 0;
      for (let j = lo; j <= hi; j++) scratch.push(novelty[j]);
      scratch.sort((a, b) => a - b);
      const med = scratch[scratch.length >> 1];
      const thresh = med * multiplier + delta;

      const cur = novelty[f];
      const prev = f > 0 ? novelty[f - 1] : 0;
      const next = f < numFrames - 1 ? novelty[f + 1] : 0;

      if (cur > thresh && cur >= prev && cur >= next && rms[f] > minGateRms) {
        // Backtrack slightly to the start of the attack transient
        let onsetFrame = f;
        for (let b = 1; b <= 2; b++) {
          if (f - b >= 0 && novelty[f - b] > cur * 0.25 && rms[f - b] > minGateRms * 0.5) {
            onsetFrame = f - b;
          }
        }
        const samplePos = onsetFrame * HOP_SIZE;
        peaks.push({ sample: samplePos, score: cur });
      }
    }

    // Enforce minimum inter-onset distance (85ms), keeping stronger peak
    const minGap = Math.round(0.085 * sampleRate);
    const filtered = [];
    for (let i = 0; i < peaks.length; i++) {
      const p = peaks[i];
      if (filtered.length === 0) {
        filtered.push(p);
      } else {
        const last = filtered[filtered.length - 1];
        if (p.sample - last.sample < minGap) {
          if (p.score > last.score) {
            filtered[filtered.length - 1] = p;
          }
        } else {
          filtered.push(p);
        }
      }
    }

    // Cap at 16 strongest slices, then re-sort chronologically
    let selected = filtered;
    if (selected.length > MAX_SLICES) {
      selected = [...selected]
        .sort((a, b) => b.score - a.score)
        .slice(0, MAX_SLICES)
        .sort((a, b) => a.sample - b.sample);
    }

    let boundaries = selected.map((p) => p.sample);

    // Ensure at least 1 slice; snap first near 0 if audio starts right away
    if (boundaries.length === 0) {
      boundaries = [0];
    } else if (boundaries[0] < Math.round(0.045 * sampleRate)) {
      boundaries[0] = 0;
    }

    if (zeroCrossSnap) {
      boundaries = boundaries.map((pos, idx) =>
        idx === 0 && pos === 0 ? 0 : snapToZeroCrossing(mono, pos, sampleRate)
      );
    }

    // Deduplicate any boundaries that snapped too close
    const cleanBounds = [];
    for (const pos of boundaries) {
      if (cleanBounds.length === 0 || pos - cleanBounds[cleanBounds.length - 1] >= Math.round(0.03 * sampleRate)) {
        cleanBounds.push(pos);
      }
    }

    const slices = [];
    for (let i = 0; i < cleanBounds.length; i++) {
      const startSample = cleanBounds[i];
      const endSample = i < cleanBounds.length - 1 ? cleanBounds[i + 1] : mono.length;
      slices.push(createSliceObject(i, startSample, endSample));
    }
    return slices;
  }

  function createSliceObject(index, startSample, endSample, overrides = null) {
    return {
      id: `S${String(index + 1).padStart(2, '0')}`,
      startSample,
      endSample,
      pitch: overrides ? overrides.pitch : 0,
      decay: overrides ? overrides.decay : 1,
      trimStart: overrides ? overrides.trimStart : 0,
      trimEnd: overrides ? overrides.trimEnd : 1,
      gain: overrides ? overrides.gain : 1,
      reverse: overrides ? Boolean(overrides.reverse) : false,
      _revCacheKey: null,
      _revBuffer: null
    };
  }

  // ---------------------------------------------------------------------------
  // Pure JS 16-bit PCM WAV Encoder (with RIFF cue + labl markers for Kit export)
  // ---------------------------------------------------------------------------
  function writeAscii(view, offset, text) {
    for (let i = 0; i < text.length; i++) {
      view.setUint8(offset + i, text.charCodeAt(i));
    }
  }

  function encodeWav(channels, sampleRate, cueSlices = null) {
    const numChannels = channels.length;
    const numFrames = channels[0].length;
    const dataBytes = numFrames * numChannels * 2;

    // Optional cue + LIST/adtl/labl chunks for sliced kit export
    let extraBytes = 0;
    let cueChunkSize = 0;
    let listChunkSize = 0;
    const labelChunks = [];

    if (cueSlices && cueSlices.length > 0) {
      cueChunkSize = 4 + cueSlices.length * 24;
      extraBytes += 8 + cueChunkSize;

      let adtlInner = 4; // 'adtl'
      for (let i = 0; i < cueSlices.length; i++) {
        const text = cueSlices[i].id + '\0';
        const paddedLen = text.length + (text.length % 2);
        labelChunks.push({ id: i + 1, text, paddedLen });
        adtlInner += 8 + 4 + paddedLen; // 'labl' + size + dwName + text
      }
      listChunkSize = adtlInner;
      extraBytes += 8 + listChunkSize;
    }

    const totalSize = 44 + dataBytes + extraBytes;
    const buffer = new ArrayBuffer(totalSize);
    const view = new DataView(buffer);

    writeAscii(view, 0, 'RIFF');
    view.setUint32(4, totalSize - 8, true);
    writeAscii(view, 8, 'WAVE');
    writeAscii(view, 12, 'fmt ');
    view.setUint32(16, 16, true); // PCM
    view.setUint16(20, 1, true); // Linear PCM
    view.setUint16(22, numChannels, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * numChannels * 2, true);
    view.setUint16(32, numChannels * 2, true);
    view.setUint16(34, 16, true);
    writeAscii(view, 36, 'data');
    view.setUint32(40, dataBytes, true);

    let offset = 44;
    for (let i = 0; i < numFrames; i++) {
      for (let ch = 0; ch < numChannels; ch++) {
        const clamped = Math.max(-1, Math.min(1, channels[ch][i]));
        view.setInt16(offset, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
        offset += 2;
      }
    }

    if (cueSlices && cueSlices.length > 0) {
      writeAscii(view, offset, 'cue ');
      offset += 4;
      view.setUint32(offset, cueChunkSize, true);
      offset += 4;
      view.setUint32(offset, cueSlices.length, true);
      offset += 4;

      for (let i = 0; i < cueSlices.length; i++) {
        const pos = cueSlices[i].startSample;
        view.setUint32(offset, i + 1, true); // dwName
        view.setUint32(offset + 4, pos, true); // dwPosition
        writeAscii(view, offset + 8, 'data'); // fccChunk
        view.setUint32(offset + 12, 0, true); // dwChunkStart
        view.setUint32(offset + 16, 0, true); // dwBlockStart
        view.setUint32(offset + 20, pos, true); // dwSampleOffset
        offset += 24;
      }

      writeAscii(view, offset, 'LIST');
      offset += 4;
      view.setUint32(offset, listChunkSize, true);
      offset += 4;
      writeAscii(view, offset, 'adtl');
      offset += 4;

      for (const lbl of labelChunks) {
        writeAscii(view, offset, 'labl');
        offset += 4;
        view.setUint32(offset, 4 + lbl.paddedLen, true);
        offset += 4;
        view.setUint32(offset, lbl.id, true);
        offset += 4;
        writeAscii(view, offset, lbl.text);
        offset += lbl.paddedLen;
      }
    }

    return new Blob([buffer], { type: 'audio/wav' });
  }

  function renderSliceChannels(channels, slice, sampleRate) {
    const rawLen = slice.endSample - slice.startSample;
    const s0 = slice.startSample + Math.floor(rawLen * slice.trimStart);
    const s1 = Math.max(s0 + 32, slice.startSample + Math.floor(rawLen * slice.trimEnd));
    const segLen = s1 - s0;

    const rate = Math.pow(2, slice.pitch / 12);
    const outLen = Math.max(64, Math.floor(segLen / rate));
    const attackSamples = Math.min(outLen >> 2, Math.round(0.002 * sampleRate));
    const decayStart = Math.floor(outLen * slice.decay * 0.35);
    const decayEnd = Math.max(decayStart + 1, Math.floor(outLen * slice.decay));

    return channels.map((chData) => {
      const out = new Float32Array(outLen);
      for (let i = 0; i < outLen; i++) {
        const srcPos = i * rate;
        const idx0 = Math.floor(srcPos);
        const frac = srcPos - idx0;
        const readA = slice.reverse ? s1 - 1 - idx0 : s0 + idx0;
        const readB = slice.reverse ? Math.max(s0, readA - 1) : Math.min(s1 - 1, readA + 1);
        const v0 = chData[Math.max(0, Math.min(chData.length - 1, readA))];
        const v1 = chData[Math.max(0, Math.min(chData.length - 1, readB))];
        let sample = (v0 + (v1 - v0) * frac) * slice.gain;

        // 2ms de-click attack + decay envelope
        if (i < attackSamples) {
          sample *= i / attackSamples;
        }
        if (i > decayStart) {
          const t = Math.min(1, (i - decayStart) / (decayEnd - decayStart));
          sample *= Math.pow(1 - t, 1.8);
        }
        if (i >= decayEnd) {
          sample = 0;
        }
        out[i] = sample;
      }
      return out;
    });
  }

  function triggerDownload(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }

  // ---------------------------------------------------------------------------
  // Application State
  // ---------------------------------------------------------------------------
  const state = {
    sourceType: 'pack',
    packId: 'funk',
    sourceTitle: PACK_DEFS.funk.label,
    sampleRate: DEFAULT_SAMPLE_RATE,
    channels: [],
    mono: new Float32Array(0),
    noveltyData: null,
    sensitivity: 58,
    zeroCrossSnap: true,
    showFlux: true,
    monoChoke: false,
    zoom: 1,
    pan: 0,
    slices: [],
    selectedSlice: 0,
    bpm: 115,
    swing: 0.12,
    pattern: Array.from({ length: 16 }, () => []),
    packSnapshots: {}
  };

  // Runtime Web Audio & UI tracking (lazy AudioContext created ONLY on user gesture)
  let audioCtx = null;
  let masterOut = null;
  let sharedAudioBuffer = null;
  let activeVoiceStoppers = [];
  let fullLoopSource = null;
  let fullLoopStartAudioTime = 0;
  let playheadMeta = null; // { startSample, endSample, reverse, rate, startTime, duration }

  let seqPlaying = false;
  let seqStep = 0;
  let seqNextNoteTime = 0;
  let seqTimerId = null;
  let seqVisualQueue = []; // { step, time, hits }
  let activeSeqStepUI = -1;

  let draggingBoundaryIdx = -1;
  let draggingPan = false;
  let dragStartX = 0;
  let dragStartPan = 0;
  let saveTimer = null;
  let needsDraw = true;

  // ---------------------------------------------------------------------------
  // DOM Elements
  // ---------------------------------------------------------------------------
  const el = {
    sourceName: document.getElementById('source-name'),
    bufferMeta: document.getElementById('buffer-meta'),
    waveformCanvas: document.getElementById('waveform-canvas'),
    dropZone: document.getElementById('drop-zone'),
    fileInput: document.getElementById('file-input'),
    zoomSlider: document.getElementById('zoom-slider'),
    panSlider: document.getElementById('pan-slider'),
    sensitivitySlider: document.getElementById('sensitivity-slider'),
    sensitivityVal: document.getElementById('sensitivity-val'),
    btnZeroCross: document.getElementById('btn-zero-cross'),
    btnFluxOverlay: document.getElementById('btn-flux-overlay'),
    btnReslice: document.getElementById('btn-reslice'),
    btnAddSlice: document.getElementById('btn-add-slice'),
    btnDelSlice: document.getElementById('btn-del-slice'),
    btnAuditionAll: document.getElementById('btn-audition-all'),
    btnChoke: document.getElementById('btn-choke'),
    padGrid: document.getElementById('pad-grid'),
    inspSliceId: document.getElementById('insp-slice-id'),
    inspStart: document.getElementById('insp-start'),
    inspEnd: document.getElementById('insp-end'),
    inspLen: document.getElementById('insp-len'),
    btnAuditionSlice: document.getElementById('btn-audition-slice'),
    ctrlPitch: document.getElementById('ctrl-pitch'),
    valPitch: document.getElementById('val-pitch'),
    ctrlDecay: document.getElementById('ctrl-decay'),
    valDecay: document.getElementById('val-decay'),
    ctrlTrimStart: document.getElementById('ctrl-trim-start'),
    valTrimStart: document.getElementById('val-trim-start'),
    ctrlTrimEnd: document.getElementById('ctrl-trim-end'),
    valTrimEnd: document.getElementById('val-trim-end'),
    ctrlGain: document.getElementById('ctrl-gain'),
    valGain: document.getElementById('val-gain'),
    btnReverse: document.getElementById('btn-reverse'),
    btnResetSlice: document.getElementById('btn-reset-slice'),
    btnExportSlice: document.getElementById('btn-export-slice'),
    btnExportKit: document.getElementById('btn-export-kit'),
    btnSeqPlay: document.getElementById('btn-seq-play'),
    seqPlayLabel: document.getElementById('seq-play-label'),
    seqActiveSlice: document.getElementById('seq-active-slice'),
    ctrlBpm: document.getElementById('ctrl-bpm'),
    valBpm: document.getElementById('val-bpm'),
    ctrlSwing: document.getElementById('ctrl-swing'),
    valSwing: document.getElementById('val-swing'),
    seqSteps: document.getElementById('seq-steps'),
    btnSeqClearTrack: document.getElementById('btn-seq-clear-track'),
    btnSeqClearAll: document.getElementById('btn-seq-clear-all'),
    btnSeqSeed: document.getElementById('btn-seq-seed'),
    btnFactoryReset: document.getElementById('btn-factory-reset'),
    packButtons: Array.from(document.querySelectorAll('.pack-btn'))
  };

  // ---------------------------------------------------------------------------
  // Web Audio Engine (Strictly initialized inside user gesture)
  // ---------------------------------------------------------------------------
  function ensureAudioContext() {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      audioCtx = new AC();
      const comp = audioCtx.createDynamicsCompressor();
      comp.threshold.value = -10;
      comp.knee.value = 12;
      comp.ratio.value = 4;
      comp.attack.value = 0.003;
      comp.release.value = 0.12;

      masterOut = audioCtx.createGain();
      masterOut.gain.value = 0.92;
      comp.connect(masterOut);
      masterOut.connect(audioCtx.destination);
      masterOut._input = comp;
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    syncSharedAudioBuffer();
    return audioCtx;
  }

  function syncSharedAudioBuffer() {
    if (!audioCtx || state.channels.length === 0) return;
    const numCh = state.channels.length;
    const len = state.channels[0].length;
    if (
      sharedAudioBuffer &&
      sharedAudioBuffer.numberOfChannels === numCh &&
      sharedAudioBuffer.length === len &&
      sharedAudioBuffer.sampleRate === state.sampleRate
    ) {
      for (let ch = 0; ch < numCh; ch++) {
        sharedAudioBuffer.copyToChannel(state.channels[ch], ch);
      }
      return;
    }
    sharedAudioBuffer = audioCtx.createBuffer(numCh, len, state.sampleRate);
    for (let ch = 0; ch < numCh; ch++) {
      sharedAudioBuffer.copyToChannel(state.channels[ch], ch);
    }
  }

  function getReversedSliceBuffer(slice, s0, s1) {
    const key = `${s0}:${s1}:${state.channels.length}`;
    if (slice._revCacheKey === key && slice._revBuffer) {
      return slice._revBuffer;
    }
    const len = s1 - s0;
    const buf = audioCtx.createBuffer(state.channels.length, len, state.sampleRate);
    for (let ch = 0; ch < state.channels.length; ch++) {
      const src = state.channels[ch];
      const dst = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) {
        dst[i] = src[s1 - 1 - i];
      }
    }
    slice._revCacheKey = key;
    slice._revBuffer = buf;
    return buf;
  }

  function stopChokedVoices(when) {
    while (activeVoiceStoppers.length > 0) {
      const stopFn = activeVoiceStoppers.shift();
      stopFn(when);
    }
  }

  function triggerSlice(sliceIndex, when = null, isSeq = false) {
    if (sliceIndex < 0 || sliceIndex >= state.slices.length) return;
    const ctx = ensureAudioContext();
    const t0 = when !== null ? when : ctx.currentTime;
    const slice = state.slices[sliceIndex];

    const rawLen = slice.endSample - slice.startSample;
    const s0 = slice.startSample + Math.floor(rawLen * slice.trimStart);
    const s1 = Math.max(s0 + 64, slice.startSample + Math.floor(rawLen * slice.trimEnd));
    const segSamples = s1 - s0;
    const segDuration = segSamples / state.sampleRate;
    const rate = Math.pow(2, slice.pitch / 12);
    const effectiveDur = Math.max(0.02, (segDuration / rate) * slice.decay);

    if (state.monoChoke) {
      stopChokedVoices(t0);
    }

    const src = ctx.createBufferSource();
    src.playbackRate.value = rate;
    if (slice.reverse) {
      src.buffer = getReversedSliceBuffer(slice, s0, s1);
    } else {
      src.buffer = sharedAudioBuffer;
    }

    const gainNode = ctx.createGain();
    const peakGain = Math.max(0.001, slice.gain);
    gainNode.gain.setValueAtTime(0.0001, t0);
    gainNode.gain.linearRampToValueAtTime(peakGain, t0 + 0.002);

    const decayStart = t0 + Math.max(0.003, effectiveDur * 0.35);
    const decayEnd = t0 + Math.max(0.015, effectiveDur);
    gainNode.gain.setValueAtTime(peakGain, decayStart);
    gainNode.gain.exponentialRampToValueAtTime(0.0001, decayEnd);

    src.connect(gainNode);
    gainNode.connect(masterOut._input);

    if (slice.reverse) {
      src.start(t0, 0, effectiveDur * rate + 0.02);
    } else {
      src.start(t0, s0 / state.sampleRate, segDuration + 0.02);
    }
    src.stop(decayEnd + 0.015);

    const stopper = (cutTime) => {
      try {
        gainNode.gain.cancelScheduledValues(cutTime);
        gainNode.gain.setTargetAtTime(0.0001, cutTime, 0.004);
        src.stop(cutTime + 0.02);
      } catch (_) {}
    };
    activeVoiceStoppers.push(stopper);
    src.onended = () => {
      const idx = activeVoiceStoppers.indexOf(stopper);
      if (idx !== -1) activeVoiceStoppers.splice(idx, 1);
    };

    if (!isSeq) {
      flashPad(sliceIndex, 'is-triggered');
      playheadMeta = {
        startSample: s0,
        endSample: s1,
        reverse: slice.reverse,
        rate,
        startTime: t0,
        duration: effectiveDur
      };
      needsDraw = true;
    }
  }

  function toggleFullAudition() {
    const ctx = ensureAudioContext();
    if (fullLoopSource) {
      try {
        fullLoopSource.stop();
      } catch (_) {}
      fullLoopSource = null;
      needsDraw = true;
      el.btnAuditionAll.classList.remove('is-playing');
      el.btnAuditionAll.textContent = 'LOOP ALL';
      return;
    }

    if (!sharedAudioBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = sharedAudioBuffer;
    src.loop = true;
    src.connect(masterOut._input);
    const now = ctx.currentTime;
    src.start(now);
    fullLoopSource = src;
    fullLoopStartAudioTime = now;
    el.btnAuditionAll.classList.add('is-playing');
    el.btnAuditionAll.textContent = 'STOP LOOP';
    src.onended = () => {
      if (fullLoopSource === src) {
        fullLoopSource = null;
        el.btnAuditionAll.classList.remove('is-playing');
        el.btnAuditionAll.textContent = 'LOOP ALL';
      }
    };
  }

  function stopFullAuditionIfActive() {
    if (fullLoopSource) {
      try {
        fullLoopSource.stop();
      } catch (_) {}
      fullLoopSource = null;
      needsDraw = true;
      el.btnAuditionAll.classList.remove('is-playing');
      el.btnAuditionAll.textContent = 'LOOP ALL';
    }
  }

  // ---------------------------------------------------------------------------
  // 16-Step Lookahead Sequencer
  // ---------------------------------------------------------------------------
  function stepDurationSec(stepIdx) {
    const base16th = 60 / state.bpm / 4;
    const swingShift = state.swing * 0.45 * base16th;
    return stepIdx % 2 === 0 ? base16th + swingShift : Math.max(0.03, base16th - swingShift);
  }

  function scheduleSequencer() {
    if (!seqPlaying || !audioCtx) return;
    const lookahead = 0.1;
    while (seqNextNoteTime < audioCtx.currentTime + lookahead) {
      const hits = state.pattern[seqStep] || [];
      for (const sliceIdx of hits) {
        if (sliceIdx < state.slices.length) {
          triggerSlice(sliceIdx, seqNextNoteTime, true);
        }
      }
      seqVisualQueue.push({ step: seqStep, time: seqNextNoteTime, hits: [...hits] });
      seqNextNoteTime += stepDurationSec(seqStep);
      seqStep = (seqStep + 1) % 16;
    }
  }

  function toggleSequencer() {
    const ctx = ensureAudioContext();
    if (seqPlaying) {
      seqPlaying = false;
      clearInterval(seqTimerId);
      seqTimerId = null;
      seqVisualQueue = [];
      activeSeqStepUI = -1;
      el.btnSeqPlay.classList.remove('is-playing');
      el.btnSeqPlay.setAttribute('aria-pressed', 'false');
      el.seqPlayLabel.textContent = 'PLAY';
      renderSequencerSteps();
      return;
    }
    seqPlaying = true;
    seqStep = 0;
    seqVisualQueue = [];
    seqNextNoteTime = ctx.currentTime + 0.03;
    el.btnSeqPlay.classList.add('is-playing');
    el.btnSeqPlay.setAttribute('aria-pressed', 'true');
    el.seqPlayLabel.textContent = 'STOP';
    scheduleSequencer();
    seqTimerId = setInterval(scheduleSequencer, 25);
  }

  // ---------------------------------------------------------------------------
  // Sample Loading (Built-in Packs & Local File Decode)
  // ---------------------------------------------------------------------------
  function buildPack(packId, useSnapshot = true) {
    stopFullAuditionIfActive();
    const def = PACK_DEFS[packId] || PACK_DEFS.funk;
    const mono = def.build(DEFAULT_SAMPLE_RATE);

    state.sourceType = 'pack';
    state.packId = def.id;
    state.sourceTitle = def.label;
    state.sampleRate = DEFAULT_SAMPLE_RATE;
    state.channels = [mono];
    state.mono = mono;
    state.noveltyData = computeSpectralNovelty(mono);
    state.zoom = 1;
    state.pan = 0;
    el.zoomSlider.value = '1';
    el.panSlider.value = '0';
    el.panSlider.disabled = true;

    const snap = useSnapshot ? state.packSnapshots[def.id] : null;
    if (snap && Array.isArray(snap.slices) && snap.slices.length > 0) {
      state.sensitivity = snap.sensitivity;
      state.zeroCrossSnap = snap.zeroCrossSnap;
      state.bpm = snap.bpm;
      state.swing = snap.swing;
      state.slices = snap.slices.map((s, idx) =>
        createSliceObject(
          idx,
          Math.min(mono.length - 64, s.startSample),
          Math.min(mono.length, s.endSample),
          s
        )
      );
      state.pattern = snap.pattern.map((arr) => [...arr]);
    } else {
      state.bpm = def.bpm;
      state.swing = def.swing;
      state.slices = detectOnsets(
        mono,
        state.sampleRate,
        state.noveltyData,
        state.sensitivity,
        state.zeroCrossSnap
      );
      state.pattern = def.seedPattern.map((arr) =>
        arr.filter((idx) => idx < state.slices.length)
      );
    }

    state.selectedSlice = Math.min(state.selectedSlice, state.slices.length - 1);
    if (audioCtx) syncSharedAudioBuffer();
    updateAllUI();
  }

  async function loadLocalAudioFile(file) {
    if (!file) return;
    const ctx = ensureAudioContext();
    stopFullAuditionIfActive();
    el.sourceName.textContent = `DECODING ${file.name.toUpperCase()}...`;

    try {
      const arrayBuf = await file.arrayBuffer();
      const decoded = await ctx.decodeAudioData(arrayBuf);

      const numCh = Math.min(2, decoded.numberOfChannels);
      const len = decoded.length;
      const channels = [];
      for (let ch = 0; ch < numCh; ch++) {
        channels.push(new Float32Array(decoded.getChannelData(ch)));
      }
      const mono = new Float32Array(len);
      if (numCh === 1) {
        mono.set(channels[0]);
      } else {
        for (let i = 0; i < len; i++) {
          mono[i] = 0.5 * (channels[0][i] + channels[1][i]);
        }
      }

      state.sourceType = 'file';
      state.sourceTitle = file.name.replace(/\.[^.]+$/, '').toUpperCase().slice(0, 32);
      state.sampleRate = decoded.sampleRate;
      state.channels = channels;
      state.mono = mono;
      state.noveltyData = computeSpectralNovelty(mono);
      state.zoom = 1;
      state.pan = 0;
      el.zoomSlider.value = '1';
      el.panSlider.value = '0';
      el.panSlider.disabled = true;

      state.slices = detectOnsets(
        mono,
        state.sampleRate,
        state.noveltyData,
        state.sensitivity,
        state.zeroCrossSnap
      );
      state.selectedSlice = 0;
      // Seed a clean musical pattern across available detected slices
      const count = state.slices.length;
      state.pattern = Array.from({ length: 16 }, (_, step) => {
        if (step % 4 === 0) return [0];
        if (step % 4 === 2 && count > 1) return [Math.min(2, count - 1)];
        if (step % 2 === 1 && count > 2) return [1];
        return [];
      });

      syncSharedAudioBuffer();
      updateAllUI();
    } catch (err) {
      el.sourceName.textContent = `DECODE ERROR · TRY WAV/MP3/OGG`;
      console.error('Audio decode error:', err);
    }
  }

  function runAutoSlice(preservePadParams = true) {
    if (!state.noveltyData || state.mono.length === 0) return;
    const prev = preservePadParams ? state.slices : [];
    const nextSlices = detectOnsets(
      state.mono,
      state.sampleRate,
      state.noveltyData,
      state.sensitivity,
      state.zeroCrossSnap
    );
    if (preservePadParams && prev.length > 0) {
      for (let i = 0; i < nextSlices.length; i++) {
        if (prev[i]) {
          nextSlices[i].pitch = prev[i].pitch;
          nextSlices[i].decay = prev[i].decay;
          nextSlices[i].gain = prev[i].gain;
          nextSlices[i].reverse = prev[i].reverse;
        }
      }
    }
    state.slices = nextSlices;
    state.selectedSlice = Math.min(state.selectedSlice, state.slices.length - 1);
    updateAllUI();
    scheduleSave();
  }

  function splitActiveSlice() {
    if (state.slices.length >= MAX_SLICES) return;
    const idx = state.selectedSlice;
    const target = state.slices[idx];
    if (!target) return;

    const minSamples = Math.round(0.03 * state.sampleRate);
    if (target.endSample - target.startSample < minSamples * 2) return;

    let mid = Math.floor((target.startSample + target.endSample) / 2);
    if (state.zeroCrossSnap) {
      mid = snapToZeroCrossing(state.mono, mid, state.sampleRate);
    }
    mid = Math.max(target.startSample + minSamples, Math.min(target.endSample - minSamples, mid));

    const second = createSliceObject(idx + 1, mid, target.endSample);
    target.endSample = mid;
    target._revCacheKey = null;
    state.slices.splice(idx + 1, 0, second);
    reindexSlices();
    state.selectedSlice = idx + 1;
    updateAllUI();
    scheduleSave();
  }

  function mergeActiveSlice() {
    if (state.slices.length <= 1) return;
    const idx = state.selectedSlice;
    if (idx < state.slices.length - 1) {
      state.slices[idx].endSample = state.slices[idx + 1].endSample;
      state.slices[idx]._revCacheKey = null;
      state.slices.splice(idx + 1, 1);
    } else {
      state.slices[idx - 1].endSample = state.slices[idx].endSample;
      state.slices[idx - 1]._revCacheKey = null;
      state.slices.splice(idx, 1);
      state.selectedSlice = idx - 1;
    }
    reindexSlices();
    updateAllUI();
    scheduleSave();
  }

  function reindexSlices() {
    state.slices.forEach((s, i) => {
      s.id = `S${String(i + 1).padStart(2, '0')}`;
    });
  }

  // ---------------------------------------------------------------------------
  // OLED Waveform Canvas Rendering & Pointer Interactions
  // ---------------------------------------------------------------------------
  function getVisibleSampleRange() {
    const total = state.mono.length;
    if (total === 0) return { start: 0, end: 1 };
    const span = Math.max(512, Math.floor(total / state.zoom));
    const maxStart = Math.max(0, total - span);
    const start = Math.floor(state.pan * maxStart);
    return { start, end: start + span };
  }

  function resizeWaveformCanvas() {
    const canvas = el.waveformCanvas;
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.floor(rect.width * dpr));
    const h = Math.max(1, Math.floor(rect.height * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
  }

  function drawWaveform() {
    const canvas = el.waveformCanvas;
    resizeWaveformCanvas();
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    ctx.clearRect(0, 0, w, h);

    // OLED Background
    ctx.fillStyle = '#0c1014';
    ctx.fillRect(0, 0, w, h);

    const railH = Math.round(24 * dpr);
    const waveTop = railH;
    const waveH = h - waveTop;
    const midY = waveTop + waveH * 0.5;

    // Subtle phosphor grid
    ctx.strokeStyle = '#141c24';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 1; i < 8; i++) {
      const gx = Math.round((w * i) / 8) + 0.5;
      ctx.moveTo(gx, waveTop);
      ctx.lineTo(gx, h);
    }
    ctx.moveTo(0, Math.round(midY) + 0.5);
    ctx.lineTo(w, Math.round(midY) + 0.5);
    ctx.stroke();

    // Flag rail background
    ctx.fillStyle = '#090c10';
    ctx.fillRect(0, 0, w, railH);
    ctx.strokeStyle = '#1b242e';
    ctx.beginPath();
    ctx.moveTo(0, railH + 0.5);
    ctx.lineTo(w, railH + 0.5);
    ctx.stroke();

    const mono = state.mono;
    if (mono.length === 0) return;

    const { start, end } = getVisibleSampleRange();
    const visibleLen = end - start;
    const sampleToX = (s) => ((s - start) / visibleLen) * w;

    // Highlight active slice region (including trim window)
    const active = state.slices[state.selectedSlice];
    if (active) {
      const sx0 = Math.max(0, sampleToX(active.startSample));
      const sx1 = Math.min(w, sampleToX(active.endSample));
      if (sx1 > sx0) {
        ctx.fillStyle = 'rgba(255, 90, 54, 0.12)';
        ctx.fillRect(sx0, waveTop, sx1 - sx0, waveH);

        // Trimmed out shading if trimStart > 0 or trimEnd < 1
        const rawLen = active.endSample - active.startSample;
        const trimX0 = sampleToX(active.startSample + rawLen * active.trimStart);
        const trimX1 = sampleToX(active.startSample + rawLen * active.trimEnd);
        ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
        if (trimX0 > sx0) ctx.fillRect(sx0, waveTop, Math.min(sx1, trimX0) - sx0, waveH);
        if (trimX1 < sx1) ctx.fillRect(Math.max(sx0, trimX1), waveTop, sx1 - Math.max(sx0, trimX1), waveH);
      }
    }

    // Draw Waveform Peaks
    const activeStart = active ? active.startSample : -1;
    const activeEnd = active ? active.endSample : -1;
    const ampScale = waveH * 0.43;
    const step = Math.max(1, Math.floor(visibleLen / w));

    for (let px = 0; px < w; px++) {
      const s0 = start + Math.floor((px / w) * visibleLen);
      const s1 = Math.min(mono.length, start + Math.floor(((px + 1) / w) * visibleLen));
      let minV = 0;
      let maxV = 0;
      const innerStep = Math.max(1, Math.floor((s1 - s0) / 18));
      for (let i = s0; i < s1; i += innerStep) {
        const v = mono[i];
        if (v < minV) minV = v;
        if (v > maxV) maxV = v;
      }
      if (s1 === s0 && s0 < mono.length) {
        minV = maxV = mono[s0];
      }

      const inActive = s0 >= activeStart && s0 < activeEnd;
      ctx.fillStyle = inActive ? '#4cf2ff' : '#1faac8';
      const yTop = midY - maxV * ampScale;
      const yBot = midY - minV * ampScale;
      const barH = Math.max(1.2, yBot - yTop);
      ctx.fillRect(px, yTop, 1, barH);
    }

    // Spectral Flux Novelty Overlay (amber trace along bottom)
    if (state.showFlux && state.noveltyData) {
      const nov = state.noveltyData.novelty;
      ctx.strokeStyle = 'rgba(245, 166, 35, 0.55)';
      ctx.lineWidth = Math.max(1, dpr * 1.1);
      ctx.beginPath();
      const startFrame = Math.max(0, Math.floor(start / HOP_SIZE));
      const endFrame = Math.min(nov.length - 1, Math.ceil(end / HOP_SIZE));
      const frameStep = Math.max(1, Math.floor((endFrame - startFrame) / w));
      let first = true;
      for (let f = startFrame; f <= endFrame; f += frameStep) {
        const fx = sampleToX(f * HOP_SIZE);
        const fy = h - 3 * dpr - nov[f] * (waveH * 0.28);
        if (first) {
          ctx.moveTo(fx, fy);
          first = false;
        } else {
          ctx.lineTo(fx, fy);
        }
      }
      ctx.stroke();
    }

    // Slice Boundary Markers & Top Flags
    ctx.font = `700 ${Math.round(10 * dpr)}px ${getComputedStyle(document.body).getPropertyValue('--font-mono') || 'monospace'}`;
    ctx.textBaseline = 'middle';

    for (let i = 0; i < state.slices.length; i++) {
      const sl = state.slices[i];
      const x = Math.round(sampleToX(sl.startSample)) + 0.5;
      if (x < -30 * dpr || x > w + 30 * dpr) continue;

      const isSel = i === state.selectedSlice;
      const color = isSel ? '#ff5a36' : '#f5a623';

      // Vertical marker line
      ctx.strokeStyle = isSel ? 'rgba(255, 90, 54, 0.92)' : 'rgba(245, 166, 35, 0.55)';
      ctx.lineWidth = isSel ? Math.max(1.5, 1.5 * dpr) : 1;
      ctx.beginPath();
      ctx.moveTo(x, railH);
      ctx.lineTo(x, h);
      ctx.stroke();

      // Top flag tab
      const flagW = Math.round(28 * dpr);
      const flagH = Math.round(16 * dpr);
      const fx = Math.max(1, Math.min(w - flagW - 1, x));
      ctx.fillStyle = color;
      ctx.fillRect(fx, Math.round(4 * dpr), flagW, flagH);

      ctx.fillStyle = '#0c1014';
      ctx.fillText(sl.id, fx + Math.round(4 * dpr), Math.round(12 * dpr));
    }

    // Live Playhead Sweep
    if (audioCtx) {
      let playSample = -1;
      if (fullLoopSource && sharedAudioBuffer) {
        const elapsed = audioCtx.currentTime - fullLoopStartAudioTime;
        const loopPos = elapsed % sharedAudioBuffer.duration;
        playSample = loopPos * state.sampleRate;
      } else if (playheadMeta) {
        const elapsed = audioCtx.currentTime - playheadMeta.startTime;
        if (elapsed >= 0 && elapsed <= playheadMeta.duration) {
          const offsetSamples = elapsed * state.sampleRate * playheadMeta.rate;
          playSample = playheadMeta.reverse
            ? playheadMeta.endSample - offsetSamples
            : playheadMeta.startSample + offsetSamples;
        } else if (elapsed > playheadMeta.duration) {
          playheadMeta = null;
        }
      }

      if (playSample >= start && playSample <= end) {
        const px = sampleToX(playSample);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = Math.max(1.5, 1.5 * dpr);
        ctx.beginPath();
        ctx.moveTo(px, waveTop);
        ctx.lineTo(px, h);
        ctx.stroke();
      }
    }
  }

  function pointerEventToSample(clientX) {
    const rect = el.waveformCanvas.getBoundingClientRect();
    const norm = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
    const { start, end } = getVisibleSampleRange();
    return Math.round(start + norm * (end - start));
  }

  function findNearbyBoundary(clientX) {
    const rect = el.waveformCanvas.getBoundingClientRect();
    const px = clientX - rect.left;
    const { start, end } = getVisibleSampleRange();
    const visibleLen = end - start;
    const hitRadiusPx = 11;

    let bestIdx = -1;
    let bestDist = hitRadiusPx;
    for (let i = 1; i < state.slices.length; i++) {
      const bx = ((state.slices[i].startSample - start) / visibleLen) * rect.width;
      const dist = Math.abs(px - bx);
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = i;
      }
    }
    return bestIdx;
  }

  // ---------------------------------------------------------------------------
  // UI Construction & Synchronization
  // ---------------------------------------------------------------------------
  function buildPadGrid() {
    el.padGrid.innerHTML = '';
    for (let i = 0; i < MAX_SLICES; i++) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'sampler-pad';
      btn.dataset.padIndex = String(i);
      btn.innerHTML = `
        <span class="pad-top">
          <span class="pad-id">S${String(i + 1).padStart(2, '0')}</span>
          <span class="pad-key">${PAD_KEY_LABELS[i]}</span>
        </span>
        <span class="pad-bottom">
          <span class="pad-dur">-- ms</span>
          <span class="pad-flags"></span>
        </span>
      `;
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        if (i < state.slices.length) {
          selectSlice(i);
          triggerSlice(i, null, false);
        }
      });
      el.padGrid.appendChild(btn);
    }
  }

  function buildSequencerGrid() {
    el.seqSteps.innerHTML = '';
    for (let s = 0; s < 16; s++) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'seq-step' + (s % 4 === 0 ? ' is-beat-head' : '');
      btn.dataset.step = String(s);
      btn.innerHTML = `
        <span class="seq-step-num">${String(s + 1).padStart(2, '0')}</span>
        <span class="seq-step-led"></span>
        <span class="seq-step-dots"></span>
      `;
      btn.addEventListener('click', () => {
        ensureAudioContext();
        const hits = state.pattern[s];
        const pos = hits.indexOf(state.selectedSlice);
        if (pos === -1) {
          hits.push(state.selectedSlice);
          hits.sort((a, b) => a - b);
        } else {
          hits.splice(pos, 1);
        }
        renderSequencerSteps();
        scheduleSave();
      });
      el.seqSteps.appendChild(btn);
    }
  }

  function flashPad(padIndex, cls = 'is-triggered') {
    const pad = el.padGrid.children[padIndex];
    if (!pad) return;
    pad.classList.remove(cls);
    // Force reflow so rapid triggers re-flash crisply
    void pad.offsetWidth;
    pad.classList.add(cls);
    setTimeout(() => pad.classList.remove(cls), 130);
  }

  function selectSlice(index) {
    if (index < 0 || index >= state.slices.length) return;
    state.selectedSlice = index;
    needsDraw = true;
    renderPads();
    renderInspector();
    renderSequencerSteps();
  }

  function renderHeaderAndDsp() {
    el.sourceName.textContent = state.sourceTitle;
    const durSec = state.mono.length / state.sampleRate;
    const khz = (state.sampleRate / 1000).toFixed(1);
    el.bufferMeta.textContent = `${khz} kHz · ${durSec.toFixed(2)}s · ${state.slices.length} SLICES`;

    el.sensitivitySlider.value = String(state.sensitivity);
    el.sensitivityVal.textContent = `${state.sensitivity}%`;

    el.btnZeroCross.classList.toggle('is-on', state.zeroCrossSnap);
    el.btnZeroCross.setAttribute('aria-pressed', String(state.zeroCrossSnap));

    el.btnFluxOverlay.classList.toggle('is-on', state.showFlux);
    el.btnFluxOverlay.setAttribute('aria-pressed', String(state.showFlux));

    el.btnChoke.classList.toggle('is-on', state.monoChoke);
    el.btnChoke.setAttribute('aria-pressed', String(state.monoChoke));

    el.packButtons.forEach((btn) => {
      btn.classList.toggle('is-active', state.sourceType === 'pack' && btn.dataset.pack === state.packId);
    });

    el.ctrlBpm.value = String(state.bpm);
    el.valBpm.textContent = String(state.bpm);
    el.ctrlSwing.value = String(state.swing);
    el.valSwing.textContent = `${Math.round(state.swing * 100)}%`;
  }

  function renderPads() {
    const pads = el.padGrid.children;
    for (let i = 0; i < MAX_SLICES; i++) {
      const pad = pads[i];
      const slice = state.slices[i];
      pad.classList.toggle('is-selected', i === state.selectedSlice);
      pad.classList.toggle('is-empty', !slice);
      pad.disabled = !slice;

      const durEl = pad.querySelector('.pad-dur');
      const flagsEl = pad.querySelector('.pad-flags');
      if (slice) {
        const ms = (((slice.endSample - slice.startSample) * (slice.trimEnd - slice.trimStart)) / state.sampleRate) * 1000;
        durEl.textContent = `${ms.toFixed(0)} ms`;
        const tags = [];
        if (slice.reverse) tags.push('REV');
        if (slice.pitch !== 0) tags.push(`${slice.pitch > 0 ? '+' : ''}${slice.pitch}st`);
        flagsEl.textContent = tags.join(' ');
      } else {
        durEl.textContent = 'EMPTY';
        flagsEl.textContent = '';
      }
    }
  }

  function renderInspector() {
    const slice = state.slices[state.selectedSlice];
    if (!slice) return;
    el.inspSliceId.textContent = slice.id;
    el.seqActiveSlice.textContent = slice.id;

    const rawLen = slice.endSample - slice.startSample;
    const s0 = slice.startSample + Math.floor(rawLen * slice.trimStart);
    const s1 = slice.startSample + Math.floor(rawLen * slice.trimEnd);

    const startMs = (s0 / state.sampleRate) * 1000;
    const endMs = (s1 / state.sampleRate) * 1000;
    const lenMs = Math.max(0, endMs - startMs);

    el.inspStart.textContent = `${startMs.toFixed(1)} ms`;
    el.inspEnd.textContent = `${endMs.toFixed(1)} ms`;
    el.inspLen.textContent = `${lenMs.toFixed(1)} ms`;

    el.ctrlPitch.value = String(slice.pitch);
    el.valPitch.textContent = `${slice.pitch > 0 ? '+' : ''}${slice.pitch.toFixed(1)} st`;

    el.ctrlDecay.value = String(slice.decay);
    el.valDecay.textContent = `${Math.round(slice.decay * 100)}%`;

    el.ctrlTrimStart.value = String(slice.trimStart);
    el.valTrimStart.textContent = `${Math.round(slice.trimStart * 100)}%`;

    el.ctrlTrimEnd.value = String(slice.trimEnd);
    el.valTrimEnd.textContent = `${Math.round(slice.trimEnd * 100)}%`;

    el.ctrlGain.value = String(slice.gain);
    el.valGain.textContent = `${Math.round(slice.gain * 100)}%`;

    el.btnReverse.classList.toggle('is-on', slice.reverse);
    el.btnReverse.setAttribute('aria-pressed', String(slice.reverse));
  }

  function renderSequencerSteps() {
    const stepNodes = el.seqSteps.children;
    for (let s = 0; s < 16; s++) {
      const node = stepNodes[s];
      const hits = state.pattern[s] || [];
      const hasActive = hits.includes(state.selectedSlice);
      const otherCount = hits.length - (hasActive ? 1 : 0);

      node.classList.toggle('is-active', hasActive);
      node.classList.toggle('has-other', otherCount > 0);
      node.classList.toggle('is-playhead', s === activeSeqStepUI);

      const dotsEl = node.querySelector('.seq-step-dots');
      dotsEl.textContent = hits.length > 0 ? `${hits.length}x` : '';
    }
  }

  function updateAllUI() {
    needsDraw = true;
    renderHeaderAndDsp();
    renderPads();
    renderInspector();
    renderSequencerSteps();
  }

  // ---------------------------------------------------------------------------
  // LocalStorage Persistence (namespaced: gemini-4-hydrogen:transient-slicer:*)
  // ---------------------------------------------------------------------------
  function snapshotCurrentPack() {
    if (state.sourceType !== 'pack') return;
    state.packSnapshots[state.packId] = {
      sensitivity: state.sensitivity,
      zeroCrossSnap: state.zeroCrossSnap,
      bpm: state.bpm,
      swing: state.swing,
      slices: state.slices.map((s) => ({
        startSample: s.startSample,
        endSample: s.endSample,
        pitch: s.pitch,
        decay: s.decay,
        trimStart: s.trimStart,
        trimEnd: s.trimEnd,
        gain: s.gain,
        reverse: s.reverse
      })),
      pattern: state.pattern.map((arr) => [...arr])
    };
  }

  function saveState() {
    snapshotCurrentPack();
    try {
      const payload = {
        packId: state.packId,
        sensitivity: state.sensitivity,
        zeroCrossSnap: state.zeroCrossSnap,
        showFlux: state.showFlux,
        monoChoke: state.monoChoke,
        selectedSlice: state.selectedSlice,
        packSnapshots: state.packSnapshots
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch (_) {}
  }

  function scheduleSave() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(saveState, 180);
  }

  function loadPersistedState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return false;
      const data = JSON.parse(raw);
      if (data && typeof data === 'object') {
        if (typeof data.sensitivity === 'number') state.sensitivity = data.sensitivity;
        if (typeof data.zeroCrossSnap === 'boolean') state.zeroCrossSnap = data.zeroCrossSnap;
        if (typeof data.showFlux === 'boolean') state.showFlux = data.showFlux;
        if (typeof data.monoChoke === 'boolean') state.monoChoke = data.monoChoke;
        if (typeof data.selectedSlice === 'number') state.selectedSlice = data.selectedSlice;
        if (data.packSnapshots && typeof data.packSnapshots === 'object') {
          state.packSnapshots = data.packSnapshots;
        }
        if (data.packId && PACK_DEFS[data.packId]) {
          state.packId = data.packId;
        }
        return true;
      }
    } catch (_) {}
    return false;
  }

  // ---------------------------------------------------------------------------
  // Event Wiring
  // ---------------------------------------------------------------------------
  function bindEvents() {
    // Pack selector buttons
    el.packButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        ensureAudioContext();
        snapshotCurrentPack();
        buildPack(btn.dataset.pack, true);
        scheduleSave();
      });
    });

    // Local file picker
    el.fileInput.addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (file) loadLocalAudioFile(file);
      e.target.value = '';
    });

    // Drag-and-drop local audio onto OLED
    const dz = el.dropZone;
    ['dragenter', 'dragover'].forEach((evt) => {
      dz.addEventListener(evt, (e) => {
        e.preventDefault();
        dz.classList.add('is-dragover');
      });
    });
    ['dragleave', 'drop'].forEach((evt) => {
      dz.addEventListener(evt, (e) => {
        e.preventDefault();
        dz.classList.remove('is-dragover');
      });
    });
    dz.addEventListener('drop', (e) => {
      const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (file) loadLocalAudioFile(file);
    });

    // Waveform pointer interaction (drag slice boundary or select/preview slice)
    const canvas = el.waveformCanvas;
    canvas.addEventListener('pointermove', (e) => {
      if (draggingBoundaryIdx >= 1) {
        const rawSample = pointerEventToSample(e.clientX);
        const minGap = Math.round(0.02 * state.sampleRate);
        const prevSlice = state.slices[draggingBoundaryIdx - 1];
        const curSlice = state.slices[draggingBoundaryIdx];
        const minBound = prevSlice.startSample + minGap;
        const maxBound = curSlice.endSample - minGap;

        let target = Math.max(minBound, Math.min(maxBound, rawSample));
        if (state.zeroCrossSnap) {
          target = Math.max(minBound, Math.min(maxBound, snapToZeroCrossing(state.mono, target, state.sampleRate)));
        }
        curSlice.startSample = target;
        prevSlice.endSample = target;
        curSlice._revCacheKey = null;
        prevSlice._revCacheKey = null;
        needsDraw = true;
        renderPads();
        renderInspector();
        return;
      }

      if (draggingPan && state.zoom > 1) {
        const rect = canvas.getBoundingClientRect();
        const dx = (e.clientX - dragStartX) / Math.max(1, rect.width);
        state.pan = Math.max(0, Math.min(1, dragStartPan - dx / Math.max(0.1, state.zoom - 1)));
        el.panSlider.value = String(state.pan);
        needsDraw = true;
        return;
      }

      const hit = findNearbyBoundary(e.clientX);
      canvas.style.cursor = hit >= 1 ? 'ew-resize' : 'pointer';
    });

    canvas.addEventListener('pointerdown', (e) => {
      ensureAudioContext();
      canvas.setPointerCapture(e.pointerId);
      const hit = findNearbyBoundary(e.clientX);
      if (hit >= 1) {
        draggingBoundaryIdx = hit;
        selectSlice(hit);
        return;
      }
      if (e.shiftKey && state.zoom > 1) {
        draggingPan = true;
        dragStartX = e.clientX;
        dragStartPan = state.pan;
        return;
      }
      const sample = pointerEventToSample(e.clientX);
      const found = state.slices.findIndex((s) => sample >= s.startSample && sample < s.endSample);
      if (found !== -1) {
        selectSlice(found);
        triggerSlice(found, null, false);
      }
    });

    canvas.addEventListener('pointerup', (e) => {
      if (draggingBoundaryIdx >= 1 || draggingPan) {
        draggingBoundaryIdx = -1;
        draggingPan = false;
        scheduleSave();
      }
      if (canvas.hasPointerCapture(e.pointerId)) {
        canvas.releasePointerCapture(e.pointerId);
      }
    });

    canvas.addEventListener(
      'wheel',
      (e) => {
        if (Math.abs(e.deltaY) < 1 && Math.abs(e.deltaX) < 1) return;
        e.preventDefault();
        const factor = e.deltaY < 0 ? 1.18 : 1 / 1.18;
        state.zoom = Math.max(1, Math.min(12, Number((state.zoom * factor).toFixed(2))));
        el.zoomSlider.value = String(state.zoom);
        el.panSlider.disabled = state.zoom <= 1;
        if (state.zoom <= 1) {
          state.pan = 0;
          el.panSlider.value = '0';
        }
        needsDraw = true;
      },
      { passive: false }
    );

    // Zoom & Pan sliders
    el.zoomSlider.addEventListener('input', () => {
      state.zoom = parseFloat(el.zoomSlider.value);
      el.panSlider.disabled = state.zoom <= 1;
      if (state.zoom <= 1) {
        state.pan = 0;
        el.panSlider.value = '0';
      }
      needsDraw = true;
    });

    el.panSlider.addEventListener('input', () => {
      state.pan = parseFloat(el.panSlider.value);
      needsDraw = true;
    });

    // DSP Controls
    el.sensitivitySlider.addEventListener('input', () => {
      state.sensitivity = parseInt(el.sensitivitySlider.value, 10);
      el.sensitivityVal.textContent = `${state.sensitivity}%`;
      runAutoSlice(true);
    });

    el.btnZeroCross.addEventListener('click', () => {
      state.zeroCrossSnap = !state.zeroCrossSnap;
      renderHeaderAndDsp();
      runAutoSlice(true);
    });

    el.btnFluxOverlay.addEventListener('click', () => {
      state.showFlux = !state.showFlux;
      needsDraw = true;
      renderHeaderAndDsp();
      scheduleSave();
    });

    el.btnReslice.addEventListener('click', () => {
      ensureAudioContext();
      runAutoSlice(false);
    });

    el.btnAddSlice.addEventListener('click', () => {
      ensureAudioContext();
      splitActiveSlice();
    });

    el.btnDelSlice.addEventListener('click', () => {
      ensureAudioContext();
      mergeActiveSlice();
    });

    el.btnAuditionAll.addEventListener('click', toggleFullAudition);

    el.btnChoke.addEventListener('click', () => {
      state.monoChoke = !state.monoChoke;
      renderHeaderAndDsp();
      scheduleSave();
    });

    // Inspector Controls
    el.btnAuditionSlice.addEventListener('click', () => {
      triggerSlice(state.selectedSlice, null, false);
    });

    el.ctrlPitch.addEventListener('input', () => {
      const sl = state.slices[state.selectedSlice];
      if (!sl) return;
      sl.pitch = parseFloat(el.ctrlPitch.value);
      renderInspector();
      renderPads();
      scheduleSave();
    });

    el.ctrlDecay.addEventListener('input', () => {
      const sl = state.slices[state.selectedSlice];
      if (!sl) return;
      sl.decay = parseFloat(el.ctrlDecay.value);
      renderInspector();
      scheduleSave();
    });

    el.ctrlTrimStart.addEventListener('input', () => {
      const sl = state.slices[state.selectedSlice];
      if (!sl) return;
      const val = parseFloat(el.ctrlTrimStart.value);
      sl.trimStart = Math.min(val, sl.trimEnd - 0.05);
      sl._revCacheKey = null;
      needsDraw = true;
      renderInspector();
      renderPads();
      scheduleSave();
    });

    el.ctrlTrimEnd.addEventListener('input', () => {
      const sl = state.slices[state.selectedSlice];
      if (!sl) return;
      const val = parseFloat(el.ctrlTrimEnd.value);
      sl.trimEnd = Math.max(val, sl.trimStart + 0.05);
      sl._revCacheKey = null;
      needsDraw = true;
      renderInspector();
      renderPads();
      scheduleSave();
    });

    el.ctrlGain.addEventListener('input', () => {
      const sl = state.slices[state.selectedSlice];
      if (!sl) return;
      sl.gain = parseFloat(el.ctrlGain.value);
      renderInspector();
      scheduleSave();
    });

    el.btnReverse.addEventListener('click', () => {
      const sl = state.slices[state.selectedSlice];
      if (!sl) return;
      sl.reverse = !sl.reverse;
      sl._revCacheKey = null;
      renderInspector();
      renderPads();
      scheduleSave();
    });

    el.btnResetSlice.addEventListener('click', () => {
      const sl = state.slices[state.selectedSlice];
      if (!sl) return;
      sl.pitch = 0;
      sl.decay = 1;
      sl.trimStart = 0;
      sl.trimEnd = 1;
      sl.gain = 1;
      sl.reverse = false;
      sl._revCacheKey = null;
      renderInspector();
      renderPads();
      scheduleSave();
    });

    // Local WAV Exports
    el.btnExportSlice.addEventListener('click', () => {
      const sl = state.slices[state.selectedSlice];
      if (!sl || state.channels.length === 0) return;
      const rendered = renderSliceChannels(state.channels, sl, state.sampleRate);
      const blob = encodeWav(rendered, state.sampleRate);
      triggerDownload(blob, `transient-slicer-${sl.id}.wav`);
    });

    el.btnExportKit.addEventListener('click', () => {
      if (state.channels.length === 0) return;
      const blob = encodeWav(state.channels, state.sampleRate, state.slices);
      triggerDownload(blob, `transient-slicer-kit-${state.slices.length}slices.wav`);
    });

    // Sequencer Controls
    el.btnSeqPlay.addEventListener('click', toggleSequencer);

    el.ctrlBpm.addEventListener('input', () => {
      state.bpm = parseInt(el.ctrlBpm.value, 10);
      el.valBpm.textContent = String(state.bpm);
      scheduleSave();
    });

    el.ctrlSwing.addEventListener('input', () => {
      state.swing = parseFloat(el.ctrlSwing.value);
      el.valSwing.textContent = `${Math.round(state.swing * 100)}%`;
      scheduleSave();
    });

    el.btnSeqClearTrack.addEventListener('click', () => {
      for (let s = 0; s < 16; s++) {
        state.pattern[s] = state.pattern[s].filter((id) => id !== state.selectedSlice);
      }
      renderSequencerSteps();
      scheduleSave();
    });

    el.btnSeqClearAll.addEventListener('click', () => {
      state.pattern = Array.from({ length: 16 }, () => []);
      renderSequencerSteps();
      scheduleSave();
    });

    el.btnSeqSeed.addEventListener('click', () => {
      const def = PACK_DEFS[state.packId] || PACK_DEFS.funk;
      state.pattern = def.seedPattern.map((arr) =>
        arr.filter((idx) => idx < state.slices.length)
      );
      renderSequencerSteps();
      scheduleSave();
    });

    el.btnFactoryReset.addEventListener('click', () => {
      localStorage.removeItem(STORAGE_KEY);
      state.packSnapshots = {};
      state.sensitivity = 58;
      state.zeroCrossSnap = true;
      state.showFlux = true;
      state.monoChoke = false;
      state.selectedSlice = 0;
      buildPack('funk', false);
    });

    // Keyboard Triggering (1 2 3 4 / Q W E R / A S D F / Z X C V + Space for Play/Stop)
    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      const tag = document.activeElement && document.activeElement.tagName;
      if (tag === 'INPUT' && document.activeElement.type !== 'range') return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      const key = e.key.toLowerCase();
      if (key === ' ') {
        e.preventDefault();
        toggleSequencer();
        return;
      }

      const padIdx = PAD_KEYS.indexOf(key);
      if (padIdx !== -1 && padIdx < state.slices.length) {
        e.preventDefault();
        selectSlice(padIdx);
        triggerSlice(padIdx, null, false);
      }
    });

    window.addEventListener('resize', drawWaveform);
  }

  // ---------------------------------------------------------------------------
  // Animation Loop (OLED Playhead + Sequencer Step LED Sync)
  // ---------------------------------------------------------------------------
  function animationFrame() {
    if (seqPlaying && audioCtx) {
      const now = audioCtx.currentTime;
      while (seqVisualQueue.length > 0 && seqVisualQueue[0].time <= now + 0.012) {
        const evt = seqVisualQueue.shift();
        activeSeqStepUI = evt.step;
        renderSequencerSteps();
        for (const padIdx of evt.hits) {
          if (padIdx < state.slices.length) {
            flashPad(padIdx, 'is-seq-hit');
          }
        }
      }
    }
    if (needsDraw || fullLoopSource || playheadMeta) {
      needsDraw = false;
      drawWaveform();
    }
    requestAnimationFrame(animationFrame);
  }

  // ---------------------------------------------------------------------------
  // Boot
  // ---------------------------------------------------------------------------
  function init() {
    buildPadGrid();
    buildSequencerGrid();
    loadPersistedState();
    buildPack(state.packId || 'funk', true);
    bindEvents();
    requestAnimationFrame(animationFrame);
  }

  init();
})();
