// e08 background: layout, sky, house + engawa, fence, lawn, maple trunk, canopy.
(function () {
  'use strict';
  var Art = window.E8Art;
  var Bg = {};

  Bg.layout = function (W, H) {
    var portrait = W / H < 1.05;
    var L = { W: W, H: H, portrait: portrait };
    L.S = Math.min(W / 1050, H / 834);
    L.lawnTop = H * (portrait ? 0.38 : 0.445);
    L.houseR = W * (portrait ? 0.5 : 0.42);
    L.eaveBot = H * (portrait ? 0.075 : 0.085);
    L.deckTop = L.lawnTop - H * 0.085;
    L.deckFront = L.lawnTop - H * 0.04;
    L.fenceTop = L.lawnTop - H * (portrait ? 0.17 : 0.205);
    var gy = function (f) { return L.lawnTop + (H - L.lawnTop) * f; };
    L.gy = gy;
    L.tree = { x: W * 0.875, y: gy(0.22) };
    L.pile = { x: W * (portrait ? 0.45 : 0.46), y: gy(0.5) };
    L.girl = { x: W * (portrait ? 0.76 : 0.74), y: gy(0.74) };
    L.dog = { x: W * (portrait ? 0.17 : 0.13), y: gy(0.3) };
    L.pole = { x: W * 0.6 };
    L.depth = function (y) {
      var t = (y - L.lawnTop) / (H - L.lawnTop);
      if (t < 0) t = 0; if (t > 1.1) t = 1.1;
      return 0.62 + 0.38 * t;
    };
    // electric wire (lower one) from house eave to pole, birds sit on it
    L.wire = { x0: L.houseR * 0.92, y0: L.eaveBot + H * 0.03, x1: L.pole.x, y1: H * 0.075, sag: H * 0.035 };
    L.wireY = function (x) {
      var w = L.wire, t = (x - w.x0) / (w.x1 - w.x0);
      return w.y0 + (w.y1 - w.y0) * t + w.sag * 4 * t * (1 - t);
    };
    // perches for sparrows
    L.perches = [];
    var i;
    for (i = 0; i < 5; i++) { var x = L.wire.x0 + (L.wire.x1 - L.wire.x0) * (0.18 + i * 0.16); L.perches.push({ x: x, y: L.wireY(x), kind: 'wire' }); }
    for (i = 0; i < 6; i++) { var fx = L.houseR + (W - L.houseR) * (0.06 + i * 0.1); L.perches.push({ x: fx, y: L.fenceTop, kind: 'fence' }); }
    for (i = 0; i < 3; i++) { L.perches.push({ x: L.houseR * (0.35 + i * 0.22), y: L.deckFront - H * 0.003, kind: 'deck' }); }
    // canopy box
    L.canopy = { x0: W * 0.6, y0: -H * 0.07, x1: W * 1.07, y1: H * 0.4, px: L.tree.x, py: H * 0.34 };
    return L;
  };

  Bg.drawSky = function (cv, L, dpr) {
    var c = cv.getContext('2d');
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    var g = c.createLinearGradient(0, 0, 0, L.lawnTop);
    g.addColorStop(0, '#78aee0'); g.addColorStop(0.55, '#a9cdea'); g.addColorStop(1, '#dce9ee');
    c.fillStyle = g; c.fillRect(0, 0, L.W, L.lawnTop + 2);
  };

  function blob(c, x, y, r, col, a) {
    var g = c.createRadialGradient(x, y, r * 0.1, x, y, r);
    g.addColorStop(0, col.replace('A', a)); g.addColorStop(0.7, col.replace('A', a * 0.8)); g.addColorStop(1, col.replace('A', 0));
    c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
  }

  function drawDistant(c, L, r) {
    var W = L.W, H = L.H, ft = L.fenceTop;
    // neighbour house
    var nx0 = W * 0.47, nx1 = W * 0.67, ny = ft - H * 0.085;
    c.fillStyle = '#d9d4ca'; c.fillRect(nx0, ny, nx1 - nx0, H * 0.1);
    c.fillStyle = 'rgba(120,130,150,0.25)'; c.fillRect(nx0, ny, nx1 - nx0, H * 0.012);
    c.fillStyle = '#8a95a6';
    for (var wi = 0; wi < 3; wi++) c.fillRect(nx0 + (nx1 - nx0) * (0.12 + wi * 0.3), ny + H * 0.03, (nx1 - nx0) * 0.14, H * 0.04);
    c.fillStyle = '#5a5f68';
    c.beginPath(); c.moveTo(nx0 - W * 0.02, ny + 2); c.lineTo(nx0 + W * 0.03, ny - H * 0.05); c.lineTo(nx1 - W * 0.03, ny - H * 0.05); c.lineTo(nx1 + W * 0.02, ny + 2); c.closePath(); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.12)'; c.fillRect(nx0, ny - H * 0.05, nx1 - nx0, H * 0.008);
    // trees behind fence
    var cols = ['rgba(84,108,66,A)', 'rgba(190,124,62,A)', 'rgba(204,166,74,A)', 'rgba(146,78,48,A)', 'rgba(110,128,70,A)'];
    for (var i = 0; i < 46; i++) {
      var x = L.houseR + r() * (W - L.houseR);
      if (x > nx0 && x < nx1 && r() < 0.75) continue;
      var y = ft - H * (0.02 + r() * 0.1);
      blob(c, x, y, W * (0.025 + r() * 0.035), cols[Math.floor(r() * cols.length)], 0.85);
    }
    // haze
    var hz = c.createLinearGradient(0, ft - H * 0.15, 0, ft);
    hz.addColorStop(0, 'rgba(200,220,235,0.35)'); hz.addColorStop(1, 'rgba(200,220,235,0.1)');
    c.fillStyle = hz; c.fillRect(L.houseR, ft - H * 0.16, W - L.houseR, H * 0.17);
  }

  function drawPole(c, L) {
    var x = L.pole.x, w = L.W * 0.016, H = L.H;
    var g = c.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
    g.addColorStop(0, '#b9b6b0'); g.addColorStop(0.4, '#d6d3cc'); g.addColorStop(1, '#8e8b85');
    c.fillStyle = g; c.fillRect(x - w / 2, -5, w, L.fenceTop + 6);
    c.fillStyle = '#5b5c5e'; c.fillRect(x - w * 2.2, H * 0.055, w * 4.4, H * 0.009);
    c.fillStyle = '#e8e6e2';
    for (var i = -1; i <= 1; i += 2) { c.beginPath(); c.arc(x + i * w * 1.6, H * 0.05, w * 0.35, 0, Math.PI * 2); c.fill(); }
    // wires
    c.strokeStyle = 'rgba(40,40,44,0.85)'; c.lineWidth = Math.max(1, L.S * 1.4);
    var W0 = L.wire;
    c.beginPath();
    for (var t = 0; t <= 1.0001; t += 0.02) { var xx = W0.x0 + (W0.x1 - W0.x0) * t; if (t === 0) c.moveTo(xx, L.wireY(xx)); else c.lineTo(xx, L.wireY(xx)); }
    c.stroke();
    c.lineWidth = Math.max(1, L.S * 1.1);
    c.beginPath();
    for (t = 0; t <= 1.0001; t += 0.02) {
      var x2 = W0.x1 + (L.W * 1.05 - W0.x1) * t;
      var y2 = H * 0.05 + (H * 0.03 - H * 0.05) * t + H * 0.03 * 4 * t * (1 - t);
      if (t === 0) c.moveTo(x2, y2); else c.lineTo(x2, y2);
    }
    c.stroke();
    c.beginPath();
    for (t = 0; t <= 1.0001; t += 0.02) {
      var x3 = W0.x0 + (W0.x1 - W0.x0) * t;
      var y3 = L.eaveBot - H * 0.005 + (H * 0.05 - L.eaveBot + H * 0.005) * t + H * 0.03 * 4 * t * (1 - t);
      if (t === 0) c.moveTo(x3, y3); else c.lineTo(x3, y3);
    }
    c.stroke();
  }

  function drawFence(c, L, r) {
    var W = L.W, H = L.H, x0 = L.houseR, top = L.fenceTop, bot = L.lawnTop + 2;
    var bw = W * 0.027;
    var tones = ['#7b5b3d', '#6f5236', '#846343', '#76573a'];
    for (var x = x0 - bw; x < W + bw; x += bw) {
      var col = tones[Math.floor(r() * tones.length)];
      var g = c.createLinearGradient(x, 0, x + bw, 0);
      g.addColorStop(0, 'rgba(0,0,0,0.25)'); g.addColorStop(0.12, 'rgba(0,0,0,0)'); g.addColorStop(0.85, 'rgba(255,255,255,0.05)'); g.addColorStop(1, 'rgba(0,0,0,0.3)');
      c.fillStyle = col; c.fillRect(x, top, bw, bot - top);
      c.fillStyle = g; c.fillRect(x, top, bw, bot - top);
      // grain
      c.strokeStyle = 'rgba(40,25,10,0.18)'; c.lineWidth = 1;
      for (var k = 0; k < 3; k++) {
        var gx = x + bw * (0.2 + r() * 0.6);
        c.beginPath(); c.moveTo(gx, top);
        for (var yy = top; yy < bot; yy += 12) c.lineTo(gx + Math.sin(yy * 0.05 + k) * 1.5, yy);
        c.stroke();
      }
      if (r() < 0.3) { c.fillStyle = 'rgba(50,30,12,0.45)'; c.beginPath(); c.ellipse(x + bw * (0.3 + r() * 0.4), top + (bot - top) * (0.2 + r() * 0.6), bw * 0.12, bw * 0.18, 0, 0, Math.PI * 2); c.fill(); }
    }
    // top cap
    var ch = H * 0.016;
    var cg = c.createLinearGradient(0, top - ch, 0, top + ch * 0.4);
    cg.addColorStop(0, '#9a7a58'); cg.addColorStop(0.35, '#6d5035'); cg.addColorStop(1, '#3f2d1d');
    c.fillStyle = cg; c.fillRect(x0, top - ch, W - x0, ch * 1.4);
    // light: brighter left, darker under the tree (right)
    var lg = c.createLinearGradient(x0, 0, W, 0);
    lg.addColorStop(0, 'rgba(255,225,170,0.12)'); lg.addColorStop(0.55, 'rgba(0,0,0,0)'); lg.addColorStop(1, 'rgba(20,10,0,0.28)');
    c.fillStyle = lg; c.fillRect(x0, top - ch, W - x0, bot - top + ch);
  }

  function drawHouse(c, L, r) {
    var W = L.W, H = L.H, xr = L.houseR, S = L.S;
    var eb = L.eaveBot, dt = L.deckTop, df = L.deckFront, lt = L.lawnTop;
    // wall behind (dark)
    c.fillStyle = '#3b3026'; c.fillRect(-2, 0, xr + 2, dt);
    // lintel
    var lintH = H * 0.032, doorTop = eb + lintH;
    var lg = c.createLinearGradient(0, eb, 0, doorTop);
    lg.addColorStop(0, '#8d6a46'); lg.addColorStop(1, '#5d432b');
    c.fillStyle = lg; c.fillRect(-2, eb, xr + 2, lintH);
    // sliding glass doors with shoji behind
    var n = L.portrait ? 3 : 4, pw = xr / n, fr = Math.max(4, 6 * S);
    for (var i = 0; i < n; i++) {
      var px = i * pw, py = doorTop, ph = dt - doorTop;
      // shoji paper
      c.fillStyle = '#ece3cc'; c.fillRect(px + fr, py + fr, pw - fr * 2, ph - fr * 2);
      c.strokeStyle = 'rgba(150,115,75,0.75)'; c.lineWidth = Math.max(1, 1.6 * S);
      c.beginPath();
      for (var gx = 1; gx < 4; gx++) { c.moveTo(px + fr + (pw - fr * 2) * gx / 4, py + fr); c.lineTo(px + fr + (pw - fr * 2) * gx / 4, py + ph - fr); }
      for (var gy2 = 1; gy2 < 7; gy2++) { c.moveTo(px + fr, py + fr + (ph - fr * 2) * gy2 / 7); c.lineTo(px + pw - fr, py + fr + (ph - fr * 2) * gy2 / 7); }
      c.stroke();
      // glass reflection
      var rg = c.createLinearGradient(px, py, px + pw, py + ph);
      rg.addColorStop(0, 'rgba(170,205,230,0.55)'); rg.addColorStop(0.45, 'rgba(200,225,240,0.25)'); rg.addColorStop(0.5, 'rgba(255,255,255,0.4)'); rg.addColorStop(0.56, 'rgba(200,225,240,0.2)'); rg.addColorStop(1, 'rgba(120,140,150,0.45)');
      c.fillStyle = rg; c.fillRect(px + fr, py + fr, pw - fr * 2, ph - fr * 2);
      // frame
      c.strokeStyle = '#5a3f27'; c.lineWidth = fr;
      c.strokeRect(px + fr / 2, py + fr / 2, pw - fr, ph - fr);
      c.strokeStyle = 'rgba(255,220,170,0.25)'; c.lineWidth = 1;
      c.strokeRect(px + fr, py + fr, pw - fr * 2, ph - fr * 2);
    }
    // eave: underside + fascia + tiles
    var ug = c.createLinearGradient(0, 0, 0, eb);
    ug.addColorStop(0, '#2c2c30'); ug.addColorStop(0.5, '#3a3a3e'); ug.addColorStop(0.62, '#4a3524'); ug.addColorStop(0.7, '#9a7a56'); ug.addColorStop(1, '#7c5d3f');
    c.fillStyle = ug; c.fillRect(-2, 0, xr + W * 0.03, eb);
    c.fillStyle = 'rgba(60,40,22,0.6)';
    for (var rx = 0; rx < xr + W * 0.03; rx += W * 0.025) c.fillRect(rx, eb * 0.7, W * 0.006, eb * 0.3);
    c.fillStyle = '#545860';
    var tr = Math.max(5, 9 * S);
    for (var tx = tr; tx < xr + W * 0.03; tx += tr * 2.1) {
      c.beginPath(); c.arc(tx, eb * 0.48, tr, 0, Math.PI * 2); c.fill();
    }
    c.fillStyle = 'rgba(255,255,255,0.15)';
    for (tx = tr; tx < xr + W * 0.03; tx += tr * 2.1) { c.beginPath(); c.arc(tx - tr * 0.3, eb * 0.48 - tr * 0.3, tr * 0.4, 0, Math.PI * 2); c.fill(); }
    // pillar at the right end
    var pw2 = W * 0.022;
    var pg = c.createLinearGradient(xr - pw2, 0, xr, 0);
    pg.addColorStop(0, '#8a6744'); pg.addColorStop(0.5, '#a07a52'); pg.addColorStop(1, '#5c412a');
    c.fillStyle = pg; c.fillRect(xr - pw2, eb * 0.6, pw2, df - eb * 0.6);
    // deck (engawa) surface
    var dg = c.createLinearGradient(0, dt, 0, df);
    dg.addColorStop(0, '#9c7048'); dg.addColorStop(1, '#c39466');
    c.fillStyle = dg; c.fillRect(-2, dt, xr + 2, df - dt);
    c.strokeStyle = 'rgba(70,45,22,0.45)'; c.lineWidth = 1;
    var planks = 5;
    for (var p = 1; p < planks; p++) {
      var yy = dt + (df - dt) * Math.pow(p / planks, 0.85);
      c.beginPath(); c.moveTo(0, yy); c.lineTo(xr, yy); c.stroke();
    }
    // sheen
    var sh = c.createLinearGradient(0, 0, xr, 0);
    sh.addColorStop(0, 'rgba(255,240,210,0.18)'); sh.addColorStop(0.5, 'rgba(255,240,210,0.04)'); sh.addColorStop(1, 'rgba(255,240,210,0.12)');
    c.fillStyle = sh; c.fillRect(0, dt, xr, df - dt);
    // fascia + dark under-deck
    var fh = H * 0.013;
    c.fillStyle = '#6a4629'; c.fillRect(-2, df, xr + 2, fh);
    c.fillStyle = 'rgba(255,220,180,0.25)'; c.fillRect(-2, df, xr + 2, 1.5);
    c.fillStyle = '#251c14'; c.fillRect(-2, df + fh, xr + 2, lt - df - fh + 3);
    c.fillStyle = '#4c3825';
    for (var bx = W * 0.05; bx < xr; bx += W * 0.12) c.fillRect(bx, df + fh, W * 0.01, lt - df - fh);
    c.fillStyle = '#7d7a73';
    for (bx = W * 0.05; bx < xr; bx += W * 0.12) c.fillRect(bx - W * 0.004, lt - H * 0.008, W * 0.018, H * 0.01);
  }

  function drawStone(c, x, y, w, h, r) {
    c.fillStyle = 'rgba(30,30,20,0.3)';
    c.beginPath(); c.ellipse(x + w * 0.04, y + h * 0.18, w * 0.52, h * 0.55, 0, 0, Math.PI * 2); c.fill();
    var g = c.createLinearGradient(x - w / 2, y - h / 2, x + w / 2, y + h / 2);
    g.addColorStop(0, '#c9c6bd'); g.addColorStop(0.6, '#a9a69d'); g.addColorStop(1, '#85827a');
    c.fillStyle = g;
    c.beginPath(); c.ellipse(x, y, w / 2, h / 2, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = 'rgba(70,70,65,0.35)';
    for (var i = 0; i < 26; i++) {
      var a = r() * Math.PI * 2, d = Math.sqrt(r()) * 0.9;
      c.fillRect(x + Math.cos(a) * d * w / 2, y + Math.sin(a) * d * h / 2, 1.5, 1.5);
    }
  }

  function drawLawn(c, L, r) {
    var W = L.W, H = L.H, lt = L.lawnTop;
    var g = c.createLinearGradient(0, lt, 0, H);
    g.addColorStop(0, '#9e9a58'); g.addColorStop(0.35, '#8f9748'); g.addColorStop(1, '#76873a');
    c.fillStyle = g; c.fillRect(0, lt, W, H - lt);
    var i;
    for (i = 0; i < 40; i++) {
      var x = r() * W, y = lt + r() * (H - lt);
      var k = L.depth(y);
      var straw = r() < 0.55;
      var rr = W * (0.04 + r() * 0.08) * k;
      c.save(); c.translate(x, y); c.scale(1, 0.4);
      blob(c, 0, 0, rr, straw ? 'rgba(196,178,104,A)' : 'rgba(98,136,52,A)', 0.3);
      c.restore();
    }
    // grass strokes, batched by colour
    var cols = ['rgba(70,100,40,0.55)', 'rgba(120,140,60,0.5)', 'rgba(170,160,90,0.5)', 'rgba(200,190,120,0.45)', 'rgba(55,80,30,0.5)', 'rgba(145,155,70,0.5)'];
    var N = Math.floor(W * (H - lt) * 0.014);
    for (var ci = 0; ci < cols.length; ci++) {
      c.strokeStyle = cols[ci]; c.lineWidth = Math.max(0.8, L.S * 1.1); c.beginPath();
      for (i = 0; i < N / cols.length; i++) {
        var gx = r() * W, gy = lt + Math.pow(r(), 0.8) * (H - lt);
        var kk = L.depth(gy), len = (3 + r() * 6) * kk * L.S;
        var a = -Math.PI / 2 + (r() - 0.5) * 0.9;
        c.moveTo(gx, gy); c.lineTo(gx + Math.cos(a) * len, gy + Math.sin(a) * len);
      }
      c.stroke();
    }
    // shadows: under deck, fence base
    var sg = c.createLinearGradient(0, lt - 2, 0, lt + H * 0.05);
    sg.addColorStop(0, 'rgba(25,25,10,0.5)'); sg.addColorStop(1, 'rgba(25,25,10,0)');
    c.fillStyle = sg; c.fillRect(0, lt - 2, W, H * 0.05);
  }

  function drawTreeShadow(c, L, r) {
    var t = L.tree, W = L.W, H = L.H;
    c.save(); c.translate(t.x + W * 0.03, t.y + H * 0.035); c.scale(1, 0.32);
    var rad = W * 0.22;
    var g = c.createRadialGradient(0, 0, rad * 0.2, 0, 0, rad);
    g.addColorStop(0, 'rgba(30,40,10,0.3)'); g.addColorStop(0.7, 'rgba(30,40,10,0.2)'); g.addColorStop(1, 'rgba(30,40,10,0)');
    c.fillStyle = g; c.beginPath(); c.arc(0, 0, rad, 0, Math.PI * 2); c.fill();
    // dapples
    for (var i = 0; i < 26; i++) {
      var a = r() * Math.PI * 2, d = Math.sqrt(r()) * rad * 0.8;
      blob(c, Math.cos(a) * d, Math.sin(a) * d, rad * (0.04 + r() * 0.05), 'rgba(255,240,170,A)', 0.12);
    }
    c.restore();
    // trunk shadow toward lower right
    c.save(); c.translate(t.x, t.y); c.rotate(0.35);
    var tg = c.createLinearGradient(0, 0, W * 0.12, 0);
    tg.addColorStop(0, 'rgba(25,30,10,0.4)'); tg.addColorStop(1, 'rgba(25,30,10,0)');
    c.fillStyle = tg; c.beginPath(); c.ellipse(W * 0.05, 0, W * 0.06, W * 0.012, 0, 0, Math.PI * 2); c.fill();
    c.restore();
  }

  function drawTrunk(c, L, r) {
    var t = L.tree, W = L.W, H = L.H;
    var bw = W * 0.032 * Math.max(0.8, L.S), topY = H * 0.12, tw = bw * 0.55;
    var g = c.createLinearGradient(t.x - bw, 0, t.x + bw, 0);
    g.addColorStop(0, '#a29280'); g.addColorStop(0.35, '#7c6b5a'); g.addColorStop(0.75, '#54473b'); g.addColorStop(1, '#3a3029');
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(t.x - bw * 1.1, t.y + 2);
    c.quadraticCurveTo(t.x - bw * 0.55, t.y - H * 0.02, t.x - bw * 0.5, t.y - H * 0.08);
    c.lineTo(t.x - tw * 0.5, topY);
    c.lineTo(t.x + tw * 0.5, topY);
    c.lineTo(t.x + bw * 0.5, t.y - H * 0.08);
    c.quadraticCurveTo(t.x + bw * 0.55, t.y - H * 0.02, t.x + bw * 1.15, t.y + 2);
    c.closePath(); c.fill();
    // branches
    c.strokeStyle = '#5d4e40'; c.lineCap = 'round';
    c.lineWidth = tw * 0.6;
    c.beginPath(); c.moveTo(t.x - tw * 0.2, H * 0.22); c.quadraticCurveTo(t.x - W * 0.05, H * 0.17, t.x - W * 0.1, H * 0.1); c.stroke();
    c.lineWidth = tw * 0.5;
    c.beginPath(); c.moveTo(t.x + tw * 0.2, H * 0.2); c.quadraticCurveTo(t.x + W * 0.05, H * 0.13, t.x + W * 0.09, H * 0.05); c.stroke();
    // bark texture
    c.strokeStyle = 'rgba(30,22,15,0.3)'; c.lineWidth = 1.2;
    for (var i = 0; i < 16; i++) {
      var fx = (r() - 0.5) * 0.8, y0 = topY + r() * (t.y - topY) * 0.7, len = H * (0.03 + r() * 0.06);
      var wAt = function (yy) { var k = (yy - topY) / (t.y - topY); return tw * 0.5 + (bw * 0.5 - tw * 0.5) * k; };
      c.beginPath(); c.moveTo(t.x + fx * wAt(y0) * 2, y0); c.lineTo(t.x + fx * wAt(y0 + len) * 2 + (r() - 0.5) * 3, y0 + len); c.stroke();
    }
    // moss / lichen
    for (i = 0; i < 6; i++) blob(c, t.x - bw * 0.3 + (r() - 0.5) * bw * 0.4, t.y - H * (0.02 + r() * 0.12), bw * 0.25, 'rgba(120,140,80,A)', 0.35);
  }

  // scene layer (everything static, transparent sky)
  Bg.drawScene = function (cv, L, dpr) {
    var c = cv.getContext('2d');
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height);
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    var r = Art.rng(1234);
    drawDistant(c, L, r);
    drawPole(c, L);
    drawFence(c, L, r);
    drawLawn(c, L, r);
    drawHouse(c, L, r);
    // kutsunugi stone with small sandals
    var ks = { x: L.houseR * 0.62, y: L.lawnTop + L.H * 0.012 };
    drawStone(c, ks.x, ks.y, L.W * 0.1, L.H * 0.04, r);
    c.fillStyle = '#e46f8a';
    for (var si = 0; si < 2; si++) {
      c.beginPath(); c.ellipse(ks.x - L.W * 0.012 + si * L.W * 0.022, ks.y - L.H * 0.004, L.W * 0.008, L.H * 0.011, 0.1, 0, Math.PI * 2); c.fill();
    }
    c.fillStyle = 'rgba(255,255,255,0.35)';
    for (si = 0; si < 2; si++) c.fillRect(ks.x - L.W * 0.018 + si * L.W * 0.022, ks.y - L.H * 0.01, L.W * 0.012, L.H * 0.0035);
    // stepping stones
    var path = [[0.58, 0.1], [0.5, 0.26], [0.56, 0.46], [0.46, 0.7], [0.52, 0.95]];
    for (var p = 0; p < path.length; p++) {
      var sy = L.gy(path[p][1]), k = L.depth(sy);
      drawStone(c, L.houseR * path[p][0], sy, L.W * 0.075 * k, L.H * 0.034 * k, r);
    }
    drawTreeShadow(c, L, r);
    drawTrunk(c, L, r);
    // bamboo broom leaning on the pillar
    var bx0 = L.houseR - L.W * 0.03, by0 = L.deckTop - L.H * 0.13, bx1 = L.houseR - L.W * 0.012, by1 = L.lawnTop - L.H * 0.06;
    c.strokeStyle = '#c8b27a'; c.lineWidth = Math.max(3, 5 * L.S); c.lineCap = 'round';
    c.beginPath(); c.moveTo(bx0, by0); c.lineTo(bx1, by1); c.stroke();
    c.strokeStyle = 'rgba(120,95,50,0.6)'; c.lineWidth = 1;
    for (var bi = 0; bi < 6; bi++) { var tt = 0.15 + bi * 0.14; c.beginPath(); c.moveTo(bx0 + (bx1 - bx0) * tt - 3, by0 + (by1 - by0) * tt); c.lineTo(bx0 + (bx1 - bx0) * tt + 3, by0 + (by1 - by0) * tt); c.stroke(); }
    for (bi = 0; bi < 40; bi++) {
      var spread = (bi / 39 - 0.5);
      c.strokeStyle = bi % 3 ? 'rgba(120,92,52,0.9)' : 'rgba(160,128,78,0.9)';
      c.beginPath(); c.moveTo(bx1 + spread * L.W * 0.006, by1 - L.H * 0.01);
      c.quadraticCurveTo(bx1 + spread * L.W * 0.03, by1 + L.H * 0.03, bx1 + spread * L.W * 0.05 + L.W * 0.006, L.lawnTop + L.H * 0.012 + Math.abs(spread) * -L.H * 0.01);
      c.stroke();
    }
  };

  // swaying maple crown (foreground). returns {cv, ox, oy, spawn:[...]} in CSS px
  Bg.makeCanopy = function (L, dpr, sprites) {
    var C = L.canopy, W = L.W, H = L.H;
    var w = C.x1 - C.x0, h = C.y1 - C.y0;
    var cv = Art.canvas(w * dpr, h * dpr), c = cv.getContext('2d');
    var r = Art.rng(4321);
    var cx = L.tree.x - C.x0, cy = H * 0.12 - C.y0;
    var rx = W * 0.2, ry = H * 0.21;
    var clusters = [];
    var tries = 0;
    while (clusters.length < 46 && tries < 2000) {
      tries++;
      var a = r() * Math.PI * 2, d = Math.sqrt(r());
      var x = cx + Math.cos(a) * d * rx, y = cy + Math.sin(a) * d * ry;
      if (y > cy + ry * 0.55 && Math.abs(x - cx) < rx * 0.25) continue; // keep the trunk area open
      clusters.push({ x: x, y: y, rad: W * (0.03 + r() * 0.035) });
    }
    // extra drooping clusters on the lower left
    for (var e = 0; e < 7; e++) clusters.push({ x: cx - rx * (0.6 + r() * 0.55), y: cy + ry * (0.35 + r() * 0.5), rad: W * (0.025 + r() * 0.025) });
    // branches
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.strokeStyle = '#4a3c30'; c.lineCap = 'round';
    var tx = L.tree.x - C.x0, ty = h;
    for (var b = 0; b < 9; b++) {
      var cl = clusters[Math.floor(r() * clusters.length)];
      c.lineWidth = Math.max(2, (6 - b * 0.4) * L.S);
      c.beginPath(); c.moveTo(tx + (r() - 0.5) * 10, ty - h * 0.12);
      c.quadraticCurveTo((tx + cl.x) / 2 + (r() - 0.5) * 40, (ty + cl.y) / 2, cl.x, cl.y); c.stroke();
    }
    var ls = 27 * L.S;
    function stampCluster(cl, n, spread, maple) {
      for (var i = 0; i < n; i++) {
        var aa = r() * Math.PI * 2, dd = Math.sqrt(r()) * cl.rad * spread;
        var sp = maple ? Math.floor(r() * 5) : (r() < 0.75 ? Math.floor(r() * 5) : 8 + Math.floor(r() * 3));
        Art.drawLeaf(c, dpr, sprites.air[sp], cl.x + Math.cos(aa) * dd, cl.y + Math.sin(aa) * dd, ls * (0.8 + r() * 0.5), r() * 6.28, 0.6 + r() * 0.4);
      }
    }
    // dark interior
    for (var i = 0; i < clusters.length; i++) stampCluster(clusters[i], 60, 1.05, false);
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalCompositeOperation = 'source-atop';
    c.fillStyle = 'rgba(70,12,0,0.5)'; c.fillRect(0, 0, cv.width, cv.height);
    c.globalCompositeOperation = 'source-over';
    // lit leaves, more on the upper-left
    for (i = 0; i < clusters.length; i++) {
      var cl2 = clusters[i];
      var lit = 0.35 + 0.65 * Math.max(0, Math.min(1, ((cx - cl2.x) / rx * 0.5 + (cy - cl2.y) / ry * 0.6 + 0.6)));
      var sub = { x: cl2.x - cl2.rad * 0.25, y: cl2.y - cl2.rad * 0.25, rad: cl2.rad };
      stampCluster(sub, Math.floor(16 + 34 * lit), 0.85, true);
    }
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalCompositeOperation = 'source-atop';
    var lg = c.createLinearGradient(0, 0, cv.width, cv.height);
    lg.addColorStop(0, 'rgba(255,215,120,0.28)'); lg.addColorStop(0.45, 'rgba(255,200,120,0.05)'); lg.addColorStop(1, 'rgba(40,5,0,0.35)');
    c.fillStyle = lg; c.fillRect(0, 0, cv.width, cv.height);
    c.globalCompositeOperation = 'source-over';
    var spawn = clusters.filter(function (q) { return q.y > h * 0.25; }).map(function (q) { return { x: q.x + C.x0, y: q.y + C.y0 }; });
    return { cv: cv, ox: C.x0, oy: C.y0, w: w, h: h, spawn: spawn };
  };

  window.E8Bg = Bg;
})();
