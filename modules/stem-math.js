(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) module.exports = factory();
  else root.StudyFlowStemMath = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const r = (n, d = 7) => (Number.isFinite(n) ? Number(n.toPrecision(d)) : n);
  const toRad = (deg) => (deg * Math.PI) / 180;
  const toDeg = (rad) => (rad * 180) / Math.PI;

  // --- TRIG & TRIANGLES ---
  function coterminal(angleDeg) {
    let a = Number(angleDeg) % 360;
    if (a < 0) a += 360;
    let quad = 'Axis';
    if (a > 0 && a < 90) quad = 'Quadrant I';
    else if (a > 90 && a < 180) quad = 'Quadrant II';
    else if (a > 180 && a < 270) quad = 'Quadrant III';
    else if (a > 270 && a < 360) quad = 'Quadrant IV';
    return { principal: r(a), quadrant: quad, text: `${r(a)}° (${quad})` };
  }

  function triangle(mode, p1, p2, p3) {
    const m = String(mode || '').trim().toUpperCase().replace(/^["']|["']$/g, '');
    let a, b, c, A, B, C;
    if (m === 'SSS') {
      a = +p1; b = +p2; c = +p3;
      if (a <= 0 || b <= 0 || c <= 0 || a + b <= c || a + c <= b || b + c <= a) throw new Error('Invalid SSS triangle inequality');
      A = toDeg(Math.acos(Math.max(-1, Math.min(1, (b * b + c * c - a * a) / (2 * b * c)))));
      B = toDeg(Math.acos(Math.max(-1, Math.min(1, (a * a + c * c - b * b) / (2 * a * c)))));
      C = 180 - A - B;
    } else if (m === 'SAS') {
      a = +p1; C = +p2; b = +p3;
      if (a <= 0 || b <= 0 || C <= 0 || C >= 180) throw new Error('Invalid SAS inputs');
      c = Math.sqrt(a * a + b * b - 2 * a * b * Math.cos(toRad(C)));
      A = toDeg(Math.acos(Math.max(-1, Math.min(1, (b * b + c * c - a * a) / (2 * b * c)))));
      B = 180 - A - C;
    } else if (m === 'ASA') {
      A = +p1; c = +p2; B = +p3;
      C = 180 - A - B;
      if (A <= 0 || B <= 0 || C <= 0 || c <= 0) throw new Error('Invalid ASA inputs');
      const k = c / Math.sin(toRad(C));
      a = k * Math.sin(toRad(A));
      b = k * Math.sin(toRad(B));
    } else if (m === 'AAS') {
      A = +p1; B = +p2; a = +p3;
      C = 180 - A - B;
      if (A <= 0 || B <= 0 || C <= 0 || a <= 0) throw new Error('Invalid AAS inputs');
      const k = a / Math.sin(toRad(A));
      b = k * Math.sin(toRad(B));
      c = k * Math.sin(toRad(C));
    } else if (m === 'SSA') {
      a = +p1; b = +p2; A = +p3;
      if (a <= 0 || b <= 0 || A <= 0 || A >= 180) throw new Error('Invalid SSA inputs');
      const sinB = (b * Math.sin(toRad(A))) / a;
      if (sinB > 1 + 1e-12) throw new Error('No triangle possible (sin B > 1)');
      B = toDeg(Math.asin(Math.min(1, sinB)));
      C = 180 - A - B;
      if (C <= 0) throw new Error('No valid triangle');
      c = (a * Math.sin(toRad(C))) / Math.sin(toRad(A));
    } else {
      throw new Error('triangle(mode, p1, p2, p3) — mode: "SSS", "SAS", "ASA", "AAS", "SSA"');
    }
    const perim = a + b + c;
    const s = perim / 2;
    const area = Math.sqrt(Math.max(0, s * (s - a) * (s - b) * (s - c)));
    return {
      a: r(a), b: r(b), c: r(c), A: r(A), B: r(B), C: r(C), perimeter: r(perim), area: r(area),
      text: `a=${r(a)}, b=${r(b)}, c=${r(c)} | A=${r(A)}°, B=${r(B)}°, C=${r(C)}° | Area=${r(area)}, P=${r(perim)}`,
    };
  }

  // --- POLYNOMIALS & QUADRATICS ---
  function polyDiv(P, D) {
    const p = P.map(Number), d = D.map(Number);
    while (d.length > 1 && Math.abs(d[0]) < 1e-14) d.shift();
    if (d.length === 0 || Math.abs(d[0]) < 1e-14) throw new Error('Division by zero polynomial');
    if (p.length < d.length) return { q: [0], rem: p, text: `Q = [0], R = [${p.map((x) => r(x)).join(', ')}]` };
    const rem = p.slice();
    const q = new Array(p.length - d.length + 1).fill(0);
    for (let i = 0; i < q.length; i++) {
      const coef = rem[i] / d[0];
      q[i] = coef;
      for (let j = 0; j < d.length; j++) rem[i + j] -= coef * d[j];
    }
    const tail = rem.slice(q.length);
    const cleanRem = tail.every((x) => Math.abs(x) < 1e-12) ? [0] : tail.map((x) => (Math.abs(x) < 1e-12 ? 0 : r(x)));
    return {
      q: q.map((x) => r(x)),
      rem: cleanRem,
      text: `Q = [${q.map((x) => r(x)).join(', ')}], R = [${cleanRem.join(', ')}]`,
    };
  }

  // Complex arithmetic helpers
  const cAdd = (a, b) => ({ re: a.re + b.re, im: a.im + b.im });
  const cSub = (a, b) => ({ re: a.re - b.re, im: a.im - b.im });
  const cMul = (a, b) => ({ re: a.re * b.re - a.im * b.im, im: a.re * b.im + a.im * b.re });
  const cDiv = (a, b) => {
    const den = b.re * b.re + b.im * b.im;
    return { re: (a.re * b.re + a.im * b.im) / den, im: (a.im * b.re - a.re * b.im) / den };
  };
  const cAbs = (a) => Math.hypot(a.re, a.im);

  function formatComplex(z) {
    const re = Math.abs(z.re) < 1e-9 ? 0 : r(z.re, 6);
    const im = Math.abs(z.im) < 1e-9 ? 0 : r(z.im, 6);
    if (im === 0) return `${re}`;
    if (re === 0) return im === 1 ? 'i' : im === -1 ? '-i' : `${im}i`;
    const sign = im > 0 ? '+' : '-';
    const aim = Math.abs(im);
    return `${re} ${sign} ${aim === 1 ? '' : aim}i`;
  }

  // Exact deg 1-2 + Durand-Kerner for deg >= 3
  function polyRoots(coeffsRaw) {
    let c = coeffsRaw.map(Number);
    while (c.length > 1 && Math.abs(c[0]) < 1e-14) c.shift();
    const deg = c.length - 1;
    if (deg <= 0) throw new Error('Polynomial must have degree ≥ 1');
    if (deg === 1) {
      const root = { re: -c[1] / c[0], im: 0 };
      return [root];
    }
    if (deg === 2) {
      const [a, b, k] = c;
      const D = b * b - 4 * a * k;
      if (D >= 0) {
        const sd = Math.sqrt(D);
        return [{ re: (-b + sd) / (2 * a), im: 0 }, { re: (-b - sd) / (2 * a), im: 0 }];
      }
      const sd = Math.sqrt(-D);
      return [{ re: -b / (2 * a), im: sd / (2 * a) }, { re: -b / (2 * a), im: -sd / (2 * a) }];
    }
    // Normalize monic
    const lead = c[0];
    const mon = c.map((x) => x / lead);
    const evalP = (z) => {
      let acc = { re: mon[0], im: 0 };
      for (let i = 1; i < mon.length; i++) acc = cAdd(cMul(acc, z), { re: mon[i], im: 0 });
      return acc;
    };
    const radius = 1 + Math.max(...mon.slice(1).map(Math.abs));
    const roots = [];
    for (let k = 0; k < deg; k++) {
      const ang = (2 * Math.PI * k) / deg + 0.13;
      roots.push({ re: radius * Math.cos(ang), im: radius * Math.sin(ang) });
    }
    for (let iter = 0; iter < 150; iter++) {
      let maxDelta = 0;
      for (let i = 0; i < deg; i++) {
        let denom = { re: 1, im: 0 };
        for (let j = 0; j < deg; j++) {
          if (i !== j) denom = cMul(denom, cSub(roots[i], roots[j]));
        }
        const delta = cDiv(evalP(roots[i]), denom);
        roots[i] = cSub(roots[i], delta);
        maxDelta = Math.max(maxDelta, cAbs(delta));
      }
      if (maxDelta < 1e-11) break;
    }
    return roots.map((z) => ({
      re: Math.abs(z.re) < 1e-9 ? 0 : z.re,
      im: Math.abs(z.im) < 1e-9 ? 0 : z.im,
    }));
  }

  function parabola(a, b, c) {
    a = +a; b = +b; c = +c;
    if (a === 0) throw new Error('Coefficient a cannot be 0');
    const h = -b / (2 * a);
    const k = a * h * h + b * h + c;
    const p = 1 / (4 * a);
    const disc = b * b - 4 * a * c;
    return {
      h: r(h), k: r(k), p: r(p), disc: r(disc),
      text: `Vertex (${r(h)}, ${r(k)}), Focus (${r(h)}, ${r(k + p)}), Directrix y = ${r(k - p)}, Δ = ${r(disc)}, y = ${r(a)}(x - ${r(h)})² + ${r(k)}`,
    };
  }

  // --- MATRICES & LINEAR PROGRAMMING ---
  function isMatrix(m) {
    return Array.isArray(m) && m.length > 0 && Array.isArray(m[0]) && m.every((row) => Array.isArray(row) && row.length === m[0].length);
  }

  function matDims(m) {
    if (!isMatrix(m)) throw new Error('Invalid matrix format (use [[a,b],[c,d]])');
    return [m.length, m[0].length];
  }

  function matAdd(A, B) {
    const [ra, ca] = matDims(A), [rb, cb] = matDims(B);
    if (ra !== rb || ca !== cb) throw new Error(`Matrix size mismatch: ${ra}×${ca} + ${rb}×${cb}`);
    return A.map((row, i) => row.map((v, j) => r(v + B[i][j], 10)));
  }

  function matSub(A, B) {
    const [ra, ca] = matDims(A), [rb, cb] = matDims(B);
    if (ra !== rb || ca !== cb) throw new Error(`Matrix size mismatch: ${ra}×${ca} - ${rb}×${cb}`);
    return A.map((row, i) => row.map((v, j) => r(v - B[i][j], 10)));
  }

  function matMul(A, B) {
    const [ra, ca] = matDims(A), [rb, cb] = matDims(B);
    if (ca !== rb) throw new Error(`Matrix size mismatch: ${ra}×${ca} · ${rb}×${cb}`);
    return Array.from({ length: ra }, (_, i) =>
      Array.from({ length: cb }, (_, j) => {
        let sum = 0;
        for (let k = 0; k < ca; k++) sum += A[i][k] * B[k][j];
        return r(sum, 10);
      })
    );
  }

  function matTrans(A) {
    const [ra, ca] = matDims(A);
    return Array.from({ length: ca }, (_, j) => Array.from({ length: ra }, (_, i) => A[i][j]));
  }

  function matTrace(A) {
    const [ra, ca] = matDims(A);
    if (ra !== ca) throw new Error('trace requires square matrix');
    let sum = 0;
    for (let i = 0; i < ra; i++) sum += A[i][i];
    return r(sum, 10);
  }

  function matRref(A) {
    const [rows, cols] = matDims(A);
    const M = A.map((row) => row.map(Number));
    let lead = 0;
    for (let rr = 0; rr < rows; rr++) {
      if (lead >= cols) break;
      let i = rr;
      while (Math.abs(M[i][lead]) < 1e-12) {
        i++;
        if (i === rows) {
          i = rr;
          lead++;
          if (lead === cols) return M.map((row) => row.map((v) => (Math.abs(v) < 1e-10 ? 0 : r(v, 8))));
        }
      }
      [M[i], M[rr]] = [M[rr], M[i]];
      const div = M[rr][lead];
      for (let j = 0; j < cols; j++) M[rr][j] /= div;
      for (let k = 0; k < rows; k++) {
        if (k === rr) continue;
        const factor = M[k][lead];
        for (let j = 0; j < cols; j++) M[k][j] -= factor * M[rr][j];
      }
      lead++;
    }
    return M.map((row) => row.map((v) => (Math.abs(v) < 1e-10 ? 0 : r(v, 8))));
  }

  function matRank(A) {
    const R = matRref(A);
    return R.filter((row) => row.some((v) => Math.abs(v) > 1e-9)).length;
  }

  function matDet(A) {
    const [n, c] = matDims(A);
    if (n !== c) throw new Error('det requires square matrix');
    const M = A.map((row) => row.map(Number));
    let det = 1;
    for (let i = 0; i < n; i++) {
      let pivot = i;
      for (let j = i + 1; j < n; j++) {
        if (Math.abs(M[j][i]) > Math.abs(M[pivot][i])) pivot = j;
      }
      if (Math.abs(M[pivot][i]) < 1e-12) return 0;
      if (pivot !== i) { [M[i], M[pivot]] = [M[pivot], M[i]]; det = -det; }
      det *= M[i][i];
      for (let j = i + 1; j < n; j++) {
        const f = M[j][i] / M[i][i];
        for (let k = i; k < n; k++) M[j][k] -= f * M[i][k];
      }
    }
    return Math.abs(det) < 1e-11 ? 0 : r(det, 10);
  }

  function matInv(A) {
    const [n, c] = matDims(A);
    if (n !== c) throw new Error('inv requires square matrix');
    const aug = A.map((row, i) => [
      ...row.map(Number),
      ...Array.from({ length: n }, (_, j) => (i === j ? 1 : 0)),
    ]);
    const R = matRref(aug);
    for (let i = 0; i < n; i++) {
      if (Math.abs(R[i][i] - 1) > 1e-7) throw new Error('Matrix is singular (not invertible)');
    }
    return R.map((row) => row.slice(n));
  }

  function cramer(A, bRaw) {
    const [n, c] = matDims(A);
    const b = Array.isArray(bRaw[0]) ? bRaw.map((row) => row[0]) : bRaw.map(Number);
    if (n !== c || b.length !== n) throw new Error('cramer(A, b) requires square n×n matrix A and vector b of length n');
    const d = matDet(A);
    if (Math.abs(d) < 1e-12) throw new Error('Determinant is 0 (no unique solution)');
    const sol = [];
    for (let col = 0; col < n; col++) {
      const Ai = A.map((row, i) => row.map((v, j) => (j === col ? b[i] : v)));
      sol.push(r(matDet(Ai) / d, 8));
    }
    return { det: d, sol, text: `det=${d}, solution = [${sol.join(', ')}]` };
  }

  function triArea(p1, p2, p3) {
    const area = 0.5 * Math.abs((p2[0] - p1[0]) * (p3[1] - p1[1]) - (p3[0] - p1[0]) * (p2[1] - p1[1]));
    return r(area, 8);
  }

  // 2-Var Linear Programming: constraints [[a, b, '<='|'>=', rhs], ...], obj [cx, cy]
  function linprog(obj, constraints) {
    if (!Array.isArray(obj) || obj.length < 2 || !Array.isArray(constraints) || constraints.length < 2) {
      throw new Error('linprog([cx, cy], [[a, b, "<=", rhs], ...])');
    }
    const cx = Number(obj[0]), cy = Number(obj[1]);
    const cons = constraints.map((k) => ({ a: Number(k[0]), b: Number(k[1]), op: String(k[2] || '<='), rhs: Number(k[3]) }));
    const pts = [];
    for (let i = 0; i < cons.length; i++) {
      for (let j = i + 1; j < cons.length; j++) {
        const c1 = cons[i], c2 = cons[j];
        const det = c1.a * c2.b - c2.a * c1.b;
        if (Math.abs(det) < 1e-12) continue;
        const x = (c1.rhs * c2.b - c2.rhs * c1.b) / det;
        const y = (c1.a * c2.rhs - c2.a * c1.rhs) / det;
        const feasible = cons.every((k) => {
          const lhs = k.a * x + k.b * y;
          if (k.op === '<=') return lhs <= k.rhs + 1e-7;
          if (k.op === '>=') return lhs >= k.rhs - 1e-7;
          return Math.abs(lhs - k.rhs) <= 1e-7;
        });
        if (feasible) {
          if (!pts.some((p) => Math.hypot(p.x - x, p.y - y) < 1e-7)) {
            pts.push({ x, y, val: cx * x + cy * y });
          }
        }
      }
    }
    if (pts.length === 0) throw new Error('No feasible vertices found');
    let bestMax = pts[0], bestMin = pts[0];
    for (const p of pts) {
      if (p.val > bestMax.val) bestMax = p;
      if (p.val < bestMin.val) bestMin = p;
    }
    return {
      vertices: pts.map((p) => [r(p.x, 6), r(p.y, 6)]),
      max: { x: r(bestMax.x, 6), y: r(bestMax.y, 6), val: r(bestMax.val, 6) },
      min: { x: r(bestMin.x, 6), y: r(bestMin.y, 6), val: r(bestMin.val, 6) },
      text: `Max = ${r(bestMax.val, 6)} @ (${r(bestMax.x, 6)}, ${r(bestMax.y, 6)}) | Min = ${r(bestMin.val, 6)} @ (${r(bestMin.x, 6)}, ${r(bestMin.y, 6)}) | Vertices: ${pts.map((p) => `(${r(p.x, 5)},${r(p.y, 5)})`).join(' ')}`,
    };
  }

  // --- COMBINATORICS, STATS & DISTRIBUTIONS ---
  function pascal(nRaw) {
    const n = Math.round(Number(nRaw));
    if (n < 0 || n > 25) throw new Error('pascal(n) supports 0 ≤ n ≤ 25');
    const row = [1];
    for (let k = 1; k <= n; k++) row.push(Math.round((row[k - 1] * (n - k + 1)) / k));
    return row;
  }

  function binomial(a, b, nRaw) {
    const n = Math.round(Number(nRaw));
    if (n < 0 || n > 12) throw new Error('binomial(a, b, n) supports 0 ≤ n ≤ 12');
    const row = pascal(n);
    const terms = [];
    for (let k = 0; k <= n; k++) {
      const c = r(row[k] * Math.pow(a, n - k) * Math.pow(b, k), 8);
      if (Math.abs(c) < 1e-12) continue;
      const xPart = n - k === 0 ? '' : n - k === 1 ? 'x' : `x^${n - k}`;
      const yPart = k === 0 ? '' : k === 1 ? 'y' : `y^${k}`;
      const mag = Math.abs(c);
      const coefStr = mag === 1 && (xPart || yPart) ? '' : `${mag}`;
      terms.push({ c, txt: `${coefStr}${xPart}${yPart}` });
    }
    return terms.map((t, i) => (i === 0 ? (t.c < 0 ? `-${t.txt}` : t.txt) : (t.c < 0 ? ` - ${t.txt}` : ` + ${t.txt}`))).join('') || '0';
  }

  const numArr = (a) => (Array.isArray(a) ? a.map(Number) : [Number(a)]);
  function mean(arr) { const x = numArr(arr); if (!x.length) throw new Error('Empty list'); return x.reduce((s, v) => s + v, 0) / x.length; }
  function median(arr) {
    const x = numArr(arr).sort((a, b) => a - b);
    if (!x.length) throw new Error('Empty list');
    const mid = x.length >> 1;
    return x.length % 2 ? x[mid] : (x[mid - 1] + x[mid]) / 2;
  }
  function mode(arr) {
    const x = numArr(arr);
    const freq = new Map();
    let best = 0;
    for (const v of x) { const c = (freq.get(v) || 0) + 1; freq.set(v, c); if (c > best) best = c; }
    if (best <= 1) return [];
    return [...freq.entries()].filter(([, c]) => c === best).map(([v]) => v);
  }
  function quartiles(arr) {
    const x = numArr(arr).sort((a, b) => a - b);
    if (x.length < 2) throw new Error('quartiles needs ≥ 2 values');
    const mid = x.length >> 1;
    const lo = x.slice(0, mid);
    const hi = x.length % 2 ? x.slice(mid + 1) : x.slice(mid);
    const q1 = median(lo), q2 = median(x), q3 = median(hi), iqr = q3 - q1;
    const fenceLo = q1 - 1.5 * iqr, fenceHi = q3 + 1.5 * iqr;
    const outliers = x.filter((v) => v < fenceLo || v > fenceHi);
    return {
      q1: r(q1), q2: r(q2), q3: r(q3), iqr: r(iqr), outliers,
      text: `Q1=${r(q1)}, Q2=${r(q2)}, Q3=${r(q3)}, IQR=${r(iqr)}${outliers.length ? `, Outliers=[${outliers.join(',')}]` : ''}`,
    };
  }
  function variance(arr, pop = false) {
    const x = numArr(arr);
    if (x.length < (pop ? 1 : 2)) throw new Error('Insufficient data points');
    const m = mean(x);
    return x.reduce((s, v) => s + (v - m) * (v - m), 0) / (pop ? x.length : x.length - 1);
  }
  const stdev = (arr) => Math.sqrt(variance(arr, false));
  const stdevp = (arr) => Math.sqrt(variance(arr, true));

  function summary(arr) {
    const x = numArr(arr);
    const q = quartiles(x);
    const m = mean(x), s = x.length > 1 ? stdev(x) : 0;
    return `n=${x.length}, mean=${r(m)}, med=${q.q2}, s=${r(s)}, IQR=${q.iqr}, min=${Math.min(...x)}, max=${Math.max(...x)}`;
  }

  function pearson(X, Y) {
    const x = numArr(X), y = numArr(Y);
    if (x.length !== y.length || x.length < 2) throw new Error('pearson(X, Y) needs equal lists (n ≥ 2)');
    const mx = mean(x), my = mean(y);
    let num = 0, dx2 = 0, dy2 = 0;
    for (let i = 0; i < x.length; i++) {
      const dx = x[i] - mx, dy = y[i] - my;
      num += dx * dy; dx2 += dx * dx; dy2 += dy * dy;
    }
    const den = Math.sqrt(dx2 * dy2);
    const rv = den === 0 ? 0 : num / den;
    return { r: r(rv, 6), r2: r(rv * rv, 6), text: `r = ${r(rv, 6)}, r² = ${r(rv * rv, 6)}` };
  }

  function ranksOf(arr) {
    const indexed = arr.map((v, i) => ({ v, i })).sort((a, b) => a.v - b.v);
    const ranks = new Array(arr.length);
    for (let i = 0; i < indexed.length;) {
      let j = i;
      while (j < indexed.length && indexed[j].v === indexed[i].v) j++;
      const avgRank = (i + 1 + j) / 2;
      for (let k = i; k < j; k++) ranks[indexed[k].i] = avgRank;
      i = j;
    }
    return ranks;
  }

  function spearman(X, Y) {
    const x = numArr(X), y = numArr(Y);
    if (x.length !== y.length || x.length < 2) throw new Error('spearman(X, Y) needs equal lists (n ≥ 2)');
    const p = pearson(ranksOf(x), ranksOf(y));
    return { rho: p.r, text: `ρ = ${p.r}` };
  }

  function linreg(X, Y) {
    const x = numArr(X), y = numArr(Y);
    if (x.length !== y.length || x.length < 2) throw new Error('linreg(X, Y) needs equal lists (n ≥ 2)');
    const mx = mean(x), my = mean(y);
    let num = 0, den = 0;
    for (let i = 0; i < x.length; i++) {
      num += (x[i] - mx) * (y[i] - my);
      den += (x[i] - mx) * (x[i] - mx);
    }
    if (den === 0) throw new Error('Cannot regress vertical points (var(X) = 0)');
    const m = num / den;
    const b = my - m * mx;
    const p = pearson(x, y);
    const sign = b >= 0 ? '+' : '-';
    return {
      m: r(m, 6), b: r(b, 6), r: p.r, r2: p.r2,
      text: `y = ${r(m, 6)}x ${sign} ${r(Math.abs(b), 6)} (r = ${p.r}, r² = ${p.r2})`,
    };
  }

  // Error function (Abramowitz & Stegun 7.1.26)
  function erf(x) {
    const sign = x >= 0 ? 1 : -1;
    const ax = Math.abs(x);
    const t = 1 / (1 + 0.3275911 * ax);
    const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-ax * ax);
    return sign * y;
  }
  const stdNormCdf = (z) => 0.5 * (1 + erf(z / Math.SQRT2));
  const normpdf = (x, mu = 0, sigma = 1) => Math.exp(-0.5 * Math.pow((x - mu) / sigma, 2)) / (sigma * Math.sqrt(2 * Math.PI));
  const normcdf = (a, b, mu = 0, sigma = 1) => stdNormCdf((b - mu) / sigma) - stdNormCdf((a - mu) / sigma);
  const zscore = (x, mu = 0, sigma = 1) => (x - mu) / sigma;

  // Peter Acklam's inverse standard normal approximation
  function invnorm(p, mu = 0, sigma = 1) {
    p = +p; mu = +mu; sigma = +sigma;
    if (p <= 0 || p >= 1) throw new Error('invnorm probability p must be in (0, 1)');
    const a = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.3577518672690, -30.66479806614716, 2.506628277459239];
    const b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572];
    const c = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
    const d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416];
    const plow = 0.02425, phigh = 1 - plow;
    let z;
    if (p < plow) {
      const q = Math.sqrt(-2 * Math.log(p));
      z = (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
    } else if (p <= phigh) {
      const q = p - 0.5, rr = q * q;
      z = (((((a[0] * rr + a[1]) * rr + a[2]) * rr + a[3]) * rr + a[4]) * rr + a[5]) * q / (((((b[0] * rr + b[1]) * rr + b[2]) * rr + b[3]) * rr + b[4]) * rr + 1);
    } else {
      const q = Math.sqrt(-2 * Math.log(1 - p));
      z = -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
    }
    return mu + sigma * z;
  }

  function binompdf(n, p, k) {
    n = Math.round(n); k = Math.round(k);
    if (k < 0 || k > n || p < 0 || p > 1) return 0;
    let c = 1;
    for (let i = 1; i <= Math.min(k, n - k); i++) c = (c * (n - i + 1)) / i;
    return c * Math.pow(p, k) * Math.pow(1 - p, n - k);
  }
  function binomcdf(n, p, k) {
    let s = 0;
    for (let i = 0; i <= Math.floor(k); i++) s += binompdf(n, p, i);
    return s;
  }
  function expected(vals, probs) {
    const v = numArr(vals), p = numArr(probs);
    if (v.length !== p.length) throw new Error('expected(vals, probs) needs equal lengths');
    const E = v.reduce((s, x, i) => s + x * p[i], 0);
    const Var = v.reduce((s, x, i) => s + (x - E) * (x - E) * p[i], 0);
    return { E: r(E), Var: r(Var), text: `E(X) = ${r(E)}, Var(X) = ${r(Var)}, σ = ${r(Math.sqrt(Math.max(0, Var)))}` };
  }

  // --- CALCULUS (with strict singularity guards!) ---
  function diff(f, x0, h = 1e-6) {
    return (f(x0 - 2 * h) - 8 * f(x0 - h) + 8 * f(x0 + h) - f(x0 + 2 * h)) / (12 * h);
  }
  function diff2(f, x0, h = 1e-4) {
    return (-f(x0 - 2 * h) + 16 * f(x0 - h) - 30 * f(x0) + 16 * f(x0 + h) - f(x0 + 2 * h)) / (12 * h * h);
  }
  function diffN(f, x0, nRaw) {
    const n = Math.round(nRaw);
    if (n === 0) return f(x0);
    if (n === 1) return diff(f, x0);
    if (n === 2) return diff2(f, x0);
    if (n < 0 || n > 6) throw new Error('diffN supports order 0 ≤ n ≤ 6');
    const h = n >= 5 ? 0.05 : n >= 4 ? 0.02 : 0.008;
    let sum = 0;
    const binom = (k) => {
      let c = 1;
      for (let i = 1; i <= k; i++) c = (c * (n - i + 1)) / i;
      return c;
    };
    for (let k = 0; k <= n; k++) {
      sum += ((k % 2 === 0 ? 1 : -1) * binom(k)) * f(x0 + (n / 2 - k) * h);
    }
    return sum / Math.pow(h, n);
  }

  function limit(f, a) {
    if (a === Infinity || a === -Infinity) {
      const sign = a > 0 ? 1 : -1;
      const v1 = f(sign * 1e4), v2 = f(sign * 1e6);
      if (!Number.isFinite(v1) || !Number.isFinite(v2)) return { text: 'Diverges (∞ or undefined)' };
      if (Math.abs(v2 - v1) < 1e-3) return { value: r(v2, 7), text: `${r(v2, 7)}` };
      return { text: v2 > 1e8 ? '+∞' : v2 < -1e8 ? '-∞' : `≈ ${r(v2, 6)}` };
    }
    const hs = [1e-3, 1e-5, 1e-7];
    const lefts = hs.map((h) => f(a - h));
    const rights = hs.map((h) => f(a + h));
    const L = lefts[2], R = rights[2];
    const lInf = Math.abs(L) > 1e7 || !Number.isFinite(L);
    const rInf = Math.abs(R) > 1e7 || !Number.isFinite(R);
    if (lInf || rInf) return { exists: false, text: `DNE (L=${lInf ? '±∞' : r(L)}, R=${rInf ? '±∞' : r(R)})` };
    if (Math.abs(L - R) < 1e-3) {
      const avg = 0.5 * (L + R);
      const val = Math.abs(avg - Math.round(avg)) < 1e-5 ? Math.round(avg) : r(avg, 7);
      const fAtA = f(a);
      const disc = !Number.isFinite(fAtA) || Math.abs(fAtA - avg) > 1e-3 ? ' (removable hole)' : '';
      return { exists: true, value: val, text: `${val}${disc}` };
    }
    return { exists: false, left: r(L, 6), right: r(R, 6), text: `DNE — jump (L=${r(L, 6)}, R=${r(R, 6)})` };
  }

  function simpson(f, a, b) {
    const c = 0.5 * (a + b);
    return ((b - a) / 6) * (f(a) + 4 * f(c) + f(b));
  }

  // Adaptive Simpson with fast singularity detection so int(1/x, -1, 1) errors in < 20ms
  function integrate(f, a, b, tol = 1e-8) {
    if (a === b) return 0;
    const sign = b < a ? -1 : 1;
    const lo = Math.min(a, b), hi = Math.max(a, b);
    // Pre-scan interior for poles / NaNs
    const samples = 128;
    let maxAbs = 0;
    for (let i = 1; i < samples; i++) {
      const x = lo + ((hi - lo) * i) / samples;
      const y = f(x);
      if (!Number.isFinite(y) || Math.abs(y) > 1e9) {
        throw new Error(`Singularity or discontinuity detected near x = ${r(x, 5)}`);
      }
      if (Math.abs(y) > maxAbs) maxAbs = Math.abs(y);
    }
    const fa = Number.isFinite(f(lo)) ? f(lo) : f(lo + 1e-9);
    const fb = Number.isFinite(f(hi)) ? f(hi) : f(hi - 1e-9);
    if (!Number.isFinite(fa) || !Number.isFinite(fb) || Math.abs(fa) > 1e9 || Math.abs(fb) > 1e9) {
      throw new Error('Integral diverges at an endpoint');
    }

    let evalCount = 0;
    const MAX_EVALS = 12000;
    function rec(x0, x1, whole, depth) {
      if (evalCount > MAX_EVALS) throw new Error('Divergent or highly singular integral');
      evalCount += 2;
      const m = 0.5 * (x0 + x1);
      const fm = f(m);
      if (!Number.isFinite(fm) || Math.abs(fm) > 1e9) {
        throw new Error(`Singularity detected near x = ${r(m, 5)}`);
      }
      const left = simpson(f, x0, m);
      const right = simpson(f, m, x1);
      const delta = left + right - whole;
      if (depth <= 0 || Math.abs(delta) <= 15 * tol) return left + right + delta / 15;
      return rec(x0, m, left, depth - 1) + rec(m, x1, right, depth - 1);
    }
    // Split into 8 initial subintervals to avoid missing symmetric cancellations (like 1/x on [-1,1])
    const segs = 8;
    let total = 0;
    for (let i = 0; i < segs; i++) {
      const s0 = lo + ((hi - lo) * i) / segs;
      const s1 = lo + ((hi - lo) * (i + 1)) / segs;
      const sMid = 0.5 * (s0 + s1);
      const y0 = i === 0 ? fa : f(s0);
      const y1 = i === segs - 1 ? fb : f(s1);
      const ym = f(sMid);
      if (!Number.isFinite(y0) || !Number.isFinite(y1) || !Number.isFinite(ym) || Math.abs(y0) > 1e9 || Math.abs(y1) > 1e9 || Math.abs(ym) > 1e9) {
        throw new Error(`Singularity detected near x = ${r(sMid, 5)}`);
      }
      total += rec(s0, s1, ((s1 - s0) / 6) * (y0 + 4 * ym + y1), 12);
    }
    return sign * total;
  }

  function riemann(f, a, b, nRaw = 10, modeRaw = 'mid') {
    const n = Math.max(1, Math.min(2000, Math.round(nRaw)));
    const mode = String(modeRaw || 'mid').replace(/^["']|["']$/g, '').toLowerCase();
    const dx = (b - a) / n;
    let sum = 0;
    for (let i = 0; i < n; i++) {
      const xL = a + i * dx, xR = xL + dx;
      if (mode === 'left') sum += f(xL) * dx;
      else if (mode === 'right') sum += f(xR) * dx;
      else if (mode === 'trap') sum += 0.5 * (f(xL) + f(xR)) * dx;
      else sum += f(0.5 * (xL + xR)) * dx;
    }
    return sum;
  }

  function extrema(f, a, b) {
    const steps = 240;
    const dx = (b - a) / steps;
    const crits = [];
    const infl = [];
    let prevD = diff(f, a);
    let prevD2 = diff2(f, a);
    for (let i = 1; i <= steps; i++) {
      const x = a + i * dx;
      const d = diff(f, x);
      const d2 = diff2(f, x);
      if (Number.isFinite(prevD) && Number.isFinite(d) && prevD * d <= 0 && Math.abs(d - prevD) < 1e4) {
        // Bisect derivative
        let lo = x - dx, hi = x;
        for (let k = 0; k < 28; k++) {
          const m = 0.5 * (lo + hi);
          const dm = diff(f, m);
          if (dm * prevD <= 0) hi = m; else lo = m;
        }
        const xr = 0.5 * (lo + hi);
        const yr = f(xr);
        const curD2 = diff2(f, xr);
        if (Number.isFinite(yr) && (!crits.length || Math.abs(crits[crits.length - 1].x - xr) > 1e-4)) {
          const kind = curD2 < -1e-4 ? 'max' : curD2 > 1e-4 ? 'min' : 'saddle';
          crits.push({ x: r(xr, 5), y: r(yr, 5), kind });
        }
      }
      if (Number.isFinite(prevD2) && Number.isFinite(d2) && prevD2 * d2 <= 0 && Math.abs(d2 - prevD2) < 1e4) {
        const xr = x - dx / 2;
        if (Number.isFinite(f(xr)) && (!infl.length || Math.abs(infl[infl.length - 1].x - xr) > 1e-3)) {
          infl.push({ x: r(xr, 4), y: r(f(xr), 4) });
        }
      }
      prevD = d; prevD2 = d2;
    }
    return { crits, infl };
  }

  function euler(fxy, x0, y0, h, stepsRaw) {
    const steps = Math.max(1, Math.min(2000, Math.round(stepsRaw)));
    let x = x0, y = y0;
    for (let i = 0; i < steps; i++) {
      const slope = fxy(x, y);
      if (!Number.isFinite(slope)) throw new Error(`Slope became non-finite at x = ${r(x, 5)}`);
      y += h * slope;
      x += h;
    }
    return { x: r(x, 7), y: r(y, 7), text: `y(${r(x, 6)}) ≈ ${r(y, 7)}` };
  }

  // --- COMPLEX & SEQUENCES ---
  function demoivre(z, n) {
    const rad = Math.hypot(z.re, z.im);
    const th = Math.atan2(z.im, z.re);
    const rn = Math.pow(rad, n);
    return { re: rn * Math.cos(n * th), im: rn * Math.sin(n * th) };
  }
  function croots(z, nRaw) {
    const n = Math.round(nRaw);
    if (n < 1 || n > 24) throw new Error('croots supports 1 ≤ n ≤ 24');
    const rad = Math.hypot(z.re, z.im);
    const th = Math.atan2(z.im, z.re);
    const rn = Math.pow(rad, 1 / n);
    const out = [];
    for (let k = 0; k < n; k++) {
      const a = (th + 2 * Math.PI * k) / n;
      out.push({ re: rn * Math.cos(a), im: rn * Math.sin(a) });
    }
    return out;
  }

  function arithSeq(a1, d, n) {
    const an = a1 + (n - 1) * d;
    const sn = (n / 2) * (a1 + an);
    return `a${n} = ${r(an)}, S${n} = ${r(sn)}`;
  }
  function geomSeq(a1, ratio, n) {
    const an = a1 * Math.pow(ratio, n - 1);
    const sn = ratio === 1 ? a1 * n : a1 * ((1 - Math.pow(ratio, n)) / (1 - ratio));
    const sInf = Math.abs(ratio) < 1 ? `, S∞ = ${r(a1 / (1 - ratio))}` : '';
    return `a${n} = ${r(an)}, S${n} = ${r(sn)}${sInf}`;
  }

  // --- 3D VECTORS & SOLID GEOMETRY ---
  const mag = (v) => Math.hypot(...v);
  const dot = (a, b) => a.reduce((s, x, i) => s + x * (b[i] || 0), 0);
  const cross = (a, b) => [a[1] * (b[2] || 0) - (a[2] || 0) * b[1], (a[2] || 0) * b[0] - a[0] * (b[2] || 0), a[0] * b[1] - a[1] * b[0]];
  const unit = (v) => { const m = mag(v); if (m === 0) throw new Error('Zero vector'); return v.map((x) => r(x / m, 6)); };
  const vangle = (a, b, isDeg = true) => {
    const d = mag(a) * mag(b);
    if (d === 0) throw new Error('Zero vector');
    const ang = Math.acos(Math.max(-1, Math.min(1, dot(a, b) / d)));
    return isDeg ? toDeg(ang) : ang;
  };
  const proj = (a, b) => {
    const b2 = dot(b, b);
    if (b2 === 0) throw new Error('Zero target vector');
    const s = dot(a, b) / b2;
    return b.map((x) => r(x * s, 6));
  };
  const dircos = (v) => { const m = mag(v); if (m === 0) throw new Error('Zero vector'); return v.map((x) => r(x / m, 6)); };
  const distPointPlane = (pt, plane) => Math.abs(plane[0] * pt[0] + plane[1] * pt[1] + plane[2] * pt[2] + plane[3]) / Math.hypot(plane[0], plane[1], plane[2]);
  const distPointLine = (p, linePt, dir) => {
    const diffV = [p[0] - linePt[0], p[1] - linePt[1], (p[2] || 0) - (linePt[2] || 0)];
    return mag(cross(diffV, dir)) / mag(dir);
  };
  const planeFromPoints = (p1, p2, p3) => {
    const v1 = [p2[0] - p1[0], p2[1] - p1[1], (p2[2] || 0) - (p1[2] || 0)];
    const v2 = [p3[0] - p1[0], p3[1] - p1[1], (p3[2] || 0) - (p1[2] || 0)];
    const n = cross(v1, v2);
    const D = -(n[0] * p1[0] + n[1] * p1[1] + n[2] * (p1[2] || 0));
    return `${r(n[0])}x + ${r(n[1])}y + ${r(n[2])}z + ${r(D)} = 0`;
  };
  const linePlaneIntersect = (p0, d, plane) => {
    const denom = plane[0] * d[0] + plane[1] * d[1] + plane[2] * d[2];
    if (Math.abs(denom) < 1e-12) return 'Parallel (no unique intersection)';
    const t = -(plane[0] * p0[0] + plane[1] * p0[1] + plane[2] * p0[2] + plane[3]) / denom;
    return [r(p0[0] + t * d[0]), r(p0[1] + t * d[1]), r(p0[2] + t * d[2])];
  };
  const skewDist = (p1, d1, p2, d2) => {
    const n = cross(d1, d2);
    const nm = mag(n);
    const diffV = [p2[0] - p1[0], p2[1] - p1[1], p2[2] - p1[2]];
    if (nm < 1e-12) return r(mag(cross(diffV, d1)) / mag(d1));
    return r(Math.abs(dot(diffV, n)) / nm);
  };

  return {
    r, formatComplex, coterminal, triangle,
    polyDiv, polyRoots, parabola,
    isMatrix, matAdd, matSub, matMul, matTrans, matTrace, matRref, matRank, matDet, matInv, cramer, triArea, linprog,
    pascal, binomial, mean, median, mode, quartiles, variance, stdev, stdevp, summary,
    pearson, spearman, linreg, erf, zscore, normpdf, normcdf, invnorm, binompdf, binomcdf, expected,
    diff, diff2, diffN, limit, integrate, riemann, extrema, euler,
    cAdd, cSub, cMul, cDiv, cAbs, demoivre, croots, arithSeq, geomSeq,
    mag, dot, cross, unit, vangle, proj, dircos,
    distPointPlane, distPointLine, planeFromPoints, linePlaneIntersect, skewDist,
    volSphere: (rad) => (4 / 3) * Math.PI * rad ** 3,
    volCone: (rad, h) => (1 / 3) * Math.PI * rad * rad * h,
    volCyl: (rad, h) => Math.PI * rad * rad * h,
    volPyramid: (baseArea, h) => (1 / 3) * baseArea * h,
    scaleRatio: (k) => `Length: ${r(k)}, Area: ${r(k * k)}, Volume: ${r(k * k * k)}`,
    toPolar: (x, y, isDeg = true) => ({ r: r(Math.hypot(x, y)), theta: r(isDeg ? toDeg(Math.atan2(y, x)) : Math.atan2(y, x)) }),
    toRect: (rad, th, isDeg = true) => { const a = isDeg ? toRad(th) : th; return { x: r(rad * Math.cos(a)), y: r(rad * Math.sin(a)) }; },
  };
});
