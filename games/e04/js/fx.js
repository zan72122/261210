'use strict';
// けむり・音の輪・花火・雲・鳥
const FX = (() => {
  const puffs = [], rings = [], rockets = [], bursts = [], launchQ = [];
  const clouds = [], birds = [], twinkles = [];
  const puffSpr = {};
  let cloudD = [], cloudN = [];
  let flash = 0, flashCol = '#ffffff', nextBirds = 6, lastTapFw = -9;
  const PALS = [
    ['#ff5a48', '#ffd27a'], ['#6fe38a', '#eafff0'], ['#7ab8ff', '#ffffff'],
    ['#ffcf40', '#ff8a3a'], ['#d08aff', '#ff9ad8'], ['#ff7ab6', '#fff1a8'], ['#5ef0ff', '#b7a0ff']
  ];
  const glowSpr = {};

  function makePuff(col, seed) {
    const s = 96, c = mkCanvas(s, s), g = c.getContext('2d'), r = makeRng(seed);
    for (let i = 0; i < 6; i++) {
      const x = s / 2 + (r() - 0.5) * s * 0.3, y = s / 2 + (r() - 0.5) * s * 0.26, rad = s * (0.2 + r() * 0.12);
      const gr = g.createRadialGradient(x - rad * 0.35, y - rad * 0.35, 0, x, y, rad);
      gr.addColorStop(0, rgba(col, 0.95)); gr.addColorStop(0.55, rgba(col, 0.6)); gr.addColorStop(1, rgba(col, 0));
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, rad, 0, TAU); g.fill();
    }
    return c;
  }
  function makeGlow(col) {
    const c = mkCanvas(64, 64), g = c.getContext('2d');
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, rgba(col, 0.9)); gr.addColorStop(0.3, rgba(col, 0.35)); gr.addColorStop(1, rgba(col, 0));
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    return c;
  }
  function makeCloud(seed, night) {
    const u = Scene.L.u, w = 380 * u, h = 130 * u;
    const c = mkCanvas(w, h), g = c.getContext('2d'), r = makeRng(seed);
    const gr = g.createLinearGradient(0, 0, 0, h);
    if (!night) { gr.addColorStop(0, 'rgba(176,150,206,0.92)'); gr.addColorStop(0.55, 'rgba(236,160,170,0.95)'); gr.addColorStop(1, 'rgba(255,186,140,0.95)'); }
    else { gr.addColorStop(0, 'rgba(70,74,112,0.55)'); gr.addColorStop(1, 'rgba(34,36,70,0.55)'); }
    g.fillStyle = gr;
    g.beginPath();
    for (let i = 0; i < 9; i++) {
      const x = w * (0.15 + r() * 0.7), y = h * (0.5 + (r() - 0.5) * 0.3), rad = h * (0.18 + r() * 0.2) * (1 - Math.abs(x / w - 0.5));
      g.moveTo(x + rad * 1.6, y); g.ellipse(x, y, rad * 1.6, rad, 0, 0, TAU);
    }
    g.fill();
    return c;
  }

  function init() {
    for (const k in SPECIES) { const col = SPECIES[k].puff; if (!puffSpr[col]) puffSpr[col] = makePuff(col, col.length * 97 + k.length); }
    for (const p of PALS) for (const col of p) if (!glowSpr[col]) glowSpr[col] = makeGlow(col);
    if (!glowSpr['#ffc65a']) glowSpr['#ffc65a'] = makeGlow('#ffc65a');
  }
  function layout() {
    const L = Scene.L;
    for (const c of cloudD) freeCanvas(c);
    for (const c of cloudN) freeCanvas(c);
    cloudD = []; cloudN = [];
    for (let i = 0; i < 3; i++) { cloudD.push(makeCloud(30 + i * 7, false)); cloudN.push(makeCloud(30 + i * 7, true)); }
    if (!clouds.length) {
      for (let i = 0; i < 3; i++) clouds.push({ fx: 0.1 + i * 0.36 + Math.random() * 0.1, fy: [0.09, 0.2, 0.15][i], spd: 4 + Math.random() * 4, s: [1, 0.75, 0.6][i] });
    }
    twinkles.length = 0;
    const r = makeRng(77);
    for (let i = 0; i < 30; i++) twinkles.push({ x: r() * L.W, y: r() * (L.horizonY - 60 * L.u), ph: r() * TAU, sp: 1 + r() * 2.5, s: 1 + r() * 1.4 });
  }

  // ---------- おならのけむり ----------
  function puff(a, fill, vis, side) {
    const L = Scene.L, sc = a.scaleNow() * L.u;
    const s = side || (Math.random() < 0.5 ? -1 : 1);
    const x = a.screenX() + s * a.bodyRx() * sc * (0.3 + Math.random() * 0.45);
    const y = a.footY() - a.hop * sc - (6 + Math.random() * 20) * sc;
    const spd = (40 + 170 * fill * (0.5 + Math.random() * 0.7)) * L.u;
    puffs.push({
      x, y, vx: s * spd, vy: -(8 + Math.random() * 38) * L.u,
      r0: (8 + 10 * fill) * sc, r1: (24 + 58 * fill) * sc * (0.7 + Math.random() * 0.6),
      age: 0, life: 0.8 + fill * 0.9 + Math.random() * 0.4, spr: puffSpr[a.sp.puff], al: 0.45 + 0.4 * vis
    });
    if (puffs.length > 150) puffs.shift();
  }
  function ring(a, vis) {
    const L = Scene.L, sc = a.scaleNow() * L.u;
    rings.push({
      x: a.screenX(), y: a.footY() - a.hop * sc - (a.bodyRy() + 4) * sc,
      r0: a.bodyRx() * 1.08 * sc, dr: (60 + 90 * vis) * L.u * a.sp.scale, age: 0, life: 0.6,
      w: (1.6 + 3.2 * vis) * L.u, al: 0.2 + 0.45 * vis
    });
    if (rings.length > 50) rings.shift();
  }
  function tootStart(a, tt) {
    const n = Math.round(2 + 7 * tt.fill);
    for (let i = 0; i < n; i++) puff(a, tt.fill, tt.vis, i % 2 ? 1 : -1);
    ring(a, tt.vis);
  }

  // ---------- 花火 ----------
  function launch(x, y, t, opt) {
    const L = Scene.L;
    const dur = 0.9 + Math.random() * 0.35;
    const pal = PALS[Math.floor(Math.random() * PALS.length)];
    const rr = Math.random();
    const type = (opt && opt.type) || (rr < 0.2 ? 'willow' : (rr < 0.42 ? 'ring' : 'peony'));
    rockets.push({ x0: x + (Math.random() - 0.5) * 50 * L.u, x1: x, y0: L.horizonY + 30 * L.u, y1: y, t0: t, dur, pal, type,
      size: (opt && opt.size) || (0.8 + Math.random() * 0.5), trail: [] });
    Snd.whistle(t, dur, (x / L.W) * 2 - 1);
  }
  function randomSpot() {
    const L = Scene.L;
    const x = L.W * (0.1 + Math.random() * 0.8);
    const yMin = Math.max(L.H * 0.1, 60 * L.u), yMax = Math.max(yMin + 20, Math.min(L.shellTop - 70 * L.u, L.H * 0.42));
    return [x, lerp(yMin, yMax, Math.random())];
  }
  function volley(t, n) {
    for (let i = 0; i < n; i++) launchQ.push({ t: t + i * 0.32 + Math.random() * 0.12 });
  }
  function tapFirework(x, y, t) {
    const L = Scene.L;
    if (rockets.length >= 6 || t - lastTapFw < 0.3) return;
    lastTapFw = t;
    launch(x, clamp(y, L.H * 0.08, L.shellTop - 30 * L.u), t, { size: 0.9 });
  }
  function explode(r, t) {
    const L = Scene.L;
    const R = (150 + 95 * r.size) * L.u * (r.type === 'willow' ? 1.1 : 1);
    const n = r.type === 'willow' ? 72 : 96;
    const P = new Float32Array(n * 4), drag = 2.3;
    for (let i = 0; i < n; i++) {
      const ang = (i / n) * TAU + Math.random() * 0.12;
      let m;
      if (r.type === 'ring') m = 0.93 + Math.random() * 0.07;
      else { const z = Math.random() * 2 - 1; m = Math.sqrt(1 - z * z) * (0.9 + Math.random() * 0.12); }
      const v = R * drag * m;
      P[i * 4] = r.x1; P[i * 4 + 1] = r.y1; P[i * 4 + 2] = Math.cos(ang) * v; P[i * 4 + 3] = Math.sin(ang) * v;
    }
    const pal = r.type === 'willow' ? ['#ffc65a', '#ffc65a'] : r.pal;
    bursts.push({ P, n, age: 0, life: r.type === 'willow' ? 2.8 : 2.0, pal, type: r.type, x: r.x1, y: r.y1, R, drag, grav: (r.type === 'willow' ? 75 : 32) * L.u });
    if (bursts.length > 7) bursts.shift();
    flash = Math.min(1, flash + 0.5 * r.size); flashCol = pal[0];
    Snd.boom(t + 0.06, 0.6 + 0.35 * r.size, (r.x1 / L.W) * 2 - 1);
  }

  // ---------- 鳥（夕方だけ。カラスがねぐらへ帰る）----------
  function spawnBirds(t) {
    const L = Scene.L, dir = Math.random() < 0.5 ? 1 : -1;
    const y = L.H * (0.08 + Math.random() * 0.14);
    for (let i = 0; i < 3; i++) {
      birds.push({ x: dir > 0 ? -40 * L.u - i * 50 * L.u : L.W + 40 * L.u + i * 50 * L.u, y: y + (i % 2) * 18 * L.u + i * 6 * L.u,
        vx: dir * (70 + Math.random() * 15) * L.u, ph: Math.random() * TAU, s: (0.9 + Math.random() * 0.3) * L.u });
    }
  }

  function update(t, dt) {
    const L = Scene.L;
    for (let i = puffs.length - 1; i >= 0; i--) {
      const p = puffs[i];
      p.age += dt;
      if (p.age >= p.life) { puffs.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.vx *= Math.exp(-dt * 1.9); p.vy *= Math.exp(-dt * 1.2); p.vy -= 10 * L.u * dt;
    }
    for (let i = rings.length - 1; i >= 0; i--) { rings[i].age += dt; if (rings[i].age >= rings[i].life) rings.splice(i, 1); }
    while (launchQ.length && t >= launchQ[0].t) { launchQ.shift(); const s = randomSpot(); launch(s[0], s[1], t); }
    for (let i = rockets.length - 1; i >= 0; i--) {
      const r = rockets[i], k = (t - r.t0) / r.dur;
      const x = lerp(r.x0, r.x1, k), y = lerp(r.y0, r.y1, easeOut(k));
      r.trail.push(x, y); if (r.trail.length > 24) r.trail.splice(0, 2);
      r.x = x; r.y = y;
      if (k >= 1) { rockets.splice(i, 1); explode(r, t); }
    }
    for (let i = bursts.length - 1; i >= 0; i--) {
      const b = bursts[i];
      b.age += dt;
      if (b.age >= b.life) { bursts.splice(i, 1); continue; }
      const f = Math.exp(-b.drag * dt), P = b.P;
      for (let j = 0; j < b.n; j++) {
        const o = j * 4;
        P[o + 2] *= f; P[o + 3] = P[o + 3] * f + b.grav * dt;
        P[o] += P[o + 2] * dt; P[o + 1] += P[o + 3] * dt;
      }
    }
    flash *= Math.exp(-dt * 3.2);
    for (const c of clouds) {
      c.fx += c.spd * dt / L.W;
      if (c.fx > 1.25) c.fx = -0.3;
    }
    if (G.night < 0.05 && t > nextBirds) { spawnBirds(t); nextBirds = t + 14 + Math.random() * 10; }
    for (let i = birds.length - 1; i >= 0; i--) {
      const b = birds[i];
      b.x += b.vx * dt; b.ph += dt * 9;
      if (b.x < -200 * L.u || b.x > L.W + 200 * L.u) birds.splice(i, 1);
    }
  }

  // 空の層（ステージや木より奥）
  function drawSky(g, t, night) {
    const L = Scene.L, u = L.u;
    for (let i = 0; i < clouds.length; i++) {
      const c = clouds[i], spD = cloudD[i], spN = cloudN[i];
      const w = 380 * u * c.s, h = 130 * u * c.s;
      const x = c.fx * L.W - w / 2, y = c.fy * L.H;
      if (night < 1) { g.globalAlpha = 1 - night; g.drawImage(spD, x, y, w, h); }
      if (night > 0) { g.globalAlpha = night; g.drawImage(spN, x, y, w, h); }
    }
    g.globalAlpha = 1;
    if (night > 0.3) {
      g.fillStyle = '#ffffff';
      for (const s of twinkles) {
        const a = (0.5 + 0.5 * Math.sin(t * s.sp + s.ph)) * night;
        if (a < 0.05) continue;
        g.globalAlpha = a;
        g.fillRect(s.x - s.s * u, s.y - s.s * u, s.s * 2 * u, s.s * 2 * u);
      }
      g.globalAlpha = 1;
    }
    if (birds.length) {
      g.strokeStyle = '#2a2230'; g.fillStyle = '#2a2230'; g.lineCap = 'round'; g.lineJoin = 'round';
      for (const b of birds) {
        const wy = Math.sin(b.ph) * 9 * b.s, s = b.s;
        g.lineWidth = 2.6 * s;
        g.beginPath();
        g.moveTo(b.x - 17 * s, b.y - wy);
        g.quadraticCurveTo(b.x - 7 * s, b.y - 4 * s - wy * 0.3, b.x, b.y);
        g.quadraticCurveTo(b.x + 7 * s, b.y - 4 * s - wy * 0.3, b.x + 17 * s, b.y - wy);
        g.stroke();
        g.beginPath(); g.ellipse(b.x, b.y + 1 * s, 4.5 * s, 2.6 * s, 0, 0, TAU); g.fill();
      }
    }
    // 花火
    if (rockets.length || bursts.length || flash > 0.01) {
      g.globalCompositeOperation = 'lighter';
      if (flash > 0.01) { g.globalAlpha = flash * 0.16; g.fillStyle = flashCol; g.fillRect(0, 0, L.W, L.H); g.globalAlpha = 1; }
      g.fillStyle = '#ffd9a0';
      for (const r of rockets) {
        const tr = r.trail, m = tr.length / 2;
        for (let j = 0; j < m; j++) {
          g.globalAlpha = (j + 1) / m * 0.85;
          g.beginPath(); g.arc(tr[j * 2] + (Math.random() - 0.5) * 2 * u, tr[j * 2 + 1], (0.8 + j / m * 1.6) * u, 0, TAU); g.fill();
        }
      }
      g.lineCap = 'round';
      for (const b of bursts) {
        const k = b.age / b.life;
        const al = k < 0.08 ? 1 : Math.pow(1 - (k - 0.08) / 0.92, 1.3);
        if (k < 0.25) {
          g.globalAlpha = (1 - k / 0.25) * 0.65;
          const gs = glowSpr[b.pal[0]] || glowSpr['#ffc65a'];
          g.drawImage(gs, b.x - b.R * 0.9, b.y - b.R * 0.9, b.R * 1.8, b.R * 1.8);
        }
        const sl = b.type === 'willow' ? 0.1 : 0.05;
        for (let pass = 0; pass < 2; pass++) {
          g.strokeStyle = b.pal[pass];
          g.lineWidth = (pass ? 1.7 : 2.4) * u * (1 - k * 0.45);
          g.globalAlpha = al * (k > 0.55 ? 0.5 + Math.random() * 0.5 : 1);
          g.beginPath();
          const P = b.P;
          for (let j = pass; j < b.n; j += 2) {
            const o = j * 4;
            g.moveTo(P[o] - P[o + 2] * sl, P[o + 1] - P[o + 3] * sl);
            g.lineTo(P[o], P[o + 1]);
          }
          g.stroke();
        }
      }
      g.globalAlpha = 1;
      g.globalCompositeOperation = 'source-over';
    }
  }
  function drawPuffs(g) {
    for (const p of puffs) {
      const k = p.age / p.life, r = lerp(p.r0, p.r1, easeOut(k));
      g.globalAlpha = Math.pow(1 - k, 1.5) * p.al;
      g.drawImage(p.spr, p.x - r, p.y - r, r * 2, r * 2);
    }
    g.globalAlpha = 1;
  }
  function drawRings(g) {
    if (!rings.length) return;
    g.lineCap = 'round';
    for (const r of rings) {
      const k = r.age / r.life, R = r.r0 + r.dr * easeOut(k);
      g.strokeStyle = 'rgba(255,255,255,' + ((1 - k) * r.al).toFixed(3) + ')';
      g.lineWidth = r.w * (1 - k * 0.5);
      g.beginPath();
      g.arc(r.x, r.y, R, -0.42, 0.42);
      g.moveTo(r.x + R * Math.cos(Math.PI - 0.42), r.y + R * Math.sin(Math.PI - 0.42));
      g.arc(r.x, r.y, R, Math.PI - 0.42, Math.PI + 0.42);
      g.stroke();
    }
  }

  return { init, layout, puff, ring, tootStart, launch, volley, tapFirework, update, drawSky, drawPuffs, drawRings,
    get counts() { return { puffs: puffs.length, rings: rings.length, rockets: rockets.length, bursts: bursts.length }; } };
})();
