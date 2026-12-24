// SALTFALL REACH — an open-world courier game. Wren crosses a
// coast-and-mountain Reach of seven towns and twelve landmarks,
// on foot, by scooter, by boat and by kite-glider, running ten
// jobs whose routes reward the scenic way as well as the short.

import { clamp, dist, lerp, mulberry32, TAU } from './rng.js';
import { TOWNS, LANDMARKS, CRYSTALS, RACE_GATES } from './world-data.js';
import { paintTerrainSheet, biomeAt } from './terrain.js';
import { freshQuestState, routePath, routeHint, scenicBonus, objectiveOf, townById } from './quests.js';
import { makePlayer, makeVehicles, makeNpcs, makeWardens, updatePlayer, updateNpcs, updateWardens } from './actors.js';
import { drawTerrain, drawRoadsAndRoute, drawScatter, drawBuildings, drawLandmarks, drawNamePlates, drawCollectibles, makeBuildings, makeScatter } from './render-world.js';
import { drawNpcs, drawWardens, drawVehicles, drawPlayer } from './render-actors.js';
import { drawHud } from './hud.js';
import { makeInput } from './input.js';
import { ReachAudio } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const view = { w: canvas.width, h: canvas.height };
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const rand = mulberry32(20261224);
const audio = new ReachAudio();

const state = {
  time: 0,
  hour: 9.4,
  player: makePlayer(),
  vehicles: makeVehicles(),
  npcs: makeNpcs(),
  wardens: makeWardens(),
  buildings: makeBuildings(),
  scatter: makeScatter(),
  sheet: paintTerrainSheet(),
  quests: freshQuestState(),
  activeQuest: null,
  discovered: new Set(),
  crystalsTaken: new Set(),
  coins: 40,
  jobsDone: 0,
  toast: null,
  prompt: '',
  bigMap: false,
  warning: 0,
  route: null,
  objective: null,
  placeName: 'Port Salina',
  clockLabel: '09:24',
  particles: [],
  floaters: [],
  tollCooldown: 0,
  fineCooldown: 0,
  scenicDuring: 0,
  raceNext: 0,
  festivalLit: false,
};
state.activeQuest = state.quests[0];
state.activeQuest.state = 'active';

const cam = { x: state.player.x, y: state.player.y, zoom: 0.88, w: view.w, h: view.h, time: 0 };

function toast(text, seconds = 4.2) {
  state.toast = { text, until: state.time + seconds };
}
function floater(x, y, text, color = '#ffd166') {
  state.floaters.push({ x, y, text, color, life: 1.8 });
}
function burst(x, y, color, count = 22) {
  for (let i = 0; i < count; i++) {
    const a = rand() * TAU;
    const sp = 60 + rand() * 190;
    state.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 70, life: 1 + rand() * 0.8, color });
  }
}

function setActiveQuest(quest) {
  if (state.activeQuest && state.activeQuest.state === 'active') state.activeQuest.state = 'offered';
  state.activeQuest = quest;
  if (quest) {
    quest.state = 'active';
    quest.startedAt = state.time;
    state.scenicDuring = 0;
    toast(`Job: ${quest.title} — ${routeHint(quest)}`, 5);
  }
}

function completeQuest(quest) {
  const bonus = scenicBonus(quest, state.scenicDuring);
  const pay = quest.reward + bonus;
  quest.state = 'done';
  state.jobsDone++;
  state.coins += pay;
  state.activeQuest = null;
  audio.fanfare();
  burst(state.player.x, state.player.y - 40, '#ffd166', 34);
  floater(state.player.x, state.player.y - 90, `+${pay} shells`);
  toast(bonus > 0
    ? `${quest.title} done! ${quest.reward} + ${bonus} scenic shells.`
    : `${quest.title} done! +${pay} shells.`, 5.5);
  if (quest.id === 'festival') {
    state.festivalLit = true;
    for (let i = 0; i < 5; i++) burst(4280 + i * 60, 1640 - i * 30, ['#ef476f', '#ffd166', '#06d6a0'][i % 3], 30);
  }
}

function nearestVehicle() {
  let best = null;
  let bd = 110;
  for (const v of state.vehicles) {
    const d = dist(state.player.x, state.player.y, v.x, v.y);
    if (d < bd) { bd = d; best = v; }
  }
  return best;
}
function nearestTown() {
  let best = null;
  let bd = Infinity;
  for (const t of TOWNS) {
    const d = dist(state.player.x, state.player.y, t.x, t.y);
    if (d < bd) { bd = d; best = t; }
  }
  return { town: best, d: bd };
}

function interact() {
  audio.wake();
  const p = state.player;
  if (p.vehicle) {
    if (p.mode === 'glider' && p.altitude > 26) { toast('Too high to step off — glide down first.'); return; }
    p.x += Math.cos(p.angle + Math.PI / 2) * 44;
    p.y += Math.sin(p.angle + Math.PI / 2) * 44;
    toast(`You step off the ${p.vehicle.name}.`);
    p.vehicle.speed = 0;
    p.vehicle = null;
    p.mode = 'foot';
    p.vx = 0; p.vy = 0;
    return;
  }
  const v = nearestVehicle();
  if (v) {
    p.vehicle = v;
    p.mode = v.kind;
    p.x = v.x; p.y = v.y; p.angle = v.angle;
    if (v.kind === 'glider') { p.altitude = 46; v.speed = 300; }
    toast(`Riding the ${v.name}. W/S throttle, A/D steer, Shift boost, E step off.`);
    audio.bell();
    return;
  }
  const { town, d } = nearestTown();
  if (town && d < 300) {
    const offered = state.quests.find((q) => q.state === 'offered' && q.giver === town.id);
    if (offered) { setActiveQuest(offered); return; }
    toast(`${town.name} — ${town.blurb}. Fuel and stamina restored.`, 4);
    p.stamina = 1;
    for (const veh of state.vehicles) veh.fuel = 1;
    audio.coin();
    return;
  }
  const lm = LANDMARKS.find((l) => dist(p.x, p.y, l.x, l.y) < 240);
  if (lm) { toast(`${lm.name}: ${lm.lore}`, 5); audio.bell(); }
}

function act() {
  audio.wake();
  const q = state.activeQuest;
  const p = state.player;
  if (!q) { toast('No active job — press Q to track one.'); return; }
  const near = dist(p.x, p.y, q.x, q.y) < 240;
  if (q.kind === 'photo' && near) {
    burst(p.x, p.y - 60, '#ffffff', 18);
    toast('Click! Veil Falls, framed in mist and rainbow.');
    completeQuest(q);
  } else if (q.kind === 'fish' && near) {
    q.progress++;
    audio.splash();
    burst(q.x, q.y, '#aef3ff', 14);
    toast(`Mirror trout ${q.progress}/3 — the shrine lake provides.`);
    if (q.progress >= 3) completeQuest(q);
  } else if ((q.kind === 'repair' || q.kind === 'rescue' || q.kind === 'festival') && near) {
    completeQuest(q);
  } else if (near) {
    toast('You are here — the job completes on arrival.');
  } else {
    toast(`${q.title}: follow the gold route. ${routeHint(q)}`, 4.5);
  }
}

const input = makeInput(canvas, {
  onInteract: interact,
  onAct: act,
  onMap: () => { state.bigMap = !state.bigMap; },
  onNextJob: () => {
    const offered = state.quests.filter((q) => q.state === 'offered');
    if (!offered.length) { toast('Every job is done. The Reach is yours, Wren.'); return; }
    const idx = state.activeQuest ? offered.indexOf(state.activeQuest) : -1;
    setActiveQuest(offered[(idx + 1) % offered.length]);
  },
  onReset: () => {
    state.player.x = 1050; state.player.y = 2450;
    state.player.vx = 0; state.player.vy = 0;
    toast('Back at Port Salina.');
  },
  onAnyKey: () => audio.wake(),
});

function clampCamera() {
  const vw = view.w / cam.zoom;
  const vh = view.h / cam.zoom;
  cam.x = clamp(cam.x, vw / 2 - 160, 4800 - vw / 2 + 160);
  cam.y = clamp(cam.y, vh / 2 - 120, 3400 - vh / 2 + 120);
}

// Screenshot staging: four honest in-play moments, one per way of
// travelling, each with a live job, route, map and landmarks.
function stageShot(n) {
  const p = state.player;
  state.coins = 145;
  state.jobsDone = 2;
  state.discovered = new Set(['coral-gate', 'old-ferry', 'windmill']);
  if (n === '1') {
    const scooter = state.vehicles[0];
    p.vehicle = scooter; p.mode = 'scooter';
    p.x = 905; p.y = 2120; p.angle = -2.1; scooter.x = p.x; scooter.y = p.y; scooter.angle = p.angle; scooter.speed = 330;
    p.vx = Math.cos(p.angle) * 330; p.vy = Math.sin(p.angle) * 330;
    state.hour = 9.4;
    setActiveQuestSilent(state.quests[0]);
    toast('Coast road north — the Salt Lighthouse is waiting.', 99);
  } else if (n === '2') {
    p.x = 2118; p.y = 1972; p.angle = -0.9; p.mode = 'foot';
    state.hour = 12.6;
    state.jobsDone = 3;
    setActiveQuestSilent(state.quests[5]);
    const sable = state.npcs.find((npc) => npc.name === 'Sable');
    if (sable) { sable.x = 2058; sable.y = 2018; sable.tx = sable.x; sable.ty = sable.y; }
    toast('Brine Market at noon — escort Sable north to Kitehill.', 99);
  } else if (n === '3') {
    const boat = state.vehicles[5];
    p.vehicle = boat; p.mode = 'boat';
    p.x = 4390; p.y = 2010; p.angle = -2.15; boat.x = p.x; boat.y = p.y; boat.angle = p.angle; boat.speed = 290;
    p.vx = Math.cos(p.angle) * 290; p.vy = Math.sin(p.angle) * 290;
    state.hour = 18.1;
    state.jobsDone = 4;
    state.discovered.add('lantern-pier');
    setActiveQuestSilent(state.quests[3]);
    toast('Sunset crossing — medicine for Lantern Pier.', 99);
  } else if (n === '4') {
    const glider = state.vehicles[7];
    p.vehicle = glider; p.mode = 'glider';
    p.x = 3760; p.y = 700; p.angle = Math.PI + 0.28; p.altitude = 128;
    glider.x = p.x; glider.y = p.y; glider.angle = p.angle; glider.speed = 430;
    p.vx = Math.cos(p.angle) * 430; p.vy = Math.sin(p.angle) * 430;
    state.hour = 17.4;
    state.jobsDone = 5;
    state.discovered.add('observatory');
    state.discovered.add('lake-shrine');
    setActiveQuestSilent(state.quests[2]);
    toast('Gliding west from the Observatory toward Veil Falls.', 99);
  }
  cam.x = p.x + Math.cos(p.angle) * 170;
  cam.y = p.y + Math.sin(p.angle) * 120;
  cam.zoom = n === '4' ? 0.78 : 0.84;
  clampCamera();
}
function setActiveQuestSilent(quest) {
  if (state.activeQuest && state.activeQuest !== quest) state.activeQuest.state = 'offered';
  state.activeQuest = quest;
  quest.state = 'active';
}
if (shot) stageShot(shot);
else toast('Port Salina, morning. Job: Tideglass for the Keeper — ride the coast road north.', 7);

function update(dt) {
  state.time += dt;
  cam.time = state.time;
  state.hour = (state.hour + dt / 150) % 24;
  const hh = Math.floor(state.hour);
  const mm = Math.floor((state.hour - hh) * 60);
  state.clockLabel = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;

  input.poll(state.player, cam);
  if (shot) {
    // Hold the staged moment: instruments read live speed, the
    // world animates, but Wren stays in the composed frame.
    const p = state.player;
    p.speed = Math.hypot(p.vx, p.vy) || (p.mode === 'foot' ? 64 : 300);
    p.walkPhase += dt * 7;
  } else {
    updatePlayer(state.player, input, dt);
  }
  updateNpcs(state.npcs, dt, state.time);
  state.warning = updateWardens(state.wardens, state.player, dt);
  audio.setEngine(state.player.mode, state.player.speed);

  // Sable follows while escorted.
  const q = state.activeQuest;
  if (q && q.id === 'musician') {
    const sable = state.npcs.find((npc) => npc.name === 'Sable');
    if (sable) {
      const tx = state.player.x - Math.cos(state.player.angle) * 64;
      const ty = state.player.y - Math.sin(state.player.angle) * 64;
      sable.x = lerp(sable.x, tx, 1 - Math.exp(-2.2 * dt));
      sable.y = lerp(sable.y, ty, 1 - Math.exp(-2.2 * dt));
      sable.moving = state.player.speed > 30;
      sable.phase += dt * 8;
      sable.angle = state.player.angle;
    }
  }

  // Discovery: landmarks pay shells and scenic credit.
  for (const lm of LANDMARKS) {
    if (!state.discovered.has(lm.id) && dist(state.player.x, state.player.y, lm.x, lm.y) < 270) {
      state.discovered.add(lm.id);
      state.coins += 12;
      if (q) state.scenicDuring++;
      burst(lm.x, lm.y - 70, '#ffd166', 20);
      floater(lm.x, lm.y - 130, `★ ${lm.name} +12`);
      if (!shot) toast(`Discovered ${lm.name}. ${lm.lore}`, 5);
      audio.chime();
    }
  }

  // Toll causeway on the Brine-Lantern road.
  state.tollCooldown -= dt;
  if (dist(state.player.x, state.player.y, 3150, 1820) < 80 && state.tollCooldown <= 0) {
    state.tollCooldown = 25;
    if (state.coins >= 15) {
      state.coins -= 15;
      toast('Toll paid: 15 shells. The causeway is yours — or detour south next time for scenic shells.');
      audio.coin();
    } else {
      toast('The toll keeper waves you through on credit. Detour via Ember Flats to earn shells.');
    }
  }

  // Warden fine for sustained speeding.
  state.fineCooldown -= dt;
  if (state.warning > 0.92 && state.fineCooldown <= 0) {
    state.fineCooldown = 20;
    const fine = Math.min(20, state.coins);
    state.coins -= fine;
    toast(`Road warden fine: ${fine} shells. The Reach likes its couriers alive.`);
  }

  // Job progress in the world.
  if (q) {
    const d = dist(state.player.x, state.player.y, q.x, q.y);
    if (q.kind === 'collect') {
      CRYSTALS.forEach(([x, y], i) => {
        if (!state.crystalsTaken.has(i) && dist(state.player.x, state.player.y, x, y) < 70) {
          state.crystalsTaken.add(i);
          q.progress = Math.min(5, state.crystalsTaken.size);
          burst(x, y - 30, '#aef3ff', 16);
          floater(x, y - 70, `crystal ${q.progress}/5`, '#aef3ff');
          audio.coin();
          if (q.progress >= 5) completeQuest(q);
        }
      });
    } else if (q.kind === 'race') {
      const gate = RACE_GATES[state.raceNext];
      if (gate && dist(state.player.x, state.player.y, gate[0], gate[1]) < 95) {
        state.raceNext++;
        q.progress = state.raceNext;
        burst(gate[0], gate[1] - 30, '#ffd166', 18);
        toast(`Checkpoint ${state.raceNext}/5 — keep the line clean.`);
        audio.chime();
        if (state.raceNext >= RACE_GATES.length) completeQuest(q);
      }
    } else if (['deliver', 'escort'].includes(q.kind) && d < 150) {
      completeQuest(q);
    }
  }

  // Route + objective for HUD and world line.
  state.objective = q ? objectiveOf(q, q) : null;
  if (q && q.kind === 'race') {
    const gate = RACE_GATES[Math.min(state.raceNext, RACE_GATES.length - 1)];
    state.objective = { x: gate[0], y: gate[1], label: q.title };
  }
  state.route = state.objective
    ? routePath(state.player.x, state.player.y, state.objective.x, state.objective.y)
    : null;

  const { town, d: townD } = nearestTown();
  const lmNear = LANDMARKS.find((l) => dist(state.player.x, state.player.y, l.x, l.y) < 430);
  state.placeName = townD < 430 ? town.name : lmNear ? lmNear.name : regionName(state.player.x, state.player.y);

  // Context prompt.
  const p = state.player;
  if (p.vehicle) state.prompt = `E step off the ${p.vehicle.name} · Shift boost`;
  else {
    const v = nearestVehicle();
    if (v) state.prompt = `E ride the ${v.name} (${v.kind})`;
    else if (q && dist(p.x, p.y, q.x, q.y) < 240 && ['photo', 'fish', 'repair', 'rescue', 'festival'].includes(q.kind)) {
      state.prompt = `F — ${q.title}`;
    } else if (townD < 300) state.prompt = `E — ${town.name} job board`;
    else state.prompt = '';
  }

  // Particles and floaters.
  for (const pt of state.particles) {
    pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vy += 190 * dt; pt.life -= dt;
  }
  state.particles = state.particles.filter((pt) => pt.life > 0);
  for (const f of state.floaters) { f.y -= 34 * dt; f.life -= dt; }
  state.floaters = state.floaters.filter((f) => f.life > 0);
  for (const v of state.vehicles) {
    for (const w of v.wake) w.life -= dt;
    v.wake = v.wake.filter((w) => w.life > 0);
  }
  if (state.festivalLit && rand() < dt * 1.4) {
    burst(4200 + rand() * 320, 1560 + rand() * 160, ['#ef476f', '#ffd166', '#06d6a0', '#4aa3c7'][Math.floor(rand() * 4)], 26);
  }

  // Camera: look ahead along travel, lean out with speed.
  const lookX = p.x + p.vx * 0.42;
  const lookY = p.y + p.vy * 0.42;
  const follow = shot ? 0 : 1 - Math.exp(-3.4 * dt);
  cam.x = lerp(cam.x, lookX, follow);
  cam.y = lerp(cam.y, lookY, follow);
  const baseZoom = p.mode === 'glider' ? 0.72 : p.mode === 'boat' ? 0.78 : p.mode === 'scooter' ? 0.8 : 0.9;
  const targetZoom = clamp(baseZoom - p.speed / 5200 + input.zoomPulse, 0.62, 1.05);
  cam.zoom = lerp(cam.zoom, shot ? cam.zoom : targetZoom, 1 - Math.exp(-2 * dt));
  clampCamera();
}

function regionName(x, y) {
  const b = biomeAt(x, y);
  if (b === 'water') return 'The Salt Sea';
  if (b === 'desert') return 'Ember Flats';
  if (b === 'forest') return 'Bellwood Forest';
  if (b === 'snow' || b === 'rock') return 'The High Perch';
  if (b === 'beach') return 'The Salt Coast';
  return 'The Green Reach';
}

function duskFactor() {
  const h = state.hour;
  if (h > 17 && h < 19.6) return clamp((h - 17) / 2.2, 0, 1);
  if (h >= 19.6 || h < 5.6) return 1;
  if (h >= 5.6 && h < 7.4) return clamp((7.4 - h) / 1.8, 0, 1);
  return 0;
}

function draw() {
  const dusk = duskFactor();
  drawTerrain(ctx, cam, state.sheet);
  drawRoadsAndRoute(ctx, cam, state.route, state.objective, state.time);
  drawScatter(ctx, cam, state.scatter, state.time);
  drawBuildings(ctx, cam, state.buildings, dusk);
  drawLandmarks(ctx, cam, state.discovered, state.time, dusk);
  drawCollectibles(ctx, cam, state.crystalsTaken, state.activeQuest?.kind === 'race' ? state.raceNext : -1, state.time);
  drawVehicles(ctx, cam, state.vehicles, state.player, state.time);
  drawNpcs(ctx, cam, state.npcs, state.time);
  drawWardens(ctx, cam, state.wardens, state.time);
  drawPlayer(ctx, cam, state.player, state.time);
  drawNamePlates(ctx, cam, state.discovered);

  for (const pt of state.particles) {
    const sx = (pt.x - cam.x) * cam.zoom + view.w / 2;
    const sy = (pt.y - cam.y) * cam.zoom + view.h / 2;
    ctx.fillStyle = pt.color;
    ctx.globalAlpha = clamp(pt.life, 0, 1);
    ctx.beginPath(); ctx.arc(sx, sy, 3.6, 0, TAU); ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.font = 'bold 19px Georgia, serif';
  ctx.textAlign = 'center';
  for (const f of state.floaters) {
    const sx = (f.x - cam.x) * cam.zoom + view.w / 2;
    const sy = (f.y - cam.y) * cam.zoom + view.h / 2;
    ctx.fillStyle = 'rgba(20,34,44,0.75)';
    ctx.fillText(f.text, sx + 1.5, sy + 1.5);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, sx, sy);
  }
  ctx.textAlign = 'left';

  // Golden-hour wash and night fall; lamps and lanterns answer it.
  if (dusk > 0.02) {
    const grad = ctx.createLinearGradient(0, 0, 0, view.h);
    grad.addColorStop(0, `rgba(70,50,110,${0.34 * dusk})`);
    grad.addColorStop(0.55, `rgba(240,130,70,${0.16 * dusk})`);
    grad.addColorStop(1, `rgba(20,30,70,${0.30 * dusk})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, view.w, view.h);
  }
  const vig = ctx.createRadialGradient(view.w / 2, view.h / 2, view.h * 0.42, view.w / 2, view.h / 2, view.h * 0.95);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(10,24,32,0.26)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, view.w, view.h);

  drawHud(ctx, view, state);
}

let last = performance.now();
function frame(now) {
  const dt = clamp((now - last) / 1000, 0, 0.05);
  last = now;
  update(dt);
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// A tiny handle for play-testing and screenshot staging checks.
window.__saltfall = { state, cam, stageShot };
