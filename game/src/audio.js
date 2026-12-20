// Tiny WebAudio engine: propeller hum tied to throttle, a chime for
// rings, a thud for scrapes. Starts on first user gesture; silent and
// harmless where audio is unavailable (headless screenshots included).

export function createAudio() {
  let ctx = null, osc = null, gain = null, filter = null;

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 420;
      gain = ctx.createGain();
      gain.gain.value = 0;
      osc.connect(filter).connect(gain).connect(ctx.destination);
      osc.start();
      return true;
    } catch {
      return false;
    }
  }

  function engine(throttle, speed, flying) {
    if (!ctx) return;
    const t = ctx.currentTime;
    osc.frequency.setTargetAtTime(52 + throttle * 88 + speed * 0.35, t, 0.08);
    filter.frequency.setTargetAtTime(300 + throttle * 700, t, 0.1);
    gain.gain.setTargetAtTime(flying ? 0.028 + throttle * 0.05 : 0, t, 0.12);
  }

  function blip(freq, seconds, type = 'sine', volume = 0.12) {
    if (!ensure()) return;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.setValueAtTime(volume, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + seconds);
    o.connect(g).connect(ctx.destination);
    o.start();
    o.stop(ctx.currentTime + seconds);
  }

  return {
    start: ensure,
    engine,
    ring: () => { blip(880, 0.22); setTimeout(() => blip(1318, 0.3), 90); },
    drop: () => blip(392, 0.35, 'triangle', 0.1),
    scrape: () => blip(90, 0.4, 'square', 0.14),
    fanfare: () => [523, 659, 784, 1046].forEach((n, i) => setTimeout(() => blip(n, 0.4), i * 130)),
  };
}
