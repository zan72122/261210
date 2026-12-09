'use strict';
/* Terrain (y grows downward), hills, and roadside scenery generated per chunk. */
(function () {
  const E3 = window.E3;
  const hash = E3.hash, rng = E3.rng;
  const CH = 900;

  function World() {
    this.hills = [];
    // the one BIG hill: reached well within the first minute even without input
    this.add({ xc: 10800, H: 430, Lu: 1350, Ld: 2700, big: true });
    this.big = this.hills[0];
    this.chunks = new Map();
    this.flightClouds = [];
    this.makeFlightClouds();
  }
  const P = World.prototype;
  P.CH = CH;
  P.add = function (h) {
    h.x0 = h.xc - h.Lu;
    h.x1 = h.xc + h.Ld;
    this.hills.push(h);
  };
  P.ensure = function (xmax) {
    let n = this.hills.length;
    while (this.hills[n - 1].x1 < xmax) {
      const last = this.hills[n - 1];
      const a = hash(n * 77 + 5), b = hash(n * 31 + 2), c = hash(n * 13 + 9);
      const Lu = 620 + a * 240, Ld = 900 + b * 400;
      const gap = (last.big ? 2400 : 1700) + c * 1600;
      this.add({ xc: last.x1 + gap + Lu, H: 160 + a * 80, Lu: Lu, Ld: Ld, big: false });
      n++;
    }
  };
  P.base = function (x) {
    const k = Math.min(1, Math.max(0, (x + 200) / 1400));
    return k * (14 * Math.sin(x * 0.0011 + 0.4) + 8 * Math.sin(x * 0.0027 + 2.1) + 3.5 * Math.sin(x * 0.0071 + 1.0));
  };
  P.prof = function (h, x) {
    if (x <= h.xc) {
      const u = (x - h.x0) / h.Lu;
      return u <= 0 ? 0 : u * u * (3 - 2 * u);
    }
    const d = (x - h.xc) / h.Ld;
    return d >= 1 ? 0 : 1 - d * d * (3 - 2 * d);
  };
  P.groundY = function (x) {
    let y = this.base(x);
    const hs = this.hills;
    for (let i = 0; i < hs.length; i++) {
      const h = hs[i];
      if (x < h.x0) break;
      if (x > h.x1) continue;
      y -= h.H * this.prof(h, x);
    }
    return y;
  };
  P.slope = function (x) {
    return (this.groundY(x + 3) - this.groundY(x - 3)) / 6;
  };
  P.hillNear = function (x) {
    const hs = this.hills;
    for (let i = 0; i < hs.length; i++) {
      const h = hs[i];
      if (x < h.x0 - 800) return null;
      if (x <= h.x1 + 200) return h;
    }
    return null;
  };

  /* clouds the karts fly past during the big flight */
  P.makeFlightClouds = function () {
    const h = this.big;
    const cy = -h.H;
    const r = rng(777);
    const L = this.flightClouds;
    const spots = [
      [300, -620, 0], [900, -880, 1], [1500, -1250, 0], [1900, -760, 0], [2500, -1080, 1], [2900, -1400, 0],
      [3400, -820, 0], [3900, -1150, 0], [-300, -900, 0], [600, -1450, 0], [4500, -950, 0], [2100, -1650, 0],
    ];
    for (let i = 0; i < spots.length; i++) {
      const s = spots[i];
      L.push({
        x: h.xc + s[0] + (r() - 0.5) * 120,
        y: cy + s[1] + (r() - 0.5) * 80,
        w: 620 + r() * 420,
        v: i % 4,
        front: !!s[2],
        drift: 8 + r() * 10,
      });
    }
  };

  /* ---------------- chunks of scenery ---------------- */
  P.chunk = function (i) {
    let c = this.chunks.get(i);
    if (!c) {
      c = this.gen(i);
      this.chunks.set(i, c);
    }
    return c;
  };
  P.prune = function (iMin) {
    for (const k of this.chunks.keys()) if (k < iMin) this.chunks.delete(k);
  };
  P.gen = function (i) {
    const r = rng(i * 9973 + 17);
    const x0 = i * CH;
    const after = x0 > this.big.x1 - 600; // past the big hill: the meadow is in full bloom
    const c = { trees: [], fence: null, bunting: false, far: [], near: [], clocks: [], fg: [] };
    // trees behind the road
    const nt = r() < 0.35 ? 0 : r() < 0.6 ? 1 : 2;
    for (let k = 0; k < nt; k++) c.trees.push({ x: x0 + r() * CH, dy: 10 + r() * 70, s: 0.75 + r() * 0.5, v: Math.floor(r() * 3) });
    // wooden pasture fence along the far side
    if (i <= 1 || r() < 0.45) c.fence = { a: x0, b: x0 + CH };
    if (i >= -1 && i <= 1) c.bunting = true;
    // flowers on the far roadside
    const nf = 3 + Math.floor(r() * 4) + (after ? 4 : 0);
    for (let k = 0; k < nf; k++) c.far.push({ x: x0 + r() * CH, dy: r() * 22, t: pick(r, after), s: 0.55 + r() * 0.3 });
    // flowers / tufts on the near roadside
    const nn = 6 + Math.floor(r() * 5) + (after ? 7 : 0);
    for (let k = 0; k < nn; k++) c.near.push({ x: x0 + r() * CH, dy: r() * 26, t: pick(r, after), s: 0.8 + r() * 0.5 });
    // dandelion clocks (they blow away when a puff passes)
    const nc = 1 + Math.floor(r() * 2.2);
    for (let k = 0; k < nc; k++) c.clocks.push({ x: x0 + 60 + r() * (CH - 120), dy: 4 + r() * 16, s: 0.95 + r() * 0.35, blown: false });
    // foreground (closest to the viewer)
    const nfg = 5 + Math.floor(r() * 4);
    for (let k = 0; k < nfg; k++) {
      const q = r();
      c.fg.push({
        x: x0 + r() * CH,
        dy: 70 + r() * 90,
        t: q < 0.5 ? 'tall' : q < 0.75 ? 'tuft' : after && q < 0.9 ? 'rape' : 'dandelion',
        v: Math.floor(r() * 3),
        s: 1.2 + r() * 0.7,
        ph: r() * 6,
      });
    }
    c.fg.sort((a, b) => a.dy - b.dy);
    c.near.sort((a, b) => a.dy - b.dy);
    return c;
  };
  function pick(r, after) {
    const q = r();
    if (after && q < 0.25) return 'rape';
    if (q < 0.4) return 'dandelion';
    if (q < 0.65) return 'clover';
    if (q < 0.85) return 'speedwell';
    return 'tuft';
  }

  E3.World = World;
})();
