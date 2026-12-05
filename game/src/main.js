// Deep Space Scavenger: the entry point.
// Boots the canvas, runs the fixed-step loop, wires input to the world and
// sound to the events. ?scene=depart|orbit|harvest|return freezes one staged
// frame for screenshots; without it, the game plays normally.

import { CANVAS_WIDTH, CANVAS_HEIGHT, WORLD_WIDTH, WORLD_HEIGHT, HOME_BASE } from './config.js';
import {
  createWorld, startRun, resetWorld, stepWorld, nearestBody,
  SCREEN_TITLE, SCREEN_PLAY,
  EVENT_DISCOVER, EVENT_DOCK, EVENT_WIN, EVENT_OVER, EVENT_SCAN,
} from './world.js';
import { createInput, attachInput, pollInput, clearPressed, wasPressed } from './input.js';
import { drawGame } from './render.js';
import { stageScene } from './scenes.js';
import {
  createAudio, unlockAudio, setThrustSound, toggleMute,
  playHarvestTick, playDiscovery, playDock, playScan, playWin, playOver,
} from './audio.js';

const canvas = document.getElementById('game');
const statusLine = document.getElementById('status');
canvas.width = CANVAS_WIDTH;
canvas.height = CANVAS_HEIGHT;
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(window.location.search);
const sceneName = params.get('scene');
const world = createWorld();
const input = createInput();
const audio = createAudio();
attachInput(input, canvas);

let frozen = false;
let paused = false;
let lastTickAt = 0;
let harvestTickAt = 0;

if (sceneName) {
  stageScene(sceneName, world);
  frozen = true;
  drawGame(ctx, world);
  document.title = `Deep Space Scavenger — ${sceneName}`;
} else {
  requestAnimationFrame(frame);
}

/** Report a runtime error in the title, so a headless run can see it. */
window.addEventListener('error', (event) => {
  document.title = `ERR: ${event.message}`;
});

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, lastTickAt === 0 ? 0.016 : (now - lastTickAt) / 1000);
  lastTickAt = now;
  pollInput(input);
  handleOneShotKeys();
  handleClickNavigation();
  if (!paused && !frozen && world.screen === SCREEN_PLAY) {
    const events = stepWorld(world, input, dt);
    handleEvents(events);
    setThrustSound(audio, world.ship.thrusting);
  } else {
    setThrustSound(audio, false);
  }
  if (world.screen === SCREEN_PLAY && world.harvest && world.time - harvestTickAt > 0.24) {
    harvestTickAt = world.time;
    playHarvestTick(audio);
  }
  clearPressed(input);
  drawGame(ctx, world);
  updateStatusLine();
}

/** Enter/R to start or restart, P to pause, M to mute. */
function handleOneShotKeys() {
  if (wasPressed(input, 'Enter')) {
    unlockAudio(audio);
    if (world.screen === SCREEN_TITLE) startRun(world);
  }
  if (wasPressed(input, 'KeyR')) {
    unlockAudio(audio);
    resetWorld(world);
    paused = false;
  }
  if (wasPressed(input, 'KeyP') && world.screen === SCREEN_PLAY) {
    paused = !paused;
  }
  if (wasPressed(input, 'KeyM')) {
    unlockAudio(audio);
    const muted = toggleMute(audio);
    document.title = muted ? 'Deep Space Scavenger (muted)' : 'Deep Space Scavenger';
  }
}

/** A click marks the nearest body as the navigation target. */
function handleClickNavigation() {
  if (!input.clicked) return;
  input.clicked = false;
  unlockAudio(audio);
  if (world.screen === SCREEN_TITLE) {
    startRun(world);
    return;
  }
  if (world.screen !== SCREEN_PLAY) return;
  const cameraX = Math.max(CANVAS_WIDTH / 2, Math.min(WORLD_WIDTH - CANVAS_WIDTH / 2, world.ship.x));
  const cameraY = Math.max(CANVAS_HEIGHT / 2, Math.min(WORLD_HEIGHT - CANVAS_HEIGHT / 2, world.ship.y));
  const worldX = input.clickX + cameraX - CANVAS_WIDTH / 2;
  const worldY = input.clickY + cameraY - CANVAS_HEIGHT / 2;
  let best = null;
  let bestDist = Infinity;
  const bodies = [...world.planets, ...world.sites, HOME_BASE];
  for (const body of bodies) {
    const d = Math.hypot(body.x - worldX, body.y - worldY);
    if (d < bestDist) {
      bestDist = d;
      best = body;
    }
  }
  if (best !== null && bestDist < 400) {
    world.target = best;
  }
}

/** Turn world events into sounds. */
function handleEvents(events) {
  if (events & EVENT_DISCOVER) playDiscovery(audio);
  if (events & EVENT_DOCK) playDock(audio);
  if (events & EVENT_SCAN) playScan(audio);
  if (events & EVENT_WIN) playWin(audio);
  if (events & EVENT_OVER) playOver(audio);
}

/** The screen-reader status line: score, fuel, nearest body. */
function updateStatusLine() {
  const { body, gap } = nearestBody(world);
  const nearest = body === null ? '无' : `${body.name} ${Math.round(gap)} 米`;
  statusLine.textContent = `深空拾荒者：货舱 ${Math.floor(world.cargo)}，已上交 ${Math.floor(world.deposited)}，燃料 ${Math.floor(world.fuel)}%，最近 ${nearest}`;
}
