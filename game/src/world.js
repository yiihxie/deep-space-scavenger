// Core Game Simulation: Ship Physics, Mining Tractor Beam, Radar Scan,
// Station Docking & 4-Tier Upgrades, Multi-Stage Progression, Win/Loss Rules.

import {
  WORLD_CONFIG,
  RESOURCES,
  RESOURCE_KEYS,
  UPGRADE_DEFS,
  MISSION_STAGES,
  STATION_DEF,
  PLANET_DEFS,
  RELIC_DEF,
  ANOMALY_DEFS,
  EVENT_CONFIG,
  computeBundleValue,
  computeBundleUnits,
} from './config.js';
import { createRng, clamp, randRange } from './random.js';
import {
  createAsteroidBelts,
  updateAsteroidBelts,
  updateSolarWindEvent,
  updateDistressEvent,
} from './events.js';

export function formatMissionClock(sec) {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export function getUpgradeStat(world, id) {
  const def = UPGRADE_DEFS.find((u) => u.id === id);
  const lvl = world.upgrades[id] || 0;
  return def.levels[lvl];
}

export function getUpgradeDef(id) {
  return UPGRADE_DEFS.find((u) => u.id === id);
}

export function getHarvestSpeed(world) {
  const engineDef = getUpgradeDef('engine');
  const engineMult = engineDef.harvestMult[world.upgrades.engine];
  const relicMult = world.ship.relicOverclock ? WORLD_CONFIG.relicOverclockMult : 1.0;
  return WORLD_CONFIG.baseHarvestRate * engineMult * relicMult;
}

export function getScannerRange(world) {
  return getUpgradeStat(world, 'scanner');
}

export function addLog(world, tag, color, text) {
  world.logs.push({
    time: formatMissionClock(world.elapsed),
    tag,
    color,
    text,
  });
  if (world.logs.length > 30) {
    world.logs.shift();
  }
}

export function addPopup(world, x, y, text, color = '#ffffff', duration = 1.45) {
  world.popups.push({
    x,
    y,
    vy: -34,
    text,
    color,
    life: duration,
    maxLife: duration,
  });
}

export function spawnSparks(world, x, y, color, count = 12) {
  for (let i = 0; i < count; i++) {
    const a = world.rng() * Math.PI * 2;
    const spd = randRange(world.rng, 45, 195);
    world.particles.push({
      kind: 'spark',
      x,
      y,
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd,
      life: randRange(world.rng, 0.25, 0.65),
      maxLife: 0.65,
      size: randRange(world.rng, 1.8, 4.2),
      color,
    });
  }
}

export function createWorld(seed = 20261206) {
  const rng = createRng(seed);
  const planets = PLANET_DEFS.map((p) => {
    const remaining = { ...p.deposits };
    return {
      ...p,
      remaining,
      initialTotal: computeBundleUnits(p.deposits),
      discovered: p.id === 'ferros-iv',
      moonAngle: rng() * Math.PI * 2,
    };
  });

  const anomalies = ANOMALY_DEFS.map((a) => ({
    ...a,
    discovered: false,
    collected: false,
    pulse: rng() * Math.PI * 2,
  }));

  const relic = {
    ...RELIC_DEF,
    discovered: false,
    analyzed: false,
    analyzeProgress: 0,
    ringAngle: 0,
  };

  const world = {
    seed,
    rng,
    time: 0,
    elapsed: 0,
    timeLeft: WORLD_CONFIG.missionDurationSec,
    status: 'playing', // 'playing' | 'won' | 'lost'
    failReason: null,
    paused: false,
    showControls: false,
    upgradeMenuOpen: false,
    docked: true,
    wasDocked: true,
    stage: 1,
    deepSpaceUnlocked: false,
    discoveriesCount: 1,
    rescuesCompleted: 0,
    distressCount: 0,
    upgradesPurchased: 0,
    credits: 0,
    delivered: { iron: 0, crystal: 0, rare: 0 },
    deliveredValue: 0,
    upgrades: { cargo: 0, fuel: 0, engine: 0, scanner: 0 },
    station: { ...STATION_DEF, rot: 0 },
    planets,
    relic,
    anomalies,
    asteroids: createAsteroidBelts(),
    ship: {
      x: STATION_DEF.x + 115,
      y: STATION_DEF.y - 35,
      vx: 0,
      vy: 0,
      angle: -0.35,
      radius: 22,
      fuel: UPGRADE_DEFS[1].levels[0],
      maxFuel: UPGRADE_DEFS[1].levels[0],
      hull: WORLD_CONFIG.hullBase,
      maxHull: WORLD_CONFIG.hullBase,
      cargo: { iron: 0, crystal: 0, rare: 0 },
      maxCargo: UPGRADE_DEFS[0].levels[0],
      thrusting: 0,
      turning: 0,
      mining: false,
      miningTarget: null,
      miningBeamColor: '#38e8ff',
      miningAccum: { iron: 0, crystal: 0, rare: 0 },
      miningPopupAccum: { iron: 0, crystal: 0, rare: 0 },
      miningPopupTimer: 0,
      hitCooldown: 0,
      shieldFlash: 0,
      scanCooldown: 0,
      relicOverclock: false,
      barrierWarningCooldown: 0,
    },
    solarWind: {
      state: 'idle',
      timer: EVENT_CONFIG.solarWindFirstSec,
      duration: EVENT_CONFIG.solarWindDurationSec,
      angle: -0.25,
      strength: 0,
    },
    distress: {
      active: false,
      id: '',
      label: '',
      x: 0,
      y: 0,
      timeLeft: 0,
      maxTime: EVENT_CONFIG.distressDurationSec,
      rescueProgress: 0,
      nextSpawnTimer: EVENT_CONFIG.distressFirstSec,
    },
    navTarget: {
      kind: 'planet',
      id: 'cerulea-ring',
      x: PLANET_DEFS[1].x,
      y: PLANET_DEFS[1].y,
      name: PLANET_DEFS[1].name,
      color: '#38e8ff',
    },
    scanWaves: [],
    particles: [],
    popups: [],
    logs: [],
    camera: {
      x: STATION_DEF.x + 120,
      y: STATION_DEF.y - 30,
      shake: 0,
      zoom: 1,
    },
  };

  addLog(world, 'LAUNCH', '#38e8ff', '拾荒号离港自检完成！目标：先上交 150 价值（含 15 晶矿）解锁深空区。');
  addLog(world, 'SCAN', '#f5b971', '近轨雷达已锁定【锈铁星】与【苍蓝环星】，按住 E 采集，按 U 停靠升级。');
  return world;
}

export function planetRemainingUnits(planet) {
  return computeBundleUnits(planet.remaining);
}

export function canAffordUpgrade(world, upgradeId) {
  const def = getUpgradeDef(upgradeId);
  const lvl = world.upgrades[upgradeId];
  if (!def || lvl >= def.costs.length) return false;
  return world.credits >= def.costs[lvl];
}

export function purchaseUpgrade(world, upgradeId, audio) {
  if (!world.docked && !world._allowRemoteUpgrade) {
    addPopup(world, world.ship.x, world.ship.y - 38, '需停靠启航星港后升级', '#fbbf24', 1.4);
    return false;
  }
  const def = getUpgradeDef(upgradeId);
  const lvl = world.upgrades[upgradeId];
  if (!def || lvl >= def.costs.length) return false;
  const cost = def.costs[lvl];
  if (world.credits < cost) {
    addPopup(world, world.ship.x, world.ship.y - 38, `星币不足（需 ${cost}）`, '#fb7185', 1.2);
    return false;
  }

  world.credits -= cost;
  world.upgrades[upgradeId] = lvl + 1;
  world.upgradesPurchased += 1;

  // Apply upgraded caps immediately
  world.ship.maxCargo = getUpgradeStat(world, 'cargo');
  const prevMaxFuel = world.ship.maxFuel;
  world.ship.maxFuel = getUpgradeStat(world, 'fuel');
  world.ship.fuel = Math.min(world.ship.maxFuel, world.ship.fuel + (world.ship.maxFuel - prevMaxFuel) + 25);

  addLog(
    world,
    'UPGRADE',
    def.accent,
    `改装完成：【${def.name}】升至 Lv.${lvl + 2}（${def.levels[lvl + 1]} ${def.unitLabel}）！`
  );
  addPopup(world, world.ship.x, world.ship.y - 44, `${def.name} Lv.${lvl + 2}!`, def.accent, 1.7);
  spawnSparks(world, world.ship.x, world.ship.y, def.accent, 18);
  if (audio) audio.playUpgrade();
  return true;
}

export function checkStageProgression(world, audio) {
  // Stage 1 -> Stage 2: Unlock Deep Space Zone
  const s1 = MISSION_STAGES[0];
  if (world.stage === 1 && world.deliveredValue >= s1.targetValue && world.delivered.crystal >= s1.minCrystal) {
    world.stage = 2;
    world.deepSpaceUnlocked = true;
    world.relic.discovered = true;
    world.navTarget = {
      kind: 'relic',
      id: world.relic.id,
      x: world.relic.x,
      y: world.relic.y,
      name: world.relic.name,
      color: '#e879f9',
    };
    addLog(
      world,
      'UNLOCK',
      '#e879f9',
      '阶段 1 达成！深空电磁封锁已解除！外环稀有矿行星与【古代星门遗迹】已开放！'
    );
    addPopup(world, world.ship.x, world.ship.y - 54, '深空航道已解锁！', '#e879f9', 2.4);
    spawnSparks(world, world.ship.x, world.ship.y, '#e879f9', 26);
    if (audio) audio.playDiscovery();
  }

  // Stage 2 -> Stage 3: Ancient Relic Analyzed
  if (world.stage === 2 && world.relic.analyzed) {
    world.stage = 3;
    const richest = findBestHarvestTarget(world);
    if (richest) {
      world.navTarget = richest;
    }
    addLog(
      world,
      'STAGE 3',
      '#fbbf24',
      '最终阶段：集齐铁≥30、晶≥25、稀≥15 且总上交 ≥ 600 返回启航星港即可凯旋！'
    );
  }

  // Stage 3 -> Victory!
  const s3 = MISSION_STAGES[2];
  if (
    world.stage === 3 &&
    world.deliveredValue >= s3.targetValue &&
    world.delivered.iron >= s3.minIron &&
    world.delivered.crystal >= s3.minCrystal &&
    world.delivered.rare >= s3.minRare
  ) {
    world.status = 'won';
    world.upgradeMenuOpen = false;
    addLog(
      world,
      'VICTORY',
      '#34d399',
      `远征圆满凯旋！总上交价值 ${world.deliveredValue}，探索 ${world.discoveriesCount} 处星体，用时 ${formatMissionClock(world.elapsed)}！`
    );
    if (audio) audio.playVictory();
  }
}

export function findBestHarvestTarget(world) {
  // Prioritize distress beacon if close, or relic in stage 2, otherwise nearest non-depleted accessible planet
  if (world.stage === 2 && !world.relic.analyzed && world.deepSpaceUnlocked) {
    return {
      kind: 'relic',
      id: world.relic.id,
      x: world.relic.x,
      y: world.relic.y,
      name: world.relic.name,
      color: '#e879f9',
    };
  }

  let best = null;
  let bestScore = -Infinity;

  for (const p of world.planets) {
    if (p.zone === 'deep' && !world.deepSpaceUnlocked) continue;
    const remUnits = planetRemainingUnits(p);
    if (remUnits <= 0) continue;
    const remValue = computeBundleValue(p.remaining);
    const dist = Math.hypot(p.x - world.ship.x, p.y - world.ship.y);
    const score = remValue * 3.2 - dist * 0.45;
    if (score > bestScore) {
      bestScore = score;
      best = {
        kind: 'planet',
        id: p.id,
        x: p.x,
        y: p.y,
        name: p.name,
        color: p.atmosphere,
      };
    }
  }
  return best;
}

export function triggerRadarScan(world, audio) {
  if (world.ship.scanCooldown > 0 || world.status !== 'playing') return false;
  const scanDef = getUpgradeDef('scanner');
  const range = getScannerRange(world);
  world.ship.scanCooldown = WORLD_CONFIG.scanCooldownBase * scanDef.cooldownMult[world.upgrades.scanner];

  world.scanWaves.push({
    x: world.ship.x,
    y: world.ship.y,
    radius: 26,
    maxRadius: range,
    alpha: 0.95,
    color: '#38e8ff',
  });

  if (audio) audio.playScanPing();

  let foundSomething = false;
  for (const p of world.planets) {
    if (p.zone === 'deep' && !world.deepSpaceUnlocked) continue;
    const d = Math.hypot(p.x - world.ship.x, p.y - world.ship.y);
    if (d <= range + p.radius && !p.discovered) {
      p.discovered = true;
      world.discoveriesCount += 1;
      foundSomething = true;
      addLog(world, 'PLANET', p.atmosphere, p.discoveryText);
      addPopup(world, p.x, p.y - p.radius - 18, `发现 ${p.name}`, p.atmosphere, 1.9);
    }
  }

  for (const a of world.anomalies) {
    if (a.collected) continue;
    if (a.zone === 'deep' && !world.deepSpaceUnlocked) continue;
    const d = Math.hypot(a.x - world.ship.x, a.y - world.ship.y);
    if (d <= range && !a.discovered) {
      a.discovered = true;
      world.discoveriesCount += 1;
      foundSomething = true;
      addLog(world, 'SIGNAL', '#fbbf24', `雷达捕获隐藏异常信号：【${a.name}】已标定坐标！`);
      addPopup(world, a.x, a.y - 34, `发现 ${a.name}!`, '#fbbf24', 1.9);
    }
  }

  if (world.deepSpaceUnlocked && !world.relic.discovered) {
    const d = Math.hypot(world.relic.x - world.ship.x, world.relic.y - world.ship.y);
    if (d <= range + world.relic.radius) {
      world.relic.discovered = true;
      world.discoveriesCount += 1;
      foundSomething = true;
      addLog(world, 'RELIC', '#e879f9', '深空雷达锁定【古代星门遗迹】！靠近按住 E 进行核心解析。');
    }
  }

  // If nav target is missing or depleted, lock nearest rich target
  let needNewNav = !world.navTarget;
  if (world.navTarget && world.navTarget.kind === 'planet') {
    const cur = world.planets.find((p) => p.id === world.navTarget.id);
    if (!cur || planetRemainingUnits(cur) <= 0) needNewNav = true;
  }
  if (needNewNav) {
    const target = findBestHarvestTarget(world);
    if (target) {
      world.navTarget = target;
      addPopup(world, world.ship.x, world.ship.y - 42, `导航锁定：${target.name}`, target.color, 1.4);
    }
  } else if (foundSomething && audio) {
    audio.playDiscovery();
  }

  return true;
}

export function setNavTargetAtWorldPos(world, wx, wy) {
  // Check station
  if (Math.hypot(wx - world.station.x, wy - world.station.y) <= world.station.radius + 45) {
    world.navTarget = {
      kind: 'station',
      id: world.station.id,
      x: world.station.x,
      y: world.station.y,
      name: world.station.name,
      color: '#34d399',
    };
    addPopup(world, world.station.x, world.station.y - 68, '导航：启航星港', '#34d399', 1.2);
    return true;
  }

  // Check distress beacon
  if (world.distress.active && Math.hypot(wx - world.distress.x, wy - world.distress.y) <= 68) {
    world.navTarget = {
      kind: 'distress',
      id: world.distress.id,
      x: world.distress.x,
      y: world.distress.y,
      name: world.distress.label,
      color: '#f43f5e',
    };
    addPopup(world, world.distress.x, world.distress.y - 40, `导航：${world.distress.label}`, '#f43f5e', 1.2);
    return true;
  }

  // Check relic
  if (world.deepSpaceUnlocked && Math.hypot(wx - world.relic.x, wy - world.relic.y) <= world.relic.radius + 42) {
    world.navTarget = {
      kind: 'relic',
      id: world.relic.id,
      x: world.relic.x,
      y: world.relic.y,
      name: world.relic.name,
      color: '#e879f9',
    };
    addPopup(world, world.relic.x, world.relic.y - 60, `导航：${world.relic.name}`, '#e879f9', 1.2);
    return true;
  }

  // Check anomalies
  for (const a of world.anomalies) {
    if (a.collected || !a.discovered) continue;
    if (Math.hypot(wx - a.x, wy - a.y) <= a.radius + 36) {
      world.navTarget = {
        kind: 'anomaly',
        id: a.id,
        x: a.x,
        y: a.y,
        name: a.name,
        color: '#fbbf24',
      };
      addPopup(world, a.x, a.y - 38, `导航：${a.name}`, '#fbbf24', 1.2);
      return true;
    }
  }

  // Check planets
  for (const p of world.planets) {
    if (Math.hypot(wx - p.x, wy - p.y) <= p.radius + 46) {
      if (p.zone === 'deep' && !world.deepSpaceUnlocked) {
        addPopup(world, p.x, p.y - p.radius - 16, '深空区未解锁（需先上交 150）', '#fb7185', 1.6);
        return false;
      }
      world.navTarget = {
        kind: 'planet',
        id: p.id,
        x: p.x,
        y: p.y,
        name: p.name,
        color: p.atmosphere,
      };
      addPopup(world, p.x, p.y - p.radius - 18, `导航锁定：${p.name}`, p.atmosphere, 1.3);
      return true;
    }
  }

  return false;
}

function handleStationDocking(world, audio) {
  const ship = world.ship;
  const distToStation = Math.hypot(ship.x - world.station.x, ship.y - world.station.y);
  const isNowDocked = distToStation <= world.station.dockRadius;
  world.docked = isNowDocked;

  if (!isNowDocked) {
    if (world.wasDocked) {
      world.wasDocked = false;
    }
    return;
  }

  // Gentle station magnetic assist & refill fuel/hull continuously while docked
  ship.fuel = Math.min(ship.maxFuel, ship.fuel + 95 * (1 / 60));
  ship.hull = Math.min(ship.maxHull, ship.hull + 65 * (1 / 60));

  const cargoUnits = computeBundleUnits(ship.cargo);
  if (cargoUnits > 0) {
    const iron = Math.floor(ship.cargo.iron);
    const crystal = Math.floor(ship.cargo.crystal);
    const rare = Math.floor(ship.cargo.rare);
    const value = computeBundleValue({ iron, crystal, rare });

    world.delivered.iron += iron;
    world.delivered.crystal += crystal;
    world.delivered.rare += rare;
    world.deliveredValue += value;
    world.credits += value;

    ship.cargo.iron = 0;
    ship.cargo.crystal = 0;
    ship.cargo.rare = 0;
    ship.fuel = ship.maxFuel;
    ship.hull = ship.maxHull;

    const parts = [];
    if (iron > 0) parts.push(`铁矿 ${iron}`);
    if (crystal > 0) parts.push(`晶矿 ${crystal}`);
    if (rare > 0) parts.push(`稀有矿 ${rare}`);

    addLog(
      world,
      'DELIVER',
      '#34d399',
      `停靠卸货：${parts.join(' + ')}，入账 +${value} 价值（累计 ${world.deliveredValue}）并已补满油/修船！`
    );
    addPopup(world, world.station.x, world.station.y - 80, `卸货成功 +${value} 星币！`, '#34d399', 2.0);
    spawnSparks(world, world.station.x, world.station.y, '#34d399', 22);
    if (audio) audio.playDockDeliver();

    checkStageProgression(world, audio);
  } else if (!world.wasDocked) {
    ship.fuel = ship.maxFuel;
    ship.hull = ship.maxHull;
    addPopup(world, world.station.x, world.station.y - 76, '已补满燃料与船体 · 按 U 升级', '#38e8ff', 1.6);
  }
  world.wasDocked = true;
}

function handleHarvesting(world, dt, minePressed, audio) {
  const ship = world.ship;
  ship.mining = false;
  ship.miningTarget = null;

  if (!minePressed || world.status !== 'playing') {
    ship.miningPopupTimer = 0;
    return;
  }

  // 1. Check Ancient Astral Relic (Stage 2+)
  if (world.deepSpaceUnlocked && !world.relic.analyzed) {
    const dRelic = Math.hypot(ship.x - world.relic.x, ship.y - world.relic.y);
    if (dRelic <= world.relic.radius + WORLD_CONFIG.harvestRangeMargin + 24) {
      ship.mining = true;
      ship.miningTarget = {
        kind: 'relic',
        x: world.relic.x,
        y: world.relic.y,
        radius: world.relic.radius,
        name: world.relic.name,
        progress: world.relic.analyzeProgress,
      };
      ship.miningBeamColor = '#e879f9';

      // Tractor hover stabilization
      ship.vx *= Math.exp(-WORLD_CONFIG.tractorDamping * dt);
      ship.vy *= Math.exp(-WORLD_CONFIG.tractorDamping * dt);
      ship.angle = Math.atan2(world.relic.y - ship.y, world.relic.x - ship.x);

      world.relic.discovered = true;
      world.relic.analyzeProgress = Math.min(1, world.relic.analyzeProgress + dt / world.relic.analyzeTime);

      if (world.rng() < 0.55) {
        spawnOreMote(world, world.relic.x, world.relic.y, ship.x, ship.y, '#e879f9');
      }

      if (world.relic.analyzeProgress >= 1) {
        world.relic.analyzed = true;
        ship.relicOverclock = true;
        world.credits += world.relic.bonusCredits;
        const room = Math.max(0, ship.maxCargo - computeBundleUnits(ship.cargo));
        let rem = room;
        const rAdd = Math.min(rem, world.relic.reward.rare);
        rem -= rAdd;
        const cAdd = Math.min(rem, world.relic.reward.crystal);
        rem -= cAdd;
        const iAdd = Math.min(rem, world.relic.reward.iron);
        ship.cargo.rare += rAdd;
        ship.cargo.crystal += cAdd;
        ship.cargo.iron += iAdd;

        addLog(world, 'RELIC', '#e879f9', world.relic.discoveryText);
        addPopup(world, world.relic.x, world.relic.y - 64, '遗迹解析完成！采集速度 +40%！', '#e879f9', 2.5);
        spawnSparks(world, world.relic.x, world.relic.y, '#e879f9', 30);
        if (audio) audio.playDiscovery();
        checkStageProgression(world, audio);
      }
      return;
    }
  }

  // 2. Check Hidden Anomalies
  for (const a of world.anomalies) {
    if (a.collected) continue;
    if (a.zone === 'deep' && !world.deepSpaceUnlocked) continue;
    const da = Math.hypot(ship.x - a.x, ship.y - a.y);
    if (da <= a.radius + WORLD_CONFIG.harvestRangeMargin) {
      a.discovered = true;
      a.collected = true;
      world.credits += a.bonusCredits;
      const room = Math.max(0, ship.maxCargo - computeBundleUnits(ship.cargo));
      let rem = room;
      const rAdd = Math.min(rem, a.reward.rare);
      rem -= rAdd;
      const cAdd = Math.min(rem, a.reward.crystal);
      rem -= cAdd;
      const iAdd = Math.min(rem, a.reward.iron);
      ship.cargo.rare += rAdd;
      ship.cargo.crystal += cAdd;
      ship.cargo.iron += iAdd;

      if (a.id === 'ancient-probe') {
        ship.fuel = ship.maxFuel;
        for (const p of world.planets) p.discovered = true;
      }

      addLog(world, 'SALVAGE', '#fbbf24', a.discoveryText);
      addPopup(world, a.x, a.y - 36, `打捞成功 +${a.bonusCredits} 星币!`, '#fbbf24', 2.0);
      spawnSparks(world, a.x, a.y, '#fbbf24', 24);
      if (audio) audio.playDiscovery();
      return;
    }
  }

  // 3. Check Nearest Harvestable Planet in Range
  let targetPlanet = null;
  let nearestEdgeDist = Infinity;
  for (const p of world.planets) {
    if (p.zone === 'deep' && !world.deepSpaceUnlocked) continue;
    if (planetRemainingUnits(p) <= 0) continue;
    const edgeDist = Math.hypot(ship.x - p.x, ship.y - p.y) - p.radius;
    if (edgeDist <= WORLD_CONFIG.harvestRangeMargin && edgeDist < nearestEdgeDist) {
      nearestEdgeDist = edgeDist;
      targetPlanet = p;
    }
  }

  if (!targetPlanet) return;

  const cargoUsed = computeBundleUnits(ship.cargo);
  if (cargoUsed >= ship.maxCargo) {
    if (ship.miningPopupTimer <= 0) {
      addPopup(world, ship.x, ship.y - 40, '货舱已满！请返回启航星港卸货', '#fbbf24', 1.4);
      ship.miningPopupTimer = 1.2;
    }
    ship.miningPopupTimer -= dt;
    return;
  }

  if (!targetPlanet.discovered) {
    targetPlanet.discovered = true;
    world.discoveriesCount += 1;
    addLog(world, 'PLANET', targetPlanet.atmosphere, targetPlanet.discoveryText);
  }

  // Tractor lock stabilizes drift & faces the planet cleanly
  ship.vx *= Math.exp(-WORLD_CONFIG.tractorDamping * dt);
  ship.vy *= Math.exp(-WORLD_CONFIG.tractorDamping * dt);
  const dx = targetPlanet.x - ship.x;
  const dy = targetPlanet.y - ship.y;
  const dist = Math.hypot(dx, dy);
  const idealDist = targetPlanet.radius + 54;
  if (dist > 0.1) {
    const pull = clamp((dist - idealDist) * 1.4, -40, 55);
    ship.vx += (dx / dist) * pull * dt;
    ship.vy += (dy / dist) * pull * dt;
    ship.angle = Math.atan2(dy, dx);
  }

  // Extract ore weighted toward higher-value remaining veins
  const rate = getHarvestSpeed(world);
  const spaceLeft = ship.maxCargo - cargoUsed;
  const remTotal = planetRemainingUnits(targetPlanet);
  const extractUnits = Math.min(rate * dt, spaceLeft, remTotal);

  const weights = {
    rare: targetPlanet.remaining.rare * 2.2,
    crystal: targetPlanet.remaining.crystal * 1.45,
    iron: targetPlanet.remaining.iron * 1.0,
  };
  const weightSum = weights.rare + weights.crystal + weights.iron;

  let dominantKey = 'iron';
  if (targetPlanet.remaining.rare > 0) dominantKey = 'rare';
  else if (targetPlanet.remaining.crystal > 0) dominantKey = 'crystal';

  if (weightSum > 0) {
    for (const key of RESOURCE_KEYS) {
      if (targetPlanet.remaining[key] <= 0) continue;
      const share = Math.min(targetPlanet.remaining[key], extractUnits * (weights[key] / weightSum));
      ship.miningAccum[key] += share;
      while (ship.miningAccum[key] >= 1 && targetPlanet.remaining[key] >= 1 && computeBundleUnits(ship.cargo) < ship.maxCargo) {
        ship.miningAccum[key] -= 1;
        targetPlanet.remaining[key] -= 1;
        ship.cargo[key] += 1;
        ship.miningPopupAccum[key] += 1;
      }
    }
  }

  ship.miningPopupTimer += dt;
  if (ship.miningPopupTimer >= 0.42) {
    ship.miningPopupTimer = 0;
    let offsetY = 0;
    for (const key of ['rare', 'crystal', 'iron']) {
      const gained = ship.miningPopupAccum[key];
      if (gained > 0) {
        const res = RESOURCES[key];
        addPopup(
          world,
          (ship.x + targetPlanet.x) * 0.5 + randRange(world.rng, -18, 18),
          (ship.y + targetPlanet.y) * 0.5 - 20 - offsetY,
          `+${gained} ${res.name}`,
          res.color,
          1.25
        );
        if (audio) audio.playOrePickup(key);
        ship.miningPopupAccum[key] = 0;
        offsetY += 20;
      }
    }
  }

  // Spawn luminous ore particles flowing from planet surface into ship cargo bay
  if (world.rng() < 0.68) {
    const sx = targetPlanet.x - (dx / dist) * targetPlanet.radius * 0.85;
    const sy = targetPlanet.y - (dy / dist) * targetPlanet.radius * 0.85;
    spawnOreMote(world, sx, sy, ship.x, ship.y, RESOURCES[dominantKey].color);
  }

  const harvestedRatio = 1 - planetRemainingUnits(targetPlanet) / Math.max(1, targetPlanet.initialTotal);
  ship.mining = true;
  ship.miningBeamColor = RESOURCES[dominantKey].color;
  ship.miningTarget = {
    kind: 'planet',
    id: targetPlanet.id,
    x: targetPlanet.x,
    y: targetPlanet.y,
    radius: targetPlanet.radius,
    name: targetPlanet.name,
    progress: harvestedRatio,
    remaining: planetRemainingUnits(targetPlanet),
  };

  if (planetRemainingUnits(targetPlanet) <= 0) {
    addLog(world, 'DEPLETED', targetPlanet.atmosphere, `【${targetPlanet.name}】矿脉已全部采空！请前往下一颗星体。`);
    if (world.navTarget && world.navTarget.id === targetPlanet.id) {
      const next = findBestHarvestTarget(world);
      world.navTarget = next;
    }
  }
}

function spawnOreMote(world, fromX, fromY, toX, toY, color) {
  const dx = toX - fromX;
  const dy = toY - fromY;
  const life = randRange(world.rng, 0.34, 0.56);
  const perpX = -dy * randRange(world.rng, -0.32, 0.32);
  const perpY = dx * randRange(world.rng, -0.32, 0.32);
  world.particles.push({
    kind: 'ore',
    x: fromX + randRange(world.rng, -12, 12),
    y: fromY + randRange(world.rng, -12, 12),
    vx: (dx + perpX) / life,
    vy: (dy + perpY) / life,
    life,
    maxLife: life,
    size: randRange(world.rng, 2.8, 5.2),
    color,
  });
}

export function stepWorld(world, dt, input, audio = null) {
  if (world.paused || world.status !== 'playing') return;

  world.time += dt;
  world.elapsed += dt;
  world.timeLeft = Math.max(0, WORLD_CONFIG.missionDurationSec - world.elapsed);

  if (world.timeLeft <= 0) {
    world.status = 'lost';
    world.failReason = 'time';
    addLog(world, 'TIMEOUT', '#fb7185', '远征窗口耗尽！未能在规定时间内完成 600 价值目标，按 R 重开。');
    if (audio) audio.playDefeat();
    return;
  }

  const ship = world.ship;
  const engineDef = getUpgradeDef('engine');
  const fuelDef = getUpgradeDef('fuel');
  const engineLvl = world.upgrades.engine;
  const fuelLvl = world.upgrades.fuel;

  // Rotate station, moons, and relic rings
  world.station.rot += dt * 0.28;
  world.relic.ringAngle += dt * 0.85;
  for (const p of world.planets) {
    if (p.hasMoon) p.moonAngle += p.moonSpeed * dt;
  }
  for (const a of world.anomalies) {
    a.pulse += dt * 2.4;
  }

  // Cooldowns
  if (ship.scanCooldown > 0) ship.scanCooldown = Math.max(0, ship.scanCooldown - dt);
  if (ship.barrierWarningCooldown > 0) ship.barrierWarningCooldown = Math.max(0, ship.barrierWarningCooldown - dt);

  // Ship Steering & Newtonian Thrust
  const turn = clamp(input.turn || 0, -1, 1);
  const thrustReq = clamp(input.thrust || 0, -0.5, 1);
  ship.turning = turn;
  ship.angle += turn * WORLD_CONFIG.angularSpeed * dt;

  const hasFuel = ship.fuel > 0.05;
  const fuelFactor = hasFuel ? 1.0 : 0.32; // Emergency micro-thrusters prevent soft-lock
  const windBoost = world.solarWind.state === 'active' ? EVENT_CONFIG.solarWindThrustBonus : 1.0;
  const accel = engineDef.thrust[engineLvl] * fuelFactor * windBoost;

  if (Math.abs(thrustReq) > 0.02) {
    ship.vx += Math.cos(ship.angle) * accel * thrustReq * dt;
    ship.vy += Math.sin(ship.angle) * accel * thrustReq * dt;
    ship.thrusting = Math.max(0, thrustReq);

    if (hasFuel && !world.docked) {
      const burn = Math.abs(thrustReq) * 5.6 * fuelDef.burnMult[fuelLvl] * dt;
      ship.fuel = Math.max(0, ship.fuel - burn);
    }

    // Spawn luminous plasma exhaust particles
    if (thrustReq > 0.1 && world.particles.length < 420) {
      const rearX = ship.x - Math.cos(ship.angle) * 28;
      const rearY = ship.y - Math.sin(ship.angle) * 28;
      const exhaustCount = world.solarWind.state === 'active' ? 3 : 2;
      for (let i = 0; i < exhaustCount; i++) {
        const spread = randRange(world.rng, -0.34, 0.34);
        const speed = randRange(world.rng, 115, 225);
        const exAng = ship.angle + Math.PI + spread;
        world.particles.push({
          kind: 'exhaust',
          x: rearX + randRange(world.rng, -4, 4),
          y: rearY + randRange(world.rng, -4, 4),
          vx: ship.vx * 0.25 + Math.cos(exAng) * speed,
          vy: ship.vy * 0.25 + Math.sin(exAng) * speed,
          life: randRange(world.rng, 0.22, 0.52),
          maxLife: 0.52,
          size: randRange(world.rng, 3.0, 6.8),
          color:
            world.solarWind.state === 'active'
              ? i === 0
                ? '#fef08a'
                : '#fb923c'
              : i === 0
                ? '#e0f2fe'
                : '#38e8ff',
        });
      }
    }
  } else {
    ship.thrusting = 0;
  }

  // Space inertia + subtle inertial damper & speed cap
  const maxSpeed = engineDef.levels[engineLvl] * (world.solarWind.state === 'active' ? 1.24 : 1.0);
  const drag = Math.pow(WORLD_CONFIG.baseDrag, dt * 60);
  ship.vx *= drag;
  ship.vy *= drag;
  const spd = Math.hypot(ship.vx, ship.vy);
  if (spd > maxSpeed) {
    ship.vx = (ship.vx / spd) * maxSpeed;
    ship.vy = (ship.vy / spd) * maxSpeed;
  }

  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  // World bounds soft reflection
  const boundX = WORLD_CONFIG.halfWidth - 90;
  const boundY = WORLD_CONFIG.halfHeight - 90;
  if (Math.abs(ship.x) > boundX) {
    ship.x = Math.sign(ship.x) * boundX;
    ship.vx *= -0.45;
  }
  if (Math.abs(ship.y) > boundY) {
    ship.y = Math.sign(ship.y) * boundY;
    ship.vy *= -0.45;
  }

  // Deep Space Electromagnetic Barrier (locked until Stage 1 delivered)
  if (!world.deepSpaceUnlocked) {
    const radialDist = Math.hypot(ship.x, ship.y);
    if (radialDist > WORLD_CONFIG.deepSpaceRadius) {
      const nx = ship.x / radialDist;
      const ny = ship.y / radialDist;
      ship.x = nx * WORLD_CONFIG.deepSpaceRadius;
      ship.y = ny * WORLD_CONFIG.deepSpaceRadius;
      ship.vx -= nx * 160;
      ship.vy -= ny * 160;
      if (ship.barrierWarningCooldown <= 0) {
        ship.barrierWarningCooldown = 2.4;
        addPopup(world, ship.x, ship.y - 40, '深空屏障封锁：先上交 150 解锁！', '#e879f9', 1.7);
      }
    }
  }

  // Proximity auto-discovery for nearby planets & anomalies
  for (const p of world.planets) {
    if (p.zone === 'deep' && !world.deepSpaceUnlocked) continue;
    if (!p.discovered && Math.hypot(ship.x - p.x, ship.y - p.y) <= p.radius + 230) {
      p.discovered = true;
      world.discoveriesCount += 1;
      addLog(world, 'PLANET', p.atmosphere, p.discoveryText);
      addPopup(world, p.x, p.y - p.radius - 18, `发现 ${p.name}`, p.atmosphere, 1.8);
      if (audio) audio.playDiscovery();
    }
    // Gentle planet surface collision push-out (don't overlap planet core)
    const pdx = ship.x - p.x;
    const pdy = ship.y - p.y;
    const pdist = Math.hypot(pdx, pdy);
    const minSurface = p.radius + ship.radius + 8;
    if (pdist < minSurface && pdist > 0.01) {
      ship.x = p.x + (pdx / pdist) * minSurface;
      ship.y = p.y + (pdy / pdist) * minSurface;
      ship.vx *= 0.5;
      ship.vy *= 0.5;
    }
  }

  // Station Docking & Delivery
  handleStationDocking(world, audio);

  // Mining Tractor Beam / Relic Analysis / Anomaly Salvage
  handleHarvesting(world, dt, Boolean(input.mine), audio);

  // Dynamic Hazards & Cosmic Events
  updateAsteroidBelts(world, dt, audio, addLog, addPopup, spawnSparks);
  updateSolarWindEvent(world, dt, audio, addLog, addPopup);
  updateDistressEvent(world, dt, input, audio, addLog, addPopup, spawnSparks);

  // Update Scan Waves
  for (let i = world.scanWaves.length - 1; i >= 0; i--) {
    const w = world.scanWaves[i];
    w.radius += (w.maxRadius / WORLD_CONFIG.scanWaveDuration) * dt;
    w.alpha = clamp(1 - w.radius / w.maxRadius, 0, 1);
    if (w.radius >= w.maxRadius) world.scanWaves.splice(i, 1);
  }

  // Update Particles
  for (let i = world.particles.length - 1; i >= 0; i--) {
    const pt = world.particles[i];
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.life -= dt;
    if (pt.life <= 0) world.particles.splice(i, 1);
  }

  // Update Floating Popups
  for (let i = world.popups.length - 1; i >= 0; i--) {
    const pop = world.popups[i];
    pop.y += pop.vy * dt;
    pop.life -= dt;
    if (pop.life <= 0) world.popups.splice(i, 1);
  }

  // Smooth Camera Follow with slight velocity look-ahead
  const targetCamX = ship.x + ship.vx * 0.24;
  const targetCamY = ship.y + ship.vy * 0.24;
  const camLerp = 1 - Math.exp(-5.4 * dt);
  world.camera.x += (targetCamX - world.camera.x) * camLerp;
  world.camera.y += (targetCamY - world.camera.y) * camLerp;
  if (world.camera.shake > 0) {
    world.camera.shake = Math.max(0, world.camera.shake - dt * 28);
  }

  // Update WebAudio continuous synth loops
  if (audio) {
    audio.updateLoops(ship.thrusting, ship.mining, world.solarWind.strength, dt);
  }
}
