// Procedural sky backdrop: gradient, sun with haze, soft drifting clouds, optional stars. Drawn as a
// full-screen pass into the HDR target before the 3D world; colours are linear and may exceed 1.

import * as THREE from 'three';
import { HASH, NOISE } from '@cdeck';

const FRAGMENT = `
uniform mat4 uInvViewProj;
uniform vec3 uCamPos;
uniform vec3 uSunDir;
uniform vec3 uZenith;
uniform vec3 uHorizon;
uniform vec3 uGround;
uniform vec3 uSunColor;
uniform float uSunDisc;
uniform float uClouds;
uniform float uStars;
${HASH}
${NOISE}
const float CLOUD_HEIGHT = 1.0;
const float CLOUD_SCALE = 0.42;
const float STAR_GRID = 520.0;
void main() {
  vec4 world = uInvViewProj * vec4(vUv * 2.0 - 1.0, 1.0, 1.0);
  vec3 rd = normalize(world.xyz / world.w - uCamPos);
  float up = rd.y;
  float sun = max(dot(rd, uSunDir), 0.0);

  vec3 c = mix(uHorizon, uZenith, pow(clamp(up, 0.0, 1.0), 0.45));
  c = mix(c, uGround, smoothstep(0.0, -0.1, up));
  float low = exp(-max(up, 0.0) * 4.5); // the glow hugs the horizon instead of flooding the sky
  c += uSunColor * (pow(sun, 6.0) * 0.3 * low + pow(sun, 40.0) * 0.7 * low + pow(sun, 1400.0) * 14.0 * uSunDisc);
  c += uSunColor * 0.5 * exp(-abs(up) * 9.0) * (0.05 + 0.95 * pow(sun, 3.0));

  vec2 plane = rd.xz / max(up, 0.03) * CLOUD_HEIGHT;
  float density = fbm(plane * CLOUD_SCALE + vec2(uTime * 0.006, 0.0));
  float cover = smoothstep(0.46, 0.78, density) * smoothstep(0.03, 0.3, up) * uClouds;
  vec3 cloud = mix(uHorizon * 1.15, uSunColor * 1.6, pow(sun, 3.0)) * (0.55 + 0.45 * density);
  c = mix(c, cloud, cover * 0.75);

  vec3 cell = floor(rd * STAR_GRID);
  float star = step(0.9993, hash13(cell)) * smoothstep(0.06, 0.45, up) * (1.0 - cover);
  c += star * uStars * (0.3 + 0.7 * hash13(cell + 7.0)) * vec3(0.9, 1.0, 1.25);

  o = vec4(max(c, 0.0), 1.0);
}`;

const colour = (hex, intensity = 1) => new THREE.Color(hex).multiplyScalar(intensity);

export function createSky(ctx) {
  const inverse = new THREE.Matrix4();
  const pass = ctx.gfx.pass(FRAGMENT, {
    uInvViewProj: new THREE.Matrix4(), uCamPos: new THREE.Vector3(), uSunDir: new THREE.Vector3(0, 0.2, -1),
    uZenith: colour('#0b1a3a'), uHorizon: colour('#c9865a'), uGround: colour('#1a1410'),
    uSunColor: colour('#ffb070'), uSunDisc: 1, uClouds: 0.6, uStars: 0,
  });

  return {
    // look: { zenith, horizon, ground, sunColor: hex strings; sunPower, sunDisc, clouds, stars: numbers; sunDir: Vector3 }
    set(look) {
      const u = pass.u;
      if (look.zenith) u.uZenith.value.copy(colour(look.zenith));
      if (look.horizon) u.uHorizon.value.copy(colour(look.horizon));
      if (look.ground) u.uGround.value.copy(colour(look.ground));
      if (look.sunColor) u.uSunColor.value.copy(colour(look.sunColor, look.sunPower ?? 1));
      if (look.sunDir) u.uSunDir.value.copy(look.sunDir).normalize();
      if (look.sunDisc !== undefined) u.uSunDisc.value = look.sunDisc;
      if (look.clouds !== undefined) u.uClouds.value = look.clouds;
      if (look.stars !== undefined) u.uStars.value = look.stars;
    },
    uniforms: pass.u,
    render(target, camera) {
      camera.updateMatrixWorld();
      inverse.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse);
      pass.u.uInvViewProj.value.copy(inverse);
      pass.u.uCamPos.value.setFromMatrixPosition(camera.matrixWorld);
      pass.render(target);
    },
  };
}
