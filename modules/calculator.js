(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = factory(
      require('./number-theory'),
      require('./units'),
      require('./mechanics'),
      require('./stem-math'),
      require('./solver'),
      require('./chemistry'),
      require('./em')
    );
  } else {
    root.StudyFlowCalc = factory(
      root.StudyFlowNT,
      root.StudyFlowUnits,
      root.StudyFlowMech,
      root.StudyFlowStemMath,
      root.StudyFlowSolver,
      root.StudyFlowChem,
      root.StudyFlowEM
    );
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (NT, Units, Mech, SM, Solver, Chem, EM) {
  'use strict';

  const SI_PREFIXES = [
    [12, 'T'], [9, 'G'], [6, 'M'], [3, 'k'], [0, ''],
    [-3, 'm'], [-6, 'μ'], [-9, 'n'], [-12, 'p'],
  ];

  function toFraction(val, maxDen = 1000) {
    if (!Number.isFinite(val)) return '';
    if (Math.abs(val - Math.round(val)) < 1e-10) return String(Math.round(val));
    const sign = val < 0 ? -1 : 1;
    const x = Math.abs(val);
    let h1 = 1, h2 = 0, k1 = 0, k2 = 1, b = x;
    for (let i = 0; i < 20; i++) {
      const a = Math.floor(b);
      const h = a * h1 + h2;
      const k = a * k1 + k2;
      if (k > maxDen) break;
      h2 = h1; h1 = h; k2 = k1; k1 = k;
      if (Math.abs(x - h1 / k1) < 1e-10) break;
      if (b - a === 0) break;
      b = 1 / (b - a);
    }
    if (k1 > 1 && Math.abs(x - h1 / k1) < 1e-9) return `${sign < 0 ? '-' : ''}${h1}/${k1}`;
    return '';
  }

  function formatNumber(n, opts = {}) {
    if (typeof n === 'bigint') {
      if (opts.baseMode === 'HEX') return `0x${n.toString(16).toUpperCase()}`;
      if (opts.baseMode === 'BIN') return `0b${n.toString(2)}`;
      if (opts.baseMode === 'OCT') return `0o${n.toString(8)}`;
      return n.toString();
    }
    if (typeof n !== 'number') return String(n);
    if (!Number.isFinite(n)) return n > 0 ? '∞' : n < 0 ? '-∞' : 'Undefined';
    if (Math.abs(n) < 1e-12) return '0';

    if (opts.baseMode && opts.baseMode !== 'DEC' && Number.isInteger(n) && Math.abs(n) < 1e15) {
      const bi = BigInt(n);
      if (opts.baseMode === 'HEX') return `0x${bi.toString(16).toUpperCase()}`;
      if (opts.baseMode === 'BIN') return `0b${bi.toString(2)}`;
      if (opts.baseMode === 'OCT') return `0o${bi.toString(8)}`;
    }

    if (opts.fracMode === 'FRAC') {
      const f = toFraction(n);
      if (f && f.includes('/')) return f;
    }

    const fmt = opts.numFmt || 'STD';
    if (fmt === 'SCI') return n.toExponential(6).replace(/\.?0+e/, 'e');
    if (fmt === 'ENG') {
      const exp = Math.floor(Math.log10(Math.abs(n)) / 3) * 3;
      const clamped = Math.max(-12, Math.min(12, exp));
      const scaled = n / Math.pow(10, clamped);
      const pref = SI_PREFIXES.find(([e]) => e === clamped);
      return `${Number(scaled.toPrecision(6))}${pref ? pref[1] : `e${clamped}`}`;
    }

    const near = Math.round(n);
    if (Math.abs(n - near) < 1e-10 && Math.abs(near) < 1e13) return String(near);
    if (Math.abs(n) >= 1e12 || Math.abs(n) < 1e-5) return n.toExponential(6).replace(/\.?0+e/, 'e');
    return Number(n.toPrecision(10)).toString();
  }

  function formatMatrix(M) {
    return `[${M.map((row) => `[${row.map((v) => formatNumber(v)).join(', ')}]`).join(', ')}]`;
  }

  function splitTopLevelArgs(argStr) {
    const args = [];
    let cur = '', depth = 0, quote = '';
    for (let i = 0; i < argStr.length; i++) {
      const ch = argStr[i];
      if (quote) {
        cur += ch;
        if (ch === quote) quote = '';
        continue;
      }
      if (ch === '"' || ch === "'") { quote = ch; cur += ch; continue; }
      if (ch === '(' || ch === '[') { depth++; cur += ch; continue; }
      if (ch === ')' || ch === ']') { depth = Math.max(0, depth - 1); cur += ch; continue; }
      if (ch === ',' && depth === 0) { args.push(cur.trim()); cur = ''; continue; }
      cur += ch;
    }
    if (cur.trim() !== '') args.push(cur.trim());
    return args;
  }

  function parseArgValue(raw, env, opts) {
    const s = String(raw || '').trim();
    if (/^["'].*["']$/.test(s)) return s.slice(1, -1);
    if (s === '?') return '?';
    if (s.startsWith('[') && s.endsWith(']')) {
      const inner = s.slice(1, -1).trim();
      if (!inner) return [];
      return splitTopLevelArgs(inner).map((item) => parseArgValue(item, env, opts));
    }
    // Check standalone BigInt integer literal (preserves full 64-bit precision)
    if (/^[-+]?\d{16,}$/.test(s)) return BigInt(s);
    const ast = Solver.parseAST(s);
    return Solver.evalAST(ast, env, opts);
  }

  function parseComplexArg(raw, env, opts) {
    const s = String(raw || '').trim().replace(/\s+/g, '');
    if (/^[-+]?\d*\.?\d+$/.test(s)) return { re: Number(s), im: 0 };
    const m = s.match(/^([-+]?\d*\.?\d+)?([+-]\d*\.?\d*|\d*\.?\d*)?i$/i);
    if (m) {
      const re = m[1] ? Number(m[1]) : 0;
      let imStr = m[2];
      if (imStr === '' || imStr === '+') imStr = '1';
      else if (imStr === '-') imStr = '-1';
      return { re, im: Number(imStr) };
    }
    const v = parseArgValue(raw, env, opts);
    return { re: Number(v), im: 0 };
  }

  function evaluate(rawInput, context = {}) {
    const angleMode = context.angleMode === 'RAD' ? 'RAD' : 'DEG';
    const numFmt = context.numFmt || 'STD';
    const fracMode = context.fracMode || 'DEC';
    const baseMode = context.baseMode || 'DEC';
    const vars = context.vars || {};
    const ans = context.ans ?? 0;
    const opts = { angleMode, numFmt, fracMode, baseMode };
    const env = { ...vars, Ans: ans, ans };

    const input = String(rawInput || '').trim();
    if (!input) return { ok: true, empty: true, result: '', display: '' };

    try {
      // 0. Multi-statement sequence with := assignments (e.g. "m := 2; c := 3; m*c^2")
      if (input.includes(';') && input.includes(':=')) {
        const stmts = input.split(';').map((s) => s.trim()).filter(Boolean);
        const localVars = { ...vars };
        const subCtx = { ...context, vars: localVars };
        let lastRes = null;
        for (const st of stmts) {
          lastRes = evaluate(st, subCtx);
          if (!lastRes.ok) return lastRes;
          if (typeof lastRes.value === 'number' && Number.isFinite(lastRes.value)) subCtx.ans = lastRes.value;
        }
        Object.assign(vars, localVars);
        return lastRes || { ok: true, empty: true, result: '', display: '' };
      }

      // 1. Variable assignment: a := 5
      const assign = input.match(/^([a-zA-Z_][a-zA-Z0-9_]*)\s*:=\s*([\s\S]+)$/);
      if (assign) {
        const varName = assign[1];
        const rhsRes = evaluate(assign[2], context);
        if (!rhsRes.ok) return rhsRes;
        if (typeof rhsRes.value === 'number' || typeof rhsRes.value === 'bigint') {
          vars[varName] = Number(rhsRes.value);
        }
        return {
          ok: true,
          kind: 'assign',
          assigned: { name: varName, value: vars[varName] },
          value: rhsRes.value,
          display: `${varName} = ${rhsRes.display}`,
          sub: 'Saved variable',
        };
      }

      // 2. Smart Unit Converter: "25 C to K", "12 eV to J", etc.
      const unitRes = Units.tryParseConversion(input);
      if (unitRes) {
        if (unitRes.error) return { ok: false, error: unitRes.error };
        return {
          ok: true, kind: 'unit', value: unitRes.value,
          display: unitRes.formatted, sub: `${unitRes.from} → ${unitRes.to} (${unitRes.category})`,
        };
      }

      // 2.5 Chemistry & E&M Function Interception (MUST run BEFORE hasEqOp & combinatorics lexer!)
      const preCall = input.match(/^([a-zA-Z_][a-zA-Z0-9_]*)\s*\(([\s\S]*)\)$/);
      if (preCall) {
        const preFn = preCall[1].toLowerCase();
        const isChem = Chem && Chem.CHEM_FUNCTIONS && Chem.CHEM_FUNCTIONS.has(preFn);
        const isEM = EM && EM.EM_FUNCTIONS && EM.EM_FUNCTIONS.has(preFn);
        if (isChem || isEM) {
          const preArgs = splitTopLevelArgs(preCall[2]);
          const evalNumSafe = (raw) => Number(parseArgValue(raw, env, opts));
          const evalValSafe = (raw) => parseArgValue(raw, env, opts);
          const res = isChem
            ? Chem.dispatch(preFn, preArgs, evalNumSafe)
            : EM.dispatch(preFn, preArgs, evalNumSafe, evalValSafe);
          return {
            ok: true,
            kind: isChem ? 'chem' : 'em',
            value: res.value,
            display: res.display,
            sub: res.sub || '',
          };
        }
      }

      // 3. Free-form Equations, Systems, Combinatorics & Target Expressions (`=`, `;`, `=>`, `?`)
      const hasEqOp = /(?<![<>!:=])=(?!=)/.test(input) || /=>/.test(input) || /^(?:solve|sys)\s*\(/i.test(input);
      if (hasEqOp) {
        const sRes = Solver.solveInput(input, opts);
        return {
          ok: true,
          kind: sRes.kind,
          value: sRes.value,
          display: sRes.display,
          sub: sRes.sub || '',
          solutions: sRes.solutions,
        };
      }

      // 4. Dedicated Named Functions (NT, STEM, Calculus, Matrices, Mechanics)
      const fnCall = input.match(/^([a-zA-Z_][a-zA-Z0-9_]*)\s*\(([\s\S]*)\)$/);
      if (fnCall) {
        const name = fnCall[1];
        const fn = name.toLowerCase();
        const rawArgs = splitTopLevelArgs(fnCall[2]);
        const val = (i) => parseArgValue(rawArgs[i], env, opts);
        const bi = (i) => {
          const s = String(rawArgs[i] || '').trim();
          if (/^[-+]?(?:0x[0-9a-f]+|0b[01]+|0o[0-7]+|\d+)$/i.test(s)) return NT.toBI(s);
          return NT.toBI(Math.round(Number(val(i))));
        };

        // Number Theory
        if (fn === 'isprime') { const res = NT.isPrime(bi(0)); return { ok: true, kind: 'nt', value: res, display: res ? 'True (Prime)' : 'False (Composite)' }; }
        if (fn === 'factor') { const txt = NT.formatFactor(bi(0)); return { ok: true, kind: 'nt', value: txt, display: txt }; }
        if (fn === 'divisors') { const d = NT.divisors(bi(0)); return { ok: true, kind: 'nt', value: d.map(Number), display: `[${d.join(', ')}]`, sub: `count = ${d.length}` }; }
        if (fn === 'tau' || fn === 'divcount') { const res = NT.tau(bi(0)); return { ok: true, kind: 'nt', value: Number(res), display: res.toString() }; }
        if (fn === 'sigma' || fn === 'divsum') { const res = NT.sigma(bi(0)); return { ok: true, kind: 'nt', value: Number(res), display: res.toString() }; }
        if (fn === 'classify') { const res = NT.classify(bi(0)); return { ok: true, kind: 'nt', value: res, display: res }; }
        if (fn === 'phi') { const res = NT.phi(bi(0)); return { ok: true, kind: 'nt', value: Number(res), display: res.toString() }; }
        if (fn === 'mu') { const res = NT.mu(bi(0)); return { ok: true, kind: 'nt', value: res, display: String(res) }; }
        if (fn === 'omega') { const res = NT.omega(bi(0)); return { ok: true, kind: 'nt', value: res, display: String(res) }; }
        if (fn === 'nextprime') { const res = NT.nextPrime(bi(0)); return { ok: true, kind: 'nt', value: Number(res), display: res.toString() }; }
        if (fn === 'prevprime') { const res = NT.prevPrime(bi(0)); return { ok: true, kind: 'nt', value: Number(res), display: res.toString() }; }
        if (fn === 'primes') { const list = NT.primes(bi(0)); return { ok: true, kind: 'nt', value: list, display: list.length <= 40 ? `[${list.join(', ')}]` : `[${list.slice(0, 20).join(', ')}, ..., ${list.slice(-3).join(', ')}]`, sub: `${list.length} primes` }; }
        if (fn === 'primepi') { const res = NT.primePi(bi(0)); return { ok: true, kind: 'nt', value: res, display: String(res) }; }
        if (fn === 'fib') { const res = NT.fib(bi(0)); return { ok: true, kind: 'nt', value: Number(res), display: res.toString() }; }
        if (fn === 'digitsum') { const res = NT.digitSum(bi(0)); return { ok: true, kind: 'nt', value: res, display: String(res) }; }
        if (fn === 'gcd') { const res = NT.gcd(rawArgs.map((_, i) => bi(i))); return { ok: true, kind: 'nt', value: Number(res), display: res.toString() }; }
        if (fn === 'lcm') { const res = NT.lcm(rawArgs.map((_, i) => bi(i))); return { ok: true, kind: 'nt', value: Number(res), display: res.toString() }; }
        if (fn === 'egcd') { const r = NT.egcd(bi(0), bi(1)); return { ok: true, kind: 'nt', value: r, display: `g=${r.g}, x=${r.x}, y=${r.y}`, sub: `${bi(0)}·(${r.x}) + ${bi(1)}·(${r.y}) = ${r.g}` }; }
        if (fn === 'diophantine') { const r = NT.diophantine(bi(0), bi(1), bi(2)); return { ok: true, kind: 'nt', value: r, display: r.text }; }
        if (fn === 'mod') { const res = NT.mod(bi(0), bi(1)); return { ok: true, kind: 'nt', value: Number(res), display: res.toString() }; }
        if (fn === 'modpow') { const res = NT.modPow(bi(0), bi(1), bi(2)); return { ok: true, kind: 'nt', value: Number(res), display: res.toString() }; }
        if (fn === 'modinv') { const res = NT.modInv(bi(0), bi(1)); return { ok: true, kind: 'nt', value: Number(res), display: res.toString() }; }
        if (fn === 'modsolve') { const sols = NT.modSolve(bi(0), bi(1), bi(2)); return { ok: true, kind: 'nt', value: sols.map(Number), display: sols.length ? `x ≡ ${sols.join(', ')} (mod ${bi(2)})` : 'No solution' }; }
        if (fn === 'crt') {
          const rs = val(0).map((x) => BigInt(Math.round(x)));
          const ms = val(1).map((x) => BigInt(Math.round(x)));
          const r = NT.crt(rs, ms);
          return { ok: true, kind: 'nt', value: r, display: r.compatible ? `x ≡ ${r.x} (mod ${r.modulus})` : r.error };
        }
        if (fn === 'legendre') { const res = NT.legendre(bi(0), bi(1)); return { ok: true, kind: 'nt', value: res, display: String(res) }; }
        if (fn === 'jacobi') { const res = NT.jacobi(bi(0), bi(1)); return { ok: true, kind: 'nt', value: res, display: String(res) }; }
        if (fn === 'tobin') return { ok: true, kind: 'base', display: NT.toBin(bi(0)) };
        if (fn === 'tohex') return { ok: true, kind: 'base', display: NT.toHex(bi(0)) };
        if (fn === 'tooct') return { ok: true, kind: 'base', display: NT.toOct(bi(0)) };
        if (fn === 'tobase') return { ok: true, kind: 'base', display: NT.toBase(bi(0), Number(val(1))) };
        if (fn === 'frombase') { const res = NT.fromBase(rawArgs[0], Number(val(1))); return { ok: true, kind: 'base', value: Number(res), display: res.toString() }; }
        if (fn === 'bitand') { const res = NT.bitAnd(bi(0), bi(1)); return { ok: true, kind: 'base', value: Number(res), display: res.toString() }; }
        if (fn === 'bitor') { const res = NT.bitOr(bi(0), bi(1)); return { ok: true, kind: 'base', value: Number(res), display: res.toString() }; }
        if (fn === 'bitxor') { const res = NT.bitXor(bi(0), bi(1)); return { ok: true, kind: 'base', value: Number(res), display: res.toString() }; }
        if (fn === 'bitnot') { const res = NT.bitNot(bi(0)); return { ok: true, kind: 'base', value: Number(res), display: res.toString() }; }
        if (fn === 'shl') { const res = NT.shl(bi(0), bi(1)); return { ok: true, kind: 'base', value: Number(res), display: res.toString() }; }
        if (fn === 'shr') { const res = NT.shr(bi(0), bi(1)); return { ok: true, kind: 'base', value: Number(res), display: res.toString() }; }

        // Trig, Triangles, Polynomials
        if (fn === 'deg') { const res = (Number(val(0)) * 180) / Math.PI; return { ok: true, value: res, display: `${formatNumber(res, opts)}°` }; }
        if (fn === 'rad') { const res = (Number(val(0)) * Math.PI) / 180; return { ok: true, value: res, display: `${formatNumber(res, opts)} rad` }; }
        if (fn === 'coterminal') { const r = SM.coterminal(val(0)); return { ok: true, value: r.principal, display: r.text }; }
        if (fn === 'triangle') { const r = SM.triangle(rawArgs[0], val(1), val(2), val(3)); return { ok: true, value: r, display: r.text }; }
        if (fn === 'polydiv') { const r = SM.polyDiv(val(0), val(1)); return { ok: true, value: r, display: r.text }; }
        if (fn === 'polyroots') { const rs = SM.polyRoots(val(0)); return { ok: true, value: rs, display: rs.map(SM.formatComplex).join(', ') }; }
        if (fn === 'parabola') { const r = SM.parabola(val(0), val(1), val(2)); return { ok: true, value: r, display: r.text }; }

        // Matrices & LP
        if (fn === 'det') { const res = SM.matDet(val(0)); return { ok: true, value: res, display: formatNumber(res, opts) }; }
        if (fn === 'inv') { const res = SM.matInv(val(0)); return { ok: true, value: res, display: formatMatrix(res) }; }
        if (fn === 'trans') { const res = SM.matTrans(val(0)); return { ok: true, value: res, display: formatMatrix(res) }; }
        if (fn === 'rref') { const res = SM.matRref(val(0)); return { ok: true, value: res, display: formatMatrix(res) }; }
        if (fn === 'rank') { const res = SM.matRank(val(0)); return { ok: true, value: res, display: String(res) }; }
        if (fn === 'trace') { const res = SM.matTrace(val(0)); return { ok: true, value: res, display: formatNumber(res, opts) }; }
        if (fn === 'cramer') { const r = SM.cramer(val(0), val(1)); return { ok: true, value: r, display: r.text }; }
        if (fn === 'triarea') { const res = SM.triArea(val(0), val(1), val(2)); return { ok: true, value: res, display: formatNumber(res, opts) }; }
        if (fn === 'linprog') { const r = SM.linprog(val(0), val(1)); return { ok: true, value: r, display: r.text }; }

        // Combinatorics, Stats & Distributions
        if (fn === 'pascal') { return { ok: true, display: `[${SM.pascal(val(0)).join(', ')}]` }; }
        if (fn === 'binomial') { return { ok: true, display: SM.binomial(val(0), val(1), val(2)) }; }
        if (fn === 'mean') { const res = SM.mean(val(0)); return { ok: true, value: res, display: formatNumber(res, opts) }; }
        if (fn === 'median') { const res = SM.median(val(0)); return { ok: true, value: res, display: formatNumber(res, opts) }; }
        if (fn === 'mode') { return { ok: true, display: `[${SM.mode(val(0)).join(', ')}]` }; }
        if (fn === 'quartiles') { return { ok: true, display: SM.quartiles(val(0)).text }; }
        if (fn === 'stdev') { const res = SM.stdev(val(0)); return { ok: true, value: res, display: formatNumber(res, opts) }; }
        if (fn === 'stdevp') { const res = SM.stdevp(val(0)); return { ok: true, value: res, display: formatNumber(res, opts) }; }
        if (fn === 'variance') { const res = SM.variance(val(0)); return { ok: true, value: res, display: formatNumber(res, opts) }; }
        if (fn === 'summary') { return { ok: true, display: SM.summary(val(0)) }; }
        if (fn === 'pearson') { const r = SM.pearson(val(0), val(1)); return { ok: true, value: r.r, display: r.text }; }
        if (fn === 'spearman') { const r = SM.spearman(val(0), val(1)); return { ok: true, value: r.rho, display: r.text }; }
        if (fn === 'linreg') { const r = SM.linreg(val(0), val(1)); return { ok: true, value: r, display: r.text }; }
        if (fn === 'zscore') { const res = SM.zscore(val(0), val(1) ?? 0, val(2) ?? 1); return { ok: true, value: res, display: formatNumber(res, opts) }; }
        if (fn === 'normpdf') { const res = SM.normpdf(val(0), rawArgs[1] ? val(1) : 0, rawArgs[2] ? val(2) : 1); return { ok: true, value: res, display: formatNumber(res, opts) }; }
        if (fn === 'normcdf') { const res = SM.normcdf(val(0), val(1), rawArgs[2] ? val(2) : 0, rawArgs[3] ? val(3) : 1); return { ok: true, value: res, display: formatNumber(res, opts) }; }
        if (fn === 'invnorm') { const res = SM.invnorm(val(0), rawArgs[1] ? val(1) : 0, rawArgs[2] ? val(2) : 1); return { ok: true, value: res, display: formatNumber(res, opts) }; }
        if (fn === 'binompdf') { const res = SM.binompdf(val(0), val(1), val(2)); return { ok: true, value: res, display: formatNumber(res, opts) }; }
        if (fn === 'binomcdf') { const res = SM.binomcdf(val(0), val(1), val(2)); return { ok: true, value: res, display: formatNumber(res, opts) }; }
        if (fn === 'expected') { return { ok: true, display: SM.expected(val(0), val(1)).text }; }

        // Calculus & ODEs (use RAD internally if trig calculus? Respect user angleMode consistently)
        if (fn === 'lim' || fn === 'limit') {
          const ast = Solver.parseAST(rawArgs[0]);
          const f = (x) => Solver.evalAST(ast, { ...env, x }, opts);
          const a = val(1);
          const r = SM.limit(f, a);
          return { ok: true, value: r.value, display: r.text };
        }
        if (fn === 'diff') {
          const ast = Solver.parseAST(rawArgs[0]);
          const res = SM.diff((x) => Solver.evalAST(ast, { ...env, x }, opts), Number(val(1)));
          return { ok: true, value: res, display: formatNumber(res, opts) };
        }
        if (fn === 'diff2') {
          const ast = Solver.parseAST(rawArgs[0]);
          const res = SM.diff2((x) => Solver.evalAST(ast, { ...env, x }, opts), Number(val(1)));
          return { ok: true, value: res, display: formatNumber(res, opts) };
        }
        if (fn === 'diffn') {
          const ast = Solver.parseAST(rawArgs[0]);
          const res = SM.diffN((x) => Solver.evalAST(ast, { ...env, x }, opts), Number(val(1)), Number(val(2)));
          return { ok: true, value: res, display: formatNumber(res, opts) };
        }
        if (fn === 'tangent') {
          const ast = Solver.parseAST(rawArgs[0]);
          const x0 = Number(val(1));
          const f = (x) => Solver.evalAST(ast, { ...env, x }, opts);
          const y0 = f(x0), m = SM.diff(f, x0);
          const b = y0 - m * x0;
          return { ok: true, display: `y = ${formatNumber(m)}x ${b >= 0 ? '+' : '-'} ${formatNumber(Math.abs(b))}`, sub: `Normal slope = ${m !== 0 ? formatNumber(-1 / m) : 'vertical'}` };
        }
        if (fn === 'int' || fn === 'integrate') {
          const ast = Solver.parseAST(rawArgs[0]);
          const res = SM.integrate((x) => Solver.evalAST(ast, { ...env, x }, opts), Number(val(1)), Number(val(2)));
          return { ok: true, value: res, display: formatNumber(res, opts) };
        }
        if (fn === 'riemann') {
          const ast = Solver.parseAST(rawArgs[0]);
          const res = SM.riemann((x) => Solver.evalAST(ast, { ...env, x }, opts), Number(val(1)), Number(val(2)), Number(val(3) || 10), rawArgs[4] || 'mid');
          return { ok: true, value: res, display: formatNumber(res, opts) };
        }
        if (fn === 'areabetween') {
          const fA = Solver.parseAST(rawArgs[0]), gA = Solver.parseAST(rawArgs[1]);
          const res = SM.integrate((x) => Math.abs(Solver.evalAST(fA, { ...env, x }, opts) - Solver.evalAST(gA, { ...env, x }, opts)), Number(val(2)), Number(val(3)));
          return { ok: true, value: res, display: formatNumber(res, opts) };
        }
        if (fn === 'volx') {
          const ast = Solver.parseAST(rawArgs[0]);
          const res = Math.PI * SM.integrate((x) => Math.pow(Solver.evalAST(ast, { ...env, x }, opts), 2), Number(val(1)), Number(val(2)));
          return { ok: true, value: res, display: formatNumber(res, opts) };
        }
        if (fn === 'extrema') {
          const ast = Solver.parseAST(rawArgs[0]);
          const r = SM.extrema((x) => Solver.evalAST(ast, { ...env, x }, opts), Number(val(1)), Number(val(2)));
          const txt = r.crits.length ? r.crits.map((c) => `${c.kind} (${c.x}, ${c.y})`).join('; ') : 'None found';
          return { ok: true, display: txt, sub: r.infl.length ? `Inflection: ${r.infl.map((i) => `(${i.x},${i.y})`).join(', ')}` : '' };
        }
        if (fn === 'motion') {
          const ast = Solver.parseAST(rawArgs[0]);
          const f = (t) => Solver.evalAST(ast, { ...env, t, x: t }, opts);
          const a = Number(val(1)), b = Number(val(2));
          const disp = SM.integrate(f, a, b);
          const dist = SM.integrate((t) => Math.abs(f(t)), a, b);
          return { ok: true, display: `Displacement = ${formatNumber(disp)}, Distance = ${formatNumber(dist)}`, sub: `Avg velocity = ${formatNumber(disp / (b - a))}` };
        }
        if (fn === 'euler') {
          const ast = Solver.parseAST(rawArgs[0]);
          const r = SM.euler((x, y) => Solver.evalAST(ast, { ...env, x, y }, opts), Number(val(1)), Number(val(2)), Number(val(3)), Number(val(4)));
          return { ok: true, value: r.y, display: r.text };
        }

        // Sequences & Complex
        if (fn === 'sum') {
          const ast = Solver.parseAST(rawArgs[0]);
          const vName = String(rawArgs[1] || 'k').trim();
          const a = Math.round(Number(val(2))), b = Math.round(Number(val(3)));
          if (b - a > 10000) throw new Error('sum range capped at 10,000 terms');
          let acc = 0;
          for (let k = a; k <= b; k++) acc += Solver.evalAST(ast, { ...env, [vName]: k }, opts);
          return { ok: true, value: acc, display: formatNumber(acc, opts) };
        }
        if (fn === 'prod') {
          const ast = Solver.parseAST(rawArgs[0]);
          const vName = String(rawArgs[1] || 'k').trim();
          const a = Math.round(Number(val(2))), b = Math.round(Number(val(3)));
          if (b - a > 500) throw new Error('prod range capped at 500 terms');
          let acc = 1;
          for (let k = a; k <= b; k++) acc *= Solver.evalAST(ast, { ...env, [vName]: k }, opts);
          return { ok: true, value: acc, display: formatNumber(acc, opts) };
        }
        if (fn === 'arithseq') return { ok: true, display: SM.arithSeq(val(0), val(1), val(2)) };
        if (fn === 'geomseq') return { ok: true, display: SM.geomSeq(val(0), val(1), val(2)) };
        if (fn === 'demoivre') { const z = SM.demoivre(parseComplexArg(rawArgs[0], env, opts), Number(val(1))); return { ok: true, display: SM.formatComplex(z) }; }
        if (fn === 'croots') { const rs = SM.croots(parseComplexArg(rawArgs[0], env, opts), Number(val(1))); return { ok: true, value: rs, display: rs.map(SM.formatComplex).join(', ') }; }

        // 3D Vectors & Solid Geometry
        if (fn === 'mag') { const res = SM.mag(val(0)); return { ok: true, value: res, display: formatNumber(res, opts) }; }
        if (fn === 'unit') { return { ok: true, display: `[${SM.unit(val(0)).join(', ')}]` }; }
        if (fn === 'dot') { const res = SM.dot(val(0), val(1)); return { ok: true, value: res, display: formatNumber(res, opts) }; }
        if (fn === 'cross') { return { ok: true, display: `[${SM.cross(val(0), val(1)).join(', ')}]` }; }
        if (fn === 'vangle') { const res = SM.vangle(val(0), val(1), angleMode !== 'RAD'); return { ok: true, value: res, display: `${formatNumber(res, opts)}${angleMode === 'RAD' ? ' rad' : '°'}` }; }
        if (fn === 'proj') { return { ok: true, display: `[${SM.proj(val(0), val(1)).join(', ')}]` }; }
        if (fn === 'dircos') { return { ok: true, display: `[${SM.dircos(val(0)).join(', ')}]` }; }
        if (fn === 'distpointplane') { const res = SM.distPointPlane(val(0), val(1)); return { ok: true, value: res, display: formatNumber(res, opts) }; }
        if (fn === 'distpointline') { const res = SM.distPointLine(val(0), val(1), val(2)); return { ok: true, value: res, display: formatNumber(res, opts) }; }
        if (fn === 'planefrompoints') { return { ok: true, display: SM.planeFromPoints(val(0), val(1), val(2)) }; }
        if (fn === 'lineplaneintersect') { const r = SM.linePlaneIntersect(val(0), val(1), val(2)); return { ok: true, display: Array.isArray(r) ? `[${r.join(', ')}]` : r }; }
        if (fn === 'skewdist') { const res = SM.skewDist(val(0), val(1), val(2), val(3)); return { ok: true, value: res, display: formatNumber(res, opts) }; }
        if (fn === 'volsphere') { const res = SM.volSphere(val(0)); return { ok: true, value: res, display: formatNumber(res, opts) }; }
        if (fn === 'volcone') { const res = SM.volCone(val(0), val(1)); return { ok: true, value: res, display: formatNumber(res, opts) }; }
        if (fn === 'volcyl') { const res = SM.volCyl(val(0), val(1)); return { ok: true, value: res, display: formatNumber(res, opts) }; }
        if (fn === 'volpyramid') { const res = SM.volPyramid(val(0), val(1)); return { ok: true, value: res, display: formatNumber(res, opts) }; }
        if (fn === 'scaleratio') { return { ok: true, display: SM.scaleRatio(val(0)) }; }
        if (fn === 'topolar') { const r = SM.toPolar(val(0), val(1), angleMode !== 'RAD'); return { ok: true, display: `${r.r} ∠ ${r.theta}${angleMode === 'RAD' ? ' rad' : '°'}` }; }
        if (fn === 'torect') { const r = SM.toRect(val(0), val(1), angleMode !== 'RAD'); return { ok: true, display: `(${r.x}, ${r.y})` }; }

        // Mechanics
        if (fn === 'suvat') { return { ok: true, kind: 'mech', display: Mech.suvat(val(0), val(1), val(2), val(3), val(4)).text }; }
        if (fn === 'projectile') { return { ok: true, kind: 'mech', display: Mech.projectile(val(0), val(1), rawArgs[2] ? val(2) : 0, rawArgs[3] ? val(3) : 9.81).text }; }
        if (fn === 'resultant') { return { ok: true, kind: 'mech', display: Mech.resultant(val(0)).text }; }
        if (fn === 'lami') { return { ok: true, kind: 'mech', display: Mech.lami(val(0), val(1), val(2), val(3)).text }; }
        if (fn === 'incline') { return { ok: true, kind: 'mech', display: Mech.incline(val(0), val(1), rawArgs[2] ? val(2) : 0, rawArgs[3] ? val(3) : 0, rawArgs[4] ? val(4) : 9.81).text }; }
        if (fn === 'circular') { return { ok: true, kind: 'mech', display: Mech.circular(val(0), val(1), rawArgs[2] ? val(2) : 1).text }; }
        if (fn === 'energy') { return { ok: true, kind: 'mech', display: Mech.energy(val(0), val(1), rawArgs[2] ? val(2) : 0, rawArgs[3] ? val(3) : 0, rawArgs[4] ? val(4) : 0, rawArgs[5] ? val(5) : 9.81).text }; }
        if (fn === 'power') { return { ok: true, kind: 'mech', display: Mech.power(val(0), val(1), rawArgs[2] ? val(2) : 0).text }; }
      }

      // 5. Matrix binary arithmetic [[...]] +/*/- [[...]]
      if (input.startsWith('[[')) {
        const matBin = input.match(/^(\[\[[\s\S]+\]\])\s*([+\-*])\s*(\[\[[\s\S]+\]\])$/);
        if (matBin) {
          const A = parseArgValue(matBin[1], env, opts);
          const B = parseArgValue(matBin[3], env, opts);
          const out = matBin[2] === '+' ? SM.matAdd(A, B) : matBin[2] === '-' ? SM.matSub(A, B) : SM.matMul(A, B);
          return { ok: true, value: out, display: formatMatrix(out) };
        }
      }

      // 6. Standard Arithmetic / Bitwise / Combinatorics Expression
      const ast = Solver.parseAST(input);
      const val = Solver.evalAST(ast, env, opts);
      if (Array.isArray(val)) return { ok: true, value: val, display: `[${val.map((x) => formatNumber(x, opts)).join(', ')}]` };
      if (!Number.isFinite(val)) return { ok: false, error: 'Undefined or out-of-domain result' };
      return { ok: true, kind: 'scalar', value: val, display: formatNumber(val, opts) };
    } catch (err) {
      return { ok: false, error: err?.message || 'Syntax error' };
    }
  }

  // Backward-compatible wrapper for Hub inline Quick Math
  function solveSmartInput(expr, opts = {}) {
    const res = evaluate(expr, {
      angleMode: opts.deg === false ? 'RAD' : 'DEG',
      ans: opts.ans ?? 0,
      vars: opts.vars || {},
    });
    if (!res.ok) throw new Error(res.error || 'Invalid expression');
    const lines = [res.display || ''];
    if (res.sub) lines.push(res.sub);
    return {
      numeric: typeof res.value === 'number' ? res.value : null,
      primary: res.display || '',
      lines,
    };
  }

  return {
    evaluate,
    solveSmartInput,
    formatNumber,
    toFraction,
    NT,
    Units,
    Mech,
    Chem,
    EM,
    SM,
    Solver,
  };
});
