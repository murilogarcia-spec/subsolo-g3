import * as THREE from 'three';
import {
  S, R, CAM, G, st, shadowState, later, clearTimers, wrapAngle, isWetSpot, showErr
} from './core.js';
import { floorUniforms } from './textures.js';
import { drawPanel } from './world.js';
import {
  dustCount, dustGeo, dustPts, composer, cinePass, cctvRT, cctvCamera, drawCctvHud
} from './lighting.js';
import { createAudio } from './audio.js';

// === 9. ÁUDIO, UI E ESTADO ===
const audio = createAudio();
const $ = (id) => document.getElementById(id);

const ui = {
  title: $('title'),
  btnStart: $('btnStart'),
  hud: $('hud'),
  obj: $('obj'),
  prompt: $('prompt'),
  msg: $('msg'),
  prog: $('prog'),
  progBar: $('progBar'),
  pause: $('pause'),
  btnResume: $('btnResume'),
  btnMute: $('btnMute'),
  btnRestart: $('btnRestart'),
  logModal: $('logModal'),
  btnCloseLog: $('btnCloseLog'),
  endScreen: $('endScreen'),
  endTitle: $('endTitle'),
  endDesc: $('endDesc'),
  btnPlayAgain: $('btnPlayAgain'),
  touch: $('touch'),
  btnFlash: $('btnFlash'),
  btnCrouch: $('btnCrouch'),
  btnUse: $('btnUse'),
  btnPause: $('btnPause')
};

const showMsg = (txt, ms = 3600) => {
  if (!ui.msg) return;
  ui.msg.textContent = txt;
  ui.msg.style.opacity = '1';
  later(() => { if (ui.msg.textContent === txt) ui.msg.style.opacity = '0'; }, ms);
};

const setObjective = (txt) => { if (ui.obj) ui.obj.textContent = txt; };

const setPrompt = (txt) => {
  if (!ui.prompt) return;
  if (txt) { ui.prompt.textContent = txt; ui.prompt.style.opacity = '1'; }
  else { ui.prompt.style.opacity = '0'; }
};

// === 10. HISTÓRIA E INTERAÇÕES ===
const story = G.story = {
  updateStage(n) {
    st.stage = n;
    if (n === 0) setObjective('Desligue o alarme do seu carro (Vaga B3)');
    else if (n === 1) setObjective('Procure o crachá caído perto do carro');
    else if (n === 2) setObjective('Vá até a Guarita do Vigia e leia o caderno');
    else if (n === 3) setObjective('Ligue a Fase B na Casa de Bombas (lado esquerdo)');
    else if (n === 4) setObjective('Volte à Guarita e libere a saída');
    else if (n === 5) setObjective('Corra para a porta SAÍDA no Hall do Elevador');
    G.hooks.onStageChange?.(n);
  }
};

// === 11. ENTIDADE (SILHUETA SOMBRIA) ===
const entGrp = new THREE.Group();
const entMat = new THREE.MeshStandardMaterial({ color: 0x050607, roughness: 0.9, metalness: 0.1 });
const entBody = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 1.55, 8), entMat);
entBody.position.y = 1.0; entBody.castShadow = true; entGrp.add(entBody);
const entHead = new THREE.Mesh(new THREE.SphereGeometry(0.21, 10, 8), entMat);
entHead.position.y = 1.98; entHead.castShadow = true; entGrp.add(entHead);
const eyeMat = new THREE.MeshBasicMaterial({ color: 0xd9e8e4 });
const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.022, 6, 6), eyeMat); eyeL.position.set(-0.07, 2.0, 0.18); entGrp.add(eyeL);
const eyeR = new THREE.Mesh(new THREE.SphereGeometry(0.022, 6, 6), eyeMat); eyeR.position.set(0.07, 2.0, 0.18); entGrp.add(eyeR);
entGrp.visible = false;
S.add(entGrp);

const entity = G.entity = {
  mesh: entGrp,
  pos: entGrp.position,
  stepTimer: 0,
  mode: 'off',
  target: new THREE.Vector3(),
  spawnAt(x, z, mode = 'patrol') {
    entGrp.visible = true;
    this.pos.set(x, 0, z);
    this.mode = mode;
    st.entityMode = mode;
  },
  hide() {
    entGrp.visible = false;
    this.mode = 'off';
    st.entityMode = 'off';
  },
  update(dt, now) {
    if (!entGrp.visible) return;
    const p = G.player.pos;
    const dx = p.x - this.pos.x, dz = p.z - this.pos.z;
    const dist = Math.hypot(dx, dz);
    entGrp.rotation.y = Math.atan2(dx, dz);

    let speed = 0;
    if (this.mode === 'stalk') speed = st.crouching ? 1.55 : 2.35;
    else if (this.mode === 'chase') speed = 3.85;
    else if (this.mode === 'patrol') {
      const pdx = this.target.x - this.pos.x, pdz = this.target.z - this.pos.z;
      const pdist = Math.hypot(pdx, pdz);
      if (pdist > 0.6) {
        this.pos.x += (pdx / pdist) * 1.9 * dt;
        this.pos.z += (pdz / pdist) * 1.9 * dt;
        speed = 1.9;
      } else {
        const wp = G.waypoints[Math.floor(Math.random() * G.waypoints.length)];
        this.target.set(wp.x, 0, wp.z);
      }
    }

    if ((this.mode === 'stalk' || this.mode === 'chase') && dist > 0.2) {
      this.pos.x += (dx / dist) * speed * dt;
      this.pos.z += (dz / dist) * speed * dt;
    }

    entBody.position.y = 1.0 + Math.sin(now * 6) * (speed > 0 ? 0.04 : 0.01);
    entHead.position.y = 1.98 + Math.sin(now * 6) * (speed > 0 ? 0.04 : 0.01);

    if (speed > 0.5) {
      this.stepTimer -= dt;
      if (this.stepTimer <= 0) {
        audio.playEntityStep(this.pos.x, this.pos.z);
        this.stepTimer = this.mode === 'chase' ? 0.34 : 0.58;
      }
    }

    if (dist < 1.05 && !st.finished && st.started && !st.paused) {
      st.captured = true;
      st.finished = true;
      st.lastCaughtPos = this.pos.clone();
      audio.playScare();
      st.camImpact = 1.0;
      endGame(false);
    }
  }
};

// === 12. DIRETOR DE TENSÃO E INTERAÇÕES ===
const getNearestInteract = () => {
  const p = G.player.pos;
  const near = (x, z, r) => Math.hypot(p.x - x, p.z - z) < r;

  if (st.stage === 0 && near(8.6, -11.0, 3.3)) return { id: 'car', label: '[E] Desligar alarme' };
  if (st.stage === 1 && G.props.badgeMesh?.visible && near(7.9, -9.55, 2.2)) return { id: 'badge', label: '[E] Pegar crachá' };
  if (st.stage >= 2 && near(16.02, -3.15, 2.2)) return { id: 'log', label: '[E] Ler caderno da guarita' };
  if (st.stage === 3 && !st.powerRestored && near(-12.15, -12.2, 2.4)) return { id: 'breaker', label: '[E] Puxar disjuntor Fase B' };
  if (st.stage === 4 && near(14.8, -1.6, 2.3)) return { id: 'panel', label: '[E] Liberar saída de emergência' };
  if (st.stage === 5 && near(2.1, 15.2, 2.4)) return { id: 'exit', label: '[E] Sair do Subsolo G3' };
  return null;
};

const doInteract = (id) => {
  audio.ensure();
  if (id === 'car') {
    st.alarmActive = false;
    G.lights.hazard.active = false;
    audio.playClick(0.9, 0.25);
    showMsg('Alarme desligado. Você nota algo caído ao lado da porta.');
    story.updateStage(1);
    G.hooks.onAlarmStop?.();
  } else if (id === 'badge') {
    st.hasBadge = true;
    if (G.props.badgeMesh) G.props.badgeMesh.visible = false;
    audio.playClick(1.2, 0.22);
    showMsg('Crachá de "VALDIR S. — Vigia Noturno". Melhor ir à Guarita.');
    story.updateStage(2);
  } else if (id === 'log') {
    st.readLog = true;
    audio.playClick(0.8, 0.16);
    if (ui.logModal) { ui.logModal.style.display = 'flex'; st.readingLog = true; }
    if (st.stage === 2) {
      drawPanel('fault');
      showMsg('A saída está sem energia na Fase B. Vá até a Casa de Bombas.');
      story.updateStage(3);
      entity.spawnAt(-4.2, -1.0, 'patrol');
      entity.target.set(0.2, 0, -8.8);
    }
  } else if (id === 'breaker') {
    st.powerRestored = true;
    if (G.props.breakerLever) G.props.breakerLever.rotation.z = -0.55;
    audio.playBreaker();
    drawPanel('ok');
    showMsg('Energia restabelecida! Volte à Guarita e libere a saída.');
    story.updateStage(4);
    entity.spawnAt(0.2, -3.2, 'stalk');
    G.hooks.onBreakerPull?.();
  } else if (id === 'panel') {
    audio.playClick(1.35, 0.26);
    if (G.props.exitGlow) G.props.exitGlow.visible = true;
    if (G.props.exitLedMat) {
      G.props.exitLedMat.color.setHex(0x22e876);
      G.props.exitLedMat.emissive.setHex(0x22e876);
    }
    G.lights.escapeLight.intensity = 4.2;
    showMsg('SAÍDA LIBERADA! Corra para o Hall do Elevador!');
    story.updateStage(5);
    entity.spawnAt(4.6, 4.2, 'chase');
  } else if (id === 'exit') {
    st.escaped = true;
    st.finished = true;
    audio.playVictory();
    endGame(true);
    G.hooks.onVictory?.();
  }
};

// === 13. COLISÃO E CONTROLES ===
const resolveCollide = (nx, nz) => {
  const r = G.player.radius;
  let x = Math.max(-15.3, Math.min(17.4, nx));
  let z = Math.max(-15.2, Math.min(15.2, nz));
  for (const c of G.colliders) {
    const cx = Math.max(c.minX, Math.min(x, c.maxX));
    const cz = Math.max(c.minZ, Math.min(z, c.maxZ));
    const dx = x - cx, dz = z - cz;
    const d2 = dx * dx + dz * dz;
    if (d2 < r * r) {
      const d = Math.sqrt(d2) || 0.001;
      const push = r - d;
      x += (dx / d) * push;
      z += (dz / d) * push;
    }
  }
  return [x, z];
};

const keys = {};
const toggleFlash = () => {
  st.flashOn = !st.flashOn;
  audio.playClick(st.flashOn ? 1.15 : 0.78, 0.16);
  G.hooks.onFlashToggle?.(st.flashOn);
};
const toggleCrouch = () => {
  st.crouching = !st.crouching;
  G.hooks.onCrouchToggle?.(st.crouching);
};
const togglePause = (force) => {
  if (!st.started || st.finished) return;
  st.paused = typeof force === 'boolean' ? force : !st.paused;
  if (ui.pause) ui.pause.style.display = st.paused ? 'flex' : 'none';
  if (st.paused && document.pointerLockElement) document.exitPointerLock();
};

addEventListener('keydown', (e) => {
  const k = e.code;
  keys[k] = true;
  if (!st.started || st.finished) return;
  if (k === 'Escape') {
    if (st.readingLog && ui.logModal) { ui.logModal.style.display = 'none'; st.readingLog = false; return; }
    togglePause();
  }
  if (st.paused) return;
  if (k === 'KeyF') toggleFlash();
  if (k === 'KeyC' || k === 'ControlLeft') toggleCrouch();
  if (k === 'KeyE' || k === 'Space') {
    const it = getNearestInteract();
    if (it) doInteract(it.id);
  }
});
addEventListener('keyup', (e) => { keys[e.code] = false; });

document.addEventListener('mousemove', (e) => {
  if (!st.started || st.paused || st.finished || st.readingLog) return;
  if (document.pointerLockElement !== R.domElement) return;
  G.player.yaw -= e.movementX * 0.0022;
  G.player.pitch = Math.max(-1.15, Math.min(1.15, G.player.pitch - e.movementY * 0.0022));
});
R.domElement.addEventListener('click', () => {
  if (st.started && !st.paused && !st.finished && !st.readingLog && R.domElement.requestPointerLock) {
    try { R.domElement.requestPointerLock(); } catch {}
  }
});

// Touch / mobile controls
let moveJoy = { x: 0, y: 0 }, touchLookId = null, lastLookX = 0, lastLookY = 0;
const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
if (isTouch && ui.touch) ui.touch.style.display = 'block';

const joyZone = $('joyZone'), joyKnob = $('joyKnob');
if (joyZone && joyKnob) {
  let jId = null, jOx = 0, jOy = 0;
  joyZone.addEventListener('touchstart', (e) => {
    const t = e.changedTouches[0]; jId = t.identifier;
    const rc = joyZone.getBoundingClientRect(); jOx = rc.left + rc.width / 2; jOy = rc.top + rc.height / 2;
  }, { passive: true });
  joyZone.addEventListener('touchmove', (e) => {
    for (const t of e.changedTouches) if (t.identifier === jId) {
      const dx = t.clientX - jOx, dy = t.clientY - jOy;
      const d = Math.hypot(dx, dy), max = 38;
      const k = d > max ? max / d : 1;
      moveJoy.x = (dx * k) / max; moveJoy.y = (dy * k) / max;
      joyKnob.style.transform = `translate(${dx * k}px, ${dy * k}px)`;
    }
  }, { passive: true });
  const endJoy = () => { jId = null; moveJoy.x = moveJoy.y = 0; joyKnob.style.transform = 'translate(0,0)'; };
  joyZone.addEventListener('touchend', endJoy); joyZone.addEventListener('touchcancel', endJoy);
}
R.domElement.addEventListener('touchstart', (e) => {
  if (!st.started || st.paused || st.finished) return;
  for (const t of e.changedTouches) {
    if (t.clientX > innerWidth * 0.38 && touchLookId === null) {
      touchLookId = t.identifier; lastLookX = t.clientX; lastLookY = t.clientY;
    }
  }
}, { passive: true });
R.domElement.addEventListener('touchmove', (e) => {
  if (touchLookId === null) return;
  for (const t of e.changedTouches) if (t.identifier === touchLookId) {
    G.player.yaw -= (t.clientX - lastLookX) * 0.0045;
    G.player.pitch = Math.max(-1.15, Math.min(1.15, G.player.pitch - (t.clientY - lastLookY) * 0.004));
    lastLookX = t.clientX; lastLookY = t.clientY;
  }
}, { passive: true });
const endLook = () => { touchLookId = null; };
R.domElement.addEventListener('touchend', endLook); R.domElement.addEventListener('touchcancel', endLook);

ui.btnFlash?.addEventListener('click', toggleFlash);
ui.btnCrouch?.addEventListener('click', toggleCrouch);
ui.btnUse?.addEventListener('click', () => { const it = getNearestInteract(); if (it) doInteract(it.id); });
ui.btnPause?.addEventListener('click', () => togglePause());

// === 14. START, PAUSE, RESTART E END ===
const endGame = (victory) => {
  if (document.pointerLockElement) document.exitPointerLock();
  if (ui.endScreen) ui.endScreen.style.display = 'flex';
  if (ui.endTitle) ui.endTitle.textContent = victory ? 'VOCÊ ESCAPOU DO G3' : 'CAPTURADO NO SUBSOLO';
  if (ui.endDesc) ui.endDesc.textContent = victory
    ? 'A porta corta-fogo se fecha atrás de você. O som do alarme fica para trás.'
    : 'A lanterna cai no concreto molhado. Algo arrasta seu crachá para o escuro.';
};

const resetGame = G.resetGame = () => {
  clearTimers();
  st.paused = false; st.crouching = false; st.flashOn = true; st.flashMult = 1;
  st.camRoll = 0; st.camImpact = 0; st.tension = 0; st.headbobPhase = 0;
  st.hasBadge = false; st.readLog = false; st.alarmActive = true; st.powerRestored = false;
  st.readingLog = false; st.finished = false; st.captured = false; st.escaped = false;
  G.player.pos.set(0, 0, 13.0); G.player.yaw = 0; G.player.pitch = 0;
  G.player.velX = 0; G.player.velZ = 0; G.player.curHeight = G.player.height;
  G.lights.hazard.active = true; G.lights.escapeLight.intensity = 0;
  if (G.props.badgeMesh) G.props.badgeMesh.visible = true;
  if (G.props.exitGlow) G.props.exitGlow.visible = false;
  if (G.props.breakerLever) G.props.breakerLever.rotation.z = 0.65;
  if (G.props.exitLedMat) {
    G.props.exitLedMat.color.setHex(0xcc1812);
    G.props.exitLedMat.emissive.setHex(0xff2218);
  }
  drawPanel('locked');
  entity.hide();
  if (ui.pause) ui.pause.style.display = 'none';
  if (ui.logModal) ui.logModal.style.display = 'none';
  if (ui.endScreen) ui.endScreen.style.display = 'none';
  story.updateStage(0);
  shadowState.dirtyFrames = 2;
};

ui.btnStart?.addEventListener('click', () => {
  audio.ensure();
  st.started = true;
  if (ui.title) ui.title.style.display = 'none';
  if (ui.hud) ui.hud.style.display = 'block';
  resetGame();
  if (R.domElement.requestPointerLock && !isTouch) {
    try { R.domElement.requestPointerLock(); } catch {}
  }
  showMsg('O alarme do seu carro disparou lá no fundo. Desligue-o na Vaga B3.');
  G.hooks.onStart?.();
});
ui.btnResume?.addEventListener('click', () => togglePause(false));
ui.btnMute?.addEventListener('click', () => {
  audio.setMuted(!audio.muted);
  if (ui.btnMute) ui.btnMute.textContent = audio.muted ? 'Ativar áudio' : 'Silenciar áudio';
});
ui.btnRestart?.addEventListener('click', () => resetGame());
ui.btnPlayAgain?.addEventListener('click', () => resetGame());
ui.btnCloseLog?.addEventListener('click', () => {
  if (ui.logModal) ui.logModal.style.display = 'none';
  st.readingLog = false;
});

// === 15. LOOP PRINCIPAL ===
let lastTime = performance.now(), cctvTimer = 0, stepAccum = 0;

const animate = (t) => {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, (t - lastTime) * 0.001);
  lastTime = t;
  const now = t * 0.001;

  floorUniforms.uTime.value = now;

  if (st.started && !st.paused && !st.finished && !st.readingLog) {
    const fwdX = -Math.sin(G.player.yaw), fwdZ = -Math.cos(G.player.yaw);
    const rightX = Math.cos(G.player.yaw), rightZ = -Math.sin(G.player.yaw);
    let inX = moveJoy.x, inZ = -moveJoy.y;
    if (keys['KeyW'] || keys['ArrowUp']) inZ += 1;
    if (keys['KeyS'] || keys['ArrowDown']) inZ -= 1;
    if (keys['KeyD'] || keys['ArrowRight']) inX += 1;
    if (keys['KeyA'] || keys['ArrowLeft']) inX -= 1;
    const len = Math.hypot(inX, inZ);
    if (len > 1) { inX /= len; inZ /= len; }
    const sprint = (keys['ShiftLeft'] || keys['ShiftRight']) && !st.crouching;
    const spd = st.crouching ? 1.85 : (sprint ? 4.35 : 3.05);
    const tx = (fwdX * inZ + rightX * inX) * spd;
    const tz = (fwdZ * inZ + rightZ * inX) * spd;
    G.player.velX += (tx - G.player.velX) * Math.min(1, dt * 10);
    G.player.velZ += (tz - G.player.velZ) * Math.min(1, dt * 10);
    const [nx, nz] = resolveCollide(G.player.pos.x + G.player.velX * dt, G.player.pos.z + G.player.velZ * dt);
    G.player.pos.x = nx; G.player.pos.z = nz;
    st.moveSpeed = Math.hypot(G.player.velX, G.player.velZ);
    st.isMoving = st.moveSpeed > 0.25;

    const targetH = st.crouching ? G.player.crouchHeight : G.player.height;
    G.player.curHeight += (targetH - G.player.curHeight) * Math.min(1, dt * 9);

    if (st.isMoving) {
      st.headbobPhase += dt * (sprint ? 11 : (st.crouching ? 5.5 : 8));
      stepAccum += dt * st.moveSpeed;
      if (stepAccum > (st.crouching ? 1.3 : 1.65)) {
        stepAccum = 0;
        const wet = isWetSpot(G.player.pos.x, G.player.pos.z);
        audio.playFootstep(wet, st.crouching);
        G.hooks.onFootstep?.(wet);
      }
    }

    entity.update(dt, now);
    const eDist = entGrp.visible ? Math.hypot(entity.pos.x - G.player.pos.x, entity.pos.z - G.player.pos.z) : 99;
    const targetTen = entGrp.visible ? Math.max(0, Math.min(1, 1 - (eDist - 2.2) / 14)) : 0;
    st.tension += (targetTen - st.tension) * Math.min(1, dt * 2.5);

    const it = getNearestInteract();
    setPrompt(it ? it.label : '');
    if (ui.btnUse) ui.btnUse.style.opacity = it ? '1' : '0.45';

    audio.updateListener(G.player.pos, G.player.yaw, G.player.pitch);
    audio.update(dt);
    G.hooks.onUpdate?.(dt);
  }

  // Câmera e Lanterna
  const bob = st.isMoving ? Math.sin(st.headbobPhase) * 0.045 : Math.sin(now * 1.4) * 0.008;
  CAM.position.set(G.player.pos.x, G.player.curHeight + bob, G.player.pos.z);
  st.camImpact = Math.max(0, st.camImpact - dt * 2.5);
  CAM.rotation.set(G.player.pitch, G.player.yaw, st.camRoll + (Math.random() - 0.5) * st.camImpact * 0.14);

  const fl = G.player.flashLight, ft = G.player.flashTarget, ff = G.player.flashFill;
  const fdx = -Math.sin(G.player.yaw) * Math.cos(G.player.pitch);
  const fdy = Math.sin(G.player.pitch);
  const fdz = -Math.cos(G.player.yaw) * Math.cos(G.player.pitch);
  fl.position.copy(CAM.position);
  ft.position.set(CAM.position.x + fdx * 6, CAM.position.y + fdy * 6, CAM.position.z + fdz * 6);
  fl.intensity = st.flashOn ? 12.2 * st.flashMult : 0;
  ff.position.set(CAM.position.x + fdx * 0.8, CAM.position.y - 0.1, CAM.position.z + fdz * 0.8);
  ff.intensity = st.flashOn ? 0.42 * st.flashMult : 0;

  // Luzes dinâmicas (flicker e pisca-alerta)
  const fk = G.lights.flicker;
  fk.timer -= dt;
  if (fk.timer <= 0) {
    const on = Math.random() > 0.22;
    fk.light.intensity = on ? fk.base * (0.75 + Math.random() * 0.35) : 0.25;
    if (fk.mat) fk.mat.emissiveIntensity = on ? 2.0 : 0.15;
    fk.timer = 0.08 + Math.random() * 0.48;
  }
  const hz = G.lights.hazard;
  if (hz.active) {
    hz.timer += dt;
    const on = Math.sin(hz.timer * 8.4) > 0.1;
    hz.light.intensity = on ? 4.2 : 0;
    hz.mats.forEach((m) => (m.emissiveIntensity = on ? 2.2 : 0));
    hz.halos.forEach((h) => (h.material.opacity = on ? 0.38 : 0));
  } else {
    hz.light.intensity = 0;
    hz.mats.forEach((m) => (m.emissiveIntensity = 0));
    hz.halos.forEach((h) => (h.material.opacity = 0));
  }

  // Poeira
  const dp = dustGeo.attributes.position.array;
  for (let i = 0; i < dustCount; i++) {
    dp[i * 3 + 1] += Math.sin(now * 0.6 + i) * 0.0012;
  }
  dustGeo.attributes.position.needsUpdate = true;

  // Renderização da CFTV a ~4 fps
  cctvTimer += dt;
  if (cctvTimer > 0.25) {
    cctvTimer = 0;
    drawCctvHud(now, st.cctvGlitch);
    const prevTarget = R.getRenderTarget();
    G.lights.cctvIR.intensity = 2.6;
    R.setRenderTarget(cctvRT);
    R.render(S, cctvCamera);
    R.setRenderTarget(prevTarget);
    G.lights.cctvIR.intensity = 0;
  }

  // Sombras sob demanda
  if (shadowState.dirtyFrames > 0 || st.flashOn || entGrp.visible) {
    R.shadowMap.needsUpdate = true;
    if (shadowState.dirtyFrames > 0) shadowState.dirtyFrames--;
  }

  composer.render();
};

animate(performance.now());

