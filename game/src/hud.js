// HUD: minimap that matches the world, job card with route and
// reward, compass, speedometer, bars, toasts and the big map.

import { clamp, dist, formatDistance, TAU } from './rng.js';
import { WORLD, TOWNS, ROADS, LANDMARKS } from './world-data.js';
import { roundRect } from './render-world.js';

function panel(ctx, x, y, w, h, alpha = 0.78) {
  ctx.fillStyle = `rgba(20,34,44,${alpha})`;
  roundRect(ctx, x, y, w, h, 13);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,0.65)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
}

export function drawHud(ctx, view, state) {
  const { w, h } = view;
  // Title + purse, top-left.
  panel(ctx, 16, 14, 330, 64);
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 25px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText('SALTFALL REACH', 32, 44);
  ctx.fillStyle = '#eaf6f6';
  ctx.font = 'bold 16px Georgia, serif';
  ctx.fillText(`◉ ${state.coins} shells   ★ ${state.discovered.size}/12 landmarks   ✓ ${state.jobsDone}/10 jobs`, 32, 68);

  drawCompass(ctx, view, state);
  drawMinimap(ctx, view, state);
  drawQuestCard(ctx, view, state);
  drawGauges(ctx, view, state);

  // Controls, bottom-left, small but always honest.
  ctx.fillStyle = 'rgba(20,34,44,0.66)';
  roundRect(ctx, 16, h - 46, 560, 32, 9);
  ctx.fill();
  ctx.fillStyle = '#eaf6f6';
  ctx.font = '14.5px Georgia, serif';
  ctx.fillText('WASD move · E talk / ride · Shift sprint · Space brake · F act · M map · Q next job', 28, h - 25);

  if (state.toast && state.toast.until > state.time) {
    ctx.font = 'bold 21px Georgia, serif';
    const tw = ctx.measureText(state.toast.text).width + 44;
    panel(ctx, w / 2 - tw / 2, 86, tw, 44, 0.86);
    ctx.fillStyle = '#fff3d6';
    ctx.textAlign = 'center';
    ctx.fillText(state.toast.text, w / 2, 115);
    ctx.textAlign = 'left';
  }
  if (state.prompt) {
    ctx.font = 'bold 19px Georgia, serif';
    const tw = ctx.measureText(state.prompt).width + 40;
    panel(ctx, w / 2 - tw / 2, h - 104, tw, 42, 0.88);
    ctx.fillStyle = '#ffd166';
    ctx.textAlign = 'center';
    ctx.fillText(state.prompt, w / 2, h - 77);
    ctx.textAlign = 'left';
  }
  if (state.bigMap) drawBigMap(ctx, view, state);
}

function drawCompass(ctx, view, state) {
  const cx = view.w / 2;
  panel(ctx, cx - 190, 14, 380, 40, 0.7);
  const heading = state.player.angle;
  const dirs = [['E', 0], ['SE', Math.PI / 4], ['S', Math.PI / 2], ['SW', 3 * Math.PI / 4], ['W', Math.PI], ['NW', -3 * Math.PI / 4], ['N', -Math.PI / 2], ['NE', -Math.PI / 4]];
  ctx.font = 'bold 16px Georgia, serif';
  ctx.textAlign = 'center';
  for (const [label, a] of dirs) {
    let d = a - heading;
    while (d > Math.PI) d -= TAU;
    while (d < -Math.PI) d += TAU;
    if (Math.abs(d) > 1.15) continue;
    ctx.fillStyle = label === 'N' ? '#ef476f' : '#eaf6f6';
    ctx.fillText(label, cx + d * 150, 40);
  }
  if (state.objective) {
    const a = Math.atan2(state.objective.y - state.player.y, state.objective.x - state.player.x);
    let d = a - heading;
    while (d > Math.PI) d -= TAU;
    while (d < -Math.PI) d += TAU;
    const x = cx + clamp(d, -1.15, 1.15) * 150;
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.moveTo(x, 46); ctx.lineTo(x - 7, 58); ctx.lineTo(x + 7, 58);
    ctx.closePath(); ctx.fill();
  }
  ctx.textAlign = 'left';
}

function mapXY(x, y, mx, my, mw, mh) {
  return [mx + (x / WORLD.w) * mw, my + (y / WORLD.h) * mh];
}

function drawMinimap(ctx, view, state) {
  const mw = 304;
  const mh = 216;
  const mx = view.w - mw - 16;
  const my = 14;
  panel(ctx, mx - 8, my - 8, mw + 16, mh + 40);
  ctx.save();
  roundRect(ctx, mx, my, mw, mh, 9);
  ctx.clip();
  ctx.drawImage(state.sheet, mx, my, mw, mh);
  ctx.strokeStyle = 'rgba(255,248,220,0.85)';
  ctx.lineWidth = 2;
  for (const road of ROADS) {
    ctx.beginPath();
    road.pts.forEach(([x, y], i) => {
      const [px, py] = mapXY(x, y, mx, my, mw, mh);
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    });
    ctx.stroke();
  }
  if (state.route && state.route.length > 1) {
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 3.4;
    ctx.setLineDash([7, 6]);
    ctx.beginPath();
    state.route.forEach(([x, y], i) => {
      const [px, py] = mapXY(x, y, mx, my, mw, mh);
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    });
    ctx.stroke();
    ctx.setLineDash([]);
  }
  for (const lm of LANDMARKS) {
    const [px, py] = mapXY(lm.x, lm.y, mx, my, mw, mh);
    ctx.fillStyle = state.discovered.has(lm.id) ? '#ffd166' : 'rgba(255,255,255,0.75)';
    ctx.beginPath(); ctx.arc(px, py, 3.2, 0, TAU); ctx.fill();
  }
  ctx.font = 'bold 11.5px Georgia, serif';
  const SHORT = { salina: 'Port Salina', fisher: "Fisher's Rest", brine: 'Brine Market', kitehill: 'Kitehill', lantern: 'Lantern Cove', ember: 'Ember Flats', perch: 'Observatory' };
  for (const town of TOWNS) {
    const [px, py] = mapXY(town.x, town.y, mx, my, mw, mh);
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(px, py, 4.4, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#355070'; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.fillStyle = 'rgba(20,34,44,0.9)';
    if (px > mx + mw - 96) { ctx.textAlign = 'right'; ctx.fillText(SHORT[town.id], px - 7, py + 4); ctx.textAlign = 'left'; }
    else ctx.fillText(SHORT[town.id], px + 7, py + 4);
  }
  if (state.objective) {
    const [px, py] = mapXY(state.objective.x, state.objective.y, mx, my, mw, mh);
    const pulse = 7 + Math.sin(state.time * 4) * 2.4;
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(px, py, pulse, 0, TAU); ctx.stroke();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath(); ctx.arc(px, py, 4, 0, TAU); ctx.fill();
  }
  const [px, py] = mapXY(state.player.x, state.player.y, mx, my, mw, mh);
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(state.player.angle);
  ctx.fillStyle = '#e4572e';
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(11, 0); ctx.lineTo(-7, -7); ctx.lineTo(-3, 0); ctx.lineTo(-7, 7);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
  ctx.restore();
  ctx.fillStyle = '#eaf6f6';
  ctx.font = 'bold 14px Georgia, serif';
  const place = state.placeName || 'Saltfall Reach';
  ctx.fillText(`${place} · ${state.clockLabel}`, mx + 2, my + mh + 24);
}

function drawQuestCard(ctx, view, state) {
  const q = state.activeQuest;
  const y = 92;
  panel(ctx, 16, y, 372, q ? 132 : 84);
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 15px Georgia, serif';
  ctx.fillText(q ? '◆ ACTIVE JOB' : '◆ THE REACH AWAITS', 32, y + 28);
  if (!q) {
    ctx.fillStyle = '#eaf6f6';
    ctx.font = '16px Georgia, serif';
    wrapText(ctx, 'Find a job board in any town (E), or press Q to track the next job.', 32, y + 56, 340, 21);
    return;
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 21px Georgia, serif';
  ctx.fillText(q.title, 32, y + 56);
  ctx.fillStyle = '#eaf6f6';
  ctx.font = '15.5px Georgia, serif';
  wrapText(ctx, q.text, 32, y + 80, 342, 20);
  const d = dist(state.player.x, state.player.y, q.x, q.y);
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 16px Georgia, serif';
  ctx.fillText(`→ ${formatDistance(d)} · reward ${q.reward} shells · by ${q.mode}`, 32, y + 122);
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '';
  let yy = y;
  for (const word of words) {
    const test = line ? line + ' ' + word : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, yy);
      line = word;
      yy += lineHeight;
    } else line = test;
  }
  if (line) ctx.fillText(line, x, yy);
  return yy;
}

function drawGauges(ctx, view, state) {
  const p = state.player;
  const x = view.w - 236;
  const y = view.h - 128;
  panel(ctx, x, y, 220, 112);
  const kmh = Math.round(p.speed / 4.2);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px Georgia, serif';
  ctx.fillText(String(kmh), x + 18, y + 44);
  ctx.font = 'bold 15px Georgia, serif';
  ctx.fillStyle = '#ffd166';
  ctx.fillText(p.mode === 'foot' ? 'km/h · on foot' : `km/h · ${p.mode}`, x + 82, y + 44);
  bar(ctx, x + 18, y + 60, 184, 11, p.stamina, '#81b29a', 'stamina');
  const fuel = p.vehicle ? p.vehicle.fuel : 1;
  bar(ctx, x + 18, y + 84, 184, 11, fuel, '#f4a261', p.vehicle ? 'fuel' : 'ready');
  if (state.warning > 0.1) {
    ctx.fillStyle = '#e4572e';
    ctx.font = 'bold 16px Georgia, serif';
    ctx.fillText('⚠ warden watching — ease off!', x - 70, y - 12);
  }
}

function bar(ctx, x, y, w, h, frac, color, label) {
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  roundRect(ctx, x, y, w, h, 5);
  ctx.fill();
  ctx.fillStyle = color;
  if (frac > 0.01) {
    roundRect(ctx, x, y, Math.max(10, w * clamp(frac, 0, 1)), h, 5);
    ctx.fill();
  }
  ctx.fillStyle = '#eaf6f6';
  ctx.font = '12.5px Georgia, serif';
  ctx.fillText(label, x + 6, y + h - 1.5);
}

function drawBigMap(ctx, view, state) {
  const mw = Math.min(view.w - 160, 980);
  const mh = mw * (WORLD.h / WORLD.w);
  const mx = (view.w - mw) / 2;
  const my = (view.h - mh) / 2;
  ctx.fillStyle = 'rgba(10,20,28,0.72)';
  ctx.fillRect(0, 0, view.w, view.h);
  panel(ctx, mx - 14, my - 52, mw + 28, mh + 84, 0.94);
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 26px Georgia, serif';
  ctx.fillText('SALTFALL REACH — seven towns, twelve landmarks, ten jobs', mx, my - 16);
  ctx.save();
  roundRect(ctx, mx, my, mw, mh, 10);
  ctx.clip();
  ctx.drawImage(state.sheet, mx, my, mw, mh);
  ctx.strokeStyle = 'rgba(255,248,220,0.9)';
  ctx.lineWidth = 3;
  for (const road of ROADS) {
    ctx.beginPath();
    road.pts.forEach(([x, y], i) => {
      const [px, py] = mapXY(x, y, mx, my, mw, mh);
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    });
    ctx.stroke();
  }
  ctx.font = 'bold 15px Georgia, serif';
  for (const town of TOWNS) {
    const [px, py] = mapXY(town.x, town.y, mx, my, mw, mh);
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(px, py, 6, 0, TAU); ctx.fill();
    ctx.fillStyle = '#14303c';
    ctx.fillText(town.name, px + 10, py + 5);
  }
  ctx.font = '13.5px Georgia, serif';
  for (const lm of LANDMARKS) {
    const [px, py] = mapXY(lm.x, lm.y, mx, my, mw, mh);
    ctx.fillStyle = state.discovered.has(lm.id) ? '#b8860b' : '#355070';
    ctx.fillText((state.discovered.has(lm.id) ? '★ ' : '· ') + lm.name, px + 8, py + 4);
  }
  const [px, py] = mapXY(state.player.x, state.player.y, mx, my, mw, mh);
  ctx.fillStyle = '#e4572e';
  ctx.beginPath(); ctx.arc(px, py, 8, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.4; ctx.stroke();
  ctx.restore();
  ctx.fillStyle = '#eaf6f6';
  ctx.font = '16px Georgia, serif';
  ctx.fillText('M closes the map. Gold line = your route. Toll causeway or scenic detour — both pay.', mx, my + mh + 28);
}
