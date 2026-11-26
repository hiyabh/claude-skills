// Filmic finish shared by every scene: bloom pyramid, exposure, tone mapping, grade, vignette, grain.
// Scenes render linear HDR and call gfx.post(src, dst, options); dst then holds display-ready sRGB.

import * as THREE from 'three';
import { HASH, COLOR, POST, splitPasses } from '../glsl/index.js';
import { hexToRgb } from '../ease.js';

const BLOOM_LEVELS = 5;
const BLOOM_SPREAD = 1.0;
const TONES = { none: 0, aces: 1, soft: 2 };
const FROZEN_GRAIN_SEED = 0.37; // film mode: a still grain pattern, which video codecs compress well

const DEFAULTS = {
  exposure: 1, bloom: 0.3, threshold: 1, tone: 'aces', contrast: 1, saturation: 1,
  vignette: 0.15, grain: 0.02, fade: 0, fadeColor: '#000000', lift: [0, 0, 0], gain: [1, 1, 1],
};

function createBloom(gfx, passes) {
  const chain = [];
  for (let i = 0; i < BLOOM_LEVELS; i++) chain.push(gfx.target({ scale: 1 / (2 << i) }));
  const down = gfx.pass(HASH + passes.down, { tSrc: null, uTexel: new THREE.Vector2(), uThreshold: 1, uFirst: 0 });
  const up = gfx.pass(passes.up, { tSrc: null, uTexel: new THREE.Vector2(), uSpread: BLOOM_SPREAD },
    { blending: THREE.AdditiveBlending });

  return (src, threshold) => {
    let from = src;
    chain.forEach((level, i) => {
      down.u.tSrc.value = from.texture;
      down.u.uTexel.value.set(1 / from.width, 1 / from.height);
      down.u.uThreshold.value = threshold;
      down.u.uFirst.value = i === 0 ? 1 : 0;
      down.render(level);
      from = level;
    });
    for (let i = BLOOM_LEVELS - 1; i > 0; i--) {
      up.u.tSrc.value = chain[i].texture;
      up.u.uTexel.value.set(1 / chain[i].width, 1 / chain[i].height);
      up.render(chain[i - 1]);
    }
    return chain[0];
  };
}

function createGrade(gfx, passes) {
  return gfx.pass(HASH + COLOR + passes.grade, {
    tSrc: null, tBloom: null, uExposure: 1, uBloom: 0, uTone: 1, uContrast: 1, uSaturation: 1,
    uVignette: 0, uGrain: 0, uGrainSeed: 0, uFade: 0,
    uLift: new THREE.Vector3(), uGain: new THREE.Vector3(1, 1, 1), uFadeColor: new THREE.Vector3(),
  });
}

function applyOptions(u, o) {
  u.uExposure.value = o.exposure;
  u.uBloom.value = o.bloom;
  u.uTone.value = TONES[o.tone] ?? TONES.aces;
  u.uContrast.value = o.contrast;
  u.uSaturation.value = o.saturation;
  u.uVignette.value = o.vignette;
  u.uGrain.value = o.grain;
  u.uFade.value = o.fade;
  u.uLift.value.fromArray(o.lift);
  u.uGain.value.fromArray(o.gain);
  u.uFadeColor.value.fromArray(hexToRgb(o.fadeColor));
}

export function installPost(gfx) {
  const passes = splitPasses(POST);
  const bloom = createBloom(gfx, passes);
  const grade = createGrade(gfx, passes);
  const present = gfx.pass(HASH + passes.present, { tSrc: null, uBlack: 0 });

  gfx.post = (src, dst, options = {}) => {
    const o = { ...DEFAULTS, ...options };
    grade.u.tSrc.value = src.texture;
    grade.u.tBloom.value = bloom(src, o.threshold).texture;
    applyOptions(grade.u, o);
    grade.u.uGrainSeed.value = gfx.frozenGrain ? FROZEN_GRAIN_SEED : gfx.time;
    grade.render(dst);
  };

  // Last step of every frame: upscale to the canvas, apply the black-screen toggle, dither.
  gfx.present = (src, black = 0) => {
    present.u.tSrc.value = src.texture;
    present.u.uBlack.value = black;
    present.render(null);
  };
}
