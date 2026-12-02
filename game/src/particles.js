// Particles, shockwave rings and floating score text: the juice layer.
// Everything here is cosmetic; the world spawns effects and this module ages and draws them.

export function createEffects(rng) {
  const particles = [];
  const rings = [];
  const texts = [];
  let shake = 0;
  let flash = 0;
  let flashColor = '#ffffff';

  function burst(x, y, color, count, speed, life, size) {
    for (let i = 0; i < count; i += 1) {
      const angle = rng.angle();
      const velocity = speed * rng.range(0.25, 1);
      particles.push({
        x,
        y,
        vx: Math.cos(angle) * velocity,
        vy: Math.sin(angle) * velocity,
        life: life * rng.range(0.5, 1),
        maxLife: life,
        size: size * rng.range(0.5, 1.3),
        color,
        drag: 2.6,
      });
    }
  }

  function sparks(x, y, color, count) {
    burst(x, y, color, count, 240, 0.35, 2.2);
  }

  function trail(x, y, color) {
    particles.push({
      x: x + rng.range(-2, 2),
      y: y + rng.range(-2, 2),
      vx: rng.range(-14, 14),
      vy: rng.range(-14, 14),
      life: 0.32,
      maxLife: 0.32,
      size: rng.range(2, 4),
      color,
      drag: 1.2,
    });
  }

  function ring(x, y, color, maxRadius) {
    rings.push({ x, y, color, radius: 6, maxRadius, life: 0.42, maxLife: 0.42 });
  }

  function floatingText(x, y, text, color, size) {
    texts.push({ x, y, text, color, size: size || 15, life: 0.95, maxLife: 0.95 });
  }

  function addShake(amount) {
    shake = Math.min(shake + amount, 16);
  }

  function addFlash(color, amount) {
    flashColor = color;
    flash = Math.min(flash + amount, 0.85);
  }

  function update(dt) {
    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      const damp = Math.exp(-p.drag * dt);
      p.vx *= damp;
      p.vy *= damp;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    for (let i = rings.length - 1; i >= 0; i -= 1) {
      const r = rings[i];
      r.life -= dt;
      r.radius += (r.maxRadius - r.radius) * Math.min(1, dt * 11);
      if (r.life <= 0) rings.splice(i, 1);
    }
    for (let i = texts.length - 1; i >= 0; i -= 1) {
      const t = texts[i];
      t.life -= dt;
      t.y -= 42 * dt;
      if (t.life <= 0) texts.splice(i, 1);
    }
    shake *= Math.exp(-7 * dt);
    if (shake < 0.05) shake = 0;
    flash *= Math.exp(-9 * dt);
    if (flash < 0.01) flash = 0;
  }

  function draw(ctx) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const r of rings) {
      const alpha = Math.max(r.life / r.maxLife, 0);
      ctx.globalAlpha = alpha * 0.8;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
      ctx.stroke();
    }
    for (const p of particles) {
      ctx.globalAlpha = Math.max(p.life / p.maxLife, 0);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    ctx.save();
    ctx.textAlign = 'center';
    for (const t of texts) {
      ctx.globalAlpha = Math.max(t.life / t.maxLife, 0);
      ctx.font = `700 ${t.size}px "Segoe UI", system-ui, sans-serif`;
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, t.x, t.y);
    }
    ctx.restore();
  }

  return {
    burst,
    sparks,
    trail,
    ring,
    floatingText,
    addShake,
    addFlash,
    update,
    draw,
    shakeOffset() {
      if (shake === 0) return { x: 0, y: 0 };
      return { x: rng.range(-shake, shake), y: rng.range(-shake, shake) };
    },
    drawFlash(ctx, width, height) {
      if (flash <= 0) return;
      ctx.save();
      ctx.globalAlpha = flash;
      ctx.fillStyle = flashColor;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    },
    clear() {
      particles.length = 0;
      rings.length = 0;
      texts.length = 0;
      shake = 0;
      flash = 0;
    },
    get particleCount() {
      return particles.length;
    },
  };
}
