// Layered Canvas 2D Space Renderer
// Renders painterly fBm nebulae, 3-layer parallax stars & foreground dust, ringed 3D-lit planets,
// rotating Dawn Relay station, Ancient Astral Relic, asteroid belts, detailed Vanguard-IX ship
// with exhaust particles, helical mining tractor beam, solar wind streaks, and floating popups.

import { WORLD_CONFIG, RESOURCES, ASTEROID_BELT_DEFS, computeBundleUnits } from './config.js';
import { createRng, randRange, clamp } from './random.js';
import {
  generateNebulaBackdrop,
  generatePlanetSprite,
  generateAsteroidSprites,
} from './textures.js';
import { planetRemainingUnits } from './world.js';

const FONT_SANS = "'Noto Sans CJK SC', 'PingFang SC', 'Microsoft YaHei', system-ui, sans-serif";
const FONT_MONO = "'Noto Sans Mono CJK SC', ui-monospace, monospace";

export class SpaceRenderer {
  constructor(world) {
    this.nebulaFar = generateNebulaBackdrop(1440, 960, 4201);
    this.nebulaMid = generateNebulaBackdrop(1200, 800, 7717);
    this.asteroidSprites = generateAsteroidSprites(3301, 8);
    this.planetSprites = new Map();
    for (const p of world.planets) {
      this.planetSprites.set(p.id, generatePlanetSprite(p));
    }

    // Generate deterministic 3-layer parallax starfield & foreground cosmic dust
    const rng = createRng(55109);
    this.farStars = [];
    for (let i = 0; i < 240; i++) {
      this.farStars.push({
        x: rng() * 2000,
        y: rng() * 1400,
        r: randRange(rng, 0.7, 1.9),
        phase: rng() * Math.PI * 2,
        tint: rng() < 0.35 ? '#bae6fd' : rng() < 0.7 ? '#f8fafc' : '#fde68a',
      });
    }

    this.midStars = [];
    for (let i = 0; i < 95; i++) {
      this.midStars.push({
        x: rng() * 2200,
        y: rng() * 1600,
        r: randRange(rng, 1.4, 3.1),
        flare: i < 18,
        phase: rng() * Math.PI * 2,
        tint: i % 3 === 0 ? '#67e8f9' : i % 3 === 1 ? '#f5d0fe' : '#fef08a',
      });
    }

    this.foreDust = [];
    for (let i = 0; i < 52; i++) {
      this.foreDust.push({
        x: rng() * 1800,
        y: rng() * 1200,
        r: randRange(rng, 1.4, 3.6),
        alpha: randRange(rng, 0.14, 0.36),
        tint: i % 3 === 0 ? '#7dd3fc' : i % 3 === 1 ? '#f0abfc' : '#fdba74',
      });
    }
  }

  ensurePlanetSprites(world) {
    for (const p of world.planets) {
      if (!this.planetSprites.has(p.id)) {
        this.planetSprites.set(p.id, generatePlanetSprite(p));
      }
    }
  }

  renderWorld(ctx, world, width, height) {
    this.ensurePlanetSprites(world);
    const cam = world.camera;
    const shakeX = cam.shake > 0 ? Math.sin(world.time * 58) * cam.shake : 0;
    const shakeY = cam.shake > 0 ? Math.cos(world.time * 51) * cam.shake : 0;
    const camX = cam.x + shakeX;
    const camY = cam.y + shakeY;

    // 1. Multi-zone Procedural Nebula & Deep Space Parallax Background
    this.drawNebulaBackground(ctx, camX, camY, width, height, world);

    // 2. Parallax Starfields (Far + Mid with Diffraction Spikes)
    this.drawStarLayer(ctx, this.farStars, camX, camY, 0.11, 2000, 1400, width, height, world.time, false);
    this.drawStarLayer(ctx, this.midStars, camX, camY, 0.28, 2200, 1600, width, height, world.time, true);

    // 3. World-Space Entities
    ctx.save();
    ctx.translate(width * 0.5 - camX, height * 0.5 - camY);

    this.drawLocalSectorNebulae(ctx, world);
    this.drawSectorBoundaryAndBelts(ctx, world);
    this.drawScanWaves(ctx, world);
    this.drawAnomalies(ctx, world);
    this.drawStation(ctx, world);
    this.drawAncientRelic(ctx, world);
    this.drawPlanets(ctx, world);
    this.drawNavigationLine(ctx, world);
    this.drawAsteroids(ctx, world);
    this.drawDistressBeacon(ctx, world);
    this.drawMiningBeam(ctx, world);
    this.drawParticles(ctx, world);
    this.drawHeroShip(ctx, world);
    this.drawFloatingPopups(ctx, world);

    ctx.restore();

    // 4. Foreground Parallax Cosmic Dust & Solar Wind Atmospheric Sheen
    this.drawForegroundDust(ctx, camX, camY, width, height, world);
    if (world.solarWind.state === 'active' || world.solarWind.state === 'warning') {
      this.drawSolarWindAtmosphere(ctx, world, width, height);
    }
  }

  drawNebulaBackground(ctx, camX, camY, width, height, world) {
    // Tile far painterly fBm nebula seamlessly with slow parallax
    const fw = this.nebulaFar.width;
    const fh = this.nebulaFar.height;
    const ox = ((-camX * 0.16) % fw + fw) % fw;
    const oy = ((-camY * 0.16) % fh + fh) % fh;

    for (let x = ox - fw; x < width; x += fw) {
      for (let y = oy - fh; y < height; y += fh) {
        ctx.drawImage(this.nebulaFar, x, y);
      }
    }

    // Second drifting ionized veil layer (gentle screen blend, no milky washout!)
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = 0.26;
    const mw = this.nebulaMid.width;
    const mh = this.nebulaMid.height;
    const mx = ((-camX * 0.28 + 310) % mw + mw) % mw;
    const my = ((-camY * 0.28 + 180) % mh + mh) % mh;
    for (let x = mx - mw; x < width; x += mw) {
      for (let y = my - mh; y < height; y += mh) {
        ctx.drawImage(this.nebulaMid, x, y);
      }
    }

    // Subtle dramatic galactic diagonal light band (cyan -> violet -> amber)
    const band = ctx.createLinearGradient(0, height * 0.1, width, height * 0.9);
    band.addColorStop(0, 'rgba(14, 165, 233, 0.14)');
    band.addColorStop(0.5, 'rgba(147, 51, 234, 0.16)');
    band.addColorStop(1, 'rgba(234, 88, 12, 0.16)');
    ctx.fillStyle = band;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();

    // Soft cinema vignette framing corners
    const vig = ctx.createRadialGradient(
      width * 0.5,
      height * 0.5,
      Math.min(width, height) * 0.38,
      width * 0.5,
      height * 0.5,
      Math.max(width, height) * 0.8
    );
    vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vig.addColorStop(1, 'rgba(2, 5, 16, 0.52)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, width, height);

    if (world.deepSpaceUnlocked) {
      // Subtle celebratory deep-space shimmer tint in outer zones
      const deepFactor = clamp((Math.hypot(camX, camY) - 700) / 700, 0, 1);
      if (deepFactor > 0.01) {
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        const g = ctx.createRadialGradient(width * 0.7, height * 0.4, 40, width * 0.7, height * 0.4, 580);
        g.addColorStop(0, `rgba(217, 70, 239, ${0.14 * deepFactor})`);
        g.addColorStop(0.55, `rgba(249, 115, 22, ${0.10 * deepFactor})`);
        g.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, width, height);
        ctx.restore();
      }
    }
  }

  drawStarLayer(ctx, stars, camX, camY, parallax, spanX, spanY, width, height, time, withFlares) {
    ctx.save();
    for (const s of stars) {
      const sx = (((s.x - camX * parallax) % spanX) + spanX) % spanX;
      const sy = (((s.y - camY * parallax) % spanY) + spanY) % spanY;
      if (sx > width + 24 || sy > height + 24) continue;

      const twinkle = 0.68 + 0.32 * Math.sin(time * 2.1 + s.phase);
      ctx.globalAlpha = twinkle;
      ctx.fillStyle = s.tint;
      ctx.beginPath();
      ctx.arc(sx, sy, s.r, 0, Math.PI * 2);
      ctx.fill();

      if (withFlares && s.flare) {
        // Soft bloom + 4-point optical diffraction cross
        const glow = ctx.createRadialGradient(sx, sy, 0.5, sx, sy, s.r * 5.2);
        glow.addColorStop(0, s.tint);
        glow.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.globalAlpha = twinkle * 0.45;
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(sx, sy, s.r * 5.2, 0, Math.PI * 2);
        ctx.fill();

        ctx.globalAlpha = twinkle * 0.72;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1;
        const arm = s.r * 4.5;
        ctx.beginPath();
        ctx.moveTo(sx - arm, sy);
        ctx.lineTo(sx + arm, sy);
        ctx.moveTo(sx, sy - arm);
        ctx.lineTo(sx, sy + arm);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  drawLocalSectorNebulae(ctx, world) {
    // Anchored glowing nebula pockets around key landmarks so moving across space feels dramatic
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const clouds = [
      { x: world.station.x, y: world.station.y, r: 420, c0: 'rgba(34, 211, 238, 0.16)', c1: 'rgba(14, 165, 233, 0)' },
      { x: 420, y: -260, r: 470, c0: 'rgba(56, 189, 248, 0.18)', c1: 'rgba(99, 102, 241, 0)' },
      { x: 1360, y: -580, r: 520, c0: 'rgba(249, 115, 22, 0.22)', c1: 'rgba(185, 28, 28, 0)' },
      { x: 1480, y: 440, r: 560, c0: 'rgba(192, 38, 211, 0.22)', c1: 'rgba(88, 28, 135, 0)' },
      { x: 1090, y: -120, r: 380, c0: 'rgba(168, 85, 247, 0.20)', c1: 'rgba(56, 189, 248, 0)' },
      { x: -740, y: -380, r: 420, c0: 'rgba(245, 158, 11, 0.16)', c1: 'rgba(124, 45, 18, 0)' },
    ];
    for (const c of clouds) {
      const g = ctx.createRadialGradient(c.x, c.y, 16, c.x, c.y, c.r);
      g.addColorStop(0, c.c0);
      g.addColorStop(1, c.c1);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  drawSectorBoundaryAndBelts(ctx, world) {
    ctx.save();
    // Subtle asteroid belt orbital guide ellipses
    for (const belt of ASTEROID_BELT_DEFS) {
      ctx.strokeStyle = belt.id === 'outer-belt' ? 'rgba(232, 121, 249, 0.11)' : 'rgba(148, 163, 184, 0.10)';
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 14]);
      ctx.beginPath();
      ctx.ellipse(belt.centerX, belt.centerY, belt.radiusX, belt.radiusY, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // Deep Space Barrier Ring (r = 1120)
    const r = WORLD_CONFIG.deepSpaceRadius;
    if (!world.deepSpaceUnlocked) {
      ctx.strokeStyle = 'rgba(232, 121, 249, 0.42)';
      ctx.lineWidth = 3.5;
      ctx.setLineDash([18, 12]);
      ctx.lineDashOffset = -world.time * 28;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    } else {
      ctx.strokeStyle = 'rgba(56, 232, 255, 0.14)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([10, 18]);
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();
  }

  drawScanWaves(ctx, world) {
    ctx.save();
    for (const w of world.scanWaves) {
      ctx.strokeStyle = w.color;
      ctx.globalAlpha = w.alpha * 0.85;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(w.x, w.y, w.radius, 0, Math.PI * 2);
      ctx.stroke();

      ctx.globalAlpha = w.alpha * 0.16;
      const g = ctx.createRadialGradient(w.x, w.y, Math.max(1, w.radius - 50), w.x, w.y, w.radius);
      g.addColorStop(0, 'rgba(56, 232, 255, 0)');
      g.addColorStop(1, 'rgba(56, 232, 255, 0.55)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(w.x, w.y, w.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  drawNavigationLine(ctx, world) {
    const nav = world.navTarget;
    if (!nav) return;

    const ship = world.ship;
    const dx = nav.x - ship.x;
    const dy = nav.y - ship.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 80) return;

    const ux = dx / dist;
    const uy = dy / dist;
    const startX = ship.x + ux * 42;
    const startY = ship.y + uy * 42;
    const endX = nav.x - ux * 58;
    const endY = nav.y - uy * 58;

    ctx.save();
    // Outer soft glow beam
    ctx.strokeStyle = nav.color;
    ctx.globalAlpha = 0.24;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.lineTo(endX, endY);
    ctx.stroke();

    // Animated dashed core vector
    ctx.globalAlpha = 0.88;
    ctx.lineWidth = 2.4;
    ctx.setLineDash([14, 10]);
    ctx.lineDashOffset = -world.time * 52;
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.lineTo(endX, endY);
    ctx.stroke();
    ctx.setLineDash([]);

    // Midpoint glowing chevron + crisp distance badge (placed slightly closer to ship to avoid overlapping planet rings)
    const midX = startX + (endX - startX) * 0.42;
    const midY = startY + (endY - startY) * 0.42;
    const ang = Math.atan2(dy, dx);
    ctx.save();
    ctx.translate(midX, midY);
    ctx.rotate(ang);
    ctx.fillStyle = nav.color;
    ctx.beginPath();
    ctx.moveTo(11, 0);
    ctx.lineTo(-6, -7);
    ctx.lineTo(-2, 0);
    ctx.lineTo(-6, 7);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    const label = `▶ ${nav.name} · ${Math.round(dist)}m`;
    ctx.font = `700 13px ${FONT_SANS}`;
    const tw = ctx.measureText(label).width;
    ctx.fillStyle = 'rgba(7, 14, 30, 0.82)';
    this.roundRect(ctx, midX - tw / 2 - 10, midY - 29, tw + 20, 22, 11);
    ctx.fill();
    ctx.strokeStyle = nav.color;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, midX, midY - 18);

    // Rotating target reticle brackets around destination
    const retR = nav.kind === 'planet' ? 128 : 82;
    ctx.translate(nav.x, nav.y);
    ctx.rotate(world.time * 0.55);
    ctx.strokeStyle = nav.color;
    ctx.lineWidth = 2.2;
    ctx.globalAlpha = 0.72;
    for (let i = 0; i < 4; i++) {
      const a0 = i * (Math.PI / 2) + 0.18;
      ctx.beginPath();
      ctx.arc(0, 0, retR, a0, a0 + 0.42);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawStation(ctx, world) {
    const st = world.station;
    ctx.save();
    ctx.translate(st.x, st.y);

    // Docking perimeter field glow
    const pulse = 0.5 + 0.5 * Math.sin(world.time * 2.8);
    const dockGrad = ctx.createRadialGradient(0, 0, st.radius * 0.5, 0, 0, st.dockRadius);
    dockGrad.addColorStop(0, 'rgba(56, 232, 255, 0.24)');
    dockGrad.addColorStop(0.7, 'rgba(52, 211, 153, 0.09)');
    dockGrad.addColorStop(1, 'rgba(52, 211, 153, 0)');
    ctx.fillStyle = dockGrad;
    ctx.beginPath();
    ctx.arc(0, 0, st.dockRadius, 0, Math.PI * 2);
    ctx.fill();

    // Animated dashed docking ring
    ctx.strokeStyle = world.docked ? 'rgba(52, 211, 153, 0.78)' : 'rgba(56, 232, 255, 0.42)';
    ctx.lineWidth = world.docked ? 2.6 : 1.8;
    ctx.setLineDash([12, 10]);
    ctx.lineDashOffset = -world.time * 22;
    ctx.beginPath();
    ctx.arc(0, 0, st.dockRadius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Rotating station structure
    ctx.save();
    ctx.rotate(st.rot);

    // 4 Sweeping Solar Array Trusses
    for (let i = 0; i < 4; i++) {
      ctx.save();
      ctx.rotate((i * Math.PI) / 2);
      // Truss spine
      ctx.fillStyle = '#475569';
      ctx.fillRect(34, -4, 48, 8);
      // Solar wing plates
      const wingGrad = ctx.createLinearGradient(44, -22, 78, 22);
      wingGrad.addColorStop(0, '#0ea5e9');
      wingGrad.addColorStop(0.5, '#1d4ed8');
      wingGrad.addColorStop(1, '#38bdf8');
      ctx.fillStyle = wingGrad;
      ctx.fillRect(46, -21, 32, 14);
      ctx.fillRect(46, 7, 32, 14);
      ctx.strokeStyle = '#bae6fd';
      ctx.lineWidth = 1;
      ctx.strokeRect(46, -21, 32, 14);
      ctx.strokeRect(46, 7, 32, 14);
      // Gold strobe tip
      ctx.fillStyle = pulse > 0.5 ? '#fde047' : '#f59e0b';
      ctx.beginPath();
      ctx.arc(84, 0, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Main Octagonal Habitat Ring
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const rx = Math.cos(a) * 44;
      const ry = Math.sin(a) * 44;
      if (i === 0) ctx.moveTo(rx, ry);
      else ctx.lineTo(rx, ry);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner habitat windows & golden docking bays
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      ctx.fillStyle = i % 2 === 0 ? '#38e8ff' : '#fbbf24';
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 33, Math.sin(a) * 33, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Central reactor beacon core
    const coreG = ctx.createRadialGradient(0, 0, 2, 0, 0, 22);
    coreG.addColorStop(0, '#ffffff');
    coreG.addColorStop(0.4, '#38e8ff');
    coreG.addColorStop(1, '#0369a1');
    ctx.fillStyle = coreG;
    ctx.beginPath();
    ctx.arc(0, 0, 19, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Active emerald repair / refuel energy arc when ship is docked
    if (world.docked) {
      const dx = world.ship.x - st.x;
      const dy = world.ship.y - st.y;
      ctx.strokeStyle = 'rgba(52, 211, 153, 0.75)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(dx * 0.5 - dy * 0.16, dy * 0.5 + dx * 0.16, dx, dy);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.9)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }

    // Crisp Station nameplate badge
    this.drawWorldBadge(
      ctx,
      0,
      st.radius + 32,
      '启航星港 · DAWN RELAY',
      world.docked ? '已停靠 · 补给中 · 按 [U] 升级' : '停靠卸货 / 补油 / 升级站',
      '#34d399'
    );
    ctx.restore();
  }

  drawPlanets(ctx, world) {
    for (const p of world.planets) {
      const sprite = this.planetSprites.get(p.id);
      const locked = p.zone === 'deep' && !world.deepSpaceUnlocked;
      const remTotal = planetRemainingUnits(p);

      ctx.save();
      ctx.translate(p.x, p.y);
      if (locked) ctx.globalAlpha = 0.45;

      // 1. Back half of planetary rings (drawn behind sphere)
      if (p.hasRings) {
        this.drawPlanetRingHalf(ctx, p, true);
      }

      // 2. Shaded 3D Planet Sprite
      ctx.drawImage(sprite.canvas, -sprite.cx, -sprite.cy);

      // 3. Front half of planetary rings (crosses cleanly over lit planet face)
      if (p.hasRings) {
        this.drawPlanetRingHalf(ctx, p, false);
      }

      // 4. Orbiting Moonlet
      if (p.hasMoon) {
        const mx = Math.cos(p.moonAngle) * p.moonOrbit;
        const my = Math.sin(p.moonAngle) * p.moonOrbit * 0.62;
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.ellipse(0, 0, p.moonOrbit, p.moonOrbit * 0.62, 0, 0, Math.PI * 2);
        ctx.stroke();

        const mg = ctx.createRadialGradient(
          mx - p.moonRadius * 0.35,
          my - p.moonRadius * 0.35,
          2,
          mx,
          my,
          p.moonRadius
        );
        mg.addColorStop(0, '#f1f5f9');
        mg.addColorStop(0.6, '#94a3b8');
        mg.addColorStop(1, '#1e293b');
        ctx.fillStyle = mg;
        ctx.beginPath();
        ctx.arc(mx, my, p.moonRadius, 0, Math.PI * 2);
        ctx.fill();
      }

      // 5. Harvest proximity ring when ship is near enough to mine
      const edgeDist = Math.hypot(world.ship.x - p.x, world.ship.y - p.y) - p.radius;
      if (!locked && remTotal > 0 && edgeDist <= WORLD_CONFIG.harvestRangeMargin + 40) {
        ctx.strokeStyle = p.atmosphere;
        ctx.globalAlpha = 0.55 + 0.25 * Math.sin(world.time * 5);
        ctx.lineWidth = 2;
        ctx.setLineDash([8, 8]);
        ctx.beginPath();
        ctx.arc(0, 0, p.radius + 26, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.globalAlpha = locked ? 0.45 : 1;
      }

      // 6. Clean Diegetic Planet Label + Resource Breakdown Pills
      const labelY = p.radius + (p.hasRings ? 42 : 28);
      if (locked) {
        this.drawWorldBadge(ctx, 0, labelY, `${p.name} [深空封锁]`, '上交 150 解锁外环深空', '#a855f7');
      } else if (remTotal <= 0) {
        this.drawWorldBadge(ctx, 0, labelY, `${p.name} · ${p.en}`, '矿脉已采空', '#64748b');
      } else {
        const oreText = [];
        if (p.remaining.iron > 0) oreText.push(`铁 ${Math.floor(p.remaining.iron)}`);
        if (p.remaining.crystal > 0) oreText.push(`晶 ${Math.floor(p.remaining.crystal)}`);
        if (p.remaining.rare > 0) oreText.push(`稀 ${Math.floor(p.remaining.rare)}`);
        this.drawWorldBadge(ctx, 0, labelY, `${p.name} · ${p.en}`, oreText.join('  ·  '), p.atmosphere);
      }

      ctx.restore();
    }
  }

  drawPlanetRingHalf(ctx, p, isBack) {
    ctx.save();
    ctx.rotate(p.ringTilt);
    const startAng = isBack ? Math.PI : 0;
    const endAng = isBack ? Math.PI * 2 : Math.PI;
    const innerR = p.radius * p.ringInner;
    const outerR = p.radius * p.ringOuter;
    const squash = 0.31;

    // Three layered translucent ring bands with Cassini division gap
    const bands = [
      { r0: innerR, r1: innerR + (outerR - innerR) * 0.36, color: p.ringColors[1] },
      { r0: innerR + (outerR - innerR) * 0.44, r1: innerR + (outerR - innerR) * 0.78, color: p.ringColors[0] },
      { r0: innerR + (outerR - innerR) * 0.84, r1: outerR, color: p.ringColors[2] },
    ];

    for (const band of bands) {
      const midR = (band.r0 + band.r1) * 0.5;
      const lw = band.r1 - band.r0;
      ctx.strokeStyle = band.color;
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.ellipse(0, 0, midR, midR * squash, 0, startAng, endAng);
      ctx.stroke();
    }

    // Subtle crisp icy sheen highlight on front outer ring edge, or per-band planet shadow on back ring
    if (!isBack) {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(0, 0, innerR + (outerR - innerR) * 0.62, (innerR + (outerR - innerR) * 0.62) * squash, 0, 0.15, Math.PI - 0.15);
      ctx.stroke();
    } else {
      // Cast subtle shadow ONLY on each individual ring band (preserves clean Cassini gap!)
      for (const band of bands) {
        const midR = (band.r0 + band.r1) * 0.5;
        const lw = band.r1 - band.r0;
        ctx.strokeStyle = 'rgba(3, 6, 18, 0.55)';
        ctx.lineWidth = lw + 0.5;
        ctx.beginPath();
        ctx.ellipse(0, 0, midR, midR * squash, 0, Math.PI * 1.54, Math.PI * 1.88);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  drawAncientRelic(ctx, world) {
    const relic = world.relic;
    if (!world.deepSpaceUnlocked && !relic.discovered) return;

    ctx.save();
    ctx.translate(relic.x, relic.y);

    // Radiant aura halo
    const auraColor = relic.analyzed ? 'rgba(56, 232, 255, 0.42)' : 'rgba(232, 121, 249, 0.38)';
    const g = ctx.createRadialGradient(0, 0, 10, 0, 0, relic.radius * 2.15);
    g.addColorStop(0, auraColor);
    g.addColorStop(0.55, 'rgba(139, 92, 246, 0.16)');
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, relic.radius * 2.15, 0, Math.PI * 2);
    ctx.fill();

    // Outer ancient bronze-gold ring
    ctx.save();
    ctx.rotate(relic.ringAngle * 0.6);
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 6;
    ctx.setLineDash([22, 10]);
    ctx.beginPath();
    ctx.arc(0, 0, relic.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      ctx.fillStyle = relic.analyzed ? '#38e8ff' : '#e879f9';
      ctx.beginPath();
      ctx.arc(Math.cos(a) * relic.radius, Math.sin(a) * relic.radius, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Middle counter-rotating rune ring
    ctx.save();
    ctx.rotate(-relic.ringAngle * 1.15);
    ctx.strokeStyle = relic.analyzed ? '#38e8ff' : '#e879f9';
    ctx.lineWidth = 3.2;
    ctx.setLineDash([10, 8]);
    ctx.beginPath();
    ctx.arc(0, 0, relic.radius * 0.68, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // Central pulsing starlight core + cross rays
    const pulse = 1 + 0.14 * Math.sin(world.time * 4.5);
    const core = ctx.createRadialGradient(0, 0, 2, 0, 0, 24 * pulse);
    core.addColorStop(0, '#ffffff');
    core.addColorStop(0.45, relic.analyzed ? '#38e8ff' : '#f0abfc');
    core.addColorStop(1, 'rgba(139, 92, 246, 0)');
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(0, 0, 24 * pulse, 0, Math.PI * 2);
    ctx.fill();

    // Analysis progress ring
    if (!relic.analyzed && relic.analyzeProgress > 0) {
      ctx.strokeStyle = '#38e8ff';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(0, 0, relic.radius + 16, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * relic.analyzeProgress);
      ctx.stroke();
    }

    this.drawWorldBadge(
      ctx,
      0,
      relic.radius + 30,
      '古代星门遗迹 · ASTRAL RELIC',
      relic.analyzed ? '已解析 · 牵引增幅 +40% 生效' : '靠近按住 [E] 解析核心',
      relic.analyzed ? '#38e8ff' : '#e879f9'
    );
    ctx.restore();
  }

  drawAnomalies(ctx, world) {
    for (const a of world.anomalies) {
      if (a.collected) continue;
      if (a.zone === 'deep' && !world.deepSpaceUnlocked) continue;
      const dist = Math.hypot(world.ship.x - a.x, world.ship.y - a.y);
      if (!a.discovered && dist > 380) continue;

      ctx.save();
      ctx.translate(a.x, a.y);
      const glowR = a.radius * 1.9;
      const g = ctx.createRadialGradient(0, 0, 4, 0, 0, glowR);
      g.addColorStop(0, a.kind === 'spire' ? 'rgba(56, 232, 255, 0.45)' : 'rgba(251, 191, 36, 0.42)');
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, glowR, 0, Math.PI * 2);
      ctx.fill();

      ctx.rotate(a.pulse * 0.25);
      if (a.kind === 'spire') {
        // Faceted glowing crystal shard cluster
        ctx.fillStyle = '#38e8ff';
        ctx.strokeStyle = '#e0f2fe';
        ctx.lineWidth = 1.6;
        for (let i = 0; i < 5; i++) {
          ctx.save();
          ctx.rotate((i * Math.PI * 2) / 5);
          ctx.beginPath();
          ctx.moveTo(0, -24);
          ctx.lineTo(7, -4);
          ctx.lineTo(0, 6);
          ctx.lineTo(-7, -4);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
      } else if (a.kind === 'wreck') {
        // Broken metallic cargo freighter hull
        ctx.fillStyle = '#64748b';
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 2;
        ctx.fillRect(-24, -10, 22, 20);
        ctx.strokeRect(-24, -10, 22, 20);
        ctx.save();
        ctx.translate(14, 3);
        ctx.rotate(0.32);
        ctx.fillRect(-10, -8, 22, 16);
        ctx.strokeRect(-10, -8, 22, 16);
        ctx.restore();
        ctx.fillStyle = Math.sin(world.time * 8) > 0 ? '#f97316' : '#fbbf24';
        ctx.beginPath();
        ctx.arc(-6, -12, 4, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Ancient telemetry buoy satellite
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, 14, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#34d399';
        ctx.beginPath();
        ctx.arc(0, 0, 6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      if (a.discovered) {
        this.drawWorldBadge(ctx, a.x, a.y + 42, `${a.name}`, '按 [E] 打捞回收', '#fbbf24');
      }
    }
  }

  drawAsteroids(ctx, world) {
    for (const rock of world.asteroids) {
      const sprite = this.asteroidSprites[rock.spriteIdx];
      const d = rock.radius * 2.25;
      ctx.save();
      ctx.translate(rock.x, rock.y);
      ctx.rotate(rock.rot);
      ctx.drawImage(sprite, -d * 0.5, -d * 0.5, d, d);
      ctx.restore();
    }
  }

  drawDistressBeacon(ctx, world) {
    const ds = world.distress;
    if (!ds.active) return;

    ctx.save();
    ctx.translate(ds.x, ds.y);

    // Dual expanding SOS crimson-gold pulse waves
    for (let k = 0; k < 2; k++) {
      const t = (world.time * 0.9 + k * 0.5) % 1;
      const r = 18 + t * 92;
      ctx.strokeStyle = k === 0 ? '#f43f5e' : '#fbbf24';
      ctx.globalAlpha = (1 - t) * 0.85;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // Escape pod silhouette
    ctx.save();
    ctx.rotate(world.time * 1.1);
    ctx.fillStyle = '#e2e8f0';
    ctx.strokeStyle = '#f43f5e';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(16, 0);
    ctx.lineTo(-10, -11);
    ctx.lineTo(-14, 0);
    ctx.lineTo(-10, 11);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Rescue progress ring
    if (ds.rescueProgress > 0) {
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.arc(0, 0, 34, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ds.rescueProgress);
      ctx.stroke();
    }

    this.drawWorldBadge(
      ctx,
      0,
      46,
      `🚨 ${ds.label}`,
      `倒计时 ${Math.ceil(ds.timeLeft)}s · 靠近救援`,
      '#f43f5e'
    );
    ctx.restore();
  }

  drawMiningBeam(ctx, world) {
    const ship = world.ship;
    if (!ship.mining || !ship.miningTarget) return;

    const t = ship.miningTarget;
    const dx = t.x - ship.x;
    const dy = t.y - ship.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 10) return;

    const ux = dx / dist;
    const uy = dy / dist;
    const px = -uy;
    const py = ux;

    // Origin from twin nose mining prongs
    const startX = ship.x + Math.cos(ship.angle) * 32;
    const startY = ship.y + Math.sin(ship.angle) * 32;
    const endX = t.x - ux * (t.radius * 0.82);
    const endY = t.y - uy * (t.radius * 0.82);

    ctx.save();
    ctx.globalCompositeOperation = 'screen';

    // Outer translucent energy tractor cone
    const coneGrad = ctx.createLinearGradient(startX, startY, endX, endY);
    coneGrad.addColorStop(0, 'rgba(224, 242, 254, 0.85)');
    coneGrad.addColorStop(0.5, ship.miningBeamColor);
    coneGrad.addColorStop(1, 'rgba(255, 255, 255, 0.28)');
    ctx.fillStyle = coneGrad;
    ctx.globalAlpha = 0.34;
    ctx.beginPath();
    ctx.moveTo(startX + px * 7, startY + py * 7);
    ctx.lineTo(endX + px * 26, endY + py * 26);
    ctx.lineTo(endX - px * 26, endY - py * 26);
    ctx.lineTo(startX - px * 7, startY - py * 7);
    ctx.closePath();
    ctx.fill();

    // Twin sinusoidal ionized plasma helices
    ctx.globalAlpha = 0.92;
    for (let strand = 0; strand < 2; strand++) {
      ctx.strokeStyle = strand === 0 ? '#ffffff' : ship.miningBeamColor;
      ctx.lineWidth = strand === 0 ? 2.6 : 3.8;
      ctx.beginPath();
      const segs = 26;
      for (let i = 0; i <= segs; i++) {
        const f = i / segs;
        const bx = startX + (endX - startX) * f;
        const by = startY + (endY - startY) * f;
        const amp = (1 - Math.abs(f - 0.5) * 1.4) * (10 + f * 8);
        const wave = Math.sin(f * 14 - world.time * 16 + strand * Math.PI) * amp;
        const wx = bx + px * wave;
        const wy = by + py * wave;
        if (i === 0) ctx.moveTo(wx, wy);
        else ctx.lineTo(wx, wy);
      }
      ctx.stroke();
    }

    // Blazing surface extraction flare
    const flare = ctx.createRadialGradient(endX, endY, 3, endX, endY, 34);
    flare.addColorStop(0, '#ffffff');
    flare.addColorStop(0.4, ship.miningBeamColor);
    flare.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = flare;
    ctx.beginPath();
    ctx.arc(endX, endY, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Crisp Diegetic Harvest Progress Ring right around the extraction contact point!
    ctx.save();
    ctx.translate(endX, endY);
    const ringR = 32;
    ctx.fillStyle = 'rgba(7, 14, 30, 0.72)';
    ctx.beginPath();
    ctx.arc(0, 0, ringR, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.arc(0, 0, ringR, 0, Math.PI * 2);
    ctx.stroke();

    const pct = clamp(t.progress || 0, 0.04, 1);
    ctx.strokeStyle = ship.miningBeamColor;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, ringR, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * pct);
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = `700 13px ${FONT_MONO}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${Math.round(pct * 100)}%`, 0, 1);
    ctx.restore();
  }

  drawParticles(ctx, world) {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    for (const pt of world.particles) {
      const ratio = clamp(pt.life / pt.maxLife, 0, 1);
      if (pt.kind === 'wind') {
        const ang = Math.atan2(pt.vy, pt.vx);
        const lx = Math.cos(ang) * pt.length;
        const ly = Math.sin(ang) * pt.length;
        const grad = ctx.createLinearGradient(pt.x - lx, pt.y - ly, pt.x, pt.y);
        grad.addColorStop(0, 'rgba(251, 191, 36, 0)');
        grad.addColorStop(1, pt.color);
        ctx.globalAlpha = ratio * 0.82;
        ctx.strokeStyle = grad;
        ctx.lineWidth = pt.size;
        ctx.beginPath();
        ctx.moveTo(pt.x - lx, pt.y - ly);
        ctx.lineTo(pt.x, pt.y);
        ctx.stroke();
      } else {
        ctx.globalAlpha = ratio;
        const r = pt.size * (pt.kind === 'exhaust' ? 0.65 + ratio * 0.65 : 1);
        const glow = ctx.createRadialGradient(pt.x, pt.y, 0.4, pt.x, pt.y, r * 2.2);
        glow.addColorStop(0, '#ffffff');
        glow.addColorStop(0.4, pt.color);
        glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, r * 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  // Detailed Hero Salvage Ship "Vanguard-IX" — clearly recognizable even in small thumbnails!
  drawHeroShip(ctx, world) {
    const ship = world.ship;
    const cargoFill = clamp(computeBundleUnits(ship.cargo) / Math.max(1, ship.maxCargo), 0, 1);
    const engineLvl = world.upgrades.engine;
    const cargoLvl = world.upgrades.cargo;
    const windBoost = world.solarWind.state === 'active';

    ctx.save();
    ctx.translate(ship.x, ship.y);
    ctx.rotate(ship.angle);
    ctx.scale(1.24, 1.24); // Generous heroic silhouette scale for strong thumbnail presence

    // 1. Dynamic Ion Thruster Bloom & Twin Plasma Exhaust Plumes
    const flamePower = ship.thrusting > 0.05 ? 0.85 + ship.thrusting * 0.95 : 0.34;
    const flicker = 0.88 + 0.24 * Math.sin(world.time * 42);
    const flameLen = (ship.thrusting > 0.05 ? 46 : 16) * flamePower * flicker * (windBoost ? 1.3 : 1);

    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const engineGlow = ctx.createRadialGradient(-24, 0, 3, -28, 0, 44 * flamePower);
    engineGlow.addColorStop(0, windBoost ? 'rgba(254, 240, 138, 0.95)' : 'rgba(186, 230, 253, 0.9)');
    engineGlow.addColorStop(0.45, windBoost ? 'rgba(249, 115, 22, 0.52)' : 'rgba(56, 232, 255, 0.45)');
    engineGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = engineGlow;
    ctx.beginPath();
    ctx.arc(-28, 0, 44 * flamePower, 0, Math.PI * 2);
    ctx.fill();

    // Twin main nozzles plumes
    for (const ny of [-8, 8]) {
      const outerGrad = ctx.createLinearGradient(-22, ny, -22 - flameLen, ny);
      outerGrad.addColorStop(0, '#ffffff');
      outerGrad.addColorStop(0.35, windBoost ? '#fbbf24' : '#38e8ff');
      outerGrad.addColorStop(0.75, windBoost ? 'rgba(249, 115, 22, 0.55)' : 'rgba(37, 99, 235, 0.45)');
      outerGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = outerGrad;
      ctx.beginPath();
      ctx.moveTo(-21, ny - 5.2);
      ctx.lineTo(-22 - flameLen, ny);
      ctx.lineTo(-21, ny + 5.2);
      ctx.closePath();
      ctx.fill();

      // White-hot core spear
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(-21, ny - 2.3);
      ctx.lineTo(-22 - flameLen * 0.52, ny);
      ctx.lineTo(-21, ny + 2.3);
      ctx.closePath();
      ctx.fill();
    }

    // RCS side jets when turning
    if (Math.abs(ship.turning) > 0.1) {
      const rcsSide = ship.turning > 0 ? -1 : 1;
      ctx.fillStyle = 'rgba(186, 230, 253, 0.85)';
      ctx.beginPath();
      ctx.moveTo(14, rcsSide * 8);
      ctx.lineTo(14, rcsSide * 22);
      ctx.lineTo(18, rcsSide * 10);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // 2. Twin Swept Solar-Radiator Wing Arrays (metallic struts + sapphire solar panels + gold trim)
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.scale(1, side);

      // Titanium support pylon
      ctx.fillStyle = '#475569';
      ctx.beginPath();
      ctx.moveTo(4, 9);
      ctx.lineTo(-10, 26);
      ctx.lineTo(-19, 24);
      ctx.lineTo(-10, 8);
      ctx.closePath();
      ctx.fill();

      // Photovoltaic blue-cyan wing panel
      const panelGrad = ctx.createLinearGradient(-18, 12, 6, 27);
      panelGrad.addColorStop(0, '#0284c7');
      panelGrad.addColorStop(0.5, '#1d4ed8');
      panelGrad.addColorStop(1, '#38bdf8');
      ctx.fillStyle = panelGrad;
      ctx.beginPath();
      ctx.moveTo(6, 13);
      ctx.lineTo(-4, 27);
      ctx.lineTo(-20, 25);
      ctx.lineTo(-12, 11);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#93c5fd';
      ctx.lineWidth = 1.1;
      ctx.stroke();

      // Solar grid ribs
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.42)';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(-2, 13);
      ctx.lineTo(-10, 26);
      ctx.moveTo(-8, 12);
      ctx.lineTo(-15, 25);
      ctx.stroke();

      // Industrial gold wingtip emitter & extra booster pod if upgraded
      ctx.fillStyle = engineLvl >= 1 ? '#38e8ff' : '#f59e0b';
      ctx.fillRect(-19, 23, 8, 3.2);
      if (cargoLvl >= 1) {
        // Upgraded external cargo pod mounted along mid-wing
        ctx.fillStyle = '#f59e0b';
        ctx.strokeStyle = '#fef3c7';
        ctx.lineWidth = 1;
        this.roundRect(ctx, -10, 12, 11, 5.5, 2.5);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }

    // 3. Engine Bell Nozzles
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.2;
    for (const ny of [-8, 8]) {
      ctx.beginPath();
      ctx.moveTo(-16, ny - 4.5);
      ctx.lineTo(-23, ny - 6);
      ctx.lineTo(-23, ny + 6);
      ctx.lineTo(-16, ny + 4.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // 4. Sculpted Main Fuselage (high-contrast ceramic white-silver + industrial amber stripes)
    const hullGrad = ctx.createLinearGradient(-20, -12, 26, 12);
    hullGrad.addColorStop(0, '#f8fafc');
    hullGrad.addColorStop(0.5, '#cbd5e1');
    hullGrad.addColorStop(1, '#64748b');
    ctx.fillStyle = hullGrad;
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(29, 0);
    ctx.lineTo(15, -10);
    ctx.lineTo(-17, -11);
    ctx.lineTo(-20, -6);
    ctx.lineTo(-20, 6);
    ctx.lineTo(-17, 11);
    ctx.lineTo(15, 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Bold amber salvage stripes on forward shoulders (pops vividly on dark backgrounds)
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.moveTo(18, -7.2);
    ctx.lineTo(10, -9.2);
    ctx.lineTo(6, -9.2);
    ctx.lineTo(14, -7.2);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(18, 7.2);
    ctx.lineTo(10, 9.2);
    ctx.lineTo(6, 9.2);
    ctx.lineTo(14, 7.2);
    ctx.closePath();
    ctx.fill();

    // 5. Twin Forward Mining Prongs
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(23, -6.5, 9, 2.8);
    ctx.fillRect(23, 3.7, 9, 2.8);
    ctx.fillStyle = ship.mining ? ship.miningBeamColor : '#38e8ff';
    ctx.beginPath();
    ctx.arc(32, -5.1, ship.mining ? 3.2 : 1.9, 0, Math.PI * 2);
    ctx.arc(32, 5.1, ship.mining ? 3.2 : 1.9, 0, Math.PI * 2);
    ctx.fill();

    // 6. Illuminated Ore Cargo Bay Window (glows brighter as cargo fills!)
    ctx.fillStyle = '#0f172a';
    this.roundRect(ctx, -13, -5.5, 16, 11, 3);
    ctx.fill();
    const bayColor =
      ship.cargo.rare > 0
        ? RESOURCES.rare.color
        : ship.cargo.crystal > 0
          ? RESOURCES.crystal.color
          : RESOURCES.iron.color;
    if (cargoFill > 0.02) {
      ctx.fillStyle = bayColor;
      this.roundRect(ctx, -11.5, -4, Math.max(3, 13 * cargoFill), 8, 2);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.55)';
    ctx.lineWidth = 0.9;
    this.roundRect(ctx, -13, -5.5, 16, 11, 3);
    ctx.stroke();

    // 7. Armored Cockpit Glass Canopy with Specular Reflection
    const glassGrad = ctx.createLinearGradient(6, -5, 19, 5);
    glassGrad.addColorStop(0, '#bae6fd');
    glassGrad.addColorStop(0.45, '#0ea5e9');
    glassGrad.addColorStop(1, '#0c4a6e');
    ctx.fillStyle = glassGrad;
    ctx.beginPath();
    ctx.ellipse(12, 0, 7.5, 4.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#e0f2fe';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Sharp white canopy highlight
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.beginPath();
    ctx.ellipse(13.5, -1.6, 3.2, 1.2, -0.2, 0, Math.PI * 2);
    ctx.fill();

    // 8. Shield Impact / Relic Overclock Aura
    if (ship.shieldFlash > 0.02) {
      ctx.strokeStyle = `rgba(251, 113, 133, ${ship.shieldFlash})`;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(0, 0, 34, 0, Math.PI * 2);
      ctx.stroke();
    } else if (ship.relicOverclock) {
      ctx.strokeStyle = 'rgba(232, 121, 249, 0.34)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, 35, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }

  drawFloatingPopups(ctx, world) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const pop of world.popups) {
      const alpha = clamp(pop.life / Math.min(0.45, pop.maxLife), 0, 1);
      ctx.globalAlpha = alpha;
      ctx.font = `800 18px ${FONT_SANS}`;
      const tw = ctx.measureText(pop.text).width;

      // Crisp pill shadow backing for unmistakable readability
      ctx.fillStyle = 'rgba(6, 12, 26, 0.82)';
      this.roundRect(ctx, pop.x - tw / 2 - 10, pop.y - 14, tw + 20, 28, 14);
      ctx.fill();
      ctx.strokeStyle = pop.color;
      ctx.lineWidth = 1.6;
      ctx.stroke();

      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, pop.x, pop.y + 1);
    }
    ctx.restore();
  }

  drawForegroundDust(ctx, camX, camY, width, height, world) {
    ctx.save();
    const spanX = 1800;
    const spanY = 1200;
    for (const d of this.foreDust) {
      const sx = (((d.x - camX * 1.18 + world.time * 12) % spanX) + spanX) % spanX;
      const sy = (((d.y - camY * 1.18 + world.time * 4) % spanY) + spanY) % spanY;
      if (sx > width + 20 || sy > height + 20) continue;
      ctx.globalAlpha = d.alpha;
      ctx.fillStyle = d.tint;
      ctx.beginPath();
      ctx.arc(sx, sy, d.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  drawSolarWindAtmosphere(ctx, world, width, height) {
    const str = world.solarWind.strength;
    if (str <= 0.01) return;
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const g = ctx.createLinearGradient(0, 0, width, height);
    g.addColorStop(0, `rgba(251, 191, 36, ${0.14 * str})`);
    g.addColorStop(0.5, `rgba(249, 115, 22, ${0.08 * str})`);
    g.addColorStop(1, `rgba(254, 240, 138, ${0.14 * str})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }

  drawWorldBadge(ctx, x, y, title, sub, accent) {
    ctx.save();
    ctx.font = `700 13px ${FONT_SANS}`;
    const w1 = ctx.measureText(title).width;
    ctx.font = `600 11.5px ${FONT_SANS}`;
    const w2 = ctx.measureText(sub).width;
    const bw = Math.max(w1, w2) + 22;
    const bh = 38;

    ctx.fillStyle = 'rgba(7, 13, 28, 0.80)';
    this.roundRect(ctx, x - bw / 2, y - bh / 2, bw, bh, 8);
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.3;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `700 13px ${FONT_SANS}`;
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(title, x, y - 7);
    ctx.font = `600 11.5px ${FONT_SANS}`;
    ctx.fillStyle = accent;
    ctx.fillText(sub, x, y + 9);
    ctx.restore();
  }

  roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }
}
