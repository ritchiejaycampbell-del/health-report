// body.js — builds the avatar's body, head and hair on top of the rig from rig.js.
import * as THREE from 'three';
import { profile, revolve, strand, capsuleY, PartBag, stackWeights, skin, toWorld } from './geo.js';

export const DEFAULT_BODY = {
  height: 1.0, build: 1.0, bust: 1.0, waist: 1.0, hips: 1.0,
  skin: '#c4855c', hair: '#e6c476', eyes: '#5f93ad', lips: '#c86f79',
  hairStyle: 'ponytail',
};

export const HAIR_STYLES = { ponytail: 'High ponytail', down: 'Long & loose', bun: 'Top bun', bob: 'Short bob' };

export function makeMaterials(cfg) {
  const hair = new THREE.Color(cfg.hair);
  return {
    skin: new THREE.MeshPhysicalMaterial({ color: cfg.skin, roughness: 0.6, sheen: 0.35, sheenColor: 0xffd7bf, sheenRoughness: 0.7 }),
    hair: new THREE.MeshPhysicalMaterial({ color: hair, roughness: 0.42, clearcoat: 0.3, clearcoatRoughness: 0.5, side: THREE.DoubleSide }),
    brow: new THREE.MeshStandardMaterial({ color: hair.clone().multiplyScalar(0.5), roughness: 0.7 }),
    lips: new THREE.MeshPhysicalMaterial({ color: cfg.lips, roughness: 0.3, clearcoat: 0.6 }),
    eyeWhite: new THREE.MeshStandardMaterial({ color: 0xf7f6f3, roughness: 0.2 }),
    iris: new THREE.MeshStandardMaterial({ color: cfg.eyes, roughness: 0.25 }),
    pupil: new THREE.MeshStandardMaterial({ color: 0x0a0a0e, roughness: 0.3 }),
    glint: new THREE.MeshBasicMaterial({ color: 0xffffff }),
    mouthInner: new THREE.MeshStandardMaterial({ color: 0x4a1d24, roughness: 0.8 }),
    teeth: new THREE.MeshStandardMaterial({ color: 0xf2efe8, roughness: 0.35 }),
    tie: new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.6 }),
  };
}

/** Torso surface shared by body and clothing: radius(y), zScale(y), disp(), weights(). */
export function torsoSurface(rig, cfg) {
  const b = cfg.build, h = cfg.hips * b, w = cfg.waist * b;
  const radius = profile([
    [0.78, 0.06], [0.82, 0.135 * h], [0.90, 0.168 * h], [0.97, 0.152 * h], [1.06, 0.118 * w],
    [1.13, 0.124 * w], [1.22, 0.14 * b], [1.30, 0.15 * b], [1.38, 0.156 * b], [1.43, 0.11], [1.47, 0.065], [1.52, 0.06],
  ]);
  const zScale = profile([[0.80, 0.78], [0.90, 0.72], [1.06, 0.62], [1.30, 0.62], [1.40, 0.66], [1.50, 0.95]]);
  const bustA = 0.048 * cfg.bust, gluteA = 0.03 * cfg.hips;
  const disp = (x, y, z, nx, nz) => {
    let d = 0;
    if (nz > 0) {
      const ex = ((Math.abs(x) - 0.058) / 0.055) ** 2, ey = ((y - 1.285) / 0.06) ** 2;
      d += bustA * Math.exp(-(ex + ey)) * Math.pow(nz, 1.4);
    } else {
      const ex = ((Math.abs(x) - 0.06) / 0.075) ** 2, ey = ((y - 0.9) / 0.06) ** 2;
      d += gluteA * Math.exp(-(ex + ey)) * Math.pow(-nz, 1.2);
    }
    return d;
  };
  const weights = stackWeights(rig, ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck']);
  return { radius, zScale, disp, weights };
}

// Limb radius profiles in bone-local y (0 at the joint, negative downward).
export function limbProfiles(b) {
  return {
    Arm: profile([[0, 0.05 * b], [-0.08, 0.047 * b], [-0.2, 0.04 * b], [-0.27, 0.036 * b]]),
    ForeArm: profile([[0, 0.037 * b], [-0.06, 0.037 * b], [-0.18, 0.03 * b], [-0.25, 0.026 * b]]),
    UpLeg: profile([[0, 0.08 * b], [-0.1, 0.078 * b], [-0.3, 0.062 * b], [-0.43, 0.052 * b]]),
    Leg: profile([[0, 0.054 * b], [-0.1, 0.058 * b], [-0.2, 0.05 * b], [-0.33, 0.036 * b], [-0.4, 0.033 * b]]),
    joints: { Arm: 0.05 * b, ForeArm: 0.037 * b, Hand: 0.026 * b, UpLeg: 0.08 * b, Leg: 0.053 * b, Foot: 0.034 * b },
  };
}

export const HEAD_C = new THREE.Vector3(0, 0.10, 0); // head centre in Head-bone space
export const HEAD_R = 0.105;

function sphere(r, seg = 24) { return new THREE.SphereGeometry(r, seg, Math.round(seg * 0.75)); }

/** Build the body. Returns { group, headGroup, face, materials, dispose }. */
export function buildBody(rig, cfg) {
  const materials = makeMaterials(cfg);
  const bag = new PartBag(rig);
  const b = cfg.build;
  const T = torsoSurface(rig, cfg);
  const L = limbProfiles(b);

  // Torso: one smooth-skinned surface from below the hips up into the neck.
  bag.add('skin', skin(revolve(T.radius, 0.78, 1.47, { zScale: T.zScale, disp: T.disp, segY: 40, segR: 48 }), T.weights));
  // Neck and head
  bag.rigid('skin', revolve(() => 0.049 * b, 0, 0.13, { segY: 4, segR: 20 }), 'Neck');
  const headG = sphere(HEAD_R, 40); headG.scale(0.97, 1.15, 1.02); headG.translate(HEAD_C.x, HEAD_C.y, HEAD_C.z);
  bag.rigid('skin', headG, 'Head');
  for (const s of [1, -1]) { const e = sphere(0.02, 12); e.scale(0.35, 1, 0.8); e.translate(0.1 * s, 0.105, -0.005); bag.rigid('skin', e, 'Head'); }
  // Nose
  const nose = sphere(0.011, 12); nose.scale(0.85, 1.05, 1.1); nose.translate(0, 0.092, 0.104); bag.rigid('skin', nose, 'Head');
  const bridge = capsuleY(0.0065, 0.026); bridge.rotateX(0.35); bridge.translate(0, 0.12, 0.095); bag.rigid('skin', bridge, 'Head');

  for (const S of ['Left', 'Right']) {
    const sx = S === 'Left' ? 1 : -1;
    // Arms
    bag.rigid('skin', sphere(L.joints.Arm), `${S}Arm`);
    bag.rigid('skin', revolve(L.Arm, 0, -0.27, { segY: 10, segR: 20 }), `${S}Arm`);
    bag.rigid('skin', sphere(L.joints.ForeArm), `${S}ForeArm`);
    bag.rigid('skin', revolve(L.ForeArm, 0, -0.25, { segY: 10, segR: 20 }), `${S}ForeArm`);
    bag.rigid('skin', sphere(L.joints.Hand), `${S}Hand`);
    const palm = new THREE.CapsuleGeometry(0.039, 0.03, 4, 14); palm.scale(0.4, 1, 1); palm.translate(0, -0.05, 0);
    bag.rigid('skin', palm, `${S}Hand`);
    const segLen = { Thumb: [0.035, 0.03], Index: [0.036, 0.03], Middle: [0.038, 0.032], Ring: [0.035, 0.029], Pinky: [0.03, 0.025] };
    for (const f of Object.keys(segLen)) {
      const r = f === 'Thumb' ? 0.0095 : f === 'Pinky' ? 0.0075 : 0.0085;
      bag.rigid('skin', capsuleY(r, segLen[f][0] + r), `${S}Hand${f}1`);
      bag.rigid('skin', capsuleY(r * 0.95, segLen[f][1] + r * 0.9), `${S}Hand${f}2`);
    }
    // Legs
    bag.rigid('skin', sphere(L.joints.UpLeg), `${S}UpLeg`);
    bag.rigid('skin', revolve(L.UpLeg, 0, -0.43, { segY: 12, segR: 24 }), `${S}UpLeg`);
    bag.rigid('skin', sphere(L.joints.Leg), `${S}Leg`);
    bag.rigid('skin', revolve(L.Leg, 0, -0.40, { segY: 12, segR: 24 }), `${S}Leg`);
    bag.rigid('skin', sphere(L.joints.Foot), `${S}Foot`);
    const foot = new THREE.CapsuleGeometry(0.031, 0.09, 4, 14); foot.rotateX(Math.PI / 2); foot.scale(1.15, 0.75, 1); foot.translate(0, -0.036, 0.055);
    bag.rigid('skin', foot, `${S}Foot`);
    const toe = new THREE.CapsuleGeometry(0.026, 0.035, 4, 12); toe.rotateX(Math.PI / 2); toe.scale(1.25, 0.6, 1); toe.translate(0, 0.0, 0.022);
    bag.rigid('skin', toe, `${S}ToeBase`);
  }

  // Hair
  buildHair(bag, cfg.hairStyle);

  const group = new THREE.Group(); group.name = 'Body';
  bag.build(materials, group, 'body');

  // Face rig (regular meshes attached to the Head bone so expressions can move them)
  const headGroup = new THREE.Group(); headGroup.name = 'Face';
  rig.byName.get('Head').add(headGroup);
  const face = buildFace(headGroup, materials);
  if (cfg.hairStyle === 'ponytail') addStrands(headGroup, materials);

  return {
    group, headGroup, face, materials,
    dispose() {
      group.traverse(o => o.geometry?.dispose()); group.removeFromParent();
      headGroup.traverse(o => o.geometry?.dispose()); headGroup.removeFromParent();
      Object.values(materials).forEach(m => m.dispose());
    },
  };
}

function buildHair(bag, style) {
  const cap = (thetaStart, thetaLength, phiStart = 0, phiLength = Math.PI * 2, r = 0.112) => {
    const g = new THREE.SphereGeometry(r, 40, 24, phiStart, phiLength, thetaStart, thetaLength);
    g.scale(0.99, 1.13, 1.02); g.translate(0, 0.104, -0.006); return g;
  };
  bag.rigid('hair', cap(0, Math.PI * 0.27), 'Head');                       // crown, all around
  const backDepth = style === 'bob' ? 0.46 : style === 'down' ? 0.42 : 0.36;
  bag.rigid('hair', cap(Math.PI * 0.26, Math.PI * backDepth, Math.PI * 0.78, Math.PI * 1.44), 'Head'); // sides + back, face left open
  if (style === 'ponytail') {
    const poof = sphere(0.04, 16); poof.scale(1.1, 0.9, 1); poof.translate(0, -0.005, 0); bag.rigid('hair', poof, 'PonyTail1');
    const tie = new THREE.TorusGeometry(0.024, 0.006, 8, 18); tie.rotateX(Math.PI / 2); tie.translate(0, -0.03, 0); bag.rigid('tie', tie, 'PonyTail1');
    bag.rigid('hair', revolve(profile([[0, 0.033], [-0.05, 0.038], [-0.13, 0.032]]), 0, -0.135, { segY: 8, segR: 16 }), 'PonyTail1');
    bag.rigid('hair', revolve(profile([[0, 0.032], [-0.06, 0.028], [-0.12, 0.02]]), 0, -0.125, { segY: 8, segR: 16 }), 'PonyTail2');
    bag.rigid('hair', revolve(profile([[0, 0.019], [-0.06, 0.013], [-0.12, 0.002]]), 0, -0.12, { segY: 8, segR: 16 }), 'PonyTail3');
  } else if (style === 'bun') {
    const bun = sphere(0.048, 20); bun.scale(1, 0.9, 1); bun.translate(0, 0.2, -0.06); bag.rigid('hair', bun, 'Head');
    const tie = new THREE.TorusGeometry(0.034, 0.006, 8, 18); tie.rotateX(Math.PI * 0.35); tie.translate(0, 0.19, -0.03); bag.rigid('tie', tie, 'Head');
  } else if (style === 'down') {
    const curtain = revolve(profile([[0.15, 0.09], [0.08, 0.116], [-0.05, 0.125], [-0.2, 0.128], [-0.3, 0.115], [-0.36, 0.06]]), 0.15, -0.36,
      { thetaStart: Math.PI * 0.8, thetaLength: Math.PI * 1.4, segY: 16, segR: 24, zScale: () => 1.02 });
    curtain.translate(0, 0.0, -0.01); bag.rigid('hair', curtain, 'Head');
  } else if (style === 'bob') {
    const rim = revolve(profile([[0.1, 0.116], [0.0, 0.122], [-0.05, 0.118], [-0.075, 0.09]]), 0.1, -0.075,
      { thetaStart: Math.PI * 0.72, thetaLength: Math.PI * 1.56, segY: 8, segR: 24 });
    rim.translate(0, 0.004, -0.006); bag.rigid('hair', rim, 'Head');
  }
}

function addStrands(headGroup, materials) {
  for (const s of [1, -1]) {
    const pts = [new THREE.Vector3(0.086 * s, 0.165, 0.045), new THREE.Vector3(0.097 * s, 0.125, 0.058), new THREE.Vector3(0.094 * s, 0.07, 0.07), new THREE.Vector3(0.086 * s, 0.015, 0.068)];
    headGroup.add(new THREE.Mesh(strand(pts, 0.006, 16, 8, 0.35), materials.hair));
  }
}

function buildFace(headGroup, M) {
  const face = { eyes: {}, brows: {}, mouth: {} };
  for (const S of ['Left', 'Right']) {
    const s = S === 'Left' ? 1 : -1;
    const eye = new THREE.Group(); eye.position.set(0.036 * s, 0.113, 0.086); headGroup.add(eye);
    eye.add(new THREE.Mesh(sphere(0.0165, 20), M.eyeWhite));
    const pupilGroup = new THREE.Group(); eye.add(pupilGroup);
    const iris = new THREE.Mesh(sphere(0.0092, 16), M.iris); iris.scale.set(1, 1, 0.35); iris.position.z = 0.0135; pupilGroup.add(iris);
    const pupil = new THREE.Mesh(sphere(0.0044, 12), M.pupil); pupil.scale.set(1, 1, 0.3); pupil.position.z = 0.0163; pupilGroup.add(pupil);
    const glint = new THREE.Mesh(sphere(0.0022, 8), M.glint); glint.position.set(0.003, 0.004, 0.0172); pupilGroup.add(glint);
    const lid = new THREE.Mesh(new THREE.SphereGeometry(0.0182, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), M.skin);
    lid.rotation.x = -1.05; // open; blink rotates toward +0.35
    eye.add(lid);
    const lowerLid = new THREE.Mesh(new THREE.SphereGeometry(0.018, 20, 8, 0, Math.PI * 2, Math.PI * 0.72, Math.PI * 0.28), M.skin);
    eye.add(lowerLid);
    face.eyes[S] = { group: eye, pupilGroup, lid, open: 1 };
    // Brow
    const brow = new THREE.Group(); brow.position.set(0.038 * s, 0.142, 0.086); headGroup.add(brow);
    const bpts = [new THREE.Vector3(-0.02 * s, -0.003, 0.006), new THREE.Vector3(0, 0.004, 0.003), new THREE.Vector3(0.02 * s, -0.002, -0.006)];
    brow.add(new THREE.Mesh(strand(bpts, 0.0035, 12, 6, 0.6), M.brow));
    face.brows[S] = { group: brow, base: brow.position.clone() };
  }
  // Mouth: lips rebuilt from curves when smile/open change.
  const mouth = new THREE.Group(); mouth.position.set(0, 0.06, 0.094); headGroup.add(mouth);
  const upper = new THREE.Mesh(new THREE.BufferGeometry(), M.lips), lower = new THREE.Mesh(new THREE.BufferGeometry(), M.lips);
  const inner = new THREE.Mesh(sphere(0.02, 16), M.mouthInner); inner.scale.set(1, 0.5, 0.35);
  const teeth = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.006, 0.004), M.teeth); teeth.position.set(0, 0.004, 0.002);
  mouth.add(upper, lower, inner, teeth);
  const set = (smile, open) => {
    const w = 0.024 + 0.006 * smile, lift = 0.011 * smile - 0.003 * Math.min(0, smile);
    const drop = 0.016 * open;
    const up = [new THREE.Vector3(-w, lift, -0.006), new THREE.Vector3(-w * 0.5, 0.001 - open * 0.002, 0.002), new THREE.Vector3(0, -0.0005, 0.004), new THREE.Vector3(w * 0.5, 0.001 - open * 0.002, 0.002), new THREE.Vector3(w, lift, -0.006)];
    const lo = [new THREE.Vector3(-w, lift - 0.001, -0.006), new THREE.Vector3(-w * 0.5, -0.006 - drop, 0.002), new THREE.Vector3(0, -0.007 - drop, 0.004), new THREE.Vector3(w * 0.5, -0.006 - drop, 0.002), new THREE.Vector3(w, lift - 0.001, -0.006)];
    upper.geometry.dispose(); lower.geometry.dispose();
    upper.geometry = strand(up, 0.0042, 24, 8); lower.geometry = strand(lo, 0.005, 24, 8);
    inner.scale.set(0.9 + smile * 0.25, 0.15 + open * 0.55, 0.35); inner.position.set(0, -0.003 - drop * 0.5, -0.004);
    inner.visible = open > 0.05 || smile > 0.6; teeth.visible = open > 0.15 || smile > 0.6;
    teeth.position.y = 0.0 - open * 0.002; teeth.scale.x = 0.8 + smile * 0.5;
  };
  set(0.15, 0);
  face.mouth = { group: mouth, set, smile: 0.15, open: 0 };
  return face;
}
