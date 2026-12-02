// All sound is synthesized with WebAudio oscillators and noise: no audio files.
// A tiny bass-and-arp loop runs under the action; effects are short enveloped blips.

export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = false;
  let musicTimer = null;
  let step = 0;

  function ensure() {
    if (ctx !== null) {
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    }
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return false;
    ctx = new Ctor();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
    return true;
  }

  function tone(freq, duration, type, volume, slideTo) {
    if (!ensure() || muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(slideTo, 1), now + duration);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain).connect(master);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function noise(duration, volume, cutoff) {
    if (!ensure() || muted) return;
    const now = ctx.currentTime;
    const length = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoff, now);
    filter.frequency.exponentialRampToValueAtTime(60, now + duration);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    source.connect(filter).connect(gain).connect(master);
    source.start(now);
  }

  const BASS = [55, 55, 65.41, 55, 49, 49, 73.42, 82.41];
  const ARP = [220, 261.63, 329.63, 440, 329.63, 261.63, 392, 523.25];

  function musicStep() {
    if (muted || ctx === null) return;
    const bar = Math.floor(step / 8) % 2;
    tone(BASS[step % 8] * (bar === 1 ? 1.122 : 1), 0.16, 'triangle', 0.16);
    if (step % 2 === 0) tone(ARP[(step / 2) % 8], 0.12, 'square', 0.035);
    step += 1;
  }

  return {
    unlock() {
      ensure();
    },
    get muted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    startMusic() {
      if (!ensure() || musicTimer !== null) return;
      step = 0;
      musicTimer = window.setInterval(musicStep, 148);
    },
    stopMusic() {
      if (musicTimer !== null) window.clearInterval(musicTimer);
      musicTimer = null;
    },
    shoot() {
      tone(880 + Math.random() * 120, 0.07, 'square', 0.05, 240);
    },
    enemyShoot() {
      tone(320, 0.12, 'sawtooth', 0.045, 140);
    },
    explode(big) {
      noise(big ? 0.55 : 0.25, big ? 0.5 : 0.28, big ? 2400 : 1600);
      tone(big ? 90 : 140, big ? 0.5 : 0.22, 'sine', 0.35, 32);
    },
    hit() {
      tone(180, 0.25, 'sawtooth', 0.3, 40);
      noise(0.3, 0.35, 1200);
    },
    graze() {
      tone(1560, 0.05, 'sine', 0.06, 2100);
    },
    pickup() {
      tone(660, 0.08, 'sine', 0.12);
      window.setTimeout(() => tone(990, 0.1, 'sine', 0.12), 55);
      window.setTimeout(() => tone(1320, 0.14, 'sine', 0.1), 110);
    },
    powerup() {
      tone(523, 0.09, 'triangle', 0.14);
      window.setTimeout(() => tone(784, 0.09, 'triangle', 0.14), 70);
      window.setTimeout(() => tone(1047, 0.16, 'triangle', 0.14), 140);
    },
    dash() {
      noise(0.14, 0.14, 3200);
      tone(420, 0.12, 'sine', 0.08, 900);
    },
    bomb() {
      noise(0.7, 0.55, 3000);
      tone(60, 0.65, 'sine', 0.5, 24);
    },
    shieldBreak() {
      tone(1180, 0.2, 'triangle', 0.16, 300);
    },
    waveStart() {
      tone(392, 0.12, 'triangle', 0.14);
      window.setTimeout(() => tone(587, 0.18, 'triangle', 0.14), 110);
    },
    bossAlarm() {
      for (let i = 0; i < 3; i += 1) {
        window.setTimeout(() => tone(196, 0.22, 'sawtooth', 0.16, 147), i * 260);
      }
    },
    extraLife() {
      tone(784, 0.1, 'sine', 0.14);
      window.setTimeout(() => tone(988, 0.1, 'sine', 0.14), 90);
      window.setTimeout(() => tone(1319, 0.22, 'sine', 0.14), 180);
    },
    gameOver() {
      tone(392, 0.3, 'triangle', 0.16, 370);
      window.setTimeout(() => tone(311, 0.3, 'triangle', 0.16, 294), 280);
      window.setTimeout(() => tone(233, 0.6, 'triangle', 0.16, 220), 560);
    },
  };
}
