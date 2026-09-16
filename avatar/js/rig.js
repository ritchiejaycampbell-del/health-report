// rig.js — humanoid skeleton definition (Mixamo-style bone names) and hand shapes.
// Rest pose: character faces +Z, left side is +X, all bones have identity rotation
// except the thumbs and ponytail. Units are metres; the figure is ~1.75 m tall.
import * as THREE from 'three';

const D = THREE.MathUtils.degToRad;

// [name, parent, x, y, z, restRotX(deg)]
const SIDE_DEFS = (S, sx) => [
  [`${S}Shoulder`, 'Spine2', 0.05 * sx, 0.12, 0],
  [`${S}Arm`, `${S}Shoulder`, 0.13 * sx, 0, 0],
  [`${S}ForeArm`, `${S}Arm`, 0, -0.27, 0],
  [`${S}Hand`, `${S}ForeArm`, 0, -0.25, 0],
  [`${S}HandThumb1`, `${S}Hand`, -0.012 * sx, -0.03, 0.036, -50],
  [`${S}HandThumb2`, `${S}HandThumb1`, 0, -0.035, 0],
  [`${S}HandIndex1`, `${S}Hand`, 0, -0.085, 0.027],
  [`${S}HandIndex2`, `${S}HandIndex1`, 0, -0.036, 0],
  [`${S}HandMiddle1`, `${S}Hand`, 0, -0.088, 0.009],
  [`${S}HandMiddle2`, `${S}HandMiddle1`, 0, -0.038, 0],
  [`${S}HandRing1`, `${S}Hand`, 0, -0.085, -0.009],
  [`${S}HandRing2`, `${S}HandRing1`, 0, -0.035, 0],
  [`${S}HandPinky1`, `${S}Hand`, 0, -0.078, -0.027],
  [`${S}HandPinky2`, `${S}HandPinky1`, 0, -0.03, 0],
  [`${S}UpLeg`, 'Hips', 0.095 * sx, -0.05, 0],
  [`${S}Leg`, `${S}UpLeg`, 0, -0.43, 0],
  [`${S}Foot`, `${S}Leg`, 0, -0.40, 0],
  [`${S}ToeBase`, `${S}Foot`, 0, -0.045, 0.11],
];

export const BONE_DEFS = [
  ['Hips', null, 0, 0.94, 0],
  ['Spine', 'Hips', 0, 0.09, 0],
  ['Spine1', 'Spine', 0, 0.13, 0],
  ['Spine2', 'Spine1', 0, 0.13, 0],
  ['Neck', 'Spine2', 0, 0.15, 0],
  ['Head', 'Neck', 0, 0.08, 0],
  ['PonyTail1', 'Head', 0, 0.185, -0.07, 70],
  ['PonyTail2', 'PonyTail1', 0, -0.13, 0, -35],
  ['PonyTail3', 'PonyTail2', 0, -0.12, 0, -30],
  ...SIDE_DEFS('Left', 1),
  ...SIDE_DEFS('Right', -1),
];

export const FINGERS = ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky'];
export const SIDES = ['Left', 'Right'];

/** Build the THREE.Skeleton. Returns { root, bones, byName, skeleton, index }. */
export function buildSkeleton() {
  const byName = new Map();
  const bones = [];
  let root = null;
  for (const [name, parent, x, y, z, rx = 0] of BONE_DEFS) {
    const b = new THREE.Bone();
    b.name = name;
    b.position.set(x, y, z);
    b.rotation.set(D(rx), 0, 0);
    b.userData.rest = { pos: [x, y, z], rot: [rx, 0, 0] };
    byName.set(name, b);
    bones.push(b);
    if (parent) byName.get(parent).add(b); else root = b;
  }
  root.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(bones);
  const index = new Map(bones.map((b, i) => [b.name, i]));
  return { root, bones, byName, skeleton, index };
}

/** Reset every bone to its rest transform. */
export function resetPose(rig) {
  for (const b of rig.bones) {
    const r = b.userData.rest;
    b.position.set(...r.pos);
    b.rotation.set(D(r.rot[0]), D(r.rot[1]), D(r.rot[2]));
  }
}

// Hand shapes: curl per finger (0 = straight, 1 = fully bent), optional spread (deg)
// per finger (positive = away from the middle finger) and thumb tilt (deg, the
// thumb's base rotation about X: -50 is the relaxed rest, -90 points it along the palm).
export const HAND_SHAPES = {
  relaxed:  { curl: [0.35, 0.25, 0.3, 0.35, 0.4] },
  open:     { curl: [0.05, 0, 0, 0, 0], spread: [0, 8, 3, -3, -10] },
  flat:     { curl: [0.3, 0, 0, 0, 0], spread: [0, 0, 0, 0, 0] },
  fist:     { curl: [0.85, 1, 1, 1, 1] },
  thumbsUp: { curl: [0, 1, 1, 1, 1], thumbTilt: -92 },
  point:    { curl: [0.7, 0, 1, 1, 1] },
  peace:    { curl: [0.8, 0, 0, 1, 1], spread: [0, 14, -8, 0, 0] },
  ok:       { curl: [0.55, 0.75, 0.1, 0.05, 0], spread: [0, 0, 4, 2, -6] },
  cup:      { curl: [0.4, 0.45, 0.5, 0.5, 0.5], spread: [0, 4, 1, -1, -4] },
  rock:     { curl: [0.9, 0, 1, 1, 0], spread: [0, 10, 0, 0, -12] },
  wave:     { curl: [0.15, 0.08, 0.08, 0.1, 0.12], spread: [0, 10, 3, -3, -10] },
  grip:     { curl: [0.6, 0.7, 0.75, 0.8, 0.8] },
  pinch:    { curl: [0.6, 0.65, 0.3, 0.3, 0.35] },
};

/**
 * Euler rotations (degrees) for every finger bone of one hand for a hand shape.
 * Returns { boneName: [rx, ry, rz] }.
 */
export function handPose(side, shapeName, blend = 1) {
  const shape = HAND_SHAPES[shapeName] || HAND_SHAPES.relaxed;
  const s = side === 'Left' ? 1 : -1;
  const out = {};
  FINGERS.forEach((f, i) => {
    const curl = (shape.curl[i] ?? 0.3) * blend;
    const spread = (shape.spread?.[i] ?? 0) * blend;
    if (f === 'Thumb') {
      const tilt = shape.thumbTilt ?? -50;
      // Thumb: base tilts toward the palm plane, curl closes it across the palm.
      out[`${side}HandThumb1`] = [tilt, s * -curl * 25, s * -curl * 40];
      out[`${side}HandThumb2`] = [0, 0, s * -curl * 55];
    } else {
      out[`${side}Hand${f}1`] = [spread * s, 0, s * -curl * 80];
      out[`${side}Hand${f}2`] = [0, 0, s * -curl * 95];
    }
  });
  return out;
}

/** Mirror a left-side pose map { LeftArm: [x,y,z] } to the right side. */
export function mirrorPose(pose) {
  const out = {};
  for (const [name, v] of Object.entries(pose)) {
    const mirrored = name.startsWith('Left') ? name.replace('Left', 'Right')
      : name.startsWith('Right') ? name.replace('Right', 'Left') : name;
    if (mirrored === name) out[name] = [v[0], -v[1], -v[2]];
    else out[mirrored] = [v[0], -v[1], -v[2]];
  }
  return out;
}
