(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = factory(require('./number-theory'), require('./stem-math'));
  } else {
    root.StudyFlowSolver = factory(root.StudyFlowNT, root.StudyFlowStemMath);
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (NT, SM) {
  'use strict';

  const KNOWN_FUNCS = new Set([
    'sin', 'cos', 'tan', 'csc', 'sec', 'cot', 'asin', 'acos', 'atan', 'atan2',
    'sinh', 'cosh', 'tanh', 'asinh', 'acosh', 'atanh',
    'sqrt', 'cbrt', 'abs', 'sign', 'floor', 'ceil', 'round', 'ln', 'log', 'log10', 'log2', 'exp',
    'nCr', 'nPr', 'C', 'P', 'fact', 'gcd', 'lcm', 'mod', 'min', 'max', 'pow', 'if', 're', 'im', 'arg', 'conj',
  ]);

  const KNOWN_CONSTS = new Set(['pi', 'π', 'e', 'phi', 'τ', 'tau', 'Ans', 'ans', 'inf', 'Infinity']);

  function normalizeExpr(raw) {
    return String(raw || '')
      .replace(/[×·]/g, '*')
      .replace(/÷/g, '/')
      .replace(/[−–—]/g, '-')
      .replace(/²/g, '^2')
      .replace(/³/g, '^3')
      .replace(/√\s*\(/g, 'sqrt(')
      .replace(/√([0-9a-zA-Z.]+)/g, 'sqrt($1)')
      .replace(/π/g, 'pi')
      .replace(/∞/g, 'inf')
      .replace(/≤/g, '<=')
      .replace(/≥/g, '>=')
      .replace(/≠/g, '!=')
      .trim();
  }

  // Tokenize with strict inline combinatorics C/P disambiguation
  function tokenize(rawInput) {
    const s = normalizeExpr(rawInput);
    const raw = [];
    let i = 0;
    while (i < s.length) {
      const ch = s[i];
      if (/\s/.test(ch)) { i++; continue; }

      // Multi-char operators
      const two = s.slice(i, i + 2);
      if (two === '<=' || two === '>=' || two === '==' || two === '!=' || two === '<<' || two === '>>') {
        raw.push({ type: 'op', value: two }); i += 2; continue;
      }

      // Numbers (including hex/bin/oct & scientific notation)
      if (/[0-9]/.test(ch) || (ch === '.' && /[0-9]/.test(s[i + 1] || ''))) {
        let j = i;
        if (ch === '0' && (s[i + 1] === 'x' || s[i + 1] === 'X')) {
          j += 2; while (j < s.length && /[0-9a-fA-F]/.test(s[j])) j++;
          raw.push({ type: 'num', value: Number(BigInt(s.slice(i, j))), raw: s.slice(i, j) });
          i = j; continue;
        }
        if (ch === '0' && (s[i + 1] === 'b' || s[i + 1] === 'B')) {
          j += 2; while (j < s.length && /[01]/.test(s[j])) j++;
          raw.push({ type: 'num', value: Number(BigInt(s.slice(i, j))), raw: s.slice(i, j) });
          i = j; continue;
        }
        if (ch === '0' && (s[i + 1] === 'o' || s[i + 1] === 'O')) {
          j += 2; while (j < s.length && /[0-7]/.test(s[j])) j++;
          raw.push({ type: 'num', value: Number(BigInt(s.slice(i, j))), raw: s.slice(i, j) });
          i = j; continue;
        }
        while (j < s.length && /[0-9.]/.test(s[j])) j++;
        if (j < s.length && (s[j] === 'e' || s[j] === 'E') && /[0-9+-]/.test(s[j + 1] || '')) {
          let k = j + 1;
          if (s[k] === '+' || s[k] === '-') k++;
          let hasDig = false;
          while (k < s.length && /[0-9]/.test(s[k])) { k++; hasDig = true; }
          if (hasDig) j = k;
        }
        raw.push({ type: 'num', value: Number(s.slice(i, j)) });
        i = j; continue;
      }

      // Identifiers (with inline combinatorics splitting like 3Cx, xCy, yC3, xPy, 12Cx, 5C2)
      if (/[a-zA-Z_]/.test(ch)) {
        let j = i;
        while (j < s.length && /[a-zA-Z0-9_]/.test(s[j])) j++;
        const word = s.slice(i, j);
        // Check prevIsOperand inline C/P BEFORE KNOWN_FUNCS so "12C(x+4)" splits as 12 nCrOp (x+4)
        // while keeping standalone "C(5,2)" and physics "m*c^2" intact.
        const prev = raw[raw.length - 1];
        const prevIsOperand = prev && (prev.type === 'num' || prev.value === ')' || (prev.type === 'id' && prev.value.length === 1));
        if (prevIsOperand) {
          const mRight = word.match(/^([CcPp])([a-zA-Z]|\d+)?$/);
          const nextIsGroup = s[j] === '(' && !s.slice(j).match(/^\([^()]*,/);
          if (mRight && (mRight[2] || nextIsGroup)) {
            raw.push({ type: 'op', value: mRight[1].toUpperCase() === 'C' ? 'nCrOp' : 'nPrOp' });
            if (mRight[2]) {
              raw.push(/^\d+$/.test(mRight[2]) ? { type: 'num', value: Number(mRight[2]) } : { type: 'id', value: mRight[2] });
            }
            i = j; continue;
          }
        }
        // Check strict 3-char inline combinatorics pattern like xCy, yC3, xPy, nCr (when not a known func/const)
        if (!KNOWN_FUNCS.has(word) && !KNOWN_FUNCS.has(word.toLowerCase()) && !KNOWN_CONSTS.has(word)) {
          const m3 = word.match(/^([a-zA-Z])([CcPp])([a-zA-Z]|\d+)$/);
          if (m3 && !(m3[1] === 'e' && m3[2].toLowerCase() === 'p')) {
            raw.push({ type: 'id', value: m3[1] });
            raw.push({ type: 'op', value: m3[2].toUpperCase() === 'C' ? 'nCrOp' : 'nPrOp' });
            raw.push(/^\d+$/.test(m3[3]) ? { type: 'num', value: Number(m3[3]) } : { type: 'id', value: m3[3] });
            i = j; continue;
          }
          // Pattern like yC right before '(' -> "(x+y)C(x-1)" or "yC(3)"
          const mLeft = word.match(/^([a-zA-Z])([CcPp])$/);
          if (mLeft && s[j] === '(') {
            raw.push({ type: 'id', value: mLeft[1] });
            raw.push({ type: 'op', value: mLeft[2].toUpperCase() === 'C' ? 'nCrOp' : 'nPrOp' });
            i = j; continue;
          }
        }
        raw.push({ type: 'id', value: word });
        i = j; continue;
      }

      if ('+-*/^%!&|~<>(),;[]:'.includes(ch)) {
        raw.push({ type: 'op', value: ch });
        i++; continue;
      }
      throw new Error(`Unexpected character "${ch}"`);
    }

    // Handle absolute value bars |expr|
    const barTokens = [];
    const barStack = [];
    for (let k = 0; k < raw.length; k++) {
      const tk = raw[k];
      if (tk.type === 'op' && tk.value === '|') {
        const prev = barTokens[barTokens.length - 1];
        const canClose = barStack.length > 0 && prev && (prev.type === 'num' || prev.type === 'id' || prev.value === ')' || prev.value === '!');
        if (canClose) {
          barStack.pop();
          barTokens.push({ type: 'op', value: ')' });
        } else {
          barStack.push(1);
          barTokens.push({ type: 'id', value: 'abs' });
          barTokens.push({ type: 'op', value: '(' });
        }
      } else {
        barTokens.push(tk);
      }
    }

    // Insert implicit multiplication (e.g. 2x, 3(x-1), (x+1)(x-1), x(y+1))
    const out = [];
    const canEndOperand = (t) => t && (t.type === 'num' || t.type === 'id' || t.value === ')' || t.value === ']' || t.value === '!');
    const canStartOperand = (t) => t && (t.type === 'num' || t.type === 'id' || t.value === '(');

    for (let k = 0; k < barTokens.length; k++) {
      const cur = barTokens[k];
      const prev = out[out.length - 1];
      if (prev && canEndOperand(prev) && canStartOperand(cur)) {
        const prevIsFunc = prev.type === 'id' && (KNOWN_FUNCS.has(prev.value) || KNOWN_FUNCS.has(prev.value.toLowerCase()));
        // Don't multiply function name by its own '(' argument list
        if (!(prevIsFunc && cur.value === '(')) {
          // Don't multiply if cur is a standalone binary combinatorics op
          if (cur.value !== 'nCrOp' && cur.value !== 'nPrOp') {
            // Split multi-letter unknown var product like "xy" -> x * y when pushing id
            out.push({ type: 'op', value: '*' });
          }
        }
      }
      // Split 2-3 char pure lowercase unknown product like "xy" or "xyz" if not known func/const
      if (
        cur.type === 'id' &&
        /^[a-z]{2,3}$/.test(cur.value) &&
        !KNOWN_FUNCS.has(cur.value) &&
        !KNOWN_CONSTS.has(cur.value) &&
        barTokens[k + 1]?.value !== '('
      ) {
        for (let c = 0; c < cur.value.length; c++) {
          if (c > 0) out.push({ type: 'op', value: '*' });
          out.push({ type: 'id', value: cur.value[c] });
        }
      } else {
        out.push(cur);
      }
    }
    return out;
  }

  // Recursive-descent AST builder
  function parseAST(rawInput) {
    const tokens = tokenize(rawInput);
    let pos = 0;
    const peek = () => tokens[pos];
    const next = () => tokens[pos++];

    function parseComparison() {
      let node = parseAddSub();
      while (peek() && ['<', '>', '<=', '>=', '==', '!='].includes(peek().value)) {
        const op = next().value;
        node = { type: 'bin', op, left: node, right: parseAddSub() };
      }
      return node;
    }

    function parseAddSub() {
      let node = parseMulDiv();
      while (peek() && (peek().value === '+' || peek().value === '-')) {
        const op = next().value;
        node = { type: 'bin', op, left: node, right: parseMulDiv() };
      }
      return node;
    }

    function parseMulDiv() {
      let node = parseComb();
      while (peek() && (peek().value === '*' || peek().value === '/' || peek().value === '%')) {
        const op = next().value;
        node = { type: 'bin', op, left: node, right: parseComb() };
      }
      return node;
    }

    // Inline combinatorics C / P binds tightly (right below unary/pow)
    function parseComb() {
      let node = parseUnary();
      while (peek() && (peek().value === 'nCrOp' || peek().value === 'nPrOp')) {
        const op = next().value;
        node = { type: 'bin', op, left: node, right: parseUnary() };
      }
      return node;
    }

    function parseUnary() {
      if (peek() && (peek().value === '+' || peek().value === '-')) {
        const op = next().value;
        return { type: 'unary', op, arg: parseUnary() };
      }
      return parsePow();
    }

    function parsePow() {
      let node = parsePostfix();
      if (peek() && peek().value === '^') {
        next();
        node = { type: 'bin', op: '^', left: node, right: parseUnary() };
      }
      return node;
    }

    function parsePostfix() {
      let node = parsePrimary();
      while (peek() && peek().value === '!') {
        next();
        node = { type: 'fact', arg: node };
      }
      return node;
    }

    function parsePrimary() {
      const tk = peek();
      if (!tk) throw new Error('Incomplete expression');
      if (tk.type === 'num') { next(); return { type: 'num', value: tk.value }; }
      if (tk.value === '(') {
        next();
        const node = parseComparison();
        if (!peek() || peek().value !== ')') throw new Error('Missing closing parenthesis ")"');
        next();
        return node;
      }
      if (tk.value === '[') {
        next();
        const items = [];
        if (peek() && peek().value !== ']') {
          items.push(parseComparison());
          while (peek() && peek().value === ',') {
            next();
            items.push(parseComparison());
          }
        }
        if (!peek() || peek().value !== ']') throw new Error('Missing closing bracket "]"');
        next();
        return { type: 'arr', items };
      }
      if (tk.type === 'id') {
        next();
        if (peek() && peek().value === '(') {
          next();
          const args = [];
          if (peek() && peek().value !== ')') {
            args.push(parseComparison());
            while (peek() && peek().value === ',') {
              next();
              args.push(parseComparison());
            }
          }
          if (!peek() || peek().value !== ')') throw new Error(`Missing ")" in ${tk.value}(...)`);
          next();
          return { type: 'call', name: tk.value, args };
        }
        return { type: 'var', name: tk.value };
      }
      throw new Error(`Unexpected token "${tk.value}"`);
    }

    const ast = parseComparison();
    if (pos < tokens.length) throw new Error(`Unexpected token "${tokens[pos].value}"`);
    return ast;
  }

  function collectVariables(ast, out = new Set()) {
    if (!ast) return out;
    if (ast.type === 'var') {
      if (!KNOWN_CONSTS.has(ast.name) && ast.name !== 'i') out.add(ast.name);
    } else if (ast.type === 'bin') {
      collectVariables(ast.left, out);
      collectVariables(ast.right, out);
    } else if (ast.type === 'unary' || ast.type === 'fact') {
      collectVariables(ast.arg, out);
    } else if (ast.type === 'call') {
      ast.args.forEach((a) => collectVariables(a, out));
    } else if (ast.type === 'arr') {
      ast.items.forEach((a) => collectVariables(a, out));
    }
    return out;
  }

  function hasCombinatorics(ast) {
    if (!ast) return false;
    if (ast.type === 'fact') return true;
    if (ast.type === 'bin' && (ast.op === 'nCrOp' || ast.op === 'nPrOp')) return true;
    if (ast.type === 'call' && ['nCr', 'nPr', 'C', 'P', 'fact'].includes(ast.name)) return true;
    if (ast.type === 'bin') return hasCombinatorics(ast.left) || hasCombinatorics(ast.right);
    if (ast.type === 'unary') return hasCombinatorics(ast.arg);
    if (ast.type === 'call') return ast.args.some(hasCombinatorics);
    return false;
  }

  function gammaApprox(z) {
    if (z < 0.5) return Math.PI / (Math.sin(Math.PI * z) * gammaApprox(1 - z));
    z -= 1;
    const p = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313,
      -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
    let x = p[0];
    for (let i = 1; i < p.length; i++) x += p[i] / (z + i);
    const t = z + p.length - 1.5;
    return Math.sqrt(2 * Math.PI) * Math.pow(t, z + 0.5) * Math.exp(-t) * x;
  }

  function evalAST(ast, env = {}, opts = {}) {
    const isDeg = opts.angleMode !== 'RAD';
    const trigIn = (x) => (isDeg ? (x * Math.PI) / 180 : x);
    const trigOut = (x) => (isDeg ? (x * 180) / Math.PI : x);

    function ev(n) {
      switch (n.type) {
        case 'num': return n.value;
        case 'var': {
          if (Object.prototype.hasOwnProperty.call(env, n.name)) return env[n.name];
          if (n.name === 'pi') return Math.PI;
          if (n.name === 'tau' || n.name === 'τ') return 2 * Math.PI;
          if (n.name === 'e') return Math.E;
          if (n.name === 'phi') return (1 + Math.sqrt(5)) / 2;
          if (n.name === 'inf' || n.name === 'Infinity') return Infinity;
          return NaN;
        }
        case 'unary': {
          const v = ev(n.arg);
          return n.op === '-' ? -v : v;
        }
        case 'fact': {
          const v = ev(n.arg);
          if (!Number.isFinite(v) || v < 0) return NaN;
          if (Math.abs(v - Math.round(v)) < 1e-12 && v <= 170) {
            let acc = 1;
            for (let k = 2; k <= Math.round(v); k++) acc *= k;
            return acc;
          }
          return gammaApprox(v + 1);
        }
        case 'bin': {
          const a = ev(n.left), b = ev(n.right);
          switch (n.op) {
            case '+': return a + b;
            case '-': return a - b;
            case '*': return a * b;
            case '/': return b === 0 ? NaN : a / b;
            case '%': return b === 0 ? NaN : ((a % b) + b) % b;
            case '^': return Math.pow(a, b);
            case '<': return a < b ? 1 : 0;
            case '>': return a > b ? 1 : 0;
            case '<=': return a <= b ? 1 : 0;
            case '>=': return a >= b ? 1 : 0;
            case '==': return Math.abs(a - b) < 1e-9 ? 1 : 0;
            case '!=': return Math.abs(a - b) >= 1e-9 ? 1 : 0;
            case 'nCrOp': {
              const ni = Math.round(a), ri = Math.round(b);
              if (Math.abs(a - ni) > 1e-9 || Math.abs(b - ri) > 1e-9 || ni < 0 || ri < 0 || ri > ni) return NaN;
              return Number(NT.nCrBI(ni, ri));
            }
            case 'nPrOp': {
              const ni = Math.round(a), ri = Math.round(b);
              if (Math.abs(a - ni) > 1e-9 || Math.abs(b - ri) > 1e-9 || ni < 0 || ri < 0 || ri > ni) return NaN;
              return Number(NT.nPrBI(ni, ri));
            }
          }
          return NaN;
        }
        case 'call': {
          const fn = n.name.toLowerCase();
          if (fn === 'if') {
            if (n.args.length < 3) return NaN;
            return ev(n.args[0]) ? ev(n.args[1]) : ev(n.args[2]);
          }
          const a = n.args.map(ev);
          switch (fn) {
            case 'sin': return Math.sin(trigIn(a[0]));
            case 'cos': return Math.cos(trigIn(a[0]));
            case 'tan': return Math.tan(trigIn(a[0]));
            case 'csc': return 1 / Math.sin(trigIn(a[0]));
            case 'sec': return 1 / Math.cos(trigIn(a[0]));
            case 'cot': return 1 / Math.tan(trigIn(a[0]));
            case 'asin': return trigOut(Math.asin(a[0]));
            case 'acos': return trigOut(Math.acos(a[0]));
            case 'atan': return trigOut(Math.atan(a[0]));
            case 'atan2': return trigOut(Math.atan2(a[0], a[1]));
            case 'sinh': return Math.sinh(a[0]);
            case 'cosh': return Math.cosh(a[0]);
            case 'tanh': return Math.tanh(a[0]);
            case 'asinh': return Math.asinh(a[0]);
            case 'acosh': return Math.acosh(a[0]);
            case 'atanh': return Math.atanh(a[0]);
            case 'sqrt': return a[0] < 0 ? NaN : Math.sqrt(a[0]);
            case 'cbrt': return Math.cbrt(a[0]);
            case 'abs': return Math.abs(a[0]);
            case 'sign': return Math.sign(a[0]);
            case 'floor': return Math.floor(a[0]);
            case 'ceil': return Math.ceil(a[0]);
            case 'round': return Math.round(a[0]);
            case 'ln': return a[0] <= 0 ? NaN : Math.log(a[0]);
            case 'log': return a.length === 2 ? Math.log(a[0]) / Math.log(a[1]) : Math.log10(a[0]);
            case 'log10': return Math.log10(a[0]);
            case 'log2': return Math.log2(a[0]);
            case 'exp': return Math.exp(a[0]);
            case 'pow': return Math.pow(a[0], a[1]);
            case 'min': return Math.min(...a);
            case 'max': return Math.max(...a);
            case 'mod': return ((a[0] % a[1]) + a[1]) % a[1];
            case 'fact': return Number(NT.factorialBI(Math.round(a[0])));
            case 'ncr':
            case 'c': return (a.length === 2 && Number.isInteger(a[0]) && Number.isInteger(a[1]) && a[1] >= 0 && a[1] <= a[0]) ? Number(NT.nCrBI(a[0], a[1])) : NaN;
            case 'npr':
            case 'p': return (a.length === 2 && Number.isInteger(a[0]) && Number.isInteger(a[1]) && a[1] >= 0 && a[1] <= a[0]) ? Number(NT.nPrBI(a[0], a[1])) : NaN;
          }
          return NaN;
        }
        case 'arr': return n.items.map(ev);
      }
      return NaN;
    }
    return ev(ast);
  }

  // Exact BigInt evaluator for discrete combinatorics equations (returns null if out of domain)
  function evalExactBI(ast, env) {
    function gcdBig(x, y) {
      x = x < 0n ? -x : x; y = y < 0n ? -y : y;
      while (y !== 0n) { const t = x % y; x = y; y = t; }
      return x;
    }
    // Rational { n: BigInt, d: BigInt }
    const norm = (n, d) => {
      if (d === 0n) return null;
      if (d < 0n) { n = -n; d = -d; }
      const g = gcdBig(n, d);
      return { n: n / g, d: d / g };
    };
    function ev(node) {
      if (node.type === 'num') {
        if (!Number.isInteger(node.value)) return null;
        return { n: BigInt(node.value), d: 1n };
      }
      if (node.type === 'var') {
        if (Object.prototype.hasOwnProperty.call(env, node.name)) return { n: BigInt(env[node.name]), d: 1n };
        return null;
      }
      if (node.type === 'unary') {
        const v = ev(node.arg);
        return v ? (node.op === '-' ? { n: -v.n, d: v.d } : v) : null;
      }
      if (node.type === 'fact') {
        const v = ev(node.arg);
        if (!v || v.d !== 1n || v.n < 0n || v.n > 60n) return null;
        try { return { n: NT.factorialBI(v.n), d: 1n }; } catch { return null; }
      }
      if (node.type === 'bin') {
        const a = ev(node.left), b = ev(node.right);
        if (!a || !b) return null;
        if (node.op === '+') return norm(a.n * b.d + b.n * a.d, a.d * b.d);
        if (node.op === '-') return norm(a.n * b.d - b.n * a.d, a.d * b.d);
        if (node.op === '*') return norm(a.n * b.n, a.d * b.d);
        if (node.op === '/') return norm(a.n * b.d, a.d * b.n);
        if (node.op === '^') {
          if (b.d !== 1n || b.n < 0n || b.n > 20n) return null;
          return norm(a.n ** b.n, a.d ** b.n);
        }
        if (node.op === 'nCrOp') {
          if (a.d !== 1n || b.d !== 1n || a.n < 0n || b.n < 0n || b.n > a.n || a.n > 80n) return null;
          try { return { n: NT.nCrBI(a.n, b.n), d: 1n }; } catch { return null; }
        }
        if (node.op === 'nPrOp') {
          if (a.d !== 1n || b.d !== 1n || a.n < 0n || b.n < 0n || b.n > a.n || a.n > 80n) return null;
          try { return { n: NT.nPrBI(a.n, b.n), d: 1n }; } catch { return null; }
        }
      }
      if (node.type === 'call') {
        const fn = node.name.toLowerCase();
        if (fn === 'ncr' || fn === 'c' || fn === 'npr' || fn === 'p') {
          if (node.args.length !== 2) return null;
          const a = ev(node.args[0]), b = ev(node.args[1]);
          if (!a || !b || a.d !== 1n || b.d !== 1n || a.n < 0n || b.n < 0n || b.n > a.n || a.n > 80n) return null;
          try {
            return { n: (fn === 'ncr' || fn === 'c') ? NT.nCrBI(a.n, b.n) : NT.nPrBI(a.n, b.n), d: 1n };
          } catch { return null; }
        }
        if (fn === 'fact' && node.args.length === 1) {
          const v = ev(node.args[0]);
          if (!v || v.d !== 1n || v.n < 0n || v.n > 60n) return null;
          try { return { n: NT.factorialBI(v.n), d: 1n }; } catch { return null; }
        }
      }
      return null;
    }
    return ev(ast);
  }

  function ratEq(a, b) {
    return Boolean(a && b && a.n * b.d === b.n * a.d);
  }

  const fmt = (n) => {
    if (!Number.isFinite(n)) return String(n);
    if (Math.abs(n) < 1e-11) return '0';
    const near = Math.round(n);
    if (Math.abs(n - near) < 1e-8 && Math.abs(near) < 1e12) return String(near);
    return Number(n.toPrecision(8)).toString();
  };

  function toExactHint(val) {
    if (!Number.isFinite(val)) return '';
    if (Math.abs(val - Math.round(val)) < 1e-9) return '';
    // Rational check
    for (let den = 2; den <= 64; den++) {
      const num = Math.round(val * den);
      if (Math.abs(val - num / den) < 1e-9) return `${num}/${den}`;
    }
    // Simple sqrt check
    const sq = val * val;
    if (Math.abs(sq - Math.round(sq)) < 1e-8 && Math.round(sq) > 1 && Math.round(sq) <= 200) {
      return `${val < 0 ? '-' : ''}√${Math.round(sq)}`;
    }
    // Pi multiple check
    const kp = val / Math.PI;
    for (let den = 1; den <= 12; den++) {
      const num = Math.round(kp * den);
      if (num !== 0 && Math.abs(kp - num / den) < 1e-8) {
        return den === 1 ? (num === 1 ? 'π' : `${num}π`) : `${num}π/${den}`;
      }
    }
    return '';
  }

  // Solve 1-var continuous equation with adaptive bracket + Brent/bisection + STRICT verification
  function solveOneVarContinuous(lhsAst, rhsAst, vName, opts = {}) {
    const f = (x) => {
      const env = { [vName]: x };
      const lv = evalAST(lhsAst, env, opts);
      const rv = evalAST(rhsAst, env, opts);
      if (!Number.isFinite(lv) || !Number.isFinite(rv)) return NaN;
      return lv - rv;
    };
    const isGenuineRoot = (x) => {
      const env = { [vName]: x };
      const lv = evalAST(lhsAst, env, opts);
      const rv = evalAST(rhsAst, env, opts);
      if (!Number.isFinite(lv) || !Number.isFinite(rv)) return false;
      const err = Math.abs(lv - rv);
      const scale = Math.max(1, Math.abs(lv), Math.abs(rv));
      return err < 1e-7 * scale;
    };

    const grid = [];
    // Dense near 0 + logarithmic reach out to ±10,000
    for (let x = -20; x <= 20; x += 0.08) grid.push(x);
    for (const mag of [20, 50, 100, 250, 500, 1000, 2500, 5000, 10000]) {
      const prev = grid[grid.length - 1];
      if (mag > prev) {
        for (let k = 1; k <= 8; k++) {
          const v = prev + ((mag - prev) * k) / 8;
          grid.push(v);
        }
      }
    }
    const negs = grid.filter((x) => x > 20).map((x) => -x).reverse();
    const xs = [...negs, ...grid.filter((x) => x >= -20)].sort((a, b) => a - b);

    const refineRoot = (a, b) => {
      let lo = a, hi = b, flo = f(lo), fhi = f(hi);
      if (!Number.isFinite(flo) || !Number.isFinite(fhi)) return null;
      if (Math.abs(flo) < 1e-11) return lo;
      if (Math.abs(fhi) < 1e-11) return hi;
      if (flo * fhi > 0) return null;
      for (let i = 0; i < 64; i++) {
        const m = 0.5 * (lo + hi);
        const fm = f(m);
        if (!Number.isFinite(fm)) return null;
        if (Math.abs(fm) < 1e-12 || Math.abs(hi - lo) < 1e-12) return m;
        if (flo * fm <= 0) { hi = m; fhi = fm; } else { lo = m; flo = fm; }
      }
      return 0.5 * (lo + hi);
    };

    const roots = [];
    const addRoot = (cand) => {
      if (cand === null || !Number.isFinite(cand)) return;
      const snapped = Math.abs(cand - Math.round(cand)) < 1e-7 ? Math.round(cand) : cand;
      const finalR = isGenuineRoot(snapped) ? snapped : (isGenuineRoot(cand) ? cand : null);
      if (finalR === null) return;
      if (!roots.some((r) => Math.abs(r - finalR) < 1e-5)) roots.push(finalR);
    };

    for (let i = 0; i < xs.length - 1; i++) {
      const a = xs[i], b = xs[i + 1];
      const fa = f(a), fb = f(b);
      if (Number.isFinite(fa) && Math.abs(fa) < 1e-10) { addRoot(a); continue; }
      if (!Number.isFinite(fa) || !Number.isFinite(fb)) continue;
      if (fa * fb < 0) {
        // Guard against pole sign flips (e.g. 1/x crossing 0 at ±∞)
        const mid = f(0.5 * (a + b));
        if (Number.isFinite(mid) && Math.abs(mid) <= Math.max(Math.abs(fa), Math.abs(fb)) * 10 + 1e3) {
          addRoot(refineRoot(a, b));
        }
      }
    }

    // Even-multiplicity tangent roots (like (x-2)^2 = 0) via safeguarded Newton on grid minima
    for (let i = 1; i < xs.length - 1; i++) {
      const fa = Math.abs(f(xs[i - 1])), fm = Math.abs(f(xs[i])), fb = Math.abs(f(xs[i + 1]));
      if (Number.isFinite(fm) && fm < 0.05 && fm <= fa && fm <= fb) {
        let x = xs[i];
        for (let k = 0; k < 20; k++) {
          const fx = f(x);
          if (!Number.isFinite(fx)) break;
          if (Math.abs(fx) < 1e-11) break;
          const h = 1e-6;
          const df = (f(x + h) - f(x - h)) / (2 * h);
          if (!Number.isFinite(df) || Math.abs(df) < 1e-12) break;
          x -= fx / df;
        }
        addRoot(x);
      }
    }

    return roots.sort((a, b) => a - b);
  }

  // Exact integer search for discrete combinatorics equations / 2-var systems (< 150ms cap)
  function solveDiscreteCombinatorics(eqs, vars) {
    const start = Date.now();
    const deadline = start + 140;

    if (vars.length === 1) {
      const v = vars[0];
      const sols = [];
      for (let val = 0; val <= 60; val++) {
        if (Date.now() > deadline) break;
        const env = { [v]: val };
        const ok = eqs.every((eq) => {
          const l = evalExactBI(eq.lhs, env);
          const r = evalExactBI(eq.rhs, env);
          return ratEq(l, r);
        });
        if (ok) sols.push({ [v]: val });
      }
      return sols;
    }

    if (vars.length === 2) {
      const [v1, v2] = vars;
      const sols = [];
      // Quick bound check: try 0..30 for both variables (covers all school/competition systems cleanly in <15ms)
      for (let a = 0; a <= 30; a++) {
        if (Date.now() > deadline) break;
        for (let b = 0; b <= 30; b++) {
          const env = { [v1]: a, [v2]: b };
          const ok = eqs.every((eq) => {
            const l = evalExactBI(eq.lhs, env);
            const r = evalExactBI(eq.rhs, env);
            return ratEq(l, r);
          });
          if (ok) sols.push({ [v1]: a, [v2]: b });
        }
      }
      return sols;
    }
    return [];
  }

  // Solve 2-3 variable linear or nonlinear systems via exact RREF + multi-start damped Newton
  function solveSystemContinuous(eqs, vars, opts = {}) {
    const nVars = vars.length;
    const nEqs = eqs.length;
    const F = (vec) => {
      const env = {};
      vars.forEach((v, i) => { env[v] = vec[i]; });
      return eqs.map((eq) => {
        const l = evalAST(eq.lhs, env, opts);
        const r = evalAST(eq.rhs, env, opts);
        return (!Number.isFinite(l) || !Number.isFinite(r)) ? NaN : l - r;
      });
    };

    // Linearity test via second finite difference
    const origin = new Array(nVars).fill(0);
    const f0 = F(origin);
    let isLinear = f0.every(Number.isFinite);
    const A = Array.from({ length: nEqs }, () => new Array(nVars).fill(0));
    const bVec = isLinear ? f0.map((v) => -v) : [];

    if (isLinear) {
      for (let j = 0; j < nVars; j++) {
        const e1 = origin.slice(); e1[j] = 1;
        const e2 = origin.slice(); e2[j] = 2;
        const f1 = F(e1), f2 = F(e2);
        for (let i = 0; i < nEqs; i++) {
          if (!Number.isFinite(f1[i]) || !Number.isFinite(f2[i])) { isLinear = false; break; }
          const d1 = f1[i] - f0[i];
          const d2 = f2[i] - f1[i];
          if (Math.abs(d1 - d2) > 1e-7 * (1 + Math.abs(d1))) { isLinear = false; break; }
          A[i][j] = d1;
        }
        if (!isLinear) break;
      }
      // Also check cross terms
      if (isLinear && nVars >= 2) {
        const e12 = origin.slice(); e12[0] = 1; e12[1] = 1;
        const f12 = F(e12);
        for (let i = 0; i < nEqs; i++) {
          const expected = f0[i] + A[i][0] + A[i][1];
          if (!Number.isFinite(f12[i]) || Math.abs(f12[i] - expected) > 1e-7 * (1 + Math.abs(expected))) {
            isLinear = false; break;
          }
        }
      }
    }

    if (isLinear) {
      const aug = A.map((row, i) => [...row, bVec[i]]);
      const R = SM.matRref(aug);
      // Detect inconsistency
      for (const row of R) {
        const allZero = row.slice(0, nVars).every((v) => Math.abs(v) < 1e-8);
        if (allZero && Math.abs(row[nVars]) > 1e-7) {
          return { kind: 'inconsistent', solutions: [], samplePoints: [] };
        }
      }
      const pivots = [];
      for (let i = 0; i < R.length; i++) {
        const pCol = R[i].slice(0, nVars).findIndex((v) => Math.abs(v - 1) < 1e-7);
        if (pCol >= 0) pivots.push({ row: i, col: pCol });
      }
      if (pivots.length === nVars) {
        const sol = {};
        pivots.forEach(({ row, col }) => { sol[vars[col]] = R[row][nVars]; });
        return { kind: 'unique', solutions: [sol], samplePoints: [sol] };
      }
      // Underdetermined / infinite solutions: generate 8 distinct valid sample points for invariant check
      const pivotCols = new Set(pivots.map((p) => p.col));
      const freeCols = [];
      for (let j = 0; j < nVars; j++) if (!pivotCols.has(j)) freeCols.push(j);
      const samples = [];
      for (let t = 0; t < 8; t++) {
        const pt = new Array(nVars).fill(0);
        freeCols.forEach((fc, idx) => { pt[fc] = (t + 1) * (idx === 0 ? 1.37 : -0.83) - 2.1; });
        pivots.forEach(({ row, col }) => {
          let val = R[row][nVars];
          for (const fc of freeCols) val -= R[row][fc] * pt[fc];
          pt[col] = val;
        });
        const obj = {};
        vars.forEach((v, i) => { obj[v] = pt[i]; });
        samples.push(obj);
      }
      return { kind: 'infinite', solutions: [], samplePoints: samples };
    }

    // Nonlinear: Multi-Start Damped Newton-Raphson (2 or 3 variables)
    const starts = [];
    if (nVars === 2) {
      for (const sx of [-4, -1.5, 0.5, 2, 4, 6]) {
        for (const sy of [-4, -1.5, 0.5, 2, 4, 6]) starts.push([sx, sy]);
      }
    } else if (nVars === 3) {
      for (const sx of [-2, 1, 3]) {
        for (const sy of [-2, 1, 3]) {
          for (const sz of [-2, 1, 3]) starts.push([sx, sy, sz]);
        }
      }
    } else {
      return { kind: 'unsupported', solutions: [], samplePoints: [] };
    }

    const sols = [];
    const norm2 = (v) => Math.sqrt(v.reduce((s, x) => s + x * x, 0));

    for (const s0 of starts) {
      let x = s0.slice();
      for (let iter = 0; iter < 45; iter++) {
        const fx = F(x);
        if (!fx.every(Number.isFinite)) break;
        const err = norm2(fx);
        if (err < 1e-9) {
          const snapped = x.map((v) => (Math.abs(v - Math.round(v)) < 1e-6 ? Math.round(v) : v));
          const fSnap = F(snapped);
          const finalVec = (fSnap.every(Number.isFinite) && norm2(fSnap) < 1e-7) ? snapped : x;
          if (!sols.some((s) => norm2(s.map((v, i) => v - finalVec[i])) < 1e-4)) {
            sols.push(finalVec);
          }
          break;
        }
        // Build Jacobian
        const h = 1e-6;
        const J = Array.from({ length: nVars }, () => new Array(nVars).fill(0));
        let okJ = true;
        for (let j = 0; j < nVars; j++) {
          const xh = x.slice(); xh[j] += h;
          const fh = F(xh);
          if (!fh.every(Number.isFinite)) { okJ = false; break; }
          for (let i = 0; i < nVars; i++) J[i][j] = (fh[i] - fx[i]) / h;
        }
        if (!okJ) break;
        let dx;
        try {
          const cRes = SM.cramer(J, fx.map((v) => -v));
          dx = cRes.sol;
        } catch { break; }
        // Damped line search
        let step = 1;
        while (step > 1e-3) {
          const nx = x.map((v, i) => v + step * dx[i]);
          const nfx = F(nx);
          if (nfx.every(Number.isFinite) && norm2(nfx) < err) { x = nx; break; }
          step *= 0.5;
        }
        if (step <= 1e-3) break;
      }
    }

    const solObjs = sols.map((vec) => {
      const o = {};
      vars.forEach((v, i) => { o[v] = vec[i]; });
      return o;
    });
    return { kind: solObjs.length ? 'unique' : 'none', solutions: solObjs, samplePoints: solObjs };
  }

  // Split top-level target operator (=> or ?) outside parentheses
  function splitTargetExpr(input) {
    let depth = 0;
    for (let i = 0; i < input.length; i++) {
      const ch = input[i];
      if (ch === '(' || ch === '[') depth++;
      else if (ch === ')' || ch === ']') depth = Math.max(0, depth - 1);
      else if (depth === 0) {
        if (ch === '=' && input[i + 1] === '>') {
          return { eqPart: input.slice(0, i).trim(), target: input.slice(i + 2).trim() };
        }
        if (ch === '?') {
          return { eqPart: input.slice(0, i).trim(), target: input.slice(i + 1).trim() };
        }
      }
    }
    return { eqPart: input.trim(), target: '' };
  }

  function solveInput(rawInput, opts = {}) {
    let cleaned = String(rawInput || '').trim();
    // Unwrap solve(...) or sys(...)
    const wrap = cleaned.match(/^(?:solve|sys)\s*\(([\s\S]+)\)$/i);
    if (wrap) cleaned = wrap[1].trim();

    const { eqPart, target } = splitTargetExpr(cleaned);
    const eqStrings = eqPart.split(/[;\n]+/).map((s) => s.trim()).filter(Boolean);
    if (eqStrings.length === 0) throw new Error('No equation provided');

    const eqs = eqStrings.map((s) => {
      // Split single top-level '=' (ignore ==, <=, >=, !=)
      let depth = 0, eqIdx = -1;
      for (let i = 0; i < s.length; i++) {
        const ch = s[i];
        if (ch === '(' || ch === '[') depth++;
        else if (ch === ')' || ch === ']') depth = Math.max(0, depth - 1);
        else if (depth === 0 && ch === '=' && s[i - 1] !== '<' && s[i - 1] !== '>' && s[i - 1] !== '!' && s[i + 1] !== '=') {
          eqIdx = i; break;
        }
      }
      if (eqIdx < 0) throw new Error(`Missing "=" in "${s}"`);
      return { lhs: parseAST(s.slice(0, eqIdx)), rhs: parseAST(s.slice(eqIdx + 1)) };
    });

    const varSet = new Set();
    eqs.forEach((eq) => { collectVariables(eq.lhs, varSet); collectVariables(eq.rhs, varSet); });
    const vars = [...varSet].sort();
    if (vars.length === 0) throw new Error('No variables found to solve');

    const isComb = eqs.some((eq) => hasCombinatorics(eq.lhs) || hasCombinatorics(eq.rhs));
    let solutions = [];
    let isInfinite = false;
    let samplePoints = [];

    if (isComb) {
      solutions = solveDiscreteCombinatorics(eqs, vars);
    } else if (eqs.length === 1 && vars.length === 1) {
      const roots = solveOneVarContinuous(eqs[0].lhs, eqs[0].rhs, vars[0], opts);
      solutions = roots.map((r) => ({ [vars[0]]: r }));
      samplePoints = solutions;
    } else {
      const res = solveSystemContinuous(eqs, vars, opts);
      if (res.kind === 'inconsistent') {
        return { ok: true, kind: 'inconsistent', display: 'No solution (inconsistent system)', solutions: [] };
      }
      if (res.kind === 'infinite') {
        isInfinite = true;
        samplePoints = res.samplePoints;
      } else {
        solutions = res.solutions;
        samplePoints = res.samplePoints;
      }
    }

    // Target Expression Evaluation (`=>` or `?`)
    if (target) {
      const tAst = parseAST(target);
      if (isInfinite && samplePoints.length >= 4) {
        const vals = samplePoints.map((pt) => evalAST(tAst, pt, opts));
        if (vals.every(Number.isFinite)) {
          const v0 = vals[0];
          const invariant = vals.every((v) => Math.abs(v - v0) < 1e-6 * (1 + Math.abs(v0)));
          if (invariant) {
            return {
              ok: true, kind: 'invariant', value: v0,
              display: `${target} = ${fmt(v0)} (invariant across all solutions)`,
              solutions: [],
            };
          }
        }
        return { ok: true, kind: 'infinite', display: `Infinitely many solutions (${target} varies)`, solutions: [] };
      }

      if (solutions.length === 0) {
        return { ok: true, kind: 'none', display: 'No real solution', solutions: [] };
      }
      const targetVals = [];
      for (const sol of solutions) {
        const tv = evalAST(tAst, sol, opts);
        if (Number.isFinite(tv) && !targetVals.some((x) => Math.abs(x - tv) < 1e-6)) {
          targetVals.push(tv);
        }
      }
      const solTxt = solutions.map((s) => `(${vars.map((v) => `${v}=${fmt(s[v])}`).join(', ')})`).join('; ');
      return {
        ok: true,
        kind: 'target',
        value: targetVals.length === 1 ? targetVals[0] : targetVals,
        display: `${target} = ${targetVals.map(fmt).join(', ')}`,
        sub: `From: ${solTxt}`,
        solutions,
      };
    }

    if (isInfinite) {
      return { ok: true, kind: 'infinite', display: 'Infinitely many solutions (dependent system)', solutions: [] };
    }
    if (solutions.length === 0) {
      return { ok: true, kind: 'none', display: isComb ? 'No valid integer solution' : 'No real solution', solutions: [] };
    }

    if (vars.length === 1) {
      const v = vars[0];
      const parts = solutions.map((s) => {
        const val = s[v];
        const exact = toExactHint(val);
        return exact ? `${fmt(val)} (${exact})` : fmt(val);
      });
      return {
        ok: true, kind: 'roots', value: solutions.length === 1 ? solutions[0][v] : solutions.map((s) => s[v]),
        display: `${v} = ${parts.join(', ')}`,
        solutions,
      };
    }

    const pairs = solutions.map((s) => `(${vars.map((v) => `${v}=${fmt(s[v])}`).join(', ')})`);
    return {
      ok: true, kind: 'system', value: solutions,
      display: pairs.join('  ;  '),
      solutions,
    };
  }

  return {
    normalizeExpr,
    tokenize,
    parseAST,
    collectVariables,
    evalAST,
    solveInput,
    splitTargetExpr,
    formatNum: fmt,
  };
});
