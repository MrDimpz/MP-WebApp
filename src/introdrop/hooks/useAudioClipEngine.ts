import { useCallback, useEffect, useRef, useState } from 'react';
import type { VinylShieldMode } from '../types/quiz';
import { getSharedIntroDropAudioContext } from '../utils/soundFx';

export interface AudioClipState {
  isPlaying: boolean;
  isLoading: boolean;
  activeTrackId: string | null;
  elapsed: number;
  clipDuration: number;
  progress: number;
  error: string | null;
  /** Increments every time a clip naturally reaches its duration limit or audio end */
  clipEndedCount: number;
  lastEndedTrackId: string | null;
}

export interface PlayClipOptions {
  url: string;
  trackId: string;
  startOffset?: number;
  duration?: number;
  vinylShield?: VinylShieldMode;
  onEnded?: () => void;
  onResolveFreshUrl?: () => Promise<string | null>;
}

const FADE_OUT_SECONDS = 0.3;

interface VinylShieldProfile {
  mode: VinylShieldMode;
  baseRate: number;
  wobbleDepth: number;
  wobbleHz: number;
  phaseOffset: number;
}

function buildVinylShieldProfile(mode: VinylShieldMode, trackId: string): VinylShieldProfile {
  if (mode === 'off') {
    return { mode: 'off', baseRate: 1, wobbleDepth: 0, wobbleHz: 0, phaseOffset: 0 };
  }
  let hash = 0;
  for (let i = 0; i < trackId.length; i++) {
    hash = (hash * 31 + trackId.charCodeAt(i)) >>> 0;
  }
  const direction = hash % 2 === 0 ? 1 : -1;
  const phaseOffset = ((hash % 360) * Math.PI) / 180;
  if (mode === 'pitch') {
    // Strong turntable shift (~±9.5%) + gentle wow/flutter (±2.8%) — breaks Shazam & neural matchers
    return {
      mode: 'pitch',
      baseRate: direction > 0 ? 1.095 : 0.912,
      wobbleDepth: 0.028,
      wobbleHz: 0.44,
      phaseOffset,
    };
  }
  // Balanced Vinyl Drift (~±6%) + smooth wow/flutter (±2.2%) — warm vinyl feel for humans
  return {
    mode: 'drift',
    baseRate: direction > 0 ? 1.06 : 0.945,
    wobbleDepth: 0.022,
    wobbleHz: 0.38,
    phaseOffset,
  };
}

function setPreservesPitch(audio: HTMLAudioElement, preserve: boolean): void {
  const extended = audio as HTMLAudioElement & {
    preservesPitch?: boolean;
    mozPreservesPitch?: boolean;
    webkitPreservesPitch?: boolean;
  };
  try {
    if ('preservesPitch' in extended) extended.preservesPitch = preserve;
    if ('mozPreservesPitch' in extended) extended.mozPreservesPitch = preserve;
    if ('webkitPreservesPitch' in extended) extended.webkitPreservesPitch = preserve;
  } catch {
    // ignore browser-specific restrictions
  }
}

export function useAudioClipEngine(masterVolume: number) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const intervalRef = useRef<number | null>(null);
  const endTimeoutRef = useRef<number | null>(null);
  const clipStartRef = useRef<number>(0);
  const clipDurationRef = useRef<number>(5);
  const volumeRef = useRef<number>(masterVolume);
  const activeTrackIdRef = useRef<string | null>(null);
  const currentUrlRef = useRef<string | null>(null);
  const onEndedRef = useRef<(() => void) | undefined>(undefined);
  const playNonceRef = useRef<number>(0);
  const isStoppingRef = useRef<boolean>(false);
  const clipFinishedRef = useRef<boolean>(false);
  const seekSettlingUntilRef = useRef<number>(0);
  const shieldProfileRef = useRef<VinylShieldProfile>({
    mode: 'off',
    baseRate: 1,
    wobbleDepth: 0,
    wobbleHz: 0,
    phaseOffset: 0,
  });
  const shieldStartedAtRef = useRef<number>(0);
  const lastShieldRateUpdateAtRef = useRef<number>(0);
  const lastAppliedRateRef = useRef<number>(1);
  const lastAppliedPreservesPitchRef = useRef<boolean>(true);
  const crackleCtxRef = useRef<AudioContext | null>(null);
  const crackleBufferRef = useRef<AudioBuffer | null>(null);
  const crackleSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const crackleFilterRef = useRef<BiquadFilterNode | null>(null);
  const crackleGainRef = useRef<GainNode | null>(null);
  const crackleStopTimerRef = useRef<number | null>(null);
  const crackleNonceRef = useRef<number>(0);

  const [state, setState] = useState<AudioClipState>({
    isPlaying: false,
    isLoading: false,
    activeTrackId: null,
    elapsed: 0,
    clipDuration: 5,
    progress: 0,
    error: null,
    clipEndedCount: 0,
    lastEndedTrackId: null,
  });

  useEffect(() => {
    volumeRef.current = Math.max(0, Math.min(1, masterVolume));
    const audio = audioRef.current;
    if (audio && !audio.paused && !isStoppingRef.current) {
      const elapsed = Math.max(0, audio.currentTime - clipStartRef.current);
      const remaining = clipDurationRef.current - elapsed;
      if (remaining > FADE_OUT_SECONDS) {
        audio.volume = volumeRef.current;
      }
    }
    const crackleGain = crackleGainRef.current;
    const crackleCtx = crackleCtxRef.current;
    if (crackleGain && crackleCtx && shieldProfileRef.current.mode !== 'off') {
      const target = volumeRef.current * (shieldProfileRef.current.mode === 'pitch' ? 0.048 : 0.034);
      crackleGain.gain.setTargetAtTime(target, crackleCtx.currentTime, 0.04);
    }
  }, [masterVolume]);

  const stopVinylCrackle = useCallback(() => {
    crackleNonceRef.current += 1;
    if (crackleStopTimerRef.current !== null) {
      window.clearTimeout(crackleStopTimerRef.current);
      crackleStopTimerRef.current = null;
    }
    const src = crackleSourceRef.current;
    const filter = crackleFilterRef.current;
    const gain = crackleGainRef.current;
    const ctx = crackleCtxRef.current;
    crackleSourceRef.current = null;
    crackleFilterRef.current = null;
    crackleGainRef.current = null;
    if (gain && ctx && ctx.state === 'running') {
      try {
        gain.gain.cancelScheduledValues(ctx.currentTime);
        gain.gain.setTargetAtTime(0, ctx.currentTime, 0.02);
      } catch {
        // ignore
      }
    }
    if (src || filter || gain) {
      crackleStopTimerRef.current = window.setTimeout(() => {
        crackleStopTimerRef.current = null;
        try {
          src?.stop();
        } catch {
          // ignore
        }
        try {
          src?.disconnect();
        } catch {
          // ignore
        }
        try {
          filter?.disconnect();
        } catch {
          // ignore
        }
        try {
          gain?.disconnect();
        } catch {
          // ignore
        }
      }, 80);
    }
  }, []);

  const startVinylCrackle = useCallback((mode: VinylShieldMode) => {
    stopVinylCrackle();
    if (mode === 'off' || typeof window === 'undefined') return;
    const nonce = crackleNonceRef.current;
    try {
      const ctx = getSharedIntroDropAudioContext();
      if (!ctx) return;
      if (crackleCtxRef.current !== ctx) {
        crackleCtxRef.current = ctx;
        crackleBufferRef.current = null;
      }

      const startGraph = () => {
        if (crackleNonceRef.current !== nonce || ctx.state !== 'running') return;
        // Generate & cache a single 2.5s warm vinyl hiss + subtle dust pop loop buffer per AudioContext
        if (!crackleBufferRef.current) {
          const sampleRate = ctx.sampleRate || 44100;
          const length = Math.floor(sampleRate * 2.5);
          const buffer = ctx.createBuffer(1, length, sampleRate);
          const data = buffer.getChannelData(0);
          let lastOut = 0;
          for (let i = 0; i < length; i++) {
            const white = Math.random() * 2 - 1;
            lastOut = (lastOut + 0.04 * white) / 1.04;
            let sample = lastOut * 1.4;
            if (Math.random() < 0.00055) {
              sample += (Math.random() * 2 - 1) * 0.65;
            }
            data[i] = Math.max(-1, Math.min(1, sample));
          }
          crackleBufferRef.current = buffer;
        }

        const source = ctx.createBufferSource();
        source.buffer = crackleBufferRef.current;
        source.loop = true;

        // Bandpass filter keeps crackle in the warm vinyl mid-high range without sounding harsh
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = 2400;
        filter.Q.value = 0.7;

        const gain = ctx.createGain();
        const targetGain = volumeRef.current * (mode === 'pitch' ? 0.048 : 0.034);
        gain.gain.setValueAtTime(0.0001, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(Math.max(0.0005, targetGain), ctx.currentTime + 0.12);

        source.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);
        source.start();

        crackleSourceRef.current = source;
        crackleFilterRef.current = filter;
        crackleGainRef.current = gain;
      };

      if (ctx.state === 'running') {
        startGraph();
      } else if (ctx.state === 'suspended') {
        ctx.resume().then(startGraph).catch(() => {});
      }
    } catch {
      // Non-fatal: pitch + wow/flutter shield still works via HTMLAudioElement
    }
  }, [stopVinylCrackle]);

  const resetAudioShieldIfNeeded = useCallback((audio: HTMLAudioElement) => {
    if (!lastAppliedPreservesPitchRef.current) {
      setPreservesPitch(audio, true);
      lastAppliedPreservesPitchRef.current = true;
    }
    if (Math.abs(lastAppliedRateRef.current - 1) > 0.001 || Math.abs(audio.playbackRate - 1) > 0.001) {
      audio.playbackRate = 1;
      lastAppliedRateRef.current = 1;
    }
  }, []);

  const applyAudioShieldRate = useCallback((audio: HTMLAudioElement, forceInit = false) => {
    const profile = shieldProfileRef.current;
    if (profile.mode === 'off') {
      resetAudioShieldIfNeeded(audio);
      return;
    }
    const now = Date.now();
    // Never hammer HTMLAudioElement.playbackRate/preservesPitch at high frequency (causes OS audio driver stalls)
    if (!forceInit && now - lastShieldRateUpdateAtRef.current < 450) {
      return;
    }
    if (forceInit && lastAppliedPreservesPitchRef.current) {
      setPreservesPitch(audio, false);
      lastAppliedPreservesPitchRef.current = false;
    }
    const tSec = Math.max(0, (now - shieldStartedAtRef.current) / 1000);
    const lfo = Math.sin(2 * Math.PI * profile.wobbleHz * tSec + profile.phaseOffset);
    const nextRate = Math.max(0.84, Math.min(1.18, profile.baseRate + lfo * profile.wobbleDepth));
    if (forceInit || Math.abs(nextRate - lastAppliedRateRef.current) >= 0.004) {
      audio.playbackRate = nextRate;
      lastAppliedRateRef.current = nextRate;
      lastShieldRateUpdateAtRef.current = now;
    }
  }, [resetAudioShieldIfNeeded]);

  const cancelLoop = useCallback(() => {
    if (intervalRef.current !== null) {
      window.clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    if (endTimeoutRef.current !== null) {
      window.clearTimeout(endTimeoutRef.current);
      endTimeoutRef.current = null;
    }
  }, []);

  const getTargetDuration = useCallback((audio: HTMLAudioElement): number => {
    const start = clipStartRef.current;
    const maxAvailable =
      Number.isFinite(audio.duration) && audio.duration > 0
        ? Math.max(0.5, audio.duration - start)
        : 30;
    return Math.min(clipDurationRef.current, maxAvailable);
  }, []);

  const finishClip = useCallback(() => {
    if (clipFinishedRef.current) return;
    clipFinishedRef.current = true;
    cancelLoop();
    stopVinylCrackle();

    const audio = audioRef.current;
    const targetDur = audio ? getTargetDuration(audio) : clipDurationRef.current;
    if (audio) {
      audio.pause();
      audio.volume = volumeRef.current;
      resetAudioShieldIfNeeded(audio);
    }
    isStoppingRef.current = false;
    const endedTrackId = activeTrackIdRef.current;

    setState((prev) => ({
      ...prev,
      isPlaying: false,
      isLoading: false,
      elapsed: targetDur,
      clipDuration: targetDur,
      progress: 1,
      clipEndedCount: prev.clipEndedCount + 1,
      lastEndedTrackId: endedTrackId,
    }));
    onEndedRef.current?.();
  }, [cancelLoop, getTargetDuration, resetAudioShieldIfNeeded, stopVinylCrackle]);

  const finishClipRef = useRef(finishClip);
  finishClipRef.current = finishClip;

  const stop = useCallback(() => {
    playNonceRef.current += 1;
    clipFinishedRef.current = true;
    seekSettlingUntilRef.current = 0;
    cancelLoop();
    stopVinylCrackle();
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      audio.volume = volumeRef.current;
      resetAudioShieldIfNeeded(audio);
    }
    isStoppingRef.current = false;
    setState((prev) => ({
      ...prev,
      isPlaying: false,
      isLoading: false,
      elapsed: 0,
      progress: 0,
    }));
  }, [cancelLoop, resetAudioShieldIfNeeded, stopVinylCrackle]);

  const pause = useCallback(() => {
    cancelLoop();
    stopVinylCrackle();
    const audio = audioRef.current;
    if (audio && !audio.paused) {
      audio.pause();
    }
    setState((prev) => ({
      ...prev,
      isPlaying: false,
      isLoading: false,
    }));
  }, [cancelLoop, stopVinylCrackle]);

  const evaluatePlaybackTick = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) {
      cancelLoop();
      return false;
    }

    if (audio.ended) {
      finishClipRef.current();
      return false;
    }

    if (audio.paused) {
      cancelLoop();
      return false;
    }

    const start = clipStartRef.current;
    const targetDur = getTargetDuration(audio);
    const rawElapsed = Math.max(0, audio.currentTime - start);

    // Guard against browsers reporting the previous playback position briefly while seeking back to start on replay
    if (seekSettlingUntilRef.current > 0) {
      const now = Date.now();
      const looksLikeStalePreSeek =
        audio.seeking || (now < seekSettlingUntilRef.current && rawElapsed > Math.max(0.45, targetDur * 0.75));
      if (looksLikeStalePreSeek) {
        return true;
      }
      seekSettlingUntilRef.current = 0;
    }

    const elapsed = rawElapsed;
    const remaining = targetDur - elapsed;

    // Gently modulate Vinyl Shield pitch/tempo wobble at a safe ~2Hz rate when active
    if (shieldProfileRef.current.mode !== 'off') {
      applyAudioShieldRate(audio, false);
    }

    if (remaining <= FADE_OUT_SECONDS && remaining > 0) {
      isStoppingRef.current = true;
      const fadeRatio = Math.max(0, Math.min(1, remaining / FADE_OUT_SECONDS));
      audio.volume = volumeRef.current * fadeRatio;
    } else if (remaining > FADE_OUT_SECONDS) {
      isStoppingRef.current = false;
      audio.volume = volumeRef.current;
    }

    if (elapsed >= targetDur - 0.03) {
      finishClipRef.current();
      return false;
    }

    const roundedElapsed = Math.round(elapsed * 10) / 10;
    const roundedProgress = Math.round(Math.max(0, Math.min(1, elapsed / targetDur)) * 100) / 100;

    setState((prev) => {
      if (
        prev.isPlaying &&
        !prev.isLoading &&
        prev.elapsed === roundedElapsed &&
        prev.clipDuration === targetDur &&
        prev.progress === roundedProgress
      ) {
        return prev;
      }
      return {
        ...prev,
        isPlaying: true,
        isLoading: false,
        elapsed: roundedElapsed,
        clipDuration: targetDur,
        progress: roundedProgress,
      };
    });
    return true;
  }, [applyAudioShieldRate, cancelLoop, getTargetDuration]);

  const scheduleClipEndTimeout = useCallback(() => {
    if (endTimeoutRef.current !== null) {
      window.clearTimeout(endTimeoutRef.current);
      endTimeoutRef.current = null;
    }
    const audio = audioRef.current;
    if (!audio || audio.paused || clipFinishedRef.current) return;
    const targetDur = getTargetDuration(audio);
    const elapsed = Math.max(0, audio.currentTime - clipStartRef.current);
    const rate = Math.max(0.5, audio.playbackRate || 1);
    const remainingMs = Math.max(40, Math.round(((targetDur - elapsed) / rate) * 1000) + 25);
    endTimeoutRef.current = window.setTimeout(() => {
      endTimeoutRef.current = null;
      evaluatePlaybackTick();
    }, remainingMs);
  }, [evaluatePlaybackTick, getTargetDuration]);

  const startMonitorLoop = useCallback(() => {
    cancelLoop();
    evaluatePlaybackTick();
    scheduleClipEndTimeout();
    // Single clean ~8Hz monitor loop replaces 60-144 FPS rAF storm while staying responsive behind OBS/TikTok LIVE Studio
    intervalRef.current = window.setInterval(() => {
      evaluatePlaybackTick();
    }, 120);
  }, [cancelLoop, evaluatePlaybackTick, scheduleClipEndTimeout]);

  const ensureAudioElement = useCallback(() => {
    if (!audioRef.current) {
      const el = new Audio();
      el.preload = 'auto';
      el.setAttribute('playsinline', 'true');
      el.setAttribute('webkit-playsinline', 'true');
      el.addEventListener('ended', () => {
        finishClipRef.current();
      });
      audioRef.current = el;
    }
    return audioRef.current;
  }, []);

  const setClipDuration = useCallback(
    (nextDuration: number) => {
      const clampedDuration = Math.max(0.5, Math.min(30, nextDuration));
      clipDurationRef.current = clampedDuration;
      const audio = audioRef.current;

      if (!audio || audio.paused || clipFinishedRef.current) {
        setState((prev) => ({
          ...prev,
          clipDuration: clampedDuration,
        }));
        return;
      }

      const targetDur = getTargetDuration(audio);
      const elapsed = Math.max(0, audio.currentTime - clipStartRef.current);
      if (elapsed >= targetDur) {
        finishClipRef.current();
        return;
      }

      setState((prev) => ({
        ...prev,
        clipDuration: targetDur,
        progress: Math.round(Math.max(0, Math.min(1, elapsed / targetDur)) * 100) / 100,
      }));
      scheduleClipEndTimeout();
    },
    [getTargetDuration, scheduleClipEndTimeout]
  );

  const playClip = useCallback(
    async ({
      url,
      trackId,
      startOffset = 0,
      duration = 5,
      vinylShield = 'off',
      onEnded,
      onResolveFreshUrl,
    }: PlayClipOptions) => {
      if (!url) {
        setState((prev) => ({
          ...prev,
          isPlaying: false,
          isLoading: false,
          error: 'No preview audio available for this track.',
        }));
        return;
      }

      const nonce = ++playNonceRef.current;
      cancelLoop();
      stopVinylCrackle();
      const audio = ensureAudioElement();
      isStoppingRef.current = false;
      clipFinishedRef.current = false;

      const clampedStart = Math.max(0, Math.min(27, startOffset));
      const clampedDuration = Math.max(0.5, Math.min(30, duration));

      clipStartRef.current = clampedStart;
      clipDurationRef.current = clampedDuration;
      activeTrackIdRef.current = trackId;
      onEndedRef.current = onEnded;
      shieldProfileRef.current = buildVinylShieldProfile(vinylShield, trackId);
      shieldStartedAtRef.current = Date.now();

      setState((prev) => ({
        ...prev,
        isPlaying: false,
        isLoading: true,
        activeTrackId: trackId,
        elapsed: 0,
        clipDuration: clampedDuration,
        progress: 0,
        error: null,
      }));

      const toProxyUrl = (rawUrl: string): string | null => {
        if (!/^https?:\/\//i.test(rawUrl)) return null;
        return `/api/introdrop/audio-proxy?url=${encodeURIComponent(rawUrl)}`;
      };

      const attemptSourcePlayback = async (sourceUrl: string): Promise<void> => {
        if (playNonceRef.current !== nonce) return;
        audio.pause();
        audio.volume = volumeRef.current;

        const isNewSource = currentUrlRef.current !== sourceUrl;
        if (isNewSource) {
          currentUrlRef.current = sourceUrl;
          audio.src = sourceUrl;
        }

        // Pre-seek only when metadata is already loaded; otherwise play immediately inside the
        // user tap gesture (mobile Safari refuses to fire loadedmetadata until play() is called)
        if (audio.readyState >= 1) {
          const safeOffset =
            Number.isFinite(audio.duration) && audio.duration > 1
              ? Math.min(clampedStart, Math.max(0, audio.duration - 0.8))
              : clampedStart;
          clipStartRef.current = safeOffset;
          seekSettlingUntilRef.current = Date.now() + 300;
          try {
            audio.currentTime = safeOffset;
          } catch {
            // ignore
          }
        }

        const playPromise = audio.play();
        if (playPromise !== undefined) {
          await new Promise<void>((resolve, reject) => {
            let settled = false;
            const timeoutId = window.setTimeout(() => {
              if (settled) return;
              settled = true;
              cleanup();
              reject(new Error('Audio clip timed out while loading.'));
            }, 12000);

            const onError = () => {
              if (settled) return;
              settled = true;
              window.clearTimeout(timeoutId);
              cleanup();
              reject(new Error('Audio clip failed to load from iTunes CDN.'));
            };

            const cleanup = () => {
              audio.removeEventListener('error', onError);
            };

            audio.addEventListener('error', onError, { once: true });

            playPromise
              .then(() => {
                if (settled) return;
                settled = true;
                window.clearTimeout(timeoutId);
                cleanup();
                resolve();
              })
              .catch((err) => {
                if (settled) return;
                settled = true;
                window.clearTimeout(timeoutId);
                cleanup();
                reject(err);
              });
          });
        }

        if (playNonceRef.current !== nonce) {
          audio.pause();
          return;
        }

        const safeOffset =
          Number.isFinite(audio.duration) && audio.duration > 1
            ? Math.min(clampedStart, Math.max(0, audio.duration - 0.8))
            : clampedStart;
        clipStartRef.current = safeOffset;

        if (Math.abs(audio.currentTime - safeOffset) > 0.35) {
          seekSettlingUntilRef.current = Date.now() + 350;
          try {
            audio.currentTime = safeOffset;
          } catch {
            // ignore
          }
        }

        audio.volume = volumeRef.current;
        applyAudioShieldRate(audio, true);
        if (shieldProfileRef.current.mode !== 'off') {
          startVinylCrackle(shieldProfileRef.current.mode);
        }
        clipFinishedRef.current = false;
        startMonitorLoop();
      };

      try {
        try {
          await attemptSourcePlayback(url);
          return;
        } catch (firstErr) {
          if (playNonceRef.current !== nonce) return;
          if (
            firstErr instanceof Error &&
            (firstErr.name === 'AbortError' || firstErr.name === 'NotAllowedError')
          ) {
            throw firstErr;
          }

          // Retry via same-origin server audio proxy (bypasses CDN/mobile referrer/network blocks)
          const proxiedUrl = toProxyUrl(url);
          if (proxiedUrl) {
            try {
              await attemptSourcePlayback(proxiedUrl);
              return;
            } catch (proxyErr) {
              if (playNonceRef.current !== nonce) return;
              if (
                proxyErr instanceof Error &&
                (proxyErr.name === 'AbortError' || proxyErr.name === 'NotAllowedError')
              ) {
                throw proxyErr;
              }
            }
          }

          // Final recovery: refresh a fresh preview URL from iTunes if the stored preview URL expired
          if (onResolveFreshUrl) {
            const freshUrl = await onResolveFreshUrl();
            if (playNonceRef.current !== nonce) return;
            if (freshUrl && freshUrl !== url) {
              const freshProxy = toProxyUrl(freshUrl) ?? freshUrl;
              await attemptSourcePlayback(freshProxy);
              return;
            }
          }

          throw firstErr;
        }
      } catch (err) {
        if (playNonceRef.current !== nonce) return;
        if (err instanceof Error && err.name === 'AbortError') return;
        currentUrlRef.current = null;
        const msg =
          err instanceof Error && err.name === 'NotAllowedError'
            ? 'Browser blocked playback. Tap Play again to start audio.'
            : err instanceof Error
              ? err.message
              : 'Unable to play this audio clip.';
        setState((prev) => ({
          ...prev,
          isPlaying: false,
          isLoading: false,
          error: msg,
        }));
      }
    },
    [applyAudioShieldRate, cancelLoop, ensureAudioElement, startMonitorLoop, startVinylCrackle, stopVinylCrackle]
  );

  const resume = useCallback(async () => {
    const audio = audioRef.current;
    if (!audio || !currentUrlRef.current) return;
    const elapsed = Math.max(0, audio.currentTime - clipStartRef.current);
    if (elapsed >= clipDurationRef.current - 0.1 || audio.ended) {
      await playClip({
        url: currentUrlRef.current,
        trackId: activeTrackIdRef.current ?? '',
        startOffset: clipStartRef.current,
        duration: clipDurationRef.current,
        vinylShield: shieldProfileRef.current.mode,
        onEnded: onEndedRef.current,
      });
      return;
    }
    try {
      clipFinishedRef.current = false;
      audio.volume = volumeRef.current;
      applyAudioShieldRate(audio, true);
      if (shieldProfileRef.current.mode !== 'off') {
        startVinylCrackle(shieldProfileRef.current.mode);
      }
      await audio.play();
      startMonitorLoop();
    } catch {
      setState((prev) => ({
        ...prev,
        isPlaying: false,
        error: 'Click Play to resume audio.',
      }));
    }
  }, [applyAudioShieldRate, playClip, startMonitorLoop, startVinylCrackle]);

  useEffect(() => {
    return () => {
      cancelLoop();
      stopVinylCrackle();
      crackleCtxRef.current = null;
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.src = '';
        audioRef.current = null;
      }
    };
  }, [cancelLoop, stopVinylCrackle]);

  return {
    state,
    playClip,
    pause,
    resume,
    stop,
    setClipDuration,
  };
}
