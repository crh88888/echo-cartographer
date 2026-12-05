// log.js — the discovery log: every find, warning and decision, in the order
// it happened, newest first. The log is what the mission brings home.

export function createLog() {
  return { entries: [] };
}

// Add one line. `kind` picks its colour: find, warn, info, good.
export function logLine(log, text, kind = 'info') {
  log.entries.unshift({ text, kind, at: performance.now() });
  if (log.entries.length > 40) log.entries.length = 40;
}

// The lines the HUD shows: the freshest few.
export function recentLines(log, count = 6) {
  return log.entries.slice(0, count);
}
