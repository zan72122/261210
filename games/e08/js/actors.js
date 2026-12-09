// e08 actors: the girl, the shiba dog, sparrows. Pure drawing (state lives in main.js).
(function () {
  'use strict';
  var Art = window.E8Art;
  var Ac = {};
  var PI = Math.PI;

  function ell(c, x, y, rx, ry, rot) { c.beginPath(); c.ellipse(x, y, Math.abs(rx), Math.abs(ry), rot || 0, 0, PI * 2); }
  function dir(a) { return [Math.sin(a), Math.cos(a)]; } // 0 = straight down, + = forward

  Ac.shadow = function (c, dpr, x, y, rx, ry, a) {
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.fillStyle = 'rgba(25,30,8,' + (a || 0.28) + ')';
    ell(c, x, y, rx, ry); c.fill();
  };

  // ------------------------------------------------------------------ girl
  var SKIN = '#f6d6c0', HAIR = '#3a2317', COAT = '#dea33a', COAT_D = '#b77c22', TIGHTS = '#7d3446', SHOE = '#5b2a22', MITT = '#c43f3a';

  function limb(c, x, y, a1, l1, a2, l2, w, col) {
    var d1 = dir(a1), kx = x + d1[0] * l1, ky = y + d1[1] * l1;
    var d2 = dir(a2), ex = kx + d2[0] * l2, ey = ky + d2[1] * l2;
    c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.lineJoin = 'round';
    c.beginPath(); c.moveTo(x, y); c.lineTo(kx, ky); c.lineTo(ex, ey); c.stroke();
    return [ex, ey];
  }
  function leg(c, hx, hy, a1, a2, dark) {
    var e = limb(c, hx, hy, a1, 14, a2, 14, 7.2, dark ? '#62283a' : TIGHTS);
    // shoe perpendicular to the shin, pointing forward
    var fx = Math.cos(a2), fy = -Math.sin(a2), dx = Math.sin(a2), dy = Math.cos(a2);
    c.fillStyle = dark ? '#43201a' : SHOE;
    ell(c, e[0] + fx * 2.6 + dx * 1.6, e[1] + fy * 2.6 + dy * 1.6, 5.4, 3.1, -a2); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.18)';
    ell(c, e[0] + fx * 2.8 + dx * 0.4, e[1] + fy * 2.8 + dy * 0.4, 3, 1, -a2); c.fill();
  }
  function arm(c, sx, sy, a1, a2, dark) {
    var e = limb(c, sx, sy, a1, 10.5, a2, 9.5, 6.6, dark ? COAT_D : '#d29630');
    c.fillStyle = dark ? '#9e302c' : MITT;
    c.beginPath(); c.arc(e[0], e[1], 3.5, 0, PI * 2); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.18)';
    c.beginPath(); c.arc(e[0] - 1, e[1] - 1, 1.3, 0, PI * 2); c.fill();
  }

  function armPose(g, near) {
    var t = g.t || 0, p = g.phase || 0;
    switch (g.arms) {
      case 'fists': return near ? [-0.25, 2.05] : [-0.35, 1.8];
      case 'up': return near ? [2.75, 2.95 + Math.sin(t * 9) * 0.12] : [2.55, 2.75 - Math.sin(t * 9) * 0.12];
      case 'wave': return near ? [2.45, 2.9 + Math.sin(t * 11) * 0.45] : [-0.1, 0.1];
      case 'swing': var s = Math.sin(p) * 0.5 * (near ? 1 : -1); return [s, s + 0.35];
      case 'balance': return near ? [1.7, 2.1] : [1.5, 1.9];
      case 'back': return near ? [-0.6, -0.3] : [-0.7, -0.4];
      default: var br = Math.sin(t * 1.7) * 0.04; return near ? [0.14 + br, 0.38 + br] : [-0.08 - br, 0.12];
    }
  }

  function drawHead(c, g) {
    var face = g.face || {};
    var strain = face.strain || 0, puff = face.puff || 0;
    // back hair (bob)
    c.fillStyle = HAIR;
    c.beginPath();
    c.moveTo(-14.5, -2);
    c.quadraticCurveTo(-17, 10, -12, 13.5);
    c.quadraticCurveTo(-4, 15.5, 2, 12);
    c.lineTo(8, 12);
    c.quadraticCurveTo(15, 13, 15.5, 6);
    c.lineTo(15, -4);
    c.closePath(); c.fill();
    ell(c, -0.5, -2, 15.5, 14.5); c.fill();
    // ear
    c.fillStyle = '#efc4aa'; ell(c, -8.5, 3, 2.6, 3.4); c.fill();
    // face
    var fg = c.createLinearGradient(-12, -10, 14, 14);
    fg.addColorStop(0, '#fbe3cf'); fg.addColorStop(1, '#efc3a8');
    c.fillStyle = fg;
    ell(c, 2, 1.5, 12.2, 12.6); c.fill();
    if (puff > 0) {
      ell(c, 0.5, 7, 3.4 + puff * 1.8, 3.2 + puff * 2); c.fill();
      ell(c, 11.5, 6.5, 3.6 + puff * 3.2, 3.4 + puff * 2.8); c.fill();
    }
    // blush / strain
    c.fillStyle = 'rgba(240,110,110,' + (0.32 + (face.blush || 0) * 0.3 + strain * 0.25) + ')';
    ell(c, -0.5, 6, 3.6 + puff, 2.3 + puff * 0.6); c.fill();
    ell(c, 11.2, 6, 3 + puff, 2.1 + puff * 0.6); c.fill();
    if (strain > 0) { c.fillStyle = 'rgba(235,90,80,' + strain * 0.18 + ')'; ell(c, 2, 2, 12, 12); c.fill(); }
    // eyes
    var eyes = face.eyes || 'open';
    var ex1 = 1.6 + (face.look || 0) * 0.8, ex2 = 9.8 + (face.look || 0) * 0.8, ey = 1.2;
    c.strokeStyle = '#2a1a12'; c.fillStyle = '#2a1a12'; c.lineWidth = 1.3; c.lineCap = 'round';
    if (eyes === 'open' || eyes === 'wide') {
      var big = eyes === 'wide' ? 1.25 : 1;
      ell(c, ex1, ey, 1.85 * big, 2.5 * big); c.fill();
      ell(c, ex2, ey, 1.6 * big, 2.4 * big); c.fill();
      c.fillStyle = '#fff';
      c.beginPath(); c.arc(ex1 - 0.5, ey - 0.9, 0.75 * big, 0, PI * 2); c.fill();
      c.beginPath(); c.arc(ex2 - 0.5, ey - 0.9, 0.65 * big, 0, PI * 2); c.fill();
      if (eyes === 'wide') { c.beginPath(); c.moveTo(ex1 - 2, ey - 5.5); c.quadraticCurveTo(ex1, ey - 7, ex1 + 2, ey - 5.6); c.moveTo(ex2 - 1.8, ey - 5.6); c.quadraticCurveTo(ex2, ey - 7, ex2 + 1.8, ey - 5.5); c.stroke(); }
    } else if (eyes === 'squeeze') {
      c.beginPath();
      c.moveTo(ex1 - 1.8, ey - 2); c.lineTo(ex1 + 1.6, ey); c.lineTo(ex1 - 1.8, ey + 2);
      c.moveTo(ex2 + 1.8, ey - 2); c.lineTo(ex2 - 1.6, ey); c.lineTo(ex2 + 1.8, ey + 2);
      c.stroke();
    } else if (eyes === 'happy') {
      c.beginPath();
      c.moveTo(ex1 - 2, ey + 1); c.quadraticCurveTo(ex1, ey - 2.4, ex1 + 2, ey + 1);
      c.moveTo(ex2 - 1.8, ey + 1); c.quadraticCurveTo(ex2, ey - 2.2, ex2 + 1.8, ey + 1);
      c.stroke();
    } else {
      c.beginPath();
      c.moveTo(ex1 - 2, ey + 0.5); c.quadraticCurveTo(ex1, ey + 1.6, ex1 + 2, ey + 0.5);
      c.moveTo(ex2 - 1.8, ey + 0.5); c.quadraticCurveTo(ex2, ey + 1.5, ex2 + 1.8, ey + 0.5);
      c.stroke();
    }
    // nose
    c.strokeStyle = 'rgba(190,120,95,0.8)'; c.lineWidth = 1;
    c.beginPath(); c.moveTo(12.6, 3.6); c.quadraticCurveTo(13.6, 4.8, 12.4, 5.4); c.stroke();
    // mouth
    var m = face.mouth || 'smile';
    var mx = 7.2, my = 8.2;
    if (m === 'puff') {
      c.fillStyle = '#b8544c'; c.beginPath(); c.arc(mx + 1, my, 1.1, 0, PI * 2); c.fill();
    } else if (m === 'o') {
      c.fillStyle = '#8f2f2c'; ell(c, mx, my + 0.3, 2.1, 2.6); c.fill();
      c.fillStyle = '#e07a74'; ell(c, mx, my + 1.4, 1.3, 1); c.fill();
    } else if (m === 'grin') {
      c.fillStyle = '#8f2f2c';
      c.beginPath(); c.moveTo(mx - 3.4, my - 0.6); c.quadraticCurveTo(mx, my + 5, mx + 3.4, my - 0.6); c.closePath(); c.fill();
      c.fillStyle = '#e07a74'; ell(c, mx, my + 1.8, 1.8, 0.9); c.fill();
      c.fillStyle = '#fff'; c.fillRect(mx - 2.4, my - 0.7, 4.8, 1);
    } else {
      c.strokeStyle = '#9a3e36'; c.lineWidth = 1.2;
      c.beginPath(); c.moveTo(mx - 2.6, my - 0.4); c.quadraticCurveTo(mx, my + 2, mx + 2.6, my - 0.4); c.stroke();
    }
    // bangs
    var hg = c.createLinearGradient(-10, -14, 10, 0);
    hg.addColorStop(0, '#5a3826'); hg.addColorStop(1, HAIR);
    c.fillStyle = hg;
    c.beginPath();
    c.moveTo(-12.5, -3);
    c.lineTo(-9, -1.5); c.lineTo(-6.5, -4.6); c.lineTo(-3, -1.2); c.lineTo(0.5, -4.4); c.lineTo(4, -1.3); c.lineTo(7.5, -4.3); c.lineTo(11, -1.6); c.lineTo(14.2, -3.5);
    c.quadraticCurveTo(15, -12, 4, -13.5);
    c.quadraticCurveTo(-10, -14, -12.5, -3);
    c.closePath(); c.fill();
    // knit hat
    var hatG = c.createLinearGradient(-10, -24, 12, -4);
    hatG.addColorStop(0, '#e86c63'); hatG.addColorStop(1, '#b8403b');
    c.fillStyle = hatG;
    c.beginPath(); c.moveTo(-15.5, -5.5); c.bezierCurveTo(-15.5, -27, 16.5, -27, 16.5, -5.5); c.closePath(); c.fill();
    c.fillStyle = '#c4473f';
    c.beginPath(); c.moveTo(-16.2, -8.5); c.lineTo(17, -8.5); c.quadraticCurveTo(17.6, -5, 16.8, -3); c.lineTo(-16, -3); c.quadraticCurveTo(-16.8, -5, -16.2, -8.5); c.fill();
    c.strokeStyle = 'rgba(120,25,25,0.45)'; c.lineWidth = 0.9;
    c.beginPath(); for (var rx = -15; rx <= 16; rx += 2.2) { c.moveTo(rx, -8.2); c.lineTo(rx, -3.3); } c.stroke();
    c.strokeStyle = 'rgba(255,200,190,0.35)'; c.lineWidth = 0.8;
    c.beginPath(); for (rx = -10; rx <= 12; rx += 3) { c.moveTo(rx, -10); c.quadraticCurveTo(rx + 1, -16, rx + 0.5, -21); } c.stroke();
    // pompom
    c.fillStyle = '#f3ebdd';
    c.beginPath();
    for (var k = 0; k <= 14; k++) { var a = k / 14 * PI * 2, rr = 5.6 + (k % 2) * 0.9; c.lineTo(-0.5 + Math.cos(a) * rr, -24 + Math.sin(a) * rr); }
    c.closePath(); c.fill();
    c.fillStyle = 'rgba(180,160,140,0.35)'; c.beginPath(); c.arc(0.5, -22.8, 3.2, 0, PI * 2); c.fill();
  }

  // g: {x,y,h,f, legs:'stand'|'crouch'|'walk'|'sit', c, phase, lean, arms, face:{}, squash, rot, t, scarf}
  Ac.drawGirl = function (c, dpr, g) {
    var s = g.h / 100;
    var sq = g.squash || 1;
    c.setTransform(dpr * s * g.f / Math.sqrt(sq), 0, 0, dpr * s * sq, g.x * dpr, g.y * dpr);
    if (g.rot) c.rotate(g.rot);
    var mode = g.legs || 'stand', cc = g.c || 0, ph = g.phase || 0;
    var fa1, fa2, ba1, ba2, hipX = 0, hipY;
    if (mode === 'crouch') {
      fa1 = 0.8 * cc; fa2 = -0.5 * cc; ba1 = 0.7 * cc; ba2 = -0.55 * cc;
      hipX = -(14 * Math.sin(fa1) + 14 * Math.sin(fa2)) + 1;
      hipY = -(14 * Math.cos(fa1) + 14 * Math.cos(fa2) + 3);
    } else if (mode === 'walk') {
      fa1 = 0.42 * Math.sin(ph); fa2 = fa1 - 0.55 * Math.max(0, Math.sin(ph + 1.3));
      ba1 = 0.42 * Math.sin(ph + PI); ba2 = ba1 - 0.55 * Math.max(0, Math.sin(ph + PI + 1.3));
      hipY = -(28 * Math.max(Math.cos(fa1) * 0.5 + Math.cos(fa2) * 0.5, Math.cos(ba1) * 0.5 + Math.cos(ba2) * 0.5) + 3);
    } else if (mode === 'sit') {
      fa1 = 1.45; fa2 = 1.62; ba1 = 1.35; ba2 = 1.5; hipX = -6; hipY = -6;
    } else {
      fa1 = 0.04; fa2 = -0.03; ba1 = -0.04; ba2 = 0.02; hipY = -31;
    }
    var lean = g.lean || 0;
    var jit = g.jitter || 0;
    if (jit) { hipX += (Math.random() - 0.5) * jit; }
    // far limbs
    leg(c, hipX - 2.5, hipY, ba1, ba2, true);
    c.save();
    c.translate(hipX, hipY); c.rotate(lean);
    var ap = armPose(g, false);
    arm(c, -5, -27, ap[0], ap[1], true);
    c.restore();
    leg(c, hipX + 2.5, hipY, fa1, fa2, false);
    // torso
    c.save();
    c.translate(hipX, hipY); c.rotate(lean);
    var fl = g.flutter || 0, t = g.t || 0;
    var cg = c.createLinearGradient(-16, -30, 16, 6);
    cg.addColorStop(0, '#ebb656'); cg.addColorStop(0.6, COAT); cg.addColorStop(1, COAT_D);
    c.fillStyle = cg;
    c.beginPath();
    c.moveTo(-9.5, -31);
    c.quadraticCurveTo(-13.5, -16, -17 - fl * 1.5, 4 + Math.sin(t * 13) * fl * 2);
    c.quadraticCurveTo(0, 8.5 + Math.sin(t * 11) * fl * 2, 17 + fl * 1.5, 4 + Math.sin(t * 12 + 1) * fl * 2);
    c.quadraticCurveTo(13.5, -16, 9.5, -31);
    c.quadraticCurveTo(0, -34, -9.5, -31);
    c.closePath(); c.fill();
    // hood
    c.fillStyle = COAT_D; ell(c, -8, -29.5, 5.5, 4.2, -0.3); c.fill();
    // toggles
    c.strokeStyle = '#7a5428'; c.lineWidth = 0.8;
    for (var i = 0; i < 3; i++) {
      var ty = -22 + i * 8;
      c.fillStyle = '#6b4426';
      c.beginPath(); c.moveTo(4.2, ty - 2.2); c.lineTo(5.8, ty - 2.2); c.lineTo(5.8, ty + 2.2); c.lineTo(4.2, ty + 2.2); c.closePath(); c.fill();
      c.beginPath(); c.moveTo(1, ty); c.lineTo(9, ty); c.stroke();
    }
    c.strokeStyle = 'rgba(120,80,20,0.5)'; c.lineWidth = 1;
    c.beginPath(); c.arc(9, -6, 4.5, 0.2, PI - 0.2); c.stroke();
    // scarf
    c.fillStyle = '#2e7a5a';
    c.beginPath(); c.moveTo(-8, -35); c.quadraticCurveTo(1, -32, 10, -35); c.lineTo(10.5, -29.5); c.quadraticCurveTo(1, -26.5, -8.5, -29.5); c.closePath(); c.fill();
    var sw = g.scarf || 0;
    c.beginPath(); c.moveTo(5, -30); c.quadraticCurveTo(7 - sw * 6, -23, 6 - sw * 14, -17 + sw * 4); c.lineTo(10 - sw * 14, -17.5 + sw * 3); c.quadraticCurveTo(10 - sw * 5, -24, 9.5, -30); c.closePath(); c.fill();
    c.strokeStyle = 'rgba(240,230,200,0.7)'; c.lineWidth = 1;
    c.beginPath(); c.moveTo(-6, -33); c.lineTo(-6, -30.5); c.moveTo(-2, -32.5); c.lineTo(-2, -29.5); c.moveTo(6.5 - sw * 12, -19.5); c.lineTo(9.5 - sw * 12, -19.8); c.stroke();
    // near arm
    ap = armPose(g, true);
    arm(c, 6, -27, ap[0], ap[1], false);
    // head
    c.translate(2.5, -46);
    c.rotate((g.headTilt || 0) + Math.sin(t * 1.3) * 0.02);
    drawHead(c, g);
    c.restore();
  };

  // ------------------------------------------------------------------ dog (shiba)
  var FUR = '#d4843c', FUR_L = '#e8a45c', CREAM = '#f6e8d0', DARK = '#2b211c';
  function dogHead(c, d) {
    var perk = d.earPerk || 0;
    // ears
    c.fillStyle = '#b86a2c';
    c.beginPath(); c.moveTo(-6, -7); c.lineTo(-3.5 - perk, -19 - perk * 1.5); c.lineTo(2, -9); c.closePath(); c.fill();
    c.fillStyle = FUR;
    c.beginPath(); c.moveTo(-0.5, -9); c.lineTo(3.5 + perk * 0.5, -20.5 - perk * 1.5); c.lineTo(8.5, -8); c.closePath(); c.fill();
    c.fillStyle = '#f0c9a6';
    c.beginPath(); c.moveTo(1.5, -9.5); c.lineTo(3.8 + perk * 0.5, -17 - perk * 1.3); c.lineTo(6.5, -9); c.closePath(); c.fill();
    // skull
    var g = c.createLinearGradient(-8, -10, 10, 10);
    g.addColorStop(0, FUR_L); g.addColorStop(1, '#c0722f');
    c.fillStyle = g; ell(c, 0, 0, 11.5, 10); c.fill();
    // cheek + muzzle
    c.fillStyle = CREAM;
    ell(c, 3, 4.5, 8.5, 5.2); c.fill();
    ell(c, 11, 2.8, 8, 5.4, -0.08); c.fill();
    // nose & mouth
    c.fillStyle = DARK; ell(c, 18.2, 0.8, 2.5, 1.9); c.fill();
    c.strokeStyle = DARK; c.lineWidth = 0.9; c.lineCap = 'round';
    c.beginPath(); c.moveTo(18, 2.6); c.quadraticCurveTo(16.5, 5.2, 12.5, 5); c.stroke();
    if (d.mouthOpen) { c.fillStyle = '#e57a7e'; ell(c, 14.2, 6.6, 2.4, 1.8 * d.mouthOpen); c.fill(); }
    // brow spot + eye
    c.fillStyle = CREAM; ell(c, 6.2, -6.2, 2.1, 1.2, -0.2); c.fill();
    c.fillStyle = DARK;
    if (d.blink) { c.beginPath(); c.moveTo(5.5, -2.5); c.quadraticCurveTo(7.2, -1.5, 9, -2.6); c.stroke(); }
    else {
      ell(c, 7.2, -2.6, 2.1, 1.7, -0.15); c.fill();
      c.fillStyle = '#fff'; c.beginPath(); c.arc(6.6, -3.2, 0.6, 0, PI * 2); c.fill();
    }
  }
  function tail(c, x, y, wag) {
    c.save(); c.translate(x, y); c.rotate(wag || 0);
    c.strokeStyle = FUR; c.lineWidth = 6.5; c.lineCap = 'round';
    c.beginPath(); c.arc(0, -4, 5.5, 0.6, PI * 2 - 0.4); c.stroke();
    c.strokeStyle = CREAM; c.lineWidth = 2.2;
    c.beginPath(); c.arc(0, -4, 3.8, 1.2, PI * 1.6); c.stroke();
    c.restore();
  }
  function dLeg(c, x, y, a, len, w, col, paw) {
    var e = [x + Math.sin(a) * len, y + Math.cos(a) * len];
    c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round';
    c.beginPath(); c.moveTo(x, y); c.lineTo(e[0], e[1]); c.stroke();
    c.fillStyle = paw; ell(c, e[0] + 1.2, e[1] - 0.6, 3.2, 2); c.fill();
  }
  // d: {x,y,size,f,pose,phase,t,headTilt,earPerk,blink,wag,mouthOpen,rot}
  Ac.drawDog = function (c, dpr, d) {
    var s = d.size / 100;
    c.setTransform(dpr * s * d.f, 0, 0, dpr * s, d.x * dpr, d.y * dpr);
    if (d.rot) c.rotate(d.rot);
    var t = d.t || 0, br = Math.sin(t * 2.2) * 0.6;
    var pose = d.pose || 'lie';
    var wag = Math.sin(t * (d.wagSpeed || 3)) * (d.wag || 0.1);
    if (pose === 'lie' || pose === 'slide') {
      tail(c, -33, -20 - br * 0.3, wag);
      c.fillStyle = '#c2772f'; ell(c, -25, -11, 15, 11); c.fill();
      var bg = c.createLinearGradient(0, -28, 0, 0);
      bg.addColorStop(0, FUR_L); bg.addColorStop(1, FUR);
      c.fillStyle = bg; ell(c, -6, -14 - br * 0.2, 30, 13 + br); c.fill();
      c.fillStyle = CREAM; ell(c, -4, -4.5, 25, 4.5); c.fill();
      ell(c, -15, -2.2, 6.5, 2.6); c.fill();
      // front legs forward
      c.strokeStyle = '#ead6b8'; c.lineWidth = 6; c.lineCap = 'round';
      c.beginPath(); c.moveTo(10, -6); c.lineTo(28, -3.5); c.stroke();
      c.strokeStyle = CREAM; c.lineWidth = 6.4;
      c.beginPath(); c.moveTo(8, -4); c.lineTo(27, -1.8); c.stroke();
      c.fillStyle = CREAM; ell(c, 14, -16, 9, 10); c.fill();
      c.save(); c.translate(24, -31); c.rotate(d.headTilt || 0); dogHead(c, d); c.restore();
    } else {
      // stand / run / jump
      var p = d.phase || 0, run = pose === 'run' ? 1 : 0, jump = pose === 'jump' ? 1 : 0;
      var bob = run ? Math.abs(Math.sin(p)) * -2.5 : 0;
      var ls = [[-24, 0], [-18, PI], [12, PI * 0.5], [18, PI * 1.5]];
      var angs = ls.map(function (q, i) {
        if (jump) return i < 2 ? -0.9 : 0.9;
        if (run) return Math.sin(p + q[1]) * 0.75;
        return 0;
      });
      dLeg(c, -18, -27 + bob, angs[1], 24, 5.2, '#b8692a', '#e7d3b4');
      dLeg(c, 18, -27 + bob, angs[3], 24, 5.2, '#d8c2a0', '#e7d3b4');
      tail(c, -32, -40 + bob, wag);
      var bg2 = c.createLinearGradient(0, -44, 0, -20);
      bg2.addColorStop(0, FUR_L); bg2.addColorStop(1, FUR);
      c.fillStyle = bg2; ell(c, -4, -33 + bob, 28, 11.5); c.fill();
      c.fillStyle = CREAM; ell(c, 0, -24.5 + bob, 20, 3.8); c.fill();
      ell(c, 15, -34 + bob, 8, 9.5); c.fill();
      dLeg(c, -24, -27 + bob, angs[0], 24, 5.6, FUR, CREAM);
      dLeg(c, 12, -27 + bob, angs[2], 24, 5.6, CREAM, CREAM);
      c.save(); c.translate(24, -47 + bob); c.rotate((d.headTilt || 0) + (jump ? -0.25 : 0)); dogHead(c, d); c.restore();
    }
  };

  // ------------------------------------------------------------------ sparrow
  // b: {x,y,size,f,pose:'perch'|'fly'|'slide'|'peck', flap, rot, leaf(sprite), blink, happy}
  Ac.drawBird = function (c, dpr, b, sprites) {
    var s = b.size / 100;
    c.setTransform(dpr * s * b.f, 0, 0, dpr * s, b.x * dpr, b.y * dpr);
    if (b.rot) c.rotate(b.rot);
    var pose = b.pose || 'perch';
    var fly = pose === 'fly';
    var w = fly ? Math.sin(b.flap || 0) : 0;
    // far wing when flying
    if (fly) {
      c.fillStyle = '#4e321c';
      c.beginPath(); c.moveTo(-6, -42); c.lineTo(-20 + w * 4, -44 - w * 42); c.lineTo(8 + w * 3, -44 - w * 36); c.lineTo(10, -40); c.closePath(); c.fill();
    }
    // tail
    c.fillStyle = '#5a3a20';
    c.beginPath(); c.moveTo(-26, -32); c.lineTo(-58, -21 + (fly ? -6 : 0)); c.lineTo(-56, -13 + (fly ? -6 : 0)); c.lineTo(-24, -23); c.closePath(); c.fill();
    if (pose === 'perch' || pose === 'peck') {
      c.strokeStyle = '#9a7862'; c.lineWidth = 3; c.lineCap = 'round';
      c.beginPath(); c.moveTo(-4, -12); c.lineTo(-7, 0); c.moveTo(4, -12); c.lineTo(5, 0); c.stroke();
    }
    // body
    var g = c.createLinearGradient(0, -52, 0, -8);
    g.addColorStop(0, '#8c5e35'); g.addColorStop(0.55, '#a98a68'); g.addColorStop(1, '#e6dccb');
    c.fillStyle = g; ell(c, 0, -30, 30, 21); c.fill();
    c.fillStyle = '#eae1d1'; ell(c, 8, -21, 21, 11); c.fill();
    // folded wing (or near wing flapping)
    if (fly) {
      c.fillStyle = '#7a4b26';
      c.beginPath(); c.moveTo(-8, -40); c.lineTo(-24 + w * 5, -40 - w * 48); c.lineTo(6 + w * 4, -40 - w * 40); c.lineTo(10, -36); c.closePath(); c.fill();
      c.strokeStyle = 'rgba(245,240,225,0.7)'; c.lineWidth = 2.2;
      c.beginPath(); c.moveTo(-10 + w * 2, -40 - w * 16); c.lineTo(5 + w * 2, -38 - w * 14); c.stroke();
    } else {
      var open = pose === 'slide' ? 0.35 : 0;
      c.fillStyle = '#7a4b26';
      c.beginPath(); c.moveTo(-27, -35 - open * 10); c.quadraticCurveTo(-4, -50 - open * 8, 13, -42); c.lineTo(14, -31); c.quadraticCurveTo(-6, -22, -23, -26); c.closePath(); c.fill();
      c.strokeStyle = 'rgba(30,18,8,0.6)'; c.lineWidth = 1.6;
      c.beginPath(); c.moveTo(-18, -38); c.lineTo(2, -42); c.moveTo(-20, -33); c.lineTo(4, -36); c.moveTo(-17, -28); c.lineTo(6, -31); c.stroke();
      c.strokeStyle = 'rgba(245,240,225,0.8)'; c.lineWidth = 2.2;
      c.beginPath(); c.moveTo(-8, -41); c.lineTo(8, -40); c.stroke();
    }
    // head
    c.save();
    if (pose === 'peck') { c.translate(16, -38); c.rotate(0.75); c.translate(-16, 38); }
    c.fillStyle = '#7b3d1e'; c.beginPath(); c.arc(22, -50, 16.5, 0, PI * 2); c.fill();
    c.fillStyle = '#f3efe6'; ell(c, 23, -43.5, 13.5, 9); c.fill();
    c.fillStyle = '#231a15'; ell(c, 21, -43.5, 4.2, 3.7); c.fill();
    ell(c, 34, -36.5, 5.5, 5); c.fill();
    c.fillStyle = '#3a3330';
    c.beginPath(); c.moveTo(36, -53); c.lineTo(48.5, -48.5); c.lineTo(36.5, -45); c.closePath(); c.fill();
    c.fillStyle = '#120c08';
    if (b.happy || b.blink) {
      c.strokeStyle = '#120c08'; c.lineWidth = 1.8;
      c.beginPath(); c.moveTo(27.5, -51.5); c.quadraticCurveTo(30.5, b.happy ? -55 : -50, 33.5, -51.5); c.stroke();
    } else {
      c.beginPath(); c.arc(30.5, -52, 3, 0, PI * 2); c.fill();
      c.fillStyle = '#fff'; c.beginPath(); c.arc(29.6, -53, 1, 0, PI * 2); c.fill();
    }
    if (b.leaf !== undefined && b.leaf !== null && sprites) {
      c.save(); c.translate(50, -46); c.rotate(0.9 + Math.sin((b.flap || 0) * 0.5) * 0.15);
      c.drawImage(sprites.air[b.leaf], -32, -32, 64, 64);
      c.restore();
    }
    c.restore();
  };

  window.E8Actors = Ac;
})();
