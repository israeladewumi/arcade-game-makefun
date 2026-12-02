// Screenshot scenes behind ?shot=action|title|boss|over. Each scene plays the real rules
// forward from a fresh world with a seeded autopilot, so every frame is what a real game
// looks like and the same seed always gives the same frame.

import { FIELD, STEP } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { isBossWave } from './waves.js';

const NO_EDGES = { dash: false, bomb: false, start: false, pause: false, mute: false, help: false };

/**
 * A competent pilot: aims at the nearest enemy, keeps a fighting distance, sidesteps
 * incoming bullets, grabs pickups and dashes out of point-blank danger.
 * `skill` 1 is sharp; lower values react late and fly carelessly (for the game-over shot).
 */
export function autopilotInput(state, skill) {
  const player = state.player;
  const input = { moveX: 0, moveY: 0, aimX: player.x, aimY: player.y - 100, firing: true };
  const edges = { ...NO_EDGES };

  let nearest = null;
  let nearestDist = Infinity;
  for (const enemy of state.enemies) {
    const dist = Math.hypot(enemy.x - player.x, enemy.y - player.y);
    if (dist < nearestDist) {
      nearestDist = dist;
      nearest = enemy;
    }
  }
  if (nearest) {
    const lead = nearestDist / 560;
    const aimError = (1 - skill) * 0.55 * Math.sin(state.time * 1.7);
    const baseAngle = Math.atan2(nearest.y + nearest.vy * lead - player.y, nearest.x + nearest.vx * lead - player.x) + aimError;
    input.aimX = player.x + Math.cos(baseAngle) * 200;
    input.aimY = player.y + Math.sin(baseAngle) * 200;
  }

  let fleeX = 0;
  let fleeY = 0;
  const dangerRadius = 150 * skill + 40;
  for (const enemy of state.enemies) {
    const dx = player.x - enemy.x;
    const dy = player.y - enemy.y;
    const dist = Math.hypot(dx, dy) || 1;
    if (dist < dangerRadius + enemy.radius) {
      const weight = ((dangerRadius + enemy.radius - dist) / dangerRadius) * (0.35 + skill * 0.85);
      fleeX += (dx / dist) * weight * 2.2;
      fleeY += (dy / dist) * weight * 2.2;
    }
  }
  let bulletThreat = null;
  for (const bullet of state.bullets) {
    if (bullet.friendly) continue;
    const dx = player.x - bullet.x;
    const dy = player.y - bullet.y;
    const dist = Math.hypot(dx, dy) || 1;
    const closing = (bullet.vx * dx + bullet.vy * dy) / dist;
    // Closest approach of the bullet's straight path to the player: only dodge true
    // collisions, and let near misses skim past so they register as grazes.
    const speed = Math.hypot(bullet.vx, bullet.vy) || 1;
    const closest = Math.abs(bullet.vx * dy - bullet.vy * dx) / speed;
    if (skill > 0.5 && dist < 150 && closing > 40 && closest < 17) {
      const side = bullet.vx * dy - bullet.vy * dx > 0 ? 1 : -1;
      fleeX += (-bullet.vy / 200) * side * 1.7;
      fleeY += (bullet.vx / 200) * side * 1.7;
      if (dist < 54) bulletThreat = bullet;
    }
  }

  let targetX = FIELD.width / 2;
  let targetY = FIELD.height / 2 + 60;
  if (state.pickups.length > 0) {
    let bestPickup = null;
    let bestDist = Infinity;
    for (const pickup of state.pickups) {
      const dist = Math.hypot(pickup.x - player.x, pickup.y - player.y);
      if (dist < bestDist) {
        bestDist = dist;
        bestPickup = pickup;
      }
    }
    targetX = bestPickup.x;
    targetY = bestPickup.y;
  } else if (nearest && skill < 0.4) {
    // The careless pilot flies straight at its target and takes the hits that follow.
    targetX = nearest.x;
    targetY = nearest.y;
  } else if (nearest) {
    const dx = player.x - nearest.x;
    const dy = player.y - nearest.y;
    const dist = Math.hypot(dx, dy) || 1;
    const orbitDir = Math.floor(state.time / 2.4) % 2 === 0 ? 1 : -1;
    targetX = nearest.x + (dx / dist) * 210 + (-dy / dist) * orbitDir * 90;
    targetY = nearest.y + (dy / dist) * 210 + (dx / dist) * orbitDir * 90;
  }

  let moveX = (targetX - player.x) / 130 + fleeX;
  let moveY = (targetY - player.y) / 130 + fleeY;
  const margin = 60;
  if (player.x < margin) moveX += 1.4;
  if (player.x > FIELD.width - margin) moveX -= 1.4;
  if (player.y < margin + 40) moveY += 1.4;
  if (player.y > FIELD.height - margin) moveY -= 1.4;
  const len = Math.hypot(moveX, moveY);
  if (len > 1) {
    moveX /= len;
    moveY /= len;
  }
  input.moveX = moveX;
  input.moveY = moveY;
  if (bulletThreat) edges.dash = true;
  if (state.enemies.length >= 9 && state.bombs > 0 && skill > 0.8) edges.bomb = true;
  return { input, edges };
}

function playForward(world, seconds, skill, stopAtWave) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const { input, edges } = autopilotInput(world.state, skill);
    world.step(STEP, input, edges);
    if (world.state.gameOver) break;
    if (stopAtWave && world.state.wave >= stopAtWave && world.state.waveState === 'fighting' && world.state.enemies.length >= 4) break;
  }
}

/**
 * Stage the named scene in `world` and return the screen to draw over it.
 * action: mid wave-3 firefight (the cover). title: attract mode behind the title.
 * boss: the Warden fight. over: a careless pilot's last stand, ending in game over.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'title') {
    for (let i = 0; i < 4 / STEP; i += 1) world.stepAttract(STEP);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'boss') {
    world.state.player.spread = 3;
    world.state.player.shield = true;
    world.state.bombs = 2;
    // Play forward until the Warden has been on screen for a few seconds, then freeze
    // the frame mid-fight with a believable score already banked.
    const cap = Math.floor(240 / STEP);
    for (let i = 0; i < cap; i += 1) {
      const { input, edges } = autopilotInput(world.state, 1);
      world.step(STEP, input, edges);
      const boss = world.boss;
      if (boss && boss.age > 4 && world.state.bullets.length >= 8 && world.state.player.y > 190) break;
      if (world.state.gameOver) break;
    }
    world.state.score = Math.max(world.state.score, 18450);
    return { screen: SCREEN_PLAY, best: 340000 };
  }
  if (name === 'over') {
    playForward(world, 420, 0.22, null);
    return { screen: world.state.gameOver ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
  }
  // Play into wave 4 (the first with sniper fire) and freeze on a dense frame:
  // several enemies alive, enemy bullets in the air, flux multiplier showing.
  const cap = Math.floor(180 / STEP);
  for (let i = 0; i < cap; i += 1) {
    const { input, edges } = autopilotInput(world.state, 1);
    world.step(STEP, input, edges);
    const enemyBullets = world.state.bullets.filter((b) => !b.friendly).length;
    const p = world.state.player;
    const central = p.x > 190 && p.x < FIELD.width - 190 && p.y > 185 && p.y < FIELD.height - 120;
    if (world.state.wave >= 4 && !isBossWave(world.state.wave) && world.state.waveState === 'fighting' && world.state.enemies.length >= 6 && enemyBullets >= 1 && central) break;
    if (world.state.gameOver) break;
  }
  return { screen: SCREEN_PLAY, best: 175000 };
}
