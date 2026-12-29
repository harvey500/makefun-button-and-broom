// Synthesised rink sound: stone rumble, the clack of a takeout, broom
// swish and a soft chime when an end is scored. No audio files.

export class RinkAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.rumbleGain = null;
  }

  ensure() {
    if (this.ctx || this.muted) return;
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      const len = this.ctx.sampleRate * 2;
      const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      this.noise = buffer;
      const src = this.ctx.createBufferSource();
      src.buffer = buffer; src.loop = true;
      const filter = this.ctx.createBiquadFilter();
      filter.type = "lowpass"; filter.frequency.value = 240;
      this.rumbleGain = this.ctx.createGain();
      this.rumbleGain.gain.value = 0;
      src.connect(filter).connect(this.rumbleGain).connect(this.ctx.destination);
      src.start();
    } catch { this.ctx = null; }
  }

  setRumble(speed) {
    if (!this.ctx || !this.rumbleGain) return;
    const target = this.muted ? 0 : Math.min(0.16, speed * 0.022);
    this.rumbleGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.08);
  }

  burst(freq, dur, gain, type = "bandpass") {
    if (!this.ctx || this.muted) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise;
    const filter = this.ctx.createBiquadFilter();
    filter.type = type; filter.frequency.value = freq;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, this.ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + dur);
    src.connect(filter).connect(g).connect(this.ctx.destination);
    src.start(); src.stop(this.ctx.currentTime + dur);
  }

  clack(force) { this.burst(1900, 0.09, Math.min(0.5, 0.12 + force * 0.16)); }
  swish() { this.burst(900, 0.16, 0.05); }
  release() { this.burst(420, 0.22, 0.10, "lowpass"); }

  chime(up) {
    if (!this.ctx || this.muted) return;
    const notes = up ? [523.25, 659.25, 783.99] : [392, 329.63, 261.63];
    notes.forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "sine"; osc.frequency.value = freq;
      const t = this.ctx.currentTime + i * 0.13;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.12, t + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
      osc.connect(g).connect(this.ctx.destination);
      osc.start(t); osc.stop(t + 0.55);
    });
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.muted) this.setRumble(0);
    return this.muted;
  }
}
