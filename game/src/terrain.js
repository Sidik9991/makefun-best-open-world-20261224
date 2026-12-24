// Terrain: one height-and-moisture field decides sea, beach,
// meadow, forest, desert and snow, so the minimap, the ground
// underfoot and the horizon all tell the same story.

import { fbm, valueNoise, clamp, polylineDistance, dist } from './rng.js';
import { WORLD, ROADS, RIVER, LAKE, TOWNS } from './world-data.js';

export function coastX(y) {
  return 620 + 240 * Math.sin(y / 640) + 130 * Math.sin(y / 211 + 1.7);
}

export function elevation(x, y) {
  let e = fbm(x, y, WORLD.seed) * 0.62;
  e += clamp((x - coastX(y)) / 1500, 0, 0.34); // land rises inland
  e += clamp((1500 - y) / 2600, 0, 0.3) * clamp((x - 1800) / 1800, 0, 1); // NE mountains
  e += clamp((900 - dist(x, y, 4080, 560)) / 900, 0, 0.34); // observatory peak
  e -= clamp((700 - dist(x, y, LAKE.x, LAKE.y)) / 700, 0, 0.3); // lake basin
  return e;
}

export function isWater(x, y) {
  if (x < coastX(y)) return true;
  const lakeD = ((x - LAKE.x) / LAKE.rx) ** 2 + ((y - LAKE.y) / LAKE.ry) ** 2;
  if (lakeD < 1) return true;
  if (polylineDistance(x, y, RIVER) < 40) return true;
  if (x > 4380 + 160 * Math.sin(y / 500)) return true; // eastern sea
  if (y > 3220 + 90 * Math.sin(x / 420)) return true; // southern sea
  return false;
}

const ROAD_SEGMENTS = [];
for (const road of ROADS) {
  for (let i = 0; i < road.pts.length - 1; i++) {
    const [ax, ay] = road.pts[i];
    const [bx, by] = road.pts[i + 1];
    ROAD_SEGMENTS.push({ ax, ay, bx, by, minX: Math.min(ax, bx) - 60, maxX: Math.max(ax, bx) + 60, minY: Math.min(ay, by) - 60, maxY: Math.max(ay, by) + 60 });
  }
}

export function roadDistance(x, y) {
  let best = Infinity;
  for (const s of ROAD_SEGMENTS) {
    if (x < s.minX || x > s.maxX || y < s.minY || y > s.maxY) continue;
    const dx = s.bx - s.ax;
    const dy = s.by - s.ay;
    const len2 = dx * dx + dy * dy || 1;
    const t = clamp(((x - s.ax) * dx + (y - s.ay) * dy) / len2, 0, 1);
    const d = dist(x, y, s.ax + dx * t, s.ay + dy * t);
    if (d < best) best = d;
  }
  return best;
}

export function biomeAt(x, y) {
  if (isWater(x, y)) return 'water';
  const e = elevation(x, y);
  const nearTown = TOWNS.some((t) => dist(x, y, t.x, t.y) < 240);
  if (nearTown) return 'town';
  if (roadDistance(x, y) < 34) return 'road';
  const wobble = (valueNoise(x, y, 380, 71) - 0.5) * 0.16;
  if (e + wobble > 1.0) return 'snow';
  if (e + wobble > 0.86) return 'rock';
  if (x + (valueNoise(x, y, 420, 83) - 0.5) * 520 > 3280 && y + (valueNoise(x, y, 420, 89) - 0.5) * 460 > 2180) return 'desert';
  if (x < coastX(y) + 190 || y > 3050) return 'beach';
  const forest = valueNoise(x, y, 430, 99);
  if (forest > 0.58 && e > 0.42) return 'forest';
  if (valueNoise(x, y, 260, 55) > 0.66) return 'meadow';
  return 'grass';
}

const BIOME_COLORS = {
  water: '#1d6f8e', beach: '#ecd9a0', grass: '#79a95c', meadow: '#93bd63',
  forest: '#4e7d46', desert: '#e3b26a', rock: '#8d8577', snow: '#eef3f2',
  town: '#c9b18c', road: '#b99b72',
};

// Pre-render the whole Reach once at half scale. The main view
// crops and scales this sheet; the minimap reuses the same pixels,
// which is why the map always matches the world.
export const SHEET_SCALE = 0.5;
export function paintTerrainSheet() {
  const scale = SHEET_SCALE;
  const sheet = document.createElement('canvas');
  sheet.width = Math.round(WORLD.w * scale);
  sheet.height = Math.round(WORLD.h * scale);
  const ctx = sheet.getContext('2d');
  const step = 10;
  for (let y = 0; y < WORLD.h; y += step) {
    for (let x = 0; x < WORLD.w; x += step) {
      const b = biomeAt(x + step / 2, y + step / 2);
      let shade = 0.92 + valueNoise(x, y, 180, 31) * 0.16;
      if (b === 'water') shade = 0.82 + valueNoise(x, y, 520, 47) * 0.36;
      ctx.fillStyle = shadeColor(BIOME_COLORS[b], shade);
      ctx.fillRect(x * scale, y * scale, step * scale + 1, step * scale + 1);
    }
  }
  // Foam along the west coast and lake shore.
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let y = 0; y <= WORLD.h; y += 40) {
    const x = coastX(y) * scale;
    if (y === 0) ctx.moveTo(x, 0); else ctx.lineTo(x, y * scale);
  }
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(LAKE.x * scale, LAKE.y * scale, LAKE.rx * scale, LAKE.ry * scale, 0, 0, Math.PI * 2);
  ctx.stroke();
  return sheet;
}

export function shadeColor(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = clamp(Math.round(((n >> 16) & 255) * f), 0, 255);
  const g = clamp(Math.round(((n >> 8) & 255) * f), 0, 255);
  const b = clamp(Math.round((n & 255) * f), 0, 255);
  return `rgb(${r},${g},${b})`;
}

// How fast each surface lets each way of travelling move. Route
// choice is real: roads are quick, forest and sand are not, and
// only a boat crosses water while only a glider ignores it all.
export function surfaceSpeed(x, y, mode) {
  if (mode === 'glider') return 1;
  const b = biomeAt(x, y);
  if (mode === 'boat') return b === 'water' ? 1 : 0.06;
  if (b === 'water') return mode === 'foot' ? 0.32 : 0.1; // wading shallows
  if (mode === 'scooter') {
    if (b === 'road' || b === 'town') return 1;
    if (b === 'beach' || b === 'desert') return 0.45;
    if (b === 'forest' || b === 'rock' || b === 'snow') return 0.34;
    return 0.68;
  }
  if (b === 'forest') return 0.72;
  if (b === 'rock' || b === 'snow') return 0.62;
  if (b === 'desert' || b === 'beach') return 0.82;
  return 1;
}
