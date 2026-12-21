
const KEY = 'zxSettings';

const DEFAULTS = {
  sfx: 0.7,
  music: 0.3,
  sens: 1,
  quality: 'high',
  mobileSize: 1
};

let saved = {};

try {
  saved = JSON.parse(localStorage.getItem(KEY) || '{}');
} catch {
  saved = {};
}

export const settings = {
  ...DEFAULTS,
  ...saved
};

export function saveSettings() {
  try {
    localStorage.setItem(KEY, JSON.stringify(settings));
  } catch (error) {
    console.warn('Settings could not be saved:', error);
  }
}
