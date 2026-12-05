// config.js — every number that tunes ECHO CARTOGRAPHER lives here: the world,
// the ship, the ping, the resources, the relics and the mission clock.
// Nothing in this file touches the screen or the network.

export const GAME_NAME = 'ECHO CARTOGRAPHER';
export const GAME_NAME_CN = '回声测绘者';
export const WORLD_SEED = 7;

// Canvas the game draws into (screenshots are taken at this size).
export const VIEW_W = 1280;
export const VIEW_H = 800;

// The star system is a fixed-size world the camera pans across.
export const WORLD_W = 5200;
export const WORLD_H = 3600;

// Mission clock: the gate home stays open this long (seconds).
export const MISSION_SECONDS = 600;

// --- the ship ---
export const SHIP = {
  radius: 14,
  thrust: 260, // acceleration while a thrust key is held
  maxSpeed: 340,
  drag: 0.22, // gentle drift: space never quite stops you
  fuelMax: 100,
  fuelBurn: 7, // fuel per second of thrust
  hullMax: 100,
  turnRate: 0, // the skiff flies nose-first into its velocity
};

// --- the ping: the game's one verb. Space is dark; only an echo draws the chart. ---
export const PING = {
  radius: 620, // how far one ping reaches
  cost: 3, // fuel per ping
  cooldown: 1.1, // seconds between pings
  revealSeconds: 9, // a revealed world stays inked on the chart this long
  speed: 900, // the ring's expansion, world units per second
};

// --- gravity ---
export const GRAVITY = {
  starMass: 2200000, // the pull of Kestrel, the system's sun
  haloMass: 300000, // Halo the gas giant pulls too — skim it for fuel, mind the fall
  maxPull: 420,
};

// --- planets: name, colour, what a survey brings home, and what it is ---
// The order is the order the chart lists them; orbit radii keep them spread
// so a route is always a decision.
export const PLANETS = [
  { id: 'vessa', name: 'Vessa', cn: '苔原星', color: '#9fd8c9', radius: 46, orbit: 820, angle: 0.6, speed: 0.021, resource: 'ice', yield: 24, style: 'ice', blurb: '冰封苔原，钻取淡水冰' },
  { id: 'brume', name: 'Brume', cn: '雾霭星', color: '#c9a7e8', radius: 40, orbit: 1080, angle: 2.4, speed: 0.017, resource: 'gas', yield: 22, style: 'mist', blurb: '紫雾深处藏着轻气体' },
  { id: 'cinder', name: 'Cinder', cn: '余烬星', color: '#e8704a', radius: 52, orbit: 1420, angle: 4.1, speed: 0.014, resource: 'metal', yield: 26, style: 'lava', blurb: '冷却熔岩下的富金属矿脉' },
  { id: 'tumble', name: 'Tumble', cn: '碎石星', color: '#b8a88a', radius: 36, orbit: 1760, angle: 1.2, speed: 0.012, resource: 'metal', yield: 18, style: 'rock', blurb: '碎裂小行星，裸露的矿石' },
  { id: 'halo', name: 'Halo', cn: '光环巨行星', color: '#e8c96a', radius: 96, orbit: 2150, angle: 5.3, speed: 0.009, resource: 'gas', yield: 30, style: 'giant', blurb: '气态巨行星：贴近大气层可补充燃料', gasGiant: true },
  { id: 'mire', name: 'Mire', cn: '沼泽星', color: '#7ec850', radius: 44, orbit: 2580, angle: 3.3, speed: 0.0075, resource: 'bio', yield: 20, style: 'swamp', blurb: '发光沼泽里的生物样本' },
  { id: 'quiet', name: 'The Quiet', cn: '寂静星', color: '#8fb8e8', radius: 58, orbit: 2980, angle: 0.2, speed: 0.006, resource: 'relic', yield: 1, style: 'relic', blurb: '古代遗物：先行者的星图碎片', relic: true },
];

// --- resources: what the hold carries home ---
export const RESOURCES = {
  ice: { name: 'ICE', cn: '冰水', color: '#9fd8ff', value: 4 },
  gas: { name: 'GAS', cn: '气体', color: '#c9a7e8', value: 5 },
  metal: { name: 'METAL', cn: '金属', color: '#e8a06a', value: 6 },
  bio: { name: 'BIO', cn: '生物样本', color: '#7ec850', value: 8 },
  relic: { name: 'RELIC', cn: '古代遗物', color: '#ffd76a', value: 40 },
};

// --- the derelict: one free find, drifting between the inner worlds ---
export const DERELICT = {
  name: 'SS Meridian', cn: '失联货船 麦瑞迪安号', x: -1150, y: 640, radius: 30, fuelGift: 35,
};

// --- the sites: three more finds that are not worlds. Each pays differently,
// and each asks something different of the pilot. ---
// The comet never sits still: it rides a long ellipse across the whole Reach,
// so surveying it is an interception, not a visit. Its ice is the purest in
// the hold, and it is slowest — most catchable — far from the sun.
export const COMET = {
  name: 'Pale Wanderer', cn: '苍尾彗星', radius: 20,
  orbitRx: 2050, orbitRy: 1080, phase: 2.25, speed: 0.055,
  iceYield: 18, bonus: 150,
};

// The dead station beyond the belt still has a working transponder: wake it
// and it broadcasts one long echo that inks every world onto the chart.
export const STATION = {
  name: 'Hush Station', cn: '寂声空间站', x: 1560, y: -1420, radius: 46,
  metalYield: 15, revealSeconds: 14,
};

// The Listening Stones: a ring of precursor monoliths in the outer dark.
// Their repair swarm still sleeps in the stone — survey them and it wakes.
export const RUINS = {
  name: 'The Listening Stones', cn: '听石遗迹', x: -1980, y: -860, radius: 42,
  hullGift: 30, bonus: 150,
};

// --- home: Kestrel Gate, the station you leave from and must come back to ---
export const GATE = { name: 'Kestrel Gate', cn: '星门', orbit: 520, angle: 3.9, speed: 0.03, radius: 34 };

// --- the asteroid belt: the hazard between the inner and outer worlds ---
export const BELT = { inner: 1560, outer: 1960, count: 46 };

// --- solar flares: the storm that answers every minute or so ---
export const FLARE = { every: 78, warn: 6, length: 10, pingPenalty: 0.5 };

// --- upgrades, bought at the Gate with what the hold carries ---
export const UPGRADES = [
  { id: 'tank', name: '大油箱', cn: '大油箱', cost: { ice: 30 }, desc: '燃料上限 +50', apply: (s) => { s.ship.fuelMax += 50; } },
  { id: 'sonar', name: '强力声呐', cn: '强力声呐', cost: { metal: 20 }, desc: '声呐范围 +40%', apply: (s) => { s.ship.pingRadiusMul *= 1.4; } },
  { id: 'engine', name: '离子引擎', cn: '离子引擎', cost: { gas: 25 }, desc: '推力 +35%', apply: (s) => { s.ship.thrustMul *= 1.35; } },
];

// --- scoring ---
export const SCORE = {
  perDiscovery: 100,
  returnBonus: 250,
  relicBonus: 150,
};

// --- colours for the interface ---
export const UI = {
  ink: '#e8dcc0', // parchment ink for the chart's text
  dim: '#8a94a8',
  cyan: '#7df9ff', // the ping
  amber: '#ffb347', // fuel
  red: '#ff6b5e', // hull / danger
  panel: 'rgba(8, 14, 28, 0.82)',
  panelEdge: 'rgba(232, 220, 192, 0.28)',
};
