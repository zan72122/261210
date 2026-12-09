'use strict';
/* WebAudio: all sounds are synthesized. The context is created/resumed inside user gestures
   (pointerdown / pointerup / touchend / click), so the very first tap is heard. */
(function () {
  const E3 = window.E3;
  const A = (E3.audio = {});
  let ctx = null;
  let master = null, sfx = null, bgmBus = null, noiseBuf = null;
  let started = false;
  let windSrc = null, windGain = null, windFilt = null;
  let chargeNodes = null, rumbleNodes = null;
  const bgm = { next: 0, step: 0 };
  let birdNext = 3;

  function ensure() {
    if (ctx) return true;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    try {
      ctx = new AC({ latencyHint: 'interactive' });
    } catch (e) {
      try {
        ctx = new AC();
      } catch (e2) {
        ctx = null;
        return false;
      }
    }
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.knee.value = 12;
    comp.ratio.value = 4;
    comp.attack.value = 0.003;
    comp.release.value = 0.25;
    master = ctx.createGain();
    master.gain.value = 0.9;
    master.connect(comp);
    comp.connect(ctx.destination);
    sfx = ctx.createGain();
    sfx.gain.value = 1;
    sfx.connect(master);
    bgmBus = ctx.createGain();
    bgmBus.gain.value = 0.55;
    bgmBus.connect(master);
    const len = Math.floor(ctx.sampleRate * 2);
    noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return true;
  }

  A.unlock = function () {
    if (!ensure()) return;
    try {
      if (navigator.audioSession && navigator.audioSession.type !== 'playback') navigator.audioSession.type = 'playback';
    } catch (e) {}
    if (ctx.state !== 'running') {
      try {
        const p = ctx.resume();
        if (p && p.catch) p.catch(function () {});
      } catch (e) {}
    }
    try {
      const b = ctx.createBuffer(1, 1, 22050);
      const s = ctx.createBufferSource();
      s.buffer = b;
      s.connect(ctx.destination);
      s.start(0);
    } catch (e) {}
    if (!started) {
      started = true;
      startWind();
      bgm.next = ctx.currentTime + 0.4;
    }
  };
  A.suspend = function () {
    if (ctx && ctx.state === 'running') ctx.suspend().catch(function () {});
  };
  A.isOn = function () {
    return !!ctx && ctx.state === 'running';
  };
  A.ctxState = function () {
    return ctx ? ctx.state : 'none';
  };
  /* test probe: returns a function that reads the current output level */
  A.probe = function () {
    if (!ctx) return null;
    const an = ctx.createAnalyser();
    an.fftSize = 2048;
    master.connect(an);
    const buf = new Float32Array(an.fftSize);
    return function () {
      an.getFloatTimeDomainData(buf);
      let m = 0;
      for (let i = 0; i < buf.length; i++) m = Math.max(m, Math.abs(buf[i]));
      return m;
    };
  };

  function now() {
    return ctx.currentTime + 0.012;
  }
  function out(pan) {
    if (ctx.createStereoPanner && pan) {
      const p = ctx.createStereoPanner();
      p.pan.value = Math.max(-0.8, Math.min(0.8, pan));
      p.connect(sfx);
      return p;
    }
    return sfx;
  }
  function noise(t, dur) {
    const n = ctx.createBufferSource();
    n.buffer = noiseBuf;
    n.loop = true;
    n.start(t, Math.random() * 1.5);
    n.stop(t + dur + 0.05);
    return n;
  }

  /* -------- the "pu!" ---------- size 0..1, pitch Hz */
  A.fart = function (o) {
    if (!ctx) return;
    const s = Math.max(0.1, Math.min(1, o.size));
    const t = now() + (o.delay || 0);
    const vol = (o.vol == null ? 1 : o.vol) * (0.34 + 0.3 * s);
    const dur = 0.09 + 0.18 * s + 0.95 * s * s * s;
    const f0 = o.pitch * (1.12 - 0.42 * s);
    const dest = out(o.pan);

    const osc = ctx.createOscillator();
    osc.type = s < 0.35 ? 'square' : 'sawtooth';
    osc.frequency.setValueAtTime(f0 * 1.35, t);
    osc.frequency.exponentialRampToValueAtTime(f0, t + 0.03 + 0.05 * s);
    osc.frequency.setValueAtTime(f0, t + dur * 0.55);
    osc.frequency.exponentialRampToValueAtTime(f0 * 0.62, t + dur);

    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = 16 + Math.random() * 12 + 8 * (1 - s);
    const lfoG = ctx.createGain();
    lfoG.gain.value = f0 * (0.1 + 0.28 * s);
    lfo.connect(lfoG);
    lfoG.connect(osc.frequency);

    const am = ctx.createGain();
    am.gain.value = 0.68;
    const lfo2 = ctx.createOscillator();
    lfo2.type = 'triangle';
    lfo2.frequency.value = 24 + Math.random() * 22;
    const lfo2G = ctx.createGain();
    lfo2G.gain.value = 0.32 * s;
    lfo2.connect(lfo2G);
    lfo2G.connect(am.gain);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 520 + 900 * (1 - s);
    lp.Q.value = 5;

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.exponentialRampToValueAtTime(vol, t + 0.012);
    env.gain.setValueAtTime(vol, t + dur * 0.7);
    env.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    osc.connect(lp);
    lp.connect(am);
    am.connect(env);
    env.connect(dest);
    osc.start(t);
    lfo.start(t);
    lfo2.start(t);
    const end = t + dur + 0.05;
    osc.stop(end);
    lfo.stop(end);
    lfo2.stop(end);

    // airy "pff" at the start
    const n = noise(t, 0.08 + 0.3 * s);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 700 + 500 * (1 - s);
    bp.Q.value = 0.7;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.0001, t);
    ng.gain.exponentialRampToValueAtTime(0.09 * vol + 0.02, t + 0.01);
    ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.06 + 0.28 * s);
    n.connect(bp);
    bp.connect(ng);
    ng.connect(dest);
  };

  /* -------- the big synchronized one ---------- */
  A.boom = function () {
    if (!ctx) return;
    const pitches = [150, 232, 112, 184];
    for (let i = 0; i < 4; i++) A.fart({ size: 1, pitch: pitches[i], vol: 0.75, delay: i * 0.025, pan: (i - 1.5) * 0.25 });
    const t = now();
    // low thump
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(78, t);
    o.frequency.exponentialRampToValueAtTime(30, t + 0.9);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.75, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.0);
    o.connect(g);
    g.connect(sfx);
    o.start(t);
    o.stop(t + 1.05);
    // whoosh upward
    const n = noise(t, 2.4);
    const lp = ctx.createBiquadFilter();
    lp.type = 'bandpass';
    lp.Q.value = 0.8;
    lp.frequency.setValueAtTime(300, t);
    lp.frequency.exponentialRampToValueAtTime(2600, t + 1.1);
    lp.frequency.exponentialRampToValueAtTime(700, t + 2.3);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.0001, t);
    ng.gain.exponentialRampToValueAtTime(0.3, t + 0.25);
    ng.gain.exponentialRampToValueAtTime(0.0001, t + 2.3);
    n.connect(lp);
    lp.connect(ng);
    ng.connect(sfx);
    // rising sparkle
    const notes = [72, 76, 79, 84, 88, 91, 96];
    notes.forEach(function (m, i) {
      bell(t + 0.35 + i * 0.09, mtof(m), 0.07);
    });
  };

  /* -------- belly charge: a little rising "balloon" squeak ---------- */
  A.chargeStart = function (mul) {
    if (!ctx) return;
    A.chargeStop();
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    o.type = 'triangle';
    const base = 190 * (mul || 1);
    o.frequency.value = base;
    const vib = ctx.createOscillator();
    vib.frequency.value = 7;
    const vg = ctx.createGain();
    vg.gain.value = 5;
    vib.connect(vg);
    vg.connect(o.frequency);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 1400;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.05, t + 0.05);
    o.connect(lp);
    lp.connect(g);
    g.connect(sfx);
    o.start(t);
    vib.start(t);
    chargeNodes = { o: o, vib: vib, vg: vg, g: g, base: base };
  };
  A.chargeSet = function (c) {
    if (!ctx || !chargeNodes) return;
    const t = ctx.currentTime;
    chargeNodes.o.frequency.setTargetAtTime(chargeNodes.base * (1 + 1.3 * c), t, 0.05);
    chargeNodes.vg.gain.setTargetAtTime(4 + 18 * c * c, t, 0.05);
    chargeNodes.g.gain.setTargetAtTime(0.045 + 0.06 * c, t, 0.05);
  };
  A.chargeStop = function () {
    if (!ctx || !chargeNodes) return;
    const n = chargeNodes;
    chargeNodes = null;
    const t = ctx.currentTime;
    n.g.gain.cancelScheduledValues(t);
    n.g.gain.setValueAtTime(Math.max(0.0001, n.g.gain.value), t);
    n.g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
    n.o.stop(t + 0.07);
    n.vib.stop(t + 0.07);
  };

  /* -------- crest: everybody holds their breath ---------- */
  A.rumbleStart = function () {
    if (!ctx) return;
    A.rumbleStop();
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(260, t);
    o.frequency.exponentialRampToValueAtTime(820, t + 2.0);
    const tr = ctx.createOscillator();
    tr.frequency.value = 9;
    const trg = ctx.createGain();
    trg.gain.value = 18;
    tr.connect(trg);
    trg.connect(o.frequency);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.06, t + 0.4);
    o.connect(g);
    g.connect(sfx);
    const n = noise(t, 4);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 160;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.0001, t);
    ng.gain.exponentialRampToValueAtTime(0.25, t + 1.5);
    n.connect(lp);
    lp.connect(ng);
    ng.connect(sfx);
    o.start(t);
    tr.start(t);
    rumbleNodes = { o: o, tr: tr, g: g, n: n, ng: ng };
  };
  A.rumbleStop = function () {
    if (!ctx || !rumbleNodes) return;
    const r = rumbleNodes;
    rumbleNodes = null;
    const t = ctx.currentTime;
    [r.g, r.ng].forEach(function (g) {
      g.gain.cancelScheduledValues(t);
      g.gain.setValueAtTime(Math.max(0.0001, g.gain.value), t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.08);
    });
    r.o.stop(t + 0.1);
    r.tr.stop(t + 0.1);
    try {
      r.n.stop(t + 0.1);
    } catch (e) {}
  };

  /* -------- small things ---------- */
  function mtof(m) {
    return 440 * Math.pow(2, (m - 69) / 12);
  }
  function bell(t, f, v) {
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.value = f;
    const o2 = ctx.createOscillator();
    o2.type = 'sine';
    o2.frequency.value = f * 2.76;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(v, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.1);
    const g2 = ctx.createGain();
    g2.gain.setValueAtTime(0.0001, t);
    g2.gain.exponentialRampToValueAtTime(v * 0.3, t + 0.004);
    g2.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
    o.connect(g);
    o2.connect(g2);
    g.connect(sfx);
    g2.connect(sfx);
    o.start(t);
    o2.start(t);
    o.stop(t + 1.15);
    o2.stop(t + 0.4);
  }
  A.boing = function (size, pan) {
    if (!ctx) return;
    const t = now();
    const s = Math.max(0.2, Math.min(1, size));
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(330, t);
    o.frequency.exponentialRampToValueAtTime(150, t + 0.22);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.16 * s, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
    o.connect(g);
    g.connect(out(pan));
    o.start(t);
    o.stop(t + 0.3);
    const n = noise(t, 0.15);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 380;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.0001, t);
    ng.gain.exponentialRampToValueAtTime(0.3 * s, t + 0.008);
    ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
    n.connect(lp);
    lp.connect(ng);
    ng.connect(sfx);
  };
  A.joy = function () {
    if (!ctx) return;
    const t = now();
    [79, 84, 88, 91, 96, 91, 96, 100].forEach(function (m, i) {
      bell(t + i * 0.11, mtof(m), 0.06);
    });
  };
  A.landed = function () {
    if (!ctx) return;
    const t = now();
    [72, 76, 79, 84].forEach(function (m, i) {
      bell(t + i * 0.07, mtof(m), 0.08);
    });
    bell(t + 0.32, mtof(88), 0.07);
  };
  A.blow = function () {
    if (!ctx) return;
    const t = now();
    const n = noise(t, 0.5);
    const bp = ctx.createBiquadFilter();
    bp.type = 'highpass';
    bp.frequency.value = 3000;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.05, t + 0.05);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
    n.connect(bp);
    bp.connect(g);
    g.connect(sfx);
    bell(t + 0.05, mtof(96), 0.025);
  };
  function chirp(t, pan) {
    const k = 2 + Math.floor(Math.random() * 3);
    const base = 3000 + Math.random() * 1200;
    const dest = out(pan);
    for (let i = 0; i < k; i++) {
      const tt = t + i * (0.09 + Math.random() * 0.04);
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.setValueAtTime(base, tt);
      o.frequency.exponentialRampToValueAtTime(base * 1.45, tt + 0.05);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, tt);
      g.gain.exponentialRampToValueAtTime(0.022, tt + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, tt + 0.07);
      o.connect(g);
      g.connect(dest);
      o.start(tt);
      o.stop(tt + 0.08);
    }
  }

  function startWind() {
    windSrc = ctx.createBufferSource();
    windSrc.buffer = noiseBuf;
    windSrc.loop = true;
    windFilt = ctx.createBiquadFilter();
    windFilt.type = 'bandpass';
    windFilt.frequency.value = 420;
    windFilt.Q.value = 0.6;
    windGain = ctx.createGain();
    windGain.gain.value = 0.0001;
    windSrc.connect(windFilt);
    windFilt.connect(windGain);
    windGain.connect(master);
    windSrc.start();
  }

  /* gentle kalimba loop: C - Am - F - G */
  const CHORDS = [
    [48, 60, 64, 67, 72, 76],
    [45, 57, 60, 64, 69, 72],
    [41, 53, 57, 60, 65, 69],
    [43, 55, 59, 62, 67, 71],
  ];
  const ARP = [1, 3, 2, 4, 3, 5, 4, 3];
  const MEL = [
    [76, -1, 79, -1, 76, 74, 72, -1],
    [72, -1, 76, -1, 74, -1, 72, -1],
    [69, -1, 72, -1, 77, 76, 74, -1],
    [74, -1, 71, -1, 67, -1, -1, -1],
  ];
  function pluck(t, f, v) {
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.value = f;
    const o2 = ctx.createOscillator();
    o2.type = 'sine';
    o2.frequency.value = f * 3.02;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(v, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.85);
    const g2 = ctx.createGain();
    g2.gain.setValueAtTime(0.0001, t);
    g2.gain.exponentialRampToValueAtTime(v * 0.22, t + 0.004);
    g2.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
    o.connect(g);
    o2.connect(g2);
    g.connect(bgmBus);
    g2.connect(bgmBus);
    o.start(t);
    o2.start(t);
    o.stop(t + 0.9);
    o2.stop(t + 0.15);
  }
  function bass(t, f) {
    const o = ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.value = f;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.09, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);
    o.connect(g);
    g.connect(bgmBus);
    o.start(t);
    o.stop(t + 0.6);
  }
  A.setBgm = function (level) {
    if (!ctx) return;
    bgmBus.gain.setTargetAtTime(0.55 * level, ctx.currentTime, 0.25);
  };

  /* called every frame */
  A.tick = function (st) {
    if (!ctx || !started || ctx.state !== 'running') return;
    const t = ctx.currentTime;
    // wind follows speed / flight
    if (windGain) {
      windGain.gain.setTargetAtTime(0.012 + 0.07 * st.wind, t, 0.3);
      windFilt.frequency.setTargetAtTime(380 + 900 * st.wind, t, 0.3);
    }
    // music (eighth = 0.3s)
    if (bgm.next < t) bgm.next = t + 0.05;
    while (bgm.next < t + 0.25) {
      const step = bgm.step;
      const bar = Math.floor(step / 8) % 4;
      const e = step % 8;
      const ch = CHORDS[bar];
      if (e === 0 || e === 4) bass(bgm.next, mtof(ch[0]));
      pluck(bgm.next, mtof(ch[ARP[e]]), 0.045);
      const phrase = Math.floor(step / 32) % 2;
      if (phrase === 1) {
        const m = MEL[bar][e];
        if (m > 0) pluck(bgm.next, mtof(m + 12), 0.035);
      }
      bgm.step++;
      bgm.next += 0.3;
    }
    // birds in the meadow
    if (t > birdNext) {
      chirp(t + 0.02, Math.random() * 1.2 - 0.6);
      birdNext = t + 3 + Math.random() * 6;
    }
  };
})();
