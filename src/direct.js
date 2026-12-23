// The direction: camera, light, colour and plate moves as smooth functions of time.
import { C, BEATS, DUR } from './cues.js';
export const mix = (a, b, t) => a + (b - a) * t, sat = (x) => Math.min(1, Math.max(0, x)), ss = (a, b, x) => { const t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t); }, s5 = (a, b, x) => { const t = sat((x - a) / (b - a)); return t * t * t * (t * (t * 6 - 15) + 10); };
export const norm = (v) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l); };
export const qax = (a, r) => { const s = Math.sin(r / 2); return [a[0] * s, a[1] * s, a[2] * s, Math.cos(r / 2)]; };
export const qmul = (a, b) => [a[3] * b[0] + b[3] * a[0] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] + b[3] * a[1] + a[2] * b[0] - a[0] * b[2], a[3] * b[2] + b[3] * a[2] + a[0] * b[1] - a[1] * b[0], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
export const qrot = (q, v) => { const t = [2 * (q[1] * v[2] - q[2] * v[1]), 2 * (q[2] * v[0] - q[0] * v[2]), 2 * (q[0] * v[1] - q[1] * v[0])]; return [v[0] + q[3] * t[0] + q[1] * t[2] - q[2] * t[1], v[1] + q[3] * t[1] + q[2] * t[0] - q[0] * t[2], v[2] + q[3] * t[2] + q[0] * t[1] - q[1] * t[0]]; };
// smooth curve through keys [t, ...values] with finite-difference tangents (velocity is carried through every key)
export function curve(K, t) { const n = K.length; if (t <= K[0][0]) return K[0].slice(1); if (t >= K[n - 1][0]) return K[n - 1].slice(1); let i = 0; while (t > K[i + 1][0]) i++; const a = K[i], b = K[i + 1], h = b[0] - a[0], u = (t - a[0]) / h, p = K[i - 1], q = K[i + 2]; return a.slice(1).map((v, k) => { k++; const d = (b[k] - a[k]) / h; let m0 = p ? ((a[k] - p[k]) / (a[0] - p[0]) * h + d * (a[0] - p[0])) / (h + a[0] - p[0]) : 0, m1 = q ? ((q[k] - b[k]) / (q[0] - b[0]) * h + d * (q[0] - b[0])) / (h + q[0] - b[0]) : 0; const u2 = u * u, u3 = u2 * u; return a[k] * (2 * u3 - 3 * u2 + 1) + b[k] * (3 * u2 - 2 * u3) + m0 * h * (u3 - 2 * u2 + u) + m1 * h * (u3 - u2); }); }
const beatKick = (t, f, d) => BEATS.reduce((s, [tb, a]) => { const x = t - tb; return x > 0 && x < 3 ? s + a * Math.exp(-x * d) * Math.sin(x * f) : s; }, 0);

// ---- camera: angle around the body, height, distance, target xyz, fov, aperture, focus pull (distance offset from the body)
//   t      ang    y     dist   tx    ty    tz    fov  aper  focus
const CAM = [
  [0.0, 0.62, 2.72, 2.35, -.34, 2.78, .55, 30, .005, -1.12],
  [1.0, 0.50, 2.70, 2.60, -.30, 2.76, .50, 30, .005, -1.10],
  [2.2, 0.20, 2.45, 6.80, -.06, 2.68, .12, 34, .014, -1.0],
  [3.2, 0.04, 2.35, 10.2, .0, 2.74, .0, 38, .018, -.9],
  [4.4, -.10, 2.25, 10.8, .0, 2.70, .0, 38, .024, -.8],
  [6.6, -.50, 1.55, 9.20, .02, 2.75, .0, 38, .024, -.8],
  [8.9, -.72, 2.45, 8.20, .05, 2.72, .0, 38, .024, -.85],
  [10.6, -.46, 3.00, 9.60, .0, 2.60, .0, 39, .022, -.6],
  [12.6, .10, 2.90, 11.0, .0, 2.60, .0, 39, .022, -.3],
  [14.5, .50, 2.60, 8.20, .0, 2.65, .0, 40, .022, -.4],
  [16.2, .50, 2.30, 8.40, .0, 2.55, .0, 39, .022, -.7],
  [17.6, .30, 2.10, 8.80, .0, 2.65, .0, 38, .022, -.8],
  [18.8, .34, 2.05, 12.6, .0, 2.75, .0, 41, .030, -1.0],
  [20.8, .06, 1.80, 10.6, .0, 2.85, .0, 41, .034, -.8],
  [22.4, -.34, 1.70, 10.4, .0, 2.90, .0, 41, .034, -.6],
  [24.4, -.44, 1.50, 12.4, .0, 2.80, .0, 41, .026, -.2],
  [26.6, -.10, 1.05, 13.4, .0, 2.72, .0, 41, .018, .0],
  [28.0, .30, 1.20, 11.6, .0, 2.85, .0, 41, .018, .0],
  [29.7, .92, 2.30, 7.60, .10, 2.95, .20, 40, .020, -.5],
  [31.2, .74, 3.70, 7.60, .06, 2.95, .10, 40, .020, -.5],
  [33.0, .22, 2.90, 9.80, .0, 2.90, .0, 41, .017, -.6],
  [34.5, -.06, 1.95, 11.7, .0, 3.02, .0, 41, .014, -.8],
  [36.4, -.15, 1.80, 11.6, .0, 2.98, .0, 41, .013, -.9],
  [38.5, -.22, 1.68, 10.4, .0, 2.92, .0, 41, .013, -.9],
];
export function camera(t) {
  let [a, y, d, tx, ty, tz, fov, ap, fo] = curve(CAM, t); a += .035 * Math.sin(t * .43 + 1) + .014 * Math.sin(t * 1.07); y += .06 * Math.sin(t * .51) + .025 * Math.sin(t * 1.23 + 2);
  const kick = beatKick(t, 9, 3.6); d += .10 * kick * sat(d / 8); fov += .22 * kick; const sh = t > C.shatter ? Math.exp(-(t - C.shatter) * 2.6) : 0, bl = t > C.bloom ? Math.exp(-(t - C.bloom) * 2.8) * .5 : 0, tr = ss(C.shut, C.shatter, t) * (t < C.shatter ? .012 : 0), q = (sh * .05 + bl * .03 + tr); const hx = Math.sin(t * 47) * .6 + Math.sin(t * 71 + 1) * .4, hy = Math.sin(t * 53 + 2) * .6 + Math.sin(t * 83) * .4; d += sh * 0;
  const pos = [Math.sin(a) * d + hx * q, y + hy * q, Math.cos(a) * d], tar = [tx + hx * q * .6, ty + hy * q * .8, tz]; const f = norm([tar[0] - pos[0], tar[1] - pos[1], tar[2] - pos[2]]); const roll = .012 * Math.sin(t * .37) + .02 * q * hx * 10; let r = norm([-f[2], 0, f[0]]); let u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]]; const cr = Math.cos(roll), sr = Math.sin(roll); const r2 = r.map((v, i) => v * cr + u[i] * sr); u = u.map((v, i) => v * cr - r[i] * sr); r = r2;
  return { pos, f, r, u, fov, ap, focus: Math.hypot(pos[0], pos[1] - 2.7, pos[2]) + fo, dist: d };
}
const hex = (h) => [h >> 16 & 255, h >> 8 & 255, h & 255].map((v) => (v / 255) ** 2.2);
// ---- light and colour script. sun xyz, sun power, sun colour, zenith, mid, horizon, haze, key1, k1 power, key2, k2 power, haze density, dust, exposure, halo, stars, milk, dispersion, film
const P = (t, sun, sp, sc, z, m, h, hz, k1, p1, k2, p2, den, dust, ex, halo, stars, milk, disp, film) => [t, ...norm(sun), sp, ...hex(sc), ...hex(z), ...hex(m), ...hex(h), ...hex(hz), ...hex(k1), p1, ...hex(k2), p2, den, dust, ex, halo, stars, milk, disp, film];
const PAL = [
  P(0.0, [.62, .46, .54], 5.2, 0xffd9b0, 0x2a2f9c, 0xc04fb8, 0xff9aa8, 0xff7fa0, 0x66e8ff, 5.5, 0xff3d9a, 4.0, .012, .010, .92, 0, 0, .55, .075, .30),
  P(4.0, [.44, .34, .66], 5.0, 0xffc890, 0x1c229a, 0x9a3cc0, 0xff7f98, 0xf0689c, 0x66e8ff, 5.0, 0xff3d9a, 4.0, .011, .007, .92, 0, 0, .55, .060, .28),
  P(7.6, [.74, .36, .40], 6.4, 0xffd8c8, 0x0a1670, 0x1a58bc, 0xc870d4, 0x6f68d8, 0xb8f6ff, 7.0, 0x8a6dff, 6.0, .012, .009, .92, 0, 0, .40, .090, .50),
  P(9.6, [.80, .26, -.30], 3.6, 0xffa890, 0x140f58, 0x5a2f9c, 0xff7f98, 0xd860a0, 0xa8f0ff, 6.0, 0xff5a7d, 4.6, .018, .018, .95, 0, 0, .52, .070, .35),
  P(12.0, [.46, .22, -.68], 3.6, 0xff9a50, 0x1a0a50, 0x7a1a7c, 0xf0407c, 0xb83088, 0x9fe4ff, 4.6, 0xff2f86, 4.0, .014, .012, .96, 0, 0, .52, .060, .32),
  P(15.6, [.34, .24, -.74], 3.8, 0xff8f48, 0x1c0a4c, 0x861a74, 0xff4a70, 0xc03080, 0x9fe4ff, 4.6, 0xff2f86, 4.0, .014, .012, .96, 0, 0, .52, .060, .34),
  P(17.6, [.36, .30, -.62], 2.6, 0xff8a70, 0x120838, 0x4c1a72, 0xe0508c, 0xa03c8c, 0x7fd8ff, 3.6, 0xff2f86, 4.0, .020, .018, .92, 0, 0, .50, .070, .40),
  P(19.4, [.42, .44, .34], 2.4, 0xffc4a0, 0x040a40, 0x14248c, 0x8c3a94, 0x50409c, 0x5ad8ff, 3.4, 0xff3f9e, 3.0, .014, .008, .92, .0, 0, .42, .110, .55),
  P(20.7, [.41, .45, .32], 2.2, 0xffc4a0, 0x040a40, 0x14248c, 0x8c3a94, 0x50409c, 0x5ad8ff, 3.2, 0xff3f9e, 2.8, .014, .008, .92, .0, .3, .42, .110, .55),
  P(21.6, [.40, .46, .31], 5.0, 0xffe0bc, 0x050e54, 0x183aa4, 0xb450a4, 0x5c4cb0, 0x86f2ff, 4.6, 0xff4fae, 3.4, .014, .007, .92, .0, 0, .42, .110, .60),
  P(22.8, [.40, .46, .30], 3.6, 0xffd8b4, 0x081260, 0x2040b0, 0xd060ac, 0x7858bc, 0x86f2ff, 4.6, 0xff4fae, 3.8, .014, .012, .95, .0, 0, .42, .110, .55),
  P(25.2, [.12, .26, -.95], 5.0, 0xffd0a0, 0x0c1a90, 0x3c34c4, 0xf06ca0, 0xc85cb0, 0x7cecff, 5.5, 0xff4fae, 5.0, .010, .006, .92, .5, 0, .52, .085, .45),
  P(27.0, [.0, .165, -.98], 6.2, 0xffd8a4, 0x0c1a90, 0x4a2cc0, 0xff6a8c, 0xe05098, 0x7cecff, 6.0, 0xff4fae, 5.0, .010, .006, .92, 1, 0, .55, .085, .45),
  P(29.6, [.0, .12, -.98], 5.0, 0xffb070, 0x0c1078, 0x5426ac, 0xff5a78, 0xd84888, 0x7cecff, 5.0, 0xff4fae, 5.0, .012, .008, .95, .8, .1, .52, .085, .45),
  P(31.6, [-.01, .035, -.98], 2.4, 0xff6a50, 0x0a0a3c, 0x3c1c74, 0xd8406c, 0xa03070, 0x6adcff, 3.4, 0xff4fae, 3.6, .011, .010, 1.05, .1, .6, .50, .085, .42),
  P(33.2, [-.01, -.03, -.98], .9, 0x9a6cff, 0x060a3c, 0x1c1878, 0x7a2c9c, 0x4a2c8c, 0x6adcff, 4.6, 0xff4fae, 3.2, .006, .008, 1.0, 0, 1, .34, .090, .46),
  P(38.5, [-.01, -.05, -.98], .8, 0x8a6cff, 0x060a3c, 0x181a74, 0x6a2c9c, 0x402c8c, 0x6adcff, 5.4, 0xff4fae, 3.0, .006, .008, 1.0, 0, 1, .32, .095, .50),
];
const SKY = .5; export function light(t) { const v = curve(PAL, t); let i = 0; const c3 = () => { const r = [v[i], v[i + 1], v[i + 2]].map((x, k) => x); i += 3; return r; }, f = () => v[i++], pos = (a) => a.map((x) => Math.max(0, x)); const o = { sun: norm(c3()) }; o.sp = Math.max(0, f()) * (1 - ss(31.4, C.moon, t)); const moon = t > C.moon; for (const k of ['sc', 'zen', 'mid', 'hor', 'haze', 'k1']) o[k] = pos(c3()); o.p1 = f(); o.k2 = pos(c3()); for (const k of ['p2', 'den', 'dust', 'ex', 'halo', 'stars', 'milk', 'disp', 'film']) o[k] = f(); for (const k of ['zen', 'mid', 'hor', 'haze']) o[k] = o[k].map((x) => x * SKY); o.halo = Math.max(0, o.halo); o.stars = Math.max(0, o.stars); { const k = ss(23.6, 26.2, t); if (k > 0) { const c = camera(Math.min(t, 28)).pos, f = norm([0 - c[0], 0, 0 - c[2]]), set = ss(28.6, 33.4, t), el = Math.atan2(2.98 - c[1], Math.hypot(c[0], c[2])) + .012 - set * .15, L = [f[0] * Math.cos(el), Math.sin(el), f[2] * Math.cos(el)]; o.sun = norm(o.sun.map((v, j) => mix(v, L[j], k))); } } if (moon) { const k = ss(C.moon, 38.5, t); o.sun = norm([-.90 + .16 * k, .30 + .24 * k, .16 + .22 * k]); o.sp = 5.4 * ss(C.moon, 34.4, t); o.sc = [.86, .74, 1.0]; o.halo = 0; } return o; }
export function body(t) { let yaw = -.35 + .55 * Math.sin(t * .21 - .4) + ss(9.5, 17, t) * .5 - ss(17.5, 25, t) * .3; yaw = mix(yaw, -.20 + .10 * Math.sin((t - 33) * .7) + .05 * (t - 34), ss(30.5, 33.4, t)); const q = qmul(qax([0, 1, 0], yaw), qax(norm([.4, 0, 1]), .05 * Math.sin(t * .6))); return { c: [.05 * Math.sin(t * .5), 2.36 + .07 * Math.sin(t * .83) + .03 * beatKick(t, 7, 3), 0], q }; }
export function flowerPose(t) { const y = 2.95 + .06 * Math.sin(t * .7); return { c: [0, y, 0], q: qmul(qax([0, 1, 0], .20 * Math.sin((t - C.bloom) * .33 + .3) * (1 - ss(27.6, 29.2, t)) - .26 * ss(27.6, 29.6, t) * (1 - ss(31.4, 33.4, t))), qax([1, 0, 0], -.10 + .04 * Math.sin(t * .5))) }; }
// plates: unlock, lift, orbit in two counter-turning belts, come home
export function plates(t, seeds, cam, bd) { const inv = [-bd.q[0], -bd.q[1], -bd.q[2], bd.q[3]], vw = norm(qrot(inv, [cam.pos[0] - bd.c[0], cam.pos[1] - bd.c[1] - .3, cam.pos[2] - bd.c[2]])); const pq = new Float32Array(128), pt = new Float32Array(128); for (let i = 0; i < 20; i++) { const s = [seeds[i * 4], seeds[i * 4 + 1], seeds[i * 4 + 2]], n = norm([s[0], s[1] * .75, s[2]]), r1 = (i * .618) % 1, r2 = (i * .381) % 1, d = r1 * .75; const x = t - C.unlock - d; let k = x > 0 ? 1 - Math.exp(-x * 2.1) * Math.cos(x * 2.4) : 0; const home = s5(C.slam - .15 + r2 * .25, C.shut - .12 + r2 * .1, t); k *= 1 - home; const up = s[1] > .35 ? 1 : -1, orb = s5(C.unlock + .3 + d, C.slam + .75, t); const ang = up * orb * Math.PI * 2; const ax = up > 0 ? norm([.18, 1, .10]) : norm([-.24, 1, -.12]); const q = qax(ax, ang), lift = k * (1 + .5 * Math.max(-.3, beatKick(t - .06, 5.5, 3.2))) * (1.02 + .42 * r2 + .16 * Math.sin(t * 1.3 + i)) , ta = k * (.55 * Math.sin(i * 2.1) + .35 * Math.sin(t * .8 + i * 1.7)), sp = qax(norm([Math.sin(i * 3.1), .4, Math.cos(i * 1.7)]), ta); // tilt about the plate's own centre
    const Q = qmul(q, sp), a = qrot(q, [s[0] + n[0] * lift, s[1] + n[1] * lift * .8, s[2] + n[2] * lift]), b = qrot(Q, s); { const c = [a[0], a[1] - .3, a[2]], z = c[0] * vw[0] + c[1] * vw[1] + c[2] * vw[2], pr = c.map((v, j) => v - vw[j] * z), rl = Math.hypot(...pr) + 1e-4, want = 1.75, push = k * ss(-.2, .9, z) * Math.max(0, want - rl) * .85; for (let j = 0; j < 3; j++) a[j] += pr[j] / rl * push - vw[j] * k * Math.max(0, z - 1.2) * .5; } pq.set(Q, i * 4); pt.set([a[0] - b[0], a[1] - b[1], a[2] - b[2], sat(k)], i * 4); } return { pq, pt }; }
export function beatsArr() { const a = new Float32Array(160); let n = 0; for (const [t, s, d] of BEATS) { const g = t === C.bloom ? .11 : t === C.last2 ? .060 : .018 * s; a.set([t, s, 0, g], n++ * 4); if (d) a.set([t + d, s * .62, 1, g * .5], n++ * 4); } a.set([C.shatter, .001, 0, .17], n++ * 4); return a; }
export { C, BEATS, DUR };
