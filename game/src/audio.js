// Procedural WebAudio Synthesizer — Zero external assets or network requests.
// Synthesizes engine hum, mining tractor harmonic beam, radar sonar, ore chimes,
// upgrade chord, solar wind whoosh, hull impact crunch, distress pulse, and victory fanfare.

export class SpaceAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.master = null;
    this.thrusterGain = null;
    this.thrusterFilter = null;
    this.beamGain = null;
    this.beamOscA = null;
    this.beamOscB = null;
    this.windGain = null;
    this.started = false;
  }

  ensureContext() {
    if (this.muted) return false;
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return true;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return false;
    try {
      this.ctx = new AudioCtx();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.34;
      this.master.connect(this.ctx.destination);
      this.setupContinuousLoops();
      this.started = true;
      return true;
    } catch {
      return false;
    }
  }

  setupContinuousLoops() {
    const ctx = this.ctx;
    // White noise buffer for thruster rumble and solar wind
    const sampleRate = ctx.sampleRate;
    const noiseLen = sampleRate * 2;
    const buffer = ctx.createBuffer(1, noiseLen, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < noiseLen; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    // Thruster continuous filtered rumble
    const thrustSrc = ctx.createBufferSource();
    thrustSrc.buffer = buffer;
    thrustSrc.loop = true;
    this.thrusterFilter = ctx.createBiquadFilter();
    this.thrusterFilter.type = 'lowpass';
    this.thrusterFilter.frequency.value = 190;
    this.thrusterGain = ctx.createGain();
    this.thrusterGain.gain.value = 0.0001;
    thrustSrc.connect(this.thrusterFilter);
    this.thrusterFilter.connect(this.thrusterGain);
    this.thrusterGain.connect(this.master);
    thrustSrc.start();

    // Solar wind shimmering bandpass roar
    const windSrc = ctx.createBufferSource();
    windSrc.buffer = buffer;
    windSrc.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 460;
    windFilter.Q.value = 2.4;
    this.windGain = ctx.createGain();
    this.windGain.gain.value = 0.0001;
    windSrc.connect(windFilter);
    windFilter.connect(this.windGain);
    this.windGain.connect(this.master);
    windSrc.start();

    // Mining tractor dual-oscillator harmonic drone
    this.beamOscA = ctx.createOscillator();
    this.beamOscB = ctx.createOscillator();
    this.beamOscA.type = 'triangle';
    this.beamOscB.type = 'sine';
    this.beamOscA.frequency.value = 196;
    this.beamOscB.frequency.value = 294;
    this.beamGain = ctx.createGain();
    this.beamGain.gain.value = 0.0001;
    this.beamOscA.connect(this.beamGain);
    this.beamOscB.connect(this.beamGain);
    this.beamGain.connect(this.master);
    this.beamOscA.start();
    this.beamOscB.start();
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : 0.34, this.ctx.currentTime, 0.04);
    }
    return this.muted;
  }

  updateLoops(thrustAmount, miningActive, solarWindStrength, dt) {
    if (!this.started || !this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const targetThrust = thrustAmount > 0.05 ? 0.22 * thrustAmount : 0.0001;
    this.thrusterGain.gain.setTargetAtTime(targetThrust, now, 0.05);
    this.thrusterFilter.frequency.setTargetAtTime(160 + thrustAmount * 280, now, 0.06);

    const targetBeam = miningActive ? 0.14 : 0.0001;
    this.beamGain.gain.setTargetAtTime(targetBeam, now, 0.05);
    if (miningActive) {
      const wobble = Math.sin(now * 16 + dt) * 14;
      this.beamOscA.frequency.setTargetAtTime(210 + wobble, now, 0.04);
      this.beamOscB.frequency.setTargetAtTime(315 - wobble * 0.6, now, 0.04);
    }

    const targetWind = solarWindStrength > 0.05 ? 0.16 * solarWindStrength : 0.0001;
    this.windGain.gain.setTargetAtTime(targetWind, now, 0.12);
  }

  playTone(freq, duration, type = 'sine', peakGain = 0.22, slideTo = null, delay = 0) {
    if (!this.ensureContext()) return;
    const ctx = this.ctx;
    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (slideTo !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), start + duration);
    }
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(peakGain, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(start);
    osc.stop(start + duration + 0.03);
  }

  playScanPing() {
    this.playTone(620, 0.55, 'sine', 0.22, 1180, 0);
    this.playTone(930, 0.45, 'triangle', 0.12, 520, 0.09);
  }

  playOrePickup(resourceId) {
    if (resourceId === 'rare') {
      this.playTone(740, 0.22, 'triangle', 0.22, 1108, 0);
      this.playTone(1108, 0.25, 'sine', 0.16, 1480, 0.06);
    } else if (resourceId === 'crystal') {
      this.playTone(587, 0.18, 'triangle', 0.19, 880, 0);
    } else {
      this.playTone(392, 0.15, 'sine', 0.17, 523, 0);
    }
  }

  playDockDeliver() {
    const notes = [440, 554.37, 659.25, 880];
    notes.forEach((n, i) => this.playTone(n, 0.24, 'triangle', 0.18, null, i * 0.065));
  }

  playUpgrade() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => this.playTone(n, 0.28, 'sine', 0.22, n * 1.01, i * 0.06));
  }

  playDiscovery() {
    this.playTone(523.25, 0.3, 'triangle', 0.2, null, 0);
    this.playTone(659.25, 0.32, 'triangle', 0.2, null, 0.11);
    this.playTone(987.77, 0.45, 'sine', 0.22, null, 0.22);
  }

  playDistressAlert() {
    this.playTone(880, 0.16, 'square', 0.1, 660, 0);
    this.playTone(880, 0.16, 'square', 0.1, 660, 0.22);
  }

  playHullImpact() {
    this.playTone(145, 0.28, 'sawtooth', 0.28, 42, 0);
    this.playTone(92, 0.22, 'square', 0.18, 36, 0.03);
  }

  playVictory() {
    const chord = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    chord.forEach((n, i) => this.playTone(n, 0.55, 'triangle', 0.2, null, i * 0.09));
  }

  playDefeat() {
    const notes = [330, 293.66, 246.94, 185];
    notes.forEach((n, i) => this.playTone(n, 0.35, 'sawtooth', 0.18, n * 0.9, i * 0.12));
  }
}
