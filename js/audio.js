import { G, st } from './core.js';

// === 8. MOTOR DE ÁUDIO PROCEDURAL 3D ===
export const createAudio = () => {
  let ctx = null, master = null, reverb = null, noiseBuf = null;
  let started = false, muted = false;
  let droneOsc = null, droneGain = null, humGain = null, alarmTimer = 0, dripTimer = 0, creakTimer = 4, hbTimer = 0;
  let stepToggle = false, carNode = null;

  const ensure = () => {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume().catch(() => {}); return true; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = muted ? 0 : 0.78;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16; comp.knee.value = 18; comp.ratio.value = 4;
    master.connect(comp); comp.connect(ctx.destination);

    // Ruído branco reutilizável
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const nd = noiseBuf.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;

    // Impulse response de garagem subterrânea (convolução leve)
    const irLen = Math.floor(ctx.sampleRate * 1.4);
    const ir = ctx.createBuffer(2, irLen, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      for (let i = 0; i < irLen; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / irLen, 2.4) * 0.45;
    }
    reverb = ctx.createConvolver(); reverb.buffer = ir;
    const revGain = ctx.createGain(); revGain.gain.value = 0.28;
    reverb.connect(revGain); revGain.connect(master);

    // Drone sub-grave do subsolo
    droneOsc = ctx.createOscillator(); droneOsc.type = 'sawtooth'; droneOsc.frequency.value = 41;
    const droneLp = ctx.createBiquadFilter(); droneLp.type = 'lowpass'; droneLp.frequency.value = 110;
    droneGain = ctx.createGain(); droneGain.gain.value = 0.08;
    droneOsc.connect(droneLp); droneLp.connect(droneGain); droneGain.connect(master);
    droneOsc.start();

    // Zumbido elétrico das fluorescentes
    const hum = ctx.createOscillator(); hum.type = 'triangle'; hum.frequency.value = 120;
    humGain = ctx.createGain(); humGain.gain.value = 0.018;
    hum.connect(humGain); humGain.connect(master);
    hum.start();

    started = true;
    return true;
  };

  const makePanner = (x, y, z, refDist = 2.5, maxDist = 26) => {
    const p = ctx.createPanner();
    p.panningModel = 'HRTF'; p.distanceModel = 'inverse';
    p.refDistance = refDist; p.maxDistance = maxDist; p.rolloffFactor = 1.35;
    if (p.positionX) { p.positionX.value = x; p.positionY.value = y; p.positionZ.value = z; }
    else p.setPosition(x, y, z);
    return p;
  };

  const updateListener = (pos, yaw, pitch) => {
    if (!ctx || !ctx.listener) return;
    const l = ctx.listener;
    if (l.positionX) {
      l.positionX.value = pos.x; l.positionY.value = pos.y; l.positionZ.value = pos.z;
    } else l.setPosition(pos.x, pos.y, pos.z);
    const fx = -Math.sin(yaw) * Math.cos(pitch), fy = Math.sin(pitch), fz = -Math.cos(yaw) * Math.cos(pitch);
    if (l.forwardX) {
      l.forwardX.value = fx; l.forwardY.value = fy; l.forwardZ.value = fz;
      l.upX.value = 0; l.upY.value = 1; l.upZ.value = 0;
    } else l.setOrientation(fx, fy, fz, 0, 1, 0);
  };

  const playClick = (pitch = 1, vol = 0.16) => {
    if (!started || muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator(); osc.type = 'square';
    osc.frequency.setValueAtTime(980 * pitch, now); osc.frequency.exponentialRampToValueAtTime(180 * pitch, now + 0.04);
    const g = ctx.createGain(); g.gain.setValueAtTime(vol, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    osc.connect(g); g.connect(master); osc.start(now); osc.stop(now + 0.06);
  };

  const playFootstep = (wet = false, crouch = false) => {
    if (!started || muted) return;
    const now = ctx.currentTime;
    stepToggle = !stepToggle;
    const src = ctx.createBufferSource(); src.buffer = noiseBuf;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass';
    bp.frequency.value = (wet ? 1150 : 380) + (stepToggle ? 55 : -35) + (crouch ? -90 : 0);
    bp.Q.value = wet ? 1.2 : 2.1;
    const g = ctx.createGain();
    const vol = (crouch ? 0.06 : 0.14) * (wet ? 1.25 : 1);
    g.gain.setValueAtTime(vol, now); g.gain.exponentialRampToValueAtTime(0.001, now + (wet ? 0.12 : 0.085));
    src.connect(bp); bp.connect(g); g.connect(master); g.connect(reverb);
    src.start(now, Math.random() * 1.4, 0.14);
  };

  const playDrip = () => {
    if (!started || muted) return;
    const now = ctx.currentTime;
    const x = -10 + Math.random() * 20, z = -12 + Math.random() * 22;
    const osc = ctx.createOscillator(); osc.type = 'sine';
    const f = 920 + Math.random() * 480;
    osc.frequency.setValueAtTime(f, now); osc.frequency.exponentialRampToValueAtTime(f * 2.1, now + 0.075);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.06, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    const p = makePanner(x, 0.1, z, 2, 22);
    osc.connect(g); g.connect(p); p.connect(master); p.connect(reverb);
    osc.start(now); osc.stop(now + 0.12);
  };

  const playCarAlarm = (x = 8.6, z = -11.0) => {
    if (!started || muted || !st.alarmActive) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator(); osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(620, now); osc.frequency.linearRampToValueAtTime(510, now + 0.18);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1400;
    const g = ctx.createGain(); g.gain.setValueAtTime(0.001, now); g.gain.linearRampToValueAtTime(0.085, now + 0.02); g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    const p = makePanner(x, 0.9, z, 3.2, 28);
    osc.connect(lp); lp.connect(g); g.connect(p); p.connect(master); p.connect(reverb);
    osc.start(now); osc.stop(now + 0.25);
  };

  const playHeartbeat = (tension) => {
    if (!started || muted || tension < 0.2) return;
    const now = ctx.currentTime;
    const beat = (offset, amp, f) => {
      const o = ctx.createOscillator(); o.type = 'sine';
      o.frequency.setValueAtTime(f, now + offset); o.frequency.exponentialRampToValueAtTime(34, now + offset + 0.14);
      const g = ctx.createGain(); g.gain.setValueAtTime(amp * tension, now + offset); g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.18);
      o.connect(g); g.connect(master); o.start(now + offset); o.stop(now + offset + 0.2);
    };
    beat(0, 0.28, 72); beat(0.22, 0.19, 64);
  };

  const playBreaker = () => {
    if (!started || muted) return;
    const now = ctx.currentTime;
    playClick(0.55, 0.28);
    const src = ctx.createBufferSource(); src.buffer = noiseBuf;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 520;
    const g = ctx.createGain(); g.gain.setValueAtTime(0.28, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
    src.connect(bp); bp.connect(g); g.connect(master); g.connect(reverb);
    src.start(now, 0, 0.7);
  };

  const playScare = () => {
    if (!started || muted) return;
    const now = ctx.currentTime;
    [92, 138, 211].forEach((freq) => {
      const o = ctx.createOscillator(); o.type = 'sawtooth';
      o.frequency.setValueAtTime(freq, now); o.frequency.exponentialRampToValueAtTime(freq * 0.42, now + 0.85);
      const g = ctx.createGain(); g.gain.setValueAtTime(0.18, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.9);
      o.connect(g); g.connect(master); o.start(now); o.stop(now + 0.92);
    });
  };

  const playEntityStep = (x, z) => {
    if (!started || muted) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource(); src.buffer = noiseBuf;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 260;
    const g = ctx.createGain(); g.gain.setValueAtTime(0.32, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    const p = makePanner(x, 0.3, z, 2.2, 24);
    src.connect(lp); lp.connect(g); g.connect(p); p.connect(master); p.connect(reverb);
    src.start(now, Math.random() * 1.2, 0.18);
  };

  const playCreak = () => {
    if (!started || muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator(); osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140, now); osc.frequency.exponentialRampToValueAtTime(72, now + 0.7);
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 340; bp.Q.value = 6;
    const g = ctx.createGain(); g.gain.setValueAtTime(0.001, now); g.gain.linearRampToValueAtTime(0.045, now + 0.15); g.gain.exponentialRampToValueAtTime(0.001, now + 0.8);
    const p = makePanner(-8 + Math.random() * 16, 2.4, -10 + Math.random() * 18, 3, 26);
    osc.connect(bp); bp.connect(g); g.connect(p); p.connect(master); p.connect(reverb);
    osc.start(now); osc.stop(now + 0.82);
  };

  const playVictory = () => {
    if (!started || muted) return;
    const now = ctx.currentTime;
    [220, 277.2, 329.6, 440].forEach((f, i) => {
      const o = ctx.createOscillator(); o.type = 'sine';
      o.frequency.value = f;
      const g = ctx.createGain(); g.gain.setValueAtTime(0.001, now + i * 0.14);
      g.gain.linearRampToValueAtTime(0.11, now + i * 0.14 + 0.06);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.14 + 1.4);
      o.connect(g); g.connect(master); g.connect(reverb);
      o.start(now + i * 0.14); o.stop(now + i * 0.14 + 1.45);
    });
  };

  const update = (dt) => {
    if (!started) return;
    const t = st.tension;
    if (droneGain) droneGain.gain.setTargetAtTime(0.06 + t * 0.16, ctx.currentTime, 0.25);
    if (droneOsc) droneOsc.frequency.setTargetAtTime(41 + t * 14, ctx.currentTime, 0.3);
    if (humGain) humGain.gain.setTargetAtTime(st.powerRestored ? 0.032 : 0.016, ctx.currentTime, 0.2);

    alarmTimer -= dt;
    if (alarmTimer <= 0) {
      if (st.alarmActive && st.started && !st.paused && !st.finished) playCarAlarm();
      alarmTimer = 0.72;
    }
    dripTimer -= dt;
    if (dripTimer <= 0) {
      if (st.started && !st.paused) playDrip();
      dripTimer = 1.8 + Math.random() * 3.4;
    }
    creakTimer -= dt;
    if (creakTimer <= 0) {
      if (st.started && !st.paused) playCreak();
      creakTimer = 9 + Math.random() * 11;
    }
    hbTimer -= dt;
    if (hbTimer <= 0 && t > 0.22 && st.started && !st.paused && !st.finished) {
      playHeartbeat(t);
      hbTimer = Math.max(0.45, 1.15 - t * 0.65);
    }
  };

  const setMuted = (m) => {
    muted = !!m; st.userMuted = muted;
    if (master && ctx) master.gain.setTargetAtTime(muted ? 0 : 0.78, ctx.currentTime, 0.06);
  };

  const api = {
    ensure, updateListener, playClick, playFootstep, playDrip, playCarAlarm,
    playHeartbeat, playBreaker, playScare, playEntityStep, playCreak, playVictory,
    update, setMuted, get muted() { return muted; }
  };
  G.audio = api;
  return api;
};
