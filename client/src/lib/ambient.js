// Optional background sound: gentle rain or a slow lo-fi loop.
// Everything is synthesised here with the Web Audio API: no recordings, so no
// licence to check and nothing to download. It never starts by itself: only a
// press on the play button starts it (which also satisfies autoplay rules), and
// every visit begins silent. The chosen sound and volume are remembered.
import { useSyncExternalStore } from 'react';

export const AMBIENTS = [
  { id: 'rain', label: 'Rain' },
  { id: 'lofi', label: 'Lo-fi' },
];
const PREFS_KEY = 'smartspend.ambient';

function loadPrefs() {
  try {
    const saved = JSON.parse(localStorage.getItem(PREFS_KEY) ?? '{}');
    return {
      kind: AMBIENTS.some((a) => a.id === saved.kind) ? saved.kind : 'rain',
      volume: typeof saved.volume === 'number' && saved.volume >= 0 && saved.volume <= 1 ? saved.volume : 0.5,
    };
  } catch {
    return { kind: 'rain', volume: 0.5 };
  }
}

// ---------- tiny store so the header button and Settings stay in sync

let state = { playing: false, ...loadPrefs() };
const listeners = new Set();
function update(patch) {
  state = { ...state, ...patch };
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify({ kind: state.kind, volume: state.volume }));
  } catch {
    // not remembered, that's fine
  }
  listeners.forEach((l) => l());
}
const subscribe = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

/** { playing, kind, volume } for components. */
export const useAmbient = () => useSyncExternalStore(subscribe, () => state);

// ---------- audio plumbing

let ctx = null;
let limiter = null;
let current = null; // { output: GainNode, stop() }

function audio() {
  if (!ctx) {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return null;
    ctx = new AudioContext();
    // A limiter at the end, so stacked layers can never clip or get loud.
    limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -12;
    limiter.ratio.value = 12;
    limiter.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

// Perceptual volume curve, kept well below full scale: this is background sound.
const level = (volume) => volume * volume * 0.8;

function fadeOutAndStop(session, seconds = 0.8) {
  const t = ctx.currentTime;
  const gain = session.output.gain;
  gain.cancelScheduledValues(t);
  gain.setValueAtTime(gain.value, t);
  gain.linearRampToValueAtTime(0, t + seconds);
  setTimeout(() => {
    session.stop();
    session.output.disconnect();
  }, seconds * 1000 + 100);
}

function begin(kind) {
  const a = audio();
  if (!a) return false;
  if (current) fadeOutAndStop(current);
  const output = a.createGain();
  output.gain.value = 0;
  output.gain.linearRampToValueAtTime(level(state.volume), a.currentTime + 2.5); // slow fade-in
  output.connect(limiter);
  const stop = (kind === 'lofi' ? lofi : rain)(a, output);
  current = { output, stop };
  return true;
}

/** Starts the chosen sound. Call it from a click handler. */
export function playAmbient(kind = state.kind) {
  if (begin(kind)) update({ playing: true, kind });
}

export function stopAmbient() {
  if (current) fadeOutAndStop(current);
  current = null;
  if (state.playing) update({ playing: false });
}

export const toggleAmbient = () => (state.playing ? stopAmbient() : playAmbient());

/** Switches sound; crossfades when one is already playing. */
export function setAmbientKind(kind) {
  if (state.playing) playAmbient(kind);
  else update({ kind });
}

export function setAmbientVolume(volume) {
  update({ volume });
  if (current) current.output.gain.setTargetAtTime(level(volume), ctx.currentTime, 0.1);
}

// ---------- building blocks

const buffers = new Map();
/** Cached stereo buffer filled by `fill(channelData, sampleRate)` per channel. */
function buffer(a, key, seconds, fill) {
  if (!buffers.has(key)) {
    const length = Math.floor(a.sampleRate * seconds);
    const b = a.createBuffer(2, length, a.sampleRate);
    for (let ch = 0; ch < 2; ch += 1) fill(b.getChannelData(ch), a.sampleRate);
    buffers.set(key, b);
  }
  return buffers.get(key);
}

const white = (data) => {
  for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
};
const brown = (data) => {
  let last = 0;
  for (let i = 0; i < data.length; i += 1) {
    last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
    data[i] = last * 3.5;
  }
};
/** Sparse short ticks: raindrops (longer, louder) or vinyl crackle (tiny). */
const ticks = (perSecond, minMs, maxMs) => (data, rate) => {
  const count = Math.floor((data.length / rate) * perSecond);
  for (let n = 0; n < count; n += 1) {
    const at = Math.floor(Math.random() * data.length);
    const length = Math.floor(((minMs + Math.random() * (maxMs - minMs)) / 1000) * rate);
    const amp = Math.random() ** 2;
    for (let i = 0; i < length && at + i < data.length; i += 1) data[at + i] += (Math.random() * 2 - 1) * amp * Math.exp((-6 * i) / length);
  }
};

function filter(a, type, frequency, Q = 0.7) {
  const f = a.createBiquadFilter();
  f.type = type;
  f.frequency.value = frequency;
  f.Q.value = Q;
  return f;
}

function gain(a, value) {
  const g = a.createGain();
  g.gain.value = value;
  return g;
}

/** Plays a looping buffer through a chain of nodes into `out`. Returns the source. */
function loop(a, buf, chain, out) {
  const src = a.createBufferSource();
  src.buffer = buf;
  src.loop = true;
  [src, ...chain, out].reduce((from, to) => from.connect(to));
  src.start();
  return src;
}

// ---------- rain

function rain(a, out) {
  const sources = [
    // distant rumble of the shower
    loop(a, buffer(a, 'brown', 9, brown), [filter(a, 'lowpass', 500), gain(a, 0.8)], out),
    // the hiss of rain on a roof
    loop(a, buffer(a, 'white', 7, white), [filter(a, 'highpass', 1200), filter(a, 'lowpass', 8000), gain(a, 0.07)], out),
    // individual drops; two loops of different lengths so the pattern never audibly repeats
    loop(a, buffer(a, 'drops-a', 7.3, ticks(40, 4, 18)), [filter(a, 'bandpass', 2600, 0.6), gain(a, 0.35)], out),
    loop(a, buffer(a, 'drops-b', 11.1, ticks(25, 6, 25)), [filter(a, 'bandpass', 1500, 0.6), gain(a, 0.3)], out),
  ];
  return () => sources.forEach((s) => s.stop());
}

// ---------- lo-fi

const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);
// Fmaj7 - Em7 - Dm7 - Cmaj7, one bar each, with the bass root.
const CHORDS = [
  { bass: 41, notes: [53, 57, 60, 64] },
  { bass: 40, notes: [52, 55, 59, 62] },
  { bass: 38, notes: [50, 53, 57, 60] },
  { bass: 36, notes: [48, 52, 55, 59] },
];
const MELODY = [72, 74, 76, 79, 81]; // C major pentatonic: fits every chord above
const BEAT = 60 / 72; // 72 bpm
const SWING = BEAT * 0.08;

function lofi(a, out) {
  // Everything goes through a warm low-pass, like an old tape.
  const bus = filter(a, 'lowpass', 2400, 0.5);
  bus.connect(out);
  const crackle = loop(a, buffer(a, 'crackle', 7.1, ticks(10, 0.3, 1.2)), [filter(a, 'highpass', 1500), gain(a, 0.25)], out);
  const noise = buffer(a, 'white', 7, white);

  const tone = (freq, at, duration, { type = 'sine', volume = 0.05, attack = 0.02, to = bus } = {}) => {
    const osc = a.createOscillator();
    const env = a.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    env.gain.setValueAtTime(0, at);
    env.gain.linearRampToValueAtTime(volume, at + attack);
    env.gain.exponentialRampToValueAtTime(volume * 0.5, at + Math.min(0.5, duration));
    env.gain.exponentialRampToValueAtTime(0.0001, at + duration + 0.6);
    osc.connect(env).connect(to);
    osc.start(at);
    osc.stop(at + duration + 0.7);
  };
  const keys = (midi, at, duration, volume) => {
    tone(hz(midi), at, duration, { volume });
    tone(hz(midi) * 2.003, at, duration * 0.5, { type: 'triangle', volume: volume * 0.15 }); // soft electric-piano bell
  };
  const hit = (at, { type, freq, Q = 0.8, volume, decay }) => {
    const src = a.createBufferSource();
    const env = gain(a, 0);
    src.buffer = noise;
    env.gain.setValueAtTime(volume, at);
    env.gain.exponentialRampToValueAtTime(0.0001, at + decay);
    src.connect(filter(a, type, freq, Q)).connect(env).connect(bus);
    src.start(at, Math.random() * 6, decay + 0.05);
  };
  const kick = (at) => {
    const osc = a.createOscillator();
    const env = gain(a, 0);
    osc.frequency.setValueAtTime(110, at);
    osc.frequency.exponentialRampToValueAtTime(45, at + 0.12);
    env.gain.setValueAtTime(0.35, at);
    env.gain.exponentialRampToValueAtTime(0.0001, at + 0.3);
    osc.connect(env).connect(bus);
    osc.start(at);
    osc.stop(at + 0.35);
  };

  let melodyStep = 2;
  const scheduleBeat = (n, at) => {
    const bar = Math.floor(n / 4);
    const beatInBar = n % 4;
    const chord = CHORDS[bar % CHORDS.length];
    const drums = bar >= 2; // two bars of just keys before the beat comes in

    if (beatInBar === 0) {
      chord.notes.forEach((m, i) => keys(m, at + i * 0.018, BEAT * 3.6, 0.045)); // gentle strum
      tone(hz(chord.bass), at, BEAT * 1.6, { volume: 0.16, attack: 0.01 });
    }
    if (beatInBar === 2) {
      chord.notes.forEach((m, i) => keys(m, at + SWING + i * 0.018, BEAT * 1.6, 0.025));
      tone(hz(chord.bass), at, BEAT, { volume: 0.12, attack: 0.01 });
    }
    if (drums) {
      if (beatInBar === 0 || beatInBar === 2) kick(at);
      if (beatInBar === 1 || beatInBar === 3) hit(at, { type: 'bandpass', freq: 1800, volume: 0.12, decay: 0.18 });
      hit(at, { type: 'highpass', freq: 7000, volume: 0.03 + Math.random() * 0.02, decay: 0.04 });
      hit(at + BEAT / 2 + SWING, { type: 'highpass', freq: 7000, volume: 0.02 + Math.random() * 0.015, decay: 0.03 });
    }
    // A sparse, wandering melody.
    if (bar >= 4 && Math.random() < 0.3) {
      melodyStep = Math.max(0, Math.min(MELODY.length - 1, melodyStep + Math.floor(Math.random() * 3) - 1));
      tone(hz(MELODY[melodyStep]), at + (Math.random() < 0.5 ? 0 : BEAT / 2 + SWING), BEAT * 0.9, { volume: 0.035, attack: 0.01 });
    }
  };

  // Look-ahead scheduler: timers are imprecise, so beats are booked a second ahead.
  let beat = 0;
  let next = a.currentTime + 0.15;
  const tick = () => {
    while (next < a.currentTime + 1) {
      scheduleBeat(beat, next);
      next += BEAT;
      beat += 1;
    }
  };
  tick();
  const timer = setInterval(tick, 250);

  return () => {
    clearInterval(timer);
    crackle.stop();
    setTimeout(() => bus.disconnect(), 1500);
  };
}
