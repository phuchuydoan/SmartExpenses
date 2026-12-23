// Very short sound effects, synthesised with the Web Audio API (no audio files).
// On by default; turning them off is kept on this device, like the theme.
const KEY = 'smartspend.sound';

export function isSoundOn() {
  try {
    return localStorage.getItem(KEY) !== 'off';
  } catch {
    return true;
  }
}

export function setSoundOn(on) {
  try {
    if (on) localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, 'off');
  } catch {
    // Storage blocked: the setting simply is not remembered.
  }
}

let ctx = null;

function context() {
  if (!ctx) {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return null;
    ctx = new AudioContext();
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

// Sounds play after an API call returns, outside the click handler. Safari only lets
// audio start from inside a user gesture, so the context is unlocked on the first one.
function unlock() {
  if (!isSoundOn()) return;
  const audio = context();
  if (audio?.state === 'running') {
    document.removeEventListener('pointerdown', unlock, true);
    document.removeEventListener('keydown', unlock, true);
  }
}
// A soft click for anything clickable. Clicks on empty space or plain text stay silent.
const CLICKABLE = 'button:not(:disabled), a[href], [role="button"], [role="switch"], [role="tab"], select, input[type="checkbox"], input[type="radio"], summary';
function clickSound(event) {
  if (event.button !== 0 || !event.target.closest?.(CLICKABLE)) return;
  playSound('click');
}

if (typeof document !== 'undefined') {
  document.addEventListener('pointerdown', unlock, true);
  document.addEventListener('keydown', unlock, true);
  document.addEventListener('pointerdown', clickSound, true);
}

/** One note with a quick attack and a soft decay. Times are in seconds from now. */
function note(audio, { freq, freqEnd, at, duration, type = 'triangle', volume = 0.18 }) {
  const start = audio.currentTime + at;
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (freqEnd) osc.frequency.exponentialRampToValueAtTime(freqEnd, start + duration);
  gain.gain.setValueAtTime(0, start);
  gain.gain.linearRampToValueAtTime(volume, start + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(gain).connect(audio.destination);
  osc.start(start);
  osc.stop(start + duration + 0.02);
}

const SOUNDS = {
  // Any click: a tiny, quiet "pop" that drops in pitch (~0.04 s).
  click: [{ freq: 1100, freqEnd: 650, at: 0, duration: 0.04, type: 'sine', volume: 0.07 }],
  // Transaction saved: a light two-note "tick-ding" (~0.2 s).
  success: [
    { freq: 880, at: 0, duration: 0.09 },
    { freq: 1318.5, at: 0.07, duration: 0.14 },
  ],
  // Savings goal reached: a rising C-major arpeggio (~0.6 s).
  goal: [
    { freq: 523.25, at: 0, duration: 0.12 },
    { freq: 659.25, at: 0.08, duration: 0.12 },
    { freq: 783.99, at: 0.16, duration: 0.12 },
    { freq: 1046.5, at: 0.24, duration: 0.36 },
  ],
  // Over budget: two low descending buzzes (~0.3 s).
  warning: [
    { freq: 392, at: 0, duration: 0.13, type: 'square', volume: 0.07 },
    { freq: 293.66, at: 0.14, duration: 0.18, type: 'square', volume: 0.07 },
  ],
};

/** Plays a sound effect if the user turned sounds on. `force` is for the settings preview. */
export function playSound(name, { force = false } = {}) {
  if (!force && !isSoundOn()) return;
  try {
    const audio = context();
    if (!audio) return;
    for (const n of SOUNDS[name] ?? []) note(audio, n);
  } catch {
    // Audio is a nicety; never let it break the action that triggered it.
  }
}
