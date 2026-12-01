/**
 * Synthesized Web Audio API TV Game Show Sound Engine
 * Zero external audio files required; supports mute toggle and safe browser unlocking.
 */
class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;

  private getContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public unlock() {
    this.getContext();
  }

  /**
   * Classic Family Feud bright bell ding when a survey answer flips open.
   */
  public playDing(step = 0) {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const pitchLift = Math.pow(1.045, Math.min(step, 8));
    const baseFreq = 987.77 * pitchLift; // B5 upward shimmer

    const partials = [
      { mult: 1, gain: 0.24, decay: 0.65, type: 'triangle' as OscillatorType },
      { mult: 1.5, gain: 0.14, decay: 0.45, type: 'sine' as OscillatorType },
      { mult: 2.0, gain: 0.11, decay: 0.35, type: 'sine' as OscillatorType },
      { mult: 3.0, gain: 0.05, decay: 0.2, type: 'sine' as OscillatorType },
    ];

    for (const p of partials) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = p.type;
      osc.frequency.setValueAtTime(baseFreq * p.mult, now);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(p.gain, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + p.decay);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + p.decay + 0.03);
    }
  }

  /**
   * Classic TV game show Red X strike buzzer.
   */
  public playBuzzer(strikes = 1) {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const duration = strikes >= 3 ? 0.72 : 0.52;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(720, now);
    filter.Q.setValueAtTime(2.5, now);

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.0001, now);
    masterGain.gain.linearRampToValueAtTime(0.26, now + 0.015);
    masterGain.gain.setValueAtTime(0.24, now + duration - 0.08);
    masterGain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    filter.connect(masterGain);
    masterGain.connect(ctx.destination);

    const freqs = [112, 121.5, 224];
    for (const f of freqs) {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, now);
      osc.connect(filter);
      osc.start(now);
      osc.stop(now + duration + 0.04);
    }
  }

  /**
   * Subtle double-buzz when a duplicate answer is guessed in the Final Round.
   */
  public playDuplicate() {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    [0, 0.11].forEach((offset) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(240, now + offset);

      gain.gain.setValueAtTime(0.0001, now + offset);
      gain.gain.linearRampToValueAtTime(0.09, now + offset + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.08);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.1);
    });
  }

  /**
   * Crisp studio countdown clock tick.
   */
  public playTick(urgent = false) {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(urgent ? 1180 : 760, now);
    osc.frequency.exponentialRampToValueAtTime(urgent ? 520 : 340, now + 0.045);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(urgent ? 0.14 : 0.06, now + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  /**
   * Subtle card flip swoosh/pop for unguessed 0-point reveals.
   */
  public playRevealSoft() {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.11);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.09, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  /**
   * Warm broadcast chord when starting a new round.
   */
  public playRoundStart() {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5]; // C5 E5 G5 C6
    notes.forEach((freq, i) => {
      const start = now + i * 0.075;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.14, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.42);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.45);
    });
  }

  /**
   * Dramatic studio fanfare for Final Round transition & Final Scoreboard victory.
   */
  public playVictoryFanfare() {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const sequence = [
      { freq: 523.25, t: 0.0, dur: 0.18 },   // C5
      { freq: 659.25, t: 0.13, dur: 0.18 },  // E5
      { freq: 783.99, t: 0.26, dur: 0.18 },  // G5
      { freq: 1046.5, t: 0.42, dur: 0.55 },  // C6
      { freq: 783.99, t: 0.62, dur: 0.2 },   // G5
      { freq: 1046.5, t: 0.78, dur: 0.95 },  // C6
    ];

    const chord = [523.25, 659.25, 783.99, 1046.5];

    for (const note of sequence) {
      const start = now + note.t;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(note.freq, start);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.18, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + note.dur);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + note.dur + 0.05);
    }

    // Warm shimmer pad on the final hit
    for (const freq of chord) {
      const start = now + 0.78;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq * 0.5, start);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.07, start + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 1.25);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 1.3);
    }
  }
}

export const soundEngine = new SoundEngine();
