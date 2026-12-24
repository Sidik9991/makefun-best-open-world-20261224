// Rendering the Reach: terrain sheet, roads and route, towns with
// roofs and market stalls, twelve landmarks, and the scatter of
// trees, rocks, cacti and flowers that makes distance readable.

import { mulberry32, clamp, dist, TAU } from './rng.js';
import { WORLD, TOWNS, ROADS, LANDMARKS, CRYSTALS, RACE_GATES } from './world-data.js';
import { biomeAt, SHEET_SCALE } from './terrain.js';

export function toScreen(cam, x, y) {
  return [(x - cam.x) * cam.zoom + cam.w / 2, (y - cam.y) * cam.zoom + cam.h / 2];
}
function visible(cam, x, y, pad = 160) {
  const [sx, sy] = toScreen(cam, x, y);
  return sx > -pad && sx < cam.w + pad && sy > -pad && sy < cam.h + pad;
}

export function makeBuildings() {
  const rand = mulberry32(4242);
  const buildings = [];
  for (const town of TOWNS) {
    const count = 16 + town.pop;
    for (let i = 0; i < count; i++) {
      const ring = i < 8 ? 95 + rand() * 60 : 175 + rand() * 130;
      const a = (i / count) * TAU + rand() * 0.5;
      const x = town.x + Math.cos(a) * ring * 1.25;
      const y = town.y + Math.sin(a) * ring * 0.82;
      if (biomeAt(x, y) === 'water') continue;
      buildings.push({
        x, y, w: 44 + rand() * 42, h: 36 + rand() * 34, town,
        roof: [town.roof, '#a26769', '#6d597a', '#355070', '#b56576'][Math.floor(rand() * 5)],
        wall: ['#f4ead5', '#eeddbe', '#e8dcc3', '#f7f0dd'][Math.floor(rand() * 4)],
        stall: (town.id === 'brine' || town.id === 'salina') && i % 4 === 0,
        seed: rand() * 10,
      });
    }
  }
  return buildings;
}

export function makeScatter() {
  const rand = mulberry32(90210);
  const items = [];
  for (let i = 0; i < 2600; i++) {
    const x = 80 + rand() * (WORLD.w - 160);
    const y = 80 + rand() * (WORLD.h - 160);
    const b = biomeAt(x, y);
    if (b === 'forest' && rand() < 0.85) items.push({ kind: 'pine', x, y, s: 0.8 + rand() * 0.9, seed: rand() * 9 });
    else if (b === 'grass' && rand() < 0.3) items.push({ kind: 'tree', x, y, s: 0.7 + rand() * 0.8, seed: rand() * 9 });
    else if (b === 'meadow' && rand() < 0.6) items.push({ kind: 'flowers', x, y, s: 1, seed: rand() * 9 });
    else if (b === 'desert' && rand() < 0.35) items.push({ kind: rand() < 0.5 ? 'cactus' : 'rock', x, y, s: 0.7 + rand(), seed: rand() * 9 });
    else if ((b === 'rock' || b === 'snow') && rand() < 0.5) items.push({ kind: 'rock', x, y, s: 0.8 + rand() * 1.3, seed: rand() * 9 });
    else if (b === 'beach' && rand() < 0.25) items.push({ kind: 'palm', x, y, s: 0.8 + rand() * 0.6, seed: rand() * 9 });
    else if (b === 'water' && rand() < 0.2) items.push({ kind: 'sparkle', x, y, s: 1, seed: rand() * 9 });
  }
  return items.sort((a, b) => a.y - b.y);
}

export function drawTerrain(ctx, cam, sheet) {
  const vw = cam.w / cam.zoom;
  const vh = cam.h / cam.zoom;
  const sx = (cam.x - vw / 2) * SHEET_SCALE;
  const sy = (cam.y - vh / 2) * SHEET_SCALE;
  ctx.fillStyle = '#175d7d'; // the sea continues past the map edge
  ctx.fillRect(0, 0, cam.w, cam.h);
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(sheet, sx, sy, vw * SHEET_SCALE, vh * SHEET_SCALE, 0, 0, cam.w, cam.h);
  // Drifting cloud shadows give the ground scale and motion.
  ctx.fillStyle = 'rgba(30,50,60,0.10)';
  for (let i = 0; i < 7; i++) {
    const cx = ((i * 977 + cam.time * 14) % (WORLD.w + 900)) - 450;
    const cy = (i * 613) % WORLD.h;
    const [px, py] = toScreen(cam, cx, cy);
    ctx.beginPath();
    ctx.ellipse(px, py, 260 * cam.zoom, 90 * cam.zoom, 0.4, 0, TAU);
    ctx.fill();
  }
}

export function drawRoadsAndRoute(ctx, cam, route, objective, time) {
  for (const road of ROADS) {
    strokePolyline(ctx, cam, road.pts, 56, 'rgba(120,92,58,0.55)');
    strokePolyline(ctx, cam, road.pts, 46, '#c8a878');
    strokePolyline(ctx, cam, road.pts, 40, '#d6ba8c');
    ctx.save();
    ctx.setLineDash([16, 22]);
    strokePolyline(ctx, cam, road.pts, 4, 'rgba(255,248,220,0.8)');
    ctx.restore();
    if (road.toll) drawTollGate(ctx, cam, road.toll[0], road.toll[1]);
  }
  drawBridge(ctx, cam, 880, 1970, 0.45);
  drawBridge(ctx, cam, 1500, 1700, 0.5);
  drawBridge(ctx, cam, 2050, 1500, 0.9);
  drawBridge(ctx, cam, 2720, 950, 1.2);
  if (route && route.length > 1) {
    ctx.save();
    ctx.setLineDash([14, 12]);
    ctx.lineDashOffset = -time * 60;
    strokePolyline(ctx, cam, route, 7, 'rgba(60,40,10,0.45)');
    strokePolyline(ctx, cam, route, 4.5, '#ffd166');
    ctx.restore();
  }
  if (objective) drawObjectiveBeacon(ctx, cam, objective.x, objective.y, time);
}

function strokePolyline(ctx, cam, pts, width, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width * cam.zoom;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.beginPath();
  pts.forEach(([x, y], i) => {
    const [sx, sy] = toScreen(cam, x, y);
    if (i === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
  });
  ctx.stroke();
}

function drawBridge(ctx, cam, x, y, angle) {
  if (!visible(cam, x, y, 220)) return;
  const [sx, sy] = toScreen(cam, x, y);
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(angle);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.fillStyle = '#8c5a3c';
  ctx.fillRect(-95, -30, 190, 60);
  ctx.fillStyle = '#a06a44';
  for (let i = -8; i <= 8; i++) ctx.fillRect(i * 11 - 4, -30, 8, 60);
  ctx.fillStyle = '#6e452a';
  ctx.fillRect(-95, -36, 190, 7);
  ctx.fillRect(-95, 29, 190, 7);
  ctx.restore();
}

function drawTollGate(ctx, cam, x, y) {
  if (!visible(cam, x, y)) return;
  const [sx, sy] = toScreen(cam, x, y);
  ctx.save();
  ctx.translate(sx, sy);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  ctx.beginPath(); ctx.ellipse(0, 26, 70, 14, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#7a4a2b';
  ctx.fillRect(-58, -58, 12, 84);
  ctx.fillRect(46, -58, 12, 84);
  ctx.fillStyle = '#b5542d';
  ctx.beginPath();
  ctx.moveTo(-72, -58); ctx.lineTo(0, -92); ctx.lineTo(72, -58); ctx.lineTo(58, -46); ctx.lineTo(-58, -46);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#fff3d6';
  ctx.font = 'bold 17px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('TOLL 15', 0, -52);
  ctx.fillStyle = '#e4572e';
  ctx.fillRect(-46, -18, 92, 9);
  ctx.fillStyle = '#fff';
  for (let i = 0; i < 4; i++) ctx.fillRect(-40 + i * 24, -18, 12, 9);
  ctx.restore();
}

function drawObjectiveBeacon(ctx, cam, x, y, time) {
  const [sx, sy] = toScreen(cam, x, y);
  if (sx < -80 || sx > cam.w + 80 || sy < -160 || sy > cam.h + 80) return;
  const pulse = 1 + Math.sin(time * 3.2) * 0.12;
  ctx.save();
  const grad = ctx.createLinearGradient(sx, sy - 190, sx, sy);
  grad.addColorStop(0, 'rgba(255,209,102,0)');
  grad.addColorStop(1, 'rgba(255,209,102,0.5)');
  ctx.fillStyle = grad;
  ctx.fillRect(sx - 13, sy - 190, 26, 190);
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(sx, sy, 46 * pulse * cam.zoom, 17 * pulse * cam.zoom, 0, 0, TAU);
  ctx.stroke();
  ctx.translate(sx, sy - 118 + Math.sin(time * 2.4) * 7);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = '#ffd166';
  ctx.strokeStyle = '#7a4a00';
  ctx.lineWidth = 2;
  ctx.fillRect(-13, -13, 26, 26);
  ctx.strokeRect(-13, -13, 26, 26);
  ctx.restore();
}

export function drawScatter(ctx, cam, scatter, time) {
  for (const item of scatter) {
    if (!visible(cam, item.x, item.y, 90)) continue;
    const [sx, sy] = toScreen(cam, item.x, item.y);
    const s = item.s * cam.zoom;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.scale(s, s);
    if (item.kind === 'pine') {
      shadow(ctx, 26, 8);
      ctx.fillStyle = '#6e452a'; ctx.fillRect(-3, -8, 6, 14);
      ctx.fillStyle = '#2d5a34';
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo(-24 + i * 5, -6 - i * 20);
        ctx.lineTo(0, -44 - i * 20);
        ctx.lineTo(24 - i * 5, -6 - i * 20);
        ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.beginPath(); ctx.moveTo(0, -84); ctx.lineTo(9, -62); ctx.lineTo(-2, -62); ctx.closePath(); ctx.fill();
    } else if (item.kind === 'tree') {
      shadow(ctx, 30, 9);
      ctx.fillStyle = '#7a4a2b'; ctx.fillRect(-4, -16, 8, 22);
      ctx.fillStyle = item.seed > 5 ? '#5d8a3c' : '#6fa34a';
      for (const [ox, oy, r] of [[0, -42, 27], [-20, -28, 19], [20, -28, 19], [0, -24, 21]]) {
        ctx.beginPath(); ctx.arc(ox, oy, r, 0, TAU); ctx.fill();
      }
      ctx.fillStyle = 'rgba(255,240,180,0.35)';
      ctx.beginPath(); ctx.arc(-9, -50, 12, 0, TAU); ctx.fill();
    } else if (item.kind === 'palm') {
      shadow(ctx, 24, 7);
      ctx.strokeStyle = '#8c5a3c'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(8, -34, 18, -58); ctx.stroke();
      ctx.strokeStyle = '#3e8e5a'; ctx.lineWidth = 5;
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU + item.seed;
        ctx.beginPath();
        ctx.moveTo(18, -58);
        ctx.quadraticCurveTo(18 + Math.cos(a) * 30, -58 + Math.sin(a) * 16 - 12, 18 + Math.cos(a) * 46, -58 + Math.sin(a) * 26 + 8);
        ctx.stroke();
      }
    } else if (item.kind === 'cactus') {
      shadow(ctx, 18, 6);
      ctx.fillStyle = '#3e7d4e';
      roundRect(ctx, -7, -52, 14, 54, 7); ctx.fill();
      roundRect(ctx, -24, -38, 10, 26, 5); ctx.fill();
      roundRect(ctx, 14, -44, 10, 30, 5); ctx.fill();
      ctx.fillStyle = '#ef476f';
      ctx.beginPath(); ctx.arc(0, -56, 5, 0, TAU); ctx.fill();
    } else if (item.kind === 'rock') {
      shadow(ctx, 26, 8);
      ctx.fillStyle = '#8d8577';
      ctx.beginPath();
      ctx.moveTo(-26, 4); ctx.lineTo(-14, -24); ctx.lineTo(6, -34); ctx.lineTo(26, -12); ctx.lineTo(22, 4);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.beginPath(); ctx.moveTo(-14, -24); ctx.lineTo(6, -34); ctx.lineTo(12, -14); ctx.lineTo(-4, -10); ctx.closePath(); ctx.fill();
    } else if (item.kind === 'flowers') {
      const colors = ['#ef476f', '#ffd166', '#f78c6b', '#ffffff'];
      for (let i = 0; i < 9; i++) {
        const a = item.seed + i * 2.4;
        ctx.fillStyle = colors[i % 4];
        ctx.beginPath();
        ctx.arc(Math.cos(a) * 22, Math.sin(a) * 10, 3.4, 0, TAU);
        ctx.fill();
      }
    } else if (item.kind === 'sparkle') {
      const tw = 0.35 + 0.65 * Math.abs(Math.sin(time * 1.7 + item.seed * 5));
      ctx.strokeStyle = `rgba(255,255,255,${0.5 * tw})`;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-16, 0); ctx.lineTo(16, 0);
      ctx.moveTo(-9, 6); ctx.lineTo(11, 6);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function shadow(ctx, rx, ry) {
  ctx.fillStyle = 'rgba(20,40,30,0.22)';
  ctx.beginPath(); ctx.ellipse(4, 4, rx, ry, 0, 0, TAU); ctx.fill();
}
export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawBuildings(ctx, cam, buildings, dusk) {
  const sorted = buildings.filter((b) => visible(cam, b.x, b.y, 220)).sort((a, b) => a.y - b.y);
  for (const b of sorted) {
    const [sx, sy] = toScreen(cam, b.x, b.y);
    ctx.save();
    ctx.translate(sx, sy);
    ctx.scale(cam.zoom, cam.zoom);
    ctx.fillStyle = 'rgba(20,40,30,0.22)';
    ctx.beginPath(); ctx.ellipse(8, b.h / 2 + 6, b.w * 0.62, 11, 0, 0, TAU); ctx.fill();
    if (b.stall) {
      ctx.fillStyle = '#8c5a3c';
      ctx.fillRect(-b.w / 2, -6, b.w, b.h * 0.55);
      for (let i = 0; i < 6; i++) {
        ctx.fillStyle = i % 2 ? '#fff3d6' : b.roof;
        ctx.beginPath();
        ctx.moveTo(-b.w / 2 - 8 + i * (b.w + 16) / 6, -8);
        ctx.lineTo(-b.w / 2 + 4 + i * (b.w + 16) / 6, -34);
        ctx.lineTo(-b.w / 2 + 4 + (i + 1) * (b.w + 16) / 6, -34);
        ctx.lineTo(-b.w / 2 - 8 + (i + 1) * (b.w + 16) / 6, -8);
        ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = '#e9c46a';
      for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(-b.w / 3 + i * b.w / 6, 6, 6, 0, TAU); ctx.fill(); }
    } else {
      ctx.fillStyle = b.wall;
      ctx.fillRect(-b.w / 2, -b.h / 2, b.w, b.h);
      ctx.fillStyle = 'rgba(0,0,0,0.10)';
      ctx.fillRect(b.w / 2 - 9, -b.h / 2, 9, b.h);
      ctx.fillStyle = b.roof;
      ctx.beginPath();
      ctx.moveTo(-b.w / 2 - 9, -b.h / 2 + 4);
      ctx.lineTo(0, -b.h / 2 - 30);
      ctx.lineTo(b.w / 2 + 9, -b.h / 2 + 4);
      ctx.lineTo(b.w / 2 - 4, -b.h / 2 + 12);
      ctx.lineTo(-b.w / 2 + 4, -b.h / 2 + 12);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.20)';
      ctx.beginPath();
      ctx.moveTo(-b.w / 2 - 9, -b.h / 2 + 4); ctx.lineTo(0, -b.h / 2 - 30); ctx.lineTo(0, -b.h / 2 + 12); ctx.lineTo(-b.w / 2 + 4, -b.h / 2 + 12);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#6e452a';
      ctx.fillRect(-7, b.h / 2 - 24, 14, 24);
      const lit = dusk > 0.25;
      ctx.fillStyle = lit ? '#ffd166' : '#9fc5d8';
      ctx.fillRect(-b.w / 2 + 8, -b.h / 2 + 18, 11, 13);
      ctx.fillRect(b.w / 2 - 19, -b.h / 2 + 18, 11, 13);
      if (lit) {
        ctx.fillStyle = 'rgba(255,209,102,0.20)';
        ctx.beginPath(); ctx.arc(0, 0, b.w * 0.75, 0, TAU); ctx.fill();
      }
    }
    ctx.restore();
  }
}

export function drawLandmarks(ctx, cam, discovered, time, dusk) {
  for (const lm of LANDMARKS) {
    if (!visible(cam, lm.x, lm.y, 300)) continue;
    const [sx, sy] = toScreen(cam, lm.x, lm.y);
    ctx.save();
    ctx.translate(sx, sy);
    ctx.scale(cam.zoom, cam.zoom);
    drawLandmarkKind(ctx, lm.kind, time, dusk);
    ctx.restore();
  }
}

// Name plates draw after the actors so a crowd never swallows them.
export function drawNamePlates(ctx, cam, discovered) {
  for (const lm of LANDMARKS) {
    if (dist(cam.x, cam.y, lm.x, lm.y) < 1150) {
      const [sx, sy] = toScreen(cam, lm.x, lm.y);
      namePlate(ctx, sx, sy - 128 * cam.zoom, (discovered.has(lm.id) ? '★ ' : '') + lm.name, '#fff3d6');
    }
  }
  for (const town of TOWNS) {
    if (dist(cam.x, cam.y, town.x, town.y) < 1050) {
      const [sx, sy] = toScreen(cam, town.x, town.y);
      namePlate(ctx, sx, sy - 150 * cam.zoom, town.name, '#ffffff', 21);
    }
  }
}

export function namePlate(ctx, x, y, text, color, size = 16) {
  ctx.save();
  ctx.font = `bold ${size}px Georgia, serif`;
  const w = ctx.measureText(text).width + 22;
  ctx.fillStyle = 'rgba(24,36,44,0.72)';
  roundRect(ctx, x - w / 2, y - size - 6, w, size + 13, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,0.75)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.fillText(text, x, y + 3);
  ctx.restore();
}

function drawLandmarkKind(ctx, kind, time, dusk) {
  ctx.fillStyle = 'rgba(20,40,30,0.22)';
  ctx.beginPath(); ctx.ellipse(8, 8, 52, 14, 0, 0, TAU); ctx.fill();
  if (kind === 'lighthouse') {
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = i % 2 ? '#e4572e' : '#fff8ea';
      const w = 40 - i * 4;
      ctx.fillRect(-w / 2, -i * 34 - 34, w, 34);
    }
    ctx.fillStyle = '#355070';
    ctx.fillRect(-17, -196, 34, 26);
    ctx.fillStyle = '#ffd166';
    ctx.beginPath(); ctx.arc(0, -183, 10, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-22, -196); ctx.lineTo(0, -222); ctx.lineTo(22, -196); ctx.closePath();
    ctx.fillStyle = '#b5542d'; ctx.fill();
    const beam = 0.25 + dusk * 0.55;
    ctx.fillStyle = `rgba(255,230,150,${beam})`;
    ctx.beginPath();
    ctx.moveTo(0, -183);
    ctx.lineTo(330, -250 + Math.sin(time * 0.6) * 40);
    ctx.lineTo(330, -120 + Math.sin(time * 0.6) * 40);
    ctx.closePath(); ctx.fill();
  } else if (kind === 'windmill') {
    ctx.fillStyle = '#e8dcc3';
    ctx.beginPath(); ctx.moveTo(-30, 0); ctx.lineTo(-18, -118); ctx.lineTo(18, -118); ctx.lineTo(30, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#b5542d';
    ctx.beginPath(); ctx.moveTo(-26, -118); ctx.lineTo(0, -150); ctx.lineTo(26, -118); ctx.closePath(); ctx.fill();
    ctx.save();
    ctx.translate(0, -112);
    ctx.rotate(time * 0.45);
    for (let i = 0; i < 4; i++) {
      ctx.rotate(Math.PI / 2);
      ctx.fillStyle = '#fff3d6';
      ctx.fillRect(6, -9, 78, 18);
      ctx.strokeStyle = '#8c5a3c'; ctx.lineWidth = 3;
      ctx.strokeRect(6, -9, 78, 18);
      ctx.fillStyle = '#ffd166';
      ctx.beginPath(); ctx.arc(88, 0, 8, 0, TAU); ctx.fill();
    }
    ctx.restore();
    ctx.fillStyle = '#6e452a'; ctx.fillRect(-8, -34, 16, 34);
  } else if (kind === 'dome') {
    ctx.fillStyle = '#dfe7ea';
    ctx.fillRect(-62, -58, 124, 58);
    ctx.fillStyle = '#7fb3c8';
    ctx.beginPath(); ctx.arc(0, -58, 62, Math.PI, 0); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#355070'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(10, -104); ctx.lineTo(88, -150); ctx.stroke();
    ctx.fillStyle = dusk > 0.2 ? '#ffd166' : '#9fc5d8';
    for (let i = -2; i <= 2; i++) ctx.fillRect(i * 24 - 6, -42, 12, 16);
  } else if (kind === 'arch' || kind === 'coral') {
    ctx.strokeStyle = kind === 'arch' ? '#9a8c7a' : '#ef7d7d';
    ctx.lineWidth = 20;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(0, 6, 66, Math.PI, 0); ctx.stroke();
    ctx.strokeStyle = kind === 'arch' ? '#b3a58f' : '#f4a6a6';
    ctx.lineWidth = 8;
    ctx.beginPath(); ctx.arc(0, 6, 66, Math.PI * 0.95, Math.PI * 0.25); ctx.stroke();
    if (kind === 'arch') {
      ctx.fillStyle = '#ef476f';
      ctx.beginPath();
      ctx.moveTo(0, -96); ctx.lineTo(30, -72); ctx.lineTo(0, -52); ctx.lineTo(-30, -72);
      ctx.closePath(); ctx.fill();
    }
  } else if (kind === 'falls') {
    ctx.fillStyle = '#7d7466';
    ctx.beginPath(); ctx.moveTo(-86, 10); ctx.lineTo(-56, -128); ctx.lineTo(56, -128); ctx.lineTo(86, 10); ctx.closePath(); ctx.fill();
    const grad = ctx.createLinearGradient(0, -128, 0, 14);
    grad.addColorStop(0, '#bfe8f5'); grad.addColorStop(1, '#4aa3c7');
    ctx.fillStyle = grad;
    ctx.fillRect(-24, -128, 48, 138);
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    for (let i = 0; i < 6; i++) {
      const yy = -120 + ((time * 90 + i * 26) % 130);
      ctx.fillRect(-18 + (i % 3) * 14, yy, 5, 18);
    }
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath(); ctx.ellipse(0, 14, 58, 15, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(239,71,111,0.5)'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.arc(0, 8, 84, Math.PI * 1.08, Math.PI * 1.55); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,209,102,0.5)';
    ctx.beginPath(); ctx.arc(0, 8, 74, Math.PI * 1.08, Math.PI * 1.55); ctx.stroke();
  } else if (kind === 'stones') {
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU;
      const x = Math.cos(a) * 62;
      const y = Math.sin(a) * 26;
      ctx.fillStyle = i % 2 ? '#8d8577' : '#a39a88';
      ctx.fillRect(x - 11, y - 58 - (i % 3) * 9, 22, 58 + (i % 3) * 9);
    }
  } else if (kind === 'shrine') {
    ctx.fillStyle = '#b5542d';
    ctx.fillRect(-52, -86, 12, 86);
    ctx.fillRect(40, -86, 12, 86);
    ctx.fillRect(-72, -104, 144, 15);
    ctx.fillRect(-58, -72, 116, 10);
    ctx.fillStyle = '#ffd166';
    for (const x of [-34, 0, 34]) { ctx.beginPath(); ctx.arc(x, -52 + Math.sin(time * 2 + x) * 3, 8, 0, TAU); ctx.fill(); }
  } else if (kind === 'pier') {
    ctx.fillStyle = '#8c5a3c';
    ctx.fillRect(-10, -14, 210, 30);
    ctx.fillStyle = '#a06a44';
    for (let i = 0; i < 12; i++) ctx.fillRect(-6 + i * 17, -14, 11, 30);
    for (let i = 0; i < 7; i++) {
      const x = 8 + i * 30;
      ctx.strokeStyle = '#5d3d24'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(x, -14); ctx.lineTo(x, -74); ctx.stroke();
      const glow = 0.55 + dusk * 0.45;
      ctx.fillStyle = `rgba(255,190,80,${0.28 * glow})`;
      ctx.beginPath(); ctx.arc(x, -84, 24, 0, TAU); ctx.fill();
      ctx.fillStyle = ['#ffd166', '#ef476f', '#f78c6b'][i % 3];
      ctx.beginPath(); ctx.ellipse(x, -84, 11, 14, 0, 0, TAU); ctx.fill();
    }
  } else if (kind === 'obelisk') {
    ctx.fillStyle = '#c96f3b';
    ctx.beginPath(); ctx.moveTo(-20, 0); ctx.lineTo(-11, -150); ctx.lineTo(0, -178); ctx.lineTo(11, -150); ctx.lineTo(20, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,209,102,0.85)';
    ctx.beginPath(); ctx.arc(0, -118, 9 + Math.sin(time * 2.2) * 2, 0, TAU); ctx.fill();
    ctx.fillStyle = '#8c4a2f';
    ctx.fillRect(-42, -12, 84, 14);
  } else if (kind === 'bell') {
    ctx.fillStyle = '#8c5a3c';
    ctx.fillRect(-34, -8, 68, 14);
    ctx.strokeStyle = '#5d3d24'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(-26, -8); ctx.lineTo(0, -66); ctx.lineTo(26, -8); ctx.stroke();
    ctx.fillStyle = '#c9a227';
    ctx.beginPath(); ctx.arc(0, -44, 19, Math.PI, 0); ctx.lineTo(23, -22); ctx.lineTo(-23, -22); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(0, 12, 52 + Math.sin(time * 1.8) * 8, 13, 0, 0, TAU); ctx.stroke();
  } else if (kind === 'ferry') {
    ctx.fillStyle = '#8c5a3c';
    ctx.fillRect(-80, -12, 160, 24);
    ctx.strokeStyle = '#5d3d24'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(-90, -46); ctx.lineTo(90, -46); ctx.stroke();
    ctx.fillStyle = '#7a4a2b';
    ctx.beginPath(); ctx.moveTo(-44, 22); ctx.lineTo(44, 22); ctx.lineTo(30, 44); ctx.lineTo(-30, 44); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath(); ctx.arc(0, -58, 9, 0, TAU); ctx.fill();
  }
}

export function drawCollectibles(ctx, cam, crystalsTaken, raceNext, time) {
  CRYSTALS.forEach(([x, y], i) => {
    if (crystalsTaken.has(i) || !visible(cam, x, y)) return;
    const [sx, sy] = toScreen(cam, x, y);
    ctx.save();
    ctx.translate(sx, sy - 18 + Math.sin(time * 2.4 + i) * 5);
    ctx.fillStyle = 'rgba(140,240,255,0.30)';
    ctx.beginPath(); ctx.arc(0, 0, 26, 0, TAU); ctx.fill();
    ctx.fillStyle = '#aef3ff';
    ctx.beginPath();
    ctx.moveTo(0, -26); ctx.lineTo(13, 0); ctx.lineTo(0, 24); ctx.lineTo(-13, 0);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.moveTo(0, -26); ctx.lineTo(6, 0); ctx.lineTo(0, 10); ctx.lineTo(-6, 0); ctx.closePath(); ctx.fill();
    ctx.restore();
  });
  RACE_GATES.forEach(([x, y], i) => {
    if (!visible(cam, x, y)) return;
    const [sx, sy] = toScreen(cam, x, y);
    ctx.save();
    ctx.translate(sx, sy);
    ctx.scale(cam.zoom, cam.zoom);
    ctx.strokeStyle = i === raceNext ? '#ffd166' : 'rgba(255,255,255,0.45)';
    ctx.lineWidth = i === raceNext ? 7 : 4;
    ctx.beginPath(); ctx.ellipse(0, 0, 54, 20, 0, 0, TAU); ctx.stroke();
    ctx.fillStyle = i === raceNext ? '#ffd166' : '#ffffff';
    ctx.font = 'bold 20px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(i + 1), 0, -30);
    ctx.restore();
  });
}
