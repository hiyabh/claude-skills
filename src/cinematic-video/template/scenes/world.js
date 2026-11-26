// Scene 2, a small 3D world: sky, ground, lit boxes with a shadow, a camera that moves per beat,
// one headline per beat that rises in and leaves on the next, a label that follows a 3D point, and
// the end card on the last beat. Headline and camera have a layout for the wide and the tall frame.

import * as THREE from 'three';
import { ease } from '@cdeck';
import { createSky } from '@cdeck-kit/sky.js';
import { createCameraTrack } from '@cdeck-kit/camera-track.js';
import { createCues } from '@cdeck-kit/cues.js';
import { toLogical } from '@cdeck-kit/project.js';
import { createEndCard } from '@cdeck-kit/end-card.js';
import { WORLD } from '../script.he.js';
import { ACCENT, INK, SKY, SOFT_WHITE, TYPE, WHITE } from '../palette.js';

const BEATS = [
  { dur: 5, hold: 2 },
  { dur: 5, hold: 2 },
  { dur: 5, hold: 3 },
  { dur: 4, hold: 6 }, // the end card
];
const END_BEAT = BEATS.length - 1;
// One key per beat boundary: the playhead is the sum of the beat progresses.
const CAMERA_KEYS = [
  [0, { pos: [0, 6, 24], look: [0, 2, 0], fov: 40 }],
  [1, { pos: [11, 4, 15], look: [0, 1.6, 0], fov: 36 }],
  [2, { pos: [-6, 2.4, 10], look: [1, 1.8, 0], fov: 34 }],
  [3, { pos: [-15, 5.5, 17], look: [0, 2, 0], fov: 38 }],
  [4, { pos: [-17, 7, 21], look: [0, 2.4, 0], fov: 38 }],
];
// The tall frame keeps the moves and slides the picture down, clear of the headline.
const CAMERA_KEYS_TALL = CAMERA_KEYS.map(([t, key]) => [t, { ...key, shift: [0, -0.3] }]);
const HEADLINE_WIDE = { x: 1920 - TYPE.margin, y: TYPE.top, scrim: { x: 1000, y: 100, w: 800, h: 200 } };
const HEADLINE_TALL = { x: 1010, y: 250, scrim: { x: 250, y: 240, w: 770, h: 200 } };
const BOXES = [
  { x: -4.5, z: 0, size: [2.4, 3.2, 2.4], color: '#8aa0c8' },
  { x: 0, z: -1, size: [3, 5.5, 3], color: '#d9c7a8' },
  { x: 4.6, z: 0.5, size: [2.6, 2.2, 2.6], color: '#d77a52' },
  { x: 8.6, z: -1.5, size: [2, 3.8, 2], color: '#9fb59a' },
];
const TALL_BOX = 1;
const LABEL_LIFT = 1.2;
const GROW_START = 0.3;
const GROW_STAGGER = 0.35;
const GROW_TIME = 1.2;
const SHADOW_RANGE = 20;
const SHADOW_MAP = 2048;
const FOG_DENSITY = 0.012;
const GROUND_SIZE = 400;
const POST = { tone: 'aces', exposure: 1.1, bloom: 0.3, threshold: 1.0, vignette: 0.35, grain: 0.025, contrast: 1.06, saturation: 1.05 };
const SUN_DIR = new THREE.Vector3(-0.5, 0.12, -0.85);

function createLights(scene) {
  scene.add(new THREE.HemisphereLight('#7f98d6', '#3a2a20', 1.1));
  const key = new THREE.DirectionalLight('#ffd2a0', 2.6);
  key.position.set(-18, 14, 16);
  key.castShadow = true;
  key.shadow.mapSize.set(SHADOW_MAP, SHADOW_MAP);
  Object.assign(key.shadow.camera, { left: -SHADOW_RANGE, right: SHADOW_RANGE, top: SHADOW_RANGE, bottom: -SHADOW_RANGE, near: 1, far: 80 });
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.05;
  scene.add(key);
  scene.fog = new THREE.FogExp2(new THREE.Color(SKY.fog), FOG_DENSITY);
}

function createGeometry(scene) {
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(GROUND_SIZE, GROUND_SIZE),
    new THREE.MeshStandardMaterial({ color: '#5a524a', roughness: 0.95 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);
  return BOXES.map((box) => {
    const material = new THREE.MeshStandardMaterial({ color: box.color, roughness: 0.7 });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);
    return { mesh, ...box };
  });
}

function createHeadlines(ctx, overlay) {
  const layout = ctx.view.portrait ? HEADLINE_TALL : HEADLINE_WIDE;
  // A soft dark cloud behind the headline keeps it readable over the sky.
  overlay.add(ctx.rect({ ...layout.scrim, color: '#000000', fill: 0, shadow: 0.65, shadowBlur: 150, shadowY: 0 }));
  return WORLD.headlines.map((text) => {
    const block = ctx.text(text, { x: layout.x, y: layout.y, size: TYPE.headline, font: 'display', color: WHITE, leading: 1.12 });
    overlay.add(block);
    return block;
  });
}

// Boxes grow out of the ground one after another during beat 0.
function growBoxes(s, boxes) {
  boxes.forEach((box, i) => {
    const from = GROW_START + i * GROW_STAGGER;
    const grown = Math.max(0.001, s.k(0, from, from + GROW_TIME, ease.out4));
    box.mesh.scale.set(box.size[0], box.size[1] * grown, box.size[2]);
    box.mesh.position.set(box.x, (box.size[1] * grown) / 2, box.z);
  });
}

function showHeadlines(s, headlines) {
  headlines.forEach((block, i) => {
    const leaves = s.k(i + 1, 0, 0.6, ease.lin); // the last headline leaves when the end card comes
    block.show(s.k(i, 0.4, 1.7, ease.lin), { by: 'word', stagger: 0.14, q: leaves });
  });
}

function followLabel(ctx, camera, label, boxes, point) {
  const tall = boxes[TALL_BOX];
  point.set(tall.x, tall.size[1] + LABEL_LIFT, tall.z);
  const at = toLogical(ctx.view, camera, point);
  label.x = at.x;
  label.y = at.y;
  label.alpha = at.visible ? 1 : 0;
}

export const world = {
  id: 'world',
  title: WORLD.sceneTitle,
  enterWith: 'blueprint',
  beats: BEATS,
  notes: WORLD.notes,
  create(ctx) {
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, 16 / 9, 0.3, 900);
    const sky = createSky(ctx);
    sky.set({ ...SKY, sunDir: SUN_DIR });
    createLights(scene);
    const boxes = createGeometry(scene);
    const hdr = ctx.gfx.target({ samples: 4, depth: true });
    const overlay = ctx.overlay();
    const headlines = createHeadlines(ctx, overlay);
    const label = ctx.text(WORLD.label, { size: TYPE.label, font: 'textMed', color: ACCENT, align: 'center', valign: 'bottom' });
    overlay.add(label);
    const endCard = createEndCard(ctx, overlay, { copy: WORLD.endCard, colours: { title: WHITE, line: SOFT_WHITE, pill: ACCENT, ink: INK } });
    const applyCamera = createCameraTrack(camera, ctx.view.portrait ? CAMERA_KEYS_TALL : CAMERA_KEYS);
    const cues = createCues(ctx);
    const labelPoint = new THREE.Vector3();
    ctx.audio.defineBed('world', { pads: [{ kind: 'warm', freq: 110, gain: 0.2 }, { kind: 'air', freq: 1400, gain: 0.06 }] });

    return {
      update(s) {
        const playhead = BEATS.reduce((sum, beat, i) => sum + s.k(i, 0, beat.dur), 0);
        applyCamera(playhead, { time: s.t, mouse: s.mouse, aspect: ctx.gfx.aspect });
        growBoxes(s, boxes);
        showHeadlines(s, headlines);
        followLabel(ctx, camera, label, boxes, labelPoint);
        label.show(s.k(1, 1.5, 2.5, ease.lin), { style: 'fade', q: s.k(END_BEAT, 0, 0.5, ease.lin) });
        endCard.update(s, END_BEAT);
        cues.fire(s, 'grow', s.at(0) > GROW_START, 'rise', { gain: 0.5 });
        cues.fire(s, 'label', s.at(1) > 1.5, 'pop', { gain: 0.5 });
      },
      render(target) {
        sky.render(hdr, camera);
        ctx.gfx.draw(scene, camera, hdr, { clear: false });
        ctx.gfx.post(hdr, target, POST);
        overlay.render(target);
      },
    };
  },
};
