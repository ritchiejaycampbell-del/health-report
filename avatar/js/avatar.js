// avatar.js — the Avatar: rig + body + outfit + animation, expressions, look-at, ponytail
// physics and speech lip-sync. Everything the UI and the window.avatar API drive lives here.
import * as THREE from 'three';
import { buildSkeleton } from './rig.js';
import { buildBody, DEFAULT_BODY, HAIR_STYLES } from './body.js';
import { buildOutfit, DEFAULT_OUTFIT, CATALOG } from './clothing.js';
import { GESTURES, EXPRESSIONS, compileAll } from './gestures.js';

const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _m = new THREE.Matrix4();
const DOWN = new THREE.Vector3(0, -1, 0);

export class Avatar {
  constructor() {
    this.group = new THREE.Group(); this.group.name = 'Avatar';
    this.rig = buildSkeleton(); this.group.add(this.rig.root);
    this.bodyCfg = { ...DEFAULT_BODY };
    this.outfitCfg = JSON.parse(JSON.stringify(DEFAULT_OUTFIT));
    this.clips = compileAll();
    this.mixer = new THREE.AnimationMixer(this.group);
    this.actions = {};
    for (const [n, clip] of Object.entries(this.clips)) {
      const a = this.mixer.clipAction(clip);
      a.setLoop(GESTURES[n].loop ? THREE.LoopRepeat : THREE.LoopOnce, Infinity); a.clampWhenFinished = true;
      this.actions[n] = a;
    }
    this._resolvers = new Map();
    this.mixer.addEventListener('finished', e => this._finished(e.action));
    this.current = this.actions.idle; this.currentName = 'idle'; this.current.play();
    this.baseExpression = 'smile'; this.expr = { ...EXPRESSIONS.neutral }; this.exprTarget = EXPRESSIONS.smile;
    this.blink = { t: 2, phase: -1 };
    this.look = { enabled: true, target: new THREE.Vector3(0, 1.6, 4), yaw: 0, pitch: 0 };
    this.speech = { active: false, open: 0, until: 0, text: '' };
    this.onSpeech = null; // callback(text | null)
    this.time = 0;
    this._initPonytail();
    this.rebuild();
  }

  // ---- construction ----------------------------------------------------------------
  rebuild() { this.rebuildBody(); this.rebuildOutfit(); }
  rebuildBody() {
    this.body?.dispose();
    this.group.scale.setScalar(1); this.rig.root.updateMatrixWorld(true);
    this.body = buildBody(this.rig, this.bodyCfg); this.group.add(this.body.group);
    this.group.scale.setScalar(this.bodyCfg.height);
  }
  rebuildOutfit() {
    this.outfit?.dispose();
    this.group.scale.setScalar(1); this.rig.root.updateMatrixWorld(true);
    this.outfit = buildOutfit(this.rig, this.outfitCfg, this.bodyCfg); this.group.add(this.outfit.group);
    this.group.scale.setScalar(this.bodyCfg.height);
  }
  setBody(partial) { Object.assign(this.bodyCfg, partial); this.rebuild(); return this.bodyCfg; }
  setOutfit(partial) {
    const { colors, ...rest } = partial || {};
    Object.assign(this.outfitCfg, rest); if (colors) Object.assign(this.outfitCfg.colors, colors);
    this.rebuildOutfit(); return this.outfitCfg;
  }
  toggleAccessory(name, on) {
    const set = new Set(this.outfitCfg.accessories);
    if (on === undefined) on = !set.has(name);
    on ? set.add(name) : set.delete(name);
    this.outfitCfg.accessories = [...set]; this.rebuildOutfit(); return on;
  }
  setHair(style, color) { if (style) this.bodyCfg.hairStyle = style; if (color) this.bodyCfg.hair = color; this.rebuildBody(); }
  static get catalog() { return { ...CATALOG, hair: HAIR_STYLES }; }
  static get gestures() { return Object.fromEntries(Object.entries(GESTURES).map(([k, v]) => [k, { label: v.label, loop: !!v.loop, duration: v.duration }])); }
  static get expressions() { return Object.keys(EXPRESSIONS); }

  // ---- animation -------------------------------------------------------------------
  /** Play a gesture. Resolves when a one-shot gesture ends (looping gestures resolve once blended in). */
  play(name, { fade = 0.35 } = {}) {
    const next = this.actions[name]; const def = GESTURES[name];
    if (!next) return Promise.reject(new Error(`Unknown gesture "${name}". Known: ${Object.keys(GESTURES).join(', ')}`));
    for (const a of Object.values(this.actions)) if (a !== next && a.isRunning()) a.fadeOut(fade);
    if (this._resolvers.has(this.current)) { this._resolvers.get(this.current)(); this._resolvers.delete(this.current); }
    next.reset().setEffectiveTimeScale(1).setEffectiveWeight(1).fadeIn(fade).play();
    this.current = next; this.currentName = name;
    if (def.face) this.setExpression(def.face, true);
    else if (name === 'idle') this.setExpression(this.baseExpression);
    return new Promise(resolve => {
      if (def.loop) setTimeout(resolve, fade * 1000); else this._resolvers.set(next, resolve);
    });
  }
  stop() { return this.play('idle', { fade: 0.5 }); }
  _finished(action) {
    const resolve = this._resolvers.get(action); if (resolve) { this._resolvers.delete(action); resolve(); }
    if (action === this.current) this.play('idle', { fade: 0.5 });
  }

  setExpression(name, temporary = false) {
    const e = EXPRESSIONS[name]; if (!e) return false;
    this.exprTarget = e; if (!temporary) this.baseExpression = name; return true;
  }

  // ---- per-frame -------------------------------------------------------------------
  update(dt) {
    dt = Math.min(dt, 0.05); this.time += dt;
    this.mixer.update(dt);
    this._updateLook(dt);
    this.group.updateMatrixWorld(true);
    this._updatePonytail(dt);
    this._updateFace(dt);
  }

  _updateLook(dt) {
    const head = this.rig.byName.get('Head');
    let yaw = 0, pitch = 0;
    if (this.look.enabled) {
      head.getWorldPosition(_v); _v2.copy(this.look.target).sub(_v);
      // express in the avatar's facing frame
      _v2.applyQuaternion(_q.copy(this.group.quaternion).invert());
      yaw = THREE.MathUtils.clamp(Math.atan2(_v2.x, _v2.z), -0.9, 0.9);
      pitch = THREE.MathUtils.clamp(Math.atan2(_v2.y, Math.hypot(_v2.x, _v2.z)), -0.45, 0.5);
    }
    const k = 1 - Math.exp(-dt * 6);
    this.look.yaw += (yaw - this.look.yaw) * k; this.look.pitch += (pitch - this.look.pitch) * k;
    head.rotateY(this.look.yaw * 0.6); head.rotateX(-this.look.pitch * 0.6);
    const f = this.body.face;
    for (const S of ['Left', 'Right']) { const pg = f.eyes[S].pupilGroup; pg.position.x = this.look.yaw * 0.006; pg.position.y = this.look.pitch * 0.005; }
  }

  _initPonytail() {
    const b1 = this.rig.byName.get('PonyTail1'), b2 = this.rig.byName.get('PonyTail2'), b3 = this.rig.byName.get('PonyTail3');
    const head = this.rig.byName.get('Head');
    const inv = _m.copy(head.matrixWorld).invert();
    const local = [b1, b2, b3].map(b => b.getWorldPosition(new THREE.Vector3()).applyMatrix4(inv));
    const tip = new THREE.Vector3(0, -0.12, 0).applyMatrix4(b3.matrixWorld).applyMatrix4(inv); local.push(tip);
    const lens = [0.13, 0.12, 0.12];
    this.pony = { bones: [b1, b2, b3], local, lens, pts: local.map(p => p.clone().applyMatrix4(head.matrixWorld)), prev: null };
    this.pony.prev = this.pony.pts.map(p => p.clone());
  }
  _updatePonytail(dt) {
    const P = this.pony, head = this.rig.byName.get('Head'), s = this.group.scale.y;
    const rest = P.local.map(p => p.clone().applyMatrix4(head.matrixWorld));
    P.pts[0].copy(rest[0]);
    const g = -9.8 * 0.25 * dt * dt, kRest = 1 - Math.exp(-dt * 4);
    for (let i = 1; i < 4; i++) {
      const p = P.pts[i], pr = P.prev[i];
      _v.copy(p).sub(pr).multiplyScalar(0.92); pr.copy(p);
      p.add(_v); p.y += g; p.lerp(rest[i], kRest);
    }
    for (let it = 0; it < 3; it++) for (let i = 1; i < 4; i++) {
      const a = P.pts[i - 1], b = P.pts[i]; _v.copy(b).sub(a); const d = _v.length() || 1e-6;
      b.add(_v.multiplyScalar((P.lens[i - 1] * s - d) / d));
    }
    let parentQ = head.getWorldQuaternion(_q2.clone());
    for (let i = 0; i < 3; i++) {
      _v.copy(P.pts[i + 1]).sub(P.pts[i]).normalize();
      const worldQ = _q.setFromUnitVectors(DOWN, _v).clone();
      P.bones[i].quaternion.copy(parentQ).invert().multiply(worldQ);
      parentQ = worldQ;
    }
  }

  _updateFace(dt) {
    const f = this.body.face, e = this.expr, t = this.exprTarget, k = 1 - Math.exp(-dt * 9);
    e.smile += (t.smile - e.smile) * k; e.open += (t.open - e.open) * k;
    for (const S of ['L', 'R']) {
      const key = 'brow' + S; if (!e[key]) e[key] = [0, 0];
      e[key][0] += (t[key][0] - e[key][0]) * k; e[key][1] += (t[key][1] - e[key][1]) * k;
      const ek = 'eye' + S; e[ek] += (t[ek] - e[ek]) * k;
    }
    // blink
    const b = this.blink; b.t -= dt;
    if (b.t <= 0 && b.phase < 0) { b.phase = 0; b.t = 2.5 + Math.random() * 4; }
    let blink = 0;
    if (b.phase >= 0) { b.phase += dt / 0.22; blink = Math.sin(Math.min(b.phase, 1) * Math.PI); if (b.phase >= 1) b.phase = -1; }
    // speech
    const sp = this.speech; let so = 0;
    if (sp.active) { const tt = this.time; so = (0.25 + 0.3 * Math.abs(Math.sin(tt * 13)) * (0.6 + 0.4 * Math.sin(tt * 5.3))) ; if (sp.until && tt > sp.until) this._endSpeech(); }
    sp.open += (so - sp.open) * (1 - Math.exp(-dt * 18));
    if (Math.abs(f.mouth.smile - e.smile) > 0.004 || Math.abs(f.mouth.open - (e.open + sp.open)) > 0.004) {
      f.mouth.smile = e.smile; f.mouth.open = e.open + sp.open; f.mouth.set(e.smile, Math.min(1, e.open + sp.open));
    }
    for (const S of ['Left', 'Right']) {
      const side = S[0], eye = f.eyes[S], open = Math.max(0, e['eye' + side] * (1 - blink));
      eye.lid.rotation.x = -1.05 + (1 - Math.min(open, 1)) * 1.4 - Math.max(0, open - 1) * 1.2;
      const brow = f.brows[S]; brow.group.position.y = brow.base.y + e['brow' + side][0]; brow.group.rotation.z = e['brow' + side][1];
    }
  }

  // ---- speech ----------------------------------------------------------------------
  say(text) {
    text = String(text || '').trim(); if (!text) return Promise.resolve();
    this._endSpeech();
    const sp = this.speech; sp.active = true; sp.text = text; sp.until = 0;
    this.onSpeech?.(text);
    const words = text.split(/\s+/).length, fallback = Math.max(1.2, words / 2.6);
    return new Promise(resolve => {
      sp.resolve = resolve;
      const synth = globalThis.speechSynthesis;
      if (synth && typeof SpeechSynthesisUtterance !== 'undefined') {
        try {
          const u = new SpeechSynthesisUtterance(text); u.rate = 1; u.pitch = 1.1;
          const voices = synth.getVoices(); const v = voices.find(v => /en/i.test(v.lang) && /female|zira|samantha|karen|moira|tessa|fiona/i.test(v.name)) || voices.find(v => /en/i.test(v.lang));
          if (v) u.voice = v;
          u.onend = () => this._endSpeech(); u.onerror = () => this._endSpeech();
          sp.until = this.time + fallback * 2 + 3; // safety net if events never fire
          synth.cancel(); synth.speak(u); return;
        } catch (e) { /* fall through to timed lip flap */ }
      }
      sp.until = this.time + fallback;
    });
  }
  _endSpeech() {
    const sp = this.speech; if (!sp.active) return;
    sp.active = false; sp.until = 0; const r = sp.resolve; sp.resolve = null; this.onSpeech?.(null); r?.();
  }

  // ---- export / presets ------------------------------------------------------------
  getPreset() { return { body: { ...this.bodyCfg }, outfit: JSON.parse(JSON.stringify(this.outfitCfg)), expression: this.baseExpression }; }
  applyPreset(p) {
    if (p.body) Object.assign(this.bodyCfg, p.body);
    if (p.outfit) { const { colors, ...rest } = p.outfit; Object.assign(this.outfitCfg, rest); if (colors) Object.assign(this.outfitCfg.colors, colors); }
    if (p.expression) this.setExpression(p.expression);
    this.rebuild();
  }
  async exportGLB() {
    const { GLTFExporter } = await import('three/addons/exporters/GLTFExporter.js');
    const exporter = new GLTFExporter();
    const clips = Object.values(this.clips);
    return new Promise((resolve, reject) => exporter.parse(this.group, r => resolve(r), reject, { binary: true, animations: clips, onlyVisible: true }));
  }
}
