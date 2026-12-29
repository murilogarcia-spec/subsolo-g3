import * as THREE from 'three';

// === 0. TRATAMENTO GLOBAL DE ERROS VISÍVEL ===
export const errEl = document.getElementById('err');
export const showErr = (m) => { errEl.style.display = 'block'; errEl.textContent = 'Erro: ' + m; };
addEventListener('error', (e) => showErr(e.message || 'falha inesperada'));
addEventListener('unhandledrejection', (e) => showErr(e.reason?.message || String(e.reason || 'erro assíncrono')));

// === 1. UTILITÁRIOS DETERMINÍSTICOS, CACHE DE VIEWPORT E CONTRATO window.G ===
export const rng = (seed) => {
  let s = seed >>> 0;
  return () => { s += 0x6D2B79F5; let t = Math.imul(s ^ (s >>> 15), 1 | s); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
};
export const hash2 = (ix, iy, seed) => {
  let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) >>> 0; n = Math.imul(n, 1274126177) >>> 0; return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
};
export const fbm2D = (x, y, seed = 1) => {
  let v = 0, a = 0.5, f = 1;
  for (let o = 0; o < 3; o++) {
    const px = x * f, py = y * f, ix = Math.floor(px), iy = Math.floor(py);
    const fx = px - ix, fy = py - iy, ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
    const sd = seed + o * 17;
    const h00 = hash2(ix, iy, sd), h01 = hash2(ix, iy + 1, sd);
    const n0 = h00 + (hash2(ix + 1, iy, sd) - h00) * ux;
    const n1 = h01 + (hash2(ix + 1, iy + 1, sd) - h01) * ux;
    v += a * (n0 + (n1 - n0) * uy); f *= 2.02; a *= 0.5;
  }
  return v;
};
export const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const isWetSpot = (x, z) => Math.sin(x * 0.72 + z * 0.41) * Math.cos(z * 0.58 - x * 0.33) > 0.38;

let pendingTimers = [];
export const later = (fn, ms) => { const id = setTimeout(() => { pendingTimers = pendingTimers.filter((t) => t !== id); fn(); }, ms); pendingTimers.push(id); return id; };
export const clearTimers = () => { pendingTimers.forEach(clearTimeout); pendingTimers = []; };

export let curW = innerWidth, curH = innerHeight;

export const S = new THREE.Scene();
S.background = new THREE.Color(0x040607);
S.fog = new THREE.FogExp2(0x040607, 0.062);

export const CAM = new THREE.PerspectiveCamera(64, curW / curH, 0.12, 58);
CAM.rotation.order = 'YXZ';
export const updateCamFov = () => {
  CAM.fov = curW < curH ? 78 : 64;
  CAM.aspect = curW / curH;
  CAM.updateProjectionMatrix();
};
updateCamFov();

export const canvas = document.getElementById('gl');
export const R = new THREE.WebGLRenderer({ canvas, antialias: false, stencil: false, powerPreference: 'high-performance' });
R.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
R.setSize(curW, curH, false);
R.toneMapping = THREE.NoToneMapping;
R.toneMappingExposure = 0.94;
R.shadowMap.enabled = true;
R.shadowMap.type = THREE.PCFSoftShadowMap;
R.shadowMap.autoUpdate = false;
export const maxAniso = Math.min(4, R.capabilities.getMaxAnisotropy?.() || 1);

export const G = window.G = {
  THREE, scene: S, camera: CAM, renderer: R,
  state: {
    started: false, paused: false, crouching: false, flashOn: true, flashMult: 1, camRoll: 0, camImpact: 0,
    stage: 0, tension: 0, headbobPhase: 0, moveSpeed: 0, isMoving: false, lockedInput: false,
    cctvGlitch: 0, hasBadge: false, readLog: false, alarmActive: true, powerRestored: false,
    unlockProg: 0, holdingInteract: false, readingLog: false, finished: false,
    entityMode: 'off', captured: false, escaped: false, beatPhase: 0, lastCaughtPos: null, userMuted: false
  },
  player: {
    pos: new THREE.Vector3(0, 0, 13.0), yaw: 0, pitch: 0, radius: 0.42,
    height: 1.65, crouchHeight: 1.05, curHeight: 1.65, velX: 0, velZ: 0,
    flashLight: null, flashTarget: null, flashFill: null
  },
  colliders: [],
  lights: {
    hemi: null, hallFixture: null, flicker: { light: null, mat: null, base: 4.6, timer: 0, next: 0.55 },
    fixtures: [], hazard: { light: null, mats: [], halos: [], timer: 0, on: false, active: true },
    boothMonitor: null, emergencyRed: null, auxLight: null, escapeLight: null, deadFlashLight: null, cctvIR: null
  },
  props: {
    elevatorDoors: [], elevatorBtn: null, exitDoor: null, exitPivot: null, exitGlow: null, exitLedMat: null,
    playerCar: null, cars: [], deadFlashGlows: [], cctvScreen: null, cctvMount: null, cctvCamera: null,
    cctvHudTex: null, boothDoor: null, breakerLever: null, logbook: null, exitPanel: null, gateDoor: null,
    badgeMesh: null, handprintMesh: null
  },
  interactables: [],
  registerInteractable(obj) { this.interactables.push(obj); return obj; },
  waypoints: [
    { id: 'h0', x: 0.2, z: 13.0, type: 'hall' }, { id: 'h1', x: 0.2, z: 10.6, type: 'hall' },
    { id: 'c0', x: 0.2, z: 7.2, type: 'corridor' }, { id: 'c1', x: 0.2, z: 2.3, type: 'corridor' },
    { id: 'c2', x: 0.2, z: -3.2, type: 'corridor' }, { id: 'c3', x: 0.2, z: -8.8, type: 'corridor' },
    { id: 'c4', x: 0.2, z: -12.6, type: 'corridor' },
    { id: 'pa1', x: -4.2, z: 4.2, type: 'pillar' }, { id: 'pa2', x: -4.2, z: -2.3, type: 'pillar' },
    { id: 'pa3', x: -4.2, z: -8.8, type: 'pillar' }, { id: 'pb1', x: 4.6, z: 4.2, type: 'pillar' },
    { id: 'pb2', x: 4.6, z: -2.3, type: 'pillar' }, { id: 'pb3', x: 4.6, z: -8.8, type: 'pillar' },
    { id: 'b0', x: 11.2, z: -5.5, type: 'booth' }, { id: 'b1', x: 14.2, z: -5.2, type: 'booth' },
    { id: 'p0', x: -6.5, z: -4.2, type: 'pump' }, { id: 'p1', x: -10.6, z: -4.2, type: 'pump' },
    { id: 'p2', x: -13.8, z: -4.2, type: 'pump' }, { id: 'p3', x: -13.8, z: -7.8, type: 'pump' },
    { id: 'p4', x: -13.8, z: -12.2, type: 'pump' }
  ],
  hooks: {
    onStart: null, onUpdate: null, onFootstep: null, onFlashToggle: null, onCrouchToggle: null,
    onStageChange: null, onBreakerPull: null, onVictory: null, onAlarmStop: null,
    onFlickerPulse: null, beforeCctv: null, afterCctv: null
  },
  audio: null, story: null, entity: null, director: null, resetGame: null
};
export const st = G.state;

export const shadowState = {
  dirtyFrames: 2,
  prevFLPos: new THREE.Vector3(999, 999, 999),
  prevFLTgt: new THREE.Vector3(999, 999, 999),
  prevFlashOn: false, prevEntVis: false, prevEntX: 999, prevEntZ: 999, prevEntYaw: 999, prevEntAnim: 999,
  prevExitRot: -1, prevLeverRot: 999
};

let resizePostFn = () => {};
export const setResizePost = (fn) => { resizePostFn = fn; };

addEventListener('resize', () => {
  if (innerWidth === curW && innerHeight === curH) return;
  curW = innerWidth; curH = innerHeight;
  updateCamFov();
  R.setSize(curW, curH, false);
  resizePostFn();
  shadowState.dirtyFrames = 1;
});
