// Maths vocabulary shared by the engine, transitions and scenes.

export const TAU = Math.PI * 2;

export const clamp = (x, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const invLerp = (a, b, x) => clamp((x - a) / (b - a || 1e-9));
export const remap = (x, a, b, c, d) => lerp(c, d, invLerp(a, b, x));
export const smooth = (x) => {
  const t = clamp(x);
  return t * t * (3 - 2 * t);
};

// Frame-rate independent smoothing factor: value += (target - value) * damp(rate, dt).
export const damp = (rate, dt) => 1 - Math.exp(-rate * dt);

const BACK_OVERSHOOT = 1.4;
const SPRING_FREQ = 1.6;
const SPRING_DECAY = 5;
const EXPO_STEEPNESS = 10;

const inPow = (n) => (t) => Math.pow(clamp(t), n);
const outPow = (n) => (t) => 1 - Math.pow(1 - clamp(t), n);
const ioPow = (n) => (t) => {
  const x = clamp(t);
  return x < 0.5 ? Math.pow(2 * x, n) / 2 : 1 - Math.pow(2 - 2 * x, n) / 2;
};

const ioExpo = (t) => {
  const x = clamp(t);
  if (x <= 0 || x >= 1) return x;
  return x < 0.5
    ? Math.pow(2, 2 * EXPO_STEEPNESS * x - EXPO_STEEPNESS) / 2
    : (2 - Math.pow(2, -2 * EXPO_STEEPNESS * x + EXPO_STEEPNESS)) / 2;
};

export const ease = {
  lin: (t) => clamp(t),
  in2: inPow(2), out2: outPow(2), io2: ioPow(2),
  in3: inPow(3), out3: outPow(3), io3: ioPow(3),
  in4: inPow(4), out4: outPow(4), io4: ioPow(4),
  in5: inPow(5), out5: outPow(5), io5: ioPow(5),
  outExpo: (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -EXPO_STEEPNESS * clamp(t))),
  inExpo: (t) => (t <= 0 ? 0 : Math.pow(2, EXPO_STEEPNESS * (clamp(t) - 1))),
  ioExpo,
  outBack: (t, k = BACK_OVERSHOOT) => {
    const x = clamp(t) - 1;
    return 1 + (k + 1) * x * x * x + k * x * x;
  },
  spring: (t, freq = SPRING_FREQ, decay = SPRING_DECAY) => {
    const x = clamp(t);
    return 1 - Math.exp(-decay * x) * Math.cos(TAU * freq * x) * (1 - x);
  },
};

// Deterministic PRNG (mulberry32) so scenes look identical on every run and in QA.
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const HASH_FREQ = 127.1;
const HASH_AMP = 43758.5453;
const hash1 = (n) => {
  const s = Math.sin(n * HASH_FREQ) * HASH_AMP;
  return (s - Math.floor(s)) * 2 - 1;
};

// Smooth 1D value noise in [-1, 1]; used for hand-held camera drift.
export function noise1(x) {
  const i = Math.floor(x);
  return lerp(hash1(i), hash1(i + 1), smooth(x - i));
}

export function hexToRgb(hex) {
  const n = parseInt(hex.replace('#', ''), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

const hermite = (p0, m0, p1, m1, t) => {
  const t2 = t * t;
  const t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * p0 + (t3 - 2 * t2 + t) * m0 + (-2 * t3 + 3 * t2) * p1 + (t3 - t2) * m1;
};

const tangent = (keys, i, c) => {
  const prev = keys[Math.max(0, i - 1)];
  const next = keys[Math.min(keys.length - 1, i + 1)];
  const span = next[0] - prev[0] || 1;
  return (next[1][c] - prev[1][c]) / span;
};

// Keyframe track: keys = [[time, value | number[]], ...] sorted by time.
// Returns sample(t) with Catmull-Rom tangents and zero tangents at both ends, so camera moves
// ease out of and into rest.
export function track(rawKeys) {
  const keys = rawKeys.map(([t, v]) => [t, Array.isArray(v) ? v : [v]]);
  const scalar = !Array.isArray(rawKeys[0][1]);
  const size = keys[0][1].length;
  const last = keys.length - 1;
  return (t) => {
    const x = clamp(t, keys[0][0], keys[last][0]);
    let i = 0;
    while (i < last - 1 && x > keys[i + 1][0]) i++;
    const [t0, v0] = keys[i];
    const [t1, v1] = keys[Math.min(last, i + 1)];
    const span = t1 - t0 || 1;
    const u = (x - t0) / span;
    const out = new Array(size);
    for (let c = 0; c < size; c++) {
      const m0 = i === 0 ? 0 : tangent(keys, i, c) * span;
      const m1 = i + 1 >= last ? 0 : tangent(keys, i + 1, c) * span;
      out[c] = hermite(v0[c], m0, v1[c], m1, u);
    }
    return scalar ? out[0] : out;
  };
}
