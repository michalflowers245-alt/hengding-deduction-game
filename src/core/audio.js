export function createAudio(onUnavailable = () => {}) {
  let ctx = null;
  let muted = false;
  let notified = false;

  function disableAudio() {
    muted = true;
    if (!notified) {
      notified = true;
      try {
        onUnavailable();
      } catch {
        // Audio must never prevent the game from continuing.
      }
    }
  }

  function ens() {
    if (muted) return false;
    if (!ctx) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) {
        disableAudio();
        return false;
      }
      try {
        ctx = new AudioContextClass();
      } catch {
        disableAudio();
        return false;
      }
    }
    if (ctx.state === 'suspended') {
      try {
        const resumed = ctx.resume();
        if (resumed && typeof resumed.catch === 'function') {
          resumed.catch(disableAudio);
        }
      } catch {
        disableAudio();
      }
    }
    return !muted;
  }

  function beep(f, d, type = 'sine', v = 0.04) {
    if (muted || !ens() || !ctx) return;
    try {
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
    } catch {
      disableAudio();
    }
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
