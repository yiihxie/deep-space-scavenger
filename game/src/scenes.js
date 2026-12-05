// Deep Space Scavenger: the four staged scenes behind ?scene=.
// Each one builds a real world and sets it to a plausible mid-game state —
// the same state real play reaches — then freezes it, so a screenshot is a
// true render of the game's own code at that moment. Scenes: depart, orbit,
// harvest, return. Anything else is depart.

import { HOME_BASE } from './config.js';
import { createWorld, startRun } from './world.js';

/** A log line with a fixed stamp, for staging scenes. */
function pushLog(world, stamp, text) {
  world.log.push({ stamp, text });
  if (world.log.length > 40) world.log.shift();
}

function findPlanet(world, id) {
  return world.planets.find((planet) => planet.id === id);
}

/** Departure: fresh ship at the base, first target marked, tanks full. */
function stageDepart(world) {
  world.time = 12;
  world.target = findPlanet(world, 'chitie');
  world.ship.angle = Math.atan2(
    world.target.y - world.ship.y,
    world.target.x - world.ship.x,
  );
  pushLog(world, '00:12', '导航已锁定：赤铁星，铁矿，约 800 米。');
}

/** Near orbit: one planet mined, the next one in sight. */
function stageOrbit(world) {
  const chitie = findPlanet(world, 'chitie');
  const cuiyu = findPlanet(world, 'cuiyu');
  chitie.discovered = true;
  chitie.remaining = 36;
  world.discoveries = 1;
  world.cargo = 24;
  world.fuel = 76;
  world.time = 95;
  world.ship.x = cuiyu.x - 190;
  world.ship.y = cuiyu.y - 130;
  world.ship.vx = 90;
  world.ship.vy = 55;
  world.ship.angle = Math.atan2(cuiyu.y - world.ship.y, cuiyu.x - world.ship.x);
  world.target = cuiyu;
  pushLog(world, '00:31', '发现 赤铁星：锈红色的荒漠之下埋着裸露的铁矿脉。');
  pushLog(world, '00:58', '赤铁星 已采空：共获 60 单位铁矿。');
  pushLog(world, '01:35', '导航已锁定：翠玉星，晶矿，约 1,100 米。');
}

/** Harvesting: the beam is on, the hold is filling. */
function stageHarvest(world) {
  const chitie = findPlanet(world, 'chitie');
  const cuiyu = findPlanet(world, 'cuiyu');
  const ronghuo = findPlanet(world, 'ronghuo');
  chitie.discovered = true;
  chitie.remaining = 0;
  cuiyu.discovered = true;
  cuiyu.remaining = 18;
  ronghuo.discovered = true;
  ronghuo.remaining = 38;
  world.discoveries = 3;
  world.cargo = 86;
  world.fuel = 58;
  world.time = 210;
  world.ship.x = ronghuo.x - 132;
  world.ship.y = ronghuo.y + 42;
  world.ship.vx = 0;
  world.ship.vy = 0;
  world.ship.angle = Math.atan2(ronghuo.y - world.ship.y, ronghuo.x - world.ship.x);
  world.target = ronghuo;
  world.harvest = { body: ronghuo, progress: 1 - ronghuo.remaining / ronghuo.total };
  pushLog(world, '01:12', '发现 翠玉星：整片大陆像一块打磨过的翡翠，晶体在裂谷里发光。');
  pushLog(world, '02:05', '发现 熔火星：岩浆河在表面缓缓流动，热核能源唾手可得——也烫手。');
  pushLog(world, '03:18', '采集中：热核 +14/秒，货舱 86/150。');
  pushLog(world, '03:30', '燃料 58%：留足返航的油，下一站霜原星。');
}

/** Full hold, heading home: the run is almost banked. */
function stageReturn(world) {
  const chitie = findPlanet(world, 'chitie');
  const cuiyu = findPlanet(world, 'cuiyu');
  const ronghuo = findPlanet(world, 'ronghuo');
  const shuangyuan = findPlanet(world, 'shuangyuan');
  const yiji = findPlanet(world, 'yiji');
  chitie.discovered = true;
  chitie.remaining = 0;
  cuiyu.discovered = true;
  cuiyu.remaining = 18;
  ronghuo.discovered = true;
  ronghuo.remaining = 38;
  shuangyuan.discovered = true;
  shuangyuan.remaining = 44;
  yiji.discovered = true;
  yiji.remaining = 71;
  world.discoveries = 6;
  world.cargo = 148;
  world.deposited = 262;
  world.fuel = 31;
  world.time = 298;
  world.ship.x = 760;
  world.ship.y = 2080;
  world.ship.vx = -140;
  world.ship.vy = -12;
  world.ship.angle = Math.PI;
  world.ship.thrusting = true;
  world.target = { ...HOME_BASE, x: HOME_BASE.x, y: HOME_BASE.y };
  pushLog(world, '03:44', '发现 霜原星：冰环环绕的白色世界，冰晶里封着古老的空气。');
  pushLog(world, '04:21', '发现 遗迹星：失落文明的环形遗迹，石碑上刻着无人能读的星图。');
  pushLog(world, '04:47', '货舱已满：回启航站卸载，再出发。');
  pushLog(world, '04:58', '返航中：148 单位热核与遗物，燃料 31%，别熄火。');
}

/**
 * Set `world` to the named scene and return the screen to draw.
 * The world is frozen: the frame is one exact render of this state.
 */
export function stageScene(name, world) {
  const fresh = createWorld(world.seed);
  for (const key of Object.keys(fresh)) world[key] = fresh[key];
  startRun(world);
  if (name === 'orbit') stageOrbit(world);
  else if (name === 'harvest') stageHarvest(world);
  else if (name === 'return') stageReturn(world);
  else stageDepart(world);
  return 'play';
}
