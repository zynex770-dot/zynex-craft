
import { settings } from './settings.js';

let ctx = null;
let musicTimer = null;

function audioContext() {
  if (!ctx) {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
  }

  if (ctx.state === 'suspended') {
    ctx.resume();
  }

  return ctx;
}

function tone(
  frequency,
  duration = 0.12,
  type = 'square',
  volume = 1,
  delay = 0,
  key = 'sfx'
) {
  const level = settings[key];
  if (!level) return;

  const audio = audioContext();
  const oscillator = audio.createOscillator();
  const gain = audio.createGain();
  const start = audio.currentTime + delay;

  oscillator.type = type;
  oscillator.frequency.value = frequency;

  gain.gain.setValueAtTime(
    0.15 * volume * level,
    start
  );

  gain.gain.exponentialRampToValueAtTime(
    0.001,
    start + duration
  );

  oscillator.connect(gain);
  gain.connect(audio.destination);

  oscillator.start(start);
  oscillator.stop(start + duration);
}

export const sfx = {
  click: () => tone(660, 0.06),
  jump: () => tone(440, 0.15),
  land: () => tone(120, 0.08, 'triangle'),

  cp: () => {
    tone(660, 0.1);
    tone(990, 0.15, 'square', 1, 0.1);
  },

  count: () => tone(520, 0.15),
  go: () => tone(880, 0.4),

  win: () => {
    [523, 659, 784, 1047].forEach((frequency, index) => {
      tone(frequency, 0.2, 'square', 1, index * 0.15);
    });
  }
};

const NOTES = [262, 330, 392, 330, 294, 349, 440, 349];

export function musicStart() {
  if (musicTimer) return;

  let index = 0;

  musicTimer = setInterval(() => {
    tone(
      NOTES[index++ % NOTES.length],
      0.35,
      'triangle',
      0.8,
      0,
      'music'
    );
  }, 450);
}

export function musicStop() {
  if (musicTimer) {
    clearInterval(musicTimer);
    musicTimer = null;
  }
}

window.addEventListener('beforeunload', musicStop);
