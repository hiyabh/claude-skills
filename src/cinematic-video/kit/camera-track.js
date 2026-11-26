// Camera choreography: keyframed position/target/fov with a faint hand-held drift and mouse parallax,
// so held beats never look frozen.

import * as THREE from 'three';
import { track, noise1 } from '@cdeck';

const DRIFT_SPEED = 0.11;
const DRIFT_AMOUNT = 0.012; // fraction of the distance to the target
const PARALLAX = 0.03;
const NARROW_ASPECT = 16 / 9;

// Lens shift: slide the picture inside the frame without changing the perspective. x and y are in
// clip units (1 = half the frame), positive to the right and up.
function shiftLens(camera, x, y) {
  if (!x && !y) return;
  camera.projectionMatrix.elements[8] -= x;
  camera.projectionMatrix.elements[9] -= y;
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
}

// keys: [[time, { pos: [x,y,z], look: [x,y,z], fov, shift?: [x, y] }], ...]
export function createCameraTrack(camera, keys) {
  const sample = track(keys.map(([t, k]) => [t, [...k.pos, ...k.look, k.fov, ...(k.shift ?? [0, 0])]]));
  const position = new THREE.Vector3();
  const target = new THREE.Vector3();
  const side = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);

  // t: playhead on the key timeline, time: seconds for drift, mouse: smoothed pointer (-1..1), aspect: frame aspect.
  return function apply(t, { time = 0, mouse = { x: 0, y: 0 }, aspect = NARROW_ASPECT } = {}) {
    const v = sample(t);
    position.set(v[0], v[1], v[2]);
    target.set(v[3], v[4], v[5]);
    const reach = position.distanceTo(target);
    side.subVectors(target, position).cross(up).normalize();
    const swayX = noise1(time * DRIFT_SPEED) * DRIFT_AMOUNT + mouse.x * PARALLAX;
    const swayY = noise1(time * DRIFT_SPEED + 31.7) * DRIFT_AMOUNT + mouse.y * PARALLAX;
    position.addScaledVector(side, swayX * reach).addScaledVector(up, swayY * reach * 0.6);
    camera.position.copy(position);
    // On narrow (portrait) windows widen the lens so the subject still fits.
    camera.fov = v[6] * Math.max(1, Math.sqrt(NARROW_ASPECT / aspect));
    camera.aspect = aspect;
    camera.lookAt(target);
    camera.updateProjectionMatrix();
    shiftLens(camera, v[7], v[8]);
    camera.updateMatrixWorld();
  };
}
