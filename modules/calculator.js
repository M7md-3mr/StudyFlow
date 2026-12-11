(function (global) {
  const CONSTANTS = {
    pi: Math.PI,
    e: Math.E,
    mu0: 4 * Math.PI * 1e-7,
    eps0: 8.8541878128e-12,
    c: 299792458,
    h: 6.62607015e-34,
    hbar: 1.054571817e-34,
    g: 9.80665,
    G: 6.6743e-11,
    kb: 1.380649e-23,
    k: 1.380649e-23,
    na: 6.02214076e23,
    qe: 1.602176634e-19,
    me: 9.1093837015e-31,
    mp: 1.67262192369e-27,
    r: 8.314462618,
  };

  function gcdNum(a, b) {
    let x = Math.abs(Math.round(a)), y = Math.abs(Math.round(b));
    while (y) { const t = y; y = x % y; x = t; }
    return x;
  }

  function nCr(n, r) {
    if (n < 0 || r < 0 || r > n || Math.floor(n) !== n || Math.floor(r) !== r) throw new Error('nCr requires integers 0 ≤ r ≤ n');
    return factorial(n) / (factorial(r) * factorial(n - r));
  }

  function nPr(n, r) {
    if (n < 0 || r < 0 || r > n || Math.floor(n) !== n || Math.floor(r) !== r) throw new Error('nPr requires integers 0 ≤ r ≤ n');
    return factorial(n) / factorial(n - r);
  }

  function factorial(n) {
    if (!Number.isFinite(n) || n < 0 || Math.floor(n) !== n || n > 170) {
      throw new Error('Factorial requires integer 0..170');
    }
    let res = 1;
    for (let i = 2; i <= n; i++) res *= i;
    return res;
  }

  function tokenize(expr) {
    const tokens = [];
    let i = 0;
    const s = String(expr || '').replace(/\*\*/g, '^').replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-').replace(/π/g, 'pi');
    while (i < s.length) {
      const ch = s[i];
      if (/\s/.test(ch)) { i++; continue; }
      if (/[0-9.]/.test(ch)) {
        let numStr = '';
        while (i < s.length && /[0-9.]/.test(s[i])) numStr += s[i++];
        if (i < s.length && (s[i] === 'e' || s[i] === 'E')) {
          const next = s[i + 1];
          const next2 = s[i + 2];
          if (/[0-9]/.test(next) || ((next === '+' || next === '-') && /[0-9]/.test(next2))) {
            numStr += s[i++];
            if (s[i] === '+' || s[i] === '-') numStr += s[i++];
            while (i < s.length && /[0-9]/.test(s[i])) numStr += s[i++];
          }
        }
        const val = Number(numStr);
        if (Number.isNaN(val)) throw new Error(`Invalid number: ${numStr}`);
        tokens.push({ type: 'num', value: val });
        continue;
      }
      if (/[a-zA-Z_]/.test(ch)) {
        let id = '';
        while (i < s.length && /[a-zA-Z0-9_]/.test(s[i])) id += s[i++];
        tokens.push({ type: 'id', value: id });
        continue;
      }
      if ('+-*/^()!,%'.includes(ch)) {
        tokens.push({ type: 'op', value: ch });
        i++;
        continue;
      }
      throw new Error(`Unexpected symbol "${ch}"`);
    }

    // Insert implicit multiplication (e.g., 2pi, 4(3+1), (2)(3), 2sin(30))
    const expanded = [];
    for (let k = 0; k < tokens.length; k++) {
      const cur = tokens[k];
      const prev = expanded[expanded.length - 1];
      if (prev) {
        const prevEndsValue = prev.type === 'num' || (prev.type === 'op' && (prev.value === ')' || prev.value === '!' || prev.value === '%'));
        const curStartsValue = cur.type === 'num' || cur.type === 'id' || (cur.type === 'op' && cur.value === '(');
        if (prevEndsValue && curStartsValue) {
          expanded.push({ type: 'op', value: '*' });
        }
      }
      expanded.push(cur);
    }
    return expanded;
  }

  function evaluateReal(expr, opts = {}) {
    const useDeg = opts.deg !== false;
    const vars = opts.vars || {};
    const ans = typeof opts.ans === 'number' ? opts.ans : 0;
    const tokens = tokenize(expr);
    if (tokens.length === 0) throw new Error('Empty expression');
    let pos = 0;

    const toRad = (v) => (useDeg ? (v * Math.PI) / 180 : v);
    const fromRad = (v) => (useDeg ? (v * 180) / Math.PI : v);

    const FUNCS = {
      sin: (x) => Math.sin(toRad(x)),
      cos: (x) => Math.cos(toRad(x)),
      tan: (x) => Math.tan(toRad(x)),
      asin: (x) => fromRad(Math.asin(x)),
      acos: (x) => fromRad(Math.acos(x)),
      atan: (x) => fromRad(Math.atan(x)),
      sinh: Math.sinh,
      cosh: Math.cosh,
      tanh: Math.tanh,
      ln: Math.log,
      log: Math.log10,
      log10: Math.log10,
      log2: Math.log2,
      sqrt: Math.sqrt,
      cbrt: Math.cbrt,
      abs: Math.abs,
      exp: Math.exp,
      floor: Math.floor,
      ceil: Math.ceil,
      round: Math.round,
    };

    const MULTI_FUNCS = {
      ncr: (a, b) => nCr(a, b),
      npr: (a, b) => nPr(a, b),
      logb: (x, b) => Math.log(x) / Math.log(b),
      mod: (a, b) => ((a % b) + b) % b,
      min: (...args) => Math.min(...args),
      max: (...args) => Math.max(...args),
      gcd: (a, b) => gcdNum(a, b),
      pow: (a, b) => Math.pow(a, b),
    };

    function peek() { return tokens[pos]; }
    function consume() { return tokens[pos++]; }

    function parseExpr() {
      let left = parseTerm();
      while (peek() && peek().type === 'op' && (peek().value === '+' || peek().value === '-')) {
        const op = consume().value;
        const right = parseTerm();
        left = op === '+' ? left + right : left - right;
      }
      return left;
    }

    function parseTerm() {
      let left = parseUnary();
      while (peek() && peek().type === 'op' && (peek().value === '*' || peek().value === '/')) {
        const op = consume().value;
        const right = parseUnary();
        left = op === '*' ? left * right : left / right;
      }
      return left;
    }

    function parseUnary() {
      if (peek() && peek().type === 'op' && (peek().value === '+' || peek().value === '-')) {
        const op = consume().value;
        const val = parseUnary();
        return op === '-' ? -val : val;
      }
      return parsePower();
    }

    function parsePower() {
      let base = parsePostfix();
      if (peek() && peek().type === 'op' && peek().value === '^') {
        consume();
        const exp = parseUnary();
        return Math.pow(base, exp);
      }
      return base;
    }

    function parsePostfix() {
      let val = parsePrimary();
      while (peek() && peek().type === 'op' && (peek().value === '!' || peek().value === '%')) {
        const op = consume().value;
        val = op === '!' ? factorial(val) : val / 100;
      }
      return val;
    }

    function parsePrimary() {
      const t = peek();
      if (!t) throw new Error('Unexpected end of expression');
      if (t.type === 'num') { consume(); return t.value; }
      if (t.type === 'op' && t.value === '(') {
        consume();
        const v = parseExpr();
        if (!peek() || peek().value !== ')') throw new Error('Missing closing ")"');
        consume();
        return v;
      }
      if (t.type === 'id') {
        consume();
        const lower = t.value.toLowerCase();
        if (peek() && peek().type === 'op' && peek().value === '(') {
          consume();
          const args = [parseExpr()];
          while (peek() && peek().type === 'op' && peek().value === ',') {
            consume();
            args.push(parseExpr());
          }
          if (!peek() || peek().value !== ')') throw new Error(`Missing ")" after ${t.value}`);
          consume();
          if (MULTI_FUNCS[lower]) return MULTI_FUNCS[lower](...args);
          if (!FUNCS[lower]) throw new Error(`Unknown function: ${t.value}`);
          if (args.length !== 1) throw new Error(`${t.value}() expects 1 argument`);
          return FUNCS[lower](args[0]);
        }
        if (lower === 'ans') return ans;
        if (Object.prototype.hasOwnProperty.call(vars, t.value)) return vars[t.value];
        if (Object.prototype.hasOwnProperty.call(vars, lower)) return vars[lower];
        if (t.value === 'G') return CONSTANTS.G;
        if (Object.prototype.hasOwnProperty.call(CONSTANTS, lower)) return CONSTANTS[lower];
        throw new Error(`Unknown identifier: ${t.value}`);
      }
      throw new Error(`Unexpected token: ${t.value}`);
    }

    const result = parseExpr();
    if (pos < tokens.length) throw new Error(`Unexpected token: ${tokens[pos].value}`);
    if (!Number.isFinite(result)) throw new Error('Result is undefined or infinite');
    return result;
  }

  function formatNumber(n) {
    if (!Number.isFinite(n)) return 'NaN';
    if (Math.abs(n) < 1e-13) return '0';
    if (Math.abs(n) >= 1e9 || (Math.abs(n) > 0 && Math.abs(n) < 1e-4)) {
      return n.toExponential(6).replace(/\.?0+e/, 'e');
    }
    return Number(n.toPrecision(10)).toString();
  }

  // Complex Arithmetic Engine (a + bi / j)
  const C = {
    add: (a, b) => ({ re: a.re + b.re, im: a.im + b.im }),
    sub: (a, b) => ({ re: a.re - b.re, im: a.im - b.im }),
    mul: (a, b) => ({ re: a.re * b.re - a.im * b.im, im: a.re * b.im + a.im * b.re }),
    div: (a, b) => {
      const den = b.re * b.re + b.im * b.im;
      if (den === 0) throw new Error('Division by zero');
      return { re: (a.re * b.re + a.im * b.im) / den, im: (a.im * b.re - a.re * b.im) / den };
    },
    pow: (a, b) => {
      const r = Math.hypot(a.re, a.im);
      const th = Math.atan2(a.im, a.re);
      if (r === 0) return { re: 0, im: 0 };
      const lnR = Math.log(r);
      const mag = Math.exp(b.re * lnR - b.im * th);
      const ang = b.im * lnR + b.re * th;
      return { re: mag * Math.cos(ang), im: mag * Math.sin(ang) };
    },
    fmt: (z) => {
      const re = Math.abs(z.re) < 1e-11 ? 0 : z.re;
      const im = Math.abs(z.im) < 1e-11 ? 0 : z.im;
      if (im === 0) return formatNumber(re);
      if (re === 0) return `${formatNumber(im)}i`;
      return `${formatNumber(re)} ${im >= 0 ? '+' : '-'} ${formatNumber(Math.abs(im))}i`;
    },
  };

  function evaluateComplex(expr) {
    const tokens = tokenize(expr);
    if (!tokens.length) throw new Error('Empty complex expression');
    let pos = 0;
    const peek = () => tokens[pos];
    const consume = () => tokens[pos++];

    function parseE() {
      let l = parseT();
      while (peek() && peek().type === 'op' && (peek().value === '+' || peek().value === '-')) {
        const op = consume().value;
        const r = parseT();
        l = op === '+' ? C.add(l, r) : C.sub(l, r);
      }
      return l;
    }
    function parseT() {
      let l = parseU();
      while (peek() && peek().type === 'op' && (peek().value === '*' || peek().value === '/')) {
        const op = consume().value;
        const r = parseU();
        l = op === '*' ? C.mul(l, r) : C.div(l, r);
      }
      return l;
    }
    function parseU() {
      if (peek() && peek().type === 'op' && (peek().value === '+' || peek().value === '-')) {
        const op = consume().value;
        const v = parseU();
        return op === '-' ? { re: -v.re, im: -v.im } : v;
      }
      return parseP();
    }
    function parseP() {
      const base = parseAtom();
      if (peek() && peek().type === 'op' && peek().value === '^') {
        consume();
        return C.pow(base, parseU());
      }
      return base;
    }
    function parseAtom() {
      const t = peek();
      if (!t) throw new Error('Unexpected end');
      if (t.type === 'num') { consume(); return { re: t.value, im: 0 }; }
      if (t.type === 'id') {
        consume();
        const low = t.value.toLowerCase();
        if (low === 'i' || low === 'j') return { re: 0, im: 1 };
        if (low === 'pi') return { re: Math.PI, im: 0 };
        if (low === 'e') return { re: Math.E, im: 0 };
        throw new Error(`Unknown complex symbol "${t.value}"`);
      }
      if (t.type === 'op' && t.value === '(') {
        consume();
        const v = parseE();
        if (!peek() || peek().value !== ')') throw new Error('Missing ")"');
        consume();
        return v;
      }
      throw new Error(`Unexpected "${t.value}"`);
    }

    const z = parseE();
    if (pos < tokens.length) throw new Error(`Unexpected "${tokens[pos].value}"`);
    const mag = Math.hypot(z.re, z.im);
    const deg = (Math.atan2(z.im, z.re) * 180) / Math.PI;
    return {
      rect: C.fmt(z),
      polar: `${formatNumber(mag)} ∠ ${formatNumber(deg)}°`,
      conj: C.fmt({ re: z.re, im: -z.im }),
    };
  }

  // Quadratic & Cubic Solver (real & complex roots)
  function solveQuadratic(a, b, c) {
    if (Math.abs(a) < 1e-14) {
      if (Math.abs(b) < 1e-14) throw new Error('Coefficient a and b cannot both be 0');
      return { lines: [`Linear root: x = ${formatNumber(-c / b)}`] };
    }
    const disc = b * b - 4 * a * c;
    const vx = -b / (2 * a);
    const vy = a * vx * vx + b * vx + c;
    if (disc >= 0) {
      const sq = Math.sqrt(disc);
      const x1 = (-b + sq) / (2 * a);
      const x2 = (-b - sq) / (2 * a);
      return {
        lines: [
          `x₁ = ${formatNumber(x1)}`,
          `x₂ = ${formatNumber(x2)}`,
          `Δ = ${formatNumber(disc)}  |  Vertex (${formatNumber(vx)}, ${formatNumber(vy)})`,
        ],
      };
    }
    const re = -b / (2 * a);
    const im = Math.sqrt(-disc) / (2 * a);
    return {
      lines: [
        `x₁ = ${C.fmt({ re, im })}`,
        `x₂ = ${C.fmt({ re, im: -im })}`,
        `Δ = ${formatNumber(disc)} (Complex conjugate roots)`,
      ],
    };
  }

  function solveCubic(a, b, c, d) {
    if (Math.abs(a) < 1e-14) return solveQuadratic(b, c, d);
    // Depressed cubic t^3 + pt + q = 0 where x = t - b/(3a)
    const B = b / a, C2 = c / a, D = d / a;
    const p = C2 - (B * B) / 3;
    const q = (2 * B * B * B) / 27 - (B * C2) / 3 + D;
    const disc = (q * q) / 4 + (p * p * p) / 27;
    const shift = -B / 3;

    if (disc > 1e-12) {
      const sq = Math.sqrt(disc);
      const u = Math.cbrt(-q / 2 + sq);
      const v = Math.cbrt(-q / 2 - sq);
      const r1 = u + v + shift;
      const re = -(u + v) / 2 + shift;
      const im = ((u - v) * Math.sqrt(3)) / 2;
      return {
        lines: [
          `x₁ = ${formatNumber(r1)}`,
          `x₂ = ${C.fmt({ re, im })}`,
          `x₃ = ${C.fmt({ re, im: -im })}`,
        ],
      };
    }
    if (Math.abs(p) < 1e-14) {
      const r = Math.cbrt(-q) + shift;
      return { lines: [`Triple root: x = ${formatNumber(r)}`] };
    }
    const r = Math.sqrt((-p * p * p) / 27);
    const phi = Math.acos(Math.max(-1, Math.min(1, -q / (2 * r))));
    const mag = 2 * Math.cbrt(r);
    const roots = [0, 1, 2].map((k) => mag * Math.cos((phi + 2 * Math.PI * k) / 3) + shift);
    return {
      lines: roots.map((val, idx) => `x${['₁', '₂', '₃'][idx]} = ${formatNumber(val)}`),
    };
  }

  // Numerical Derivative & Definite Integral (radians)
  function numericalDerivative(expr, x0) {
    const f = (x) => evaluateReal(expr, { deg: false, vars: { x } });
    const h = 1e-5;
    // 5-point stencil for high accuracy
    const val = (-f(x0 + 2 * h) + 8 * f(x0 + h) - 8 * f(x0 - h) + f(x0 - 2 * h)) / (12 * h);
    return formatNumber(val);
  }

  function definiteIntegral(expr, a, b) {
    const f = (x) => evaluateReal(expr, { deg: false, vars: { x } });
    const n = 400; // even subintervals for Simpson's Rule
    const h = (b - a) / n;
    let sum = f(a) + f(b);
    for (let i = 1; i < n; i++) {
      sum += (i % 2 === 0 ? 2 : 4) * f(a + i * h);
    }
    return formatNumber((h / 3) * sum);
  }

  // Matrix Operations (2x2 & 3x3)
  function matrixDet(m) {
    if (m.length === 2) return m[0][0] * m[1][1] - m[0][1] * m[1][0];
    return (
      m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) -
      m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) +
      m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0])
    );
  }

  function matrixTranspose(m) {
    return m[0].map((_, c) => m.map((row) => row[c]));
  }

  function matrixInverse(m) {
    const det = matrixDet(m);
    if (Math.abs(det) < 1e-12) throw new Error('Singular matrix (det = 0, no inverse)');
    if (m.length === 2) {
      return [
        [m[1][1] / det, -m[0][1] / det],
        [-m[1][0] / det, m[0][0] / det],
      ];
    }
    const cof = (r, c) => {
      const sub = [];
      for (let i = 0; i < 3; i++) {
        if (i === r) continue;
        const row = [];
        for (let j = 0; j < 3; j++) if (j !== c) row.push(m[i][j]);
        sub.push(row);
      }
      return ((r + c) % 2 === 0 ? 1 : -1) * (sub[0][0] * sub[1][1] - sub[0][1] * sub[1][0]);
    };
    const inv = [[], [], []];
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        inv[c][r] = cof(r, c) / det;
      }
    }
    return inv;
  }

  function formatMatrix(m) {
    return m.map((row) => '[ ' + row.map((v) => formatNumber(v).padStart(7)).join('  ') + ' ]').join('\n');
  }

  function toExactFraction(val) {
    if (!Number.isFinite(val)) return null;
    if (Math.abs(val - Math.round(val)) < 1e-10) return String(Math.round(val));
    const sign = val < 0 ? '-' : '';
    const abs = Math.abs(val);
    // Check simple multiples of pi
    const piRatio = abs / Math.PI;
    for (let den = 1; den <= 12; den++) {
      const num = Math.round(piRatio * den);
      if (num > 0 && Math.abs(piRatio - num / den) < 1e-8) {
        if (den === 1) return `${sign}${num === 1 ? '' : num}π`;
        return `${sign}${num === 1 ? '' : num}π/${den}`;
      }
    }
    // Continued fraction rational approximation (max denominator 1000)
    let h1 = 1, h2 = 0, k1 = 0, k2 = 1, b = abs;
    for (let iter = 0; iter < 16; iter++) {
      const a = Math.floor(b);
      const h = a * h1 + h2;
      const k = a * k1 + k2;
      if (k > 1000) break;
      h2 = h1; h1 = h; k2 = k1; k1 = k;
      if (Math.abs(abs - h / k) < 1e-9) return `${sign}${h}/${k}`;
      const rem = b - a;
      if (rem < 1e-12) break;
      b = 1 / rem;
    }
    if (k1 > 1 && Math.abs(abs - h1 / k1) < 1e-7) return `${sign}${h1}/${k1}`;
    return null;
  }

  // Smart Equation & Expression Solver (handles linear, quadratic, cubic, general f(x)=g(x), int(), diff(), complex, real!)
  function solveEquationString(raw, opts = {}) {
    const parts = raw.split('=');
    if (parts.length !== 2) throw new Error('Equation must have one "="');
    const lhs = parts[0].trim();
    const rhs = parts[1].trim();
    if (!lhs || !rhs) throw new Error('Incomplete equation');
    const fn = (x) => evaluateReal(`(${lhs}) - (${rhs})`, { deg: opts.deg !== false, vars: { x } });

    // Detect polynomial up to degree 3 via finite differences (exact!)
    try {
      const y0 = fn(0), y1 = fn(1), ym1 = fn(-1), y2 = fn(2), ym2 = fn(-2);
      const d = y0;
      const a = (y2 - 2 * y1 + 2 * ym1 - ym2) / 12;
      const b = (y1 + ym1 - 2 * y0) / 2;
      const c = (y1 - ym1) / 2 - a;
      const testPts = [0.5, -0.5, 7, -13, 37];
      const isPoly = testPts.every((x) => {
        const pred = a * x * x * x + b * x * x + c * x + d;
        return Math.abs(pred - fn(x)) < 1e-7 * (1 + Math.abs(pred));
      });
      if (isPoly) {
        if (Math.abs(a) > 1e-10) return solveCubic(a, b, c, d);
        if (Math.abs(b) > 1e-10) return solveQuadratic(b, c, d);
        if (Math.abs(c) > 1e-10) return { lines: [`x = ${formatNumber(-d / c)}`] };
        return { lines: [Math.abs(d) < 1e-10 ? 'All real numbers x' : 'No solution'] };
      }
    } catch {}

    // General numerical root finder across [-100, 100]
    const roots = [];
    const addRoot = (r) => {
      if (!Number.isFinite(r)) return;
      try {
        if (Math.abs(fn(r)) > 1e-5) return;
      } catch {
        return;
      }
      if (!roots.some((ex) => Math.abs(ex - r) < 1e-4)) roots.push(r);
    };
    const starts = [-90, -50, -30, -15, -5, -2, -1, -0.5, 0, 0.5, 1, 2, 5, 15, 30, 45, 60, 90];
    for (const s0 of starts) {
      let x = s0;
      for (let it = 0; it < 40; it++) {
        let fx, dfx;
        try {
          fx = fn(x);
          dfx = (fn(x + 1e-6) - fn(x - 1e-6)) / 2e-6;
        } catch { break; }
        if (Math.abs(fx) < 1e-10) { addRoot(x); break; }
        if (Math.abs(dfx) < 1e-12) break;
        x = x - fx / dfx;
        if (!Number.isFinite(x) || Math.abs(x) > 1e8) break;
      }
      addRoot(x);
    }
    roots.sort((u, v) => (Math.abs(u) - Math.abs(v)) || (v - u));
    if (!roots.length) throw new Error('No real roots found');
    return { lines: roots.slice(0, 6).map((r, i) => `x${roots.length > 1 ? (i + 1) : ''} = ${formatNumber(r)}`) };
  }

  function solveSmartInput(rawInput, opts = {}) {
    const s = String(rawInput || '').trim();
    if (!s) throw new Error('Enter a math expression or equation');

    // int(expr, a, b)
    const intMatch = s.match(/^int\s*\((.+),([^,]+),([^,]+)\)$/i);
    if (intMatch) {
      const a = evaluateReal(intMatch[2], { deg: false });
      const b = evaluateReal(intMatch[3], { deg: false });
      const val = definiteIntegral(intMatch[1].trim(), a, b);
      return { kind: 'calc', primary: val, lines: [`∫[${formatNumber(a)}, ${formatNumber(b)}] dx = ${val}`], numeric: Number(val) };
    }

    // diff(expr, x0)
    const diffMatch = s.match(/^diff\s*\((.+),([^,]+)\)$/i);
    if (diffMatch) {
      const x0 = evaluateReal(diffMatch[2], { deg: false });
      const val = numericalDerivative(diffMatch[1].trim(), x0);
      return { kind: 'calc', primary: val, lines: [`d/dx at x=${formatNumber(x0)} → ${val}`], numeric: Number(val) };
    }

    // Equation with '=' and variable x
    if (s.includes('=')) {
      const res = solveEquationString(s, opts);
      return { kind: 'eqn', primary: res.lines[0], lines: res.lines };
    }

    // Complex expression (contains standalone token i or j)
    let hasImag = false;
    try {
      hasImag = tokenize(s).some((t) => t.type === 'id' && (t.value.toLowerCase() === 'i' || t.value.toLowerCase() === 'j'));
    } catch {}
    if (hasImag) {
      try {
        const c = evaluateComplex(s);
        return { kind: 'cmplx', primary: c.rect, lines: [`Rect:  ${c.rect}`, `Polar: ${c.polar}`, `Conj:  ${c.conj}`] };
      } catch {}
    }

    const num = evaluateReal(s, opts);
    const dec = formatNumber(num);
    const frac = toExactFraction(num);
    return { kind: 'real', primary: dec, exact: frac, numeric: num, lines: frac && frac !== dec ? [dec, `Exact: ${frac}`] : [dec] };
  }

  global.StudyFlowCalc = {
    evaluateReal,
    evaluateComplex,
    solveQuadratic,
    solveCubic,
    solveEquationString,
    solveSmartInput,
    toExactFraction,
    numericalDerivative,
    definiteIntegral,
    matrixDet,
    matrixTranspose,
    matrixInverse,
    formatMatrix,
    formatNumber,
  };
})(window);
