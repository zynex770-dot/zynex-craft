
import { MAP_IDS, DIFFS } from '../client/js/maps.js';

export const CHARS = [
  'Steve',
  'Alex',
  'Dream',
  'Noob',
  'Ninja',
  'Robot',
  'King'
];

export const validName = name =>
  typeof name === 'string' &&
  /^\w{3,16}$/.test(name);

export const validCode = code =>
  typeof code === 'string' &&
  /^\d{6}$/.test(code);

export const validChar = char =>
  CHARS.includes(char);

export const validDiff = diff =>
  DIFFS.includes(diff);

export const validMap = map =>
  MAP_IDS.includes(map);

export const validCap = cap =>
  cap === 2 || cap === 3 || cap === 4;

export const num = value =>
  typeof value === 'number' &&
  Number.isFinite(value) &&
  Math.abs(value) < 2000;
