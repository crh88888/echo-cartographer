// audio.js — all sound is synthesized with WebAudio: no audio files, no network.
// Every call is guarded, so a browser without sound (or a headless one) just
// plays silent and the game never breaks.

let ctx = null;
let muted = false;

function audioCtx() {
  if (ctx) return ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  } catch {
    return null;
  }
  return ctx;
}

// Prime the context from a user gesture; silent until then.
export function primeAudio() {
  const c = audioCtx();
  if (c && c.state === 'suspended') c.resume().catch(() => {});
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

export function isMuted() {
  return muted;
}

function tone(freq, dur, type = 'sine', gain = 0.08, slideTo = null) {
  if (muted) return;
  const c = audioCtx();
  if (!c) return;
  try {
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, c.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, c.currentTime + dur);
    g.gain.setValueAtTime(gain, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);
    osc.connect(g);
    g.connect(c.destination);
    osc.start();
    osc.stop(c.currentTime + dur);
  } catch {
    // Sound is garnish; a failure here never stops the game.
  }
}

// The ping: a low sonar blip that falls away.
export function playPing() {
  tone(620, 0.5, 'sine', 0.07, 180);
}

// The discovery: two notes, a small arrival.
export function playDiscovery() {
  tone(523, 0.18, 'triangle', 0.09);
  setTimeout(() => tone(784, 0.3, 'triangle', 0.09), 110);
}

// The bump: a dull thud.
export function playThud() {
  tone(120, 0.16, 'square', 0.06, 60);
}

// The flare warning: a rising edge.
export function playWarning() {
  tone(330, 0.4, 'sawtooth', 0.04, 660);
}

// The return home: a quiet major chord, one note at a time.
export function playHomecoming() {
  [392, 494, 587].forEach((f, i) => setTimeout(() => tone(f, 0.5, 'triangle', 0.08), i * 140));
}
