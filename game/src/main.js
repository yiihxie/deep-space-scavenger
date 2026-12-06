// Main Entry Point: Canvas Lifecycle, Fixed-Step Loop, Input Dispatch,
// ?scene=1..4 Deterministic Showcase Hook, and ?selftest=1 Headless Playthrough Hook.

import { SpaceAudio } from './audio.js';
import { InputController } from './input.js';
import {
  createWorld,
  stepWorld,
  triggerRadarScan,
  setNavTargetAtWorldPos,
  purchaseUpgrade,
} from './world.js';
import { SpaceRenderer } from './render.js';
import { renderHud } from './hud.js';
import { buildShowcaseScene } from './scenes.js';
import { runFullSelftest } from './selftest.js';

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(window.location.search);
const sceneParam = params.get('scene');
const selftestMode = params.get('selftest') === '1';

function resizeCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = window.innerWidth || 1280;
  const h = window.innerHeight || 800;
  canvas.logicalWidth = w;
  canvas.logicalHeight = h;
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

const audio = new SpaceAudio();
const input = new InputController(canvas);

let world = createWorld(20261206);
const renderer = new SpaceRenderer(world);

function drawFrame() {
  const w = canvas.logicalWidth;
  const h = canvas.logicalHeight;
  renderer.renderWorld(ctx, world, w, h);
  const regions = renderHud(ctx, world, w, h, audio.muted);
  input.setUiRegions(regions);
}

resizeCanvas();
window.addEventListener('resize', () => {
  resizeCanvas();
  drawFrame();
});

function handleUiAction(action, region) {
  audio.ensureContext();
  if (action === 'toggle-upgrade') {
    world.upgradeMenuOpen = !world.upgradeMenuOpen;
  } else if (action === 'toggle-mute') {
    audio.toggleMute();
  } else if (action === 'toggle-help') {
    world.showControls = !world.showControls;
  } else if (action === 'buy-upgrade' && region.upgradeId) {
    purchaseUpgrade(world, region.upgradeId, audio);
  } else if (action === 'restart') {
    world = createWorld(20261206);
  }
}

function processDiscreteInput() {
  if (input.consumePress('KeyR')) {
    audio.ensureContext();
    world = createWorld(20261206);
    return;
  }
  if (input.consumePress('KeyP')) {
    world.paused = !world.paused;
  }
  if (input.consumePress('KeyM')) {
    audio.toggleMute();
  }
  if (input.consumePress('KeyU')) {
    audio.ensureContext();
    world.upgradeMenuOpen = !world.upgradeMenuOpen;
  }
  if (input.consumePress('KeyH')) {
    world.showControls = !world.showControls;
  }
  if (input.consumePress('Space')) {
    audio.ensureContext();
    triggerRadarScan(world, audio);
  }

  // Hotkeys 1-4 for quick upgrade purchase when Upgrade Bay is open
  if (world.upgradeMenuOpen) {
    if (input.consumePress('Digit1')) purchaseUpgrade(world, 'cargo', audio);
    if (input.consumePress('Digit2')) purchaseUpgrade(world, 'fuel', audio);
    if (input.consumePress('Digit3')) purchaseUpgrade(world, 'engine', audio);
    if (input.consumePress('Digit4')) purchaseUpgrade(world, 'scanner', audio);
  }

  // Mouse clicks: UI hit-test first, otherwise set navigation course to clicked world body
  const clicks = input.consumeClicks();
  for (const pt of clicks) {
    audio.ensureContext();
    const uiHit = input.hitTestUi(pt.x, pt.y);
    if (uiHit) {
      handleUiAction(uiHit.action, uiHit);
      continue;
    }
    const wx = pt.x - canvas.logicalWidth * 0.5 + world.camera.x;
    const wy = pt.y - canvas.logicalHeight * 0.5 + world.camera.y;
    setNavTargetAtWorldPos(world, wx, wy);
  }
}

// Mode 1: Deterministic Showcase Scene (?scene=1..4) for Screenshot Capture
if (sceneParam) {
  const idx = Math.max(1, Math.min(4, parseInt(sceneParam, 10) || 1));
  world = buildShowcaseScene(idx);
  resizeCanvas();
  drawFrame();
  requestAnimationFrame(() => {
    resizeCanvas();
    drawFrame();
  });
  window.__SCENE_READY__ = idx;
  document.title = `SCENE:${idx}:READY`;
} else if (selftestMode) {
  // Mode 2: Automated Headless Playthrough Verification (?selftest=1)
  const { world: testedWorld, result } = runFullSelftest();
  world = testedWorld;
  drawFrame();
  window.__SELFTEST_RESULT__ = result;
  document.title = result.passed ? 'SELFTEST:PASS' : 'SELFTEST:FAIL';
  const badge = document.createElement('pre');
  badge.id = 'selftest-report';
  badge.textContent = JSON.stringify(result, null, 2);
  badge.style.cssText =
    'position:fixed;right:12px;bottom:12px;z-index:20;margin:0;padding:10px;background:rgba(4,10,22,0.92);color:#34d399;border:1px solid #34d399;font:12px monospace;';
  document.body.appendChild(badge);
} else {
  // Mode 3: Interactive 60Hz Fixed-Step Play Loop
  let lastTime = performance.now();
  let accumulator = 0;
  const fixedDt = 1 / 60;

  function tick(now) {
    const frameDt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;

    processDiscreteInput();
    const flight = input.getFlightInput();
    if (flight.thrust !== 0 || flight.mine) {
      audio.ensureContext();
    }

    accumulator += frameDt;
    while (accumulator >= fixedDt) {
      stepWorld(world, fixedDt, flight, audio);
      accumulator -= fixedDt;
    }

    input.clearFrameEdges();
    drawFrame();
    requestAnimationFrame(tick);
  }

  drawFrame();
  requestAnimationFrame(tick);
}
