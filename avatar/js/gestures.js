// gestures.js — gesture definitions (a small keyframe DSL) compiled to THREE.AnimationClips,
// plus facial expression presets.
import * as THREE from 'three';
import { handPose, mirrorPose, FINGERS } from './rig.js';

const M = mirrorPose;
const D = THREE.MathUtils.degToRad;

/** Pose every gesture starts from for bones it does not mention (degrees, [x, y, z]). */
export const BASE_POSE = {
  Hips: [0, 0, 0], Spine: [0, 0, 0], Spine1: [0, 0, 0], Spine2: [0, 0, 0], Neck: [0, 0, 0], Head: [0, 0, 0],
  LeftShoulder: [0, 0, 0], LeftArm: [0, 0, 7], LeftForeArm: [-8, 0, -3], LeftHand: [0, 0, 0],
  RightShoulder: [0, 0, 0], RightArm: [0, 0, -7], RightForeArm: [-8, 0, 3], RightHand: [0, 0, 0],
  LeftUpLeg: [0, 0, 2], LeftLeg: [0, 0, 0], LeftFoot: [0, 0, 0], LeftToeBase: [0, 0, 0],
  RightUpLeg: [0, 0, -2], RightLeg: [0, 0, 0], RightFoot: [0, 0, 0], RightToeBase: [0, 0, 0],
};
const HIPS_REST = [0, 0.94, 0];

// ---- Gesture library -------------------------------------------------------------------
// Each key is a full-body snapshot: BASE_POSE overridden by `pose`. `hands` picks a hand shape
// per side (defaults to 'relaxed'); `hips` offsets the root position; `face` sets an expression.
const HOH_L = { LeftArm: [4, 0, 40], LeftForeArm: [14, 0, -108], LeftHand: [0, -20, -12] };
const CROSS = { LeftArm: [-42, 0, -6], LeftForeArm: [-38, 0, -80], LeftHand: [0, 0, -10], RightArm: [-40, 0, 6], RightForeArm: [-52, 0, 88], RightHand: [0, 0, 10] };
const CUP = { LeftArm: [-48, 0, 2], LeftForeArm: [-52, 0, -26], LeftHand: [0, 62, 0], RightArm: [-48, 0, -2], RightForeArm: [-52, 0, 26], RightHand: [0, -62, 0] };

export const GESTURES = {
  idle: { label: 'Idle', duration: 6, loop: true, keys: [
    { t: 0, pose: { Spine: [0, 0, 0] } },
    { t: 1.5, pose: { Spine: [1, 1.5, 0.8], Head: [1, 3, -1], LeftArm: [0, 0, 8], RightArm: [0, 0, -6] } },
    { t: 3, pose: { Spine: [0, -1, -0.5], Head: [-1, -2, 1], LeftArm: [0, 0, 6], RightArm: [0, 0, -8] } },
    { t: 4.5, pose: { Spine: [1, -1.5, 0.6], Head: [1.5, -4, 0], LeftArm: [0, 0, 8], RightArm: [0, 0, -7] } },
    { t: 6, pose: { Spine: [0, 0, 0] } },
  ] },
  wave: { label: 'Wave', duration: 2.8, face: 'smile', keys: [
    { t: 0, pose: {} },
    { t: 0.5, pose: { RightArm: [0, -40, -148], RightForeArm: [0, 0, 22], RightHand: [0, -30, 0], Head: [0, -8, -4] }, hands: { Right: 'wave' } },
    { t: 0.9, pose: { RightArm: [0, -40, -148], RightForeArm: [0, 0, -24], RightHand: [0, -30, 0], Head: [0, -8, -4] }, hands: { Right: 'wave' } },
    { t: 1.3, pose: { RightArm: [0, -40, -148], RightForeArm: [0, 0, 24], RightHand: [0, -30, 0], Head: [0, -8, -4] }, hands: { Right: 'wave' } },
    { t: 1.7, pose: { RightArm: [0, -40, -148], RightForeArm: [0, 0, -24], RightHand: [0, -30, 0], Head: [0, -8, -4] }, hands: { Right: 'wave' } },
    { t: 2.1, pose: { RightArm: [0, -40, -148], RightForeArm: [0, 0, 20], RightHand: [0, -30, 0], Head: [0, -8, -4] }, hands: { Right: 'wave' } },
    { t: 2.8, pose: {} },
  ] },
  thumbsUp: { label: 'Thumbs up', duration: 2.2, face: 'smile', keys: [
    { t: 0, pose: {} },
    { t: 0.45, pose: { RightArm: [-12, 0, -12], RightForeArm: [-108, 0, 4], Head: [6, 0, 0] }, hands: { Right: 'thumbsUp' } },
    { t: 0.8, pose: { RightArm: [-12, 0, -12], RightForeArm: [-108, 0, 4], Head: [0, 0, 0] }, hands: { Right: 'thumbsUp' } },
    { t: 1.6, pose: { RightArm: [-12, 0, -12], RightForeArm: [-108, 0, 4], Head: [4, 0, 0] }, hands: { Right: 'thumbsUp' } },
    { t: 2.2, pose: {} },
  ] },
  point: { label: 'Point', duration: 2.2, keys: [
    { t: 0, pose: {} },
    { t: 0.5, pose: { RightArm: [-85, 0, -6], RightForeArm: [-4, 0, 0], Head: [2, -5, 0] }, hands: { Right: 'point' } },
    { t: 1.6, pose: { RightArm: [-85, 0, -6], RightForeArm: [-4, 0, 0], Head: [2, -5, 0] }, hands: { Right: 'point' } },
    { t: 2.2, pose: {} },
  ] },
  peace: { label: 'Peace sign', duration: 2.4, face: 'grin', keys: [
    { t: 0, pose: {} },
    { t: 0.5, pose: { RightArm: [-18, 0, -28], RightForeArm: [-128, 0, 0], RightHand: [0, -90, 0], Head: [0, 0, 9] }, hands: { Right: 'peace' } },
    { t: 1.8, pose: { RightArm: [-18, 0, -28], RightForeArm: [-128, 0, 0], RightHand: [0, -90, 0], Head: [0, 0, 9] }, hands: { Right: 'peace' } },
    { t: 2.4, pose: {} },
  ] },
  clap: { label: 'Clap', duration: 2.4, face: 'smile', keys: (() => {
    const apart = { LeftArm: [-38, 0, -16], LeftForeArm: [-88, 0, -14], LeftHand: [0, 0, 0], RightArm: [-38, 0, 16], RightForeArm: [-88, 0, 14], RightHand: [0, 0, 0] };
    const together = { LeftArm: [-40, 0, -30], LeftForeArm: [-88, 0, -20], LeftHand: [0, 0, 0], RightArm: [-40, 0, 30], RightForeArm: [-88, 0, 20], RightHand: [0, 0, 0] };
    const k = [{ t: 0, pose: {} }];
    for (let i = 0; i < 3; i++) { k.push({ t: 0.4 + i * 0.5, pose: apart, hands: { Left: 'flat', Right: 'flat' } }, { t: 0.65 + i * 0.5, pose: together, hands: { Left: 'flat', Right: 'flat' } }); }
    k.push({ t: 2.4, pose: {} }); return k; })() },
  handsOnHips: { label: 'Hands on hips', duration: 3.2, face: 'smile', keys: [
    { t: 0, pose: {} },
    { t: 0.6, pose: { ...HOH_L, ...M(HOH_L), Spine: [0, 0, 3], Head: [0, 6, -6] } },
    { t: 2.6, pose: { ...HOH_L, ...M(HOH_L), Spine: [0, 0, 3], Head: [2, -6, 4] } },
    { t: 3.2, pose: {} },
  ] },
  armsCrossed: { label: 'Arms crossed', duration: 3.2, face: 'smirk', keys: [
    { t: 0, pose: {} },
    { t: 0.7, pose: { ...CROSS, Spine: [0, 4, 0], Head: [0, 0, -6] }, hands: { Left: 'grip', Right: 'grip' } },
    { t: 2.6, pose: { ...CROSS, Spine: [0, 4, 0], Head: [-2, 5, -4] }, hands: { Left: 'grip', Right: 'grip' } },
    { t: 3.2, pose: {} },
  ] },
  cupWater: { label: 'Cup water', duration: 3.8, face: 'smile', keys: [
    { t: 0, pose: {} },
    { t: 0.7, pose: { ...CUP, Spine: [8, 0, 0], Head: [12, 0, 0] }, hands: { Left: 'cup', Right: 'cup' } },
    { t: 1.5, pose: { ...CUP, Spine: [8, 0, 0], Head: [12, 0, 0] }, hands: { Left: 'cup', Right: 'cup' } },
    { t: 2.3, pose: { ...CUP, LeftForeArm: [-118, 0, -26], RightForeArm: [-118, 0, 26], Spine: [2, 0, 0], Head: [8, 0, 0] }, hands: { Left: 'cup', Right: 'cup' } },
    { t: 3.0, pose: { ...CUP, Spine: [6, 0, 0], Head: [10, 0, 0] }, hands: { Left: 'open', Right: 'open' } },
    { t: 3.8, pose: {} },
  ] },
  shrug: { label: 'Shrug', duration: 2.2, face: 'surprised', keys: [
    { t: 0, pose: {} },
    { t: 0.5, pose: { LeftShoulder: [0, 0, 14], RightShoulder: [0, 0, -14], LeftArm: [-8, 0, 26], LeftForeArm: [-48, 0, 58], LeftHand: [0, 85, 0], RightArm: [-8, 0, -26], RightForeArm: [-48, 0, -58], RightHand: [0, -85, 0], Head: [0, 0, 9] }, hands: { Left: 'open', Right: 'open' } },
    { t: 1.5, pose: { LeftShoulder: [0, 0, 14], RightShoulder: [0, 0, -14], LeftArm: [-8, 0, 26], LeftForeArm: [-48, 0, 58], LeftHand: [0, 85, 0], RightArm: [-8, 0, -26], RightForeArm: [-48, 0, -58], RightHand: [0, -85, 0], Head: [0, 0, 9] }, hands: { Left: 'open', Right: 'open' } },
    { t: 2.2, pose: {} },
  ] },
  nod: { label: 'Nod', duration: 1.5, face: 'smile', keys: [
    { t: 0, pose: {} }, { t: 0.35, pose: { Head: [15, 0, 0] } }, { t: 0.7, pose: { Head: [2, 0, 0] } }, { t: 1.05, pose: { Head: [14, 0, 0] } }, { t: 1.5, pose: {} },
  ] },
  shakeHead: { label: 'Shake head', duration: 1.6, keys: [
    { t: 0, pose: {} }, { t: 0.35, pose: { Head: [0, 24, 0] } }, { t: 0.75, pose: { Head: [0, -24, 0] } }, { t: 1.15, pose: { Head: [0, 18, 0] } }, { t: 1.6, pose: {} },
  ] },
  bow: { label: 'Bow', duration: 2.6, keys: [
    { t: 0, pose: {} },
    { t: 0.8, pose: { Spine: [34, 0, 0], Spine1: [10, 0, 0], Head: [10, 0, 0], LeftArm: [8, 0, 12], RightArm: [8, 0, -12] } },
    { t: 1.7, pose: { Spine: [34, 0, 0], Spine1: [10, 0, 0], Head: [10, 0, 0], LeftArm: [8, 0, 12], RightArm: [8, 0, -12] } },
    { t: 2.6, pose: {} },
  ] },
  cheer: { label: 'Cheer', duration: 2.2, face: 'grin', keys: [
    { t: 0, pose: {} },
    { t: 0.4, pose: { LeftArm: [0, 0, 158], LeftForeArm: [0, 0, -18], RightArm: [0, 0, -158], RightForeArm: [0, 0, 18], Head: [-8, 0, 0] }, hands: { Left: 'fist', Right: 'fist' }, hips: [0, 0.03, 0] },
    { t: 0.8, pose: { LeftArm: [0, 0, 150], LeftForeArm: [0, 0, -30], RightArm: [0, 0, -150], RightForeArm: [0, 0, 30], Head: [-8, 0, 0] }, hands: { Left: 'open', Right: 'open' }, hips: [0, 0, 0] },
    { t: 1.2, pose: { LeftArm: [0, 0, 158], LeftForeArm: [0, 0, -18], RightArm: [0, 0, -158], RightForeArm: [0, 0, 18], Head: [-8, 0, 0] }, hands: { Left: 'open', Right: 'open' }, hips: [0, 0.03, 0] },
    { t: 2.2, pose: {} },
  ] },
  dance: { label: 'Dance', duration: 2.4, loop: true, face: 'grin', keys: [
    { t: 0, pose: { Hips: [0, 10, 6], Spine: [0, -8, -4], Head: [0, 8, 4], LeftArm: [-20, 0, 118], LeftForeArm: [-55, 0, -30], RightArm: [0, 0, -20], RightForeArm: [-40, 0, 10] }, hands: { Left: 'open', Right: 'open' }, hips: [0, -0.02, 0] },
    { t: 0.6, pose: { Hips: [0, 0, 0], Spine: [0, 0, 0], Head: [0, 0, 0], LeftArm: [-10, 0, 60], LeftForeArm: [-60, 0, -20], RightArm: [-10, 0, -60], RightForeArm: [-60, 0, 20] }, hands: { Left: 'open', Right: 'open' }, hips: [0, 0.02, 0] },
    { t: 1.2, pose: { Hips: [0, -10, -6], Spine: [0, 8, 4], Head: [0, -8, -4], RightArm: [-20, 0, -118], RightForeArm: [-55, 0, 30], LeftArm: [0, 0, 20], LeftForeArm: [-40, 0, -10] }, hands: { Left: 'open', Right: 'open' }, hips: [0, -0.02, 0] },
    { t: 1.8, pose: { Hips: [0, 0, 0], Spine: [0, 0, 0], Head: [0, 0, 0], LeftArm: [-10, 0, 60], LeftForeArm: [-60, 0, -20], RightArm: [-10, 0, -60], RightForeArm: [-60, 0, 20] }, hands: { Left: 'open', Right: 'open' }, hips: [0, 0.02, 0] },
    { t: 2.4, pose: { Hips: [0, 10, 6], Spine: [0, -8, -4], Head: [0, 8, 4], LeftArm: [-20, 0, 118], LeftForeArm: [-55, 0, -30], RightArm: [0, 0, -20], RightForeArm: [-40, 0, 10] }, hands: { Left: 'open', Right: 'open' }, hips: [0, -0.02, 0] },
  ] },
  walk: { label: 'Walk in place', duration: 1.2, loop: true, keys: (() => {
    const stride = { LeftUpLeg: [-28, 0, 2], LeftLeg: [10, 0, 0], LeftFoot: [-5, 0, 0], RightUpLeg: [20, 0, -2], RightLeg: [28, 0, 0], RightFoot: [12, 0, 0], LeftArm: [20, 0, 7], RightArm: [-24, 0, -7], LeftForeArm: [-10, 0, -3], RightForeArm: [-30, 0, 3], Spine: [3, -5, 0], Head: [0, 3, 0] };
    const pass = { LeftUpLeg: [-6, 0, 2], LeftLeg: [4, 0, 0], RightUpLeg: [-2, 0, -2], RightLeg: [52, 0, 0], RightFoot: [18, 0, 0], LeftArm: [0, 0, 7], RightArm: [0, 0, -7], Spine: [3, 0, 0] };
    return [
      { t: 0, pose: stride, hips: [0, 0, 0] }, { t: 0.3, pose: pass, hips: [0, 0.015, 0] },
      { t: 0.6, pose: M(stride), hips: [0, 0, 0] }, { t: 0.9, pose: M(pass), hips: [0, 0.015, 0] }, { t: 1.2, pose: stride, hips: [0, 0, 0] },
    ]; })() },
  jump: { label: 'Jump', duration: 1.4, face: 'grin', keys: [
    { t: 0, pose: {} },
    { t: 0.35, pose: { LeftUpLeg: [-48, 0, 2], LeftLeg: [72, 0, 0], RightUpLeg: [-48, 0, -2], RightLeg: [72, 0, 0], Spine: [22, 0, 0], LeftArm: [32, 0, 10], RightArm: [32, 0, -10] }, hips: [0, -0.22, 0] },
    { t: 0.65, pose: { LeftFoot: [22, 0, 0], RightFoot: [22, 0, 0], LeftArm: [0, 0, 150], RightArm: [0, 0, -150], Head: [-6, 0, 0] }, hands: { Left: 'open', Right: 'open' }, hips: [0, 0.32, 0] },
    { t: 1.0, pose: { LeftUpLeg: [-35, 0, 2], LeftLeg: [55, 0, 0], RightUpLeg: [-35, 0, -2], RightLeg: [55, 0, 0], Spine: [12, 0, 0], LeftArm: [20, 0, 20], RightArm: [20, 0, -20] }, hips: [0, -0.14, 0] },
    { t: 1.4, pose: {} },
  ] },
  salute: { label: 'Salute', duration: 2.2, keys: [
    { t: 0, pose: {} },
    { t: 0.5, pose: { RightArm: [-30, 0, -82], RightForeArm: [-38, 0, 118], RightHand: [0, 0, 20], Head: [0, 0, 0], Spine: [-3, 0, 0] }, hands: { Right: 'flat' } },
    { t: 1.6, pose: { RightArm: [-30, 0, -82], RightForeArm: [-38, 0, 118], RightHand: [0, 0, 20], Spine: [-3, 0, 0] }, hands: { Right: 'flat' } },
    { t: 2.2, pose: {} },
  ] },
  blowKiss: { label: 'Blow a kiss', duration: 2.4, face: 'kiss', keys: [
    { t: 0, pose: {} },
    { t: 0.5, pose: { RightArm: [-26, 0, -14], RightForeArm: [-132, 0, 24], RightHand: [10, -40, 0], Head: [4, 0, 6] }, hands: { Right: 'flat' } },
    { t: 1.0, pose: { RightArm: [-26, 0, -14], RightForeArm: [-132, 0, 24], RightHand: [10, -40, 0], Head: [4, 0, 6] }, hands: { Right: 'flat' } },
    { t: 1.5, pose: { RightArm: [-70, 0, -16], RightForeArm: [-15, 0, 0], RightHand: [0, -70, 0], Head: [0, 0, 4] }, hands: { Right: 'open' } },
    { t: 2.4, pose: {} },
  ] },
  think: { label: 'Thinking', duration: 2.8, face: 'thinking', keys: [
    { t: 0, pose: {} },
    { t: 0.6, pose: { RightArm: [-22, 0, -14], RightForeArm: [-135, 0, 22], RightHand: [0, -20, 0], Head: [6, -6, 8], LeftArm: [-10, 0, 0], LeftForeArm: [-40, 0, -70], LeftHand: [0, 0, 0] }, hands: { Right: 'pinch', Left: 'grip' } },
    { t: 2.2, pose: { RightArm: [-22, 0, -14], RightForeArm: [-135, 0, 22], RightHand: [0, -20, 0], Head: [4, 8, 8], LeftArm: [-10, 0, 0], LeftForeArm: [-40, 0, -70], LeftHand: [0, 0, 0] }, hands: { Right: 'pinch', Left: 'grip' } },
    { t: 2.8, pose: {} },
  ] },
  stretch: { label: 'Stretch', duration: 3.2, keys: [
    { t: 0, pose: {} },
    { t: 0.8, pose: { LeftArm: [0, 0, 165], LeftForeArm: [0, 0, -8], RightArm: [0, 0, -165], RightForeArm: [0, 0, 8], Spine: [-6, 0, 0], Head: [-10, 0, 0] }, hands: { Left: 'grip', Right: 'grip' } },
    { t: 1.6, pose: { LeftArm: [0, 0, 165], LeftForeArm: [0, 0, -8], RightArm: [0, 0, -165], RightForeArm: [0, 0, 8], Spine: [0, 0, 16], Spine1: [0, 0, 8], Head: [0, 0, 6] }, hands: { Left: 'grip', Right: 'grip' } },
    { t: 2.4, pose: { LeftArm: [0, 0, 165], LeftForeArm: [0, 0, -8], RightArm: [0, 0, -165], RightForeArm: [0, 0, 8], Spine: [0, 0, -16], Spine1: [0, 0, -8], Head: [0, 0, -6] }, hands: { Left: 'grip', Right: 'grip' } },
    { t: 3.2, pose: {} },
  ] },
};

// ---- Facial expressions --------------------------------------------------------------
// smile: -1..1, open: 0..1, brow: [raise (m), tilt (rad)] per side, eye: openness per side.
export const EXPRESSIONS = {
  neutral:   { smile: 0.15, open: 0, browL: [0, 0], browR: [0, 0], eyeL: 1, eyeR: 1 },
  smile:     { smile: 0.7, open: 0.05, browL: [0.001, 0], browR: [0.001, 0], eyeL: 0.9, eyeR: 0.9 },
  grin:      { smile: 1, open: 0.35, browL: [0.003, 0], browR: [0.003, 0], eyeL: 0.85, eyeR: 0.85 },
  smirk:     { smile: 0.45, open: 0, browL: [0.004, 0.15], browR: [-0.001, 0], eyeL: 0.95, eyeR: 0.8 },
  surprised: { smile: 0.05, open: 0.6, browL: [0.008, 0], browR: [0.008, 0], eyeL: 1.15, eyeR: 1.15 },
  wink:      { smile: 0.65, open: 0.05, browL: [0.002, 0], browR: [0.004, 0], eyeL: 1, eyeR: 0 },
  sad:       { smile: -0.6, open: 0, browL: [0.003, -0.35], browR: [0.003, 0.35], eyeL: 0.75, eyeR: 0.75 },
  angry:     { smile: -0.35, open: 0.05, browL: [-0.006, 0.35], browR: [-0.006, -0.35], eyeL: 0.7, eyeR: 0.7 },
  kiss:      { smile: -0.45, open: 0.25, browL: [0.002, 0], browR: [0.002, 0], eyeL: 0.55, eyeR: 0.55 },
  thinking:  { smile: 0.05, open: 0, browL: [0.006, -0.2], browR: [-0.002, 0], eyeL: 0.9, eyeR: 0.75 },
};

// ---- Compiler ------------------------------------------------------------------------
const FINGER_BONES = [];
for (const S of ['Left', 'Right']) for (const f of FINGERS) FINGER_BONES.push(`${S}Hand${f}1`, `${S}Hand${f}2`);

function resolveKey(key) {
  const pose = { ...BASE_POSE, ...(key.pose || {}) };
  for (const S of ['Left', 'Right']) Object.assign(pose, handPose(S, key.hands?.[S] || 'relaxed'));
  return { t: key.t, pose, hips: key.hips || [0, 0, 0] };
}

const ease = t => t * t * (3 - 2 * t);

/** Compile a gesture definition into an AnimationClip (resampled with ease-in-out between keys). */
export function compileGesture(name, def, fps = 15) {
  const keys = def.keys.map(resolveKey);
  const bones = Object.keys(keys[0].pose);
  const duration = def.duration ?? keys[keys.length - 1].t;
  const n = Math.max(2, Math.round(duration * fps) + 1);
  const times = new Float32Array(n);
  for (let i = 0; i < n; i++) times[i] = (duration * i) / (n - 1);
  const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), ea = new THREE.Euler(), eb = new THREE.Euler();
  const sample = (t) => { // returns [keyA, keyB, easedT]
    let i = 0; while (i < keys.length - 2 && t > keys[i + 1].t) i++;
    const a = keys[i], b = keys[i + 1];
    const u = b.t === a.t ? 1 : THREE.MathUtils.clamp((t - a.t) / (b.t - a.t), 0, 1);
    return [a, b, ease(u)];
  };
  const tracks = [];
  for (const bone of bones) {
    const values = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      const [a, b, u] = sample(times[i]);
      const ra = a.pose[bone], rb = b.pose[bone];
      qa.setFromEuler(ea.set(D(ra[0]), D(ra[1]), D(ra[2]))); qb.setFromEuler(eb.set(D(rb[0]), D(rb[1]), D(rb[2])));
      qa.slerp(qb, u); qa.toArray(values, i * 4);
    }
    tracks.push(new THREE.QuaternionKeyframeTrack(`${bone}.quaternion`, times, values));
  }
  const pv = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const [a, b, u] = sample(times[i]);
    for (let k = 0; k < 3; k++) pv[i * 3 + k] = HIPS_REST[k] + a.hips[k] + (b.hips[k] - a.hips[k]) * u;
  }
  tracks.push(new THREE.VectorKeyframeTrack('Hips.position', times, pv));
  return new THREE.AnimationClip(name, duration, tracks);
}

export function compileAll(defs = GESTURES) {
  const out = {};
  for (const [name, def] of Object.entries(defs)) out[name] = compileGesture(name, def);
  return out;
}
