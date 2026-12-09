'use strict';
(function () {
  const E3 = window.E3, A = E3.audio, S = E3.spr;
  const clamp = E3.clamp, lerp = E3.lerp, smooth = E3.smooth, ease = E3.ease, hash = E3.hash, TAU = E3.TAU;
  const VH0 = 900; // world units visible vertically at zoom 1
  const CRUISE = 150;
  const MT_TOP = -495, MID_TOP = -426;
  const params = new URLSearchParams(location.search);
  const LOCKQ = params.has('hq');

  const cv = document.getElementById('c');
  const ctx = cv.getContext('2d', { alpha: false });
  let W = 2, H = 2, dpr = 1, quality = 1, pxScale = 1;
  let pats = null;
  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cw = Math.max(1, window.innerWidth), ch = Math.max(1, window.innerHeight);
    const budget = Math.min(1, Math.sqrt(3.4e6 / (cw * ch * dpr * dpr)));
    W = Math.max(2, Math.round(cw * dpr * quality * budget));
    H = Math.max(2, Math.round(ch * dpr * quality * budget));
    pxScale = dpr * quality * budget;
    cv.width = W;
    cv.height = H;
    cv.style.width = cw + 'px';
    cv.style.height = ch + 'px';
    pats = null;
  }
  function patterns() {
    if (!pats) pats = { dirt: ctx.createPattern(S.dirt, 'repeat'), meadow: ctx.createPattern(S.meadow, 'repeat') };
    return pats;
  }

  /* ================= state ================= */
  const world = new E3.World();
  const LANES = [
    { off: 62, sc: 1 },
    { off: 14, sc: 0.93 },
    { off: -36, sc: 0.87 },
    { off: -84, sc: 0.82 },
  ];
  const DEFS = [
    { type: 'girl', lane: 0, dx: 0, pitch: 215 },
    { type: 'rabbit', lane: 1, dx: 330, pitch: 300 },
    { type: 'pig', lane: 2, dx: -250, pitch: 132 },
    { type: 'dog', lane: 3, dx: 150, pitch: 182 },
  ];
  const karts = DEFS.map(function (d, i) {
    return {
      i: i, type: d.type, lane: d.lane, off: LANES[d.lane].off, sc: LANES[d.lane].sc, dx: d.dx, pitch: d.pitch,
      x: d.dx * 0.55, prevX: d.dx * 0.55, v: 0, air: false, y: 0, vx: 0, vy: 0,
      tilt: 0, spring: 0, springV: 0, wheel: 0,
      charge: 0, big: 0, bellyD: 0, bellyV: 0,
      faceState: 'normal', faceT: 0, faceKind: 'happy', blinkT: 1.2 + i * 0.9, blink: 0,
      armsUp: 0, lean: 0, tremble: 0, jolt: 0, joltV: 0, phase: i * 1.7 + 0.3,
      puCd: 2 + i * 0.8, echoAt: -1, echoS: 0, airBoostF: 1, autoCharging: false,
    };
  });
  const girl = karts[0];

  const G = {
    t: 0, idle: 0, girlIdle: 0, pace: 150, touched: false, press: null, hold: null,
    bigDone: false, bigFlight: false, flightT: 0, apex: false, boomAt: -1,
    offS: 1, wind: 0, alt: 0, hintA: 0,
    cam: { x: 420, y: -154, zoom: 1, F: 0.74, shake: 0 },
    ripples: [], birds: [],
    bfly: [
      { x: 520, dy: -60, h: 70, ph: 0.3, col: 0, vx: 26 },
      { x: 1250, dy: 40, h: 110, ph: 2.1, col: 1, vx: 18 },
      { x: 2100, dy: -130, h: 60, ph: 4.0, col: 0, vx: 34 },
    ],
    cshadow: [
      { x: 900, w: 1800 },
      { x: 4200, w: 2400 },
    ],
    farClouds: [
      { x: -900, y: -560, w: 520, v: 0 },
      { x: 300, y: -640, w: 380, v: 1 },
      { x: 1500, y: -540, w: 600, v: 2 },
      { x: 2600, y: -690, w: 420, v: 3 },
      { x: 3700, y: -580, w: 500, v: 1 },
    ],
  };
  const P = []; // puffs (drawn per lane, just behind each kart)
  const FX = []; // seeds, petals, grass bits, rings (drawn over the karts)

  /* ================= helpers ================= */
  function wheelY(k) {
    return k.air ? k.y : world.groundY(k.x) + k.off;
  }
  function seatY(k) {
    return wheelY(k) - 56 * k.sc;
  }
  function local(k, lx, ly) {
    const sx = k.x, sy = seatY(k);
    const c = Math.cos(k.tilt), s = Math.sin(k.tilt);
    lx *= k.sc;
    ly = (ly + k.spring) * k.sc;
    return { x: sx + lx * c - ly * s, y: sy + lx * s + ly * c };
  }
  function speedOf(k) {
    return k.air ? k.vx : k.v;
  }
  function viewW() {
    return (VH0 / G.cam.zoom) * (W / H);
  }
  function panOf(k) {
    return clamp(((k.x - G.cam.x) / (viewW() * 0.5)) * 0.6, -0.7, 0.7);
  }
  function aspectF() {
    return clamp(W / H / 1.33, 0.55, 1.15);
  }
  function addPuff(o) {
    if (P.length > 180) P.splice(0, 10);
    P.push(o);
  }
  function addFx(o) {
    if (FX.length > 240) FX.splice(0, 10);
    FX.push(o);
  }

  /* ================= the "pu" ================= */
  function emitPuffs(k, s, n, vBase) {
    const p = local(k, -118, -12);
    for (let i = 0; i < n; i++) {
      const sz = k.sc * (0.7 + Math.random() * 0.6);
      addPuff({
        lane: k.lane, x: p.x + (Math.random() - 0.5) * 14, y: p.y + (Math.random() - 0.5) * 14,
        vx: vBase * 0.35 - (110 + 300 * s) * (0.5 + Math.random() * 0.7),
        vy: (Math.random() - 0.65) * 140 * s - 10,
        r0: (12 + 16 * s) * sz, r1: (46 + 130 * s) * sz,
        age: 0, life: 0.55 + 1.0 * s + Math.random() * 0.4, a0: 0.9,
        spr: S.puff[k.i], drag: 2.6, g: -14,
      });
    }
  }
  function doPu(k, c, echo) {
    const s = clamp(c, 0.15, 1);
    const vBase = speedOf(k);
    const fresh = clamp((G.t - (k.lastPu || -9)) / 0.45, 0.3, 1);
    k.lastPu = G.t;
    if (k.air) {
      const up = (170 + 280 * s) * k.airBoostF;
      k.vy = Math.min(k.vy, -up);
      k.airBoostF *= 0.8;
      k.vx += 45 * s;
    } else {
      k.v += (160 + 640 * s) * fresh;
      k.springV -= 70 * s;
    }
    k.faceT = 0.55 + 0.45 * s;
    k.faceKind = 'happy';
    k.joltV += 5 + 5 * s;
    emitPuffs(k, s, 2 + Math.round(5 * s), vBase);
    A.fart({ size: s, pitch: k.pitch, pan: panOf(k), vol: k === girl ? 1 : 0.7 });
    if (k === girl) {
      blowClocks(girl.x - 460, girl.x - 20);
      G.girlIdle = 0;
    }
    if (echo) {
      for (let i = 1; i < 4; i++) {
        const a = karts[i];
        if (a.echoAt > 0) continue;
        a.echoAt = G.t + 0.16 + 0.13 * i + Math.random() * 0.08;
        a.echoS = s * (0.55 + 0.35 * Math.random());
      }
    }
  }
  function blowClocks(xa, xb) {
    const i0 = Math.floor(xa / world.CH), i1 = Math.floor(xb / world.CH);
    let any = false;
    for (let i = i0; i <= i1; i++) {
      const ch = world.chunk(i);
      for (const cl of ch.clocks) {
        if (cl.blown || cl.x < xa || cl.x > xb) continue;
        cl.blown = true;
        any = true;
        const hx = cl.x + 1, hy = world.groundY(cl.x) + 116 + cl.dy - 76 * cl.s;
        for (let j = 0; j < 14; j++) {
          addFx({
            kind: 'seed', x: hx + (Math.random() - 0.5) * 20, y: hy + (Math.random() - 0.5) * 20,
            vx: 20 + Math.random() * 140, vy: -30 - Math.random() * 90,
            age: 0, life: 5 + Math.random() * 3, ph: Math.random() * 6, s: 0.8 + Math.random() * 0.5,
          });
        }
      }
    }
    if (any) A.blow();
  }

  /* ================= input ================= */
  const active = new Set();
  function toWorld(clientX, clientY) {
    const sc = (H / VH0) * G.cam.zoom;
    const X = clientX * pxScale, Y = clientY * pxScale;
    return { x: G.cam.x + (X - W / 2) / sc, y: G.cam.y + (Y - H / 2) / sc };
  }
  function hitKart(wx, wy) {
    for (let i = 0; i < 4; i++) {
      const k = karts[i];
      const dx = (wx - k.x) / k.sc, dy = (wy - seatY(k)) / k.sc;
      if (dx > -95 && dx < 95 && dy > -175 && dy < 60) return k;
    }
    return null;
  }
  function onDown(e) {
    if (e.cancelable) e.preventDefault();
    A.unlock();
    active.add(e.pointerId);
    G.touched = true;
    G.idle = 0;
    G.ripples.push({ x: e.clientX * pxScale, y: e.clientY * pxScale, age: 0 });
    if (G.ripples.length > 8) G.ripples.shift();
    if (G.hold) {
      G.hold.req = true;
      return;
    }
    if (G.press) release();
    const w = toWorld(e.clientX, e.clientY);
    const k = hitKart(w.x, w.y) || girl;
    if (girl.autoCharging) {
      girl.autoCharging = false;
      if (k !== girl) girl.charge = 0;
    }
    G.press = { k: k };
    A.chargeStart(k.pitch / 200);
  }
  function onUp(e) {
    if (!active.has(e.pointerId)) return;
    active.delete(e.pointerId);
    A.unlock();
    if (G.hold) {
      G.hold.req = true;
      return;
    }
    if (G.press) release();
  }
  function release() {
    const k = G.press.k;
    const c = Math.max(k.charge, 0.18);
    G.press = null;
    A.chargeStop();
    k.charge = 0;
    doPu(k, c, k === girl);
  }
  cv.addEventListener('pointerdown', onDown, { passive: false });
  window.addEventListener('pointerup', onUp, { passive: true });
  window.addEventListener('pointercancel', onUp, { passive: true });
  const unlockOnly = function () {
    A.unlock();
  };
  window.addEventListener('touchend', unlockOnly, { passive: true });
  window.addEventListener('click', unlockOnly, { passive: true });
  document.addEventListener('touchstart', function (e) {
    if (e.cancelable) e.preventDefault();
  }, { passive: false });
  document.addEventListener('touchmove', function (e) {
    if (e.cancelable) e.preventDefault();
  }, { passive: false });
  document.addEventListener('gesturestart', function (e) {
    e.preventDefault();
  });
  document.addEventListener('contextmenu', function (e) {
    e.preventDefault();
  });
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) A.suspend();
    last = 0;
  });

  /* ================= hills ================= */
  function startHold() {
    G.hold = { t: 0, req: false };
    girl.v = 0;
    if (G.press) {
      A.chargeStop();
      G.press.k.charge = 0;
      G.press = null;
    }
    girl.autoCharging = false;
    A.rumbleStart();
    A.setBgm(0.2);
  }
  function holdUpdate(dt) {
    const hd = G.hold;
    hd.t += dt;
    const B = world.big;
    for (const k of karts) {
      const tx = k === girl ? B.xc : B.xc + k.dx * 0.42;
      const nx = k.x + (tx - k.x) * ease(dt, 4);
      k.wheel += (nx - k.x) / 25;
      k.x = nx;
      k.v = 0;
    }
    if ((hd.req && hd.t > 0.45) || hd.t > 2.0) boom();
  }
  function boom() {
    const B = world.big;
    G.hold = null;
    G.bigDone = true;
    G.bigFlight = true;
    G.flightT = 0;
    G.apex = false;
    G.boomAt = G.t;
    if (G.press) {
      A.chargeStop();
      G.press.k.charge = 0;
      G.press = null;
    }
    A.rumbleStop();
    A.boom();
    A.setBgm(1);
    const VY = [1090, 1125, 1065, 1110];
    const VX = [610, 690, 540, 660];
    for (const k of karts) {
      const p = local(k, -100, 0);
      for (let i = 0; i < 6; i++) {
        const a = Math.PI * (0.55 + Math.random() * 0.75);
        const sp = 120 + Math.random() * 380;
        addPuff({
          lane: k.lane, x: p.x + (Math.random() - 0.5) * 60, y: p.y + (Math.random() - 0.3) * 50,
          vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.6 + 40,
          r0: 40 * k.sc, r1: (170 + Math.random() * 110) * k.sc,
          age: 0, life: 1.8 + Math.random() * 0.9, a0: 0.95, spr: S.puff[k.i], drag: 2.2, g: -10,
        });
      }
      k.air = true;
      k.y = world.groundY(k.x) + k.off;
      k.vy = -160;
      k.vyT = -VY[k.i];
      k.thrust = 0.34;
      k.vx = 120;
      k.vxT = VX[k.i];
      k.big = 0;
      k.charge = 0;
      k.bellyV = -9;
      k.airBoostF = 1;
      k.faceT = 0.9;
      k.faceKind = 'happy';
      k.joltV += 9;
      k.echoAt = -1;
    }
    // the blast spreading along the hilltop
    for (let i = 0; i < 11; i++) {
      const x = B.xc - 620 + (i / 10) * 900 + (Math.random() - 0.5) * 80;
      addPuff({
        lane: i % 2 ? 0 : 3, x: x, y: world.groundY(x) + 20 + Math.random() * 90,
        vx: (x - B.xc) * 0.6 + (Math.random() - 0.5) * 120, vy: -30 - Math.random() * 60,
        r0: 60, r1: 250 + Math.random() * 130, age: 0, life: 2.2 + Math.random() * 0.8, a0: 0.85,
        spr: S.puff[i % 4], drag: 1.6, g: -8,
      });
    }
    addFx({ kind: 'ring', x: B.xc, y: world.groundY(B.xc) + 10, age: 0, life: 0.9, rx: 1150, ry: 260 });
    const PET = ['#ffffff', '#ffd6e4', '#ffe45c', '#fff3a8', '#f7b8cf'];
    for (let i = 0; i < 46; i++) {
      const x = B.xc - 500 + Math.random() * 800;
      const green = i % 3 === 0;
      addFx({
        kind: 'petal', x: x, y: world.groundY(x) - Math.random() * 60,
        vx: 120 + Math.random() * 620, vy: -220 - Math.random() * 520,
        rot: Math.random() * 6, vr: (Math.random() - 0.5) * 10, age: 0, life: 6 + Math.random() * 4,
        col: green ? '#6fae4a' : PET[i % PET.length], w: green ? 3 : 6, h: green ? 11 : 4.5, ph: Math.random() * 6,
      });
    }
    blowClocks(B.xc - 1800, B.xc + 700);
    G.cam.shake = 1;
  }
  function launchSmall(k) {
    const vBase = speedOf(k);
    k.air = true;
    k.y = world.groundY(k.x) + k.off;
    k.vy = -(560 + Math.random() * 60);
    k.vx = Math.max(k.v, 260) + 60;
    k.airBoostF = 1;
    k.big = 0;
    k.faceT = 0.8;
    k.faceKind = 'happy';
    k.joltV += 7;
    emitPuffs(k, 0.85, 7, vBase);
    A.fart({ size: 0.82, pitch: k.pitch, pan: panOf(k), vol: k === girl ? 0.95 : 0.6 });
  }
  function hills(dt) {
    const h = world.hillNear(girl.x);
    let offS = 1;
    if (h) {
      const a = smooth((girl.x - (h.x0 - 700)) / 700);
      const b = smooth((girl.x - (h.xc + h.Ld * 0.35)) / 900);
      offS = 1 - 0.7 * a * (1 - b);
    }
    if (G.bigFlight) offS = 1;
    G.offS += (offS - G.offS) * ease(dt, G.bigFlight ? 1.2 : 3);
    for (const k of karts) {
      let target = 0;
      if (!k.air) {
        const hk = world.hillNear(k.x);
        if (hk && k.x > hk.x0 && k.x <= hk.xc + 1 && !(hk.big && G.bigDone)) {
          const prog = clamp((k.x - hk.x0) / hk.Lu, 0, 1);
          target = hk.big ? 0.12 + 0.78 * Math.pow(prog, 1.2) : 0.6 * prog;
        }
      }
      if (G.hold) target = 1;
      k.big += (target - k.big) * ease(dt, G.hold ? 2.5 : 4);
    }
    if (!G.bigDone && !G.hold && !girl.air && girl.x >= world.big.xc - 3) startHold();
    if (G.hold) holdUpdate(dt);
  }

  /* ================= physics ================= */
  function land(k, gy) {
    const imp = k.vy;
    k.air = false;
    k.y = gy;
    k.v = Math.max(k.vx, 200);
    k.springV += imp * 0.45;
    k.joltV -= 4;
    const n = imp > 300 ? 7 : 3;
    for (let i = 0; i < n; i++) {
      const wx = k.x + (i % 2 ? -70 : 76) * k.sc;
      addPuff({
        lane: k.lane, x: wx + (Math.random() - 0.5) * 30, y: gy - 6,
        vx: (Math.random() - 0.7) * 160, vy: -20 - Math.random() * 50,
        r0: 10 * k.sc, r1: (40 + imp * 0.08) * k.sc, age: 0, life: 0.7 + Math.random() * 0.5, a0: 0.7,
        spr: S.dust, drag: 3, g: 5,
      });
    }
    if (imp > 120) A.boing(Math.min(1, imp / 500) * (k === girl ? 1 : 0.6), panOf(k));
    if (G.bigFlight && k === girl) {
      A.landed();
      for (const o of karts) {
        o.faceT = Math.max(o.faceT, 1.6);
        o.faceKind = 'happy';
      }
    }
  }
  function physics(k, dt) {
    k.prevX = k.x;
    if (!k.air) {
      if (!G.hold) {
        let waiting = false;
        if (!G.bigDone && k !== girl) {
          const stopX = world.big.xc + k.dx * 0.42;
          if (k.x >= stopX - 1 && k.x < world.big.xc + 1200) {
            k.x = stopX;
            k.v = 0;
            waiting = true;
          }
        }
        if (!waiting) {
          const sl = world.slope(k.x);
          const cru = k === girl ? G.pace : CRUISE;
          k.v += sl * 950 * dt;
          if (k.v > cru) k.v -= (k.v - cru) * (k.v > 700 ? 1.2 : 0.8) * dt;
          else k.v += (cru - k.v) * 1.4 * dt;
          const vmin = G.t < 3 ? 0 : k === girl ? Math.max(105, Math.min(G.pace, 420)) : 105;
          if (k.v < vmin) k.v = vmin;
          if (k.v > 1250) k.v = 1250;
          k.x += k.v * dt;
          k.wheel += (k.v * dt) / 25;
          const hk = world.hillNear(k.x);
          if (hk && !hk.big && k.prevX < hk.xc && k.x >= hk.xc) launchSmall(k);
        }
      }
      const bump = Math.sin(k.x * 0.031 + k.phase) * Math.sin(k.x * 0.0123) * clamp(k.v / 700, 0, 1) * 5;
      k.springV += ((bump - k.spring) * 260 - k.springV * 12) * dt;
      k.spring += k.springV * dt;
      k.tilt += (Math.atan(world.slope(k.x)) - k.tilt) * ease(dt, 10);
    } else {
      if (k.thrust > 0) {
        k.thrust -= dt;
        k.vy += (k.vyT - k.vy) * ease(dt, 10);
        k.vx += (k.vxT - k.vx) * ease(dt, 10);
      } else k.vy += (k.vy < 0 ? 520 : 400) * dt;
      const term = G.bigFlight ? 270 : 430;
      if (k.vy > term) k.vy += (term - k.vy) * ease(dt, 3);
      k.vx += ((G.bigFlight ? 430 : 380) - k.vx) * 0.25 * dt;
      k.x += k.vx * dt;
      k.y += k.vy * dt;
      k.wheel += (k.vx * dt) / 50;
      k.springV += (-k.spring * 200 - k.springV * 10) * dt;
      k.spring += k.springV * dt;
      const flutter = G.bigFlight && k.vy > 0 ? Math.sin(G.t * 2.3 + k.phase) * 0.12 : 0;
      k.tilt += (Math.atan2(k.vy, Math.max(80, k.vx)) * 0.4 + flutter - k.tilt) * ease(dt, 3);
      const gy = world.groundY(k.x) + k.off;
      if (k.vy > 0 && k.y >= gy) land(k, gy);
    }
  }

  /* ================= friends ================= */
  function animals(dt) {
    const gs = speedOf(girl);
    const af = aspectF();
    for (let i = 1; i < 4; i++) {
      const a = karts[i];
      const wander = Math.sin(G.t * 0.23 + a.phase) * 45 + Math.sin(G.t * 0.61 + a.phase * 2) * 20;
      const target = girl.x + (a.dx + wander) * G.offS * af;
      const err = target - a.x;
      if (G.hold) continue;
      if (!a.air) {
        const waiting = !G.bigDone && a.v === 0 && a.x > world.big.x0;
        if (!waiting && G.t > 1.5) {
          const vDes = Math.max(0, gs) + clamp(err * 0.8, -220, 260);
          a.v += (vDes - a.v) * ease(dt, 1.1);
        }
      } else {
        a.vx += clamp(err * (G.bigFlight ? 1.2 : 0.5), -300, 300) * dt;
      }
      if (a.echoAt > 0 && G.t >= a.echoAt) {
        a.echoAt = -1;
        if (err > -280 && !(a.v === 0 && !a.air)) doPu(a, a.echoS, false);
      }
      a.puCd -= dt;
      if (a.puCd <= 0 && !a.air && a.v > 0 && G.t > 2) {
        if (err > 130) {
          doPu(a, clamp(err / 520, 0.25, 0.85), false);
          a.puCd = 1.3 + Math.random() * 1.2;
        } else if (Math.random() < dt * 0.22) {
          doPu(a, 0.18 + Math.random() * 0.22, false);
          a.puCd = 2.5 + Math.random() * 3;
        }
      }
    }
  }
  function animate(k, dt) {
    const tgt = Math.max(k.charge, k.big);
    k.bellyV += ((tgt - k.bellyD) * 170 - k.bellyV * 10) * dt;
    k.bellyD = clamp(k.bellyD + k.bellyV * dt, -0.25, 1.15);
    k.joltV += (-k.jolt * 60 - k.joltV * 6) * dt;
    k.jolt += k.joltV * dt;
    if (k.faceT > 0) {
      k.faceT -= dt;
      k.faceState = k.faceKind;
    } else if (G.hold || k.charge > 0.08 || k.big > 0.4) k.faceState = 'strain';
    else if (k.air && G.bigFlight) k.faceState = 'wow';
    else if (k.air) k.faceState = 'happy';
    else k.faceState = 'normal';
    k.blinkT -= dt;
    if (k.blinkT < 0) {
      k.blink = 1;
      k.blinkT = 2 + Math.random() * 3.5;
    }
    k.blink = Math.max(0, k.blink - dt * 7);
    const at = k.air ? 1 : 0;
    k.armsUp += (at - k.armsUp) * ease(dt, 6);
    const sp = k.air ? Math.hypot(k.vx, k.vy) : k.v;
    k.lean += (clamp((sp - 140) / 650, 0, 1) - k.lean) * ease(dt, 4);
    let tr = 0;
    if (k.charge > 0.55) tr = (k.charge - 0.55) / 0.45;
    if (k.big > 0.75) tr = Math.max(tr, (k.big - 0.75) * 2.5);
    if (G.hold) tr = Math.max(tr, Math.min(1, G.hold.t / 0.8));
    k.tremble = Math.min(1, tr);
  }

  /* ================= particles & critters ================= */
  function particles(dt) {
    let j = 0;
    for (let i = 0; i < P.length; i++) {
      const p = P[i];
      p.age += dt;
      if (p.age >= p.life) continue;
      const d = Math.exp(-p.drag * dt);
      p.vx *= d;
      p.vy *= d;
      p.vy += p.g * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      P[j++] = p;
    }
    P.length = j;
    j = 0;
    const t = G.t;
    for (let i = 0; i < FX.length; i++) {
      const f = FX[i];
      f.age += dt;
      if (f.age >= f.life) continue;
      if (f.kind === 'seed') {
        f.vx += (25 - f.vx) * 0.3 * dt;
        f.vy += (-14 - f.vy) * 0.5 * dt;
        f.x += (f.vx + Math.sin(t * 2 + f.ph) * 26) * dt;
        f.y += (f.vy + Math.cos(t * 1.6 + f.ph) * 12) * dt;
      } else if (f.kind === 'petal') {
        const d = Math.exp(-1.1 * dt);
        f.vx *= d;
        f.vy = f.vy * d + 150 * dt;
        if (f.vy > 70) f.vy = 70;
        f.x += (f.vx + Math.sin(t * 3 + f.ph) * 30) * dt;
        f.y += f.vy * dt;
        f.rot += f.vr * dt;
      }
      FX[j++] = f;
    }
    FX.length = j;
    for (let i = G.ripples.length - 1; i >= 0; i--) {
      G.ripples[i].age += dt;
      if (G.ripples[i].age > 0.6) G.ripples.splice(i, 1);
    }
  }
  function critters(dt) {
    const t = G.t, vw = viewW();
    for (const b of G.bfly) {
      b.x += (b.vx + Math.sin(t * 0.9 + b.ph) * 40) * dt;
      if (b.x < G.cam.x - vw * 0.6 - 150 || b.x > G.cam.x + vw * 2.5) {
        b.x = G.cam.x + vw * 0.6 + Math.random() * 700;
        b.dy = -150 + Math.random() * 230;
        b.h = 50 + Math.random() * 80;
      }
    }
    for (const c of G.cshadow) {
      c.x += 16 * dt;
      if (c.x + c.w < G.cam.x - vw) c.x = G.cam.x + vw + Math.random() * 3000;
    }
    for (const c of G.farClouds) c.x += 5 * dt;
    for (let i = G.birds.length - 1; i >= 0; i--) {
      const b = G.birds[i];
      b.age += dt;
      if (b.age > 5) b.vy -= 90 * dt;
      b.vx += (girl.vx + 40 - b.vx) * 0.6 * dt;
      b.x += b.vx * dt;
      b.y += (b.vy + Math.sin(t * 2 + b.ph) * 18) * dt;
      if (b.age > 12) G.birds.splice(i, 1);
    }
    if (G.bigFlight) {
      G.flightT += dt;
      if (!G.apex && girl.vy > -60) {
        G.apex = true;
        A.joy();
        for (let i = 0; i < 5; i++)
          G.birds.push({
            x: girl.x + 520 + i * 80, y: girl.y - 260 - i * 26 + (i % 2) * 70,
            vx: girl.vx + 120, vy: -10, age: 0, ph: i * 1.3,
          });
      }
      let any = false;
      for (const k of karts) if (k.air) any = true;
      if (!any) G.bigFlight = false;
    }
  }

  /* ================= camera ================= */
  function camera(dt) {
    const cam = G.cam;
    const gy = world.groundY(girl.x) + girl.off;
    const alt = girl.air ? Math.max(0, gy - girl.y) : 0;
    G.alt = alt;
    const base = clamp(W / H / 1.05, 0.72, 1); // narrow (portrait) screens see a bit more
    let F = lerp(0.74, 0.38, smooth(alt / 650));
    let zt = alt > 1 ? clamp(((0.95 - F) * VH0) / alt, 0.55, 1) : 1;
    zt = Math.min(zt, base);
    if (G.hold) {
      zt = 1.1 * base;
      F = 0.7;
    }
    cam.F += (F - cam.F) * ease(dt, 2.5);
    cam.zoom += (zt - cam.zoom) * ease(dt, G.bigFlight ? 1.6 : 2.4);
    const VH = VH0 / cam.zoom;
    const wy = girl.air ? girl.y : gy;
    const ty = wy - (cam.F - 0.5) * VH;
    const sb = G.t - G.boomAt;
    cam.y += (ty - cam.y) * ease(dt, G.boomAt > 0 && sb < 1.0 ? lerp(3.5, 7, smooth(sb - 0.2)) : 7);
    const tx = girl.x + (0.5 - 0.36) * VH * (W / H);
    cam.x += (tx - cam.x) * ease(dt, 4.5);
    cam.shake *= Math.exp(-dt * 3.2);
  }

  /* ================= update ================= */
  function update(dt) {
    G.t += dt;
    world.ensure(girl.x + 9000);
    if (G.press) {
      const k = G.press.k;
      k.charge = Math.min(1, k.charge + dt / 0.95);
      A.chargeSet(k.charge);
      G.idle = 0;
    } else G.idle += dt;
    if (G.press && G.press.k === girl) G.girlIdle = 0;
    else G.girlIdle += dt;
    // nobody making her go: she shows how it is done, now and then
    if (!(G.press && G.press.k === girl) && !G.hold && !girl.air && G.girlIdle > 5.5 && !girl.autoCharging && G.t > 2.5) girl.autoCharging = true;
    // pacing: the big hill always arrives well within the first minute
    G.pace = CRUISE;
    if (!G.bigDone) {
      const tl = 46 - G.t;
      G.pace = tl > 0.5 ? clamp((world.big.xc - girl.x) / tl, CRUISE, 520) : 520;
    }
    if (girl.autoCharging) {
      girl.charge = Math.min(1, girl.charge + dt / 0.9);
      if (girl.charge >= 0.45) {
        girl.autoCharging = false;
        const c = girl.charge;
        girl.charge = 0;
        doPu(girl, c, true);
        G.girlIdle = 1.4;
      }
    }
    hills(dt);
    for (const k of karts) physics(k, dt);
    animals(dt);
    for (const k of karts) animate(k, dt);
    particles(dt);
    critters(dt);
    camera(dt);
    G.wind = clamp((Math.abs(speedOf(girl)) - 120) / 900, 0, 1) * 0.6 + (girl.air ? 0.3 : 0) + (G.bigFlight ? 0.25 : 0);
    let want = 0;
    if (!G.press && !girl.air && !G.hold && ((!G.touched && G.t > 1.2) || G.idle > 4.2)) want = 1;
    if (G.hold && G.hold.t > 0.35) want = 1;
    G.hintA += (want - G.hintA) * ease(dt, want ? 4 : 9);
    world.prune(Math.floor((G.cam.x - 6000) / world.CH));
  }

  /* ================= render ================= */
  const GX = new Float64Array(2048), GY = new Float64Array(2048);
  let WT = { sc: 1, tx: 0, ty: 0 };
  let NG = 0;

  function gyAt(x) {
    return world.groundY(x);
  }
  function setWorld() {
    ctx.setTransform(WT.sc, 0, 0, WT.sc, WT.tx, WT.ty);
  }
  function sprite(img, x, y, w, h, skew) {
    // bottom-centre anchored sprite in world coords, optional sway (skew)
    const sc = WT.sc;
    ctx.setTransform(sc, 0, sc * (skew || 0), sc, WT.tx + sc * x, WT.ty + sc * y);
    ctx.drawImage(img, -w / 2, -h, w, h);
  }

  function drawSky(horizon, yEnd) {
    const hz = Math.max(40, horizon);
    const deep = clamp(G.alt / 1300, 0, 1);
    const g = ctx.createLinearGradient(0, 0, 0, hz);
    g.addColorStop(0, E3.rgba(E3.mix([66, 140, 216], [40, 110, 204], deep), 1));
    g.addColorStop(0.55, E3.rgba(E3.mix([128, 188, 238], [104, 172, 234], deep), 1));
    g.addColorStop(1, 'rgb(220,236,246)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, Math.max(1, Math.min(H, yEnd + 2)));
  }
  function drawTile(t, p, topY, cx, cy, z, S0, clipY) {
    const s = S0 * (1 + (z - 1) * p);
    const tw = t.TW * s, th = t.TH * s;
    const y = H / 2 + (topY - cy * p) * s;
    const yEnd = Math.min(H, clipY);
    if (y >= yEnd) return;
    let x0 = (W / 2 - cx * p * s) % tw;
    if (x0 > 0) x0 -= tw;
    const vis = Math.min(th, yEnd - y + 2); // visible height of the tile (px)
    const srcH = (vis / th) * t.img.height;
    for (let x = x0; x < W; x += tw) ctx.drawImage(t.img, 0, 0, t.img.width, srcH, Math.floor(x), y, Math.ceil(tw) + 1, vis);
    if (y + th < yEnd) {
      ctx.fillStyle = t.bottom;
      ctx.fillRect(0, y + th - 1, W, yEnd - (y + th) + 2);
    }
  }
  function layer(p, cx, cy, z, S0) {
    const s = S0 * (1 + (z - 1) * p);
    ctx.setTransform(s, 0, 0, s, W / 2 - cx * p * s, H / 2 - cy * p * s);
    return s;
  }

  function drawFence(a, b, bunting) {
    const t = G.t;
    const step = 125;
    const i0 = Math.ceil(a / step), i1 = Math.floor(b / step);
    if (i1 < i0) return;
    const posts = [];
    for (let i = i0; i <= i1; i++) {
      const x = i * step;
      if (x < WT.xL - 100 || x > WT.xR + 100) continue;
      posts.push([x, gyAt(x) - 136]);
    }
    if (!posts.length) return;
    // rails
    ctx.strokeStyle = '#8b6c4c';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    for (const hgt of [18, 40]) {
      ctx.beginPath();
      for (let i = 0; i < posts.length; i++) {
        if (i === 0) ctx.moveTo(posts[i][0], posts[i][1] - hgt);
        else ctx.lineTo(posts[i][0], posts[i][1] - hgt);
      }
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(255,240,210,0.35)';
    ctx.lineWidth = 1.5;
    for (const hgt of [19.5, 41.5]) {
      ctx.beginPath();
      for (let i = 0; i < posts.length; i++) {
        if (i === 0) ctx.moveTo(posts[i][0], posts[i][1] - hgt - 1.5);
        else ctx.lineTo(posts[i][0], posts[i][1] - hgt - 1.5);
      }
      ctx.stroke();
    }
    for (const p of posts) {
      ctx.fillStyle = '#6e5238';
      ctx.fillRect(p[0] - 4, p[1] - 58, 8, 60);
      ctx.fillStyle = '#a38361';
      ctx.fillRect(p[0] + 1, p[1] - 58, 3, 60);
      ctx.fillStyle = '#5a4230';
      ctx.fillRect(p[0] - 4, p[1] - 60, 8, 3);
    }
    if (bunting) {
      const cols = ['#e8443a', '#ffd23a', '#3a8ee8', '#ffffff', '#5cc46a', '#ff8ab0'];
      for (let i = 0; i < posts.length - 1; i++) {
        const x0 = posts[i][0], y0 = posts[i][1] - 60, x1 = posts[i + 1][0], y1 = posts[i + 1][1] - 60;
        ctx.strokeStyle = 'rgba(80,60,40,0.8)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.quadraticCurveTo((x0 + x1) / 2, (y0 + y1) / 2 + 28, x1, y1);
        ctx.stroke();
        for (let f = 1; f < 6; f++) {
          const u = f / 6;
          const fx = lerp(x0, x1, u), fy = lerp(y0, y1, u) + 4 * 28 * u * (1 - u) * 0.5 * 2;
          const sw = Math.sin(t * 3 + fx * 0.05) * 3;
          ctx.fillStyle = cols[(i * 5 + f) % cols.length];
          ctx.beginPath();
          ctx.moveTo(fx - 7, fy);
          ctx.lineTo(fx + 7, fy);
          ctx.lineTo(fx + sw, fy + 17);
          ctx.closePath();
          ctx.fill();
        }
      }
    }
  }
  function flowerImg(tp) {
    return tp === 'dandelion' ? S.dandelion : tp === 'clover' ? S.clover : tp === 'speedwell' ? S.speedwell : tp === 'rape' ? S.rape : null;
  }
  function drawFlower(f, baseY, scale) {
    const t = G.t;
    const sw = Math.sin(t * 1.6 + f.x * 0.013) * 0.08;
    if (f.t === 'tuft') {
      const tf = S.tufts[Math.floor(hash(f.x | 0) * 4)];
      sprite(tf.img, f.x, baseY, tf.w * scale, tf.h * scale, sw * 0.6);
      return;
    }
    const img = flowerImg(f.t);
    sprite(img.img, f.x, baseY, img.w * scale, img.h * scale, sw);
  }

  function drawButterfly(b) {
    const t = G.t;
    const x = b.x, y = gyAt(b.x) + b.dy - b.h - Math.sin(t * 1.7 + b.ph) * 22;
    const flap = 0.25 + 0.75 * Math.abs(Math.sin(t * 15 + b.ph));
    const col = b.col ? '#f6e05a' : '#fbfaf3';
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.sin(t * 2 + b.ph) * 0.2);
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.ellipse(-5 * flap, -4, 8 * flap, 7, -0.3, 0, TAU);
    ctx.ellipse(-4 * flap, 5, 6 * flap, 5, 0.3, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(60,60,60,0.55)';
    ctx.beginPath();
    ctx.ellipse(-7 * flap, -7, 2 * flap, 1.6, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#3c3a34';
    ctx.fillRect(-1, -6, 2.4, 12);
    ctx.restore();
  }
  function drawBird(b) {
    const t = G.t;
    const fl = Math.sin(t * 11 + b.ph);
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.scale(1.25, 1.25);
    ctx.fillStyle = '#1f2d4a';
    // wings
    ctx.beginPath();
    ctx.moveTo(-2, -2);
    ctx.quadraticCurveTo(-12, -14 * fl - 4, -30, -22 * fl);
    ctx.quadraticCurveTo(-14, -4 * fl, 4, 0);
    ctx.closePath();
    ctx.fill();
    // body + forked tail
    ctx.beginPath();
    ctx.ellipse(0, 0, 13, 4.5, 0, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-10, -1);
    ctx.lineTo(-26, -6);
    ctx.lineTo(-16, 1);
    ctx.lineTo(-26, 6);
    ctx.lineTo(-10, 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f4efe6';
    ctx.beginPath();
    ctx.ellipse(1, 2.2, 8, 2.2, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#c0442e';
    ctx.beginPath();
    ctx.ellipse(10, 0.5, 2.5, 2, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#1f2d4a';
    ctx.beginPath();
    ctx.moveTo(2, 1);
    ctx.quadraticCurveTo(-8, 12 * fl + 4, -22, 16 * fl + 2);
    ctx.quadraticCurveTo(-8, 4, 6, 1);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawHand(sx, sy, a) {
    const t = G.t;
    const u = (t % 1.3) / 1.3;
    const press = u < 0.25 ? 0 : u < 0.4 ? (u - 0.25) / 0.15 : u < 0.6 ? 1 : 1 - (u - 0.6) / 0.25;
    const pr = Math.max(0, Math.min(1, press));
    const hs = H * 0.13;
    const hand = S.hand;
    const scale = hs / hand.h;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    // ring under the fingertip
    if (u > 0.4 && u < 0.95) {
      const ru = (u - 0.4) / 0.55;
      ctx.globalAlpha = a * (1 - ru) * 0.8;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = H * 0.006;
      ctx.beginPath();
      ctx.ellipse(sx, sy, H * (0.02 + 0.06 * ru), H * (0.014 + 0.04 * ru), 0, 0, TAU);
      ctx.stroke();
    }
    ctx.globalAlpha = a;
    const lift = (1 - pr) * H * 0.04;
    ctx.translate(sx - hand.tipX * scale, sy - hand.tipY * scale - lift);
    ctx.scale(scale * (1 - 0.06 * pr), scale * (1 - 0.06 * pr));
    ctx.drawImage(hand.img, 0, 0, hand.w, hand.h);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
  }

  function render() {
    const cam = G.cam, z = cam.zoom, S0 = H / VH0, sc = S0 * z;
    const shx = cam.shake * 16 * (Math.random() - 0.5), shy = cam.shake * 16 * (Math.random() - 0.5);
    const cx = cam.x + shx, cy = cam.y + shy;
    const t = G.t;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;

    /* ---- sky & far layers ---- */
    const zlM = 1 + (z - 1) * 0.12;
    const mTop = H / 2 + (MT_TOP - cy * 0.12) * S0 * zlM;
    const horizon = mTop + 365 * S0 * zlM;
    // everything below "cover" is hidden by the near meadow, so far layers stop there
    let cover = 0;
    {
      const xa = cx - W / 2 / sc - 40, xb = cx + W / 2 / sc + 40, n = 24;
      for (let i = 0; i <= n; i++) {
        const yy = H / 2 + (gyAt(xa + ((xb - xa) * i) / n) - 190 - cy) * sc;
        if (yy > cover) cover = yy;
      }
      cover = Math.min(H, cover + 4);
    }
    drawSky(horizon, Math.min(cover, mTop + S.mountains.TH * S0 * zlM));
    // sun
    const sunS = H * 0.62;
    ctx.drawImage(S.sun, W * 0.83 - sunS / 2, H * 0.1 + (horizon - H * 0.37) * 0.25 - sunS / 2, sunS, sunS);
    // high far clouds
    let s = layer(0.05, cx, cy, z, S0);
    const band = 5200;
    for (const c of G.farClouds) {
      let lx = c.x - cx * 0.05;
      lx = ((((lx + band / 2) % band) + band) % band) - band / 2 + cx * 0.05;
      const img = S.clouds[c.v];
      const h = (c.w * img.height) / img.width;
      ctx.drawImage(img, lx - c.w / 2, c.y - h * 0.8, c.w, h);
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    drawTile(S.mountains, 0.12, MT_TOP, cx, cy, z, S0, cover);
    drawTile(S.mid, 0.35, MID_TOP, cx, cy, z, S0, cover);

    /* ---- world layer ---- */
    WT.sc = sc;
    WT.tx = W / 2 - cx * sc;
    WT.ty = H / 2 - cy * sc;
    const xL = cx - W / 2 / sc - 160, xR = cx + W / 2 / sc + 160;
    WT.xL = xL;
    WT.xR = xR;
    const yB = cy + H / 2 / sc + 60;
    setWorld();
    // clouds the karts fly past (behind)
    for (const c of world.flightClouds) {
      if (c.front) continue;
      const img = S.clouds[c.v];
      const x = c.x + c.drift * t;
      if (x + c.w < xL || x - c.w > xR) continue;
      const h = (c.w * img.height) / img.width;
      ctx.drawImage(img, x - c.w / 2, c.y - h * 0.8, c.w, h);
    }
    // ground samples
    const step = Math.max(14, Math.round(16 / z));
    NG = Math.min(2040, Math.ceil((xR - xL) / step) + 2);
    for (let i = 0; i < NG; i++) {
      const x = xL + i * step;
      GX[i] = x;
      GY[i] = gyAt(x);
    }
    const pt = patterns();
    // meadow behind the road, and in front of it (not under it)
    ctx.beginPath();
    ctx.moveTo(GX[0], GY[0] - 198);
    for (let i = 1; i < NG; i++) ctx.lineTo(GX[i], GY[i] - 198);
    for (let i = NG - 1; i >= 0; i--) ctx.lineTo(GX[i], GY[i] - 124);
    ctx.closePath();
    ctx.moveTo(GX[0], yB);
    for (let i = 0; i < NG; i++) ctx.lineTo(GX[i], GY[i] + 112);
    ctx.lineTo(GX[NG - 1], yB);
    ctx.closePath();
    ctx.fillStyle = pt.meadow;
    ctx.save();
    ctx.scale(0.5, 0.5);
    ctx.fill();
    ctx.restore();
    // soft haze along the far edge of the meadow
    ctx.strokeStyle = 'rgba(190,220,170,0.35)';
    ctx.lineWidth = 10;
    ctx.beginPath();
    for (let i = 0; i < NG; i++) {
      if (i === 0) ctx.moveTo(GX[i], GY[i] - 194);
      else ctx.lineTo(GX[i], GY[i] - 194);
    }
    ctx.stroke();
    // grass silhouette on the meadow's far edge
    {
      const st = 46;
      for (let x = Math.floor(xL / st) * st; x < xR; x += st) {
        const hv = hash((x / st) | 0);
        const tf = S.tufts[Math.floor(hv * 4)];
        const k = 0.45 + hv * 0.3;
        sprite(tf.img, x + hv * 20, gyAt(x) - 194, tf.w * k, tf.h * k, 0);
      }
      setWorld();
    }

    const i0 = Math.floor(xL / world.CH) - 1, i1 = Math.floor(xR / world.CH) + 1;
    // trees, fences, far flowers
    for (let i = i0; i <= i1; i++) {
      const ch = world.chunk(i);
      for (const tr of ch.trees) {
        const T = S.trees[tr.v];
        const k = tr.s * 0.62;
        if (tr.x + T.w * k < xL || tr.x - T.w * k > xR) continue;
        sprite(T.img, tr.x, gyAt(tr.x) - 140 - tr.dy, T.w * k, T.h * k, Math.sin(t * 0.9 + tr.x) * 0.012);
      }
    }
    setWorld();
    for (let i = i0; i <= i1; i++) {
      const ch = world.chunk(i);
      if (ch.fence) drawFence(ch.fence.a, ch.fence.b + 124, ch.bunting);
    }
    for (let i = i0; i <= i1; i++) {
      const ch = world.chunk(i);
      for (const f of ch.far) {
        if (f.x < xL || f.x > xR) continue;
        drawFlower(f, gyAt(f.x) - 128 - f.dy, f.s);
      }
    }
    setWorld();

    // the dirt road
    ctx.beginPath();
    ctx.moveTo(GX[0], GY[0] - 128);
    for (let i = 1; i < NG; i++) ctx.lineTo(GX[i], GY[i] - 128);
    for (let i = NG - 1; i >= 0; i--) ctx.lineTo(GX[i], GY[i] + 116);
    ctx.closePath();
    ctx.fillStyle = pt.dirt;
    ctx.save();
    ctx.scale(0.5, 0.5);
    ctx.fill();
    ctx.restore();
    function edge(off, w, col) {
      ctx.strokeStyle = col;
      ctx.lineWidth = w;
      ctx.beginPath();
      for (let i = 0; i < NG; i++) {
        if (i === 0) ctx.moveTo(GX[i], GY[i] + off);
        else ctx.lineTo(GX[i], GY[i] + off);
      }
      ctx.stroke();
    }
    edge(-118, 22, 'rgba(70,50,25,0.16)');
    for (let k = 0; k < 4; k++) edge(LANES[k].off + 1, 22 * LANES[k].sc, 'rgba(112,80,50,0.15)');
    edge(108, 16, 'rgba(255,245,220,0.12)');
    // grass overhanging the far edge
    {
      const st = 60;
      for (let x = Math.floor(xL / st) * st; x < xR; x += st) {
        const hv = hash(((x / st) | 0) + 5000);
        const tf = S.tufts[Math.floor(hv * 4)];
        const k = 0.6 + hv * 0.35;
        sprite(tf.img, x + hv * 30, gyAt(x) - 122, tf.w * k, tf.h * k, Math.sin(t * 1.4 + x * 0.01) * 0.05);
      }
      setWorld();
    }
    // passing cloud shadows
    ctx.globalAlpha = 0.1;
    for (const c of G.cshadow) {
      if (c.x + c.w / 2 < xL || c.x - c.w / 2 > xR) continue;
      ctx.drawImage(S.cloudShadow, c.x - c.w / 2, gyAt(c.x) - 250, c.w, 420);
    }
    ctx.globalAlpha = 1;
    // butterflies
    for (const b of G.bfly) if (b.x > xL && b.x < xR) drawButterfly(b);
    // birds
    for (const b of G.birds) drawBird(b);
    // kart shadows on the road
    for (let k = 3; k >= 0; k--) {
      const o = karts[k];
      const gy = gyAt(o.x) + o.off;
      const alt = o.air ? Math.max(0, gy - o.y) : 0;
      const f = 1 / (1 + alt / 380);
      ctx.globalAlpha = 0.55 * f;
      const w = 250 * o.sc * (0.6 + 0.4 * f);
      ctx.drawImage(S.shadow, o.x - w / 2 + 6, gy - 14 * o.sc, w, 34 * o.sc);
    }
    ctx.globalAlpha = 1;
    // karts, back to front, each with its own puffs just behind it
    for (let k = 3; k >= 0; k--) {
      for (let i = 0; i < P.length; i++) {
        const p = P[i];
        if (p.lane !== k) continue;
        const u = p.age / p.life;
        const r = p.r0 + (p.r1 - p.r0) * (1 - (1 - u) * (1 - u));
        ctx.globalAlpha = p.a0 * Math.pow(1 - u, 1.4);
        ctx.drawImage(p.spr, p.x - r, p.y - r, r * 2, r * 2);
      }
      ctx.globalAlpha = 1;
      const o = karts[k];
      E3.drawKart(ctx, o, t, o.x, seatY(o));
    }
    // near roadside: flowers, tufts, dandelion clocks
    for (let i = i0; i <= i1; i++) {
      const ch = world.chunk(i);
      for (const f of ch.near) {
        if (f.x < xL || f.x > xR) continue;
        drawFlower(f, gyAt(f.x) + 118 + f.dy, f.s);
      }
      for (const cl of ch.clocks) {
        if (cl.x < xL || cl.x > xR) continue;
        const img = cl.blown ? S.clockBare : S.clock;
        sprite(img.img, cl.x, gyAt(cl.x) + 116 + cl.dy, img.w * cl.s, img.h * cl.s, Math.sin(t * 1.3 + cl.x * 0.02) * 0.05);
      }
    }
    {
      const st = 54;
      for (let x = Math.floor(xL / st) * st; x < xR; x += st) {
        const hv = hash(((x / st) | 0) + 9000);
        const tf = S.tufts[Math.floor(hv * 4)];
        const k = 0.75 + hv * 0.4;
        sprite(tf.img, x + hv * 24, gyAt(x) + 124, tf.w * k, tf.h * k, Math.sin(t * 1.5 + x * 0.011) * 0.06);
      }
    }
    setWorld();
    // effects over everything on the road
    for (let i = 0; i < FX.length; i++) {
      const f = FX[i];
      const u = f.age / f.life;
      if (f.kind === 'seed') {
        ctx.globalAlpha = Math.min(1, (1 - u) * 3);
        const w = 22 * f.s;
        ctx.drawImage(S.seed, f.x - w / 2, f.y - w * 0.35, w, w);
      } else if (f.kind === 'petal') {
        ctx.globalAlpha = Math.min(1, (1 - u) * 4);
        ctx.save();
        ctx.translate(f.x, f.y);
        ctx.rotate(f.rot);
        ctx.scale(1, 0.35 + 0.65 * Math.abs(Math.sin(t * 5 + f.ph)));
        ctx.fillStyle = f.col;
        ctx.beginPath();
        ctx.ellipse(0, 0, f.w, f.h, 0, 0, TAU);
        ctx.fill();
        ctx.restore();
      } else if (f.kind === 'ring') {
        const e = 1 - (1 - u) * (1 - u);
        ctx.globalAlpha = 0.55 * (1 - u);
        ctx.strokeStyle = '#fffdf0';
        ctx.lineWidth = 26 * (1 - u) + 4;
        ctx.beginPath();
        ctx.ellipse(f.x, f.y, f.rx * e + 10, f.ry * e + 4, 0, 0, TAU);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
    // foreground (closest grass & flowers)
    for (let i = i0; i <= i1; i++) {
      const ch = world.chunk(i);
      for (const f of ch.fg) {
        if (f.x < xL - 100 || f.x > xR + 100) continue;
        const by = gyAt(f.x) + 186 + f.dy;
        const sw = Math.sin(t * 1.3 + f.ph) * 0.07 + Math.sin(t * 2.9 + f.ph) * 0.02;
        if (f.t === 'tall') {
          const T = S.tall[f.v];
          const k = 0.55 + (f.s - 1.2) * 0.45;
          sprite(T.img, f.x, by, T.w * k, T.h * k, sw);
        } else if (f.t === 'tuft') {
          const T = S.tufts[f.v];
          const k = f.s * 0.85;
          sprite(T.img, f.x, by, T.w * k, T.h * k, sw);
        } else {
          const img = flowerImg(f.t);
          const k = f.t === 'rape' ? 0.95 : f.s;
          sprite(img.img, f.x, by, img.w * k, img.h * k, sw);
        }
      }
    }
    // clouds in front (we fly through them)
    s = layer(1.12, cx, cy, z, S0);
    for (const c of world.flightClouds) {
      if (!c.front) continue;
      const img = S.clouds[c.v];
      const x = (c.x + c.drift * t) * 1.12, y = c.y * 1.12;
      const w = c.w * 1.2, h = (w * img.height) / img.width;
      const sx = W / 2 + (x - cx * 1.12) * s;
      if (sx + w * s < 0 || sx - w * s > W) continue;
      ctx.globalAlpha = 0.82;
      ctx.drawImage(img, x - w / 2, y - h * 0.8, w, h);
    }
    ctx.globalAlpha = 1;
    ctx.setTransform(1, 0, 0, 1, 0, 0);

    /* ---- screen overlays (no letters, ever) ---- */
    if (G.hintA > 0.02) {
      const p = local(girl, 24, -34);
      drawHand(W / 2 + (p.x - cx) * sc, H / 2 + (p.y - cy) * sc, G.hintA);
    }
    for (const r of G.ripples) {
      const u = r.age / 0.6;
      ctx.globalAlpha = (1 - u) * 0.7;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = H * 0.006 * (1 - u) + 1;
      ctx.beginPath();
      ctx.arc(r.x, r.y, H * (0.015 + 0.07 * u), 0, TAU);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  /* ================= loop ================= */
  let last = 0, pAcc = 0, pN = 0;
  function frame(ts) {
    requestAnimationFrame(frame);
    if (window.__e03 && window.__e03.paused) {
      last = 0;
      return;
    }
    if (!last) {
      last = ts;
      return;
    }
    let dt = (ts - last) / 1000;
    last = ts;
    if (dt > 0.1) dt = 0.1;
    if (dt <= 0) return;
    const n = dt > 0.021 ? 2 : 1;
    for (let i = 0; i < n; i++) update(dt / n);
    render();
    A.tick({ wind: G.wind });
    if (!LOCKQ && G.t > 3) {
      pAcc += dt;
      pN++;
      if (pAcc > 2) {
        const avg = pAcc / pN;
        if (avg > 0.0215 && quality > 0.62) {
          quality = Math.max(0.6, quality - 0.14);
          resize();
        }
        pAcc = 0;
        pN = 0;
      }
    }
  }
  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', function () {
    setTimeout(resize, 200);
  });
  resize();
  render();
  requestAnimationFrame(frame);

  /* test hooks (no UI) */
  window.__e03 = {
    G: G, karts: karts, world: world,
    step: function (sec, h) {
      h = h || 1 / 60;
      const n = Math.round(sec / h);
      for (let i = 0; i < n; i++) update(h);
      render();
    },
    downK: function (i) {
      const k = karts[i || 0];
      const sc = (H / VH0) * G.cam.zoom;
      const X = (W / 2 + (k.x - G.cam.x) * sc) / pxScale, Y = (H / 2 + (seatY(k) - 40 - G.cam.y) * sc) / pxScale;
      onDown({ pointerId: 99, clientX: X, clientY: Y, cancelable: false });
    },
    down: function (cxp, cyp) {
      onDown({ pointerId: 99, clientX: cxp == null ? window.innerWidth * 0.3 : cxp, clientY: cyp == null ? window.innerHeight * 0.6 : cyp, cancelable: false });
    },
    up: function () {
      onUp({ pointerId: 99 });
    },
    render: render,
    quality: function () {
      return quality;
    },
  };
})();
