// Boot and the frame loop: wires input, audio, world and renderer together,
// runs the fixed-step simulation, and owns the screen state machine
// (title, help, play, pause, game over). ?shot=<scene> stages a screenshot instead.

import { FIELD, STEP } from './config.js';
import {
  EVENT_BIG_EXPLODE,
  EVENT_BOMB,
  EVENT_BOSS,
  EVENT_DASH,
  EVENT_ENEMY_SHOOT,
  EVENT_EXPLODE,
  EVENT_EXTRA_LIFE,
  EVENT_GAME_OVER,
  EVENT_GRAZE,
  EVENT_HIT,
  EVENT_PICKUP,
  EVENT_POWERUP,
  EVENT_SHIELD_BREAK,
  EVENT_SHOOT,
  EVENT_WAVE_START,
  createWorld,
} from './world.js';
import { createEffects } from './particles.js';
import { SCREEN_OVER, SCREEN_PAUSE, SCREEN_PLAY, SCREEN_TITLE, createRenderer } from './render.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { makeRng, seedFromUrl } from './rng.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const statusLine = document.getElementById('status');
const rng = makeRng(seedFromUrl());
const effects = createEffects(rng);
const world = createWorld(rng, effects);
const renderer = createRenderer(canvas);
const input = createInput(canvas, FIELD);
const audio = createAudio();

const BEST_KEY = 'starwarden-best';
let best = 0;
try {
  best = Number.parseInt(window.localStorage.getItem(BEST_KEY) || '0', 10) || 0;
} catch {
  best = 0;
}
let isNewBest = false;
let screen = SCREEN_TITLE;
let showHelp = false;
let helpReturn = SCREEN_TITLE;
let statusTimer = 0;

function announce(text) {
  statusLine.textContent = text;
  statusTimer = 2;
}

function saveBest() {
  if (world.state.score > best) {
    best = world.state.score;
    isNewBest = true;
    try {
      window.localStorage.setItem(BEST_KEY, String(best));
    } catch {
      // Storage can be unavailable (private mode); the best score simply will not persist.
    }
  }
}

function startGame() {
  audio.unlock();
  world.reset();
  isNewBest = false;
  screen = SCREEN_PLAY;
  showHelp = false;
  audio.startMusic();
  announce('Wave 1. Good hunting, Warden.');
}

function playEventSounds(events) {
  if (events & EVENT_SHOOT) audio.shoot();
  if (events & EVENT_ENEMY_SHOOT) audio.enemyShoot();
  if (events & EVENT_EXPLODE) audio.explode(false);
  if (events & EVENT_BIG_EXPLODE) audio.explode(true);
  if (events & EVENT_HIT) audio.hit();
  if (events & EVENT_GRAZE) audio.graze();
  if (events & EVENT_PICKUP) audio.pickup();
  if (events & EVENT_POWERUP) audio.powerup();
  if (events & EVENT_DASH) audio.dash();
  if (events & EVENT_BOMB) audio.bomb();
  if (events & EVENT_SHIELD_BREAK) audio.shieldBreak();
  if (events & EVENT_WAVE_START) audio.waveStart();
  if (events & EVENT_BOSS) audio.bossAlarm();
  if (events & EVENT_EXTRA_LIFE) audio.extraLife();
  if (events & EVENT_GAME_OVER) {
    audio.gameOver();
    audio.stopMusic();
  }
}

function frame(dt) {
  const edges = input.consumeEdges();
  if (edges.mute) announce(audio.toggleMute() ? 'Sound muted.' : 'Sound on.');

  if (showHelp) {
    if (edges.help || edges.start || edges.pause) {
      showHelp = false;
      screen = helpReturn;
    }
  } else if (edges.help && screen !== SCREEN_OVER) {
    helpReturn = screen;
    showHelp = true;
  } else if (screen === SCREEN_TITLE) {
    world.stepAttract(dt);
    if (edges.start) startGame();
  } else if (screen === SCREEN_PLAY) {
    if (edges.pause) {
      screen = SCREEN_PAUSE;
      audio.stopMusic();
    } else {
      const events = world.step(dt, input.state, edges);
      playEventSounds(events);
      if (world.state.gameOver) {
        saveBest();
        screen = SCREEN_OVER;
        announce(`Game over. Final score ${world.state.score}.`);
      }
    }
  } else if (screen === SCREEN_PAUSE) {
    if (edges.pause || edges.start) {
      screen = SCREEN_PLAY;
      audio.startMusic();
    }
  } else if (screen === SCREEN_OVER) {
    world.stepAttract(dt);
    if (edges.start) startGame();
  }

  if (statusTimer > 0) {
    statusTimer -= dt;
    if (statusTimer <= 0) statusLine.textContent = '';
  }

  renderer.drawBackground(world.state.time, dt);
  renderer.drawWorld(world.state, effects, world.state.time);
  if (screen === SCREEN_PLAY || screen === SCREEN_PAUSE) {
    renderer.drawHud(world.state, best);
    renderer.drawBossBar(world.boss);
  }
  if (screen === SCREEN_TITLE) renderer.drawTitle(world.state.time, best);
  if (screen === SCREEN_PAUSE) renderer.drawPause();
  if (screen === SCREEN_OVER) {
    renderer.drawHud(world.state, best);
    renderer.drawGameOver(world.state, best, isNewBest, world.state.time);
  }
  if (showHelp) renderer.drawHelp();
  if (input.state.usingTouch) renderer.drawTouchSticks(input.sticks);
}

const shotName = new URLSearchParams(window.location.search).get('shot');
if (shotName) {
  const staged = stageShot(shotName, world);
  screen = staged.screen;
  best = Math.max(best, staged.best);
  if (screen === SCREEN_OVER) isNewBest = true;
  // Redraw the staged frame on every animation frame so a screenshot taken at any
  // moment lands on a fully painted canvas.
  function drawShot() {
    renderer.drawBackground(world.state.time, 0);
    renderer.drawWorld(world.state, effects, world.state.time);
    if (screen === SCREEN_PLAY || screen === SCREEN_OVER) {
      renderer.drawHud(world.state, best);
      renderer.drawBossBar(world.boss);
    }
    if (screen === SCREEN_TITLE) renderer.drawTitle(1, best);
    if (screen === SCREEN_OVER) renderer.drawGameOver(world.state, best, isNewBest, 1);
    document.title = `STARWARDEN shot:${shotName} ready`;
    requestAnimationFrame(drawShot);
  }
  requestAnimationFrame(drawShot);
} else {
  let last = performance.now();
  let accumulator = 0;
  function loop(now) {
    const elapsed = Math.min((now - last) / 1000, 0.1);
    last = now;
    accumulator += elapsed;
    while (accumulator >= STEP) {
      frame(STEP);
      accumulator -= STEP;
    }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
}
