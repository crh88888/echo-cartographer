// ship.js — the survey skiff: Newtonian thrust and drift, gravity from the sun
// and the gas giant, fuel, hull, and the upgrades bought at the Gate.
// The ship never snaps to a direction: it flies nose-first into its velocity,
// so thrust and drift stay visible.

import { GRAVITY, SHIP } from './config.js';
import { STAR, dist } from './world.js';

export function createShip() {
  return {
    x: 620, y: 180, // launched just clear of the Gate
    vx: 0, vy: 0,
    angle: -0.5, // nose direction, eased toward velocity
    thrusting: false,
    fuel: SHIP.fuelMax,
    fuelMax: SHIP.fuelMax,
    hull: SHIP.hullMax,
    pingRadiusMul: 1,
    thrustMul: 1,
    pingCooldown: 0,
    docked: false, // within the Gate's arms
    skimming: false, // inside Halo's atmosphere, drinking fuel
    trail: [], // recent positions, newest first: the ion wake the eye follows
  };
}

// One physics step. `keys` holds the thrust directions; `world` supplies gravity.
export function updateShip(ship, keys, world, dt) {
  const ax = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  const ay = (keys.down ? 1 : 0) - (keys.up ? 1 : 0);
  ship.thrusting = false;
  if ((ax !== 0 || ay !== 0) && ship.fuel > 0) {
    const len = Math.hypot(ax, ay);
    const thrust = SHIP.thrust * ship.thrustMul;
    ship.vx += (ax / len) * thrust * dt;
    ship.vy += (ay / len) * thrust * dt;
    ship.fuel = Math.max(0, ship.fuel - SHIP.fuelBurn * dt);
    ship.thrusting = true;
  }
  // Gravity: the sun pulls, and Halo pulls too.
  pullToward(ship, STAR.x, STAR.y, GRAVITY.starMass, dt);
  const halo = world.planets.find((p) => p.gasGiant);
  if (halo) pullToward(ship, halo.x, halo.y, GRAVITY.haloMass, dt);

  // Drift: space never quite stops you.
  const drag = Math.exp(-SHIP.drag * dt);
  ship.vx *= drag;
  ship.vy *= drag;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  // The ion wake: a short ribbon of where the skiff has just been, laid
  // down every step and capped, so the renderer can draw the flight itself.
  ship.trail.unshift({ x: ship.x, y: ship.y });
  if (ship.trail.length > 26) ship.trail.length = 26;

  // The Reach has an edge: the chart ends, and so does the flight.
  const halfW = 2600;
  const halfH = 1800;
  if (ship.x < -halfW) { ship.x = -halfW; ship.vx = Math.abs(ship.vx) * 0.4; }
  if (ship.x > halfW) { ship.x = halfW; ship.vx = -Math.abs(ship.vx) * 0.4; }
  if (ship.y < -halfH) { ship.y = -halfH; ship.vy = Math.abs(ship.vy) * 0.4; }
  if (ship.y > halfH) { ship.y = halfH; ship.vy = -Math.abs(ship.vy) * 0.4; }

  // Nose follows the velocity, eased so the turn reads.
  if (speed > 24) {
    const target = Math.atan2(ship.vy, ship.vx);
    let d = target - ship.angle;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    ship.angle += d * Math.min(1, dt * 6);
  }
  if (ship.pingCooldown > 0) ship.pingCooldown -= dt;

  // Docked at the Gate, or skimming Halo's clouds.
  ship.docked = dist(ship.x, ship.y, world.gate.x, world.gate.y) < world.gate.radius + 46;
  ship.skimming = halo ? dist(ship.x, ship.y, halo.x, halo.y) < halo.radius + 60 : false;
  if (ship.skimming && ship.fuel < ship.fuelMax) {
    ship.fuel = Math.min(ship.fuelMax, ship.fuel + 22 * dt);
  }
  return speed;
}

function pullToward(ship, cx, cy, mass, dt) {
  const dx = cx - ship.x;
  const dy = cy - ship.y;
  const d2 = dx * dx + dy * dy;
  const d = Math.sqrt(d2) || 1;
  let pull = mass / d2;
  if (pull > GRAVITY.maxPull) pull = GRAVITY.maxPull;
  ship.vx += (dx / d) * pull * dt;
  ship.vy += (dy / d) * pull * dt;
}

// Bounce off a body; a hard hit costs hull.
export function collideWith(ship, body) {
  const d = dist(ship.x, ship.y, body.x, body.y);
  const min = body.radius + SHIP.radius;
  if (d >= min || d === 0) return 0;
  const nx = (ship.x - body.x) / d;
  const ny = (ship.y - body.y) / d;
  const speed = Math.hypot(ship.vx, ship.vy);
  const into = ship.vx * nx + ship.vy * ny;
  if (into < 0) {
    ship.vx -= 1.6 * into * nx;
    ship.vy -= 1.6 * into * ny;
  }
  ship.x = body.x + nx * min;
  ship.y = body.y + ny * min;
  if (speed > 190) {
    const damage = Math.round((speed - 190) / 9);
    ship.hull = Math.max(0, ship.hull - damage);
    return damage;
  }
  return 0;
}
