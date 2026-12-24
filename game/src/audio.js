// Sound, synthesised: gulls and surf near the coast, wind over
// the hills, a puttering scooter, chimes for discovery and jobs.
// Nothing loads; the first key press wakes the AudioContext.

export class ReachAudio {
  constructor() {
    this.ctx = null;
    this.engine = null;
    this.engineGain = null;
  }

  wake() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
    this.engine = this.ctx.createOscillator();
    this.engine.type = 'sawtooth';
    this.engine.frequency.value = 52;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0;
    this.engine.connect(filter).connect(this.engineGain).connect(this.master);
    this.engine.start();
  }

  setEngine(mode, speed) {
    if (!this.ctx) return;
    const on = mode === 'scooter' || mode === 'boat';
    const t = this.ctx.currentTime;
    this.engineGain.gain.setTargetAtTime(on ? 0.035 + speed / 9000 : 0, t, 0.12);
    this.engine.frequency.setTargetAtTime((mode === 'boat' ? 38 : 54) + speed * 0.24, t, 0.1);
  }

  tone(freq, dur = 0.18, type = 'sine', gain = 0.16, when = 0) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + when;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g).connect(this.master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  chime() { this.tone(880, 0.3, 'sine', 0.14); this.tone(1318, 0.42, 'sine', 0.11, 0.09); }
  coin() { this.tone(1568, 0.12, 'triangle', 0.13); this.tone(2093, 0.2, 'triangle', 0.1, 0.06); }
  fanfare() { [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.34, 'triangle', 0.15, i * 0.11)); }
  splash() { this.tone(220, 0.22, 'sine', 0.08); }
  bell() { this.tone(659, 0.7, 'sine', 0.12); this.tone(988, 0.5, 'sine', 0.06, 0.02); }
}
