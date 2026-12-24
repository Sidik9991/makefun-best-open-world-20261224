// Drawing people and rides: Wren with her red scarf, townsfolk,
// wardens on patrol scooters, and the scooter / boat / glider
// she can borrow anywhere in the Reach.

import { TAU } from './rng.js';
import { toScreen } from './render-world.js';

function person(ctx, x, y, angle, phase, moving, colors, scale = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.fillStyle = 'rgba(20,40,30,0.25)';
  ctx.beginPath(); ctx.ellipse(3, 16, 17, 6, 0, 0, TAU); ctx.fill();
  const swing = moving ? Math.sin(phase) * 9 : 0;
  const bob = moving ? Math.abs(Math.sin(phase)) * 3 : Math.sin(phase * 0.4) * 1;
  ctx.translate(0, -bob);
  // legs and boots
  ctx.strokeStyle = colors.legs;
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-4, 2); ctx.lineTo(-4 + swing, 16); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(4, 2); ctx.lineTo(4 - swing, 16); ctx.stroke();
  // coat body
  ctx.fillStyle = colors.coat;
  ctx.beginPath();
  ctx.moveTo(-11, 4); ctx.lineTo(-9, -22); ctx.quadraticCurveTo(0, -28, 9, -22);
  ctx.lineTo(11, 4); ctx.quadraticCurveTo(0, 9, -11, 4);
  ctx.closePath(); ctx.fill();
  // arms
  ctx.strokeStyle = colors.coat;
  ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(-9, -18); ctx.lineTo(-14, -2 - swing * 0.7); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(9, -18); ctx.lineTo(14, -2 + swing * 0.7); ctx.stroke();
  // backpack
  if (colors.pack) {
    ctx.fillStyle = colors.pack;
    ctx.fillRect(-8, -20, 16, 17);
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.fillRect(-8, -20, 16, 5);
  }
  // head, hair, face hint toward travel direction
  ctx.fillStyle = '#f0c297';
  ctx.beginPath(); ctx.arc(0, -33, 10, 0, TAU); ctx.fill();
  ctx.fillStyle = colors.hair;
  ctx.beginPath(); ctx.arc(0, -37, 10.5, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
  ctx.fillRect(-10.5, -38, 5, 13);
  ctx.fillStyle = '#333';
  const fx = Math.cos(angle) * 4;
  ctx.beginPath(); ctx.arc(fx - 3.5, -32, 1.4, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.arc(fx + 3.5, -32, 1.4, 0, TAU); ctx.fill();
  // scarf that streams behind Wren
  if (colors.scarf) {
    ctx.strokeStyle = colors.scarf;
    ctx.lineWidth = 6;
    const bx = -Math.cos(angle) * 26;
    const by = -26 - Math.sin(angle) * 8 + Math.sin(phase * 1.7) * 4;
    ctx.beginPath();
    ctx.moveTo(0, -25);
    ctx.quadraticCurveTo(bx * 0.5, -25 + (by + 25) * 0.4, bx, by);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawNpcs(ctx, cam, npcs, time) {
  for (const npc of npcs) {
    const [sx, sy] = toScreen(cam, npc.x, npc.y);
    if (sx < -60 || sx > cam.w + 60 || sy < -80 || sy > cam.h + 60) continue;
    person(ctx, sx, sy, npc.angle, npc.phase, npc.moving,
      { coat: npc.color, legs: '#4a4238', hair: '#3b2d20' }, cam.zoom * 0.92);
  }
}

export function drawWardens(ctx, cam, wardens, time) {
  for (const w of wardens) {
    const [sx, sy] = toScreen(cam, w.x, w.y);
    if (sx < -90 || sx > cam.w + 90 || sy < -110 || sy > cam.h + 90) continue;
    drawScooter(ctx, sx, sy, w.angle, '#355070', time, true);
    person(ctx, sx, sy - 14 * cam.zoom, w.angle, time * 2, false,
      { coat: '#355070', legs: '#22344a', hair: '#222' }, cam.zoom * 0.9);
    if (w.alert > 0.15) {
      ctx.fillStyle = w.alert > 0.55 ? '#e4572e' : '#ffd166';
      ctx.font = 'bold 26px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText('!', sx, sy - 74 * cam.zoom);
    }
  }
}

function drawScooter(ctx, x, y, angle, color, time, patrol = false) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = 'rgba(20,40,30,0.28)';
  ctx.beginPath(); ctx.ellipse(4, 12, 38, 10, 0, 0, TAU); ctx.fill();
  ctx.rotate(angle);
  // wheels
  ctx.fillStyle = '#22252a';
  ctx.beginPath(); ctx.arc(-27, 8, 10, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.arc(29, 8, 10, 0, TAU); ctx.fill();
  ctx.fillStyle = '#cfd8dc';
  ctx.beginPath(); ctx.arc(-27, 8, 4, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.arc(29, 8, 4, 0, TAU); ctx.fill();
  // body: floorboard, leg shield, seat, rear cowl
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-34, 4); ctx.quadraticCurveTo(-38, -14, -20, -16);
  ctx.lineTo(2, -14); ctx.lineTo(16, -26); ctx.quadraticCurveTo(34, -28, 36, -12);
  ctx.lineTo(34, 4); ctx.lineTo(12, 6); ctx.lineTo(-16, 6);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.beginPath();
  ctx.moveTo(16, -26); ctx.quadraticCurveTo(34, -28, 36, -12); ctx.lineTo(30, -10);
  ctx.quadraticCurveTo(28, -20, 16, -20);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#3b2d20';
  ctx.beginPath(); ctx.ellipse(-8, -19, 17, 6, -0.08, 0, TAU); ctx.fill();
  // handlebar and lamp
  ctx.strokeStyle = '#444'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(24, -24); ctx.lineTo(30, -38); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(20, -40); ctx.lineTo(38, -36); ctx.stroke();
  ctx.fillStyle = '#ffe9a8';
  ctx.beginPath(); ctx.arc(37, -22, 6, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(255,233,168,0.30)';
  ctx.beginPath();
  ctx.moveTo(40, -22); ctx.lineTo(120, -40); ctx.lineTo(120, -2);
  ctx.closePath(); ctx.fill();
  if (patrol) {
    ctx.fillStyle = Math.sin(time * 9) > 0 ? '#e4572e' : '#4aa3c7';
    ctx.beginPath(); ctx.arc(-24, -24, 6, 0, TAU); ctx.fill();
  }
  ctx.restore();
}

function drawBoat(ctx, x, y, angle, color, time, wake) {
  ctx.save();
  for (const w of wake || []) {
    ctx.fillStyle = `rgba(255,255,255,${0.35 * (w.life / 1.6)})`;
    ctx.beginPath(); ctx.ellipse(w.x, w.y, 20, 7, angle, 0, TAU); ctx.fill();
  }
  ctx.translate(x, y);
  ctx.fillStyle = 'rgba(10,40,60,0.30)';
  ctx.beginPath(); ctx.ellipse(5, 16, 58, 14, 0, 0, TAU); ctx.fill();
  ctx.rotate(angle);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-52, -16); ctx.lineTo(38, -20); ctx.quadraticCurveTo(66, -8, 72, 0);
  ctx.quadraticCurveTo(66, 10, 38, 20); ctx.lineTo(-52, 16);
  ctx.quadraticCurveTo(-62, 0, -52, -16);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#e8dcc3';
  ctx.beginPath();
  ctx.moveTo(-44, -11); ctx.lineTo(34, -14); ctx.quadraticCurveTo(54, -5, 58, 0);
  ctx.quadraticCurveTo(54, 6, 34, 14); ctx.lineTo(-44, 11);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#6e452a'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(-2, 0); ctx.lineTo(-2, -88); ctx.stroke();
  const billow = Math.sin(time * 1.6) * 6;
  // Main sail bellies astern; a striped jib reaches to the bow.
  ctx.fillStyle = '#fff8ea';
  ctx.beginPath();
  ctx.moveTo(1, -86);
  ctx.quadraticCurveTo(-34 - billow, -50, -40, -14);
  ctx.lineTo(1, -14);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(140,90,60,0.55)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(1, -60); ctx.quadraticCurveTo(-22 - billow, -44, -30, -14); ctx.stroke();
  ctx.fillStyle = '#f2cc8f';
  ctx.beginPath();
  ctx.moveTo(2, -82);
  ctx.quadraticCurveTo(34 + billow, -46, 52, -8);
  ctx.lineTo(2, -12);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#e4572e';
  ctx.beginPath();
  ctx.moveTo(-2, -88); ctx.lineTo(26, -82); ctx.lineTo(-2, -74);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffd166';
  ctx.beginPath(); ctx.arc(-46, -20, 6, 0, TAU); ctx.fill();
  ctx.restore();
}

function drawGlider(ctx, x, y, angle, color, time, altitude) {
  const lift = altitude * 0.55;
  ctx.fillStyle = 'rgba(20,40,30,0.25)';
  ctx.beginPath(); ctx.ellipse(x + altitude * 0.35, y + 18, 52, 11, 0, 0, TAU); ctx.fill();
  ctx.save();
  ctx.translate(x, y - lift);
  ctx.rotate(angle);
  const flap = Math.sin(time * 2.2) * 0.05;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(52, 0);
  ctx.quadraticCurveTo(8, -40 - flap * 50, -64, -96);
  ctx.quadraticCurveTo(-44, -44, -30, -6);
  ctx.quadraticCurveTo(-44, 44, -64, 96);
  ctx.quadraticCurveTo(8, 40 + flap * 50, 52, 0);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.38)';
  ctx.beginPath();
  ctx.moveTo(52, 0); ctx.quadraticCurveTo(6, -34, -44, -72); ctx.quadraticCurveTo(-4, -20, 24, -3);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(30,60,60,0.5)';
  ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.moveTo(52, 0); ctx.quadraticCurveTo(-6, -8, -30, -6); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(52, 0); ctx.quadraticCurveTo(-6, 8, -30, 6); ctx.stroke();
  ctx.strokeStyle = 'rgba(40,40,40,0.7)'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(-20, -40); ctx.lineTo(0, 8); ctx.lineTo(-20, 40); ctx.stroke();
  ctx.restore();
  return lift;
}

export function drawVehicles(ctx, cam, vehicles, player, time) {
  for (const v of vehicles) {
    if (player.vehicle === v) continue;
    const [sx, sy] = toScreen(cam, v.x, v.y);
    if (sx < -120 || sx > cam.w + 120 || sy < -140 || sy > cam.h + 120) continue;
    ctx.save();
    ctx.scale(1, 1);
    if (v.kind === 'scooter') drawScooter(ctx, sx, sy, v.angle, v.color, time);
    else if (v.kind === 'boat') drawBoat(ctx, sx, sy, v.angle, v.color, time, v.wake);
    else drawGlider(ctx, sx, sy, v.angle, v.color, time, 0);
    ctx.restore();
  }
}

export function drawPlayer(ctx, cam, player, time) {
  const [sx, sy] = toScreen(cam, player.x, player.y);
  const colors = { coat: '#147d82', legs: '#37474f', hair: '#5d3a1a', pack: '#e9c46a', scarf: '#e4572e' };
  if (player.mode === 'scooter') {
    drawScooter(ctx, sx, sy, player.angle, player.vehicle.color, time);
    person(ctx, sx - Math.cos(player.angle) * 6, sy - 18 * cam.zoom, player.angle, player.walkPhase, false, colors, cam.zoom);
  } else if (player.mode === 'boat') {
    const wake = (player.vehicle.wake || []).map((w) => {
      const [wx, wy] = toScreen(cam, w.x, w.y);
      return { x: wx, y: wy, life: w.life };
    });
    drawBoat(ctx, sx, sy, player.angle, player.vehicle.color, time, wake);
    person(ctx, sx - Math.cos(player.angle) * 18, sy - 8, player.angle, player.walkPhase, false, colors, cam.zoom * 0.95);
  } else if (player.mode === 'glider') {
    const lift = drawGlider(ctx, sx, sy, player.angle, player.vehicle.color, time, player.altitude);
    person(ctx, sx, sy - lift + 16, player.angle, player.walkPhase, false, colors, cam.zoom * 0.95);
  } else {
    person(ctx, sx, sy, player.angle, player.walkPhase, player.speed > 24, colors, cam.zoom * 1.05);
  }
  // Soft ring so the eye always finds Wren in a busy frame.
  ctx.strokeStyle = 'rgba(255,209,102,0.75)';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.ellipse(sx, sy + 17 * cam.zoom, 25 * cam.zoom, 8.5 * cam.zoom, 0, 0, TAU);
  ctx.stroke();
}
