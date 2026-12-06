// High-Contrast Tactical Sci-Fi HUD Renderer
// Engineered for thumbnail-level readability: HUGE resource numbers, multi-stage mission progress,
// crisp multi-line Discovery Log, tactical sector radar, telemetry gauges, and interactive Station Upgrade Bay.

import {
  WORLD_CONFIG,
  RESOURCES,
  RESOURCE_KEYS,
  UPGRADE_DEFS,
  MISSION_STAGES,
  computeBundleUnits,
  computeBundleValue,
} from './config.js';
import { clamp } from './random.js';
import { formatMissionClock, canAffordUpgrade } from './world.js';

const FONT_SANS = "'Noto Sans CJK SC', 'PingFang SC', 'Microsoft YaHei', system-ui, sans-serif";
const FONT_MONO = "'Noto Sans Mono CJK SC', ui-monospace, monospace";

function drawPanel(ctx, x, y, w, h, accent = '#38e8ff', bg = 'rgba(7, 13, 29, 0.86)') {
  ctx.save();
  ctx.beginPath();
  const c = 12;
  ctx.moveTo(x + c, y);
  ctx.lineTo(x + w - c, y);
  ctx.lineTo(x + w, y + c);
  ctx.lineTo(x + w, y + h - c);
  ctx.lineTo(x + w - c, y + h);
  ctx.lineTo(x + c, y + h);
  ctx.lineTo(x, y + h - c);
  ctx.lineTo(x, y + c);
  ctx.closePath();
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Luminous top accent bar
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(x + c + 2, y + 1);
  ctx.lineTo(x + w - c - 2, y + 1);
  ctx.stroke();
  ctx.restore();
}

function drawBar(ctx, x, y, w, h, ratio, color, bg = 'rgba(15, 23, 42, 0.88)') {
  ctx.save();
  ctx.fillStyle = bg;
  ctx.fillRect(x, y, w, h);
  const fillW = Math.max(0, Math.min(w, w * ratio));
  if (fillW > 0) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, fillW, h);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.fillRect(x, y, fillW, Math.max(2, h * 0.32));
  }
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x, y, w, h);
  ctx.restore();
}

export function renderHud(ctx, world, width, height, audioMuted) {
  const uiRegions = [];

  drawResourceCard(ctx, world);
  drawMissionBanner(ctx, world, width);
  drawSectorRadar(ctx, world, width, uiRegions, audioMuted);
  drawDiscoveryLog(ctx, world, height);
  drawShipTelemetry(ctx, world, width, height, uiRegions);

  if (world.upgradeMenuOpen) {
    drawUpgradeBayModal(ctx, world, width, height, uiRegions);
  }

  if (world.showControls) {
    drawControlsOverlay(ctx, width, height, uiRegions);
  }

  if (world.paused && world.status === 'playing') {
    drawCenterModal(ctx, width, height, '任务已暂停 · PAUSED', '按 P 继续航行 · 按 R 重新开始远征', '#38e8ff');
  } else if (world.status === 'won') {
    drawVictoryOverlay(ctx, world, width, height, uiRegions);
  } else if (world.status === 'lost') {
    const reason =
      world.failReason === 'hull'
        ? '船体护甲归零，打捞船在小行星带受损解体'
        : '8 分钟远征窗口耗尽，未能完成 600 价值目标';
    drawDefeatOverlay(ctx, world, width, height, reason, uiRegions);
  }

  return uiRegions;
}

// 1. Top-Left: BIG Bold Resource Numbers Card (High abundance feel, thumbnail-readable)
function drawResourceCard(ctx, world) {
  const x = 16;
  const y = 14;
  const w = 386;
  const h = 134;
  drawPanel(ctx, x, y, w, h, '#38e8ff');

  const ship = world.ship;
  const cargoValue = computeBundleValue(ship.cargo);
  const cargoUnits = computeBundleUnits(ship.cargo);
  const totalValue = world.deliveredValue + cargoValue;
  const goalVal = world.stage === 1 ? 150 : 600;

  // Header row: Game Title & Spendable Credits Badge
  ctx.fillStyle = '#94a3b8';
  ctx.font = `700 12px ${FONT_SANS}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('深空拾荒者 · 矿产总览 RESOURCES', x + 16, y + 20);

  // Credits pill (top-right inside card)
  const credText = `★ 星币 ${Math.floor(world.credits)}`;
  ctx.font = `800 14px ${FONT_SANS}`;
  const cw = ctx.measureText(credText).width + 18;
  ctx.fillStyle = 'rgba(245, 158, 11, 0.22)';
  ctx.fillRect(x + w - cw - 12, y + 9, cw, 22);
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(x + w - cw - 12, y + 9, cw, 22);
  ctx.fillStyle = '#fde047';
  ctx.textAlign = 'center';
  ctx.fillText(credText, x + w - cw / 2 - 12, y + 20);

  // Row 2: MASSIVE Hero Value Numbers (Delivered + In-Hold)
  ctx.textAlign = 'left';
  ctx.fillStyle = '#cbd5e1';
  ctx.font = `700 12px ${FONT_SANS}`;
  ctx.fillText('总采掘价值 TOTAL', x + 16, y + 43);

  ctx.font = `900 32px ${FONT_MONO}`;
  ctx.fillStyle = totalValue >= goalVal ? '#34d399' : '#fef08a';
  const bigValStr = `${totalValue}`;
  ctx.fillText(bigValStr, x + 16, y + 70);
  const bigValW = ctx.measureText(bigValStr).width;

  ctx.font = `700 15px ${FONT_MONO}`;
  ctx.fillStyle = '#94a3b8';
  ctx.fillText(`/${goalVal}`, x + 20 + bigValW, y + 74);

  // Right sub-readout: Delivered vs Cargo breakdown
  ctx.textAlign = 'right';
  ctx.font = `700 13px ${FONT_SANS}`;
  ctx.fillStyle = '#34d399';
  ctx.fillText(`已上交 ${world.deliveredValue}`, x + w - 16, y + 52);
  ctx.fillStyle = cargoUnits > 0 ? '#38e8ff' : '#94a3b8';
  ctx.fillText(`船载 +${cargoValue} (${cargoUnits}/${ship.maxCargo}舱)`, x + w - 16, y + 73);

  // Row 3: 3 Big Color-Coded Mineral Pillars (Iron / Crystal / Rare)
  const cellW = 114;
  const startX = x + 14;
  const rowY = y + 90;
  RESOURCE_KEYS.forEach((key, idx) => {
    const res = RESOURCES[key];
    const cx = startX + idx * (cellW + 8);
    const owned = Math.floor(world.delivered[key] + ship.cargo[key]);
    const inHold = Math.floor(ship.cargo[key]);

    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.fillRect(cx, rowY, cellW, 34);
    ctx.strokeStyle = res.color;
    ctx.lineWidth = 1.4;
    ctx.strokeRect(cx, rowY, cellW, 34);

    // Colored diamond icon
    ctx.fillStyle = res.color;
    ctx.beginPath();
    ctx.moveTo(cx + 12, rowY + 11);
    ctx.lineTo(cx + 17, rowY + 17);
    ctx.lineTo(cx + 12, rowY + 23);
    ctx.lineTo(cx + 7, rowY + 17);
    ctx.closePath();
    ctx.fill();

    ctx.textAlign = 'left';
    ctx.font = `700 12px ${FONT_SANS}`;
    ctx.fillStyle = res.color;
    ctx.fillText(res.name, cx + 22, rowY + 12);

    ctx.font = `900 19px ${FONT_MONO}`;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`${owned}`, cx + 22, rowY + 27);

    if (inHold > 0) {
      ctx.textAlign = 'right';
      ctx.font = `700 11px ${FONT_MONO}`;
      ctx.fillStyle = res.color;
      ctx.fillText(`+${inHold}`, cx + cellW - 6, rowY + 26);
    }
  });
}

// 2. Top-Center: Multi-Stage Objective Chain & Active Cosmic Event Banner
function drawMissionBanner(ctx, world, width) {
  const stageDef = MISSION_STAGES[world.stage - 1];
  const w = 460;
  const h = 76;
  const x = Math.round((width - w) * 0.5) + 14;
  const y = 14;
  const accent = world.stage === 1 ? '#38e8ff' : world.stage === 2 ? '#e879f9' : '#fbbf24';
  drawPanel(ctx, x, y, w, h, accent);

  // Stage Pill
  ctx.fillStyle = accent;
  ctx.fillRect(x + 14, y + 11, 80, 21);
  ctx.fillStyle = '#071124';
  ctx.font = `900 12px ${FONT_MONO}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(stageDef.code, x + 54, y + 22);

  // Stage Title
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f8fafc';
  ctx.font = `800 15px ${FONT_SANS}`;
  ctx.fillText(stageDef.title, x + 104, y + 22);

  // Remaining Mission Clock
  const lowTime = world.timeLeft < 75;
  ctx.textAlign = 'right';
  ctx.fillStyle = lowTime ? '#fb7185' : '#e2e8f0';
  ctx.font = `800 16px ${FONT_MONO}`;
  ctx.fillText(`⏱ ${formatMissionClock(world.timeLeft)}`, x + w - 14, y + 22);

  // Objective Detail & Progress Bar
  let progress = 0;
  let detail = stageDef.summary;
  if (world.stage === 1) {
    progress = clamp(world.deliveredValue / 150, 0, 1);
    detail = `已上交 ${world.deliveredValue}/150 · 晶矿 ${world.delivered.crystal}/15 → 解锁外环深空区`;
  } else if (world.stage === 2) {
    progress = world.relic.analyzed ? 1 : Math.max(0.12, world.relic.analyzeProgress);
    detail = '前往外环深空解析【古代星门遗迹】→ 解锁采集加速 +40%';
  } else {
    progress = clamp(world.deliveredValue / 600, 0, 1);
    const iOk = world.delivered.iron >= 30 ? '✓' : `${world.delivered.iron}/30`;
    const cOk = world.delivered.crystal >= 25 ? '✓' : `${world.delivered.crystal}/25`;
    const rOk = world.delivered.rare >= 15 ? '✓' : `${world.delivered.rare}/15`;
    detail = `总上交 ${world.deliveredValue}/600 · 铁:${iOk} · 晶:${cOk} · 稀:${rOk}`;
  }

  ctx.textAlign = 'left';
  ctx.fillStyle = '#cbd5e1';
  ctx.font = `600 12px ${FONT_SANS}`;
  ctx.fillText(detail, x + 14, y + 46);
  drawBar(ctx, x + 14, y + 58, w - 28, 9, progress, accent);

  // Active Cosmic Event Strip directly beneath Mission Banner
  let alertY = y + h + 8;
  if (world.solarWind.state === 'active' || world.solarWind.state === 'warning') {
    const isAct = world.solarWind.state === 'active';
    const msg = isAct
      ? `☀ 太阳风风暴进行中 (${Math.ceil(world.solarWind.timer)}s) · 推力 +35% · 注意侧向漂移`
      : `⚠ 太阳风预警 (${Math.ceil(world.solarWind.timer)}s) · 高能粒子流即将席卷星区`;
    drawAlertPill(ctx, x + 16, alertY, w - 32, msg, isAct ? '#f97316' : '#fbbf24');
    alertY += 32;
  }
  if (world.distress.active) {
    const msg = `🚨 ${world.distress.label} · 剩余 ${Math.ceil(world.distress.timeLeft)}s · 靠近救援获稀有矿+55星币`;
    drawAlertPill(ctx, x + 16, alertY, w - 32, msg, '#f43f5e');
  }
}

function drawAlertPill(ctx, x, y, w, text, color) {
  ctx.save();
  ctx.fillStyle = 'rgba(15, 10, 24, 0.88)';
  ctx.fillRect(x, y, w, 26);
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.6;
  ctx.strokeRect(x, y, w, 26);
  ctx.fillStyle = color;
  ctx.font = `800 12.5px ${FONT_SANS}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x + w / 2, y + 13);
  ctx.restore();
}

// 3. Top-Right: Tactical Sector Radar & Quick Action Buttons
function drawSectorRadar(ctx, world, width, uiRegions, audioMuted) {
  const size = 166;
  const x = width - size - 16;
  const y = 14;
  drawPanel(ctx, x, y, size, size, '#38e8ff');

  const cx = x + size * 0.5;
  const cy = y + size * 0.5 + 4;
  const mapR = size * 0.42;
  const scale = mapR / 1720;

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, mapR, 0, Math.PI * 2);
  ctx.clip();

  // Radar tinted background + range rings
  ctx.fillStyle = 'rgba(6, 15, 34, 0.94)';
  ctx.fillRect(cx - mapR, cy - mapR, mapR * 2, mapR * 2);

  // Subtle nebula zone tints on radar
  const z1 = ctx.createRadialGradient(cx - 24, cy - 10, 4, cx - 24, cy - 10, 56);
  z1.addColorStop(0, 'rgba(34, 211, 238, 0.24)');
  z1.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = z1;
  ctx.fillRect(cx - mapR, cy - mapR, mapR * 2, mapR * 2);

  const z2 = ctx.createRadialGradient(cx + 34, cy + 12, 4, cx + 34, cy + 12, 54);
  z2.addColorStop(0, 'rgba(217, 70, 239, 0.24)');
  z2.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = z2;
  ctx.fillRect(cx - mapR, cy - mapR, mapR * 2, mapR * 2);

  // Deep Space boundary circle
  ctx.strokeStyle = world.deepSpaceUnlocked ? 'rgba(56, 232, 255, 0.25)' : 'rgba(232, 121, 249, 0.6)';
  ctx.lineWidth = 1.2;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.arc(cx, cy, WORLD_CONFIG.deepSpaceRadius * scale, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Nav course vector on radar
  if (world.navTarget) {
    ctx.strokeStyle = world.navTarget.color;
    ctx.lineWidth = 1.4;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(cx + world.ship.x * scale, cy + world.ship.y * scale);
    ctx.lineTo(cx + world.navTarget.x * scale, cy + world.navTarget.y * scale);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Planets
  for (const p of world.planets) {
    const px = cx + p.x * scale;
    const py = cy + p.y * scale;
    const locked = p.zone === 'deep' && !world.deepSpaceUnlocked;
    ctx.fillStyle = locked ? 'rgba(148, 163, 184, 0.32)' : p.atmosphere;
    ctx.beginPath();
    ctx.arc(px, py, p.radius * scale + 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Ancient Relic diamond
  if (world.deepSpaceUnlocked) {
    const rx = cx + world.relic.x * scale;
    const ry = cy + world.relic.y * scale;
    ctx.fillStyle = world.relic.analyzed ? '#38e8ff' : '#e879f9';
    ctx.beginPath();
    ctx.moveTo(rx, ry - 5);
    ctx.lineTo(rx + 5, ry);
    ctx.lineTo(rx, ry + 5);
    ctx.lineTo(rx - 5, ry);
    ctx.closePath();
    ctx.fill();
  }

  // Discovered Anomalies
  for (const a of world.anomalies) {
    if (a.collected || !a.discovered) continue;
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(cx + a.x * scale - 2, cy + a.y * scale - 2, 4, 4);
  }

  // Active Distress Beacon
  if (world.distress.active) {
    const dx = cx + world.distress.x * scale;
    const dy = cy + world.distress.y * scale;
    ctx.strokeStyle = '#f43f5e';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(dx, dy, 5 + 3 * Math.sin(world.time * 8), 0, Math.PI * 2);
    ctx.stroke();
  }

  // Home Station green square
  const stx = cx + world.station.x * scale;
  const sty = cy + world.station.y * scale;
  ctx.fillStyle = '#34d399';
  ctx.fillRect(stx - 4, sty - 4, 8, 8);

  // Player ship triangle
  const sx = cx + world.ship.x * scale;
  const sy = cy + world.ship.y * scale;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(world.ship.angle);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(6, 0);
  ctx.lineTo(-4, -3.5);
  ctx.lineTo(-4, 3.5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  ctx.restore();

  // Radar ring border & title
  ctx.strokeStyle = 'rgba(56, 232, 255, 0.5)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(cx, cy, mapR, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#94a3b8';
  ctx.font = `700 10.5px ${FONT_MONO}`;
  ctx.textAlign = 'center';
  ctx.fillText('星区雷达 RADAR', cx, y + 14);

  // Compact clickable toolbar buttons below radar
  const btnY = y + size + 8;
  const buttons = [
    {
      id: 'toggle-upgrade',
      label: world.upgradeMenuOpen ? '[U] 关闭' : '[U] 升级舱',
      w: 84,
      accent: world.docked ? '#34d399' : '#fbbf24',
    },
    { id: 'toggle-mute', label: audioMuted ? '🔇' : '🔊', w: 36, accent: '#38e8ff' },
    { id: 'toggle-help', label: '?', w: 34, accent: '#94a3b8' },
  ];
  let bx = x;
  for (const b of buttons) {
    ctx.fillStyle = 'rgba(8, 16, 34, 0.86)';
    ctx.fillRect(bx, btnY, b.w, 26);
    ctx.strokeStyle = b.accent;
    ctx.lineWidth = 1.3;
    ctx.strokeRect(bx, btnY, b.w, 26);
    ctx.fillStyle = '#f8fafc';
    ctx.font = `700 12px ${FONT_SANS}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(b.label, bx + b.w / 2, btnY + 13);
    uiRegions.push({ action: b.id, x: bx, y: btnY, w: b.w, h: 26 });
    bx += b.w + 6;
  }
}

// 4. Bottom-Left: Crisp Multi-Line Discovery Log (Bold & Thumbnail-Readable!)
function drawDiscoveryLog(ctx, world, height) {
  const x = 16;
  const w = 486;
  const h = 170;
  const y = height - h - 14;
  drawPanel(ctx, x, y, w, h, '#e879f9');

  // Header
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f0abfc';
  ctx.font = `800 13.5px ${FONT_SANS}`;
  ctx.fillText('发现日志 · DISCOVERY LOG', x + 16, y + 20);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#38e8ff';
  ctx.font = `700 12.5px ${FONT_MONO}`;
  ctx.fillText(`探索进度 ${world.discoveriesCount}/11`, x + w - 16, y + 20);

  // Subtle divider line
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x + 14, y + 34);
  ctx.lineTo(x + w - 14, y + 34);
  ctx.stroke();

  // Render latest 4 entries with generous spacing and crisp bold text
  const visible = world.logs.slice(-4);
  let rowY = y + 52;
  for (let i = 0; i < visible.length; i++) {
    const entry = visible[i];
    const isLatest = i === visible.length - 1;

    // Colored tag badge
    ctx.fillStyle = entry.color;
    ctx.fillRect(x + 14, rowY - 9, 54, 18);
    ctx.fillStyle = '#071124';
    ctx.font = `800 10.5px ${FONT_MONO}`;
    ctx.textAlign = 'center';
    ctx.fillText(entry.tag, x + 41, rowY + 0.5);

    // Timestamp
    ctx.textAlign = 'left';
    ctx.fillStyle = '#64748b';
    ctx.font = `600 11.5px ${FONT_MONO}`;
    ctx.fillText(entry.time, x + 74, rowY + 0.5);

    // Log Text (generous width fits full Chinese sentences cleanly without ellipsis)
    ctx.fillStyle = isLatest ? '#ffffff' : '#cbd5e1';
    ctx.font = `${isLatest ? '700' : '600'} 13px ${FONT_SANS}`;
    const maxChars = 29;
    const text = entry.text.length > maxChars ? `${entry.text.slice(0, maxChars - 1)}…` : entry.text;
    ctx.fillText(text, x + 114, rowY + 0.5);

    rowY += 30;
  }
}

// 5. Bottom-Right: Ship Telemetry Gauges (Hull, Fuel, Cargo + Upgrade Summary)
function drawShipTelemetry(ctx, world, width, height, uiRegions) {
  const w = 326;
  const h = 148;
  const x = width - w - 16;
  const y = height - h - 14;
  drawPanel(ctx, x, y, w, h, '#34d399');

  const ship = world.ship;
  const cargoUnits = computeBundleUnits(ship.cargo);

  // Header
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#e2e8f0';
  ctx.font = `800 13px ${FONT_SANS}`;
  ctx.fillText('拾荒号舰船遥测 · SHIP TELEMETRY', x + 16, y + 19);

  // 3 Clean Telemetry Bars
  const hullPct = clamp(ship.hull / ship.maxHull, 0, 1);
  const fuelPct = clamp(ship.fuel / ship.maxFuel, 0, 1);
  const cargoPct = clamp(cargoUnits / ship.maxCargo, 0, 1);

  const rows = [
    {
      label: '船体 HULL',
      val: `${Math.ceil(ship.hull)}%`,
      pct: hullPct,
      color: hullPct < 0.35 ? '#fb7185' : hullPct < 0.65 ? '#fbbf24' : '#34d399',
    },
    {
      label: '燃料 FUEL',
      val: `${Math.round(ship.fuel)}/${ship.maxFuel}`,
      pct: fuelPct,
      color: fuelPct < 0.25 ? '#fb7185' : '#38e8ff',
    },
    {
      label: '货舱 CARGO',
      val: `${cargoUnits}/${ship.maxCargo}`,
      pct: cargoPct,
      color: cargoPct >= 0.92 ? '#f97316' : '#fbbf24',
    },
  ];

  let ry = y + 40;
  for (const r of rows) {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#cbd5e1';
    ctx.font = `700 12px ${FONT_SANS}`;
    ctx.fillText(r.label, x + 16, ry);

    drawBar(ctx, x + 98, ry - 6, 144, 12, r.pct, r.color);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 12.5px ${FONT_MONO}`;
    ctx.fillText(r.val, x + w - 14, ry);
    ry += 25;
  }

  // Upgrade levels badge strip
  const upgText = `舱Lv${world.upgrades.cargo + 1} · 燃Lv${world.upgrades.fuel + 1} · 推Lv${world.upgrades.engine + 1} · 雷Lv${world.upgrades.scanner + 1}${ship.relicOverclock ? ' · 遗迹+40%' : ''}`;
  ctx.textAlign = 'left';
  ctx.fillStyle = ship.relicOverclock ? '#f0abfc' : '#38e8ff';
  ctx.font = `700 11.5px ${FONT_SANS}`;
  ctx.fillText(upgText, x + 16, y + 115);

  // Compact Controls Hint
  ctx.fillStyle = '#94a3b8';
  ctx.font = `600 11px ${FONT_SANS}`;
  ctx.fillText('WASD 飞行 · E 采集 · 空格 扫描 · U 升级 · 点击导航', x + 16, y + 134);

  // Clickable dock shortcut button if docked & menu closed
  if (world.docked && !world.upgradeMenuOpen) {
    const ux = x + w - 98;
    const uy = y + 8;
    ctx.fillStyle = 'rgba(52, 211, 153, 0.25)';
    ctx.fillRect(ux, uy, 84, 21);
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(ux, uy, 84, 21);
    ctx.fillStyle = '#a7f3d0';
    ctx.font = `800 11.5px ${FONT_SANS}`;
    ctx.textAlign = 'center';
    ctx.fillText('升级改装 [U]', ux + 42, uy + 11);
    uiRegions.push({ action: 'toggle-upgrade', x: ux, y: uy, w: 84, h: 21 });
  }
}

// 6. Station Upgrade Bay Modal (Positioned right-center so Station + Ship + Planet shine on left!)
function drawUpgradeBayModal(ctx, world, width, height, uiRegions) {
  const w = 472;
  const h = 398;
  const x = width - w - 26;
  const y = 224;
  drawPanel(ctx, x, y, w, h, '#fbbf24', 'rgba(8, 15, 34, 0.93)');

  // Header
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fde047';
  ctx.font = `900 17px ${FONT_SANS}`;
  ctx.fillText('启航星港 · 舰船改装舱 UPGRADE BAY', x + 18, y + 26);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#34d399';
  ctx.font = `800 15px ${FONT_MONO}`;
  ctx.fillText(`可用星币: ${Math.floor(world.credits)}`, x + w - 52, y + 26);

  // Close button [X]
  ctx.fillStyle = 'rgba(148, 163, 184, 0.2)';
  ctx.fillRect(x + w - 38, y + 13, 24, 24);
  ctx.fillStyle = '#f8fafc';
  ctx.font = `800 14px ${FONT_MONO}`;
  ctx.textAlign = 'center';
  ctx.fillText('✕', x + w - 26, y + 25);
  uiRegions.push({ action: 'toggle-upgrade', x: x + w - 38, y: y + 13, w: 24, h: 24 });

  // Docking status note
  ctx.textAlign = 'left';
  ctx.fillStyle = world.docked ? '#34d399' : '#fb923c';
  ctx.font = `700 12px ${FONT_SANS}`;
  ctx.fillText(
    world.docked
      ? '✓ 已连接星港补给臂：点击下方卡片或按 1-4 立即购买升级'
      : '⚠ 当前在太空中：返回启航星港停靠圈内即可购买升级',
    x + 18,
    y + 52
  );

  // 4 Interactive Upgrade Cards
  let cy = y + 72;
  UPGRADE_DEFS.forEach((def) => {
    const lvl = world.upgrades[def.id];
    const isMax = lvl >= def.costs.length;
    const cost = isMax ? 0 : def.costs[lvl];
    const affordable = !isMax && world.docked && canAffordUpgrade(world, def.id);
    const cardH = 72;

    ctx.fillStyle = affordable ? 'rgba(20, 35, 62, 0.92)' : 'rgba(12, 21, 42, 0.84)';
    ctx.fillRect(x + 16, cy, w - 32, cardH);
    ctx.strokeStyle = affordable ? def.accent : 'rgba(148, 163, 184, 0.32)';
    ctx.lineWidth = affordable ? 2 : 1.2;
    ctx.strokeRect(x + 16, cy, w - 32, cardH);

    // Key badge
    ctx.fillStyle = def.accent;
    ctx.fillRect(x + 26, cy + 12, 24, 24);
    ctx.fillStyle = '#071124';
    ctx.font = `900 14px ${FONT_MONO}`;
    ctx.textAlign = 'center';
    ctx.fillText(def.key, x + 38, cy + 25);

    // Name & description
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 15px ${FONT_SANS}`;
    ctx.fillText(`${def.name}  Lv.${lvl + 1}`, x + 60, cy + 20);

    ctx.fillStyle = '#94a3b8';
    ctx.font = `600 12px ${FONT_SANS}`;
    ctx.fillText(def.desc, x + 60, cy + 40);

    // Level pips + stat arrow
    for (let p = 0; p < def.levels.length; p++) {
      ctx.fillStyle = p <= lvl ? def.accent : 'rgba(148, 163, 184, 0.28)';
      ctx.fillRect(x + 60 + p * 22, cy + 53, 16, 7);
    }
    const statStr = isMax
      ? `满级 ${def.levels[lvl]} ${def.unitLabel}`
      : `${def.levels[lvl]} → ${def.levels[lvl + 1]} ${def.unitLabel}`;
    ctx.fillStyle = def.accent;
    ctx.font = `700 12px ${FONT_MONO}`;
    ctx.fillText(statStr, x + 158, cy + 57);

    // Buy button on right of card
    const bx = x + w - 122;
    const by = cy + 16;
    const bw = 94;
    const bh = 40;
    ctx.fillStyle = isMax
      ? 'rgba(52, 211, 153, 0.22)'
      : affordable
        ? def.accent
        : 'rgba(51, 65, 85, 0.65)';
    ctx.fillRect(bx, by, bw, bh);
    ctx.fillStyle = affordable ? '#071124' : '#cbd5e1';
    ctx.font = `900 13.5px ${FONT_SANS}`;
    ctx.textAlign = 'center';
    ctx.fillText(isMax ? 'MAX 满级' : `★ ${cost}`, bx + bw / 2, by + 21);

    if (!isMax) {
      uiRegions.push({ action: 'buy-upgrade', upgradeId: def.id, x: x + 16, y: cy, w: w - 32, h: cardH });
    }
    cy += cardH + 8;
  });
}

function drawControlsOverlay(ctx, width, height, uiRegions) {
  const w = 440;
  const h = 276;
  const x = Math.round((width - w) / 2);
  const y = Math.round((height - h) / 2);
  drawPanel(ctx, x, y, w, h, '#38e8ff', 'rgba(7, 13, 29, 0.95)');

  ctx.textAlign = 'center';
  ctx.fillStyle = '#38e8ff';
  ctx.font = `900 18px ${FONT_SANS}`;
  ctx.fillText('操作指南 · CONTROLS', x + w / 2, y + 28);

  const lines = [
    ['WASD / 方向键', '惯性推进与飞船转向（耗燃料）'],
    ['按住 E', '牵引光束采矿 / 解析古代遗迹 / 救援'],
    ['空格 Space', '深空雷达扫描（揭示隐藏残骸与目标）'],
    ['鼠标点击星体', '锁定导航航线（带距离指示）'],
    ['U / 1-4', '停靠启航星港打开改装舱购买升级'],
    ['P / M / R', '暂停游戏 / 静音音效 / 重新开局'],
  ];

  let ly = y + 66;
  for (const [k, v] of lines) {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#fde047';
    ctx.font = `800 13.5px ${FONT_MONO}`;
    ctx.fillText(k, x + 26, ly);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = `600 13.5px ${FONT_SANS}`;
    ctx.fillText(v, x + 160, ly);
    ly += 30;
  }

  ctx.fillStyle = '#38e8ff';
  ctx.fillRect(x + w / 2 - 58, y + h - 42, 116, 28);
  ctx.fillStyle = '#071124';
  ctx.font = `800 13px ${FONT_SANS}`;
  ctx.textAlign = 'center';
  ctx.fillText('知道了 [H]', x + w / 2, y + h - 27);
  uiRegions.push({ action: 'toggle-help', x: x + w / 2 - 58, y: y + h - 42, w: 116, h: 28 });
}

function drawCenterModal(ctx, width, height, title, subtitle, accent) {
  const w = 440;
  const h = 140;
  const x = Math.round((width - w) / 2);
  const y = Math.round((height - h) / 2);
  drawPanel(ctx, x, y, w, h, accent, 'rgba(6, 12, 26, 0.94)');
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = accent;
  ctx.font = `900 24px ${FONT_SANS}`;
  ctx.fillText(title, x + w / 2, y + 52);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = `600 15px ${FONT_SANS}`;
  ctx.fillText(subtitle, x + w / 2, y + 96);
}

function drawVictoryOverlay(ctx, world, width, height, uiRegions) {
  const w = 520;
  const h = 290;
  const x = Math.round((width - w) / 2);
  const y = Math.round((height - h) / 2);
  drawPanel(ctx, x, y, w, h, '#34d399', 'rgba(6, 16, 30, 0.95)');

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#34d399';
  ctx.font = `900 28px ${FONT_SANS}`;
  ctx.fillText('远征圆满凯旋 · MISSION COMPLETE', x + w / 2, y + 46);

  ctx.fillStyle = '#fde047';
  ctx.font = `900 22px ${FONT_MONO}`;
  ctx.fillText(`总上交价值: ${world.deliveredValue}   ·   用时 ${formatMissionClock(world.elapsed)}`, x + w / 2, y + 92);

  ctx.fillStyle = '#e2e8f0';
  ctx.font = `700 15px ${FONT_SANS}`;
  ctx.fillText(
    `铁矿 ${world.delivered.iron}   ·   晶矿 ${world.delivered.crystal}   ·   稀有矿 ${world.delivered.rare}`,
    x + w / 2,
    y + 136
  );
  ctx.fillStyle = '#cbd5e1';
  ctx.font = `600 14px ${FONT_SANS}`;
  ctx.fillText(
    `探索星体 ${world.discoveriesCount}/11  ·  舰船改装 ${world.upgradesPurchased} 项  ·  求救救援 ${world.rescuesCompleted} 次`,
    x + w / 2,
    y + 172
  );

  const bx = x + w / 2 - 90;
  const by = y + h - 66;
  ctx.fillStyle = '#34d399';
  ctx.fillRect(bx, by, 180, 40);
  ctx.fillStyle = '#071124';
  ctx.font = `900 16px ${FONT_SANS}`;
  ctx.fillText('再来一局 [R]', x + w / 2, by + 21);
  uiRegions.push({ action: 'restart', x: bx, y: by, w: 180, h: 40 });
}

function drawDefeatOverlay(ctx, world, width, height, reason, uiRegions) {
  const w = 500;
  const h = 240;
  const x = Math.round((width - w) / 2);
  const y = Math.round((height - h) / 2);
  drawPanel(ctx, x, y, w, h, '#fb7185', 'rgba(20, 8, 18, 0.95)');

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fb7185';
  ctx.font = `900 26px ${FONT_SANS}`;
  ctx.fillText('任务失败 · MISSION FAILED', x + w / 2, y + 48);

  ctx.fillStyle = '#f8fafc';
  ctx.font = `700 15px ${FONT_SANS}`;
  ctx.fillText(reason, x + w / 2, y + 96);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = `600 14px ${FONT_SANS}`;
  ctx.fillText(`本次累计上交 ${world.deliveredValue} 价值 · 已探索 ${world.discoveriesCount} 处星体`, x + w / 2, y + 134);

  const bx = x + w / 2 - 90;
  const by = y + h - 62;
  ctx.fillStyle = '#fb7185';
  ctx.fillRect(bx, by, 180, 38);
  ctx.fillStyle = '#0f0710';
  ctx.font = `900 15px ${FONT_SANS}`;
  ctx.fillText('重新起航 [R]', x + w / 2, by + 20);
  uiRegions.push({ action: 'restart', x: bx, y: by, w: 180, h: 38 });
}
