// Jobs and routes: ten tasks pinned to real places, a road-graph
// route finder for the gold line, and bonuses that reward the
// scenic way over the merely shortest way.

import { TOWNS, ROADS, QUESTS, LANDMARKS } from './world-data.js';
import { dist } from './rng.js';

export function townById(id) {
  return TOWNS.find((t) => t.id === id);
}

export function freshQuestState() {
  return QUESTS.map((q) => ({ ...q, state: 'offered', progress: 0, startedAt: 0, scenic: 0 }));
}

// Dijkstra over the town graph; the drawn route runs player ->
// nearest towns -> objective, hugging real roads where they exist.
export function routePath(px, py, tx, ty) {
  const nodes = TOWNS.map((t) => ({ id: t.id, x: t.x, y: t.y }));
  const start = nearestNode(px, py, nodes);
  const goal = nearestNode(tx, ty, nodes);
  if (!start || !goal || dist(px, py, tx, ty) < 620) return [[px, py], [tx, ty]];
  const prev = new Map();
  const cost = new Map(nodes.map((n) => [n.id, Infinity]));
  const done = new Set();
  cost.set(start.id, dist(px, py, start.x, start.y));
  while (done.size < nodes.length) {
    let cur = null;
    let best = Infinity;
    for (const n of nodes) {
      if (!done.has(n.id) && cost.get(n.id) < best) { best = cost.get(n.id); cur = n; }
    }
    if (!cur) break;
    done.add(cur.id);
    if (cur.id === goal.id) break;
    for (const road of ROADS) {
      const otherId = road.a === cur.id ? road.b : road.b === cur.id ? road.a : null;
      if (!otherId) continue;
      const other = nodes.find((n) => n.id === otherId);
      const w = polylineLength(road.pts);
      if (cost.get(cur.id) + w < cost.get(otherId)) {
        cost.set(otherId, cost.get(cur.id) + w);
        prev.set(otherId, { from: cur.id, road });
      }
    }
  }
  const legs = [];
  let at = goal.id;
  while (at !== start.id && prev.has(at)) {
    const step = prev.get(at);
    const pts = step.road.a === step.from ? step.road.pts : [...step.road.pts].reverse();
    legs.unshift(pts);
    at = step.from;
  }
  const path = [[px, py]];
  for (const pts of legs) for (const p of pts) path.push(p);
  path.push([tx, ty]);
  return path;
}

function nearestNode(x, y, nodes) {
  let best = null;
  let bd = Infinity;
  for (const n of nodes) {
    const d = dist(x, y, n.x, n.y);
    if (d < bd) { bd = d; best = n; }
  }
  return bd < 1500 ? best : null;
}

export function polylineLength(pts) {
  let total = 0;
  for (let i = 0; i < pts.length - 1; i++) total += dist(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]);
  return total;
}

// The toll gate on the Brine-Lantern road: pay 15 shells for the
// fast causeway, or swing south through Ember Flats and earn the
// scenic bonus. Both are honoured; the game pays for noticing.
export function routeHint(quest) {
  if (!quest) return '';
  if (quest.id === 'medicine') return 'Boat beats road: sail the bay, or pay the 15-shell toll causeway.';
  if (quest.mode === 'boat') return 'A boat is waiting at the dock. Water is the short way.';
  if (quest.mode === 'scooter') return 'Roads are fast, shortcuts are muddy. Landmarks on the way pay scenic shells.';
  if (quest.mode === 'foot') return 'On foot you can cut through forest and ford the shallows.';
  return 'Any way there counts. Discovering landmarks en route adds a scenic bonus.';
}

export function scenicBonus(quest, discoveredDuring) {
  return Math.min(40, discoveredDuring * 12);
}

export function objectiveOf(quest, state) {
  if (!quest) return null;
  if (quest.kind === 'collect') return { x: quest.x, y: quest.y, label: `Salt crystals ${state.progress}/5` };
  if (quest.kind === 'race') return { x: quest.x, y: quest.y, label: `Checkpoint ring ${state.progress}/5` };
  if (quest.kind === 'fish') return { x: quest.x, y: quest.y, label: `Mirror trout ${state.progress}/3` };
  return { x: quest.x, y: quest.y, label: quest.title };
}

export function landmarkNear(x, y, radius) {
  return LANDMARKS.find((l) => dist(x, y, l.x, l.y) < radius) || null;
}
