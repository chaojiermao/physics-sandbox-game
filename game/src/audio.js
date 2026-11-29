// Tumbleworks — synthesized sound effects with the Web Audio API.
// No audio files: every sound is built from oscillators and noise.

export function makeAudio() {
  let ctx = null;
  let enabled = true;

  function ensure() {
    if (!ctx) {
      try {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
      } catch {
        ctx = null;
      }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function tone(freq, dur, type, gain, slideTo) {
    const c = ensure();
    if (!c || !enabled) return;
    const t = c.currentTime;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(c.destination);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  function noise(dur, gain, cutoff) {
    const c = ensure();
    if (!c || !enabled) return;
    const t = c.currentTime;
    const len = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource();
    src.buffer = buf;
    const filter = c.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    const g = c.createGain();
    g.gain.value = gain;
    src.connect(filter).connect(g).connect(c.destination);
    src.start(t);
  }

  return {
    unlock() {
      ensure();
    },
    toggle() {
      enabled = !enabled;
      return enabled;
    },
    isEnabled() {
      return enabled;
    },
    thud(strength) {
      noise(0.12, Math.min(0.5, 0.1 + strength * 0.02), 320);
      tone(90, 0.12, 'sine', 0.25, 45);
    },
    pop() {
      tone(520, 0.09, 'sine', 0.22, 900);
    },
    boing() {
      tone(180, 0.22, 'sine', 0.2, 420);
    },
    boom() {
      noise(0.5, 0.6, 900);
      tone(70, 0.4, 'sine', 0.4, 30);
    },
    chime() {
      tone(660, 0.25, 'triangle', 0.22);
      setTimeout(() => tone(880, 0.3, 'triangle', 0.22), 110);
      setTimeout(() => tone(1320, 0.4, 'triangle', 0.18), 220);
    },
    click() {
      tone(1200, 0.03, 'square', 0.08);
    },
  };
}
