// Lanternfall sound: every noise is synthesised with WebAudio — soft plucks for
// cards, a low thud for combat, a slow pentatonic music-box loop under it all.
// Nothing loads from the network and nothing plays until the player interacts.

let ctx = null;
let master = null;
let musicTimer = null;
export let soundOn = true;

function ensureContext() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.5;
  master.connect(ctx.destination);
  return ctx;
}

function tone(freq, { type = 'sine', dur = 0.25, gain = 0.16, slide = 0, delay = 0 } = {}) {
  if (!soundOn || !ensureContext()) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const env = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
  env.gain.setValueAtTime(0, t0);
  env.gain.linearRampToValueAtTime(gain, t0 + 0.012);
  env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(env).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noiseBurst({ dur = 0.18, gain = 0.12, freq = 900, delay = 0 } = {}) {
  if (!soundOn || !ensureContext()) return;
  const t0 = ctx.currentTime + delay;
  const buffer = ctx.createBuffer(1, ctx.sampleRate * dur, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = freq;
  const env = ctx.createGain();
  env.gain.value = gain;
  src.connect(filter).connect(env).connect(master);
  src.start(t0);
}

export const sfx = {
  select() { tone(660, { type: 'triangle', dur: 0.08, gain: 0.06 }); },
  play() { noiseBurst({ freq: 1600, dur: 0.12, gain: 0.08 }); tone(392, { type: 'triangle', dur: 0.2, gain: 0.1 }); },
  spell() { tone(880, { slide: 660, dur: 0.35, gain: 0.1 }); tone(1320, { delay: 0.08, dur: 0.3, gain: 0.06 }); },
  attack() { noiseBurst({ freq: 500, dur: 0.16, gain: 0.14 }); tone(140, { type: 'sine', slide: -70, dur: 0.22, gain: 0.2 }); },
  hurt() { tone(220, { type: 'sawtooth', slide: -90, dur: 0.2, gain: 0.07 }); },
  death() { tone(520, { slide: -380, dur: 0.45, gain: 0.1 }); noiseBurst({ freq: 300, dur: 0.3, gain: 0.08 }); },
  heal() { [523, 659, 784].forEach((f, i) => tone(f, { delay: i * 0.09, dur: 0.35, gain: 0.07 })); },
  draw() { noiseBurst({ freq: 2400, dur: 0.07, gain: 0.05 }); },
  turn() { tone(494, { type: 'triangle', dur: 0.18, gain: 0.08 }); tone(740, { delay: 0.1, type: 'triangle', dur: 0.22, gain: 0.08 }); },
  win() { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, { delay: i * 0.14, dur: 0.6, gain: 0.11 })); },
  lose() { [392, 370, 349, 262].forEach((f, i) => tone(f, { delay: i * 0.2, dur: 0.6, gain: 0.1 })); },
};

const SCALE = [262, 294, 330, 392, 440, 523, 587, 659];
let step = 0;
export function startMusic() {
  if (!soundOn || musicTimer || !ensureContext()) return;
  const pattern = [0, 2, 4, 2, 5, 4, 2, 1, 0, 2, 4, 7, 5, 4, 2, 1];
  musicTimer = setInterval(() => {
    if (!soundOn) return;
    const note = SCALE[pattern[step % pattern.length]];
    tone(note, { type: 'sine', dur: 1.4, gain: 0.035 });
    if (step % 8 === 0) tone(note / 2, { type: 'triangle', dur: 2.4, gain: 0.045 });
    step++;
  }, 620);
}

export function toggleSound() {
  soundOn = !soundOn;
  if (!soundOn && musicTimer) { clearInterval(musicTimer); musicTimer = null; }
  if (soundOn) startMusic();
  return soundOn;
}

export function unlockAudio() {
  if (ensureContext() && ctx.state === 'suspended') ctx.resume();
  startMusic();
}
