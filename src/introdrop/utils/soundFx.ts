/**
 * Zero-WebAudio PCM WAV SFX synthesizer for IntroDrop Live.
 *
 * Why pure-JS PCM WAV + HTMLAudioElement instead of Web Audio AudioContext?
 * On Windows streaming setups (OBS / TikTok LIVE Studio + Realtek / Voicemeeter / Wave Link),
 * lazily opening a Web Audio `AudioContext` render thread while an `HTMLAudioElement` is decoding
 * AAC previews and desktop WASAPI loopback is active can deadlock the Windows audio driver or
 * crash the OS. Pre-synthesizing tiny in-memory mono WAV blobs and playing them through a small
 * fixed pool of `HTMLAudioElement`s delivers identical sound effects with ZERO `AudioContext`
 * creation and ZERO persistent WASAPI render threads.
 */

export type StudioFxType = 'correct' | 'wrong' | 'reveal' | 'tick';

const SAMPLE_RATE = 22050;

const FX_COOLDOWN_MS: Record<StudioFxType, number> = {
  correct: 90,
  wrong: 120,
  reveal: 120,
  tick: 80,
};

const lastPlayedAt: Record<StudioFxType, number> = {
  correct: 0,
  wrong: 0,
  reveal: 0,
  tick: 0,
};

const wavUrlCache: Partial<Record<StudioFxType, string>> = {};
const audioElementPool: Partial<Record<StudioFxType, HTMLAudioElement>> = {};
let vinylCrackleWavUrl: string | null = null;

function encodeMonoPcmWav(samples: Float32Array, sampleRate = SAMPLE_RATE): Blob {
  const numSamples = samples.length;
  const dataBytes = numSamples * 2;
  const buffer = new ArrayBuffer(44 + dataBytes);
  const view = new DataView(buffer);

  const writeAscii = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeAscii(0, 'RIFF');
  view.setUint32(4, 36 + dataBytes, true);
  writeAscii(8, 'WAVE');
  writeAscii(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true); // byte rate
  view.setUint16(32, 2, true); // block align
  view.setUint16(34, 16, true); // 16-bit
  writeAscii(36, 'data');
  view.setUint32(40, dataBytes, true);

  let offset = 44;
  for (let i = 0; i < numSamples; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
    offset += 2;
  }

  return new Blob([buffer], { type: 'audio/wav' });
}

function triangleWave(phase: number): number {
  const t = phase - Math.floor(phase);
  return 4 * Math.abs(t - 0.5) - 1;
}

function sawtoothWave(phase: number): number {
  const t = phase - Math.floor(phase);
  return 2 * t - 1;
}

function synthesizeStudioFxSamples(type: StudioFxType): Float32Array {
  if (type === 'correct') {
    const duration = 0.44;
    const out = new Float32Array(Math.floor(SAMPLE_RATE * duration));
    const notes = [523.25, 659.25, 783.99];
    notes.forEach((freq, idx) => {
      const startSec = idx * 0.065;
      const noteLen = 0.28;
      const startIdx = Math.floor(startSec * SAMPLE_RATE);
      const endIdx = Math.min(out.length, Math.floor((startSec + noteLen) * SAMPLE_RATE));
      for (let i = startIdx; i < endIdx; i++) {
        const localT = (i - startIdx) / SAMPLE_RATE;
        const attack = Math.min(1, localT / 0.015);
        const decay = Math.exp(-localT * 11);
        const env = attack * decay * 0.22;
        out[i] += triangleWave(localT * freq) * env;
      }
    });
    return out;
  }

  if (type === 'wrong') {
    const duration = 0.26;
    const out = new Float32Array(Math.floor(SAMPLE_RATE * duration));
    let phase = 0;
    for (let i = 0; i < out.length; i++) {
      const t = i / SAMPLE_RATE;
      const ratio = Math.min(1, t / 0.22);
      const freq = 195 * Math.pow(135 / 195, ratio);
      phase += freq / SAMPLE_RATE;
      const attack = Math.min(1, t / 0.018);
      const decay = Math.exp(-t * 12);
      out[i] = sawtoothWave(phase) * attack * decay * 0.14;
    }
    return out;
  }

  if (type === 'reveal') {
    const duration = 0.36;
    const out = new Float32Array(Math.floor(SAMPLE_RATE * duration));
    const notes = [440, 554.37];
    notes.forEach((freq, idx) => {
      const startSec = idx * 0.08;
      const noteLen = 0.24;
      const startIdx = Math.floor(startSec * SAMPLE_RATE);
      const endIdx = Math.min(out.length, Math.floor((startSec + noteLen) * SAMPLE_RATE));
      for (let i = startIdx; i < endIdx; i++) {
        const localT = (i - startIdx) / SAMPLE_RATE;
        const attack = Math.min(1, localT / 0.018);
        const decay = Math.exp(-localT * 12);
        out[i] += Math.sin(2 * Math.PI * freq * localT) * attack * decay * 0.18;
      }
    });
    return out;
  }

  // 'tick'
  const duration = 0.085;
  const out = new Float32Array(Math.floor(SAMPLE_RATE * duration));
  for (let i = 0; i < out.length; i++) {
    const t = i / SAMPLE_RATE;
    const attack = Math.min(1, t / 0.006);
    const decay = Math.exp(-t * 42);
    out[i] = Math.sin(2 * Math.PI * 880 * t) * attack * decay * 0.14;
  }
  return out;
}

function getOrCreateFxAudioElement(type: StudioFxType): HTMLAudioElement | null {
  if (typeof window === 'undefined' || typeof URL === 'undefined' || !URL.createObjectURL) {
    return null;
  }
  let el = audioElementPool[type];
  if (el) return el;

  try {
    let url = wavUrlCache[type];
    if (!url) {
      const samples = synthesizeStudioFxSamples(type);
      const blob = encodeMonoPcmWav(samples, SAMPLE_RATE);
      url = URL.createObjectURL(blob);
      wavUrlCache[type] = url;
    }
    el = new Audio(url);
    el.preload = 'auto';
    el.volume = 0.65;
    audioElementPool[type] = el;
    return el;
  } catch {
    return null;
  }
}

/**
 * Generates and caches a seamless 2.5s warm vinyl hiss + subtle dust pop WAV blob URL
 * in pure JS (zero Web Audio AudioContext required).
 */
export function getVinylCrackleWavUrl(): string | null {
  if (typeof window === 'undefined' || typeof URL === 'undefined' || !URL.createObjectURL) {
    return null;
  }
  if (vinylCrackleWavUrl) return vinylCrackleWavUrl;

  try {
    const length = Math.floor(SAMPLE_RATE * 2.5);
    const out = new Float32Array(length);
    // Deterministic PRNG for warm vinyl texture
    let seed = 0x51a7c3d1;
    const nextRand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 0xffffffff;
    };

    let lp = 0;
    let prev = 0;
    for (let i = 0; i < length; i++) {
      const white = nextRand() * 2 - 1;
      // Soft pink/bandpass-like shaping for warm vinyl noise
      lp = lp * 0.86 + white * 0.14;
      const hp = lp - prev * 0.72;
      prev = lp;
      let sample = hp * 0.9;
      if (nextRand() < 0.00055) {
        sample += (nextRand() * 2 - 1) * 0.55;
      }
      // Short 15ms crossfade taper at loop boundaries to avoid clicks
      const fadeSamples = 330;
      let edge = 1;
      if (i < fadeSamples) edge = i / fadeSamples;
      else if (i > length - fadeSamples) edge = (length - i) / fadeSamples;
      out[i] = Math.max(-1, Math.min(1, sample * edge));
    }

    const blob = encodeMonoPcmWav(out, SAMPLE_RATE);
    vinylCrackleWavUrl = URL.createObjectURL(blob);
    return vinylCrackleWavUrl;
  } catch {
    return null;
  }
}

export function playStudioFx(type: StudioFxType, enabled: boolean): void {
  if (!enabled || typeof window === 'undefined') return;
  const nowMs = Date.now();
  if (nowMs - lastPlayedAt[type] < FX_COOLDOWN_MS[type]) {
    return;
  }
  const el = getOrCreateFxAudioElement(type);
  if (!el) return;

  lastPlayedAt[type] = nowMs;
  try {
    el.pause();
    el.currentTime = 0;
    const promise = el.play();
    if (promise && typeof promise.catch === 'function') {
      promise.catch(() => {
        // Ignore autoplay restriction errors before first user interaction
      });
    }
  } catch {
    // Non-fatal
  }
}
