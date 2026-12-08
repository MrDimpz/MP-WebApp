/**
 * Synthesized Web Audio API Broadcast Sound Engine for Pointless Live.
 * Recreates the iconic descending Pointless column ticks, 100-point wrong-answer buzz,
 * golden 0-point Pointless fanfare, countdown ticks, and Jackpot victory sting.
 */
class PointlessSoundEngine {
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
   * Iconic Pointless Tower descending tick as the column drops from 100 -> target score.
   * Lower scores get slightly deeper resonance and heightened tension.
   */
  public playTowerTick(currentValue: number) {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const progress = (100 - Math.max(0, Math.min(100, currentValue))) / 100;
    const freq = 660 - progress * 240; // Smooth pitch glide downward

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = currentValue <= 15 ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(currentValue <= 15 ? 0.14 : 0.09, now + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.065);
  }

  /**
   * Clean television chime when a correct non-zero answer stops on the column.
   */
  public playScoreStop(score: number) {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Brighter chord for low scores (< 15), neutral warm ping for mid/high scores
    const notes = score <= 10 ? [523.25, 659.25, 783.99] : [440, 554.37];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const start = now + idx * 0.045;
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.16, start + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.42);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.45);
    });
  }

  /**
   * Classic Pointless wrong-answer low double buzz when the Red X slams and awards 100 points.
   */
  public playWrongAnswer() {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(620, now);
    filter.Q.setValueAtTime(2.2, now);

    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, now);
    master.gain.linearRampToValueAtTime(0.24, now + 0.015);
    master.gain.setValueAtTime(0.22, now + 0.46);
    master.gain.exponentialRampToValueAtTime(0.0001, now + 0.62);

    filter.connect(master);
    master.connect(ctx.destination);

    [108, 114.5, 216].forEach((freq) => {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.linearRampToValueAtTime(freq * 0.92, now + 0.58);
      osc.connect(filter);
      osc.start(now);
      osc.stop(now + 0.65);
    });
  }

  /**
   * Golden celebratory Pointless fanfare when the column drops all the way to ZERO!
   */
  public playPointlessFanfare() {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const arpeggio = [523.25, 659.25, 783.99, 1046.5, 1318.51];
    arpeggio.forEach((freq, i) => {
      const start = now + i * 0.07;
      const osc = ctx.createOscillator();
      const harmonic = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'triangle';
      harmonic.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      harmonic.frequency.setValueAtTime(freq * 2, start);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.2, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.72);

      osc.connect(gain);
      harmonic.connect(gain);
      gain.connect(ctx.destination);

      osc.start(start);
      harmonic.start(start);
      osc.stop(start + 0.76);
      harmonic.stop(start + 0.76);
    });
  }

  /**
   * Grand Jackpot victory chord fanfare!
   */
  public playJackpotWin() {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const chords = [
      { t: 0, notes: [523.25, 659.25, 783.99] },
      { t: 0.2, notes: [587.33, 739.99, 880.0] },
      { t: 0.42, notes: [659.25, 830.61, 987.77] },
      { t: 0.66, notes: [523.25, 783.99, 1046.5, 1318.51] },
    ];

    chords.forEach(({ t, notes }) => {
      notes.forEach((freq) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + t);
        gain.gain.setValueAtTime(0.0001, now + t);
        gain.gain.linearRampToValueAtTime(0.14, now + t + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + t + 0.85);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + t);
        osc.stop(now + t + 0.9);
      });
    });
  }

  public playCountdownTick(urgent = false) {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(urgent ? 940 : 620, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(urgent ? 0.11 : 0.06, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.07);
  }

  public playTileFlip() {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(760, now + 0.08);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.1, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.12);
  }
}

export const soundEngine = new PointlessSoundEngine();
