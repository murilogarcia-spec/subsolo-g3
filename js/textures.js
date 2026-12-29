import * as THREE from 'three';
import { S, R, G, maxAniso, rng, hash2, fbm2D } from './core.js';

// === 2. MOTOR PBR PROCEDURAL (LOOPS FUNDIDOS + ImageData + SOBEL OTIMIZADO + PMREM) ===
export const makeCv = (w, h, fn) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; fn(cv.getContext('2d'), w, h); return cv; };
export const cvToTex = (cv, rx = 1, ry = 1, isColor = true, clamp = false) => {
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  t.anisotropy = maxAniso;
  t.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  return t;
};
export const makeTex = (w, h, fn, rx = 1, ry = 1, isColor = true, clamp = false) => cvToTex(makeCv(w, h, fn), rx, ry, isColor, clamp);

export const makeNormalFromHeight = (hCv, strength = 2.6, rx = 1, ry = 1) => {
  const w = hCv.width, h = hCv.height, n = w * h;
  const src = hCv.getContext('2d').getImageData(0, 0, w, h).data;
  const lum = new Uint8Array(n);
  for (let i = 0; i < n; i++) lum[i] = src[i * 4];
  const out = makeCv(w, h, () => {}), ctx = out.getContext('2d'), dst = ctx.createImageData(w, h);
  const dd = dst.data, k = strength / 255;
  for (let y = 0; y < h; y++) {
    const rUp = (y === 0 ? h - 1 : y - 1) * w;
    const rMid = y * w;
    const rDn = (y === h - 1 ? 0 : y + 1) * w;
    for (let x = 0; x < w; x++) {
      const cL = x === 0 ? w - 1 : x - 1;
      const cR = x === w - 1 ? 0 : x + 1;
      const tl = lum[rUp + cL], tc = lum[rUp + x], tr = lum[rUp + cR];
      const ml = lum[rMid + cL], mr = lum[rMid + cR];
      const bl = lum[rDn + cL], bc = lum[rDn + x], br = lum[rDn + cR];
      const nx = ((tl + 2 * ml + bl) - (tr + 2 * mr + br)) * k;
      const ny = ((tl + 2 * tc + tr) - (bl + 2 * bc + br)) * k;
      const inv = 1 / Math.hypot(nx, ny, 1);
      const i = (rMid + x) * 4;
      dd[i] = Math.round((nx * inv * 0.5 + 0.5) * 255);
      dd[i + 1] = Math.round((ny * inv * 0.5 + 0.5) * 255);
      dd[i + 2] = Math.round((inv * 0.5 + 0.5) * 255);
      dd[i + 3] = 255;
    }
  }
  ctx.putImageData(dst, 0, 0);
  return cvToTex(out, rx, ry, false);
};

export const buildGarageEnv = () => {
  const pm = new THREE.PMREMGenerator(R);
  const es = new THREE.Scene();
  es.background = new THREE.Color(0x050809);
  const panel = (w, h, x, y, z, rx, ry, col, inten) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(inten), side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.rotation.set(rx, ry, 0); es.add(m);
  };
  panel(12, 2.2, 0, 5, 0, Math.PI / 2, 0, 0x8ebcb2, 1.35);
  panel(4, 3, 7, 1.2, -5, 0, -Math.PI / 3, 0xff6e18, 0.55);
  panel(4, 3.2, -7, 1.5, -2, 0, Math.PI / 2.2, 0xb81a14, 0.6);
  panel(16, 16, 0, -4, 0, -Math.PI / 2, 0, 0x0b0f10, 0.5);
  const rt = pm.fromScene(es, 0.045);
  S.environment = rt.texture;
  es.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
  pm.dispose();
};
buildGarageEnv();

// === 3. KIT DE TEXTURAS E MATERIAIS PBR ===
export const M = {};
export const floorUniforms = { uTime: { value: 0 } };
{
  let wallH = makeCv(256, 256, () => {}), wallAlb = makeCv(256, 256, () => {}), wallRough = makeCv(256, 256, () => {});
  {
    const w = 256, h = 256;
    const cH = wallH.getContext('2d'), cA = wallAlb.getContext('2d'), cR = wallRough.getContext('2d');
    const idH = cH.createImageData(w, h), idA = cA.createImageData(w, h), idR = cR.createImageData(w, h);
    const dH = idH.data, dA = idA.data, dR = idR.data;
    const dripCol = new Float32Array(w);
    for (let x = 0; x < w; x++) dripCol[x] = Math.max(0, fbm2D(x * 0.12, 0.7, 51) - 0.46);
    const mossStart = h * 0.76, mossInv = 1 / (h * 0.24), dripInv = 1 / (h * 0.92), dripRInv = 1 / (h * 0.9);
    for (let y = 0; y < h; y++) {
      const seamH = (y % 64 < 3) ? -0.22 : 0;
      const seamA = (y % 64 < 2) ? 0.82 : 1;
      const dyA = Math.max(0, 1 - y * dripInv), dyR = Math.max(0, 1 - y * dripRInv);
      const mossY = y > mossStart ? (y - mossStart) * mossInv : 0;
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        const g = fbm2D(x * 0.05, y * 0.05, 11) * 0.55 + hash2(x, y, 2) * 0.14;
        const vH = Math.max(0, Math.min(255, Math.round((0.52 + (g - 0.35) * 0.48 + seamH) * 255)));
        dH[i] = dH[i + 1] = dH[i + 2] = vH; dH[i + 3] = 255;

        const n = fbm2D(x * 0.045, y * 0.045, 31), fine = hash2(x, y, 7) * 0.05;
        const dc = dripCol[x];
        const drip = dc * 2.2 * dyA;
        const moss = mossY > 0 ? mossY * fbm2D(x * 0.08, y * 0.08, 71) : 0;
        const mul = (1 - Math.min(0.55, drip * 0.8)) * (1 - moss * 0.38) * seamA;
        dA[i] = (60 + n * 24 + fine * 18) * mul;
        dA[i + 1] = (67 + n * 26 + fine * 18 + moss * 10) * mul;
        dA[i + 2] = (64 + n * 23 + fine * 16) * mul;
        dA[i + 3] = 255;

        const dripR = dc > 0.02 ? (dc - 0.02) * 2.6 * dyR : 0;
        const rgh = Math.round(Math.max(82, 236 - dripR * 165));
        dR[i] = dR[i + 1] = dR[i + 2] = rgh; dR[i + 3] = 255;
      }
    }
    cH.putImageData(idH, 0, 0); cA.putImageData(idA, 0, 0); cR.putImageData(idR, 0, 0);
    cH.fillStyle = 'rgba(20,20,20,.65)';
    for (let y = 32; y < h; y += 64) for (let x = 42; x < w; x += 86) { cH.beginPath(); cH.arc(x, y, 3, 0, 7); cH.fill(); }
    cH.strokeStyle = 'rgba(18,18,18,.55)'; cH.lineWidth = 1.2;
    cH.beginPath(); cH.moveTo(74, 0); cH.lineTo(68, 48); cH.lineTo(79, 94); cH.lineTo(71, 146); cH.stroke();
  }
  const wallAlbTex = cvToTex(wallAlb, 4, 1, true);
  const wallNormTex = makeNormalFromHeight(wallH, 2.2, 4, 1);
  const wallRoughTex = cvToTex(wallRough, 4, 1, false);
  M.wall = new THREE.MeshStandardMaterial({
    map: wallAlbTex, normalMap: wallNormTex, roughnessMap: wallRoughTex,
    roughness: 1, metalness: 0.04, normalScale: new THREE.Vector2(0.85, 0.85)
  });
  const ceilAlb = wallAlbTex.clone(); ceilAlb.repeat.set(4, 4); ceilAlb.needsUpdate = true;
  const ceilNorm = wallNormTex.clone(); ceilNorm.repeat.set(4, 4); ceilNorm.needsUpdate = true;
  const ceilRough = wallRoughTex.clone(); ceilRough.repeat.set(4, 4); ceilRough.needsUpdate = true;
  M.ceil = new THREE.MeshStandardMaterial({
    map: ceilAlb, normalMap: ceilNorm, roughnessMap: ceilRough,
    roughness: 1, metalness: 0.03, color: 0x76807c, normalScale: new THREE.Vector2(0.7, 0.7)
  });
  wallH = wallAlb = wallRough = null;

  let floorH = makeCv(256, 256, () => {}), floorAlb = makeCv(256, 256, () => {}), floorRough = makeCv(256, 256, () => {});
  {
    const w = 256, h = 256;
    const cH = floorH.getContext('2d'), cA = floorAlb.getContext('2d'), cR = floorRough.getContext('2d');
    const idH = cH.createImageData(w, h), idA = cA.createImageData(w, h), idR = cR.createImageData(w, h);
    const dH = idH.data, dA = idA.data, dR = idR.data;
    for (let y = 0; y < h; y++) {
      const jy = y & 127;
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4, jx = x & 127;
        const grain = fbm2D(x * 0.06, y * 0.06, 101) * 0.55 + hash2(x, y, 13) * 0.18;
        const jointH = (jx < 3 || jy < 3) ? -0.32 : 0;
        const vH = Math.max(0, Math.min(255, Math.round((0.55 + (grain - 0.34) * 0.42 + jointH) * 255)));
        dH[i] = dH[i + 1] = dH[i + 2] = vH; dH[i + 3] = 255;

        const n = fbm2D(x * 0.045, y * 0.045, 202), oil = Math.max(0, fbm2D(x * 0.09, y * 0.09, 303) - 0.62) * 2.1;
        const jA = (jx < 2 || jy < 2) ? 0.65 : 1;
        dA[i] = (25 + n * 16 - oil * 8) * jA;
        dA[i + 1] = (29 + n * 17 - oil * 7) * jA;
        dA[i + 2] = (28 + n * 16 + oil * 5) * jA;
        dA[i + 3] = 255;

        const p = fbm2D(x * 0.032, y * 0.032, 404);
        const wet = Math.max(0, Math.min(1, (p - 0.50) / 0.14));
        const rgh = Math.round(240 * (1 - wet) + (16 + hash2(x, y, 19) * 14) * wet);
        dR[i] = dR[i + 1] = dR[i + 2] = rgh; dR[i + 3] = 255;
      }
    }
    cH.putImageData(idH, 0, 0); cA.putImageData(idA, 0, 0); cR.putImageData(idR, 0, 0);
    cA.strokeStyle = 'rgba(10,12,12,.32)'; cA.lineWidth = 10;
    cA.beginPath(); cA.arc(210, 128, 175, 2.5, 3.8); cA.stroke();
  }
  M.floor = new THREE.MeshStandardMaterial({
    map: cvToTex(floorAlb, 6, 6, true), normalMap: makeNormalFromHeight(floorH, 2.0, 6, 6),
    roughnessMap: cvToTex(floorRough, 6, 6, false), roughness: 1, metalness: 0.14, envMapIntensity: 1.35
  });
  M.floor.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = floorUniforms.uTime;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWPos;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;\nvarying vec3 vWPos;')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nfloat _wet = smoothstep(0.32, 0.08, roughnessFactor);\ndiffuseColor.rgb *= mix(1.0, 0.56, _wet);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif (_wet > 0.001) {\n  float _rp = sin(vWPos.x * 5.2 + uTime * 1.15) * cos(vWPos.z * 4.8 - uTime * 0.92) + sin(vWPos.z * 8.1 + vWPos.x * 3.4 - uTime * 1.6) * 0.45;\n  normal = normalize(normal + vec3(_rp, _rp * 0.85, 0.0) * _wet * 0.025);\n}');
  };
  floorH = floorAlb = floorRough = null;

  let zebraH = makeCv(128, 128, () => {}), zebraAlb = makeCv(128, 128, () => {});
  {
    const w = 128, h = 128, cH = zebraH.getContext('2d'), cA = zebraAlb.getContext('2d');
    const idH = cH.createImageData(w, h), idA = cA.createImageData(w, h);
    const dH = idH.data, dA = idA.data;
    const hw = w >> 1, hh = h >> 1, chipA = new Uint8Array(hw * hh);
    for (let gy = 0; gy < hh; gy++) for (let gx = 0; gx < hw; gx++) {
      chipA[gy * hw + gx] = fbm2D(gx * 0.22, gy * 0.22, 505) > 0.69 ? 1 : 0;
    }
    for (let y = 0; y < h; y++) {
      const scrape = y >= 74 && y < 83, gyOff = (y >> 1) * hw;
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4, band = ((x + y) >> 4) & 1;
        const lum = fbm2D(x * 0.12, y * 0.12, 505) > 0.68 ? 70 : (band ? 175 : 135);
        dH[i] = dH[i + 1] = dH[i + 2] = lum; dH[i + 3] = 255;
        let r, g, b;
        if (chipA[gyOff + (x >> 1)]) { r = 72; g = 77; b = 74; }
        else if (band === 0) { r = 24; g = 26; b = 24; }
        else { r = 177; g = 136; b = 24; }
        if (scrape) { r = r * 0.38 + 7.44; g = g * 0.38 + 7.44; b = b * 0.38 + 7.44; }
        dA[i] = r; dA[i + 1] = g; dA[i + 2] = b; dA[i + 3] = 255;
      }
    }
    cH.putImageData(idH, 0, 0); cA.putImageData(idA, 0, 0);
  }
  M.zebra = new THREE.MeshStandardMaterial({
    map: cvToTex(zebraAlb, 1, 1, true), normalMap: makeNormalFromHeight(zebraH, 1.5, 1, 1), roughness: 0.84, metalness: 0.05
  });
  zebraH = zebraAlb = null;

  let metalH = makeCv(128, 128, () => {}), metalAlb = makeCv(128, 128, () => {}), metalRgh = makeCv(128, 128, () => {});
  {
    const w = 128, h = 128;
    const cH = metalH.getContext('2d'), cA = metalAlb.getContext('2d'), cR = metalRgh.getContext('2d');
    const idH = cH.createImageData(w, h), idA = cA.createImageData(w, h), idR = cR.createImageData(w, h);
    const dH = idH.data, dA = idA.data, dR = idR.data;
    for (let y = 0; y < h; y++) {
      const yn = y / h, lowZone = y > h * 0.62;
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        const nRust = fbm2D(x * 0.12, y * 0.12, 616);
        const brushH = fbm2D(x * 0.02, y * 0.45, 606) * 0.25 + 0.5;
        const rustH = lowZone ? Math.max(0, nRust - 0.52) : 0;
        const vH = Math.round((brushH - rustH * 0.4) * 255);
        dH[i] = dH[i + 1] = dH[i + 2] = vH; dH[i + 3] = 255;

        const b = fbm2D(x * 0.03, y * 0.42, 606) * 18;
        const rustA = yn * yn * Math.max(0, nRust - 0.42) * 2.4;
        dA[i] = 44 + b + rustA * 46; dA[i + 1] = 51 + b + rustA * 8; dA[i + 2] = 56 + b - rustA * 18; dA[i + 3] = 255;

        const rustR = yn * Math.max(0, nRust - 0.44) * 2.8;
        const vR = Math.round(Math.min(242, 86 + rustR * 155));
        dR[i] = dR[i + 1] = dR[i + 2] = vR; dR[i + 3] = 255;
      }
    }
    cH.putImageData(idH, 0, 0); cA.putImageData(idA, 0, 0); cR.putImageData(idR, 0, 0);
    cH.fillStyle = '#eee';
    for (let y = 10; y < h; y += 26) { cH.beginPath(); cH.arc(6, y, 2.1, 0, 7); cH.arc(w - 6, y, 2.1, 0, 7); cH.fill(); }
  }
  const mNorm = makeNormalFromHeight(metalH, 2.0, 1, 1), mRgh = cvToTex(metalRgh, 1, 1, false);
  M.metal = new THREE.MeshStandardMaterial({ map: cvToTex(metalAlb, 1, 1, true), normalMap: mNorm, roughnessMap: mRgh, roughness: 1, metalness: 0.78, envMapIntensity: 1.25 });
  M.darkMetal = new THREE.MeshStandardMaterial({ color: 0x3b4244, normalMap: mNorm, roughnessMap: mRgh, roughness: 1, metalness: 0.72, envMapIntensity: 1.15 });
  M.stainless = new THREE.MeshStandardMaterial({ color: 0x7a8486, roughness: 0.28, metalness: 0.88, envMapIntensity: 1.35 });
  metalH = metalAlb = metalRgh = null;

  let tarpH = makeCv(128, 128, () => {}), tarpRgh = makeCv(128, 128, () => {});
  {
    const w = 128, h = 128, cH = tarpH.getContext('2d'), cR = tarpRgh.getContext('2d');
    const idH = cH.createImageData(w, h), idR = cR.createImageData(w, h), dH = idH.data, dR = idR.data;
    const dampStart = h * 0.58, dampInv = 1 / (h * 0.42);
    for (let y = 0; y < h; y++) {
      const dampY = y > dampStart ? (y - dampStart) * dampInv : 0;
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        const fold = Math.sin(x * 0.18 + fbm2D(x * 0.04, y * 0.04, 707) * 5) * 0.28 + 0.5;
        const weave = ((x & 1) ^ (y & 1)) * 0.06;
        const vH = Math.round(Math.max(0, Math.min(255, (fold + weave) * 255)));
        dH[i] = dH[i + 1] = dH[i + 2] = vH; dH[i + 3] = 255;

        const damp = dampY > 0 ? dampY * fbm2D(x * 0.1, y * 0.1, 717) * 1.4 : 0;
        const vR = Math.round(Math.max(48, 224 - damp * 165));
        dR[i] = dR[i + 1] = dR[i + 2] = vR; dR[i + 3] = 255;
      }
    }
    cH.putImageData(idH, 0, 0); cR.putImageData(idR, 0, 0);
  }
  M.tarp = new THREE.MeshStandardMaterial({
    color: 0x334048, normalMap: makeNormalFromHeight(tarpH, 2.2, 2, 2),
    roughnessMap: cvToTex(tarpRgh, 2, 2, false), roughness: 1, metalness: 0.08, envMapIntensity: 1.25
  });
  tarpH = tarpRgh = null;
}

M.grate = new THREE.MeshStandardMaterial({
  map: makeTex(64, 64, (c, w, h) => {
    c.clearRect(0, 0, w, h); c.strokeStyle = '#363e42'; c.lineWidth = 4;
    c.strokeRect(2, 2, w - 4, h - 4); c.beginPath();
    c.moveTo(0, 0); c.lineTo(w, h); c.moveTo(w, 0); c.lineTo(0, h); c.stroke();
  }, 4, 4, true), alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.52, metalness: 0.72
});
const glassRgh = makeTex(128, 128, (c, w, h) => {
  const id = c.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const edge = Math.max(0, (y - h * 0.55) / (h * 0.45)) * 0.55 + fbm2D(x * 0.08, y * 0.08, 808) * 0.35;
    const v = Math.round(Math.min(220, 32 + edge * 180));
    const i = (y * w + x) * 4; id.data[i] = id.data[i + 1] = id.data[i + 2] = v; id.data[i + 3] = 255;
  }
  c.putImageData(id, 0, 0);
}, 1, 1, false, true);
M.glass = new THREE.MeshStandardMaterial({ color: 0x627c82, transparent: true, opacity: 0.36, roughnessMap: glassRgh, roughness: 1, metalness: 0.25, envMapIntensity: 1.4, depthWrite: false });
M.carGlass = new THREE.MeshStandardMaterial({ color: 0x0b1012, roughness: 0.08, metalness: 0.42, envMapIntensity: 1.8, transparent: true, opacity: 0.88 });
M.carHeadlight = new THREE.MeshStandardMaterial({ color: 0xadb8bc, roughness: 0.18 });
M.carTaillight = new THREE.MeshStandardMaterial({ color: 0x6e100d, roughness: 0.25 });
M.rubber = new THREE.MeshStandardMaterial({ color: 0x151717, roughness: 0.82, metalness: 0.08 });
M.redPipe = new THREE.MeshStandardMaterial({ color: 0x7d1b16, roughness: 0.44, metalness: 0.38, envMapIntensity: 1.1 });
M.pipe = new THREE.MeshStandardMaterial({ color: 0x454d4c, roughness: 0.68, metalness: 0.22 });
M.wood = new THREE.MeshStandardMaterial({ color: 0x403428, roughness: 0.86, metalness: 0.04 });
M.paintLine = new THREE.MeshStandardMaterial({
  map: makeTex(64, 64, (c, w, h) => {
    const rd = rng(912); c.fillStyle = '#9c832e'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 65; i++) { c.clearRect(rd() * w, rd() * h, 2 + rd() * 8, 2 + rd() * 5); }
  }, 4, 1, true), transparent: true, opacity: 0.72, roughness: 0.92, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1
});
M.drainGrate = new THREE.MeshStandardMaterial({
  map: makeTex(64, 64, (c, w, h) => {
    c.fillStyle = '#141717'; c.fillRect(0, 0, w, h); c.fillStyle = '#383e3f';
    for (let y = 2; y < h; y += 8) c.fillRect(0, y, w, 4);
    c.fillRect(0, 0, 5, h); c.fillRect(w - 5, 0, 5, h);
  }, 1, 34, true), roughness: 0.56, metalness: 0.65, polygonOffset: true, polygonOffsetFactor: -2
});

export const aoBlobTex = makeTex(64, 64, (c, w, h) => {
  const gr = c.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2);
  gr.addColorStop(0, 'rgba(0,0,0,.9)'); gr.addColorStop(0.55, 'rgba(0,0,0,.48)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = gr; c.fillRect(0, 0, w, h);
}, 1, 1, false, true);
export const aoEdgeTex = makeTex(32, 64, (c, w, h) => {
  const gr = c.createLinearGradient(0, 0, 0, h);
  gr.addColorStop(0, 'rgba(0,0,0,.74)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = gr; c.fillRect(0, 0, w, h);
}, 1, 1, false, true);
export const aoPlaneGeo = new THREE.PlaneGeometry(1, 1);
const aoBlobMat = new THREE.MeshBasicMaterial({ map: aoBlobTex, transparent: true, opacity: 0.88, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 });
aoBlobMat.userData.ao = true;
const aoEdgeMat = new THREE.MeshBasicMaterial({ map: aoEdgeTex, transparent: true, opacity: 0.72, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 });
aoEdgeMat.userData.ao = true;
const aoBlobCache = { 0.88: aoBlobMat };
const getAoBlobMat = (op) => {
  if (!aoBlobCache[op]) {
    const mt = new THREE.MeshBasicMaterial({ map: aoBlobTex, transparent: true, opacity: op, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 });
    mt.userData.ao = true; aoBlobCache[op] = mt;
  }
  return aoBlobCache[op];
};
export const addAoBlob = (w, d, x, z, ry = 0, op = 0.88) => {
  const m = new THREE.Mesh(aoPlaneGeo, getAoBlobMat(op));
  m.rotation.set(-Math.PI / 2, 0, ry); m.scale.set(w, d, 1); m.position.set(x, 0.005, z); S.add(m); return m;
};
export const addAoEdge = (len, depth, x, z, ry = 0) => {
  const m = new THREE.Mesh(aoPlaneGeo, aoEdgeMat);
  m.rotation.set(-Math.PI / 2, 0, ry); m.scale.set(len, depth, 1); m.position.set(x, 0.004, z); S.add(m); return m;
};

export const addBox = (w, h, d, x, y, z, mat, opts = {}) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  if (opts.rx) m.rotation.x = opts.rx;
  if (opts.ry) m.rotation.y = opts.ry;
  if (opts.rz) m.rotation.z = opts.rz;
  m.castShadow = opts.cast !== false;
  m.receiveShadow = opts.recv !== false;
  (opts.parent || S).add(m);
  if (opts.collide) {
    G.colliders.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, blockSight: opts.blockSight !== false });
  }
  return m;
};
export const addCyl = (rt, rb, h, x, y, z, mat, seg = 12, rx = 0, ry = 0, rz = 0, parent = S, cast = true, recv = true) => {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
  m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = cast; m.receiveShadow = recv;
  parent.add(m); return m;
};
export const makeSign = (txt, sub, bg, fg, w = 256, h = 128) => makeTex(w, h, (c) => {
  c.fillStyle = bg; c.fillRect(0, 0, w, h);
  c.strokeStyle = 'rgba(0,0,0,.38)'; c.lineWidth = 6; c.strokeRect(5, 5, w - 10, h - 10);
  c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = sub ? `700 ${Math.round(h * 0.24)}px ui-sans-serif,sans-serif` : `800 ${Math.round(h * 0.42)}px ui-sans-serif,sans-serif`;
  c.fillText(txt, w / 2, sub ? h * 0.38 : h * 0.52);
  if (sub) {
    c.font = `600 ${Math.round(h * 0.13)}px ui-monospace,monospace`;
    c.fillText(sub, w / 2, h * 0.72);
  }
}, 1, 1, true);

export const makePlateTex = (code = 'ABC1D23') => makeTex(256, 84, (c) => {
  c.fillStyle = '#e8ecea'; c.fillRect(0, 0, 256, 84);
  c.fillStyle = '#18469c'; c.fillRect(0, 0, 256, 22);
  c.fillStyle = '#ffffff'; c.font = '700 12px ui-sans-serif,sans-serif'; c.textAlign = 'center';
  c.fillText('BRASIL', 128, 15);
  c.fillStyle = '#111414'; c.font = '800 38px ui-monospace,monospace'; c.textBaseline = 'middle';
  c.fillText(code, 128, 55);
  c.strokeStyle = '#1a1e1e'; c.lineWidth = 4; c.strokeRect(2, 2, 252, 80);
}, 1, 1, true);

export const makeGaugeTex = () => makeTex(128, 128, (c) => {
  c.fillStyle = '#d4d8d0'; c.fillRect(0, 0, 128, 128);
  c.beginPath(); c.arc(64, 64, 56, 0, Math.PI * 2); c.strokeStyle = '#222'; c.lineWidth = 6; c.stroke();
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
    c.beginPath();
    c.moveTo(64 + Math.cos(a) * 40, 64 + Math.sin(a) * 40);
    c.lineTo(64 + Math.cos(a) * 50, 64 + Math.sin(a) * 50);
    c.strokeStyle = i >= 8 ? '#c21818' : '#111';
    c.lineWidth = 3; c.stroke();
  }
  c.beginPath(); c.moveTo(64, 64); c.lineTo(96, 40); c.strokeStyle = '#c21818'; c.lineWidth = 4; c.stroke();
  c.beginPath(); c.arc(64, 64, 7, 0, Math.PI * 2); c.fillStyle = '#111'; c.fill();
}, 1, 1, true);

