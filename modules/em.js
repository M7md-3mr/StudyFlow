(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = factory(require('./stem-math'));
  } else {
    root.StudyFlowEM = factory(root.StudyFlowStemMath);
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (SM) {
  'use strict';

  const MU0 = 4 * Math.PI * 1e-7;      // T·m/A
  const EPS0 = 8.854187817e-12;        // F/m
  const KE = 8.9875517923e9;           // N·m²/C²
  const E_CHARGE = 1.602176634e-19;    // C
  const ME = 9.1093837e-31;            // kg
  const MP = 1.6726219e-27;            // kg

  const CONSTANTS = {
    mu0: MU0,
    eps0: EPS0,
    ke: KE,
    e: E_CHARGE,
    me: ME,
    mp: MP,
    pi: Math.PI,
  };

  function fmt(n, digits = 4) {
    if (!Number.isFinite(n)) return 'NaN';
    if (n === 0) return '0';
    const abs = Math.abs(n);
    if (abs >= 1e5 || abs < 1e-3) return n.toExponential(3).replace(/\.?0+e/, 'e');
    return Number(n.toPrecision(Math.max(4, digits + 2))).toString();
  }

  function fmtSI(val, unit) {
    if (!Number.isFinite(val)) return 'NaN';
    if (val === 0) return `0 ${unit}`;
    const abs = Math.abs(val);
    if (abs >= 1e9) return `${fmt(val / 1e9, 4)} G${unit}`;
    if (abs >= 1e6) return `${fmt(val / 1e6, 4)} M${unit}`;
    if (abs >= 1e3) return `${fmt(val / 1e3, 4)} k${unit}`;
    if (abs >= 1) return `${fmt(val, 4)} ${unit}`;
    if (abs >= 1e-3) return `${fmt(val * 1e3, 4)} m${unit}`;
    if (abs >= 1e-6) return `${fmt(val * 1e6, 4)} μ${unit}`;
    if (abs >= 1e-9) return `${fmt(val * 1e9, 4)} n${unit}`;
    if (abs >= 1e-12) return `${fmt(val * 1e12, 4)} p${unit}`;
    return `${val.toExponential(3)} ${unit}`;
  }

  function parseNamed(rawArgs, evalNum) {
    const out = {};
    for (const arg of rawArgs) {
      const m = String(arg || '').match(/^([a-zA-Z_][a-zA-Z0-9_]*)\s*=\s*(.+)$/);
      if (!m) throw new Error(`Expected named argument "key=value", got "${arg}"`);
      const k = m[1].toLowerCase();
      const vRaw = m[2].trim();
      if (k === 'particle') {
        out[k] = vRaw.replace(/^["']|["']$/g, '').toLowerCase();
        continue;
      }
      const lower = vRaw.toLowerCase();
      if (lower in CONSTANTS) { out[k] = CONSTANTS[lower]; continue; }
      if (lower.startsWith('-') && lower.slice(1) in CONSTANTS) { out[k] = -CONSTANTS[lower.slice(1)]; continue; }
      const n = evalNum ? evalNum(vRaw) : Number(vRaw);
      if (!Number.isFinite(n)) throw new Error(`Invalid numeric value "${vRaw}" for "${m[1]}"`);
      out[k] = n;
    }
    return out;
  }

  function flattenNums(rawArgs, evalNum) {
    const nums = [];
    for (const arg of rawArgs) {
      const v = evalNum ? evalNum(arg) : Number(arg);
      if (Array.isArray(v)) {
        for (const x of v) {
          const n = Number(x);
          if (!Number.isFinite(n)) throw new Error(`Invalid number "${x}"`);
          nums.push(n);
        }
      } else {
        const n = Number(v);
        if (!Number.isFinite(n)) throw new Error(`Invalid number "${arg}"`);
        nums.push(n);
      }
    }
    return nums;
  }

  // 1. DC Circuits & Networks
  function rser(vals) {
    if (!vals.length) throw new Error('Provide at least one resistance');
    if (vals.some((x) => x < 0)) throw new Error('Resistance cannot be negative');
    const req = vals.reduce((a, b) => a + b, 0);
    return { value: req, display: `Req = ${fmtSI(req, 'Ω')}`, sub: `Series (${vals.length} resistors)` };
  }

  function rpar(vals) {
    if (!vals.length) throw new Error('Provide at least one resistance');
    if (vals.some((x) => x < 0)) throw new Error('Resistance cannot be negative');
    if (vals.some((x) => x === 0)) return { value: 0, display: 'Req = 0 Ω', sub: 'Short circuit (0 Ω branch)' };
    const invSum = vals.reduce((a, b) => a + 1 / b, 0);
    const req = 1 / invSum;
    return { value: req, display: `Req = ${fmtSI(req, 'Ω')}`, sub: `Parallel (${vals.length} resistors)` };
  }

  function cser(vals) {
    if (!vals.length) throw new Error('Provide at least one capacitance');
    if (vals.some((x) => x <= 0)) throw new Error('Capacitance must be > 0');
    const ceq = 1 / vals.reduce((a, b) => a + 1 / b, 0);
    return { value: ceq, display: `Ceq = ${fmtSI(ceq, 'F')}`, sub: `Series (${vals.length} capacitors)` };
  }

  function cpar(vals) {
    if (!vals.length) throw new Error('Provide at least one capacitance');
    if (vals.some((x) => x < 0)) throw new Error('Capacitance cannot be negative');
    const ceq = vals.reduce((a, b) => a + b, 0);
    return { value: ceq, display: `Ceq = ${fmtSI(ceq, 'F')}`, sub: `Parallel (${vals.length} capacitors)` };
  }

  function ohm(a) {
    const has = (k) => a[k] !== undefined;
    const count = ['v', 'i', 'r', 'p'].filter(has).length;
    if (count !== 2) throw new Error('Provide exactly 2 of V, I, R, P (e.g. ohm(V=12, R=4))');
    let { v: V, i: I, r: R, p: P } = a;

    if (has('r') && R < 0) throw new Error('Resistance R cannot be negative');
    if (has('p') && P < 0) throw new Error('Power P cannot be negative');

    if (has('v') && has('i')) {
      if (I === 0) throw new Error('Cannot compute R when I = 0');
      R = V / I; P = V * I;
    } else if (has('v') && has('r')) {
      if (R === 0) throw new Error('R cannot be 0');
      I = V / R; P = (V * V) / R;
    } else if (has('i') && has('r')) {
      V = I * R; P = I * I * R;
    } else if (has('v') && has('p')) {
      if (V === 0) throw new Error('V cannot be 0');
      I = P / V; R = (V * V) / P;
    } else if (has('i') && has('p')) {
      if (I === 0) throw new Error('I cannot be 0');
      V = P / I; R = P / (I * I);
    } else if (has('r') && has('p')) {
      if (R === 0) throw new Error('R cannot be 0');
      V = Math.sqrt(P * R); I = Math.sqrt(P / R);
    }

    return {
      value: { V, I, R, P },
      display: `V = ${fmtSI(V, 'V')} • I = ${fmtSI(I, 'A')}`,
      sub: `R = ${fmtSI(R, 'Ω')} • P = ${fmtSI(P, 'W')}`,
    };
  }

  function vdiv(a) {
    const { vin, r1, r2 } = a;
    if (vin === undefined || r1 === undefined || r2 === undefined) {
      throw new Error('Usage: vdiv(Vin=..., R1=..., R2=...)');
    }
    if (r1 < 0 || r2 < 0 || r1 + r2 === 0) throw new Error('R1, R2 must be ≥ 0 and R1+R2 > 0');
    const vout = vin * (r2 / (r1 + r2));
    const current = vin / (r1 + r2);
    return {
      value: vout,
      display: `Vout = ${fmtSI(vout, 'V')} • I = ${fmtSI(current, 'A')}`,
      sub: `Across R2 = ${fmtSI(r2, 'Ω')} (ratio ${(r2 / (r1 + r2)).toFixed(4)})`,
    };
  }

  // Parse simple linear KVL/KCL equation like "10*I1 - 4*I2 = 12"
  function parseLinearEq(eqStr) {
    const sides = eqStr.split('=');
    if (sides.length !== 2) throw new Error(`Invalid Kirchhoff equation "${eqStr}"`);
    const coeffs = {};
    let rhs = 0;

    const parseSide = (sideStr, sign) => {
      const clean = sideStr.replace(/\s+/g, '');
      const terms = clean.match(/[+-]?[^+-]+/g) || [];
      for (const t of terms) {
        const vm = t.match(/^([+-]?(?:\d+\.?\d*|\.\d+)?)\*?([A-Za-z][A-Za-z0-9_]*)$/);
        if (vm) {
          let c = vm[1];
          if (c === '' || c === '+') c = 1;
          else if (c === '-') c = -1;
          else c = Number(c);
          coeffs[vm[2]] = (coeffs[vm[2]] || 0) + sign * c;
        } else {
          const num = Number(t);
          if (!Number.isFinite(num)) throw new Error(`Cannot parse linear term "${t}" in "${eqStr}"`);
          rhs -= sign * num;
        }
      }
    };

    parseSide(sides[0], 1);
    parseSide(sides[1], -1);
    return { coeffs, rhs };
  }

  function kirchhoff(rawArgs, evalVal) {
    if (!rawArgs.length) {
      throw new Error('Usage: kvl([[R11,R12,V1],[R21,R22,V2]]) or kirchhoff(eq1, eq2, ...)');
    }

    let aug = null;
    let varNames = null;

    if (rawArgs.length === 1 && rawArgs[0].trim().startsWith('[[')) {
      aug = evalVal ? evalVal(rawArgs[0]) : null;
      if (!Array.isArray(aug) || !aug.length || !Array.isArray(aug[0])) {
        throw new Error('Matrix must be 2D augmented array [[R11,R12,V1],[R21,R22,V2]]');
      }
      const n = aug[0].length - 1;
      varNames = Array.from({ length: n }, (_, i) => `I${i + 1}`);
    } else {
      const eqList = rawArgs.length === 1 && rawArgs[0].includes(';')
        ? rawArgs[0].split(';').map((s) => s.trim()).filter(Boolean)
        : rawArgs;
      if (eqList.length < 2) throw new Error('Provide at least 2 Kirchhoff equations');
      const parsed = eqList.map(parseLinearEq);
      const nameSet = new Set();
      parsed.forEach((p) => Object.keys(p.coeffs).forEach((k) => nameSet.add(k)));
      varNames = Array.from(nameSet).sort();
      aug = parsed.map((p) => [...varNames.map((v) => p.coeffs[v] || 0), p.rhs]);
    }

    const n = varNames.length;
    if (aug.length < n) throw new Error('Underdetermined Kirchhoff system (need more equations)');
    const R = SM.matRref(aug);

    // Check inconsistency: [0 0 ... 0 | non-zero]
    for (const row of R) {
      const allZero = row.slice(0, n).every((x) => Math.abs(x) < 1e-10);
      if (allZero && Math.abs(row[n]) > 1e-9) {
        throw new Error('Inconsistent Kirchhoff circuit equations (no solution)');
      }
    }
    const sols = [];
    for (let i = 0; i < n; i++) {
      if (Math.abs(R[i][i] - 1) > 1e-9) {
        throw new Error('Singular Kirchhoff system (dependent or missing loop equation)');
      }
      sols.push(R[i][n]);
    }

    const mainStr = sols.map((val, i) => `${varNames[i]} = ${fmtSI(val, 'A')}`).join(' • ');
    const diffs = [];
    if (sols.length >= 2) {
      for (let i = 0; i < sols.length; i++) {
        for (let j = i + 1; j < sols.length; j++) {
          diffs.push(`${varNames[i]}-${varNames[j]} = ${fmtSI(sols[i] - sols[j], 'A')}`);
        }
      }
    }
    return {
      value: sols,
      display: mainStr,
      sub: diffs.length ? `Branches: ${diffs.join(' • ')}` : 'Solved via RREF',
    };
  }

  // 2. RC & RLC Circuits
  function rc(a) {
    const { r: R, c: C, v0: V0, t } = a;
    if (R === undefined || C === undefined) throw new Error('Usage: rc(R=..., C=..., [V0=..., t=...])');
    if (R <= 0 || C <= 0) throw new Error('R and C must be > 0');
    const tau = R * C;
    if (V0 !== undefined && t !== undefined) {
      if (t < 0) throw new Error('Time t cannot be negative');
      const expTerm = Math.exp(-t / tau);
      const vc = V0 * (1 - expTerm);
      const vd = V0 * expTerm;
      const it = (V0 / R) * expTerm;
      return {
        value: { tau, vc, vd, it },
        display: `τ = ${fmtSI(tau, 's')} • Vc = ${fmtSI(vc, 'V')}`,
        sub: `Vd = ${fmtSI(vd, 'V')} • I(t) = ${fmtSI(it, 'A')}`,
      };
    }
    return {
      value: tau,
      display: `τ = ${fmtSI(tau, 's')}`,
      sub: `5τ (full charge) = ${fmtSI(5 * tau, 's')}`,
    };
  }

  function rlc(a) {
    const { r: R, l: L, c: C, f, v: V } = a;
    if (R === undefined || L === undefined || C === undefined || f === undefined) {
      throw new Error('Usage: rlc(R=..., L=..., C=..., f=..., [V=...])');
    }
    if (R < 0 || L <= 0 || C <= 0 || f <= 0) throw new Error('R ≥ 0 and L, C, f > 0 required');
    const XL = 2 * Math.PI * f * L;
    const XC = 1 / (2 * Math.PI * f * C);
    const Z = Math.sqrt(R * R + (XL - XC) * (XL - XC));
    const phiDeg = (Math.atan2(XL - XC, R) * 180) / Math.PI;
    const f0 = 1 / (2 * Math.PI * Math.sqrt(L * C));
    const pf = Math.cos((phiDeg * Math.PI) / 180);

    let extra = '';
    if (V !== undefined) {
      const Irms = V / Z;
      const P = V * Irms * pf;
      extra = ` • Irms = ${fmtSI(Irms, 'A')} • P = ${fmtSI(P, 'W')}`;
    }

    return {
      value: { XL, XC, Z, phiDeg, f0, pf },
      display: `Z = ${fmtSI(Z, 'Ω')} • φ = ${phiDeg.toFixed(2)}°`,
      sub: `XL=${fmt(XL)}Ω • XC=${fmt(XC)}Ω • f0=${fmtSI(f0, 'Hz')} • cosφ=${pf.toFixed(3)}${extra}`,
    };
  }

  // 3. Electrostatics & Electromagnetism
  function coulomb(a) {
    const has = (k) => a[k] !== undefined;
    const count = ['q1', 'q2', 'r', 'f'].filter(has).length;
    if (count !== 3) throw new Error('Provide exactly 3 of q1, q2, r, F');
    if (!has('f')) {
      if (a.r <= 0) throw new Error('Distance r must be > 0');
      const F = (KE * Math.abs(a.q1 * a.q2)) / (a.r * a.r);
      const nature = a.q1 * a.q2 < 0 ? 'Attractive' : (a.q1 * a.q2 > 0 ? 'Repulsive' : 'Zero');
      return { value: F, display: `F = ${fmtSI(F, 'N')}`, sub: `${nature} • ke = ${KE.toExponential(3)}` };
    }
    if (!has('r')) {
      if (a.f <= 0) throw new Error('Force F must be > 0');
      const r = Math.sqrt((KE * Math.abs(a.q1 * a.q2)) / a.f);
      return { value: r, display: `r = ${fmtSI(r, 'm')}`, sub: 'Coulomb separation distance' };
    }
    if (!has('q1')) {
      if (a.q2 === 0 || a.r <= 0) throw new Error('q2 ≠ 0 and r > 0 required');
      const q1 = (a.f * a.r * a.r) / (KE * Math.abs(a.q2));
      return { value: q1, display: `|q1| = ${fmtSI(q1, 'C')}`, sub: 'Solved magnitude' };
    }
    if (a.q1 === 0 || a.r <= 0) throw new Error('q1 ≠ 0 and r > 0 required');
    const q2 = (a.f * a.r * a.r) / (KE * Math.abs(a.q1));
    return { value: q2, display: `|q2| = ${fmtSI(q2, 'C')}`, sub: 'Solved magnitude' };
  }

  function lorentz(a) {
    let q = a.q;
    let m = a.m;
    let label = '';
    if (a.particle === 'proton' || a.particle === 'p' || a.particle === 'p+') {
      if (q === undefined) q = E_CHARGE;
      if (m === undefined) m = MP;
      label = 'Proton • ';
    } else if (a.particle === 'electron' || a.particle === 'e' || a.particle === 'e-') {
      if (q === undefined) q = -E_CHARGE;
      if (m === undefined) m = ME;
      label = 'Electron • ';
    } else if (a.particle !== undefined) {
      throw new Error(`Unknown particle "${a.particle}" (use proton or electron)`);
    }

    const { v, b: B } = a;
    const theta = a.theta !== undefined ? a.theta : 90;
    if (q === undefined || v === undefined || B === undefined) {
      throw new Error('Usage: lorentz(q=..., v=..., B=..., [theta=90, m=..., particle=proton|electron])');
    }
    const sinT = Math.sin((theta * Math.PI) / 180);
    const absQ = Math.abs(q);
    const F = absQ * v * B * Math.abs(sinT);

    if (m !== undefined && m > 0 && B !== 0 && absQ > 0) {
      const r = (m * v * Math.abs(sinT)) / (absQ * Math.abs(B));
      const T = (2 * Math.PI * m) / (absQ * Math.abs(B));
      const f = 1 / T;
      return {
        value: { F, r, T, f },
        display: `F = ${fmtSI(F, 'N')} • r = ${fmtSI(r, 'm')}`,
        sub: `${label}T = ${fmtSI(T, 's')} • f = ${fmtSI(f, 'Hz')} (θ=${theta}°)`,
      };
    }

    return {
      value: F,
      display: `F = ${fmtSI(F, 'N')}`,
      sub: `${label}|q|vB sin(${theta}°)`,
    };
  }

  function wireforce(a) {
    const { b: B, i: I, l: L } = a;
    const theta = a.theta !== undefined ? a.theta : 90;
    if (B === undefined || I === undefined || L === undefined) {
      throw new Error('Usage: wireforce(B=..., I=..., L=..., [theta=90])');
    }
    const F = B * I * L * Math.sin((theta * Math.PI) / 180);
    return { value: F, display: `F = ${fmtSI(F, 'N')}`, sub: `BIL sin(${theta}°)` };
  }

  function bwire(a) {
    const { i: I, d } = a;
    if (I === undefined || d === undefined) throw new Error('Usage: bwire(I=..., d=...)');
    if (d <= 0) throw new Error('Distance d must be > 0');
    const B = (MU0 * I) / (2 * Math.PI * d);
    return { value: B, display: `B = ${fmtSI(B, 'T')}`, sub: 'Long straight wire: μ0·I / (2πd)' };
  }

  function bloop(a) {
    const { i: I, r } = a;
    const N = a.n !== undefined ? a.n : 1;
    if (I === undefined || r === undefined) throw new Error('Usage: bloop(I=..., r=..., [N=1])');
    if (r <= 0) throw new Error('Radius r must be > 0');
    const B = (MU0 * N * I) / (2 * r);
    return { value: B, display: `B = ${fmtSI(B, 'T')}`, sub: `Circular loop center: μ0·N·I / (2r), N=${N}` };
  }

  function bsolenoid(a) {
    const { i: I, n, l: L } = a;
    // Support both bsolenoid(I=..., n=...) (lowercase n = turns/m) and bsolenoid(I=..., N=..., L=...)
    if (I === undefined) throw new Error('Usage: bsolenoid(I=..., N=..., L=...) or bsolenoid(I=..., n=...)');
    if (L !== undefined) {
      if (L <= 0 || n === undefined) throw new Error('Provide positive L and N');
      const turnDensity = n / L;
      const B = MU0 * turnDensity * I;
      return { value: B, display: `B = ${fmtSI(B, 'T')}`, sub: `Solenoid: n = N/L = ${fmt(turnDensity)} m⁻¹` };
    }
    if (n === undefined) throw new Error('Provide either n (turns/m) or both N and L');
    const B = MU0 * n * I;
    return { value: B, display: `B = ${fmtSI(B, 'T')}`, sub: `Solenoid: μ0·n·I (n=${fmt(n)} m⁻¹)` };
  }

  function mflux(a) {
    const { b: B, a: area } = a;
    const theta = a.theta !== undefined ? a.theta : 0;
    const N = a.n !== undefined ? a.n : 1;
    if (B === undefined || area === undefined) {
      throw new Error('Usage: mflux(B=..., A=..., [theta=0, N=1]) — θ relative to normal');
    }
    const flux = N * B * area * Math.cos((theta * Math.PI) / 180);
    return {
      value: flux,
      display: `Φ = ${fmtSI(flux, 'Wb')}`,
      sub: `θ = ${theta}° relative to normal • N = ${N}`,
    };
  }

  function faraday(a) {
    const N = a.n !== undefined ? a.n : 1;
    const { dphi, dt } = a;
    if (dphi === undefined || dt === undefined) throw new Error('Usage: faraday(N=1, dPhi=..., dt=...)');
    if (dt === 0) throw new Error('dt cannot be 0');
    const emf = Math.abs(N * (dphi / dt));
    return { value: emf, display: `|ε| = ${fmtSI(emf, 'V')}`, sub: `N·|ΔΦ/Δt| (N=${N})` };
  }

  function transformer(a) {
    const has = (k) => a[k] !== undefined;
    let { vp: Vp, vs: Vs, np: Np, ns: Ns, ip: Ip, is: Is } = a;

    // Derive turns ratio k = Ns / Np from whichever pair is known
    let k = null;
    if (has('np') && has('ns')) {
      if (Np <= 0 || Ns <= 0) throw new Error('Turns Np, Ns must be > 0');
      k = Ns / Np;
    } else if (has('vp') && has('vs')) {
      if (Vp <= 0 || Vs <= 0) throw new Error('Voltages Vp, Vs must be > 0');
      k = Vs / Vp;
    } else if (has('ip') && has('is')) {
      if (Ip <= 0 || Is <= 0) throw new Error('Currents Ip, Is must be > 0');
      k = Ip / Is;
    }
    if (k === null) {
      throw new Error('Provide a ratio pair (Np & Ns, or Vp & Vs, or Ip & Is) plus one more value');
    }

    if (has('vp') && !has('vs')) Vs = Vp * k;
    else if (has('vs') && !has('vp')) Vp = Vs / k;

    if (has('ip') && !has('is')) Is = Ip / k;
    else if (has('is') && !has('ip')) Ip = Is * k;

    if (has('np') && !has('ns')) Ns = Np * k;
    else if (has('ns') && !has('np')) Np = Ns / k;

    const main = [];
    if (Vp !== undefined && Vs !== undefined) main.push(`Vp=${fmtSI(Vp, 'V')}, Vs=${fmtSI(Vs, 'V')}`);
    else if (Ns !== undefined && Np !== undefined) main.push(`Ns/Np=${fmt(k, 4)}`);
    const subParts = [`Ratio Ns/Np = ${fmt(k, 4)}`];
    if (Ip !== undefined && Is !== undefined) subParts.push(`Ip=${fmtSI(Ip, 'A')}, Is=${fmtSI(Is, 'A')}`);
    if (Vp !== undefined && Ip !== undefined) subParts.push(`P=${fmtSI(Vp * Ip, 'W')}`);
    if (Np !== undefined && Ns !== undefined) subParts.push(`Np=${fmt(Np)}, Ns=${fmt(Ns)}`);

    return {
      value: { Vp, Vs, Np, Ns, Ip, Is, ratio: k },
      display: main.join(' • ') || `Ratio = ${fmt(k, 4)}`,
      sub: subParts.join(' • '),
    };
  }

  const EM_FUNCTIONS = new Set([
    'rser', 'rpar', 'cser', 'cpar', 'ohm', 'vdiv', 'kirchhoff', 'kvl',
    'rc', 'rlc', 'coulomb', 'lorentz', 'wireforce', 'bwire', 'bloop',
    'bsolenoid', 'mflux', 'faraday', 'transformer',
  ]);

  function dispatch(fnLower, rawArgs, evalNum, evalVal) {
    if (fnLower === 'rser') return rser(flattenNums(rawArgs, evalVal));
    if (fnLower === 'rpar') return rpar(flattenNums(rawArgs, evalVal));
    if (fnLower === 'cser') return cser(flattenNums(rawArgs, evalVal));
    if (fnLower === 'cpar') return cpar(flattenNums(rawArgs, evalVal));
    if (fnLower === 'kirchhoff' || fnLower === 'kvl') return kirchhoff(rawArgs, evalVal);

    const named = parseNamed(rawArgs, evalNum);
    if (fnLower === 'ohm') return ohm(named);
    if (fnLower === 'vdiv') return vdiv(named);
    if (fnLower === 'rc') return rc(named);
    if (fnLower === 'rlc') return rlc(named);
    if (fnLower === 'coulomb') return coulomb(named);
    if (fnLower === 'lorentz') return lorentz(named);
    if (fnLower === 'wireforce') return wireforce(named);
    if (fnLower === 'bwire') return bwire(named);
    if (fnLower === 'bloop') return bloop(named);
    if (fnLower === 'bsolenoid') return bsolenoid(named);
    if (fnLower === 'mflux') return mflux(named);
    if (fnLower === 'faraday') return faraday(named);
    if (fnLower === 'transformer') return transformer(named);
    throw new Error(`Unknown E&M command "${fnLower}"`);
  }

  return {
    MU0,
    EPS0,
    KE,
    E_CHARGE,
    ME,
    MP,
    EM_FUNCTIONS,
    rser,
    rpar,
    cser,
    cpar,
    ohm,
    vdiv,
    kirchhoff,
    rc,
    rlc,
    coulomb,
    lorentz,
    wireforce,
    bwire,
    bloop,
    bsolenoid,
    mflux,
    faraday,
    transformer,
    dispatch,
  };
});
