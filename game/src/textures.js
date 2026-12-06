// Procedural Offscreen Canvas Generators for Painterly Nebulae, Shaded Planets & Asteroids
// Eliminates flat solid-color shapes and guarantees crisp 60fps rendering with rich surface craft.

import { createRng, fbm2D, clamp, lerp, randRange } from './random.js';

function makeOffscreen(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function hexToRgb(hex) {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

// Generates a truly SEAMLESS, rich jewel-toned deep-space nebula backdrop with Cyan,
// Magenta-Violet, and Warm Amber-Orange cosmic clouds, dark dust lanes, and ionized wisps.
export function generateNebulaBackdrop(width = 1440, height = 960, seed = 4201) {
  const canvas = makeOffscreen(width, height);
  const ctx = canvas.getContext('2d');

  // Deep royal cosmic indigo base (rich dark depth, never flat black, never milky grey)
  ctx.fillStyle = '#050a18';
  ctx.fillRect(0, 0, width, height);

  // Tileable periodic fBm clouds rendered at 360x240 with zero seams!
  const nw = 360;
  const nh = 240;
  const noiseCanvas = makeOffscreen(nw, nh);
  const nctx = noiseCanvas.getContext('2d');
  const img = nctx.createImageData(nw, nh);
  const d = img.data;

  const pX = 4;
  const pY = 3;

  for (let y = 0; y < nh; y++) {
    const ny = y / nh;
    for (let x = 0; x < nw; x++) {
      const nx = x / nw;

      // Seamless periodic domain warp
      const wx = fbm2D(nx * pX, ny * pY, seed + 13, 3, pX, pY) * 0.42;
      const wy = fbm2D(nx * pX + 1.5, ny * pY + 1.1, seed + 29, 3, pX, pY) * 0.42;

      const u = nx * pX + wx;
      const v = ny * pY + wy;

      const cloudCyan = fbm2D(u, v, seed + 41, 4, pX, pY);
      const cloudViolet = fbm2D(u + 1.7, v + 0.9, seed + 79, 4, pX, pY);
      const cloudAmber = fbm2D(u + 3.1, v + 2.2, seed + 113, 4, pX, pY);
      const ridge = 1 - Math.abs(fbm2D(u * 2, v * 2, seed + 151, 3, pX * 2, pY * 2) * 2 - 1);
      const dustLane = fbm2D(nx * pX + 2.4, ny * pY + 1.8, seed + 197, 3, pX, pY);

      // Periodic smooth regional masks using trig harmonics so edges match 100% seamlessly
      const ax = nx * Math.PI * 2;
      const ay = ny * Math.PI * 2;
      const cyanZone = 0.5 + 0.5 * Math.cos(ax - 1.1) * Math.cos(ay - 2.2);
      const violetZone = 0.5 + 0.5 * Math.cos(ax - 3.6) * Math.sin(ay - 0.6);
      const amberZone = 0.5 + 0.5 * Math.sin(ax - 4.4) * Math.cos(ay - 4.1);

      // Sculpt rich cosmic clouds with dark interstellar dust contrast
      const dustCut = clamp((dustLane - 0.16) * 1.45, 0.25, 1.0);
      const cVal = Math.pow(Math.max(0, (cloudCyan - 0.34) * 1.85), 1.35) * (0.35 + cyanZone * 1.15) * dustCut;
      const vVal = Math.pow(Math.max(0, (cloudViolet - 0.35) * 1.9), 1.35) * (0.38 + violetZone * 1.2) * dustCut;
      const aVal = Math.pow(Math.max(0, (cloudAmber - 0.38) * 1.95), 1.4) * (0.3 + amberZone * 1.2) * dustCut;
      const wisp = Math.pow(clamp(ridge, 0, 1), 4.8) * 0.48 * dustCut;

      // Deep saturated jewel-tone nebula colors (rich teal-cyan, deep orchid-violet, fiery amber)
      const r = clamp(
        8 + cVal * 18 + vVal * 145 + aVal * 235 + wisp * (vVal * 120 + aVal * 145 + 32),
        0,
        245
      );
      const g = clamp(
        14 + cVal * 156 + vVal * 34 + aVal * 92 + wisp * (cVal * 145 + aVal * 82 + 40),
        0,
        235
      );
      const b = clamp(
        36 + cVal * 215 + vVal * 218 + aVal * 36 + wisp * (cVal * 185 + vVal * 180 + 68),
        0,
        250
      );

      const idx = (y * nw + x) * 4;
      d[idx] = r;
      d[idx + 1] = g;
      d[idx + 2] = b;
      d[idx + 3] = 255;
    }
  }
  nctx.putImageData(img, 0, 0);

  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(noiseCanvas, 0, 0, width, height);

  // Seamless wrapped subtle nebula glow cores (drawn wrapped across edges so zero seams!)
  ctx.globalCompositeOperation = 'screen';
  const cores = [
    { x: 0.22, y: 0.36, r: 0.34, c0: 'rgba(14, 165, 233, 0.24)', c1: 'rgba(8, 47, 73, 0)' },
    { x: 0.62, y: 0.28, r: 0.32, c0: 'rgba(168, 85, 247, 0.24)', c1: 'rgba(59, 7, 100, 0)' },
    { x: 0.80, y: 0.72, r: 0.34, c0: 'rgba(234, 88, 12, 0.24)', c1: 'rgba(67, 20, 7, 0)' },
    { x: 0.38, y: 0.78, r: 0.28, c0: 'rgba(56, 189, 248, 0.16)', c1: 'rgba(12, 74, 110, 0)' },
  ];
  for (const core of cores) {
    const rad = core.r * Math.min(width, height);
    for (const ox of [-width, 0, width]) {
      for (const oy of [-height, 0, height]) {
        const cx = core.x * width + ox;
        const cy = core.y * height + oy;
        if (cx + rad < 0 || cx - rad > width || cy + rad < 0 || cy - rad > height) continue;
        const g = ctx.createRadialGradient(cx, cy, rad * 0.04, cx, cy, rad);
        g.addColorStop(0, core.c0);
        g.addColorStop(1, core.c1);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(cx, cy, rad, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Fine distant star clusters inside nebula
  const rng = createRng(seed + 999);
  for (let i = 0; i < 420; i++) {
    const sx = rng() * width;
    const sy = rng() * height;
    const sr = randRange(rng, 0.45, 1.5);
    const tint = rng();
    ctx.fillStyle =
      tint < 0.35
        ? 'rgba(186, 230, 253, 0.78)'
        : tint < 0.68
          ? 'rgba(245, 208, 254, 0.72)'
          : 'rgba(254, 240, 138, 0.75)';
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  return canvas;
}

// Generates a richly textured, 3D-lit planet offscreen sprite with craters, storm bands,
// glowing crystal/magma veins, specular terminator lighting, and atmospheric Fresnel halo.
export function generatePlanetSprite(def) {
  const R = def.radius;
  const pad = Math.ceil(R * 0.52);
  const size = (R + pad) * 2;
  const cx = size / 2;
  const cy = size / 2;
  const canvas = makeOffscreen(size, size);
  const ctx = canvas.getContext('2d');
  const rng = createRng(def.seed);

  // 1. Outer atmospheric corona halo
  const atmoRgb = hexToRgb(def.atmosphere);
  const halo = ctx.createRadialGradient(cx, cy, R * 0.86, cx, cy, R * 1.46);
  halo.addColorStop(0, `rgba(${atmoRgb[0]}, ${atmoRgb[1]}, ${atmoRgb[2]}, 0.52)`);
  halo.addColorStop(0.42, `rgba(${atmoRgb[0]}, ${atmoRgb[1]}, ${atmoRgb[2]}, 0.2)`);
  halo.addColorStop(1, `rgba(${atmoRgb[0]}, ${atmoRgb[1]}, ${atmoRgb[2]}, 0)`);
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(cx, cy, R * 1.46, 0, Math.PI * 2);
  ctx.fill();

  // 2. Pixel-shaded sphere surface for authentic 3D planetary lighting + procedural geology
  const texSize = Math.ceil(R * 2) + 4;
  const texCanvas = makeOffscreen(texSize, texSize);
  const tctx = texCanvas.getContext('2d');
  const img = tctx.createImageData(texSize, texSize);
  const data = img.data;
  const half = texSize / 2;

  const pal = def.palette.map(hexToRgb);
  // Key sun light from upper-left + subtle cool back-rim bounce light
  const lx = -0.62;
  const ly = -0.52;
  const lz = 0.59;

  for (let py = 0; py < texSize; py++) {
    const dy = (py + 0.5 - half) / R;
    for (let px = 0; px < texSize; px++) {
      const dx = (px + 0.5 - half) / R;
      const r2 = dx * dx + dy * dy;
      if (r2 > 1.0) continue;

      const dz = Math.sqrt(Math.max(0, 1 - r2));
      // Spherical lon/lat coordinates for realistic curvature wrapping
      const lon = Math.atan2(dx, dz);
      const lat = Math.asin(clamp(dy, -1, 1));

      let elev = 0.5;
      let veinGlow = 0;

      if (def.theme === 'gas-ice' || def.theme === 'exotic' || def.theme === 'desert') {
        // Swirling zonal bands & turbulent storm vortices
        const turb = fbm2D(lon * 2.1 + 3.1, lat * 3.8 + 1.4, def.seed + 7, 4);
        const bandCoord = lat * (def.theme === 'exotic' ? 7.4 : 6.2) + turb * 2.15;
        const bands = Math.sin(bandCoord) * 0.5 + 0.5;
        const fine = fbm2D(lon * 4.5 + turb, lat * 6.0, def.seed + 31, 3);
        elev = clamp(bands * 0.72 + fine * 0.34, 0, 1);
      } else if (def.theme === 'volcanic') {
        const crust = fbm2D(lon * 3.1 + 2, lat * 3.1 + 1, def.seed + 11, 4);
        const crackNoise = fbm2D(lon * 5.2 - 1.3, lat * 5.2 + 2.7, def.seed + 53, 4);
        const crack = 1 - Math.abs(crackNoise * 2 - 1);
        veinGlow = Math.pow(clamp((crack - 0.76) / 0.24, 0, 1), 1.7);
        elev = clamp(crust * 0.65, 0, 1);
      } else if (def.theme === 'crystal' || def.theme === 'frost') {
        const ridge = fbm2D(lon * 3.4, lat * 3.4, def.seed + 19, 4);
        const fault = 1 - Math.abs(fbm2D(lon * 5.0 + 4, lat * 5.0 - 2, def.seed + 67, 3) * 2 - 1);
        veinGlow = Math.pow(clamp((fault - 0.79) / 0.21, 0, 1), 1.6) * 0.85;
        elev = clamp(ridge * 0.85 + 0.12, 0, 1);
      } else {
        // Rocky cratered world (rust / ferros)
        const base = fbm2D(lon * 2.8 + 1.5, lat * 2.8 - 1.2, def.seed + 23, 4);
        const strata = Math.sin(lat * 4.8 + base * 2.6) * 0.14;
        elev = clamp(base + strata, 0, 1);
      }

      // Sample 4-stop palette
      const scaled = elev * 3;
      const i0 = Math.min(2, Math.floor(scaled));
      const frac = scaled - i0;
      let cr = lerp(pal[i0][0], pal[i0 + 1][0], frac);
      let cg = lerp(pal[i0][1], pal[i0 + 1][1], frac);
      let cb = lerp(pal[i0][2], pal[i0 + 1][2], frac);

      // Lambertian diffuse + soft ambient + rim scatter + Fresnel atmosphere
      const ndotl = dx * lx + dy * ly + dz * lz;
      const diffuse = clamp(ndotl, 0, 1);
      const wrapLight = clamp((ndotl + 0.32) / 1.32, 0, 1);
      const light = 0.18 + Math.pow(wrapLight, 1.15) * 0.92;

      cr *= light;
      cg *= light;
      cb *= light;

      // Glowing volcanic magma or crystal fissures stay emissive even on the night side!
      if (veinGlow > 0.01) {
        const em = def.theme === 'volcanic' ? [255, 168, 46] : [115, 250, 255];
        cr = lerp(cr, em[0], veinGlow * 0.92);
        cg = lerp(cg, em[1], veinGlow * 0.92);
        cb = lerp(cb, em[2], veinGlow * 0.92);
      }

      // Subtle atmospheric Fresnel rim glow on lit edge & cool bounce on shadow edge
      const fresnel = Math.pow(1 - dz, 2.6);
      const rimStrength = fresnel * (0.28 + diffuse * 0.62);
      cr = clamp(cr + atmoRgb[0] * rimStrength * 0.85, 0, 255);
      cg = clamp(cg + atmoRgb[1] * rimStrength * 0.85, 0, 255);
      cb = clamp(cb + atmoRgb[2] * rimStrength * 0.85, 0, 255);

      // Anti-aliased outer limb edge
      const edgeDist = Math.sqrt(r2);
      const alpha = edgeDist > 0.982 ? clamp((1 - edgeDist) / 0.018, 0, 1) * 255 : 255;

      const idx = (py * texSize + px) * 4;
      data[idx] = cr;
      data[idx + 1] = cg;
      data[idx + 2] = cb;
      data[idx + 3] = alpha;
    }
  }
  tctx.putImageData(img, 0, 0);

  // Clip sphere for crisp vector overlays (craters, storm eyes, cloud wisps, specular limb)
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.clip();

  ctx.drawImage(texCanvas, cx - half, cy - half);

  // 3. Surface Feature Overlays (Craters for rocky/crystal/frost/volcanic, Storm Eyes & Cloud Wisps for giants)
  if (def.theme === 'rust' || def.theme === 'crystal' || def.theme === 'frost' || def.theme === 'volcanic') {
    const craterCount = def.theme === 'rust' ? 14 : 9;
    for (let i = 0; i < craterCount; i++) {
      const ang = rng() * Math.PI * 2;
      const dist = Math.sqrt(rng()) * R * 0.78;
      const x = cx + Math.cos(ang) * dist;
      const y = cy + Math.sin(ang) * dist;
      const cr = randRange(rng, R * 0.055, R * 0.16);
      const foreshorten = clamp(1 - (dist / R) * 0.38, 0.48, 1);

      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(ang);
      ctx.scale(foreshorten, 1);

      // Inner dark shadow basin
      ctx.fillStyle = def.theme === 'volcanic' ? 'rgba(18, 4, 4, 0.56)' : 'rgba(8, 12, 24, 0.42)';
      ctx.beginPath();
      ctx.arc(0, 0, cr, 0, Math.PI * 2);
      ctx.fill();

      // Sunlit outer rim highlight
      ctx.strokeStyle =
        def.theme === 'volcanic'
          ? 'rgba(255, 175, 70, 0.55)'
          : def.theme === 'crystal' || def.theme === 'frost'
            ? 'rgba(186, 250, 255, 0.48)'
            : 'rgba(255, 214, 165, 0.45)';
      ctx.lineWidth = Math.max(1.2, cr * 0.16);
      ctx.beginPath();
      ctx.arc(-cr * 0.08, -cr * 0.08, cr * 0.96, 0.15, Math.PI * 1.15);
      ctx.stroke();

      // Bright caldera glow on volcanic craters
      if (def.theme === 'volcanic' && i < 4) {
        const lg = ctx.createRadialGradient(0, 0, 1, 0, 0, cr * 0.65);
        lg.addColorStop(0, 'rgba(254, 240, 138, 0.85)');
        lg.addColorStop(0.5, 'rgba(249, 115, 22, 0.45)');
        lg.addColorStop(1, 'rgba(249, 115, 22, 0)');
        ctx.fillStyle = lg;
        ctx.beginPath();
        ctx.arc(0, 0, cr * 0.65, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  } else {
    // Gas giant / desert storm ovals & sunlit high-altitude cloud streaks
    for (let i = 0; i < 4; i++) {
      const sy = cy + randRange(rng, -R * 0.58, R * 0.58);
      const sx = cx + randRange(rng, -R * 0.5, R * 0.35);
      const rx = randRange(rng, R * 0.14, R * 0.28);
      const ry = rx * randRange(rng, 0.42, 0.6);
      const sg = ctx.createRadialGradient(sx, sy, 2, sx, sy, rx);
      sg.addColorStop(0, 'rgba(255, 255, 255, 0.34)');
      sg.addColorStop(0.65, `rgba(${atmoRgb[0]}, ${atmoRgb[1]}, ${atmoRgb[2]}, 0.18)`);
      sg.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.ellipse(sx, sy, rx, ry, -0.1, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Soft translucent cloud wisps across upper lit hemisphere
  ctx.globalAlpha = 0.22;
  for (let i = 0; i < 5; i++) {
    const wy = cy + randRange(rng, -R * 0.72, R * 0.58);
    const wx = cx + randRange(rng, -R * 0.52, R * 0.2);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(wx, wy, R * randRange(rng, 0.28, 0.52), R * randRange(rng, 0.035, 0.065), -0.14, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Crisp inner crescent highlight along sunward edge
  const rimGrad = ctx.createRadialGradient(cx - R * 0.38, cy - R * 0.36, R * 0.18, cx, cy, R);
  rimGrad.addColorStop(0, 'rgba(255, 255, 255, 0.18)');
  rimGrad.addColorStop(0.65, 'rgba(255, 255, 255, 0)');
  rimGrad.addColorStop(0.92, `rgba(${atmoRgb[0]}, ${atmoRgb[1]}, ${atmoRgb[2]}, 0.32)`);
  rimGrad.addColorStop(1, `rgba(${atmoRgb[0]}, ${atmoRgb[1]}, ${atmoRgb[2]}, 0.65)`);
  ctx.fillStyle = rimGrad;
  ctx.fillRect(cx - R, cy - R, R * 2, R * 2);

  ctx.restore();

  return { canvas, cx, cy, size };
}

// Generates a cache of faceted, sunlit rock asteroid polygon shapes
export function generateAsteroidSprites(seed = 3301, count = 8) {
  const rng = createRng(seed);
  const sprites = [];
  for (let k = 0; k < count; k++) {
    const baseR = 30;
    const size = 72;
    const cx = size / 2;
    const cy = size / 2;
    const c = makeOffscreen(size, size);
    const ctx = c.getContext('2d');

    const verts = 9 + (k % 4);
    const pts = [];
    for (let i = 0; i < verts; i++) {
      const a = (i / verts) * Math.PI * 2 + randRange(rng, -0.14, 0.14);
      const r = baseR * randRange(rng, 0.7, 1.04);
      pts.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r });
    }

    const bodyGrad = ctx.createLinearGradient(cx - baseR, cy - baseR, cx + baseR, cy + baseR);
    bodyGrad.addColorStop(0, k % 3 === 0 ? '#a8b3c4' : '#9c8a7a');
    bodyGrad.addColorStop(0.55, k % 3 === 0 ? '#5b667a' : '#5e5049');
    bodyGrad.addColorStop(1, '#262936');

    ctx.beginPath();
    pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.closePath();
    ctx.fillStyle = bodyGrad;
    ctx.fill();

    // Faceted rock bevels
    ctx.strokeStyle = 'rgba(255, 240, 220, 0.32)';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Small impact crater + mineral glint
    ctx.fillStyle = 'rgba(15, 18, 28, 0.42)';
    ctx.beginPath();
    ctx.arc(cx + randRange(rng, -8, 8), cy + randRange(rng, -8, 8), randRange(rng, 4, 7), 0, Math.PI * 2);
    ctx.fill();

    if (k % 2 === 0) {
      ctx.fillStyle = k % 4 === 0 ? 'rgba(56, 232, 255, 0.72)' : 'rgba(245, 185, 113, 0.72)';
      ctx.beginPath();
      ctx.arc(cx - 7, cy - 5, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }

    sprites.push(c);
  }
  return sprites;
}
