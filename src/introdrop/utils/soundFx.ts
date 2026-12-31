let sharedAudioCtx: AudioContext | null = null;

const FX_COOLDOWN_MS: Record<'correct' | 'wrong' | 'reveal' | 'tick', number> = {
  correct: 90,
  wrong: 120,
  reveal: 120,
  tick: 80,
};

const lastPlayedAt: Record<'correct' | 'wrong' | 'reveal' | 'tick', number> = {
  correct: 0,
  wrong: 0,
  reveal: 0,
  tick: 0,
};

export function getSharedIntroDropAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    try {
      sharedAudioCtx = new AudioCtx();
    } catch {
      return null;
    }
  }
  return sharedAudioCtx;
}

function wireAutoDisconnect(osc: OscillatorNode, gain: GainNode): void {
  osc.onended = () => {
    try {
      osc.disconnect();
    } catch {
      // ignore
    }
    try {
      gain.disconnect();
    } catch {
      // ignore
    }
  };
}

function scheduleStudioFx(
  ctx: AudioContext,
  type: 'correct' | 'wrong' | 'reveal' | 'tick'
): void {
  if (ctx.state !== 'running') return;
  const now = ctx.currentTime;

  try {
    if (type === 'correct') {
      const notes = [523.25, 659.25, 783.99];
      notes.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + i * 0.065);
        gain.gain.setValueAtTime(0.0001, now + i * 0.065);
        gain.gain.exponentialRampToValueAtTime(0.11, now + i * 0.065 + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.065 + 0.28);
        osc.connect(gain);
        gain.connect(ctx.destination);
        wireAutoDisconnect(osc, gain);
        osc.start(now + i * 0.065);
        osc.stop(now + i * 0.065 + 0.3);
      });
    } else if (type === 'wrong') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(195, now);
      osc.frequency.exponentialRampToValueAtTime(135, now + 0.22);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.07, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
      osc.connect(gain);
      gain.connect(ctx.destination);
      wireAutoDisconnect(osc, gain);
      osc.start(now);
      osc.stop(now + 0.26);
    } else if (type === 'reveal') {
      const notes = [440, 554.37];
      notes.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + i * 0.08);
        gain.gain.setValueAtTime(0.0001, now + i * 0.08);
        gain.gain.exponentialRampToValueAtTime(0.08, now + i * 0.08 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.08 + 0.24);
        osc.connect(gain);
        gain.connect(ctx.destination);
        wireAutoDisconnect(osc, gain);
        osc.start(now + i * 0.08);
        osc.stop(now + i * 0.08 + 0.26);
      });
    } else if (type === 'tick') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.045, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.07);
      osc.connect(gain);
      gain.connect(ctx.destination);
      wireAutoDisconnect(osc, gain);
      osc.start(now);
      osc.stop(now + 0.08);
    }
  } catch {
    // AudioContext errors are non-fatal
  }
}

export function playStudioFx(
  type: 'correct' | 'wrong' | 'reveal' | 'tick',
  enabled: boolean
): void {
  if (!enabled) return;
  const nowMs = Date.now();
  if (nowMs - lastPlayedAt[type] < FX_COOLDOWN_MS[type]) {
    return;
  }
  const ctx = getSharedIntroDropAudioContext();
  if (!ctx) return;

  if (ctx.state === 'running') {
    lastPlayedAt[type] = nowMs;
    scheduleStudioFx(ctx, type);
    return;
  }

  if (ctx.state === 'suspended') {
    // Drop stale countdown ticks while waking up the audio graph; schedule important cues once running
    lastPlayedAt[type] = nowMs;
    ctx
      .resume()
      .then(() => {
        if (type !== 'tick' && ctx.state === 'running') {
          scheduleStudioFx(ctx, type);
        }
      })
      .catch(() => {});
  }
}

