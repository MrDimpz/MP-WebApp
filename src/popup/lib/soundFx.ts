let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtor) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new AudioCtor();
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

export function playPopupSound(isCombo: boolean) {
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = isCombo ? 'triangle' : 'sine';
  osc.frequency.setValueAtTime(isCombo ? 320 : 240, now);
  osc.frequency.exponentialRampToValueAtTime(isCombo ? 680 : 460, now + 0.08);
  osc.frequency.exponentialRampToValueAtTime(isCombo ? 540 : 320, now + 0.16);

  gain.gain.setValueAtTime(0.001, now);
  gain.gain.linearRampToValueAtTime(isCombo ? 0.11 : 0.07, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + (isCombo ? 0.22 : 0.14));

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + (isCombo ? 0.24 : 0.16));
}
