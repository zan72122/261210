'use strict';
(function () {
  const E3 = (window.E3 = window.E3 || {});
  E3.TAU = Math.PI * 2;
  E3.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  E3.lerp = (a, b, t) => a + (b - a) * t;
  E3.smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
  E3.ease = (dt, rate) => 1 - Math.exp(-dt * rate);
  E3.hash = function (n) {
    n = (Math.imul(n | 0, 374761393) + 668265263) | 0;
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    n ^= n >>> 16;
    return (n >>> 0) / 4294967296;
  };
  E3.rng = function (seed) {
    let s = ((seed | 0) ^ 0x9e3779b9) | 0;
    if (!s) s = 1;
    return function () {
      s ^= s << 13;
      s ^= s >>> 17;
      s ^= s << 5;
      return (s >>> 0) / 4294967296;
    };
  };
  E3.canvas = function (w, h) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.ceil(w));
    c.height = Math.max(1, Math.ceil(h));
    return c;
  };
  E3.rgba = function (c, a) {
    return 'rgba(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ',' + a + ')';
  };
  E3.mix = function (a, b, t) {
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  };
})();
