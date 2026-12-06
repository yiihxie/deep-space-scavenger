// Dynamic Sector Events & Hazards:
// 1. Orbiting Physical Asteroid Belts (hull damage, knockback, impact sparks)
// 2. Timed Solar Wind Storms (warning -> golden plasma surge, directional push + thrust overdrive)
// 3. Timed Distress Signals (pulsing beacon, rescue for bonus Rare Ore, Credits & Hull Patch)

import { ASTEROID_BELT_DEFS, EVENT_CONFIG, WORLD_CONFIG, computeBundleUnits } from './config.js';
import { createRng, randRange, clamp } from './random.js';

export function createAsteroidBelts() {
  const asteroids = [];
  for (const belt of ASTEROID_BELT_DEFS) {
    const rng = createRng(belt.seed);
    for (let i = 0; i < belt.count; i++) {
      const baseAngle = (i / belt.count) * Math.PI * 2 + randRange(rng, -0.09, 0.09);
      const radialOffset = randRange(rng, -belt.spread, belt.spread);
      const size = randRange(rng, belt.minSize, belt.maxSize);
      const ax = belt.centerX + Math.cos(baseAngle) * (belt.radiusX + radialOffset);
      const ay = belt.centerY + Math.sin(baseAngle) * (belt.radiusY + radialOffset);
      asteroids.push({
        beltId: belt.id,
        centerX: belt.centerX,
        centerY: belt.centerY,
        radiusX: belt.radiusX + radialOffset,
        radiusY: belt.radiusY + radialOffset,
        angle: baseAngle,
        angularSpeed: belt.speed * randRange(rng, 0.78, 1.24),
        x: ax,
        y: ay,
        radius: size,
        rot: rng() * Math.PI * 2,
        rotSpeed: randRange(rng, -1.1, 1.1),
        spriteIdx: i % 8,
        damage: belt.damage,
      });
    }
  }
  return asteroids;
}

export function updateAsteroidBelts(world, dt, audio, addLog, addPopup, spawnSparks) {
  const ship = world.ship;
  if (ship.hitCooldown > 0) {
    ship.hitCooldown = Math.max(0, ship.hitCooldown - dt);
  }
  if (ship.shieldFlash > 0) {
    ship.shieldFlash = Math.max(0, ship.shieldFlash - dt * 2.4);
  }

  for (const rock of world.asteroids) {
    rock.angle += rock.angularSpeed * dt;
    rock.rot += rock.rotSpeed * dt;
    rock.x = rock.centerX + Math.cos(rock.angle) * rock.radiusX;
    rock.y = rock.centerY + Math.sin(rock.angle) * rock.radiusY;

    if (world.status !== 'playing' || world.docked) continue;

    const dx = ship.x - rock.x;
    const dy = ship.y - rock.y;
    const dist = Math.hypot(dx, dy);
    const minDist = ship.radius + rock.radius * 0.88;
    if (dist < minDist && dist > 0.001) {
      const nx = dx / dist;
      const ny = dy / dist;
      const overlap = minDist - dist;
      ship.x += nx * (overlap + 3);
      ship.y += ny * (overlap + 3);

      // Elastic knockback impulse
      const relSpeed = Math.hypot(ship.vx, ship.vy);
      const bounce = Math.max(115, relSpeed * 0.65);
      ship.vx = nx * bounce;
      ship.vy = ny * bounce;

      if (ship.hitCooldown <= 0) {
        const dmg = Math.round(rock.damage * clamp(0.75 + relSpeed / 420, 0.75, 1.35));
        ship.hull = Math.max(0, ship.hull - dmg);
        ship.hitCooldown = WORLD_CONFIG.collisionCooldown;
        ship.shieldFlash = 1.0;
        world.camera.shake = Math.max(world.camera.shake, 13);

        spawnSparks(world, (ship.x + rock.x) * 0.5, (ship.y + rock.y) * 0.5, '#fb923c', 16);
        addPopup(world, ship.x, ship.y - 34, `撞击碎石 -${dmg} 船体`, '#fb7185', 1.3);
        if (audio) audio.playHullImpact();

        if (ship.hull <= 0) {
          world.status = 'lost';
          world.failReason = 'hull';
          addLog(world, 'ALERT', '#fb7185', '船体护甲归零！打捞船在小行星带失压解体，按 R 重新起航。');
          if (audio) audio.playDefeat();
        } else if (ship.hull <= 35) {
          addLog(world, 'WARN', '#fb923c', `船体受损严重（剩余 ${Math.ceil(ship.hull)}%），建议返航启航星港修复！`);
        }
      }
    }
  }
}

export function updateSolarWindEvent(world, dt, audio, addLog, addPopup) {
  const sw = world.solarWind;
  if (sw.state === 'idle') {
    sw.timer -= dt;
    if (sw.timer <= 0) {
      sw.state = 'warning';
      sw.timer = EVENT_CONFIG.solarWindWarningSec;
      sw.angle = randRange(world.rng, -0.55, 0.55) + (world.rng() < 0.5 ? 0 : Math.PI);
      sw.strength = 0;
      addLog(world, 'EVENT', '#fbbf24', '太阳风预警：高能粒子流 5 秒后席卷星区，推力将获 +35% 增幅！');
      addPopup(world, world.ship.x, world.ship.y - 46, '太阳风即将来袭！', '#fbbf24', 1.8);
      if (audio) audio.playDistressAlert();
    }
  } else if (sw.state === 'warning') {
    sw.timer -= dt;
    sw.strength = clamp(1 - sw.timer / EVENT_CONFIG.solarWindWarningSec, 0, 1) * 0.28;
    if (sw.timer <= 0) {
      sw.state = 'active';
      sw.timer = EVENT_CONFIG.solarWindDurationSec;
      sw.duration = EVENT_CONFIG.solarWindDurationSec;
      sw.strength = 1;
      addLog(world, 'SOLAR', '#f97316', '太阳风爆发！金色等离子风带推动船体，引擎进入超频状态。');
    }
  } else if (sw.state === 'active') {
    sw.timer -= dt;
    const fadeIn = clamp((sw.duration - sw.timer) / 1.5, 0, 1);
    const fadeOut = clamp(sw.timer / 2.0, 0, 1);
    sw.strength = Math.min(fadeIn, fadeOut);

    if (!world.docked && world.status === 'playing') {
      const push = EVENT_CONFIG.solarWindPushAccel * sw.strength;
      world.ship.vx += Math.cos(sw.angle) * push * dt;
      world.ship.vy += Math.sin(sw.angle) * push * dt;
    }

    // Spawn luminous golden solar wind streak particles across camera view
    if (world.particles.length < 380 && world.rng() < 0.72) {
      const cam = world.camera;
      const sx = cam.x + randRange(world.rng, -740, 740);
      const sy = cam.y + randRange(world.rng, -480, 480);
      const spd = randRange(world.rng, 420, 680);
      world.particles.push({
        kind: 'wind',
        x: sx,
        y: sy,
        vx: Math.cos(sw.angle) * spd,
        vy: Math.sin(sw.angle) * spd,
        life: randRange(world.rng, 0.35, 0.75),
        maxLife: 0.75,
        size: randRange(world.rng, 1.8, 3.4),
        length: randRange(world.rng, 42, 96),
        color: world.rng() < 0.55 ? '#fbbf24' : '#fb923c',
      });
    }

    if (sw.timer <= 0) {
      sw.state = 'idle';
      sw.strength = 0;
      sw.timer = randRange(world.rng, EVENT_CONFIG.solarWindIntervalMin, EVENT_CONFIG.solarWindIntervalMax);
      addLog(world, 'EVENT', '#94a3b8', '太阳风已平息，星区推进力场恢复常态。');
    }
  }
}

export function spawnDistressBeacon(world, audio, addLog, customPos = null) {
  let bx = 0;
  let by = 0;
  if (customPos) {
    bx = customPos.x;
    by = customPos.y;
  } else {
    const maxR = world.deepSpaceUnlocked ? 1320 : 880;
    const minR = 460;
    for (let attempt = 0; attempt < 20; attempt++) {
      const ang = world.rng() * Math.PI * 2;
      const r = randRange(world.rng, minR, maxR);
      const tx = Math.cos(ang) * r;
      const ty = Math.sin(ang) * r;
      let clear = true;
      for (const p of world.planets) {
        if (Math.hypot(tx - p.x, ty - p.y) < p.radius + 170) {
          clear = false;
          break;
        }
      }
      if (clear) {
        bx = tx;
        by = ty;
        break;
      }
    }
  }

  world.distressCount += 1;
  world.distress = {
    active: true,
    id: `sos-${world.distressCount}`,
    label: `求救信标 SOS-${String(world.distressCount).padStart(2, '0')}`,
    x: bx,
    y: by,
    timeLeft: EVENT_CONFIG.distressDurationSec,
    maxTime: EVENT_CONFIG.distressDurationSec,
    rescueProgress: 0,
    nextSpawnTimer: randRange(world.rng, EVENT_CONFIG.distressIntervalMin, EVENT_CONFIG.distressIntervalMax),
  };

  addLog(
    world,
    'SOS',
    '#f43f5e',
    `截获紧急【${world.distress.label}】！限时 ${EVENT_CONFIG.distressDurationSec}s 内前往救援可获稀有矿与星币。`
  );
  if (audio) audio.playDistressAlert();
}

export function updateDistressEvent(world, dt, input, audio, addLog, addPopup, spawnSparks) {
  const ds = world.distress;
  if (!ds.active) {
    ds.nextSpawnTimer -= dt;
    if (ds.nextSpawnTimer <= 0 && world.status === 'playing') {
      spawnDistressBeacon(world, audio, addLog);
    }
    return;
  }

  ds.timeLeft -= dt;
  if (ds.timeLeft <= 0) {
    ds.active = false;
    addLog(world, 'SOS', '#94a3b8', `${ds.label} 信号中断，救援窗口已过。`);
    if (world.navTarget && world.navTarget.kind === 'distress') {
      world.navTarget = null;
    }
    return;
  }

  const dist = Math.hypot(world.ship.x - ds.x, world.ship.y - ds.y);
  if (dist <= EVENT_CONFIG.distressRescueRadius && world.status === 'playing') {
    const rate = input.mine ? 1.05 : 0.72;
    ds.rescueProgress = Math.min(1, ds.rescueProgress + dt * rate);
    if (ds.rescueProgress >= 1) {
      const rew = EVENT_CONFIG.distressReward;
      const room = Math.max(0, world.ship.maxCargo - computeBundleUnits(world.ship.cargo));
      let rem = room;
      const addRare = Math.min(rem, rew.rare);
      rem -= addRare;
      const addCrystal = Math.min(rem, rew.crystal);
      rem -= addCrystal;
      const addIron = Math.min(rem, rew.iron);

      world.ship.cargo.rare += addRare;
      world.ship.cargo.crystal += addCrystal;
      world.ship.cargo.iron += addIron;
      world.credits += rew.credits;
      world.ship.hull = Math.min(world.ship.maxHull, world.ship.hull + rew.hullRepair);
      world.rescuesCompleted += 1;

      spawnSparks(world, ds.x, ds.y, '#38e8ff', 22);
      addPopup(world, ds.x, ds.y - 30, `救援成功！+${addRare} 稀有矿 +${rew.credits} 星币`, '#38e8ff', 2.0);
      addLog(
        world,
        'RESCUE',
        '#34d399',
        `完成【${ds.label}】救援！回收稀有矿 ${addRare}、晶矿 ${addCrystal}、+${rew.credits} 星币并修复船体！`
      );
      if (audio) audio.playDiscovery();

      ds.active = false;
      if (world.navTarget && world.navTarget.kind === 'distress') {
        world.navTarget = null;
      }
    }
  }
}
