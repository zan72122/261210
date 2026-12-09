'use strict';
// 動物たち。おなかの大きさ＝音の高さ（大きいほど低い）。音の大きさは体の揺れ・跳ね・けむりで見える。
const STEP = 0.3;          // 8分音符（テンポ100）
const BAR = STEP * 8;
const PENTA = [0, 2, 4, 7, 9];
const CHARGE_RATE = 0.75;  // 押しっぱなしで約1.3秒で満タン
const TAP_BUMP = 0.1;      // 1回タップでためる量
const RELEASE_WAIT = 0.2;  // 指を離してから出すまで（連打でためられるように）

const SPECIES = {
  pig: {
    scale: 1.16, slot: 0, door: 0, vol: 1.0, range: [48, 72],
    body: { rx: 58, ry: 62 }, head: { rx: 50, ry: 46 }, arm: { len: 34, w: 13 }, foot: { rx: 19, ry: 11 },
    cBody: ['#ffe5ea', '#f5abb9', '#df8c9f', '#bd6b7f'],
    cBelly: ['#fff7f9', '#ffd3dc', '#f6b8c6', '#e6a0b2'],
    cAcc: ['#ffdde4', '#f8b5c3', '#e597a9', '#c97a8d'],
    cFoot: ['#e6a0ad', '#c27585', '#a45d6d', '#8b4b5a'],
    puff: '#fff0f4'
  },
  elephant: {
    scale: 1.42, slot: -438, door: -1, vol: 1.0, range: [36, 57],
    body: { rx: 62, ry: 66 }, head: { rx: 46, ry: 45 }, arm: { len: 38, w: 17 }, foot: { rx: 23, ry: 13 },
    cBody: ['#e2e7ec', '#aab3bd', '#8b949f', '#6a7380'],
    cBelly: ['#f0f3f6', '#c5ccd3', '#acb4bd', '#949ca6'],
    cAcc: ['#f6dde0', '#e3b6bd', '#c9979f', '#ad7f88'],
    cFoot: ['#cbd1d8', '#9aa3ad', '#7f8893', '#646d78'],
    puff: '#eef3ff'
  },
  hippo: {
    scale: 1.26, slot: -208, door: -1, vol: 0.95, range: [43, 62],
    body: { rx: 64, ry: 60 }, head: { rx: 50, ry: 40 }, arm: { len: 31, w: 16 }, foot: { rx: 22, ry: 12 },
    cBody: ['#ddd4df', '#a698aa', '#8a7c8f', '#6b5e71'],
    cBelly: ['#eee5ea', '#c9b7c3', '#b09fac', '#988795'],
    cAcc: ['#f6dade', '#dcadb6', '#c2909b', '#a4737f'],
    cFoot: ['#c2b5c5', '#96889a', '#7c6f80', '#615567'],
    puff: '#f5efff'
  },
  rabbit: {
    scale: 1.06, slot: 218, door: 1, vol: 0.8, range: [67, 86],
    body: { rx: 50, ry: 56 }, head: { rx: 41, ry: 37 }, arm: { len: 29, w: 11 }, foot: { rx: 25, ry: 10 },
    cBody: ['#ffffff', '#f4f0ea', '#ddd5ca', '#bcb2a6'],
    cBelly: ['#ffffff', '#fffaf3', '#f1eadf', '#e0d7ca'],
    cAcc: ['#ffe6ea', '#f6bdc7', '#e9a1ae', '#d48898'],
    cFoot: ['#ffffff', '#efe9e1', '#d8cfc4', '#bdb3a7'],
    puff: '#ffffff'
  },
  chick: {
    scale: 0.92, slot: 412, door: 1, vol: 0.62, range: [76, 96],
    body: { rx: 52, ry: 50 }, head: { rx: 37, ry: 35 }, arm: { len: 26, w: 12 }, foot: { rx: 10, ry: 4 },
    cBody: ['#fff8bf', '#ffd84c', '#f1bd2c', '#d49d17'],
    cBelly: ['#fffbe0', '#ffea92', '#ffdb64', '#f2c645'],
    cAcc: ['#ffc583', '#ff9c40', '#ea8222', '#c96a12'],
    cFoot: ['#ffc583', '#ff9c40', '#ea8222', '#c96a12'],
    puff: '#fffbe8'
  }
};

let SHARED = null;
function sharedGrads(g) {
  if (SHARED) return SHARED;
  const eye = g.createRadialGradient(-0.3, -0.35, 0.05, 0, 0, 1);
  eye.addColorStop(0, '#5a4448'); eye.addColorStop(0.5, '#22161a'); eye.addColorStop(1, '#0e080a');
  const shine = g.createRadialGradient(0, 0, 0, 0, 0, 1);
  shine.addColorStop(0, 'rgba(255,255,255,0.95)'); shine.addColorStop(0.5, 'rgba(255,255,255,0.35)'); shine.addColorStop(1, 'rgba(255,255,255,0)');
  const ao = g.createRadialGradient(0, 0, 0, 0, 0, 1);
  ao.addColorStop(0, 'rgba(70,30,40,0.32)'); ao.addColorStop(1, 'rgba(70,30,40,0)');
  const blush = g.createRadialGradient(0, 0, 0, 0, 0, 1);
  blush.addColorStop(0, 'rgba(255,95,120,0.75)'); blush.addColorStop(1, 'rgba(255,95,120,0)');
  SHARED = { eye, shine, ao, blush };
  return SHARED;
}

function raspFor(m) { return clamp((74 - m) / 36, 0, 1); }

class Animal {
  constructor(id) {
    const sp = this.sp = SPECIES[id];
    this.id = id;
    this.notes = [];
    for (let m = sp.range[0]; m <= sp.range[1]; m++) if (PENTA.indexOf(m % 12) >= 0) this.notes.push(m);
    this.x = sp.slot; this.p = 1;
    this.mode = id === 'pig' ? 'stage' : 'off';   // off | walk | ready | stage
    this.band = false; this.bandT = 1e9;
    this.fill = 0; this.belly = 0; this.holds = 0; this.lastUp = -9; this.lastAct = -9;
    this.pending = null; this.toot = null; this.queue = [];
    this.hop = 0; this.hopV = 0; this.sq = 0; this.sqV = 0;
    this.wobA = 0; this.wobF = 6; this.wobPh = 0;
    this.arm = 0.3; this.armV = 0; this.trunk = 0;
    this.blinkT = -9; this.nextBlink = 1 + Math.random() * 3;
    this.look = 0; this.idleLook = 0; this.nextLook = 2 + Math.random() * 3;
    this.ph = Math.random() * 10;
    this.walk = null; this.breathSnd = null;
    this.happyUntil = 0; this.puffAcc = 0; this.ringAcc = 0;
    this.gr = null;
  }
  get onStage() { return this.mode === 'stage' || this.mode === 'ready'; }
  scaleNow() { return this.sp.scale * lerp(0.7, 1, this.p); }
  footY() { return lerp(Scene.L.base + 4 * Scene.L.u, Scene.L.floorY, this.p); }
  screenX() { return Scene.L.cx + this.x * Scene.L.u; }
  pan() { return clamp(this.x / 700, -0.75, 0.75); }
  fillFor(m) { const r = this.sp.range; return clamp((r[1] - m) / (r[1] - r[0]), 0.06, 1); }
  noteFor(f) { const n = this.notes.length; return this.notes[clamp(Math.round((1 - f) * (n - 1)), 0, n - 1)]; }
  bodyRx() { return this.sp.body.rx * (1 + 0.36 * this.belly); }
  bodyRy() { return this.sp.body.ry * (1 + 0.15 * this.belly); }
  lift() { return this.id === 'chick' ? 14 : 6; }

  // ---------- 入力 ----------
  press(t) {
    this.holds++;
    this.lastAct = t;
    if (this.pending) {
      if (this.pending.handle) this.pending.handle.cancel();
      this.fill = Math.max(this.fill, this.pending.fill);
      this.pending = null;
    }
    this.cancelAuto();
    this.fill = Math.min(1, this.fill + TAP_BUMP);
    if (!this.breathSnd) this.breathSnd = Snd.breath(this.pan());
  }
  unpress(t) {
    this.holds = Math.max(0, this.holds - 1);
    if (this.holds === 0) {
      this.lastUp = t;
      if (this.breathSnd) { this.breathSnd.stop(); this.breathSnd = null; }
    }
  }
  cancelAuto() {
    for (const q of this.queue) if (q.handle) q.handle.cancel();
    this.queue.length = 0;
    if (this.toot && !this.toot.player) {
      if (this.toot.handle) this.toot.handle.cancel();
      this.toot = null;
    }
  }
  fire(t) {
    const f = clamp(this.fill, 0.06, 1);
    this.fill = 0;
    if (this.breathSnd) { this.breathSnd.stop(); this.breathSnd = null; }
    let ts = t;
    if (G.bandOn) { const sn = Math.ceil((t + 0.02) / (STEP / 2)) * (STEP / 2); if (sn - t <= 0.1) ts = sn; }
    const midi = this.noteFor(f);
    const dur = 0.2 + f * 1.05, vol = 0.42 + 0.58 * f;
    const h = Snd.toot(ts, mtof(midi), dur, vol * this.sp.vol * 0.9, this.pan(), raspFor(midi), true);
    this.pending = { t: ts, fill: f, dur, vol, vis: vol, midi, handle: h, player: true };
    this.lastAct = t;
    G.onPlayerToot(this, f, t);
  }

  // ---------- 合奏 ----------
  canAuto() {
    return this.holds === 0 && !this.pending && !this.walk && this.fill === 0 &&
      !(this.toot && this.toot.player) && G.t - this.lastAct > 0.45;
  }
  scheduleAuto(st, midi, steps, vol, force) {
    if (!force && !this.canAuto()) return;
    const dur = Math.max(0.1, steps * STEP * 0.9);
    const h = Snd.toot(st, mtof(midi), dur, vol, this.pan(), raspFor(midi));
    this.queue.push({ t: st, fill: this.fillFor(midi), dur, vol, vis: clamp(vol * 1.7, 0.35, 1), midi, handle: h, player: false });
  }

  // ---------- 登場 ----------
  enter(t) {
    const d = Scene.doorFor(this.sp.door);
    const L = Scene.L;
    this.mode = 'walk'; this.p = 0;
    this.x = (d.x - L.cx) / L.u;
    const dist = Math.abs(this.sp.slot - this.x) + 170;
    this.walk = { t0: t + 0.5, dur: dist / 210 + 0.5, x0: this.x, x1: this.sp.slot, lastStep: 0 };
    d.openFrom = t; d.openUntil = t + 0.5 + 1.2;
    Snd.door(t, this.pan());
  }
  updWalk(t) {
    const w = this.walk;
    if (t < w.t0) { this.p = 0; return; }
    const k = clamp((t - w.t0) / w.dur, 0, 1);
    this.p = easeOut(Math.min(1, k * 1.15));
    this.x = lerp(w.x0, w.x1, smooth(k));
    const ph = (t - w.t0) * (this.id === 'chick' ? 3.6 : 2.6);
    const stp = Math.floor(ph);
    if (stp > w.lastStep) {
      w.lastStep = stp;
      const wt = this.id === 'elephant' ? 2.2 : (this.id === 'hippo' ? 1.7 : (this.id === 'chick' ? 0.35 : 0.9));
      Snd.step(t, wt, this.pan());
    }
    if (k >= 1) {
      this.walk = null; this.p = 1; this.x = w.x1;
      this.mode = 'ready';
      // あいさつの「ぷっ・ぷぅ」
      const n = this.notes.length;
      this.scheduleAuto(t + 0.2, this.notes[n - 2], 0.7, 0.45, true);
      this.scheduleAuto(t + 0.52, this.notes[Math.floor(n * 0.35)], 1.6, 0.5, true);
      G.hintTarget = this;
    }
  }

  // ---------- 毎フレーム ----------
  update(t, dt) {
    if (this.walk) this.updWalk(t);
    if (this.mode === 'off') return;
    const inhale = G.phase === 'inhale' && this.onStage && t >= G.inhaleT;

    const charging = this.holds > 0 && !this.pending && !G.lockInput;
    if (charging) {
      if (!this.breathSnd) this.breathSnd = Snd.breath(this.pan());
      this.fill = Math.min(1, this.fill + dt * CHARGE_RATE);
      if (this.breathSnd) this.breathSnd.set(this.fill);
      if (this.fill >= 1) this.fire(t);
    } else if (this.holds === 0 && this.fill > 0 && !this.pending && t - this.lastUp > RELEASE_WAIT && !G.lockInput) {
      this.fire(t);
    }
    if (G.lockInput && this.breathSnd) { this.breathSnd.stop(); this.breathSnd = null; }
    if (this.pending && t >= this.pending.t) { const p = this.pending; this.pending = null; this.startToot(p, t); }

    let prep = 0;
    while (this.queue.length && t >= this.queue[0].t) this.startToot(this.queue.shift(), t);
    if (this.queue.length) {
      const q = this.queue[0], k = 1 - (q.t - t) / 0.22;
      if (k > 0) prep = q.fill * smooth(k);
    }

    let target = this.fill;
    if (this.pending) target = Math.max(target, this.pending.fill);
    if (this.toot) {
      const k = (t - this.toot.t0) / this.toot.dur;
      if (k >= 1) { this.toot = null; this.happyUntil = t + 0.3; }
      else target = Math.max(target, this.toot.fill * Math.pow(1 - k, 1.1));
    }
    target = Math.max(target, prep);
    if (inhale) target = Math.max(target, smooth((t - G.inhaleT) / (BAR * 0.9)));
    this.belly += (target - this.belly) * (1 - Math.exp(-dt * 16));

    // おならの最中：けむり・音の輪・浮き上がり・揺れ
    if (this.toot) {
      const tt = this.toot, k = (t - tt.t0) / tt.dur;
      this.puffAcc += dt * (12 + 26 * tt.fill);
      while (this.puffAcc >= 1) { this.puffAcc -= 1; FX.puff(this, tt.fill, tt.vis); }
      this.ringAcc += dt * tt.ringRate;
      while (this.ringAcc >= 1) { this.ringAcc -= 1; FX.ring(this, tt.vis); }
      this.hopV += 880 * tt.fill * tt.vis * (1 - k) * dt;
      const wt = 0.012 + 0.075 * tt.vis * (0.4 + 0.6 * tt.fill);
      this.wobA += (wt - this.wobA) * (1 - Math.exp(-dt * 12));
    } else {
      this.wobA *= Math.exp(-dt * 5);
    }
    this.wobPh += TAU * this.wobF * dt;

    this.hopV -= 1800 * dt;
    this.hop += this.hopV * dt;
    if (this.hop <= 0) {
      if (this.hopV < -140) this.sqV += this.hopV * 0.011;
      this.hop = 0; this.hopV = 0;
    }
    this.sqV += (-260 * this.sq - 13 * this.sqV) * dt;
    this.sq = clamp(this.sq + this.sqV * dt, -0.3, 0.3);

    let armT = 0.32;
    if (this.toot && this.toot.fill > 0.35) armT = 2.3;
    else if (this.toot) armT = 1.1;
    else if (this.holds > 0 || this.pending || inhale) armT = -0.45;
    if (this.walk) armT = 0.4 + 0.35 * Math.sin(t * 8.2);
    this.armV += ((armT - this.arm) * 110 - this.armV * 13) * dt;
    this.arm += this.armV * dt;
    this.trunk += ((this.toot ? 1 : 0) - this.trunk) * (1 - Math.exp(-dt * 8));

    if (t > this.nextBlink) { this.blinkT = t; this.nextBlink = t + 2 + Math.random() * 3.5; }
    if (t > this.nextLook) { this.idleLook = Math.random() < 0.4 ? 0 : (Math.random() * 2 - 1); this.nextLook = t + 2.5 + Math.random() * 3; }
    let lookT = this.idleLook * 0.7;
    if (G.lastTooter && G.lastTooter !== this && t - G.lastTootT < 1.3) lookT = clamp((G.lastTooter.x - this.x) / 220, -1, 1);
    this.look += (lookT - this.look) * (1 - Math.exp(-dt * 7));
  }

  startToot(n, t) {
    const pn = clamp((n.midi - 36) / 60, 0, 1);
    if (this.toot && this.toot.handle && this.toot.handle !== n.handle && !this.toot.player && !n.player) { /* 前の音はそのまま鳴り終わる */ }
    this.toot = {
      t0: n.t, dur: n.dur, fill: Math.max(n.fill, this.belly), vis: n.vis, midi: n.midi,
      player: n.player, handle: n.handle, ringRate: lerp(3.2, 10, pn)
    };
    this.wobF = lerp(3.2, 12.5, pn);
    if (n.fill > 0.25) this.hopV = Math.max(this.hopV, 60 + 320 * n.fill * n.vis);
    else this.hopV = Math.max(this.hopV, 45 * n.vis);
    this.sqV += 3.2 * n.vis;
    G.lastTooter = this; G.lastTootT = t;
    FX.tootStart(this, this.toot);
  }

  // ---------- 描画 ----------
  draw(g, t) {
    const L = Scene.L;
    const sc = this.scaleNow() * L.u;
    let bob = 0, rot = 0, jx = 0;
    if (this.walk && t >= this.walk.t0) {
      const ph = (t - this.walk.t0) * (this.id === 'chick' ? 3.6 : 2.6);
      bob = Math.abs(Math.sin(Math.PI * ph)) * this.lift();
      rot = Math.sin(Math.PI * ph) * 0.07;
    }
    if (G.bandOn && this.onStage) {
      rot += Math.sin(TAU * t / (STEP * 4)) * 0.03;
      bob += Math.abs(Math.sin(Math.PI * t / (STEP * 2))) * 2.5;
    }
    const strain = (this.holds > 0 && !this.pending) ? this.fill : (G.phase === 'inhale' && this.onStage ? this.belly : 0);
    if (strain > 0.45) jx = (Math.random() - 0.5) * (strain - 0.45) * 7;
    const jig = Math.sin(this.wobPh) * this.wobA;
    g.save();
    g.translate(this.screenX() + jx * sc, this.footY() - (this.hop + bob) * sc);
    g.rotate(rot + jig * 0.9);
    g.scale(sc * (1 - this.sq * 0.6 + jig * 0.6), sc * (1 + this.sq - jig * 0.6));
    this.render(g, t, jig);
    g.restore();
  }

  pose(t, jig) {
    const sp = this.sp, inf = this.belly;
    const br = Math.sin(t * TAU / 3.2 + this.ph) * 0.5 + 0.5;
    const P = {};
    P.inf = inf;
    P.bRx = sp.body.rx * (1 + 0.36 * inf + 0.012 * br);
    P.bRy = sp.body.ry * (1 + 0.15 * inf + 0.01 * br);
    P.bCy = -(P.bRy + (this.id === 'chick' ? 14 : 5));
    P.belRx = (sp.body.rx * 0.6 + sp.body.rx * 0.68 * inf) * (1 + jig * 1.6);
    P.belRy = (sp.body.ry * 0.62 + sp.body.ry * 0.46 * inf) * (1 - jig * 1.2);
    P.belCy = P.bCy + sp.body.ry * 0.14 + 2 * inf;
    P.hx = 0; P.hy = P.bCy - P.bRy * 0.72 - sp.head.ry * 0.6;
    const tooting = !!this.toot;
    const charging = this.holds > 0 || !!this.pending || (G.phase === 'inhale' && this.onStage && t >= G.inhaleT);
    const bt = t - this.blinkT;
    P.blink = bt >= 0 && bt < 0.16 ? Math.sin(bt / 0.16 * Math.PI) : 0;
    P.eyes = (tooting || t < this.happyUntil) ? 2 : (charging && (this.fill > 0.15 || this.belly > 0.2) ? 1 : 0);
    P.mouth = tooting ? 2 : (charging ? 1 : 0);
    P.mouthOpen = tooting ? clamp(this.toot.vis, 0.3, 1) : 0;
    P.look = this.look;
    P.arm = this.arm;
    P.flap = Math.sin(this.wobPh) * this.wobA * 10;
    P.blush = 0.22 + 0.6 * inf;
    P.walkPh = this.walk && t >= this.walk.t0 ? (t - this.walk.t0) * 2.6 : -1;
    P.t = t;
    return P;
  }

  render(g, t, jig) {
    if (!this.gr) {
      this.gr = { body: unitGrad(g, this.sp.cBody), belly: unitGrad(g, this.sp.cBelly), acc: unitGrad(g, this.sp.cAcc), foot: unitGrad(g, this.sp.cFoot) };
    }
    const P = this.pose(t, jig);
    DRAW[this.id](g, P, this, this.gr, sharedGrads(g));
  }
}

// ---------- 描画の部品 ----------
function drawBodyCore(g, P, a, gr, S) {
  blob(g, 0, P.bCy, P.bRx, P.bRy, 0, gr.body);
  blob(g, 0, P.belCy, P.belRx, P.belRy, 0, gr.belly);
  // 張ったおなかのつや
  g.globalAlpha = clamp(0.12 + 0.75 * P.inf, 0, 0.9);
  blob(g, -P.belRx * 0.34, P.belCy - P.belRy * 0.4, P.belRx * 0.34, P.belRy * 0.2, -0.45, S.shine);
  g.globalAlpha = 1;
  // おへそ
  g.strokeStyle = 'rgba(120,60,70,' + (0.35 - 0.2 * P.inf) + ')';
  g.lineWidth = 2;
  g.beginPath();
  g.arc(0, P.belCy + P.belRy * 0.25, 3 + 2 * P.inf, 0.2, Math.PI - 0.2);
  g.stroke();
}
function drawArms(g, P, a, fill) {
  const sp = a.sp;
  for (const s of [-1, 1]) {
    const sx = s * P.bRx * 0.8, sy = P.bCy - P.bRy * 0.42;
    const phi = P.arm + (P.walkPh >= 0 ? Math.sin(P.walkPh * Math.PI + (s > 0 ? 0 : Math.PI)) * 0.3 : 0);
    const dx = s * Math.sin(phi), dy = Math.cos(phi);
    blob(g, sx + dx * sp.arm.len * 0.5, sy + dy * sp.arm.len * 0.5, sp.arm.w, sp.arm.len * 0.62, -s * phi, fill);
  }
}
function drawFeet(g, P, a, fill) {
  const sp = a.sp;
  for (const s of [-1, 1]) {
    let lift = 0;
    if (P.walkPh >= 0) lift = Math.max(0, Math.sin(P.walkPh * Math.PI + (s > 0 ? 0 : Math.PI))) * 7;
    blob(g, s * (P.bRx * 0.48), -sp.foot.ry * 0.85 - lift, sp.foot.rx, sp.foot.ry, s * 0.12, fill);
  }
}
function drawNeckAO(g, P, a, S) {
  blob(g, 0, P.hy + a.sp.head.ry * 0.75, a.sp.head.rx * 0.95, a.sp.head.ry * 0.4, 0, S.ao);
}
function drawEyes(g, x0, y, sep, r, P, S) {
  for (const s of [-1, 1]) {
    const x = x0 + s * sep;
    if (P.eyes === 0) {
      const ry = r * Math.max(0.1, 1 - P.blink);
      const lx = x + P.look * r * 0.3;
      blob(g, lx, y, r * 0.9, ry, 0, S.eye);
      if (P.blink < 0.5) {
        g.fillStyle = 'rgba(255,255,255,0.95)';
        g.beginPath(); g.arc(lx - r * 0.3, y - ry * 0.38, r * 0.3, 0, TAU); g.fill();
        g.beginPath(); g.arc(lx + r * 0.3, y + ry * 0.35, r * 0.13, 0, TAU); g.fill();
      }
    } else {
      g.strokeStyle = '#2a1a1e'; g.lineWidth = r * 0.5; g.lineCap = 'round'; g.lineJoin = 'round';
      g.beginPath();
      if (P.eyes === 1) {
        g.moveTo(x + s * r * 0.85, y - r * 0.75); g.lineTo(x - s * r * 0.65, y); g.lineTo(x + s * r * 0.85, y + r * 0.75);
      } else {
        g.arc(x, y + r * 0.45, r * 0.85, Math.PI * 1.12, Math.PI * 1.88);
      }
      g.stroke();
    }
  }
}
function drawBlush(g, x0, y, sep, rx, ry, P, S) {
  g.globalAlpha = clamp(P.blush, 0, 0.85);
  blob(g, x0 - sep, y, rx, ry, 0, S.blush);
  blob(g, x0 + sep, y, rx, ry, 0, S.blush);
  g.globalAlpha = 1;
}
function drawMouth(g, x, y, w, P, col) {
  g.lineCap = 'round';
  if (P.mouth === 2) {
    const o = P.mouthOpen;
    g.fillStyle = '#5b2232';
    g.beginPath(); g.ellipse(x, y + w * 0.1, w * (0.3 + 0.12 * o), w * (0.18 + 0.3 * o), 0, 0, TAU); g.fill();
    g.fillStyle = '#ef8a9a';
    g.beginPath(); g.ellipse(x, y + w * (0.18 + 0.2 * o), w * 0.22, w * 0.12 * (0.5 + o), 0, 0, TAU); g.fill();
  } else if (P.mouth === 1) {
    g.strokeStyle = col || '#6a2e3a'; g.lineWidth = w * 0.13;
    g.beginPath(); g.moveTo(x - w * 0.28, y + w * 0.05); g.quadraticCurveTo(x, y - w * 0.08, x + w * 0.28, y + w * 0.05); g.stroke();
  } else {
    g.strokeStyle = col || '#6a2e3a'; g.lineWidth = w * 0.12;
    g.beginPath(); g.arc(x, y - w * 0.3, w * 0.42, 0.25 * Math.PI, 0.75 * Math.PI); g.stroke();
  }
}

const DRAW = {
  pig(g, P, a, gr, S) {
    drawBodyCore(g, P, a, gr, S);
    drawFeet(g, P, a, gr.foot);
    for (const s of [-1, 1]) {
      g.strokeStyle = 'rgba(90,40,50,0.45)'; g.lineWidth = 1.6;
      g.beginPath(); g.moveTo(s * P.bRx * 0.48, -a.sp.foot.ry * 1.6); g.lineTo(s * P.bRx * 0.48, -2); g.stroke();
    }
    drawArms(g, P, a, gr.body);
    drawNeckAO(g, P, a, S);
    const hx = P.hx, hy = P.hy;
    blob(g, hx, hy, 50, 46, 0, gr.body);
    // 耳
    for (const s of [-1, 1]) {
      const fl = P.flap * 4;
      g.fillStyle = '#e48fa2';
      g.beginPath();
      g.moveTo(hx + s * 12, hy - 38);
      g.quadraticCurveTo(hx + s * 38, hy - 66 - fl, hx + s * 56, hy - 52 + fl);
      g.quadraticCurveTo(hx + s * 52, hy - 26, hx + s * 36, hy - 20);
      g.closePath(); g.fill();
      g.fillStyle = '#f7bccb';
      g.beginPath();
      g.moveTo(hx + s * 20, hy - 36);
      g.quadraticCurveTo(hx + s * 38, hy - 56 - fl, hx + s * 49, hy - 47 + fl);
      g.quadraticCurveTo(hx + s * 46, hy - 30, hx + s * 35, hy - 27);
      g.closePath(); g.fill();
    }
    drawEyes(g, hx, hy - 12, 19, 5.8, P, S);
    drawBlush(g, hx, hy + 9, 33, 11, 7, P, S);
    blob(g, hx, hy + 10, 23, 17, 0, gr.acc);
    blob(g, hx - 7.5, hy + 10, 3.4, 5.4, 0.15, '#8a3d50');
    blob(g, hx + 7.5, hy + 10, 3.4, 5.4, -0.15, '#8a3d50');
    drawMouth(g, hx, hy + 33, 16, P);
  },

  elephant(g, P, a, gr, S) {
    drawBodyCore(g, P, a, gr, S);
    drawFeet(g, P, a, gr.foot);
    for (const s of [-1, 1]) {
      const fx = s * P.bRx * 0.48;
      g.fillStyle = '#f2eee4';
      for (const k of [-1, 0, 1]) { g.beginPath(); g.ellipse(fx + k * 8, -5, 3.6, 2.6, 0, 0, TAU); g.fill(); }
    }
    drawArms(g, P, a, gr.body);
    drawNeckAO(g, P, a, S);
    const hx = P.hx, hy = P.hy;
    // 大きな耳
    for (const s of [-1, 1]) {
      g.save();
      g.translate(hx + s * 46, hy + 4);
      g.rotate(s * (0.22 + P.flap * 0.05));
      g.scale(1 + Math.abs(P.flap) * 0.04, 1);
      blob(g, s * 6, 0, 42, 52, 0, gr.body);
      blob(g, s * 9, 3, 30, 39, 0, gr.acc);
      g.restore();
    }
    blob(g, hx, hy, 46, 45, 0, gr.body);
    // 鼻
    const up = a.trunk, sw = Math.sin(P.t * 1.3 + a.ph) * 4 * (1 - up);
    const p0x = hx, p0y = hy + 6;
    const p1x = hx + lerp(-5, 34, up), p1y = hy + lerp(40, 46, up);
    const p2x = hx + lerp(10, 70, up) + sw, p2y = hy + lerp(70, -14, up);
    const N = 12, Lp = [], Rp = [];
    for (let i = 0; i <= N; i++) {
      const tt = i / N, mt = 1 - tt;
      const x = mt * mt * p0x + 2 * mt * tt * p1x + tt * tt * p2x;
      const y = mt * mt * p0y + 2 * mt * tt * p1y + tt * tt * p2y;
      let tx = 2 * mt * (p1x - p0x) + 2 * tt * (p2x - p1x), ty = 2 * mt * (p1y - p0y) + 2 * tt * (p2y - p1y);
      const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
      const w = lerp(13, 7.5, tt);
      Lp.push([x - ty * w, y + tx * w]); Rp.push([x + ty * w, y - tx * w]);
    }
    g.fillStyle = a.sp.cBody[1];
    g.beginPath();
    g.moveTo(Lp[0][0], Lp[0][1]);
    for (let i = 1; i <= N; i++) g.lineTo(Lp[i][0], Lp[i][1]);
    for (let i = N; i >= 0; i--) g.lineTo(Rp[i][0], Rp[i][1]);
    g.closePath(); g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.28)'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(Lp[1][0], Lp[1][1]); for (let i = 2; i < N; i++) g.lineTo(Lp[i][0], Lp[i][1]); g.stroke();
    g.strokeStyle = 'rgba(70,75,85,0.4)'; g.lineWidth = 1.5;
    for (const i of [4, 6, 8, 10]) { g.beginPath(); g.moveTo(Lp[i][0], Lp[i][1]); g.lineTo(lerp(Lp[i][0], Rp[i][0], 0.75), lerp(Lp[i][1], Rp[i][1], 0.75)); g.stroke(); }
    g.fillStyle = '#5c6470';
    g.beginPath(); g.ellipse(p2x, p2y, 4.5, 3.2, Math.atan2(p2y - p1y, p2x - p1x), 0, TAU); g.fill();
    drawEyes(g, hx, hy - 12, 18, 5, P, S);
    drawBlush(g, hx, hy + 8, 29, 10, 6, P, S);
    if (up > 0.3) { const pm = Object.assign({}, P); drawMouth(g, hx - 4, hy + 28, 15, pm); }
  },

  hippo(g, P, a, gr, S) {
    drawBodyCore(g, P, a, gr, S);
    drawFeet(g, P, a, gr.foot);
    for (const s of [-1, 1]) {
      const fx = s * P.bRx * 0.48;
      g.fillStyle = '#e9dfe0';
      for (const k of [-1, 1]) { g.beginPath(); g.ellipse(fx + k * 7, -5, 3.4, 2.4, 0, 0, TAU); g.fill(); }
    }
    drawArms(g, P, a, gr.body);
    drawNeckAO(g, P, a, S);
    const hx = P.hx, hy = P.hy;
    for (const s of [-1, 1]) {
      blob(g, hx + s * 34, hy - 30, 9, 8, s * 0.4, gr.body);
      blob(g, hx + s * 34, hy - 30, 4.5, 4, 0, '#c99aa6');
    }
    blob(g, hx, hy - 10, 44, 33, 0, gr.body);
    for (const s of [-1, 1]) blob(g, hx + s * 18, hy - 30, 13, 11, 0, gr.body);
    blob(g, hx, hy + 18, 55, 34, 0, gr.acc);
    blob(g, hx - 15, hy + 4, 5, 3.4, 0.2, '#6d4651');
    blob(g, hx + 15, hy + 4, 5, 3.4, -0.2, '#6d4651');
    g.fillStyle = 'rgba(110,70,80,0.4)';
    for (const p of [[-30, 22], [-24, 30], [-34, 30], [30, 22], [24, 30], [34, 30]]) { g.beginPath(); g.arc(hx + p[0], hy + p[1], 1.4, 0, TAU); g.fill(); }
    drawEyes(g, hx, hy - 31, 18, 4.6, P, S);
    drawBlush(g, hx, hy + 18, 40, 11, 7, P, S);
    if (P.mouth === 2) drawMouth(g, hx, hy + 34, 18, P);
    else {
      g.strokeStyle = '#6d4651'; g.lineWidth = 2.2; g.lineCap = 'round';
      g.beginPath(); g.moveTo(hx - 34, hy + 27);
      g.quadraticCurveTo(hx, hy + (P.mouth === 1 ? 36 : 42), hx + 34, hy + 27); g.stroke();
    }
  },

  rabbit(g, P, a, gr, S) {
    drawBodyCore(g, P, a, gr, S);
    drawFeet(g, P, a, gr.foot);
    drawArms(g, P, a, gr.body);
    drawNeckAO(g, P, a, S);
    const hx = P.hx, hy = P.hy;
    // 長い耳（ためるとうしろへ、出すとぴんと立つ）
    const tilt = (P.mouth === 1 ? 0.35 : 0.1) + P.flap * 0.03;
    const tw = Math.sin(P.t * 9 + a.ph) * (Math.sin(P.t * 0.7 + a.ph) > 0.85 ? 0.08 : 0);
    for (const s of [-1, 1]) {
      g.save();
      g.translate(hx + s * 15, hy - 26);
      g.rotate(s * (tilt + (s > 0 ? tw : 0)));
      blob(g, 0, -40, 12.5, 43, 0, gr.body);
      blob(g, 0, -37, 6.5, 33, 0, gr.acc);
      g.restore();
    }
    blob(g, hx, hy, 41, 37, 0, gr.body);
    blob(g, hx - 11, hy + 13, 14, 11, 0, gr.belly);
    blob(g, hx + 11, hy + 13, 14, 11, 0, gr.belly);
    drawEyes(g, hx, hy - 7, 16, 6, P, S);
    drawBlush(g, hx, hy + 10, 27, 9, 6, P, S);
    g.fillStyle = '#e58b9b';
    g.beginPath(); g.moveTo(hx - 5, hy + 4); g.quadraticCurveTo(hx, hy + 2, hx + 5, hy + 4); g.quadraticCurveTo(hx, hy + 12, hx - 5, hy + 4); g.fill();
    g.strokeStyle = 'rgba(130,110,100,0.5)'; g.lineWidth = 1;
    for (const s of [-1, 1]) for (const k of [-1, 0, 1]) {
      g.beginPath(); g.moveTo(hx + s * 18, hy + 12 + k * 2); g.lineTo(hx + s * 44, hy + 8 + k * 7); g.stroke();
    }
    if (P.mouth === 2) drawMouth(g, hx, hy + 20, 13, P);
    else {
      g.strokeStyle = '#8a5a60'; g.lineWidth = 1.6; g.lineCap = 'round';
      g.beginPath(); g.moveTo(hx, hy + 9); g.lineTo(hx, hy + 14);
      g.moveTo(hx, hy + 14); g.quadraticCurveTo(hx - 3, hy + 19, hx - 7, hy + 16);
      g.moveTo(hx, hy + 14); g.quadraticCurveTo(hx + 3, hy + 19, hx + 7, hy + 16);
      g.stroke();
    }
  },

  chick(g, P, a, gr, S) {
    // 足
    for (const s of [-1, 1]) {
      let lift = 0;
      if (P.walkPh >= 0) lift = Math.max(0, Math.sin(P.walkPh * Math.PI * 1.4 + (s > 0 ? 0 : Math.PI))) * 5;
      const fx = s * 15;
      g.strokeStyle = '#f0901f'; g.lineWidth = 3.6; g.lineCap = 'round';
      g.beginPath(); g.moveTo(fx, P.bCy + P.bRy * 0.85); g.lineTo(fx, -4 - lift); g.stroke();
      g.lineWidth = 3;
      g.beginPath();
      for (const k of [-1, 0, 1]) { g.moveTo(fx, -4 - lift); g.lineTo(fx + k * 9, -1 - lift + Math.abs(k) * 1.5); }
      g.stroke();
    }
    blob(g, 0, P.bCy, P.bRx, P.bRy, 0, gr.body);
    blob(g, 0, P.belCy + 4, P.belRx * 0.9, P.belRy * 0.85, 0, gr.belly);
    g.globalAlpha = clamp(0.12 + 0.75 * P.inf, 0, 0.9);
    blob(g, -P.belRx * 0.3, P.belCy - P.belRy * 0.3, P.belRx * 0.3, P.belRy * 0.18, -0.45, S.shine);
    g.globalAlpha = 1;
    // つばさ
    for (const s of [-1, 1]) {
      const ang = s * (0.3 + Math.max(0, P.arm) * 0.45 + P.flap * 0.08);
      blob(g, s * P.bRx * 0.9, P.bCy - 2, 12, 23, ang, gr.body);
    }
    const hx = P.hx, hy = P.hy + 14;
    blob(g, 0, hy + 30, 32, 10, 0, S.ao);
    blob(g, hx, hy, 37, 35, 0, gr.body);
    g.strokeStyle = a.sp.cBody[2]; g.lineWidth = 2.5; g.lineCap = 'round';
    g.beginPath();
    g.moveTo(hx - 2, hy - 33); g.quadraticCurveTo(hx - 8, hy - 46, hx - 2, hy - 50);
    g.moveTo(hx + 2, hy - 33); g.quadraticCurveTo(hx + 4, hy - 46, hx + 10, hy - 47);
    g.stroke();
    drawEyes(g, hx, hy - 6, 13, 4.6, P, S);
    drawBlush(g, hx, hy + 6, 22, 7, 5, P, S);
    const op = P.mouth === 2 ? 2 + 5 * P.mouthOpen : 0.5;
    g.fillStyle = '#ff9a3a';
    g.beginPath(); g.moveTo(hx - 8, hy + 5); g.lineTo(hx, hy - 1); g.lineTo(hx + 8, hy + 5); g.closePath(); g.fill();
    g.fillStyle = '#e57d1c';
    g.beginPath(); g.moveTo(hx - 7, hy + 5 + op); g.lineTo(hx + 7, hy + 5 + op); g.lineTo(hx, hy + 11 + op); g.closePath(); g.fill();
    if (op > 1) { g.fillStyle = '#7a2a20'; g.fillRect(hx - 6, hy + 5, 12, op); }
  }
};
