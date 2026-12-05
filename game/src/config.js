// Deep Space Scavenger: every tunable number and every place worth visiting.
// One file, one job: the constants the rest of the game reads, nothing else.

export const WORLD_WIDTH = 6000;
export const WORLD_HEIGHT = 4200;
export const WORLD_SEED = 20261204;

export const CANVAS_WIDTH = 1280;
export const CANVAS_HEIGHT = 800;

/** The ship. */
export const SHIP = {
  thrustAccel: 320,
  maxSpeed: 380,
  drag: 0.32,
  radius: 16,
  fuelMax: 100,
  fuelBurnThrust: 1.6,
  fuelBurnHarvest: 0.4,
  cargoMax: 150,
};

/** The mission: deposit this much before the clock runs out. */
export const MISSION = {
  goalDeposit: 400,
  timeLimitSeconds: 360,
  harvestRate: 14,
  dockRadius: 110,
  dockSpeed: 70,
  refuelRate: 26,
  scanCooldownSeconds: 8,
  scanRange: 1400,
};

/** Home base: where the ship starts, refuels and unloads. */
export const HOME_BASE = {
  id: 'base',
  name: '启航站',
  nameEn: 'ORBITAL-1',
  x: 420,
  y: 2100,
  radius: 58,
  color: '#4db2ff',
  colorDark: '#1d5f9e',
  colorLight: '#bfe6ff',
};

/**
 * The planets, near to far: the further out, the richer the haul.
 * remaining is what is left to mine; total is what it started with.
 */
export const PLANETS = [
  {
    id: 'chitie', name: '赤铁星', nameEn: 'RUSTFALL', x: 1150, y: 1650, radius: 64,
    color: '#c65a3c', colorDark: '#7e2f1a', colorLight: '#f0a37e',
    resource: '铁矿', resourceEn: 'IRON ORE', total: 60, ring: false,
    blurb: '锈红色的荒漠之下埋着裸露的铁矿脉。',
  },
  {
    id: 'cuiyu', name: '翠玉星', nameEn: 'JADEBLOOM', x: 1900, y: 2600, radius: 72,
    color: '#3fae6a', colorDark: '#1f6b3c', colorLight: '#9fe8b8',
    resource: '晶矿', resourceEn: 'JADE CRYSTAL', total: 80, ring: false,
    blurb: '整片大陆像一块打磨过的翡翠，晶体在裂谷里发光。',
  },
  {
    id: 'ronghuo', name: '熔火星', nameEn: 'EMBERFORGE', x: 2650, y: 1400, radius: 80,
    color: '#e07b2a', colorDark: '#8a3d08', colorLight: '#ffc27a',
    resource: '热核', resourceEn: 'EMBER CORE', total: 100, ring: false,
    blurb: '岩浆河在表面缓缓流动，热核能源唾手可得——也烫手。',
  },
  {
    id: 'shuangyuan', name: '霜原星', nameEn: 'FROSTFELL', x: 3400, y: 2800, radius: 68,
    color: '#7fc4e8', colorDark: '#3d7ea6', colorLight: '#d8f1ff',
    resource: '冰晶', resourceEn: 'FROST CRYSTAL', total: 90, ring: true,
    blurb: '冰环环绕的白色世界，冰晶里封着古老的空气。',
  },
  {
    id: 'yiji', name: '遗迹星', nameEn: 'RELIC RUIN', x: 4300, y: 1700, radius: 76,
    color: '#9a6fd0', colorDark: '#5a3585', colorLight: '#d3b8f2',
    resource: '遗物', resourceEn: 'ANCIENT RELIC', total: 120, ring: false,
    blurb: '失落文明的环形遗迹，石碑上刻着无人能读的星图。',
  },
  {
    id: 'yuanwang', name: '远望星', nameEn: 'FARWATCH', x: 5400, y: 2500, radius: 88,
    color: '#e8b93a', colorDark: '#8a6a10', colorLight: '#ffe89a',
    resource: '稀有矿', resourceEn: 'STAR GOLD', total: 180, ring: true,
    blurb: '星图边缘的金色巨行星，最富的一矿，也是最远的一程。',
  },
];

/** Small sites: one-off bonuses that reward poking around. */
export const SITES = [
  {
    id: 'derelict', name: '废弃货船', nameEn: 'DERELICT HAULER', x: 3000, y: 3300, radius: 26,
    color: '#b8c0c8', colorDark: '#5c666e', colorLight: '#eef3f6',
    resource: '残骸物资', resourceEn: 'SALVAGE', bonus: 40,
    blurb: '一艘漂流百年的货船，货舱里还剩半船完好的补给。',
  },
  {
    id: 'anomaly', name: '异常信号', nameEn: 'ANOMALY', x: 4900, y: 900, radius: 30,
    color: '#e86fd0', colorDark: '#8a2a78', colorLight: '#ffc2ef',
    resource: '异星样本', resourceEn: 'XENO SAMPLE', bonus: 60,
    blurb: '一段循环播放的未知信号，源头是一块发光的黑色方碑。',
  },
];

/** Discovery log lines the game writes as the run unfolds. */
export const LOG_LINES = {
  launch: '启航：打捞船「拾荒者号」离开启航站。',
  goal: '任务：上交 400 单位资源，赶在燃料与时间耗尽之前。',
  scanHint: '按 空格 扫描：最近的可采集点会亮起。',
  docked: '已停靠启航站：补给燃料，卸载货舱。',
  full: '货舱已满：回启航站卸载，再出发。',
  stranded: '燃料耗尽，船漂在深空里……任务失败。',
  timeout: '任务时间到：打捞船返航，结算本次收获。',
  win: '目标达成：400 单位资源全部上交，满载而归！',
};
