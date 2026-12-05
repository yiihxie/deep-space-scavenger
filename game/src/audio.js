// Deep Space Scavenger: every sound, synthesized with WebAudio.
// No audio files, no network: oscillators and noise shaped into a thrust hum,
// a harvest tick, a discovery chime, a dock clunk and a win fanfare.

/** Create the sound engine; call unlock() from a user gesture first. */
export function createAudio() {
  return {
    ctx: null,
    master: null,
    muted: false,
    thrustOsc: null,
    thrustGain: null,
  };
}

/** Build the AudioContext on first gesture; safe to call repeatedly. */
export function unlockAudio(audio) {
  if (audio.ctx !== null) {
    if (audio.ctx.state === 'suspended') audio.ctx.resume();
    return;
  }
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return;
  audio.ctx = new Ctx();
  audio.master = audio.ctx.createGain();
  audio.master.gain.value = 0.5;
  audio.master.connect(audio.ctx.destination);
  audio.thrustOsc = audio.ctx.createOscillator();
  audio.thrustOsc.type = 'sawtooth';
  audio.thrustOsc.frequency.value = 52;
  audio.thrustGain = audio.ctx.createGain();
  audio.thrustGain.gain.value = 0;
  audio.thrustOsc.connect(audio.thrustGain);
  audio.thrustGain.connect(audio.master);
  audio.thrustOsc.start();
}

/** The thrust hum follows whether the ship is burning. */
export function setThrustSound(audio, on) {
  if (audio.ctx === null || audio.thrustGain === null) return;
  const target = on && !audio.muted ? 0.05 : 0;
  audio.thrustGain.gain.setTargetAtTime(target, audio.ctx.currentTime, 0.08);
}

/** Toggle mute; returns the new muted state. */
export function toggleMute(audio) {
  audio.muted = !audio.muted;
  if (audio.master !== null) audio.master.gain.value = audio.muted ? 0 : 0.5;
  if (audio.muted) setThrustSound(audio, false);
  return audio.muted;
}

function blip(audio, frequency, duration, type, volume, when = 0) {
  if (audio.ctx === null || audio.master === null || audio.muted) return;
  const start = audio.ctx.currentTime + when;
  const osc = audio.ctx.createOscillator();
  const gain = audio.ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(frequency, start);
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(gain);
  gain.connect(audio.master);
  osc.start(start);
  osc.stop(start + duration + 0.02);
}

/** A short tick while the harvester is running. */
export function playHarvestTick(audio) {
  blip(audio, 880 + Math.random() * 120, 0.07, 'square', 0.05);
}

/** Three rising notes when a new place is discovered. */
export function playDiscovery(audio) {
  blip(audio, 523.25, 0.22, 'sine', 0.16);
  blip(audio, 659.25, 0.22, 'sine', 0.16, 0.09);
  blip(audio, 783.99, 0.34, 'sine', 0.18, 0.18);
}

/** A low clunk when the ship docks at the base. */
export function playDock(audio) {
  blip(audio, 180, 0.16, 'triangle', 0.2);
  blip(audio, 120, 0.22, 'triangle', 0.2, 0.08);
}

/** A ping when a scan pulse goes out. */
export function playScan(audio) {
  blip(audio, 1200, 0.3, 'sine', 0.1);
  blip(audio, 900, 0.4, 'sine', 0.08, 0.12);
}

/** A little fanfare for the win screen. */
export function playWin(audio) {
  const notes = [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((note, i) => blip(audio, note, 0.4, 'triangle', 0.18, i * 0.13));
}

/** A falling tone for game over. */
export function playOver(audio) {
  blip(audio, 392, 0.4, 'triangle', 0.16);
  blip(audio, 311, 0.5, 'triangle', 0.16, 0.18);
  blip(audio, 233, 0.7, 'triangle', 0.16, 0.36);
}
