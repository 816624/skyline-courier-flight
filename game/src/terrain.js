// Deterministic terrain: a river canyon between two mountain walls,
// a flat shelf for the runway, and scattered pines. Same seed, same valley,
// so screenshot poses and ring placement always agree.

import { WORLD } from './config.js';

function hash(ix, iz) {
  let n = (ix * 374761393 + iz * 668265263) | 0;
  n = (n ^ (n >> 13)) | 0;
  n = Math.imul(n, 1274126177);
  return ((n ^ (n >> 16)) >>> 0) / 4294967295;
}

function smoothNoise(x, z, scale) {
  const gx = x / scale, gz = z / scale;
  const ix = Math.floor(gx), iz = Math.floor(gz);
  const fx = gx - ix, fz = gz - iz;
  const sx = fx * fx * (3 - 2 * fx), sz = fz * fz * (3 - 2 * fz);
  const a = hash(ix, iz), b = hash(ix + 1, iz), c = hash(ix, iz + 1), d = hash(ix + 1, iz + 1);
  return a + (b - a) * sx + (c - a) * sz + (a - b - c + d) * sx * sz;
}

// The canyon centreline meanders; the route rings roughly follow it.
export function canyonCentre(z) {
  return Math.sin(z * 0.0011) * 420 + Math.sin(z * 0.00037 + 1.7) * 260;
}

export function terrainHeight(x, z) {
  const centre = canyonCentre(z);
  const dist = Math.abs(x - centre);
  // Valley floor near 70, walls rising past 700 on both sides.
  const wall = Math.pow(Math.max(0, dist - 340) / 900, 1.65) * 780;
  const rolling = smoothNoise(x, z, 520) * 150 + smoothNoise(x, z, 170) * 42;
  let h = 62 + wall + rolling * Math.min(1, dist / 700 + 0.25);
  // Flatten a shelf around the runway so a landing reads clearly.
  const r = WORLD.runway;
  const rd = Math.hypot(x - r.x, (z - r.z) * 0.55);
  if (rd < 520) {
    const t = Math.max(0, 1 - rd / 520);
    h = h * (1 - t * t) + 96 * t * t;
  }
  // Flatten the drop-zone meadow a little too.
  const dd = Math.hypot(x - WORLD.dropZone.x, z - WORLD.dropZone.z);
  if (dd < 300) {
    const t = Math.max(0, 1 - dd / 300);
    h = h * (1 - t * 0.8) + 120 * t * 0.8;
  }
  return h;
}

// Colour by height and slope: meadow, pine forest, rock, snow.
export function terrainColour(h, slope) {
  if (h > 640) return slope > 0.55 ? [168, 172, 184] : [238, 244, 250];
  if (h > 430) return slope > 0.4 ? [122, 104, 92] : [96, 118, 84];
  if (h > 240) return [74, 116, 70];
  if (h > 130) return [92, 140, 74];
  return [118, 158, 82];
}

// Pines: precomputed once, only where the ground is gentle and green.
export const TREES = (() => {
  const trees = [];
  for (let i = 0; i < 2600 && trees.length < 700; i += 1) {
    const x = (hash(i, 7717) - 0.5) * WORLD.size;
    const z = (hash(i, 31337) - 0.5) * WORLD.size;
    const h = terrainHeight(x, z);
    if (h < 110 || h > 430) continue;
    if (Math.abs(x - canyonCentre(z)) < 150) continue; // keep the river clear
    const r = WORLD.runway;
    if (Math.abs(x - r.x) < 120 && Math.abs(z - r.z) < 420) continue;
    trees.push({ x, z, h, s: 0.75 + hash(i, 999) * 0.9 });
  }
  return trees;
})();

// Clouds: soft billboards drifting slowly, seeded positions.
export const CLOUDS = (() => {
  const clouds = [];
  for (let i = 0; i < 46; i += 1) {
    clouds.push({
      x: (hash(i, 5150) - 0.5) * 5600,
      y: 760 + hash(i, 6160) * 260,
      z: (hash(i, 7170) - 0.5) * 5600,
      s: 130 + hash(i, 8180) * 220,
    });
  }
  return clouds;
})();
