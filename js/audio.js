export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.osc = null;
    this.gain = null;
    this.enabled = true;
  }

  unlock() {
    if (!this.enabled) return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx();
      this.osc = this.ctx.createOscillator();
      this.gain = this.ctx.createGain();
      this.osc.type = "sawtooth";
      this.osc.frequency.value = 55;
      this.gain.gain.value = 0.025;
      this.osc.connect(this.gain).connect(this.ctx.destination);
      this.osc.start();
    }
    if (this.ctx.state === "suspended") this.ctx.resume();
  }

  toggle() {
    this.enabled = !this.enabled;
    if (this.gain) this.gain.gain.value = this.enabled ? 0.025 : 0;
    return this.enabled;
  }

  setEngineSpeed(speed, boosting) {
    if (!this.enabled || !this.ctx || !this.osc) return;
    const freq = 52 + Math.abs(speed) * 1.45 + (boosting ? 45 : 0);
    this.osc.frequency.setTargetAtTime(freq, this.ctx.currentTime, 0.05);
  }

  beep(freq, dur, vol = 0.09, type = "triangle") {
    if (!this.enabled || !this.ctx) return;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.setValueAtTime(vol, this.ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + dur);
    o.connect(g).connect(this.ctx.destination);
    o.start();
    o.stop(this.ctx.currentTime + dur);
  }
}
