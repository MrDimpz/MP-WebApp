import { useCallback, useEffect, useRef, useState } from 'react';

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
  onEnded?: () => void;
  onResolveFreshUrl?: () => Promise<string | null>;
}

const FADE_OUT_SECONDS = 0.3;

export function useAudioClipEngine(masterVolume: number) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const intervalRef = useRef<number | null>(null);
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
  }, [masterVolume]);

  const cancelLoop = useCallback(() => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (intervalRef.current !== null) {
      window.clearInterval(intervalRef.current);
      intervalRef.current = null;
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

    const audio = audioRef.current;
    const targetDur = audio ? getTargetDuration(audio) : clipDurationRef.current;
    if (audio) {
      audio.pause();
      audio.volume = volumeRef.current;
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
  }, [cancelLoop, getTargetDuration]);

  const finishClipRef = useRef(finishClip);
  finishClipRef.current = finishClip;

  const stop = useCallback(() => {
    playNonceRef.current += 1;
    clipFinishedRef.current = true;
    seekSettlingUntilRef.current = 0;
    cancelLoop();
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      audio.volume = volumeRef.current;
    }
    isStoppingRef.current = false;
    setState((prev) => ({
      ...prev,
      isPlaying: false,
      isLoading: false,
      elapsed: 0,
      progress: 0,
    }));
  }, [cancelLoop]);

  const pause = useCallback(() => {
    cancelLoop();
    const audio = audioRef.current;
    if (audio && !audio.paused) {
      audio.pause();
    }
    setState((prev) => ({
      ...prev,
      isPlaying: false,
      isLoading: false,
    }));
  }, [cancelLoop]);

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

    if (remaining <= FADE_OUT_SECONDS && remaining > 0) {
      isStoppingRef.current = true;
      const fadeRatio = Math.max(0, Math.min(1, remaining / FADE_OUT_SECONDS));
      audio.volume = volumeRef.current * fadeRatio;
    } else if (remaining > FADE_OUT_SECONDS) {
      isStoppingRef.current = false;
      audio.volume = volumeRef.current;
    }

    if (elapsed >= targetDur) {
      finishClipRef.current();
      return false;
    }

    setState((prev) => ({
      ...prev,
      isPlaying: true,
      isLoading: false,
      elapsed,
      clipDuration: targetDur,
      progress: Math.max(0, Math.min(1, elapsed / targetDur)),
    }));
    return true;
  }, [cancelLoop, getTargetDuration]);

  const startMonitorLoop = useCallback(() => {
    cancelLoop();
    const tick = () => {
      const shouldContinue = evaluatePlaybackTick();
      if (shouldContinue) {
        rafRef.current = window.requestAnimationFrame(tick);
      } else {
        rafRef.current = null;
      }
    };
    rafRef.current = window.requestAnimationFrame(tick);
    // Watchdog interval ensures clip limit & onEnded still fire even when tab is throttled behind OBS/TikTok LIVE Studio
    intervalRef.current = window.setInterval(() => {
      evaluatePlaybackTick();
    }, 100);
  }, [cancelLoop, evaluatePlaybackTick]);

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
        progress: Math.max(0, Math.min(1, elapsed / targetDur)),
      }));
    },
    [getTargetDuration]
  );

  const playClip = useCallback(
    async ({
      url,
      trackId,
      startOffset = 0,
      duration = 5,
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
      const audio = ensureAudioElement();
      isStoppingRef.current = false;
      clipFinishedRef.current = false;

      const clampedStart = Math.max(0, Math.min(27, startOffset));
      const clampedDuration = Math.max(0.5, Math.min(30, duration));

      clipStartRef.current = clampedStart;
      clipDurationRef.current = clampedDuration;
      activeTrackIdRef.current = trackId;
      onEndedRef.current = onEnded;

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
    [cancelLoop, ensureAudioElement, startMonitorLoop]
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
        onEnded: onEndedRef.current,
      });
      return;
    }
    try {
      clipFinishedRef.current = false;
      audio.volume = volumeRef.current;
      await audio.play();
      startMonitorLoop();
    } catch {
      setState((prev) => ({
        ...prev,
        isPlaying: false,
        error: 'Click Play to resume audio.',
      }));
    }
  }, [playClip, startMonitorLoop]);

  useEffect(() => {
    return () => {
      cancelLoop();
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.src = '';
        audioRef.current = null;
      }
    };
  }, [cancelLoop]);

  return {
    state,
    playClip,
    pause,
    resume,
    stop,
    setClipDuration,
  };
}
