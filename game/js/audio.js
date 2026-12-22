// TIDEWHEEL GP — WebAudio synth: engine, drift screech, item blips, harbour
// bell on tide flip, countdown beeps, victory fanfare. No audio files.
export class HarbourAudio {
  constructor() { this.ctx = null; this.muted = false; }
  ensure() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.master = this.ctx.createGain(); this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
      // engine: two detuned saws through a lowpass, pitch follows speed
      this.engineOsc = this.ctx.createOscillator(); this.engineOsc.type = 'sawtooth';
      this.engineOsc2 = this.ctx.createOscillator(); this.engineOsc2.type = 'square';
      this.engineFilter = this.ctx.createBiquadFilter(); this.engineFilter.type = 'lowpass';
      this.engineFilter.frequency.value = 700;
      this.engineGain = this.ctx.createGain(); this.engineGain.gain.value = 0;
      this.engineOsc.connect(this.engineFilter); this.engineOsc2.connect(this.engineFilter);
      this.engineFilter.connect(this.engineGain); this.engineGain.connect(this.master);
      this.engineOsc.start(); this.engineOsc2.start();
      // drift noise
      const len = this.ctx.sampleRate;
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      this.noise = this.ctx.createBufferSource(); this.noise.buffer = buf; this.noise.loop = true;
      this.noiseFilter = this.ctx.createBiquadFilter(); this.noiseFilter.type = 'bandpass';
      this.noiseFilter.frequency.value = 1800;
      this.noiseGain = this.ctx.createGain(); this.noiseGain.gain.value = 0;
      this.noise.connect(this.noiseFilter); this.noiseFilter.connect(this.noiseGain);
      this.noiseGain.connect(this.master); this.noise.start();
    } catch { this.ctx = null; }
  }
  tone(freq, dur = 0.15, type = 'sine', vol = 0.25, slideTo = null, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator(), g = this.ctx.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(g); g.connect(this.master);
    osc.start(t0); osc.stop(t0 + dur + 0.02);
  }
  bell() { // harbour bell: inharmonic partials
    for (const [f, v] of [[392, 0.32], [587, 0.2], [784, 0.14], [1175, 0.08]])
      this.tone(f, 1.6, 'sine', v);
    this.tone(196, 1.2, 'triangle', 0.18, null, 0.02);
  }
  beep(final) { this.tone(final ? 880 : 440, final ? 0.55 : 0.18, 'square', 0.2); }
  itemDraw() { [660, 880, 1100].forEach((f, i) => this.tone(f, 0.1, 'triangle', 0.22, null, i * 0.07)); }
  boost() { this.tone(300, 0.45, 'sawtooth', 0.16, 980); }
  hit() { this.tone(160, 0.3, 'square', 0.3, 60); }
  shieldPop() { this.tone(1200, 0.18, 'sine', 0.28, 500); }
  splash() { this.tone(500, 0.35, 'sine', 0.16, 180); }
  fanfare(win) {
    const notes = win ? [523, 659, 784, 1047, 784, 1047] : [392, 370, 349, 330];
    notes.forEach((f, i) => this.tone(f, 0.34, 'triangle', 0.26, null, i * 0.16));
  }
  updateEngine(speedRatio, drifting, racing) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const base = 55 + Math.abs(speedRatio) * 165;
    this.engineOsc.frequency.setTargetAtTime(base, t, 0.05);
    this.engineOsc2.frequency.setTargetAtTime(base * 1.5 + 3, t, 0.05);
    this.engineFilter.frequency.setTargetAtTime(500 + Math.abs(speedRatio) * 1600, t, 0.08);
    this.engineGain.gain.setTargetAtTime(this.muted || !racing ? 0 : 0.045 + Math.abs(speedRatio) * 0.05, t, 0.09);
    this.noiseGain.gain.setTargetAtTime(this.muted || !drifting ? 0 : 0.05, t, 0.06);
  }
  toggleMute() { this.muted = !this.muted; return this.muted; }
}
