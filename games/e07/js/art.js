'use strict';
// 事前に描いておく絵（スプライト）。毎フレームは drawImage するだけにして軽くする。
const ART = (() => {
  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const lerp = (a, b, t) => a + (b - a) * t;
  function hex(c) { return [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)]; }
  function mix(c1, c2, t) {
    const a = hex(c1), b = hex(c2);
    return 'rgb(' + Math.round(lerp(a[0], b[0], t)) + ',' + Math.round(lerp(a[1], b[1], t)) + ',' + Math.round(lerp(a[2], b[2], t)) + ')';
  }

  // 単位(u)で描けるキャンバス。ax, ay は基準点（u）
  function sprite(wu, hu, ppu, ax, ay) {
    const c = document.createElement('canvas');
    c.width = Math.max(2, Math.ceil(wu * ppu));
    c.height = Math.max(2, Math.ceil(hu * ppu));
    const g = c.getContext('2d');
    g.scale(c.width / wu, c.height / hu);
    g.translate(ax, ay);
    return { img: c, g, w: wu, h: hu, ax, ay };
  }
  // 小さく描いて拡大することでぼかす
  function soften(sp, factor) {
    const c = sp.img;
    const s = document.createElement('canvas');
    s.width = Math.max(2, Math.round(c.width / factor)); s.height = Math.max(2, Math.round(c.height / factor));
    const sg = s.getContext('2d'); sg.imageSmoothingQuality = 'high';
    sg.drawImage(c, 0, 0, s.width, s.height);
    const g = c.getContext('2d');
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height);
    g.imageSmoothingQuality = 'high'; g.drawImage(s, 0, 0, c.width, c.height); g.restore();
  }

  // ================= 蓮の花 =================
  const P = (x, y, z) => ({ x, y, z });
  function lotusFlower(g, t, rnd) {
    const e = 0.42, ce = Math.cos(e), se = Math.sin(e);
    const pr = (p) => [p.x, -p.y * ce + p.z * se];
    const dep = (p) => p.z * ce + p.y * se;
    const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
    const layers = [
      { n: 6, off: 0.1, L: 4.4, W: 2.8, th0: 0.30, th1: 1.32, rho: 0.55, c0: -0.62, c1: -0.05 },
      { n: 6, off: 0.62, L: 4.6, W: 2.7, th0: 0.20, th1: 0.98, rho: 0.45, c0: -0.55, c1: -0.12 },
      { n: 5, off: 0.35, L: 4.1, W: 2.3, th0: 0.10, th1: 0.58, rho: 0.30, c0: -0.42, c1: -0.18 },
    ];
    const items = [];
    layers.forEach((Ly, li) => {
      for (let i = 0; i < Ly.n; i++) {
        const a = Ly.off + i * Math.PI * 2 / Ly.n + (rnd() - 0.5) * 0.25;
        const th = lerp(Ly.th0, Ly.th1, ease) * (0.92 + rnd() * 0.16);
        const curl = lerp(Ly.c0, Ly.c1, ease);
        const L = Ly.L * (0.94 + rnd() * 0.1), W = Ly.W * (0.92 + rnd() * 0.12);
        const ca = Math.cos(a), sa = Math.sin(a);
        const B = P(Ly.rho * ca, 0.35, Ly.rho * sa);
        const d1 = P(Math.sin(th) * ca, Math.cos(th), Math.sin(th) * sa);
        const th2 = th + curl;
        const d2 = P(Math.sin(th2) * ca, Math.cos(th2), Math.sin(th2) * sa);
        const M = P(B.x + d1.x * L * 0.55, B.y + d1.y * L * 0.55, B.z + d1.z * L * 0.55);
        const T = P(M.x + d2.x * L * 0.48, M.y + d2.y * L * 0.48, M.z + d2.z * L * 0.48);
        const wv = P(-sa * W / 2, 0, ca * W / 2);
        const c = W * 0.2;
        const nr = P(Math.cos(th) * ca * c, -Math.sin(th) * c, Math.cos(th) * sa * c);
        items.push({ kind: 0, li, d: dep(M), B, M, T, wv, nr });
      }
    });
    if (ease > 0.2) items.push({ kind: 1, d: 0.9 * se + 0.2 });
    items.sort((p, q) => p.d - q.d);

    // がく（緑の付け根）
    g.fillStyle = '#74914a';
    g.beginPath(); g.ellipse(0, -0.12, 0.75, 0.42, 0, 0, Math.PI * 2); g.fill();

    const add = (p, q, k) => P(p.x + q.x * k, p.y + q.y * k, p.z + q.z * k);
    for (const it of items) {
      if (it.kind === 1) { flowerCenter(g, ease, pr, ce, se); continue; }
      const { B, M, T, wv, nr } = it;
      const front = it.d > 0;
      const EL = add(add(M, wv, 0.92), nr, -1), ER = add(add(M, wv, -0.92), nr, -1);
      const c1 = add(add(add(B, wv, 0.8), nr, -0.4), P(M.x - B.x, M.y - B.y, M.z - B.z), 0.12);
      const c2 = add(add(add(M, wv, 0.55), nr, -0.7), P(T.x - M.x, T.y - M.y, T.z - M.z), 0.72);
      const c3 = add(add(add(M, wv, -0.55), nr, -0.7), P(T.x - M.x, T.y - M.y, T.z - M.z), 0.72);
      const c4 = add(add(add(B, wv, -0.8), nr, -0.4), P(M.x - B.x, M.y - B.y, M.z - B.z), 0.12);
      const b = pr(B), t2 = pr(T), el = pr(EL), er = pr(ER), k1 = pr(c1), k2 = pr(c2), k3 = pr(c3), k4 = pr(c4);
      const grad = g.createLinearGradient(b[0], b[1], t2[0], t2[1]);
      const baseC = mix('#dde6bd', front ? '#fdf5ee' : '#f1e2e4', Math.min(1, ease * 1.4));
      grad.addColorStop(0, baseC);
      grad.addColorStop(0.5, front ? '#f9d6e0' : '#efb7c8');
      grad.addColorStop(0.85, front ? '#ec8aab' : '#df6f95');
      grad.addColorStop(1, front ? '#df6a92' : '#cf557f');
      g.fillStyle = grad;
      g.beginPath();
      g.moveTo(b[0], b[1]);
      g.quadraticCurveTo(k1[0], k1[1], el[0], el[1]);
      g.quadraticCurveTo(k2[0], k2[1], t2[0], t2[1]);
      g.quadraticCurveTo(k3[0], k3[1], er[0], er[1]);
      g.quadraticCurveTo(k4[0], k4[1], b[0], b[1]);
      g.closePath(); g.fill();
      g.lineWidth = 0.06; g.strokeStyle = front ? 'rgba(214,96,135,0.45)' : 'rgba(180,70,110,0.35)'; g.stroke();
      // すじ
      const m = pr(M);
      g.lineWidth = 0.045; g.strokeStyle = 'rgba(200,90,130,0.22)';
      g.beginPath(); g.moveTo(b[0], b[1]);
      g.quadraticCurveTo(m[0], m[1], lerp(m[0], t2[0], 0.75), lerp(m[1], t2[1], 0.75)); g.stroke();
      if (!front) { // 奥の花びらは少し影
        g.fillStyle = 'rgba(120,40,70,0.06)'; g.fill();
      }
    }
  }
  function flowerCenter(g, ease, pr, ce, se) {
    const a = Math.min(1, (ease - 0.2) / 0.5);
    g.save(); g.globalAlpha = a;
    const cy = 0.95, rx = 0.95, ry = rx * se;
    const ty = -cy * ce;
    const stam = (front) => {
      g.lineCap = 'round';
      for (let i = 0; i < 30; i++) {
        const an = i / 30 * Math.PI * 2;
        const s = Math.sin(an);
        if ((s > 0) !== front) continue;
        const r0 = 0.85, r1 = 0.85 + 0.75 * ease;
        const y0 = 0.75, y1 = 0.75 + 0.55 * ease;
        const p0 = pr(P(Math.cos(an) * r0, y0, s * r0)), p1 = pr(P(Math.cos(an) * r1, y1, s * r1));
        g.strokeStyle = '#efc63a'; g.lineWidth = 0.1;
        g.beginPath(); g.moveTo(p0[0], p0[1]); g.lineTo(p1[0], p1[1]); g.stroke();
        g.fillStyle = '#f8e483';
        g.beginPath(); g.arc(p1[0], p1[1], 0.09, 0, Math.PI * 2); g.fill();
      }
    };
    stam(false);
    // 花托（穴は描かない：なめらかな黄緑の台）
    g.fillStyle = '#b5b541';
    g.beginPath();
    g.moveTo(-rx, ty); g.lineTo(-0.55, -0.35 * ce); g.quadraticCurveTo(0, -0.2, 0.55, -0.35 * ce); g.lineTo(rx, ty);
    g.closePath(); g.fill();
    const gr = g.createRadialGradient(-0.25, ty - 0.08, 0.1, 0, ty, rx);
    gr.addColorStop(0, '#f2ea8c'); gr.addColorStop(1, '#cfc54e');
    g.fillStyle = gr;
    g.beginPath(); g.ellipse(0, ty, rx, ry, 0, 0, Math.PI * 2); g.fill();
    stam(true);
    g.restore();
  }

  function buildFlowers(ppu, frames) {
    const list = [];
    for (let f = 0; f < frames; f++) {
      const t = f / (frames - 1);
      const sp = sprite(12, 11, ppu, 6, 8.6);
      lotusFlower(sp.g, t, rng(7));
      list.push(sp);
    }
    return list;
  }

  // ================= 蓮の葉（立ち葉：浅いお皿形） =================
  function standLeaf(seed, ppu) {
    const r = rng(seed);
    const R = 6, k = 0.34;
    const sp = sprite(2 * R + 1.6, R * 1.15, ppu, R + 0.8, R * 0.55);
    const g = sp.g;
    const ph = r() * 6, ph2 = r() * 6, tilt = (r() - 0.5) * 0.12;
    g.rotate(tilt);
    const pts = [];
    const N = 72;
    for (let i = 0; i <= N; i++) {
      const a = i / N * Math.PI * 2;
      const rad = R * (1 + 0.03 * Math.sin(7 * a + ph) + 0.018 * Math.sin(13 * a + ph2));
      const dy = 0.13 * R * Math.sin(4 * a + ph2) * k;
      pts.push([Math.cos(a) * rad, Math.sin(a) * rad * k + dy]);
    }
    // 手前の縁の裏側（垂れ下がり）
    g.fillStyle = '#93ad78';
    g.beginPath();
    for (let i = 0; i <= N / 2; i++) { const p = pts[i]; const a = i / N * Math.PI * 2; i === 0 ? g.moveTo(p[0], p[1]) : g.lineTo(p[0], p[1] + Math.sin(a) * 0.55); }
    for (let i = N / 2; i >= 0; i--) { const p = pts[i]; g.lineTo(p[0], p[1]); }
    g.closePath(); g.fill();
    // 表面
    const nx = 0, ny = R * k * 0.22;
    const gr = g.createRadialGradient(nx, ny, 0.2, nx, ny, R * 1.05);
    gr.addColorStop(0, '#a6c46a'); gr.addColorStop(0.35, '#7aa653'); gr.addColorStop(1, '#4d7f4a');
    g.fillStyle = gr;
    g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); g.fill();
    g.save(); g.clip();
    // 葉脈
    g.strokeStyle = 'rgba(200,222,140,0.55)'; g.lineWidth = 0.07;
    for (let i = 0; i < 21; i++) {
      const a = i / 21 * Math.PI * 2 + 0.1;
      const ex = Math.cos(a) * R, ey = Math.sin(a) * R * k;
      g.beginPath(); g.moveTo(nx, ny);
      g.quadraticCurveTo(nx + ex * 0.55 + Math.sin(a) * 0.3, ny + ey * 0.5, ex, ey); g.stroke();
    }
    // 白っぽい粉（蓮の葉のつや）
    g.fillStyle = 'rgba(220,240,240,0.10)';
    g.beginPath(); g.ellipse(-R * 0.25, -R * k * 0.35, R * 0.55, R * k * 0.4, -0.1, 0, Math.PI * 2); g.fill();
    // 奥の縁の影
    g.strokeStyle = 'rgba(30,60,40,0.25)'; g.lineWidth = 0.35;
    g.beginPath(); for (let i = N / 2; i <= N; i++) { const p = pts[i]; i === N / 2 ? g.moveTo(p[0], p[1]) : g.lineTo(p[0], p[1]); } g.stroke();
    g.restore();
    // 縁
    g.strokeStyle = 'rgba(60,95,55,0.7)'; g.lineWidth = 0.08;
    g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); g.stroke();
    // 水玉
    const nd = 1 + Math.floor(r() * 2);
    for (let i = 0; i < nd; i++) {
      const dx = (r() - 0.5) * R * 0.9, dy = ny + (r() - 0.3) * R * k * 0.6, dr = 0.28 + r() * 0.22;
      g.fillStyle = 'rgba(40,70,40,0.25)';
      g.beginPath(); g.ellipse(dx + 0.06, dy + dr * 0.35, dr * 1.05, dr * 0.45, 0, 0, Math.PI * 2); g.fill();
      const dg = g.createRadialGradient(dx - dr * 0.3, dy - dr * 0.35, dr * 0.05, dx, dy, dr);
      dg.addColorStop(0, '#ffffff'); dg.addColorStop(0.25, '#e5f2f2'); dg.addColorStop(0.8, '#a9c7bf'); dg.addColorStop(1, '#88aa9a');
      g.fillStyle = dg;
      g.beginPath(); g.ellipse(dx, dy, dr, dr * 0.85, 0, 0, Math.PI * 2); g.fill();
    }
    return sp;
  }

  // 浮き葉（真上から見た円。ゲーム側で縦につぶして描く）
  function floatLeaf(seed, ppu, notch) {
    const r = rng(seed);
    const R = 6;
    const sp = sprite(2 * R + 0.6, 2 * R + 0.6, ppu, R + 0.3, R + 0.3);
    const g = sp.g;
    const na = r() * Math.PI * 2, nw = 0.16;
    g.beginPath();
    if (notch) {
      g.moveTo(0, 0);
      g.arc(0, 0, R, na + nw, na + Math.PI * 2 - nw);
      g.closePath();
    } else {
      for (let i = 0; i <= 60; i++) {
        const a = i / 60 * Math.PI * 2;
        const rad = R * (1 + 0.025 * Math.sin(6 * a + na));
        i ? g.lineTo(Math.cos(a) * rad, Math.sin(a) * rad) : g.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      g.closePath();
    }
    const gr = g.createRadialGradient(-1, -1, 0.5, 0, 0, R);
    if (notch) { gr.addColorStop(0, '#6f9c45'); gr.addColorStop(0.8, '#4f8236'); gr.addColorStop(1, '#6d5a35'); }
    else { gr.addColorStop(0, '#8db35c'); gr.addColorStop(0.7, '#5f8f48'); gr.addColorStop(1, '#4c7a44'); }
    g.fillStyle = gr; g.fill();
    g.save(); g.clip();
    g.strokeStyle = notch ? 'rgba(170,200,110,0.35)' : 'rgba(200,225,150,0.45)'; g.lineWidth = 0.08;
    for (let i = 0; i < 18; i++) {
      const a = i / 18 * Math.PI * 2;
      g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * R, Math.sin(a) * R); g.stroke();
    }
    g.fillStyle = 'rgba(255,255,255,0.10)';
    g.beginPath(); g.ellipse(-R * 0.3, -R * 0.35, R * 0.5, R * 0.3, -0.4, 0, Math.PI * 2); g.fill();
    g.restore();
    g.strokeStyle = 'rgba(40,70,35,0.6)'; g.lineWidth = 0.12; g.stroke();
    return sp;
  }

  // ================= 泡・光 =================
  function bubble(ppu) {
    const sp = sprite(2.2, 2.2, ppu, 1.1, 1.6);
    const g = sp.g;
    g.save();
    g.beginPath(); g.rect(-1.1, -1.6, 2.2, 1.85); g.clip();
    const gr = g.createRadialGradient(0, -0.1, 0.1, 0, 0, 1);
    gr.addColorStop(0, 'rgba(255,255,255,0.04)');
    gr.addColorStop(0.7, 'rgba(235,245,255,0.14)');
    gr.addColorStop(0.92, 'rgba(255,255,255,0.6)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 1, 0, Math.PI * 2); g.fill();
    g.strokeStyle = 'rgba(255,215,235,0.35)'; g.lineWidth = 0.06;
    g.beginPath(); g.arc(0, 0, 0.9, Math.PI * 0.15, Math.PI * 0.75); g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.9)';
    g.beginPath(); g.ellipse(-0.38, -0.45, 0.22, 0.13, -0.6, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.5)';
    g.beginPath(); g.arc(0.35, -0.2, 0.07, 0, Math.PI * 2); g.fill();
    g.restore();
    g.strokeStyle = 'rgba(255,255,255,0.45)'; g.lineWidth = 0.06;
    g.beginPath(); g.ellipse(0, 0.2, 0.98, 0.22, 0, 0, Math.PI * 2); g.stroke();
    return sp;
  }
  function glow(ppu, color) {
    const sp = sprite(2, 2, ppu, 1, 1);
    const g = sp.g;
    const gr = g.createRadialGradient(0, 0, 0, 0, 0, 1);
    gr.addColorStop(0, color || 'rgba(255,255,240,1)');
    gr.addColorStop(0.25, (color || 'rgba(255,255,240,1)').replace(/[\d.]+\)$/, '0.45)'));
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(-1, -1, 2, 2);
    return sp;
  }

  return { rng, mix, lerp, sprite, soften, buildFlowers, standLeaf, floatLeaf, bubble, glow };
})();
