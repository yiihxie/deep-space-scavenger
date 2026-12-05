// Deep Space Scavenger: the world and its rules.
// Owns the ship, the planets, fuel, cargo, the clock, the discovery log and
// every win/lose condition. Rendering never touches this; it only reads it.

import {
  WORLD_WIDTH, WORLD_HEIGHT, WORLD_SEED, SHIP, MISSION,
  HOME_BASE, PLANETS, SITES, LOG_LINES,
} from './config.js';
import { createRng } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_WIN = 'win';
export const SCREEN_OVER = 'over';

export const EVENT_NONE = 0;
export const EVENT_DISCOVER = 1;
export const EVENT_HARVEST = 2;
export const EVENT_DOCK = 4;
export const EVENT_WIN = 8;
export const EVENT_OVER = 16;
export const EVENT_SCAN = 32;

/** Build a fresh world: seeded starfield, nebulae, planets and sites. */
export function createWorld(seed = WORLD_SEED) {
  const rng = createRng(seed);
  const stars = [];
  for (let layer = 0; layer < 3; layer += 1) {
    const count = [420, 260, 130][layer];
    for (let i = 0; i < count; i += 1) {
      stars.push({
        x: rng.range(0, WORLD_WIDTH),
        y: rng.range(0, WORLD_HEIGHT),
        r: rng.range(0.6, 1.4 + layer * 0.7),
        twinkle: rng.range(0, Math.PI * 2),
        layer,
      });
    }
  }
  const nebulae = [];
  const nebulaColors = ['#3a2a6e', '#123f5c', '#5c1f4d', '#1d4a3a'];
  for (let i = 0; i < 9; i += 1) {
    nebulae.push({
      x: rng.range(300, WORLD_WIDTH - 300),
      y: rng.range(300, WORLD_HEIGHT - 300),
      r: rng.range(320, 640),
      color: nebulaColors[i % nebulaColors.length],
    });
  }
  return {
    seed,
    stars,
    nebulae,
    time: 0,
    screen: SCREEN_TITLE,
    ship: {
      x: HOME_BASE.x + HOME_BASE.radius + 70,
      y: HOME_BASE.y,
      vx: 0,
      vy: 0,
      angle: 0,
      thrusting: false,
    },
    fuel: SHIP.fuelMax,
    cargo: 0,
    deposited: 0,
    discoveries: 0,
    planets: PLANETS.map((p) => ({ ...p, remaining: p.total, discovered: false })),
    sites: SITES.map((s) => ({ ...s, found: false })),
    log: [],
    target: null,
    harvest: null,
    scan: null,
    scanCooldown: 0,
    message: '',
    messageUntil: 0,
    docked: false,
    lastDockLog: null,
    strandedAt: null,
  };
}

/** Append a line to the discovery log, stamped with the mission clock. */
export function addLog(world, text) {
  const minutes = Math.floor(world.time / 60);
  const seconds = Math.floor(world.time % 60);
  const stamp = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  world.log.push({ stamp, text });
  if (world.log.length > 40) world.log.shift();
}

/** A flash message in the middle of the screen for a few seconds. */
export function flashMessage(world, text, seconds = 3) {
  world.message = text;
  world.messageUntil = world.time + seconds;
}

function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** The nearest planet or site to the ship, and how far away it is. Bodies with
 * nothing left to take are skipped while any harvestable body remains. */
export function nearestBody(world) {
  const usable = (body) => (body.remaining !== undefined ? body.remaining > 0 : !body.found);
  let best = null;
  let bestDist = Infinity;
  let fallback = null;
  let fallbackDist = Infinity;
  for (const planet of world.planets) {
    const d = distance(world.ship.x, world.ship.y, planet.x, planet.y) - planet.radius;
    if (d < fallbackDist) {
      fallbackDist = d;
      fallback = planet;
    }
    if (!usable(planet)) continue;
    if (d < bestDist) {
      bestDist = d;
      best = planet;
    }
  }
  for (const site of world.sites) {
    const d = distance(world.ship.x, world.ship.y, site.x, site.y) - site.radius;
    if (d < fallbackDist) {
      fallbackDist = d;
      fallback = site;
    }
    if (!usable(site)) continue;
    if (d < bestDist) {
      bestDist = d;
      best = site;
    }
  }
  if (best === null) return { body: fallback, gap: fallbackDist };
  return { body: best, gap: bestDist };
}

/** Start the run: title screen gives way to play. */
export function startRun(world) {
  world.screen = SCREEN_PLAY;
  world.time = 0;
  addLog(world, LOG_LINES.launch);
  addLog(world, LOG_LINES.goal);
  addLog(world, LOG_LINES.scanHint);
}

/** Reset the world to a fresh run, keeping the same seed. */
export function resetWorld(world) {
  const fresh = createWorld(world.seed);
  for (const key of Object.keys(fresh)) world[key] = fresh[key];
  startRun(world);
}

/**
 * One fixed step of the simulation. `input` is { thrustX, thrustY, harvest,
 * scan, target } from input.js. Returns an event bitmask for sounds.
 */
export function stepWorld(world, input, dt) {
  if (world.screen !== SCREEN_PLAY) return EVENT_NONE;
  let events = EVENT_NONE;
  world.time += dt;
  const ship = world.ship;

  // --- steering: thrust with inertia, drag, a speed cap ---
  const thrusting = (input.thrustX !== 0 || input.thrustY !== 0) && world.fuel > 0;
  ship.thrusting = thrusting;
  if (thrusting) {
    const len = Math.hypot(input.thrustX, input.thrustY) || 1;
    ship.vx += (input.thrustX / len) * SHIP.thrustAccel * dt;
    ship.vy += (input.thrustY / len) * SHIP.thrustAccel * dt;
    ship.angle = Math.atan2(input.thrustY, input.thrustX);
    world.fuel = Math.max(0, world.fuel - SHIP.fuelBurnThrust * dt);
  }
  const dragFactor = Math.max(0, 1 - SHIP.drag * dt);
  ship.vx *= dragFactor;
  ship.vy *= dragFactor;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  ship.x = Math.max(40, Math.min(WORLD_WIDTH - 40, ship.x));
  ship.y = Math.max(40, Math.min(WORLD_HEIGHT - 40, ship.y));

  // --- scan pulse: highlights the nearest unvisited body ---
  world.scanCooldown = Math.max(0, world.scanCooldown - dt);
  if (input.scan && world.scanCooldown <= 0) {
    world.scanCooldown = MISSION.scanCooldownSeconds;
    const { body } = nearestBody(world);
    world.scan = { x: body.x, y: body.y, radius: body.radius, age: 0 };
    events |= EVENT_SCAN;
    addLog(world, `扫描：最近的是 ${body.name}（${body.resource}），${Math.round(distance(ship.x, ship.y, body.x, body.y))} 米外。`);
  }
  if (world.scan) {
    world.scan.age += dt;
    if (world.scan.age > 2.2) world.scan = null;
  }

  // --- docking at home base: refuel and unload, for free ---
  const baseDist = distance(ship.x, ship.y, HOME_BASE.x, HOME_BASE.y);
  const docked = baseDist < HOME_BASE.radius + MISSION.dockRadius && speed < MISSION.dockSpeed;
  if (docked && !world.docked) {
    events |= EVENT_DOCK;
    if (world.time - (world.lastDockLog ?? -99) > 10) {
      addLog(world, LOG_LINES.docked);
      world.lastDockLog = world.time;
    }
  }
  world.docked = docked;
  if (docked) {
    if (world.cargo > 0) {
      const unloaded = Math.floor(world.cargo);
      world.deposited += unloaded;
      addLog(world, `卸载 ${unloaded} 单位资源，已上交 ${Math.floor(world.deposited)} / ${MISSION.goalDeposit}。`);
      world.cargo = 0;
    }
    world.fuel = Math.min(SHIP.fuelMax, world.fuel + MISSION.refuelRate * dt);
  }

  // --- harvesting: hold E near a planet or a site ---
  const { body, gap } = nearestBody(world);
  const inRange = body !== null && gap < 90;
  if (inRange && body !== null && !body.discovered) {
    body.discovered = true;
    world.discoveries += 1;
    events |= EVENT_DISCOVER;
    addLog(world, `发现 ${body.name}：${body.blurb}`);
    if (body.bonus !== undefined) {
      const room = SHIP.cargoMax - world.cargo;
      const take = Math.min(body.bonus, room);
      world.cargo += take;
      body.found = true;
      addLog(world, `打捞 ${body.resource} +${take}（${body.name} 已清空）。`);
    }
  }
  if (inRange && input.harvest && body !== null && body.remaining !== undefined && body.remaining > 0 && world.cargo < SHIP.cargoMax) {
    // The harvester's tractor lock holds the ship steady while it mines.
    const lock = Math.max(0, 1 - 3 * dt);
    ship.vx *= lock;
    ship.vy *= lock;
    const rate = MISSION.harvestRate * dt;
    const take = Math.min(rate, body.remaining, SHIP.cargoMax - world.cargo);
    body.remaining -= take;
    world.cargo += take;
    world.fuel = Math.max(0, world.fuel - SHIP.fuelBurnHarvest * dt);
    world.harvest = { body, progress: 1 - body.remaining / body.total };
    events |= EVENT_HARVEST;
    if (body.remaining <= 0) {
      addLog(world, `${body.name} 已采空：共获 ${body.total} 单位${body.resource}。`);
      flashMessage(world, `${body.name} 采空了，去下一颗行星吧`, 3);
    }
    if (world.cargo >= SHIP.cargoMax) {
      addLog(world, LOG_LINES.full);
      flashMessage(world, '货舱已满！回启航站卸载', 3);
    }
  } else {
    world.harvest = null;
  }

  // --- the clock and the end of the run ---
  if (world.deposited >= MISSION.goalDeposit) {
    world.screen = SCREEN_WIN;
    events |= EVENT_WIN;
    addLog(world, LOG_LINES.win);
    return events;
  }
  if (world.time >= MISSION.timeLimitSeconds) {
    world.screen = SCREEN_OVER;
    events |= EVENT_OVER;
    addLog(world, LOG_LINES.timeout);
    return events;
  }
  if (world.fuel <= 0 && !docked) {
    if (world.strandedAt === null) {
      world.strandedAt = world.time;
      flashMessage(world, '警告：燃料耗尽！', 4);
    } else if (world.time - world.strandedAt > 6 && speed < 8) {
      world.screen = SCREEN_OVER;
      events |= EVENT_OVER;
      addLog(world, LOG_LINES.stranded);
      return events;
    }
  } else {
    world.strandedAt = null;
  }
  return events;
}

/** Where the camera should centre, clamped to the world. */
export function cameraFor(world, viewWidth, viewHeight) {
  const x = Math.max(viewWidth / 2, Math.min(WORLD_WIDTH - viewWidth / 2, world.ship.x));
  const y = Math.max(viewHeight / 2, Math.min(WORLD_HEIGHT - viewHeight / 2, world.ship.y));
  return { x, y };
}
