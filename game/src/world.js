// The simulation: player movement, firing, dash and bomb; enemy steering and fire;
// collisions, graze detection, flux scoring, pickups, lives and wave flow.
// One fixed step at a time; rendering and sound react to the events a step returns.

import { FIELD, FLUX, PALETTE, PICKUP_DROP_CHANCE, PICKUP_LIFETIME, PLAYER, SCORES, fluxMultiplier, waveScaling } from './config.js';
import {
  KIND_BOSS,
  KIND_MINI,
  KIND_SPLITTER,
  PICKUP_BOMB,
  PICKUP_SHARD,
  PICKUP_SHIELD,
  PICKUP_SPREAD,
  bossShieldBlocks,
  createBullet,
  createEnemy,
  createPickup,
  createPlayer,
  edgeSpawn,
  steerEnemy,
} from './entities.js';
import { createDirector, isBossWave } from './waves.js';

export const EVENT_NONE = 0;
export const EVENT_SHOOT = 1;
export const EVENT_ENEMY_SHOOT = 2;
export const EVENT_EXPLODE = 4;
export const EVENT_BIG_EXPLODE = 8;
export const EVENT_HIT = 16;
export const EVENT_GRAZE = 32;
export const EVENT_PICKUP = 64;
export const EVENT_POWERUP = 128;
export const EVENT_DASH = 256;
export const EVENT_BOMB = 512;
export const EVENT_SHIELD_BREAK = 1024;
export const EVENT_WAVE_START = 2048;
export const EVENT_BOSS = 4096;
export const EVENT_EXTRA_LIFE = 8192;
export const EVENT_GAME_OVER = 16384;

export function createWorld(rng, effects) {
  const director = createDirector(rng);
  const state = {
    player: createPlayer(),
    enemies: [],
    bullets: [],
    pickups: [],
    score: 0,
    lives: PLAYER.startLives,
    bombs: 1,
    wave: 0,
    flux: 0,
    multiplier: 1,
    grazes: 0,
    kills: 0,
    time: 0,
    waveState: 'banner',
    bannerTimer: 0,
    bannerText: '',
    nextExtraLife: PLAYER.extraLifeEvery,
    slowmo: 0,
    gameOver: false,
  };

  function addScore(base, x, y, label) {
    const gained = base * state.multiplier;
    state.score += gained;
    effects.floatingText(x, y, `${label || ''}+${gained}`, PALETTE.shard, state.multiplier >= 4 ? 19 : 15);
    if (state.score >= state.nextExtraLife) {
      state.nextExtraLife += PLAYER.extraLifeEvery;
      if (state.lives < PLAYER.maxLives) {
        state.lives += 1;
        effects.floatingText(state.player.x, state.player.y - 30, 'EXTRA LIFE', PALETTE.player, 20);
        state.pendingEvents |= EVENT_EXTRA_LIFE;
      }
    }
  }

  function addFlux(amount) {
    state.flux = Math.min(FLUX.max, state.flux + amount);
  }

  function spawnEnemy(kind) {
    const player = state.player;
    if (kind === KIND_BOSS) {
      const boss = createEnemy(kind, FIELD.width / 2, 150, state.wave, rng);
      state.enemies.push(boss);
      effects.ring(boss.x, boss.y, PALETTE.boss, 130);
      effects.floatingText(boss.x, boss.y - 70, 'THE WARDEN', PALETTE.boss, 22);
      return;
    }
    const pos = edgeSpawn(rng, player);
    state.enemies.push(createEnemy(kind, pos.x, pos.y, state.wave, rng));
    effects.sparks(pos.x, pos.y, PALETTE.dim, 6);
  }

  function dropPickup(x, y) {
    if (!rng.chance(PICKUP_DROP_CHANCE)) return;
    const roll = rng.next();
    const kind = roll < 0.55 ? PICKUP_SHARD : roll < 0.7 ? PICKUP_SHIELD : roll < 0.88 ? PICKUP_SPREAD : PICKUP_BOMB;
    state.pickups.push(createPickup(kind, x, y));
  }

  function killEnemy(enemy, index) {
    state.enemies.splice(index, 1);
    state.kills += 1;
    const color = PALETTE[enemy.kind] || PALETTE.chaser;
    const big = enemy.kind === KIND_BOSS || enemy.kind === KIND_SPLITTER;
    effects.burst(enemy.x, enemy.y, color, big ? 42 : 18, big ? 320 : 230, 0.6, 3);
    effects.ring(enemy.x, enemy.y, color, big ? 90 : 44);
    effects.addShake(enemy.kind === KIND_BOSS ? 12 : 3);
    state.pendingEvents |= enemy.kind === KIND_BOSS ? EVENT_BIG_EXPLODE : EVENT_EXPLODE;
    addScore(SCORES[enemy.kind] || 100, enemy.x, enemy.y);
    addFlux(FLUX.perKill);
    if (enemy.kind === KIND_SPLITTER) {
      for (let i = 0; i < 3; i += 1) {
        const mini = createEnemy(KIND_MINI, enemy.x + rng.range(-12, 12), enemy.y + rng.range(-12, 12), state.wave, rng);
        state.enemies.push(mini);
      }
    }
    if (enemy.kind === KIND_BOSS) {
      clearEnemyBullets();
      effects.addFlash(PALETTE.boss, 0.35);
      for (let i = 0; i < 3; i += 1) state.pickups.push(createPickup(PICKUP_SHARD, enemy.x + rng.range(-50, 50), enemy.y + rng.range(-30, 30)));
    } else {
      dropPickup(enemy.x, enemy.y);
    }
  }

  function clearEnemyBullets() {
    for (let i = state.bullets.length - 1; i >= 0; i -= 1) {
      if (!state.bullets[i].friendly) state.bullets.splice(i, 1);
    }
  }

  function hurtPlayer() {
    const player = state.player;
    if (player.invuln > 0 || player.dashTimer > 0 || !player.alive) return;
    if (player.shield) {
      player.shield = false;
      player.invuln = 1.4;
      effects.ring(player.x, player.y, PALETTE.shield, 60);
      effects.sparks(player.x, player.y, PALETTE.shield, 16);
      state.pendingEvents |= EVENT_SHIELD_BREAK;
      return;
    }
    state.lives -= 1;
    effects.burst(player.x, player.y, PALETTE.player, 46, 340, 0.8, 3.4);
    effects.ring(player.x, player.y, PALETTE.player, 110);
    effects.addShake(13);
    effects.addFlash('#ff2e4d', 0.4);
    state.flux = Math.max(0, state.flux - 45);
    player.spread = Math.max(1, player.spread - 1);
    state.pendingEvents |= EVENT_HIT;
    if (state.lives <= 0) {
      player.alive = false;
      player.deathTimer = 1.6;
      state.slowmo = 1.2;
    } else {
      player.invuln = PLAYER.respawnInvuln;
      player.x = FIELD.width / 2;
      player.y = FIELD.height / 2;
      clearEnemyBullets();
    }
  }

  function firePlayer(dt) {
    const player = state.player;
    player.fireTimer -= dt;
    if (player.fireTimer > 0) return;
    player.fireTimer = PLAYER.fireInterval;
    const spreadAngles = { 1: [0], 2: [-0.07, 0.07], 3: [-0.13, 0, 0.13] }[player.spread] || [0];
    for (const offset of spreadAngles) {
      const angle = player.angle + offset;
      state.bullets.push(createBullet(player.x + Math.cos(angle) * 14, player.y + Math.sin(angle) * 14, angle, PLAYER.bulletSpeed, true));
    }
    state.pendingEvents |= EVENT_SHOOT;
  }

  function stepPlayer(dt, input, edges) {
    const player = state.player;
    if (!player.alive) {
      player.deathTimer -= dt;
      if (player.deathTimer <= 0 && !state.gameOver) {
        state.gameOver = true;
        state.pendingEvents |= EVENT_GAME_OVER;
      }
      return;
    }
    if (player.invuln > 0) player.invuln -= dt;
    if (player.dashCooldown > 0) player.dashCooldown -= dt;
    const aimAngle = Math.atan2(input.aimY - player.y, input.aimX - player.x);
    player.angle = aimAngle;

    if (edges.dash && player.dashCooldown <= 0 && player.dashTimer <= 0) {
      let dx = input.moveX;
      let dy = input.moveY;
      if (dx === 0 && dy === 0) {
        dx = Math.cos(aimAngle);
        dy = Math.sin(aimAngle);
      }
      const len = Math.hypot(dx, dy) || 1;
      player.dashDirX = dx / len;
      player.dashDirY = dy / len;
      player.dashTimer = PLAYER.dashTime;
      player.dashCooldown = PLAYER.dashCooldown;
      state.pendingEvents |= EVENT_DASH;
    }

    if (player.dashTimer > 0) {
      player.dashTimer -= dt;
      player.vx = player.dashDirX * PLAYER.dashSpeed;
      player.vy = player.dashDirY * PLAYER.dashSpeed;
      effects.trail(player.x, player.y, PALETTE.player);
    } else {
      const targetVx = input.moveX * PLAYER.speed;
      const targetVy = input.moveY * PLAYER.speed;
      const blend = Math.min(1, dt * 14);
      player.vx += (targetVx - player.vx) * blend;
      player.vy += (targetVy - player.vy) * blend;
    }
    player.x += player.vx * dt;
    player.y += player.vy * dt;
    player.x = Math.max(player.radius, Math.min(FIELD.width - player.radius, player.x));
    player.y = Math.max(player.radius, Math.min(FIELD.height - player.radius, player.y));
    if (Math.hypot(player.vx, player.vy) > 60) effects.trail(player.x, player.y, PALETTE.player);

    if (input.firing) firePlayer(dt);

    if (edges.bomb && state.bombs > 0) {
      state.bombs -= 1;
      clearEnemyBullets();
      effects.ring(player.x, player.y, PALETTE.bomb, 420);
      effects.addFlash(PALETTE.bomb, 0.3);
      effects.addShake(9);
      state.pendingEvents |= EVENT_BOMB;
      for (let i = state.enemies.length - 1; i >= 0; i -= 1) {
        const enemy = state.enemies[i];
        enemy.hp -= enemy.kind === KIND_BOSS ? 12 : 99;
        enemy.hitFlash = 0.15;
        if (enemy.hp <= 0) killEnemy(enemy, i);
      }
    }
  }

  function stepEnemies(dt) {
    const player = state.player;
    const scaling = waveScaling(state.wave);
    for (let i = state.enemies.length - 1; i >= 0; i -= 1) {
      const enemy = state.enemies[i];
      const request = steerEnemy(enemy, player, dt, rng);
      if (request && player.alive) {
        if (request.type === 'aimed') {
          const angle = Math.atan2(player.y - enemy.y, player.x - enemy.x);
          const speed = (enemy.kind === KIND_BOSS ? 215 : 195) * scaling.bulletSpeedMul;
          state.bullets.push(createBullet(enemy.x, enemy.y, angle, speed, false));
          state.pendingEvents |= EVENT_ENEMY_SHOOT;
        } else if (request.type === 'burst') {
          const count = enemy.hp < enemy.maxHp * 0.4 ? 18 : 13;
          const base = rng.angle();
          for (let k = 0; k < count; k += 1) {
            const angle = base + (k / count) * Math.PI * 2;
            state.bullets.push(createBullet(enemy.x, enemy.y, angle, 168 * scaling.bulletSpeedMul, false));
          }
          effects.ring(enemy.x, enemy.y, PALETTE.boss, 70);
          state.pendingEvents |= EVENT_ENEMY_SHOOT;
        } else if (request.type === 'spawn') {
          spawnEnemy('chaser');
          spawnEnemy('chaser');
        }
      }
      if (player.alive && enemy.spawnFlash <= 0) {
        const dist = Math.hypot(enemy.x - player.x, enemy.y - player.y);
        if (dist < enemy.radius + player.radius - 2) hurtPlayer();
      }
    }
  }

  function stepBullets(dt) {
    const player = state.player;
    for (let i = state.bullets.length - 1; i >= 0; i -= 1) {
      const bullet = state.bullets[i];
      if (!bullet) continue;
      bullet.x += bullet.vx * dt;
      bullet.y += bullet.vy * dt;
      bullet.life -= dt;
      if (bullet.life <= 0 || bullet.x < -20 || bullet.x > FIELD.width + 20 || bullet.y < -20 || bullet.y > FIELD.height + 20) {
        state.bullets.splice(i, 1);
        continue;
      }
      if (bullet.friendly) {
        let consumed = false;
        for (let j = state.enemies.length - 1; j >= 0; j -= 1) {
          const enemy = state.enemies[j];
          const dist = Math.hypot(enemy.x - bullet.x, enemy.y - bullet.y);
          if (dist >= enemy.radius + bullet.radius) continue;
          if (enemy.kind === KIND_BOSS && dist > enemy.radius - 14) {
            const hitAngle = Math.atan2(bullet.y - enemy.y, bullet.x - enemy.x);
            if (bossShieldBlocks(enemy, hitAngle)) {
              effects.sparks(bullet.x, bullet.y, PALETTE.bossShield, 5);
              consumed = true;
              break;
            }
          }
          enemy.hp -= 1;
          enemy.hitFlash = 0.12;
          effects.sparks(bullet.x, bullet.y, PALETTE[enemy.kind] || PALETTE.chaser, 4);
          consumed = true;
          if (enemy.hp <= 0) killEnemy(enemy, j);
          break;
        }
        if (consumed) state.bullets.splice(i, 1);
      } else if (player.alive) {
        const dist = Math.hypot(player.x - bullet.x, player.y - bullet.y);
        if (dist < player.radius + bullet.radius - 2) {
          state.bullets.splice(i, 1);
          hurtPlayer();
        } else if (!bullet.grazed && dist < FLUX.grazeRadius && player.dashTimer <= 0) {
          bullet.grazed = true;
          state.grazes += 1;
          addFlux(FLUX.perGraze);
          effects.sparks(player.x, player.y, PALETTE.shard, 3);
          state.pendingEvents |= EVENT_GRAZE;
        }
      }
    }
  }

  function stepPickups(dt) {
    const player = state.player;
    for (let i = state.pickups.length - 1; i >= 0; i -= 1) {
      const pickup = state.pickups[i];
      pickup.age += dt;
      pickup.pulse += dt * 5;
      if (pickup.age > PICKUP_LIFETIME) {
        state.pickups.splice(i, 1);
        continue;
      }
      if (!player.alive) continue;
      const dx = player.x - pickup.x;
      const dy = player.y - pickup.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 110) {
        pickup.vx += (dx / (dist || 1)) * 620 * dt;
        pickup.vy += (dy / (dist || 1)) * 620 * dt;
      }
      pickup.vx *= Math.exp(-3 * dt);
      pickup.vy *= Math.exp(-3 * dt);
      pickup.x += pickup.vx * dt;
      pickup.y += pickup.vy * dt;
      if (dist < player.radius + pickup.radius + 4) {
        state.pickups.splice(i, 1);
        collectPickup(pickup);
      }
    }
  }

  function collectPickup(pickup) {
    const player = state.player;
    if (pickup.kind === PICKUP_SHARD) {
      addScore(SCORES.shard, pickup.x, pickup.y);
      addFlux(FLUX.perShard);
      state.pendingEvents |= EVENT_PICKUP;
    } else if (pickup.kind === PICKUP_SHIELD) {
      player.shield = true;
      effects.floatingText(pickup.x, pickup.y, 'SHIELD', PALETTE.shield, 17);
      effects.ring(player.x, player.y, PALETTE.shield, 50);
      state.pendingEvents |= EVENT_POWERUP;
    } else if (pickup.kind === PICKUP_SPREAD) {
      player.spread = Math.min(PLAYER.maxSpread, player.spread + 1);
      effects.floatingText(pickup.x, pickup.y, `SPREAD ${player.spread}`, PALETTE.spread, 17);
      state.pendingEvents |= EVENT_POWERUP;
    } else if (pickup.kind === PICKUP_BOMB) {
      state.bombs = Math.min(PLAYER.maxBombs, state.bombs + 1);
      effects.floatingText(pickup.x, pickup.y, '+BOMB', PALETTE.bomb, 17);
      state.pendingEvents |= EVENT_POWERUP;
    }
  }

  function startNextWave() {
    state.wave += 1;
    director.startWave(state.wave);
    state.waveState = 'banner';
    state.bannerTimer = 1.5;
    state.bannerText = isBossWave(state.wave) ? `WAVE ${state.wave} — THE WARDEN` : `WAVE ${state.wave}`;
    state.pendingEvents |= isBossWave(state.wave) ? EVENT_BOSS : EVENT_WAVE_START;
  }

  state.pendingEvents = EVENT_NONE;

  return {
    state,
    reset() {
      state.player = createPlayer();
      state.enemies = [];
      state.bullets = [];
      state.pickups = [];
      state.score = 0;
      state.lives = PLAYER.startLives;
      state.bombs = 1;
      state.wave = 0;
      state.flux = 0;
      state.multiplier = 1;
      state.grazes = 0;
      state.kills = 0;
      state.time = 0;
      state.nextExtraLife = PLAYER.extraLifeEvery;
      state.slowmo = 0;
      state.gameOver = false;
      state.pendingEvents = EVENT_NONE;
      effects.clear();
      startNextWave();
    },
    /** Advance one fixed step. Returns the event bitmask for sound and screen effects. */
    step(dt, input, edges) {
      state.pendingEvents = EVENT_NONE;
      let scale = 1;
      if (state.slowmo > 0) {
        state.slowmo -= dt;
        scale = 0.35;
      }
      const sdt = dt * scale;
      state.time += sdt;
      state.flux = Math.max(0, state.flux - FLUX.decayPerSecond * sdt);
      state.multiplier = fluxMultiplier(state.flux);

      if (state.waveState === 'banner') {
        state.bannerTimer -= sdt;
        if (state.bannerTimer <= 0) state.waveState = 'fighting';
      } else if (state.waveState === 'fighting') {
        const kind = director.update(sdt, state.enemies.length);
        if (kind) spawnEnemy(kind);
        if (director.remaining === 0 && state.enemies.length === 0 && state.player.alive) {
          addScore(SCORES.waveClearBonus, FIELD.width / 2, 120, 'WAVE BONUS ');
          state.waveState = 'banner';
          state.bannerTimer = 1.1;
          state.bannerText = `WAVE ${state.wave} CLEARED`;
          state.pendingEvents |= EVENT_WAVE_START;
          state.waveState = 'between';
        }
      } else if (state.waveState === 'between') {
        state.bannerTimer -= sdt;
        if (state.bannerTimer <= 0) startNextWave();
      }

      stepPlayer(sdt, input, edges);
      stepEnemies(sdt);
      stepBullets(sdt);
      stepPickups(sdt);
      effects.update(sdt);
      return state.pendingEvents;
    },
    /** Attract mode behind the title screen: a few wanderers, no combat. */
    stepAttract(dt) {
      state.time += dt;
      if (state.enemies.length < 7 && rng.chance(dt * 0.8)) {
        const kinds = ['chaser', 'spinner', 'splitter', 'sniper'];
        const pos = edgeSpawn(rng, state.player);
        state.enemies.push(createEnemy(rng.pick(kinds), pos.x, pos.y, 3, rng));
      }
      for (const enemy of state.enemies) {
        enemy.angle += enemy.spin * dt;
        enemy.x += Math.cos(enemy.phase + state.time * 0.3) * 22 * dt;
        enemy.y += Math.sin(enemy.phase * 1.7 + state.time * 0.23) * 18 * dt;
        if (enemy.spawnFlash > 0) enemy.spawnFlash -= dt;
      }
      state.player.angle += dt * 0.5;
      effects.update(dt);
    },
    get boss() {
      return state.enemies.find((e) => e.kind === KIND_BOSS) || null;
    },
  };
}
