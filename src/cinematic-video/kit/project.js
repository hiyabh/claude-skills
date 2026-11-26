// Bridge between the 3D world and the 2D overlay: where does a world point land on screen?

import * as THREE from 'three';

const scratch = new THREE.Vector3();

// World point -> clip space [x, y] (-1..1). Used for portal landing corners.
export function toClip(camera, point) {
  scratch.copy(point).project(camera);
  return [scratch.x, scratch.y];
}

// World point -> logical pixels { x, y, visible } so overlay labels can follow objects.
export function toLogical(view, camera, point) {
  scratch.copy(point).project(camera);
  const [x, y] = view.fromClip(scratch.x, scratch.y);
  return { x, y, visible: scratch.z > -1 && scratch.z < 1 };
}
