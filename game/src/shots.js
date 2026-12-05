// shots.js — frozen screenshot scenes. The game reads ?shot=<name>&seed=<n>
// and stages one deterministic moment, so the screenshots the entry hands in
// are real renders of its own code, restaged byte for byte by anyone.
//   start   — the title screen, rules and controls on it, a comet crossing
//   play    — mid-flight: a ping ring crossing two worlds, the comet lit,
//             the ion wake streaming behind the skiff
//   survey  — waking Hush Station: the broadcast banner, the log, and a
//             minimap with the whole chart lit by the station's echo
//   end     — mission complete: all seven worlds charted, back at the Gate

import { PING, WORLD_SEED } from './config.js';
import { buildWorld } from './world.js';
import { createShip } from './ship.js';
import { createScan } from './scan.js';
import { createLog, logLine } from './log.js';
import { createCamera } from './render.js';

export function shotFromURL() {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  if (!shot) return null;
  const seed = Number(params.get('seed') || WORLD_SEED);
  return { shot, seed };
}

// Stage one scene on a fresh state object. Returns null for an unknown shot.
export function stageShot(shot, seed) {
  const world = buildWorld(seed);
  const ship = createShip();
  const scan = createScan();
  const log = createLog();
  const camera = createCamera();
  const base = {
    screen: 'title',
    world, ship, scan, log,
    camera,
    hold: {},
    score: 0,
    discovered: 0,
    found: 0,
    timeLeft: 600,
    elapsed: 0,
    now: 0,
    banner: null,
    flare: { phase: 'none', until: 0 },
    upgrades: [],
    upgradesOwned: new Set(),
    surveyTarget: null,
    best: null,
    endReason: '',
  };
  if (shot === 'start') {
    // The title over a live Reach: a ping has just gone out, so the judge
    // sees worlds on the chart behind the rules. Camera pulled back to hold
    // the sun, the Gate and Vessa in one frame.
    const wave = { x: ship.x, y: ship.y, r: 420, maxR: PING.radius, speed: PING.speed, hit: new Set() };
    scan.waves.push(wave);
    for (const p of world.planets.slice(0, 3)) {
      p.revealedUntil = 9;
      p.echoFlash = 0.7;
    }
    // The comet crosses the top of the frame, tail streaming, so the title
    // already promises the strangest thing in the Reach.
    world.comet.x = -560;
    world.comet.y = -330;
    world.comet.vx = 130;
    world.comet.vy = 55;
    world.comet.revealedUntil = 9;
    camera.x = 0;
    camera.y = 0;
    camera.zoom = 0.8;
    base.elapsed = 0.2;
    return base;
  }
  if (shot === 'play') {
    base.screen = 'playing';
    base.now = 154;
    base.elapsed = 154;
    base.timeLeft = 600 - 154;
    // The skiff is burning toward Vessa, mid-ping. Camera pulled back so the
    // sun, the Gate and two worlds share the frame with the ship.
    ship.x = 200;
    ship.y = 300;
    ship.vx = 210;
    ship.vy = -90;
    ship.angle = Math.atan2(ship.vy, ship.vx);
    ship.fuel = 68;
    ship.hull = 92;
    ship.thrusting = true;
    // The ion wake behind the skiff, laid along the line it just flew.
    const ux = 210 / Math.hypot(210, -90);
    const uy = -90 / Math.hypot(210, -90);
    for (let i = 15; i >= 0; i--) {
      ship.trail.push({ x: ship.x - ux * i * 13, y: ship.y - uy * i * 13 + Math.sin(i * 0.7) * 2 });
    }
    const wave = { x: ship.x, y: ship.y, r: 520, maxR: PING.radius, speed: PING.speed, hit: new Set() };
    scan.waves.push(wave);
    // Two worlds already surveyed, two more lit by this ping.
    world.planets[0].surveyed = true;
    world.planets[0].revealedUntil = Infinity;
    world.planets[1].surveyed = true;
    world.planets[1].revealedUntil = Infinity;
    world.planets[2].revealedUntil = 163;
    world.planets[2].echoFlash = 0.9;
    world.planets[3].revealedUntil = 163;
    world.planets[3].echoFlash = 0.6;
    world.derelict.revealedUntil = 163;
    // The comet, caught by the same ping in the top of the frame, tail
    // streaming away from its line of flight.
    world.comet.x = 520;
    world.comet.y = -330;
    world.comet.vx = -105;
    world.comet.vy = 62;
    world.comet.revealedUntil = 163;
    world.comet.echoFlash = 0.85;
    base.hold = { ice: 24, gas: 22 };
    base.score = 486;
    base.discovered = 2;
    logLine(log, '勘测 苔原星：冰水 ×24', 'find');
    logLine(log, '勘测 雾霭星：气体 ×22', 'find');
    logLine(log, '声呐回波：前方三处天体', 'info');
    logLine(log, '回波里有一道尾巴 — 彗星正穿过星域', 'info');
    camera.x = 60;
    camera.y = 250;
    camera.zoom = 0.58;
    return base;
  }
  if (shot === 'survey') {
    base.screen = 'playing';
    base.now = 238;
    base.elapsed = 238;
    base.timeLeft = 600 - 238;
    // Parked slow beside Hush Station in the moment its transponder wakes:
    // the banner tells it, the log records it, and the broadcast has just
    // inked every world onto the minimap at once.
    const station = world.station;
    ship.x = station.x + station.radius + 34;
    ship.y = station.y - 14;
    ship.vx = 9;
    ship.vy = 3;
    ship.angle = Math.PI;
    ship.fuel = 47;
    ship.hull = 88;
    station.surveyed = true;
    station.revealedUntil = Infinity;
    // Three worlds surveyed earlier; the broadcast lights the rest.
    for (let i = 0; i < 3; i++) {
      world.planets[i].surveyed = true;
      world.planets[i].revealedUntil = Infinity;
    }
    for (let i = 3; i < 7; i++) world.planets[i].revealedUntil = 252;
    // Halo hangs just off this frame's corner; leave it dark here so the
    // giant does not crowd the HUD — the minimap still tells the story.
    world.planets[4].revealedUntil = -1;
    world.derelict.revealedUntil = 252;
    world.ruins.revealedUntil = 252;
    base.hold = { ice: 24, gas: 22, metal: 41 };
    base.score = 932;
    base.discovered = 3;
    base.found = 1;
    base.banner = {
      text: '发现：Hush Station · 寂声空间站',
      sub: '金属 ×15 已入舱 · +190 分',
      until: 241.5,
    };
    base.surveyTarget = null; // the probe has landed; the banner tells the story
    logLine(log, '勘测 苔原星：冰水 ×24', 'find');
    logLine(log, '勘测 雾霭星：气体 ×22', 'find');
    logLine(log, '勘测 余烬星：金属 ×26', 'find');
    logLine(log, '勘测 寂声空间站：金属 ×15', 'find');
    logLine(log, '应答器苏醒：全星域回波广播 — 星图全亮', 'good');
    camera.x = ship.x - 60;
    camera.y = ship.y;
    return base;
  }
  if (shot === 'end') {
    base.screen = 'complete';
    base.now = 512;
    base.elapsed = 512;
    base.timeLeft = 88;
    for (const p of world.planets) {
      p.surveyed = true;
      p.revealedUntil = Infinity;
    }
    world.derelict.surveyed = true;
    world.derelict.revealedUntil = Infinity;
    for (const site of world.sites) {
      site.surveyed = true;
      site.revealedUntil = Infinity;
    }
    base.found = 4;
    ship.x = world.gate.x + 60;
    ship.y = world.gate.y + 40;
    ship.vx = 0;
    ship.vy = 0;
    ship.angle = Math.PI * 0.75;
    ship.fuel = 31;
    ship.hull = 84;
    base.hold = { ice: 24, gas: 52, metal: 44, bio: 20, relic: 1 };
    base.score = 1482;
    base.discovered = 7;
    logLine(log, '勘测 寂静星：古代遗物 ×1 —— 声呐范围提升', 'find');
    logLine(log, '勘测 沼泽星：生物样本 ×20', 'find');
    logLine(log, '返回星门：任务完成', 'good');
    camera.x = ship.x;
    camera.y = ship.y;
    return base;
  }
  return null;
}
