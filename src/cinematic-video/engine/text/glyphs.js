// GPU side of a text block: one instanced quad per letter, each with its own motion and look, so text
// can rise, blur, type and scatter without re-rasterising.

import * as THREE from 'three';

const BLUR_TAPS = 12;
const GOLDEN_ANGLE = 2.39996323;

const VERTEX = `
attribute vec4 aRect;
attribute vec4 aUv;
attribute vec4 aMove;  // dx, dy, scale, rotation
attribute vec4 aLook;  // alpha, blur (atlas px), clipTop, clipBottom
attribute vec3 aColor;
attribute vec2 aPivot;
varying vec2 vUv;
varying vec4 vLook;
varying vec3 vColor;
varying float vY;
void main() {
  vec2 p = aRect.xy + position.xy * aRect.zw;
  vec2 d = p - aPivot;
  float c = cos(aMove.w);
  float s = sin(aMove.w);
  p = aPivot + mat2(c, s, -s, c) * d * aMove.z + aMove.xy;
  vY = p.y;
  vUv = mix(aUv.xy, aUv.zw, position.xy);
  vLook = aLook;
  vColor = aColor;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 0.0, 1.0);
}`;

const FRAGMENT = `
uniform sampler2D tAtlas;
uniform vec2 uTexel;
uniform float uAlpha;
varying vec2 vUv;
varying vec4 vLook;
varying vec3 vColor;
varying float vY;
float blurred(vec2 uv, float radius) {
  float sum = 0.0;
  for (int i = 0; i < ${BLUR_TAPS}; i++) {
    float f = (float(i) + 0.5) / float(${BLUR_TAPS});
    float a = float(i) * ${GOLDEN_ANGLE};
    sum += texture2D(tAtlas, uv + vec2(cos(a), sin(a)) * sqrt(f) * radius * uTexel).a;
  }
  return sum / float(${BLUR_TAPS});
}
void main() {
  if (vY < vLook.z || vY > vLook.w) discard;
  float a = vLook.y > 0.01 ? blurred(vUv, vLook.y) : texture2D(tAtlas, vUv).a;
  a *= vLook.x * uAlpha;
  gl_FragColor = vec4(vColor * a, a);
}`;

const ATTRIBUTES = [['aRect', 4], ['aUv', 4], ['aMove', 4], ['aLook', 4], ['aColor', 3], ['aPivot', 2]];

function createMaterial(texture) {
  return new THREE.ShaderMaterial({
    vertexShader: VERTEX, fragmentShader: FRAGMENT,
    uniforms: { tAtlas: { value: texture }, uTexel: { value: new THREE.Vector2(1, 1) }, uAlpha: { value: 1 } },
    transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
  });
}

function createGeometry(capacity) {
  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0], 3));
  geo.setIndex([0, 1, 2, 0, 2, 3]);
  for (const [name, size] of ATTRIBUTES) {
    const attr = new THREE.InstancedBufferAttribute(new Float32Array(capacity * size), size);
    attr.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute(name, attr);
  }
  return geo;
}

export function createGlyphMesh() {
  const canvas = document.createElement('canvas');
  const texture = new THREE.CanvasTexture(canvas);
  texture.flipY = false;
  texture.generateMipmaps = false;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  const material = createMaterial(texture);
  const mesh = new THREE.Mesh(createGeometry(1), material);
  mesh.frustumCulled = false;

  const glyphs = { mesh, canvas, texture, material, count: 0 };

  // Allocate `count` instances and mark the atlas canvas as changed.
  glyphs.resize = (count) => {
    if (count > mesh.geometry.getAttribute('aRect').count) {
      mesh.geometry.dispose();
      mesh.geometry = createGeometry(count);
    }
    glyphs.count = count;
    mesh.geometry.instanceCount = count;
    material.uniforms.uTexel.value.set(1 / canvas.width, 1 / canvas.height);
    texture.needsUpdate = true;
  };

  glyphs.attr = (name) => mesh.geometry.getAttribute(name);

  glyphs.dispose = () => {
    mesh.geometry.dispose();
    material.dispose();
    texture.dispose();
  };

  return glyphs;
}
