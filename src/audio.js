// Tiny synthesized sound effects (no asset files needed).
export class Sfx {
  constructor() { this.ctx = null; this.muted = localStorage.getItem('muted') === '1'; this.lastShot = 0; }
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
    const len = this.ctx.sampleRate * 0.5;
    this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const ch = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;
  }
  toggle() { this.muted = !this.muted; localStorage.setItem('muted', this.muted ? '1' : '0'); return this.muted; }
  _ok() { return this.ctx && !this.muted; }
  _noise(dur, freq, gain, type = 'lowpass') {
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource(); src.buffer = this.noise;
    const f = this.ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq;
    const g = this.ctx.createGain(); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f); f.connect(g); g.connect(this.master);
    src.start(t); src.stop(t + dur);
  }
  _tone(f0, f1, dur, gain, type = 'square') {
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = this.ctx.createGain(); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + dur);
  }
  shot() {
    if (!this._ok()) return;
    const now = this.ctx.currentTime;
    if (now - this.lastShot < 0.07) return;
    this.lastShot = now;
    this._noise(0.05, 2500, 0.12, 'highpass');
  }
  hit() { if (this._ok()) this._noise(0.08, 900, 0.15); }
  boom() { if (this._ok()) { this._noise(0.5, 400, 0.6); this._tone(120, 40, 0.4, 0.3, 'sine'); } }
  gain() { if (this._ok()) this._tone(500, 1100, 0.15, 0.12, 'triangle'); }
  loss() { if (this._ok()) this._tone(300, 120, 0.2, 0.15, 'sawtooth'); }
  // talking drum (atumpan) style: pitch-bending drum hits when a boss appears
  _drum(f0, f1, dur, gain) {
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur * 0.8);
    const g = this.ctx.createGain(); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + dur);
    this._noise(0.04, 1800, gain * 0.35);
  }
  drums() {
    if (!this._ok()) return;
    // two drums (high / low) "speaking" a short phrase
    const phrase = [[180, 140, 0], [180, 140, 150], [120, 95, 300], [200, 120, 520], [120, 90, 670], [120, 90, 820]];
    phrase.forEach(([a, b, ms]) => setTimeout(() => this._ok() && this._drum(a, b, 0.32, 0.5), ms));
  }
  // short highlife-style victory tune: bright guitar-like picking over a bass line
  win() {
    if (!this._ok()) return;
    const pick = (f, ms, d = 0.22) => setTimeout(() => this._ok() && this._tone(f, f * 0.995, d, 0.09, 'triangle'), ms);
    const bass = (f, ms) => setTimeout(() => this._ok() && this._tone(f, f, 0.3, 0.12, 'sine'), ms);
    const melody = [784, 659, 784, 880, 784, 659, 587, 659, 784, 1046];
    melody.forEach((f, i) => pick(f, i * 110 + (i % 2) * 25));
    [196, 247, 262, 196].forEach((f, i) => bass(f, i * 280));
    [523, 659, 784].forEach((f) => pick(f, 1150, 0.6));
  }
  lose() { if (this._ok()) [400, 300, 200].forEach((f, i) => setTimeout(() => this._tone(f, f * 0.9, 0.3, 0.15, 'sawtooth'), i * 180)); }
}
