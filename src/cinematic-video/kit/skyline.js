// A procedural city: instanced boxes with shader-drawn window grids, sun and sky shading, and distance
// haze. Used as a far skyline behind a hero object, or as the subject of a wide aerial scene.

import * as THREE from 'three';
import { rng, lerp } from '@cdeck';

const VERTEX = `
attribute float aSeed;
varying vec3 vWorld;
varying vec3 vNormalW;
varying float vSeed;
void main() {
  vec4 world = modelMatrix * instanceMatrix * vec4(position, 1.0);
  vWorld = world.xyz;
  vNormalW = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
  vSeed = aSeed;
  gl_Position = projectionMatrix * viewMatrix * world;
}`;

const FRAGMENT = `
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform vec3 uSkyColor;
uniform vec3 uBody;
uniform vec3 uWindow;
uniform vec3 uFogColor;
uniform float uFogDensity;
uniform float uLit;
varying vec3 vWorld;
varying vec3 vNormalW;
varying float vSeed;
const vec2 CELL = vec2(2.4, 3.2);
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main() {
  vec3 n = normalize(vNormalW);
  float wall = 1.0 - abs(n.y);
  vec2 uv = vec2(dot(vWorld.xz, vec2(-n.z, n.x)), vWorld.y) / CELL;
  vec2 cell = floor(uv) + vSeed * 91.0;
  vec2 f = fract(uv);
  // Fade the grid out where a window is smaller than a pixel, so far towers do not shimmer.
  float keep = 1.0 - smoothstep(0.22, 0.6, max(fwidth(uv.x), fwidth(uv.y)));
  float pane = step(0.16, f.x) * step(f.x, 0.84) * step(0.22, f.y) * step(f.y, 0.82) * wall * keep;
  float on = step(1.0 - uLit, hash(cell));

  float sun = max(dot(n, uSunDir), 0.0);
  vec3 c = uBody * mix(0.75, 1.15, hash(vec2(vSeed, 3.0))) * (uSkyColor * (0.55 + 0.45 * n.y) + uSunColor * sun);
  c = mix(c, c * 0.3 + uSkyColor * 0.35, pane);
  c += uWindow * pane * on * (0.5 + hash(cell.yx));
  c += uWindow * uLit * 0.28 * wall * (1.0 - keep);
  c *= mix(0.55, 1.0, smoothstep(0.0, 9.0, vWorld.y));

  float haze = 1.0 - exp(-pow(length(vWorld - cameraPosition) * uFogDensity, 2.0));
  gl_FragColor = vec4(mix(c, uFogColor, haze), 1.0);
}`;

const DEFAULTS = {
  count: 240, seed: 3, innerRadius: 110, outerRadius: 320, minHeight: 9, maxHeight: 64,
  minWidth: 10, maxWidth: 26, centre: [0, 0], clear: null, towers: [],
};

function towerMatrices(options) {
  const random = rng(options.seed);
  const matrices = [];
  const seeds = [];
  const quat = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  while (matrices.length < options.count) {
    const angle = random() * Math.PI * 2;
    const radius = lerp(options.innerRadius, options.outerRadius, Math.sqrt(random()));
    const x = options.centre[0] + Math.cos(angle) * radius;
    const z = options.centre[1] + Math.sin(angle) * radius;
    const height = lerp(options.minHeight, options.maxHeight, random() ** 2.2);
    const size = new THREE.Vector3(lerp(options.minWidth, options.maxWidth, random()), height, lerp(options.minWidth, options.maxWidth, random()));
    if (options.clear && options.clear(x, z)) continue;
    quat.setFromAxisAngle(up, Math.floor(random() * 4) * 0.12);
    matrices.push(new THREE.Matrix4().compose(new THREE.Vector3(x, height / 2, z), quat, size));
    seeds.push(random());
  }
  for (const tower of options.towers) {
    matrices.push(new THREE.Matrix4().compose(new THREE.Vector3(tower.x, tower.h / 2, tower.z), quat.identity(), new THREE.Vector3(tower.w, tower.h, tower.d)));
    seeds.push(random());
  }
  return { matrices, seeds };
}

const colour = (hex, power = 1) => new THREE.Color(hex).multiplyScalar(power);

// options: see DEFAULTS. `clear(x, z)` returns true where no tower may stand; `towers` adds
// hand-placed ones: [{ x, z, w, d, h }].
export function createSkyline(scene, options = {}) {
  const { matrices, seeds } = towerMatrices({ ...DEFAULTS, ...options });
  const geometry = new THREE.BoxGeometry(1, 1, 1);
  geometry.setAttribute('aSeed', new THREE.InstancedBufferAttribute(Float32Array.from(seeds), 1));
  const material = new THREE.ShaderMaterial({
    vertexShader: VERTEX, fragmentShader: FRAGMENT,
    uniforms: {
      uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunColor: { value: colour('#ffffff') },
      uSkyColor: { value: colour('#223366') }, uBody: { value: colour('#8a8f9c') },
      uWindow: { value: new THREE.Color(1.1, 0.72, 0.38) }, uFogColor: { value: colour('#101a3a') },
      uFogDensity: { value: 0.004 }, uLit: { value: 0.3 },
    },
  });
  const mesh = new THREE.InstancedMesh(geometry, material, matrices.length);
  matrices.forEach((m, i) => mesh.setMatrixAt(i, m));
  mesh.frustumCulled = false;
  mesh.castShadow = true;
  scene.add(mesh);

  return {
    mesh,
    // look: { sunDir: Vector3, sunColor, sunPower, sky, body, fog: hex; fogDensity, lit: numbers }
    set(look) {
      const u = material.uniforms;
      if (look.sunDir) u.uSunDir.value.copy(look.sunDir).normalize();
      if (look.sunColor) u.uSunColor.value.copy(colour(look.sunColor, look.sunPower ?? 1));
      if (look.sky) u.uSkyColor.value.copy(colour(look.sky, look.skyPower ?? 1));
      if (look.body) u.uBody.value.copy(colour(look.body));
      if (look.fog) u.uFogColor.value.copy(colour(look.fog));
      if (look.fogDensity !== undefined) u.uFogDensity.value = look.fogDensity;
      if (look.lit !== undefined) u.uLit.value = look.lit;
    },
  };
}
