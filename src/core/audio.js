export function createAudio() {
  let ctx = null;
  let muted = false;
  function ens() {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
  }
  function beep(f, d, type = 'sine', v = 0.04) {
    if (muted) return;
    ens();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.value = f;
    g.gain.value = v;
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + d);
    o.connect(g);
    g.connect(ctx.destination);
    o.start();
    o.stop(ctx.currentTime + d + 0.02);
  }
  return {
    unlock: ens,
    mute(m) {
      muted = m;
    },
    isMuted: () => muted,
    click: () => beep(440, 0.05, 'square', 0.03),
    clue: () => {
      beep(660, 0.06);
      setTimeout(() => beep(880, 0.08), 60);
    },
    stress: () => beep(120, 0.2, 'sawtooth', 0.025),
    win: () => {
      beep(523, 0.1);
      setTimeout(() => beep(784, 0.15), 100);
    },
    lose: () => beep(90, 0.35, 'triangle', 0.05),
  };
}
