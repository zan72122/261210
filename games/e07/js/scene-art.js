'use strict';
// 大きな絵：オオオニバスの葉のボート、空と水、向こう岸の木々、もや、ガマ
(() => {
  const { rng, sprite, soften, lerp } = ART;

  // ================= オオオニバスの葉（ボート） =================
  ART.BOAT = { R: 24, RY: 24 * 0.28, RIM: 2.6 };
  ART.boat = function (ppu) {
    const R = ART.BOAT.R, ry = ART.BOAT.RY, rimH = ART.BOAT.RIM;
    const W = 2 * R + 2, H = ry * 2 + rimH + 3, ax = R + 1, ay = rimH + ry + 1.5;
    const back = sprite(W, H, ppu, ax, ay);
    const front = sprite(W, H, ppu, ax, ay);
    let g = back.g;
    // 奥の内壁
    g.beginPath();
    g.ellipse(0, 0, R, ry, 0, Math.PI, Math.PI * 2);
    g.lineTo(R, -rimH);
    g.ellipse(0, -rimH, R, ry, 0, Math.PI * 2, Math.PI, true);
    g.closePath();
    let gr = g.createLinearGradient(0, -ry - rimH, 0, 0);
    gr.addColorStop(0, '#93b95c'); gr.addColorStop(1, '#4b7a31');
    g.fillStyle = gr; g.fill();
    g.strokeStyle = 'rgba(40,70,25,0.22)'; g.lineWidth = 0.12;
    for (let i = 1; i < 40; i++) {
      const a = Math.PI + i / 40 * Math.PI;
      const x = R * Math.cos(a), y = ry * Math.sin(a);
      g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - rimH); g.stroke();
    }
    // 床（葉の表）
    gr = g.createRadialGradient(-3, -1.2, 1, 0, 0, R);
    gr.addColorStop(0, '#8fbd5c'); gr.addColorStop(0.7, '#6d9d44'); gr.addColorStop(1, '#55863a');
    g.fillStyle = gr;
    g.beginPath(); g.ellipse(0, 0, R, ry, 0, 0, Math.PI * 2); g.fill();
    g.save(); g.clip();
    g.strokeStyle = 'rgba(45,85,28,0.30)'; g.lineWidth = 0.14;
    for (let i = 0; i < 32; i++) {
      const a = i / 32 * Math.PI * 2;
      g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * R, Math.sin(a) * ry); g.stroke();
    }
    [0.22, 0.4, 0.58, 0.75, 0.9].forEach((s) => {
      g.beginPath(); g.ellipse(0, 0, R * s, ry * s, 0, 0, Math.PI * 2); g.stroke();
    });
    g.fillStyle = 'rgba(255,255,240,0.08)';
    g.beginPath(); g.ellipse(-5, -1.8, R * 0.5, ry * 0.4, 0, 0, Math.PI * 2); g.fill();
    g.strokeStyle = 'rgba(20,45,12,0.28)'; g.lineWidth = 1.1;
    g.beginPath(); g.ellipse(0, 0, R, ry, 0, Math.PI, Math.PI * 2); g.stroke();
    g.restore();
    // 奥のふち（赤い縁）
    g.strokeStyle = '#a9505f'; g.lineWidth = 0.4;
    g.beginPath(); g.ellipse(0, -rimH, R, ry, 0, Math.PI, Math.PI * 2); g.stroke();
    g.strokeStyle = 'rgba(160,200,100,0.7)'; g.lineWidth = 0.15;
    g.beginPath(); g.ellipse(0, -rimH + 0.25, R - 0.2, ry - 0.1, 0, Math.PI * 1.03, Math.PI * 1.97); g.stroke();

    // ---- 手前の外側（赤紫のふち）
    g = front.g;
    g.beginPath();
    g.ellipse(0, 0, R, ry, 0, 0, Math.PI);
    g.lineTo(-R, -rimH);
    g.ellipse(0, -rimH, R, ry, 0, Math.PI, 0, true);
    g.closePath();
    gr = g.createLinearGradient(0, -rimH, 0, ry);
    gr.addColorStop(0, '#b85c6e'); gr.addColorStop(0.5, '#8d3a4f'); gr.addColorStop(1, '#5c2233');
    g.fillStyle = gr; g.fill();
    g.save(); g.clip();
    g.strokeStyle = 'rgba(65,18,32,0.35)'; g.lineWidth = 0.14;
    for (let i = 1; i < 44; i++) {
      const a = i / 44 * Math.PI;
      const x = R * Math.cos(a), y = ry * Math.sin(a);
      g.beginPath(); g.moveTo(x, y - rimH); g.lineTo(x, y); g.stroke();
    }
    gr = g.createLinearGradient(-R, 0, R, 0);
    gr.addColorStop(0, 'rgba(30,8,16,0.45)'); gr.addColorStop(0.3, 'rgba(30,8,16,0)');
    gr.addColorStop(0.7, 'rgba(30,8,16,0)'); gr.addColorStop(1, 'rgba(30,8,16,0.45)');
    g.fillStyle = gr; g.fillRect(-R, -rimH - ry, 2 * R, 2 * ry + rimH + 1);
    g.restore();
    g.strokeStyle = '#7fae4a'; g.lineWidth = 0.28;
    g.beginPath(); g.ellipse(0, -rimH - 0.12, R - 0.05, ry, 0, 0.02, Math.PI - 0.02); g.stroke();
    g.strokeStyle = '#d98597'; g.lineWidth = 0.22;
    g.beginPath(); g.ellipse(0, -rimH + 0.12, R, ry, 0, 0.02, Math.PI - 0.02); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.28)'; g.lineWidth = 0.25;
    g.beginPath(); g.ellipse(0, -0.05, R, ry, 0, 0.1, Math.PI - 0.1); g.stroke();
    return { back, front };
  };

  // ================= 空と水（明け方／朝） =================
  ART.PAL = {
    dawn: {
      sky: ['#56618a', '#8c86ad', '#d9b3b6', '#f3c9a9'],
      cloud: 'rgba(240,190,200,0.35)', cloudDark: 'rgba(90,90,130,0.25)',
      water: ['#b6a9bd', '#7d8399', '#3d5058', '#26393d'],
      far: '#5a6478', mid: '#3a4a52', dark: '#2c3a3f', light: 'rgba(225,170,185,0.22)', bank: '#3f4c45',
      tint: '#8a8fa6'
    },
    morning: {
      sky: ['#3f8fd6', '#86c3ec', '#cfe8f2', '#fbf1d6'],
      cloud: 'rgba(255,255,255,0.75)', cloudDark: 'rgba(200,215,235,0.4)',
      water: ['#cfe6ea', '#86b8bd', '#3f7a6e', '#2a5a4d'],
      far: '#7ea37a', mid: '#4f8a3f', dark: '#33642f', light: 'rgba(200,230,130,0.5)', bank: '#5f8f3f',
      tint: '#a8d0cf'
    }
  };

  ART.background = function (vw, vh, hy, ppu, pal, seed) {
    const r = rng(seed);
    const sp = sprite(vw, vh, ppu, 0, 0);
    const g = sp.g;
    let gr = g.createLinearGradient(0, 0, 0, hy);
    gr.addColorStop(0, pal.sky[0]); gr.addColorStop(0.45, pal.sky[1]);
    gr.addColorStop(0.85, pal.sky[2]); gr.addColorStop(1, pal.sky[3]);
    g.fillStyle = gr; g.fillRect(0, 0, vw, hy + 0.5);
    // 雲（ぼかして描く）
    const cl = sprite(vw, hy, Math.max(0.6, ppu * 0.25), 0, 0);
    for (let i = 0; i < 9; i++) {
      const cx = r() * vw, cy = hy * (0.12 + r() * 0.55), w = 12 + r() * 26;
      for (let k = 0; k < 6; k++) {
        cl.g.fillStyle = k < 2 ? pal.cloudDark : pal.cloud;
        cl.g.beginPath();
        cl.g.ellipse(cx + (r() - 0.5) * w, cy + (k < 2 ? 1.2 : -0.4) + (r() - 0.5) * 2, w * (0.25 + r() * 0.3), 1.2 + r() * 2.2, 0, 0, Math.PI * 2);
        cl.g.fill();
      }
    }
    soften(cl, 2);
    g.drawImage(cl.img, 0, 0, vw, hy);
    // 水
    gr = g.createLinearGradient(0, hy, 0, vh);
    gr.addColorStop(0, pal.water[0]); gr.addColorStop(0.12, pal.water[1]);
    gr.addColorStop(0.5, pal.water[2]); gr.addColorStop(1, pal.water[3]);
    g.fillStyle = gr; g.fillRect(0, hy, vw, vh - hy);
    // 空の映り込みのすじ
    for (let i = 0; i < 140; i++) {
      const d = Math.pow(r(), 1.8);
      const y = hy + 1 + d * (vh - hy);
      const len = 3 + (1 + d * 8) * r() * 4;
      g.strokeStyle = r() < 0.6 ? 'rgba(255,255,255,' + (0.05 + 0.08 * (1 - d)) + ')' : 'rgba(0,20,30,' + (0.05 + 0.05 * d) + ')';
      g.lineWidth = 0.12 + d * 0.5;
      const x = r() * vw;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + len, y); g.stroke();
    }
    return sp;
  };

  // ================= 向こう岸の木々（横につながる帯） =================
  ART.TREE_W = 320;
  ART.treeBand = function (ppu, pal, seed) {
    const r = rng(seed);
    const W = ART.TREE_W;
    const top = sprite(W, 15, ppu, 0, 14);
    const g = top.g;
    const wrap = (fn) => { fn(0); fn(-W); fn(W); };
    // 遠くのかすんだ木
    g.fillStyle = pal.far;
    const farBlobs = [];
    for (let x = 0; x < W; x += 2 + r() * 3) farBlobs.push([x, -5.5 - r() * 3, 2 + r() * 3]);
    farBlobs.forEach(([x, y, rad]) => wrap((o) => { g.beginPath(); g.arc(x + o, y, rad, 0, Math.PI * 2); g.fill(); }));
    g.fillRect(-1, -6, W + 2, 6);
    // 手前の木
    const trees = [];
    for (let x = 0; x < W; x += 4 + r() * 7) trees.push([x, r(), r(), r()]);
    trees.forEach(([x, a, b, c]) => wrap((o) => {
      const X = x + o;
      if (a < 0.18) { // 針葉樹
        const h = 9 + b * 4;
        g.fillStyle = pal.dark;
        for (let k = 0; k < 4; k++) {
          const yy = -h + k * h * 0.22, w = 1 + k * 0.7;
          g.beginPath(); g.moveTo(X, yy - 1); g.lineTo(X - w, yy + h * 0.3); g.lineTo(X + w, yy + h * 0.3); g.closePath(); g.fill();
        }
      } else { // 丸い広葉樹
        const h = 5 + b * 5, w = 3 + c * 3;
        g.fillStyle = pal.mid;
        for (let k = 0; k < 5; k++) {
          g.beginPath(); g.arc(X + (k - 2) * w * 0.3, -h + Math.abs(k - 2) * 0.9 + 1, w * (0.5 + 0.12 * (2 - Math.abs(k - 2))), 0, Math.PI * 2); g.fill();
        }
        g.fillRect(X - w, -h + 1, 2 * w, h);
        g.fillStyle = pal.light;
        for (let k = 0; k < 14; k++) {
          const a = Math.PI * (1.05 + 0.9 * ((k * 0.618) % 1));
          const rr = w * (0.45 + 0.4 * ((k * 0.37) % 1));
          g.beginPath(); g.arc(X + Math.cos(a) * rr * 0.9, -h + 1.2 + Math.sin(a) * rr * 0.55, w * 0.12, 0, Math.PI * 2); g.fill();
        }
      }
    }));
    // 岸辺の草
    g.fillStyle = pal.bank;
    g.fillRect(-1, -1.2, W + 2, 1.4);
    g.strokeStyle = pal.bank; g.lineWidth = 0.15;
    for (let x = 0; x < W; x += 0.5 + r() * 0.8) { g.beginPath(); g.moveTo(x, -0.8); g.lineTo(x + (r() - 0.5) * 0.6, -2 - r() * 1.6); g.stroke(); }

    // 映り込みつきの帯にまとめる
    const band = sprite(W, 22, ppu, 0, 14);
    const bg = band.g;
    const low = sprite(W, 15, ppu * 0.35, 0, 14);
    low.g.drawImage(top.img, -0, -14, W, 15);
    bg.save();
    bg.globalAlpha = 0.55;
    bg.translate(0, 0.2); bg.scale(1, -0.55);
    bg.drawImage(low.img, 0, -14, W, 15);
    bg.restore();
    bg.drawImage(top.img, 0, -14, W, 15);
    return band;
  };

  // ================= もや =================
  ART.mist = function (ppu, seed) {
    const r = rng(seed);
    const W = 220;
    const sp = sprite(W, 16, ppu, 0, 8);
    const g = sp.g;
    for (let i = 0; i < 70; i++) {
      const x = r() * W, y = (r() - 0.5) * 7, w = 8 + r() * 20, h = 1.2 + r() * 2.5;
      g.fillStyle = 'rgba(245,240,250,' + (0.1 + r() * 0.16) + ')';
      for (const o of [0, -W, W]) { g.beginPath(); g.ellipse(x + o, y, w, h, 0, 0, Math.PI * 2); g.fill(); }
    }
    soften(sp, 3);
    return sp;
  };

  // ================= ガマ（岸の草） =================
  ART.reeds = function (seed, ppu) {
    const r = rng(seed);
    const sp = sprite(16, 36, ppu, 8, 35);
    const g = sp.g;
    const cols = ['#6b8c3a', '#86a34a', '#58783a', '#9bb25a', '#7a9a40'];
    const n = 11 + Math.floor(r() * 5);
    const blades = [];
    for (let i = 0; i < n; i++) blades.push([(r() - 0.5) * 4, 16 + r() * 15, (r() - 0.5) * 9, cols[Math.floor(r() * cols.length)], 0.35 + r() * 0.3]);
    blades.sort((a, b) => b[1] - a[1]);
    // ガマの穂
    const nc = 1 + Math.floor(r() * 3);
    for (let i = 0; i < nc; i++) {
      const bx = (r() - 0.5) * 3, h = 25 + r() * 7, lean = (r() - 0.5) * 2.5;
      g.strokeStyle = '#6f8a3e'; g.lineWidth = 0.28;
      g.beginPath(); g.moveTo(bx, 0); g.quadraticCurveTo(bx + lean * 0.3, -h * 0.5, bx + lean, -h); g.stroke();
      const sx = bx + lean * 0.86, sy = -h * 0.86;
      g.save(); g.translate(sx, sy); g.rotate(lean / h * 0.9);
      const sg = g.createLinearGradient(-0.5, 0, 0.5, 0);
      sg.addColorStop(0, '#5a3520'); sg.addColorStop(0.4, '#8a5a34'); sg.addColorStop(1, '#4d2c19');
      g.fillStyle = sg;
      g.beginPath(); g.ellipse(0, -1.4, 0.55, 2.2, 0, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#8a7a50'; g.lineWidth = 0.1;
      g.beginPath(); g.moveTo(0, -3.5); g.lineTo(0, -5.2); g.stroke();
      g.restore();
    }
    blades.forEach(([bx, h, lean, col, w]) => {
      g.fillStyle = col;
      g.beginPath();
      g.moveTo(bx - w, 0);
      g.quadraticCurveTo(bx - w * 0.6 + lean * 0.25, -h * 0.55, bx + lean, -h);
      g.quadraticCurveTo(bx + w * 0.6 + lean * 0.25, -h * 0.55, bx + w, 0);
      g.closePath(); g.fill();
    });
    return sp;
  };

  // ================= 岸の植え込み（丸く刈ったツツジ）と大きな木 =================
  ART.bush = function (seed, ppu) {
    const r = rng(seed);
    const sp = sprite(16, 9, ppu, 8, 8.5);
    const g = sp.g;
    const blobs = [];
    for (let i = 0; i < 9; i++) blobs.push([(r() - 0.5) * 9, -2.6 - r() * 2.4, 2.2 + r() * 1.6]);
    g.fillStyle = '#2f5a2a';
    g.beginPath(); g.ellipse(0, -2.4, 7.2, 3.2, 0, 0, Math.PI * 2); g.fill();
    blobs.forEach(([x, y, rad]) => {
      const gr = g.createRadialGradient(x - rad * 0.3, y - rad * 0.4, rad * 0.1, x, y, rad);
      gr.addColorStop(0, '#6fa346'); gr.addColorStop(1, '#2f5d2b');
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, rad, 0, Math.PI * 2); g.fill();
    });
    g.fillStyle = 'rgba(160,200,100,0.55)';
    for (let i = 0; i < 40; i++) { const x = (r() - 0.5) * 11, y = -3 - r() * 4; g.beginPath(); g.arc(x, y, 0.25 + r() * 0.2, 0, Math.PI * 2); g.fill(); }
    return sp;
  };
  ART.parkTree = function (seed, ppu) {
    const r = rng(seed);
    const sp = sprite(40, 50, ppu, 20, 49);
    const g = sp.g;
    g.strokeStyle = '#4a3a2c'; g.lineCap = 'round';
    g.lineWidth = 2.2; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(-1, -12, 0.5, -24); g.stroke();
    g.lineWidth = 1.0;
    [[-8, -30], [9, -32], [-3, -38], [5, -26]].forEach(([x, y]) => { g.beginPath(); g.moveTo(0.3, -18); g.quadraticCurveTo(x * 0.4, y * 0.8, x, y); g.stroke(); });
    const blobs = [];
    for (let i = 0; i < 22; i++) blobs.push([(r() - 0.5) * 30, -26 - r() * 18, 4 + r() * 5]);
    blobs.sort((a, b) => a[1] - b[1]);
    blobs.forEach(([x, y, rad]) => {
      const gr = g.createRadialGradient(x - rad * 0.4, y - rad * 0.4, rad * 0.1, x, y, rad);
      gr.addColorStop(0, '#79a650'); gr.addColorStop(1, '#2f5a2c');
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, rad, 0, Math.PI * 2); g.fill();
    });
    g.fillStyle = 'rgba(180,215,120,0.45)';
    for (let i = 0; i < 70; i++) { const x = (r() - 0.5) * 30, y = -28 - r() * 18; g.beginPath(); g.arc(x, y, 0.4 + r() * 0.3, 0, Math.PI * 2); g.fill(); }
    return sp;
  };

  // ================= 光の筋 =================
  ART.rays = function (ppu) {
    const sp = sprite(200, 200, ppu, 100, 100);
    const g = sp.g;
    const r = rng(11);
    for (let i = 0; i < 14; i++) {
      const a = Math.PI * (0.15 + r() * 0.7), w = 0.03 + r() * 0.06;
      const gr = g.createRadialGradient(0, 0, 2, 0, 0, 100);
      gr.addColorStop(0, 'rgba(255,240,200,0.55)'); gr.addColorStop(1, 'rgba(255,240,200,0)');
      g.fillStyle = gr;
      g.beginPath(); g.moveTo(0, 0);
      g.lineTo(Math.cos(a - w) * 100, Math.sin(a - w) * 100);
      g.lineTo(Math.cos(a + w) * 100, Math.sin(a + w) * 100);
      g.closePath(); g.fill();
    }
    return sp;
  };
})();
