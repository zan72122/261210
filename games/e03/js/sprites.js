'use strict';
/* Pre-rendered sprites. Everything is drawn once here so the per-frame work is mostly drawImage. */
(function () {
  const E3 = window.E3;
  const mk = E3.canvas, rng = E3.rng, rgba = E3.rgba, mix = E3.mix, TAU = E3.TAU;
  const S = (E3.spr = {});

  function circle(x, cx, cy, r) {
    x.beginPath();
    x.arc(cx, cy, r, 0, TAU);
    x.fill();
  }

  /* ---------------- puffs ---------------- */
  function makePuff(seed, hi, lo) {
    const N = 128, c = mk(N, N), x = c.getContext('2d'), r = rng(seed);
    const blobs = [[64, 68, 30]];
    for (let i = 0; i < 7; i++) {
      const a = r() * TAU, d = 12 + r() * 11;
      blobs.push([64 + Math.cos(a) * d, 66 + Math.sin(a) * d * 0.75, 14 + r() * 9]);
    }
    for (const b of blobs) {
      const R = b[2] * 1.35;
      const g = x.createRadialGradient(b[0] + b[2] * 0.35, b[1] - b[2] * 0.45, 0, b[0], b[1], R);
      g.addColorStop(0, rgba(hi, 0.92));
      g.addColorStop(0.45, rgba(mix(hi, lo, 0.5), 0.72));
      g.addColorStop(1, rgba(lo, 0));
      x.fillStyle = g;
      circle(x, b[0], b[1], R);
    }
    return c;
  }
  S.puff = [
    makePuff(11, [255, 252, 246], [238, 226, 222]),
    makePuff(12, [255, 255, 255], [226, 232, 238]),
    makePuff(13, [255, 251, 236], [236, 226, 204]),
    makePuff(14, [255, 253, 240], [232, 230, 206]),
  ];
  S.dust = makePuff(15, [232, 210, 172], [190, 160, 120]);

  /* ---------------- clouds ---------------- */
  function makeCloud(seed, w, h) {
    const c = mk(w, h), x = c.getContext('2d'), r = rng(seed);
    const base = h * 0.8;
    const n = 18;
    const blobs = [];
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n;
      const hump = Math.sin(u * Math.PI);
      const rad = h * (0.12 + 0.2 * hump * (0.55 + 0.45 * r()));
      blobs.push([w * (0.1 + 0.8 * u) + (r() - 0.5) * w * 0.04, base - rad * (0.45 + 0.5 * r() * hump), rad]);
    }
    for (let i = 0; i < 7; i++) {
      const u = 0.25 + r() * 0.5;
      const rad = h * (0.13 + 0.12 * r());
      blobs.push([w * u, base - h * (0.32 + 0.22 * r()), rad]);
    }
    for (const b of blobs) {
      const g = x.createRadialGradient(b[0] + b[2] * 0.35, b[1] - b[2] * 0.45, b[2] * 0.05, b[0], b[1], b[2]);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.55, 'rgba(250,252,255,0.97)');
      g.addColorStop(0.82, 'rgba(234,241,250,0.7)');
      g.addColorStop(1, 'rgba(226,236,248,0)');
      x.fillStyle = g;
      circle(x, b[0], b[1], b[2]);
    }
    x.globalCompositeOperation = 'source-atop';
    const lg = x.createLinearGradient(0, h * 0.25, 0, base);
    lg.addColorStop(0, 'rgba(170,190,222,0)');
    lg.addColorStop(1, 'rgba(146,168,208,0.5)');
    x.fillStyle = lg;
    x.fillRect(0, 0, w, h);
    x.globalCompositeOperation = 'destination-out';
    const fg = x.createLinearGradient(0, base - h * 0.05, 0, base + h * 0.07);
    fg.addColorStop(0, 'rgba(0,0,0,0)');
    fg.addColorStop(1, 'rgba(0,0,0,1)');
    x.fillStyle = fg;
    x.fillRect(0, base - h * 0.05, w, h);
    x.globalCompositeOperation = 'source-over';
    return c;
  }
  S.clouds = [makeCloud(21, 560, 250), makeCloud(22, 520, 230), makeCloud(23, 600, 270), makeCloud(24, 460, 220)];

  /* ---------------- sun ---------------- */
  (function () {
    const N = 256, c = mk(N, N), x = c.getContext('2d');
    const g = x.createRadialGradient(128, 128, 0, 128, 128, 128);
    g.addColorStop(0, 'rgba(255,255,250,1)');
    g.addColorStop(0.07, 'rgba(255,254,240,1)');
    g.addColorStop(0.11, 'rgba(255,248,215,0.55)');
    g.addColorStop(0.3, 'rgba(255,244,205,0.18)');
    g.addColorStop(1, 'rgba(255,240,200,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, N, N);
    S.sun = c;
  })();

  /* ---------------- distant mountains (tileable) ---------------- */
  (function () {
    const R = 0.8, TW = 2600, TH = 420;
    const c = mk(TW * R, TH * R), x = c.getContext('2d');
    x.scale(R, R);
    function ridge(xx, k, amp, base, ph, pw) {
      let y = base;
      for (let i = 0; i < k.length; i++) y -= amp[i] * Math.pow(Math.abs(Math.sin((Math.PI * k[i] * xx) / TW + ph[i])), pw);
      return y;
    }
    const layers = [
      { k: [2, 5, 13], amp: [100, 42, 14], base: 300, ph: [0.3, 1.1, 0.2], pw: 1.6, top: [176, 198, 222], bot: [206, 222, 236] },
      { k: [3, 7, 17], amp: [80, 38, 10], base: 360, ph: [1.4, 0.4, 2.0], pw: 1.3, top: [150, 182, 196], bot: [188, 212, 220] },
    ];
    for (const L of layers) {
      const g = x.createLinearGradient(0, L.base - 180, 0, TH);
      g.addColorStop(0, rgba(L.top, 1));
      g.addColorStop(1, rgba(L.bot, 1));
      x.fillStyle = g;
      x.beginPath();
      x.moveTo(0, TH);
      for (let xx = 0; xx <= TW; xx += 8) x.lineTo(xx, ridge(xx, L.k, L.amp, L.base, L.ph, L.pw));
      x.lineTo(TW, TH);
      x.closePath();
      x.fill();
    }
    S.mountains = { img: c, TW: TW, TH: TH, bottom: 'rgb(188,212,220)' };
  })();

  /* ---------------- trees ---------------- */
  function drawCrown(x, r, cx, cy, rx, ry, dark, mid, light, n, scale) {
    // back (shadow) mass
    x.fillStyle = rgba(dark, 1);
    for (let i = 0; i < n; i++) {
      const a = r() * TAU, d = Math.sqrt(r());
      circle(x, cx + Math.cos(a) * rx * d * 0.85, cy + Math.sin(a) * ry * d * 0.85, (18 + r() * 22) * scale);
    }
    for (let i = 0; i < n * 1.4; i++) {
      const a = r() * TAU, d = Math.sqrt(r());
      const px = cx + Math.cos(a) * rx * d * 0.8, py = cy + Math.sin(a) * ry * d * 0.8;
      const lit = E3.clamp(0.5 + ((px - cx) / rx) * 0.35 - ((py - cy) / ry) * 0.45, 0, 1);
      const col = lit > 0.5 ? mix(mid, light, (lit - 0.5) * 2) : mix(dark, mid, lit * 2);
      const rr = (12 + r() * 18) * scale;
      const g = x.createRadialGradient(px + rr * 0.3, py - rr * 0.4, 0, px, py, rr);
      g.addColorStop(0, rgba(mix(col, [255, 255, 220], 0.18), 1));
      g.addColorStop(1, rgba(mix(col, dark, 0.35), 1));
      x.fillStyle = g;
      circle(x, px, py, rr);
    }
    // leaf speckle
    for (let i = 0; i < n * 9; i++) {
      const a = r() * TAU, d = Math.sqrt(r());
      const px = cx + Math.cos(a) * rx * d * 0.9, py = cy + Math.sin(a) * ry * d * 0.9;
      x.fillStyle = r() < 0.5 ? rgba(light, 0.35) : rgba(dark, 0.3);
      x.fillRect(px, py, 2.2 * scale, 2.2 * scale);
    }
  }
  function makeTree(seed, kind) {
    const R = 1.3, w = 380, h = 470;
    const c = mk(w * R, h * R), x = c.getContext('2d'), r = rng(seed);
    x.scale(R, R);
    const cx = 190;
    // trunk
    const tg = x.createLinearGradient(cx - 18, 0, cx + 18, 0);
    tg.addColorStop(0, '#4f3524');
    tg.addColorStop(0.6, '#7a5a3e');
    tg.addColorStop(1, '#94704f');
    x.fillStyle = tg;
    x.beginPath();
    x.moveTo(cx - 22, h);
    x.bezierCurveTo(cx - 12, h - 60, cx - 12, h - 160, cx - 9, h - 230);
    x.lineTo(cx + 9, h - 230);
    x.bezierCurveTo(cx + 12, h - 160, cx + 12, h - 60, cx + 24, h);
    x.closePath();
    x.fill();
    x.strokeStyle = '#5d412c';
    x.lineCap = 'round';
    x.lineWidth = 7;
    x.beginPath();
    x.moveTo(cx - 4, h - 170);
    x.quadraticCurveTo(cx - 40, h - 220, cx - 70, h - 250);
    x.moveTo(cx + 4, h - 190);
    x.quadraticCurveTo(cx + 40, h - 230, cx + 66, h - 262);
    x.stroke();
    const dark = kind === 1 ? [46, 98, 44] : [52, 104, 40];
    const mid = kind === 1 ? [82, 146, 62] : [96, 156, 58];
    const light = kind === 1 ? [152, 206, 108] : [170, 214, 96];
    if (kind === 2) {
      // two-lobed
      drawCrown(x, r, cx - 50, 200, 105, 100, dark, mid, light, 14, 1);
      drawCrown(x, r, cx + 50, 170, 115, 110, dark, mid, light, 16, 1);
    } else {
      drawCrown(x, r, cx, 185, 160, 150, dark, mid, light, 24, 1.15);
    }
    // soft ground contact shadow
    const sg = x.createRadialGradient(cx, h - 2, 0, cx, h - 2, 70);
    sg.addColorStop(0, 'rgba(30,50,20,0.35)');
    sg.addColorStop(1, 'rgba(30,50,20,0)');
    x.fillStyle = sg;
    x.save();
    x.scale(1, 0.25);
    circle(x, cx, (h - 2) * 4, 70);
    x.restore();
    return { img: c, w: w, h: h };
  }
  S.trees = [makeTree(31, 0), makeTree(32, 1), makeTree(33, 2)];

  /* ---------------- middle distance: hills, fields, barn (tileable) ---------------- */
  (function () {
    const R = 1.5, TW = 2700, TH = 640;
    const c = mk(TW * R, TH * R), x = c.getContext('2d'), r = rng(41);
    x.scale(R, R);
    const w = (k, xx, ph) => Math.sin((TAU * k * xx) / TW + ph);
    const y1 = (xx) => 210 - 55 * w(2, xx, 0.5) - 28 * w(5, xx, 1.2) - 10 * w(11, xx, 0.1);
    const y2 = (xx) => 300 - 34 * w(3, xx, 2.0) - 16 * w(7, xx, 0.3) - 6 * w(19, xx, 1.0);
    function fillHill(fn, top, bot) {
      const g = x.createLinearGradient(0, 120, 0, TH);
      g.addColorStop(0, rgba(top, 1));
      g.addColorStop(1, rgba(bot, 1));
      x.fillStyle = g;
      x.beginPath();
      x.moveTo(0, TH);
      for (let xx = 0; xx <= TW; xx += 6) x.lineTo(xx, fn(xx));
      x.lineTo(TW, TH);
      x.closePath();
      x.fill();
    }
    function clump(fn, xx, size, dark, light) {
      for (const off of [-TW, 0, TW]) {
        const bx = xx + off;
        if (bx < -300 || bx > TW + 300) continue;
        const rr = rng(Math.floor(xx * 13) + 7);
        const n = 3 + Math.floor(rr() * 5);
        for (let i = 0; i < n; i++) {
          const px = bx + (i - n / 2) * size * 0.9 + (rr() - 0.5) * size * 0.4;
          const gy = fn(px) + 3;
          const ht = size * (1.1 + rr() * 0.9);
          const rad = size * (0.55 + rr() * 0.3);
          x.fillStyle = rgba(mix(dark, [90, 70, 50], 0.5), 1);
          x.fillRect(px - size * 0.08, gy - ht * 0.45, size * 0.16, ht * 0.45);
          const g = x.createRadialGradient(px + rad * 0.35, gy - ht - rad * 0.2 + rad * 0.1, 0, px, gy - ht * 0.7, rad * 1.25);
          g.addColorStop(0, rgba(light, 1));
          g.addColorStop(1, rgba(dark, 1));
          x.fillStyle = g;
          x.beginPath();
          x.ellipse(px, gy - ht * 0.68, rad, ht * 0.42, 0, 0, TAU);
          x.fill();
        }
      }
    }
    fillHill(y1, [146, 186, 140], [128, 172, 118]);
    for (let i = 0; i < 14; i++) clump(y1, r() * TW, 7 + r() * 5, [112, 152, 112], [150, 188, 140]);
    fillHill(y2, [134, 186, 104], [112, 166, 82]);
    // field stripes below the near hill line
    for (let j = 0; j < 9; j++) {
      const off = 30 + j * j * 6.5 + j * 14;
      const thick = 8 + j * 4;
      const cols = [[150, 196, 104], [118, 170, 80], [206, 204, 92], [104, 160, 76], [160, 200, 100], [128, 178, 84]];
      const col = cols[(j * 7 + 3) % cols.length];
      x.fillStyle = rgba(col, 0.55);
      x.beginPath();
      for (let xx = 0; xx <= TW; xx += 10) {
        const yy = y2(xx) + off + 5 * w(4 + j, xx, j);
        if (xx === 0) x.moveTo(xx, yy);
        else x.lineTo(xx, yy);
      }
      for (let xx = TW; xx >= 0; xx -= 10) x.lineTo(xx, y2(xx) + off + thick + 5 * w(4 + j, xx, j + 0.5));
      x.closePath();
      x.fill();
      // hedgerow line
      x.strokeStyle = 'rgba(70,118,56,0.45)';
      x.lineWidth = 2 + j * 0.4;
      x.beginPath();
      for (let xx = 0; xx <= TW; xx += 10) {
        const yy = y2(xx) + off + thick + 5 * w(4 + j, xx, j + 0.5);
        if (xx === 0) x.moveTo(xx, yy);
        else x.lineTo(xx, yy);
      }
      x.stroke();
    }
    // rapeseed patch (yellow) — tileable since it is placed well inside
    x.fillStyle = 'rgba(240,222,70,0.85)';
    x.beginPath();
    x.ellipse(1900, y2(1900) + 58, 150, 14, 0, 0, TAU);
    x.fill();
    // barn + silo on the near hill
    (function () {
      const bx = 820, by = y2(820) + 4;
      x.fillStyle = '#d8d2c4';
      x.fillRect(bx + 44, by - 52, 16, 52);
      x.fillStyle = '#b9b2a2';
      x.fillRect(bx + 44, by - 52, 5, 52);
      x.fillStyle = '#9aa0a8';
      x.beginPath();
      x.ellipse(bx + 52, by - 52, 8, 5, 0, Math.PI, 0);
      x.fill();
      x.fillStyle = '#b4452f';
      x.fillRect(bx, by - 26, 40, 26);
      x.fillStyle = '#8f3523';
      x.fillRect(bx, by - 26, 12, 26);
      x.fillStyle = '#6b5a52';
      x.beginPath();
      x.moveTo(bx - 4, by - 25);
      x.lineTo(bx + 20, by - 42);
      x.lineTo(bx + 44, by - 25);
      x.closePath();
      x.fill();
      x.fillStyle = '#f2ece0';
      x.fillRect(bx + 16, by - 16, 9, 16);
    })();
    // a few cows
    for (const cx of [1100, 1160, 2250]) {
      const cy = y2(cx) + 22;
      x.fillStyle = '#f4f2ee';
      x.beginPath();
      x.ellipse(cx, cy - 4, 8, 4.5, 0, 0, TAU);
      x.fill();
      x.fillStyle = '#2b2b2b';
      x.beginPath();
      x.ellipse(cx - 2, cy - 5, 3.5, 2.5, 0, 0, TAU);
      x.fill();
      x.fillRect(cx + 6, cy - 7, 4, 4);
      x.fillStyle = '#3a3a3a';
      x.fillRect(cx - 6, cy - 1, 1.5, 4);
      x.fillRect(cx + 5, cy - 1, 1.5, 4);
    }
    for (let i = 0; i < 18; i++) clump(y2, r() * TW, 9 + r() * 7, [74, 120, 60], [124, 172, 88]);
    // atmospheric haze toward the top
    x.globalCompositeOperation = 'source-atop';
    const hz = x.createLinearGradient(0, 120, 0, 420);
    hz.addColorStop(0, 'rgba(210,228,240,0.45)');
    hz.addColorStop(1, 'rgba(210,228,240,0)');
    x.fillStyle = hz;
    x.fillRect(0, 0, TW, TH);
    x.globalCompositeOperation = 'source-over';
    S.mid = { img: c, TW: TW, TH: TH, bottom: 'rgb(112,166,82)' };
  })();

  /* ---------------- grass tufts ---------------- */
  function makeTuft(seed, w, h, nBlades, cols, tall) {
    const R = 2, c = mk(w * R, h * R), x = c.getContext('2d'), r = rng(seed);
    x.scale(R, R);
    for (let i = 0; i < nBlades; i++) {
      const bx = w / 2 + (r() - 0.5) * w * 0.55;
      const hh = h * (tall ? 0.55 + 0.45 * r() : 0.35 + 0.65 * r());
      const lean = (r() - 0.5) * w * 0.55;
      const bw = 2.2 + r() * 2.6;
      const col = cols[Math.floor(r() * cols.length)];
      const g = x.createLinearGradient(0, h, 0, h - hh);
      g.addColorStop(0, rgba(mix(col, [20, 50, 15], 0.55), 1));
      g.addColorStop(1, rgba(mix(col, [235, 255, 170], 0.25), 1));
      x.fillStyle = g;
      x.beginPath();
      x.moveTo(bx - bw / 2, h);
      x.quadraticCurveTo(bx + lean * 0.25, h - hh * 0.6, bx + lean, h - hh);
      x.quadraticCurveTo(bx + lean * 0.25 + bw * 0.4, h - hh * 0.6, bx + bw / 2, h);
      x.closePath();
      x.fill();
    }
    return { img: c, w: w, h: h };
  }
  const GC = [[86, 150, 52], [110, 168, 60], [70, 132, 46], [132, 182, 70], [96, 160, 64]];
  S.tufts = [makeTuft(51, 110, 60, 22, GC), makeTuft(52, 130, 70, 28, GC), makeTuft(53, 90, 50, 16, GC), makeTuft(54, 120, 64, 24, GC)];
  S.tall = [makeTuft(55, 120, 150, 26, GC, true), makeTuft(56, 100, 130, 20, GC, true), makeTuft(57, 140, 170, 30, GC, true)];

  /* ---------------- flowers ---------------- */
  function flowerCanvas(w, h, R) {
    const c = mk(w * R, h * R), x = c.getContext('2d');
    x.scale(R, R);
    return { c: c, x: x };
  }
  function stem(x, x0, y0, x1, y1, bend, wdt, col) {
    x.strokeStyle = col || '#4f8a35';
    x.lineWidth = wdt || 2.2;
    x.lineCap = 'round';
    x.beginPath();
    x.moveTo(x0, y0);
    x.quadraticCurveTo(x0 + bend, (y0 + y1) / 2, x1, y1);
    x.stroke();
  }
  // dandelion (yellow)
  (function () {
    const w = 46, h = 70, f = flowerCanvas(w, h, 2.5), x = f.x;
    x.fillStyle = '#4c8a32';
    for (const s of [-1, 1]) {
      x.beginPath();
      x.moveTo(w / 2, h);
      for (let i = 0; i <= 6; i++) {
        const u = i / 6;
        x.lineTo(w / 2 + s * (4 + u * 18), h - u * 16 + (i % 2 ? 3 : -2));
      }
      x.lineTo(w / 2 + s * 4, h - 2);
      x.closePath();
      x.fill();
    }
    stem(x, w / 2, h, w / 2 + 2, 22, 5, 2.4);
    const cx = w / 2 + 2, cy = 20;
    for (let ring = 0; ring < 3; ring++) {
      const n = 18 - ring * 4, rr = 13 - ring * 4;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU + ring * 0.3;
        x.save();
        x.translate(cx, cy);
        x.rotate(a);
        x.fillStyle = ring === 0 ? '#f5c518' : ring === 1 ? '#fbd32c' : '#f2b90c';
        x.beginPath();
        x.ellipse(rr * 0.55, 0, rr * 0.55, 2.1, 0, 0, TAU);
        x.fill();
        x.restore();
      }
    }
    x.fillStyle = 'rgba(255,255,200,0.35)';
    circle(x, cx + 2, cy - 3, 4);
    S.dandelion = { img: f.c, w: w, h: h };
  })();
  // white clover
  (function () {
    const w = 40, h = 46, f = flowerCanvas(w, h, 2.5), x = f.x;
    function leaf(cx, cy) {
      x.fillStyle = '#3f7d34';
      for (let i = 0; i < 3; i++) {
        const a = -Math.PI / 2 + (i - 1) * 2.1;
        x.beginPath();
        x.ellipse(cx + Math.cos(a) * 4.5, cy + Math.sin(a) * 4.5, 4.6, 3.6, a, 0, TAU);
        x.fill();
      }
      x.fillStyle = 'rgba(200,230,180,0.5)';
      circle(x, cx, cy, 1.4);
    }
    stem(x, 10, h, 9, 34, 2, 1.6);
    leaf(9, 32);
    stem(x, 30, h, 31, 36, -2, 1.6);
    leaf(31, 34);
    stem(x, 20, h, 21, 15, 3, 1.8);
    const cx = 21, cy = 12;
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * TAU * 2.6;
      const d = 2 + (i / 26) * 6;
      x.fillStyle = i < 8 ? '#f4f0e6' : i % 3 ? '#ffffff' : '#f6e6ea';
      x.beginPath();
      x.ellipse(cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.9, 2.6, 1.6, a, 0, TAU);
      x.fill();
    }
    x.fillStyle = 'rgba(160,170,150,0.25)';
    x.beginPath();
    x.ellipse(cx - 2, cy + 3, 6, 3, 0, 0, TAU);
    x.fill();
    S.clover = { img: f.c, w: w, h: h };
  })();
  // tiny blue speedwell
  (function () {
    const w = 44, h = 26, f = flowerCanvas(w, h, 2.5), x = f.x, r = rng(61);
    x.fillStyle = '#4a8a3a';
    for (let i = 0; i < 9; i++) {
      x.beginPath();
      x.ellipse(4 + r() * 36, 18 + r() * 7, 4, 2.4, r() * 3, 0, TAU);
      x.fill();
    }
    for (let i = 0; i < 6; i++) {
      const cx = 5 + r() * 34, cy = 8 + r() * 10;
      for (let p = 0; p < 4; p++) {
        const a = (p / 4) * TAU + 0.4;
        x.fillStyle = p === 3 ? '#8fb2f2' : '#5d86e6';
        x.beginPath();
        x.ellipse(cx + Math.cos(a) * 2.2, cy + Math.sin(a) * 2.2, 2.3, 1.9, a, 0, TAU);
        x.fill();
      }
      x.fillStyle = '#ffffff';
      circle(x, cx, cy, 0.9);
    }
    S.speedwell = { img: f.c, w: w, h: h };
  })();
  // dandelion clock (white seed ball) and the bare stem after blowing
  function makeClock(full) {
    const w = 40, h = 96, f = flowerCanvas(w, h, 2.5), x = f.x, r = rng(71);
    stem(x, w / 2, h, w / 2 + 1, 24, 4, 2.2, '#6f9a46');
    x.fillStyle = '#4c8a32';
    x.beginPath();
    x.moveTo(w / 2, h);
    x.quadraticCurveTo(w / 2 - 14, h - 12, w / 2 - 18, h - 22);
    x.quadraticCurveTo(w / 2 - 6, h - 12, w / 2, h - 2);
    x.fill();
    const cx = w / 2 + 1, cy = 20;
    x.fillStyle = '#8a9a52';
    circle(x, cx, cy, 2.6);
    if (full) {
      const g = x.createRadialGradient(cx + 3, cy - 4, 1, cx, cy, 16);
      g.addColorStop(0, 'rgba(255,255,255,0.75)');
      g.addColorStop(0.7, 'rgba(245,248,250,0.45)');
      g.addColorStop(1, 'rgba(235,240,245,0)');
      x.fillStyle = g;
      circle(x, cx, cy, 16);
      x.strokeStyle = 'rgba(255,255,255,0.75)';
      x.lineWidth = 0.5;
      for (let i = 0; i < 70; i++) {
        const a = r() * TAU, d = 11 + r() * 4;
        x.beginPath();
        x.moveTo(cx, cy);
        x.lineTo(cx + Math.cos(a) * d, cy + Math.sin(a) * d);
        x.stroke();
        x.fillStyle = 'rgba(255,255,255,0.9)';
        circle(x, cx + Math.cos(a) * d, cy + Math.sin(a) * d, 0.9);
      }
    }
    return { img: f.c, w: w, h: h };
  }
  S.clock = makeClock(true);
  S.clockBare = makeClock(false);
  // rapeseed (nanohana) stalk
  (function () {
    const w = 50, h = 120, f = flowerCanvas(w, h, 2.2), x = f.x, r = rng(81);
    stem(x, w / 2, h, w / 2 + 3, 26, 6, 2.6, '#5a9a3a');
    x.fillStyle = '#5c9c42';
    for (let i = 0; i < 3; i++) {
      const yy = h - 20 - i * 26, s = i % 2 ? 1 : -1;
      x.beginPath();
      x.ellipse(w / 2 + s * 8, yy, 10, 4, s * -0.5, 0, TAU);
      x.fill();
    }
    for (let i = 0; i < 22; i++) {
      const a = r() * TAU, d = Math.sqrt(r()) * 13;
      const cx = w / 2 + 3 + Math.cos(a) * d, cy = 22 + Math.sin(a) * d * 0.8;
      x.fillStyle = r() < 0.3 ? '#e8c200' : '#ffd91a';
      for (let p = 0; p < 4; p++) {
        const pa = (p / 4) * TAU + a;
        circle(x, cx + Math.cos(pa) * 1.8, cy + Math.sin(pa) * 1.8, 1.7);
      }
    }
    S.rape = { img: f.c, w: w, h: h };
  })();

  /* ---------------- blurred shadows ---------------- */
  (function () {
    const c = mk(128, 48), x = c.getContext('2d');
    const g = x.createRadialGradient(64, 24, 0, 64, 24, 64);
    g.addColorStop(0, 'rgba(30,40,20,0.55)');
    g.addColorStop(0.6, 'rgba(30,40,20,0.25)');
    g.addColorStop(1, 'rgba(30,40,20,0)');
    x.save();
    x.scale(1, 48 / 128);
    x.fillStyle = g;
    x.fillRect(0, 0, 128, 128);
    x.restore();
    S.shadow = c;
    const c2 = mk(256, 64), x2 = c2.getContext('2d');
    const g2 = x2.createRadialGradient(128, 32, 0, 128, 32, 128);
    g2.addColorStop(0, 'rgba(20,40,70,1)');
    g2.addColorStop(0.55, 'rgba(20,40,70,0.65)');
    g2.addColorStop(1, 'rgba(20,40,70,0)');
    x2.save();
    x2.scale(1, 0.25);
    x2.fillStyle = g2;
    x2.fillRect(0, 0, 256, 256);
    x2.restore();
    S.cloudShadow = c2;
  })();

  /* ---------------- ground textures (patterns) ---------------- */
  function wrapDots(x, N, count, fn) {
    for (let i = 0; i < count; i++) {
      const d = fn(i);
      for (const ox of [-N, 0, N])
        for (const oy of [-N, 0, N]) {
          if (d.x + ox < -12 || d.x + ox > N + 12 || d.y + oy < -12 || d.y + oy > N + 12) continue;
          d.draw(x, d.x + ox, d.y + oy);
        }
    }
  }
  (function () {
    const N = 256, c = mk(N, N), x = c.getContext('2d'), r = rng(91);
    x.fillStyle = '#c7a57a';
    x.fillRect(0, 0, N, N);
    wrapDots(x, N, 900, function () {
      const col = [[170, 134, 96], [214, 188, 150], [150, 116, 82], [222, 200, 166], [184, 152, 112]][Math.floor(r() * 5)];
      const s = 1 + r() * 3, a = 0.25 + r() * 0.4;
      return {
        x: r() * N, y: r() * N,
        draw: function (x, px, py) {
          x.fillStyle = rgba(col, a);
          x.fillRect(px, py, s, s * 0.8);
        },
      };
    });
    wrapDots(x, N, 26, function () {
      const rx = 2 + r() * 4, ry = rx * (0.6 + r() * 0.3);
      const base = [[158, 146, 132], [176, 162, 140], [132, 118, 104]][Math.floor(r() * 3)];
      return {
        x: r() * N, y: r() * N,
        draw: function (x, px, py) {
          x.fillStyle = 'rgba(80,60,40,0.3)';
          x.beginPath();
          x.ellipse(px - 0.8, py + 1.2, rx, ry, 0, 0, TAU);
          x.fill();
          x.fillStyle = rgba(base, 1);
          x.beginPath();
          x.ellipse(px, py, rx, ry, 0, 0, TAU);
          x.fill();
          x.fillStyle = 'rgba(255,255,240,0.45)';
          x.beginPath();
          x.ellipse(px + rx * 0.25, py - ry * 0.35, rx * 0.4, ry * 0.3, 0, 0, TAU);
          x.fill();
        },
      };
    });
    S.dirt = c;
  })();
  (function () {
    const N = 256, c = mk(N, N), x = c.getContext('2d'), r = rng(92);
    x.fillStyle = '#6fa847';
    x.fillRect(0, 0, N, N);
    wrapDots(x, N, 260, function () {
      const col = [[96, 156, 62], [84, 144, 52], [120, 176, 74]][Math.floor(r() * 3)];
      const rr = 8 + r() * 16;
      return {
        x: r() * N, y: r() * N,
        draw: function (x, px, py) {
          x.fillStyle = rgba(col, 0.35);
          x.beginPath();
          x.ellipse(px, py, rr, rr * 0.55, 0, 0, TAU);
          x.fill();
        },
      };
    });
    wrapDots(x, N, 1500, function () {
      const col = [[64, 122, 40], [138, 190, 82], [98, 160, 58], [160, 204, 96], [52, 104, 34]][Math.floor(r() * 5)];
      const l = 3 + r() * 6, lean = (r() - 0.5) * 3;
      return {
        x: r() * N, y: r() * N,
        draw: function (x, px, py) {
          x.strokeStyle = rgba(col, 0.75);
          x.lineWidth = 1.1;
          x.beginPath();
          x.moveTo(px, py);
          x.lineTo(px + lean, py - l);
          x.stroke();
        },
      };
    });
    wrapDots(x, N, 26, function () {
      const col = r() < 0.5 ? '#ffffff' : r() < 0.5 ? '#ffe14a' : '#f5c6dc';
      return {
        x: r() * N, y: r() * N,
        draw: function (x, px, py) {
          x.fillStyle = col;
          circle(x, px, py, 1.4);
        },
      };
    });
    S.meadow = c;
  })();

  /* ---------------- wooden wheel (tree slice) ---------------- */
  (function () {
    const R = 3, rad = 25, N = Math.ceil((rad + 2) * 2 * R), c = mk(N, N), x = c.getContext('2d'), r = rng(101);
    x.translate(N / 2, N / 2);
    x.scale(R, R);
    x.fillStyle = '#4e321e';
    circle(x, 0, 0, rad);
    x.strokeStyle = '#3a2414';
    x.lineWidth = 1.2;
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * TAU + r() * 0.1;
      x.beginPath();
      x.moveTo(Math.cos(a) * 21.5, Math.sin(a) * 21.5);
      x.lineTo(Math.cos(a) * 24.5, Math.sin(a) * 24.5);
      x.stroke();
    }
    const g = x.createRadialGradient(-6, -6, 2, 0, 0, 21);
    g.addColorStop(0, '#f2d6a8');
    g.addColorStop(1, '#d1a46a');
    x.fillStyle = g;
    circle(x, 0, 0, 20.5);
    x.strokeStyle = 'rgba(150,100,55,0.35)';
    for (let i = 1; i <= 6; i++) {
      x.lineWidth = 0.6 + r() * 0.5;
      x.beginPath();
      x.ellipse(0.6, 0.3, i * 3.1 + r(), i * 3.0 + r(), 0, 0, TAU);
      x.stroke();
    }
    x.strokeStyle = 'rgba(110,70,35,0.55)';
    x.lineWidth = 0.9;
    x.beginPath();
    x.moveTo(2, 1);
    x.lineTo(19, 5);
    x.moveTo(-2, -1);
    x.lineTo(-12, -15);
    x.stroke();
    x.fillStyle = '#5b3a22';
    circle(x, 0, 0, 4.2);
    x.fillStyle = 'rgba(255,230,190,0.5)';
    circle(x, 1, -1.2, 1.6);
    const hl = x.createLinearGradient(-20, 20, 20, -20);
    hl.addColorStop(0, 'rgba(40,20,0,0.25)');
    hl.addColorStop(0.5, 'rgba(0,0,0,0)');
    hl.addColorStop(1, 'rgba(255,250,230,0.18)');
    x.fillStyle = hl;
    circle(x, 0, 0, rad);
    S.wheel = { img: c, r: rad + 2 };
  })();

  /* ---------------- leaf karts ---------------- */
  // local units; origin = seat. sprite covers x -160..150, y -80..60
  const LX = 160, LY = 80, LW = 310, LH = 140, LR = 2.4;
  function frontPath(x) {
    x.beginPath();
    x.moveTo(-116, -22);
    x.bezierCurveTo(-60, -12, 40, -12, 104, -26);
    x.bezierCurveTo(118, -30, 126, -40, 132, -58);
    x.bezierCurveTo(136, -30, 120, 0, 84, 16);
    x.bezierCurveTo(40, 30, -50, 30, -92, 16);
    x.bezierCurveTo(-112, 8, -122, -6, -116, -22);
    x.closePath();
  }
  function backPath(x) {
    x.beginPath();
    x.moveTo(-118, -24);
    x.bezierCurveTo(-108, -42, -60, -42, 0, -40);
    x.bezierCurveTo(60, -38, 104, -44, 132, -58);
    x.bezierCurveTo(124, -40, 116, -30, 104, -26);
    x.bezierCurveTo(40, -12, -60, -12, -116, -22);
    x.closePath();
  }
  E3.leafFrontPath = frontPath;
  function makeLeaf(light, dark) {
    const back = mk(LW * LR, LH * LR), bx = back.getContext('2d');
    bx.scale(LR, LR);
    bx.translate(LX, LY);
    // twig chassis
    bx.strokeStyle = '#6b4a2f';
    bx.lineWidth = 6;
    bx.lineCap = 'round';
    bx.beginPath();
    bx.moveTo(-92, 30);
    bx.lineTo(96, 30);
    bx.stroke();
    // inner surface (in shade)
    backPath(bx);
    const ig = bx.createLinearGradient(0, -44, 0, -14);
    ig.addColorStop(0, rgba(mix(light, dark, 0.25), 1));
    ig.addColorStop(1, rgba(mix(dark, [10, 30, 10], 0.35), 1));
    bx.fillStyle = ig;
    bx.fill();
    bx.strokeStyle = rgba(mix(light, [255, 255, 220], 0.4), 0.9);
    bx.lineWidth = 2;
    bx.beginPath();
    bx.moveTo(-114, -28);
    bx.bezierCurveTo(-106, -42, -60, -42, 0, -40);
    bx.bezierCurveTo(60, -38, 104, -44, 130, -57);
    bx.stroke();

    const front = mk(LW * LR, LH * LR), x = front.getContext('2d');
    x.scale(LR, LR);
    x.translate(LX, LY);
    // stem (petiole)
    x.strokeStyle = rgba(mix(dark, [110, 80, 40], 0.35), 1);
    x.lineWidth = 6;
    x.lineCap = 'round';
    x.beginPath();
    x.moveTo(-112, -14);
    x.quadraticCurveTo(-142, -14, -150, -40);
    x.stroke();
    frontPath(x);
    const g = x.createLinearGradient(0, -34, 0, 28);
    g.addColorStop(0, rgba(mix(light, [255, 255, 210], 0.15), 1));
    g.addColorStop(0.45, rgba(light, 1));
    g.addColorStop(1, rgba(dark, 1));
    x.fillStyle = g;
    x.fill();
    x.save();
    frontPath(x);
    x.clip();
    // light from the right
    const lg = x.createLinearGradient(-120, 0, 130, 0);
    lg.addColorStop(0, 'rgba(0,30,0,0.18)');
    lg.addColorStop(0.6, 'rgba(0,0,0,0)');
    lg.addColorStop(1, 'rgba(255,255,220,0.18)');
    x.fillStyle = lg;
    x.fillRect(-140, -70, 290, 120);
    // veins
    const vein = rgba(mix(light, [240, 255, 200], 0.6), 0.55);
    x.strokeStyle = vein;
    x.lineWidth = 2.2;
    x.beginPath();
    x.moveTo(-114, 0);
    x.quadraticCurveTo(20, 18, 130, -52);
    x.stroke();
    x.lineWidth = 1.3;
    for (let i = 0; i < 8; i++) {
      const u = 0.08 + i * 0.11;
      const px = (1 - u) * (1 - u) * -114 + 2 * (1 - u) * u * 20 + u * u * 130;
      const py = (1 - u) * (1 - u) * 0 + 2 * (1 - u) * u * 18 + u * u * -52;
      x.beginPath();
      x.moveTo(px, py);
      x.quadraticCurveTo(px + 14, py - 10, px + 26, py - 30);
      x.stroke();
      x.beginPath();
      x.moveTo(px, py);
      x.quadraticCurveTo(px + 10, py + 8, px + 24, py + 14);
      x.stroke();
    }
    // soft specular
    const sg = x.createRadialGradient(60, -18, 0, 60, -18, 60);
    sg.addColorStop(0, 'rgba(255,255,235,0.3)');
    sg.addColorStop(1, 'rgba(255,255,235,0)');
    x.fillStyle = sg;
    x.fillRect(-10, -60, 140, 90);
    x.restore();
    // rim highlight + edge
    x.strokeStyle = rgba(mix(light, [255, 255, 225], 0.6), 0.95);
    x.lineWidth = 2;
    x.beginPath();
    x.moveTo(-116, -22);
    x.bezierCurveTo(-60, -12, 40, -12, 104, -26);
    x.bezierCurveTo(118, -30, 126, -40, 132, -58);
    x.stroke();
    frontPath(x);
    x.strokeStyle = rgba(mix(dark, [0, 20, 0], 0.5), 0.6);
    x.lineWidth = 1.2;
    x.stroke();
    return { back: back, front: front };
  }
  S.leafBox = { x: -LX, y: -LY, w: LW, h: LH };
  S.leaves = [
    makeLeaf([142, 206, 86], [52, 124, 44]),
    makeLeaf([176, 212, 88], [96, 140, 40]),
    makeLeaf([116, 196, 104], [36, 108, 58]),
    makeLeaf([196, 206, 92], [118, 132, 42]),
  ];

  /* ---------------- dandelion seed ---------------- */
  (function () {
    const N = 40, c = mk(N, N), x = c.getContext('2d');
    x.strokeStyle = 'rgba(255,255,255,0.95)';
    x.lineWidth = 0.8;
    const cx = 20, cy = 14;
    for (let i = 0; i < 14; i++) {
      const a = Math.PI + (i / 13) * Math.PI;
      x.beginPath();
      x.moveTo(cx, cy);
      x.lineTo(cx + Math.cos(a) * 11, cy + Math.sin(a) * 9);
      x.stroke();
    }
    x.strokeStyle = 'rgba(240,240,230,0.9)';
    x.beginPath();
    x.moveTo(cx, cy);
    x.lineTo(cx, cy + 16);
    x.stroke();
    x.fillStyle = '#8a7a52';
    x.beginPath();
    x.ellipse(cx, cy + 18, 1.2, 3, 0, 0, TAU);
    x.fill();
    S.seed = c;
  })();

  /* ---------------- hint hand (no letters: just a hand) ---------------- */
  (function () {
    const R = 2, w = 90, h = 120, c = mk(w * R, h * R), x = c.getContext('2d');
    x.scale(R, R);
    x.translate(30, 4);
    function handPath() {
      x.beginPath();
      // index finger pointing down-left; fingertip at (0,0)
      x.moveTo(-6, 6);
      x.bezierCurveTo(-7, -2, 7, -2, 7, 6);
      x.lineTo(10, 48);
      x.bezierCurveTo(16, 42, 26, 44, 27, 52);
      x.bezierCurveTo(33, 48, 42, 51, 42, 59);
      x.bezierCurveTo(48, 56, 56, 60, 55, 70);
      x.lineTo(53, 92);
      x.bezierCurveTo(50, 108, 34, 114, 20, 110);
      x.bezierCurveTo(6, 106, -2, 96, -8, 86);
      x.lineTo(-20, 64);
      x.bezierCurveTo(-24, 56, -14, 52, -8, 58);
      x.lineTo(-3, 64);
      x.closePath();
    }
    x.save();
    x.translate(3, 4);
    handPath();
    x.fillStyle = 'rgba(0,0,0,0.22)';
    x.fill();
    x.restore();
    handPath();
    const g = x.createLinearGradient(0, 0, 50, 110);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(1, '#e9eef5');
    x.fillStyle = g;
    x.fill();
    x.strokeStyle = 'rgba(70,80,110,0.55)';
    x.lineWidth = 2.4;
    x.lineJoin = 'round';
    x.stroke();
    S.hand = { img: c, w: w, h: h, tipX: 30, tipY: 6 };
  })();
})();
