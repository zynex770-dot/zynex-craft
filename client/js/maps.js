
export const MAP_IDS = ['sky', 'forest', 'lava', 'ice', 'tower'];
export const DIFFS = ['easy', 'medium', 'hard'];

export const THEMES = {
  sky: {
    name: 'SKY PARKOUR',
    bg: 0x87ceeb,
    a: 0xf8fafc,
    b: 0xbae6fd,
    kill: -40
  },
  forest: {
    name: 'FOREST PARKOUR',
    bg: 0x9be7a0,
    a: 0x4d7c0f,
    b: 0x854d0e,
    kill: -40
  },
  lava: {
    name: 'LAVA PARKOUR',
    bg: 0x450a0a,
    a: 0x3f3f46,
    b: 0x78716c,
    kill: -4
  },
  ice: {
    name: 'ICE PARKOUR',
    bg: 0xdbeafe,
    a: 0x67e8f9,
    b: 0xe0f2fe,
    kill: -40
  },
  tower: {
    name: 'TOWER PARKOUR',
    bg: 0x4338ca,
    a: 0x9ca3af,
    b: 0x57534e,
    kill: -70
  }
};

const D = {
  easy: {
    size: 6, gap: 1.5, move: 0,
    speed: 0, rise: 0.5, cps: 8, n: 42
  },
  medium: {
    size: 3.5, gap: 3, move: 0.22,
    speed: 1.2, rise: 0.8, cps: 5, n: 48
  },
  hard: {
    size: 2.2, gap: 4.2, move: 0.38,
    speed: 2.2, rise: 1.0, cps: 3, n: 54
  }
};

const rng = seed => () => {
  seed |= 0;
  seed = seed + 0x6D2B79F5 | 0;
  let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
  t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
  return ((t ^ t >>> 14) >>> 0) / 4294967296;
};

const cache = new Map();

export function buildMap(id, diff) {
  if (!MAP_IDS.includes(id) || !DIFFS.includes(diff)) {
    throw new Error('Invalid map or difficulty');
  }

  const key = id + diff;

  if (cache.has(key)) return cache.get(key);

  const C = D[diff];
  const random = rng(
    MAP_IDS.indexOf(id) * 97 +
    DIFFS.indexOf(diff) * 13 + 5
  );

  const tower = id === 'tower';

  const P = [{
    x: 0, y: 0, z: 0,
    w: 12, d: 12, t: 'start'
  }];

  const cps = [];
  const every = Math.floor(C.n / (C.cps + 1));

  const R = 16;
  let angle = Math.PI;
  let len = 0;

  for (let i = 1; i <= C.n; i++) {
    const previous = P[i - 1];

    const cp = i % every === 0 && cps.length < C.cps;
    const finish = i === C.n;

    let w = cp ? C.size + 2 : finish ? 10 : C.size;
    let d = w;

    const bridge =
      !tower && !cp && !finish && i % 9 === 0;

    if (bridge) {
      w = C.size > 3 ? 2.5 : 1.8;
      d = 10;
    }

    const q = {
      w,
      d,
      y: previous.y,
      t: cp ? 'cp' : finish ? 'finish' :
        bridge ? 'bridge' : 'norm'
    };

    if (tower) {
      angle += ((previous.w + w) / 2 + C.gap) / R;

      q.x = R + R * Math.cos(angle);
      q.z = R * Math.sin(angle);
      q.y = previous.y + C.rise;
    } else {
      q.z = previous.z -
        (previous.d / 2 + C.gap + d / 2);

      q.x = previous.x +
        (random() - 0.5) *
        Math.min(5, (previous.w + w) / 2 * 0.8);

      if (
        !cp && !finish && !bridge &&
        i > 2 && random() < C.move
      ) {
        q.t = 'move';
        q.amp = Math.min(4, w * 0.8 + 1);
        q.speed = C.speed;
        q.phase = random() * 6.28;
      }
    }

    if (id === 'ice' && q.t === 'norm') {
      q.t = 'ice';
    }

    len += Math.hypot(
      q.x - previous.x,
      q.z - previous.z
    );

    P.push(q);

    if (cp) {
      cps.push({
        x: q.x,
        y: q.y,
        z: q.z,
        w: q.w
      });
    }
  }

  const ext = P.map(q => q.amp || 0);

  const bounds = {
    x0: Math.min(...P.map((q, i) =>
      q.x - q.w / 2 - ext[i])) - 8,

    x1: Math.max(...P.map((q, i) =>
      q.x + q.w / 2 + ext[i])) + 8,

    z0: Math.min(...P.map(q =>
      q.z - q.d / 2)) - 8,

    z1: Math.max(...P.map(q =>
      q.z + q.d / 2)) + 8,

    maxY: Math.max(...P.map(q => q.y))
  };

  const result = {
    bounds,
    P,
    cps,
    finish: P[P.length - 1],
    minMs: Math.max(12000, len / 11 * 1000),
    theme: THEMES[id]
  };

  cache.set(key, result);
  return result;
}

export const getMeta = (id, diff) => {
  const map = buildMap(id, diff);

  return {
    cps: map.cps.length,
    minMs: map.minMs
  };
};
