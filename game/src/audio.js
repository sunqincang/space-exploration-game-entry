// Synthesised sound: no audio files, no network — a few WebAudio oscillator
// blips for survey, mining, hits, flares, sales and the win fanfare.
export function createAudio() {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (!ctx) {
      try {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
      } catch {
        ctx = null;
      }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  function tone(freq, dur, type = 'sine', gain = 0.08, when = 0, slideTo = 0) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    const t0 = ac.currentTime + when;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  return {
    unlock() { ensure(); },
    get muted() { return muted; },
    toggleMute() { muted = !muted; return muted; },
    survey() { tone(660, 0.12, 'sine', 0.09); tone(990, 0.18, 'sine', 0.08, 0.1); },
    mine() { tone(220, 0.1, 'square', 0.05); tone(330, 0.1, 'square', 0.05, 0.08); },
    hit() { tone(140, 0.25, 'sawtooth', 0.1, 0, 60); },
    flare() { tone(880, 0.4, 'sine', 0.07, 0, 440); },
    sell() { tone(523, 0.1, 'sine', 0.08); tone(784, 0.16, 'sine', 0.08, 0.09); },
    win() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.28, 'sine', 0.09, i * 0.14)); },
    lose() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.3, 'triangle', 0.08, i * 0.16)); },
  };
}
