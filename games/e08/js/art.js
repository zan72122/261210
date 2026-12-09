// e08 art: leaf sprites, clouds, leaf pile renderer + small helpers.
(function () {
  'use strict';
  var Art = {};

  // ---------- helpers ----------
  Art.rng = function (seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  Art.canvas = function (w, h) {
    var c = document.createElement('canvas');
    c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h));
    return c;
  };
  function angDiff(a, b) {
    var d = a - b;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return d;
  }

  // ---------- leaf shapes (centered, stem pointing down) ----------
  function pathMaple(c, R) {
    var lobes = [[-90, 1.0], [-52, 0.94], [-128, 0.94], [-16, 0.76], [-164, 0.76], [22, 0.46], [158, 0.46]];
    c.beginPath();
    var N = 240;
    for (var i = 0; i <= N; i++) {
      var th = -Math.PI + (i / N) * Math.PI * 2;
      var r = 0.2;
      for (var k = 0; k < lobes.length; k++) {
        var d = angDiff(th, lobes[k][0] * Math.PI / 180);
        var w = 0.36;
        if (Math.abs(d) < w) {
          var v = lobes[k][1] * Math.pow(Math.cos(d / w * Math.PI / 2), 1.15);
          if (v > r) r = v;
        }
      }
      r += 0.03 * Math.sin(th * 64) * r;
      var x = Math.cos(th) * r * R, y = Math.sin(th) * r * R + R * 0.18;
      if (i === 0) c.moveTo(x, y); else c.lineTo(x, y);
    }
    c.closePath();
  }
  function veinsMaple(c, R) {
    var a = [-90, -52, -128, -16, -164, 22, 158], l = [1, .94, .94, .76, .76, .46, .46];
    c.beginPath();
    for (var k = 0; k < a.length; k++) {
      var t = a[k] * Math.PI / 180;
      c.moveTo(0, R * 0.18);
      c.lineTo(Math.cos(t) * R * l[k] * 0.86, Math.sin(t) * R * l[k] * 0.86 + R * 0.18);
    }
    c.moveTo(0, R * 0.18); c.lineTo(0, R * 0.62); // stem
  }
  function pathGinkgo(c, R) {
    var ax = 0, ay = R * 0.5;
    c.beginPath();
    c.moveTo(ax, ay);
    var N = 120, span = 1.18;
    for (var i = 0; i <= N; i++) {
      var a = -span + (i / N) * span * 2;
      var r = R * 1.05 * (1 + 0.025 * Math.sin(a * 34));
      r *= 1 - 0.2 * Math.exp(-Math.pow(a / 0.07, 2));
      var x = ax + Math.sin(a) * r, y = ay - Math.cos(a) * r * 0.95;
      if (i === 0) c.quadraticCurveTo(ax - R * 0.25, ay - R * 0.35, x, y);
      else c.lineTo(x, y);
    }
    c.quadraticCurveTo(ax + R * 0.25, ay - R * 0.35, ax, ay);
    c.closePath();
  }
  function veinsGinkgo(c, R) {
    var ax = 0, ay = R * 0.5;
    c.beginPath();
    for (var i = 0; i < 15; i++) {
      var a = -1.05 + i / 14 * 2.1;
      c.moveTo(ax, ay);
      c.lineTo(ax + Math.sin(a) * R * 0.95, ay - Math.cos(a) * R * 0.9);
    }
    c.moveTo(ax, ay); c.lineTo(ax + R * 0.04, ay + R * 0.38);
  }
  function pathOval(c, R, wavy) {
    var N = 80, pts = [];
    for (var i = 0; i <= N; i++) {
      var t = i / N;
      var w = 0.44 * R * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.9)), 0.85) * (1 - 0.1 * t);
      if (wavy) w *= 1 + 0.2 * Math.sin(t * Math.PI * 9);
      else w += 0.012 * R * Math.abs(Math.sin(t * 46));
      pts.push([w, R * 0.85 - t * R * 1.8]);
    }
    c.beginPath();
    c.moveTo(0, R * 0.85);
    for (i = 0; i <= N; i++) c.lineTo(pts[i][0], pts[i][1]);
    for (i = N; i >= 0; i--) c.lineTo(-pts[i][0], pts[i][1]);
    c.closePath();
  }
  function veinsOval(c, R) {
    c.beginPath();
    c.moveTo(0, R * 1.05); c.lineTo(0, -R * 0.9);
    for (var i = 1; i < 8; i++) {
      var y = R * 0.7 - i * R * 0.2;
      var w = 0.36 * R * Math.sin(Math.PI * (i / 8));
      c.moveTo(0, y); c.lineTo(w, y - R * 0.16);
      c.moveTo(0, y); c.lineTo(-w, y - R * 0.16);
    }
  }

  var TYPES = [
    { shape: 'maple', cols: [['#a51d17', '#de4027'], ['#c4341a', '#f0662a'], ['#cf541b', '#f49a33'], ['#9a1a26', '#cf3a37'], ['#c4471d', '#ecb23b']] },
    { shape: 'ginkgo', cols: [['#d9a21a', '#f7d64a'], ['#cf9312', '#f1c232'], ['#c4b03a', '#ead96a']] },
    { shape: 'oval', cols: [['#bb581d', '#e88a36'], ['#963a1e', '#cc5a2d'], ['#c4862a', '#eebd4c'], ['#86582d', '#b8834a']] },
    { shape: 'oak', cols: [['#76502e', '#a77a4a'], ['#8c6236', '#c09058']] }
  ];

  Art.SZ = 128;
  // builds { ground:[canvas], air:[canvas], small:[...maple only, for canopy] }
  Art.makeLeafSprites = function () {
    var SZ = Art.SZ, R = 46;
    var ground = [], air = [], kinds = [];
    var rand = Art.rng(77);
    for (var ti = 0; ti < TYPES.length; ti++) {
      var T = TYPES[ti];
      for (var ci = 0; ci < T.cols.length; ci++) {
        for (var pass = 0; pass < 2; pass++) {
          var cv = Art.canvas(SZ, SZ), c = cv.getContext('2d');
          c.translate(SZ / 2, SZ / 2);
          var col = T.cols[ci];
          var shape = function () {
            if (T.shape === 'maple') pathMaple(c, R);
            else if (T.shape === 'ginkgo') pathGinkgo(c, R);
            else pathOval(c, R * 1.05, T.shape === 'oak');
          };
          // stem
          c.strokeStyle = col[0]; c.lineWidth = 2.6; c.lineCap = 'round';
          c.beginPath();
          if (T.shape === 'maple') { c.moveTo(0, R * 0.2); c.quadraticCurveTo(R * 0.05, R * 0.6, R * 0.12, R * 0.82); }
          else if (T.shape === 'ginkgo') { c.moveTo(0, R * 0.5); c.quadraticCurveTo(R * 0.05, R * 0.75, R * 0.1, R * 0.95); }
          else { c.moveTo(0, R * 0.85); c.lineTo(R * 0.03, R * 1.05); }
          c.stroke();
          shape();
          var g = c.createLinearGradient(-R, -R, R, R);
          g.addColorStop(0, col[1]); g.addColorStop(0.55, col[1]); g.addColorStop(1, col[0]);
          c.fillStyle = g;
          if (pass === 0) {
            c.shadowColor = 'rgba(28,22,6,0.5)'; c.shadowBlur = 6; c.shadowOffsetX = 2; c.shadowOffsetY = 3;
          }
          c.fill();
          c.shadowColor = 'transparent'; c.shadowBlur = 0; c.shadowOffsetX = 0; c.shadowOffsetY = 0;
          // texture: blotches inside the leaf only
          c.save();
          shape(); c.clip();
          for (var b = 0; b < 7; b++) {
            var bx = (rand() - 0.5) * R * 1.4, by = (rand() - 0.5) * R * 1.4, br = R * (0.12 + rand() * 0.3);
            var rg = c.createRadialGradient(bx, by, 0, bx, by, br);
            var dark = rand() < 0.6;
            rg.addColorStop(0, dark ? 'rgba(70,20,5,0.22)' : 'rgba(255,230,140,0.25)');
            rg.addColorStop(1, 'rgba(0,0,0,0)');
            c.fillStyle = rg; c.fillRect(bx - br, by - br, br * 2, br * 2);
          }
          // light from upper-left
          var lg = c.createLinearGradient(-R, -R, R * 0.8, R * 0.8);
          lg.addColorStop(0, 'rgba(255,245,200,0.25)'); lg.addColorStop(0.5, 'rgba(255,255,255,0)'); lg.addColorStop(1, 'rgba(40,10,0,0.18)');
          c.fillStyle = lg; c.fillRect(-R * 1.2, -R * 1.2, R * 2.4, R * 2.4);
          // veins
          c.strokeStyle = 'rgba(255,235,170,0.35)'; c.lineWidth = 1.3;
          if (T.shape === 'maple') veinsMaple(c, R);
          else if (T.shape === 'ginkgo') { veinsGinkgo(c, R); c.strokeStyle = 'rgba(150,100,10,0.25)'; c.lineWidth = 0.9; }
          else veinsOval(c, R * 1.05);
          c.stroke();
          c.restore();
          // edge
          shape(); c.strokeStyle = 'rgba(60,20,0,0.35)'; c.lineWidth = 1.1; c.stroke();
          (pass === 0 ? ground : air).push(cv);
        }
        kinds.push(T.shape);
      }
    }
    return { ground: ground, air: air, kinds: kinds, count: ground.length };
  };

  // weighted random sprite index (more maple + ginkgo, fewer brown)
  Art.pickLeaf = function (r) {
    var x = r();
    if (x < 0.42) return Math.floor(r() * 5);           // maple 0..4
    if (x < 0.7) return 5 + Math.floor(r() * 3);         // ginkgo 5..7
    if (x < 0.92) return 8 + Math.floor(r() * 4);        // oval 8..11
    return 12 + Math.floor(r() * 2);                     // oak 12..13
  };

  // draw sprite at (x,y) in CSS px. size = sprite width in CSS px.
  // rot = in-plane rotation, fy = vertical squash (perspective / tumbling)
  Art.drawLeaf = function (ctx, dpr, spr, x, y, size, rot, fy, alpha) {
    var k = size / Art.SZ * dpr;
    var cs = Math.cos(rot) * k, sn = Math.sin(rot) * k;
    ctx.setTransform(cs, sn * fy, -sn, cs * fy, x * dpr, y * dpr);
    if (alpha !== undefined && alpha < 1) { ctx.globalAlpha = alpha; ctx.drawImage(spr, -Art.SZ / 2, -Art.SZ / 2); ctx.globalAlpha = 1; }
    else ctx.drawImage(spr, -Art.SZ / 2, -Art.SZ / 2);
  };

  // ---------- clouds ----------
  Art.makeCloud = function (w, h, dpr, seed) {
    var cv = Art.canvas(w * dpr, h * dpr), c = cv.getContext('2d');
    c.scale(dpr, dpr);
    var r = Art.rng(seed);
    var n = 16;
    for (var i = 0; i < n; i++) {
      var t = i / (n - 1);
      var cx = w * (0.15 + 0.7 * t) + (r() - 0.5) * w * 0.08;
      var cy = h * (0.62 - 0.28 * Math.sin(Math.PI * t) * (0.6 + r() * 0.5));
      var rr = h * (0.22 + 0.2 * Math.sin(Math.PI * t) + r() * 0.08);
      var g = c.createRadialGradient(cx, cy - rr * 0.2, rr * 0.1, cx, cy, rr);
      g.addColorStop(0, 'rgba(255,255,255,0.75)');
      g.addColorStop(0.6, 'rgba(250,250,252,0.45)');
      g.addColorStop(1, 'rgba(240,244,250,0)');
      c.fillStyle = g;
      c.beginPath(); c.arc(cx, cy, rr, 0, Math.PI * 2); c.fill();
    }
    // soft grey bottom
    var bg = c.createLinearGradient(0, h * 0.4, 0, h);
    bg.addColorStop(0, 'rgba(180,190,210,0)'); bg.addColorStop(1, 'rgba(170,182,205,0.35)');
    c.globalCompositeOperation = 'source-atop';
    c.fillStyle = bg; c.fillRect(0, 0, w, h);
    return cv;
  };

  // ---------- leaf pile ----------
  // P: { w, h, d, leaves:[{u,v,rot,fy,sp}], fillers:[...], leafSize }
  // canvas origin: pile base center at (ox, oy) CSS px
  Art.pileSurfaceY = function (u, h) {
    var a = 1 - u * u; if (a < 0) a = 0;
    return -h * Math.pow(a, 0.75) * (1 + 0.035 * Math.sin(u * 9 + 1) + 0.025 * Math.sin(u * 17 + 2));
  };
  Art.pilePos = function (P, u, v) {
    var a = 1 - u * u; if (a < 0) a = 0;
    var yTop = Art.pileSurfaceY(u, P.h);
    var yBot = P.d * Math.sqrt(a) * 0.95;
    return { x: u * P.w * 0.96, y: yBot + (yTop - yBot) * v };
  };
  Art.renderPile = function (cv, dpr, ox, oy, P, sprites) {
    var c = cv.getContext('2d');
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, cv.width, cv.height);
    if (P.w < 2) return;
    c.setTransform(dpr, 0, 0, dpr, ox * dpr, oy * dpr);
    var w = P.w, h = P.h, d = P.d;
    // ground contact shadow
    var sy = (d * 1.3) / (w * 1.25), scy = d * 0.25 / sy;
    c.save(); c.scale(1, sy); c.globalAlpha = Math.min(1, P.leaves.length / 20);
    var sg = c.createRadialGradient(0, scy, w * 0.2, 0, scy, w * 1.25);
    sg.addColorStop(0, 'rgba(30,26,8,0.38)'); sg.addColorStop(1, 'rgba(30,26,8,0)');
    c.fillStyle = sg;
    c.beginPath(); c.arc(0, scy, w * 1.25, 0, Math.PI * 2); c.fill(); c.restore();
    // body
    c.beginPath();
    var N = 40, i, u;
    for (i = 0; i <= N; i++) { u = -1 + 2 * i / N; c.lineTo(u * w, Art.pileSurfaceY(u, h)); }
    for (i = N; i >= 0; i--) { u = -1 + 2 * i / N; c.lineTo(u * w, d * Math.sqrt(Math.max(0, 1 - u * u)) * 0.85); }
    c.closePath();
    var bg = c.createLinearGradient(0, -h, 0, d);
    bg.addColorStop(0, '#a0521f'); bg.addColorStop(1, '#6a3414');
    c.globalAlpha = Math.min(1, P.leaves.length / 30);
    c.fillStyle = bg; c.fill();
    c.globalAlpha = 1;
    var ls = P.leafSize;
    // fillers (decorative depth)
    var nf = Math.min(P.fillers.length, Math.floor((w * (h + d)) / (ls * ls * 0.075)));
    var L, fl = P.fillers.slice(0, nf);
    fl.sort(function (a, b) { return b.v - a.v; }); // back (top) first, front (bottom) last
    for (i = 0; i < nf; i++) {
      L = fl[i];
      var p = Art.pilePos(P, L.u, L.v);
      Art.drawLeaf(c, dpr, sprites.ground[L.sp], ox + p.x, oy + p.y, ls * 0.95, L.rot, L.fy);
    }
    c.setTransform(dpr, 0, 0, dpr, ox * dpr, oy * dpr);
    c.globalCompositeOperation = 'source-atop';
    var dg = c.createLinearGradient(0, -h * 0.3, 0, d);
    dg.addColorStop(0, 'rgba(40,15,0,0)'); dg.addColorStop(1, 'rgba(40,15,0,0.38)');
    c.fillStyle = dg; c.fillRect(-w * 1.3, -h * 1.2, w * 2.6, h * 1.2 + d * 1.5);
    c.globalCompositeOperation = 'source-over';
    // counted leaves on top
    for (i = 0; i < P.leaves.length; i++) {
      L = P.leaves[i];
      var q = Art.pilePos(P, L.u, L.v);
      Art.drawLeaf(c, dpr, sprites.ground[L.sp], ox + q.x, oy + q.y, ls, L.rot, L.fy);
    }
    // sun from upper left
    c.setTransform(dpr, 0, 0, dpr, ox * dpr, oy * dpr);
    c.globalCompositeOperation = 'source-atop';
    var hg = c.createLinearGradient(-w, -h, w, d);
    hg.addColorStop(0, 'rgba(255,230,160,0.22)'); hg.addColorStop(0.5, 'rgba(255,230,160,0)'); hg.addColorStop(1, 'rgba(20,10,0,0.2)');
    c.fillStyle = hg; c.fillRect(-w * 1.3, -h * 1.3, w * 2.6, h * 1.3 + d * 1.5);
    c.globalCompositeOperation = 'source-over';
    c.setTransform(1, 0, 0, 1, 0, 0);
  };

  Art.drawPileLeaves = function (cv, dpr, ox, oy, P, sprites, from, to) {
    var c = cv.getContext('2d');
    for (var i = from; i < to; i++) {
      var L = P.leaves[i], q = Art.pilePos(P, L.u, L.v);
      Art.drawLeaf(c, dpr, sprites.ground[L.sp], ox + q.x, oy + q.y, P.leafSize, L.rot, L.fy);
    }
    c.setTransform(1, 0, 0, 1, 0, 0);
  };

  window.E8Art = Art;
})();
