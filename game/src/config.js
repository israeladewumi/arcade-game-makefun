// STARWARDEN tuning constants: field size, palette, speeds, scoring and wave growth.
// Every number that shapes how the game feels lives here so the other files stay logic-only.

export const FIELD = { width: 960, height: 640 };
export const STEP = 1 / 60;

export const PALETTE = {
  void: '#05060f',
  nebulaA: '#141b3d',
  nebulaB: '#2a1052',
  nebulaC: '#062a3a',
  player: '#7df9ff',
  playerCore: '#e8feff',
  bullet: '#aefcff',
  chaser: '#ff2e88',
  spinner: '#ff9f1c',
  splitter: '#3dff7a',
  mini: '#b6ff5e',
  sniper: '#38b6ff',
  boss: '#ff3860',
  bossShield: '#ffd166',
  enemyBullet: '#ff5d8f',
  shard: '#ffe66d',
  shield: '#6ee7ff',
  spread: '#c792ff',
  bomb: '#ff7b54',
  text: '#eef6ff',
  dim: '#8fa3c7',
};

export const PLAYER = {
  radius: 11,
  speed: 272,
  fireInterval: 0.115,
  bulletSpeed: 560,
  bulletRadius: 3.5,
  dashSpeed: 780,
  dashTime: 0.16,
  dashCooldown: 0.85,
  respawnInvuln: 2.2,
  maxSpread: 3,
  maxBombs: 3,
  startLives: 3,
  maxLives: 6,
  extraLifeEvery: 40000,
};

export const FLUX = {
  max: 100,
  perKill: 7,
  perGraze: 3.5,
  perShard: 5,
  decayPerSecond: 5.5,
  grazeRadius: 38,
  thresholds: [0, 14, 28, 44, 62, 80, 92, 100],
};

export const SCORES = {
  chaser: 100,
  spinner: 150,
  splitter: 200,
  mini: 50,
  sniper: 250,
  boss: 5000,
  shard: 250,
  waveClearBonus: 500,
};

export const ENEMY = {
  chaser: { radius: 13, speed: 96, hp: 1 },
  spinner: { radius: 14, speed: 78, hp: 2 },
  splitter: { radius: 19, speed: 52, hp: 3 },
  mini: { radius: 8, speed: 168, hp: 1 },
  sniper: { radius: 13, speed: 84, hp: 2 },
  boss: { radius: 52, speed: 30, hp: 90 },
};

export const PICKUP_DROP_CHANCE = 0.13;
export const PICKUP_LIFETIME = 9;

/** Enemy speed and hit points grow a little every wave so patterns escalate readably. */
export function waveScaling(wave) {
  return {
    speedMul: 1 + (wave - 1) * 0.055,
    hpBonus: Math.floor((wave - 1) / 3),
    bulletSpeedMul: 1 + (wave - 1) * 0.03,
  };
}

/** The score multiplier (x1..x8) earned by the current flux level: risk near bullets pays. */
export function fluxMultiplier(flux) {
  let mult = 1;
  for (let i = 0; i < FLUX.thresholds.length; i += 1) {
    if (flux >= FLUX.thresholds[i]) mult = i + 1;
  }
  return Math.min(mult, 8);
}
