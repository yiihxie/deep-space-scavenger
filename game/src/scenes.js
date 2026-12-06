// 4 Deterministic Curated Showcase Scenes (?scene=1..4)
// Every scene uses the exact real game engine & renderer with clean Rule-of-Thirds
// framing, zero edge-clipped planets, blazing ship plumes, rich numbers, and full logs.

import { createWorld, addPopup } from './world.js';
import { createRng, randRange } from './random.js';

function seedExhaustTrail(world, count, colorA, colorB, spreadLen = 145) {
  const rng = createRng(world.seed + count * 17);
  const ship = world.ship;
  const bx = -Math.cos(ship.angle);
  const by = -Math.sin(ship.angle);
  const px = -by;
  const py = bx;
  for (let i = 0; i < count; i++) {
    const t = i / count;
    const dist = 30 + t * spreadLen;
    const jitter = randRange(rng, -9, 9) * (0.4 + t);
    world.particles.push({
      kind: 'exhaust',
      x: ship.x + bx * dist + px * jitter,
      y: ship.y + by * dist + py * jitter,
      vx: bx * 140,
      vy: by * 140,
      life: (1 - t) * 0.48 + 0.06,
      maxLife: 0.54,
      size: (1 - t * 0.55) * randRange(rng, 4.2, 8.0),
      color: i % 2 === 0 ? colorA : colorB,
    });
  }
}

function seedOreStream(world, fromX, fromY, toX, toY, color, count = 24) {
  const rng = createRng(7001 + count);
  const dx = toX - fromX;
  const dy = toY - fromY;
  const px = -dy * 0.14;
  const py = dx * 0.14;
  for (let i = 0; i < count; i++) {
    const f = (i + 0.3) / count;
    const swirl = Math.sin(f * Math.PI * 3.5 + i) * 0.65;
    world.particles.push({
      kind: 'ore',
      x: fromX + dx * f + px * swirl + randRange(rng, -6, 6),
      y: fromY + dy * f + py * swirl + randRange(rng, -6, 6),
      vx: dx,
      vy: dy,
      life: 0.42,
      maxLife: 0.5,
      size: randRange(rng, 3.2, 6.2),
      color: i % 3 === 0 ? '#ffffff' : color,
    });
  }
}

function seedSolarWindRibbons(world, count = 64) {
  const rng = createRng(91234);
  const ang = world.solarWind.angle;
  const cam = world.camera;
  for (let i = 0; i < count; i++) {
    world.particles.push({
      kind: 'wind',
      x: cam.x + randRange(rng, -680, 680),
      y: cam.y + randRange(rng, -420, 420),
      vx: Math.cos(ang) * 580,
      vy: Math.sin(ang) * 580,
      life: randRange(rng, 0.5, 0.74),
      maxLife: 0.75,
      size: randRange(rng, 2.2, 4.2),
      length: randRange(rng, 85, 165),
      color: i % 2 === 0 ? '#fde047' : '#fb923c',
    });
  }
}

export function buildShowcaseScene(sceneIndex) {
  const world = createWorld(20261206);
  world.time = 14.2;

  if (sceneIndex === 1) {
    // SCENE 1 (COVER): Departure Panorama — Dawn Relay Station + Blazing Ship + Grand Unclipped Cerulea Ring + Nav Line
    world.elapsed = 42;
    world.timeLeft = 438;
    world.stage = 1;
    world.docked = false;
    world.wasDocked = false;
    world.discoveriesCount = 3;
    world.credits = 68;
    world.delivered = { iron: 44, crystal: 12, rare: 0 };
    world.deliveredValue = 68;

    const cerulea = world.planets.find((p) => p.id === 'cerulea-ring');
    const ferros = world.planets.find((p) => p.id === 'ferros-iv');
    cerulea.discovered = true;
    ferros.discovered = true;

    // Clean panoramic spacing: Dawn Station left-mid, Hero Ship center, Cerulea Ring right-mid (100% unclipped)
    world.station.x = -295;
    world.station.y = 42;
    world.station.rot = 0.38;
    cerulea.x = 365;
    cerulea.y = -32;

    world.ship.x = -28;
    world.ship.y = 14;
    world.ship.angle = -0.14;
    world.ship.thrusting = 1;
    world.ship.fuel = 88;
    world.ship.hull = 100;
    world.ship.cargo = { iron: 26, crystal: 18, rare: 0 }; // +62 haul value -> Total 130/150!
    world.navTarget = {
      kind: 'planet',
      id: cerulea.id,
      x: cerulea.x,
      y: cerulea.y,
      name: cerulea.name,
      color: '#38e8ff',
    };

    // Subtle foreground asteroids for depth (none overlapping labels or planets)
    world.asteroids[0].x = 185;
    world.asteroids[0].y = 228;
    world.asteroids[0].radius = 24;
    world.asteroids[1].x = 248;
    world.asteroids[1].y = 256;
    world.asteroids[1].radius = 17;
    world.asteroids[2].x = -46;
    world.asteroids[2].y = -215;
    world.asteroids[2].radius = 20;

    // Tight crisp sonar ring radiating from ship
    world.scanWaves.push({ x: world.ship.x, y: world.ship.y, radius: 112, maxRadius: 560, alpha: 0.45, color: '#38e8ff' });
    seedExhaustTrail(world, 38, '#e0f2fe', '#38e8ff', 155);

    world.logs = [
      { time: '00:08', tag: 'PLANET', color: '#f59e0b', text: '发现【锈铁星】采集赤铁矿 44 并完成卸货' },
      { time: '00:29', tag: 'DELIVER', color: '#34d399', text: '启航星港入账 +68 星币，船体燃料已补满' },
      { time: '00:38', tag: 'PLANET', color: '#38e8ff', text: '雷达锁定【苍蓝环星】冰环，正全速抵近' },
      { time: '00:42', tag: 'NAV', color: '#38e8ff', text: '航线已标定：再交 20 价值解锁外环深空区' },
    ];

    world.camera.x = 32;
    world.camera.y = -4;
    return world;
  }

  if (sceneIndex === 2) {
    // SCENE 2: Active Extraction — Ringed Cerulea + Dual-Helix Mining Beam + Progress Ring + Floating Ore Popups
    world.elapsed = 118;
    world.timeLeft = 362;
    world.stage = 2;
    world.deepSpaceUnlocked = true;
    world.docked = false;
    world.wasDocked = false;
    world.discoveriesCount = 5;
    world.upgrades = { cargo: 1, fuel: 0, engine: 1, scanner: 0 };
    world.upgradesPurchased = 2;
    world.ship.maxCargo = 175;
    world.credits = 95;
    world.delivered = { iron: 72, crystal: 36, rare: 6 };
    world.deliveredValue = 168;

    const cerulea = world.planets.find((p) => p.id === 'cerulea-ring');
    cerulea.discovered = true;
    cerulea.x = 310;
    cerulea.y = -195;
    cerulea.remaining = { iron: 12, crystal: 26, rare: 2 };

    // Secondary unclipped planet cleanly framed upper-right (keep relic well off-screen so zero edge clipping!)
    const aurelia = world.planets.find((p) => p.id === 'aurelia-band');
    aurelia.discovered = true;
    aurelia.x = 765;
    aurelia.y = -275;
    world.relic.x = 1350;
    world.relic.y = -110;

    // Frame Cerulea on left-center and Hero Ship mining cleanly from right-center
    world.ship.x = cerulea.x + 270;
    world.ship.y = cerulea.y + 38;
    world.ship.angle = Math.atan2(cerulea.y - world.ship.y, cerulea.x - world.ship.x);
    world.ship.thrusting = 0.55;
    world.ship.fuel = 76;
    world.ship.hull = 94;
    world.ship.cargo = { iron: 36, crystal: 64, rare: 12 }; // +212 haul -> Total 380!
    world.ship.mining = true;
    world.ship.miningBeamColor = '#38e8ff';
    world.ship.miningTarget = {
      kind: 'planet',
      id: cerulea.id,
      x: cerulea.x,
      y: cerulea.y,
      radius: cerulea.radius,
      name: cerulea.name,
      progress: 0.76,
      remaining: 40,
    };
    world.navTarget = null; // Keep focus 100% on the dramatic mining beam & ore popups!

    const contactX = cerulea.x + cerulea.radius * 0.82;
    const contactY = cerulea.y + 12;
    seedOreStream(world, contactX, contactY, world.ship.x, world.ship.y, '#38e8ff', 30);
    seedExhaustTrail(world, 24, '#e0f2fe', '#38e8ff', 96);

    addPopup(world, (contactX + world.ship.x) * 0.5 - 6, contactY - 68, '+14 晶矿', '#38e8ff', 1.4);
    addPopup(world, (contactX + world.ship.x) * 0.5 + 34, contactY - 34, '+6 铁矿', '#f5b971', 1.4);
    addPopup(world, (contactX + world.ship.x) * 0.5 - 24, contactY + 48, '+4 稀有矿', '#e879f9', 1.4);

    // Foreground framing asteroids
    world.asteroids[0].x = cerulea.x + 345;
    world.asteroids[0].y = cerulea.y + 162;
    world.asteroids[0].radius = 25;
    world.asteroids[1].x = cerulea.x + 415;
    world.asteroids[1].y = cerulea.y + 124;
    world.asteroids[1].radius = 17;

    world.logs = [
      { time: '01:08', tag: 'UNLOCK', color: '#e879f9', text: '阶段 1 达成！深空封锁已解除，外环开放' },
      { time: '01:24', tag: 'UPGRADE', color: '#38e8ff', text: '改装完成：货舱 Lv.2 与离子推进器 Lv.2' },
      { time: '01:46', tag: 'SALVAGE', color: '#fbbf24', text: '打捞【漂浮星晶簇】获晶矿 36、稀有矿 12' },
      { time: '01:58', tag: 'MINING', color: '#38e8ff', text: '正在牵引开采【苍蓝环星】高纯度晶矿脉' },
    ];

    world.camera.x = cerulea.x + 165;
    world.camera.y = cerulea.y + 8;
    return world;
  }

  if (sceneIndex === 3) {
    // SCENE 3: Gameplay Depth — Station Upgrade Bay Open + Docked Ship + Unclipped Amber Planet + SOS Alert
    world.elapsed = 194;
    world.timeLeft = 286;
    world.stage = 2;
    world.deepSpaceUnlocked = true;
    world.docked = true;
    world.wasDocked = true;
    world.upgradeMenuOpen = true;
    world.discoveriesCount = 7;
    world.upgrades = { cargo: 2, fuel: 1, engine: 1, scanner: 1 };
    world.upgradesPurchased = 5;
    world.ship.maxCargo = 240;
    world.ship.maxFuel = 145;
    world.ship.fuel = 145;
    world.ship.hull = 100;
    world.credits = 235;
    world.delivered = { iron: 108, crystal: 74, rare: 18 };
    world.deliveredValue = 328;

    // Position Aurelia Band cleanly upper-left and Dawn Relay + Docked Ship cleanly center-left,
    // while moving other planets well outside viewport so ZERO planets are clipped on edges!
    world.station.x = -195;
    world.station.y = 42;
    world.station.rot = 0.62;

    const aurelia = world.planets.find((p) => p.id === 'aurelia-band');
    aurelia.discovered = true;
    aurelia.x = -465;
    aurelia.y = -112;

    const ferros = world.planets.find((p) => p.id === 'ferros-iv');
    ferros.x = -1180;
    ferros.y = -480;
    const cerulea = world.planets.find((p) => p.id === 'cerulea-ring');
    cerulea.x = 760;
    cerulea.y = -580;

    world.ship.x = world.station.x + 104;
    world.ship.y = world.station.y - 34;
    world.ship.angle = -0.58;
    world.ship.thrusting = 0.28;
    world.ship.cargo = { iron: 14, crystal: 16, rare: 6 };
    seedExhaustTrail(world, 18, '#a7f3d0', '#38e8ff', 64);

    // Active Distress Beacon alert cleanly off-camera (visible on Radar + Top Alert Pill!)
    world.distress = {
      active: true,
      id: 'sos-02',
      label: '求救信标 SOS-02',
      x: 780,
      y: -360,
      timeLeft: 34,
      maxTime: 48,
      rescueProgress: 0,
      nextSpawnTimer: 60,
    };

    world.navTarget = null;

    world.logs = [
      { time: '02:30', tag: 'PLANET', color: '#fbbf24', text: '发现【琥珀尘环】采集混合晶矿与稀有矿' },
      { time: '02:56', tag: 'DELIVER', color: '#34d399', text: '停靠卸货入账 +160 星币，船体自动修复' },
      { time: '03:05', tag: 'UPGRADE', color: '#f5b971', text: '改装完成：【货舱扩容】升至 Lv.3（240舱）' },
      { time: '03:14', tag: 'SOS', color: '#f43f5e', text: '截获紧急【求救信标 SOS-02】限时救援！' },
    ];

    world.camera.x = -82;
    world.camera.y = -24;
    return world;
  }

  // SCENE 4: Deep-Space Solar Wind Climax & Full-Cargo Triumphant Return (94% Full Cargo, 736/600!)
  world.elapsed = 278;
  world.timeLeft = 202;
  world.stage = 3;
  world.deepSpaceUnlocked = true;
  world.docked = false;
  world.wasDocked = false;
  world.discoveriesCount = 10;
  world.rescuesCompleted = 2;
  world.upgrades = { cargo: 2, fuel: 2, engine: 2, scanner: 2 };
  world.upgradesPurchased = 8;
  world.ship.maxCargo = 240;
  world.ship.maxFuel = 200;
  world.ship.fuel = 152;
  world.ship.hull = 88;
  world.ship.relicOverclock = true;
  world.credits = 185;
  world.delivered = { iron: 112, crystal: 92, rare: 36 }; // deliveredValue = 440
  world.deliveredValue = 440;
  // 226 / 240 cargo (94% FULL!) -> value 84*1 + 94*2 + 48*4 = 464 -> Total 440 + 464 = 904 / 600!
  world.ship.cargo = { iron: 84, crystal: 94, rare: 48 };

  const amethysta = world.planets.find((p) => p.id === 'amethysta');
  amethysta.discovered = true;
  amethysta.x = 1365;
  amethysta.y = 335;

  // Place glowing awakened Ancient Astral Relic cleanly upper-right with plenty of separation from ring
  world.relic.discovered = true;
  world.relic.analyzed = true;
  world.relic.analyzeProgress = 1;
  world.relic.x = 1715;
  world.relic.y = 165;
  world.relic.ringAngle = 1.25;

  // Fully upgraded ship surfing golden Solar Wind ribbons back toward Dawn Relay!
  world.ship.x = 1045;
  world.ship.y = 265;
  world.ship.angle = Math.PI + 0.14;
  world.ship.thrusting = 1;

  world.navTarget = {
    kind: 'station',
    id: world.station.id,
    x: world.station.x,
    y: world.station.y,
    name: world.station.name,
    color: '#34d399',
  };

  // Blazing Golden Solar Wind Storm sweeping diagonally across screen!
  world.solarWind = {
    state: 'active',
    timer: 11.4,
    duration: 17,
    angle: Math.PI + 0.22,
    strength: 0.96,
  };

  world.camera.x = 1320;
  world.camera.y = 278;

  // Dramatic foreground asteroids framing lower-left & upper-mid
  world.asteroids[0].x = 1125;
  world.asteroids[0].y = 445;
  world.asteroids[0].radius = 27;
  world.asteroids[1].x = 1198;
  world.asteroids[1].y = 482;
  world.asteroids[1].radius = 20;
  world.asteroids[2].x = 975;
  world.asteroids[2].y = 118;
  world.asteroids[2].radius = 22;

  seedExhaustTrail(world, 46, '#fef08a', '#fb923c', 185);
  seedSolarWindRibbons(world, 68);
  addPopup(world, world.ship.x + 28, world.ship.y - 58, '满载 226/240 · 返航即达 904 获胜！', '#34d399', 2.0);

  world.logs = [
    { time: '03:28', tag: 'RELIC', color: '#e879f9', text: '解析【古代星门遗迹】成功！采集速度 +40%' },
    { time: '03:54', tag: 'RESCUE', color: '#34d399', text: '完成【求救信标 SOS-02】获稀有矿 +55 币' },
    { time: '04:19', tag: 'PLANET', color: '#e879f9', text: '深空【紫晶星渊】秘银矿满载（226/240）' },
    { time: '04:38', tag: 'SOLAR', color: '#f97316', text: '借太阳风 +35% 顺风返航启航星港凯旋！' },
  ];

  return world;
}
