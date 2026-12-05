// Deep Space Scavenger: everything the player sees, drawn on one canvas.
// Deep-blue starfield, coloured planets you can read at a glance, a ship with
// a visible flame, big resource figures and a clear discovery log panel.

import {
  WORLD_WIDTH, WORLD_HEIGHT, CANVAS_WIDTH, CANVAS_HEIGHT,
  SHIP, MISSION, HOME_BASE,
} from './config.js';
import { cameraFor, SCREEN_TITLE, SCREEN_WIN, SCREEN_OVER } from './world.js';

const HUD_FONT = '"Noto Sans", "PingFang SC", "Microsoft YaHei", sans-serif';
const NUM_FONT = '"Consolas", "SF Mono", monospace';

/** Draw the whole frame for `world` onto `ctx` (a 1280x800 canvas). */
export function drawGame(ctx, world) {
  drawBackdrop(ctx, world);
  const camera = cameraFor(world, CANVAS_WIDTH, CANVAS_HEIGHT);
  ctx.save();
  ctx.translate(CANVAS_WIDTH / 2 - camera.x, CANVAS_HEIGHT / 2 - camera.y);
  drawNebulae(ctx, world);
  drawStars(ctx, world, camera);
  drawHomeBase(ctx, world);
  for (const planet of world.planets) drawPlanet(ctx, world, planet);
  for (const site of world.sites) drawSite(ctx, world, site);
  drawScanPulse(ctx, world);
  drawNavLine(ctx, world);
  drawShip(ctx, world);
  ctx.restore();
  drawHud(ctx, world);
  drawLogPanel(ctx, world);
  drawMinimap(ctx, world);
  drawCenterMessage(ctx, world);
  if (world.screen === SCREEN_TITLE) drawTitleScreen(ctx, world);
  if (world.screen === SCREEN_WIN) drawEndScreen(ctx, world, true);
  if (world.screen === SCREEN_OVER) drawEndScreen(ctx, world, false);
}

// ------------------------------------------------------------ backdrop

function drawBackdrop(ctx, world) {
  const gradient = ctx.createLinearGradient(0, 0, 0, CANVAS_HEIGHT);
  gradient.addColorStop(0, '#04102a');
  gradient.addColorStop(0.55, '#071a3d');
  gradient.addColorStop(1, '#03081a');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  void world;
}

function drawNebulae(ctx, world) {
  for (const nebula of world.nebulae) {
    const gradient = ctx.createRadialGradient(nebula.x, nebula.y, 0, nebula.x, nebula.y, nebula.r);
    gradient.addColorStop(0, `${nebula.color}55`);
    gradient.addColorStop(1, `${nebula.color}00`);
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(nebula.x, nebula.y, nebula.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawStars(ctx, world, camera) {
  for (const star of world.stars) {
    const parallax = 0.25 + star.layer * 0.25;
    const sx = star.x * parallax + camera.x * (1 - parallax);
    const sy = star.y * parallax + camera.y * (1 - parallax);
    const wrappedX = ((sx % WORLD_WIDTH) + WORLD_WIDTH) % WORLD_WIDTH;
    const wrappedY = ((sy % WORLD_HEIGHT) + WORLD_HEIGHT) % WORLD_HEIGHT;
    const twinkle = 0.55 + 0.45 * Math.sin(world.time * 1.6 + star.twinkle);
    ctx.globalAlpha = twinkle;
    ctx.fillStyle = star.layer === 2 ? '#cfe6ff' : '#8fb8e8';
    ctx.beginPath();
    ctx.arc(wrappedX, wrappedY, star.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// ------------------------------------------------------------ bodies

function drawPlanet(ctx, world, planet) {
  const pulse = planet.discovered ? 0 : 0.5 + 0.5 * Math.sin(world.time * 2.4);
  if (!planet.discovered) {
    ctx.strokeStyle = `rgba(255, 230, 120, ${0.25 + 0.35 * pulse})`;
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 8]);
    ctx.beginPath();
    ctx.arc(planet.x, planet.y, planet.radius + 16, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  const gradient = ctx.createRadialGradient(
    planet.x - planet.radius * 0.35, planet.y - planet.radius * 0.35, planet.radius * 0.1,
    planet.x, planet.y, planet.radius,
  );
  gradient.addColorStop(0, planet.colorLight);
  gradient.addColorStop(0.55, planet.color);
  gradient.addColorStop(1, planet.colorDark);
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.arc(planet.x, planet.y, planet.radius, 0, Math.PI * 2);
  ctx.fill();
  if (planet.ring) {
    ctx.strokeStyle = 'rgba(220, 235, 255, 0.55)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.ellipse(planet.x, planet.y, planet.radius * 1.55, planet.radius * 0.42, -0.35, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(planet.x, planet.y, planet.radius, 0, Math.PI * 2);
  ctx.stroke();
  drawBodyLabel(ctx, planet.x, planet.y - planet.radius - 14, planet.name, planet.resource, planet.remaining, planet.total);
}

function drawSite(ctx, world, site) {
  const pulse = 0.5 + 0.5 * Math.sin(world.time * 3 + site.x);
  ctx.strokeStyle = `rgba(255, 200, 240, ${0.3 + 0.4 * pulse})`;
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 6]);
  ctx.beginPath();
  ctx.arc(site.x, site.y, site.radius + 14, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = site.color;
  ctx.beginPath();
  ctx.arc(site.x, site.y, site.radius * 0.55, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 15px ${HUD_FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('?', site.x, site.y + 5);
  drawBodyLabel(ctx, site.x, site.y - site.radius - 14, site.name, site.resource, site.found ? 0 : site.bonus, site.bonus);
}

function drawBodyLabel(ctx, x, y, name, resource, remaining, total) {
  ctx.textAlign = 'center';
  ctx.font = `bold 16px ${HUD_FONT}`;
  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = 'rgba(0,0,0,0.8)';
  ctx.shadowBlur = 6;
  ctx.fillText(name, x, y);
  ctx.shadowBlur = 0;
  ctx.font = `13px ${HUD_FONT}`;
  ctx.fillStyle = '#ffe89a';
  const left = remaining !== undefined && total !== undefined ? `${resource} · 剩 ${Math.ceil(remaining)}` : resource;
  ctx.fillText(left, x, y + 22);
}

function drawHomeBase(ctx, world) {
  const base = HOME_BASE;
  const glow = ctx.createRadialGradient(base.x, base.y, 0, base.x, base.y, base.radius * 2.2);
  glow.addColorStop(0, 'rgba(77, 178, 255, 0.35)');
  glow.addColorStop(1, 'rgba(77, 178, 255, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(base.x, base.y, base.radius * 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = base.colorDark;
  ctx.strokeStyle = '#bfe6ff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(base.x, base.y, base.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#bfe6ff';
  ctx.beginPath();
  ctx.arc(base.x, base.y, base.radius * 0.45, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#4db2ff';
  ctx.lineWidth = 4;
  for (let i = 0; i < 4; i += 1) {
    const angle = (i * Math.PI) / 2 + world.time * 0.25;
    ctx.beginPath();
    ctx.moveTo(base.x + Math.cos(angle) * (base.radius + 4), base.y + Math.sin(angle) * (base.radius + 4));
    ctx.lineTo(base.x + Math.cos(angle) * (base.radius + 10), base.y + Math.sin(angle) * (base.radius + 10));
    ctx.stroke();
  }
  drawBodyLabel(ctx, base.x, base.y - base.radius - 14, base.name, '补给 · 卸载', undefined, undefined);
}

function drawScanPulse(ctx, world) {
  if (!world.scan) return;
  const radius = 40 + world.scan.age * 420;
  ctx.strokeStyle = `rgba(120, 230, 255, ${Math.max(0, 0.8 - world.scan.age * 0.35)})`;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(world.scan.x, world.scan.y, radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(120, 230, 255, 0.9)';
  ctx.beginPath();
  ctx.arc(world.scan.x, world.scan.y, world.scan.radius + 10, 0, Math.PI * 2);
  ctx.stroke();
}

function drawNavLine(ctx, world) {
  if (!world.target) return;
  if (world.harvest && world.target === world.harvest.body) return;
  const ship = world.ship;
  ctx.strokeStyle = 'rgba(255, 232, 154, 0.65)';
  ctx.lineWidth = 2;
  ctx.setLineDash([10, 8]);
  ctx.beginPath();
  ctx.moveTo(ship.x, ship.y);
  ctx.lineTo(world.target.x, world.target.y);
  ctx.stroke();
  ctx.setLineDash([]);
  const dist = Math.round(Math.hypot(world.target.x - ship.x, world.target.y - ship.y));
  const labelX = ship.x + (world.target.x - ship.x) * 0.3;
  const labelY = ship.y + (world.target.y - ship.y) * 0.3 - 12;
  ctx.font = `bold 14px ${HUD_FONT}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe89a';
  ctx.shadowColor = 'rgba(0,0,0,0.8)';
  ctx.shadowBlur = 5;
  ctx.fillText(`${world.target.name} · ${dist} 米`, labelX, labelY);
  ctx.shadowBlur = 0;
}

// ------------------------------------------------------------ the ship

function drawShip(ctx, world) {
  const ship = world.ship;
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle);
  if (ship.thrusting) {
    const flicker = 0.75 + 0.25 * Math.sin(world.time * 42);
    const flame = ctx.createLinearGradient(-14, 0, -14 - 30 * flicker, 0);
    flame.addColorStop(0, 'rgba(255, 200, 80, 0.95)');
    flame.addColorStop(1, 'rgba(255, 90, 20, 0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-13, -7);
    ctx.lineTo(-14 - 30 * flicker, 0);
    ctx.lineTo(-13, 7);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#e8eef4';
  ctx.strokeStyle = '#7fa8c8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(20, 0);
  ctx.lineTo(-12, -12);
  ctx.lineTo(-6, 0);
  ctx.lineTo(-12, 12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#37e0ff';
  ctx.beginPath();
  ctx.arc(6, 0, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  if (world.harvest) {
    const body = world.harvest.body;
    ctx.strokeStyle = 'rgba(120, 255, 170, 0.8)';
    ctx.lineWidth = 3;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(ship.x, ship.y);
    ctx.lineTo(body.x, body.y);
    ctx.stroke();
    ctx.setLineDash([]);
    const barWidth = 180;
    const barX = ship.x - barWidth / 2;
    const barY = ship.y - 52;
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(barX - 2, barY - 2, barWidth + 4, 16);
    ctx.fillStyle = '#4dff88';
    ctx.fillRect(barX, barY, barWidth * world.harvest.progress, 12);
    ctx.font = `bold 13px ${HUD_FONT}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`采集中 ${body.resource}`, ship.x, barY - 6);
  }
}

// ------------------------------------------------------------ HUD

function panel(ctx, x, y, width, height) {
  ctx.fillStyle = 'rgba(3, 12, 30, 0.72)';
  ctx.strokeStyle = 'rgba(90, 180, 255, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, 10);
  ctx.fill();
  ctx.stroke();
}

function drawHud(ctx, world) {
  panel(ctx, 16, 14, 560, 86);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#8fb8e8';
  ctx.font = `12px ${HUD_FONT}`;
  ctx.fillText('货 舱', 34, 38);
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 30px ${NUM_FONT}`;
  const cargoText = `${Math.floor(world.cargo)}`;
  ctx.fillText(cargoText, 34, 70);
  ctx.font = `16px ${NUM_FONT}`;
  ctx.fillStyle = '#8fb8e8';
  ctx.fillText(`/ ${SHIP.cargoMax}`, 34 + ctx.measureText(cargoText).width + 90, 70);
  ctx.fillStyle = '#8fb8e8';
  ctx.font = `12px ${HUD_FONT}`;
  ctx.fillText('已 上 交', 220, 38);
  ctx.fillStyle = '#ffe89a';
  ctx.font = `bold 30px ${NUM_FONT}`;
  const depositedText = `${Math.floor(world.deposited)}`;
  ctx.fillText(depositedText, 220, 70);
  ctx.font = `16px ${NUM_FONT}`;
  ctx.fillStyle = '#8fb8e8';
  ctx.fillText(`/ ${MISSION.goalDeposit}`, 220 + ctx.measureText(depositedText).width + 96, 70);
  ctx.fillStyle = '#8fb8e8';
  ctx.font = `12px ${HUD_FONT}`;
  ctx.fillText('发 现', 420, 38);
  ctx.fillStyle = '#c9a6ff';
  ctx.font = `bold 30px ${NUM_FONT}`;
  ctx.fillText(`${world.discoveries}`, 420, 70);

  panel(ctx, CANVAS_WIDTH - 316, 14, 300, 86);
  const minutes = Math.floor(Math.max(0, MISSION.timeLimitSeconds - world.time) / 60);
  const seconds = Math.floor(Math.max(0, MISSION.timeLimitSeconds - world.time) % 60);
  ctx.fillStyle = '#8fb8e8';
  ctx.font = `12px ${HUD_FONT}`;
  ctx.fillText('剩余时间', CANVAS_WIDTH - 298, 38);
  ctx.fillStyle = world.time > MISSION.timeLimitSeconds - 60 ? '#ff7a6e' : '#ffffff';
  ctx.font = `bold 26px ${NUM_FONT}`;
  ctx.fillText(`${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`, CANVAS_WIDTH - 298, 70);
  ctx.fillStyle = '#8fb8e8';
  ctx.font = `12px ${HUD_FONT}`;
  ctx.fillText('燃 料', CANVAS_WIDTH - 178, 38);
  const fuelWidth = 118;
  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  ctx.fillRect(CANVAS_WIDTH - 178, 52, fuelWidth, 14);
  ctx.fillStyle = world.fuel < 25 ? '#ff7a6e' : '#37e0ff';
  ctx.fillRect(CANVAS_WIDTH - 178, 52, fuelWidth * (world.fuel / SHIP.fuelMax), 14);
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 13px ${NUM_FONT}`;
  ctx.fillText(`${Math.floor(world.fuel)}%`, CANVAS_WIDTH - 178, 84);

  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(200, 220, 255, 0.75)';
  ctx.font = `12px ${HUD_FONT}`;
  ctx.fillText('WASD / 方向键 飞行 · E 采集 · 空格 扫描 · 点击行星导航 · M 静音 · R 重开', CANVAS_WIDTH - 16, CANVAS_HEIGHT - 14);
  ctx.textAlign = 'left';
}

function drawLogPanel(ctx, world) {
  const width = 430;
  const height = 158;
  const x = 16;
  const y = CANVAS_HEIGHT - height - 16;
  panel(ctx, x, y, width, height);
  ctx.fillStyle = '#8fb8e8';
  ctx.font = `bold 13px ${HUD_FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText('▸ 发现日志', x + 14, y + 22);
  ctx.font = `13px ${HUD_FONT}`;
  const lines = world.log.slice(-5);
  lines.forEach((entry, i) => {
    const lineY = y + 46 + i * 22;
    ctx.fillStyle = '#5f8fc0';
    ctx.fillText(entry.stamp, x + 14, lineY);
    ctx.fillStyle = i === lines.length - 1 ? '#ffffff' : '#b9d2ee';
    const text = entry.text.length > 34 ? `${entry.text.slice(0, 34)}…` : entry.text;
    ctx.fillText(text, x + 62, lineY);
  });
}

function drawMinimap(ctx, world) {
  const width = 210;
  const height = 147;
  const x = CANVAS_WIDTH - width - 16;
  const y = CANVAS_HEIGHT - height - 40;
  panel(ctx, x, y, width, height);
  const scaleX = width / WORLD_WIDTH;
  const scaleY = height / WORLD_HEIGHT;
  const dot = (wx, wy) => [x + wx * scaleX, y + wy * scaleY];
  ctx.fillStyle = '#4db2ff';
  const [bx, by] = dot(HOME_BASE.x, HOME_BASE.y);
  ctx.fillRect(bx - 3, by - 3, 6, 6);
  for (const planet of world.planets) {
    const [px, py] = dot(planet.x, planet.y);
    ctx.fillStyle = planet.color;
    ctx.beginPath();
    ctx.arc(px, py, planet.discovered ? 4 : 3, 0, Math.PI * 2);
    ctx.fill();
    if (!planet.discovered) {
      ctx.strokeStyle = 'rgba(255, 230, 120, 0.8)';
      ctx.beginPath();
      ctx.arc(px, py, 5.5, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  for (const site of world.sites) {
    if (site.found) continue;
    const [sx, sy] = dot(site.x, site.y);
    ctx.fillStyle = '#e86fd0';
    ctx.fillRect(sx - 2, sy - 2, 4, 4);
  }
  const [sx, sy] = dot(world.ship.x, world.ship.y);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(sx + 6, sy);
  ctx.lineTo(sx - 4, sy - 4);
  ctx.lineTo(sx - 4, sy + 4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#8fb8e8';
  ctx.font = `11px ${HUD_FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText('星 图', x + 8, y + 14);
}

function drawCenterMessage(ctx, world) {
  if (!world.message || world.time > world.messageUntil) return;
  ctx.textAlign = 'center';
  ctx.font = `bold 22px ${HUD_FONT}`;
  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = 'rgba(0,0,0,0.9)';
  ctx.shadowBlur = 8;
  ctx.fillText(world.message, CANVAS_WIDTH / 2, 132);
  ctx.shadowBlur = 0;
  ctx.textAlign = 'left';
}

// ------------------------------------------------------------ screens

function dimScreen(ctx) {
  ctx.fillStyle = 'rgba(2, 8, 22, 0.72)';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
}

function drawTitleScreen(ctx, world) {
  dimScreen(ctx);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 64px ${HUD_FONT}`;
  ctx.shadowColor = 'rgba(55, 224, 255, 0.6)';
  ctx.shadowBlur = 24;
  ctx.fillText('深空拾荒者', CANVAS_WIDTH / 2, 250);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffe89a';
  ctx.font = `20px ${HUD_FONT}`;
  ctx.fillText('DEEP SPACE SCAVENGER · 开着打捞船，去星图边缘淘金', CANVAS_WIDTH / 2, 292);
  ctx.fillStyle = '#cfe6ff';
  ctx.font = `17px ${HUD_FONT}`;
  const lines = [
    'WASD / 方向键：点火飞行（耗燃料）　·　E：靠近行星按住采集',
    '空格：扫描最近的采集点　·　点击行星：标出导航线',
    '货舱满了就回启航站卸载、加油；越远的行星越值钱',
    '目标：6 分钟内上交 400 单位资源',
  ];
  lines.forEach((line, i) => ctx.fillText(line, CANVAS_WIDTH / 2, 352 + i * 32));
  const blink = 0.6 + 0.4 * Math.sin(world.time * 3);
  ctx.fillStyle = `rgba(255, 255, 255, ${blink})`;
  ctx.font = `bold 22px ${HUD_FONT}`;
  ctx.fillText('按 回车 或 点击 开始启航', CANVAS_WIDTH / 2, 540);
  ctx.textAlign = 'left';
}

function drawEndScreen(ctx, world, won) {
  dimScreen(ctx);
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? '#ffe89a' : '#ff9a8e';
  ctx.font = `bold 56px ${HUD_FONT}`;
  ctx.fillText(won ? '满载而归！' : '任务结束', CANVAS_WIDTH / 2, 300);
  ctx.fillStyle = '#ffffff';
  ctx.font = `22px ${HUD_FONT}`;
  ctx.fillText(
    `已上交 ${Math.floor(world.deposited)} 单位资源 · 发现 ${world.discoveries} 处 · 用时 ${formatTime(world.time)}`,
    CANVAS_WIDTH / 2,
    352,
  );
  ctx.fillStyle = '#cfe6ff';
  ctx.font = `17px ${HUD_FONT}`;
  ctx.fillText(won ? '拾荒者号带着满舱战利品返航，星图边缘还有更多宝藏。' : '打捞船返航检修——下一次，规划好路线再出发。', CANVAS_WIDTH / 2, 392);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.font = `bold 20px ${HUD_FONT}`;
  ctx.fillText('按 R 再来一局', CANVAS_WIDTH / 2, 470);
  ctx.textAlign = 'left';
}

function formatTime(seconds) {
  const minutes = Math.floor(seconds / 60);
  const rest = Math.floor(seconds % 60);
  return `${String(minutes).padStart(2, '0')}:${String(rest).padStart(2, '0')}`;
}
