// Entity factories and per-enemy movement behaviours.
// The world owns the arrays; this file only creates entities and steers them.

import { ENEMY, FIELD, PLAYER, waveScaling } from './config.js';

export const KIND_CHASER = 'chaser';
export const KIND_SPINNER = 'spinner';
export const KIND_SPLITTER = 'splitter';
export const KIND_MINI = 'mini';
export const KIND_SNIPER = 'sniper';
export const KIND_BOSS = 'boss';

export const PICKUP_SHARD = 'shard';
export const PICKUP_SHIELD = 'shield';
export const PICKUP_SPREAD = 'spread';
export const PICKUP_BOMB = 'bomb';

export function createPlayer() {
  return {
    x: FIELD.width / 2,
    y: FIELD.height / 2,
    vx: 0,
    vy: 0,
    radius: PLAYER.radius,
    angle: -Math.PI / 2,
    fireTimer: 0,
    dashTimer: 0,
    dashCooldown: 0,
    dashDirX: 0,
    dashDirY: 0,
    invuln: 0,
    shield: false,
    spread: 1,
    alive: true,
    deathTimer: 0,
  };
}

/** Spawn position just inside a random edge, never on top of the player. */
export function edgeSpawn(rng, player) {
  for (let tries = 0; tries < 12; tries += 1) {
    const side = rng.int(0, 3);
    const margin = 34;
    let x = margin;
    let y = margin;
    if (side === 0) {
      x = rng.range(margin, FIELD.width - margin);
      y = margin;
    } else if (side === 1) {
      x = rng.range(margin, FIELD.width - margin);
      y = FIELD.height - margin;
    } else if (side === 2) {
      x = margin;
      y = rng.range(margin, FIELD.height - margin);
    } else {
      x = FIELD.width - margin;
      y = rng.range(margin, FIELD.height - margin);
    }
    if (Math.hypot(x - player.x, y - player.y) > 190) return { x, y };
  }
  return { x: FIELD.width / 2, y: 40 };
}

export function createEnemy(kind, x, y, wave, rng) {
  const base = ENEMY[kind];
  const scaling = waveScaling(wave);
  const hp = kind === KIND_BOSS ? base.hp + (wave - 5) * 14 : base.hp + scaling.hpBonus;
  return {
    kind,
    x,
    y,
    vx: 0,
    vy: 0,
    radius: base.radius,
    hp,
    maxHp: hp,
    speed: base.speed * scaling.speedMul * rng.range(0.9, 1.1),
    angle: rng.angle(),
    spin: rng.range(1.4, 2.6) * (rng.chance(0.5) ? 1 : -1),
    age: 0,
    spawnFlash: 0.35,
    fireTimer: rng.range(1.2, 2.4),
    telegraph: 0,
    hitFlash: 0,
    phase: rng.angle(),
    // Boss-only fields (unused by lesser kinds).
    shieldAngle: 0,
    burstTimer: 2.2,
    spawnTimer: 3.5,
    chargeTimer: 0,
    chargeState: 0,
  };
}

export function createBullet(x, y, angle, speed, friendly) {
  return {
    x,
    y,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    radius: friendly ? PLAYER.bulletRadius : 5,
    friendly,
    grazed: false,
    life: 2.4,
  };
}

export function createPickup(kind, x, y) {
  return { kind, x, y, vx: 0, vy: 0, radius: 11, age: 0, pulse: 0 };
}

function seek(enemy, player, dt, strength) {
  const dx = player.x - enemy.x;
  const dy = player.y - enemy.y;
  const len = Math.hypot(dx, dy) || 1;
  enemy.vx += ((dx / len) * enemy.speed - enemy.vx) * Math.min(1, dt * strength);
  enemy.vy += ((dy / len) * enemy.speed - enemy.vy) * Math.min(1, dt * strength);
}

/**
 * Steer one enemy for this step. Snipers and the boss also return a fire request:
 * { type: 'aimed' } or { type: 'burst' } or { type: 'spawn' }, handled by the world.
 */
export function steerEnemy(enemy, player, dt, rng) {
  enemy.age += dt;
  enemy.angle += enemy.spin * dt;
  if (enemy.spawnFlash > 0) enemy.spawnFlash -= dt;
  if (enemy.hitFlash > 0) enemy.hitFlash -= dt;
  let request = null;

  if (enemy.kind === KIND_CHASER || enemy.kind === KIND_MINI) {
    const wobble = Math.sin(enemy.age * 3.1 + enemy.phase) * 0.35;
    const dx = player.x - enemy.x;
    const dy = player.y - enemy.y;
    const len = Math.hypot(dx, dy) || 1;
    const px = -dy / len;
    const py = dx / len;
    enemy.vx += (((dx / len) + px * wobble) * enemy.speed - enemy.vx) * Math.min(1, dt * 2.6);
    enemy.vy += (((dy / len) + py * wobble) * enemy.speed - enemy.vy) * Math.min(1, dt * 2.6);
  } else if (enemy.kind === KIND_SPINNER) {
    const dx = player.x - enemy.x;
    const dy = player.y - enemy.y;
    const len = Math.hypot(dx, dy) || 1;
    const orbit = Math.sin(enemy.age * 2.2 + enemy.phase) > 0 ? 1 : -1;
    const tx = (dx / len) * 0.55 + (-dy / len) * orbit * 0.85;
    const ty = (dy / len) * 0.55 + (dx / len) * orbit * 0.85;
    enemy.vx += (tx * enemy.speed * 1.5 - enemy.vx) * Math.min(1, dt * 1.8);
    enemy.vy += (ty * enemy.speed * 1.5 - enemy.vy) * Math.min(1, dt * 1.8);
  } else if (enemy.kind === KIND_SPLITTER) {
    seek(enemy, player, dt, 1.4);
  } else if (enemy.kind === KIND_SNIPER) {
    const dx = player.x - enemy.x;
    const dy = player.y - enemy.y;
    const dist = Math.hypot(dx, dy) || 1;
    const desired = 270;
    const radial = dist > desired + 24 ? 1 : dist < desired - 24 ? -1 : 0;
    const strafe = Math.sin(enemy.age * 0.9 + enemy.phase) > 0 ? 1 : -1;
    enemy.vx += (((dx / dist) * radial + (-dy / dist) * strafe * 0.5) * enemy.speed - enemy.vx) * Math.min(1, dt * 2);
    enemy.vy += (((dy / dist) * radial + (dx / dist) * strafe * 0.5) * enemy.speed - enemy.vy) * Math.min(1, dt * 2);
    enemy.fireTimer -= dt;
    if (enemy.fireTimer <= 0.55 && enemy.telegraph === 0) enemy.telegraph = 0.55;
    if (enemy.telegraph > 0) {
      enemy.telegraph -= dt;
      if (enemy.telegraph <= 0) {
        enemy.fireTimer = rng.range(1.9, 2.7);
        request = { type: 'aimed' };
      }
    }
  } else if (enemy.kind === KIND_BOSS) {
    enemy.shieldAngle += dt * 0.55;
    const anchorX = FIELD.width / 2 + Math.cos(enemy.age * 0.32) * 210;
    const anchorY = 190 + Math.sin(enemy.age * 0.47) * 70;
    enemy.vx += ((anchorX - enemy.x) * 0.55 - enemy.vx) * Math.min(1, dt * 1.6);
    enemy.vy += ((anchorY - enemy.y) * 0.55 - enemy.vy) * Math.min(1, dt * 1.6);
    enemy.burstTimer -= dt;
    if (enemy.burstTimer <= 0) {
      enemy.burstTimer = enemy.hp < enemy.maxHp * 0.4 ? 1.7 : 2.4;
      request = { type: 'burst' };
    }
    enemy.spawnTimer -= dt;
    if (enemy.spawnTimer <= 0) {
      enemy.spawnTimer = 4.2;
      request = { type: 'spawn' };
    }
    enemy.fireTimer -= dt;
    if (enemy.fireTimer <= 0) {
      enemy.fireTimer = 1.15;
      request = { type: 'aimed' };
    }
  }

  enemy.x += enemy.vx * dt;
  enemy.y += enemy.vy * dt;
  enemy.x = Math.max(enemy.radius, Math.min(FIELD.width - enemy.radius, enemy.x));
  enemy.y = Math.max(enemy.radius, Math.min(FIELD.height - enemy.radius, enemy.y));
  return request;
}

/** Boss shield: three rotating arcs block bullets; the gaps between them are the way in. */
export function bossShieldBlocks(boss, angle) {
  const local = ((angle - boss.shieldAngle) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
  const segment = (Math.PI * 2) / 3;
  const within = local % segment;
  return within < segment * 0.58;
}
