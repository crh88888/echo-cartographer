// main.js — boot, the game loop and the screens. It wires the modules together
// and owns the mission state: title, playing, paused, complete, game over.
// No network, no storage the game cannot live without: the best score is kept
// in localStorage only when the browser allows it.

import {
  FLARE, GAME_NAME, MISSION_SECONDS, PING, SCORE, UPGRADES, WORLD_SEED,
} from './config.js';
import { buildWorld, dist, updateWorld } from './world.js';
import { collideWith, createShip, updateShip } from './ship.js';
import { createScan, firePing, survey, surveyTarget, updateScan } from './scan.js';
import { createLog, logLine } from './log.js';
import { attachInput, createInput } from './input.js';
import { playDiscovery, playHomecoming, playPing, playThud, playWarning, primeAudio, toggleMute } from './audio.js';
import { createCamera, drawEnd, drawHUD, drawPaused, drawTitle, drawWorld } from './render.js';
import { shotFromURL, stageShot } from './shots.js';

const SAVE_KEY = 'echo-cartographer-best-v1';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

function loadBest() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function saveBest(best) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(best));
  } catch {
    // The mission does not need the save to be playable.
  }
}

function freshState() {
  return {
    screen: 'title',
    world: buildWorld(WORLD_SEED),
    ship: createShip(),
    scan: createScan(),
    log: createLog(),
    camera: createCamera(),
    hold: {},
    score: 0,
    discovered: 0,
    found: 0, // finds that are not worlds: the derelict and the three sites
    timeLeft: MISSION_SECONDS,
    elapsed: 0,
    now: 0,
    banner: null,
    flare: { phase: 'none', until: 0, nextAt: FLARE.every },
    upgrades: UPGRADES,
    upgradesOwned: new Set(),
    surveyTarget: null,
    best: loadBest(),
    endReason: '',
    muted: false,
    showUpgrades: false,
  };
}

let state = freshState();

// A staged screenshot replaces the live state entirely and freezes it.
const staged = shotFromURL();
let frozen = false;
if (staged) {
  const shotState = stageShot(staged.shot, staged.seed);
  if (shotState) {
    state = { ...shotState, upgrades: UPGRADES, best: null, showUpgrades: shotState.showUpgrades === true, muted: true };
    frozen = true;
  }
}

const input = createInput();
attachInput(input, canvas);

function startMission() {
  const best = state.best;
  state = freshState();
  state.best = best;
  state.screen = 'playing';
  logLine(state.log, '离开星门：测绘开始', 'info');
  logLine(state.log, '这片星域是暗的 — 发声呐，让回声画图', 'info');
  primeAudio();
}

function endMission(won, reason) {
  state.screen = won ? 'complete' : 'gameover';
  state.endReason = reason;
  if (won) {
    state.score += SCORE.returnBonus;
    playHomecoming();
    logLine(state.log, '返回星门：任务完成', 'good');
  }
  const best = state.best;
  if (!best || state.score > best.score) {
    state.best = { score: state.score, discovered: state.discovered };
    saveBest(state.best);
  }
}

function buyUpgrade(index) {
  const up = state.upgrades[index];
  if (!up || state.upgradesOwned.has(up.id)) return;
  if (!Object.entries(up.cost).every(([k, v]) => (state.hold[k] || 0) >= v)) return;
  for (const [k, v] of Object.entries(up.cost)) state.hold[k] -= v;
  up.apply(state);
  state.upgradesOwned.add(up.id);
  logLine(state.log, `升级：${up.cn} 已安装`, 'good');
}

function update(dt) {
  state.elapsed += dt;
  const world = state.world;
  updateWorld(world, dt);
  state.now = world.time;

  // Solar flares: a warning, then the ping hears half as far.
  const flare = state.flare;
  if (flare.phase === 'none' && state.now >= flare.nextAt) {
    flare.phase = 'warn';
    flare.until = state.now + FLARE.warn;
    logLine(state.log, '警告：太阳耀斑来袭', 'warn');
    playWarning();
  } else if (flare.phase === 'warn' && state.now >= flare.until) {
    flare.phase = 'active';
    flare.until = state.now + FLARE.length;
  } else if (flare.phase === 'active' && state.now >= flare.until) {
    flare.phase = 'none';
    flare.nextAt = state.now + FLARE.every;
    logLine(state.log, '耀斑过去了，声呐恢复', 'info');
  }
  const flareActive = flare.phase === 'active';

  const speed = updateShip(state.ship, input, world, dt);
  updateScan(state.scan, world, state.now, dt);

  // Collisions: planets, rocks and the sun all bite.
  const ship = state.ship;
  for (const p of world.planets) {
    const dmg = collideWith(ship, p);
    if (dmg > 0) {
      logLine(state.log, `撞上 ${p.name}：船体 -${dmg}`, 'warn');
      playThud();
    }
  }
  for (const rock of world.rocks) {
    const dmg = collideWith(ship, rock);
    if (dmg > 0) {
      logLine(state.log, `撞上小行星：船体 -${dmg}`, 'warn');
      playThud();
    }
  }
  if (dist(ship.x, ship.y, 0, 0) < 150 + 14) {
    ship.hull = 0; // the sun is not a landing site
    logLine(state.log, '坠入恒星', 'warn');
  }

  // Camera follows the skiff, eased.
  const cam = state.camera;
  cam.x += (ship.x - cam.x) * Math.min(1, dt * 3.2);
  cam.y += (ship.y - cam.y) * Math.min(1, dt * 3.2);

  // Queued actions.
  if (input.pingQueued) {
    input.pingQueued = false;
    const wave = firePing(state.scan, ship, state.now, ship.pingRadiusMul, flareActive);
    if (wave) playPing();
  }
  if (input.surveyQueued) {
    input.surveyQueued = false;
    const target = surveyTarget(ship, world, state.now);
    if (target && target.slowEnough) {
      const result = survey(state, target);
      if (result) {
        const { body, gained, score, note, events } = result;
        state.banner = {
          text: `发现：${body.name} · ${body.cn}`,
          sub: note ? `${note} · +${score} 分` : `${gained.name} ×${gained.amount} 已入舱 · +${score} 分`,
          until: state.now + 3.2,
        };
        if (gained) logLine(state.log, `勘测 ${body.name}：${gained.name} ×${gained.amount}`, 'find');
        else logLine(state.log, `勘测 ${body.name} · ${body.cn}`, 'find');
        for (const ev of events || []) logLine(state.log, ev.text, ev.kind);
        if (body.relic) logLine(state.log, '古代遗物：声呐范围提升', 'good');
        playDiscovery();
      }
    } else if (target) {
      logLine(state.log, '太快了 — 减速再勘测', 'warn');
    }
  }
  if (input.upgradeQueued) {
    input.upgradeQueued = false;
    if (ship.docked) state.showUpgrades = !state.showUpgrades;
  }
  if (input.muteQueued) {
    input.muteQueued = false;
    state.muted = toggleMute();
  }

  // Number keys buy upgrades while the dock panel is open.
  if (state.showUpgrades && ship.docked) {
    for (let i = 0; i < 3; i++) {
      if (input[`buy${i}`]) {
        input[`buy${i}`] = false;
        buyUpgrade(i);
      }
    }
  }

  state.surveyTarget = surveyTarget(ship, world, state.now);

  // The clock and the hull decide the ending.
  state.timeLeft = MISSION_SECONDS - state.now;
  if (state.discovered >= 7 && ship.docked) {
    endMission(true, '');
  } else if (ship.hull <= 0) {
    endMission(false, '船体损毁 — 测绘艇在星尘中解体。');
  } else if (ship.fuel <= 0 && speed < 12 && !ship.skimming) {
    endMission(false, '燃料耗尽 — 你漂在暗处，等救援。');
  } else if (state.timeLeft <= 0) {
    endMission(false, '星门窗口关闭 — 回家的路断了。');
  }
}

function frame(nowMs) {
  requestAnimationFrame(frame);
  const now = nowMs / 1000;
  if (frame.last === undefined) frame.last = now;
  let dt = Math.min(0.05, now - frame.last);
  frame.last = now;

  if (!frozen) {
    if (input.startQueued) {
      input.startQueued = false;
      primeAudio();
      if (state.screen === 'title' || state.screen === 'complete' || state.screen === 'gameover') startMission();
    }
    if (input.pauseQueued) {
      input.pauseQueued = false;
      if (state.screen === 'playing') state.screen = 'paused';
      else if (state.screen === 'paused') state.screen = 'playing';
    }
    if (input.mouse.clicked) {
      input.mouse.clicked = false;
      primeAudio();
      if (state.screen === 'title' || state.screen === 'complete' || state.screen === 'gameover') startMission();
    }
    if (state.screen === 'playing') update(dt);
    else if (state.screen === 'title') {
      state.elapsed += dt;
      updateWorld(state.world, dt);
      state.now = state.world.time;
      state.camera.x += (state.ship.x - state.camera.x) * Math.min(1, dt * 1.2);
      state.camera.y += (state.ship.y - state.camera.y) * Math.min(1, dt * 1.2);
    }
  }

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (state.screen === 'title') {
    drawTitle(ctx, state);
  } else if (state.screen === 'complete' || state.screen === 'gameover') {
    drawEnd(ctx, state, state.screen === 'complete');
  } else {
    drawWorld(ctx, state);
    drawHUD(ctx, state);
    if (state.screen === 'paused') drawPaused(ctx);
  }
}

// Number keys 1-3 are read here so the loop can spend them once.
window.addEventListener('keydown', (e) => {
  if (e.code === 'Digit1') input.buy0 = true;
  if (e.code === 'Digit2') input.buy1 = true;
  if (e.code === 'Digit3') input.buy2 = true;
});

requestAnimationFrame(frame);
