// Portal: the outgoing slide becomes a flat card that flies into a place inside the incoming scene
// (a sheet on a table, a screen on a wall). The incoming scene names that place by exposing
// portal.in(state) -> { c: [[x, y] x 4] clip-space corners (top-left, top-right, bottom-right,
// bottom-left), a: card opacity 0..1, shade: brightness multiplier }.

import * as THREE from 'three';
import { ease, lerp, invLerp, smooth } from '../ease.js';

const PORTAL_SECONDS = 3.0;
const FULL_SCREEN = [[-1, 1], [1, 1], [1, -1], [-1, -1]];
const TRAVEL_END = 0.94; // the card arrives slightly before the end, then melts into the scene
const MELT_FROM = 0.8;
const DEFAULT_SHRINK = 0.42;
const DEFAULT_TILT = 0.25;

const FRAGMENT = `
uniform sampler2D tA;
uniform sampler2D tB;
uniform mat3 uInverse;
uniform float uAlpha;
uniform float uShade;
void main() {
  vec3 q = uInverse * vec3(vUv * 2.0 - 1.0, 1.0);
  vec2 uv = q.xy / q.z;
  vec2 g = fwidth(uv) + 1e-6;
  vec2 lo = uv / g;
  vec2 hi = (1.0 - uv) / g;
  float cover = clamp(min(min(lo.x, lo.y), min(hi.x, hi.y)) + 0.5, 0.0, 1.0) * step(1e-6, q.z);
  vec3 card = texture(tA, clamp(uv, 0.0, 1.0)).rgb * uShade;
  vec3 scene = texture(tB, vUv).rgb;
  o = vec4(mix(scene, card, cover * uAlpha), 1.0);
}`;

// Projective map from the unit square to a quad (Heckbert). Corners: bl, br, tr, tl.
function squareToQuad([x0, y0], [x1, y1], [x2, y2], [x3, y3]) {
  const dx1 = x1 - x2;
  const dx2 = x3 - x2;
  const dx3 = x0 - x1 + x2 - x3;
  const dy1 = y1 - y2;
  const dy2 = y3 - y2;
  const dy3 = y0 - y1 + y2 - y3;
  const det = dx1 * dy2 - dx2 * dy1 || 1e-9;
  const g = (dx3 * dy2 - dx2 * dy3) / det;
  const h = (dx1 * dy3 - dx3 * dy1) / det;
  return new THREE.Matrix3().set(
    x1 - x0 + g * x1, x3 - x0 + h * x3, x0,
    y1 - y0 + g * y1, y3 - y0 + h * y3, y0,
    g, h, 1,
  );
}

// A card that shrinks and tips back, for scenes that do not name a landing place.
function defaultCorners(t) {
  const scale = lerp(1, DEFAULT_SHRINK, t);
  const tilt = DEFAULT_TILT * t;
  return FULL_SCREEN.map(([x, y]) => [x * scale * (1 - tilt * y), y * scale * (1 - tilt * 0.5) - tilt * 0.3]);
}

function createPortal(ctx, landing) {
  const pass = ctx.gfx.pass(FRAGMENT, { tA: null, tB: null, uInverse: new THREE.Matrix3(), uAlpha: 1, uShade: 1 });
  return {
    render({ A, B, p, out, a, b, sa, sb }) {
      if (p <= 0) return ctx.gfx.copy(A, out);
      if (p >= 1) return ctx.gfx.copy(B, out);
      const travel = ease.io3(invLerp(0, TRAVEL_END, p));
      const place = landing({ a, b, sa, sb });
      const target = place ? place.c : defaultCorners(travel);
      const corners = FULL_SCREEN.map(([x, y], i) => [lerp(x, target[i][0], travel), lerp(y, target[i][1], travel)]);
      const [tl, tr, br, bl] = corners;
      pass.u.uInverse.value.copy(squareToQuad(bl, br, tr, tl)).invert();
      pass.u.tA.value = A.texture;
      pass.u.tB.value = B.texture;
      pass.u.uAlpha.value = (place?.a ?? 1) * (1 - smooth(invLerp(MELT_FROM, 1, p)));
      pass.u.uShade.value = lerp(1, place?.shade ?? 1, travel);
      pass.render(out);
    },
  };
}

// The outgoing slide lands inside the incoming scene.
export const portalIn = {
  dur: PORTAL_SECONDS,
  create: (ctx) => createPortal(ctx, ({ b, sb }) => b.inst.portal?.in?.(sb)),
};
