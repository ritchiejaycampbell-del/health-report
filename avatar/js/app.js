// app.js — wires the UI to the Avatar and exposes window.avatar for scripting.
import * as THREE from 'three';
import { createStage } from './scene.js';
import { Avatar } from './avatar.js';
import { GESTURES, EXPRESSIONS } from './gestures.js';
import { CATALOG, DEFAULT_OUTFIT } from './clothing.js';
import { HAIR_STYLES, DEFAULT_BODY } from './body.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const canvas = $('#stage');
const stage = createStage(canvas);
const avatar = new Avatar();
stage.scene.add(avatar.group);

// ---------------------------------------------------------------- camera presets
const CAMS = {
  full: [[0.9, 1.45, 4.6], [0, 0.98, 0]], portrait: [[0.3, 1.66, 1.25], [0, 1.58, 0]], hands: [[0.7, 1.05, 1.7], [0.05, 0.95, 0.1]],
  back: [[-0.4, 1.5, -4.4], [0, 1.0, 0]], low: [[1.6, 0.35, 3.8], [0, 0.9, 0]], top: [[1.2, 3.4, 3.2], [0, 1.0, 0]],
};
const camTween = { active: false, t: 0, from: new THREE.Vector3(), to: new THREE.Vector3(), fromT: new THREE.Vector3(), toT: new THREE.Vector3() };
function frame(name) {
  const c = CAMS[name]; if (!c) return false;
  camTween.from.copy(stage.camera.position); camTween.to.fromArray(c[0]).multiplyScalar(avatar.bodyCfg.height);
  camTween.fromT.copy(stage.controls.target); camTween.toT.fromArray(c[1]).multiplyScalar(avatar.bodyCfg.height);
  camTween.t = 0; camTween.active = true; return true;
}

// ---------------------------------------------------------------- helpers
let toastTimer;
function toast(msg, ms = 2200) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), ms); }
function download(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500); }
function fill(select, options, value) { select.innerHTML = ''; for (const [k, label] of Object.entries(options)) { const o = document.createElement('option'); o.value = k; o.textContent = label; select.appendChild(o); } if (value !== undefined) select.value = value; }
const wait = ms => new Promise(r => setTimeout(r, ms));
function persist() { try { localStorage.setItem('poolside-avatar-preset', JSON.stringify(avatar.getPreset())); } catch (e) { /* storage unavailable */ } }

// ---------------------------------------------------------------- tabs
$$('.tabs button').forEach(b => b.addEventListener('click', () => {
  $$('.tabs button').forEach(x => x.classList.toggle('active', x === b));
  $$('.tab').forEach(s => s.classList.toggle('active', s.dataset.tab === b.dataset.tab));
  $('#panel').classList.remove('collapsed');
}));
$('#panelToggle').addEventListener('click', () => $('#panel').classList.toggle('collapsed'));

// ---------------------------------------------------------------- gestures
const gestureIds = Object.keys(GESTURES).filter(g => g !== 'idle');
const grid = $('#gestureGrid'), quick = $('#quickbar');
for (const id of gestureIds) {
  const def = GESTURES[id];
  const b = document.createElement('button'); b.className = 'btn'; b.dataset.gesture = id;
  b.innerHTML = `${def.label}<small>${def.loop ? 'loops' : def.duration.toFixed(1) + 's'}</small>`;
  b.addEventListener('click', () => play(id)); grid.appendChild(b);
}
for (const id of ['wave', 'thumbsUp', 'peace', 'handsOnHips', 'armsCrossed', 'cupWater', 'clap', 'dance', 'walk', 'cheer', 'shrug', 'blowKiss']) {
  const c = document.createElement('button'); c.className = 'chip'; c.dataset.gesture = id; c.textContent = GESTURES[id].label; c.addEventListener('click', () => play(id)); quick.appendChild(c);
}
function markActive() { $$('[data-gesture]').forEach(el => el.classList.toggle('active', el.dataset.gesture === avatar.currentName)); }
function play(id) { const p = avatar.play(id, { fade: +$('#rngFade').value }); markActive(); p.then(markActive).catch(e => toast(e.message)); return p; }
$('#btnStop').addEventListener('click', () => { stopSequence(); avatar.stop().then(markActive); markActive(); });
$('#rngFade').addEventListener('input', e => $('#valFade').textContent = (+e.target.value).toFixed(2) + 's');
// expressions
const exprChips = $('#exprChips');
for (const name of Object.keys(EXPRESSIONS)) {
  const c = document.createElement('button'); c.className = 'chip'; c.dataset.expr = name; c.textContent = name;
  c.addEventListener('click', () => { avatar.setExpression(name); $$('[data-expr]').forEach(x => x.classList.toggle('active', x === c)); persist(); });
  if (name === avatar.baseExpression) c.classList.add('active'); exprChips.appendChild(c);
}
$('#lookMode').addEventListener('change', e => setLook(e.target.value));
let lookMode = 'cursor';
function setLook(mode) { lookMode = mode; avatar.look.enabled = mode !== 'off'; $('#lookMode').value = mode; }
const raycaster = new THREE.Raycaster(), ndc = new THREE.Vector2();
let pointerInside = false;
canvas.addEventListener('pointermove', e => { const r = canvas.getBoundingClientRect(); ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); pointerInside = true; });
canvas.addEventListener('pointerleave', () => pointerInside = false);

// ---------------------------------------------------------------- outfit
fill($('#selOnePiece'), CATALOG.onePiece, avatar.outfitCfg.onePiece);
fill($('#selTop'), CATALOG.top, avatar.outfitCfg.top);
fill($('#selBottom'), CATALOG.bottom, avatar.outfitCfg.bottom);
fill($('#selShoes'), CATALOG.shoes, avatar.outfitCfg.shoes);
fill($('#selHair'), HAIR_STYLES, avatar.bodyCfg.hairStyle);
fill($('#seqGesture'), Object.fromEntries(gestureIds.map(g => [g, GESTURES[g].label])), 'wave');
const accList = $('#accList');
for (const [id, label] of Object.entries(CATALOG.accessories)) {
  const l = document.createElement('label'); l.className = 'check';
  l.innerHTML = `<input type="checkbox" data-acc="${id}"> ${label}`; accList.appendChild(l);
  l.querySelector('input').addEventListener('change', e => { avatar.toggleAccessory(id, e.target.checked); persist(); });
}
function syncOutfitUI() {
  const o = avatar.outfitCfg;
  $('#selOnePiece').value = o.onePiece; $('#selTop').value = o.top; $('#selBottom').value = o.bottom; $('#selShoes').value = o.shoes;
  const separates = o.onePiece === 'none'; $('#selTop').disabled = $('#selBottom').disabled = !separates;
  for (const k of ['top', 'bottom', 'onePiece', 'shoes', 'accessory']) $('#col' + k[0].toUpperCase() + k.slice(1)).value = o.colors[k];
  $$('[data-acc]').forEach(i => i.checked = o.accessories.includes(i.dataset.acc));
  $('#selHair').value = avatar.bodyCfg.hairStyle; $('#colHair').value = avatar.bodyCfg.hair;
}
for (const k of ['onePiece', 'top', 'bottom', 'shoes']) $('#sel' + k[0].toUpperCase() + k.slice(1)).addEventListener('change', e => { avatar.setOutfit({ [k]: e.target.value }); syncOutfitUI(); persist(); });
for (const k of ['top', 'bottom', 'onePiece', 'shoes', 'accessory']) $('#col' + k[0].toUpperCase() + k.slice(1)).addEventListener('input', e => { avatar.setOutfit({ colors: { [k]: e.target.value } }); persist(); });
$('#selHair').addEventListener('change', e => { avatar.setHair(e.target.value); persist(); });
$('#colHair').addEventListener('input', e => { avatar.setHair(null, e.target.value); persist(); });
const pick = arr => arr[Math.floor(Math.random() * arr.length)];
const PALETTE = ['#141414', '#f2efe9', '#c8102e', '#1d3557', '#2ec4b6', '#e6c476', '#6a4c93', '#ff7f50', '#4f772d', '#ffb6c1', '#8d6e63', '#3a86ff'];
$('#btnRandomOutfit').addEventListener('click', () => {
  const onePiece = Math.random() < 0.25 ? pick(['swimsuit', 'dress']) : 'none';
  const accessories = Object.keys(CATALOG.accessories).filter(() => Math.random() < 0.35);
  avatar.setOutfit({ onePiece, top: pick(Object.keys(CATALOG.top)), bottom: pick(Object.keys(CATALOG.bottom)), shoes: pick(Object.keys(CATALOG.shoes)), accessories, colors: { top: pick(PALETTE), bottom: pick(PALETTE), onePiece: pick(PALETTE), shoes: pick(PALETTE), accessory: pick(PALETTE) } });
  syncOutfitUI(); persist();
});
$('#btnResetOutfit').addEventListener('click', () => { avatar.outfitCfg = JSON.parse(JSON.stringify(DEFAULT_OUTFIT)); avatar.setHair('ponytail', DEFAULT_BODY.hair); avatar.rebuildOutfit(); syncOutfitUI(); persist(); });

// ---------------------------------------------------------------- body
const SKINS = ['#f3d9c4', '#e8c1a0', '#d8a982', '#c4855c', '#b4744c', '#8d5a3b', '#6b4229', '#4a2d1c'];
const sw = $('#skinSwatches');
for (const c of SKINS) { const s = document.createElement('button'); s.className = 'swatch'; s.style.background = c; s.title = c; s.addEventListener('click', () => { avatar.setBody({ skin: c }); syncBodyUI(); persist(); }); sw.appendChild(s); }
function syncBodyUI() {
  const b = avatar.bodyCfg;
  for (const k of ['height', 'build', 'bust', 'waist', 'hips']) { const el = $('#rng' + k[0].toUpperCase() + k.slice(1)); el.value = b[k]; $('#val' + k[0].toUpperCase() + k.slice(1)).textContent = k === 'height' ? Math.round(175 * b.height) + ' cm' : (+b[k]).toFixed(2); }
  $('#colSkin').value = b.skin; $('#colEyes').value = b.eyes; $('#colLips').value = b.lips;
  $$('.swatch', sw).forEach(s => s.classList.toggle('active', s.title.toLowerCase() === b.skin.toLowerCase()));
}
let bodyTimer;
for (const k of ['height', 'build', 'bust', 'waist', 'hips']) {
  const el = $('#rng' + k[0].toUpperCase() + k.slice(1));
  el.addEventListener('input', e => { const v = +e.target.value; $('#val' + k[0].toUpperCase() + k.slice(1)).textContent = k === 'height' ? Math.round(175 * v) + ' cm' : v.toFixed(2); clearTimeout(bodyTimer); bodyTimer = setTimeout(() => { avatar.setBody({ [k]: v }); persist(); }, 60); });
}
for (const k of ['skin', 'eyes', 'lips']) $('#col' + k[0].toUpperCase() + k.slice(1)).addEventListener('input', e => { avatar.setBody({ [k]: e.target.value }); syncBodyUI(); persist(); });
$('#btnResetBody').addEventListener('click', () => { avatar.setBody({ ...DEFAULT_BODY, hairStyle: avatar.bodyCfg.hairStyle, hair: avatar.bodyCfg.hair }); syncBodyUI(); persist(); });

// ---------------------------------------------------------------- scene
let inWater = false;
function setScene(name) {
  stage.setEnvironment(name); $$('[data-env]').forEach(b => b.classList.toggle('active', b.dataset.env === name));
  $('#chkWater').disabled = name !== 'pool'; applyWater(); return name;
}
function applyWater() { const on = inWater && stage.environment === 'pool'; avatar.group.position.y = on ? -0.52 : 0; avatar.group.position.z = on ? -1.1 : 0; }
$$('[data-env]').forEach(b => b.addEventListener('click', () => setScene(b.dataset.env)));
$('#chkWater').addEventListener('change', e => { inWater = e.target.checked; applyWater(); });
$$('[data-cam]').forEach(b => b.addEventListener('click', () => frame(b.dataset.cam)));
$('#chkAutoRotate').addEventListener('change', e => { stage.controls.autoRotate = e.target.checked; stage.controls.autoRotateSpeed = 0.8; $('#btnOrbit').classList.toggle('active', e.target.checked); });
$('#btnOrbit').addEventListener('click', () => { $('#chkAutoRotate').checked = !$('#chkAutoRotate').checked; $('#chkAutoRotate').dispatchEvent(new Event('change')); });
$('#rngExposure').addEventListener('input', e => { stage.renderer.toneMappingExposure = +e.target.value; $('#valExposure').textContent = (+e.target.value).toFixed(2); });
const sunBase = new THREE.Vector3();
$('#rngSun').addEventListener('input', e => { const a = THREE.MathUtils.degToRad(+e.target.value); $('#valSun').textContent = e.target.value + '°'; const r = Math.hypot(stage.key.position.x, stage.key.position.z) || 4; stage.key.position.set(Math.sin(a) * r, stage.key.position.y, Math.cos(a) * r); });

// ---------------------------------------------------------------- actions: speech, sequence, autopilot
const bubble = $('#bubble');
avatar.onSpeech = text => { bubble.hidden = !text; bubble.textContent = text || ''; };
$('#btnSay').addEventListener('click', () => avatar.say($('#txtSay').value));
$('#btnSayGesture').addEventListener('click', () => { play('wave'); avatar.say($('#txtSay').value); });
const seq = { steps: [], running: false, cancel: false };
function renderSeq(playing = -1) {
  const ol = $('#seqList'); ol.innerHTML = '';
  seq.steps.forEach((s, i) => { const li = document.createElement('li'); if (i === playing) li.classList.add('playing'); li.innerHTML = `<span class="n">${i + 1}</span><span>${GESTURES[s.gesture].label}</span><span class="val">+${s.pause}s</span><button title="Remove" aria-label="Remove step">×</button>`; li.querySelector('button').addEventListener('click', () => { seq.steps.splice(i, 1); renderSeq(); }); ol.appendChild(li); });
}
$('#btnSeqAdd').addEventListener('click', () => { seq.steps.push({ gesture: $('#seqGesture').value, pause: +$('#seqPause').value || 0 }); renderSeq(); });
$('#btnSeqClear').addEventListener('click', () => { seq.steps = []; renderSeq(); });
$('#btnSeqStop').addEventListener('click', stopSequence);
$('#btnSeqPlay').addEventListener('click', () => runSequence(seq.steps, $('#chkSeqLoop').checked));
function stopSequence() { seq.cancel = true; }
async function runSequence(steps, loop = false) {
  if (!steps?.length || seq.running) return; seq.running = true; seq.cancel = false;
  try {
    do {
      for (let i = 0; i < steps.length && !seq.cancel; i++) {
        renderSeq(i); await play(steps[i].gesture);
        if (GESTURES[steps[i].gesture].loop) await wait(Math.max(steps[i].pause, 2) * 1000); else await wait((steps[i].pause || 0) * 1000);
      }
    } while (loop && !seq.cancel);
  } finally { seq.running = false; renderSeq(); if (avatar.currentName !== 'idle' && GESTURES[avatar.currentName].loop) avatar.stop(); markActive(); }
}
seq.steps = [{ gesture: 'wave', pause: 0.5 }, { gesture: 'handsOnHips', pause: 0.5 }, { gesture: 'cupWater', pause: 0.5 }, { gesture: 'thumbsUp', pause: 0 }]; renderSeq();
let autopilot = null;
$('#chkAutopilot').addEventListener('change', e => { clearInterval(autopilot); autopilot = null; if (e.target.checked) { const tick = () => { if (avatar.currentName === 'idle') play(pick(gestureIds.filter(g => !GESTURES[g].loop))); }; tick(); autopilot = setInterval(tick, Math.max(2, +$('#numAutopilot').value) * 1000); } });

// ---------------------------------------------------------------- export & presets
$('#btnGLB').addEventListener('click', async () => { try { toast('Building .glb…'); const buf = await avatar.exportGLB(); download(new Blob([buf], { type: 'model/gltf-binary' }), 'poolside-avatar.glb'); toast(`Exported poolside-avatar.glb (${(buf.byteLength / 1e6).toFixed(1)} MB)`); } catch (e) { toast('Export failed: ' + e.message); console.error(e); } });
$('#btnPNG').addEventListener('click', () => { stage.render(); canvas.toBlob(b => { download(b, 'poolside-avatar.png'); toast('Saved screenshot'); }, 'image/png'); });
$('#btnSavePreset').addEventListener('click', () => download(new Blob([JSON.stringify(avatar.getPreset(), null, 2)], { type: 'application/json' }), 'avatar-preset.json'));
$('#btnCopyPreset').addEventListener('click', async () => { try { await navigator.clipboard.writeText(JSON.stringify(avatar.getPreset(), null, 2)); toast('Preset copied'); } catch (e) { toast('Clipboard unavailable'); } });
$('#filePreset').addEventListener('change', async e => { const f = e.target.files[0]; if (!f) return; try { avatar.applyPreset(JSON.parse(await f.text())); syncOutfitUI(); syncBodyUI(); persist(); toast('Preset loaded'); } catch (err) { toast('Could not read that preset'); } e.target.value = ''; });

// ---------------------------------------------------------------- keyboard
let paused = false;
addEventListener('keydown', e => {
  if (e.target.matches('input, textarea, select')) return;
  const map = { f: 'full', p: 'portrait', h: 'hands' };
  if (/^[0-9]$/.test(e.key)) { const i = e.key === '0' ? 9 : +e.key - 1; if (gestureIds[i]) play(gestureIds[i]); }
  else if (e.key === 'Escape') { stopSequence(); avatar.stop(); }
  else if (e.key === ' ') { paused = !paused; e.preventDefault(); toast(paused ? 'Paused' : 'Resumed', 900); }
  else if (map[e.key.toLowerCase()]) frame(map[e.key.toLowerCase()]);
});

// ---------------------------------------------------------------- public API
window.avatar = {
  play: (g, o) => play(g, o), stop: () => avatar.stop(), say: t => avatar.say(t),
  setExpression: n => { const ok = avatar.setExpression(n); $$('[data-expr]').forEach(x => x.classList.toggle('active', x.dataset.expr === n)); return ok; },
  setOutfit: o => { const r = avatar.setOutfit(o); syncOutfitUI(); persist(); return r; },
  toggleAccessory: (n, on) => { const r = avatar.toggleAccessory(n, on); syncOutfitUI(); persist(); return r; },
  setHair: (s, c) => { avatar.setHair(s, c); syncOutfitUI(); persist(); },
  setBody: b => { const r = avatar.setBody(b); syncBodyUI(); persist(); return r; },
  setScene, camera: frame, lookAt: setLook, sequence: (steps, loop) => runSequence(steps, loop), stopSequence,
  exportGLB: () => avatar.exportGLB().then(buf => new Blob([buf], { type: 'model/gltf-binary' })),
  screenshot: () => { stage.render(); return canvas.toDataURL('image/png'); },
  getPreset: () => avatar.getPreset(), applyPreset: p => { avatar.applyPreset(p); syncOutfitUI(); syncBodyUI(); persist(); },
  list: { gestures: Avatar.gestures, outfits: CATALOG, expressions: Avatar.expressions, hair: HAIR_STYLES },
  three: { THREE, avatar, stage },
};

// ---------------------------------------------------------------- boot
try { const saved = localStorage.getItem('poolside-avatar-preset'); if (saved) avatar.applyPreset(JSON.parse(saved)); } catch (e) { /* ignore */ }
syncOutfitUI(); syncBodyUI(); setScene(new URLSearchParams(location.search).get('scene') || 'pool'); frame('full');
stage.camera.position.copy(camTween.to); stage.controls.target.copy(camTween.toT); camTween.active = false;
markActive();
const headPos = new THREE.Vector3();
const clock = new THREE.Clock();
function loop() {
  requestAnimationFrame(loop);
  const dt = clock.getDelta();
  if (camTween.active) { camTween.t = Math.min(1, camTween.t + dt / 0.7); const k = camTween.t * camTween.t * (3 - 2 * camTween.t); stage.camera.position.lerpVectors(camTween.from, camTween.to, k); stage.controls.target.lerpVectors(camTween.fromT, camTween.toT, k); if (camTween.t >= 1) camTween.active = false; }
  if (lookMode === 'cursor' && pointerInside) { raycaster.setFromCamera(ndc, stage.camera); raycaster.ray.at(3, avatar.look.target); }
  else if (lookMode !== 'off') avatar.look.target.copy(stage.camera.position);
  if (!paused) avatar.update(dt);
  stage.update(dt, clock.elapsedTime);
  if (!bubble.hidden) {
    avatar.rig.byName.get('Head').getWorldPosition(headPos); headPos.y += 0.32 * avatar.bodyCfg.height; headPos.project(stage.camera);
    const r = canvas.getBoundingClientRect(); bubble.style.left = ((headPos.x + 1) / 2 * r.width) + 'px'; bubble.style.top = ((1 - headPos.y) / 2 * r.height - 8) + 'px';
  }
  stage.render();
}
loop();
console.log('Poolside Avatar Studio ready — try avatar.play("wave")');
