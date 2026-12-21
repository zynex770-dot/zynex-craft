
import { settings } from './settings.js';

let audioContext = null;
let musicTimer = null;
let musicStep = 0;

function getAudio() {
  if (!audioContext) {
    const AudioContextClass =
      window.AudioContext || window.webkitAudioContext;

    if (!AudioContextClass) return null;
    audioContext = new AudioContextClass();
  }

  if (audioContext.state === 'suspended') {
    audioContext.resume().catch(() => {});
  }

  return audioContext;
}

function tone(frequency, duration = 0.12, type = 'sine', volume = 0.2) {
  const ctx = getAudio();
  if (!ctx) return;

  const oscillator = ctx.createOscillator();
  const gain = ctx.createGain();

  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, ctx.currentTime);

  gain.gain.setValueAtTime(
    Math.max(0, volume * settings.sfx),
    ctx.currentTime
  );

  gain.gain.exponentialRampToValueAtTime(
    0.001,
    ctx.currentTime + duration
  );

  oscillator.connect(gain);
  gain.connect(ctx.destination);

  oscillator.start();
  oscillator.stop(ctx.currentTime + duration);
}

export function playJump() {
  tone(420, 0.13, 'sine', 0.22);
}

export function playCheckpoint() {
  tone(620, 0.12, 'sine', 0.2);
  setTimeout(() => tone(880, 0.18, 'sine', 0.2), 100);
}

export function playFinish() {
  [523, 659, 784, 1046].forEach((frequency, index) => {
    setTimeout(() => tone(frequency, 0.2, 'sine', 0.2), index * 130);
  });
}

export function playClick() {
  tone(320, 0.07, 'square', 0.1);
}

export function playFall() {
  tone(180, 0.2, 'triangle', 0.18);
}

export function musicStart() {
  musicStop();

  if (settings.music <= 0) return;

  const notes = [261.6, 329.6, 392, 329.6, 293.7, 349.2, 440, 349.2];

  musicTimer = setInterval(() => {
    if (settings.music <= 0) return;

    const ctx = getAudio();
    if (!ctx) return;

    const frequency = notes[musicStep % notes.length];
    musicStep++;

    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();

    oscillator.type = 'sine';
    oscillator.frequency.value = frequency;

    gain.gain.value = 0.025 * settings.music;

    oscillator.connect(gain);
    gain.connect(ctx.destination);

    oscillator.start();
    oscillator.stop(ctx.currentTime + 0.3);
  }, 380);
}

export function musicStop() {
  if (musicTimer) {
    clearInterval(musicTimer);
    musicTimer = null;
  }
}

window.addEventListener('beforeunload', musicStop);
