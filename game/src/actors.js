// Actors: the traveller on foot, three ways to ride, townsfolk
// with errands of their own, and road wardens who mind speeding.

import { clamp, dist, angleLerp, mulberry32 } from './rng.js';
import { TOWNS, ROADS, NPC_NAMES, NPC_COLORS, VEHICLE_SPAWNS } from './world-data.js';
import { surfaceSpeed, biomeAt } from './terrain.js';

export function makePlayer() {
  return {
    x: 1050, y: 2450, vx: 0, vy: 0, angle: -Math.PI / 2, walkPhase: 0,
    mode: 'foot', vehicle: null, stamina: 1, coins: 40, speed: 0,
    altitude: 0, name: 'Wren the Courier',
  };
}

export function makeVehicles() {
  return VEHICLE_SPAWNS.map((v, i) => ({ ...v, id: i, vx: 0, vy: 0, speed: 0, fuel: 1, wake: [] }));
}

export function makeNpcs() {
  const rand = mulberry32(777);
  const npcs = [];
  let n = 0;
  for (const town of TOWNS) {
    for (let i = 0; i < town.pop; i++) {
      const a = rand() * Math.PI * 2;
      const r = 40 + rand() * 190;
      npcs.push({
        name: NPC_NAMES[n % NPC_NAMES.length], color: NPC_COLORS[n % NPC_COLORS.length],
        home: town, x: town.x + Math.cos(a) * r, y: town.y + Math.sin(a) * r,
        tx: town.x, ty: town.y, wait: rand() * 4, phase: rand() * 9, speed: 42 + rand() * 30,
        angle: rand() * Math.PI * 2, moving: false,
      });
      n++;
    }
  }
  return npcs;
}

export function makeWardens() {
  return ROADS.slice(0, 6).map((road, i) => ({
    road, t: (i * 0.17) % 1, dir: i % 2 ? 1 : -1, x: road.pts[0][0], y: road.pts[0][1],
    angle: 0, alert: 0, color: '#355070',
  }));
}

const VEHICLE_TUNING = {
  scooter: { top: 470, accel: 340, brake: 520, turn: 2.6, drag: 0.55 },
  boat: { top: 380, accel: 210, brake: 260, turn: 1.5, drag: 0.4 },
  glider: { top: 540, accel: 260, brake: 180, turn: 1.9, drag: 0.22 },
};

// Weighted movement: acceleration, drag and steering that only
// bites with speed, so a scooter feels carried, not teleported.
export function updatePlayer(p, input, dt) {
  const surface = surfaceSpeed(p.x, p.y, p.mode);
  if (p.mode === 'foot') {
    const sprint = input.sprint && p.stamina > 0.05;
    const top = (sprint ? 285 : 195) * surface;
    const ax = input.moveX * 900;
    const ay = input.moveY * 900;
    p.vx += ax * dt;
    p.vy += ay * dt;
    const drag = Math.exp(-7 * dt);
    p.vx *= drag; p.vy *= drag;
    const sp = Math.hypot(p.vx, p.vy);
    if (sp > top) { p.vx = (p.vx / sp) * top; p.vy = (p.vy / sp) * top; }
    p.stamina = clamp(p.stamina + (sprint && sp > 60 ? -0.22 : 0.16) * dt, 0, 1);
    if (sp > 18) p.angle = angleLerp(p.angle, Math.atan2(p.vy, p.vx), 1 - Math.exp(-10 * dt));
    p.walkPhase += sp * dt * 0.055;
    p.altitude = Math.max(0, p.altitude - 140 * dt);
  } else {
    const v = p.vehicle;
    const tune = VEHICLE_TUNING[v.kind];
    const throttle = input.throttle;
    const boost = input.sprint && v.fuel > 0.02 ? 1.35 : 1;
    v.speed += throttle * tune.accel * boost * dt;
    if (input.brake) v.speed -= tune.brake * dt * Math.sign(v.speed || 1);
    v.speed -= v.speed * tune.drag * dt;
    const cap = tune.top * surface * boost;
    v.speed = clamp(v.speed, -cap * 0.32, cap);
    const steerAuthority = clamp(Math.abs(v.speed) / 160, 0, 1);
    v.angle += input.steer * tune.turn * steerAuthority * dt * Math.sign(v.speed || 1);
    if (v.kind === 'glider') {
      p.altitude = clamp(p.altitude + (Math.abs(v.speed) > 220 ? 26 : -34) * dt + (input.brake ? 46 * dt : 0), 0, 150);
      if (p.altitude <= 0 && Math.abs(v.speed) < 120) v.speed *= Math.exp(-1.4 * dt);
    }
    v.fuel = clamp(v.fuel - Math.abs(throttle) * (boost > 1 ? 0.02 : 0.006) * dt, 0, 1);
    if (v.fuel <= 0) v.speed *= Math.exp(-0.8 * dt);
    p.vx = Math.cos(v.angle) * v.speed;
    p.vy = Math.sin(v.angle) * v.speed;
    p.angle = v.angle;
    v.x = p.x; v.y = p.y;
    if (v.kind === 'boat' && Math.abs(v.speed) > 60) {
      v.wake.push({ x: p.x - Math.cos(v.angle) * 34, y: p.y - Math.sin(v.angle) * 34, life: 1.6 });
      if (v.wake.length > 40) v.wake.shift();
    }
  }
  p.x = clamp(p.x + p.vx * dt, 60, 4740);
  p.y = clamp(p.y + p.vy * dt, 60, 3340);
  if (p.vehicle) { p.vehicle.x = p.x; p.vehicle.y = p.y; }
  p.speed = Math.hypot(p.vx, p.vy);
  return surface;
}

export function updateNpcs(npcs, dt, time) {
  for (const npc of npcs) {
    const d = dist(npc.x, npc.y, npc.tx, npc.ty);
    if (d < 14) {
      npc.moving = false;
      npc.wait -= dt;
      if (npc.wait <= 0) {
        const a = Math.sin(time * 0.37 + npc.phase * 7.1) * Math.PI * 2 + npc.phase;
        const r = 50 + ((npc.phase * 97) % 180);
        npc.tx = npc.home.x + Math.cos(a) * r;
        npc.ty = npc.home.y + Math.sin(a) * r;
        if (biomeAt(npc.tx, npc.ty) === 'water') { npc.tx = npc.home.x; npc.ty = npc.home.y; }
        npc.wait = 2 + (npc.phase % 3);
      }
    } else {
      npc.moving = true;
      npc.angle = Math.atan2(npc.ty - npc.y, npc.tx - npc.x);
      npc.x += Math.cos(npc.angle) * npc.speed * dt;
      npc.y += Math.sin(npc.angle) * npc.speed * dt;
      npc.phase += dt * 7;
    }
  }
}

export function updateWardens(wardens, player, dt) {
  let warning = 0;
  for (const w of wardens) {
    const pts = w.road.pts;
    const total = pts.length - 1;
    w.t += w.dir * dt * 0.016;
    if (w.t > 1) { w.t = 1; w.dir = -1; }
    if (w.t < 0) { w.t = 0; w.dir = 1; }
    const seg = Math.min(total - 1, Math.floor(w.t * total));
    const f = w.t * total - seg;
    const x = pts[seg][0] + (pts[seg + 1][0] - pts[seg][0]) * f;
    const y = pts[seg][1] + (pts[seg + 1][1] - pts[seg][1]) * f;
    w.angle = Math.atan2(y - w.y, x - w.x);
    w.x = x; w.y = y;
    const near = dist(w.x, w.y, player.x, player.y) < 300;
    const speeding = player.mode === 'scooter' && player.speed > 390;
    w.alert = clamp(w.alert + (near && speeding ? dt * 0.7 : -dt * 0.25), 0, 1);
    if (w.alert > 0.55) warning = Math.max(warning, w.alert);
  }
  return warning;
}
