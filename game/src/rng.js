// Deterministic helpers: seeded random, value noise, small math.
// The whole Reach is generated from one seed, so every visit to
// Saltfall Reach crosses the same coast, roads and landmarks.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);
export const TAU = Math.PI * 2;

export function angleLerp(a, b, t) {
  let d = (b - a) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return a + d * t;
}

// Smooth value noise on a hashed lattice; same field for terrain,
// forest density and cloud shadows, so the map matches the world.
function lattice(ix, iy, seed) {
  let h = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

export function valueNoise(x, y, scale, seed) {
  const gx = x / scale;
  const gy = y / scale;
  const ix = Math.floor(gx);
  const iy = Math.floor(gy);
  const fx = gx - ix;
  const fy = gy - iy;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const a = lattice(ix, iy, seed);
  const b = lattice(ix + 1, iy, seed);
  const c = lattice(ix, iy + 1, seed);
  const d = lattice(ix + 1, iy + 1, seed);
  return lerp(lerp(a, b, sx), lerp(c, d, sx), sy);
}

export function fbm(x, y, seed) {
  return (
    valueNoise(x, y, 720, seed) * 0.55 +
    valueNoise(x, y, 340, seed + 7) * 0.3 +
    valueNoise(x, y, 150, seed + 13) * 0.15
  );
}

export function segmentDistance(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy || 1;
  const t = clamp(((px - ax) * dx + (py - ay) * dy) / len2, 0, 1);
  return { d: dist(px, py, ax + dx * t, ay + dy * t), t };
}

export function polylineDistance(px, py, points) {
  let best = Infinity;
  for (let i = 0; i < points.length - 1; i++) {
    const r = segmentDistance(px, py, points[i][0], points[i][1], points[i + 1][0], points[i + 1][1]);
    if (r.d < best) best = r.d;
  }
  return best;
}

export function formatDistance(units) {
  const metres = Math.round(units / 4);
  return metres >= 1000 ? (metres / 1000).toFixed(1) + ' km' : metres + ' m';
}
