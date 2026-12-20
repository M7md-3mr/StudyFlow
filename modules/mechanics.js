(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) module.exports = factory();
  else root.StudyFlowMech = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const r = (n) => (Number.isFinite(n) ? Number(n.toPrecision(8)) : n);
  const toRad = (deg) => (deg * Math.PI) / 180;
  const toDeg = (rad) => (rad * 180) / Math.PI;
  const isKnown = (v) => v !== null && v !== undefined && v !== '?' && String(v).trim() !== '?' && Number.isFinite(Number(v));

  function suvat(uRaw, vRaw, aRaw, sRaw, tRaw) {
    let u = isKnown(uRaw) ? Number(uRaw) : null;
    let v = isKnown(vRaw) ? Number(vRaw) : null;
    let a = isKnown(aRaw) ? Number(aRaw) : null;
    let s = isKnown(sRaw) ? Number(sRaw) : null;
    let t = isKnown(tRaw) ? Number(tRaw) : null;

    const knownCount = [u, v, a, s, t].filter((x) => x !== null).length;
    if (knownCount < 3) throw new Error('suvat(u, v, a, s, t) requires at least 3 known values (use ? for unknowns)');

    const quad = (A, B, C) => {
      const D = B * B - 4 * A * C;
      if (D < -1e-12) throw new Error('No real solution (discriminant < 0)');
      const sd = Math.sqrt(Math.max(0, D));
      return [(-B + sd) / (2 * A), (-B - sd) / (2 * A)];
    };

    let tAlt = null;
    if (u !== null && v !== null && a !== null) {
      if (t === null) t = a !== 0 ? (v - u) / a : NaN;
      if (s === null) s = 0.5 * (u + v) * t;
    } else if (u !== null && v !== null && s !== null) {
      if (t === null) t = (u + v) !== 0 ? (2 * s) / (u + v) : NaN;
      if (a === null) a = t !== 0 ? (v - u) / t : NaN;
    } else if (u !== null && v !== null && t !== null) {
      if (s === null) s = 0.5 * (u + v) * t;
      if (a === null) a = t !== 0 ? (v - u) / t : NaN;
    } else if (u !== null && a !== null && t !== null) {
      if (v === null) v = u + a * t;
      if (s === null) s = u * t + 0.5 * a * t * t;
    } else if (v !== null && a !== null && t !== null) {
      if (u === null) u = v - a * t;
      if (s === null) s = v * t - 0.5 * a * t * t;
    } else if (s !== null && a !== null && t !== null) {
      if (u === null) u = t !== 0 ? (s - 0.5 * a * t * t) / t : NaN;
      if (v === null) v = u + a * t;
    } else if (u !== null && a !== null && s !== null) {
      if (a === 0) {
        t = u !== 0 ? s / u : NaN;
        v = u;
      } else {
        const roots = quad(0.5 * a, u, -s).filter((x) => x >= -1e-9).sort((x, y) => x - y);
        t = roots.length ? Math.max(0, roots[0]) : quad(0.5 * a, u, -s)[0];
        if (roots.length > 1 && Math.abs(roots[1] - roots[0]) > 1e-6) tAlt = roots[1];
        v = u + a * t;
      }
    } else if (v !== null && a !== null && s !== null) {
      if (a === 0) {
        t = v !== 0 ? s / v : NaN;
        u = v;
      } else {
        const roots = quad(-0.5 * a, v, -s).filter((x) => x >= -1e-9).sort((x, y) => x - y);
        t = roots.length ? Math.max(0, roots[0]) : quad(-0.5 * a, v, -s)[0];
        if (roots.length > 1 && Math.abs(roots[1] - roots[0]) > 1e-6) tAlt = roots[1];
        u = v - a * t;
      }
    } else if (u !== null && s !== null && t !== null) {
      if (a === null) a = t !== 0 ? (2 * (s - u * t)) / (t * t) : NaN;
      if (v === null) v = u + a * t;
    } else if (v !== null && s !== null && t !== null) {
      if (a === null) a = t !== 0 ? (2 * (v * t - s)) / (t * t) : NaN;
      if (u === null) u = v - a * t;
    }

    const parts = [`u = ${r(u)}`, `v = ${r(v)}`, `a = ${r(a)}`, `s = ${r(s)}`, `t = ${r(t)}`];
    if (tAlt !== null) parts.push(`(t₂ = ${r(tAlt)})`);
    return { u: r(u), v: r(v), a: r(a), s: r(s), t: r(t), text: parts.join(', ') };
  }

  function projectile(v0, angleDeg, y0 = 0, g = 9.81) {
    v0 = Number(v0); angleDeg = Number(angleDeg); y0 = Number(y0); g = Number(g);
    if (!Number.isFinite(v0) || v0 < 0 || !Number.isFinite(g) || g <= 0) throw new Error('Invalid projectile parameters');
    const th = toRad(angleDeg);
    const vx = v0 * Math.cos(th);
    const vy = v0 * Math.sin(th);
    const disc = vy * vy + 2 * g * y0;
    if (disc < 0) throw new Error('Projectile cannot reach ground level');
    const tFlight = (vy + Math.sqrt(disc)) / g;
    const tPeak = Math.max(0, vy / g);
    const hMax = vy > 0 ? y0 + (vy * vy) / (2 * g) : y0;
    const range = vx * tFlight;
    return {
      range: r(range), hMax: r(hMax), tFlight: r(tFlight), tPeak: r(tPeak), vx: r(vx), vy: r(vy),
      text: `Range = ${r(range)} m, Hmax = ${r(hMax)} m, T = ${r(tFlight)} s, tPeak = ${r(tPeak)} s`,
    };
  }

  function resultant(forces) {
    if (!Array.isArray(forces) || forces.length === 0) throw new Error('resultant([[F1, deg1], ...])');
    let rx = 0, ry = 0;
    for (const pair of forces) {
      if (!Array.isArray(pair) || pair.length < 2) throw new Error('Each force must be [magnitude, angleDeg]');
      const f = Number(pair[0]), ang = toRad(Number(pair[1]));
      rx += f * Math.cos(ang);
      ry += f * Math.sin(ang);
    }
    const mag = Math.hypot(rx, ry);
    let ang = toDeg(Math.atan2(ry, rx));
    if (ang < 0) ang += 360;
    return {
      mag: r(mag), angle: r(ang), rx: r(rx), ry: r(ry),
      text: `R = ${r(mag)} ∠ ${r(ang)}° (Rx = ${r(rx)}, Ry = ${r(ry)})`,
    };
  }

  function lami(f1, alphaDeg, betaDeg, gammaDeg) {
    const F1 = Number(f1);
    const sa = Math.sin(toRad(Number(alphaDeg)));
    const sb = Math.sin(toRad(Number(betaDeg)));
    const sg = Math.sin(toRad(Number(gammaDeg)));
    if (Math.abs(sa) < 1e-12) throw new Error('sin(α) cannot be 0 in Lami theorem');
    const F2 = (F1 * sb) / sa;
    const F3 = (F1 * sg) / sa;
    return { F1: r(F1), F2: r(F2), F3: r(F3), text: `F1 = ${r(F1)}, F2 = ${r(F2)}, F3 = ${r(F3)}` };
  }

  function incline(mass, thetaDeg, muS = 0, muK = 0, g = 9.81) {
    const m = Number(mass), th = toRad(Number(thetaDeg)), ms = Number(muS), mk = Number(muK), gv = Number(g);
    const W = m * gv;
    const N = W * Math.cos(th);
    const fPar = W * Math.sin(th);
    const fMax = ms * N;
    const slips = fPar > fMax + 1e-12;
    const a = slips ? (fPar - mk * N) / m : 0;
    return {
      N: r(N), fPar: r(fPar), fMax: r(fMax), slips, a: r(a),
      text: `N = ${r(N)} N, W∥ = ${r(fPar)} N, fMax = ${r(fMax)} N, ${slips ? `Slides (a = ${r(a)} m/s²)` : 'Static equilibrium'}`,
    };
  }

  function circular(v, radius, m = 1) {
    v = Number(v); radius = Number(radius); m = Number(m);
    if (radius <= 0) throw new Error('Radius must be positive');
    const ac = (v * v) / radius;
    const fc = m * ac;
    const omega = v / radius;
    const period = omega !== 0 ? (2 * Math.PI) / omega : Infinity;
    return { ac: r(ac), fc: r(fc), omega: r(omega), period: r(period), text: `ac = ${r(ac)} m/s², Fc = ${r(fc)} N, ω = ${r(omega)} rad/s, T = ${r(period)} s` };
  }

  function energy(m, v, h = 0, k = 0, x = 0, g = 9.81) {
    m = Number(m); v = Number(v); h = Number(h); k = Number(k); x = Number(x); g = Number(g);
    const ke = 0.5 * m * v * v;
    const pe = m * g * h;
    const se = 0.5 * k * x * x;
    const tot = ke + pe + se;
    return { ke: r(ke), pe: r(pe), se: r(se), total: r(tot), text: `KE = ${r(ke)} J, PE = ${r(pe)} J, Es = ${r(se)} J, Total = ${r(tot)} J` };
  }

  function power(F, v, angleDeg = 0) {
    const P = Number(F) * Number(v) * Math.cos(toRad(Number(angleDeg)));
    return { power: r(P), text: `P = ${r(P)} W` };
  }

  return { suvat, projectile, resultant, lami, incline, circular, energy, power };
});
