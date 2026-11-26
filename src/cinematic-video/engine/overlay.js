// 2D layer in logical pixels (1920x1080, y down) drawn over a finished frame: text blocks and
// rounded rectangles. Colours here are display (sRGB) values, because the layer is composited after grading.

import * as THREE from 'three';
import { SDF } from './glsl/index.js';
import { hexToRgb } from './ease.js';

const DEPTH = 10;
const AA_MARGIN = 2;

const RECT_VERTEX = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const RECT_FRAGMENT = `
varying vec2 vUv;
uniform vec2 uSize;
uniform float uMargin, uRadius, uAlpha, uFill, uStroke, uShadow, uShadowBlur, uShadowY;
uniform vec3 uColor, uStrokeColor, uShadowColor;
${SDF}
void main() {
  vec2 p = (vUv - 0.5) * (uSize + 2.0 * uMargin);
  float radius = min(uRadius, min(uSize.x, uSize.y) * 0.5);
  float d = sdRound(p, uSize * 0.5, radius);
  float aa = max(fwidth(d), 1e-4);
  float inside = 1.0 - smoothstep(-aa, aa, d);
  float ring = uStroke > 0.0 ? 1.0 - smoothstep(-aa, aa, abs(d + uStroke * 0.5) - uStroke * 0.5) : 0.0;
  float a = max(inside * uFill, ring);
  vec3 col = mix(uColor, uStrokeColor, ring);
  float ds = sdRound(p + vec2(0.0, uShadowY), uSize * 0.5, radius);
  float shadow = uShadow * (1.0 - smoothstep(-uShadowBlur, uShadowBlur, ds)) * (1.0 - a);
  gl_FragColor = vec4(col * a + uShadowColor * shadow, a + shadow) * uAlpha;
}`;

const RECT_DEFAULTS = {
  x: 0, y: 0, w: 100, h: 100, radius: 0, color: '#ffffff', alpha: 1, fill: 1,
  stroke: 0, strokeColor: '#000000', shadow: 0, shadowColor: '#000000', shadowBlur: 24, shadowY: -8, rotation: 0,
};

function rectMaterial() {
  return new THREE.ShaderMaterial({
    vertexShader: RECT_VERTEX, fragmentShader: RECT_FRAGMENT,
    uniforms: {
      uSize: { value: new THREE.Vector2() }, uMargin: { value: 0 }, uRadius: { value: 0 }, uAlpha: { value: 1 },
      uFill: { value: 1 }, uStroke: { value: 0 }, uShadow: { value: 0 }, uShadowBlur: { value: 1 },
      uShadowY: { value: 0 }, uColor: { value: new THREE.Vector3() }, uStrokeColor: { value: new THREE.Vector3() },
      uShadowColor: { value: new THREE.Vector3() },
    },
    transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
  });
}

// Rounded rectangle with optional outline and soft shadow. Properties are plain fields: change them
// freely each frame (rect.x = ..., rect.alpha = ...).
export function createRect(options = {}) {
  const rect = { ...RECT_DEFAULTS, ...options };
  const material = rectMaterial();
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material);
  mesh.frustumCulled = false;
  mesh.onBeforeRender = () => {
    const u = material.uniforms;
    const margin = AA_MARGIN + (rect.shadow > 0 ? rect.shadowBlur + Math.abs(rect.shadowY) : 0);
    mesh.position.set(rect.x + rect.w / 2, rect.y + rect.h / 2, 0);
    mesh.rotation.z = rect.rotation;
    mesh.scale.set(rect.w + margin * 2, rect.h + margin * 2, 1);
    mesh.updateMatrixWorld();
    u.uSize.value.set(rect.w, rect.h);
    u.uMargin.value = margin;
    u.uRadius.value = rect.radius;
    u.uAlpha.value = rect.alpha;
    u.uFill.value = rect.fill;
    u.uStroke.value = rect.stroke;
    u.uShadow.value = rect.shadow;
    u.uShadowBlur.value = rect.shadowBlur;
    u.uShadowY.value = rect.shadowY;
    u.uColor.value.fromArray(hexToRgb(rect.color));
    u.uStrokeColor.value.fromArray(hexToRgb(rect.strokeColor));
    u.uShadowColor.value.fromArray(hexToRgb(rect.shadowColor));
  };
  rect.mesh = mesh;
  rect.dispose = () => {
    mesh.geometry.dispose();
    material.dispose();
  };
  return rect;
}

export class Overlay {
  constructor(gfx, view) {
    this.gfx = gfx;
    this.view = view;
    this.scene = new THREE.Scene();
    this.camera = new THREE.OrthographicCamera(0, 1, 0, 1, -DEPTH, DEPTH);
    this.count = 0;
  }

  // Later additions draw on top. Accepts text blocks, rects, or any Object3D.
  add(...things) {
    for (const thing of things) {
      const object = thing.mesh ?? thing;
      object.renderOrder = this.count++;
      this.scene.add(object);
    }
    return this;
  }

  remove(thing) {
    this.scene.remove(thing.mesh ?? thing);
  }

  // `clip` = [x, y, w, h] in logical pixels restricts drawing to that box (scrolling panels).
  render(target, { clip = null } = {}) {
    const { x0, x1, y0, y1 } = this.view;
    Object.assign(this.camera, { left: x0, right: x1, top: y0, bottom: y1 });
    this.camera.updateProjectionMatrix();
    if (clip) {
      const sx = target.width / (x1 - x0);
      const sy = target.height / (y1 - y0);
      // three.js keeps the scissor of a render target on the target itself.
      target.scissor.set((clip[0] - x0) * sx, (y1 - clip[1] - clip[3]) * sy, clip[2] * sx, clip[3] * sy);
      target.scissorTest = true;
    }
    this.gfx.draw(this.scene, this.camera, target, { clear: false });
    if (clip) target.scissorTest = false;
  }
}
