// Automated Headless Playthrough Verification (?selftest=1)
// Drives the real physics, scanning, harvesting, station docking, upgrades,
// deep-space unlocking, relic analysis, and multi-resource victory without shortcuts.

import { WORLD_CONFIG, MISSION_STAGES, computeBundleUnits, computeBundleValue } from './config.js';
import {
  createWorld,
  stepWorld,
  triggerRadarScan,
  purchaseUpgrade,
  planetRemainingUnits,
} from './world.js';

function normalizeAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function chooseAutopilotGoal(world) {
  const ship = world.ship;
  const cargoUnits = computeBundleUnits(ship.cargo);
  const cargoValue = computeBundleValue(ship.cargo);

  // Return to station if hull low, fuel low, cargo nearly full, or cargo completes current stage
  const s1 = MISSION_STAGES[0];
  const s3 = MISSION_STAGES[2];
  const readyForStage1 =
    world.stage === 1 &&
    world.deliveredValue + cargoValue >= s1.targetValue &&
    world.delivered.crystal + ship.cargo.crystal >= s1.minCrystal;
  const readyForVictory =
    world.stage === 3 &&
    world.deliveredValue + cargoValue >= s3.targetValue &&
    world.delivered.iron + ship.cargo.iron >= s3.minIron &&
    world.delivered.crystal + ship.cargo.crystal >= s3.minCrystal &&
    world.delivered.rare + ship.cargo.rare >= s3.minRare;

  if (
    cargoUnits >= ship.maxCargo - 2 ||
    ship.fuel < ship.maxFuel * 0.24 ||
    ship.hull < 45 ||
    (cargoUnits > 0 && (readyForStage1 || readyForVictory))
  ) {
    return { kind: 'station', x: world.station.x, y: world.station.y, stopRadius: 90 };
  }

  // Stage 2 priority: analyze Ancient Astral Relic
  if (world.stage === 2 && world.deepSpaceUnlocked && !world.relic.analyzed) {
    return {
      kind: 'relic',
      x: world.relic.x,
      y: world.relic.y,
      stopRadius: world.relic.radius + 58,
      mine: true,
    };
  }

  // Rescue nearby distress beacon when convenient
  if (world.distress.active && world.distress.timeLeft > 12) {
    const dd = Math.hypot(world.distress.x - ship.x, world.distress.y - ship.y);
    if (dd < 780) {
      return { kind: 'distress', x: world.distress.x, y: world.distress.y, stopRadius: 65, mine: true };
    }
  }

  // Choose needed mineral priority based on current mission stage
  let wantIron = world.delivered.iron + ship.cargo.iron < s3.minIron;
  let wantCrystal =
    world.stage === 1
      ? world.delivered.crystal + ship.cargo.crystal < s1.minCrystal
      : world.delivered.crystal + ship.cargo.crystal < s3.minCrystal;
  let wantRare = world.deepSpaceUnlocked && world.delivered.rare + ship.cargo.rare < s3.minRare;

  let bestPlanet = null;
  let bestScore = -Infinity;
  for (const p of world.planets) {
    if (p.zone === 'deep' && !world.deepSpaceUnlocked) continue;
    if (planetRemainingUnits(p) <= 0) continue;

    let score = computeBundleValue(p.remaining) * 1.4;
    if (wantRare && p.remaining.rare > 0) score += p.remaining.rare * 14;
    if (wantCrystal && p.remaining.crystal > 0) score += p.remaining.crystal * 8;
    if (wantIron && p.remaining.iron > 0) score += p.remaining.iron * 5;
    const dist = Math.hypot(p.x - ship.x, p.y - ship.y);
    score -= dist * 0.25;

    if (score > bestScore) {
      bestScore = score;
      bestPlanet = p;
    }
  }

  if (bestPlanet) {
    return {
      kind: 'planet',
      x: bestPlanet.x,
      y: bestPlanet.y,
      stopRadius: bestPlanet.radius + 56,
      mine: true,
    };
  }
  return { kind: 'station', x: world.station.x, y: world.station.y, stopRadius: 90 };
}

function computeSteeringInput(world, goal) {
  const ship = world.ship;
  let dx = goal.x - ship.x;
  let dy = goal.y - ship.y;
  const dist = Math.hypot(dx, dy);

  // If within mining / rescue radius, engage tractor beam
  if (goal.mine && dist <= goal.stopRadius + 38) {
    return { thrust: 0, turn: 0, mine: true };
  }

  // Asteroid avoidance repulsion vector
  let avoidX = 0;
  let avoidY = 0;
  for (const rock of world.asteroids) {
    const rdx = ship.x - rock.x;
    const rdy = ship.y - rock.y;
    const rdist = Math.hypot(rdx, rdy);
    const safeR = rock.radius + 78;
    if (rdist < safeR && rdist > 0.1) {
      const push = ((safeR - rdist) / safeR) * 2.2;
      avoidX += (rdx / rdist) * push;
      avoidY += (rdy / rdist) * push;
    }
  }

  const desiredX = (dx / Math.max(1, dist)) + avoidX;
  const desiredY = (dy / Math.max(1, dist)) + avoidY;
  const desiredAngle = Math.atan2(desiredY, desiredX);
  const diff = normalizeAngle(desiredAngle - ship.angle);

  const turn = Math.abs(diff) < 0.08 ? 0 : Math.sign(diff);
  const speed = Math.hypot(ship.vx, ship.vy);
  let thrust = 0;
  if (Math.abs(diff) < 0.72) {
    if (dist > goal.stopRadius + 140) {
      thrust = 1;
    } else if (dist > goal.stopRadius) {
      thrust = speed > 130 ? -0.35 : 0.65;
    }
  }
  return { thrust, turn, mine: false };
}

export function runFullSelftest() {
  const world = createWorld(20261206);
  const dt = 1 / 60;
  const maxSteps = Math.floor(WORLD_CONFIG.missionDurationSec / dt);
  let steps = 0;
  let scanTicker = 0;
  let sawSolarWind = false;

  while (world.status === 'playing' && steps < maxSteps) {
    steps += 1;
    scanTicker += dt;

    if (scanTicker >= 6.5) {
      scanTicker = 0;
      triggerRadarScan(world, null);
    }

    // Buy station upgrades whenever docked and credits suffice
    if (world.docked) {
      purchaseUpgrade(world, 'cargo', null);
      purchaseUpgrade(world, 'engine', null);
      purchaseUpgrade(world, 'fuel', null);
      purchaseUpgrade(world, 'scanner', null);
    }

    if (world.solarWind.state === 'active') {
      sawSolarWind = true;
    }

    const goal = chooseAutopilotGoal(world);
    const input = computeSteeringInput(world, goal);
    stepWorld(world, dt, input, null);
  }

  // Secondary isolated verification: confirm hull=0 reliably triggers defeat
  const failWorld = createWorld(9001);
  failWorld.docked = false;
  failWorld.ship.hull = 5;
  failWorld.ship.x = failWorld.asteroids[0].x;
  failWorld.ship.y = failWorld.asteroids[0].y;
  stepWorld(failWorld, dt, { thrust: 0, turn: 0, mine: false }, null);
  const hullDefeatVerified = failWorld.status === 'lost' && failWorld.failReason === 'hull';

  const result = {
    passed:
      world.status === 'won' &&
      world.deepSpaceUnlocked &&
      world.relic.analyzed &&
      world.upgradesPurchased >= 2 &&
      hullDefeatVerified,
    status: world.status,
    elapsedSec: Number(world.elapsed.toFixed(1)),
    deliveredValue: world.deliveredValue,
    delivered: { ...world.delivered },
    upgrades: { ...world.upgrades },
    upgradesPurchased: world.upgradesPurchased,
    deepSpaceUnlocked: world.deepSpaceUnlocked,
    relicAnalyzed: world.relic.analyzed,
    discoveriesCount: world.discoveriesCount,
    rescuesCompleted: world.rescuesCompleted,
    sawSolarWind,
    hullDefeatVerified,
    finalHull: Math.round(world.ship.hull),
    finalFuel: Math.round(world.ship.fuel),
  };

  return { world, result };
}
