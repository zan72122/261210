'use strict';
// 共通の小道具
const TAU = Math.PI * 2;
function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
function lerp(a, b, t) { return a + (b - a) * t; }
function smooth(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }
function easeOut(t) { t = clamp(t, 0, 1); return 1 - (1 - t) * (1 - t); }
function mtof(m) { return 440 * Math.pow(2, (m - 69) / 12); }
function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return function () {
    s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}
function mkCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  return c;
}
function freeCanvas(c) { if (c) { c.width = 1; c.height = 1; } }
function hexRgb(h) {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function rgba(h, a) { const c = hexRgb(h); return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')'; }
function mixHex(a, b, t) {
  const x = hexRgb(a), y = hexRgb(b);
  return 'rgb(' + Math.round(lerp(x[0], y[0], t)) + ',' + Math.round(lerp(x[1], y[1], t)) + ',' + Math.round(lerp(x[2], y[2], t)) + ')';
}
// 単位円に対して作る立体感のある放射グラデーション（変形して使い回す）
function unitGrad(g, c) {
  const gr = g.createRadialGradient(-0.36, -0.44, 0.04, -0.06, -0.06, 1.1);
  gr.addColorStop(0, c[0]);
  gr.addColorStop(0.42, c[1]);
  gr.addColorStop(0.8, c[2]);
  gr.addColorStop(1, c[3]);
  return gr;
}
function blob(g, x, y, rx, ry, rot, fill) {
  g.save();
  g.translate(x, y);
  if (rot) g.rotate(rot);
  g.scale(Math.max(0.01, rx), Math.max(0.01, ry));
  g.beginPath();
  g.arc(0, 0, 1, 0, TAU);
  g.fillStyle = fill;
  g.fill();
  g.restore();
}
