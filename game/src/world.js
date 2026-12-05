// world.js — builds the Kestrel Reach from a seed and keeps it moving:
// the sun at the centre, seven worlds on their orbits, the Gate station,
// the drifting derelict, the asteroid belt between the inner and outer
// worlds, and three sites that are not worlds at all: a comet on a long
// ellipse, a dead station beyond the belt, and a ring of precursor stones.

import { BELT, COMET, DERELICT, GATE, PLANETS, RUINS, STATION, WORLD_H, WORLD_W } from './config.js';
import { hashSeed, mulberry32, range } from './random.js';

export const STAR = { x: 0, y: 0, radius: 150, name: 'Kestrel', cn: '恒星 凯斯特尔' };

// Build the whole system. Same seed, same system, every time.
export function buildWorld(seed) {
  const rng = mulberry32(seed);
  const planets = PLANETS.map((def) => ({
    ...def,
    angle: def.angle,
    x: Math.cos(def.angle) * def.orbit,
    y: Math.sin(def.angle) * def.orbit,
    surveyed: false,
    revealedUntil: -1, // mission time until which the chart still shows it
    echoFlash: 0, // briefly bright right after a ping passes over it
    speckleSeed: hashSeed(def.id),
  }));
  const gate = {
    ...GATE,
    x: Math.cos(GATE.angle) * GATE.orbit,
    y: Math.sin(GATE.angle) * GATE.orbit,
  };
  const derelict = {
    ...DERELICT,
    kind: 'derelict',
    angle: rng() * Math.PI * 2,
    spin: range(rng, -0.2, 0.2),
    surveyed: false,
    revealedUntil: -1,
    echoFlash: 0,
  };
  // The three sites. Fixed places and a fixed ellipse: no dice are spent
  // here, so the worlds, the rocks and the sky keep the layout they had.
  const comet = {
    ...COMET,
    id: 'comet',
    kind: 'comet',
    x: 0, y: 0, vx: 0, vy: 0,
    surveyed: false,
    revealedUntil: -1,
    echoFlash: 0,
  };
  placeComet(comet, 0);
  const station = {
    ...STATION,
    id: 'station',
    kind: 'station',
    angle: 0,
    surveyed: false,
    revealedUntil: -1,
    echoFlash: 0,
  };
  const ruins = {
    ...RUINS,
    id: 'ruins',
    kind: 'ruins',
    surveyed: false,
    revealedUntil: -1,
    echoFlash: 0,
  };
  const sites = [comet, station, ruins];
  const rocks = [];
  for (let i = 0; i < BELT.count; i++) {
    const a = rng() * Math.PI * 2;
    const r = range(rng, BELT.inner, BELT.outer);
    rocks.push({
      x: Math.cos(a) * r,
      y: Math.sin(a) * r,
      radius: range(rng, 8, 22),
      angle: rng() * Math.PI * 2,
      spin: range(rng, -0.6, 0.6),
      orbitSpeed: range(rng, 0.004, 0.009) * (rng() < 0.5 ? 1 : -1),
      orbit: r,
      orbitAngle: a,
    });
  }
  // Four layers of background stars, drawn with parallax by the renderer:
  // three star layers, tinted like real starlight, and a fourth of fine
  // dust that barely moves at all, so the dark itself has depth.
  const starfield = [];
  const TINTS = ['#dfe8ff', '#ffe9c9', '#c9d8ff', '#ffffff', '#ffd9d0'];
  for (let layer = 0; layer < 4; layer++) {
    const stars = [];
    const count = [90, 60, 34, 150][layer];
    for (let i = 0; i < count; i++) {
      stars.push({
        x: rng() * WORLD_W - WORLD_W / 2,
        y: rng() * WORLD_H - WORLD_H / 2,
        size: layer === 3 ? range(rng, 0.5, 1.0) : range(rng, 0.6, 1.8 + layer * 0.5),
        twinkle: range(rng, 0, Math.PI * 2),
        tint: TINTS[Math.floor(rng() * TINTS.length)],
        bright: layer < 3 && rng() < 0.06, // a few stars earn a sparkle cross
      });
    }
    starfield.push(stars);
  }
  const nebulae = [];
  for (let i = 0; i < 10; i++) {
    nebulae.push({
      x: range(rng, -WORLD_W / 2, WORLD_W / 2),
      y: range(rng, -WORLD_H / 2, WORLD_H / 2),
      radius: range(rng, 260, 560),
      hue: [214, 262, 188, 16, 320, 280, 200][i % 7],
      sat: range(rng, 45, 70),
      core: range(rng, 0.25, 0.5), // how much of the cloud is its bright heart
      drift: range(rng, 0, Math.PI * 2),
    });
  }
  return { seed, planets, gate, derelict, comet, station, ruins, sites, rocks, starfield, nebulae, time: 0 };
}

// Put the comet on its ellipse at mission time t, with the velocity the
// renderer needs to stream its tail behind it. The ellipse is fixed, so the
// comet's whole visit is written down before the mission starts.
export function placeComet(comet, t) {
  const a = comet.phase + t * comet.speed;
  comet.x = Math.cos(a) * comet.orbitRx;
  comet.y = Math.sin(a) * comet.orbitRy;
  comet.vx = -Math.sin(a) * comet.orbitRx * comet.speed;
  comet.vy = Math.cos(a) * comet.orbitRy * comet.speed;
}

// Advance the orbits and the rocks by dt seconds.
export function updateWorld(world, dt) {
  world.time += dt;
  for (const p of world.planets) {
    p.angle += p.speed * dt;
    p.x = Math.cos(p.angle) * p.orbit;
    p.y = Math.sin(p.angle) * p.orbit;
    if (p.echoFlash > 0) p.echoFlash = Math.max(0, p.echoFlash - dt * 2.2);
  }
  world.gate.angle += world.gate.speed * dt;
  world.gate.x = Math.cos(world.gate.angle) * world.gate.orbit;
  world.gate.y = Math.sin(world.gate.angle) * world.gate.orbit;
  world.derelict.angle += world.derelict.spin * dt;
  if (world.derelict.echoFlash > 0) world.derelict.echoFlash = Math.max(0, world.derelict.echoFlash - dt * 2.2);
  // The comet rides its ellipse; the station turns slowly on its ring.
  placeComet(world.comet, world.time);
  world.station.angle += dt * 0.12;
  for (const site of world.sites) {
    if (site.echoFlash > 0) site.echoFlash = Math.max(0, site.echoFlash - dt * 2.2);
  }
  for (const rock of world.rocks) {
    rock.orbitAngle += rock.orbitSpeed * dt;
    rock.x = Math.cos(rock.orbitAngle) * rock.orbit;
    rock.y = Math.sin(rock.orbitAngle) * rock.orbit;
    rock.angle += rock.spin * dt;
  }
}

// A body counts as on the chart while a ping's ink is still fresh.
export function isCharted(body, now) {
  return body.surveyed || now < body.revealedUntil;
}

// Distance between two points in world space.
export function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}
