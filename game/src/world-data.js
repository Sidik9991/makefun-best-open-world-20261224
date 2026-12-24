// Saltfall Reach, as data: towns, roads, landmarks, jobs, people.
// One hand-placed coast-and-mountain world, 4800 x 3400 units,
// crossed on foot, by scooter, by boat and by kite-glider.

export const WORLD = { w: 4800, h: 3400, seed: 20261224 };

export const TOWNS = [
  { id: 'salina', name: 'Port Salina', x: 1050, y: 2380, hue: '#e8b04b', roof: '#b5542d', pop: 14, blurb: 'salt docks & ferry bells' },
  { id: 'fisher', name: "Fisher's Rest", x: 820, y: 1180, hue: '#7fc7b8', roof: '#3f7d74', pop: 8, blurb: 'nets, gulls, smoked eel' },
  { id: 'brine', name: 'Brine Market', x: 2150, y: 1880, hue: '#e07a5f', roof: '#8c4a6b', pop: 18, blurb: 'the crossroads bazaar' },
  { id: 'kitehill', name: 'Kitehill', x: 1780, y: 760, hue: '#f2cc8f', roof: '#c1662e', pop: 10, blurb: 'gliders launch from the green' },
  { id: 'lantern', name: 'Lantern Cove', x: 3980, y: 1780, hue: '#ffd166', roof: '#7a4a8c', pop: 12, blurb: 'a pier of paper lanterns' },
  { id: 'ember', name: 'Ember Flats', x: 3650, y: 2780, hue: '#ef8354', roof: '#9c4a2f', pop: 9, blurb: 'salt crystals & dust races' },
  { id: 'perch', name: 'Observatory Perch', x: 4080, y: 700, hue: '#a8dadc', roof: '#355070', pop: 7, blurb: 'star charts above the lake' },
];

// Roads are polylines; the route finder walks this graph, and the
// toll gate on the Brine-Lantern road makes route choice matter.
export const ROADS = [
  { a: 'fisher', b: 'salina', pts: [[820, 1180], [760, 1560], [860, 1980], [1050, 2380]] },
  { a: 'salina', b: 'brine', pts: [[1050, 2380], [1450, 2240], [1800, 2080], [2150, 1880]] },
  { a: 'fisher', b: 'kitehill', pts: [[820, 1180], [1180, 980], [1500, 850], [1780, 760]] },
  { a: 'kitehill', b: 'brine', pts: [[1780, 760], [1960, 1180], [2050, 1550], [2150, 1880]] },
  { a: 'brine', b: 'lantern', pts: [[2150, 1880], [2650, 1760], [3150, 1820], [3600, 1740], [3980, 1780]], toll: [3150, 1820] },
  { a: 'brine', b: 'ember', pts: [[2150, 1880], [2600, 2260], [3120, 2540], [3650, 2780]] },
  { a: 'ember', b: 'lantern', pts: [[3650, 2780], [3900, 2350], [3980, 1780]] },
  { a: 'kitehill', b: 'perch', pts: [[1780, 760], [2400, 640], [3050, 560], [3600, 620], [4080, 700]] },
  { a: 'perch', b: 'lantern', pts: [[4080, 700], [4200, 1180], [3980, 1780]] },
  { a: 'salina', b: 'ember', pts: [[1050, 2380], [1700, 2620], [2500, 2820], [3200, 2860], [3650, 2780]] },
];

export const RIVER = [[3050, 560], [2720, 900], [2380, 1250], [1980, 1520], [1560, 1720], [1150, 1900], [760, 2050], [420, 2180]];
export const LAKE = { x: 3350, y: 1020, rx: 430, ry: 250 };

export const LANDMARKS = [
  { id: 'lighthouse', name: 'Salt Lighthouse', x: 640, y: 2020, kind: 'lighthouse', lore: 'Its lamp burns salt-white, visible from every road.' },
  { id: 'sunken-bell', name: 'Sunken Bell', x: 430, y: 1420, kind: 'bell', lore: 'A drowned chapel bell tolls under the swell.' },
  { id: 'windmill', name: 'Windmill of Bells', x: 1520, y: 1280, kind: 'windmill', lore: 'Each sail carries a bell in a different key.' },
  { id: 'kite-arch', name: 'Kite Arch', x: 1780, y: 470, kind: 'arch', lore: 'First flight of every Kitehill child ends here.' },
  { id: 'waterfall', name: 'Veil Falls', x: 2820, y: 760, kind: 'falls', lore: 'Mist rainbows hang over the river road.' },
  { id: 'stone-choir', name: 'Stone Choir', x: 2620, y: 1400, kind: 'stones', lore: 'Nine standing stones hum when the wind turns east.' },
  { id: 'lake-shrine', name: 'Mirror Shrine', x: 3350, y: 800, kind: 'shrine', lore: 'The lake keeps a second sky for the shrine.' },
  { id: 'observatory', name: 'Great Observatory', x: 4080, y: 540, kind: 'dome', lore: 'The dome tracks the Lantern Comet each winter.' },
  { id: 'lantern-pier', name: 'Lantern Pier', x: 4280, y: 1780, kind: 'pier', lore: 'A thousand paper lanterns, lit one wish at a time.' },
  { id: 'ember-obelisk', name: 'Ember Obelisk', x: 3900, y: 2520, kind: 'obelisk', lore: 'Warm to the touch, even at desert dawn.' },
  { id: 'coral-gate', name: 'Coral Gate', x: 980, y: 2980, kind: 'coral', lore: 'A reef arch stranded by a falling sea.' },
  { id: 'old-ferry', name: 'Old Ferry Crossing', x: 1400, y: 1800, kind: 'ferry', lore: 'The rope ferry still rings for passengers.' },
];

// Ten jobs across the Reach. Each names a giver town, a target in
// the world, a suggested way to travel, and what route choice pays.
export const QUESTS = [
  { id: 'tideglass', title: 'Tideglass for the Keeper', giver: 'salina', giverName: 'Mara the Chandler', x: 640, y: 2020, reward: 60, mode: 'scooter', kind: 'deliver', text: 'Carry the tideglass lens up the coast road to the Salt Lighthouse.' },
  { id: 'kite-pilot', title: 'The Stranded Kite Pilot', giver: 'kitehill', giverName: 'Old Fen', x: 1780, y: 470, reward: 55, mode: 'foot', kind: 'rescue', text: 'A glider pilot is tangled at Kite Arch. Climb up and cut her free.' },
  { id: 'falls-photo', title: 'Photograph Veil Falls', giver: 'brine', giverName: 'Ines the Painter', x: 2820, y: 760, reward: 70, mode: 'any', kind: 'photo', text: 'Stand in the mist ring at Veil Falls and press F for the perfect plate.' },
  { id: 'medicine', title: 'Medicine Across the Bay', giver: 'salina', giverName: 'Doctor Pell', x: 4280, y: 1780, reward: 120, mode: 'boat', kind: 'deliver', text: 'Sail the medicine chest to Lantern Pier before the lanterns light.' },
  { id: 'dust-race', title: 'Ember Dust Trial', giver: 'ember', giverName: 'Rook the Racer', x: 3900, y: 2520, reward: 90, mode: 'scooter', kind: 'race', text: 'Ride the checkpoint ring around the Ember Obelisk, fast and clean.' },
  { id: 'musician', title: 'Escort the Fiddler', giver: 'brine', giverName: 'Sable the Fiddler', x: 1780, y: 760, reward: 80, mode: 'foot', kind: 'escort', text: 'Walk Sable safely north to Kitehill; she plays while you travel.' },
  { id: 'crystals', title: 'Five Salt Crystals', giver: 'ember', giverName: 'Widow Ash', x: 3650, y: 2780, reward: 75, mode: 'any', kind: 'collect', text: 'Gather five glowing salt crystals scattered over the flats.' },
  { id: 'windmill-bells', title: 'Retune the Windmill', giver: 'fisher', giverName: 'Bram the Miller', x: 1520, y: 1280, reward: 65, mode: 'any', kind: 'repair', text: 'Climb the Windmill of Bells and retune its nine sail-bells.' },
  { id: 'lake-fish', title: 'Mirror Lake Supper', giver: 'perch', giverName: 'Astronomer Vale', x: 3350, y: 800, reward: 70, mode: 'foot', kind: 'fish', text: 'Catch three mirror trout at the shrine shore. Press F when the ring closes.' },
  { id: 'festival', title: 'Light the Lantern Pier', giver: 'lantern', giverName: 'Mayor Lume', x: 4280, y: 1780, reward: 150, mode: 'any', kind: 'festival', text: 'Light every lantern on the pier and start the winter festival.' },
];

export const VEHICLE_SPAWNS = [
  { kind: 'scooter', x: 1120, y: 2440, angle: -1.2, color: '#e4572e', name: 'Mara’s scooter' },
  { kind: 'scooter', x: 2220, y: 1940, angle: 0.4, color: '#2a9d8f', name: 'market scooter' },
  { kind: 'scooter', x: 3720, y: 2840, angle: -0.6, color: '#f4a261', name: 'dust scooter' },
  { kind: 'scooter', x: 1850, y: 820, angle: 1.1, color: '#e9c46a', name: 'hill scooter' },
  { kind: 'boat', x: 760, y: 2520, angle: -0.4, color: '#8c5a3c', name: 'ferry skiff' },
  { kind: 'boat', x: 4360, y: 1900, angle: 2.6, color: '#5b7a99', name: 'lantern boat' },
  { kind: 'glider', x: 1780, y: 640, angle: -1.57, color: '#ef476f', name: 'kite-glider' },
  { kind: 'glider', x: 4020, y: 620, angle: 2.8, color: '#06d6a0', name: 'perch glider' },
];

export const NPC_NAMES = ['Mara', 'Fen', 'Ines', 'Pell', 'Rook', 'Sable', 'Ash', 'Bram', 'Vale', 'Lume', 'Tova', 'Juno', 'Cas', 'Rhea', 'Odo', 'Mina'];
export const NPC_COLORS = ['#e07a5f', '#3d405b', '#81b29a', '#f2cc8f', '#bc6c25', '#606c38', '#9d4edd', '#277da1'];

export const CRYSTALS = [[3380, 2620], [3560, 2960], [3820, 2900], [3980, 2680], [3450, 2820], [3750, 2580]];
export const RACE_GATES = [[3750, 2620], [3900, 2400], [4050, 2520], [3980, 2700], [3800, 2780]];
