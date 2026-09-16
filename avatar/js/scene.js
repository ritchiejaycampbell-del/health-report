// scene.js — renderer, camera, lighting and the two environments (Studio, Pool).
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export const SCENES = { studio: 'Studio', pool: 'Infinity pool' };

const WATER_VS = /* glsl */`
  uniform float uTime; varying vec3 vWorld; varying vec3 vNormal;
  float h(vec2 p){ return sin(p.x*1.7+uTime*1.1)*0.012 + sin(p.y*2.3-uTime*0.9)*0.01 + sin((p.x+p.y)*3.1+uTime*1.7)*0.006; }
  void main(){
    vec3 p = position; vec4 w = modelMatrix * vec4(p,1.0);
    float e = 0.05; float hh = h(w.xz);
    vec3 dx = vec3(e, h(w.xz+vec2(e,0.0))-hh, 0.0); vec3 dz = vec3(0.0, h(w.xz+vec2(0.0,e))-hh, e);
    w.y += hh; vNormal = normalize(cross(dz, dx)); vWorld = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w; }`;
const WATER_FS = /* glsl */`
  uniform vec3 uDeep; uniform vec3 uShallow; uniform vec3 uSky; uniform vec3 uSun; varying vec3 vWorld; varying vec3 vNormal;
  void main(){
    vec3 n = normalize(vNormal); vec3 v = normalize(cameraPosition - vWorld);
    float fr = pow(1.0 - max(dot(n, v), 0.0), 3.0);
    float dist = clamp(length(vWorld.xz) / 18.0, 0.0, 1.0);
    vec3 base = mix(uShallow, uDeep, dist);
    vec3 col = mix(base, uSky, fr * 0.75);
    vec3 hv = normalize(uSun + v); float spec = pow(max(dot(n, hv), 0.0), 220.0) * 1.4;
    float sparkle = pow(max(dot(n, hv), 0.0), 40.0) * 0.12;
    col += vec3(1.0, 0.97, 0.9) * (spec + sparkle);
    gl_FragColor = vec4(col, 1.0); }`;

function gradientTexture(stops, size = 256, vertical = true) {
  const c = document.createElement('canvas'); c.width = vertical ? 4 : size; c.height = vertical ? size : 4;
  const g = c.getContext('2d'); const grad = vertical ? g.createLinearGradient(0, 0, 0, size) : g.createLinearGradient(0, 0, size, 0);
  stops.forEach(([o, col]) => grad.addColorStop(o, col)); g.fillStyle = grad; g.fillRect(0, 0, c.width, c.height);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function palm(h, lean = 0.12) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.16, h, 8), new THREE.MeshStandardMaterial({ color: 0x7a5a3c, roughness: 0.95 }));
  trunk.position.y = h / 2; trunk.rotation.z = lean; g.add(trunk);
  const top = new THREE.Vector3(-Math.sin(lean) * h, Math.cos(lean) * h, 0);
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x3e8f3a, roughness: 0.8, side: THREE.DoubleSide });
  for (let i = 0; i < 9; i++) {
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), leafMat);
    leaf.scale.set(0.35, 0.08, 1.6); leaf.position.copy(top);
    leaf.rotation.y = (i / 9) * Math.PI * 2; leaf.rotation.x = 0.35 + (i % 3) * 0.15;
    leaf.translateZ(1.2); leaf.rotateX(0.5); g.add(leaf);
  }
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return g;
}

export function createStage(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.05, 120);
  camera.position.set(0.9, 1.45, 4.6);
  const controls = new OrbitControls(camera, canvas);
  controls.target.set(0, 0.98, 0); controls.enableDamping = true; controls.dampingFactor = 0.08;
  controls.minDistance = 0.4; controls.maxDistance = 12; controls.maxPolarAngle = Math.PI * 0.55;
  const envTex = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;

  const key = new THREE.DirectionalLight(0xfff1dc, 2.4); key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.01;
  Object.assign(key.shadow.camera, { left: -3, right: 3, top: 4, bottom: -1, near: 0.5, far: 20 });
  const rim = new THREE.DirectionalLight(0xcfe3ff, 1.2);
  const hemi = new THREE.HemisphereLight(0xdfe9ff, 0x4a3b2c, 0.55);
  scene.add(key, rim, hemi);

  const env = new THREE.Group(); scene.add(env);
  const water = { mesh: null, uniforms: null };
  let current = null;

  function clearEnv() { env.traverse(o => { o.geometry?.dispose?.(); if (o.material && !o.material.userData.keep) o.material.dispose?.(); }); env.clear(); water.mesh = null; }

  function studio() {
    scene.background = gradientTexture([[0, '#1a1f26'], [0.55, '#10141a'], [1, '#07090c']]);
    scene.fog = null; scene.environmentIntensity = 0.32;
    key.position.set(2.5, 4.5, 3); key.intensity = 1.9; rim.position.set(-2.5, 3, -3); rim.intensity = 1.0; hemi.intensity = 0.35;
    const floorTex = gradientTexture([[0, '#2a3038'], [0.5, '#1c2127'], [1, '#0d1013']]);
    const floor = new THREE.Mesh(new THREE.CircleGeometry(7, 64), new THREE.MeshStandardMaterial({ color: 0xffffff, map: floorTex, roughness: 0.75, metalness: 0.05 }));
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true;
    // radial look: map uv to radial gradient via a canvas
    const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d');
    const rg = g.createRadialGradient(256, 256, 40, 256, 256, 256); rg.addColorStop(0, '#3a424c'); rg.addColorStop(0.6, '#1e242b'); rg.addColorStop(1, '#0b0e11');
    g.fillStyle = rg; g.fillRect(0, 0, 512, 512); floor.material.map = new THREE.CanvasTexture(c); floor.material.map.colorSpace = THREE.SRGBColorSpace;
    env.add(floor);
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.15, 1.17, 96), new THREE.MeshBasicMaterial({ color: 0x2ec4b6, transparent: true, opacity: 0.35 }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.002; env.add(ring);
  }

  function pool() {
    scene.background = null; scene.environmentIntensity = 0.28;
    scene.fog = new THREE.Fog(0xd9e8ef, 22, 75);
    key.position.set(-3, 6, 4); key.intensity = 2.4; rim.position.set(3, 3, -4); rim.intensity = 0.5; hemi.intensity = 0.5;
    const sky = new THREE.Mesh(new THREE.SphereGeometry(80, 32, 16), new THREE.MeshBasicMaterial({ map: gradientTexture([[0, '#5f9ad6'], [0.45, '#a9cbe8'], [0.62, '#e8f0f2'], [1, '#e2ecef']]), side: THREE.BackSide, fog: false }));
    env.add(sky);
    const uniforms = { uTime: { value: 0 }, uDeep: { value: new THREE.Color('#0f8fa6') }, uShallow: { value: new THREE.Color('#3fd0d8') }, uSky: { value: new THREE.Color('#d8ecf4') }, uSun: { value: new THREE.Vector3(-3, 6, 4).normalize() } };
    const w = new THREE.Mesh(new THREE.PlaneGeometry(60, 60, 120, 120), new THREE.ShaderMaterial({ vertexShader: WATER_VS, fragmentShader: WATER_FS, uniforms }));
    w.rotation.x = -Math.PI / 2; w.position.y = -0.02; env.add(w); water.mesh = w; water.uniforms = uniforms;
    // Pool edge / deck the avatar stands on
    const stone = new THREE.MeshStandardMaterial({ color: 0xcfc4b2, roughness: 0.9 });
    const deck = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.16, 1.1), stone); deck.position.set(0, -0.08, 0.1); deck.receiveShadow = true; deck.castShadow = true; env.add(deck);
    // Distant rice terraces and jungle
    const field = new THREE.Mesh(new THREE.CircleGeometry(60, 48), new THREE.MeshStandardMaterial({ color: 0x8aa04f, roughness: 1 })); field.rotation.x = -Math.PI / 2; field.position.y = -0.6; env.add(field);
    const hillMat = new THREE.MeshStandardMaterial({ color: 0x2f6b3a, roughness: 1 });
    for (let i = 0; i < 14; i++) {
      const a = Math.PI * (0.08 + 0.84 * (i / 13)) + Math.PI; const r = 46 + (i % 3) * 5;
      const hill = new THREE.Mesh(new THREE.SphereGeometry(6 + (i % 4) * 1.5, 16, 12), hillMat);
      hill.scale.set(1.8, 0.5 + (i % 3) * 0.15, 1); hill.position.set(Math.cos(a) * r, -3.5, Math.sin(a) * r); env.add(hill);
    }
    const spots = [[-9, -14], [-14, -9], [9, -15], [15, -8], [-5, -22], [6, -24], [-19, -16], [20, -17], [-12, -30], [12, -32], [0, -40], [-26, -6], [26, -7]];
    spots.forEach(([x, z], i) => { const p = palm(3.5 + (i % 3) * 0.9, 0.06 + (i % 3) * 0.06); p.position.set(x, -0.6, z); p.rotation.y = i * 1.7; env.add(p); });
  }

  function setEnvironment(name) {
    if (current === name) return; current = name; clearEnv();
    if (name === 'pool') pool(); else studio();
  }
  setEnvironment('studio');

  function resize() {
    const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  resize(); addEventListener('resize', resize);

  return {
    renderer, scene, camera, controls, key, setEnvironment, resize,
    get environment() { return current; },
    update(dt, t) { controls.update(); if (water.uniforms) water.uniforms.uTime.value = t; },
    render() { renderer.render(scene, camera); },
  };
}
