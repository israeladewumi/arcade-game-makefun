// The wave director: decides what each wave contains and feeds enemies in over time.
// Waves grow in count and mix; every fifth wave is a Warden boss with light escorts.

import { KIND_BOSS, KIND_CHASER, KIND_MINI, KIND_SNIPER, KIND_SPINNER, KIND_SPLITTER } from './entities.js';

export const BOSS_EVERY = 5;

export function isBossWave(wave) {
  return wave % BOSS_EVERY === 0;
}

/** The spawn queue for a wave: a shuffled list of kinds, trickled in by the director. */
export function buildWaveQueue(wave, rng) {
  if (isBossWave(wave)) {
    const escorts = [];
    const escortCount = 4 + Math.floor(wave / 2);
    for (let i = 0; i < escortCount; i += 1) escorts.push(KIND_CHASER);
    return { queue: escorts, boss: true };
  }
  const queue = [];
  const chasers = 4 + wave * 2;
  for (let i = 0; i < chasers; i += 1) queue.push(KIND_CHASER);
  if (wave >= 2) {
    const spinners = 1 + wave;
    for (let i = 0; i < spinners; i += 1) queue.push(KIND_SPINNER);
  }
  if (wave >= 3) {
    const splitters = Math.floor(wave / 1.5);
    for (let i = 0; i < splitters; i += 1) queue.push(KIND_SPLITTER);
  }
  if (wave >= 4) {
    const snipers = Math.floor(wave / 2);
    for (let i = 0; i < snipers; i += 1) queue.push(KIND_SNIPER);
  }
  if (wave >= 6) {
    const minis = wave;
    for (let i = 0; i < minis; i += 1) queue.push(KIND_MINI);
  }
  // Fisher-Yates with the seeded rng keeps the mix unpredictable but reproducible.
  for (let i = queue.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng.next() * (i + 1));
    const tmp = queue[i];
    queue[i] = queue[j];
    queue[j] = tmp;
  }
  return { queue, boss: false };
}

export function createDirector(rng) {
  let queue = [];
  let bossPending = false;
  let spawnTimer = 0;
  let wave = 0;

  return {
    startWave(nextWave) {
      wave = nextWave;
      const built = buildWaveQueue(wave, rng);
      queue = built.queue;
      bossPending = built.boss;
      spawnTimer = 0.4;
    },
    get wave() {
      return wave;
    },
    get remaining() {
      return queue.length + (bossPending ? 1 : 0);
    },
    get bossPending() {
      return bossPending;
    },
    /**
     * Advance the trickle. Returns a kind to spawn this step ('boss' once, then escorts),
     * or null when nothing spawns. Spawning pauses while too many enemies are alive.
     */
    update(dt, aliveCount) {
      if (bossPending) {
        bossPending = false;
        return KIND_BOSS;
      }
      if (queue.length === 0) return null;
      spawnTimer -= dt;
      const cap = Math.min(6 + wave, 16);
      if (spawnTimer > 0 || aliveCount >= cap) return null;
      spawnTimer = Math.max(0.35, 1.05 - wave * 0.05);
      return queue.pop();
    },
  };
}
