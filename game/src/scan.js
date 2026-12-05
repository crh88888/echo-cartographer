// scan.js — the ping and the survey: the two verbs of the game.
// A ping is an expanding ring that inks every world it passes onto the chart
// for a while. A survey, pressed close and slow beside a world, brings home
// its resource and writes the find into the log.

import { PING, RESOURCES, SCORE } from './config.js';
import { dist, isCharted } from './world.js';

export function createScan() {
  return { waves: [], lastPingAt: -99 };
}

// Fire a ping if the cooldown has cleared and there is fuel to spend.
// Returns the wave, or null when the ping cannot fire.
export function firePing(scan, ship, now, radiusMul, flareActive) {
  if (ship.pingCooldown > 0) return null;
  if (ship.fuel < PING.cost) return null;
  ship.fuel -= PING.cost;
  ship.pingCooldown = PING.cooldown;
  const radius = PING.radius * radiusMul * (flareActive ? (1 - 0.5) : 1);
  const wave = { x: ship.x, y: ship.y, r: 0, maxR: radius, speed: PING.speed, hit: new Set() };
  scan.waves.push(wave);
  scan.lastPingAt = now;
  return wave;
}

// Grow the waves; every body a wave passes gets inked on the chart.
export function updateScan(scan, world, now, dt) {
  const revealUntil = now + PING.revealSeconds;
  for (const wave of scan.waves) wave.r += wave.speed * dt;
  const bodies = [...world.planets, world.derelict];
  for (const wave of scan.waves) {
    for (const body of bodies) {
      if (wave.hit.has(body)) continue;
      if (dist(wave.x, wave.y, body.x, body.y) <= wave.r + body.radius) {
        wave.hit.add(body);
        body.revealedUntil = Math.max(body.revealedUntil, revealUntil);
        body.echoFlash = 1;
      }
    }
  }
  scan.waves = scan.waves.filter((w) => w.r < w.maxR + 40);
}

// What the ship can survey right now: the nearest charted body within reach,
// approached slowly enough to land the probe. Null when nothing qualifies.
export function surveyTarget(ship, world, now) {
  let best = null;
  let bestD = Infinity;
  for (const body of [...world.planets, world.derelict]) {
    if (body.surveyed) continue;
    if (!isCharted(body, now)) continue;
    const d = dist(ship.x, ship.y, body.x, body.y) - body.radius;
    if (d < 46 && d < bestD) {
      best = body;
      bestD = d;
    }
  }
  if (!best) return null;
  const speed = Math.hypot(ship.vx, ship.vy);
  return { body: best, slowEnough: speed < 85, speed };
}

// Survey the target: take its resource, mark it charted for good, score it.
// Returns a result the log and the banner can quote, or null.
export function survey(state, target) {
  const body = target.body;
  if (body.surveyed) return null;
  body.surveyed = true;
  body.revealedUntil = Infinity;
  let gained = null;
  let score = SCORE.perDiscovery;
  if (body.resource) {
    const res = RESOURCES[body.resource];
    state.hold[body.resource] = (state.hold[body.resource] || 0) + body.yield;
    gained = { key: body.resource, amount: body.yield, name: res.cn };
    score += body.yield * res.value;
    if (body.relic) {
      score += SCORE.relicBonus;
      state.ship.pingRadiusMul *= 1.5; // the relic is a better ear: the chart hears further
    }
  } else {
    // The derelict: fuel from its tanks, and a story for the log.
    state.ship.fuel = Math.min(state.ship.fuelMax, state.ship.fuel + 35);
    gained = { key: 'fuel', amount: 35, name: '燃料' };
  }
  state.score += score;
  // Only worlds count toward the seven: the derelict is a find, not a planet.
  if (body.resource) state.discovered += 1;
  return { body, gained, score };
}
