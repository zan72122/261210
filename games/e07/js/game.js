'use strict';
// おならボート池わたり — 本体
(() => {
  const cv = document.getElementById('c');
  const ctx = cv.getContext('2d', { alpha: false });
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = (t) => t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  const rand = Math.random;
  const R = ART.rng(20261209);

  // ---------- 画面と座標 ----------
  // 単位 u：画面の高さのおよそ 1/100。水面は透視図（r=1 がボートの通り道）
  const V = { cw: 0, ch: 0, dpr: 1, U: 10, w: 143, h: 100, hy: 34, cam: 28 };
  let dprCap = 2;
  const L = 680;                  // 池の長さ（ボートが進む距離）
  const FLOWER_FRAMES = 22;

  const S = {};                   // スプライト置き場

  function resize() {
    V.cw = window.innerWidth; V.ch = window.innerHeight;
    // 画素数の上限（iPad でも軽く）：おおよそ 320 万画素まで
    const budget = Math.sqrt(3.2e6 / Math.max(1, V.cw * V.ch));
    V.dpr = Math.max(1, Math.min(window.devicePixelRatio || 1, dprCap, budget));
    cv.width = Math.round(V.cw * V.dpr); cv.height = Math.round(V.ch * V.dpr);
    V.U = Math.min(V.ch / 100, V.cw / 96);
    V.w = V.cw / V.U; V.h = V.ch / V.U;
    V.hy = 34 + (V.h - 100) * 0.5;
    buildSprites();
  }

  function buildSprites() {
    const pxu = V.U * V.dpr;
    const sp = (m) => Math.min(pxu * m, 40);
    S.flowers = ART.buildFlowers(Math.min(sp(1.5), 300 / 12), FLOWER_FRAMES);
    S.stand = [1, 2, 3, 4].map((k) => ART.standLeaf(100 + k, Math.min(sp(1.3), 340 / 13.6)));
    S.floatL = [1, 2].map((k) => ART.floatLeaf(200 + k, Math.min(sp(1.1), 280 / 12.6), false));
    S.floatW = [1, 2].map((k) => ART.floatLeaf(300 + k, Math.min(sp(1.1), 280 / 12.6), true));
    S.bubble = ART.bubble(Math.min(sp(2), 30));
    S.glow = ART.glow(24);
    S.warm = ART.glow(24, 'rgba(255,214,150,1)');
    S.boat = ART.boat(sp(1.05));
    S.bg = {
      dawn: ART.background(V.w, V.h, V.hy, V.U * Math.min(V.dpr, 1.5) * 0.6, ART.PAL.dawn, 5),
      morning: ART.background(V.w, V.h, V.hy, V.U * Math.min(V.dpr, 1.5) * 0.6, ART.PAL.morning, 5)
    };
    const tp = Math.min(pxu * 0.75, 3900 / ART.TREE_W);
    S.trees = { dawn: ART.treeBand(tp, ART.PAL.dawn, 9), morning: ART.treeBand(tp, ART.PAL.morning, 9) };
    S.mist = ART.mist(Math.max(1, pxu * 0.18), 3);
    S.reeds = [1, 2, 3].map((k) => ART.reeds(400 + k, Math.min(sp(0.8), 12)));
    S.rays = ART.rays(Math.max(1, pxu * 0.12));
    S.bush = [1, 2, 3].map((k) => ART.bush(500 + k, Math.min(sp(0.7), 14)));
    S.tree = [1, 2].map((k) => ART.parkTree(600 + k, Math.min(sp(0.45), 9)));
  }

  // ---------- 透視 ----------
  const cam = { X: 0, z: 1, focus: 0.36, zT: 1 };
  function sx(X, r) { return V.w * cam.focus + (X - cam.X) * cam.z / r; }
  function sy(r, Y) { return V.hy + (V.cam - (Y || 0)) * cam.z / r; }
  function sc(r) { return cam.z / r; }
  // 画面の点 → 水面上の点
  function unproject(px, py) {
    const dy = py - V.hy;
    if (dy < 1.2) return null;
    const r = V.cam * cam.z / dy;
    return { X: cam.X + (px - V.w * cam.focus) * r / cam.z, r };
  }

  // ---------- 世界 ----------
  const W = {
    t: 0, phase: 'journey', finaleT: 0, light: 0, mist: 1, flash: 0,
    lastInput: -10, nextIdle: 3.2, lastFart: -1, firstInput: false,
    boat: { X: 0, v: 0, dir: 1, face: 1, heave: 0, hv: 0, pitch: 0, pv: 0, turn: 0 },
    girl: { lift: 0, lv: 0, squeeze: 0, laugh: 0, blink: 0, nextBlink: 2, look: 0, lookT: 0, kick: 0, arm: 0 },
    plants: [], stations: [], frogs: [], striders: [], ripples: [], bubbles: [], sparks: [], flies: [],
    shimmer: [], glitter: [], reedsList: [], bigRing: null, ponQ: [], noteStep: 0
  };

  function shoreEdge(side, r) {
    // 岸の線：奥にいくほど池の内側へ曲がる
    const wob = 3.5 * Math.sin(r * 2.7 + (side > 0 ? 1 : 4)) + 1.5 * Math.sin(r * 7.1);
    return side < 0 ? -58 + 10 * (r - 1) - 8 / r + wob : L + 58 - 10 * (r - 1) + 8 / r + wob;
  }

  function addPlant(o) {
    o.open = o.open || 0; o.openAt = -1; o.ph = R() * TAU; o.sway = 0.6 + R() * 0.8;
    W.plants.push(o); return o;
  }

  function buildWorld() {
    // 通り道の「駅」：ボートが近づくと花が開き、仲間が加わる
    for (let i = 0; i < 8; i++) {
      const X = 58 + i * 78;
      const st = { X, done: false, flowers: [], frog: null, striders: i % 2 === 1 ? (i === 7 ? 1 : 2) : 0, idx: i };
      const nf = 2 + (i % 3 === 0 ? 1 : 0);
      for (let k = 0; k < nf; k++) {
        const behind = k % 2 === 0;
        const r = behind ? 1.28 + R() * 0.3 : 0.66 + R() * 0.06;
        const p = addPlant({ kind: 'flower', X: X - 10 + k * 11 + R() * 6, r, h: behind ? 15 + R() * 8 : 7 + R() * 3, size: behind ? 1.1 : 0.95, station: i });
        st.flowers.push(p);
        addPlant({ kind: 'stand', X: p.X + (R() < 0.5 ? -5 : 5), r: r + (behind ? 0.12 : 0.03), h: behind ? 8 + R() * 6 : 3 + R() * 2, size: 0.75 + R() * 0.35, v: Math.floor(R() * 4) });
      }
      if (i % 2 === 0 || i === 5) {
        const fr = i === 4 ? 0.74 : 1.24;
        const leaf = addPlant({ kind: 'floatW', X: X + 14, r: fr, size: 0.62, v: i % 2 });
        st.frog = makeFrog(leaf.X, leaf.r, i);
      }
      W.stations.push(st);
    }
    // 池じゅうの蓮（最後に一斉に開く）
    for (let X = -120; X < L + 130; X += 6 + R() * 7) {
      const r = 1.75 + Math.pow(R(), 1.25) * 5.2;
      if (X > shoreEdge(1, r) - 4 || X < shoreEdge(-1, r) + 4) continue;
      const isF = R() < 0.5;
      addPlant({ kind: isF ? 'flower' : 'stand', X, r, h: isF ? 12 + R() * 14 : 6 + R() * 12, size: isF ? 1.15 + R() * 0.3 : 0.8 + R() * 0.5, v: Math.floor(R() * 4) });
      if (R() < 0.3) addPlant({ kind: R() < 0.5 ? 'floatL' : 'floatW', X: X + 3, r: r + 0.1, size: 0.5 + R() * 0.4, v: Math.floor(R() * 2) });
    }
    // 中くらいの距離（フィナーレで画面いっぱいに咲く）
    for (let X = -60; X < L + 80; X += 7 + R() * 8) {
      const r = 1.3 + R() * 1.2;
      if (X > shoreEdge(1, r) - 5 || X < shoreEdge(-1, r) + 5) continue;
      if (W.stations.some((st) => Math.abs(st.X - X) < 16) && r < 1.7) continue;
      const isF = R() < 0.55;
      addPlant({ kind: isF ? 'flower' : 'stand', X, r, h: isF ? 12 + R() * 12 : 5 + R() * 10, size: isF ? 1.2 + R() * 0.35 : 0.8 + R() * 0.5, v: Math.floor(R() * 4) });
    }
    // 手前（ズームすると見えてくる）
    for (let X = -80; X < L + 80; X += 9 + R() * 12) {
      const r = 0.32 + R() * 0.3;
      if (X > shoreEdge(1, r) - 6 || X < shoreEdge(-1, r) + 6) continue;
      const isF = R() < 0.5;
      addPlant({ kind: isF ? 'flower' : 'stand', X, r, h: isF ? 4 + R() * 4 : 2 + R() * 3, size: isF ? 0.95 : 0.8 + R() * 0.3, v: Math.floor(R() * 4) });
    }
    // 通り道のそばの浮き葉
    for (let X = 20; X < L - 20; X += 22 + R() * 30) {
      const r = R() < 0.5 ? 0.78 + R() * 0.07 : 1.18 + R() * 0.2;
      addPlant({ kind: R() < 0.6 ? 'floatW' : 'floatL', X, r, size: 0.35 + R() * 0.35, v: Math.floor(R() * 2) });
    }
    // 岸のガマ
    for (const side of [-1, 1]) {
      for (let r = 0.36; r < 7.5; r *= 1.22) {
        W.reedsList.push({ X: shoreEdge(side, r) - side * (3 + R() * 4), r, v: Math.floor(R() * 3), size: 0.8 + R() * 0.5, flip: R() < 0.5 });
        if (R() < 0.7) W.reedsList.push({ X: shoreEdge(side, r) + side * (2 + R() * 10), r: r * 1.04, v: Math.floor(R() * 3), size: 0.9 + R() * 0.4, flip: R() < 0.5 });
      }
    }
    // 岸の植え込みと木（陸地だとわかるように）
    for (const side of [-1, 1]) {
      for (let r = 0.5; r < 7.5; r *= 1.3) {
        W.reedsList.push({ X: shoreEdge(side, r) + side * (14 + R() * 10), r, v: Math.floor(R() * 3), size: 0.9 + R() * 0.4, flip: R() < 0.5, bush: true });
      }
      W.reedsList.push({ X: shoreEdge(side, 2.2) + side * 40, r: 2.2, v: 0, size: 1, flip: side < 0, tree: true });
      W.reedsList.push({ X: shoreEdge(side, 4.0) + side * 30, r: 4.0, v: 1, size: 1.1, flip: side > 0, tree: true });
    }
    // 水面のきらめき
    for (let i = 0; i < 70; i++) W.shimmer.push({ X: R() * 900 - 100, r: 0.4 + Math.pow(R(), 1.5) * 6, ph: R() * TAU, sp: 0.6 + R() * 1.2, len: 2 + R() * 4 });
    for (let i = 0; i < 46; i++) W.glitter.push({ dx: (R() - 0.5), d: Math.pow(R(), 0.8), ph: R() * TAU, sp: 2 + R() * 3 });
    // 静かな水面にも時々わっか（魚や虫）
  }

  function makeFrog(X, r, i) {
    const f = { X, r, Y: 0, state: 'pad', padX: X, padR: r, slot: -1, t: 0, croak: 0, nextCroak: 2 + R() * 6, face: R() < 0.5 ? 1 : -1, hop: 0, hv: 0, pitch: 0.9 + R() * 0.3, idx: i, jx0: 0, jr0: 0, jy0: 0 };
    W.frogs.push(f);
    return f;
  }

  // ---------- 波紋・泡・光 ----------
  const timers = [];
  function later(sec, fn) { timers.push({ at: W.t + sec, fn }); }
  function runTimers() {
    for (let i = timers.length - 1; i >= 0; i--) if (W.t >= timers[i].at) { const f = timers[i].fn; timers.splice(i, 1); f(); }
  }

  function ripple(X, r, maxR, spd, a, w) {
    if (W.ripples.length > 46) W.ripples.shift();
    W.ripples.push({ X, r, R: 0.3, maxR: maxR || 6, spd: spd || 6, a: a == null ? 0.5 : a, w: w || 1 });
  }
  function bubbleAt(X, r, size, delay) {
    if (W.bubbles.length > 70) return;
    W.bubbles.push({ X, r, s: size, age: -(delay || 0), life: 0.5 + R() * 0.9 + size * 0.2, wob: R() * TAU });
  }
  function spark(X, r, Y, n, warm) {
    for (let i = 0; i < n; i++) {
      if (W.sparks.length > 90) W.sparks.shift();
      W.sparks.push({ X: X + (R() - 0.5) * 4, r, Y: Y + (R() - 0.5) * 3, vY: 3 + R() * 5, vX: (R() - 0.5) * 3, age: 0, life: 0.9 + R() * 0.9, s: 0.5 + R() * 0.8, warm });
    }
  }

  // ---------- できごと ----------
  const SLOTS = [ // ボートの上のカエルの席（ボート基準・右向き）
    { x: 15.5, y: 2.5, layer: 2 },
    { x: -14, y: -8.0, layer: 0 },
    { x: 11.5, y: 1.4, layer: 1 },
    { x: 8.5, y: -8.8, layer: 0 },
    { x: -17, y: 2.0, layer: 1 }
  ];

  function fart(power, auto) {
    const b = W.boat, g = W.girl;
    const tooSoon = W.t - W.lastFart < 0.2;
    if (tooSoon) power *= 0.35;
    if (SFX.ready()) { if (!tooSoon) SFX.fart(power); else SFX.bubbles(2); }
    if (!tooSoon) W.lastFart = W.t;
    const stern = b.X - b.face * 21;
    const n = Math.round(3 + power * 5);
    for (let i = 0; i < n; i++) bubbleAt(stern - b.face * R() * 9, 1 + (R() - 0.5) * 0.24, 0.7 + R() * 1.5 * Math.sqrt(power), R() * 0.5);
    bubbleAt(stern - b.face * 3, 1.01, 1.8 + power * 0.6, 0.05);
    if (power > 1.5) bubbleAt(stern - b.face * 4, 1.02, 3.2, 0.15);
    ripple(stern, 1, 9 + power * 7, 9, 0.6, 1.3);
    later(0.14, () => ripple(stern - b.face * 3, 1.03, 6 + power * 5, 7, 0.4, 1));
    if (W.phase !== 'finale') {
      b.v += b.dir * (8.5 + 6 * power);
      b.v = clamp(b.v, -30, 30);
    }
    b.pv += 0.05 * power; b.hv -= 3.5 * power;
    g.lv += 7 + 7 * power; g.squeeze = 1; g.laugh = 0;
    W.frogs.forEach((f) => { if (f.state === 'ride' && R() < 0.7) f.hv += 5 + R() * 5; });
    W.striders.forEach((s) => { const d = s.X - stern; s.vX += Math.sign(d || 1) * (8 + R() * 8); s.vr += (R() - 0.5) * 0.2; });
    if (!auto) W.lastInput = W.t;
  }

  function triggerStation(st) {
    st.done = true;
    st.flowers.forEach((p, k) => { p.openAt = W.t + 0.15 + k * 0.45; p.ponStep = W.noteStep++; });
    if (st.frog) { const f = st.frog; later(0.7 + R() * 0.5, () => frogJump(f)); }
    for (let k = 0; k < st.striders; k++) {
      W.striders.push({ X: st.X + 10 + R() * 14, r: 0.86 + R() * 0.4, vX: 0, vr: 0, ang: R() * TAU, kick: R() * 0.5, off: W.striders.length, born: W.t });
    }
  }

  function freeSlot() {
    for (let i = 0; i < SLOTS.length; i++) if (!W.frogs.some((f) => f.slot === i)) return i;
    return -1;
  }
  function frogJump(f) {
    if (f.state !== 'pad') return;
    const s = freeSlot();
    if (s < 0) return;
    f.slot = s; f.state = 'jump'; f.t = 0;
    f.jx0 = f.X; f.jr0 = f.r;
    if (SFX.ready()) SFX.croak(f.pitch);
    ripple(f.X, f.r, 4, 6, 0.5, 0.8);
  }

  function startFinale() {
    W.phase = 'finale'; W.finaleT = 0;
    const b = W.boat;
    b.v *= 0.3;
    fart(2.2, true);
    W.bigRing = { R: 2, X: b.X, r: 1 };
    later(0.25, () => { if (SFX.ready()) SFX.bigWave(); });
    // 池じゅうの蓮：波が届いた順にひらく
    let cnt = 0;
    W.plants.forEach((p) => {
      if (p.kind !== 'flower' || p.openAt >= 0) return;
      const d = Math.hypot(p.X - b.X, (p.r - 1) * 100);
      p.openAt = W.t + 0.35 + Math.min(3.6, d / 170);
      p.quiet = cnt++ % 3 !== 0;
    });
    W.frogs.forEach((f) => { if (f.state === 'pad') frogJump(f); });
    cam.zT = V.w / V.h < 1 ? 0.72 : 0.6;
  }

  // ---------- 更新 ----------
  function update(dt) {
    W.t += dt;
    runTimers();
    const t = W.t, b = W.boat, g = W.girl;

    // 放っておいても少しずつ進む（女の子が自分でぷっ）
    if (W.phase !== 'finale' && t - W.lastInput > (W.phase === 'free' ? 9 : 5) && t > W.nextIdle) {
      fart(0.55, true);
      W.nextIdle = t + (W.phase === 'free' ? 9 + R() * 5 : 4.5 + R() * 1.5);
    }
    // 60秒以内に必ず向こう岸へ（追い風）
    if (W.phase === 'journey') {
      const minX = L * clamp((t - 6) / 44, 0, 1);
      if (b.X < minX - 4) b.v = Math.max(b.v, 5 + (minX - b.X) * 0.35);
      b.v += 0.6 * dt; // そよ風
    }
    // ボート
    b.v *= Math.exp(-0.55 * dt);
    b.X += b.v * dt;
    if (W.phase === 'journey') {
      if (b.X > L - 2) { b.X = L - 2; }
      W.stations.forEach((st) => { if (!st.done && b.X > st.X - 24) triggerStation(st); });
      if (b.X >= L - 10) startFinale();
    } else {
      if (b.X > L) { b.X = L; b.v = -Math.abs(b.v) * 0.2; }
      if (b.X < 0) { b.X = 0; b.v = Math.abs(b.v) * 0.2; }
      if (W.phase === 'free') {
        if (b.dir > 0 && b.X > L - 6) b.dir = -1;
        if (b.dir < 0 && b.X < 6) b.dir = 1;
      }
    }
    b.face += clamp(b.dir - b.face, -dt * 2.6, dt * 2.6);
    b.hv += (-55 * b.heave - 5 * b.hv) * dt; b.heave += b.hv * dt;
    b.pv += (-30 * b.pitch - 4 * b.pv) * dt; b.pitch += b.pv * dt;
    // 進むと小さな引き波
    if (Math.abs(b.v) > 4 && R() < dt * Math.abs(b.v) * 0.25) {
      ripple(b.X + b.face * 22, 1 + (R() - 0.5) * 0.06, 5 + R() * 4, 6, 0.35, 0.9);
    }

    // 女の子
    g.lv += (-160 * g.lift - 11 * g.lv) * dt; g.lift += g.lv * dt;
    g.squeeze = Math.max(0, g.squeeze - dt * 2.2);
    if (g.squeeze < 0.4 && g.squeeze > 0) g.laugh = Math.min(1, g.laugh + dt * 6);
    else g.laugh = Math.max(0, g.laugh - dt * 0.8);
    if (t > g.nextBlink) { g.blink = 0.14; g.nextBlink = t + 2 + R() * 3.5; }
    g.blink = Math.max(0, g.blink - dt);
    if (t > g.lookT) { g.lookTarget = R() < 0.35 ? -1 : R() < 0.5 ? 1 : 0; g.lookT = t + 1.5 + R() * 3; }
    g.look += ((g.lookTarget || 0) - g.look) * Math.min(1, dt * 3);
    g.kick += dt * (1.6 + Math.abs(b.v) * 0.05);

    // 花
    for (const p of W.plants) {
      if (p.openAt >= 0 && t >= p.openAt && p.open < 1) {
        if (p.open === 0) {
          if (SFX.ready() && !p.quiet) {
            if (p.ponStep != null) SFX.pon(p.ponStep % 10, 1);
            else if (t - (W.lastPon || 0) > 0.1) { W.lastPon = t; SFX.pon(Math.floor(R() * 10), 0.45); }
          }
          if (!p.quiet || p.r < 2.5) spark(p.X, p.r, p.h + 2, p.ponStep != null ? 7 : 3, true);
          if (p.r < 3) ripple(p.X, p.r, 4, 5, 0.35, 0.8);
        }
        p.open = Math.min(1, p.open + dt / 1.5);
      }
    }

    // カエル
    for (const f of W.frogs) {
      f.croak = Math.max(0, f.croak - dt * 2.5);
      if (t > f.nextCroak) {
        f.nextCroak = t + 4 + R() * 7;
        if (f.state !== 'jump') { f.croakT = 0.9; if (SFX.ready() && (f.state === 'ride' || Math.abs(f.X - b.X) < 120)) SFX.croak(f.pitch); }
      }
      if (f.croakT > 0) { f.croakT -= dt; f.croak = 0.5 + 0.5 * Math.sin(f.croakT * 30); if (f.croakT <= 0) f.croak = 0; }
      f.hv += (-200 * f.hop - 6 * f.hv) * dt; f.hop += f.hv * dt; if (f.hop < 0) { f.hop = 0; f.hv = Math.abs(f.hv) * 0.2; }
      if (f.state === 'jump') {
        f.t += dt / 0.75;
        if (f.t >= 1) { f.state = 'ride'; f.t = 1; if (SFX.ready()) SFX.plop(0.6); b.hv -= 2; }
      }
    }

    // アメンボ
    W.striders.forEach((s, i) => {
      const side = i % 2 ? 1 : -1;
      const tx = b.X - b.face * (8 + (i % 3) * 9) + side * 4;
      const tr = 1 + side * (0.12 + 0.04 * (i % 3)) + (i % 2 ? 0.05 : 0);
      s.kick -= dt;
      if (s.kick <= 0) {
        s.kick = 0.35 + R() * 0.5;
        s.vX += clamp((tx - s.X) * 1.8, -40, 40) + b.v * 0.8 + (R() - 0.5) * 6;
        s.vr += clamp((tr - s.r) * 2.2, -0.5, 0.5) + (R() - 0.5) * 0.06;
        if (R() < 0.3) ripple(s.X, s.r, 1.6, 3, 0.3, 0.5);
      }
      s.vX *= Math.exp(-2.6 * dt); s.vr *= Math.exp(-2.6 * dt);
      s.X += s.vX * dt; s.r = clamp(s.r + s.vr * dt, 0.72, 1.6);
      const sp = Math.hypot(s.vX, s.vr * 100);
      if (sp > 2) s.ang = angLerp(s.ang, Math.atan2(s.vr * 100, s.vX), Math.min(1, dt * 6));
    });

    // 波紋・泡・光
    for (let i = W.ripples.length - 1; i >= 0; i--) {
      const q = W.ripples[i];
      q.R += q.spd * dt * (1 - 0.5 * q.R / q.maxR);
      if (q.R >= q.maxR) W.ripples.splice(i, 1);
    }
    for (let i = W.bubbles.length - 1; i >= 0; i--) {
      const q = W.bubbles[i];
      q.age += dt;
      if (q.age > q.life) {
        W.bubbles.splice(i, 1);
        ripple(q.X, q.r, 1.5 + q.s * 2.4, 4 + q.s * 2, 0.45, 0.7);
        if (SFX.ready() && q.s > 1.2) SFX.bubbles(1, 0, 0.01);
      }
    }
    for (let i = W.sparks.length - 1; i >= 0; i--) {
      const q = W.sparks[i];
      q.age += dt; q.Y += q.vY * dt; q.X += q.vX * dt; q.vY *= Math.exp(-1.2 * dt);
      if (q.age > q.life) W.sparks.splice(i, 1);
    }
    // 魚がはねたような小さな輪（静かな池にも動きを）
    if (R() < dt * 0.45) {
      const rr = 0.8 + R() * 3.5;
      ripple(cam.X + (R() - 0.3) * V.w * rr / cam.z, rr, 3 + R() * 3, 3, 0.35, 0.7);
    }
    // 鳥
    if (SFX.ready() && R() < dt * (W.light > 0.5 ? 0.35 : 0.12)) SFX.chirp();

    // フィナーレ
    if (W.phase === 'finale') {
      W.finaleT += dt;
      const ft = W.finaleT;
      if (W.bigRing) { W.bigRing.R += dt * 170; if (W.bigRing.R > 900) W.bigRing = null; }
      W.light = smooth((ft - 0.3) / 3.2);
      W.flash = Math.max(0, Math.sin(clamp((ft - 0.4) / 2.6, 0, 1) * Math.PI)) * 0.9;
      if (ft > 1.2 && !W.chorded) { W.chorded = true; if (SFX.ready()) SFX.chord(); }
      if (ft > 1.6 && !W.chorus) {
        W.chorus = true;
        W.frogs.forEach((f, i) => later(i * 0.26, () => { f.croakT = 1.2; if (SFX.ready()) SFX.croak(f.pitch); }));
        for (let i = 0; i < 3; i++) W.flies.push(makeFly(i));
      }
      if (ft > 8) {
        W.phase = 'free'; cam.zT = 0.84; b.dir = -1; W.lastInput = t; W.nextIdle = t + 9;
      }
    }
    W.mist = 1 - W.light;
    for (const fl of W.flies) updateFly(fl, dt);

    // カメラ
    cam.z += (cam.zT - cam.z) * (1 - Math.exp(-dt * (W.phase === 'finale' ? 0.9 : 0.6)));
    const focusT = b.face >= 0 ? 0.36 : 0.64;
    cam.focus += (focusT - cam.focus) * (1 - Math.exp(-dt * 1.2));
    let camT = b.X + b.v * 0.35;
    if (W.phase === 'finale') camT = b.X - 70 * smooth(W.finaleT / 3);
    cam.X += (camT - cam.X) * (1 - Math.exp(-dt * 2.2));
  }

  function angLerp(a, b, k) {
    let d = ((b - a + Math.PI) % TAU + TAU) % TAU - Math.PI;
    return a + d * k;
  }

  // ---------- トンボ（フィナーレのあと） ----------
  function makeFly(i) {
    return { X: W.boat.X + (R() - 0.5) * 60, r: 0.9 + R() * 0.8, Y: 14 + R() * 8, tx: 0, tr: 1, tY: 12, hover: 0, i, wing: R() * 10, face: 1 };
  }
  function updateFly(f, dt) {
    f.hover -= dt; f.wing += dt * 60;
    if (f.hover <= 0) {
      f.hover = 0.8 + R() * 1.8;
      f.tx = W.boat.X + (R() - 0.5) * 70; f.tr = 0.8 + R() * 1.0; f.tY = 8 + R() * 14;
    }
    const k = Math.min(1, dt * 3.5);
    const dx = (f.tx - f.X) * k;
    if (Math.abs(dx) > 0.02) f.face = dx > 0 ? 1 : -1;
    f.X += dx; f.r += (f.tr - f.r) * k; f.Y += (f.tY - f.Y) * k;
  }

  // ================= 描画：キャラクター =================
  function limb(pts, w, col) {
    ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(pts[0], pts[1]);
    if (pts.length === 6) ctx.quadraticCurveTo(pts[2], pts[3], pts[4], pts[5]);
    else ctx.lineTo(pts[2], pts[3]);
    ctx.stroke();
  }

  // 女の子（ボート基準、右向き、原点はおしりの位置）
  function drawGirl() {
    const g = W.girl, t = W.t;
    const SKIN = '#f5cfb0', SKIN_D = '#e3b18f', SHIRT = '#5db4e6', SHIRT_D = '#3f93c8', SHORTS = '#2f4a7a';
    const breathe = Math.sin(t * 2.1) * 0.12;
    const lift = Math.max(0, g.lift) * 0.55;
    ctx.save();
    ctx.translate(-3, -lift);
    // 遠い方の足
    const k1 = Math.sin(g.kick) * 0.5, k2 = Math.sin(g.kick + 2.2) * 0.5;
    limb([0.6, -1.3, 2.6, -2.4], 2.0, '#26406c');
    limb([2.6, -2.4, 4.4, -3.0 - k2 * 0.4], 1.7, SKIN_D);
    limb([4.4, -3.0 - k2 * 0.4, 7.4, -1.2 - k2], 1.45, SKIN_D);
    ctx.fillStyle = '#c94a5c';
    ctx.beginPath(); ctx.ellipse(7.9, -1.4 - k2, 0.95, 0.65, -0.3, 0, TAU); ctx.fill();
    // 遠い方の腕（後ろで葉に手をつく）
    limb([-0.4, -6.2, -1.6, -3.4, -2.2, -0.6], 1.15, SKIN_D);
    // からだ
    ctx.fillStyle = SHIRT;
    ctx.beginPath();
    ctx.moveTo(-1.9, -0.9);
    ctx.quadraticCurveTo(-2.4, -4.6, -1.3, -7.4 - breathe);
    ctx.quadraticCurveTo(0.4, -8.3 - breathe, 1.9, -7.3 - breathe);
    ctx.quadraticCurveTo(2.7, -4.4, 2.4, -1.0);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = SHIRT_D;
    ctx.beginPath(); ctx.moveTo(-1.9, -0.9); ctx.quadraticCurveTo(-2.4, -4.6, -1.3, -7.4); ctx.lineTo(-0.6, -7.0); ctx.quadraticCurveTo(-1.4, -4.2, -0.9, -0.9); ctx.closePath(); ctx.fill();
    // 手前の足
    ctx.fillStyle = SHORTS;
    ctx.beginPath(); ctx.ellipse(0.9, -1.5, 2.3, 1.45, -0.12, 0, TAU); ctx.fill();
    limb([1.4, -1.6, 3.0, -2.3], 2.3, SHORTS);
    limb([3.2, -2.3, 4.6, -3.0 - k1 * 0.4], 1.85, SKIN);
    limb([4.6, -3.0 - k1 * 0.4, 7.8, -1.1 - k1], 1.6, SKIN);
    ctx.fillStyle = '#e25a6c';
    ctx.beginPath(); ctx.ellipse(8.3, -1.3 - k1, 1.05, 0.72, -0.3, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.ellipse(8.0, -1.75 - k1, 0.5, 0.18, -0.3, 0, TAU); ctx.fill();
    // 頭
    const tilt = -g.laugh * 0.16 + g.look * 0.08 + Math.sin(t * 0.7) * 0.03;
    ctx.save();
    ctx.translate(0.6, -7.6 - breathe);
    ctx.rotate(tilt);
    const hx = 0.4, hy = -3.2;
    // 髪（後ろ）
    ctx.fillStyle = '#3a271c';
    ctx.beginPath(); ctx.ellipse(hx - 0.4, hy - 0.2, 3.75, 3.85, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.moveTo(hx - 4.0, hy - 0.4); ctx.quadraticCurveTo(hx - 4.3, hy + 2.6, hx - 2.6, hy + 3.4); ctx.lineTo(hx + 0.2, hy + 2.6); ctx.lineTo(hx - 0.6, hy - 0.4); ctx.closePath(); ctx.fill();
    // 顔
    const fg = ctx.createRadialGradient(hx + 1.6, hy - 0.4, 0.5, hx + 0.8, hy + 0.2, 3.4);
    fg.addColorStop(0, '#fbdcc2'); fg.addColorStop(1, SKIN_D);
    ctx.fillStyle = fg;
    ctx.beginPath(); ctx.ellipse(hx + 0.85, hy + 0.35, 2.95, 3.05, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(hx + 3.7, hy + 0.55, 0.38, 0, TAU); ctx.fill();
    // 耳
    ctx.fillStyle = SKIN_D;
    ctx.beginPath(); ctx.ellipse(hx - 0.55, hy + 0.6, 0.6, 0.8, 0, 0, TAU); ctx.fill();
    // 前髪
    ctx.fillStyle = '#3a271c';
    ctx.beginPath();
    ctx.moveTo(hx - 1.2, hy - 3.5);
    ctx.quadraticCurveTo(hx + 3.2, hy - 3.6, hx + 3.55, hy - 1.0);
    ctx.quadraticCurveTo(hx + 2.6, hy - 1.6, hx + 1.9, hy - 0.9);
    ctx.quadraticCurveTo(hx + 1.3, hy - 1.6, hx + 0.2, hy - 1.2);
    ctx.quadraticCurveTo(hx - 0.6, hy - 0.6, hx - 1.0, hy + 0.2);
    ctx.closePath(); ctx.fill();
    // ほっぺ
    ctx.fillStyle = 'rgba(240,120,130,' + (0.38 + g.laugh * 0.2) + ')';
    ctx.beginPath(); ctx.ellipse(hx + 2.3, hy + 1.45, 0.8, 0.5, 0, 0, TAU); ctx.fill();
    // 目
    const ex = hx + 2.55 + g.look * 0.15, ey = hy + 0.15;
    ctx.strokeStyle = '#2a1a14'; ctx.lineWidth = 0.26; ctx.lineCap = 'round';
    if (g.squeeze > 0.35) {
      ctx.beginPath(); ctx.moveTo(ex - 0.45, ey - 0.35); ctx.lineTo(ex + 0.2, ey); ctx.lineTo(ex - 0.45, ey + 0.35); ctx.stroke();
    } else if (g.laugh > 0.3 || g.blink > 0) {
      ctx.beginPath(); ctx.arc(ex, ey + 0.2, 0.42, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
    } else {
      ctx.fillStyle = '#2a1a14';
      ctx.beginPath(); ctx.ellipse(ex, ey, 0.36, 0.48, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(ex + 0.1, ey - 0.18, 0.13, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#2a1a14'; ctx.lineWidth = 0.12;
      ctx.beginPath(); ctx.moveTo(ex - 0.1, ey - 0.5); ctx.lineTo(ex + 0.3, ey - 0.62); ctx.stroke();
    }
    // 口
    const mx = hx + 2.9, my = hy + 1.75;
    if (g.laugh > 0.3) {
      ctx.fillStyle = '#a8333f';
      ctx.beginPath(); ctx.moveTo(mx - 0.6, my - 0.1); ctx.quadraticCurveTo(mx, my + 0.9 * g.laugh, mx + 0.55, my - 0.15); ctx.closePath(); ctx.fill();
    } else if (g.squeeze > 0.35) {
      ctx.fillStyle = '#a8333f';
      ctx.beginPath(); ctx.ellipse(mx, my, 0.22, 0.25, 0, 0, TAU); ctx.fill();
    } else {
      ctx.strokeStyle = '#a8333f'; ctx.lineWidth = 0.2;
      ctx.beginPath(); ctx.arc(mx - 0.05, my - 0.35, 0.45, 0.35 * Math.PI, 0.8 * Math.PI); ctx.stroke();
    }
    // 黄色い帽子（ゴムひもつき）
    ctx.strokeStyle = 'rgba(60,50,40,0.7)'; ctx.lineWidth = 0.13;
    ctx.beginPath(); ctx.moveTo(hx - 0.3, hy - 1.7); ctx.quadraticCurveTo(hx + 0.2, hy + 2.8, hx + 1.8, hy + 3.2); ctx.stroke();
    const hg = ctx.createLinearGradient(0, hy - 6, 0, hy - 1.5);
    hg.addColorStop(0, '#ffd84a'); hg.addColorStop(1, '#e8a910');
    ctx.fillStyle = hg;
    ctx.beginPath(); ctx.ellipse(hx + 0.1, hy - 2.1, 3.85, 3.1, -0.06, Math.PI, TAU); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#d8980c';
    ctx.beginPath(); ctx.ellipse(hx + 0.2, hy - 2.05, 3.9, 0.55, -0.06, 0, TAU); ctx.fill();
    ctx.fillStyle = '#f9c625';
    ctx.beginPath(); ctx.ellipse(hx + 0.6, hy - 1.75, 4.9, 0.95, -0.1, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath(); ctx.ellipse(hx - 0.8, hy - 4.0, 1.3, 0.6, -0.4, 0, TAU); ctx.fill();
    ctx.restore();
    // 手前の腕（ふだんはひざに／笑うと口もとへ）
    const a = Math.max(g.laugh, g.squeeze * 0.6);
    const hxp = lerp(4.6, 3.5, a), hyp = lerp(-3.4, -10.3, a);
    const exb = lerp(2.4, 3.6, a), eyb = lerp(-4.2, -6.2, a);
    limb([0.7, -6.6 - breathe, exb, eyb, hxp, hyp], 1.3, SKIN);
    ctx.fillStyle = SHIRT;
    ctx.beginPath(); ctx.ellipse(0.8, -6.3 - breathe, 1.2, 1.5, 0.3, 0, TAU); ctx.fill();
    ctx.fillStyle = SKIN;
    ctx.beginPath(); ctx.arc(hxp, hyp, 0.78, 0, TAU); ctx.fill();
    ctx.restore();
  }

  // ニホンアマガエル（右向き、原点は足もと）
  function drawFrog(f, x, y, k, face, jump) {
    ctx.save();
    ctx.translate(x, y); ctx.scale(k * face, k);
    const lt = W.light;
    const body = lt > 0.5 ? '#7cc443' : '#6aae3e';
    if (jump) {
      ctx.rotate(-0.5);
      limb([-1.2, -0.8, -3.4, 0.4, -4.6, 1.2], 0.55, '#5c9f33');
      limb([-1.0, -0.5, -3.0, 0.9, -4.2, 1.8], 0.5, '#4f8f2c');
    } else {
      ctx.fillStyle = '#4f8f2c';
      ctx.beginPath(); ctx.ellipse(-0.6, -0.35, 1.5, 0.45, 0, 0, TAU); ctx.fill();
    }
    // からだ
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.moveTo(-1.7, -0.5);
    ctx.quadraticCurveTo(-1.5, -2.0, -0.2, -2.15);
    ctx.quadraticCurveTo(1.3, -2.3, 2.0, -1.2);
    ctx.quadraticCurveTo(1.9, -0.6, 1.1, -0.4);
    ctx.quadraticCurveTo(-0.2, -0.05, -1.7, -0.5);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#eef0cf';
    ctx.beginPath(); ctx.moveTo(1.6, -0.75); ctx.quadraticCurveTo(0.6, -0.15, -1.2, -0.45); ctx.quadraticCurveTo(0.2, -0.55, 1.6, -0.75); ctx.fill();
    // 後ろ足のもも
    if (!jump) {
      ctx.fillStyle = '#62a83a';
      ctx.beginPath(); ctx.ellipse(-0.9, -0.85, 1.05, 0.6, -0.35, 0, TAU); ctx.fill();
    }
    // 目のすじ（アマガエルの茶色い線）
    ctx.strokeStyle = 'rgba(80,62,40,0.75)'; ctx.lineWidth = 0.28; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(1.9, -1.35); ctx.lineTo(-0.1, -1.4); ctx.stroke();
    // 目
    ctx.fillStyle = body;
    ctx.beginPath(); ctx.arc(0.95, -2.05, 0.52, 0, TAU); ctx.fill();
    ctx.fillStyle = '#c9a54a';
    ctx.beginPath(); ctx.arc(1.05, -2.08, 0.36, 0, TAU); ctx.fill();
    ctx.fillStyle = '#111';
    ctx.beginPath(); ctx.ellipse(1.07, -2.08, 0.22, 0.12, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(1.15, -2.22, 0.08, 0, TAU); ctx.fill();
    // 鳴き袋
    if (f.croak > 0.02) {
      const cr = 0.25 + f.croak * 0.75;
      const cg = ctx.createRadialGradient(1.3, -0.75, 0.05, 1.4, -0.6, cr);
      cg.addColorStop(0, '#ffffff'); cg.addColorStop(0.6, '#f6f0c8'); cg.addColorStop(1, 'rgba(225,215,160,0.9)');
      ctx.fillStyle = cg;
      ctx.beginPath(); ctx.arc(1.4, -0.55, cr, 0, TAU); ctx.fill();
    }
    // 前足
    if (!jump) limb([1.0, -0.7, 1.3, -0.05], 0.32, '#5c9f33');
    ctx.restore();
  }

  // アメンボ（水面の上、真上寄りの透視で）
  function drawStrider(s) {
    const r = s.r, sc0 = sc(r);
    const x = sx(s.X, r), y = sy(r);
    if (x < -10 || x > V.w + 10) return;
    const ca = Math.cos(s.ang), sa = Math.sin(s.ang);
    const pt = (fx, fz) => { // 体の向きにそった座標 → 画面
      const wx = fx * ca - fz * sa, wz = fx * sa + fz * ca;
      const rr = r + wz / 100 * 0.95;
      return [x + wx * 0.95 * cam.z / rr, sy(rr)];
    };
    const legs = [[0.7, 0.3, 1.4, 1.0], [0.1, 0.35, 1.6, 3.6], [-0.3, 0.3, -2.6, 3.0]];
    // くぼみ（足の下の影）
    ctx.fillStyle = 'rgba(10,25,30,0.28)';
    for (const [, , ex, ez] of legs) for (const sd of [-1, 1]) {
      const p = pt(ex, ez * sd);
      ctx.beginPath(); ctx.ellipse(p[0], p[1] + 0.25 * sc0, 0.42 * sc0, 0.14 * sc0, 0, 0, TAU); ctx.fill();
    }
    ctx.strokeStyle = 'rgba(60,50,40,0.75)'; ctx.lineWidth = Math.max(0.05, 0.08 * sc0); ctx.lineCap = 'round';
    ctx.beginPath();
    for (const [bx, bz, ex, ez] of legs) for (const sd of [-1, 1]) {
      const a = pt(bx, bz * sd * 0.3), m = pt((bx + ex) * 0.5, ez * sd * 0.55), e = pt(ex, ez * sd);
      ctx.moveTo(a[0], a[1] - 0.5 * sc0); ctx.quadraticCurveTo(m[0], m[1] - 0.6 * sc0, e[0], e[1]);
    }
    ctx.stroke();
    const h = pt(1.0, 0), tl = pt(-1.1, 0);
    ctx.strokeStyle = '#4a3d30'; ctx.lineWidth = 0.3 * sc0;
    ctx.beginPath(); ctx.moveTo(tl[0], tl[1] - 0.5 * sc0); ctx.lineTo(h[0], h[1] - 0.5 * sc0); ctx.stroke();
  }

  // シオカラトンボ
  function drawFly(f) {
    const s = sc(f.r);
    const x = sx(f.X, f.r), y = sy(f.r, f.Y) + Math.sin(W.t * 3 + f.i) * 0.3 * s;
    ctx.save(); ctx.translate(x, y); ctx.scale(s * f.face, s);
    const wv = 0.35 + 0.65 * Math.abs(Math.sin(f.wing));
    ctx.fillStyle = 'rgba(235,245,255,0.35)'; ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 0.06;
    for (const [ox, a] of [[0.1, -0.35], [0.5, -0.2], [0.1, 0.35], [0.5, 0.2]]) {
      ctx.beginPath(); ctx.ellipse(ox - 0.2, -0.5 - 0.6 * wv, 2.4, 0.5 * wv, a * 0.6, 0, TAU);
      ctx.fill(); ctx.stroke();
    }
    ctx.strokeStyle = '#9fb7cf'; ctx.lineWidth = 0.32; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-4.0, 0.25); ctx.stroke();
    ctx.strokeStyle = '#2b3238'; ctx.lineWidth = 0.34;
    ctx.beginPath(); ctx.moveTo(-3.4, 0.22); ctx.lineTo(-4.1, 0.26); ctx.stroke();
    ctx.fillStyle = '#3b4650';
    ctx.beginPath(); ctx.ellipse(0.4, 0, 0.75, 0.45, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#5a9fb0';
    ctx.beginPath(); ctx.arc(1.25, -0.05, 0.42, 0, TAU); ctx.fill();
    ctx.restore();
  }

  // ================= 描画：世界 =================
  function sunPos() {
    const lt = W.light;
    return [V.w * 0.76, V.hy - 1.5 - lt * Math.min(30, V.hy * 0.62)];
  }

  function drawSky() {
    const lt = W.light;
    if (lt < 1) ctx.drawImage(S.bg.dawn.img, 0, 0, V.w, V.h);
    if (lt > 0) { ctx.globalAlpha = lt; ctx.drawImage(S.bg.morning.img, 0, 0, V.w, V.h); ctx.globalAlpha = 1; }
    const [sxp, syp] = sunPos();
    ctx.globalCompositeOperation = 'lighter';
    const gs = 34 + lt * 20 + Math.sin(W.t * 0.4) * 1.5;
    ctx.globalAlpha = 0.45 + 0.25 * lt;
    ctx.drawImage(S.warm.img, sxp - gs, syp - gs, gs * 2, gs * 2);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    if (lt > 0.02) {
      ctx.fillStyle = 'rgba(255,252,236,' + Math.min(1, lt * 1.5) + ')';
      ctx.beginPath(); ctx.arc(sxp, syp, 2.6, 0, TAU); ctx.fill();
    }
  }

  function drawTrees() {
    const lt = W.light, z = cam.z;
    const tw = ART.TREE_W * z;
    let x0 = (V.w * cam.focus - cam.X * z / 8) % tw;
    if (x0 > 0) x0 -= tw;
    const y = sy(8);
    const draw = (sp, a) => {
      if (a <= 0.001) return;
      ctx.globalAlpha = a;
      for (let x = x0; x < V.w; x += tw) ctx.drawImage(sp.img, x, y - sp.ay * z, tw, sp.h * z);
    };
    if (lt < 1) draw(S.trees.dawn, 1);
    draw(S.trees.morning, lt);
    ctx.globalAlpha = 1;
  }

  function drawMist() {
    const a = W.mist;
    if (a < 0.02) return;
    const m = S.mist, z = cam.z;
    const layers = [[V.hy + 2.5 * z, 1.0, 0.9, 1.2, 10], [V.hy + 7 * z, 1.6, 0.55, 2.6, 5]];
    for (const [y, k, al, spd, par] of layers) {
      const w = m.w * k;
      let x0 = (W.t * spd - cam.X * z / par) % w; if (x0 > 0) x0 -= w;
      ctx.globalAlpha = a * al;
      for (let x = x0; x < V.w; x += w) ctx.drawImage(m.img, x, y - m.ay * k, w, m.h * k);
    }
    ctx.globalAlpha = 1;
  }

  function drawWaterLights() {
    const t = W.t, lt = W.light;
    ctx.lineCap = 'round';
    for (const q of W.shimmer) {
      const X = cam.X + ((((q.X - cam.X) % 900) + 900 + 450) % 900) - 450;
      const s = sc(q.r), x = sx(X, q.r);
      if (x < -5 || x > V.w + 5) continue;
      const a = Math.pow(0.5 + 0.5 * Math.sin(t * q.sp + q.ph), 3) * (0.22 + lt * 0.25);
      if (a < 0.02) continue;
      const dx = Math.sin(t * 0.3 + q.ph) * 1.5 * s;
      ctx.strokeStyle = 'rgba(255,255,255,' + a.toFixed(3) + ')';
      ctx.lineWidth = 0.18 * s;
      const y = sy(q.r);
      ctx.beginPath(); ctx.moveTo(x + dx, y); ctx.lineTo(x + dx + q.len * s, y); ctx.stroke();
    }
    // 朝日の光の道
    if (lt > 0.01) {
      const [sxp] = sunPos();
      ctx.globalCompositeOperation = 'lighter';
      for (const q of W.glitter) {
        const y = V.hy + 3 * cam.z + q.d * (V.h - V.hy) * 0.8;
        const spread = 2 + q.d * 18;
        const x = sxp + q.dx * spread * 2;
        const a = lt * Math.pow(0.5 + 0.5 * Math.sin(t * q.sp + q.ph), 6) * 0.7;
        if (a < 0.03) continue;
        const k = 0.5 + q.d * 1.6;
        ctx.globalAlpha = a;
        ctx.drawImage(S.warm.img, x - k * 1.6, y - k * 0.35, k * 3.2, k * 0.7);
      }
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    }
  }

  function drawShores() {
    const lt = W.light;
    const rMin = V.cam * cam.z / (V.h - V.hy) * 0.95;
    for (const side of [-1, 1]) {
      const pts = [];
      for (let r = 8; r >= rMin; r /= 1.12) pts.push([sx(shoreEdge(side, r), r), sy(r)]);
      pts.push([sx(shoreEdge(side, rMin), rMin), V.h + 1]);
      const ex = side < 0 ? -2 : V.w + 2;
      if (side < 0 ? pts.every((p) => p[0] < 0) : pts.every((p) => p[0] > V.w)) continue;
      ctx.beginPath(); ctx.moveTo(ex, sy(8));
      pts.forEach((p) => ctx.lineTo(p[0], p[1]));
      ctx.lineTo(ex, V.h + 1); ctx.closePath();
      const gr = ctx.createLinearGradient(0, V.hy, 0, V.h);
      gr.addColorStop(0, ART.mix('#62775a', '#8ab65a', lt));
      gr.addColorStop(1, ART.mix('#3f5a35', '#4f8a3a', lt));
      ctx.fillStyle = gr; ctx.fill();
      // ぬれた土の縁
      ctx.strokeStyle = 'rgba(55,45,30,0.55)'; ctx.lineWidth = 0.7; ctx.lineJoin = 'round';
      ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.lineWidth = 0.3;
      ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p[0] - side * 0.6, p[1] + 0.2) : ctx.moveTo(p[0] - side * 0.6, p[1] + 0.2)); ctx.stroke();
    }
  }

  function drawRipple(q) {
    const s = sc(q.r);
    const x = sx(q.X, q.r);
    const rx = q.R * s;
    if (x + rx < 0 || x - rx > V.w) return;
    const ry = rx * 0.28 / q.r, y = sy(q.r);
    const f = q.R / q.maxR, a = q.a * (1 - f) * (1 - f);
    if (a < 0.01) return;
    ctx.lineWidth = Math.max(0.05, 0.28 * s * q.w);
    ctx.strokeStyle = 'rgba(255,255,255,' + a.toFixed(3) + ')';
    ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, TAU); ctx.stroke();
    ctx.strokeStyle = 'rgba(10,35,40,' + (a * 0.6).toFixed(3) + ')';
    ctx.beginPath(); ctx.ellipse(x, y + 0.25 * s * q.w * 0.3 + ry * 0.04, rx * 0.97, ry * 0.97, 0, 0, TAU); ctx.stroke();
  }

  function drawBigRing() {
    const q = W.bigRing; if (!q) return;
    const a = 0.75 * (1 - q.R / 900);
    ctx.lineCap = 'round';
    for (const [w, al] of [[2.6, 0.16], [0.6, 0.55]]) {
      ctx.strokeStyle = 'rgba(255,250,230,' + (a * al).toFixed(3) + ')';
      ctx.lineWidth = w;
      ctx.beginPath();
      let pen = false;
      for (let i = 0; i <= 96; i++) {
        const an = i / 96 * TAU;
        const r = q.r + Math.sin(an) * q.R / 100;
        if (r < 0.28) { pen = false; continue; }
        const x = sx(q.X + Math.cos(an) * q.R, r), y = sy(r);
        if (!pen) { ctx.moveTo(x, y); pen = true; } else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  }

  function drawBubble(q) {
    if (q.age < 0) return;
    const s = sc(q.r);
    const grow = Math.min(1, q.age / 0.14);
    const k = q.s * s * grow * (1 + 0.06 * Math.sin(W.t * 14 + q.wob));
    const sp = S.bubble, x = sx(q.X, q.r), y = sy(q.r);
    ctx.drawImage(sp.img, x - sp.ax * k, y - sp.ay * k * 0.92, sp.w * k, sp.h * k * 0.92);
  }

  function plantSway(p) {
    return Math.sin(W.t * p.sway + p.ph) * 0.55 + Math.sin(W.t * 0.37 + p.ph * 2) * 0.4;
  }

  function drawPlantBody(p, x0, y0, s) {
    const h = p.h;
    const sw = plantSway(p) * s * (h / 16);
    const xt = x0 + sw, yt = sy(p.r, h);
    ctx.strokeStyle = '#5b7636'; ctx.lineWidth = Math.max(0.06, 0.34 * s); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(x0 + sw * 0.1, (y0 + yt) / 2, xt, yt); ctx.stroke();
    if (p.kind === 'flower') {
      const o = ease(p.open);
      const fr = S.flowers[Math.round(o * (FLOWER_FRAMES - 1))];
      let k = s * p.size;
      if (p.openAt >= 0) { const bt = (W.t - p.openAt - 1.3) / 0.5; if (bt > 0 && bt < 1) k *= 1 + 0.07 * Math.sin(bt * Math.PI); }
      ctx.drawImage(fr.img, xt - fr.ax * k, yt - fr.ay * k, fr.w * k, fr.h * k);
    } else {
      const sp = S.stand[p.v], k = s * p.size;
      ctx.drawImage(sp.img, xt - sp.ax * k, yt - sp.ay * k, sp.w * k, sp.h * k);
    }
  }

  function drawPlant(p) {
    const s = sc(p.r), x0 = sx(p.X, p.r), y0 = sy(p.r);
    if (p.kind === 'floatL' || p.kind === 'floatW') {
      const sp = (p.kind === 'floatW' ? S.floatW : S.floatL)[p.v];
      const kx = s * p.size, ky = kx * 0.28 / p.r;
      const bob = Math.sin(W.t * 1.1 + p.ph) * 0.08 * s;
      ctx.drawImage(sp.img, x0 - sp.ax * kx, y0 - sp.ay * ky + bob, sp.w * kx, sp.h * ky);
      return;
    }
    if (p.r < 2.1) { // 水に映る影
      const P = V.U * V.dpr;
      ctx.setTransform(P, 0, 0, -P * 0.85, 0, y0 * P * 1.85);
      ctx.globalAlpha = 0.15;
      drawPlantBody(p, x0, y0, s);
      ctx.globalAlpha = 1;
      ctx.setTransform(P, 0, 0, P, 0, 0);
    }
    drawPlantBody(p, x0, y0, s);
  }

  function drawReed(q) {
    const s = sc(q.r) * q.size, sp = q.tree ? S.tree[q.v] : q.bush ? S.bush[q.v] : S.reeds[q.v];
    const x = sx(q.X, q.r), y = sy(q.r);
    const sw = Math.sin(W.t * 0.9 + q.X) * (q.tree ? 0.006 : q.bush ? 0 : 0.02);
    ctx.save(); ctx.translate(x, y); ctx.rotate(sw); ctx.scale(q.flip ? -s : s, s);
    ctx.drawImage(sp.img, -sp.ax, -sp.ay, sp.w, sp.h);
    ctx.restore();
  }

  function boatPose() {
    const b = W.boat, s = cam.z;
    return { x: sx(b.X, 1), y: sy(1) + b.heave * s * 0.5 + Math.sin(W.t * 1.25) * 0.22 * s, s, rot: -b.pitch * Math.sign(b.face || 1) + Math.sin(W.t * 0.9) * 0.008, f: b.face };
  }

  function drawBoatWater() {
    const p = boatPose(), B = ART.BOAT;
    ctx.save(); ctx.translate(p.x, p.y); ctx.scale(p.s, p.s);
    ctx.fillStyle = 'rgba(8,25,25,0.26)';
    ctx.beginPath(); ctx.ellipse(0, B.RY * 0.5, B.R * 1.04, B.RY * 1.08, 0, 0, TAU); ctx.fill();
    // 赤い縁の映り込み
    ctx.translate(0, 2 * B.RY); ctx.scale(p.f, -0.8);
    ctx.globalAlpha = 0.28;
    const fr = S.boat.front;
    ctx.drawImage(fr.img, -fr.ax, -fr.ay, fr.w, fr.h);
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  function frogsInLayer(layer, sideFace) {
    for (const f of W.frogs) {
      if (f.state !== 'ride') continue;
      const sl = SLOTS[f.slot];
      if (sl.layer !== layer) continue;
      drawFrog(f, sl.x, sl.y - f.hop * 0.4, 1.15, 1, false);
    }
  }

  function drawBoat() {
    const p = boatPose(), bk = S.boat.back, fr = S.boat.front;
    ctx.save();
    ctx.translate(p.x, p.y); ctx.scale(p.s, p.s); ctx.rotate(p.rot);
    ctx.scale(Math.abs(p.f) < 0.08 ? 0.08 * Math.sign(p.f || 1) : p.f, 1);
    ctx.drawImage(bk.img, -bk.ax, -bk.ay, bk.w, bk.h);
    frogsInLayer(0);
    drawGirl();
    frogsInLayer(1);
    ctx.drawImage(fr.img, -fr.ax, -fr.ay, fr.w, fr.h);
    frogsInLayer(2);
    ctx.restore();
  }

  function slotScreen(slot) {
    const p = boatPose(), sl = SLOTS[slot];
    const lx = sl.x * p.f, ly = sl.y;
    const c = Math.cos(p.rot), s = Math.sin(p.rot);
    return [p.x + (lx * c - ly * s) * p.s, p.y + (lx * s + ly * c) * p.s, p.s];
  }

  const drawList = [];
  function render() {
    const P = V.U * V.dpr;
    ctx.setTransform(P, 0, 0, P, 0, 0);
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    drawSky();
    drawTrees();
    drawMist();
    drawWaterLights();
    // 水面のもの（岸より先に描いて、陸に重ならないように）
    drawBoatWater();
    for (const q of W.ripples) drawRipple(q);
    drawBigRing();
    for (const q of W.bubbles) drawBubble(q);
    for (const s of W.striders) drawStrider(s);
    drawShores();
    // 奥から順に
    drawList.length = 0;
    for (const p of W.plants) {
      const s = sc(p.r), x = sx(p.X, p.r);
      if (x < -16 * s || x > V.w + 16 * s) continue;
      if (sy(p.r) - (p.h || 0) * s - 12 * s > V.h) continue;
      if (sy(p.r) > V.h + 14 * s) continue;
      drawList.push({ r: p.r, k: 0, o: p });
    }
    for (const q of W.reedsList) {
      const x = sx(q.X, q.r), s = sc(q.r) * q.size, hw = q.tree ? 22 : 10;
      if (x < -hw * s || x > V.w + hw * s) continue;
      drawList.push({ r: q.r, k: 1, o: q });
    }
    for (const f of W.frogs) if (f.state === 'pad') drawList.push({ r: f.r - 0.001, k: 2, o: f });
    for (const f of W.flies) drawList.push({ r: f.r, k: 4, o: f });
    drawList.push({ r: 1, k: 3, o: null });
    drawList.sort((a, b) => b.r - a.r);
    for (const d of drawList) {
      if (d.k === 0) drawPlant(d.o);
      else if (d.k === 1) drawReed(d.o);
      else if (d.k === 2) { const f = d.o, s = sc(f.r); drawFrog(f, sx(f.X, f.r), sy(f.r) - 0.15 * s - f.hop * s * 0.4, s * 0.95, f.face, false); }
      else if (d.k === 3) drawBoat();
      else drawFly(d.o);
    }
    // 跳んでいるカエル
    for (const f of W.frogs) {
      if (f.state !== 'jump') continue;
      const a = [sx(f.jx0, f.jr0), sy(f.jr0), sc(f.jr0)], b = slotScreen(f.slot);
      const tt = f.t, e = ease(tt);
      const x = lerp(a[0], b[0], e), y = lerp(a[1], b[1], e) - Math.sin(tt * Math.PI) * 9 * cam.z;
      drawFrog(f, x, y, lerp(a[2] * 0.95, b[2] * 1.15, e), W.boat.face >= 0 ? 1 : -1, true);
    }
    // 光の粒
    if (W.sparks.length) {
      ctx.globalCompositeOperation = 'lighter';
      for (const q of W.sparks) {
        const s = sc(q.r), f = q.age / q.life;
        const k = q.s * s * (1 - f * 0.5);
        ctx.globalAlpha = Math.max(0, Math.sin(f * Math.PI)) * 0.9;
        const sp = q.warm ? S.warm : S.glow;
        ctx.drawImage(sp.img, sx(q.X, q.r) - k, sy(q.r, q.Y) - k, k * 2, k * 2);
      }
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    }
    // 明け方の青い空気
    const lt = W.light;
    if (lt < 1) { ctx.fillStyle = 'rgba(52,56,96,' + (0.16 * (1 - lt)).toFixed(3) + ')'; ctx.fillRect(0, V.hy - 2, V.w, V.h); }
    // 朝日がさしこむ
    if (W.flash > 0.01) {
      const [sxp, syp] = sunPos();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = W.flash * 0.5;
      ctx.save(); ctx.translate(sxp, syp); ctx.rotate(W.t * 0.03);
      const rs = Math.max(V.w, V.h) * 1.3;
      ctx.drawImage(S.rays.img, -rs, -rs, rs * 2, rs * 2);
      ctx.restore();
      ctx.globalAlpha = W.flash * 0.25;
      ctx.drawImage(S.warm.img, sxp - rs * 0.6, syp - rs * 0.6, rs * 1.2, rs * 1.2);
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    }
  }

  // ================= 入力 =================
  const pointers = new Map();
  function tapAt(x, y) {
    W.firstInput = true;
    fart(1, false);
    const w = unproject(x, y);
    if (w) {
      ripple(w.X, w.r, 5, 8, 0.5, 1);
      // カエルの近くをさわると鳴く
      for (const f of W.frogs) {
        let fx, fy;
        if (f.state === 'ride') { const p = slotScreen(f.slot); fx = p[0]; fy = p[1]; }
        else { fx = sx(f.X, f.r); fy = sy(f.r); }
        if (Math.hypot(fx - x, fy - y) < 6 * cam.z) { f.croakT = 0.9; f.hv += 8; if (SFX.ready()) SFX.croak(f.pitch); }
      }
    }
  }
  cv.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    SFX.unlock();
    const x = e.clientX / V.U, y = e.clientY / V.U;
    pointers.set(e.pointerId, { lx: x, ly: y });
    try { cv.setPointerCapture(e.pointerId); } catch (er) {}
    tapAt(x, y);
  }, { passive: false });
  cv.addEventListener('pointermove', (e) => {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    const x = e.clientX / V.U, y = e.clientY / V.U;
    const d = Math.hypot(x - p.lx, y - p.ly);
    if (d < 1.6) return;
    p.lx = x; p.ly = y;
    W.lastInput = W.t;
    const w = unproject(x, y);
    if (w) {
      ripple(w.X, w.r, 3 + Math.min(d, 6), 7, 0.5, 0.9);
      if (R() < 0.3) bubbleAt(w.X, w.r, 0.4 + R() * 0.4, 0);
    }
    if (W.phase !== 'finale') {
      const b = W.boat;
      b.v = clamp(b.v + b.dir * Math.min(d, 8) * 0.32, -30, 30);
      b.hv -= 0.3;
    }
    SFX.swish(d / 8);
  }, { passive: true });
  const up = (e) => { pointers.delete(e.pointerId); SFX.unlock(); };
  cv.addEventListener('pointerup', up);
  cv.addEventListener('pointercancel', (e) => pointers.delete(e.pointerId));
  // iOS で確実に音を出すため、ほかのジェスチャーでも unlock
  ['touchstart', 'touchend', 'mousedown', 'click', 'keydown'].forEach((ev) =>
    window.addEventListener(ev, () => SFX.unlock(), { passive: true }));
  document.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
  document.addEventListener('gesturestart', (e) => e.preventDefault());
  document.addEventListener('dblclick', (e) => e.preventDefault());
  document.addEventListener('contextmenu', (e) => e.preventDefault());
  document.addEventListener('visibilitychange', () => { if (document.hidden) SFX.suspend(); else SFX.resume(); });

  // ================= ループ =================
  let last = 0, slowT = 0, frameAvg = 16;
  function frame(ts) {
    requestAnimationFrame(frame);
    let dt = last ? (ts - last) / 1000 : 0.016;
    last = ts;
    if (dt > 0.25) dt = 0.016; // 復帰直後
    dt = Math.min(dt, 0.05);
    frameAvg = frameAvg * 0.95 + dt * 1000 * 0.05;
    // 重いときは解像度を少し下げる
    if (frameAvg > 24 && W.t > 3) { slowT += dt; if (slowT > 2.5 && dprCap > 1.2) { dprCap = Math.max(1.2, Math.min(dprCap, V.dpr) - 0.35); slowT = 0; resize(); } }
    else slowT = 0;
    update(dt);
    render();
  }

  let rzT = 0;
  window.addEventListener('resize', () => { clearTimeout(rzT); rzT = setTimeout(resize, 120); });
  resize();
  buildWorld();
  W.lastInput = 0;
  // テスト・撮影用のフック
  window.__e07 = {
    W, cam, V,
    step(sec, fps) { const d = 1 / (fps || 30); for (let i = 0; i < sec / d; i++) update(d); render(); },
    tap(x, y) { tapAt(x == null ? V.w * 0.5 : x, y == null ? V.h * 0.7 : y); },
    render
  };
  requestAnimationFrame(frame);
})();
