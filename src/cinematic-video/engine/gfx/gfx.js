// Thin WebGL2 layer on top of three.js: HDR render targets, full-screen shader passes, and bookkeeping
// that lets idle scenes release memory. Scenes and transitions draw only through this object.

import * as THREE from 'three';

const PARKED_SIZE = 2; // idle scenes keep their targets alive at 2x2
const MIN_SIZE = 2;

const PASS_VERTEX = `
in vec3 position;
out vec2 vUv;
void main() {
  vUv = position.xy * 0.5 + 0.5;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

const PASS_PRELUDE = `
precision highp float;
precision highp sampler2D;
in vec2 vUv;
out vec4 o;
uniform vec2 uRes;
uniform float uTime;
`;

function createRenderer(canvas, headless) {
  const r = new THREE.WebGLRenderer({
    canvas, antialias: false, alpha: false, stencil: false,
    powerPreference: 'high-performance', preserveDrawingBuffer: headless,
  });
  if (!r.capabilities.isWebGL2) throw new Error('WebGL2 is required');
  r.autoClear = false;
  r.outputColorSpace = THREE.LinearSRGBColorSpace; // the grade pass owns encoding and tone mapping
  r.toneMapping = THREE.NoToneMapping;
  r.shadowMap.enabled = true;
  r.shadowMap.type = THREE.PCFSoftShadowMap;
  r.setPixelRatio(1);
  return r;
}

const wrapUniforms = (uniforms) => {
  const out = {};
  for (const [name, value] of Object.entries(uniforms)) {
    out[name] = value && typeof value === 'object' && 'value' in value ? value : { value };
  }
  return out;
};

function bigTriangle() {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  return geo;
}

export function createGfx(canvas, { headless = false } = {}) {
  const r = createRenderer(canvas, headless);
  const hdr = Boolean(r.extensions.get('EXT_color_buffer_float') || r.extensions.get('EXT_color_buffer_half_float'));
  const targets = new Set();
  const triangle = bigTriangle();
  const passScene = new THREE.Scene();
  const passCamera = new THREE.Camera();
  const passMesh = new THREE.Mesh(triangle);
  passMesh.frustumCulled = false;
  passScene.add(passMesh);

  const gfx = { THREE, r, gl: r.getContext(), hdr, W: MIN_SIZE, H: MIN_SIZE, aspect: 1, q: 1, time: 0, owner: null };

  const sizeOf = (spec) => (spec.fixed
    ? [spec.w, spec.h]
    : [Math.max(MIN_SIZE, Math.round(gfx.W * spec.scale)), Math.max(MIN_SIZE, Math.round(gfx.H * spec.scale))]);

  // Render target. Sized relative to the frame buffer unless w/h are given.
  gfx.target = ({ scale = 1, w = 0, h = 0, samples = 0, depth = false, depthTexture = false,
    type, filter = THREE.LinearFilter, mips = false } = {}) => {
    const spec = { scale, w, h, fixed: w > 0, owner: gfx.owner, parked: false };
    const [tw, th] = sizeOf(spec);
    const rt = new THREE.WebGLRenderTarget(tw, th, {
      type: type ?? (hdr ? THREE.HalfFloatType : THREE.UnsignedByteType),
      minFilter: mips ? THREE.LinearMipmapLinearFilter : filter, magFilter: filter,
      generateMipmaps: mips, depthBuffer: depth || depthTexture, samples,
    });
    if (depthTexture) rt.depthTexture = new THREE.DepthTexture(tw, th);
    rt.spec = spec;
    targets.add(rt);
    return rt;
  };

  gfx.release = (rt) => {
    targets.delete(rt);
    rt.dispose();
  };

  // Full-screen fragment pass. `fragment` is the body after the shared prelude.
  gfx.pass = (fragment, uniforms = {}, { blending = THREE.NoBlending } = {}) => {
    const u = wrapUniforms({ uRes: new THREE.Vector2(1, 1), uTime: 0, ...uniforms });
    const material = new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3, vertexShader: PASS_VERTEX, fragmentShader: PASS_PRELUDE + fragment,
      uniforms: u, depthTest: false, depthWrite: false, blending, transparent: blending !== THREE.NoBlending,
    });
    const render = (target, clear = false) => {
      u.uRes.value.set(target ? target.width : canvas.width, target ? target.height : canvas.height);
      u.uTime.value = gfx.time;
      passMesh.material = material;
      r.setRenderTarget(target);
      if (clear) r.clear();
      r.render(passScene, passCamera);
    };
    return { u, material, render, dispose: () => material.dispose() };
  };

  const copyPass = gfx.pass('uniform sampler2D tSrc;\nvoid main() { o = texture(tSrc, vUv); }', { tSrc: null });
  gfx.copy = (src, dst) => {
    copyPass.u.tSrc.value = src.texture;
    copyPass.render(dst);
  };

  // Draw a three.js scene into a target.
  gfx.draw = (scene, camera, target, { clear = true, color = 0x000000, alpha = 1 } = {}) => {
    r.setRenderTarget(target);
    if (clear) {
      r.setClearColor(color, alpha);
      r.clear();
    } else {
      r.clearDepth(); // layered draws (sky pass, then world) still need a fresh depth buffer
    }
    r.render(scene, camera);
  };

  gfx.resize = (bufW, bufH, canvasW, canvasH) => {
    gfx.W = bufW;
    gfx.H = bufH;
    gfx.aspect = bufW / bufH;
    r.setSize(canvasW, canvasH, false);
    for (const rt of targets) {
      if (rt.spec.fixed || rt.spec.parked) continue;
      rt.setSize(...sizeOf(rt.spec));
    }
  };

  // Shrink (or restore) every target a scene or transition created.
  gfx.park = (owner, parked) => {
    for (const rt of targets) {
      if (rt.spec.owner !== owner || rt.spec.parked === parked) continue;
      rt.spec.parked = parked;
      if (parked) rt.setSize(PARKED_SIZE, PARKED_SIZE);
      else rt.setSize(...sizeOf(rt.spec));
    }
  };

  // Average milliseconds per call, fenced with readPixels so GPU work is actually finished.
  gfx.measure = (fn, frames) => {
    const pixel = new Uint8Array(4);
    const gl = gfx.gl;
    const start = performance.now();
    for (let i = 0; i < frames; i++) fn();
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
    return (performance.now() - start) / frames;
  };

  return gfx;
}
