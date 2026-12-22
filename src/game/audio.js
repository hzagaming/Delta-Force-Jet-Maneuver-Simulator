import { clamp } from './math.js';

export class SoundSystem {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.engine = null;
    this.noiseBuffer = null;
    this.muted = false;
    this.volume = 0.62;
    this.ready = false;
    this.active = false;
  }

  init() {
    if (this.ready) {
      this.ctx?.resume?.();
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      const ctx = new AC();
      this.ctx = ctx;

      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -16;
      compressor.knee.value = 24;
      compressor.ratio.value = 6;
      compressor.attack.value = 0.006;
      compressor.release.value = 0.25;
      compressor.connect(ctx.destination);

      this.master = ctx.createGain();
      this.master.gain.value = this.muted ? 0 : this.volume;
      this.master.connect(compressor);

      const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 2), ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      this.noiseBuffer = buffer;

      // Engine rumble
      const engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      const engineFilter = ctx.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 420;
      engineFilter.Q.value = 0.8;
      engineFilter.connect(engineGain);
      engineGain.connect(this.master);
      const engineNoise = ctx.createBufferSource();
      engineNoise.buffer = buffer;
      engineNoise.loop = true;
      engineNoise.connect(engineFilter);
      engineNoise.start();

      // Turbine whine
      const turbine = ctx.createOscillator();
      turbine.type = 'sawtooth';
      turbine.frequency.value = 64;
      const turbineFilter = ctx.createBiquadFilter();
      turbineFilter.type = 'lowpass';
      turbineFilter.frequency.value = 280;
      turbineFilter.Q.value = 1.2;
      const turbineGain = ctx.createGain();
      turbineGain.gain.value = 0;
      turbine.connect(turbineFilter);
      turbineFilter.connect(turbineGain);
      turbineGain.connect(this.master);
      turbine.start();

      // Afterburner roar
      const abGain = ctx.createGain();
      abGain.gain.value = 0;
      const abFilter = ctx.createBiquadFilter();
      abFilter.type = 'bandpass';
      abFilter.frequency.value = 260;
      abFilter.Q.value = 0.45;
      abFilter.connect(abGain);
      abGain.connect(this.master);
      const abNoise = ctx.createBufferSource();
      abNoise.buffer = buffer;
      abNoise.loop = true;
      abNoise.connect(abFilter);
      abNoise.start();

      // Wind rush
      const windGain = ctx.createGain();
      windGain.gain.value = 0;
      const windFilter = ctx.createBiquadFilter();
      windFilter.type = 'highpass';
      windFilter.frequency.value = 650;
      windFilter.Q.value = 0.4;
      windFilter.connect(windGain);
      windGain.connect(this.master);
      const windNoise = ctx.createBufferSource();
      windNoise.buffer = buffer;
      windNoise.loop = true;
      windNoise.connect(windFilter);
      windNoise.start();

      this.engine = {
        gain: engineGain,
        filter: engineFilter,
        turbine,
        turbineGain,
        abGain,
        abFilter,
        windGain,
        windFilter,
      };
      this.ready = true;
      this.active = true;
      ctx.resume?.();
    } catch (err) {
      console.warn('Web Audio unavailable:', err);
    }
  }

  update({ throttle = 0, afterburner = false, maxAfterburner = false, speed = 0, active = true, g = 1 } = {}) {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    this.active = active;
    const e = this.engine;
    const target = active ? 1 : 0;
    const engGain = target * (0.018 + throttle * 0.07);
    const ab = afterburner && active ? 1 : 0;
    const maxAb = ab && maxAfterburner ? 1 : 0;
    const wind = target * clamp((speed - 70) / 330, 0, 1) * 0.085;
    e.gain.gain.setTargetAtTime(engGain, t, 0.12);
    e.filter.frequency.setTargetAtTime(280 + throttle * 780 + ab * 400 + maxAb * 120, t, 0.15);
    e.turbine.frequency.setTargetAtTime(58 + throttle * 115 + ab * 45, t, 0.2);
    e.turbineGain.gain.setTargetAtTime(target * (0.006 + throttle * 0.018), t, 0.15);
    e.abGain.gain.setTargetAtTime(target * ab * 0.16 + target * maxAb * 0.04, t, 0.1);
    e.abFilter.frequency.setTargetAtTime(190 + ab * 520 + clamp(g - 1, 0, 5) * 50, t, 0.12);
    e.windGain.gain.setTargetAtTime(wind, t, 0.18);
    e.windFilter.frequency.setTargetAtTime(620 + clamp(speed / 400, 0, 1) * 1500, t, 0.2);
  }

  setMuted(muted) {
    this.muted = muted;
    if (!this.ready) return;
    this.master.gain.setTargetAtTime(muted ? 0 : this.volume, this.ctx.currentTime, 0.03);
  }

  setMasterVolume(volume) {
    this.volume = clamp(volume, 0, 1);
    if (!this.ready || this.muted) return;
    this.master.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.03);
  }

  _envelope(node, t, attack, peak, duration, tail = 0.02) {
    node.gain.cancelScheduledValues(t);
    node.gain.setValueAtTime(0.0001, t);
    node.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), t + attack);
    node.gain.exponentialRampToValueAtTime(0.0001, t + duration + tail);
  }

  _noiseBurst({ duration = 0.1, gain = 0.2, type = 'bandpass', freq = 1000, freqEnd = freq, q = 0.8, attack = 0.005 }) {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = type;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(freq, t);
    if (freqEnd !== freq) filter.frequency.exponentialRampToValueAtTime(Math.max(freqEnd, 30), t + duration);
    const g = this.ctx.createGain();
    this._envelope(g, t, attack, gain, duration);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.master);
    src.start(t);
    src.stop(t + duration + 0.08);
  }

  _tone({ freq = 440, freqEnd = freq, duration = 0.1, gain = 0.1, type = 'sine', attack = 0.005 }) {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (freqEnd !== freq) osc.frequency.exponentialRampToValueAtTime(Math.max(freqEnd, 20), t + duration);
    const g = this.ctx.createGain();
    this._envelope(g, t, attack, gain, duration);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t);
    osc.stop(t + duration + 0.05);
  }

  gun() {
    this._noiseBurst({ duration: 0.07, gain: 0.16, type: 'bandpass', freq: 1250, freqEnd: 650, q: 0.7 });
    this._tone({ freq: 115, freqEnd: 55, duration: 0.08, gain: 0.1, type: 'triangle' });
  }

  enemyGun() {
    this._noiseBurst({ duration: 0.06, gain: 0.05, type: 'bandpass', freq: 900, freqEnd: 480, q: 0.8 });
  }

  explosion(scale = 1) {
    const s = clamp(scale, 0.4, 2);
    this._noiseBurst({ duration: 1.2 * s, gain: 0.42 * s, type: 'lowpass', freq: 900, freqEnd: 60, q: 0.5, attack: 0.01 });
    this._tone({ freq: 85, freqEnd: 28, duration: 0.75 * s, gain: 0.28 * s, type: 'sine' });
  }

  missile() {
    this._noiseBurst({ duration: 0.8, gain: 0.2, type: 'bandpass', freq: 500, freqEnd: 2000, q: 0.7 });
    this._tone({ freq: 95, freqEnd: 260, duration: 0.5, gain: 0.1, type: 'sawtooth' });
  }

  flare() {
    this._noiseBurst({ duration: 0.14, gain: 0.12, type: 'highpass', freq: 1800, q: 0.6 });
  }

  rocket() {
    this._noiseBurst({ duration: 0.5, gain: 0.15, type: 'bandpass', freq: 360, freqEnd: 1100, q: 0.8 });
    this._tone({ freq: 80, freqEnd: 150, duration: 0.35, gain: 0.07, type: 'sawtooth' });
  }

  hit() {
    this._tone({ freq: 1350, freqEnd: 900, duration: 0.045, gain: 0.055, type: 'square' });
  }

  lockBeep(progress) {
    const freq = 700 + progress * 520;
    this._tone({ freq, duration: 0.055, gain: 0.045, type: 'square' });
  }

  lockAcquired() {
    this._tone({ freq: 1250, duration: 0.16, gain: 0.075, type: 'square' });
  }

  warningBeep() {
    this._tone({ freq: 880, freqEnd: 880, duration: 0.1, gain: 0.07, type: 'square' });
  }

  stallBeep() {
    this._tone({ freq: 620, duration: 0.12, gain: 0.05, type: 'square' });
  }

}
