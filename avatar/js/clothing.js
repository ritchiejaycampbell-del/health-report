// clothing.js — garments, footwear and accessories built on the same surfaces as the body.
import * as THREE from 'three';
import { profile, revolve, strand, PartBag, skin } from './geo.js';
import { torsoSurface, limbProfiles, HEAD_C } from './body.js';

export const CATALOG = {
  top: { bikini: 'Bikini top', sportsBra: 'Sports bra', crop: 'Crop top', tank: 'Tank top', tshirt: 'T-shirt', longsleeve: 'Long sleeve', hoodie: 'Hoodie' },
  bottom: { bikini: 'Bikini bottoms', shorts: 'Shorts', skirt: 'Skirt', jeans: 'Jeans', leggings: 'Leggings' },
  onePiece: { none: 'Separates (top + bottom)', swimsuit: 'One-piece swimsuit', dress: 'Sundress' },
  shoes: { barefoot: 'Barefoot', sandals: 'Sandals', sneakers: 'Sneakers', boots: 'Boots' },
  accessories: { bracelet: 'Bracelet (left wrist)', navelRing: 'Navel ring', sunglasses: 'Sunglasses', cap: 'Cap', necklace: 'Necklace', earrings: 'Hoop earrings' },
};

export const DEFAULT_OUTFIT = {
  top: 'bikini', bottom: 'bikini', onePiece: 'none', shoes: 'barefoot',
  accessories: ['bracelet', 'navelRing'],
  colors: { top: '#141414', bottom: '#141414', onePiece: '#1d3557', shoes: '#f4f4f4', accessory: '#2b2b2b' },
};

const PI = Math.PI;
const sphere = (r, seg = 20) => new THREE.SphereGeometry(r, seg, Math.round(seg * 0.75));

/** Patch of the torso surface over a (theta, y) domain with theta-dependent y bounds. World space. */
function sheet(T, off, th0, th1, yLo, yHi, segT = 24, segY = 12) {
  const pos = [], idx = [];
  for (let i = 0; i <= segY; i++) for (let j = 0; j <= segT; j++) {
    const th = th0 + (th1 - th0) * (j / segT), t = i / segY;
    const lo = typeof yLo === 'function' ? yLo(th) : yLo, hi = typeof yHi === 'function' ? yHi(th) : yHi;
    const y = lo + (hi - lo) * t, r = T.radius(y) + off, zs = T.zScale(y), nx = Math.cos(th), nz = Math.sin(th);
    let x = r * nx, z = r * nz * zs; const d = T.disp(x, y, z, nx, nz); x += nx * d; z += nz * d;
    pos.push(x, y, z);
  }
  const cols = segT + 1;
  for (let i = 0; i < segY; i++) for (let j = 0; j < segT; j++) {
    const a = i * cols + j, b = a + 1, c = a + cols, d = c + 1; idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}

/** World point on the torso surface at height y and lateral x (front if front, else back), pushed out by off. */
function surfPt(T, x, y, off, front = true) {
  const r = T.radius(y), zs = T.zScale(y), nx = THREE.MathUtils.clamp(x / r, -0.99, 0.99);
  const nz = Math.sqrt(1 - nx * nx) * (front ? 1 : -1);
  const px = r * nx, pz = r * nz * zs; const d = T.disp(px, y, pz, nx, nz);
  return new THREE.Vector3(px + nx * (d + off), y, pz + nz * (d + off));
}

/** Band of torso surface between two heights (full ring). */
const band = (T, off, y0, y1, segY = 12) => revolve(y => T.radius(y) + off, y0, y1, { zScale: T.zScale, disp: T.disp, segY, segR: 48 });

/** Bikini / swimsuit bottoms: high-cut front and back panels plus a waist string. */
function bottomsPanels(bag, key, T, off, yTop = 0.92) {
  const vee = (centre, base, rise) => th => base + rise * Math.pow(Math.abs(th - centre) / (0.35 * PI), 1.6);
  bag.add(key, skin(sheet(T, off, 0.15 * PI, 0.85 * PI, vee(0.5 * PI, 0.795, 0.11), yTop, 28, 12), T.weights));
  bag.add(key, skin(sheet(T, off, 1.15 * PI, 1.85 * PI, vee(1.5 * PI, 0.785, 0.10), yTop + 0.01, 28, 12), T.weights));
  bag.add(key, skin(band(T, off + 0.002, yTop - 0.004, yTop + 0.004, 2), T.weights));
}

function strap(bag, key, T, x, yFront, yBack) {
  const pts = [surfPt(T, x, yFront, 0.008), surfPt(T, x * 1.05, 1.41, 0.01), new THREE.Vector3(x * 1.15, 1.45, 0.005), surfPt(T, x * 1.05, 1.41, 0.01, false), surfPt(T, x, yBack, 0.008, false)];
  bag.add(key, skin(strand(pts, 0.006, 16, 6), T.weights));
}

export function buildOutfit(rig, outfit, bodyCfg) {
  const c = outfit.colors;
  const cloth = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1, ...extra });
  const materials = {
    top: cloth(c.top, { roughness: outfit.top === 'bikini' || outfit.top === 'sportsBra' ? 0.5 : 0.85 }),
    bottom: cloth(c.bottom, { roughness: outfit.bottom === 'bikini' || outfit.bottom === 'leggings' ? 0.5 : 0.9 }),
    onePiece: cloth(c.onePiece, { roughness: outfit.onePiece === 'swimsuit' ? 0.45 : 0.85 }),
    shoes: cloth(c.shoes, { roughness: 0.7 }),
    sole: cloth('#e9e6df', { roughness: 0.6 }),
    accessory: cloth(c.accessory, { roughness: 0.6 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.5 }),
    gold: new THREE.MeshStandardMaterial({ color: 0xe0b45a, metalness: 0.95, roughness: 0.25 }),
    lens: new THREE.MeshPhysicalMaterial({ color: 0x111418, roughness: 0.15, clearcoat: 1, side: THREE.DoubleSide }),
  };
  const bag = new PartBag(rig);
  const T = torsoSurface(rig, bodyCfg), L = limbProfiles(bodyCfg.build);
  const off = 0.009;
  const sleeves = (key, len, foreLen = 0, o = off) => {
    for (const S of ['Left', 'Right']) {
      bag.rigid(key, sphere(L.joints.Arm + o), `${S}Arm`);
      bag.rigid(key, revolve(y => L.Arm(y) + o, 0, -len, { segY: 6, segR: 20 }), `${S}Arm`);
      if (foreLen > 0) { bag.rigid(key, sphere(L.joints.ForeArm + o), `${S}ForeArm`); bag.rigid(key, revolve(y => L.ForeArm(y) + o, 0, -foreLen, { segY: 6, segR: 20 }), `${S}ForeArm`); }
    }
  };
  const legs = (key, thighLen, shinLen = 0, o = off) => {
    for (const S of ['Left', 'Right']) {
      bag.rigid(key, sphere(L.joints.UpLeg + o), `${S}UpLeg`);
      bag.rigid(key, revolve(y => L.UpLeg(y) + o, 0, -thighLen, { segY: 8, segR: 24 }), `${S}UpLeg`);
      if (shinLen > 0) { bag.rigid(key, sphere(L.joints.Leg + o), `${S}Leg`); bag.rigid(key, revolve(y => L.Leg(y) + o, 0, -shinLen, { segY: 8, segR: 24 }), `${S}Leg`); }
    }
  };
  const skirt = (key, top, bottom, flare) => {
    const r = profile([[top, T.radius(top) + off], [top - 0.06, T.radius(top - 0.06) + 0.012], [(top + bottom) / 2, 0.17 + flare * 0.4], [bottom, 0.16 + flare]]);
    const zs = profile([[top, T.zScale(top)], [bottom, 0.9]]);
    bag.add(key, skin(revolve(r, top, bottom, { zScale: zs, segY: 14, segR: 48 }), T.weights));
  };

  if (outfit.onePiece === 'swimsuit') {
    bottomsPanels(bag, 'onePiece', T, off, 0.93);
    bag.add('onePiece', skin(band(T, off, 0.925, 1.365, 20), T.weights));
    for (const s of [1, -1]) strap(bag, 'onePiece', T, 0.055 * s, 1.36, 1.35);
  } else if (outfit.onePiece === 'dress') {
    bag.add('onePiece', skin(band(T, off, 0.95, 1.37, 20), T.weights));
    for (const s of [1, -1]) strap(bag, 'onePiece', T, 0.055 * s, 1.365, 1.355);
    skirt('onePiece', 0.96, 0.52, 0.09);
  } else {
    // Tops
    switch (outfit.top) {
      case 'bikini': {
        const cup = (thc) => sheet(T, off, thc - 0.4, thc + 0.4, 1.225, th => 1.375 - 0.15 * Math.abs(th - thc) / 0.4, 20, 12);
        bag.add('top', skin(cup(0.37 * PI), T.weights)); bag.add('top', skin(cup(0.63 * PI), T.weights));
        bag.add('top', skin(band(T, off + 0.001, 1.222, 1.23, 2), T.weights));
        for (const s of [1, -1]) {
          bag.add('top', skin(strand([surfPt(T, 0.056 * s, 1.372, off + 0.002), surfPt(T, 0.036 * s, 1.405, off + 0.003), surfPt(T, 0.018 * s, 1.435, off + 0.003), new THREE.Vector3(0.008 * s, 1.455, 0.054)], 0.004, 12, 6), T.weights));
        }
        const halter = new THREE.TorusGeometry(0.056, 0.004, 6, 24); halter.rotateX(PI / 2); halter.scale(1, 1, 0.95); halter.translate(0, 0.012, 0);
        bag.rigid('top', halter, 'Neck');
        break; }
      case 'sportsBra': bag.add('top', skin(band(T, off, 1.2, 1.365, 14), T.weights)); for (const s of [1, -1]) strap(bag, 'top', T, 0.055 * s, 1.36, 1.35); break;
      case 'crop': bag.add('top', skin(band(T, off, 1.15, 1.42, 16), T.weights)); sleeves('top', 0.08); break;
      case 'tank': bag.add('top', skin(band(T, off, 0.99, 1.38, 20), T.weights)); for (const s of [1, -1]) strap(bag, 'top', T, 0.06 * s, 1.375, 1.365); break;
      case 'tshirt': bag.add('top', skin(band(T, off, 0.975, 1.43, 22), T.weights)); sleeves('top', 0.14); break;
      case 'longsleeve': bag.add('top', skin(band(T, off, 0.975, 1.43, 22), T.weights)); sleeves('top', 0.27, 0.235); break;
      case 'hoodie': {
        const o = 0.016; bag.add('top', skin(band(T, o, 0.96, 1.44, 22), T.weights)); sleeves('top', 0.27, 0.235, o);
        const hood = new THREE.SphereGeometry(0.115, 24, 16, 0.85 * PI, 1.3 * PI, 0.25 * PI, 0.45 * PI); hood.translate(0, 0.02, -0.03);
        bag.rigid('top', hood, 'Neck');
        bag.add('top', skin(sheet(T, o + 0.006, 0.3 * PI, 0.7 * PI, 1.02, 1.13, 12, 4), T.weights)); // pocket
        for (const s of [1, -1]) bag.add('dark', skin(strand([surfPt(T, 0.028 * s, 1.41, o + 0.004), surfPt(T, 0.03 * s, 1.35, o + 0.006), surfPt(T, 0.032 * s, 1.29, o + 0.01)], 0.003, 8, 5), T.weights));
        break; }
    }
    // Bottoms
    switch (outfit.bottom) {
      case 'bikini': {
        bottomsPanels(bag, 'bottom', T, off, 0.915);
        for (const s of [1, -1]) {
          const x = (T.radius(0.915) + off + 0.004) * s;
          bag.add('bottom', skin(sphere(0.012, 10).translate(x, 0.915, 0.0), T.weights));
          bag.add('bottom', skin(strand([new THREE.Vector3(x, 0.915, 0), new THREE.Vector3(x * 1.06, 0.88, 0.012), new THREE.Vector3(x * 1.02, 0.845, 0.02)], 0.0035, 8, 5), T.weights));
          bag.add('bottom', skin(strand([new THREE.Vector3(x, 0.915, 0), new THREE.Vector3(x * 1.06, 0.885, -0.015), new THREE.Vector3(x * 1.03, 0.85, -0.025)], 0.0035, 8, 5), T.weights));
        }
        break; }
      case 'shorts': bag.add('bottom', skin(band(T, off, 0.785, 0.945, 12), T.weights)); legs('bottom', 0.17); break;
      case 'skirt': bag.add('bottom', skin(band(T, off, 0.9, 0.945, 4), T.weights)); skirt('bottom', 0.94, 0.6, 0.06); break;
      case 'jeans': bag.add('bottom', skin(band(T, off, 0.785, 0.945, 12), T.weights)); legs('bottom', 0.43, 0.39); break;
      case 'leggings': bag.add('bottom', skin(band(T, off * 0.6, 0.785, 0.945, 12), T.weights)); legs('bottom', 0.43, 0.395, off * 0.6); break;
    }
  }

  // Footwear
  for (const S of ['Left', 'Right']) {
    const foot = (o, sy = 1) => { const g = new THREE.CapsuleGeometry(0.031 + o, 0.09 + o * 0.5, 4, 14); g.rotateX(PI / 2); g.scale(1.15, 0.75 * sy, 1); g.translate(0, -0.036 + o * 0.2, 0.055); return g; };
    const toeShell = (o) => { const g = new THREE.CapsuleGeometry(0.026 + o, 0.035 + o, 4, 12); g.rotateX(PI / 2); g.scale(1.25, 0.6, 1); g.translate(0, 0.0, 0.022); return g; };
    const sole = (w, h, len, z) => new THREE.BoxGeometry(w, h, len).translate(0, -0.06 + h / 2 - 0.004, z);
    switch (outfit.shoes) {
      case 'sandals':
        bag.rigid('sole', sole(0.085, 0.012, 0.25, 0.065), `${S}Foot`);
        bag.rigid('shoes', strand([new THREE.Vector3(-0.042, -0.05, 0.09), new THREE.Vector3(0, -0.018, 0.1), new THREE.Vector3(0.042, -0.05, 0.09)], 0.005, 8, 6), `${S}Foot`);
        break;
      case 'sneakers':
        bag.rigid('shoes', foot(0.008), `${S}Foot`); bag.rigid('shoes', toeShell(0.008), `${S}ToeBase`); bag.rigid('shoes', sphere(L.joints.Foot + 0.006), `${S}Foot`);
        bag.rigid('sole', sole(0.095, 0.022, 0.26, 0.062), `${S}Foot`);
        break;
      case 'boots':
        bag.rigid('shoes', foot(0.009), `${S}Foot`); bag.rigid('shoes', toeShell(0.009), `${S}ToeBase`); bag.rigid('shoes', sphere(L.joints.Foot + 0.01), `${S}Foot`);
        bag.rigid('shoes', revolve(y => L.Leg(y) + 0.01, -0.2, -0.4, { segY: 6, segR: 20 }), `${S}Leg`);
        bag.rigid('dark', sole(0.095, 0.025, 0.26, 0.062), `${S}Foot`);
        break;
    }
  }

  // Accessories
  const acc = new Set(outfit.accessories || []);
  if (acc.has('bracelet')) { const g = new THREE.TorusGeometry(0.03, 0.0035, 8, 24); g.rotateX(PI / 2); g.scale(0.6, 1, 1); g.translate(0, -0.012, 0); bag.rigid('dark', g, 'LeftHand'); }
  if (acc.has('navelRing')) {
    const z = T.radius(1.058) * T.zScale(1.058) + 0.003;
    bag.add('gold', skin(new THREE.TorusGeometry(0.0045, 0.0012, 6, 12).translate(0, 1.062, z), T.weights));
    bag.add('gold', skin(sphere(0.0028, 8).translate(0, 1.0565, z + 0.001), T.weights));
  }
  if (acc.has('sunglasses')) {
    for (const s of [1, -1]) { const lens = sphere(0.019, 16); lens.scale(1.15, 0.8, 0.3); lens.translate(0.036 * s, HEAD_C.y + 0.013, 0.105); bag.rigid('lens', lens, 'Head'); }
    bag.rigid('dark', new THREE.BoxGeometry(0.02, 0.004, 0.004).translate(0, HEAD_C.y + 0.016, 0.104), 'Head');
    for (const s of [1, -1]) { const arm = new THREE.BoxGeometry(0.004, 0.005, 0.11); arm.translate(0.098 * s, HEAD_C.y + 0.016, 0.045); bag.rigid('dark', arm, 'Head'); }
  }
  if (acc.has('cap')) {
    const dome = new THREE.SphereGeometry(0.118, 32, 16, 0, PI * 2, 0, PI * 0.45); dome.scale(1, 0.95, 1.02); dome.translate(0, HEAD_C.y + 0.012, -0.004);
    bag.rigid('accessory', dome, 'Head');
    const brim = new THREE.CircleGeometry(0.135, 24, PI * 1.1, PI * 0.8); brim.rotateX(-PI / 2); brim.scale(0.85, 1, 1); brim.translate(0, HEAD_C.y + 0.055, 0.03); brim.rotateX(0.18);
    bag.rigid('accessory', brim, 'Head');
  }
  if (acc.has('necklace')) {
    const g = new THREE.TorusGeometry(0.062, 0.0022, 6, 32); g.rotateX(PI / 2 + 0.25); g.scale(1, 1, 0.85); g.translate(0, 0.02, 0.01); bag.rigid('gold', g, 'Neck');
    bag.rigid('gold', sphere(0.006, 10).translate(0, -0.035, 0.078), 'Neck');
  }
  if (acc.has('earrings')) for (const s of [1, -1]) { const g = new THREE.TorusGeometry(0.014, 0.0016, 6, 20); g.rotateY(PI / 2); g.translate(0.105 * s, 0.078, -0.004); bag.rigid('gold', g, 'Head'); }

  const group = new THREE.Group(); group.name = 'Outfit';
  bag.build(materials, group, 'outfit');
  return { group, materials, dispose() { group.traverse(o => o.geometry?.dispose()); group.removeFromParent(); Object.values(materials).forEach(m => m.dispose()); } };
}
