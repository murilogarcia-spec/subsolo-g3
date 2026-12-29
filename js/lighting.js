import * as THREE from 'three';
import { S, R, CAM, G, curW, curH, rng, isWetSpot, setResizePost } from './core.js';
import { makeCv, cvToTex, makeTex, addBox, addCyl, M } from './textures.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

// === 6. ILUMINAÇÃO CINEMATOGRÁFICA, GOBO, POEIRA E SHADOWS ===
const L = G.lights;
L.hemi = new THREE.HemisphereLight(0x1f2f32, 0x0b0a09, 0.28); S.add(L.hemi);

const goboTex = makeTex(128, 128, (c) => {
  c.fillStyle = '#000'; c.fillRect(0, 0, 128, 128);
  const gr = c.createRadialGradient(64, 64, 8, 64, 64, 58);
  gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.55, '#dcd8cf'); gr.addColorStop(0.84, '#505858'); gr.addColorStop(1, '#000000');
  c.fillStyle = gr; c.beginPath(); c.arc(64, 64, 58, 0, 7); c.fill();
  c.strokeStyle = 'rgba(0,0,0,.18)'; c.lineWidth = 4; c.beginPath(); c.arc(64, 64, 42, 0, 7); c.stroke();
}, 1, 1, true, true);

const flashLight = G.player.flashLight = new THREE.SpotLight(0xfff1dc, 12.2, 26, Math.PI * 0.21, 0.56, 1.38);
flashLight.map = goboTex; flashLight.castShadow = true;
flashLight.shadow.mapSize.set(1024, 1024); flashLight.shadow.bias = -0.0004;
flashLight.shadow.normalBias = 0.03; flashLight.shadow.camera.near = 0.25; flashLight.shadow.camera.far = 25;
S.add(flashLight);
G.player.flashTarget = new THREE.Object3D(); S.add(G.player.flashTarget); flashLight.target = G.player.flashTarget;
const flashFill = G.player.flashFill = new THREE.PointLight(0xd9ccb8, 0.42, 5.2, 1.8); S.add(flashFill);

const haloTex = makeTex(64, 64, (c) => {
  const gr = c.createRadialGradient(32, 32, 2, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,.72)'); gr.addColorStop(0.4, 'rgba(255,255,255,.16)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = gr; c.fillRect(0, 0, 64, 64);
}, 1, 1, false, true);
const addHalo = (x, y, z, color, size = 1.9, op = 0.30) => {
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex, color, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false }));
  sp.position.set(x, y, z); sp.scale.set(size, size, 1); S.add(sp); return sp;
};

const addFixture = (x, z, color, intensity, dist, rotY = 0, haloSize = 1.8) => {
  addBox(1.24, 0.06, 0.19, x, 3.16, z, M.darkMetal, { ry: rotY, cast: false });
  const tMat = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 2.0, fog: false });
  const tube = addBox(1.12, 0.032, 0.065, x, 3.115, z, tMat, { ry: rotY, cast: false }); tube.userData.dyn = true;
  const pt = new THREE.PointLight(color, intensity, dist, 1.65); pt.position.set(x, 2.86, z); S.add(pt);
  const halo = addHalo(x, 3.06, z, color, haloSize, 0.24);
  const fx = { light: pt, mat: tMat, halo, base: intensity };
  L.fixtures.push(fx); return fx;
};

L.hallFixture = addFixture(0, 13.0, 0x9ecbc2, 4.4, 14, 0, 2.0);
const flick = addFixture(0, 1.5, 0xa8d4c8, 4.6, 15, 0, 2.1);
L.flicker.light = flick.light; L.flicker.mat = flick.mat; L.flicker.halo = flick.halo;
L.flicker.base = 4.6;
addFixture(0, -10.0, 0x86ada8, 0.52, 12, 0, 1.0);
L.boothMonitor = new THREE.PointLight(0x4a8ea8, 3.2, 11.5, 1.45); L.boothMonitor.position.set(15.4, 1.55, -3.95); S.add(L.boothMonitor);
addHalo(15.72, 1.12, -3.95, 0x4ca6c2, 1.7, 0.28);
L.emergencyRed = new THREE.PointLight(0xb81a14, 3.0, 12.0, 1.6); L.emergencyRed.position.set(-13.8, 2.6, -12.0); S.add(L.emergencyRed);
L.auxLight = new THREE.PointLight(0xc28a52, 0, 11.0, 1.55); L.auxLight.position.set(14.5, 2.6, -4.0); S.add(L.auxLight);
L.escapeLight = new THREE.PointLight(0xeef7f3, 0, 14.0, 1.4); L.escapeLight.position.set(2.1, 1.35, 14.8); S.add(L.escapeLight);
L.deadFlashLight = new THREE.PointLight(0xd9e8dc, 0, 6.2, 1.8); S.add(L.deadFlashLight);

[[-4.2, -13.0], [4.6, -13.0], [8.6, 4.4]].forEach(([hx, hz]) => {
  addBox(0.32, 0.14, 0.12, hx, 2.55, hz, M.darkMetal, { cast: false });
  const lm = new THREE.MeshStandardMaterial({ color: 0xff8022, emissive: 0xff5a08, emissiveIntensity: 0, fog: false });
  const lMesh = addBox(0.24, 0.08, 0.04, hx, 2.55, hz + 0.07, lm, { cast: false }); lMesh.userData.dyn = true;
  const h = addHalo(hx, 2.55, hz + 0.12, 0xff6e18, 1.3, 0); h.userData.dyn = true;
  L.hazard.mats.push(lm); L.hazard.halos.push(h);
});
L.hazard.light = new THREE.PointLight(0xff6414, 0, 15.0, 1.55); L.hazard.light.position.set(0.2, 2.45, -13.0); S.add(L.hazard.light);

const makeDeadFlash = (x, z, ry) => {
  addCyl(0.025, 0.021, 0.19, x, 0.024, z, M.darkMetal, 8, Math.PI / 2, 0, ry);
  const gm = new THREE.MeshBasicMaterial({ color: 0xd9e8dc, transparent: true, opacity: 0.72 });
  const gl = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.42), gm);
  gl.rotation.set(-Math.PI / 2, 0, -ry); gl.position.set(x - Math.sin(ry) * 0.56, 0.012, z + Math.cos(ry) * 0.56);
  gl.userData.dyn = true; S.add(gl);
  G.props.deadFlashGlows.push({ mat: gm, x: gl.position.x, z: gl.position.z });
};
makeDeadFlash(-6.4, -3.9, 0.45); makeDeadFlash(14.3, -4.1, -1.1); makeDeadFlash(5.6, -12.6, 2.1);

// Poeira ambiente flutuando (90 partículas leves)
export const dustCount = 90;
export const dustGeo = new THREE.BufferGeometry();
const dustPos = new Float32Array(dustCount * 3);
const drng = rng(731);
for (let i = 0; i < dustCount; i++) {
  dustPos[i * 3] = -14 + drng() * 30;
  dustPos[i * 3 + 1] = 0.25 + drng() * 2.65;
  dustPos[i * 3 + 2] = -14 + drng() * 28;
}
dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
export const dustMat = new THREE.PointsMaterial({ color: 0xaabeb8, size: 0.032, transparent: true, opacity: 0.34, depthWrite: false, blending: THREE.AdditiveBlending });
export const dustPts = new THREE.Points(dustGeo, dustMat); dustPts.userData.dyn = true; S.add(dustPts);

// === 6B. PÓS-PROCESSAMENTO CINEMATOGRÁFICO (ACES + BLOOM + GRÃO + VINHETA + AB. CROMÁTICA) ===
export const composer = new EffectComposer(R);
composer.addPass(new RenderPass(S, CAM));
export const bloomPass = new UnrealBloomPass(new THREE.Vector2(Math.max(1, curW >> 1), Math.max(1, curH >> 1)), 0.26, 0.52, 0.86);
composer.addPass(bloomPass);

export const CineShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uTension: { value: 0 },
    uGlitch: { value: 0 },
    uExposure: { value: 1.02 }
  },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float uTime, uTension, uGlitch, uExposure;
    varying vec2 vUv;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    vec3 aces(vec3 x){ return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14), 0.0, 1.0); }
    void main(){
      vec2 d = vUv - 0.5;
      float r2 = dot(d, d);
      float ca = (0.0014 + uTension * 0.0046 + uGlitch * 0.009) * r2;
      vec2 uv = vUv;
      if (uGlitch > 0.01) uv.x += (hash(vec2(floor(vUv.y * 28.0), floor(uTime * 18.0))) - 0.5) * 0.025 * uGlitch;
      vec3 col = vec3(
        texture2D(tDiffuse, uv + d * ca).r,
        texture2D(tDiffuse, uv).g,
        texture2D(tDiffuse, uv - d * ca).b
      );
      col *= uExposure;
      col = aces(col);
      float luma = dot(col, vec3(0.299, 0.587, 0.114));
      vec3 grade = mix(vec3(0.84, 0.96, 0.95), vec3(1.06, 0.98, 0.88), smoothstep(0.08, 0.68, luma));
      col *= grade;
      col = pow(max(col, 0.0), vec3(1.0 / 2.2));
      float n = (hash(vUv * 512.0 + fract(uTime) * 37.0) - 0.5) * (0.042 + uTension * 0.045);
      col += n;
      float vig = smoothstep(0.92, 0.24, r2 * (1.28 + uTension * 0.65));
      col *= mix(0.24, 1.0, vig);
      gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
    }`
};
export const cinePass = new ShaderPass(CineShader);
composer.addPass(cinePass);

setResizePost(() => {
  composer.setSize(curW, curH);
  bloomPass.setSize(Math.max(1, curW >> 1), Math.max(1, curH >> 1));
});

// === 7. CFTV AO VIVO ===
const cctvMount = G.props.cctvMount = new THREE.Group();
cctvMount.position.set(11.3, 2.95, 11.15); S.add(cctvMount);
addCyl(0.028, 0.028, 0.34, 0, -0.17, 0, M.darkMetal, 6, 0, 0, 0, cctvMount, false);
addBox(0.14, 0.10, 0.24, 0, -0.34, -0.06, M.darkMetal, { parent: cctvMount, rx: 0.25, ry: 0.55, cast: false });
addBox(0.025, 0.025, 0.02, -0.04, -0.33, -0.17, new THREE.MeshBasicMaterial({ color: 0xff2218 }), { parent: cctvMount, cast: false, recv: false });
export const cctvRT = new THREE.WebGLRenderTarget(192, 144, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
export const cctvCamera = G.props.cctvCamera = new THREE.PerspectiveCamera(58, 192 / 144, 0.2, 42);
cctvCamera.position.set(11.2, 2.55, 11.0); cctvCamera.lookAt(0.4, 1.0, -5.5);
L.cctvIR = new THREE.PointLight(0x9be6e0, 0, 32, 1.05); L.cctvIR.position.set(6.5, 2.75, 4.5); S.add(L.cctvIR);
const cctvHudCv = makeCv(256, 192, () => {});
export const cctvHudTex = G.props.cctvHudTex = cvToTex(cctvHudCv, 1, 1, true, true);
export const drawCctvHud = (nowSec, glitch) => {
  const c = cctvHudCv.getContext('2d'); c.clearRect(0, 0, 256, 192);
  c.fillStyle = 'rgba(0,0,0,.22)'; for (let y = 0; y < 192; y += 4) c.fillRect(0, y, 256, 1);
  if (glitch > 0.02) {
    c.fillStyle = `rgba(185,225,220,${glitch * 0.26})`;
    for (let i = 0; i < 6; i++) c.fillRect(0, (Math.random() * 192) | 0, 256, 2 + ((Math.random() * 8) | 0));
  }
  c.font = '700 12px ui-monospace,monospace'; c.fillStyle = '#d4f5ee'; c.fillText('CAM 03 - SUBSOLO G3', 10, 18);
  const d = new Date();
  c.fillText(`${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`, 176, 18);
  if (Math.floor(nowSec * 2) % 2 === 0) { c.fillStyle = '#ff2e22'; c.beginPath(); c.arc(20, 174, 5, 0, 7); c.fill(); }
  c.fillStyle = '#d4f5ee'; c.fillText('REC', 30, 178);
  cctvHudTex.needsUpdate = true;
};
drawCctvHud(0, 0);
G.props.cctvScreen.material = new THREE.ShaderMaterial({
  uniforms: { tFeed: { value: cctvRT.texture }, tHud: { value: cctvHudTex }, uGlitch: { value: 0 }, uTime: { value: 0 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
  fragmentShader: `uniform sampler2D tFeed,tHud; uniform float uGlitch,uTime; varying vec2 vUv;
    void main(){
      vec2 uv=vUv; uv.x+=sin(uv.y*28.0+uTime*12.0)*0.008*uGlitch;
      vec3 c=texture2D(tFeed,uv).rgb; float g=dot(c,vec3(0.299,0.587,0.114));
      vec3 mono=vec3(g*0.66,g*1.04,g*0.92)*1.55+vec3(0.015,0.032,0.028);
      vec4 hud=texture2D(tHud,vUv); gl_FragColor=vec4(mix(mono,hud.rgb,hud.a),1.0);
    }`
});
