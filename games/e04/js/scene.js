'use strict';
// 公園の野外ステージ。動かない部分は夕方用・夜用を先に描いておき、毎フレームは貼るだけにする。
const Scene = (() => {
  const L = {};
  const doors = [], bulbs = [], fixtures = [];
  let skyD = null, skyN = null, fgD = null, fgN = null;
  const SKY = 0.5;
  const spr = {};
  const BULB_COLS = ['#fff1c2', '#ff6a55', '#ffc03a', '#6fe08a', '#66b2ff'];

  function layout(W, H, rs) {
    L.W = W; L.H = H; L.rs = rs;
    const u = L.u = Math.min(W / (W < H ? 1190 : 1320), H / 860);
    L.cx = W / 2;
    L.floorY = Math.round(H * 0.77);
    L.base = L.floorY - 34 * u;
    L.frontY = L.floorY + 30 * u;
    L.bottomY = L.floorY + 118 * u;
    L.halfBack = 590 * u; L.halfFront = 662 * u;
    L.shellW = 615 * u; L.shellH = 420 * u;
    L.innerW = 372 * u; L.innerH = 252 * u;
    L.shellTop = L.base - L.shellH - 18 * u;
    L.horizonY = L.base - 236 * u;

    doors.length = 0;
    for (const s of [-1, 1]) {
      doors.push({ side: s, x: L.cx + s * 170 * u, w: 100 * u, h: 186 * u, k: 0, openFrom: -1, openUntil: -1 });
    }
    // 電球のガーランド（アーチから垂れ下がる）
    bulbs.length = 0;
    const ax = [], N = 7, ta = Math.PI + 0.2, tb = TAU - 0.2;
    for (let i = 0; i < N; i++) {
      const th = lerp(ta, tb, i / (N - 1));
      ax.push([L.cx + Math.cos(th) * L.shellW * 0.95, L.base + Math.sin(th) * L.shellH * 0.95]);
    }
    L.garland = [];
    for (let i = 0; i < N - 1; i++) {
      const a = ax[i], b = ax[i + 1], sag = 38 * u;
      for (let k = 0; k <= 12; k++) {
        const s = k / 12;
        L.garland.push([lerp(a[0], b[0], s), lerp(a[1], b[1], s) + sag * 4 * s * (1 - s)]);
      }
      for (let k = 0; k < 5; k++) {
        const s = (k + 0.5) / 5;
        const x = lerp(a[0], b[0], s), y = lerp(a[1], b[1], s) + sag * 4 * s * (1 - s);
        bulbs.push({ x, y: y + 7 * u, col: BULB_COLS[bulbs.length % BULB_COLS.length], order: Math.abs(x - L.cx) / L.shellW });
      }
    }
    L.anchors = ax;
    fixtures.length = 0;
    for (const a of [-0.55, 0, 0.55]) {
      const th = Math.PI * 1.5 + a;
      fixtures.push({ x: L.cx + Math.cos(th) * L.innerW * 1.3, y: L.base + Math.sin(th) * L.innerH * 1.32, ph: a * 3 + 1 });
    }
  }

  function semi(g, cx, cy, w, h) {
    g.beginPath();
    g.ellipse(cx, cy, w, h, 0, Math.PI, TAU);
    g.closePath();
  }

  // ---------- 空 ----------
  function paintSky(g, night) {
    const { W, H, u } = L;
    const hy = L.horizonY + 40 * u;
    const gr = g.createLinearGradient(0, 0, 0, hy);
    if (!night) {
      gr.addColorStop(0, '#22306a'); gr.addColorStop(0.28, '#4b4a8f'); gr.addColorStop(0.52, '#9a6aa2');
      gr.addColorStop(0.72, '#e38a8c'); gr.addColorStop(0.88, '#ffb176'); gr.addColorStop(1, '#ffd496');
    } else {
      gr.addColorStop(0, '#03061a'); gr.addColorStop(0.42, '#0a1238'); gr.addColorStop(0.8, '#1b2254'); gr.addColorStop(1, '#2d2a5c');
    }
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    if (!night) {
      const sx = L.cx + 540 * u, sy = L.horizonY + 30 * u;
      const rg = g.createRadialGradient(sx, sy, 0, sx, sy, 560 * u);
      rg.addColorStop(0, 'rgba(255,240,200,0.95)'); rg.addColorStop(0.07, 'rgba(255,216,150,0.8)');
      rg.addColorStop(0.32, 'rgba(255,170,110,0.32)'); rg.addColorStop(1, 'rgba(255,150,120,0)');
      g.fillStyle = rg; g.fillRect(0, 0, W, H);
      g.fillStyle = '#fff5da'; g.beginPath(); g.arc(sx, sy, 30 * u, 0, TAU); g.fill();
    } else {
      const rg = g.createRadialGradient(L.cx, L.horizonY + 60 * u, 0, L.cx, L.horizonY + 60 * u, 900 * u);
      rg.addColorStop(0, 'rgba(130,85,120,0.35)'); rg.addColorStop(1, 'rgba(60,40,90,0)');
      g.fillStyle = rg; g.fillRect(0, 0, W, H);
    }
  }

  // ---------- 木 ----------
  function tree(g, x, yb, h, w, night, rng) {
    g.fillStyle = night ? '#120d0b' : '#3a2a22';
    g.beginPath();
    g.moveTo(x - w * 0.07, yb); g.lineTo(x - w * 0.035, yb - h * 0.55);
    g.lineTo(x + w * 0.035, yb - h * 0.55); g.lineTo(x + w * 0.07, yb); g.closePath(); g.fill();
    const cy = yb - h * 0.64;
    const bl = [];
    for (let i = 0; i < 12; i++) {
      const a = rng() * TAU, d = Math.sqrt(rng());
      bl.push([x + Math.cos(a) * w * 0.3 * d, cy + Math.sin(a) * h * 0.22 * d - h * 0.04, (0.2 + rng() * 0.14) * w]);
    }
    const gr = g.createRadialGradient(x + w * 0.28, cy - h * 0.26, w * 0.04, x, cy, w * 0.78);
    if (!night) { gr.addColorStop(0, '#a3a056'); gr.addColorStop(0.38, '#4f6c3d'); gr.addColorStop(1, '#1c3024'); }
    else { gr.addColorStop(0, '#26382b'); gr.addColorStop(0.5, '#122019'); gr.addColorStop(1, '#09110c'); }
    g.fillStyle = gr;
    g.beginPath();
    for (const b of bl) { g.moveTo(b[0] + b[2], b[1]); g.arc(b[0], b[1], b[2], 0, TAU); }
    g.fill();
    g.save(); g.clip();
    for (let i = 0; i < 170; i++) {
      const lx = x + (rng() - 0.5) * w * 1.1, ly = cy + (rng() - 0.5) * h * 0.7, r = (5 + rng() * 12) * L.u;
      const lit = rng() < 0.35 && lx > x - w * 0.1;
      g.fillStyle = lit ? (night ? 'rgba(120,140,110,0.07)' : 'rgba(255,230,150,0.09)') : 'rgba(0,10,0,0.12)';
      g.beginPath(); g.ellipse(lx, ly, r, r * 0.7, rng() * 3, 0, TAU); g.fill();
    }
    g.restore();
  }

  // ---------- 前景（ステージや公園）----------
  function paintFG(g, night) {
    const { W, H, u, cx, base } = L;
    const rng = makeRng(20241);
    // 夜空の星と月
    if (night) {
      const sr = makeRng(7);
      for (let i = 0; i < 170; i++) {
        const x = sr() * W, y = sr() * (L.horizonY - 30 * u), s = (0.5 + sr() * 1.2) * Math.max(0.8, u);
        g.globalAlpha = 0.3 + sr() * 0.6;
        g.fillStyle = sr() < 0.15 ? '#ffe7c4' : '#ffffff';
        g.beginPath(); g.arc(x, y, s * 0.7, 0, TAU); g.fill();
      }
      g.globalAlpha = 1;
      const mx = W * 0.13, my = H * 0.13, mr = 32 * u;
      let rg = g.createRadialGradient(mx, my, mr * 0.8, mx, my, mr * 4.5);
      rg.addColorStop(0, 'rgba(210,220,255,0.28)'); rg.addColorStop(1, 'rgba(210,220,255,0)');
      g.fillStyle = rg; g.fillRect(mx - mr * 5, my - mr * 5, mr * 10, mr * 10);
      rg = g.createRadialGradient(mx - mr * 0.3, my - mr * 0.3, 0, mx, my, mr);
      rg.addColorStop(0, '#fffef4'); rg.addColorStop(1, '#d8d4c2');
      g.fillStyle = rg; g.beginPath(); g.arc(mx, my, mr, 0, TAU); g.fill();
      g.fillStyle = 'rgba(150,145,130,0.25)';
      for (const c of [[-0.3, -0.1, 0.22], [0.25, 0.25, 0.16], [0.1, -0.4, 0.12], [-0.2, 0.4, 0.1]]) {
        g.beginPath(); g.arc(mx + c[0] * mr, my + c[1] * mr, c[2] * mr, 0, TAU); g.fill();
      }
    }
    // 遠くのビル
    {
      let x = -10 * u; const by = L.horizonY + 34 * u; const br = makeRng(11);
      while (x < W + 10) {
        const w = (34 + br() * 70) * u, h = (40 + br() * 150) * u;
        g.fillStyle = night ? '#141834' : '#7a6b9b';
        g.fillRect(x, by - h, w - 3 * u, h + 60 * u);
        if (night) {
          g.fillStyle = 'rgba(255,214,140,0.8)';
          for (let yy = by - h + 8 * u; yy < by; yy += 12 * u) {
            for (let xx = x + 6 * u; xx < x + w - 10 * u; xx += 10 * u) if (br() < 0.3) g.fillRect(xx, yy, 4 * u, 5 * u);
          }
        } else {
          g.fillStyle = 'rgba(255,190,150,0.22)'; g.fillRect(x + w - 10 * u, by - h, 7 * u, h);
        }
        x += w + br() * 14 * u;
      }
      const hz = g.createLinearGradient(0, L.horizonY - 160 * u, 0, by);
      hz.addColorStop(0, night ? 'rgba(40,40,90,0)' : 'rgba(255,180,150,0)');
      hz.addColorStop(1, night ? 'rgba(40,40,90,0.35)' : 'rgba(255,180,150,0.45)');
      g.fillStyle = hz; g.fillRect(0, L.horizonY - 160 * u, W, by - L.horizonY + 160 * u);
    }
    // 奥の木々
    {
      const tr = makeRng(5);
      const gr = g.createLinearGradient(0, L.horizonY - 130 * u, 0, base);
      if (!night) { gr.addColorStop(0, '#635a78'); gr.addColorStop(0.5, '#3c3b58'); gr.addColorStop(1, '#2a2b40'); }
      else { gr.addColorStop(0, '#121733'); gr.addColorStop(1, '#090c1c'); }
      g.fillStyle = gr;
      g.beginPath();
      for (let x = -40 * u; x < W + 60 * u; x += (46 + tr() * 40) * u) {
        const r = (42 + tr() * 46) * u, y = L.horizonY + 40 * u - tr() * 70 * u;
        g.moveTo(x + r, y); g.arc(x, y, r, 0, TAU);
      }
      g.rect(0, L.horizonY + 30 * u, W, base - L.horizonY);
      g.fill();
    }
    // 地面（芝生）
    {
      const gy = L.horizonY + 60 * u;
      const gr = g.createLinearGradient(0, gy, 0, H);
      if (!night) { gr.addColorStop(0, '#6c7448'); gr.addColorStop(0.4, '#4d6a35'); gr.addColorStop(1, '#2f4a24'); }
      else { gr.addColorStop(0, '#0e1712'); gr.addColorStop(1, '#09110c'); }
      g.fillStyle = gr; g.fillRect(0, gy, W, H - gy);
      for (let i = 0; i < 900; i++) {
        const x = rng() * W, y = lerp(L.bottomY, H, rng());
        const l = (3 + rng() * 6) * u;
        g.strokeStyle = rng() < 0.5 ? (night ? 'rgba(60,90,60,0.25)' : 'rgba(150,170,90,0.35)') : 'rgba(10,30,10,0.3)';
        g.lineWidth = 1.2 * u;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rng() - 0.5) * 3 * u, y - l); g.stroke();
      }
    }
    // 両わきの木
    {
      const tr = makeRng(99);
      const xs = [cx - 760 * u, cx - 905 * u, cx + 770 * u, cx + 930 * u, cx - 1080 * u, cx + 1090 * u];
      for (let i = 0; i < xs.length; i++) {
        tree(g, xs[i], base + 40 * u + tr() * 20 * u, (470 + tr() * 140) * u, (330 + tr() * 90) * u, night, tr);
      }
    }
    paintShell(g, night);
    paintDoors(g, night);
    paintStage(g, night);
    // ガーランドの電線
    g.strokeStyle = night ? '#1a1412' : '#3a2c26'; g.lineWidth = 1.6 * u;
    g.beginPath();
    for (let i = 0; i < L.garland.length; i++) { const p = L.garland[i]; if (i % 13 === 0) g.moveTo(p[0], p[1]); else g.lineTo(p[0], p[1]); }
    g.stroke();
    for (const a of L.anchors) { g.fillStyle = night ? '#2a2220' : '#4a3a32'; g.beginPath(); g.arc(a[0], a[1], 3 * u, 0, TAU); g.fill(); }
    // スポットライトの器具
    for (const f of fixtures) {
      g.save(); g.translate(f.x, f.y);
      g.fillStyle = '#26262b'; g.fillRect(-3 * u, -22 * u, 6 * u, 18 * u);
      g.rotate(Math.atan2(L.floorY - f.y, cx - f.x) - Math.PI / 2);
      g.fillStyle = '#2f3036'; g.fillRect(-11 * u, -6 * u, 22 * u, 30 * u);
      g.fillStyle = '#4a4c55'; g.fillRect(-11 * u, -6 * u, 4 * u, 30 * u);
      g.fillStyle = night ? '#fff6dc' : '#6e7078';
      g.beginPath(); g.ellipse(0, 25 * u, 10 * u, 4 * u, 0, 0, TAU); g.fill();
      g.restore();
    }
    paintLamps(g, night);
    paintBenches(g, night);
  }

  function paintShell(g, night) {
    const { cx, u, base } = L;
    // 外側の縁
    semi(g, cx, base, L.shellW + 22 * u, L.shellH + 18 * u);
    g.fillStyle = night ? '#29232f' : '#bfa29c'; g.fill();
    // 段になったアーチ
    const N = 5;
    for (let i = 0; i < N; i++) {
      const k0 = i / N, k1 = (i + 1) / N;
      const w = lerp(L.shellW, L.innerW, k0), h = lerp(L.shellH, L.innerH, k0);
      const wi = lerp(L.shellW, L.innerW, k1);
      g.save();
      g.translate(cx, base); g.scale(1, h / w);
      g.beginPath(); g.arc(0, 0, w, Math.PI, TAU); g.closePath();
      const rg = g.createRadialGradient(0, 0, wi * 0.98, 0, 0, w);
      if (!night) {
        const c0 = mixHex('#f2dccb', '#a88d97', k0), c1 = mixHex('#c9adaa', '#7f6b7b', k0);
        rg.addColorStop(0, c1); rg.addColorStop(1, c0);
      } else {
        const c0 = mixHex('#8a6460', '#f2cfa2', k0), c1 = mixHex('#5c4048', '#c99772', k0);
        rg.addColorStop(0, c1); rg.addColorStop(1, c0);
      }
      g.fillStyle = rg; g.fill();
      g.lineWidth = 2.5 * u / (h / w) * 0.5;
      g.strokeStyle = night ? 'rgba(255,230,190,0.25)' : 'rgba(255,245,235,0.4)';
      g.beginPath(); g.arc(0, 0, w - 1.5 * u, Math.PI, TAU); g.stroke();
      g.restore();
    }
    // 奥の壁
    semi(g, cx, base, L.innerW, L.innerH);
    const bw = g.createLinearGradient(0, base - L.innerH, 0, base);
    if (!night) { bw.addColorStop(0, '#6f5f70'); bw.addColorStop(1, '#8e7b86'); }
    else { bw.addColorStop(0, '#b98a6c'); bw.addColorStop(1, '#f4d2a6'); }
    g.fillStyle = bw; g.fill();
    // 夕日の当たり方（右から暖かい光）
    g.save();
    semi(g, cx, base, L.shellW + 22 * u, L.shellH + 18 * u); g.clip();
    const lg = g.createLinearGradient(cx - L.shellW, 0, cx + L.shellW, 0);
    if (!night) { lg.addColorStop(0, 'rgba(50,40,110,0.22)'); lg.addColorStop(0.5, 'rgba(0,0,0,0)'); lg.addColorStop(1, 'rgba(255,170,100,0.2)'); }
    else {
      lg.addColorStop(0, 'rgba(0,0,0,0.12)'); lg.addColorStop(0.5, 'rgba(255,220,170,0.1)'); lg.addColorStop(1, 'rgba(0,0,0,0.12)');
    }
    g.fillStyle = lg; g.fillRect(cx - L.shellW - 30 * u, base - L.shellH - 30 * u, (L.shellW + 30 * u) * 2, L.shellH + 30 * u);
    if (night) {
      const rg = g.createRadialGradient(cx, base, 0, cx, base, L.shellW);
      rg.addColorStop(0, 'rgba(255,230,180,0.35)'); rg.addColorStop(1, 'rgba(255,200,150,0)');
      g.fillStyle = rg; g.fillRect(cx - L.shellW, base - L.shellH, L.shellW * 2, L.shellH);
    }
    g.restore();
    // 縁の光
    g.save();
    g.beginPath(); g.ellipse(cx, base, L.shellW + 21 * u, L.shellH + 17 * u, 0, Math.PI, TAU);
    const rl = g.createLinearGradient(cx - L.shellW, 0, cx + L.shellW, 0);
    if (!night) { rl.addColorStop(0, 'rgba(255,220,200,0.1)'); rl.addColorStop(1, 'rgba(255,214,160,0.95)'); }
    else { rl.addColorStop(0, 'rgba(120,110,150,0.25)'); rl.addColorStop(1, 'rgba(120,110,150,0.25)'); }
    g.strokeStyle = rl; g.lineWidth = 4 * u; g.stroke();
    g.restore();
  }

  function paintDoors(g, night) {
    const { u, base } = L;
    for (const d of doors) {
      const x0 = d.x - d.w / 2, y0 = base - d.h;
      g.fillStyle = night ? '#6d4a3a' : '#4d3d40';
      g.fillRect(x0 - 7 * u, y0 - 7 * u, d.w + 14 * u, d.h + 7 * u);
      const dg = g.createLinearGradient(x0, 0, x0 + d.w, 0);
      if (!night) { dg.addColorStop(0, '#6a5050'); dg.addColorStop(1, '#7e6058'); }
      else { dg.addColorStop(0, '#b07a55'); dg.addColorStop(1, '#c98e62'); }
      g.fillStyle = dg; g.fillRect(x0, y0, d.w, d.h);
      g.strokeStyle = night ? 'rgba(80,40,20,0.5)' : 'rgba(30,20,25,0.45)'; g.lineWidth = 2 * u;
      g.strokeRect(x0 + 12 * u, y0 + 14 * u, d.w - 24 * u, d.h * 0.38);
      g.strokeRect(x0 + 12 * u, y0 + d.h * 0.52, d.w - 24 * u, d.h * 0.4);
      g.fillStyle = night ? '#ffe2a0' : '#c8b08a';
      g.beginPath(); g.arc(d.x - d.side * d.w * 0.34, base - d.h * 0.48, 4.5 * u, 0, TAU); g.fill();
    }
  }

  function paintStage(g, night) {
    const { cx, u, base, W } = L;
    const yb = base, yf = L.frontY;
    // 床
    g.beginPath();
    g.moveTo(cx - L.halfBack, yb); g.lineTo(cx + L.halfBack, yb);
    g.lineTo(cx + L.halfFront, yf); g.lineTo(cx - L.halfFront, yf); g.closePath();
    const fg = g.createLinearGradient(0, yb, 0, yf);
    if (!night) { fg.addColorStop(0, '#6e4c34'); fg.addColorStop(1, '#b17b4c'); }
    else { fg.addColorStop(0, '#9a6a45'); fg.addColorStop(1, '#d99b62'); }
    g.fillStyle = fg; g.fill();
    g.save(); g.clip();
    const br = makeRng(31);
    const NB = 9;
    for (let i = 0; i < NB; i++) {
      const y0 = lerp(yb, yf, Math.pow(i / NB, 1.12)), y1 = lerp(yb, yf, Math.pow((i + 1) / NB, 1.12));
      g.fillStyle = i % 2 ? 'rgba(255,220,170,0.05)' : 'rgba(40,20,0,0.06)';
      g.fillRect(cx - L.halfFront, y0, L.halfFront * 2, y1 - y0);
      g.strokeStyle = 'rgba(45,22,8,0.4)'; g.lineWidth = 1.1 * u;
      g.beginPath(); g.moveTo(cx - L.halfFront, y0); g.lineTo(cx + L.halfFront, y0); g.stroke();
      let x = cx - L.halfFront + br() * 160 * u;
      while (x < cx + L.halfFront) {
        g.beginPath(); g.moveTo(x, y0); g.lineTo(x + (x - cx) * 0.02, y1); g.stroke();
        x += (170 + br() * 160) * u;
      }
      g.strokeStyle = 'rgba(70,35,10,0.12)';
      for (let k = 0; k < 6; k++) {
        const yy = lerp(y0, y1, br()), xs = cx + (br() - 0.5) * L.halfFront * 2;
        g.beginPath(); g.moveTo(xs, yy); g.lineTo(xs + (60 + br() * 140) * u, yy + (br() - 0.5) * 1.5 * u); g.stroke();
      }
    }
    if (night) {
      g.save(); g.translate(cx, L.floorY); g.scale(1, 0.16);
      const pg = g.createRadialGradient(0, 0, 0, 0, 0, 640 * u);
      pg.addColorStop(0, 'rgba(255,230,180,0.45)'); pg.addColorStop(1, 'rgba(255,200,140,0)');
      g.fillStyle = pg; g.fillRect(-700 * u, -700 * u, 1400 * u, 1400 * u);
      g.restore();
    } else {
      const sg = g.createLinearGradient(cx - L.halfFront, 0, cx + L.halfFront, 0);
      sg.addColorStop(0, 'rgba(40,30,80,0.2)'); sg.addColorStop(1, 'rgba(255,170,100,0.14)');
      g.fillStyle = sg; g.fillRect(cx - L.halfFront, yb, L.halfFront * 2, yf - yb);
    }
    g.restore();
    // 前のふち
    g.fillStyle = night ? '#f0b277' : '#c99062';
    g.fillRect(cx - L.halfFront, yf - 2 * u, L.halfFront * 2, 4 * u);
    // ステージの正面
    const ff = g.createLinearGradient(0, yf, 0, L.bottomY);
    if (!night) { ff.addColorStop(0, '#5a3d2e'); ff.addColorStop(1, '#3a281f'); }
    else { ff.addColorStop(0, '#3a2419'); ff.addColorStop(1, '#22150f'); }
    g.fillStyle = ff; g.fillRect(cx - L.halfFront, yf + 2 * u, L.halfFront * 2, L.bottomY - yf - 2 * u);
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(cx - L.halfFront, yf + 2 * u, L.halfFront * 2, 5 * u);
    g.strokeStyle = 'rgba(0,0,0,0.28)'; g.lineWidth = 1.5 * u;
    for (let x = cx - L.halfFront + 90 * u; x < cx + L.halfFront; x += 90 * u) {
      g.beginPath(); g.moveTo(x, yf + 7 * u); g.lineTo(x, L.bottomY); g.stroke();
    }
    // 足もとの影
    const sh = g.createLinearGradient(0, L.bottomY, 0, L.bottomY + 26 * u);
    sh.addColorStop(0, 'rgba(0,0,0,0.4)'); sh.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = sh; g.fillRect(cx - L.halfFront - 20 * u, L.bottomY, (L.halfFront + 20 * u) * 2, 26 * u);
    // フットライト
    for (let x = cx - L.halfFront + 70 * u; x < cx + L.halfFront - 40 * u; x += 130 * u) {
      g.fillStyle = '#1d1917';
      g.fillRect(x - 15 * u, yf - 9 * u, 30 * u, 9 * u);
      if (night) {
        const lg = g.createRadialGradient(x, yf - 6 * u, 0, x, yf - 6 * u, 60 * u);
        lg.addColorStop(0, 'rgba(255,240,200,0.55)'); lg.addColorStop(1, 'rgba(255,220,160,0)');
        g.fillStyle = lg; g.fillRect(x - 60 * u, yf - 66 * u, 120 * u, 76 * u);
        g.fillStyle = '#fff6da'; g.fillRect(x - 11 * u, yf - 9 * u, 22 * u, 3 * u);
      } else {
        g.fillStyle = '#5e5a55'; g.fillRect(x - 11 * u, yf - 9 * u, 22 * u, 3 * u);
      }
    }
    void W;
  }

  function paintLamps(g, night) {
    const { cx, u, W } = L;
    for (const s of [-1, 1]) {
      const x = cx + s * 640 * u;
      if (x < -30 * u || x > W + 30 * u) continue;
      const yb = L.bottomY + 56 * u, top = yb - 330 * u;
      if (night) {
        g.save(); g.translate(x, yb); g.scale(1, 0.25);
        const pg = g.createRadialGradient(0, 0, 0, 0, 0, 160 * u);
        pg.addColorStop(0, 'rgba(255,214,150,0.4)'); pg.addColorStop(1, 'rgba(255,214,150,0)');
        g.fillStyle = pg; g.fillRect(-170 * u, -170 * u, 340 * u, 340 * u);
        g.restore();
      }
      g.fillStyle = '#25282e';
      g.fillRect(x - 13 * u, yb - 30 * u, 26 * u, 30 * u);
      g.fillRect(x - 5 * u, top + 40 * u, 10 * u, yb - top - 40 * u);
      g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(x - 3 * u, top + 40 * u, 2 * u, yb - top - 70 * u);
      g.fillStyle = '#25282e';
      g.beginPath();
      g.moveTo(x - 22 * u, top + 8 * u); g.lineTo(x + 22 * u, top + 8 * u); g.lineTo(x + 14 * u, top - 4 * u); g.lineTo(x - 14 * u, top - 4 * u);
      g.closePath(); g.fill();
      g.beginPath(); g.arc(x, top - 6 * u, 5 * u, 0, TAU); g.fill();
      g.fillStyle = night ? '#fff3c8' : '#9a948c';
      g.beginPath();
      g.moveTo(x - 18 * u, top + 8 * u); g.lineTo(x + 18 * u, top + 8 * u); g.lineTo(x + 11 * u, top + 42 * u); g.lineTo(x - 11 * u, top + 42 * u);
      g.closePath(); g.fill();
      g.fillStyle = '#25282e'; g.fillRect(x - 13 * u, top + 40 * u, 26 * u, 5 * u);
      if (night) {
        const gl = g.createRadialGradient(x, top + 24 * u, 0, x, top + 24 * u, 170 * u);
        gl.addColorStop(0, 'rgba(255,225,160,0.55)'); gl.addColorStop(0.3, 'rgba(255,200,130,0.18)'); gl.addColorStop(1, 'rgba(255,200,130,0)');
        g.fillStyle = gl; g.fillRect(x - 170 * u, top - 150 * u, 340 * u, 340 * u);
      }
    }
  }

  function paintBenches(g, night) {
    const { cx, u, H } = L;
    const top = Math.max(L.bottomY + 62 * u, H - 92 * u);
    if (top > H - 6) return;
    const segs = [[-640, -200], [-150, 150], [200, 640]];
    for (const sgm of segs) {
      const x0 = cx + sgm[0] * u, x1 = cx + sgm[1] * u;
      for (let i = 0; i < 3; i++) {
        const y = top + i * 20 * u;
        const bg = g.createLinearGradient(0, y, 0, y + 13 * u);
        if (!night) { bg.addColorStop(0, '#8a6444'); bg.addColorStop(1, '#4e3523'); }
        else { bg.addColorStop(0, '#5b3c26'); bg.addColorStop(1, '#1d130c'); }
        g.fillStyle = bg; g.fillRect(x0, y, x1 - x0, 13 * u);
        g.fillStyle = night ? 'rgba(255,200,140,0.5)' : 'rgba(255,210,160,0.35)';
        g.fillRect(x0, y, x1 - x0, 1.6 * u);
      }
      g.fillStyle = night ? '#120c08' : '#2c2018';
      for (const px of [x0 + 18 * u, x1 - 26 * u]) g.fillRect(px, top - 4 * u, 8 * u, H - top + 4 * u);
    }
  }

  // ---------- 小さな絵（毎フレーム使う）----------
  function makeSprites() {
    let c = mkCanvas(64, 64), g = c.getContext('2d');
    let gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,0.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64); spr.glow = c;
    for (const col of BULB_COLS) {
      c = mkCanvas(64, 64); g = c.getContext('2d');
      gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, rgba(col, 0.95)); gr.addColorStop(0.2, rgba(col, 0.5)); gr.addColorStop(1, rgba(col, 0));
      g.fillStyle = gr; g.fillRect(0, 0, 64, 64); spr['b' + col] = c;
    }
    c = mkCanvas(128, 32); g = c.getContext('2d');
    g.save(); g.scale(1, 0.25);
    gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(25,12,8,0.55)'); gr.addColorStop(0.6, 'rgba(25,12,8,0.3)'); gr.addColorStop(1, 'rgba(25,12,8,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128); g.restore(); spr.shadow = c;
    c = mkCanvas(256, 64); g = c.getContext('2d');
    g.save(); g.scale(1, 0.25);
    gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    gr.addColorStop(0, 'rgba(255,225,170,0.7)'); gr.addColorStop(0.5, 'rgba(255,200,140,0.25)'); gr.addColorStop(1, 'rgba(255,200,140,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 256, 256); g.restore(); spr.pool = c;
  }

  function render() {
    for (const c of [skyD, skyN, fgD, fgN]) freeCanvas(c);
    const { W, H, rs } = L;
    const mk = (s) => { const c = mkCanvas(W * s, H * s); const g = c.getContext('2d'); g.setTransform(c.width / W, 0, 0, c.height / H, 0, 0); return [c, g]; };
    let r = mk(SKY); skyD = r[0]; paintSky(r[1], false);
    r = mk(SKY); skyN = r[0]; paintSky(r[1], true);
    r = mk(rs); fgD = r[0]; paintFG(r[1], false);
    r = mk(rs); fgN = r[0]; paintFG(r[1], true);
    if (!spr.glow) makeSprites();
  }

  function drawLayer(g, a, b, night) {
    const { W, H } = L;
    if (night < 1) g.drawImage(a, 0, 0, W, H);
    if (night > 0) { g.globalAlpha = night; g.drawImage(b, 0, 0, W, H); g.globalAlpha = 1; }
  }
  function drawSky(g, night) { drawLayer(g, skyD, skyN, night); }
  function drawFG(g, night) { drawLayer(g, fgD, fgN, night); }

  function update(t, dt) {
    for (const d of doors) {
      const tg = (t >= d.openFrom && t < d.openUntil) ? 1 : 0;
      d.k += (tg - d.k) * (1 - Math.exp(-dt * 9));
    }
  }
  function doorFor(side) { return doors[side < 0 ? 0 : 1]; }
  function doorRect(d) { return [d.x - d.w / 2, L.base - d.h, d.w, d.h]; }

  function drawDoors(g, night) {
    const { u, base } = L;
    for (const d of doors) {
      if (d.k < 0.01) continue;
      const x0 = d.x - d.w / 2, y0 = base - d.h;
      const ig = g.createLinearGradient(0, y0, 0, base);
      ig.addColorStop(0, '#120c0a'); ig.addColorStop(1, '#2c1d17');
      g.fillStyle = ig; g.fillRect(x0, y0, d.w, d.h);
      const pw = d.w * (1 - 0.82 * d.k);
      const hx = d.side < 0 ? x0 : x0 + d.w;
      const fx = hx - d.side * pw;
      g.fillStyle = night > 0.5 ? '#9a6a4a' : '#5a4444';
      g.beginPath();
      g.moveTo(hx, y0); g.lineTo(fx, y0 - 6 * u * d.k); g.lineTo(fx, base + 4 * u * d.k); g.lineTo(hx, base);
      g.closePath(); g.fill();
    }
  }

  // 夜：動くスポットライト
  function drawBeams(g, t, night) {
    if (night <= 0) return;
    const { u } = L;
    g.globalCompositeOperation = 'lighter';
    const cols = [[255, 236, 200], [255, 170, 210], [150, 220, 255]];
    for (let i = 0; i < fixtures.length; i++) {
      const f = fixtures[i], c = cols[i];
      const tx = L.cx + Math.sin(t * 0.45 + f.ph) * 360 * u, ty = L.floorY - 6 * u;
      const sx = f.x, sy = f.y + 22 * u;
      const lg = g.createLinearGradient(sx, sy, tx, ty);
      lg.addColorStop(0, 'rgba(' + c + ',' + (0.24 * night) + ')');
      lg.addColorStop(1, 'rgba(' + c + ',' + (0.04 * night) + ')');
      g.fillStyle = lg;
      g.beginPath();
      g.moveTo(sx - 8 * u, sy); g.lineTo(sx + 8 * u, sy);
      g.lineTo(tx + 120 * u, ty); g.lineTo(tx - 120 * u, ty); g.closePath(); g.fill();
      g.globalAlpha = 0.55 * night;
      g.drawImage(spr.pool, tx - 150 * u, ty - 28 * u, 300 * u, 56 * u);
      g.globalAlpha = 1;
    }
    g.globalCompositeOperation = 'source-over';
  }

  function drawBulbs(g, t, night, nightT) {
    const { u } = L;
    const on = nightT > 0;
    for (let i = 0; i < bulbs.length; i++) {
      const b = bulbs[i];
      const lit = on && t > nightT + 0.02 + b.order * 0.55;
      g.fillStyle = '#2b2320';
      g.fillRect(b.x - 2.5 * u, b.y - 10 * u, 5 * u, 5 * u);
      if (!lit) {
        g.fillStyle = 'rgba(235,230,220,0.55)';
        g.beginPath(); g.ellipse(b.x, b.y, 5 * u, 6.5 * u, 0, 0, TAU); g.fill();
      } else {
        const w = 0.82 + 0.18 * Math.sin(t * 3 - i * 0.6);
        g.fillStyle = b.col;
        g.beginPath(); g.ellipse(b.x, b.y, 5.5 * u, 7 * u, 0, 0, TAU); g.fill();
        g.globalCompositeOperation = 'lighter';
        g.globalAlpha = 0.75 * w;
        const s = 46 * u;
        g.drawImage(spr['b' + b.col], b.x - s / 2, b.y - s / 2, s, s);
        g.globalAlpha = 1;
        g.globalCompositeOperation = 'source-over';
      }
    }
  }

  return { L, layout, render, update, drawSky, drawFG, drawDoors, drawBeams, drawBulbs, doorFor, doorRect, spr, BULB_COLS };
})();
