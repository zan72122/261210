// e08 sound: everything is synthesized with WebAudio (no files).
(function () {
  'use strict';
  var A = {};
  var ctx = null, master = null, noiseBuf = null;
  var ambGain = null, lastRustle = 0, chargeV = null;

  function now() { return ctx.currentTime + 0.005; }
  function rnd(a, b) { return a + Math.random() * (b - a); }

  A.ready = function () { return !!ctx && ctx.state === 'running'; };

  // Called from every user-gesture event. Creates/resumes the context and
  // plays a 1-sample silent buffer (the iOS Safari unlock trick).
  A.unlock = function () {
    try {
      if (!ctx) {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        ctx = new AC();
        master = ctx.createGain();
        master.gain.value = 0.9;
        var comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -16; comp.knee.value = 12; comp.ratio.value = 4;
        comp.attack.value = 0.004; comp.release.value = 0.25;
        master.connect(comp); comp.connect(ctx.destination);
        var len = Math.floor(ctx.sampleRate * 2);
        noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
        var d = noiseBuf.getChannelData(0);
        // slightly pinkish noise (one-pole lowpass mixed with white)
        var p = 0;
        for (var i = 0; i < len; i++) { var w = Math.random() * 2 - 1; p = p * 0.9 + w * 0.1; d[i] = w * 0.45 + p * 1.6; }
        startAmbient();
      }
      if (ctx.state !== 'running' && ctx.resume) ctx.resume();
      var b = ctx.createBuffer(1, 1, 22050);
      var s = ctx.createBufferSource(); s.buffer = b; s.connect(ctx.destination); s.start(0);
    } catch (e) { /* ignore */ }
  };

  A.suspend = function () { if (ctx && ctx.state === 'running' && ctx.suspend) ctx.suspend(); };
  A.resume = function () { if (ctx && ctx.state !== 'running' && ctx.resume) ctx.resume(); };

  function noiseSrc(rate) {
    var s = ctx.createBufferSource();
    s.buffer = noiseBuf; s.loop = true;
    s.playbackRate.value = rate || 1;
    return s;
  }

  // soft autumn wind bed, always on (very quiet)
  function startAmbient() {
    var n = noiseSrc(0.5);
    var lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 380; lp.Q.value = 0.5;
    ambGain = ctx.createGain(); ambGain.gain.value = 0.035;
    var lfo = ctx.createOscillator(); lfo.frequency.value = 0.09;
    var lg = ctx.createGain(); lg.gain.value = 0.018;
    lfo.connect(lg); lg.connect(ambGain.gain);
    n.connect(lp); lp.connect(ambGain); ambGain.connect(master);
    n.start(); lfo.start();
  }

  // The star of the show. power 0..1
  A.fart = function (power) {
    if (!ctx) return;
    var t = now();
    var dur = 0.11 + power * 0.8 + rnd(0, 0.08);
    var f0 = 150 - power * 60 + rnd(-18, 18);
    var osc = ctx.createOscillator(); osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(f0 * 1.25, t);
    osc.frequency.exponentialRampToValueAtTime(f0, t + 0.04);
    if (power > 0.55) {
      // long one wobbles and squeaks up at the very end: "ぷぅ〜〜っ"
      osc.frequency.linearRampToValueAtTime(f0 * 0.78, t + dur * 0.75);
      osc.frequency.linearRampToValueAtTime(f0 * 1.35, t + dur);
    } else {
      osc.frequency.linearRampToValueAtTime(f0 * 0.8, t + dur);
    }
    var lfo = ctx.createOscillator(); lfo.type = 'triangle';
    lfo.frequency.value = rnd(20, 34);
    var lfoG = ctx.createGain(); lfoG.gain.value = f0 * 0.22;
    lfo.connect(lfoG); lfoG.connect(osc.frequency);

    var am = ctx.createGain(); am.gain.value = 0.75;
    var lfo2 = ctx.createOscillator(); lfo2.type = 'sine'; lfo2.frequency.value = rnd(7, 15);
    var lfo2g = ctx.createGain(); lfo2g.gain.value = 0.25;
    lfo2.connect(lfo2g); lfo2g.connect(am.gain);

    var lp = ctx.createBiquadFilter(); lp.type = 'lowpass';
    lp.frequency.setValueAtTime(900 + power * 300, t);
    lp.frequency.linearRampToValueAtTime(500, t + dur);
    lp.Q.value = 5;

    var g = ctx.createGain();
    var vol = 0.55 + power * 0.25;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
    g.gain.setValueAtTime(vol, t + dur * 0.7);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.06);

    osc.connect(lp); lp.connect(am); am.connect(g); g.connect(master);

    // breathy air part
    var n = noiseSrc(1);
    var bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 500; bp.Q.value = 1.2;
    var ng = ctx.createGain();
    ng.gain.setValueAtTime(0.0001, t);
    ng.gain.exponentialRampToValueAtTime(0.18 + power * 0.12, t + 0.02);
    ng.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.1);
    n.connect(bp); bp.connect(ng); ng.connect(master);

    var end = t + dur + 0.2;
    osc.start(t); lfo.start(t); lfo2.start(t); n.start(t, Math.random());
    osc.stop(end); lfo.stop(end); lfo2.stop(end); n.stop(end);
  };

  // "んん〜" squeeze while holding. returns nothing; use setCharge / endCharge.
  A.startCharge = function () {
    if (!ctx) return;
    A.endCharge();
    var t = now();
    var o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = 210;
    var trem = ctx.createOscillator(); trem.frequency.value = 6;
    var tg = ctx.createGain(); tg.gain.value = 0.02;
    var lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 700;
    var g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.05, t + 0.15);
    trem.connect(tg); tg.connect(g.gain);
    o.connect(lp); lp.connect(g); g.connect(master);
    o.start(t); trem.start(t);
    chargeV = { o: o, trem: trem, g: g };
  };
  A.setCharge = function (c) {
    if (!chargeV) return;
    var t = ctx.currentTime;
    chargeV.o.frequency.setTargetAtTime(210 + c * 170, t, 0.05);
    chargeV.trem.frequency.setTargetAtTime(6 + c * 10, t, 0.05);
  };
  A.endCharge = function () {
    if (!chargeV) return;
    var t = ctx.currentTime, v = chargeV;
    v.g.gain.cancelScheduledValues(t);
    v.g.gain.setValueAtTime(Math.max(0.0001, v.g.gain.value), t);
    v.g.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
    v.o.stop(t + 0.08); v.trem.stop(t + 0.08);
    chargeV = null;
  };

  // gust of wind; size 0..1+, dur seconds
  A.whoosh = function (size, dur, delay) {
    if (!ctx) return;
    var t = now() + (delay || 0);
    dur = dur || (0.6 + size * 0.6);
    var n = noiseSrc(1);
    var bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 0.9;
    bp.frequency.setValueAtTime(300, t);
    bp.frequency.exponentialRampToValueAtTime(900 + size * 700, t + dur * 0.35);
    bp.frequency.exponentialRampToValueAtTime(350, t + dur);
    var g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.12 + size * 0.22, t + dur * 0.3);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    n.connect(bp); bp.connect(g); g.connect(master);
    n.start(t, Math.random()); n.stop(t + dur + 0.05);
  };

  // dry leaves landing "かさっ"
  A.rustle = function (vol) {
    if (!ctx) return;
    var tt = ctx.currentTime;
    if (tt - lastRustle < 0.035) return;
    lastRustle = tt;
    var t = now();
    var d = rnd(0.05, 0.12);
    var n = noiseSrc(rnd(0.8, 1.4));
    var hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = rnd(1800, 3200);
    var g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime((vol || 0.08) + Math.random() * 0.03, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    n.connect(hp); hp.connect(g); g.connect(master);
    n.start(t, Math.random() * 1.5); n.stop(t + d + 0.02);
  };

  // soft "ぽふっ" into a leaf pile
  A.plop = function (vol) {
    if (!ctx) return;
    var t = now();
    var n = noiseSrc(0.7);
    var lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(1600, t);
    lp.frequency.exponentialRampToValueAtTime(300, t + 0.25);
    var g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol || 0.3, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
    n.connect(lp); lp.connect(g); g.connect(master);
    n.start(t, Math.random()); n.stop(t + 0.35);
  };

  // sparrow "ちゅん"
  A.chirp = function (vol, delay) {
    if (!ctx) return;
    var t = now() + (delay || 0);
    var notes = Math.random() < 0.5 ? 1 : 2;
    for (var i = 0; i < notes; i++) {
      var tt = t + i * rnd(0.09, 0.13);
      var o = ctx.createOscillator(); o.type = 'sine';
      var f = rnd(3600, 4600);
      o.frequency.setValueAtTime(f * 1.15, tt);
      o.frequency.exponentialRampToValueAtTime(f * 0.72, tt + 0.07);
      var g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, tt);
      g.gain.exponentialRampToValueAtTime((vol || 0.06), tt + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, tt + 0.085);
      o.connect(g); g.connect(master);
      o.start(tt); o.stop(tt + 0.1);
    }
  };

  // bright little arpeggio (pentatonic), for the big moment and slides
  A.chime = function (count, vol, base) {
    if (!ctx) return;
    var t = now();
    var scale = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
    base = base || 72;
    count = count || 6;
    for (var i = 0; i < count; i++) {
      var tt = t + i * 0.085;
      var m = base + scale[i % scale.length];
      var f = 440 * Math.pow(2, (m - 69) / 12);
      var o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f;
      var o2 = ctx.createOscillator(); o2.type = 'triangle'; o2.frequency.value = f * 2;
      var g = ctx.createGain(); var g2 = ctx.createGain(); g2.gain.value = 0.15;
      g.gain.setValueAtTime(0.0001, tt);
      g.gain.exponentialRampToValueAtTime(vol || 0.1, tt + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, tt + 0.9);
      o.connect(g); o2.connect(g2); g2.connect(g); g.connect(master);
      o.start(tt); o2.start(tt); o.stop(tt + 1); o2.stop(tt + 1);
    }
  };

  // slide: whistle gliding down + leaf hiss
  A.slide = function (dur, vol) {
    if (!ctx) return;
    var t = now();
    dur = dur || 0.9;
    vol = vol || 1;
    var o = ctx.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(1150, t);
    o.frequency.exponentialRampToValueAtTime(520, t + dur);
    var vib = ctx.createOscillator(); vib.frequency.value = 7;
    var vg = ctx.createGain(); vg.gain.value = 14;
    vib.connect(vg); vg.connect(o.frequency);
    var g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.07 * vol, t + 0.05);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master);
    o.start(t); vib.start(t); o.stop(t + dur + 0.05); vib.stop(t + dur + 0.05);
    var n = noiseSrc(1.2);
    var hp = ctx.createBiquadFilter(); hp.type = 'bandpass'; hp.frequency.value = 2600; hp.Q.value = 0.7;
    var ng = ctx.createGain();
    ng.gain.setValueAtTime(0.0001, t);
    ng.gain.exponentialRampToValueAtTime(0.09 * vol, t + 0.08);
    ng.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.1);
    n.connect(hp); hp.connect(ng); ng.connect(master);
    n.start(t, Math.random()); n.stop(t + dur + 0.15);
  };

  // small dog "わふっ"
  A.woof = function () {
    if (!ctx) return;
    var t = now();
    var o = ctx.createOscillator(); o.type = 'sawtooth';
    o.frequency.setValueAtTime(330, t);
    o.frequency.linearRampToValueAtTime(520, t + 0.04);
    o.frequency.exponentialRampToValueAtTime(260, t + 0.16);
    var f1 = ctx.createBiquadFilter(); f1.type = 'bandpass'; f1.frequency.value = 900; f1.Q.value = 3;
    var f2 = ctx.createBiquadFilter(); f2.type = 'lowpass'; f2.frequency.value = 2200;
    var g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.4, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
    o.connect(f1); f1.connect(f2); f2.connect(g); g.connect(master);
    o.start(t); o.stop(t + 0.2);
  };

  // light rising giggle-ish "ふふっ" made of two quick soft notes
  A.giggle = function () {
    if (!ctx) return;
    var t = now();
    for (var i = 0; i < 3; i++) {
      var tt = t + i * 0.11;
      var o = ctx.createOscillator(); o.type = 'triangle';
      var f = 620 + i * 60 + rnd(-20, 20);
      o.frequency.setValueAtTime(f, tt);
      o.frequency.exponentialRampToValueAtTime(f * 1.3, tt + 0.06);
      var lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1800;
      var g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, tt);
      g.gain.exponentialRampToValueAtTime(0.06, tt + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, tt + 0.09);
      o.connect(lp); lp.connect(g); g.connect(master);
      o.start(tt); o.stop(tt + 0.1);
    }
  };

  window.E8Audio = A;
})();
