const WINDOW_SEC = 0.12;
const MAX_IN_WINDOW = 24;
const KEEP_SEC = 4;

// Judges by scheduled time so delayed hits are limited where they will sound.
export function makeLimiter() {
  let stamps = [];
  const lastByName = new Map();
  return {
    allow(name, when, minGap = 0, now = when) {
      stamps = stamps.filter((s) => s > now - KEEP_SEC);
      if (stamps.filter((s) => Math.abs(s - when) < WINDOW_SEC).length >= MAX_IN_WINDOW) return false;
      const last = lastByName.get(name);
      if (last !== undefined && Math.abs(when - last) < minGap) return false;
      lastByName.set(name, when);
      stamps.push(when);
      return true;
    },
  };
}
