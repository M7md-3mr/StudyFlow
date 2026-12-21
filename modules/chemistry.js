(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = factory(require('../data/stem-data'));
  } else {
    root.StudyFlowChem = factory(root.StudyFlowSTEM);
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (STEM) {
  'use strict';

  const NA = 6.02214076e23;
  const R_ATM = 0.082057366080960; // L·atm / (mol·K)
  const KW = 1e-14;

  const ELEMENT_MAP = new Map();
  const ELEMENTS = (STEM && Array.isArray(STEM.ELEMENTS)) ? STEM.ELEMENTS : [];
  for (const el of ELEMENTS) {
    if (el && el.sym) {
      const m = parseFloat(String(el.mass).replace(/[^\d.]/g, ''));
      if (Number.isFinite(m)) {
        ELEMENT_MAP.set(el.sym, { sym: el.sym, name: el.name, z: el.z, mass: m });
      }
    }
  }

  // Exact BigInt rational arithmetic (zero floating-point drift in equation balancing)
  function bigAbs(a) { return a < 0n ? -a : a; }
  function bigGcd(a, b) {
    let x = bigAbs(a), y = bigAbs(b);
    while (y !== 0n) { const t = x % y; x = y; y = t; }
    return x || 1n;
  }
  function bigLcm(a, b) {
    if (a === 0n || b === 0n) return 0n;
    return bigAbs(a / bigGcd(a, b) * b);
  }
  function rat(n, d = 1n) {
    let nn = BigInt(n), dd = BigInt(d);
    if (dd === 0n) throw new Error('Division by zero in rational balancer');
    if (nn === 0n) return { n: 0n, d: 1n };
    if (dd < 0n) { nn = -nn; dd = -dd; }
    const g = bigGcd(nn, dd);
    return { n: nn / g, d: dd / g };
  }
  const ratAdd = (a, b) => rat(a.n * b.d + b.n * a.d, a.d * b.d);
  const ratSub = (a, b) => rat(a.n * b.d - b.n * a.d, a.d * b.d);
  const ratMul = (a, b) => rat(a.n * b.n, a.d * b.d);
  const ratDiv = (a, b) => rat(a.n * b.d, a.d * b.n);
  const ratNeg = (a) => ({ n: -a.n, d: a.d });

  function ratRref(matrix) {
    const rows = matrix.length;
    if (rows === 0) return { rref: [], pivotCols: [] };
    const cols = matrix[0].length;
    const M = matrix.map((r) => r.map((v) => ({ n: v.n, d: v.d })));
    const pivotCols = [];
    let lead = 0;
    for (let r = 0; r < rows && lead < cols; r++) {
      let i = r;
      while (i < rows && M[i][lead].n === 0n) i++;
      if (i === rows) {
        lead++;
        r--;
        continue;
      }
      if (i !== r) { const tmp = M[r]; M[r] = M[i]; M[i] = tmp; }
      const pv = M[r][lead];
      for (let j = 0; j < cols; j++) M[r][j] = ratDiv(M[r][j], pv);
      for (let k = 0; k < rows; k++) {
        if (k !== r && M[k][lead].n !== 0n) {
          const factor = M[k][lead];
          for (let j = 0; j < cols; j++) {
            M[k][j] = ratSub(M[k][j], ratMul(factor, M[r][j]));
          }
        }
      }
      pivotCols.push(lead);
      lead++;
    }
    return { rref: M, pivotCols };
  }

  function fmt(n, digits = 4) {
    if (!Number.isFinite(n)) return 'NaN';
    if (n === 0) return '0';
    const abs = Math.abs(n);
    if (abs >= 1e6 || abs < 1e-4) return n.toExponential(3).replace(/\.?0+e/, 'e');
    const s = Number(n.toPrecision(Math.max(4, digits + 2))).toString();
    return s;
  }

  function stripQuotes(s) {
    const t = String(s || '').trim();
    if ((t.startsWith('"') && t.endsWith('"')) || (t.startsWith("'") && t.endsWith("'"))) {
      return t.slice(1, -1).trim();
    }
    return t;
  }

  function parseSingleGroup(str, requireInt = false) {
    const s = str;
    const stack = [new Map()];
    const openChars = [];
    let i = 0;

    const addToTop = (sym, count) => {
      const top = stack[stack.length - 1];
      top.set(sym, (top.get(sym) || 0) + count);
    };

    const readNumber = () => {
      const start = i;
      while (i < s.length && (/[0-9]/.test(s[i]) || (!requireInt && s[i] === '.'))) i++;
      if (i === start) return 1;
      const numStr = s.slice(start, i);
      const val = Number(numStr);
      if (!Number.isFinite(val) || val <= 0) throw new Error(`Invalid subscript "${numStr}" in "${str}"`);
      if (requireInt && !Number.isInteger(val)) throw new Error(`Subscript "${numStr}" must be an integer`);
      return val;
    };

    while (i < s.length) {
      const ch = s[i];
      if (/\s/.test(ch)) { i++; continue; }
      if (ch === '(' || ch === '[') {
        stack.push(new Map());
        openChars.push(ch);
        i++;
        continue;
      }
      if (ch === ')' || ch === ']') {
        const expected = ch === ')' ? '(' : '[';
        if (openChars.length === 0 || openChars[openChars.length - 1] !== expected) {
          throw new Error(`Mismatched bracket "${ch}" in formula "${str}"`);
        }
        openChars.pop();
        const grp = stack.pop();
        if (grp.size === 0) throw new Error(`Empty group "${expected}${ch}" in formula "${str}"`);
        i++;
        const mult = readNumber();
        for (const [sym, cnt] of grp.entries()) addToTop(sym, cnt * mult);
        continue;
      }
      if (/[A-Z]/.test(ch)) {
        let sym = ch;
        i++;
        if (i < s.length && /[a-z]/.test(s[i])) {
          sym += s[i];
          i++;
        }
        if (!ELEMENT_MAP.has(sym)) {
          throw new Error(`Unknown element symbol "${sym}" in "${str}" (symbols are case-sensitive, e.g. Co vs CO)`);
        }
        const count = readNumber();
        addToTop(sym, count);
        continue;
      }
      throw new Error(`Unexpected character "${ch}" in formula "${str}"`);
    }

    if (openChars.length > 0) {
      throw new Error(`Unclosed bracket "${openChars[openChars.length - 1]}" in formula "${str}"`);
    }
    if (stack[0].size === 0) {
      throw new Error(`Empty chemical formula "${str}"`);
    }
    return stack[0];
  }

  // Parses chemical formula including nested () / [], hydrates (. or ·), and optional ionic charge (^2-, +, -, 2+)
  function parseFormula(rawStr, opts = {}) {
    const requireInt = Boolean(opts.requireInt);
    const original = stripQuotes(rawStr);
    if (!original) throw new Error('Chemical formula is empty');
    let work = original.trim();
    let charge = 0;

    // Standalone electron species for redox half-reactions
    if (/^e(?:\^-|(?:\^1)?-)$/.test(work.replace(/\s+/g, ''))) {
      return { raw: 'e-', atoms: new Map(), charge: -1, molarMass: 0.00054858 };
    }

    // Extract optional trailing ionic charge: e.g. SO4^2-, Fe^3+, NH4+, OH-, [Cu(NH3)4]^2+
    const caretCharge = work.match(/\^(\d*)([+-])$/);
    if (caretCharge) {
      const mag = caretCharge[1] ? Number(caretCharge[1]) : 1;
      charge = caretCharge[2] === '-' ? -mag : mag;
      work = work.slice(0, caretCharge.index).trim();
    } else if (/[+-]$/.test(work)) {
      // Handle trailing + / - without caret: NH4+, OH-, Cl-, SO4-2 (also handle SO42- only if unambiguous via ^)
      const trailMatch = work.match(/([A-Za-z0-9)\]])([+-])$/);
      if (trailMatch) {
        charge = trailMatch[2] === '-' ? -1 : 1;
        work = work.slice(0, -1).trim();
      }
    }

    if (!work) throw new Error(`Invalid chemical formula "${original}"`);

    // Split hydrates on "." or "·"
    const parts = work.split(/[.\u00B7]/).map((p) => p.trim()).filter(Boolean);
    if (parts.length === 0) throw new Error(`Invalid chemical formula "${original}"`);

    const totalAtoms = new Map();
    for (let idx = 0; idx < parts.length; idx++) {
      let part = parts[idx];
      let mult = 1;
      if (idx > 0 || /^\d/.test(part)) {
        const m = part.match(/^(\d+(?:\.\d+)?)\s*\*?\s*(.+)$/);
        if (m) {
          mult = Number(m[1]);
          if (requireInt && !Number.isInteger(mult)) throw new Error(`Hydrate multiplier "${m[1]}" must be an integer`);
          part = m[2].trim();
        }
      }
      const grp = parseSingleGroup(part, requireInt);
      for (const [sym, cnt] of grp.entries()) {
        totalAtoms.set(sym, (totalAtoms.get(sym) || 0) + cnt * mult);
      }
    }

    let molarMass = 0;
    for (const [sym, cnt] of totalAtoms.entries()) {
      molarMass += ELEMENT_MAP.get(sym).mass * cnt;
    }

    return { raw: original, atoms: totalAtoms, charge, molarMass };
  }

  function formatMolar(formulaStr) {
    const parsed = parseFormula(formulaStr);
    const M = parsed.molarMass;
    if (M <= 0) throw new Error(`Cannot compute molar mass for "${formulaStr}"`);
    const parts = [];
    for (const [sym, cnt] of parsed.atoms.entries()) {
      const el = ELEMENT_MAP.get(sym);
      const contrib = el.mass * cnt;
      const pct = (contrib / M) * 100;
      const cntStr = Number.isInteger(cnt) ? String(cnt) : fmt(cnt, 3);
      parts.push(`${sym}:${cntStr} (${pct.toFixed(1)}%)`);
    }
    return {
      value: M,
      display: `${M.toFixed(3)} g/mol`,
      sub: `${parsed.raw} → ${parts.join(' • ')}`,
      breakdown: parts,
    };
  }

  // Splits chemical reaction side into species without breaking ionic charges like "Fe^2+ + Cl-" or "NH4+ + OH-"
  function splitSpecies(sideStr) {
    const s = sideStr.trim();
    if (!s) throw new Error('Reaction side is empty');
    const species = [];
    let cur = '';
    for (let i = 0; i < s.length; i++) {
      const ch = s[i];
      if (ch === '+') {
        const prev = i > 0 ? s[i - 1] : '';
        const next = i + 1 < s.length ? s[i + 1] : '';
        const prevNonSpace = s.slice(0, i).trimEnd().slice(-1);
        const after = s.slice(i + 1).trimStart();
        const isAtEnd = after.length === 0;
        const isChargeCaret = prev === '^' || (/\d/.test(prev) && i >= 2 && s[i - 2] === '^');
        const isTrailingChargeBeforeSpace = /\s/.test(next) && !/\s/.test(prev) && (isAtEnd || /^(\+|->|=>)/.test(after));
        const isCompactNextSpecies = !/\s/.test(next) && /^[A-Z([]/.test(next) && prevNonSpace !== '^';
        const isSpacedPlus = (/\s/.test(prev) || isAtEnd === false) && /\s/.test(next);

        if (isChargeCaret || isTrailingChargeBeforeSpace) {
          cur += ch;
        } else if (isSpacedPlus || isCompactNextSpecies) {
          const item = cur.trim();
          if (item) species.push(item);
          cur = '';
        } else if (isAtEnd) {
          cur += ch;
        } else {
          // Compact e.g. "NH4++OH-" -> first "+" is charge, second "+" is separator
          if (next === '+') {
            cur += ch;
          } else {
            const item = cur.trim();
            if (item) species.push(item);
            cur = '';
          }
        }
      } else {
        cur += ch;
      }
    }
    const last = cur.trim();
    if (last) species.push(last);
    return species;
  }

  function stripLeadingCoeff(sp) {
    const m = sp.trim().match(/^(\d+)\s+([A-Za-z([].*)$/);
    return m ? m[2].trim() : sp.trim();
  }

  function balance(equationStr) {
    const clean = stripQuotes(equationStr);
    const arrows = clean.match(/(?:->|=>|⟶|→|=)/g);
    if (!arrows || arrows.length !== 1) {
      throw new Error('Use one reaction arrow: ->, =>, or = (e.g. Fe + O2 -> Fe2O3)');
    }
    const parts = clean.split(/(?:->|=>|⟶|→|=)/);
    const leftRaw = splitSpecies(parts[0]).map(stripLeadingCoeff);
    const rightRaw = splitSpecies(parts[1]).map(stripLeadingCoeff);
    if (!leftRaw.length || !rightRaw.length) {
      throw new Error('Both reactants and products are required');
    }

    const leftParsed = leftRaw.map((f) => parseFormula(f, { requireInt: true }));
    const rightParsed = rightRaw.map((f) => parseFormula(f, { requireInt: true }));
    const allSpecies = [...leftParsed, ...rightParsed];
    const numCols = allSpecies.length;

    const elemSet = new Set();
    let hasCharge = false;
    for (const sp of allSpecies) {
      for (const sym of sp.atoms.keys()) elemSet.add(sym);
      if (sp.charge !== 0) hasCharge = true;
    }
    const elems = Array.from(elemSet);
    const matrix = elems.map((sym) =>
      allSpecies.map((sp, idx) => {
        const cnt = BigInt(sp.atoms.get(sym) || 0);
        return rat(idx < leftParsed.length ? cnt : -cnt);
      })
    );
    if (hasCharge) {
      matrix.push(
        allSpecies.map((sp, idx) => {
          const q = BigInt(sp.charge);
          return rat(idx < leftParsed.length ? q : -q);
        })
      );
    }

    const { rref, pivotCols } = ratRref(matrix);
    const pivotSet = new Set(pivotCols);
    const freeCols = [];
    for (let c = 0; c < numCols; c++) {
      if (!pivotSet.has(c)) freeCols.push(c);
    }

    if (freeCols.length === 0) {
      throw new Error('Cannot balance equation (no non-trivial solution)');
    }
    if (freeCols.length > 1) {
      throw new Error('Underdetermined equation (multiple independent reactions)');
    }

    const freeCol = freeCols[0];
    const vec = Array(numCols).fill(null).map(() => rat(0n));
    vec[freeCol] = rat(1n);
    for (let r = 0; r < pivotCols.length; r++) {
      const pc = pivotCols[r];
      vec[pc] = ratNeg(rref[r][freeCol]);
    }

    // Scale rational nullspace vector to smallest positive integers
    let lcmDen = 1n;
    for (const v of vec) lcmDen = bigLcm(lcmDen, v.d);
    let intCoeffs = vec.map((v) => v.n * (lcmDen / v.d));
    if (intCoeffs.every((c) => c <= 0n)) intCoeffs = intCoeffs.map((c) => -c);
    if (intCoeffs.some((c) => c <= 0n)) {
      throw new Error('Cannot balance with positive integer coefficients (check reactants & products)');
    }
    let g = intCoeffs[0];
    for (let i = 1; i < intCoeffs.length; i++) g = bigGcd(g, intCoeffs[i]);
    intCoeffs = intCoeffs.map((c) => c / g);

    const fmtSide = (list, offset) =>
      list.map((sp, i) => {
        const c = intCoeffs[offset + i];
        return c === 1n ? sp.raw : `${c}${sp.raw}`;
      }).join(' + ');

    const balanced = `${fmtSide(leftParsed, 0)} → ${fmtSide(rightParsed, leftParsed.length)}`;
    return {
      value: intCoeffs.map(Number),
      display: balanced,
      sub: `Coeffs: [${intCoeffs.join(', ')}]`,
      coeffs: intCoeffs.map(Number),
    };
  }

  function moles(massVal, formulaStr) {
    const m = Number(massVal);
    if (!Number.isFinite(m) || m < 0) throw new Error('Mass must be a non-negative number (grams)');
    const p = parseFormula(formulaStr);
    if (p.molarMass <= 0) throw new Error(`Invalid molar mass for "${formulaStr}"`);
    const n = m / p.molarMass;
    const particles = n * NA;
    return {
      value: n,
      display: `${fmt(n, 5)} mol`,
      sub: `M(${p.raw}) = ${p.molarMass.toFixed(3)} g/mol • N = ${particles.toExponential(3)} particles`,
    };
  }

  function mass(molVal, formulaStr) {
    const n = Number(molVal);
    if (!Number.isFinite(n) || n < 0) throw new Error('Moles must be a non-negative number');
    const p = parseFormula(formulaStr);
    const m = n * p.molarMass;
    const particles = n * NA;
    return {
      value: m,
      display: `${fmt(m, 5)} g`,
      sub: `M(${p.raw}) = ${p.molarMass.toFixed(3)} g/mol • N = ${particles.toExponential(3)} particles`,
    };
  }

  function parseNamed(rawArgs) {
    const map = {};
    for (const arg of rawArgs) {
      const m = String(arg || '').match(/^([a-zA-Z_][a-zA-Z0-9_]*)\s*=\s*(.+)$/);
      if (!m) throw new Error(`Expected named argument "key=value", got "${arg}"`);
      map[m[1].toLowerCase()] = m[2].trim();
    }
    return map;
  }

  function parseNumWithUnit(raw, kind) {
    const s = String(raw || '').trim();
    const m = s.match(/^([-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?)\s*(.*)$/);
    if (!m) throw new Error(`Invalid ${kind} value "${raw}"`);
    const v = Number(m[1]);
    if (!Number.isFinite(v)) throw new Error(`Invalid number in "${raw}"`);
    const u = m[2].replace(/\s+/g, '').replace(/°/g, '').toLowerCase();

    if (kind === 'pressure') {
      if (!u || u === 'atm') return { si: v, unit: 'atm' };
      if (u === 'kpa') return { si: v / 101.325, unit: 'kPa' };
      if (u === 'pa') return { si: v / 101325, unit: 'Pa' };
      if (u === 'bar') return { si: v / 1.01325, unit: 'bar' };
      if (u === 'mmhg' || u === 'torr') return { si: v / 760, unit: u };
      if (u === 'psi') return { si: v / 14.6959488, unit: 'psi' };
      throw new Error(`Unknown pressure unit "${m[2]}"`);
    }
    if (kind === 'volume') {
      if (!u || u === 'l' || u === 'dm3') return { si: v, unit: u || 'L' };
      if (u === 'ml' || u === 'cm3') return { si: v / 1000, unit: u };
      if (u === 'm3') return { si: v * 1000, unit: 'm3' };
      throw new Error(`Unknown volume unit "${m[2]}"`);
    }
    if (kind === 'temp') {
      if (!u || u === 'k') return { si: v, unit: 'K' };
      if (u === 'c') return { si: v + 273.15, unit: 'C' };
      if (u === 'f') return { si: ((v - 32) * 5) / 9 + 273.15, unit: 'F' };
      throw new Error(`Unknown temperature unit "${m[2]}"`);
    }
    if (kind === 'moles') {
      if (!u || u === 'mol') return { si: v, unit: 'mol' };
      if (u === 'mmol') return { si: v / 1000, unit: 'mmol' };
      throw new Error(`Unknown moles unit "${m[2]}"`);
    }
    if (kind === 'molarity') {
      if (!u || u === 'm' || u === 'mol/l') return { si: v, unit: 'M' };
      if (u === 'mm') return { si: v / 1000, unit: 'mM' };
      throw new Error(`Unknown molarity unit "${m[2]}"`);
    }
    return { si: v, unit: m[2] };
  }

  function molarity(rawArgs) {
    const a = parseNamed(rawArgs);
    const hasM = a.m !== undefined;
    const hasN = a.n !== undefined;
    const hasV = a.v !== undefined;
    if ((hasM ? 1 : 0) + (hasN ? 1 : 0) + (hasV ? 1 : 0) !== 2) {
      throw new Error('Provide exactly 2 of M, n, V (e.g. molarity(n=0.5, V=250mL))');
    }
    if (!hasM) {
      const n = parseNumWithUnit(a.n, 'moles').si;
      const V = parseNumWithUnit(a.v, 'volume').si;
      if (V <= 0) throw new Error('Volume V must be > 0');
      const M = n / V;
      return { value: M, display: `M = ${fmt(M, 5)} mol/L`, sub: `n = ${fmt(n)} mol • V = ${fmt(V)} L` };
    }
    if (!hasN) {
      const M = parseNumWithUnit(a.m, 'molarity').si;
      const V = parseNumWithUnit(a.v, 'volume').si;
      if (M < 0 || V <= 0) throw new Error('M must be ≥ 0 and V > 0');
      const n = M * V;
      return { value: n, display: `n = ${fmt(n, 5)} mol`, sub: `M = ${fmt(M)} M • V = ${fmt(V)} L` };
    }
    const M = parseNumWithUnit(a.m, 'molarity').si;
    const n = parseNumWithUnit(a.n, 'moles').si;
    if (M <= 0 || n < 0) throw new Error('M must be > 0 and n ≥ 0');
    const V = n / M;
    return { value: V, display: `V = ${fmt(V, 5)} L (${fmt(V * 1000, 4)} mL)`, sub: `M = ${fmt(M)} M • n = ${fmt(n)} mol` };
  }

  function dilute(rawArgs) {
    const a = parseNamed(rawArgs);
    const keys = ['m1', 'v1', 'm2', 'v2'];
    const missing = keys.filter((k) => a[k] === undefined);
    if (missing.length !== 1) {
      throw new Error('Provide exactly 3 of M1, V1, M2, V2 (e.g. dilute(M1=2, V1=100, M2=0.5))');
    }
    const miss = missing[0];
    const m1 = a.m1 !== undefined ? parseNumWithUnit(a.m1, 'molarity').si : null;
    const m2 = a.m2 !== undefined ? parseNumWithUnit(a.m2, 'molarity').si : null;
    const v1p = a.v1 !== undefined ? parseNumWithUnit(a.v1, 'volume') : null;
    const v2p = a.v2 !== undefined ? parseNumWithUnit(a.v2, 'volume') : null;

    if (miss === 'v2') {
      if (m2 <= 0) throw new Error('M2 must be > 0');
      const v2L = (m1 * v1p.si) / m2;
      const inSame = v1p.unit === 'mL' || v1p.unit === 'ml' ? `${fmt(v2L * 1000, 5)} mL` : `${fmt(v2L, 5)} L`;
      return { value: v1p.unit.toLowerCase() === 'ml' ? v2L * 1000 : v2L, display: `V2 = ${inSame}`, sub: `M1·V1 = M2·V2 • Add ${fmt((v2L - v1p.si) * (v1p.unit.toLowerCase() === 'ml' ? 1000 : 1), 4)} ${v1p.unit} solvent` };
    }
    if (miss === 'v1') {
      if (m1 <= 0) throw new Error('M1 must be > 0');
      const v1L = (m2 * v2p.si) / m1;
      const inSame = v2p.unit.toLowerCase() === 'ml' ? `${fmt(v1L * 1000, 5)} mL` : `${fmt(v1L, 5)} L`;
      return { value: v2p.unit.toLowerCase() === 'ml' ? v1L * 1000 : v1L, display: `V1 = ${inSame}`, sub: 'M1·V1 = M2·V2' };
    }
    if (miss === 'm2') {
      if (v2p.si <= 0) throw new Error('V2 must be > 0');
      const out = (m1 * v1p.si) / v2p.si;
      return { value: out, display: `M2 = ${fmt(out, 5)} M`, sub: 'M1·V1 = M2·V2' };
    }
    if (v1p.si <= 0) throw new Error('V1 must be > 0');
    const out = (m2 * v2p.si) / v1p.si;
    return { value: out, display: `M1 = ${fmt(out, 5)} M`, sub: 'M1·V1 = M2·V2' };
  }

  function gas(rawArgs) {
    const a = parseNamed(rawArgs);
    const keys = ['p', 'v', 'n', 't'];
    const missing = keys.filter((k) => a[k] === undefined);
    if (missing.length !== 1) {
      throw new Error('Provide exactly 3 of P, V, n, T (e.g. gas(P=101.325kPa, V=22.414L, T=0C))');
    }
    const miss = missing[0];
    const P = a.p !== undefined ? parseNumWithUnit(a.p, 'pressure').si : null;
    const V = a.v !== undefined ? parseNumWithUnit(a.v, 'volume').si : null;
    const n = a.n !== undefined ? parseNumWithUnit(a.n, 'moles').si : null;
    const T = a.t !== undefined ? parseNumWithUnit(a.t, 'temp').si : null;

    if (P !== null && P <= 0) throw new Error('Pressure P must be > 0');
    if (V !== null && V <= 0) throw new Error('Volume V must be > 0');
    if (n !== null && n <= 0) throw new Error('Moles n must be > 0');
    if (T !== null && T <= 0) throw new Error('Absolute temperature T must be > 0 K');

    if (miss === 'n') {
      const val = (P * V) / (R_ATM * T);
      return { value: val, display: `n = ${fmt(val, 5)} mol`, sub: `PV = nRT • P=${fmt(P)} atm, V=${fmt(V)} L, T=${fmt(T)} K` };
    }
    if (miss === 'p') {
      const val = (n * R_ATM * T) / V;
      return { value: val, display: `P = ${fmt(val, 5)} atm (${fmt(val * 101.325, 4)} kPa)`, sub: `PV = nRT • V=${fmt(V)} L, n=${fmt(n)} mol, T=${fmt(T)} K` };
    }
    if (miss === 'v') {
      const val = (n * R_ATM * T) / P;
      return { value: val, display: `V = ${fmt(val, 5)} L (${fmt(val * 1000, 4)} mL)`, sub: `PV = nRT • P=${fmt(P)} atm, n=${fmt(n)} mol, T=${fmt(T)} K` };
    }
    const val = (P * V) / (n * R_ATM);
    return { value: val, display: `T = ${fmt(val, 5)} K (${(val - 273.15).toFixed(2)} °C)`, sub: `PV = nRT • P=${fmt(P)} atm, V=${fmt(V)} L, n=${fmt(n)} mol` };
  }

  function ph(rawArgs) {
    if (rawArgs.length === 0) throw new Error('Use ph(0.01), ph(H=0.01), ph(OH=0.001), or ph(c=0.1, Ka=1.8e-5)');
    let H = null;
    let mode = '';

    if (rawArgs.length === 1 && !rawArgs[0].includes('=')) {
      const c = Number(rawArgs[0]);
      if (!Number.isFinite(c) || c <= 0) throw new Error('[H+] concentration must be > 0');
      H = c;
      mode = 'Strong Acid';
    } else {
      const a = parseNamed(rawArgs);
      if (a.h !== undefined) {
        const c = Number(a.h);
        if (!Number.isFinite(c) || c <= 0) throw new Error('[H+] must be > 0');
        H = c;
        mode = 'Strong Acid';
      } else if (a.oh !== undefined) {
        const oh = Number(a.oh);
        if (!Number.isFinite(oh) || oh <= 0) throw new Error('[OH-] must be > 0');
        H = KW / oh;
        mode = 'Strong Base';
      } else if (a.c !== undefined && a.ka !== undefined) {
        const c = Number(a.c), Ka = Number(a.ka);
        if (!Number.isFinite(c) || c <= 0 || !Number.isFinite(Ka) || Ka <= 0) {
          throw new Error('c and Ka must be positive numbers');
        }
        // Exact quadratic: [H+]^2 + Ka*[H+] - Ka*c = 0
        H = (-Ka + Math.sqrt(Ka * Ka + 4 * Ka * c)) / 2;
        mode = 'Weak Acid (exact quadratic)';
      } else if (a.c !== undefined && a.kb !== undefined) {
        const c = Number(a.c), Kb = Number(a.kb);
        if (!Number.isFinite(c) || c <= 0 || !Number.isFinite(Kb) || Kb <= 0) {
          throw new Error('c and Kb must be positive numbers');
        }
        // Exact quadratic: [OH-]^2 + Kb*[OH-] - Kb*c = 0
        const OH = (-Kb + Math.sqrt(Kb * Kb + 4 * Kb * c)) / 2;
        H = KW / OH;
        mode = 'Weak Base (exact quadratic)';
      } else {
        throw new Error('Use ph(H=...), ph(OH=...), ph(c=..., Ka=...), or ph(c=..., Kb=...)');
      }
    }

    const OH = KW / H;
    const pH = -Math.log10(H);
    const pOH = 14 - pH;
    return {
      value: pH,
      display: `pH = ${pH.toFixed(3)} • pOH = ${pOH.toFixed(3)}`,
      sub: `${mode} • [H+] = ${H.toExponential(3)} M • [OH-] = ${OH.toExponential(3)} M`,
      pH,
      pOH,
      H,
      OH,
    };
  }

  const CHEM_FUNCTIONS = new Set(['molar', 'balance', 'moles', 'mass', 'molarity', 'dilute', 'gas', 'ph']);

  function dispatch(fnLower, rawArgs, evalNum) {
    if (fnLower === 'molar') return formatMolar(rawArgs.join(','));
    if (fnLower === 'balance') return balance(rawArgs.join(','));
    if (fnLower === 'moles') {
      if (rawArgs.length < 2) throw new Error('Usage: moles(mass_g, formula)');
      return moles(evalNum ? evalNum(rawArgs[0]) : Number(rawArgs[0]), rawArgs[1]);
    }
    if (fnLower === 'mass') {
      if (rawArgs.length < 2) throw new Error('Usage: mass(n_mol, formula)');
      return mass(evalNum ? evalNum(rawArgs[0]) : Number(rawArgs[0]), rawArgs[1]);
    }
    if (fnLower === 'molarity') return molarity(rawArgs);
    if (fnLower === 'dilute') return dilute(rawArgs);
    if (fnLower === 'gas') return gas(rawArgs);
    if (fnLower === 'ph') return ph(rawArgs);
    throw new Error(`Unknown chemistry command "${fnLower}"`);
  }

  return {
    NA,
    R_ATM,
    KW,
    CHEM_FUNCTIONS,
    parseFormula,
    molar: formatMolar,
    balance,
    moles,
    mass,
    molarity,
    dilute,
    gas,
    ph,
    dispatch,
  };
});
