'use strict';
// WebAudio：おならの音をその場で合成する。外部ファイルは使わない。
const Snd = (() => {
  let ctx = null, bus = null, comp = null, master = null;
  let noiseBuf = null, jitBuf = null, crackBuf = null, clapBuf = null;
  let offset = null;

  function build() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    try { ctx = new AC({ latencyHint: 'interactive' }); } catch (e) {
      try { ctx = new AC(); } catch (e2) { ctx = null; return false; }
    }
    comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16; comp.knee.value = 12; comp.ratio.value = 4.5;
    comp.attack.value = 0.003; comp.release.value = 0.22;
    master = ctx.createGain(); master.gain.value = 0.92;
    comp.connect(master); master.connect(ctx.destination);
    bus = ctx.createGain(); bus.gain.value = 1; bus.connect(comp);
    noiseBuf = makeNoise(2.0);
    jitBuf = makeJitter();
    crackBuf = makeCrackle();
    clapBuf = makeApplause();
    try {
      // 野外ステージらしい短い残響
      const conv = ctx.createConvolver(); conv.buffer = makeIR(1.6);
      const send = ctx.createGain(); send.gain.value = 0.18;
      bus.connect(send); send.connect(conv); conv.connect(comp);
    } catch (e) { /* 残響なしでも動く */ }
    return true;
  }

  // ---------- 音の素材 ----------
  function makeNoise(sec) {
    const sr = ctx.sampleRate, n = Math.floor(sr * sec), b = ctx.createBuffer(1, n, sr), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }
  // 低い周波数でゆらぐ値（おならの「ぶるぶる」感）
  function makeJitter() {
    const sr = ctx.sampleRate, n = sr * 2, b = ctx.createBuffer(1, n, sr), d = b.getChannelData(0);
    const K = 76, pts = [];
    for (let i = 0; i < K; i++) pts.push(Math.random() * 2 - 1);
    pts.push(pts[0]);
    for (let i = 0; i < n; i++) {
      const f = i / n * K, k = Math.floor(f), fr = f - k, w = (1 - Math.cos(fr * Math.PI)) / 2;
      d[i] = pts[k] * (1 - w) + pts[k + 1] * w;
    }
    return b;
  }
  function makeIR(sec) {
    const sr = ctx.sampleRate, n = Math.floor(sr * sec), b = ctx.createBuffer(2, n, sr);
    const pre = Math.floor(sr * 0.012);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c);
      for (let i = 0; i < n; i++) {
        const x = i / n;
        d[i] = (Math.random() * 2 - 1) * Math.pow(1 - x, 3.4) * (i < pre ? i / pre : 1);
      }
    }
    return b;
  }
  function makeCrackle() {
    const sr = ctx.sampleRate, n = Math.floor(sr * 1.4), b = ctx.createBuffer(1, n, sr), d = b.getChannelData(0);
    for (let k = 0; k < 170; k++) {
      const len = 60 + Math.floor(Math.random() * 200);
      const pos = Math.floor(Math.pow(Math.random(), 0.8) * (n - len - 1));
      const a = 0.3 + Math.random() * 0.7;
      for (let i = 0; i < len; i++) d[pos + i] += (Math.random() * 2 - 1) * a * Math.exp(-i / (len * 0.18));
    }
    return b;
  }
  function makeApplause() {
    const sr = ctx.sampleRate, sec = 3.6, n = Math.floor(sr * sec), b = ctx.createBuffer(2, n, sr);
    const Lc = b.getChannelData(0), Rc = b.getChannelData(1);
    const env = (t) => t < 0.3 ? t / 0.3 : (t < 1.9 ? 1 : Math.max(0, 1 - (t - 1.9) / 1.6));
    let made = 0, tries = 0;
    while (made < 700 && tries < 6000) {
      tries++;
      const t = Math.random() * sec;
      if (Math.random() > env(t)) continue;
      made++;
      const pos = Math.floor(t * sr), len = Math.floor(sr * (0.006 + Math.random() * 0.012));
      const a = 0.12 + Math.random() * 0.3, pan = Math.random();
      let prev = 0;
      for (let i = 0; i < len && pos + i < n; i++) {
        const x = Math.random() * 2 - 1, y = x - prev * 0.7; prev = x;
        const v = y * a * Math.exp(-i / (len * 0.3));
        Lc[pos + i] += v * (1 - pan * 0.7);
        Rc[pos + i] += v * (0.3 + pan * 0.7);
      }
    }
    return b;
  }

  // ---------- 起動 ----------
  function unlock() {
    if (!ctx && !build()) return;
    try { if (navigator.audioSession && navigator.audioSession.type !== 'playback') navigator.audioSession.type = 'playback'; } catch (e) {}
    if (ctx.state !== 'running') {
      try { const p = ctx.resume(); if (p && p.catch) p.catch(() => {}); } catch (e) {}
      try {
        const s = ctx.createBufferSource();
        s.buffer = ctx.createBuffer(1, 1, ctx.sampleRate);
        s.connect(ctx.destination); s.start(0);
      } catch (e) {}
    }
  }
  function ready() { return !!ctx && ctx.state === 'running'; }
  function alive() { return !!ctx && ctx.state !== 'closed'; }
  function suspend() { if (ctx && ctx.state === 'running') { try { ctx.suspend(); } catch (e) {} } }

  // 画面の時計（秒）と音の時計を合わせる
  function sync(t) {
    if (!ready()) { offset = null; return; }
    const m = ctx.currentTime - t;
    if (offset === null || Math.abs(m - offset) > 0.12) offset = m;
    else offset += (m - offset) * 0.03;
  }
  function when(t) {
    if (offset === null) return ctx.currentTime + 0.01;
    return Math.max(ctx.currentTime + 0.004, t + offset);
  }
  function outNode(pan) {
    if (pan && ctx.createStereoPanner) {
      const p = ctx.createStereoPanner();
      p.pan.value = clamp(pan, -1, 1);
      p.connect(bus);
      return p;
    }
    return bus;
  }
  function cleanup(src, nodes) {
    src.onended = () => { for (const x of nodes) { try { x.disconnect(); } catch (e) {} } };
  }

  // ---------- おなら ----------
  // freq: 音の高さ / dur: 長さ / vol: 大きさ / rasp: ぶるぶる度(0..1)
  function toot(t, freq, dur, vol, pan, rasp, force) {
    if (!(force ? alive() : ready())) return null;
    if (rasp === undefined) rasp = 0.5;
    const t0 = when(t), t1 = t0 + dur, tEnd = t1 + 0.14;
    const dest = outNode(pan);
    const kill = ctx.createGain(); kill.connect(dest);

    const o = ctx.createOscillator(); o.type = 'sawtooth';
    const fq = o.frequency;
    fq.setValueAtTime(freq * 1.06, t0);
    fq.exponentialRampToValueAtTime(freq, t0 + 0.05);
    fq.setValueAtTime(freq, t0 + dur * 0.7);
    fq.exponentialRampToValueAtTime(freq * 0.82, t1);

    const jit = ctx.createBufferSource(); jit.buffer = jitBuf; jit.loop = true;
    jit.playbackRate.value = 0.7 + Math.random() * 0.6;
    const jg = ctx.createGain(); jg.gain.value = freq * (0.016 + 0.03 * rasp);
    jit.connect(jg); jg.connect(fq);

    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass';
    const fc = clamp(freq * 5, 700, 8000);
    lp.frequency.setValueAtTime(fc * 1.3, t0);
    lp.frequency.exponentialRampToValueAtTime(fc * 0.62, t1);
    lp.Q.value = 2.2;

    const am = ctx.createGain(); am.gain.value = 0.68;
    const lfo = ctx.createOscillator(); lfo.type = 'triangle';
    lfo.frequency.value = 19 + Math.random() * 14;
    const lg = ctx.createGain(); lg.gain.value = 0.16 + 0.22 * rasp;
    lfo.connect(lg); lg.connect(am.gain);

    const env = ctx.createGain(); const g = env.gain;
    g.setValueAtTime(0, t0);
    g.linearRampToValueAtTime(vol, t0 + 0.014);
    g.linearRampToValueAtTime(vol * 0.85, t0 + dur * 0.45);
    g.linearRampToValueAtTime(vol * 0.6, t0 + dur * 0.85);
    g.linearRampToValueAtTime(0, t1);
    o.connect(lp); lp.connect(am); am.connect(env); env.connect(kill);

    // 息の「ぷしゅ」
    const n = ctx.createBufferSource(); n.buffer = noiseBuf; n.loop = true;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass';
    bp.frequency.value = clamp(400 + freq * 2.5, 500, 4500); bp.Q.value = 0.9;
    const ng = ctx.createGain(); const h = ng.gain;
    h.setValueAtTime(0, t0);
    h.linearRampToValueAtTime(vol * 0.11, t0 + 0.02);
    h.linearRampToValueAtTime(vol * 0.05, t0 + dur * 0.6);
    h.linearRampToValueAtTime(vol * 0.16, t1 - Math.min(0.03, dur * 0.1));
    h.linearRampToValueAtTime(0, t1 + 0.08);
    n.connect(bp); bp.connect(ng); ng.connect(kill);

    o.start(t0); jit.start(t0, Math.random()); lfo.start(t0); n.start(t0, Math.random() * 1.5);
    o.stop(tEnd); jit.stop(tEnd); lfo.stop(tEnd); n.stop(tEnd);
    const nodes = [o, jit, jg, lp, am, lfo, lg, env, n, bp, ng, kill];
    if (dest !== bus) nodes.push(dest);
    cleanup(o, nodes);
    return {
      t0,
      cancel() { try { kill.gain.setTargetAtTime(0, ctx.currentTime, 0.012); } catch (e) {} }
    };
  }

  // おなかに空気をためる「すぅー」
  function breath(pan) {
    if (!ready()) return null;
    const c = ctx.currentTime, dest = outNode(pan);
    const n = ctx.createBufferSource(); n.buffer = noiseBuf; n.loop = true;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 480; bp.Q.value = 1.4;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, c); g.gain.linearRampToValueAtTime(0.04, c + 0.06);
    n.connect(bp); bp.connect(g); g.connect(dest);
    n.start(c, Math.random() * 1.5);
    let stopped = false;
    return {
      set(f) {
        if (stopped) return;
        const c2 = ctx.currentTime;
        bp.frequency.setTargetAtTime(450 + f * 1700, c2, 0.06);
        g.gain.setTargetAtTime(0.03 + f * 0.07, c2, 0.06);
      },
      stop() {
        if (stopped) return;
        stopped = true;
        const c2 = ctx.currentTime;
        try { g.gain.cancelScheduledValues(c2); g.gain.setTargetAtTime(0, c2, 0.025); n.stop(c2 + 0.2); } catch (e) {}
        const nodes = [n, bp, g]; if (dest !== bus) nodes.push(dest);
        cleanup(n, nodes);
      }
    };
  }

  // フィナーレ前にみんなで大きく吸いこむ音
  function inhale(t, dur) {
    if (!ready()) return;
    const t0 = when(t), dest = bus;
    const n = ctx.createBufferSource(); n.buffer = noiseBuf; n.loop = true;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.1;
    bp.frequency.setValueAtTime(260, t0); bp.frequency.exponentialRampToValueAtTime(1900, t0 + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(0.2, t0 + dur - 0.06); g.gain.linearRampToValueAtTime(0, t0 + dur);
    n.connect(bp); bp.connect(g); g.connect(dest);
    n.start(t0); n.stop(t0 + dur + 0.05);
    cleanup(n, [n, bp, g]);
  }

  function thump(t0, f0, f1, dur, vol, dest) {
    const o = ctx.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(f0, t0); o.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(dest); o.start(t0); o.stop(t0 + dur + 0.02);
    cleanup(o, [o, g]);
  }
  function noiseHit(t0, type, freq, q, dur, vol, dest) {
    const n = ctx.createBufferSource(); n.buffer = noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    n.connect(f); f.connect(g); g.connect(dest);
    n.start(t0, Math.random() * 1.5); n.stop(t0 + dur + 0.02);
    cleanup(n, [n, f, g]);
  }

  // 足音
  function step(t, weight, pan) {
    if (!ready()) return;
    const t0 = when(t), dest = outNode(pan);
    thump(t0, 150 / weight, 70 / weight, 0.09, 0.09 * Math.min(1.6, weight), dest);
    noiseHit(t0, 'lowpass', 900, 0.7, 0.04, 0.025, dest);
  }
  // 楽屋のドア
  function door(t, pan) {
    if (!ready()) return;
    const t0 = when(t), dest = outNode(pan);
    noiseHit(t0, 'bandpass', 2600, 3, 0.03, 0.08, dest);
    thump(t0 + 0.04, 210, 120, 0.08, 0.07, dest);
    noiseHit(t0 + 0.07, 'bandpass', 1800, 4, 0.05, 0.05, dest);
  }
  // 照明がつく「ガシャン」
  function lightsOn(t) {
    if (!ready()) return;
    const t0 = when(t);
    thump(t0, 90, 45, 0.35, 0.35, bus);
    noiseHit(t0, 'bandpass', 1400, 1.2, 0.12, 0.22, bus);
    noiseHit(t0 + 0.09, 'bandpass', 2200, 2, 0.08, 0.12, bus);
  }
  // 花火の打ち上げ音
  function whistle(t, dur, pan) {
    if (!ready()) return;
    const t0 = when(t), dest = outNode(pan);
    const o = ctx.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(620, t0); o.frequency.exponentialRampToValueAtTime(1500, t0 + dur);
    const v = ctx.createOscillator(); v.frequency.value = 13;
    const vg = ctx.createGain(); vg.gain.value = 22; v.connect(vg); vg.connect(o.frequency);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(0.035, t0 + 0.08);
    g.gain.linearRampToValueAtTime(0.022, t0 + dur * 0.8); g.gain.linearRampToValueAtTime(0, t0 + dur);
    o.connect(g); g.connect(dest);
    o.start(t0); v.start(t0); o.stop(t0 + dur + 0.02); v.stop(t0 + dur + 0.02);
    const nodes = [o, v, vg, g]; if (dest !== bus) nodes.push(dest);
    cleanup(o, nodes);
  }
  // 花火の「ドン」とパチパチ
  function boom(t, size, pan) {
    if (!ready()) return;
    const t0 = when(t), dest = outNode(pan);
    const n = ctx.createBufferSource(); n.buffer = noiseBuf;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 0.7;
    lp.frequency.setValueAtTime(1500, t0); lp.frequency.exponentialRampToValueAtTime(110, t0 + 1.2);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.6 * size, t0 + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.8);
    n.connect(lp); lp.connect(g); g.connect(dest);
    n.start(t0, Math.random() * 0.1); n.stop(t0 + 1.85);
    thump(t0, 95, 38, 0.6, 0.7 * size, dest);
    const c = ctx.createBufferSource(); c.buffer = crackBuf;
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 1800;
    const cg = ctx.createGain(); cg.gain.value = 0.2 * size;
    c.connect(hp); hp.connect(cg); cg.connect(dest);
    c.start(t0 + 0.3);
    const nodes = [n, lp, g, c, hp, cg]; if (dest !== bus) nodes.push(dest);
    cleanup(c, nodes);
  }
  // 拍手
  function applause(t, vol) {
    if (!ready()) return;
    const t0 = when(t);
    const s = ctx.createBufferSource(); s.buffer = clapBuf;
    const g = ctx.createGain(); g.gain.value = vol || 0.5;
    s.connect(g); g.connect(bus); s.start(t0);
    cleanup(s, [s, g]);
  }

  return { unlock, ready, alive, suspend, sync, toot, breath, inhale, step, door, lightsOn, whistle, boom, applause,
    get ctx() { return ctx; } };
})();
