// All canvas drawing: the nebula starfield, neon vector sprites with glow, the HUD
// (score at the top, lives in the corner, wave number, flux multiplier) and the
// title, help, pause and game-over screens.

import { FIELD, FLUX, PALETTE, PLAYER } from './config.js';
import { KIND_BOSS, KIND_CHASER, KIND_MINI, KIND_SNIPER, KIND_SPINNER, KIND_SPLITTER, PICKUP_BOMB, PICKUP_SHARD, PICKUP_SHIELD, PICKUP_SPREAD, bossShieldBlocks } from './entities.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSE = 'pause';
export const SCREEN_OVER = 'over';

const FONT = '"Segoe UI", system-ui, -apple-system, sans-serif';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const stars = [];
  for (let i = 0; i < 170; i += 1) {
    stars.push({
      x: Math.random() * FIELD.width,
      y: Math.random() * FIELD.height,
      size: Math.random() * 1.7 + 0.4,
      speed: 6 + Math.random() * 26,
      twinkle: Math.random() * Math.PI * 2,
    });
  }

  function resize() {
    const scale = Math.min(window.innerWidth / FIELD.width, window.innerHeight / FIELD.height);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(FIELD.width * scale * dpr);
    canvas.height = Math.round(FIELD.height * scale * dpr);
    canvas.style.width = `${Math.round(FIELD.width * scale)}px`;
    canvas.style.height = `${Math.round(FIELD.height * scale)}px`;
    ctx.setTransform(canvas.width / FIELD.width, 0, 0, canvas.height / FIELD.height, 0, 0);
  }
  window.addEventListener('resize', resize);
  resize();

  function drawBackground(time, dt) {
    const gradient = ctx.createLinearGradient(0, 0, FIELD.width, FIELD.height);
    gradient.addColorStop(0, PALETTE.nebulaA);
    gradient.addColorStop(0.45, PALETTE.void);
    gradient.addColorStop(0.75, PALETTE.nebulaB);
    gradient.addColorStop(1, PALETTE.nebulaC);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const blobs = [
      { x: 200 + Math.sin(time * 0.05) * 40, y: 150, r: 300, color: 'rgba(80,40,160,0.20)' },
      { x: 780 + Math.cos(time * 0.04) * 50, y: 480, r: 340, color: 'rgba(10,90,140,0.18)' },
      { x: 520, y: 320 + Math.sin(time * 0.03) * 30, r: 260, color: 'rgba(150,30,110,0.10)' },
    ];
    for (const blob of blobs) {
      const g = ctx.createRadialGradient(blob.x, blob.y, 0, blob.x, blob.y, blob.r);
      g.addColorStop(0, blob.color);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(blob.x - blob.r, blob.y - blob.r, blob.r * 2, blob.r * 2);
    }
    ctx.restore();
    for (const star of stars) {
      star.y += star.speed * dt;
      if (star.y > FIELD.height + 2) {
        star.y = -2;
        star.x = Math.random() * FIELD.width;
      }
      const alpha = 0.35 + 0.3 * Math.sin(time * 2 + star.twinkle);
      ctx.globalAlpha = Math.max(alpha, 0.08);
      ctx.fillStyle = '#cfe8ff';
      ctx.fillRect(star.x, star.y, star.size, star.size);
    }
    ctx.globalAlpha = 1;
    ctx.strokeStyle = 'rgba(125,249,255,0.35)';
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, FIELD.width - 2, FIELD.height - 2);
  }

  function glowPath(drawPath, color, lineWidth) {
    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur = 14;
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    drawPath();
    ctx.stroke();
    ctx.restore();
  }

  function polygon(x, y, radius, sides, rotation) {
    for (let i = 0; i < sides; i += 1) {
      const angle = rotation + (i / sides) * Math.PI * 2;
      const px = x + Math.cos(angle) * radius;
      const py = y + Math.sin(angle) * radius;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }

  function drawPlayer(player, time) {
    if (!player.alive) return;
    if (player.invuln > 0 && Math.floor(time * 14) % 2 === 0 && player.dashTimer <= 0) ctx.globalAlpha = 0.35;
    ctx.save();
    ctx.translate(player.x, player.y);
    ctx.rotate(player.angle);
    const flame = 8 + Math.sin(time * 32) * 3;
    ctx.fillStyle = 'rgba(255,170,60,0.9)';
    ctx.beginPath();
    ctx.moveTo(-9, 4);
    ctx.lineTo(-9 - flame, 0);
    ctx.lineTo(-9, -4);
    ctx.closePath();
    ctx.fill();
    glowPath(() => {
      ctx.moveTo(16, 0);
      ctx.lineTo(-8, 10);
      ctx.lineTo(-4, 0);
      ctx.lineTo(-8, -10);
      ctx.closePath();
    }, PALETTE.player, 2.4);
    ctx.fillStyle = PALETTE.playerCore;
    ctx.beginPath();
    ctx.arc(2, 0, 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    if (player.shield) {
      ctx.save();
      ctx.globalAlpha = 0.55 + Math.sin(time * 6) * 0.15;
      ctx.strokeStyle = PALETTE.shield;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(player.x, player.y, player.radius + 8, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    if (player.dashCooldown > 0) {
      const ready = 1 - player.dashCooldown / PLAYER.dashCooldown;
      ctx.save();
      ctx.strokeStyle = 'rgba(125,249,255,0.5)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(player.x, player.y, player.radius + 4, -Math.PI / 2, -Math.PI / 2 + ready * Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  function drawEnemy(enemy, player, time) {
    const color = enemy.hitFlash > 0 ? '#ffffff' : PALETTE[enemy.kind];
    ctx.save();
    if (enemy.spawnFlash > 0) ctx.globalAlpha = 0.45 + Math.sin(time * 30) * 0.25;
    ctx.translate(enemy.x, enemy.y);
    if (enemy.kind === KIND_CHASER) {
      const facing = Math.atan2(player.y - enemy.y, player.x - enemy.x);
      glowPath(() => polygon(0, 0, enemy.radius, 3, facing), color, 2.4);
    } else if (enemy.kind === KIND_SPINNER) {
      glowPath(() => polygon(0, 0, enemy.radius, 4, enemy.angle), color, 2.4);
      glowPath(() => polygon(0, 0, enemy.radius * 0.55, 4, -enemy.angle * 1.4), color, 1.6);
    } else if (enemy.kind === KIND_SPLITTER) {
      glowPath(() => polygon(0, 0, enemy.radius, 6, enemy.angle * 0.6), color, 2.6);
      ctx.fillStyle = color;
      for (let i = 0; i < 3; i += 1) {
        const a = enemy.angle * 0.6 + (i / 3) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * 8, Math.sin(a) * 8, 2.6, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (enemy.kind === KIND_MINI) {
      glowPath(() => polygon(0, 0, enemy.radius, 3, enemy.angle), color, 2);
    } else if (enemy.kind === KIND_SNIPER) {
      glowPath(() => polygon(0, 0, enemy.radius, 4, enemy.angle * 0.4 + Math.PI / 4), color, 2.4);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(0, 0, 3, 0, Math.PI * 2);
      ctx.fill();
      if (enemy.telegraph > 0) {
        ctx.restore();
        ctx.save();
        ctx.globalAlpha = 0.25 + (0.55 - enemy.telegraph) * 0.9;
        ctx.strokeStyle = PALETTE.enemyBullet;
        ctx.lineWidth = 1.4;
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.moveTo(enemy.x, enemy.y);
        ctx.lineTo(player.x, player.y);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    } else if (enemy.kind === KIND_BOSS) {
      drawBoss(enemy, time, color);
    }
    ctx.restore();
    if (enemy.maxHp > 2 && enemy.kind !== KIND_BOSS) {
      ctx.save();
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.fillRect(enemy.x - enemy.radius, enemy.y - enemy.radius - 9, enemy.radius * 2, 3);
      ctx.fillStyle = PALETTE[enemy.kind];
      ctx.fillRect(enemy.x - enemy.radius, enemy.y - enemy.radius - 9, enemy.radius * 2 * (enemy.hp / enemy.maxHp), 3);
      ctx.restore();
    }
  }

  function drawBoss(boss, time, color) {
    glowPath(() => {
      ctx.arc(0, 0, boss.radius, 0, Math.PI * 2);
    }, color, 3);
    glowPath(() => polygon(0, 0, boss.radius * 0.62, 6, boss.angle * 0.5), color, 2.2);
    const corePulse = 10 + Math.sin(time * 5) * 2.5;
    ctx.fillStyle = boss.hitFlash > 0 ? '#ffffff' : PALETTE.boss;
    ctx.beginPath();
    ctx.arc(0, 0, corePulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.shadowColor = PALETTE.bossShield;
    ctx.shadowBlur = 12;
    ctx.strokeStyle = PALETTE.bossShield;
    ctx.lineWidth = 6;
    for (let i = 0; i < 3; i += 1) {
      const start = boss.shieldAngle + (i / 3) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(0, 0, boss.radius + 13, start, start + ((Math.PI * 2) / 3) * 0.58);
      ctx.stroke();
    }
    ctx.restore();
    void bossShieldBlocks;
  }

  function drawBullets(bullets) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const bullet of bullets) {
      if (bullet.friendly) {
        ctx.strokeStyle = PALETTE.bullet;
        ctx.lineWidth = 3;
        ctx.shadowColor = PALETTE.bullet;
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.moveTo(bullet.x - bullet.vx * 0.016, bullet.y - bullet.vy * 0.016);
        ctx.lineTo(bullet.x, bullet.y);
        ctx.stroke();
      } else {
        ctx.fillStyle = PALETTE.enemyBullet;
        ctx.shadowColor = PALETTE.enemyBullet;
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(bullet.x, bullet.y, bullet.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffd7e6';
        ctx.beginPath();
        ctx.arc(bullet.x, bullet.y, 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function drawPickups(pickups) {
    for (const pickup of pickups) {
      const blink = pickup.age > 7 && Math.floor(pickup.pulse * 2) % 2 === 0;
      if (blink) continue;
      const bob = Math.sin(pickup.pulse) * 2;
      ctx.save();
      ctx.translate(pickup.x, pickup.y + bob);
      if (pickup.kind === PICKUP_SHARD) {
        glowPath(() => polygon(0, 0, 9, 4, pickup.pulse * 0.4), PALETTE.shard, 2);
        ctx.fillStyle = PALETTE.shard;
        ctx.beginPath();
        ctx.arc(0, 0, 2.4, 0, Math.PI * 2);
        ctx.fill();
      } else if (pickup.kind === PICKUP_SHIELD) {
        glowPath(() => {
          ctx.arc(0, 0, 10, 0, Math.PI * 2);
        }, PALETTE.shield, 2.2);
        ctx.fillStyle = PALETTE.shield;
        ctx.font = `700 11px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.fillText('S', 0, 4);
      } else if (pickup.kind === PICKUP_SPREAD) {
        glowPath(() => polygon(0, 0, 10, 5, pickup.pulse * 0.3), PALETTE.spread, 2.2);
        ctx.fillStyle = PALETTE.spread;
        ctx.font = `700 11px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.fillText('W', 0, 4);
      } else if (pickup.kind === PICKUP_BOMB) {
        glowPath(() => {
          ctx.arc(0, 0, 9, 0, Math.PI * 2);
        }, PALETTE.bomb, 2.2);
        ctx.fillStyle = PALETTE.bomb;
        ctx.font = `700 11px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.fillText('B', 0, 4);
      }
      ctx.restore();
    }
  }

  function drawHud(state, best) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.dim;
    ctx.font = `600 13px ${FONT}`;
    ctx.fillText('SCORE', FIELD.width / 2, 24);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 34px ${FONT}`;
    ctx.shadowColor = PALETTE.player;
    ctx.shadowBlur = 10;
    ctx.fillText(String(state.score).padStart(6, '0'), FIELD.width / 2, 58);
    ctx.shadowBlur = 0;
    ctx.font = `600 12px ${FONT}`;
    ctx.fillStyle = PALETTE.dim;
    ctx.fillText(`BEST ${best}`, FIELD.width / 2, 76);

    const barWidth = 220;
    const barX = FIELD.width / 2 - barWidth / 2;
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.fillRect(barX, 84, barWidth, 7);
    const fluxColor = state.multiplier >= 6 ? PALETTE.shard : state.multiplier >= 3 ? PALETTE.spinner : PALETTE.player;
    ctx.fillStyle = fluxColor;
    ctx.fillRect(barX, 84, (barWidth * state.flux) / FLUX.max, 7);
    ctx.font = `800 17px ${FONT}`;
    ctx.fillStyle = fluxColor;
    ctx.fillText(`FLUX ×${state.multiplier}`, FIELD.width / 2, 112);

    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.dim;
    ctx.font = `600 12px ${FONT}`;
    ctx.fillText('LIVES', 16, 24);
    for (let i = 0; i < Math.min(state.lives, 8); i += 1) {
      ctx.save();
      ctx.translate(26 + i * 24, 42);
      ctx.rotate(-Math.PI / 2);
      ctx.strokeStyle = PALETTE.player;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(10, 0);
      ctx.lineTo(-6, 6);
      ctx.lineTo(-3, 0);
      ctx.lineTo(-6, -6);
      ctx.closePath();
      ctx.stroke();
      ctx.restore();
    }
    ctx.fillStyle = PALETTE.dim;
    ctx.font = `600 12px ${FONT}`;
    ctx.fillText(`BOMBS ${'●'.repeat(state.bombs)}${'○'.repeat(Math.max(0, 3 - state.bombs))}`, 16, 72);

    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.dim;
    ctx.font = `600 12px ${FONT}`;
    ctx.fillText('WAVE', FIELD.width - 16, 24);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 30px ${FONT}`;
    ctx.fillText(String(state.wave), FIELD.width - 16, 56);
    ctx.fillStyle = PALETTE.dim;
    ctx.font = `600 12px ${FONT}`;
    ctx.fillText(`GRAZE ${state.grazes}`, FIELD.width - 16, 76);

    if (state.waveState === 'banner' || state.waveState === 'between') {
      ctx.textAlign = 'center';
      ctx.font = `800 44px ${FONT}`;
      ctx.fillStyle = PALETTE.text;
      ctx.shadowColor = PALETTE.boss;
      ctx.shadowBlur = 18;
      ctx.fillText(state.bannerText, FIELD.width / 2, FIELD.height / 2 - 60);
      ctx.shadowBlur = 0;
    }
    ctx.restore();
  }

  function drawBossBar(boss) {
    if (!boss) return;
    ctx.save();
    const width = 420;
    const x = FIELD.width / 2 - width / 2;
    const y = FIELD.height - 34;
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.boss;
    ctx.font = `800 14px ${FONT}`;
    ctx.fillText('THE WARDEN', FIELD.width / 2, y - 8);
    ctx.fillStyle = 'rgba(255,255,255,0.15)';
    ctx.fillRect(x, y, width, 10);
    ctx.fillStyle = PALETTE.boss;
    ctx.fillRect(x, y, width * Math.max(boss.hp / boss.maxHp, 0), 10);
    ctx.restore();
  }

  function panel(x, y, width, height) {
    ctx.save();
    ctx.fillStyle = 'rgba(5,8,24,0.82)';
    ctx.strokeStyle = 'rgba(125,249,255,0.45)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(x, y, width, height, 14);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function drawTitle(time, best) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = `900 84px ${FONT}`;
    ctx.fillStyle = PALETTE.text;
    ctx.shadowColor = PALETTE.player;
    ctx.shadowBlur = 26;
    ctx.fillText('STARWARDEN', FIELD.width / 2, 170);
    ctx.shadowBlur = 0;
    ctx.font = `600 19px ${FONT}`;
    ctx.fillStyle = PALETTE.shard;
    ctx.fillText('Hold the ring. Graze the fire. Feed the flux.', FIELD.width / 2, 204);
    panel(FIELD.width / 2 - 300, 236, 600, 208);
    ctx.font = `600 16px ${FONT}`;
    ctx.fillStyle = PALETTE.text;
    const lines = [
      'MOVE  WASD / Arrows / left touch stick',
      'AIM + FIRE  Mouse (hold) / right touch stick',
      'DASH  Shift / Space / right-click — invulnerable burst',
      'BOMB  B — clears bullets, wounds everything',
      'PAUSE  P or Esc      MUTE  M      HELP  H',
      '',
      'Skim enemy fire to build FLUX: every point of score',
      'multiplies up to ×8. Dash through danger, not away.',
    ];
    lines.forEach((line, i) => {
      ctx.fillStyle = i < 5 ? PALETTE.text : PALETTE.dim;
      ctx.fillText(line, FIELD.width / 2, 272 + i * 24);
    });
    if (Math.floor(time * 1.6) % 2 === 0) {
      ctx.font = `800 24px ${FONT}`;
      ctx.fillStyle = PALETTE.player;
      ctx.fillText('CLICK OR PRESS ENTER TO LAUNCH', FIELD.width / 2, 492);
    }
    ctx.font = `600 14px ${FONT}`;
    ctx.fillStyle = PALETTE.dim;
    ctx.fillText(`BEST ${best}`, FIELD.width / 2, 526);
    ctx.restore();
  }

  function drawHelp() {
    ctx.save();
    panel(FIELD.width / 2 - 330, 120, 660, 400);
    ctx.textAlign = 'center';
    ctx.font = `800 30px ${FONT}`;
    ctx.fillStyle = PALETTE.text;
    ctx.fillText('HOW TO PLAY', FIELD.width / 2, 172);
    ctx.font = `600 16px ${FONT}`;
    ctx.fillStyle = PALETTE.dim;
    const lines = [
      'You are the last Warden of the star-ring. Waves of void',
      'shapes hunt you; every fifth wave the Warden itself arrives',
      'behind a rotating shield — shoot through the gaps.',
      '',
      'GRAZE: let enemy bullets pass close to charge FLUX.',
      'FLUX multiplies every score up to ×8 and drains over time.',
      'DASH through bullets and bodies: you are untouchable mid-dash.',
      'Pickups: shards pay score, S is a shield, W widens your',
      'spread, B stocks a bomb. A hit costs a life and one spread.',
      'Every 25,000 points earns an extra life. Survive the ring.',
    ];
    lines.forEach((line, i) => ctx.fillText(line, FIELD.width / 2, 216 + i * 26));
    ctx.font = `700 17px ${FONT}`;
    ctx.fillStyle = PALETTE.player;
    ctx.fillText('PRESS H OR CLICK TO RETURN', FIELD.width / 2, 492);
    ctx.restore();
  }

  function drawPause() {
    ctx.save();
    ctx.fillStyle = 'rgba(3,4,12,0.55)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.font = `900 56px ${FONT}`;
    ctx.fillStyle = PALETTE.text;
    ctx.fillText('PAUSED', FIELD.width / 2, FIELD.height / 2 - 10);
    ctx.font = `600 17px ${FONT}`;
    ctx.fillStyle = PALETTE.dim;
    ctx.fillText('P or Esc to resume · H for help · M to mute', FIELD.width / 2, FIELD.height / 2 + 30);
    ctx.restore();
  }

  function drawGameOver(state, best, isNewBest, time) {
    ctx.save();
    ctx.fillStyle = 'rgba(3,4,12,0.45)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.font = `900 72px ${FONT}`;
    ctx.fillStyle = PALETTE.boss;
    ctx.shadowColor = PALETTE.boss;
    ctx.shadowBlur = 22;
    ctx.fillText('GAME OVER', FIELD.width / 2, 190);
    ctx.shadowBlur = 0;
    panel(FIELD.width / 2 - 260, 224, 520, 226);
    ctx.font = `600 15px ${FONT}`;
    ctx.fillStyle = PALETTE.dim;
    ctx.fillText('FINAL SCORE', FIELD.width / 2, 262);
    ctx.font = `900 54px ${FONT}`;
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(String(state.score), FIELD.width / 2, 318);
    if (isNewBest) {
      ctx.font = `800 19px ${FONT}`;
      ctx.fillStyle = PALETTE.shard;
      ctx.fillText('★ NEW BEST ★', FIELD.width / 2, 348);
    }
    ctx.font = `600 17px ${FONT}`;
    ctx.fillStyle = PALETTE.dim;
    ctx.fillText(`WAVE ${state.wave}   ·   KILLS ${state.kills}   ·   GRAZES ${state.grazes}`, FIELD.width / 2, 384);
    ctx.fillText(`BEST ${best}`, FIELD.width / 2, 414);
    if (Math.floor(time * 1.6) % 2 === 0) {
      ctx.font = `800 22px ${FONT}`;
      ctx.fillStyle = PALETTE.player;
      ctx.fillText('CLICK OR PRESS ENTER TO RETRY', FIELD.width / 2, 506);
    }
    ctx.restore();
  }

  function drawTouchSticks(sticks) {
    ctx.save();
    for (const stick of [sticks.move, sticks.aim]) {
      if (stick.id === null) continue;
      ctx.strokeStyle = 'rgba(125,249,255,0.5)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(stick.ox, stick.oy, 46, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(125,249,255,0.6)';
      ctx.beginPath();
      ctx.arc(stick.x, stick.y, 18, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  return {
    ctx,
    drawBackground,
    drawWorld(state, effects, time) {
      const offset = effects.shakeOffset();
      ctx.save();
      ctx.translate(offset.x, offset.y);
      drawPickups(state.pickups);
      for (const enemy of state.enemies) drawEnemy(enemy, state.player, time);
      drawBullets(state.bullets);
      drawPlayer(state.player, time);
      effects.draw(ctx);
      ctx.restore();
      effects.drawFlash(ctx, FIELD.width, FIELD.height);
    },
    drawHud,
    drawBossBar,
    drawTitle,
    drawHelp,
    drawPause,
    drawGameOver,
    drawTouchSticks,
  };
}
