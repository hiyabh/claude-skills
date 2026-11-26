// Frame planning and capture: which frames to grab, and the in-page code that grabs and measures them.

const POST_BEAT_SECONDS = 0.8;
const LONG_BEAT_SECONDS = 6;
const LONG_BEAT_STEP = 2;
export const TRANSITION_STEPS = [0.25, 0.5, 0.75];
const BLANK_LUMA_VARIANCE = 2;
const JPEG_QUALITY = 0.9;

const round1 = (n) => Math.round(n * 10) / 10;

function beatTimes(beat) {
  const delay = beat.delay || 0;
  const times = new Set([round1(delay + 0.5 * beat.dur)]);
  if (beat.dur > LONG_BEAT_SECONDS) {
    for (let s = LONG_BEAT_STEP; s < beat.dur; s += LONG_BEAT_STEP) times.add(round1(delay + s));
  }
  const final = round1(delay + beat.dur + POST_BEAT_SECONDS);
  times.add(final);
  return { times: [...times].sort((a, b) => a - b), final };
}

/** Frames for one scene: mid-beat, post-beat hold (the "final" frame) and every 2 s inside long beats. */
export function planBeatFrames(scene) {
  const frames = [];
  scene.beats.forEach((beat, b) => {
    const { times, final } = beatTimes(beat);
    for (const t of times) {
      frames.push({ kind: 'beat', scene: scene.id, beat: b, t, final: t === final, label: `${scene.id}  b${b}  t=${t}s` });
    }
  });
  return frames;
}

export function planTransition(prev, scene, p) {
  return { kind: 'trans', scene: scene.id, p, label: `${prev.id} -> ${scene.id}  p=${p.toFixed(2)}` };
}

// The two functions below are serialised and run inside the page (no Node scope available).
function measureCanvas(canvas, threshold) {
  const small = document.createElement('canvas');
  small.width = 64;
  small.height = 36;
  const ctx = small.getContext('2d');
  ctx.drawImage(canvas, 0, 0, 64, 36);
  const px = ctx.getImageData(0, 0, 64, 36).data;
  const luma = [];
  for (let i = 0; i < px.length; i += 4) luma.push(0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2]);
  const mean = luma.reduce((a, b) => a + b, 0) / luma.length;
  const variance = luma.reduce((a, b) => a + (b - mean) ** 2, 0) / luma.length;
  return { variance, blank: !(variance >= threshold) };
}

async function grabFrame({ call, quality, threshold }) {
  const test = window.__deck.test;
  try {
    if (call.kind === 'beat') await test.seek(call.scene, call.beat, call.t);
    else await test.trans(call.scene, call.p);
    const canvas = document.getElementById('stage');
    const m = measureCanvas(canvas, threshold);
    return { url: canvas.toDataURL('image/jpeg', quality), variance: m.variance, blank: m.blank };
  } catch (err) {
    return { url: null, variance: NaN, blank: true, error: String((err && err.message) || err) };
  }
}

/** Renders one frame through the deck test API and returns { url, variance, blank, error? }. */
export async function capture(page, call) {
  const args = JSON.stringify({ call, quality: JPEG_QUALITY, threshold: BLANK_LUMA_VARIANCE });
  return page.evaluate(`(async () => { ${measureCanvas}\n${grabFrame}\nreturn grabFrame(${args}); })()`);
}

export function describeBlank(call, shot) {
  const where = call.kind === 'beat' ? `b${call.beat} t=${call.t}s` : `transition p=${call.p}`;
  return `${where} variance=${shot.variance}${shot.error ? ` error=${shot.error}` : ''}`;
}
