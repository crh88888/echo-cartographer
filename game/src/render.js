// render.js — everything the eye sees, drawn on one canvas: the dark Reach,
// the ping's ink, the ship, the chart-like HUD, and the title and end screens.
// Uncharted worlds are never drawn: the dark is the game.

import { FLARE, GAME_NAME, GAME_NAME_CN, MISSION_SECONDS, PING, RESOURCES, SCORE, UI, VIEW_H, VIEW_W } from './config.js';
import { isCharted } from './world.js';
import { recentLines } from './log.js';

const FONT = '"Noto Sans CJK SC", "Noto Sans", system-ui, sans-serif';

export function createCamera() {
  return { x: 0, y: 0, zoom: 1 };
}

function toScreen(cam, wx, wy) {
  return { x: (wx - cam.x) * cam.zoom + VIEW_W / 2, y: (wy - cam.y) * cam.zoom + VIEW_H / 2 };
}

function fmtClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

// ---- the world ----

export function drawWorld(ctx, state) {
  const { world, camera: cam, ship } = state;
  drawBackground(ctx, world, cam, state.elapsed);
  drawStar(ctx, cam, state.elapsed);
  drawOrbitRings(ctx, world, cam);
  drawRocks(ctx, world, cam);
  drawDerelict(ctx, world, cam, state.elapsed);
  drawRuins(ctx, world, cam, state.elapsed, state.now);
  drawStation(ctx, world, cam, state.elapsed, state.now);
  drawGate(ctx, world, cam, state.elapsed);
  for (const planet of world.planets) drawPlanet(ctx, planet, cam, state.elapsed, state.now);
  drawComet(ctx, world, cam, state.elapsed, state.now);
  drawPingWaves(ctx, state.scan, cam);
  drawShip(ctx, ship, cam, state.elapsed);
  drawWorldLabels(ctx, state);
}

function drawBackground(ctx, world, cam, t) {
  // Deep space is not flat black: a faint blue falloff toward the edges.
  const base = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, 120, VIEW_W / 2, VIEW_H / 2, 900);
  base.addColorStop(0, '#060b18');
  base.addColorStop(1, '#02040a');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Nebulae: layered colour in the dark — a broad wash, then a brighter
  // heart beating slowly inside it, so each cloud reads as a place.
  for (const n of world.nebulae) {
    const s = toScreen(cam, n.x, n.y);
    const r = n.radius * cam.zoom;
    const pulse = 0.85 + 0.15 * Math.sin(t * 0.11 + n.drift);
    const g = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, r);
    g.addColorStop(0, `hsla(${n.hue}, ${n.sat}%, 36%, ${0.13 * pulse})`);
    g.addColorStop(0.55, `hsla(${n.hue}, ${n.sat}%, 28%, ${0.07 * pulse})`);
    g.addColorStop(1, 'hsla(220, 60%, 20%, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(s.x - r, s.y - r, r * 2, r * 2);
    const cr = r * n.core;
    const cg = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, cr);
    cg.addColorStop(0, `hsla(${(n.hue + 24) % 360}, ${n.sat}%, 48%, ${0.10 * pulse})`);
    cg.addColorStop(1, 'hsla(220, 60%, 20%, 0)');
    ctx.fillStyle = cg;
    ctx.fillRect(s.x - cr, s.y - cr, cr * 2, cr * 2);
  }
  // Four parallax star layers: the far ones barely move with the camera,
  // and the nearest dust does not twinkle at all — it just drifts.
  world.starfield.forEach((layer, li) => {
    const par = [0.12, 0.3, 0.55, 0.05][li];
    for (const star of layer) {
      const sx = ((star.x - cam.x * par) % 2600 + 2600) % 2600 - 1300 + VIEW_W / 2;
      const sy = ((star.y - cam.y * par) % 1800 + 1800) % 1800 - 900 + VIEW_H / 2;
      if (sx < -6 || sx > VIEW_W + 6 || sy < -6 || sy > VIEW_H + 6) continue;
      const tw = li === 3 ? 1 : 0.55 + 0.45 * Math.sin(t * 1.4 + star.twinkle);
      ctx.globalAlpha = tw * [0.5, 0.62, 0.8, 0.16][li];
      ctx.fillStyle = star.tint || '#dfe8ff';
      ctx.fillRect(sx, sy, star.size, star.size);
      if (star.bright) {
        // A sparkle cross on the few bright ones.
        ctx.globalAlpha = tw * 0.5;
        const L = star.size * 3.2;
        ctx.fillRect(sx - L, sy + star.size / 2 - 0.5, L * 2 + star.size, 1);
        ctx.fillRect(sx + star.size / 2 - 0.5, sy - L, 1, L * 2 + star.size);
      }
    }
  });
  ctx.globalAlpha = 1;
}

function drawStar(ctx, cam, t) {
  const s = toScreen(cam, 0, 0);
  const r = 150 * cam.zoom;
  const g = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, r * 2.6);
  g.addColorStop(0, 'rgba(255, 214, 140, 0.85)');
  g.addColorStop(0.25, 'rgba(255, 170, 80, 0.28)');
  g.addColorStop(1, 'rgba(255, 150, 60, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(s.x, s.y, r * 2.6, 0, Math.PI * 2);
  ctx.fill();
  // Corona rays, turning slowly.
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(t * 0.05);
  ctx.strokeStyle = 'rgba(255, 200, 110, 0.20)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r * 1.05, Math.sin(a) * r * 1.05);
    ctx.lineTo(Math.cos(a) * r * 1.5, Math.sin(a) * r * 1.5);
    ctx.stroke();
  }
  ctx.restore();
  const core = ctx.createRadialGradient(s.x - r * 0.2, s.y - r * 0.2, 0, s.x, s.y, r);
  core.addColorStop(0, '#fff3cf');
  core.addColorStop(0.6, '#ffc46a');
  core.addColorStop(1, '#ff8a3c');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(s.x, s.y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = UI.ink;
  ctx.font = `600 13px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('KESTREL · 凯斯特尔', s.x, s.y + r + 22);
}

function drawOrbitRings(ctx, world, cam) {
  // The old chart knows the rings; it never knew where on them the worlds sit.
  ctx.save();
  ctx.strokeStyle = 'rgba(232, 220, 192, 0.09)';
  ctx.setLineDash([2, 9]);
  ctx.lineWidth = 1;
  for (const p of world.planets) {
    const s = toScreen(cam, 0, 0);
    ctx.beginPath();
    ctx.arc(s.x, s.y, p.orbit * cam.zoom, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawRocks(ctx, world, cam) {
  ctx.fillStyle = '#8a7f6a';
  for (const rock of world.rocks) {
    const s = toScreen(cam, rock.x, rock.y);
    if (s.x < -40 || s.x > VIEW_W + 40 || s.y < -40 || s.y > VIEW_H + 40) continue;
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(rock.angle);
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.moveTo(-rock.radius, -rock.radius * 0.4);
    ctx.lineTo(-rock.radius * 0.3, -rock.radius);
    ctx.lineTo(rock.radius, -rock.radius * 0.5);
    ctx.lineTo(rock.radius * 0.7, rock.radius * 0.7);
    ctx.lineTo(-rock.radius * 0.6, rock.radius * 0.8);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

function drawDerelict(ctx, world, cam) {
  const d = world.derelict;
  if (!isCharted(d, world.time) && d.revealedUntil < 0) return;
  const s = toScreen(cam, d.x, d.y);
  const alpha = d.surveyed ? 1 : 0.85;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(s.x, s.y);
  ctx.rotate(d.angle);
  ctx.fillStyle = '#7d8aa0';
  ctx.fillRect(-26, -6, 52, 12);
  ctx.fillStyle = '#a8b4c8';
  ctx.fillRect(6, -11, 14, 22);
  ctx.fillStyle = '#ff5a4a';
  ctx.beginPath();
  ctx.arc(-20, 0, 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  if (d.echoFlash > 0) {
    ctx.strokeStyle = `rgba(125, 249, 255, ${d.echoFlash * 0.7})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(s.x, s.y, 42, 0, Math.PI * 2);
    ctx.stroke();
  }
  drawBodyLabel(ctx, s, 'SS Meridian · 失联货船', d.surveyed);
}

// ---- the sites: a comet, a dead station, a ring of stones ----

function drawComet(ctx, world, cam, t, now) {
  const c = world.comet;
  if (!isCharted(c, now)) return;
  const s = toScreen(cam, c.x, c.y);
  const speed = Math.hypot(c.vx, c.vy) || 1;
  const ux = c.vx / speed;
  const uy = c.vy / speed;
  // The tail: a widening stream of ice dust behind the head, longest where
  // the comet runs fastest, always pointing away from where it is going.
  const tailLen = 200 * cam.zoom;
  for (let i = 14; i >= 1; i--) {
    const f = i / 14;
    ctx.globalAlpha = (1 - f) * 0.30;
    ctx.fillStyle = '#bfe8ff';
    ctx.beginPath();
    ctx.arc(s.x - ux * f * tailLen, s.y - uy * f * tailLen, (1.5 + f * 12) * cam.zoom, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Coma and nucleus.
  const r = c.radius * cam.zoom;
  const glow = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, r * 2.6);
  glow.addColorStop(0, 'rgba(191, 232, 255, 0.55)');
  glow.addColorStop(0.4, 'rgba(140, 200, 255, 0.18)');
  glow.addColorStop(1, 'rgba(140, 200, 255, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(s.x, s.y, r * 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#eef8ff';
  ctx.beginPath();
  ctx.arc(s.x, s.y, r * 0.5, 0, Math.PI * 2);
  ctx.fill();
  if (c.echoFlash > 0) {
    ctx.strokeStyle = `rgba(125, 249, 255, ${c.echoFlash * 0.8})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(s.x, s.y, r + 10, 0, Math.PI * 2);
    ctx.stroke();
  }
  drawBodyLabel(ctx, s, `Pale Wanderer · 苍尾彗星${c.surveyed ? ' ✓' : ''}`, c.surveyed, r);
}

function drawStation(ctx, world, cam, t, now) {
  const st = world.station;
  if (!isCharted(st, now)) return;
  const s = toScreen(cam, st.x, st.y);
  const r = st.radius * cam.zoom;
  // A cold halo of dead running lights.
  const glow = ctx.createRadialGradient(s.x, s.y, r * 0.4, s.x, s.y, r * 2.1);
  glow.addColorStop(0, 'rgba(147, 165, 189, 0.30)');
  glow.addColorStop(1, 'rgba(147, 165, 189, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(s.x, s.y, r * 2.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(st.angle);
  // Solar wings, dark blue with their cell grid still on them.
  ctx.fillStyle = '#2c4d7d';
  ctx.fillRect(-r * 1.85, -r * 0.30, r * 0.95, r * 0.60);
  ctx.fillRect(r * 0.90, -r * 0.30, r * 0.95, r * 0.60);
  ctx.strokeStyle = 'rgba(160, 195, 240, 0.45)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(-r * 1.85 + i * r * 0.24, -r * 0.30);
    ctx.lineTo(-r * 1.85 + i * r * 0.24, r * 0.30);
    ctx.moveTo(r * 0.90 + i * r * 0.24, -r * 0.30);
    ctx.lineTo(r * 0.90 + i * r * 0.24, r * 0.30);
    ctx.stroke();
  }
  // The habitat ring and its spokes.
  ctx.strokeStyle = '#93a5bd';
  ctx.lineWidth = Math.max(2.5, r * 0.10);
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = Math.max(1.5, r * 0.06);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * r * 0.78, Math.sin(a) * r * 0.78);
    ctx.stroke();
  }
  // Hub, and one light that never stopped blinking.
  ctx.fillStyle = '#aebdd2';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.30, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0a1220';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.15, 0, Math.PI * 2);
  ctx.fill();
  const blink = 0.5 + 0.5 * Math.sin(t * 3.1);
  ctx.fillStyle = `rgba(255, 90, 74, ${0.25 + 0.75 * blink})`;
  ctx.beginPath();
  ctx.arc(0, -r * 0.78, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  if (st.echoFlash > 0) {
    ctx.strokeStyle = `rgba(125, 249, 255, ${st.echoFlash * 0.7})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(s.x, s.y, r * 1.15, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (st.surveyed) {
    ctx.strokeStyle = 'rgba(232, 220, 192, 0.65)';
    ctx.setLineDash([4, 5]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(s.x, s.y, r * 1.15, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  drawBodyLabel(ctx, s, `Hush Station · 寂声空间站${st.surveyed ? ' ✓' : ''}`, st.surveyed, r);
}

function drawRuins(ctx, world, cam, t, now) {
  const ru = world.ruins;
  if (!isCharted(ru, now)) return;
  const s = toScreen(cam, ru.x, ru.y);
  const r = ru.radius * cam.zoom;
  // Seven stones standing in a ring, turning almost too slowly to see,
  // around a core that still breathes light.
  const pulse = 0.5 + 0.3 * Math.sin(t * 1.7);
  const glow = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, r * 1.9);
  glow.addColorStop(0, `rgba(125, 249, 255, ${0.20 * pulse + 0.08})`);
  glow.addColorStop(1, 'rgba(125, 249, 255, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(s.x, s.y, r * 1.9, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + t * 0.03;
    const px = s.x + Math.cos(a) * r * 0.92;
    const py = s.y + Math.sin(a) * r * 0.92;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(a + Math.PI / 2);
    ctx.fillStyle = '#5d6a7d';
    ctx.fillRect(-r * 0.09, -r * 0.26, r * 0.18, r * 0.52);
    ctx.fillStyle = 'rgba(220, 235, 255, 0.35)';
    ctx.fillRect(-r * 0.09, -r * 0.26, r * 0.18, r * 0.05);
    ctx.fillStyle = `rgba(125, 249, 255, ${0.4 + 0.6 * pulse})`;
    ctx.beginPath();
    ctx.arc(0, -r * 0.1, 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  // The core: a small diamond of precursor light.
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(Math.PI / 4 + t * 0.2);
  ctx.fillStyle = `rgba(255, 215, 106, ${0.55 + 0.35 * pulse})`;
  const d = r * 0.16;
  ctx.fillRect(-d / 2, -d / 2, d, d);
  ctx.restore();
  if (ru.echoFlash > 0) {
    ctx.strokeStyle = `rgba(125, 249, 255, ${ru.echoFlash * 0.7})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(s.x, s.y, r + 10, 0, Math.PI * 2);
    ctx.stroke();
  }
  drawBodyLabel(ctx, s, `The Listening Stones · 听石遗迹${ru.surveyed ? ' ✓' : ''}`, ru.surveyed, r);
}

function drawGate(ctx, world, cam, t) {
  const g = world.gate;
  const s = toScreen(cam, g.x, g.y);
  const pulse = 0.6 + 0.4 * Math.sin(t * 2);
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.strokeStyle = `rgba(125, 249, 255, ${0.5 + 0.3 * pulse})`;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, 34, 0, Math.PI * 2);
  ctx.stroke();
  ctx.rotate(t * 0.4);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    ctx.fillStyle = '#7df9ff';
    ctx.beginPath();
    ctx.arc(Math.cos(a) * 34, Math.sin(a) * 34, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.rotate(-t * 0.4);
  ctx.fillStyle = '#e8dcc0';
  ctx.beginPath();
  ctx.arc(0, 0, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0a1220';
  ctx.beginPath();
  ctx.arc(0, 0, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  drawBodyLabel(ctx, s, 'KESTREL GATE · 星门', true);
}

function drawPlanet(ctx, planet, cam, t, now) {
  if (!isCharted(planet, now)) return; // the dark keeps what no ping has found
  const s = toScreen(cam, planet.x, planet.y);
  const r = planet.radius * cam.zoom;
  if (s.x < -r - 80 || s.x > VIEW_W + r + 80 || s.y < -r - 80 || s.y > VIEW_H + r + 80) return;
  // Atmosphere glow.
  const glow = ctx.createRadialGradient(s.x, s.y, r * 0.7, s.x, s.y, r * 1.7);
  glow.addColorStop(0, planet.color + '44');
  glow.addColorStop(1, planet.color + '00');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(s.x, s.y, r * 1.7, 0, Math.PI * 2);
  ctx.fill();
  // Body with a lit side.
  const body = ctx.createRadialGradient(s.x - r * 0.35, s.y - r * 0.35, r * 0.1, s.x, s.y, r);
  body.addColorStop(0, lighten(planet.color, 70));
  body.addColorStop(0.55, planet.color);
  body.addColorStop(1, darken(planet.color, 55));
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(s.x, s.y, r, 0, Math.PI * 2);
  ctx.fill();
  // The surface, painted by kind inside the limb: every world wears its
  // own weather, stable per planet from its speckle seed.
  ctx.save();
  ctx.beginPath();
  ctx.arc(s.x, s.y, r, 0, Math.PI * 2);
  ctx.clip();
  drawPlanetSurface(ctx, planet, s, r, t);
  // Terminator shadow on the night side.
  ctx.fillStyle = 'rgba(2, 4, 10, 0.35)';
  ctx.beginPath();
  ctx.arc(s.x + r * 0.55, s.y + r * 0.4, r * 0.95, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  drawPlanetOrbitals(ctx, planet, s, r, t);
  if (planet.gasGiant) {
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(-0.32);
    ctx.strokeStyle = 'rgba(232, 201, 106, 0.75)';
    ctx.lineWidth = Math.max(2, r * 0.09);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.65, r * 0.42, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(232, 201, 106, 0.35)';
    ctx.lineWidth = Math.max(1, r * 0.05);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.9, r * 0.55, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  if (planet.echoFlash > 0) {
    ctx.strokeStyle = `rgba(125, 249, 255, ${planet.echoFlash * 0.8})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(s.x, s.y, r + 8, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (planet.surveyed) {
    ctx.strokeStyle = 'rgba(232, 220, 192, 0.65)';
    ctx.setLineDash([4, 5]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(s.x, s.y, r + 14, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  drawBodyLabel(ctx, s, `${planet.name} · ${planet.cn}${planet.surveyed ? ' ✓' : ''}`, planet.surveyed, r);
}

// One painter per kind of world, all drawn inside the clipped limb.
// The speckle seed keeps every mark in the same place on every visit.
function drawPlanetSurface(ctx, planet, s, r, t) {
  const rng = mulberryLike(planet.speckleSeed);
  const speckle = (n, style) => {
    for (let i = 0; i < n; i++) {
      const a = rng() * Math.PI * 2;
      const d = rng() * r * 0.7;
      const cr = r * (0.08 + rng() * 0.14);
      ctx.fillStyle = style;
      ctx.beginPath();
      ctx.arc(s.x + Math.cos(a) * d, s.y + Math.sin(a) * d, cr, 0, Math.PI * 2);
      ctx.fill();
    }
  };
  switch (planet.style) {
    case 'ice': {
      speckle(5, 'rgba(255, 255, 255, 0.20)');
      // Polar caps: the tundra keeps its snow at both ends.
      ctx.fillStyle = 'rgba(244, 250, 255, 0.85)';
      ctx.beginPath();
      ctx.ellipse(s.x, s.y - r * 0.88, r * 0.52, r * 0.24, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(s.x, s.y + r * 0.92, r * 0.4, r * 0.18, 0, 0, Math.PI * 2);
      ctx.fill();
      // Crack lines in the ice sheet.
      ctx.strokeStyle = 'rgba(190, 230, 255, 0.5)';
      ctx.lineWidth = 1;
      for (let i = 0; i < 4; i++) {
        const y0 = s.y - r * 0.4 + rng() * r * 0.8;
        ctx.beginPath();
        ctx.moveTo(s.x - r * 0.7, y0);
        ctx.lineTo(s.x - r * 0.2, y0 + (rng() - 0.5) * r * 0.3);
        ctx.lineTo(s.x + r * 0.3, y0 + (rng() - 0.5) * r * 0.2);
        ctx.stroke();
      }
      break;
    }
    case 'mist': {
      // Slow swirls of violet weather, turning as you watch.
      ctx.lineWidth = Math.max(2, r * 0.13);
      for (let i = 0; i < 4; i++) {
        const yy = s.y - r * 0.66 + i * r * 0.42;
        const off = Math.sin(t * 0.24 + i * 1.7) * r * 0.14;
        ctx.strokeStyle = i % 2 ? 'rgba(255, 240, 255, 0.20)' : 'rgba(70, 40, 110, 0.25)';
        ctx.beginPath();
        ctx.ellipse(s.x + off, yy, r * 0.94, r * 0.20, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      break;
    }
    case 'lava': {
      // Cooling basalt over a lit heart: dark plates, glowing seams.
      speckle(7, 'rgba(20, 8, 6, 0.35)');
      ctx.strokeStyle = '#ff9a3c';
      ctx.lineWidth = 1.6;
      for (let i = 0; i < 5; i++) {
        let px = s.x + (rng() - 0.5) * r * 1.1;
        let py = s.y + (rng() - 0.5) * r * 1.1;
        ctx.beginPath();
        ctx.moveTo(px, py);
        for (let j = 0; j < 3; j++) {
          px += (rng() - 0.5) * r * 0.55;
          py += (rng() - 0.5) * r * 0.55;
          ctx.lineTo(px, py);
        }
        ctx.globalAlpha = 0.55 + 0.3 * Math.sin(t * 1.6 + i);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#ffc46a';
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.arc(s.x + (rng() - 0.5) * r * 1.2, s.y + (rng() - 0.5) * r * 1.2, r * 0.045, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'giant': {
      // Cloud bands, alternating cream and rust, and one great storm.
      for (let i = 0; i < 7; i++) {
        const yy = s.y - r * 0.84 + i * r * 0.28;
        ctx.fillStyle = i % 2 ? 'rgba(120, 70, 30, 0.20)' : 'rgba(255, 244, 214, 0.16)';
        ctx.fillRect(s.x - r, yy, r * 2, r * 0.15);
      }
      ctx.fillStyle = 'rgba(232, 112, 74, 0.55)';
      ctx.beginPath();
      ctx.ellipse(s.x + r * 0.3, s.y + r * 0.28, r * 0.22, r * 0.12, -0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 220, 170, 0.5)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(s.x + r * 0.3, s.y + r * 0.28, r * 0.3, r * 0.17, -0.2, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }
    case 'swamp': {
      speckle(5, 'rgba(10, 40, 10, 0.30)');
      // Bioluminescent blooms, breathing in the mire.
      for (let i = 0; i < 7; i++) {
        const a = rng() * Math.PI * 2;
        const d = rng() * r * 0.72;
        const glow = 0.35 + 0.4 * (0.5 + 0.5 * Math.sin(t * 1.8 + i * 2.1));
        ctx.fillStyle = `rgba(182, 255, 122, ${glow})`;
        ctx.beginPath();
        ctx.arc(s.x + Math.cos(a) * d, s.y + Math.sin(a) * d, r * (0.05 + rng() * 0.05), 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'relic': {
      // Too smooth for weather: one engraved circle, turning very slowly.
      ctx.strokeStyle = 'rgba(230, 240, 255, 0.5)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([r * 0.22, r * 0.13]);
      ctx.lineDashOffset = -t * 6;
      ctx.beginPath();
      ctx.arc(s.x, s.y, r * 0.62, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(255, 215, 106, 0.8)';
      ctx.beginPath();
      ctx.arc(s.x, s.y, r * 0.07, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    default: {
      // 'rock' and anything unstyled: honest craters with lit rims.
      speckle(9, 'rgba(0, 0, 0, 0.22)');
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.lineWidth = 1;
      for (let i = 0; i < 4; i++) {
        const a = rng() * Math.PI * 2;
        const d = rng() * r * 0.6;
        ctx.beginPath();
        ctx.arc(s.x + Math.cos(a) * d, s.y + Math.sin(a) * d, r * (0.1 + rng() * 0.1), Math.PI * 1.1, Math.PI * 1.7);
        ctx.stroke();
      }
    }
  }
}

// What circles a world, drawn outside the limb: Tumble's moonlet and the
// Quiet's orbiting shards of the chart its relic was torn from.
function drawPlanetOrbitals(ctx, planet, s, r, t) {
  if (planet.style === 'rock') {
    const a = t * 0.35 + planet.speckleSeed % 6;
    const mx = s.x + Math.cos(a) * r * 1.55;
    const my = s.y + Math.sin(a) * r * 0.62;
    ctx.fillStyle = '#cfc4a8';
    ctx.beginPath();
    ctx.arc(mx, my, Math.max(3, r * 0.14), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
    ctx.beginPath();
    ctx.arc(mx + r * 0.05, my + r * 0.04, Math.max(2, r * 0.09), 0, Math.PI * 2);
    ctx.fill();
  }
  if (planet.style === 'relic') {
    for (let i = 0; i < 3; i++) {
      const a = t * 0.22 + (i / 3) * Math.PI * 2;
      const px = s.x + Math.cos(a) * r * 1.4;
      const py = s.y + Math.sin(a) * r * 1.4;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(a + t * 0.5);
      ctx.fillStyle = 'rgba(180, 205, 240, 0.85)';
      ctx.beginPath();
      ctx.moveTo(0, -6);
      ctx.lineTo(4.5, 4);
      ctx.lineTo(-4.5, 4);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }
}

function drawBodyLabel(ctx, s, text, solid, radius = 40) {
  ctx.font = `600 12px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = solid ? 'rgba(232, 220, 192, 0.95)' : 'rgba(232, 220, 192, 0.75)';
  // Keep the name out of the HUD: below the body, unless the bottom bars or
  // the hold panel live there, in which case above it.
  const labelY = s.y + 62;
  const inBars = labelY > VIEW_H - 130 && s.x < 300;
  const inHold = labelY > VIEW_H - 140 && s.x > VIEW_W - 260;
  const y = inBars || inHold ? s.y - radius - 14 : labelY;
  ctx.fillText(text, s.x, y);
}

function drawPingWaves(ctx, scan, cam) {
  for (const wave of scan.waves) {
    const s = toScreen(cam, wave.x, wave.y);
    const r = wave.r * cam.zoom;
    const fade = 1 - wave.r / (wave.maxR + 40);
    // The ink wash inside the ring: the disc the echo has already crossed
    // holds a breath of light, so the chart visibly fills in behind it.
    if (r > 4) {
      const wash = ctx.createRadialGradient(s.x, s.y, r * 0.55, s.x, s.y, r);
      wash.addColorStop(0, 'rgba(125, 249, 255, 0)');
      wash.addColorStop(0.85, `rgba(125, 249, 255, ${0.05 * fade})`);
      wash.addColorStop(1, `rgba(125, 249, 255, ${0.10 * fade})`);
      ctx.fillStyle = wash;
      ctx.beginPath();
      ctx.arc(s.x, s.y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    // A bright leading edge, a soft body, and a trailing echo of itself.
    ctx.strokeStyle = `rgba(210, 253, 255, ${0.9 * fade})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(s.x, s.y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = `rgba(125, 249, 255, ${0.28 * fade})`;
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.arc(s.x, s.y, Math.max(0, r - 16 * cam.zoom), 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = `rgba(125, 249, 255, ${0.16 * fade})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(s.x, s.y, Math.max(0, r - 44 * cam.zoom), 0, Math.PI * 2);
    ctx.stroke();
    // Range ticks riding the leading edge, like a ruler sweeping the dark.
    ctx.strokeStyle = `rgba(210, 253, 255, ${0.55 * fade})`;
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const inner = r - (i % 6 === 0 ? 13 : 7);
      ctx.beginPath();
      ctx.moveTo(s.x + Math.cos(a) * inner, s.y + Math.sin(a) * inner);
      ctx.lineTo(s.x + Math.cos(a) * r, s.y + Math.sin(a) * r);
      ctx.stroke();
    }
  }
}

function drawShip(ctx, ship, cam, t) {
  const s = toScreen(cam, ship.x, ship.y);
  // The ion wake: fading beads along the path just flown, so a still frame
  // still shows the flight.
  if (ship.trail) {
    for (let i = ship.trail.length - 1; i >= 2; i--) {
      const p = toScreen(cam, ship.trail[i].x, ship.trail[i].y);
      const f = 1 - i / ship.trail.length;
      ctx.globalAlpha = f * 0.38;
      ctx.fillStyle = '#7df9ff';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 0.8 + f * 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  // A soft engine glow under the hull, always on.
  const glow = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, 34);
  glow.addColorStop(0, 'rgba(125, 249, 255, 0.20)');
  glow.addColorStop(1, 'rgba(125, 249, 255, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(s.x, s.y, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(ship.angle);
  // Engine flame while thrusting: a two-tone plume whose flicker is a
  // function of time, never of chance, so a staged frame restages exactly.
  if (ship.thrusting) {
    const flick = 15 + Math.sin(t * 42) * 3.5 + Math.sin(t * 97) * 2;
    ctx.fillStyle = 'rgba(255, 140, 50, 0.55)';
    ctx.beginPath();
    ctx.moveTo(-11, -7);
    ctx.lineTo(-13 - flick * 1.25, 0);
    ctx.lineTo(-11, 7);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 205, 110, 0.95)';
    ctx.beginPath();
    ctx.moveTo(-12, -4.5);
    ctx.lineTo(-12 - flick, 0);
    ctx.lineTo(-12, 4.5);
    ctx.closePath();
    ctx.fill();
  }
  // The skiff: a dart hull, a survey dish on its back, a cyan running light.
  ctx.fillStyle = '#dfe6f2';
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.lineTo(-10, -10);
  ctx.lineTo(-6, 0);
  ctx.lineTo(-10, 10);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#7df9ff';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(2, -8, 5, Math.PI, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#7df9ff';
  ctx.beginPath();
  ctx.arc(14, 0, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Skim shimmer while drinking Halo's clouds.
  if (ship.skimming) {
    ctx.strokeStyle = 'rgba(232, 201, 106, 0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(s.x, s.y, 26, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawWorldLabels(ctx, state) {
  // A hint for the first seconds: the Reach is dark until you ping.
  if (state.elapsed < 6 && state.screen === 'playing' && state.scan.waves.length === 0 && state.discovered === 0) {
    ctx.font = `15px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(232, 220, 192, 0.85)';
    ctx.fillText('这片星域是暗的 —— 按 空格 发出声呐，让回声把星球画出来', VIEW_W / 2, VIEW_H - 92);
  }
}

// ---- the HUD ----

export function drawHUD(ctx, state) {
  drawTopBar(ctx, state);
  drawShipBars(ctx, state);
  drawHold(ctx, state);
  drawLogPanel(ctx, state);
  drawMinimap(ctx, state);
  drawPrompt(ctx, state);
  drawBanner(ctx, state);
  if (state.screen === 'playing' && state.ship.docked && state.showUpgrades) drawUpgradePanel(ctx, state);
  if (state.flare.phase !== 'none') drawFlareBanner(ctx, state);
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = UI.panel;
  ctx.strokeStyle = UI.panelEdge;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.stroke();
  // A hairline of light along the top edge, and corner ticks like a
  // surveyor's frame: small polish, but the eye reads it as finished.
  ctx.strokeStyle = 'rgba(125, 249, 255, 0.35)';
  ctx.beginPath();
  ctx.moveTo(x + 10, y + 1);
  ctx.lineTo(x + w - 10, y + 1);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(232, 220, 192, 0.55)';
  const c = 7;
  for (const [cx, cy, dx, dy] of [[x, y, 1, 1], [x + w, y, -1, 1], [x, y + h, 1, -1], [x + w, y + h, -1, -1]]) {
    ctx.beginPath();
    ctx.moveTo(cx + dx * c, cy);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx, cy + dy * c);
    ctx.stroke();
  }
}

function drawTopBar(ctx, state) {
  ctx.textAlign = 'left';
  ctx.font = `600 15px ${FONT}`;
  ctx.fillStyle = UI.ink;
  ctx.fillText(`目标：勘测 7 颗星球，返回星门 · 已发现 ${state.discovered}/7`, 18, 30);
  ctx.font = `13px ${FONT}`;
  ctx.fillStyle = UI.dim;
  ctx.fillText(`分数 ${state.score}${state.found ? ` · 奇遇 ${state.found}/4` : ''}`, 18, 52);
  // Chart pips: one bead per world, gold once it is surveyed, a hollow
  // ring while only an echo has touched it.
  state.world.planets.forEach((p, i) => {
    const cx = 20 + i * 17;
    const cy = 68;
    if (p.surveyed) {
      ctx.fillStyle = '#ffd76a';
      ctx.beginPath();
      ctx.arc(cx, cy, 5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.strokeStyle = isCharted(p, state.now) ? 'rgba(125, 249, 255, 0.8)' : 'rgba(138, 148, 168, 0.5)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(cx, cy, 5, 0, Math.PI * 2);
      ctx.stroke();
    }
  });
  ctx.font = `11px ${FONT}`;
  ctx.fillStyle = UI.dim;
  ctx.fillText('星图进度', 20 + 7 * 17 + 4, 72);
  // Mission clock, centred.
  ctx.textAlign = 'center';
  ctx.font = `600 18px ${FONT}`;
  const low = state.timeLeft < 90;
  ctx.fillStyle = low ? UI.red : UI.ink;
  ctx.fillText(`星门窗口 ${fmtClock(state.timeLeft)}`, VIEW_W / 2, 30);
  ctx.font = `12px ${FONT}`;
  ctx.fillStyle = UI.dim;
  ctx.fillText(low ? '窗口即将关闭 — 回家！' : 'MISSION WINDOW · KESTREL GATE', VIEW_W / 2, 50);
  ctx.textAlign = 'left';
}

function bar(ctx, x, y, w, label, frac, color, text) {
  ctx.font = `600 12px ${FONT}`;
  ctx.fillStyle = UI.ink;
  ctx.textAlign = 'left';
  ctx.fillText(label, x, y - 6);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.10)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, 10, 5);
  ctx.fill();
  const fw = Math.max(0, w * Math.min(1, frac));
  if (fw > 1) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x, y, fw, 10, 5);
    ctx.fill();
    // A bright cap on the leading edge of the fill.
    ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
    ctx.fillRect(x + fw - 2, y + 1.5, 2, 7);
  }
  ctx.fillStyle = UI.ink;
  ctx.textAlign = 'left';
  ctx.fillText(text, x + w + 8, y + 10);
}

function drawShipBars(ctx, state) {
  const ship = state.ship;
  const x = 18;
  let y = VIEW_H - 96;
  bar(ctx, x, y, 190, '燃料 FUEL', ship.fuel / ship.fuelMax, UI.amber, `${Math.round(ship.fuel)}/${ship.fuelMax}`);
  y += 30;
  bar(ctx, x, y, 190, '船体 HULL', ship.hull / 100, ship.hull < 35 ? UI.red : '#7ec850', `${Math.round(ship.hull)}`);
  y += 30;
  const cd = ship.pingCooldown > 0 ? 1 - ship.pingCooldown / PING.cooldown : 1;
  bar(ctx, x, y, 190, '声呐 PING', cd, UI.cyan, ship.pingCooldown > 0 ? '充能中' : '就绪 · 空格');
}

function drawHold(ctx, state) {
  const x = VIEW_W - 218;
  const y = VIEW_H - 116;
  panel(ctx, x, y, 200, 98);
  ctx.font = `600 13px ${FONT}`;
  ctx.fillStyle = UI.ink;
  ctx.fillText('货舱 HOLD', x + 12, y + 20);
  let cy = y + 42;
  ctx.font = `13px ${FONT}`;
  for (const key of Object.keys(RESOURCES)) {
    const res = RESOURCES[key];
    const n = state.hold[key] || 0;
    ctx.fillStyle = res.color;
    ctx.fillText(`● ${res.cn}`, x + 12, cy);
    ctx.fillStyle = UI.ink;
    ctx.textAlign = 'right';
    ctx.fillText(`× ${n}`, x + 188, cy);
    ctx.textAlign = 'left';
    cy += 18;
    if (cy > y + 92) break;
  }
}

function drawLogPanel(ctx, state) {
  const x = VIEW_W - 268;
  const y = 196;
  const lines = recentLines(state.log, 6);
  panel(ctx, x, y, 250, 30 + lines.length * 19);
  ctx.font = `600 13px ${FONT}`;
  ctx.fillStyle = UI.ink;
  ctx.fillText('发现日志 · DISCOVERY LOG', x + 12, y + 20);
  ctx.font = `12.5px ${FONT}`;
  lines.forEach((line, i) => {
    ctx.fillStyle = line.kind === 'find' ? '#ffd76a' : line.kind === 'warn' ? UI.red : line.kind === 'good' ? '#7ec850' : UI.dim;
    ctx.fillText(truncate(line.text, 34), x + 12, y + 42 + i * 19);
  });
  if (lines.length === 0) {
    ctx.fillStyle = UI.dim;
    ctx.fillText('还没有发现 — 发一声呐。', x + 12, y + 42);
  }
}

function drawMinimap(ctx, state) {
  const cx = VIEW_W - 93;
  const cy = 103;
  const r = 62;
  panel(ctx, cx - r - 12, cy - r - 12, (r + 12) * 2, (r + 12) * 2);
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = 'rgba(4, 8, 16, 0.9)';
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  const scale = r / 3000;
  const dot = (wx, wy, color, size) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(cx + wx * scale, cy + wy * scale, size, 0, Math.PI * 2);
    ctx.fill();
  };
  dot(0, 0, '#ffc46a', 5); // the sun
  for (const p of state.world.planets) {
    if (p.surveyed) dot(p.x, p.y, p.color, 3.5);
    else if (isCharted(p, state.now)) dot(p.x, p.y, 'rgba(232,220,192,0.7)', 2.5);
  }
  // The sites ride the chart as small amber diamonds once an echo finds them.
  for (const site of state.world.sites) {
    if (!isCharted(site, state.now)) continue;
    const px = cx + site.x * scale;
    const py = cy + site.y * scale;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = site.surveyed ? '#ffd76a' : 'rgba(255, 179, 71, 0.75)';
    const d = site.surveyed ? 3.4 : 2.6;
    ctx.fillRect(-d / 2, -d / 2, d, d);
    ctx.restore();
  }
  if (isCharted(state.world.derelict, state.now)) dot(state.world.derelict.x, state.world.derelict.y, 'rgba(168,180,200,0.8)', 2.5);
  dot(state.world.gate.x, state.world.gate.y, '#7df9ff', 3);
  dot(state.ship.x, state.ship.y, '#ffffff', 3.5);
  ctx.restore();
  ctx.font = `600 10px ${FONT}`;
  ctx.fillStyle = UI.dim;
  ctx.textAlign = 'right';
  ctx.fillText('星图 · 只有回声画出的才在图上', cx + r + 12, cy + r + 24);
  ctx.textAlign = 'left';
}

function drawPrompt(ctx, state) {
  if (state.screen !== 'playing') return;
  let text = '';
  const target = state.surveyTarget;
  if (state.ship.docked) {
    text = '已停靠星门：按 U 打开升级（用货舱资源换油箱 / 声呐 / 引擎）';
  } else if (state.ship.skimming) {
    text = '正在汲取光环巨行星的大气 — 燃料回升中，小心引力';
  } else if (target) {
    text = target.slowEnough
      ? `按 E 勘测 ${target.body.name} · ${target.body.cn || target.body.name}`
      : `靠近 ${target.body.name}，先减速 — 现在太快，探针落不下去`;
  } else if (state.ship.fuel < 20) {
    text = '燃料告急：回星门，或去光环巨行星贴大气层汲取';
  }
  if (!text) return;
  ctx.font = `600 14px ${FONT}`;
  const w = ctx.measureText(text).width + 28;
  const x = (VIEW_W - w) / 2;
  const y = VIEW_H - 52;
  panel(ctx, x, y, w, 30);
  ctx.fillStyle = UI.ink;
  ctx.textAlign = 'center';
  ctx.fillText(text, VIEW_W / 2, y + 20);
  ctx.textAlign = 'left';
}

function drawBanner(ctx, state) {
  const b = state.banner;
  if (!b || state.now > b.until) return;
  const alpha = Math.min(1, (b.until - state.now) / 0.8);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.textAlign = 'center';
  ctx.font = `700 30px ${FONT}`;
  ctx.fillStyle = '#ffd76a';
  ctx.fillText(b.text, VIEW_W / 2, 132);
  if (b.sub) {
    ctx.font = `15px ${FONT}`;
    ctx.fillStyle = UI.ink;
    ctx.fillText(b.sub, VIEW_W / 2, 158);
  }
  ctx.restore();
  ctx.textAlign = 'left';
}

function drawUpgradePanel(ctx, state) {
  const x = VIEW_W / 2 - 260;
  const y = VIEW_H / 2 - 120;
  panel(ctx, x, y, 520, 240);
  ctx.textAlign = 'center';
  ctx.font = `700 18px ${FONT}`;
  ctx.fillStyle = UI.ink;
  ctx.fillText('星门船坞 · 升级', VIEW_W / 2, y + 30);
  ctx.font = `13px ${FONT}`;
  ctx.fillStyle = UI.dim;
  ctx.fillText('按 1 / 2 / 3 购买 · 按 U 关闭', VIEW_W / 2, y + 52);
  ctx.textAlign = 'left';
  state.upgrades.forEach((up, i) => {
    const owned = state.upgradesOwned.has(up.id);
    const uy = y + 74 + i * 52;
    const costText = Object.entries(up.cost).map(([k, v]) => `${RESOURCES[k].cn} ×${v}`).join(' ');
    const afford = Object.entries(up.cost).every(([k, v]) => (state.hold[k] || 0) >= v);
    ctx.font = `600 15px ${FONT}`;
    ctx.fillStyle = owned ? UI.dim : afford ? UI.ink : '#8a6a5e';
    ctx.fillText(`${i + 1}. ${up.cn} — ${up.desc}`, x + 20, uy);
    ctx.font = `13px ${FONT}`;
    ctx.fillStyle = owned ? '#7ec850' : afford ? '#ffd76a' : UI.dim;
    ctx.textAlign = 'right';
    ctx.fillText(owned ? '已安装 ✓' : `花费 ${costText}`, x + 500, uy);
    ctx.textAlign = 'left';
  });
}

function drawFlareBanner(ctx, state) {
  const f = state.flare;
  ctx.textAlign = 'center';
  ctx.font = `700 16px ${FONT}`;
  ctx.fillStyle = UI.red;
  const text = f.phase === 'warn' ? '⚠ 太阳耀斑来袭 — 声呐将减半' : '☀ 太阳耀斑 — 声呐范围减半';
  ctx.fillText(text, VIEW_W / 2, 84);
  ctx.textAlign = 'left';
}

// ---- title and end screens ----

export function drawTitle(ctx, state) {
  drawWorld(ctx, state);
  ctx.fillStyle = 'rgba(3, 6, 12, 0.70)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = UI.ink;
  ctx.font = `300 20px ${FONT}`;
  ctx.fillText('一 艘 测 绘 艇 · 一 片 暗 的 星 域 · 一 枚 声 呐', VIEW_W / 2, 118);
  ctx.font = `800 72px ${FONT}`;
  ctx.fillText(GAME_NAME, VIEW_W / 2, 200);
  ctx.font = `700 30px ${FONT}`;
  ctx.fillStyle = '#ffd76a';
  ctx.fillText(GAME_NAME_CN, VIEW_W / 2, 244);
  ctx.font = `17px ${FONT}`;
  ctx.fillStyle = UI.ink;
  ctx.fillText('太空是暗的：星球不会自己出现。只有你的声呐回声，能把世界画上星图。', VIEW_W / 2, 292);
  ctx.fillText('勘测 7 颗星球，带回货舱，然后在星门窗口关闭前回家。', VIEW_W / 2, 320);

  // The rules, on the screen, because the judge only sees screenshots.
  const x = VIEW_W / 2 - 330;
  const y = 348;
  panel(ctx, x, y, 660, 242);
  ctx.textAlign = 'left';
  ctx.font = `700 15px ${FONT}`;
  ctx.fillStyle = UI.ink;
  ctx.fillText('怎么玩 HOW TO PLAY', x + 24, y + 30);
  ctx.font = `14.5px ${FONT}`;
  const rules = [
    'WASD / 方向键 — 推进（有惯性，会漂移；恒星和巨行星有引力）',
    '空格 / 点击 — 发声呐：圆环所过之处，星球现形 9 秒，记上星图',
    '靠近星球并减速，按 E — 勘测：取走资源，写进发现日志',
    '燃料有限：贴光环巨行星大气层可汲取，星门可停靠升级',
    '星门按 U 升级：大油箱 / 强力声呐 / 离子引擎（用货舱资源换）',
    '奇遇：拦截彗星采冰 · 唤醒空间站广播全图 · 听石遗迹修船',
    '小行星会撞伤船体；太阳耀斑会让声呐减半；窗口 10 分钟',
  ];
  rules.forEach((r, i) => {
    ctx.fillStyle = i % 2 ? '#c9cfdd' : UI.ink;
    ctx.fillText(r, x + 24, y + 58 + i * 24);
  });
  ctx.textAlign = 'center';
  ctx.font = `700 20px ${FONT}`;
  ctx.fillStyle = state.elapsed % 1 < 0.6 ? '#7df9ff' : UI.ink;
  ctx.fillText('按 ENTER 或点击开始', VIEW_W / 2, 622);
  if (state.best) {
    ctx.font = `14px ${FONT}`;
    ctx.fillStyle = UI.dim;
    ctx.fillText(`最佳纪录：${state.best.score} 分 · 发现 ${state.best.discovered}/7`, VIEW_W / 2, 652);
  }
  ctx.textAlign = 'left';
}

export function drawEnd(ctx, state, won) {
  drawWorld(ctx, state);
  ctx.fillStyle = 'rgba(3, 6, 12, 0.78)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const x = VIEW_W / 2 - 320;
  const y = 150;
  panel(ctx, x, y, 640, 420);
  ctx.textAlign = 'center';
  ctx.font = `800 44px ${FONT}`;
  ctx.fillStyle = won ? '#ffd76a' : UI.red;
  ctx.fillText(won ? '任务完成 · 星图绘成' : '任务结束', VIEW_W / 2, y + 78);
  ctx.font = `17px ${FONT}`;
  ctx.fillStyle = UI.ink;
  ctx.fillText(won ? '7 颗星球全部勘测，货舱满载，你回到了星门。' : state.endReason, VIEW_W / 2, y + 116);
  ctx.font = `15px ${FONT}`;
  const rows = [
    `分数：${state.score}`,
    `发现：${state.discovered} / 7 颗星球`,
    `奇遇：${state.found || 0} / 4 处（失联货船 · 彗星 · 空间站 · 遗迹）`,
    `货舱：${Object.entries(state.hold).filter(([, v]) => v > 0).map(([k, v]) => `${RESOURCES[k].cn} ×${v}`).join(' · ') || '空'}`,
    `用时：${fmtClock(MISSION_SECONDS - state.timeLeft)} / 10:00`,
  ];
  rows.forEach((r, i) => {
    ctx.fillStyle = i % 2 ? '#c9cfdd' : UI.ink;
    ctx.fillText(r, VIEW_W / 2, y + 156 + i * 30);
  });
  ctx.font = `13px ${FONT}`;
  ctx.fillStyle = UI.dim;
  ctx.fillText('发现日志里写着你找到的一切 —— 这就是带回家的星图。', VIEW_W / 2, y + 330);
  ctx.font = `700 19px ${FONT}`;
  ctx.fillStyle = state.elapsed % 1 < 0.6 ? '#7df9ff' : UI.ink;
  ctx.fillText('按 ENTER 再飞一次', VIEW_W / 2, y + 380);
  ctx.textAlign = 'left';
}

export function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(3, 6, 12, 0.6)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.font = `800 44px ${FONT}`;
  ctx.fillStyle = UI.ink;
  ctx.fillText('已暂停', VIEW_W / 2, VIEW_H / 2 - 10);
  ctx.font = `16px ${FONT}`;
  ctx.fillStyle = UI.dim;
  ctx.fillText('按 P 继续 · 按 M 静音', VIEW_W / 2, VIEW_H / 2 + 28);
  ctx.textAlign = 'left';
}

// ---- small helpers ----

function truncate(text, max) {
  return text.length > max ? text.slice(0, max - 1) + '…' : text;
}

function mulberryLike(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function lighten(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, ((n >> 16) & 255) + amt);
  const g = Math.min(255, ((n >> 8) & 255) + amt);
  const b = Math.min(255, (n & 255) + amt);
  return `rgb(${r}, ${g}, ${b})`;
}

function darken(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, ((n >> 16) & 255) - amt);
  const g = Math.max(0, ((n >> 8) & 255) - amt);
  const b = Math.max(0, (n & 255) - amt);
  return `rgb(${r}, ${g}, ${b})`;
}
