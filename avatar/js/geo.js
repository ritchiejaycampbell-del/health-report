// geo.js — procedural geometry helpers: smooth radius profiles, revolved tubes with
// per-vertex displacement, skin weight assignment, and per-material merging.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** Smooth 1-D interpolation through [x, value] control points (Catmull-Rom Hermite). */
export function profile(points) {
  const p = [...points].sort((a, b) => a[0] - b[0]);
  const n = p.length;
  return (x) => {
    if (x <= p[0][0]) return p[0][1];
    if (x >= p[n - 1][0]) return p[n - 1][1];
    let i = 0;
    while (i < n - 2 && x > p[i + 1][0]) i++;
    const [x0, y0] = p[i], [x1, y1] = p[i + 1];
    const xm = p[Math.max(i - 1, 0)], xp = p[Math.min(i + 2, n - 1)];
    const h = x1 - x0, t = (x - x0) / h;
    const m0 = i === 0 ? (y1 - y0) / h : (y1 - xm[1]) / (x1 - xm[0]);
    const m1 = i === n - 2 ? (y1 - y0) / h : (xp[1] - y0) / (xp[0] - x0);
    const t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * y0 + (t3 - 2 * t2 + t) * h * m0 + (-2 * t3 + 3 * t2) * y1 + (t3 - t2) * h * m1;
  };
}

/**
 * Surface of revolution around the Y axis between y0 and y1.
 * radius(y) -> r; opts: { zScale(y), disp(x,y,z,nx,nz) -> outward offset, thetaStart,
 * thetaLength, segY, segR, closed }.  A partial sweep (thetaLength < 2π) is left open.
 */
export function revolve(radius, y0, y1, opts = {}) {
  const segY = opts.segY ?? 24, segR = opts.segR ?? 32;
  const thetaStart = opts.thetaStart ?? 0, thetaLength = opts.thetaLength ?? Math.PI * 2;
  const full = Math.abs(thetaLength - Math.PI * 2) < 1e-6;
  const cols = full ? segR : segR + 1;
  const zScale = opts.zScale ?? (() => 1);
  const pos = [], idx = [];
  for (let i = 0; i <= segY; i++) {
    const y = y0 + (y1 - y0) * (i / segY);
    const r = Math.max(radius(y), 0), zs = zScale(y);
    for (let j = 0; j < cols; j++) {
      const th = thetaStart + thetaLength * (j / segR);
      const nx = Math.cos(th), nz = Math.sin(th);
      let x = r * nx, z = r * nz * zs;
      if (opts.disp) { const d = opts.disp(x, y, z, nx, nz); x += nx * d; z += nz * d; }
      pos.push(x, y, z);
    }
  }
  for (let i = 0; i < segY; i++) for (let j = 0; j < segR; j++) {
    if (!full && j === segR) break;
    const a = i * cols + j, b = i * cols + ((j + 1) % cols), c = a + cols, d = b + cols;
    idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Tube along a smooth curve through points (Vector3[]). */
export function strand(points, radius, seg = 24, radial = 8, taper = 1) {
  const curve = new THREE.CatmullRomCurve3(points);
  const g = new THREE.TubeGeometry(curve, seg, radius, radial, false);
  if (taper !== 1) {
    // scale radius linearly along the tube toward `taper` at the end
    const p = g.attributes.position, n = seg + 1;
    const ring = radial + 1;
    for (let i = 0; i < p.count; i++) {
      const s = Math.floor(i / ring) / (n - 1);
      const c = curve.getPoint(s);
      const k = 1 + (taper - 1) * s;
      p.setXYZ(i, c.x + (p.getX(i) - c.x) * k, c.y + (p.getY(i) - c.y) * k, c.z + (p.getZ(i) - c.z) * k);
    }
    g.computeVertexNormals();
  }
  return g;
}

/** Capsule with hemispherical ends whose axis runs from the local origin down -Y for `length`. */
export function capsuleY(r, length) {
  const core = Math.max(length - 2 * r, 0.0001);
  const g = new THREE.CapsuleGeometry(r, core, 6, 16);
  g.translate(0, -length / 2, 0);
  return g;
}

/** Bake a geometry authored in a bone's rest-local frame into world rest space. */
export function toWorld(g, bone) { return g.applyMatrix4(bone.matrixWorld); }

/**
 * Assign skin indices/weights. weightFn(x, y, z) returns [[boneIndex, weight], ...] (≤ 4).
 * Geometry must already be in world rest space.
 */
export function skin(g, weightFn) {
  const p = g.attributes.position, n = p.count;
  const si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const w = weightFn(p.getX(i), p.getY(i), p.getZ(i));
    let sum = 0; for (const [, v] of w) sum += v;
    for (let k = 0; k < 4; k++) {
      si[i * 4 + k] = w[k] ? w[k][0] : 0;
      sw[i * 4 + k] = w[k] ? w[k][1] / sum : 0;
    }
  }
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
  g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
  return g;
}

/** Weight function for a stack of bones along Y: smooth blend between neighbours. */
export function stackWeights(rig, names) {
  const ys = names.map(n => rig.byName.get(n).getWorldPosition(new THREE.Vector3()).y);
  const ids = names.map(n => rig.index.get(n));
  return (x, y) => {
    if (y <= ys[0]) return [[ids[0], 1]];
    if (y >= ys[ys.length - 1]) return [[ids[ids.length - 1], 1]];
    let i = 0; while (y > ys[i + 1]) i++;
    const t = THREE.MathUtils.smoothstep(y, ys[i], ys[i + 1]);
    return [[ids[i], 1 - t], [ids[i + 1], t]];
  };
}

/** Collects geometries by material key and produces one SkinnedMesh per material. */
export class PartBag {
  constructor(rig) { this.rig = rig; this.parts = new Map(); }
  /** Add geometry authored in bone-local space, rigidly bound to that bone. */
  rigid(matKey, g, boneName) {
    const bone = this.rig.byName.get(boneName), id = this.rig.index.get(boneName);
    this.add(matKey, skin(toWorld(g, bone), () => [[id, 1]]));
  }
  /** Add world-space geometry with a custom weight function. */
  add(matKey, g) { g.deleteAttribute('uv'); if (!this.parts.has(matKey)) this.parts.set(matKey, []); this.parts.get(matKey).push(g); }
  build(materials, group, tag) {
    for (const [key, list] of this.parts) {
      const g = mergeGeometries(list, false);
      const m = new THREE.SkinnedMesh(g, materials[key]);
      m.name = `${tag}_${key}`;
      m.castShadow = m.receiveShadow = true;
      m.frustumCulled = false;
      group.add(m);
      m.bind(this.rig.skeleton, new THREE.Matrix4());
      m.userData.matKey = key;
    }
    return group;
  }
}

export function disposeGroup(group) {
  group.traverse(o => { if (o.geometry) o.geometry.dispose(); });
  group.removeFromParent();
}
