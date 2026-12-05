// input.js — keyboard and mouse, kept in one place so the game loop never
// reads the DOM directly. Arrow keys and WASD thrust, Space (or a click)
// fires the ping, E surveys, U upgrades at the Gate, P pauses, M mutes.

export function createInput() {
  return {
    up: false, down: false, left: false, right: false,
    pingQueued: false, // set on keydown / click, eaten by the loop once
    surveyQueued: false,
    upgradeQueued: false,
    pauseQueued: false,
    muteQueued: false,
    startQueued: false,
    mouse: { x: 0, y: 0, clicked: false },
  };
}

const KEYMAP = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
};

export function attachInput(input, canvas) {
  window.addEventListener('keydown', (e) => {
    if (e.code in KEYMAP) {
      input[KEYMAP[e.code]] = true;
      e.preventDefault();
    } else if (e.code === 'Space') {
      input.pingQueued = true;
      e.preventDefault();
    } else if (e.code === 'KeyE') {
      input.surveyQueued = true;
    } else if (e.code === 'KeyU') {
      input.upgradeQueued = true;
    } else if (e.code === 'KeyP' || e.code === 'Escape') {
      input.pauseQueued = true;
    } else if (e.code === 'KeyM') {
      input.muteQueued = true;
    } else if (e.code === 'Enter') {
      input.startQueued = true;
    }
  });
  window.addEventListener('keyup', (e) => {
    if (e.code in KEYMAP) input[KEYMAP[e.code]] = false;
  });
  canvas.addEventListener('pointerdown', (e) => {
    const rect = canvas.getBoundingClientRect();
    input.mouse.x = ((e.clientX - rect.left) / rect.width) * canvas.width;
    input.mouse.y = ((e.clientY - rect.top) / rect.height) * canvas.height;
    input.mouse.clicked = true;
    input.pingQueued = true;
  });
  // Keep the keys from sticking when the window loses focus mid-flight.
  window.addEventListener('blur', () => {
    input.up = input.down = input.left = input.right = false;
  });
}
