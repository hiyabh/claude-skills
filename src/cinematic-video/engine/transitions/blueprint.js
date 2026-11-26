// Blueprint: the outgoing scene drains into drafting paper, the incoming scene is drawn as white
// line work by a moving front, then its real colour floods in behind the lines.

import * as THREE from 'three';
import { HASH, NOISE, COLOR } from '../glsl/index.js';

const BLUEPRINT_SECONDS = 3.2;

const FRAGMENT = `
uniform sampler2D tA;
uniform sampler2D tB;
uniform vec2 uTexel;
uniform float uP;
${HASH}
${NOISE}
${COLOR}
const vec3 PAPER = vec3(0.055, 0.19, 0.42);
const vec3 INK = vec3(0.86, 0.93, 1.0);
const float GRID_MINOR = 54.0;
const float GRID_MAJOR = 5.0;

float edges(sampler2D tex, vec2 uv) {
  vec2 d = uTexel * 1.5;
  float l = luma(texture(tex, uv - vec2(d.x, 0.0)).rgb);
  float r = luma(texture(tex, uv + vec2(d.x, 0.0)).rgb);
  float t = luma(texture(tex, uv + vec2(0.0, d.y)).rgb);
  float b = luma(texture(tex, uv - vec2(0.0, d.y)).rgb);
  return smoothstep(0.02, 0.16, length(vec2(r - l, t - b)));
}
float gridLines(vec2 uv) {
  vec2 cell = uv * vec2(uRes.x / uRes.y, 1.0) * GRID_MINOR;
  vec2 minor = abs(fract(cell) - 0.5);
  vec2 major = abs(fract(cell / GRID_MAJOR) - 0.5) * GRID_MAJOR;
  float fine = 1.0 - smoothstep(0.46, 0.5, max(minor.x, minor.y));
  float bold = 1.0 - smoothstep(GRID_MAJOR * 0.5 - 0.06, GRID_MAJOR * 0.5, max(major.x, major.y));
  return 0.05 * (1.0 - fine) + 0.1 * (1.0 - bold);
}
void main() {
  vec3 a = texture(tA, vUv).rgb;
  vec3 b = texture(tB, vUv).rgb;
  // The drafting front sweeps diagonally with a hand-drawn wobble.
  float along = (vUv.x * 0.6 + (1.0 - vUv.y) * 0.4) + (fbm(vUv * 5.0) - 0.5) * 0.16;
  float toPaper = smoothstep(0.0, 0.36, uP);
  float drawn = smoothstep(along - 0.08, along + 0.02, (uP - 0.2) * 1.9);
  float filled = smoothstep(along - 0.1, along + 0.1, (uP - 0.52) * 2.4);

  vec3 paper = PAPER * (0.9 + 0.2 * fbm(vUv * vec2(uRes.x / uRes.y, 1.0) * 220.0)) + gridLines(vUv);
  vec3 c = mix(a, paper, toPaper);
  c = mix(c, INK, edges(tA, vUv) * toPaper * (1.0 - drawn) * 0.55);
  c = mix(c, INK, edges(tB, vUv) * drawn * (1.0 - filled) * 0.95);
  c = mix(c, b, filled);
  o = vec4(c, 1.0);
}`;

export const blueprint = {
  dur: BLUEPRINT_SECONDS,
  create(ctx) {
    const pass = ctx.gfx.pass(FRAGMENT, { tA: null, tB: null, uTexel: new THREE.Vector2(), uP: 0 });
    return {
      render({ A, B, p, out }) {
        if (p <= 0) return ctx.gfx.copy(A, out);
        if (p >= 1) return ctx.gfx.copy(B, out);
        pass.u.tA.value = A.texture;
        pass.u.tB.value = B.texture;
        pass.u.uTexel.value.set(1 / A.width, 1 / A.height);
        pass.u.uP.value = p;
        pass.render(out);
      },
    };
  },
};
