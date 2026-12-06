// Deterministic PRNG (Mulberry32) and 2D Fractional Brownian Motion Noise
// Guarantees reproducible nebula clouds, planet textures, asteroid shapes, and showcase scenes.

export function createRng(seed) {
  let state = seed >>> 0;
  return function nextRandom() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function randRange(rng, min, max) {
  return min + (max - min) * rng();
}

export function randInt(rng, min, max) {
  return Math.floor(randRange(rng, min, max + 1));
}

export function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function smoothstep(t) {
  return t * t * (3 - 2 * t);
}

// Fast 2D integer hash returning [0, 1)
function hash2D(ix, iy, seed) {
  let h = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 1442695041);
  h = (h ^ (h >>> 13)) >>> 0;
  h = Math.imul(h, 1274126177) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function valueNoise2D(x, y, seed, periodX = 0, periodY = 0) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = smoothstep(x - ix);
  const fy = smoothstep(y - iy);

  const wx0 = periodX > 0 ? ((ix % periodX) + periodX) % periodX : ix;
  const wx1 = periodX > 0 ? (((ix + 1) % periodX) + periodX) % periodX : ix + 1;
  const wy0 = periodY > 0 ? ((iy % periodY) + periodY) % periodY : iy;
  const wy1 = periodY > 0 ? (((iy + 1) % periodY) + periodY) % periodY : iy + 1;

  const v00 = hash2D(wx0, wy0, seed);
  const v10 = hash2D(wx1, wy0, seed);
  const v01 = hash2D(wx0, wy1, seed);
  const v11 = hash2D(wx1, wy1, seed);

  const top = lerp(v00, v10, fx);
  const bottom = lerp(v01, v11, fx);
  return lerp(top, bottom, fy);
}

export function fbm2D(x, y, seed, octaves = 4, periodX = 0, periodY = 0) {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    const px = periodX > 0 ? Math.round(periodX * freq) : 0;
    const py = periodY > 0 ? Math.round(periodY * freq) : 0;
    sum += amp * valueNoise2D(x * freq, y * freq, seed + i * 97, px, py);
    norm += amp;
    amp *= 0.5;
    freq *= 2;
  }
  return sum / norm;
}
