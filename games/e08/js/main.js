// e08 main: game state, leaves, pile, characters' behaviour, input, update and render loop.
(function () {
  'use strict';
  var Art = window.E8Art, Bg = window.E8Bg, Ac = window.E8Actors, Au = window.E8Audio;
  var cv = document.getElementById('c');
  var ctx = cv.getContext('2d', { alpha: false });
  var W = 0, H = 0, dpr = 1, L = null;
  var skyCv = null, sceneCv = null, canopy = null, pileCv = null, pileO = null;
  var sprites = Art.makeLeafSprites();
  var clouds = [];
  var R = Math.random;
  var T = 0, last = 0;
  var N0 = 230;
  var LEAF = 54; // leaf sprite size (CSS px at the front edge of the lawn, before scaling)
  var PI = Math.PI, TAU = Math.PI * 2;

  var S = {
    phase: 'play', first: -1, lastInput: 0, climaxAt: -1, climaxT: 0, endT: 0,
    ground: [], flights: [], pile: { leaves: [], fillers: [], w: 0, h: 0, d: 0, leafSize: 20, f: 0 },
    pileDirty: true, pileRT: -1, pileBounce: 0,
    birds: [], fx: [], charge: null, holdId: null, holdRestart: 0,
    light: 0, wind: 0, nextFall: 5, cloudShadowX: -0.7, extra: 0,
    girl: null, dog: null, groundDirty: true
  };

  function rnd(a, b) { return a + R() * (b - a); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function eio(t) { return 0.5 - 0.5 * Math.cos(PI * clamp(t, 0, 1)); }
  function eout(t) { t = clamp(t, 0, 1); return 1 - (1 - t) * (1 - t); }
  function ein(t) { t = clamp(t, 0, 1); return t * t; }
  function dist(ax, ay, bx, by) { var dx = ax - bx, dy = ay - by; return Math.sqrt(dx * dx + dy * dy); }

  // ------------------------------------------------------------------ pile
  function pileF(n) { return Math.min(1.15, n / N0); }
  function pileWH(f) { return { w: L.S * (34 + 250 * Math.pow(f, 0.62)), h: L.S * (12 + 205 * Math.pow(f, 0.72)) }; }
  function pileGeom(n) {
    var P = S.pile, f = pileF(n === undefined ? P.leaves.length : n), g = pileWH(f);
    P.f = f; P.w = g.w; P.h = g.h; P.d = g.w * 0.3;
    P.leafSize = LEAF * L.S * L.depth(L.pile.y) * 1.15;
  }
  function pilePt(u, v) { var p = Art.pilePos(S.pile, u, v); return { x: L.pile.x + p.x, y: L.pile.y + p.y }; }
  // a point on the visible surface for characters; returns pos + slope angle
  function pileWalk(u, v) {
    var a = pilePt(u - 0.02, v), b = pilePt(u + 0.02, v), p = pilePt(u, v);
    p.ang = Math.atan2(b.y - a.y, b.x - a.x);
    return p;
  }
  function makePileCanvas() {
    var m = pileWH(1.15), ls = LEAF * L.S * 1.2;
    var pw = (m.w * 1.05 + ls) * 2, ph = m.h * 1.05 + m.w * 0.3 + ls * 2.2;
    pileO = { ox: pw / 2, oy: ls * 1.1 + m.h * 1.05, w: pw, h: ph };
    pileCv = Art.canvas(pw * dpr, ph * dpr);
    S.pileDirty = true;
  }
  // The pile is cached. Its size is updated in small steps (full redraw); in between,
  // newly landed leaves are just painted on top of the cache.
  function renderPileIfNeeded(force) {
    if (!S.pileDirty) return;
    var n = S.pile.leaves.length, step = n < 40 ? 4 : 10;
    var full = force || S.pileGeomN === undefined || n < S.pileDrawnN || (n - S.pileGeomN >= step && T - S.pileRT > 0.2);
    if (full) {
      pileGeom(n);
      Art.renderPile(pileCv, dpr, pileO.ox, pileO.oy, S.pile, sprites);
      S.pileGeomN = n; S.pileRT = T;
    } else {
      Art.drawPileLeaves(pileCv, dpr, pileO.ox, pileO.oy, S.pile, sprites, S.pileDrawnN, n);
    }
    S.pileDrawnN = n;
    S.pileDirty = false;
  }
  function addToPile(sp, u, v) {
    S.pile.leaves.push({ u: u, v: v, rot: R() * TAU, fy: 0.55 + R() * 0.4, sp: sp });
    S.pileDirty = true;
    S.pileBounce = Math.min(1, S.pileBounce + 0.18);
  }
  function initFillers() {
    var f = [];
    for (var i = 0; i < 900; i++) f.push({ u: rnd(-1, 1), v: Math.pow(R(), 1.25), rot: R() * TAU, fy: 0.55 + R() * 0.4, sp: Art.pickLeaf(R) });
    S.pile.fillers = f; // random order: any prefix covers the whole mound
  }

  // ------------------------------------------------------------------ ground leaves
  function makeGroundLeaf(x, y, sp) {
    return { x: x, y: y, sp: sp, rot: R() * TAU, fy: 0.46 + R() * 0.14, size: LEAF * L.S * L.depth(y) * (0.85 + R() * 0.3), tr: 0, ph: R() * TAU, res: false };
  }
  function initLeaves() {
    S.ground = [];
    var tries = 0;
    while (S.ground.length < N0 && tries < 30000) {
      tries++;
      var x = rnd(0.015, 0.985) * W, y = L.lawnTop + H * 0.02 + R() * (H - L.lawnTop - H * 0.035);
      var px = (x - L.pile.x) / (W * 0.08), py = (y - L.pile.y) / (H * 0.055);
      if (px * px + py * py < 1) continue;
      var gx = (x - L.girl.x) / (W * 0.045), gy = (y - L.girl.y + H * 0.01) / (H * 0.03);
      if (gx * gx + gy * gy < 1) continue;
      var dT = Math.sqrt(Math.pow((x - L.tree.x) / W, 2) + Math.pow((y - L.tree.y) / H * 1.6, 2));
      var p = 0.38 + 0.62 * Math.max(0, 1 - dT / 0.38) + (y < L.lawnTop + H * 0.07 ? 0.3 : 0);
      if (R() > p) continue;
      S.ground.push(makeGroundLeaf(x, y, Art.pickLeaf(R)));
    }
    S.ground.sort(function (a, b) { return a.y - b.y; });
  }
  function removeGround(leaf) {
    var i = S.ground.indexOf(leaf);
    if (i >= 0) { S.ground.splice(i, 1); if (!(leaf.near || leaf.res)) S.groundDirty = true; }
  }

  // ------------------------------------------------------------------ flights
  // kinds: 'pile' (ground -> pile), 'vortex' (climax swirl -> pile), 'fall' (canopy -> lawn),
  //        'drop' (bird beak -> pile), 'pop' (pile -> pile, decorative)
  function flyToPile(leaf, delay, power) {
    S.flights.push({
      kind: 'pile', sx: leaf.x, sy: leaf.y, sp: leaf.sp, size: leaf.size, u: rnd(-0.85, 0.85), v: rnd(0.3, 1),
      t: -delay, dur: rnd(1.0, 1.45) + (1 - power) * 0.2, apex: H * rnd(0.09, 0.2) * (0.6 + power * 0.6),
      rot: leaf.rot, spin: rnd(-6, 6), ph: R() * TAU, fl: rnd(5, 9), sw: rnd(-1, 1) * W * 0.05, fy0: leaf.fy
    });
  }
  function vortexToPile(leaf, delay) {
    var dx = leaf.x - L.pile.x, dy = (leaf.y - L.pile.y) / 0.42;
    S.flights.push({
      kind: 'vortex', sx: leaf.x, sy: leaf.y, sp: leaf.sp, size: leaf.size, u: rnd(-0.9, 0.9), v: rnd(0.2, 1),
      t: -delay, dur: rnd(2.6, 3.6), apex: H * rnd(0.18, 0.38), r0: Math.sqrt(dx * dx + dy * dy), th0: Math.atan2(dy, dx),
      dir: 1, rot: leaf.rot, spin: rnd(-7, 7), ph: R() * TAU, fl: rnd(5, 9), fy0: leaf.fy
    });
  }
  function fallFromTree(x, y, toPile) {
    var gx = clamp(x + rnd(-0.12, 0.05) * W, W * 0.03, W * 0.97), gy = L.lawnTop + H * 0.03 + R() * (H - L.lawnTop) * 0.55;
    if (toPile) { var p = pilePt(rnd(-0.6, 0.6), rnd(0.5, 1)); gx = p.x; gy = p.y; }
    var sp = Art.pickLeaf(R);
    S.flights.push({ kind: 'fall', sx: x, sy: y, gx: gx, gy: gy, sp: sp, size: LEAF * L.S * L.depth(gy) * rnd(0.85, 1.15), t: 0, dur: rnd(4.5, 6.5), rot: R() * TAU, spin: rnd(-2, 2), ph: R() * TAU, fl: rnd(2.2, 3.4), toPile: !!toPile });
  }
  function dropToPile(x, y, sp) {
    S.flights.push({ kind: 'drop', sx: x, sy: y, sp: sp, size: S.pile.leafSize, u: rnd(-0.5, 0.5), v: rnd(0.6, 1), t: 0, dur: rnd(0.7, 1.0), rot: R() * TAU, spin: rnd(-4, 4), ph: R() * TAU, fl: rnd(5, 8) });
  }
  function popFromPile(u, n, power) {
    for (var i = 0; i < n; i++) {
      var uu = clamp(u + rnd(-0.25, 0.25), -0.98, 0.98);
      var a = pilePt(uu, rnd(0.6, 1));
      var b = pilePt(clamp(uu + rnd(-0.5, 0.5), -0.95, 0.95), rnd(0.3, 1));
      S.flights.push({ kind: 'pop', sx: a.x, sy: a.y, tx: b.x, ty: b.y, sp: Art.pickLeaf(R), size: S.pile.leafSize, t: -rnd(0, 0.12), dur: rnd(0.9, 1.5) * (0.8 + power * 0.4), apex: H * rnd(0.05, 0.14) * (0.5 + power), rot: R() * TAU, spin: rnd(-7, 7), ph: R() * TAU, fl: rnd(5, 9) });
    }
  }

  // position of a flight: returns [x, y, groundY, heightRatio]
  var FP = [0, 0, 0, 0];
  function flightPos(f) {
    var s = clamp(f.t / f.dur, 0, 1), x, y, gy, z, tgt;
    if (f.kind === 'pile' || f.kind === 'pop') {
      if (f.kind === 'pile') tgt = pilePt(f.u, f.v); else tgt = { x: f.tx, y: f.ty };
      var e = eio(s);
      var gx = lerp(f.sx, tgt.x, e) + (f.sw || 0) * Math.sin(PI * s);
      gy = lerp(f.sy, tgt.y, e);
      z = f.apex * (s < 0.38 ? eout(s / 0.38) : 1 - ein((s - 0.38) / 0.62));
      var sway = Math.sin(T * f.fl + f.ph) * f.size * 0.6 * clamp(z / (f.apex * 0.3), 0, 1);
      x = gx + sway; y = gy - z;
      FP[3] = z / f.apex;
    } else if (f.kind === 'vortex') {
      tgt = pilePt(f.u, f.v);
      var e2 = eio(s);
      var th = f.th0 + f.dir * e2 * PI * 2.4;
      var r = f.r0 * (1 - e2);
      gy = L.pile.y + Math.sin(th) * r * 0.42 + (tgt.y - L.pile.y) * e2;
      x = L.pile.x + Math.cos(th) * r + (tgt.x - L.pile.x) * e2;
      z = f.apex * Math.pow(Math.sin(PI * s), 0.75);
      x += Math.sin(T * f.fl + f.ph) * f.size * 0.5 * Math.sin(PI * s);
      y = gy - z;
      FP[3] = z / f.apex;
    } else if (f.kind === 'fall') {
      var e3 = s * s * (3 - 2 * s) * 0.3 + s * 0.7;
      gy = f.gy;
      y = lerp(f.sy, f.gy, e3);
      x = lerp(f.sx, f.gx, s) + Math.sin(T * f.fl + f.ph) * W * 0.028 * (1 - s * 0.7);
      FP[3] = 1 - s;
    } else { // drop
      tgt = pilePt(f.u, f.v);
      x = lerp(f.sx, tgt.x, s) + Math.sin(T * f.fl + f.ph) * f.size * 0.4 * (1 - s);
      y = lerp(f.sy, tgt.y, ein(s));
      gy = tgt.y;
      FP[3] = 1 - s;
    }
    FP[0] = x; FP[1] = y; FP[2] = gy;
    return FP;
  }

  function updateFlights(dt) {
    var fl = S.flights;
    for (var i = fl.length - 1; i >= 0; i--) {
      var f = fl[i];
      f.t += dt;
      if (f.t > 0) f.rot += f.spin * dt * (f.kind === 'fall' ? 0.5 : 1);
      if (f.t >= f.dur) {
        fl.splice(i, 1);
        if (f.kind === 'pile' || f.kind === 'vortex') { addToPile(f.sp, f.u, f.v); Au.rustle(0.06); }
        else if (f.kind === 'drop') { addToPile(f.sp, f.u, f.v); Au.rustle(0.05); }
        else if (f.kind === 'fall') {
          if (f.toPile) addToPile(f.sp, rnd(-0.7, 0.7), rnd(0.5, 1));
          else { var g = makeGroundLeaf(f.gx, f.gy, f.sp); g.rot = f.rot; g.size = f.size; S.ground.push(g); S.extra++; S.groundDirty = true; }
        }
      }
    }
  }

  // ------------------------------------------------------------------ effects
  function addFx(o) { o.t = 0; S.fx.push(o); }

  // expose for the other parts
  var M = {
    S: S, rnd: rnd, clamp: clamp, lerp: lerp, eio: eio, eout: eout, ein: ein, dist: dist,
    pilePt: pilePt, pileWalk: pileWalk, pileGeom: pileGeom, addToPile: addToPile, removeGround: removeGround,
    flyToPile: flyToPile, vortexToPile: vortexToPile, fallFromTree: fallFromTree, dropToPile: dropToPile, popFromPile: popFromPile,
    flightPos: flightPos, addFx: addFx
  };

  // ================================================================== part 2: characters
  function playTime() { return S.first < 0 ? 0 : T - S.first; }
  function girlH(g) { return 232 * L.S * L.depth(g.gy !== undefined ? g.gy : g.y); }
  function dogSize(d) { return 165 * L.S * L.depth(d.gy !== undefined ? d.gy : d.y); }
  function birdSize(y) { return 50 * L.S * (y < L.lawnTop ? 0.66 : L.depth(y)); }

  function makeGirl() {
    return { x: L.girl.x, y: L.girl.y, f: -1, st: 'idle', sT: 0, blinkT: 2.5, blink: 0, look: 0, jump: 0, P: 0,
      act: 0, actT: 4, side: 1, rot: 0, legs: 'stand', phase: 0, smileT: 0, onPile: false, tgt: null, u: 0, wait: 2 };
  }
  function makeDog() {
    return { x: L.dog.x, y: L.dog.y, f: 1, st: 'lie', sT: 0, blinkT: 3, blink: 0, tilt: 0, perk: 0, react: 0, P: 0,
      mouth: 0, phase: 0, rot: 0, pose: 'lie', side: -1, wait: 3, onPile: false, lift: 0 };
  }
  function girlHip(g) {
    var h = girlH(g);
    return { x: g.x - g.f * h * 0.12, y: g.y - h * 0.27 - g.jump };
  }
  function girlBusy(g) { return g.st === 'climb' || g.st === 'top' || g.st === 'slide' || g.st === 'walk'; }

  function setGirl(g, st) { g.st = st; g.sT = 0; }
  function setDog(d, st) { d.st = st; d.sT = 0; }

  function girlHop(g, P) { g.P = P; setGirl(g, 'hop'); }

  function pileBase(side) {
    var P = S.pile;
    return { x: L.pile.x + side * (P.w * 1.1 + 8 * L.S), y: L.pile.y + P.d * 0.25 };
  }

  function updateGirl(g, dt) {
    g.sT += dt;
    g.blinkT -= dt;
    if (g.blinkT < 0) { g.blink = 0.13; g.blinkT = rnd(2, 5); }
    if (g.blink > 0) g.blink -= dt;
    if (g.smileT > 0) g.smileT -= dt;
    g.jump = 0; g.rot = 0; g.onPile = false; g.gy = undefined;
    var h = girlH(g), P = S.pile;
    switch (g.st) {
      case 'idle':
        g.legs = 'stand';
        g.actT -= dt;
        if (g.actT < 0) {
          g.act = (S.first < 0 || R() < 0.35) ? 1 : 2; // 1 = wave, 2 = look around
          g.actT = rnd(5, 8); g.actS = 0;
        }
        if (g.act) { g.actS = (g.actS || 0) + dt; if (g.actS > 1.6) g.act = 0; }
        break;
      case 'charge':
        if (!S.charge) setGirl(g, S.phase === 'end' ? 'wait' : 'idle');
        break;
      case 'hop':
        var s = g.sT / 0.6;
        g.jump = Math.sin(PI * clamp(s, 0, 1)) * h * (0.05 + 0.1 * g.P);
        if (s >= 1) { setGirl(g, S.phase === 'end' ? 'wait' : 'idle'); g.smileT = 1.4; }
        break;
      case 'amazed':
        if (g.sT > 0.4 && g.sT < 1.4) g.jump = Math.abs(Math.sin(g.sT * 7)) * h * 0.04;
        break;
      case 'cheer':
        g.jump = Math.abs(Math.sin(g.sT * 6.5)) * h * 0.09;
        if (g.sT > 1.45) { setGirl(g, 'wait'); g.wait = 0.6; g.smileT = 2; }
        break;
      case 'wait':
        g.legs = 'stand';
        if (g.sT > g.wait) {
          var b = pileBase(g.side);
          if (dist(g.x, g.y, b.x, b.y) > W * 0.02) { g.tgt = b; setGirl(g, 'walk'); }
          else { setGirl(g, 'climb'); }
        }
        break;
      case 'walk':
        var tb = pileBase(g.side);
        g.tgt = tb;
        var dx = tb.x - g.x, dy = tb.y - g.y, dd = Math.sqrt(dx * dx + dy * dy), sp = W * 0.14 * dt;
        g.f = dx >= 0 ? 1 : -1;
        g.phase += dt * 10;
        if (dd <= sp) { g.x = tb.x; g.y = tb.y; setGirl(g, 'climb'); }
        else { g.x += dx / dd * sp; g.y += dy / dd * sp; }
        break;
      case 'climb':
        var cs = clamp(g.sT / 1.9, 0, 1), side = g.side;
        g.u = lerp(side * 1.02, side * 0.07, cs);
        var cp = pileWalk(g.u, 0.8);
        g.f = -side; g.x = cp.x; g.gy = L.pile.y; g.y = cp.y; g.onPile = true;
        g.rot = g.f * cp.ang * 0.45; g.phase += dt * 7;
        if (cs > 0.1 && R() < dt * 4) Au.rustle(0.05);
        if (cs >= 1) setGirl(g, 'top');
        break;
      case 'top':
        var tp = pileWalk(g.side * 0.07, 0.8);
        g.x = tp.x; g.y = tp.y; g.gy = L.pile.y; g.onPile = true; g.rot = g.f * tp.ang;
        if (g.sT > 0.7) { setGirl(g, 'slide'); Au.slide(1.05, 1); g.popT = 0; }
        break;
      case 'slide':
        var ss = clamp(g.sT / 1.05, 0, 1), e = Math.pow(ss, 1.6);
        g.u = lerp(g.side * 0.07, -g.side * 1.12, e);
        var sv = lerp(0.8, 0.4, e);
        var spp = pileWalk(g.u, sv);
        g.x = spp.x; g.y = spp.y; g.gy = L.pile.y; g.onPile = true; g.rot = g.f * spp.ang;
        g.popT -= dt;
        if (g.popT < 0) { popFromPile(g.u, 1, 0.4); g.popT = 0.09; }
        if (ss >= 1) {
          var lb = pileBase(-g.side);
          g.x = lb.x; g.y = lb.y;
          popFromPile(-g.side * 0.95, 7, 0.7); Au.plop(0.35); Au.giggle();
          S.pileBounce = 1;
          setGirl(g, 'land');
        }
        break;
      case 'land':
        if (g.sT > 0.9) { g.side = -g.side; setGirl(g, 'wait'); g.wait = rnd(1.2, 2.6); g.smileT = 1.5; }
        break;
    }
  }

  function girlParams(g) {
    var h = girlH(g), ch = S.charge;
    var o = { x: g.x, y: g.y - g.jump, h: h, f: g.f, t: T, legs: 'stand', arms: 'down', lean: 0, face: { eyes: 'open', mouth: 'smile', look: 0 }, rot: g.rot, flutter: 0, scarf: 0, squash: 1 + Math.sin(T * 2.1) * 0.006 };
    if (g.blink > 0) o.face.eyes = 'closed';
    if (g.smileT > 0) { o.face.eyes = g.blink > 0 ? 'closed' : 'happy'; o.face.mouth = 'grin'; }
    switch (g.st) {
      case 'idle':
        if (g.act === 1) { o.arms = 'wave'; o.face.mouth = 'grin'; o.face.eyes = g.blink > 0 ? 'closed' : 'happy'; }
        else if (g.act === 2) { o.headTilt = Math.sin(g.actS * 3) * 0.15; o.face.look = Math.sin(g.actS * 3); }
        break;
      case 'charge':
        var c = ch ? ch.c : 0;
        o.legs = 'crouch'; o.c = 0.35 + 0.65 * c; o.arms = 'fists'; o.lean = 0.2 + 0.25 * c;
        o.face = { eyes: c > 0.15 ? 'squeeze' : 'open', mouth: 'puff', puff: c, strain: c, look: 0 };
        o.jitter = c * 1.6; o.squash = 1 - c * 0.05;
        break;
      case 'hop':
        var s = g.sT / 0.6;
        o.arms = 'up'; o.flutter = 1 - s; o.scarf = 1 - s;
        o.squash = s < 0.12 ? 0.92 : 1 + 0.05 * Math.sin(PI * s);
        o.face = s < 0.45 ? { eyes: 'wide', mouth: 'o' } : { eyes: 'happy', mouth: 'grin' };
        break;
      case 'amazed':
        o.arms = g.sT > 0.4 ? 'up' : 'down'; o.face = { eyes: 'wide', mouth: 'o', look: Math.sin(g.sT * 2) }; o.headTilt = -0.12 + Math.sin(g.sT * 2) * 0.1;
        break;
      case 'cheer':
        o.arms = 'up'; o.face = { eyes: 'happy', mouth: 'grin' }; o.flutter = 0.6; o.scarf = 0.5;
        break;
      case 'walk':
        o.legs = 'walk'; o.phase = g.phase; o.arms = 'swing';
        break;
      case 'climb':
        o.legs = 'walk'; o.phase = g.phase; o.arms = 'balance'; o.lean = 0.25; o.face.mouth = 'grin';
        break;
      case 'top':
        o.legs = g.sT > 0.2 ? 'sit' : 'crouch'; o.c = 0.7; o.arms = 'up'; o.face = { eyes: 'happy', mouth: 'grin' }; o.lean = -0.1;
        break;
      case 'slide':
        o.legs = 'sit'; o.arms = 'up'; o.face = { eyes: 'wide', mouth: 'grin' }; o.lean = -0.25; o.flutter = 1; o.scarf = 1;
        break;
      case 'land':
        o.legs = 'sit'; o.arms = 'up'; o.face = { eyes: 'happy', mouth: 'grin' }; o.lean = -0.1;
        break;
    }
    if (S.charge && g.st !== 'charge') { o.face.eyes = 'squeeze'; o.face.mouth = 'puff'; o.face.puff = S.charge.c; }
    return o;
  }

  // ------------------------------------------------------------------ dog
  function dogReact(P) {
    var d = S.dog;
    d.react = 1.6; d.P = P;
    if (P > 0.55 && R() < 0.75) setTimeout(function () { Au.woof(); d.mouth = 1; }, 350);
  }
  function updateDog(d, dt) {
    d.sT += dt;
    d.blinkT -= dt;
    if (d.blinkT < 0) { d.blink = 0.15; d.blinkT = rnd(2.5, 6); }
    if (d.blink > 0) d.blink -= dt;
    if (d.mouth > 0) d.mouth = Math.max(0, d.mouth - dt * 2.5);
    d.rot = 0; d.lift = 0; d.onPile = false; d.gy = undefined;
    var g = S.girl, P = S.pile;
    // curiosity reaction (ears up, tilting head at the girl)
    if (d.react > 0) {
      d.react -= dt;
      d.perk = Math.min(1, d.perk + dt * 8);
      d.tilt = Math.sin(d.react * 5) * 0.25 * (d.P > 0.5 ? 1 : 0.5) - 0.08;
    } else {
      d.perk = Math.max(0, d.perk - dt * 2);
      d.tilt = lerp(d.tilt, Math.sin(T * 0.4) * 0.06, dt * 3);
    }
    switch (d.st) {
      case 'lie':
        d.pose = 'lie';
        break;
      case 'stand':
        d.pose = 'stand';
        d.f = g.x > d.x ? 1 : -1;
        if (S.phase === 'end' && d.sT > 2.2) { setDog(d, 'wait'); d.wait = rnd(1, 2.5); }
        break;
      case 'wait':
        d.pose = 'stand';
        if (d.sT > d.wait) setDog(d, 'run');
        break;
      case 'run':
        d.pose = 'run';
        var lp = { x: L.pile.x + d.side * (P.w * 1.55 + W * 0.02), y: L.pile.y + P.d * 0.45 };
        var dx = lp.x - d.x, dy = lp.y - d.y, dd = Math.sqrt(dx * dx + dy * dy), sp = W * 0.28 * dt;
        d.phase += dt * 16;
        if (dd > W * 0.01) d.f = dx >= 0 ? 1 : -1;
        if (dd <= sp) { d.x = lp.x; d.y = lp.y; setDog(d, 'jump'); d.jx = d.x; d.jy = d.y; Au.woof(); d.mouth = 1; }
        else { d.x += dx / dd * sp; d.y += dy / dd * sp; }
        break;
      case 'jump':
        d.pose = 'jump';
        var js = clamp(d.sT / 0.6, 0, 1);
        var tp = pileWalk(d.side * 0.15, 0.85);
        d.f = -d.side;
        d.x = lerp(d.jx, tp.x, js); d.y = lerp(d.jy, tp.y, js) - Math.sin(PI * js) * H * 0.13;
        d.onPile = js > 0.5; d.gy = lerp(d.jy, L.pile.y, js);
        if (js >= 1) { setDog(d, 'sink'); popFromPile(d.side * 0.15, 12, 0.9); Au.plop(0.45); S.pileBounce = 1; }
        break;
      case 'sink':
        d.pose = 'lie';
        var sp2 = pileWalk(d.side * 0.15, 0.85);
        d.x = sp2.x; d.y = sp2.y; d.onPile = true; d.gy = L.pile.y;
        d.f = d.side; // turn around to slide back down
        d.rot = d.f * sp2.ang;
        if (d.sT > 0.7) { setDog(d, 'slide'); Au.slide(0.8, 0.7); }
        break;
      case 'slide':
        d.pose = 'lie';
        var ds = clamp(d.sT / 0.8, 0, 1), e = Math.pow(ds, 1.5);
        var u = lerp(d.side * 0.15, d.side * 1.12, e);
        var q = pileWalk(u, lerp(0.85, 0.45, e));
        d.x = q.x; d.y = q.y; d.onPile = true; d.gy = L.pile.y; d.rot = d.f * q.ang;
        if (R() < dt * 10) popFromPile(u, 1, 0.3);
        if (ds >= 1) { var bb = pileBase(d.side); d.x = bb.x + d.side * W * 0.02; d.y = bb.y + P.d * 0.2; setDog(d, 'shake'); }
        break;
      case 'shake':
        d.pose = 'stand';
        if (d.sT > 0.9) { setDog(d, 'wait'); d.wait = rnd(3, 6); d.side = -d.side; d.mouth = 1; }
        break;
    }
  }
  function dogParams(d) {
    var o = { x: d.x, y: d.y, size: dogSize(d), f: d.f, pose: d.pose, phase: d.phase, t: T, headTilt: d.tilt, earPerk: d.perk, blink: d.blink > 0, mouthOpen: d.mouth, rot: d.rot, wag: 0.12, wagSpeed: 3 };
    if (S.phase === 'end') { o.wag = 0.45; o.wagSpeed = 14; }
    if (d.st === 'shake') { o.headTilt = Math.sin(d.sT * 40) * 0.25; }
    if (d.st === 'lie' && d.react <= 0) o.headTilt = d.tilt;
    return o;
  }

  // ------------------------------------------------------------------ sparrows
  var birdId = 0;
  function freePerch() {
    var used = {}, free = [], i;
    for (i = 0; i < S.birds.length; i++) { var p = S.birds[i].perch; if (p !== null && p !== undefined && p >= 0) used[p] = 1; }
    for (i = 0; i < L.perches.length; i++) if (!used[i]) free.push(i);
    return free.length ? free[Math.floor(R() * free.length)] : -1;
  }
  function lawnSpot() {
    var P = S.pile, a = R() * TAU, r = Math.max(P.w, W * 0.08) * rnd(1.25, 1.9);
    return { x: clamp(L.pile.x + Math.cos(a) * r, W * 0.05, W * 0.95), y: clamp(L.pile.y + P.d * 0.3 + Math.sin(a) * r * 0.32, L.lawnTop + H * 0.05, H * 0.96) };
  }
  function spawnBird() {
    var right = R() < 0.7;
    var b = { id: birdId++, x: right ? W + rnd(30, 90) : -rnd(30, 90), y: rnd(0.0, 0.22) * H, f: right ? -1 : 1, st: 'perch', sT: 0, flap: R() * 6,
      leaf: null, target: null, perch: null, hopT: rnd(0.5, 2), hopS: 9, wait: rnd(1, 2.5), blink: 0, slider: false, rot: 0, pose: 'perch', startle: 0, onPile: false };
    S.birds.push(b);
    return b;
  }
  function flyTo(b, x, y, next, dur) {
    var d = dist(b.x, b.y, x, y);
    b.path = { sx: b.x, sy: b.y, ex: x, ey: y, cx: (b.x + x) / 2, cy: Math.min(b.y, y) - H * rnd(0.04, 0.12) - d * 0.1, dur: dur || clamp(d / (W * 0.5), 0.45, 2.2) };
    b.st = 'fly'; b.sT = 0; b.next = next;
    if (Math.abs(x - b.x) > 2) b.f = x >= b.x ? 1 : -1;
  }
  function birdToPerch(b) {
    var p = freePerch();
    if (p < 0) { var gp = lawnSpot(); b.perch = null; flyTo(b, gp.x, gp.y, 'gidle'); }
    else { b.perch = p; flyTo(b, L.perches[p].x, L.perches[p].y, 'perch'); }
  }
  function helpersActive() {
    if (S.phase === 'end') return true;
    return S.phase === 'play' && (S.pile.f >= 0.05 || playTime() > 9 || T > 22);
  }
  function birdFetch(b) {
    var cand = [], i;
    for (i = 0; i < S.ground.length; i++) if (!S.ground[i].res) cand.push(S.ground[i]);
    if (!cand.length) return false;
    var leaf = cand[Math.floor(R() * cand.length)];
    leaf.res = true; S.groundDirty = true; b.target = leaf; b.perch = null;
    var side = leaf.x >= b.x ? 1 : -1;
    flyTo(b, leaf.x - side * birdSize(leaf.y) * 0.45, leaf.y, 'peck');
    return true;
  }
  function birdSlide(b) {
    var side = R() < 0.5 ? -1 : 1, u0 = side * rnd(0.04, 0.2);
    var tp = pileWalk(u0, 0.88);
    b.side = side; b.u0 = u0; b.perch = null;
    flyTo(b, tp.x, tp.y, 'slideTop', 0.6);
  }
  function birdThink(b) {
    if (S.phase === 'climax') return;
    if (helpersActive() && R() < 0.85 && birdFetch(b)) return;
    if (S.phase === 'end' && b.slider) { birdSlide(b); return; }
  }
  function birdArrive(b) {
    var n = b.next; b.sT = 0;
    if (n === 'perch' || n === 'gidle') { b.st = n; b.wait = rnd(1.2, 3.2); }
    else if (n === 'peck') { b.st = 'peck'; }
    else if (n === 'drop') {
      if (b.leaf !== null) { dropToPile(b.x + b.f * b.size * 0.48, b.y - b.size * 0.46, b.leaf); b.leaf = null; }
      if (S.phase !== 'climax' && R() < 0.55 && birdFetch(b)) return;
      if (S.phase === 'end' && b.slider) { var gp = lawnSpot(); flyTo(b, gp.x, gp.y, 'gidle'); return; }
      birdToPerch(b);
    } else if (n === 'circle') { b.st = 'circle'; }
    else if (n === 'slideTop') { b.st = 'slideTop'; b.f = b.side; }
  }
  function updateBird(b, dt) {
    b.sT += dt; b.rot = 0; b.pose = 'perch'; b.happy = false; b.dy = 0; b.onPile = false;
    b.size = birdSize(b.st === 'slide' || b.st === 'slideTop' ? L.pile.y : b.st === 'fly' ? Math.max(b.y, b.path ? b.path.ey : b.y) : b.y);
    if (b.blink > 0) b.blink -= dt; else if (R() < dt * 0.4) b.blink = 0.12;
    if (b.startle > 0) { b.startle -= dt; }
    switch (b.st) {
      case 'fly':
        var p = b.path, s = clamp(b.sT / p.dur, 0, 1), e = eio(s), k = 1 - e;
        b.x = k * k * p.sx + 2 * k * e * p.cx + e * e * p.ex;
        b.y = k * k * p.sy + 2 * k * e * p.cy + e * e * p.ey;
        b.flap += dt * 30; b.pose = 'fly';
        b.size = birdSize(lerp(p.sy, p.ey, e) > L.lawnTop ? Math.max(b.y, L.lawnTop) : b.y);
        if (s >= 1) { b.x = p.ex; b.y = p.ey; birdArrive(b); }
        break;
      case 'perch':
      case 'gidle':
        b.hopT -= dt;
        if (b.hopT < 0) {
          b.hopT = rnd(0.7, 2.4); b.hopS = 0;
          if (R() < 0.4) b.f = -b.f;
          if (b.st === 'gidle') { b.hx = clamp(b.x + rnd(-1, 1) * b.size * 0.7, W * 0.03, W * 0.97); b.hx0 = b.x; }
          if (R() < 0.18) Au.chirp(0.035);
        }
        if (b.hopS < 0.2) {
          b.hopS += dt;
          var hs = clamp(b.hopS / 0.2, 0, 1);
          b.dy = -Math.sin(PI * hs) * b.size * 0.18;
          if (b.st === 'gidle' && b.hx !== undefined) b.x = lerp(b.hx0, b.hx, hs);
        } else if (b.st === 'gidle' && (T + b.id) % 3 < 0.5) b.pose = 'peck';
        if (b.startle > 0) { b.pose = 'fly'; b.flap += dt * 30; b.dy = -Math.sin(PI * clamp(b.startle / 0.5, 0, 1)) * b.size * 0.6; }
        if (b.sT > b.wait) { b.sT = 0; b.wait = rnd(1.5, 3.5); birdThink(b); }
        break;
      case 'peck':
        b.pose = Math.floor(b.sT / 0.14) % 2 ? 'peck' : 'perch';
        if (b.target && b.sT > 0.12 && b.sT < 0.3) b.target.tr = 0.6;
        if (b.sT > 0.5) {
          var t = b.target; b.target = null;
          if (t && S.ground.indexOf(t) >= 0) { removeGround(t); b.leaf = t.sp; Au.rustle(0.04); }
          if (b.leaf !== null) { var tp = pilePt(rnd(-0.4, 0.4), 1); flyTo(b, tp.x, tp.y - H * 0.07, 'drop'); }
          else if (S.phase === 'end' && b.slider) { b.st = 'gidle'; b.sT = 0; }
          else birdToPerch(b);
        }
        break;
      case 'circle':
        b.ca += dt * b.cs;
        b.x = L.pile.x + Math.cos(b.ca) * b.crx;
        b.y = L.pile.y - b.cz + Math.sin(b.ca) * b.crx * 0.3 + Math.sin(T * 2 + b.id) * H * 0.02;
        b.f = -Math.sin(b.ca) >= 0 ? 1 : -1;
        b.pose = 'fly'; b.flap += dt * 30;
        b.size = birdSize(L.pile.y + Math.sin(b.ca) * b.crx * 0.3);
        break;
      case 'slideTop':
        var q0 = pileWalk(b.u0, 0.88);
        b.x = q0.x; b.y = q0.y; b.onPile = true; b.rot = b.f * q0.ang * 0.5;
        if (b.sT > 0.35) { b.st = 'slide'; b.sT = 0; Au.chirp(0.05); }
        break;
      case 'slide':
        var ss = clamp(b.sT / 0.9, 0, 1), se = Math.pow(ss, 1.5);
        var u = lerp(b.u0, b.side * 1.1, se);
        var q = pileWalk(u, lerp(0.88, 0.45, se));
        b.x = q.x; b.y = q.y; b.onPile = true; b.rot = b.f * q.ang; b.pose = 'slide'; b.happy = true;
        if (ss >= 1) { var bb = pileBase(b.side); b.x = bb.x + b.side * rnd(0, W * 0.03); b.y = bb.y + rnd(0, S.pile.d * 0.4); b.st = 'gidle'; b.sT = 0; b.wait = rnd(1.5, 4); if (R() < 0.6) Au.chirp(0.05); }
        break;
    }
  }

  // ------------------------------------------------------------------ input, charge, release
  function reach(P) { return Math.sqrt(W * (H - L.lawnTop)) * (0.095 + 0.16 * P); }

  function startCharge(x, y, id) {
    var g = S.girl;
    var ay = Math.max(y, L.lawnTop + H * 0.03);
    S.charge = { id: id, x: x, y: ay, t0: T, c: 0 };
    S.lastAim = { x: x, y: y };
    Au.startCharge();
    if (!girlBusy(g)) { setGirl(g, 'charge'); if (Math.abs(x - g.x) > 4) g.f = x < g.x ? 1 : -1; }
  }

  function blowLeaves(ax, ay, P, hip) {
    var Rr = reach(P), sel = [], i, lf;
    for (i = 0; i < S.ground.length; i++) {
      lf = S.ground[i];
      if (lf.res) continue;
      var dx = lf.x - ax, dy = (lf.y - ay) / 0.5;
      if (dx * dx + dy * dy < Rr * Rr) { sel.push(lf); lf.sel = 1; }
      else if (dist(lf.x, lf.y, S.girl.x, S.girl.y) < W * 0.07) { sel.push(lf); lf.sel = 1; }
    }
    var minN = Math.round(3 + 7 * P);
    if (sel.length < minN) {
      var rest = S.ground.filter(function (q) { return !q.sel && !q.res; });
      rest.sort(function (a, b) { return dist(a.x, a.y, ax, ay) - dist(b.x, b.y, ax, ay); });
      for (i = 0; i < rest.length && sel.length < minN; i++) { if (dist(rest[i].x, rest[i].y, ax, ay) < W * 0.5) sel.push(rest[i]); }
    }
    for (i = 0; i < sel.length; i++) {
      lf = sel[i]; lf.sel = 0;
      removeGround(lf);
      flyToPile(lf, dist(hip.x, hip.y, lf.x, lf.y) / (W * 1.3) + R() * 0.12, P);
    }
    if (sel.length) { Au.rustle(0.08); setTimeout(function () { Au.rustle(0.06); }, 120); }
  }

  function startleBirds(P) {
    for (var i = 0; i < S.birds.length; i++) {
      var b = S.birds[i];
      if ((b.st === 'perch' || b.st === 'gidle') && (P > 0.6 || b.y > L.lawnTop)) b.startle = 0.5;
    }
    if (S.birds.length && P > 0.5) Au.chirp(0.05, 0.1);
  }

  function release() {
    var ch = S.charge; if (!ch) return;
    S.charge = null; Au.endCharge();
    var big = S.phase === 'play' && S.climaxReady;
    var P = big ? 1 : 0.25 + 0.75 * ch.c;
    Au.fart(P); Au.whoosh(0.25 + P * 0.6, 0.45 + P * 0.55, 0.05);
    var g = S.girl, busy = girlBusy(g);
    var hip = girlHip(g);
    var dx = ch.x - hip.x, dy = ch.y - hip.y, dl = Math.sqrt(dx * dx + dy * dy) || 1;
    if (busy) { dx = -g.f; dy = 0.2; dl = 1; }
    addFx({ kind: 'puff', x: hip.x, y: hip.y, dx: dx / dl, dy: dy / dl, P: P, dur: 0.55 + P * 0.5, h: girlH(g) });
    if (S.phase !== 'climax') addFx({ kind: 'ring', x: ch.x, y: ch.y, r: reach(P), dur: 0.8 });
    if (!busy) girlHop(g, P);
    dogReact(P);
    startleBirds(P);
    if (big) {
      for (var k = 0; k < S.ground.length; k++) S.ground[k].tr = 0;
      startClimax();
      return;
    }
    if (S.phase === 'play') {
      blowLeaves(ch.x, ch.y, P, hip);
    } else if (S.phase === 'end') {
      blowLeaves(ch.x, ch.y, P, hip);
      var u = clamp((ch.x - L.pile.x) / Math.max(1, S.pile.w), -0.9, 0.9);
      popFromPile(u, Math.round(5 + P * 14), P);
      Au.plop(0.15 + P * 0.25);
      S.pileBounce = Math.min(1, S.pileBounce + 0.4 + P * 0.4);
    }
    for (var i = 0; i < S.ground.length; i++) S.ground[i].tr = 0;
  }

  function tapCharacter(x, y) {
    var g = S.girl, h = girlH(g);
    if (Math.abs(x - g.x) < h * 0.32 && y > g.y - g.jump - h * 1.05 && y < g.y + h * 0.08) {
      if (g.st === 'wait' || g.st === 'land' || g.st === 'cheer') { g.side = g.x >= L.pile.x ? 1 : -1; setGirl(g, 'wait'); g.wait = 0; }
      Au.giggle(); g.smileT = 1;
      return true;
    }
    var d = S.dog, ds = dogSize(d);
    if (Math.abs(x - (d.x + d.f * ds * 0.05)) < ds * 0.55 && y > d.y - ds * 0.62 && y < d.y + ds * 0.08) {
      if (d.st === 'wait' || d.st === 'stand') { d.side = d.x >= L.pile.x ? 1 : -1; setDog(d, 'run'); }
      Au.woof(); d.mouth = 1;
      return true;
    }
    for (var i = 0; i < S.birds.length; i++) {
      var b = S.birds[i];
      if (dist(x, y, b.x, b.y - b.size * 0.35) < Math.max(b.size * 0.9, 26)) {
        if (b.st === 'perch' || b.st === 'gidle') { b.slider = true; birdSlide(b); }
        Au.chirp(0.06);
        return true;
      }
    }
    return false;
  }

  function onDown(e) {
    Au.unlock();
    if (e.cancelable) e.preventDefault();
    if (S.charge) return;
    S.lastInput = T; if (S.first < 0) S.first = T;
    if (S.phase === 'end' && tapCharacter(e.clientX, e.clientY)) return;
    S.holdId = e.pointerId; S.holdRestart = 0;
    startCharge(e.clientX, e.clientY, e.pointerId);
  }
  function onMove(e) {
    if (S.charge && e.pointerId === S.charge.id) {
      S.charge.x = e.clientX; S.charge.y = Math.max(e.clientY, L.lawnTop + H * 0.03);
      S.lastAim = { x: e.clientX, y: e.clientY };
      var g = S.girl;
      if (g.st === 'charge' && Math.abs(e.clientX - g.x) > 10) g.f = e.clientX < g.x ? 1 : -1;
    }
  }
  function onUp(e) {
    Au.unlock();
    if (e.pointerId === S.holdId) { S.holdId = null; S.holdRestart = 0; }
    if (S.charge && e.pointerId === S.charge.id) { S.lastInput = T; release(); }
  }

  // ------------------------------------------------------------------ the big moment
  function effectiveF() {
    var n = S.pile.leaves.length;
    for (var i = 0; i < S.flights.length; i++) { var k = S.flights[i].kind; if (k === 'pile' || k === 'drop') n++; }
    return n / N0;
  }
  function startClimax() {
    S.phase = 'climax'; S.climaxT = 0; S.wind = 1;
    if (S.charge) { S.charge = null; Au.endCharge(); }
    Au.whoosh(1.6, 4.6);
    for (var k = 0; k < 9; k++) Au.chirp(0.045, 0.3 + k * 0.28 + R() * 0.2);
    var flock = Math.max(0, 14 - S.birds.length), i;
    for (i = 0; i < flock; i++) { var nb = spawnBird(); nb.x = W + rnd(20, 260); nb.y = rnd(-0.05, 0.25) * H; nb.f = -1; }
    S.birds.forEach(function (b) {
      if (b.leaf !== null) { dropToPile(b.x, b.y, b.leaf); b.leaf = null; }
      if (b.target) { b.target.res = false; b.target = null; }
      b.perch = null; b.slider = false;
      b.crx = W * rnd(0.16, 0.42); b.cz = H * rnd(0.14, 0.36); b.cs = rnd(1.0, 1.6); b.ca = rnd(0, TAU);
      flyTo(b, L.pile.x + Math.cos(b.ca) * b.crx, L.pile.y - b.cz + Math.sin(b.ca) * b.crx * 0.3, 'circle', rnd(0.7, 1.3));
    });
    var gl = S.ground.slice(); S.ground = []; S.groundDirty = true;
    gl.forEach(function (leaf) { leaf.res = false; vortexToPile(leaf, 0.35 + R() * 0.9 + Math.abs(leaf.x - L.pile.x) / W * 0.4); });
    for (i = 0; i < 10 && canopy.spawn.length; i++) { var sp = canopy.spawn[Math.floor(R() * canopy.spawn.length)]; fallFromTree(sp.x + rnd(-20, 20), sp.y, true); }
    var g = S.girl;
    setGirl(g, 'amazed'); g.f = g.x > L.pile.x ? -1 : 1;
    setDog(S.dog, 'stand');
  }
  function finishClimax() {
    S.phase = 'end'; S.endT = 0;
    Au.chime(9, 0.1, 72); Au.plop(0.5);
    S.pileBounce = 1; popFromPile(0, 10, 1);
    S.birds.forEach(function (b, i) {
      b.slider = i < 4;
      if (b.slider) { var gp = lawnSpot(); flyTo(b, gp.x, gp.y, 'gidle', rnd(0.8, 1.4)); }
      else birdToPerch(b);
    });
    var g = S.girl; setGirl(g, 'cheer'); g.side = g.x >= L.pile.x ? 1 : -1;
    setDog(S.dog, 'stand'); S.dog.side = -1;
    setTimeout(function () { Au.woof(); S.dog.mouth = 1; }, 600);
  }

  // ------------------------------------------------------------------ update
  function update(dt) {
    // charge
    var ch = S.charge, i;
    if (ch) {
      ch.c = clamp((T - ch.t0) / 1.1, 0, 1);
      Au.setCharge(ch.c);
      var Rr = reach(0.25 + 0.75 * ch.c), Rm = reach(1) * 1.08;
      for (i = 0; i < S.ground.length; i++) {
        var lf = S.ground[i], dx = lf.x - ch.x, dy = (lf.y - ch.y) / 0.5, d2 = dx * dx + dy * dy;
        var near = d2 < Rm * Rm;
        if (near !== !!lf.near) { lf.near = near; if (!lf.res) S.groundDirty = true; }
        var want = d2 < Rr * Rr ? 0.35 + ch.c * 0.65 : 0;
        lf.tr = lerp(lf.tr, want, Math.min(1, dt * 10));
      }
      if (ch.auto && T - ch.t0 > 1.3) release();
      else if (T - ch.t0 > 2.6) { release(); if (S.holdId !== null) S.holdRestart = T + 0.45; }
    } else {
      for (i = 0; i < S.ground.length; i++) {
        var lg = S.ground[i];
        if (lg.tr > 0) lg.tr = Math.max(0, lg.tr - dt * 3);
        else if (lg.near) { lg.near = false; if (!lg.res) S.groundDirty = true; }
      }
      if (S.holdId !== null && S.holdRestart > 0 && T > S.holdRestart && S.lastAim) {
        S.holdRestart = 0; startCharge(S.lastAim.x, S.lastAim.y, S.holdId);
      }
    }
    updateFlights(dt);
    updateGirl(S.girl, dt);
    updateDog(S.dog, dt);
    for (i = 0; i < S.birds.length; i++) updateBird(S.birds[i], dt);
    // more sparrows gather as the pile grows
    if (S.phase === 'play') {
      var pt = playTime(), f = S.pile.f, want = 0;
      if (f > 0.03 || pt > 5 || T > 18) want = 1;
      want = Math.max(want, Math.floor(f * 14));
      if (pt > 14 || T > 30) want = Math.max(want, 2);
      if (pt > 22 || T > 40) want = Math.max(want, 3);
      if (pt > 30) want = Math.max(want, 4);
      want = Math.min(want, 7);
      S.birdSpawnT = (S.birdSpawnT || 0) - dt;
      if (S.birds.length < want && S.birdSpawnT <= 0) {
        var nb = spawnBird(); birdToPerch(nb); Au.chirp(0.05, 0.4); S.birdSpawnT = 0.8;
      }
      // the big moment: when the pile is half way, or the clock says so
      if (S.climaxAt < 0) {
        var fe = effectiveF();
        if (fe >= 0.6) S.climaxAt = T + 1.6;
        else if ((S.first >= 0 && T - S.first >= 38) || T >= 52) S.climaxAt = T + 0.3;
      } else if (T >= S.climaxAt && !S.climaxReady) {
        // the next puff is the big one; if nobody is pressing, she does it by herself
        S.climaxReady = true;
        if (!S.charge) {
          var g0 = S.girl;
          S.charge = { id: null, x: L.pile.x, y: L.pile.y + S.pile.d * 0.5, t0: T, c: 0, auto: true };
          Au.startCharge();
          setGirl(g0, 'charge'); g0.f = L.pile.x < g0.x ? 1 : -1;
        }
      }
    } else if (S.phase === 'climax') {
      S.climaxT += dt;
      var vort = 0;
      for (i = 0; i < S.flights.length; i++) if (S.flights[i].kind === 'vortex') vort++;
      if (S.climaxT > 4.2 && vort === 0) finishClimax();
    } else {
      S.endT += dt;
    }
    // fx
    for (i = S.fx.length - 1; i >= 0; i--) { S.fx[i].t += dt; if (S.fx[i].t > S.fx[i].dur) S.fx.splice(i, 1); }
    S.pileBounce *= Math.exp(-dt * 3);
    S.light = lerp(S.light, S.phase === 'end' ? 1 : 0, Math.min(1, dt * 0.7));
    S.wind = lerp(S.wind, S.phase === 'climax' && S.climaxT < 3.5 ? 1 : 0, Math.min(1, dt * 1.2));
    for (i = 0; i < clouds.length; i++) { var cl = clouds[i]; cl.x += cl.v * dt; if (cl.x > W + 20) cl.x = L.houseR - cl.w; }
    S.cloudShadowX += dt * 0.011; if (S.cloudShadowX > 1.7) S.cloudShadowX = -0.7;
    // leaves keep falling from the maple
    S.nextFall -= dt;
    if (S.nextFall < 0 && S.phase !== 'climax' && canopy.spawn.length) {
      var sp = canopy.spawn[Math.floor(R() * canopy.spawn.length)];
      fallFromTree(sp.x + rnd(-30, 30), sp.y + rnd(0, 20), S.phase === 'end' && R() < 0.5);
      S.nextFall = S.phase === 'end' ? rnd(5, 9) : rnd(3.5, 7);
    }
    renderPileIfNeeded(false);
  }

  // ------------------------------------------------------------------ render
  // resting leaves live in a cached layer; only the ones that move are drawn every frame
  var groundCv = null, groundTop = 0;
  function makeGroundCanvas() {
    groundTop = Math.floor(L.lawnTop - LEAF * L.S);
    groundCv = Art.canvas(W * dpr, (H - groundTop) * dpr + 2);
    S.groundDirty = true;
  }
  function renderGround() {
    var c = groundCv.getContext('2d');
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, groundCv.width, groundCv.height);
    for (var i = 0; i < S.ground.length; i++) {
      var lf = S.ground[i];
      if (lf.near || lf.res) continue;
      Art.drawLeaf(c, dpr, sprites.ground[lf.sp], lf.x, lf.y - groundTop, lf.size, lf.rot, lf.fy);
    }
    c.setTransform(1, 0, 0, 1, 0, 0);
    S.groundDirty = false;
  }
  function drawGroundLeaves() {
    if (S.groundDirty) renderGround();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(groundCv, 0, Math.round(groundTop * dpr));
    for (var i = 0; i < S.ground.length; i++) {
      var lf = S.ground[i];
      if (!(lf.near || lf.res)) continue;
      var tr = lf.tr, x = lf.x, y = lf.y, rot = lf.rot;
      if (tr > 0.01) {
        x += Math.sin(T * 38 + lf.ph) * tr * 1.8 * L.S;
        y -= Math.abs(Math.sin(T * 23 + lf.ph)) * tr * 2.2 * L.S;
        rot += Math.sin(T * 29 + lf.ph) * tr * 0.18;
      }
      Art.drawLeaf(ctx, dpr, sprites.ground[lf.sp], x, y, lf.size, rot, lf.fy);
    }
  }
  function drawFlights(shadowsOnly) {
    var fl = S.flights, i, f, p;
    if (shadowsOnly) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = 'rgba(25,30,8,0.16)';
      ctx.beginPath();
      for (i = 0; i < fl.length; i++) {
        f = fl[i]; if (f.t <= 0 || f.kind === 'drop') continue;
        p = flightPos(f);
        if (p[2] < L.lawnTop) continue;
        var r = f.size * 0.28 * (1 - p[3] * 0.4);
        ctx.moveTo(p[0] + r, p[2]); ctx.ellipse(p[0], p[2], r, r * 0.4, 0, 0, TAU);
      }
      ctx.fill();
      return;
    }
    for (i = 0; i < fl.length; i++) {
      f = fl[i];
      if (f.t <= 0) {
        if (f.kind === 'pile' || f.kind === 'vortex') {
          Art.drawLeaf(ctx, dpr, sprites.ground[f.sp], f.sx + Math.sin(T * 38 + f.ph) * 1.5, f.sy, f.size, f.rot, f.fy0);
        }
        continue;
      }
      p = flightPos(f);
      var fy = Math.cos(T * f.fl * 0.8 + f.ph);
      fy = (fy < 0 ? -1 : 1) * Math.max(0.18, Math.abs(fy));
      Art.drawLeaf(ctx, dpr, sprites.air[f.sp], p[0], p[1], f.size, f.rot, fy);
    }
  }
  function drawPile() {
    if (S.pile.w < 2) return;
    var wob = S.pileBounce * Math.sin(T * 22);
    var sx = 1 + 0.02 * wob, sy = 1 - 0.035 * wob;
    ctx.setTransform(dpr * sx, 0, 0, dpr * sy, L.pile.x * dpr, L.pile.y * dpr);
    ctx.drawImage(pileCv, -pileO.ox, -pileO.oy, pileO.w, pileO.h);
  }
  function drawGirl() {
    var g = S.girl, o = girlParams(g);
    if (!g.onPile) {
      var sh = 1 - clamp(g.jump / (o.h * 0.2), 0, 0.6);
      Ac.shadow(ctx, dpr, g.x + o.h * 0.02, g.y, o.h * 0.17 * sh, o.h * 0.04 * sh, 0.3);
    }
    Ac.drawGirl(ctx, dpr, o);
  }
  function drawDog() {
    var d = S.dog, o = dogParams(d);
    if (!d.onPile && d.st !== 'jump') Ac.shadow(ctx, dpr, d.x - d.f * o.size * 0.05, d.y, o.size * 0.42, o.size * 0.055, 0.28);
    Ac.drawDog(ctx, dpr, o);
  }
  function drawBird(b) {
    if (!b.onPile && b.st !== 'fly' && b.st !== 'circle' && b.y > L.lawnTop) Ac.shadow(ctx, dpr, b.x, b.y, b.size * 0.3, b.size * 0.06, 0.25);
    var o = { x: b.x, y: b.y + (b.dy || 0), size: b.size, f: b.f, pose: b.pose, flap: b.flap, rot: b.rot, leaf: b.leaf, blink: b.blink > 0, happy: b.happy };
    Ac.drawBird(ctx, dpr, o, sprites);
  }
  function isGroundBird(b) { return b.st === 'gidle' || b.st === 'peck' || b.st === 'slideTop' || b.st === 'slide'; }

  var drawList = [];
  function drawActors() {
    drawList.length = 0;
    var front = L.pile.y + S.pile.d + 1;
    drawList.push({ y: L.pile.y, k: 0 });
    drawList.push({ y: S.girl.onPile ? front + 1 : S.girl.y, k: 1 });
    drawList.push({ y: S.dog.onPile ? front + 2 : S.dog.y, k: 2 });
    for (var i = 0; i < S.birds.length; i++) { var b = S.birds[i]; if (isGroundBird(b)) drawList.push({ y: b.onPile ? front + 3 : b.y, k: 3, b: b }); }
    drawList.sort(function (a, b) { return a.y - b.y; });
    for (i = 0; i < drawList.length; i++) {
      var it = drawList[i];
      if (it.k === 0) drawPile(); else if (it.k === 1) drawGirl(); else if (it.k === 2) drawDog(); else drawBird(it.b);
    }
  }
  function drawFx() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var i, j;
    for (i = 0; i < S.fx.length; i++) {
      var fx = S.fx[i], s = fx.t / fx.dur;
      if (fx.kind === 'puff') {
        var len = W * (0.08 + 0.16 * fx.P), a = (1 - s);
        var nx = -fx.dy, ny = fx.dx;
        ctx.lineCap = 'round';
        for (j = -2; j <= 2; j++) {
          var off = j * fx.h * 0.05 * (0.6 + s);
          var d0 = len * (0.05 + s * 0.6), d1 = len * (0.25 + s * 0.9);
          var x0 = fx.x + fx.dx * d0 + nx * off * 0.5, y0 = fx.y + fx.dy * d0 + ny * off * 0.5;
          var x1 = fx.x + fx.dx * d1 + nx * off, y1 = fx.y + fx.dy * d1 + ny * off;
          var cxp = (x0 + x1) / 2 + nx * Math.sin(s * 6 + j) * fx.h * 0.05, cyp = (y0 + y1) / 2 + ny * Math.sin(s * 6 + j) * fx.h * 0.05;
          ctx.strokeStyle = 'rgba(255,255,255,' + (a * 0.55) + ')';
          ctx.lineWidth = (2.5 + fx.P * 2) * L.S * (1 - s * 0.5);
          ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(cxp, cyp, x1, y1); ctx.stroke();
        }
        for (j = 0; j < 3; j++) {
          var rr = fx.h * (0.06 + s * (0.12 + fx.P * 0.12)) * (1 - j * 0.2);
          var px = fx.x + fx.dx * len * s * (0.15 + j * 0.15), py = fx.y + fx.dy * len * s * (0.15 + j * 0.15) - j * rr * 0.3;
          ctx.fillStyle = 'rgba(255,255,250,' + (a * 0.16) + ')';
          ctx.beginPath(); ctx.arc(px, py, rr, 0, TAU); ctx.fill();
        }
      } else if (fx.kind === 'ring') {
        var r = fx.r * (0.35 + 0.65 * eout(s));
        ctx.strokeStyle = 'rgba(255,250,230,' + ((1 - s) * 0.45) + ')';
        ctx.lineWidth = 3 * L.S;
        ctx.beginPath(); ctx.ellipse(fx.x, fx.y, r, r * 0.45, 0, 0, TAU); ctx.stroke();
      }
    }
    // whirlwind around the pile during the big moment
    if (S.phase === 'climax' && S.climaxT < 4.4) {
      var wa = Math.min(1, S.climaxT * 2) * Math.min(1, (4.4 - S.climaxT) * 1.2);
      ctx.lineCap = 'round';
      for (j = 0; j < 5; j++) {
        var rr0 = W * (0.12 + j * 0.06) * (1 - S.climaxT * 0.12), zz = H * (0.04 + j * 0.06);
        var a0 = T * (2.6 - j * 0.25) + j * 1.7;
        ctx.strokeStyle = 'rgba(255,252,240,' + (0.32 * wa) + ')';
        ctx.lineWidth = (4 - j * 0.4) * L.S;
        ctx.beginPath();
        ctx.ellipse(L.pile.x, L.pile.y - zz, rr0, rr0 * 0.3, 0, a0, a0 + 1.6);
        ctx.stroke();
      }
    }
    // charge reach ring
    var ch = S.charge;
    if (ch && !ch.auto) {
      var R2 = reach(0.25 + 0.75 * ch.c) * (1 + Math.sin(T * 14) * 0.02);
      ctx.fillStyle = 'rgba(255,250,225,' + (0.05 + ch.c * 0.07) + ')';
      ctx.beginPath(); ctx.ellipse(ch.x, ch.y, R2, R2 * 0.45, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(255,250,225,' + (0.35 + ch.c * 0.3) + ')';
      ctx.lineWidth = 3 * L.S;
      ctx.stroke();
    }
    // hint: soft ripple where to touch, when nobody has touched for a while
    var idle = S.first < 0 ? T > 3 : (S.phase === 'play' && T - S.lastInput > 12 && !S.charge);
    if (idle) {
      var hx = clamp(S.girl.x - W * 0.2, W * 0.1, W * 0.9), hy = clamp(S.girl.y - H * 0.02, L.lawnTop + H * 0.05, H * 0.95);
      for (j = 0; j < 2; j++) {
        var q = ((T * 0.7 + j * 0.5) % 1);
        ctx.strokeStyle = 'rgba(255,255,255,' + ((1 - q) * 0.55) + ')';
        ctx.lineWidth = 3 * L.S;
        ctx.beginPath(); ctx.ellipse(hx, hy, W * 0.02 + q * W * 0.06, (W * 0.02 + q * W * 0.06) * 0.45, 0, 0, TAU); ctx.stroke();
      }
      var pr = 1 + Math.sin(T * 4.4) * 0.12;
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath(); ctx.ellipse(hx, hy, W * 0.014 * pr, W * 0.014 * pr * 0.6, 0, 0, TAU); ctx.fill();
    }
  }
  // light overlays are pre-rendered at low resolution and only blended each frame
  var lightCv = null, goldCv = null, cshadowCv = null;
  function makeLightCaches() {
    var lw = Math.max(16, Math.round(W / 8)), lh = Math.max(16, Math.round(H / 8));
    function mk(a0, a1, a2) {
      var c = Art.canvas(lw, lh), x = c.getContext('2d');
      var g = x.createRadialGradient(-lw * 0.1, -lh * 0.25, 0, -lw * 0.1, -lh * 0.25, Math.max(lw, lh) * 1.35);
      g.addColorStop(0, a0); g.addColorStop(0.55, a1); g.addColorStop(1, a2);
      x.fillStyle = g; x.fillRect(0, 0, lw, lh);
      return c;
    }
    lightCv = mk('rgba(255,214,140,0.16)', 'rgba(255,196,110,0.05)', 'rgba(255,170,90,0)');
    goldCv = mk('rgba(255,200,120,0.42)', 'rgba(255,180,100,0.16)', 'rgba(255,160,80,0.06)');
    var cs = Art.canvas(128, 48), cx = cs.getContext('2d');
    cx.translate(64, 24); cx.scale(1, 0.375);
    var cg = cx.createRadialGradient(0, 0, 12, 0, 0, 64);
    cg.addColorStop(0, 'rgba(20,30,40,0.1)'); cg.addColorStop(1, 'rgba(20,30,40,0)');
    cx.fillStyle = cg; cx.fillRect(-64, -64, 128, 128);
    cshadowCv = cs;
  }
  function drawLight() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // drifting cloud shadow over the lawn
    var rad = W * 0.4;
    ctx.drawImage(cshadowCv, S.cloudShadowX * W - rad, L.gy(0.55) - rad * 0.375, rad * 2, rad * 0.75);
    // after the clean-up the afternoon light turns golden (the plain sunlight is baked into the scene)
    if (S.light > 0.01) { ctx.globalAlpha = S.light; ctx.drawImage(goldCv, 0, 0, W, H); ctx.globalAlpha = 1; }
  }

  function render() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    // only the strip of sky that the house does not cover
    var sx0 = Math.floor(L.houseR * dpr), sw = skyCv.width - sx0, shh = Math.min(skyCv.height, Math.ceil((L.fenceTop + 4) * dpr));
    ctx.drawImage(skyCv, sx0, 0, sw, shh, sx0, 0, sw, shh);
    for (var i = 0; i < clouds.length; i++) { var cl = clouds[i]; ctx.drawImage(cl.cv, Math.round(cl.x * dpr), Math.round(cl.y * dpr)); }
    ctx.drawImage(sceneCv, 0, 0);
    drawGroundLeaves();
    drawFlights(true);
    drawActors();
    drawFlights(false);
    for (i = 0; i < S.birds.length; i++) if (!isGroundBird(S.birds[i])) drawBird(S.birds[i]);
    // swaying maple crown
    var C = L.canopy;
    var rot = Math.sin(T * 0.7) * 0.006 + Math.sin(T * 1.9) * 0.002 + S.wind * Math.sin(T * 4.5) * 0.02;
    ctx.setTransform(dpr * Math.cos(rot), dpr * Math.sin(rot), -dpr * Math.sin(rot), dpr * Math.cos(rot), C.px * dpr, C.py * dpr);
    ctx.drawImage(canopy.cv, canopy.ox - C.px, canopy.oy - C.py, canopy.w, canopy.h);
    drawFx();
    drawLight();
  }

  // ------------------------------------------------------------------ setup / resize
  function buildCaches() {
    L = Bg.layout(W, H);
    skyCv = Art.canvas(W * dpr, L.lawnTop * dpr + 2);
    Bg.drawSky(skyCv, L, dpr);
    sceneCv = Art.canvas(W * dpr, H * dpr);
    Bg.drawScene(sceneCv, L, dpr);
    canopy = Bg.makeCanopy(L, dpr, sprites);
    clouds = [];
    var ch = H * 0.11;
    for (var i = 0; i < 3; i++) {
      var cw = W * (0.2 + i * 0.05);
      clouds.push({ cv: Art.makeCloud(cw, ch, dpr, 11 + i), x: L.houseR + (W - L.houseR) * (i * 0.4) - cw * 0.3, y: H * (0.0 + i * 0.045), w: cw, v: W * (0.004 + i * 0.002) });
    }
    makePileCanvas();
    pileGeom();
    makeLightCaches();
    var sc = sceneCv.getContext('2d');
    sc.setTransform(1, 0, 0, 1, 0, 0);
    sc.globalCompositeOperation = 'source-atop';
    sc.drawImage(lightCv, 0, 0, sceneCv.width, sceneCv.height);
    sc.globalCompositeOperation = 'source-over';
    makeGroundCanvas();
  }
  function landAllFlights() {
    S.flights.forEach(function (f) {
      if (f.kind === 'pile' || f.kind === 'vortex' || f.kind === 'drop' || (f.kind === 'fall' && f.toPile)) addToPile(f.sp, f.u !== undefined ? f.u : rnd(-0.7, 0.7), f.v !== undefined ? f.v : rnd(0.4, 1));
    });
    S.flights = [];
  }
  function resize() {
    var nW = Math.max(200, window.innerWidth), nH = Math.max(200, window.innerHeight);
    var oW = W, oH = H;
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = nW; H = nH;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    buildCaches();
    if (oW && S.girl) {
      var sx = W / oW, sy = H / oH;
      landAllFlights();
      S.ground.forEach(function (lf) { lf.x *= sx; lf.y *= sy; lf.size = LEAF * L.S * L.depth(lf.y) * (0.85 + R() * 0.3); });
      var g = S.girl, d = S.dog;
      g.x *= sx; g.y *= sy; d.x *= sx; d.y *= sy;
      if (girlBusy(g) || g.st === 'walk') { g.x = L.girl.x; g.y = L.girl.y; setGirl(g, S.phase === 'end' ? 'wait' : 'idle'); g.wait = 1; }
      if (S.phase === 'end' && d.st !== 'wait') { d.x = L.dog.x; d.y = L.dog.y; setDog(d, 'wait'); d.wait = 2; }
      else if (S.phase !== 'end') { d.x = L.dog.x; d.y = L.dog.y; }
      S.birds.forEach(function (b) {
        b.x *= sx; b.y *= sy;
        if (b.target) { b.target.res = false; b.target = null; }
        if (b.leaf !== null) { addToPile(b.leaf, rnd(-0.5, 0.5), rnd(0.6, 1)); b.leaf = null; }
        b.perch = null;
        if (S.phase === 'climax') { b.st = 'circle'; } else { birdToPerch(b); }
      });
      S.pileDirty = true;
    }
    renderPileIfNeeded(true);
  }
  var resizeTimer = null;
  window.addEventListener('resize', function () {
    if (resizeTimer) clearTimeout(resizeTimer);
    resizeTimer = setTimeout(resize, 160);
  });

  function frame(ts) {
    requestAnimationFrame(frame);
    var dt = last ? Math.min(0.05, Math.max(0, (ts - last) / 1000)) : 0.016;
    last = ts;
    T += dt;
    update(dt);
    render();
  }

  // input
  cv.addEventListener('pointerdown', onDown, { passive: false });
  window.addEventListener('pointermove', onMove, { passive: false });
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onUp);
  ['touchstart', 'touchend', 'mousedown', 'click', 'keydown'].forEach(function (ev) {
    window.addEventListener(ev, function (e) {
      Au.unlock();
      if ((ev === 'touchstart' || ev === 'touchend') && e.cancelable) e.preventDefault();
    }, { passive: false });
  });
  window.addEventListener('touchmove', function (e) { if (e.cancelable) e.preventDefault(); }, { passive: false });
  document.addEventListener('gesturestart', function (e) { e.preventDefault(); });
  window.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) Au.suspend(); else { Au.resume(); last = 0; }
  });

  // start
  resize();
  initFillers();
  initLeaves();
  S.girl = makeGirl();
  S.dog = makeDog();
  renderPileIfNeeded(true);
  requestAnimationFrame(frame);

  // test hook (used only for automated screenshots)
  window.__e08 = { S: S, M: M, time: function () { return T; }, startClimax: function () { startClimax(); } };
})();
