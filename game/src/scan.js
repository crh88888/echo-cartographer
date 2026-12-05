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
  const bodies = [...world.planets, world.derelict, ...world.sites];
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
  for (const body of [...world.planets, world.derelict, ...world.sites]) {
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
// Returns a result the log and the banner can quote, or null. A result may
// carry a `note` (words for the banner when nothing went into the hold) and
// `events` (extra log lines the find sets off).
export function survey(state, target) {
  const body = target.body;
  if (body.surveyed) return null;
  body.surveyed = true;
  body.revealedUntil = Infinity;
  let gained = null;
  let note = null;
  const events = [];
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
  } else if (body.kind === 'comet') {
    // The interception: comet ice, the purest water in the Reach.
    state.hold.ice = (state.hold.ice || 0) + body.iceYield;
    gained = { key: 'ice', amount: body.iceYield, name: '彗星冰晶' };
    score += body.iceYield * RESOURCES.ice.value + body.bonus;
    events.push({ text: '拦截成功：探针咬住了彗星的尾巴', kind: 'info' });
  } else if (body.kind === 'station') {
    // Wake the transponder: one long broadcast echo inks the whole chart.
    state.hold.metal = (state.hold.metal || 0) + body.metalYield;
    gained = { key: 'metal', amount: body.metalYield, name: RESOURCES.metal.cn };
    score += body.metalYield * RESOURCES.metal.value;
    for (const p of state.world.planets) {
      p.revealedUntil = Math.max(p.revealedUntil, state.now + body.revealSeconds);
    }
    state.world.derelict.revealedUntil = Math.max(state.world.derelict.revealedUntil, state.now + body.revealSeconds);
    events.push({ text: '应答器苏醒：全星域回波广播 — 星图全亮', kind: 'good' });
  } else if (body.kind === 'ruins') {
    // The stones keep a repair swarm. It does not fill the hold; it mends.
    state.ship.hull = Math.min(100, state.ship.hull + body.hullGift);
    score += body.bonus;
    note = `纳米修复群苏醒：船体 +${body.hullGift}`;
    events.push({ text: '听石遗迹：先行者的修复群醒了', kind: 'good' });
  } else {
    // The derelict: fuel from its tanks, and a story for the log.
    state.ship.fuel = Math.min(state.ship.fuelMax, state.ship.fuel + 35);
    gained = { key: 'fuel', amount: 35, name: '燃料' };
  }
  state.score += score;
  // Only worlds count toward the seven: the rest are finds, counted apart.
  if (body.resource) state.discovered += 1;
  else state.found = (state.found || 0) + 1;
  return { body, gained, score, note, events };
}
