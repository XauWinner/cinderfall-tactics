// Procedural WebAudio sound: every effect is synthesised from oscillators and filtered
// noise — sword swishes, bow twangs, fireball booms, a heal chime, a victory fanfare and a
// quiet ember-pad loop under it all. No audio files, nothing borrowed. M toggles mute.

let ctx = null;
let master = null;
let muted = false;
let unlocked = false; // browsers refuse audio before a user gesture; stay silent until then
let musicTimer = null;
let musicStep = 0;

export function setMuted(value) {
  muted = value;
  if (master) master.gain.value = muted ? 0 : 0.5;
}
export function isMuted() { return muted; }

function ensureContext() {
  if (!unlocked) return null;
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return ctx; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.5;
  master.connect(ctx.destination);
  return ctx;
}

function tone(freq, dur, { type = 'sine', gain = 0.2, slideTo = null, delay = 0 } = {}) {
  if (!ensureContext() || muted) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(g).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noise(dur, { gain = 0.2, freq = 1200, q = 0.8, delay = 0, slideTo = null } = {}) {
  if (!ensureContext() || muted) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(freq, t0);
  if (slideTo) filter.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), t0 + dur);
  filter.Q.value = q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  src.connect(filter).connect(g).connect(master);
  src.start(t0);
}

export const sfx = {
  select() { tone(660, 0.07, { type: 'triangle', gain: 0.12 }); },
  step() { noise(0.06, { gain: 0.05, freq: 500 }); },
  sword() { noise(0.16, { gain: 0.22, freq: 2600, slideTo: 700, q: 2 }); },
  bow() { tone(320, 0.14, { type: 'triangle', gain: 0.16, slideTo: 90 }); noise(0.1, { gain: 0.08, freq: 1800 }); },
  fire() { noise(0.5, { gain: 0.3, freq: 900, slideTo: 120 }); tone(90, 0.45, { type: 'sine', gain: 0.3, slideTo: 40 }); },
  wave() { noise(0.4, { gain: 0.22, freq: 700, slideTo: 2400, q: 1.2 }); },
  heal() { [523, 659, 784].forEach((f, i) => tone(f, 0.22, { type: 'sine', gain: 0.14, delay: i * 0.09 })); },
  hit() { tone(160, 0.12, { type: 'square', gain: 0.14, slideTo: 70 }); noise(0.1, { gain: 0.14, freq: 900 }); },
  crit() { tone(880, 0.2, { type: 'sawtooth', gain: 0.12, slideTo: 1760 }); noise(0.2, { gain: 0.2, freq: 3000, slideTo: 900 }); },
  miss() { noise(0.18, { gain: 0.1, freq: 2200, slideTo: 3400, q: 3 }); },
  death() { tone(300, 0.5, { type: 'triangle', gain: 0.18, slideTo: 50 }); noise(0.4, { gain: 0.12, freq: 600, slideTo: 150 }); },
  levelUp() { [440, 554, 659, 880].forEach((f, i) => tone(f, 0.25, { type: 'triangle', gain: 0.16, delay: i * 0.1 })); },
  coin() { tone(1320, 0.09, { type: 'square', gain: 0.07 }); tone(1760, 0.14, { type: 'square', gain: 0.07, delay: 0.07 }); },
  horn() { tone(196, 0.5, { type: 'sawtooth', gain: 0.1 }); tone(294, 0.5, { type: 'sawtooth', gain: 0.07, delay: 0.02 }); },
  fanfare() { [392, 523, 659, 784, 1046].forEach((f, i) => tone(f, 0.4, { type: 'triangle', gain: 0.18, delay: i * 0.13 })); },
  defeat() { [392, 370, 349, 311].forEach((f, i) => tone(f, 0.45, { type: 'triangle', gain: 0.16, delay: i * 0.2 })); },
};

/** Quiet procedural pad: a slow minor arpeggio, started on first user gesture. */
export function startMusic() {
  unlocked = true;
  if (musicTimer || !ensureContext()) return;
  const chords = [[220, 261.6, 329.6], [174.6, 220, 261.6], [196, 246.9, 293.7], [164.8, 220, 261.6]];
  musicTimer = setInterval(() => {
    if (muted) return;
    const chord = chords[Math.floor(musicStep / 4) % chords.length];
    tone(chord[musicStep % 3] * 2, 1.4, { type: 'sine', gain: 0.035 });
    if (musicStep % 4 === 0) tone(chord[0] / 2, 2.6, { type: 'triangle', gain: 0.05 });
    musicStep += 1;
  }, 620);
}
