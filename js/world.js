import * as THREE from 'three';
import { S, G } from './core.js';
import {
  M, makeCv, cvToTex, makeTex, aoPlaneGeo, addAoBlob, addAoEdge,
  addBox, addCyl, makeSign, makePlateTex, makeGaugeTex
} from './textures.js';

// === 4. ARQUITETURA DA GARAGEM (DETALHES BRASILEIROS REAIS) ===
export const floorMesh = new THREE.Mesh(new THREE.PlaneGeometry(34, 32), M.floor);
floorMesh.rotation.x = -Math.PI / 2; floorMesh.position.set(1, 0, 0); floorMesh.receiveShadow = true; floorMesh.userData.dyn = true; S.add(floorMesh);
export const ceilMesh = new THREE.Mesh(new THREE.PlaneGeometry(34, 32), M.ceil);
ceilMesh.rotation.x = Math.PI / 2; ceilMesh.position.set(1, 3.2, 0); ceilMesh.userData.dyn = true; S.add(ceilMesh);

// Paredes estruturais [w, d, x, z, blockSight, h, y]
[
  [34, 0.25, 1, -15.8, true], [0.25, 32, 18.0, 0, true], [0.25, 15.8, -15.85, -7.9, true],
  [7.6, 0.25, -8.0, 11.5, true], [13.8, 0.25, 11.1, 11.5, true], [1.2, 0.25, -3.6, 11.5, true],
  [1.2, 0.25, 3.6, 11.5, true], [0.25, 4.3, -4.2, 13.65, true], [0.25, 4.3, 4.2, 13.65, true],
  [8.6, 0.25, 0, 15.8, true], [0.25, 9.0, -11.8, -11.3, true], [0.25, 13.1, -11.8, 4.95, true],
  [4.05, 0.25, -13.82, -1.6, true],
  [0.24, 3.5, 12.6, -3.15, false, 1.05, 0.525],
  [5.25, 0.24, 15.22, -6.6, false, 1.05, 0.525],
  [5.25, 0.24, 15.22, -1.4, true]
].forEach(([w, d, x, z, bs, h = 3.2, y = 1.6]) => addBox(w, h, d, x, y, z, M.wall, { collide: true, blockSight: bs, cast: false }));

// Verga do portal do Hall e muretas superiores + esquadrias + vidros da Guarita
addBox(6.0, 0.55, 0.25, 0, 2.925, 11.5, M.wall, { cast: false });
addBox(3.5, 0.85, 0.24, 12.6, 2.775, -3.15, M.wall, { cast: false });
addBox(5.25, 0.85, 0.24, 15.22, 2.775, -6.6, M.wall, { cast: false });
addBox(0.24, 0.85, 1.2, 12.6, 2.775, -5.5, M.wall, { cast: false });
addBox(0.28, 0.05, 3.52, 12.6, 1.06, -3.15, M.darkMetal, { cast: false });
addBox(5.25, 0.05, 0.28, 15.22, 1.06, -6.6, M.darkMetal, { cast: false });
addBox(0.05, 1.3, 3.5, 12.6, 1.7, -3.15, M.glass, { cast: false, recv: false });
addBox(5.1, 1.3, 0.05, 15.22, 1.7, -6.6, M.glass, { cast: false, recv: false });
[-4.85, -3.72, -2.58, -1.46].forEach((gz) => addBox(0.07, 1.32, 0.06, 12.6, 1.7, gz, M.darkMetal, { cast: false }));
[12.75, 14.35, 16.0, 17.65].forEach((gx) => addBox(0.06, 1.32, 0.07, gx, 1.7, -6.6, M.darkMetal, { cast: false }));
G.props.boothDoor = addBox(0.06, 2.18, 1.15, 13.06, 1.09, -5.75, M.metal, { ry: 1.12 });
G.props.boothDoor.userData.dyn = true;
addCyl(0.11, 0.12, 0.78, 12.2, 0.39, -6.95, M.zebra, 10);
addAoBlob(0.45, 0.45, 12.2, -6.95, 0, 0.6);

// Oclusão de rodapé nas paredes principais
addAoEdge(8.4, 0.9, 0, 15.25, 0);
addAoEdge(4.2, 0.85, -3.75, 13.65, Math.PI / 2);
addAoEdge(4.2, 0.85, 3.75, 13.65, -Math.PI / 2);
addAoEdge(29.8, 1.0, 3.1, -15.2, Math.PI);
addAoEdge(13.8, 0.8, -15.42, -8.5, Math.PI / 2);
addAoEdge(9.0, 0.8, -12.22, -11.3, -Math.PI / 2);

// Vigas transversais com mísulas e tubulações de teto + sprinklers
[8.6, 2.2, -4.3, -10.8].forEach((bz) => {
  addBox(29.8, 0.45, 0.36, 3.1, 2.975, bz, M.wall, { cast: false });
  addBox(0.42, 0.36, 0.34, -11.55, 2.66, bz, M.wall, { rz: 0.55, cast: false });
  addBox(0.42, 0.36, 0.34, 17.75, 2.66, bz, M.wall, { rz: -0.55, cast: false });
});
addBox(0.32, 0.08, 30.8, 0.78, 2.68, -0.2, M.darkMetal, { cast: false });
for (let rz = -14; rz <= 12; rz += 6.5) {
  addCyl(0.015, 0.015, 0.52, 0.64, 2.94, rz, M.darkMetal, 6, 0, 0, 0, S, false);
  addCyl(0.015, 0.015, 0.52, 0.92, 2.94, rz, M.darkMetal, 6, 0, 0, 0, S, false);
}
addCyl(0.09, 0.09, 30.8, -1.68, 2.65, -0.2, M.pipe, 10, Math.PI / 2);
addCyl(0.055, 0.055, 30.8, -1.25, 2.66, -0.2, M.redPipe, 8, Math.PI / 2, 0, 0, S, false);
for (let cz = -13; cz <= 13; cz += 4.2) {
  addCyl(0.115, 0.115, 0.06, -1.68, 2.65, cz, M.darkMetal, 10, Math.PI / 2, 0, 0, S, false);
  addCyl(0.075, 0.075, 0.06, -1.25, 2.66, cz, M.darkMetal, 8, Math.PI / 2, 0, 0, S, false);
  addCyl(0.016, 0.024, 0.08, -1.25, 2.58, cz, M.stainless, 6, 0, 0, 0, S, false);
}
const drain = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 26.8), M.drainGrate);
drain.rotation.x = -Math.PI / 2; drain.position.set(0, 0.004, -2.0); drain.receiveShadow = true; S.add(drain);

// 6 Pilares estruturais com plinto, faixa zebrada, cantoneiras, AO e placas
[
  [-4.2, 5.5, 'A1'], [-4.2, -1.0, 'A2'], [-4.2, -7.5, 'A3'],
  [4.6, 5.5, 'B1'], [4.6, -1.0, 'B2'], [4.6, -7.5, 'B3']
].forEach(([px, pz, label]) => {
  addBox(0.8, 2.0, 0.8, px, 2.2, pz, M.wall, { collide: true, blockSight: true });
  addBox(0.81, 1.08, 0.81, px, 0.66, pz, M.zebra, { cast: false });
  addBox(0.92, 0.12, 0.92, px, 0.06, pz, M.wall, { cast: false });
  addAoEdge(1.58, 0.34, px, pz + 0.57, Math.PI);
  addAoEdge(1.58, 0.34, px, pz - 0.57, 0);
  addAoEdge(1.58, 0.34, px + 0.57, pz, -Math.PI / 2);
  addAoEdge(1.58, 0.34, px - 0.57, pz, Math.PI / 2);
  [[-0.4, -0.4], [0.4, -0.4], [-0.4, 0.4], [0.4, 0.4]].forEach(([ox, oz]) => {
    addBox(0.06, 0.98, 0.06, px + ox, 0.64, pz + oz, M.rubber, { cast: false });
  });
  const sMat = new THREE.MeshStandardMaterial({ map: makeSign(label, '', '#c2991e', '#141614'), roughness: 0.72 });
  const faceDir = px < 0 ? 1 : -1;
  const sp = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.24), sMat);
  sp.position.set(px + faceDir * 0.41, 2.05, pz); sp.rotation.y = faceDir > 0 ? Math.PI / 2 : -Math.PI / 2; S.add(sp);
  if (label === 'A2' || label === 'B2') {
    addCyl(0.018, 0.018, 2.2, px + faceDir * 0.42, 1.6, pz + 0.22, M.darkMetal, 6, 0, 0, 0, S, false);
    addBox(0.07, 0.14, 0.1, px + faceDir * 0.43, 1.35, pz + 0.22, M.darkMetal, { cast: false });
  }
});
// Extintor cilíndrico vermelho no pilar A1
addCyl(0.095, 0.095, 0.54, -3.70, 1.05, 5.5, M.redPipe, 10);
addCyl(0.03, 0.06, 0.09, -3.70, 1.36, 5.5, M.darkMetal, 8, 0, 0, 0, S, false);
addBox(0.04, 0.18, 0.04, -3.62, 1.18, 5.5, M.rubber, { cast: false });

// Demarcação das 6 vagas + bate-rodas baixos
const addBayLines = (xCenter, zCenter) => {
  [-1.45, 1.45].forEach((dz) => {
    const l = new THREE.Mesh(aoPlaneGeo, M.paintLine);
    l.rotation.x = -Math.PI / 2; l.scale.set(4.8, 0.11, 1); l.position.set(xCenter, 0.006, zCenter + dz); S.add(l);
  });
  const stopX = xCenter < 0 ? xCenter - 1.9 : xCenter + 1.9;
  [-0.72, 0.72].forEach((dz) => addBox(0.18, 0.11, 0.62, stopX, 0.055, zCenter + dz, M.zebra, { cast: false }));
};
[2.3, -4.2, -11.0].forEach((z) => addBayLines(-8.2, z));
[2.3, -4.0, -11.0].forEach((z) => addBayLines(8.6, z));

// Micro-props narrativos
const coneGrp = new THREE.Group(); coneGrp.position.set(-7.1, 0.16, -4.9); coneGrp.rotation.set(0, 0.48, Math.PI / 2 - 0.18); S.add(coneGrp);
const coneMat = new THREE.MeshStandardMaterial({ color: 0xc24810, roughness: 0.65 });
addCyl(0.04, 0.16, 0.56, 0, 0.28, 0, coneMat, 10, 0, 0, 0, coneGrp);
addCyl(0.075, 0.095, 0.09, 0, 0.40, 0, new THREE.MeshStandardMaterial({ color: 0xd8dfd8, roughness: 0.3 }), 10, 0, 0, 0, coneGrp, false);
addBox(0.36, 0.04, 0.36, 0, 0.02, 0, M.rubber, { parent: coneGrp, cast: false });
addAoBlob(0.75, 0.42, -7.1, -4.9, 0.48, 0.58);
const news = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.30), new THREE.MeshStandardMaterial({
  map: makeTex(64, 48, (c) => { c.fillStyle = '#5e5c54'; c.fillRect(0, 0, 64, 48); c.fillStyle = '#2c2c2a'; for (let y = 6; y < 44; y += 5) c.fillRect(5, y, 52, 2); }, 1, 1, true),
  roughness: 0.24, polygonOffset: true, polygonOffsetFactor: -2
}));
news.rotation.set(-Math.PI / 2, 0, 0.38); news.position.set(-5.8, 0.008, -3.1); S.add(news);
addCyl(0.16, 0.12, 0.34, -11.35, 0.15, -2.15, new THREE.MeshStandardMaterial({ color: 0x32464f, roughness: 0.5 }), 10, 0, 0.5, Math.PI / 2);
addCyl(0.015, 0.015, 1.35, -11.58, 0.68, -1.86, M.wood, 6, 0.16, 0, -0.06, S, false);
addBox(0.06, 0.09, 0.38, -11.48, 0.05, -1.96, M.rubber, { cast: false });

// === 4B. HALL DO ELEVADOR E PORTA CORTA-FOGO ===
addBox(2.08, 2.34, 0.14, -1.2, 1.17, 15.66, M.darkMetal);
addBox(0.10, 2.28, 0.08, -2.16, 1.14, 15.60, M.stainless, { cast: false });
addBox(0.10, 2.28, 0.08, -0.24, 1.14, 15.60, M.stainless, { cast: false });
addBox(2.02, 0.09, 0.08, -1.2, 2.29, 15.60, M.stainless, { cast: false });
addBox(1.94, 0.018, 0.18, -1.2, 0.01, 15.60, M.stainless, { cast: false });
const elDoorL = addBox(0.88, 2.20, 0.05, -1.65, 1.10, 15.62, M.metal); elDoorL.userData.dyn = true;
const elDoorR = addBox(0.88, 2.20, 0.05, -0.75, 1.10, 15.62, M.metal); elDoorR.userData.dyn = true;
G.props.elevatorDoors.push(elDoorL, elDoorR);
const elevDisp = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.22), new THREE.MeshStandardMaterial({
  map: makeSign('G3', '', '#0d0909', '#8a1c18', 128, 64), emissive: 0x5c0c08, emissiveIntensity: 0.9, roughness: 0.3
}));
elevDisp.position.set(-1.2, 2.48, 15.58); elevDisp.rotation.y = Math.PI; S.add(elevDisp);
addBox(0.14, 0.28, 0.05, -0.02, 1.2, 15.64, M.stainless, { cast: false });
G.props.elevatorBtn = addCyl(0.032, 0.032, 0.03, -0.02, 1.2, 15.61, M.darkMetal, 10, Math.PI / 2, 0, 0, S, false);
G.props.elevatorBtn.userData.dyn = true;

G.props.exitGlow = new THREE.Mesh(new THREE.PlaneGeometry(1.18, 2.24), new THREE.MeshBasicMaterial({ color: 0xeef7f3, fog: false }));
G.props.exitGlow.position.set(2.1, 1.12, 15.662); G.props.exitGlow.rotation.y = Math.PI; G.props.exitGlow.visible = false; G.props.exitGlow.userData.dyn = true; S.add(G.props.exitGlow);

const exitPivot = G.props.exitPivot = new THREE.Group();
exitPivot.position.set(1.525, 0, 15.61); exitPivot.userData.dyn = true; S.add(exitPivot);
G.props.exitDoor = addBox(1.15, 2.22, 0.065, 0.575, 1.11, 0, M.metal, { parent: exitPivot });
addBox(0.84, 0.045, 0.06, 0.58, 1.05, -0.065, M.stainless, { parent: exitPivot, cast: false });
addBox(0.05, 0.07, 0.05, 0.18, 1.05, -0.045, M.darkMetal, { parent: exitPivot, cast: false });
addBox(0.05, 0.07, 0.05, 0.98, 1.05, -0.045, M.darkMetal, { parent: exitPivot, cast: false });
addBox(0.24, 0.07, 0.06, 0.24, 2.13, -0.05, M.darkMetal, { parent: exitPivot, cast: false });
addBox(0.32, 0.02, 0.02, 0.38, 2.18, -0.06, M.stainless, { rz: 0.25, parent: exitPivot, cast: false });
const exitSign = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 0.32), new THREE.MeshStandardMaterial({
  map: makeSign('SAÍDA', 'TRAVAMENTO PELA GUARITA', '#123824', '#dceae2', 256, 96), roughness: 0.5
}));
exitSign.position.set(2.1, 2.48, 15.63); exitSign.rotation.y = Math.PI; S.add(exitSign);
addBox(0.11, 0.18, 0.06, 2.90, 1.32, 15.64, M.darkMetal, { cast: false });
addCyl(0.015, 0.015, 1.35, 2.90, 2.08, 15.65, M.darkMetal, 6, 0, 0, 0, S, false);
G.props.exitLedMat = new THREE.MeshStandardMaterial({ color: 0xcc1812, emissive: 0xff2218, emissiveIntensity: 2.2, fog: false });
const exitLedMesh = addBox(0.04, 0.025, 0.015, 2.90, 1.37, 15.605, G.props.exitLedMat, { cast: false });
exitLedMesh.userData.dyn = true;

addBox(0.10, 0.72, 0.56, -4.02, 1.35, 13.8, M.redPipe);
addBox(0.02, 0.52, 0.36, -3.96, 1.35, 13.8, M.glass, { cast: false, recv: false });

// === 4C. GUARITA DO VIGIA ===
addBox(1.55, 0.06, 2.2, 16.05, 0.78, -3.85, M.wood, { collide: true, blockSight: false });
[[15.35, -4.85], [16.75, -4.85], [15.35, -2.85], [16.75, -2.85]].forEach(([lx, lz]) => addCyl(0.028, 0.028, 0.76, lx, 0.38, lz, M.darkMetal, 6, 0, 0, 0, S, false));
addAoBlob(1.9, 2.55, 16.05, -3.85, 0, 0.74);

addBox(0.46, 0.42, 0.52, 16.05, 1.06, -3.95, M.darkMetal);
addBox(0.24, 0.30, 0.36, 16.36, 1.04, -3.95, M.darkMetal);
addBox(0.22, 0.04, 0.32, 16.05, 0.83, -3.95, M.rubber, { cast: false });
addBox(0.015, 0.02, 0.02, 15.815, 0.89, -3.76, new THREE.MeshBasicMaterial({ color: 0x22d972 }), { cast: false, recv: false });
addCyl(0.012, 0.012, 0.42, 16.45, 0.86, -3.95, M.rubber, 6, 0, 0, 0.55, S, false);
G.props.cctvScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.315), new THREE.MeshBasicMaterial({ color: 0x163038 }));
G.props.cctvScreen.position.set(15.812, 1.07, -3.95); G.props.cctvScreen.rotation.y = -Math.PI / 2; G.props.cctvScreen.userData.dyn = true; S.add(G.props.cctvScreen);

addBox(0.20, 0.08, 0.14, 15.95, 0.85, -4.55, M.darkMetal, { cast: false });
addBox(0.06, 0.045, 0.22, 15.95, 0.90, -4.55, M.rubber, { ry: 0.18, cast: false });
addCyl(0.045, 0.042, 0.095, 15.65, 0.855, -3.35, new THREE.MeshStandardMaterial({ color: 0xd0d4ce, roughness: 0.4 }), 10, 0, 0.7, Math.PI / 2, S, false);
const coffee = new THREE.Mesh(new THREE.CircleGeometry(0.14, 12), new THREE.MeshStandardMaterial({ color: 0x170e09, roughness: 0.12 }));
coffee.rotation.x = -Math.PI / 2; coffee.position.set(15.54, 0.812, -3.28); S.add(coffee);
G.props.logbook = new THREE.Group(); G.props.logbook.position.set(16.02, 0.82, -3.15); G.props.logbook.rotation.y = -0.22; G.props.logbook.userData.dyn = true; S.add(G.props.logbook);
const pageMat = new THREE.MeshStandardMaterial({
  map: makeTex(128, 96, (c) => { c.fillStyle = '#cfc9b4'; c.fillRect(0, 0, 128, 96); c.fillStyle = '#6c6858'; c.fillRect(63, 0, 2, 96); for (let y = 14; y < 86; y += 8) { c.fillRect(8, y, 48, 2); c.fillRect(72, y, 46, 2); } }, 1, 1, true),
  roughness: 0.9
});
addBox(0.32, 0.025, 0.40, 0, 0, 0, M.rubber, { parent: G.props.logbook, cast: false });
addBox(0.30, 0.012, 0.37, 0, 0.016, 0, pageMat, { parent: G.props.logbook, cast: false });

const panelCv = makeCv(256, 160, () => {});
const panelTex = cvToTex(panelCv, 1, 1, true, true);
export const drawPanel = (mode) => {
  const c = panelCv.getContext('2d');
  c.fillStyle = '#181e20'; c.fillRect(0, 0, 256, 160); c.strokeStyle = '#4c5a5c'; c.lineWidth = 6; c.strokeRect(4, 4, 248, 152);
  c.fillStyle = '#9aa8a4'; c.font = '700 18px ui-monospace,monospace'; c.textAlign = 'center'; c.fillText('SAÍDA EMERGÊNCIA G3', 128, 42);
  const col = mode === 'ok' ? '#25e876' : (mode === 'fault' ? '#e59a22' : '#d62820');
  const txt = mode === 'ok' ? 'LIBERADA' : (mode === 'fault' ? 'FALHA FASE B' : 'TRAVADA');
  c.fillStyle = col; c.fillRect(36, 74, 184, 52);
  c.fillStyle = '#090d0b'; c.font = '700 22px ui-monospace,monospace'; c.fillText(txt, 128, 108);
  panelTex.needsUpdate = true;
};
drawPanel('locked');
addBox(0.56, 0.40, 0.08, 14.8, 1.38, -1.56, M.darkMetal, { cast: false });
G.props.exitPanel = new THREE.Mesh(new THREE.PlaneGeometry(0.48, 0.30), new THREE.MeshStandardMaterial({ map: panelTex, emissiveMap: panelTex, emissive: 0xffffff, emissiveIntensity: 0.72, roughness: 0.35 }));
G.props.exitPanel.position.set(14.8, 1.38, -1.605); G.props.exitPanel.rotation.y = Math.PI; G.props.exitPanel.userData.dyn = true; S.add(G.props.exitPanel);
addBox(0.76, 0.56, 0.04, 13.85, 1.48, -1.55, M.wood, { cast: false });
addBox(0.68, 0.48, 0.015, 13.85, 1.48, -1.57, new THREE.MeshStandardMaterial({ color: 0x6b4e30, roughness: 0.96 }), { cast: false });
[[-0.18, 0.1, 0xdbd4a8, 0.08], [0.06, 0.12, 0xcad6c8, -0.05], [0.16, -0.08, 0xd8c89c, 0.12]].forEach(([ox, oy, col, rz]) => {
  addBox(0.14, 0.16, 0.006, 13.85 + ox, 1.48 + oy, -1.582, new THREE.MeshStandardMaterial({ color: col, roughness: 0.92 }), { rz, cast: false });
});

const chair = new THREE.Group(); chair.position.set(14.65, 0.24, -2.55); chair.rotation.set(Math.PI / 2 - 0.12, 0.65, 0.08); S.add(chair);
addBox(0.44, 0.05, 0.44, 0, 0, 0, M.rubber, { parent: chair });
addBox(0.42, 0.44, 0.05, 0, 0.24, -0.20, M.rubber, { parent: chair });
[[-0.19, -0.19], [0.19, -0.19], [-0.19, 0.19], [0.19, 0.19]].forEach(([lx, lz]) => addCyl(0.016, 0.016, 0.46, lx, -0.23, lz, M.stainless, 6, 0, 0, 0, chair, false));
addAoBlob(0.85, 0.85, 14.65, -2.55, 0.65, 0.65);

// === 4D. CASA DE BOMBAS ===
addBox(0.06, 3.0, 1.9, -11.8, 1.5, -5.85, M.grate, { collide: true, blockSight: false, cast: false });
addBox(0.06, 3.0, 1.9, -11.8, 1.5, -2.55, M.grate, { collide: true, blockSight: false, cast: false });
addBox(0.08, 0.55, 1.4, -11.8, 2.92, -4.2, M.wall, { cast: false });
G.props.gateDoor = addBox(0.06, 2.6, 1.32, -12.32, 1.3, -4.55, M.grate, { ry: 0.95, cast: false });
G.props.gateDoor.userData.dyn = true;
addCyl(0.025, 0.025, 0.18, -11.78, 1.15, -4.9, M.stainless, 6, 0, 0, 0, S, false);
const pumpSign = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 0.46), new THREE.MeshStandardMaterial({
  map: makeSign('CASA DE BOMBAS', 'ACESSO RESTRITO - ALTA TENSÃO', '#b5941e', '#111311', 256, 102), roughness: 0.68
}));
pumpSign.position.set(-11.65, 2.25, -2.5); pumpSign.rotation.y = Math.PI / 2; S.add(pumpSign);

addCyl(0.11, 0.11, 13.4, -15.42, 0.72, -8.5, M.pipe, 10, Math.PI / 2);
addCyl(0.08, 0.08, 13.4, -15.42, 1.35, -8.5, M.redPipe, 8, Math.PI / 2);
const gaugeMat = new THREE.MeshStandardMaterial({ map: makeGaugeTex(), roughness: 0.25 });
[-14.6, -13.2].forEach((tx, idx) => {
  addCyl(0.58, 0.58, 1.95, tx, 0.975, -14.3, M.darkMetal, 16);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.58, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), M.darkMetal);
  dome.position.set(tx, 1.95, -14.3); S.add(dome);
  addCyl(0.63, 0.63, 0.07, tx, 1.92, -14.3, M.metal, 16, 0, 0, 0, S, false);
  addCyl(0.62, 0.62, 0.07, tx, 0.22, -14.3, M.metal, 16, 0, 0, 0, S, false);
  addAoBlob(1.65, 1.65, tx, -14.3, 0, 0.85);
  addCyl(0.075, 0.075, 0.04, tx, 1.48, -13.68, M.stainless, 12, Math.PI / 2, 0, 0, S, false);
  const dial = new THREE.Mesh(new THREE.CircleGeometry(0.064, 12), gaugeMat);
  dial.position.set(tx, 1.48, -13.658); S.add(dial);
  const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(tx, 2.38, -14.3), new THREE.Vector3(tx, 2.7, -14.3), new THREE.Vector3(idx === 0 ? -15.42 : -14.6, 2.7, -14.3)]);
  S.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 10, 0.07, 8, false), M.pipe));
  if (idx === 1) {
    const vGrp = new THREE.Group(); vGrp.position.set(tx, 1.15, -13.62); S.add(vGrp);
    vGrp.add(new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.02, 6, 14), M.redPipe));
    addBox(0.26, 0.024, 0.024, 0, 0, 0, M.redPipe, { parent: vGrp, cast: false });
    addBox(0.024, 0.26, 0.024, 0, 0, 0, M.redPipe, { parent: vGrp, cast: false });
    addCyl(0.028, 0.028, 0.14, 0, 0, -0.07, M.darkMetal, 6, Math.PI / 2, 0, 0, vGrp, false);
  }
});
addCyl(0.28, 0.28, 0.86, -15.1, 0.43, -2.35, M.redPipe, 12);
addAoBlob(0.85, 0.85, -15.1, -2.35, 0, 0.72);

addBox(0.20, 0.96, 0.68, -12.02, 1.45, -12.2, M.metal);
addBox(0.03, 0.84, 0.56, -12.13, 1.45, -12.2, M.darkMetal, { cast: false });
addCyl(0.026, 0.026, 1.15, -12.02, 2.52, -12.05, M.rubber, 6, 0, 0, 0, S, false);
addCyl(0.026, 0.026, 1.15, -12.02, 2.52, -12.35, M.rubber, 6, 0, 0, 0, S, false);
const brSign = new THREE.Mesh(new THREE.PlaneGeometry(0.38, 0.18), new THREE.MeshStandardMaterial({ map: makeSign('FASE A / B', '380V - PERIGO', '#c2991e', '#111', 128, 64), roughness: 0.6 }));
brSign.position.set(-12.15, 1.72, -12.2); brSign.rotation.y = -Math.PI / 2; S.add(brSign);
const leverPivot = G.props.breakerLever = new THREE.Group();
leverPivot.position.set(-12.16, 1.40, -12.2); leverPivot.rotation.z = 0.65; leverPivot.userData.dyn = true; S.add(leverPivot);
addBox(0.26, 0.045, 0.045, -0.13, 0, 0, M.stainless, { parent: leverPivot, cast: false });
addCyl(0.038, 0.038, 0.14, -0.26, 0, 0, M.redPipe, 8, Math.PI / 2, 0, 0, leverPivot, false);

// === 5. VEÍCULOS ESCULPIDOS (ExtrudeGeometry) + LONA DEFORMADA ===
const wheelGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.24, 12); wheelGeo.rotateZ(Math.PI / 2);
const rimGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.25, 8); rimGeo.rotateZ(Math.PI / 2);
const wheelWellGeo = new THREE.BoxGeometry(0.26, 0.38, 0.72);
const mkExtrudeSide = (pts, width) => {
  const sh = new THREE.Shape(); sh.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) sh.lineTo(pts[i][0], pts[i][1]);
  sh.closePath();
  const g = new THREE.ExtrudeGeometry(sh, { depth: width, bevelEnabled: true, bevelThickness: 0.045, bevelSize: 0.03, bevelSegments: 2 });
  g.translate(0, 0, -width / 2); g.rotateY(-Math.PI / 2);
  return g;
};

const buildCar = (type, x, z, ry, color, plateCode, isPlayer = false) => {
  const grp = new THREE.Group(); grp.position.set(x, 0, z); grp.rotation.y = ry;
  if (isPlayer) grp.userData.dyn = true;
  S.add(grp);
  const paint = new THREE.MeshStandardMaterial({ color, roughness: 0.25, metalness: 0.68, envMapIntensity: 1.38 });
  const len = type === 'suv' ? 4.4 : 4.15;
  const w = 1.78;
  const bodyPts = type === 'suv'
    ? [[-2.2, 0.34], [2.2, 0.34], [2.15, 0.88], [1.15, 0.96], [0.62, 1.56], [-1.75, 1.56], [-2.12, 0.92]]
    : [[-2.08, 0.32], [2.08, 0.32], [2.0, 0.78], [1.05, 0.86], [0.42, 1.38], [-0.95, 1.38], [-1.52, 0.88], [-2.02, 0.8]];

  const body = new THREE.Mesh(mkExtrudeSide(bodyPts, w), paint);
  body.castShadow = true;
  body.receiveShadow = true;
  grp.add(body);

  // Rodas e caixas de roda
  const wOffX = w / 2 - 0.08;
  const wOffZ = len * 0.3;
  [[-wOffX, wOffZ], [wOffX, wOffZ], [-wOffX, -wOffZ], [wOffX, -wOffZ]].forEach(([wx, wz]) => {
    const well = new THREE.Mesh(wheelWellGeo, M.rubber);
    well.position.set(wx * 0.92, 0.38, wz);
    grp.add(well);
    const wh = new THREE.Mesh(wheelGeo, M.rubber);
    wh.position.set(wx, 0.32, wz);
    grp.add(wh);
    const rim = new THREE.Mesh(rimGeo, M.stainless);
    rim.position.set(wx + (wx > 0 ? 0.01 : -0.01), 0.32, wz);
    grp.add(rim);
  });

  // Vidros
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x10181b, roughness: 0.12, metalness: 0.85 });
  const ws = new THREE.Mesh(new THREE.BoxGeometry(w - 0.24, 0.54, 0.06), glassMat);
  ws.position.set(0, type === 'suv' ? 1.24 : 1.12, 0.85);
  ws.rotation.x = -0.58;
  grp.add(ws);

  // Placa Mercosul
  const pMat = new THREE.MeshStandardMaterial({ map: makePlateTex(plateCode), roughness: 0.45 });
  const pf = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.14), pMat);
  pf.position.set(0, 0.46, len / 2 + 0.04);
  grp.add(pf);
  const pb = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.14), pMat);
  pb.position.set(0, 0.46, -len / 2 - 0.04);
  pb.rotation.y = Math.PI;
  grp.add(pb);

  // Lanternas / pisca-alerta
  const hazMat = new THREE.MeshStandardMaterial({
    color: 0xff6a10, emissive: 0xff5a00, emissiveIntensity: isPlayer ? 2.0 : 0.1
  });
  [[-0.68, len / 2 + 0.02], [0.68, len / 2 + 0.02], [-0.68, -len / 2 - 0.02], [0.68, -len / 2 - 0.02]].forEach(([hx, hz]) => {
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.12, 0.05), hazMat);
    lamp.position.set(hx, 0.68, hz);
    grp.add(lamp);
    if (isPlayer) {
      G.lights.hazard.mats.push(hazMat);
      const halo = new THREE.Mesh(
        new THREE.PlaneGeometry(0.65, 0.65),
        new THREE.MeshBasicMaterial({ color: 0xff6a10, transparent: true, opacity: 0.3, depthWrite: false, fog: false })
      );
      halo.position.set(hx, 0.68, hz + (hz > 0 ? 0.04 : -0.04));
      if (hz < 0) halo.rotation.y = Math.PI;
      grp.add(halo);
      G.lights.hazard.halos.push(halo);
    }
  });

  // Colisor e AO
  addAoBlob(w + 0.9, len + 1.0, x, z, ry, 0.78);
  const hx = Math.abs(Math.cos(ry)) * (w / 2) + Math.abs(Math.sin(ry)) * (len / 2);
  const hz = Math.abs(Math.sin(ry)) * (w / 2) + Math.abs(Math.cos(ry)) * (len / 2);
  G.colliders.push({ minX: x - hx, maxX: x + hx, minZ: z - hz, maxZ: z + hz });

  return grp;
};

// Carros estacionados (incluindo o carro do jogador na Vaga B3)
buildCar('sedan', -8.2, 2.3, Math.PI / 2, 0x3b4852, 'FGH2A19');
buildCar('suv', -8.2, -11.0, Math.PI / 2, 0x26292b, 'BRA9E44');
buildCar('sedan', 8.6, 2.3, -Math.PI / 2, 0x5c2420, 'GTR4C81');
G.props.playerCar = buildCar('sedan', 8.6, -11.0, -Math.PI / 2, 0x2a3b47, 'SUB3G03', true);

// Crachá caído ao lado do carro do jogador
G.props.badgeMesh = new THREE.Mesh(
  new THREE.BoxGeometry(0.14, 0.015, 0.2),
  new THREE.MeshStandardMaterial({ color: 0xe2e8e4, emissive: 0x33443c, emissiveIntensity: 0.4, roughness: 0.4 })
);
G.props.badgeMesh.position.set(7.9, 0.02, -9.55);
G.props.badgeMesh.rotation.y = 0.4;
G.props.badgeMesh.userData.dyn = true;
S.add(G.props.badgeMesh);

// Waypoints para patrulha da entidade
G.waypoints = [
  { x: 0.2, z: -8.8 },
  { x: 0.2, z: -1.5 },
  { x: 0.2, z: 6.2 },
  { x: -4.2, z: -1.0 },
  { x: 4.6, z: -4.0 },
  { x: 10.5, z: -4.0 }
];

