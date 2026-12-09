'use strict';
/* Characters riding leaf karts. Local units, origin = seat, facing right (+x). Light from upper right. */
(function () {
  const E3 = window.E3;
  const TAU = E3.TAU;

  function ell(c, x, y, rx, ry, rot) {
    c.beginPath();
    c.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot || 0, 0, TAU);
    c.fill();
  }
  function lg(c, x0, y0, x1, y1, a, b, m) {
    const g = c.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, a);
    if (m) g.addColorStop(0.5, m);
    g.addColorStop(1, b);
    return g;
  }
  function rg(c, x, y, r, a, b, fx, fy) {
    const g = c.createRadialGradient(x + (fx || 0) * r, y + (fy || 0) * r, r * 0.05, x, y, r);
    g.addColorStop(0, a);
    g.addColorStop(1, b);
    return g;
  }

  /* ---------- face parts ---------- */
  function eye(c, x, y, s, st, blink, col) {
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.strokeStyle = '#2e1d14';
    if (st === 'strain') {
      c.lineWidth = 2.6 * s;
      c.beginPath();
      c.moveTo(x - 5 * s, y - 5 * s);
      c.lineTo(x + 3.5 * s, y);
      c.lineTo(x - 5 * s, y + 4.5 * s);
      c.stroke();
      return;
    }
    if (st === 'happy') {
      c.lineWidth = 2.6 * s;
      c.beginPath();
      c.arc(x, y + 3 * s, 5.6 * s, Math.PI * 1.12, Math.PI * 1.88);
      c.stroke();
      return;
    }
    if (blink > 0.55) {
      c.lineWidth = 2.2 * s;
      c.beginPath();
      c.moveTo(x - 5.5 * s, y + 1);
      c.quadraticCurveTo(x, y + 4 * s, x + 5.5 * s, y + 1);
      c.stroke();
      return;
    }
    const ry = (st === 'wow' ? 8.6 : 7.4) * s * (1 - blink * 0.7);
    const rx = 5.4 * s;
    c.fillStyle = col || '#2e1d14';
    ell(c, x, y, rx, ry);
    c.fillStyle = 'rgba(140,84,48,0.55)';
    ell(c, x, y + ry * 0.38, rx * 0.68, ry * 0.42);
    c.fillStyle = '#ffffff';
    ell(c, x + 1.7 * s, y - ry * 0.38, 2.1 * s, 2.4 * s);
    ell(c, x - 1.7 * s, y + ry * 0.45, 0.9 * s, 0.9 * s);
  }
  function mouth(c, x, y, s, st) {
    c.lineCap = 'round';
    c.lineJoin = 'round';
    if (st === 'strain') {
      c.strokeStyle = '#a04848';
      c.lineWidth = 2.2 * s;
      c.beginPath();
      c.moveTo(x - 6 * s, y);
      c.quadraticCurveTo(x - 3 * s, y - 2.5 * s, x, y);
      c.quadraticCurveTo(x + 3 * s, y + 2.5 * s, x + 5.5 * s, y - 0.5 * s);
      c.stroke();
      return;
    }
    if (st === 'happy' || st === 'wow') {
      const d = st === 'wow' ? 12 : 9;
      c.fillStyle = '#9a3434';
      c.beginPath();
      c.moveTo(x - 7.5 * s, y - 2 * s);
      c.quadraticCurveTo(x, y + d * s, x + 7 * s, y - 3 * s);
      c.closePath();
      c.fill();
      c.fillStyle = '#f08a8a';
      ell(c, x + 0.3 * s, y + (d * 0.42) * s, 3.6 * s, 2.2 * s);
      return;
    }
    c.strokeStyle = '#a04848';
    c.lineWidth = 2.2 * s;
    c.beginPath();
    c.moveTo(x - 5 * s, y - 1.5 * s);
    c.quadraticCurveTo(x, y + 3.5 * s, x + 5 * s, y - 2 * s);
    c.stroke();
  }
  function blush(c, x, y, s, st) {
    c.fillStyle = st === 'strain' ? 'rgba(255,90,110,0.5)' : 'rgba(255,120,140,0.3)';
    ell(c, x, y, 7 * s, 4.2 * s);
  }

  /* ---------- limbs ---------- */
  function limb(c, sx, sy, ex, ey, hx, hy, w, col, sleeveCol, handCol) {
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.strokeStyle = col;
    c.lineWidth = w;
    c.beginPath();
    c.moveTo(sx, sy);
    c.lineTo(ex, ey);
    c.lineTo(hx, hy);
    c.stroke();
    if (sleeveCol) {
      c.strokeStyle = sleeveCol;
      c.lineWidth = w + 5;
      c.beginPath();
      c.moveTo(sx, sy);
      c.lineTo(sx + (ex - sx) * 0.45, sy + (ey - sy) * 0.45);
      c.stroke();
    }
    c.fillStyle = handCol || col;
    ell(c, hx, hy, w * 0.62, w * 0.62);
  }
  function arms(c, k, near, P, sleeve) {
    const a = k.armsUp;
    const L = E3.lerp;
    const bb = Math.max(0, k.bellyD) * (1 - a);
    if (near) {
      const sx = 0, sy = -60;
      limb(c, sx, sy, L(24, 30, a) + 26 * bb, L(-36, -108, a) - 10 * bb, L(44, 40, a) + 18 * bb, L(-19, -152, a) - 4 * bb, P.armW, P.arm, sleeve, P.hand);
    } else {
      const sx = -12, sy = -62;
      limb(c, sx, sy, L(12, -6, a), L(-44, -114, a), L(34, -2, a), L(-36, -158, a), P.armW, P.armFar, sleeve ? P.sleeveFar : null, P.handFar);
    }
  }

  /* ---------- torso with inflatable tummy ---------- */
  function torso(c, k, P, b) {
    c.fillStyle = lg(c, 30, -72, -30, 12, P.bodyHi, P.bodyLo, P.body);
    c.beginPath();
    c.moveTo(-8, -72);
    c.bezierCurveTo(-24, -70, -30, -52, -30, -30);
    c.lineTo(-30, 14);
    c.lineTo(20, 14);
    c.bezierCurveTo(22, -14, 26, -46, 14, -64);
    c.bezierCurveTo(10, -70, 2, -73, -8, -72);
    c.closePath();
    c.fill();
    const cx = 8 + 18 * b, cy = -24 - 10 * b, rx = 20 + 22 * b, ry = 22 + 14 * b;
    c.fillStyle = P.bellyFill ? lg(c, cx + rx, cy - ry, cx - rx, cy + ry, P.bellyHi, P.bellyLo) : lg(c, 30, -72, -30, 12, P.bodyHi, P.bodyLo, P.body);
    ell(c, cx, cy, rx, ry);
    // tummy sheen
    c.fillStyle = 'rgba(255,255,255,' + (0.16 + 0.14 * Math.max(0, b)) + ')';
    ell(c, cx + rx * 0.35, cy - ry * 0.4, rx * 0.42, ry * 0.28, -0.4);
    c.fillStyle = 'rgba(60,20,30,0.10)';
    c.beginPath();
    c.ellipse(cx, cy, rx, ry, 0, 0.25 * Math.PI, 0.95 * Math.PI);
    c.ellipse(cx - rx * 0.06, cy - ry * 0.12, rx * 0.92, ry * 0.86, 0, 0.95 * Math.PI, 0.25 * Math.PI, true);
    c.fill();
  }

  /* ================= GIRL ================= */
  const PG = {
    body: '#ff94ad', bodyHi: '#ffc4d2', bodyLo: '#e06688',
    arm: '#f8c6a6', armFar: '#e8ad8c', hand: '#fbd0b4', handFar: '#eab394', armW: 10,
    sleeveFar: '#e57a96',
  };
  function pigtail(c, x, y, ang, dark) {
    c.save();
    c.translate(x, y);
    c.rotate(ang);
    c.fillStyle = dark ? lg(c, -12, 0, 12, 40, '#4a2c1c', '#2c1810') : lg(c, 12, 0, -12, 44, '#7a4c30', '#3a2216', '#5a3824');
    c.beginPath();
    c.moveTo(0, 0);
    c.bezierCurveTo(-15, 6, -13, 34, 0, 48);
    c.bezierCurveTo(13, 34, 15, 6, 0, 0);
    c.fill();
    if (!dark) {
      c.strokeStyle = 'rgba(150,100,70,0.5)';
      c.lineWidth = 1.4;
      c.beginPath();
      c.moveTo(3, 6);
      c.quadraticCurveTo(7, 24, 2, 40);
      c.stroke();
    }
    c.fillStyle = dark ? '#b8322c' : '#e8443a';
    ell(c, 0, 3, 5.5, 5.5);
    if (!dark) {
      c.fillStyle = 'rgba(255,220,210,0.7)';
      ell(c, 1.8, 1.2, 1.8, 1.8);
    }
    c.restore();
  }
  function drawGirl(c, k, t) {
    const b = k.bellyD + Math.sin(t * 2.4 + k.phase) * 0.03;
    const st = k.faceState;
    const sw = 0.55 + k.lean * 0.8 + k.jolt * 0.6 + Math.sin(t * 2.0 + k.phase) * 0.05;
    pigtail(c, -20, -132, sw + 0.12, true);
    arms(c, k, false, PG, true);
    torso(c, k, PG, b);
    // collar
    c.strokeStyle = '#ffffff';
    c.lineWidth = 3;
    c.beginPath();
    c.arc(1, -76, 11, 0.15 * Math.PI, 0.95 * Math.PI);
    c.stroke();
    // neck
    c.fillStyle = '#eab394';
    c.fillRect(-5, -82, 12, 10);
    // head
    const hx = 6, hy = -106;
    c.fillStyle = rg(c, hx, hy, 41, '#ffe5d4', '#efb798', 0.35, -0.4);
    ell(c, hx, hy, 40, 40);
    // puffed cheeks while straining
    if (st === 'strain') {
      c.fillStyle = rg(c, 40, -88, 11, '#ffd8c4', '#f4bc9e', 0.3, -0.3);
      ell(c, 40, -88, 10.5, 10);
    }
    // hair cap + bangs
    c.fillStyle = lg(c, 30, -156, -30, -80, '#6e462e', '#341e12', '#4f3020');
    c.beginPath();
    c.moveTo(45, -110);
    c.bezierCurveTo(46, -150, 2, -160, -24, -144);
    c.bezierCurveTo(-46, -130, -46, -96, -36, -78);
    c.bezierCurveTo(-30, -73, -20, -80, -16, -92);
    c.bezierCurveTo(-14, -110, -2, -122, 10, -125);
    c.quadraticCurveTo(15, -112, 20, -119);
    c.quadraticCurveTo(26, -109, 31, -118);
    c.quadraticCurveTo(38, -106, 45, -110);
    c.closePath();
    c.fill();
    c.strokeStyle = 'rgba(190,130,90,0.55)';
    c.lineWidth = 3;
    c.lineCap = 'round';
    c.beginPath();
    c.arc(4, -108, 36, -1.25, -0.55);
    c.stroke();
    // hair clip
    c.fillStyle = '#ffd23a';
    for (let i = 0; i < 5; i++) ell(c, 24 + Math.cos((i / 5) * TAU) * 3.4, -128 + Math.sin((i / 5) * TAU) * 3.4, 2.6, 2.6);
    c.fillStyle = '#ff8a3a';
    ell(c, 24, -128, 1.8, 1.8);
    // near pigtail
    pigtail(c, -30, -118, sw, false);
    // ear
    c.fillStyle = '#f2b896';
    ell(c, -12, -100, 6.5, 9);
    c.fillStyle = 'rgba(190,110,80,0.4)';
    ell(c, -11, -99, 3, 5);
    // face
    blush(c, 13, -90, 1, st);
    blush(c, 40, -91, 0.75, st);
    eye(c, 17, -103, 1, st, k.blink);
    eye(c, 35, -103, 0.82, st, k.blink);
    if (st !== 'strain' && st !== 'happy') {
      c.strokeStyle = 'rgba(90,55,35,0.7)';
      c.lineWidth = 1.6;
      const lift = st === 'wow' ? -3 : 0;
      c.beginPath();
      c.moveTo(12, -115 + lift);
      c.quadraticCurveTo(17, -118 + lift, 22, -116 + lift);
      c.moveTo(31, -115 + lift);
      c.quadraticCurveTo(35, -117 + lift, 39, -115 + lift);
      c.stroke();
    }
    c.strokeStyle = 'rgba(200,120,90,0.8)';
    c.lineWidth = 1.5;
    c.beginPath();
    c.moveTo(44, -97);
    c.quadraticCurveTo(46.5, -94, 43.5, -92);
    c.stroke();
    mouth(c, 31, -83, 1, st);
    arms(c, k, true, PG, '#ff9fb6');
  }

  /* ================= ANIMALS ================= */
  const PR = {
    body: '#f2efe9', bodyHi: '#ffffff', bodyLo: '#cfc8c0', bellyFill: true, bellyHi: '#ffffff', bellyLo: '#e6e0d6',
    arm: '#efebe4', armFar: '#d6cfc6', hand: '#ffffff', handFar: '#ddd6cc', armW: 11,
  };
  const PP = {
    body: '#f6b2bf', bodyHi: '#ffd2da', bodyLo: '#dc8a9c', bellyFill: true, bellyHi: '#ffe0e6', bellyLo: '#f2b0be',
    arm: '#f5aebc', armFar: '#e095a6', hand: '#ffc6d2', handFar: '#e6a0b0', armW: 12,
  };
  const PD = {
    body: '#e39a52', bodyHi: '#f4bb78', bodyLo: '#b86f32', bellyFill: true, bellyHi: '#fff6e8', bellyLo: '#f0dcc0',
    arm: '#e39a52', armFar: '#c47e3e', hand: '#fff1dc', handFar: '#ead6bb', armW: 11,
  };

  function drawRabbit(c, k, t) {
    const b = k.bellyD + Math.sin(t * 2.6 + k.phase) * 0.03;
    const st = k.faceState;
    const wob = Math.sin(t * 3.1 + k.phase) * 0.05;
    const a = -1.72 - k.lean * 0.95 - k.jolt * 0.5 + wob;
    arms(c, k, false, PR);
    // far ear
    earR(c, -6, -130, a - 0.12, true);
    torso(c, k, PR, b);
    const hx = 8, hy = -102;
    c.fillStyle = rg(c, hx, hy, 38, '#ffffff', '#d8d1c8', 0.35, -0.4);
    ell(c, hx, hy, 36, 32);
    c.fillStyle = rg(c, 32, -90, 18, '#ffffff', '#ebe5dc', 0.3, -0.3);
    ell(c, 32, -90, 16 + (st === 'strain' ? 3 : 0), 12 + (st === 'strain' ? 2 : 0));
    earR(c, 6, -132, a, false);
    blush(c, 26, -92, 0.9, st);
    eye(c, 24, -108, 0.95, st, k.blink, '#3a1f1a');
    c.fillStyle = '#f08ca0';
    ell(c, 44.5, -98, 3.6, 2.8);
    c.strokeStyle = 'rgba(120,90,90,0.7)';
    c.lineWidth = 1.4;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(44, -95.5);
    c.lineTo(43, -91);
    c.stroke();
    if (st === 'happy' || st === 'wow') {
      mouth(c, 41, -88, 0.6, st);
    } else {
      c.beginPath();
      c.moveTo(43, -91);
      c.quadraticCurveTo(40, -88, 37, -90);
      c.moveTo(43, -91);
      c.quadraticCurveTo(45, -88, 47, -90);
      c.stroke();
    }
    c.strokeStyle = 'rgba(150,140,130,0.45)';
    c.lineWidth = 0.9;
    c.beginPath();
    c.moveTo(40, -96);
    c.lineTo(60, -100);
    c.moveTo(40, -94);
    c.lineTo(60, -93);
    c.stroke();
    arms(c, k, true, PR);
  }
  function earR(c, x, y, a, far) {
    c.save();
    c.translate(x, y);
    c.rotate(a);
    c.fillStyle = far ? '#d8d0c6' : lg(c, 0, -10, 0, 10, '#ffffff', '#e2dbd2');
    ell(c, 30, 0, 34, 10.5);
    c.fillStyle = far ? '#e3a3ae' : '#f6b3c0';
    ell(c, 32, 0.5, 25, 5.2);
    c.restore();
  }

  function drawPig(c, k, t) {
    const b = k.bellyD + Math.sin(t * 2.2 + k.phase) * 0.03;
    const st = k.faceState;
    // curly tail
    c.strokeStyle = '#e595a6';
    c.lineWidth = 3.6;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(-28, -26);
    c.bezierCurveTo(-42, -24, -48, -40, -40, -44);
    c.bezierCurveTo(-32, -48, -31, -36, -39, -36);
    c.stroke();
    arms(c, k, false, PP);
    torso(c, k, PP, b);
    const hx = 6, hy = -102, fl = -0.35 - k.lean * 0.5 - k.jolt * 0.4 + Math.sin(t * 2.7 + k.phase) * 0.05;
    earP(c, -8, -132, fl - 0.15, true);
    c.fillStyle = rg(c, hx, hy, 39, '#ffd8df', '#e597a8', 0.35, -0.4);
    ell(c, hx, hy, 37, 35);
    if (st === 'strain') {
      c.fillStyle = rg(c, 30, -88, 12, '#ffd0d8', '#f0a6b6', 0.3, -0.3);
      ell(c, 30, -88, 12, 11);
    }
    earP(c, 14, -134, fl, false);
    blush(c, 20, -92, 0.95, st);
    eye(c, 22, -110, 0.78, st, k.blink, '#2a1a18');
    // snout
    c.fillStyle = rg(c, 43, -97, 14, '#ffd6de', '#ee9fb0', 0.3, -0.3);
    ell(c, 43, -97, 9.5, 12.5, -0.1);
    c.fillStyle = '#b0566c';
    ell(c, 41.5, -101, 2, 3.2, -0.1);
    ell(c, 45.5, -94, 2, 3.2, -0.1);
    mouth(c, 30, -79, 0.8, st);
    arms(c, k, true, PP);
  }
  function earP(c, x, y, a, far) {
    c.save();
    c.translate(x, y);
    c.rotate(a);
    c.fillStyle = far ? '#dc8fa0' : '#f6b0be';
    c.beginPath();
    c.moveTo(-10, 2);
    c.quadraticCurveTo(-6, -22, 12, -26);
    c.quadraticCurveTo(10, -8, 10, 2);
    c.closePath();
    c.fill();
    c.fillStyle = far ? '#c97a8c' : '#e892a4';
    c.beginPath();
    c.moveTo(-4, 0);
    c.quadraticCurveTo(-1, -16, 9, -20);
    c.quadraticCurveTo(6, -6, 6, 0);
    c.closePath();
    c.fill();
    c.restore();
  }

  function drawDog(c, k, t) {
    const b = k.bellyD + Math.sin(t * 2.5 + k.phase) * 0.03;
    const st = k.faceState;
    // curled tail
    c.lineCap = 'round';
    c.strokeStyle = '#d48a46';
    c.lineWidth = 10;
    c.beginPath();
    c.moveTo(-24, -26);
    c.bezierCurveTo(-46, -30, -56, -58, -38, -64);
    c.bezierCurveTo(-26, -68, -22, -54, -32, -50);
    c.stroke();
    c.strokeStyle = '#fbe8cf';
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(-42, -40);
    c.bezierCurveTo(-48, -54, -42, -62, -34, -62);
    c.stroke();
    arms(c, k, false, PD);
    torso(c, k, PD, b);
    const hx = 6, hy = -104, ea = -0.12 - k.lean * 0.55 - k.jolt * 0.4 + Math.sin(t * 3.3 + k.phase) * 0.04;
    earD(c, -10, -128, ea - 0.1, true);
    c.fillStyle = rg(c, hx, hy, 38, '#f7c286', '#c97c3a', 0.35, -0.4);
    ell(c, hx, hy, 36, 34);
    // cream cheeks + muzzle
    c.fillStyle = '#fbebd4';
    ell(c, 18, -86, 24 + (st === 'strain' ? 3 : 0), 14 + (st === 'strain' ? 2 : 0));
    c.fillStyle = rg(c, 40, -95, 18, '#fff6ea', '#efdcc0', 0.3, -0.3);
    ell(c, 40, -95, 17, 12);
    earD(c, 10, -133, ea, false);
    // eyebrow dot
    c.fillStyle = '#fbe8cf';
    ell(c, 22, -121, 4.5, 2.6, -0.2);
    blush(c, 20, -92, 0.8, st);
    eye(c, 24, -110, 0.85, st, k.blink, '#24160f');
    c.fillStyle = '#2a1c17';
    ell(c, 54, -99, 5.2, 4.2);
    c.fillStyle = 'rgba(255,255,255,0.6)';
    ell(c, 55.5, -100.5, 1.6, 1.1);
    c.strokeStyle = '#5a3a2a';
    c.lineWidth = 1.5;
    c.beginPath();
    c.moveTo(53, -95);
    c.lineTo(51, -89);
    c.stroke();
    if (st === 'happy' || st === 'wow') mouth(c, 46, -87, 0.75, st);
    else {
      c.beginPath();
      c.moveTo(51, -89);
      c.quadraticCurveTo(46, -86, 42, -89);
      c.stroke();
    }
    arms(c, k, true, PD);
  }
  function earD(c, x, y, a, far) {
    c.save();
    c.translate(x, y);
    c.rotate(a);
    c.fillStyle = far ? '#b8722f' : '#e39a52';
    c.beginPath();
    c.moveTo(-11, 2);
    c.quadraticCurveTo(-6, -18, -1, -27);
    c.quadraticCurveTo(6, -18, 12, 2);
    c.closePath();
    c.fill();
    c.fillStyle = far ? '#e0c6a4' : '#fbe4c6';
    c.beginPath();
    c.moveTo(-6, 1);
    c.quadraticCurveTo(-3, -12, -1, -19);
    c.quadraticCurveTo(3, -12, 6, 1);
    c.closePath();
    c.fill();
    c.restore();
  }

  const DRAW = { girl: drawGirl, rabbit: drawRabbit, pig: drawPig, dog: drawDog };

  function wheel(c, x, y, rot) {
    const W = E3.spr.wheel;
    c.save();
    c.translate(x, y);
    c.rotate(rot);
    c.drawImage(W.img, -W.r, -W.r, W.r * 2, W.r * 2);
    c.restore();
  }

  /* seatX/seatY: world position of the seat (already including terrain) */
  E3.drawKart = function (c, k, t, seatX, seatY) {
    const L = E3.spr.leaves[k.i], B = E3.spr.leafBox;
    c.save();
    c.translate(seatX, seatY);
    c.rotate(k.tilt);
    c.scale(k.sc, k.sc);
    c.save();
    c.translate(0, k.spring);
    c.drawImage(L.back, B.x, B.y, B.w, B.h);
    c.save();
    if (k.tremble > 0.01) c.translate((Math.random() - 0.5) * 2.6 * k.tremble, (Math.random() - 0.5) * 2 * k.tremble);
    c.rotate(-k.jolt * 0.16);
    const sw = Math.max(0, k.bellyD);
    c.translate(0, -7 * sw);
    c.scale(1 + 0.06 * sw, 1 + 0.06 * sw);
    DRAW[k.type](c, k, t);
    c.restore();
    c.drawImage(L.front, B.x, B.y, B.w, B.h);
    c.restore();
    wheel(c, -70, 31, k.wheel);
    wheel(c, 76, 31, k.wheel);
    c.restore();
  };
})();
