import type { SoundCue } from './types';

class FlipGridAudio {
  private ctx: AudioContext | null = null;
  private muted = false;

  public setMuted(muted: boolean): void {
    this.muted = muted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private playTone(
    freq: number,
    startOffset: number,
    duration: number,
    type: OscillatorType,
    gainPeak: number
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + startOffset;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public play(cue: SoundCue): void {
    if (this.muted) return;
    switch (cue) {
      case 'flip':
        this.playTone(360, 0, 0.08, 'triangle', 0.07);
        this.playTone(480, 0.045, 0.09, 'triangle', 0.06);
        break;
      case 'match':
        this.playTone(523.25, 0, 0.16, 'sine', 0.11);
        this.playTone(659.25, 0.08, 0.2, 'sine', 0.11);
        this.playTone(783.99, 0.16, 0.28, 'sine', 0.1);
        break;
      case 'streak':
        this.playTone(587.33, 0, 0.14, 'sine', 0.11);
        this.playTone(739.99, 0.07, 0.16, 'sine', 0.11);
        this.playTone(880.0, 0.14, 0.18, 'sine', 0.11);
        this.playTone(1174.66, 0.21, 0.32, 'triangle', 0.1);
        break;
      case 'mismatch':
        this.playTone(260, 0, 0.12, 'sine', 0.06);
        this.playTone(215, 0.08, 0.16, 'sine', 0.05);
        break;
      case 'victory':
        this.playTone(523.25, 0, 0.18, 'triangle', 0.11);
        this.playTone(659.25, 0.1, 0.18, 'triangle', 0.11);
        this.playTone(783.99, 0.2, 0.22, 'triangle', 0.12);
        this.playTone(1046.5, 0.32, 0.45, 'triangle', 0.12);
        break;
    }
  }
}

export const flipGridAudio = new FlipGridAudio();
