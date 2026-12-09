'use strict';
// 進行役：時間・合奏・入力・描画
const G = {
  t: 0, animals: [], by: {},
  phase: 'build',            // build → inhale → tutti → party
  joinIdx: 0, lastJoinT: 0, tootsSinceJoin: 0,
  bandOn: false, lockInput: false,
  inhaleT: -1, inhaleBar: -99, tuttiT: -1, nightT: -1, night: 0,
  phraseBar0: 0, partyBar0: 0, pigMel: false,
  resting: false, wantResume: false, nextAmbFW: 0,
  lastInput: 0, anyInput: false, lastTooter: null, lastTootT: -9, hintTarget: null, lastFwToot: -9,
  onPlayerToot(a, f, t) {
    G.tootsSinceJoin++;
    G.lastInput = t;
    if (G.night >= 1 && f > 0.5 && t - G.lastFwToot > 0.8 && t > G.tuttiT + 3) {
      G.lastFwToot = t;
      const L = Scene.L;
      FX.launch(clamp(a.screenX() + (Math.random() - 0.5) * 300 * L.u, L.W * 0.08, L.W * 0.92),
        lerp(L.H * 0.1, Math.min(L.shellTop - 60 * L.u, L.H * 0.36), Math.random()), t + 0.1, { size: 0.6 + f * 0.6 });
    }
  }
};
const JOIN = ['elephant', 'rabbit', 'hippo', 'chick'];

// 4小節（C・Am・F・G）のくり返し。[8分の位置, 音, 長さ(8分いくつ)]
const PAT = {
  elephant: [
    [[0, 48, 1.7], [3, 48, 0.8], [4, 43, 1.7], [6, 48, 0.8]],
    [[0, 45, 1.7], [3, 45, 0.8], [4, 40, 1.7], [6, 45, 0.8]],
    [[0, 41, 1.7], [3, 41, 0.8], [4, 48, 1.7], [6, 41, 0.8]],
    [[0, 43, 1.7], [3, 43, 0.8], [4, 50, 1.7], [6, 47, 0.8]]
  ],
  rabbit: [
    [[2, 76, 0.5], [6, 79, 0.5]],
    [[2, 76, 0.5], [6, 81, 0.5]],
    [[2, 77, 0.5], [6, 81, 0.5]],
    [[2, 74, 0.5], [6, 79, 0.5], [7, 83, 0.4]]
  ],
  hippo: [
    [[0, 52, 3.6], [4, 55, 3.6]],
    [[0, 52, 3.6], [4, 57, 3.6]],
    [[0, 53, 3.6], [4, 57, 3.6]],
    [[0, 50, 3.6], [4, 55, 1.8], [6, 59, 1.8]]
  ],
  chick: [
    [[3, 84, 0.4], [5, 88, 0.4], [7, 91, 0.4]],
    [[3, 84, 0.4], [5, 88, 0.4], [7, 93, 0.4]],
    [[3, 84, 0.4], [5, 89, 0.4], [7, 93, 0.4]],
    [[3, 86, 0.4], [5, 83, 0.4], [6, 86, 0.4], [7, 91, 0.4]]
  ],
  pig: [
    [[0, 60, 1], [1, 64, 1], [2, 67, 2], [4, 64, 1], [5, 67, 1], [6, 69, 2]],
    [[0, 67, 1], [1, 64, 1], [2, 60, 2], [4, 62, 1], [5, 64, 1], [6, 57, 2]],
    [[0, 60, 1], [1, 62, 1], [2, 64, 1], [3, 67, 1], [4, 69, 2], [6, 67, 2]],
    [[0, 67, 1], [1, 64, 1], [2, 62, 1], [3, 60, 1], [4, 62, 3.5]]
  ]
};
const BANDVOL = { elephant: 0.5, rabbit: 0.3, hippo: 0.3, chick: 0.2, pig: 0.38 };

const cv = document.getElementById('c');
const g = cv.getContext('2d', { alpha: false });

for (const id of ['pig', 'elephant', 'hippo', 'rabbit', 'chick']) {
  const a = new Animal(id);
  G.animals.push(a); G.by[id] = a;
}

// ---------- 画面サイズ ----------
function resize() {
  const W = Math.max(320, window.innerWidth), H = Math.max(240, window.innerHeight);
  const dpr = window.devicePixelRatio || 1;
  let rs = Math.min(dpr, 2);
  const maxPx = 4.2e6;
  if (W * H * rs * rs > maxPx) rs = Math.sqrt(maxPx / (W * H));
  cv.width = Math.round(W * rs); cv.height = Math.round(H * rs);
  Scene.layout(W, H, rs);
  Scene.render();
  FX.layout();
}
let resizeTimer = 0;
function onResize() { clearTimeout(resizeTimer); resizeTimer = setTimeout(resize, 120); }
window.addEventListener('resize', onResize);
window.addEventListener('orientationchange', onResize);

// ---------- 入力 ----------
const ptrs = new Map();
function local(e) { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
function pick(x, y, strict) {
  const L = Scene.L;
  let best = null, bd = 1e9;
  for (const a of G.animals) {
    if (!a.onStage) continue;
    const sc = a.scaleNow() * L.u;
    const ax = a.screenX(), ay = a.footY() - 85 * sc;
    const d = Math.hypot(x - ax, (y - ay) * 0.6) / (0.75 + a.sp.scale * 0.25);
    if (strict && Math.hypot(x - ax, y - ay) > 95 * sc) continue;
    if (d < bd) { bd = d; best = a; }
  }
  return best;
}
cv.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  Snd.unlock();
  const [x, y] = local(e);
  G.lastInput = G.t; G.anyInput = true;
  if (G.resting) G.wantResume = true;
  if (G.nightT > 0 && G.t > G.nightT + 2 && y < Scene.L.shellTop - 10 * Scene.L.u) { FX.tapFirework(x, y, G.t); return; }
  if (G.lockInput) return;
  const a = pick(x, y, false);
  if (!a) return;
  ptrs.set(e.pointerId, { a, x, y });
  a.press(G.t);
  try { cv.setPointerCapture(e.pointerId); } catch (err) { /* なくても動く */ }
}, { passive: false });
cv.addEventListener('pointermove', (e) => {
  const p = ptrs.get(e.pointerId);
  if (!p) return;
  const [x, y] = local(e);
  if (Math.hypot(x - p.x, y - p.y) < 24) return;
  const b = pick(x, y, true);
  if (b && b !== p.a) {
    // なぞると隣の動物へ（ぷっぷっぷっと続けて鳴る）
    p.a.unpress(G.t);
    p.a = b; p.x = x; p.y = y;
    b.press(G.t);
    G.lastInput = G.t;
  }
});
function endPtr(e) {
  Snd.unlock();
  const p = ptrs.get(e.pointerId);
  if (!p) return;
  ptrs.delete(e.pointerId);
  p.a.unpress(G.t);
}
cv.addEventListener('pointerup', endPtr);
cv.addEventListener('pointercancel', endPtr);
cv.addEventListener('lostpointercapture', endPtr);
for (const ev of ['touchstart', 'touchend', 'mousedown', 'click', 'keydown']) {
  document.addEventListener(ev, (e) => {
    Snd.unlock();
    if (ev === 'touchstart' && e.cancelable) e.preventDefault();
  }, { passive: false });
}
document.addEventListener('touchmove', (e) => { if (e.cancelable) e.preventDefault(); }, { passive: false });
document.addEventListener('gesturestart', (e) => e.preventDefault());
document.addEventListener('contextmenu', (e) => e.preventDefault());
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { Snd.suspend(); for (const [, p] of ptrs) p.a.unpress(G.t); ptrs.clear(); }
});

// ---------- 合奏の時刻表 ----------
let nextStep = 0;
function schedule(t) {
  const horizon = t + 0.16;
  while (nextStep * STEP < horizon) {
    const st = nextStep * STEP;
    if (st >= t - 0.12) processStep(nextStep, st);
    nextStep++;
  }
}
function processStep(step, st) {
  const bar = Math.floor(step / 8), s = step % 8;
  if (s === 0) onBar(bar, st);
  if (G.phase === 'inhale' || G.phase === 'tutti' || G.resting) return;
  const pb = (((bar - G.phraseBar0) % 4) + 4) % 4;
  for (const a of G.animals) {
    if (!a.band || a.bandT > st + 1e-6) continue;
    for (const n of PAT[a.id][pb]) if (n[0] === s) a.scheduleAuto(st, n[1], n[2], BANDVOL[a.id]);
  }
  if (G.pigMel) {
    const pig = G.by.pig;
    for (const n of PAT.pig[pb]) if (n[0] === s) pig.scheduleAuto(st, n[1], n[2], BANDVOL.pig);
  }
}
function onBar(bar, st) {
  for (const a of G.animals) if (a.mode === 'ready') { a.mode = 'stage'; a.band = true; a.bandT = st; }
  if (G.phase === 'build' && G.joinIdx >= JOIN.length) {
    const last = G.by[JOIN[JOIN.length - 1]];
    const played = st - last.bandT;
    if (last.band && (played >= BAR * 2 - 0.01 || (played >= BAR - 0.01 && G.tootsSinceJoin >= 3))) {
      G.phase = 'inhale'; G.inhaleT = st; G.inhaleBar = bar;
      for (const a of G.animals) { a.cancelAuto(); }
      Snd.inhale(st, BAR);
      return;
    }
  }
  if (G.phase === 'inhale' && bar >= G.inhaleBar + 1) {
    G.phase = 'tutti'; G.tuttiT = st; G.nightT = st;
    const big = { elephant: 36, hippo: 43, pig: 48, rabbit: 67, chick: 76 };
    for (const a of G.animals) {
      if (!a.onStage) continue;
      a.fill = 0; if (a.pending && a.pending.handle) a.pending.handle.cancel(); a.pending = null;
      a.cancelAuto();
      a.scheduleAuto(st, big[a.id], BAR * 0.88 / STEP, 0.55, true);
    }
    Snd.lightsOn(st);
    FX.volley(st + 0.05, 3); FX.volley(st + 1.45, 2); FX.volley(st + 2.9, 3);
    Snd.applause(st + 2.0, 0.55);
    return;
  }
  if (G.phase === 'tutti' && bar >= G.inhaleBar + 2) {
    G.phase = 'party'; G.phraseBar0 = bar; G.partyBar0 = bar; G.pigMel = true;
    G.lastInput = Math.max(G.lastInput, st);
  }
  if (G.phase === 'party') {
    const pbars = bar - G.partyBar0;
    if (pbars >= 8) G.pigMel = false;
    if (G.resting && G.wantResume) { G.resting = false; G.wantResume = false; G.phraseBar0 = bar; }
    else if (!G.resting && G.t - G.lastInput > 45 && (((bar - G.phraseBar0) % 4) + 4) % 4 === 0) {
      G.resting = true; G.pigMel = false; G.nextAmbFW = st + 3;
    }
    if (!G.resting && pbars > 0) {
      if (pbars < 8 ? pbars % 2 === 0 : pbars % 4 === 0) FX.volley(st, pbars < 8 ? 2 : 1);
    }
  }
}

// ---------- 進行 ----------
function direct(t) {
  if (G.phase === 'build' && G.joinIdx < JOIN.length) {
    const busy = G.animals.some((a) => a.mode === 'walk');
    const waited = t - G.lastJoinT, lim = G.joinIdx === 0 ? 7 : 9;
    if (!busy && ((G.tootsSinceJoin >= 3 && waited >= 5) || waited >= lim)) {
      G.by[JOIN[G.joinIdx]].enter(t);
      G.joinIdx++; G.lastJoinT = t; G.tootsSinceJoin = 0;
    }
  }
  G.lockInput = (G.phase === 'inhale' && t >= G.inhaleT - 0.2) || (G.phase === 'tutti' && t < G.tuttiT + 1.2);
  G.bandOn = !G.resting && (G.phase === 'build' || G.phase === 'party') && G.animals.some((a) => a.band && a.bandT <= t);
  G.night = G.nightT > 0 ? smooth((t - G.nightT) / 0.55) : 0;
  if (G.phase === 'party' && G.resting && t > G.nextAmbFW) { FX.volley(t, Math.random() < 0.3 ? 2 : 1); G.nextAmbFW = t + 5 + Math.random() * 4; }
}

// ---------- 描画 ----------
function drawShadowAndPool(a) {
  const L = Scene.L, sc = a.scaleNow() * L.u;
  const x = a.screenX(), fy = a.footY();
  const w = a.bodyRx() * 2.5 * sc * (1 - Math.min(a.hop / 260, 0.45));
  g.globalAlpha = 0.9 * (1 - Math.min(a.hop / 300, 0.5));
  g.drawImage(Scene.spr.shadow, x - w / 2, fy - 9 * sc, w, 22 * sc);
  g.globalAlpha = 1;
  if (G.night > 0 && a.onStage) {
    g.globalCompositeOperation = 'lighter';
    g.globalAlpha = 0.5 * G.night;
    g.drawImage(Scene.spr.pool, x - 170 * sc, fy - 36 * sc, 340 * sc, 72 * sc);
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
  }
}

function drawHand(t) {
  if (G.lockInput) return;
  let target = null, since;
  if (!G.anyInput) { since = t - 1.0; target = G.by.pig; }
  else { since = t - G.lastInput - 9; target = (G.hintTarget && G.hintTarget.onStage) ? G.hintTarget : G.by.pig; }
  if (since <= 0 || !target || !target.onStage) return;
  if (G.animals.some((a) => a.holds > 0)) return;
  const L = Scene.L, u = L.u, sc = target.scaleNow() * u;
  const fade = clamp(since * 2, 0, 1);
  const cyc = (t * 0.62) % 1;
  let off;
  if (cyc < 0.3) off = 1 - smooth(cyc / 0.3);
  else if (cyc < 0.62) off = 0;
  else if (cyc < 0.85) off = smooth((cyc - 0.62) / 0.23);
  else off = 1;
  const tx = target.screenX() + 14 * sc, ty = target.footY() - 46 * sc;
  const hx = tx + off * 22 * u, hy = ty + off * 70 * u;
  if (cyc >= 0.3 && cyc < 0.75) {
    const k = (cyc - 0.3) / 0.45;
    g.strokeStyle = 'rgba(255,255,255,' + (0.8 * (1 - k) * fade).toFixed(3) + ')';
    g.lineWidth = 4 * u;
    g.beginPath(); g.arc(tx, ty, (14 + 46 * k) * u, 0, TAU); g.stroke();
  }
  g.save();
  g.globalAlpha = 0.95 * fade;
  g.translate(hx, hy);
  const press = cyc >= 0.3 && cyc < 0.62 ? 0.94 : 1;
  g.rotate(Math.PI - 0.32);
  g.scale(u * 0.95, u * 0.95 * press);
  const sk = g.createLinearGradient(-30, -120, 30, 0);
  sk.addColorStop(0, '#ffe6d2'); sk.addColorStop(1, '#f1b892');
  g.fillStyle = sk; g.strokeStyle = '#c8896a'; g.lineWidth = 2.2; g.lineJoin = 'round';
  // 手のひら
  g.beginPath();
  g.moveTo(-26, -58); g.lineTo(-28, -104); g.quadraticCurveTo(-26, -122, -6, -122);
  g.lineTo(18, -122); g.quadraticCurveTo(34, -120, 34, -100); g.lineTo(32, -62); g.quadraticCurveTo(28, -48, 10, -48); g.lineTo(-12, -48);
  g.quadraticCurveTo(-24, -48, -26, -58); g.closePath(); g.fill(); g.stroke();
  // 曲げた指
  for (const k of [0, 1, 2]) {
    g.beginPath(); g.ellipse(4 + k * 10, -52, 7, 9, 0, 0, TAU); g.fill(); g.stroke();
  }
  // 親指
  g.beginPath(); g.ellipse(-28, -74, 9, 19, 0.55, 0, TAU); g.fill(); g.stroke();
  // 人さし指
  g.beginPath();
  g.moveTo(-14, -60); g.lineTo(-14, -8); g.quadraticCurveTo(-14, 4, -5, 4); g.quadraticCurveTo(4, 4, 4, -8); g.lineTo(4, -60);
  g.closePath(); g.fill(); g.stroke();
  g.fillStyle = 'rgba(255,215,215,0.85)';
  g.beginPath(); g.ellipse(-5, -6, 5, 6, 0, 0, TAU); g.fill();
  g.restore();
  g.globalAlpha = 1;
}

function render(t) {
  const L = Scene.L;
  g.setTransform(L.rs, 0, 0, L.rs, 0, 0);
  g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
  Scene.drawSky(g, G.night);
  FX.drawSky(g, t, G.night);
  Scene.drawFG(g, G.night);
  Scene.drawDoors(g, G.night);
  const list = G.animals.filter((a) => a.mode !== 'off').sort((a, b) => a.footY() - b.footY());
  Scene.drawBulbs(g, t, G.night, G.nightT);
  Scene.drawBeams(g, t, G.night);
  for (const a of list) if (a.mode !== 'walk' || a.p > 0.15) drawShadowAndPool(a);
  FX.drawPuffs(g);
  for (const a of list) {
    if (a.mode === 'walk' && a.p < 0.18) {
      const d = Scene.doorFor(a.sp.door), r = Scene.doorRect(d);
      if (d.k < 0.05) continue;
      g.save(); g.beginPath(); g.rect(r[0], r[1], r[2], r[3]); g.clip();
      a.draw(g, t);
      g.restore();
    } else a.draw(g, t);
  }
  FX.drawRings(g);
  if (G.nightT > 0 && t >= G.nightT && t < G.nightT + 1.2) {
    g.globalAlpha = 0.42 * Math.exp(-(t - G.nightT) * 4);
    g.fillStyle = '#fff4dc'; g.fillRect(0, 0, L.W, L.H);
    g.globalAlpha = 1;
  }
  drawHand(t);
}

// ---------- ループ ----------
let lastTs = null;
const SPEED = (() => { const m = /[?&]speed=([0-9.]+)/.exec(location.search); return m ? clamp(parseFloat(m[1]) || 1, 0.25, 8) : 1; })();
function frame(ts) {
  requestAnimationFrame(frame);
  if (lastTs === null) lastTs = ts;
  const dt = Math.min(0.1, Math.max(0, (ts - lastTs) / 1000)) * SPEED;
  lastTs = ts;
  G.t += dt;
  const t = G.t;
  Snd.sync(t);
  schedule(t);
  direct(t);
  // 物理は細かく刻んで安定させる（重いフレームでも体が伸びきらないように）
  const sub = Math.max(1, Math.ceil(dt / 0.02));
  for (let i = 1; i <= sub; i++) { const ti = t - dt + dt * i / sub; for (const a of G.animals) a.update(ti, dt / sub); }
  Scene.update(t, dt);
  FX.update(t, dt);
  render(t);
}

resize();
FX.init();
requestAnimationFrame(frame);
