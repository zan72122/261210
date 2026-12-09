'use strict';
// WebAudio だけで作る効果音。最初のタッチで確実に鳴らすため、
// pointerdown / touchend / click のどれでも unlock() を呼ぶ。
const SFX = (() => {
  let ctx = null, master = null, noiseBuf = null, kicked = false;
  let ambGain = null, ambOn = false;
  const R = Math.random;

  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {}
      try { ctx = new AC({ latencyHint: 'interactive' }); } catch (e) { ctx = new AC(); }
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -16; comp.knee.value = 12; comp.ratio.value = 4;
      comp.attack.value = 0.003; comp.release.value = 0.25;
      master = ctx.createGain(); master.gain.value = 0.9;
      master.connect(comp); comp.connect(ctx.destination);
      const len = Math.floor(ctx.sampleRate * 2);
      noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      let b = 0;
      for (let i = 0; i < len; i++) { const w = R() * 2 - 1; b = 0.97 * b + 0.03 * w; d[i] = w * 0.6 + b * 2.5; }
    }
    return ctx;
  }

  function unlock() {
    const c = ensure();
    if (!c) return;
    if (c.state !== 'running') { try { c.resume(); } catch (e) {} }
    if (!kicked) {
      kicked = true;
      try {
        const b = c.createBuffer(1, 1, 22050);
        const s = c.createBufferSource(); s.buffer = b; s.connect(c.destination); s.start(0);
      } catch (e) {}
    }
    if (!ambOn) startAmbience();
  }

  function ready() { return !!ctx; }
  function now() { return ctx.currentTime + 0.004; }

  function env(g, t, a, peak, hold, rel) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.setValueAtTime(peak, t + a + hold);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + hold + rel);
  }

  function noiseSrc(t, dur) {
    const s = ctx.createBufferSource(); s.buffer = noiseBuf;
    s.loop = true; s.start(t, R() * 1.5); s.stop(t + dur + 0.05);
    return s;
  }

  // ---- おなら：ぷっ／ぷぅ〜／ぷりっ（かわいく、低すぎず）
  function fart(power) {
    if (!ctx) return;
    power = power == null ? 1 : power;
    const t = now();
    const big = power > 1.5;
    const dur = big ? 0.85 + R() * 0.25 : 0.14 + R() * 0.16 + power * 0.14;
    const base = big ? 78 + R() * 14 : 112 + R() * 70 - power * 18;
    const o = ctx.createOscillator(); o.type = 'sawtooth';
    o.frequency.setValueAtTime(base * 1.25, t);
    o.frequency.exponentialRampToValueAtTime(base, t + Math.min(0.06, dur * 0.3));
    const endF = R() < 0.55 ? base * (1.35 + R() * 0.5) : base * (0.75 + R() * 0.1);
    o.frequency.setValueAtTime(base * (0.95 + R() * 0.1), t + dur * 0.6);
    o.frequency.exponentialRampToValueAtTime(endF, t + dur);
    // びびび…という震え
    const lfo = ctx.createOscillator(); lfo.type = 'triangle';
    lfo.frequency.setValueAtTime(22 + R() * 16, t);
    lfo.frequency.linearRampToValueAtTime(30 + R() * 20, t + dur);
    const lg = ctx.createGain(); lg.gain.value = 0.45;
    const am = ctx.createGain(); am.gain.value = 0.55;
    lfo.connect(lg); lg.connect(am.gain);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass';
    lp.frequency.setValueAtTime(big ? 650 : 900, t);
    lp.frequency.exponentialRampToValueAtTime(big ? 380 : 520, t + dur);
    lp.Q.value = 5;
    const g = ctx.createGain();
    const vol = big ? 0.62 : 0.42 + power * 0.08;
    env(g, t, 0.012, vol, dur * 0.65, dur * 0.35);
    o.connect(am); am.connect(lp); lp.connect(g); g.connect(master);
    // 息っぽい成分
    const n = noiseSrc(t, dur);
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 420; bp.Q.value = 1.2;
    const ng = ctx.createGain(); env(ng, t, 0.01, big ? 0.12 : 0.07, dur * 0.5, dur * 0.4);
    n.connect(bp); bp.connect(ng); ng.connect(master);
    o.start(t); lfo.start(t); o.stop(t + dur + 0.05); lfo.stop(t + dur + 0.05);
    // 少し遅れて水面の泡の音
    bubbles(big ? 12 : 3 + Math.floor(power * 3), t + dur * 0.4, big ? 1.4 : 0.6);
  }

  // ---- ぽこぽこ（泡）
  function bubbles(n, t0, spread) {
    if (!ctx) return;
    t0 = t0 || now();
    for (let i = 0; i < n; i++) {
      const t = t0 + R() * (spread || 0.5);
      const f = 380 + R() * 500;
      const o = ctx.createOscillator(); o.type = 'sine';
      o.frequency.setValueAtTime(f, t);
      o.frequency.exponentialRampToValueAtTime(f * (2 + R()), t + 0.06);
      const g = ctx.createGain(); env(g, t, 0.005, 0.07 + R() * 0.06, 0.01, 0.06);
      o.connect(g); g.connect(master); o.start(t); o.stop(t + 0.1);
    }
  }

  // ---- 蓮がひらく「ぽん」＋小さな鈴
  const SCALE = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.5, 1567.98, 1760];
  function pon(step, vol, t) {
    if (!ctx) return;
    t = t || now(); vol = vol == null ? 1 : vol;
    const o = ctx.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(520, t);
    o.frequency.exponentialRampToValueAtTime(190, t + 0.07);
    const g = ctx.createGain(); env(g, t, 0.003, 0.22 * vol, 0.01, 0.09);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + 0.15);
    const f = SCALE[Math.max(0, Math.min(SCALE.length - 1, step | 0))];
    [[1, 0.09], [2.01, 0.035], [2.76, 0.02]].forEach(([m, a]) => {
      const b = ctx.createOscillator(); b.type = 'sine'; b.frequency.value = f * m;
      const bg = ctx.createGain(); env(bg, t + 0.02, 0.004, a * vol, 0.02, 1.3);
      b.connect(bg); bg.connect(master); b.start(t + 0.02); b.stop(t + 1.5);
    });
  }

  // ---- アマガエル「けろけろ」
  function croak(pitch, t) {
    if (!ctx) return;
    t = t || now(); pitch = pitch || 1;
    const n = 3 + Math.floor(R() * 3);
    for (let i = 0; i < n; i++) {
      const tt = t + i * (0.1 + R() * 0.02);
      const o = ctx.createOscillator(); o.type = 'square';
      o.frequency.setValueAtTime(210 * pitch, tt);
      o.frequency.linearRampToValueAtTime(260 * pitch, tt + 0.05);
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1500 * pitch; bp.Q.value = 3;
      const g = ctx.createGain(); env(g, tt, 0.006, 0.2, 0.02, 0.035);
      o.connect(bp); bp.connect(g); g.connect(master); o.start(tt); o.stop(tt + 0.09);
    }
  }

  // ---- ちゃぷ（カエルの着地・水しぶき）
  function plop(vol) {
    if (!ctx) return;
    const t = now(); vol = vol || 1;
    const o = ctx.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(700, t); o.frequency.exponentialRampToValueAtTime(240, t + 0.08);
    const g = ctx.createGain(); env(g, t, 0.004, 0.16 * vol, 0.01, 0.08);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + 0.14);
    const n = noiseSrc(t, 0.12);
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 1800;
    const ng = ctx.createGain(); env(ng, t, 0.003, 0.05 * vol, 0.01, 0.07);
    n.connect(hp); hp.connect(ng); ng.connect(master);
  }

  // ---- 水をなでる「しゃら」
  let lastSwish = 0;
  function swish(strength) {
    if (!ctx) return;
    const t = now();
    if (t - lastSwish < 0.12) return;
    lastSwish = t;
    const dur = 0.25;
    const n = noiseSrc(t, dur);
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.4;
    bp.frequency.setValueAtTime(500, t); bp.frequency.exponentialRampToValueAtTime(1300, t + dur);
    const g = ctx.createGain(); env(g, t, 0.03, 0.05 + 0.06 * Math.min(1, strength || 0.5), 0.05, 0.16);
    n.connect(bp); bp.connect(g); g.connect(master);
  }

  // ---- 小鳥
  function chirp(t) {
    if (!ctx) return;
    t = t || now();
    const n = 2 + Math.floor(R() * 3), f0 = 2600 + R() * 1400;
    for (let i = 0; i < n; i++) {
      const tt = t + i * (0.09 + R() * 0.05);
      const o = ctx.createOscillator(); o.type = 'sine';
      o.frequency.setValueAtTime(f0, tt);
      o.frequency.exponentialRampToValueAtTime(f0 * (1.25 + R() * 0.3), tt + 0.05);
      o.frequency.exponentialRampToValueAtTime(f0 * 0.9, tt + 0.08);
      const g = ctx.createGain(); env(g, tt, 0.006, 0.035, 0.03, 0.04);
      o.connect(g); g.connect(master); o.start(tt); o.stop(tt + 0.12);
    }
  }

  // ---- 池全体が咲くときの「ざぁっ」と和音
  function bigWave() {
    if (!ctx) return;
    const t = now();
    const n = noiseSrc(t, 2.4);
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 0.8;
    bp.frequency.setValueAtTime(220, t); bp.frequency.exponentialRampToValueAtTime(1600, t + 1.6);
    const g = ctx.createGain(); env(g, t, 0.25, 0.12, 0.6, 1.4);
    n.connect(bp); bp.connect(g); g.connect(master);
  }
  function chord() {
    if (!ctx) return;
    const t = now();
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2200;
    lp.connect(master);
    [261.63, 329.63, 392, 523.25, 659.25, 783.99].forEach((f, i) => {
      [0, 1.5].forEach((det) => {
        const o = ctx.createOscillator(); o.type = i < 2 ? 'triangle' : 'sine';
        o.frequency.value = f; o.detune.value = det ? 6 : -4;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.028, t + 1.4 + i * 0.12);
        g.gain.setValueAtTime(0.028, t + 3.2);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 7.5);
        o.connect(g); g.connect(lp); o.start(t); o.stop(t + 7.6);
      });
    });
  }

  // ---- 環境音：さざなみ
  function startAmbience() {
    if (!ctx || ambOn) return;
    ambOn = true;
    const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 520;
    ambGain = ctx.createGain(); ambGain.gain.value = 0.0001;
    ambGain.gain.setTargetAtTime(0.03, ctx.currentTime, 1.5);
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.17;
    const lg = ctx.createGain(); lg.gain.value = 0.012;
    lfo.connect(lg); lg.connect(ambGain.gain);
    s.connect(lp); lp.connect(ambGain); ambGain.connect(master);
    s.start(); lfo.start();
  }

  function suspend() { if (ctx && ctx.state === 'running') { try { ctx.suspend(); } catch (e) {} } }
  function resume() { if (ctx && ctx.state !== 'running') { try { ctx.resume(); } catch (e) {} } }

  function state() { return ctx ? ctx.state : 'none'; }
  return { unlock, ready, state, fart, bubbles, pon, croak, plop, swish, chirp, bigWave, chord, suspend, resume };
})();
