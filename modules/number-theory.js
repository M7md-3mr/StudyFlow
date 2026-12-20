(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) module.exports = factory();
  else root.StudyFlowNT = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function toBI(v) {
    if (typeof v === 'bigint') return v;
    if (typeof v === 'number') {
      if (!Number.isFinite(v) || Math.floor(v) !== v) throw new Error(`Expected integer, got ${v}`);
      return BigInt(v);
    }
    const s = String(v).trim();
    if (/^[-+]?0x[0-9a-f]+$/i.test(s)) return BigInt(s);
    if (/^[-+]?0b[01]+$/i.test(s)) return BigInt(s);
    if (/^[-+]?0o[0-7]+$/i.test(s)) return BigInt(s);
    if (/^[-+]?\d+$/.test(s)) return BigInt(s);
    throw new Error(`Expected integer, got "${s}"`);
  }

  function absBI(n) { return n < 0n ? -n : n; }

  function mod(a, m) {
    const ba = toBI(a);
    const bm = toBI(m);
    if (bm === 0n) throw new Error('Modulo by zero');
    const am = absBI(bm);
    return ((ba % am) + am) % am;
  }

  function modPow(base, exp, modulus) {
    let b = mod(base, modulus);
    let e = toBI(exp);
    const m = absBI(toBI(modulus));
    if (m === 0n) throw new Error('Modulo by zero');
    if (e < 0n) {
      b = modInv(b, m);
      e = -e;
    }
    if (m === 1n) return 0n;
    let res = 1n;
    while (e > 0n) {
      if (e & 1n) res = (res * b) % m;
      b = (b * b) % m;
      e >>= 1n;
    }
    return res;
  }

  function gcd2(a, b) {
    let x = absBI(toBI(a));
    let y = absBI(toBI(b));
    while (y !== 0n) {
      const t = x % y;
      x = y;
      y = t;
    }
    return x;
  }

  function gcd(...args) {
    const flat = args.flat();
    if (flat.length === 0) throw new Error('gcd requires at least 1 integer');
    return flat.reduce((acc, v) => gcd2(acc, v), 0n);
  }

  function lcm2(a, b) {
    const x = absBI(toBI(a));
    const y = absBI(toBI(b));
    if (x === 0n || y === 0n) return 0n;
    return (x / gcd2(x, y)) * y;
  }

  function lcm(...args) {
    const flat = args.flat();
    if (flat.length === 0) throw new Error('lcm requires at least 1 integer');
    return flat.reduce((acc, v) => lcm2(acc, v), 1n);
  }

  function egcd(a, b) {
    let oldR = toBI(a), r = toBI(b);
    let oldS = 1n, s = 0n;
    let oldT = 0n, t = 1n;
    while (r !== 0n) {
      const q = oldR / r;
      [oldR, r] = [r, oldR - q * r];
      [oldS, s] = [s, oldS - q * s];
      [oldT, t] = [t, oldT - q * t];
    }
    if (oldR < 0n) return { g: -oldR, x: -oldS, y: -oldT };
    return { g: oldR, x: oldS, y: oldT };
  }

  function modInv(a, m) {
    const bm = absBI(toBI(m));
    if (bm <= 0n) throw new Error('Modulus must be positive');
    const { g, x } = egcd(mod(a, bm), bm);
    if (g !== 1n) throw new Error(`No modular inverse for ${a} mod ${m} (gcd = ${g})`);
    return mod(x, bm);
  }

  function modSolve(a, b, m) {
    const bm = absBI(toBI(m));
    if (bm <= 0n) throw new Error('Modulus must be positive');
    const ba = mod(a, bm);
    const bb = mod(b, bm);
    const { g, x } = egcd(ba, bm);
    if (bb % g !== 0n) return [];
    const m1 = bm / g;
    const x0 = mod(x * (bb / g), m1);
    const sols = [];
    const cap = g > 200n ? 200n : g;
    for (let k = 0n; k < cap; k++) sols.push(x0 + k * m1);
    return sols;
  }

  function crt(remainders, moduli) {
    if (!Array.isArray(remainders) || !Array.isArray(moduli) || remainders.length !== moduli.length || remainders.length === 0) {
      throw new Error('crt requires matching non-empty arrays [a1,...], [m1,...]');
    }
    let r = mod(remainders[0], moduli[0]);
    let m = absBI(toBI(moduli[0]));
    for (let i = 1; i < remainders.length; i++) {
      const r2 = mod(remainders[i], moduli[i]);
      const m2 = absBI(toBI(moduli[i]));
      const { g, x } = egcd(m, m2);
      if ((r2 - r) % g !== 0n) {
        return { compatible: false, error: `Incompatible congruences at index ${i}` };
      }
      const lcmM = (m / g) * m2;
      const k = mod(((r2 - r) / g) * x, m2 / g);
      r = mod(r + m * k, lcmM);
      m = lcmM;
    }
    return { compatible: true, x: r, modulus: m };
  }

  function diophantine(a, b, c) {
    const ba = toBI(a), bb = toBI(b), bc = toBI(c);
    if (ba === 0n && bb === 0n) {
      return bc === 0n
        ? { solvable: true, text: 'All integer pairs (x, y) ∈ ℤ²' }
        : { solvable: false, text: 'No integer solution (0 = non-zero)' };
    }
    const { g, x, y } = egcd(ba, bb);
    if (bc % g !== 0n) {
      return { solvable: false, g, text: `No integer solution (gcd(${ba},${bb}) = ${g} ∤ ${bc})` };
    }
    const mult = bc / g;
    const x0 = x * mult;
    const y0 = y * mult;
    const stepX = bb / g;
    const stepY = -ba / g;
    const sX = stepX >= 0n ? `+ ${stepX}t` : `- ${-stepX}t`;
    const sY = stepY >= 0n ? `+ ${stepY}t` : `- ${-stepY}t`;
    return {
      solvable: true, g, x0, y0, stepX, stepY,
      text: `x = ${x0} ${sX}, y = ${y0} ${sY} (t ∈ ℤ)`,
    };
  }

  // Deterministic 64-bit Miller-Rabin
  const MR_BASES = [2n, 3n, 5n, 7n, 11n, 13n, 17n, 19n, 23n, 29n, 31n, 37n];
  function isPrime(nRaw) {
    const n = toBI(nRaw);
    if (n < 2n) return false;
    for (const p of MR_BASES) {
      if (n === p) return true;
      if (n % p === 0n) return false;
    }
    let d = n - 1n;
    let s = 0;
    while ((d & 1n) === 0n) { d >>= 1n; s++; }
    for (const a of MR_BASES) {
      if (a >= n) break;
      let x = modPow(a, d, n);
      if (x === 1n || x === n - 1n) continue;
      let comp = true;
      for (let r = 1; r < s; r++) {
        x = (x * x) % n;
        if (x === n - 1n) { comp = false; break; }
      }
      if (comp) return false;
    }
    return true;
  }

  function pollardRho(n) {
    if ((n & 1n) === 0n) return 2n;
    for (let c = 1n; c < 100n; c++) {
      let x = 2n, y = 2n, d = 1n;
      let iter = 0;
      const f = (v) => (v * v + c) % n;
      while (d === 1n && iter < 100000) {
        x = f(x);
        y = f(f(y));
        d = gcd2(absBI(x - y), n);
        iter++;
      }
      if (d !== 1n && d !== n) return d;
    }
    return n;
  }

  function factorMap(nRaw) {
    let n = absBI(toBI(nRaw));
    if (n <= 1n) return new Map();
    const map = new Map();
    const add = (p, e = 1) => map.set(p, (map.get(p) || 0) + e);
    for (const p of [2n, 3n, 5n, 7n, 11n, 13n, 17n, 19n, 23n, 29n, 31n]) {
      while (n % p === 0n) { add(p, 1); n /= p; }
    }
    let d = 37n;
    while (d * d <= n && d <= 20000n) {
      while (n % d === 0n) { add(d, 1); n /= d; }
      d += 2n;
    }
    const stack = n > 1n ? [n] : [];
    while (stack.length > 0) {
      const cur = stack.pop();
      if (cur <= 1n) continue;
      if (isPrime(cur)) { add(cur, 1); continue; }
      const split = pollardRho(cur);
      if (split === cur) { add(cur, 1); continue; }
      stack.push(split, cur / split);
    }
    const sorted = [...map.entries()].sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
    return new Map(sorted);
  }

  function formatFactor(nRaw) {
    const n = toBI(nRaw);
    if (n === 0n) return '0';
    if (n === 1n) return '1';
    if (n === -1n) return '-1';
    const fm = factorMap(n);
    const parts = [];
    for (const [p, e] of fm.entries()) {
      parts.push(e === 1 ? `${p}` : `${p}^${e}`);
    }
    return (n < 0n ? '-' : '') + parts.join(' × ');
  }

  function divisors(nRaw) {
    const n = absBI(toBI(nRaw));
    if (n === 0n) throw new Error('divisors(0) is undefined');
    const fm = factorMap(n);
    let divs = [1n];
    for (const [p, e] of fm.entries()) {
      const next = [];
      let pPow = 1n;
      for (let i = 0; i <= e; i++) {
        for (const d of divs) next.push(d * pPow);
        pPow *= p;
        if (next.length > 20000) throw new Error('Too many divisors to enumerate');
      }
      divs = next;
    }
    return divs.sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  }

  function tau(nRaw) {
    const n = absBI(toBI(nRaw));
    if (n === 0n) throw new Error('tau(0) is undefined');
    if (n === 1n) return 1n;
    let count = 1n;
    for (const e of factorMap(n).values()) count *= BigInt(e + 1);
    return count;
  }

  function sigma(nRaw) {
    const n = absBI(toBI(nRaw));
    if (n === 0n) throw new Error('sigma(0) is undefined');
    if (n === 1n) return 1n;
    let sum = 1n;
    for (const [p, e] of factorMap(n).entries()) {
      sum *= (p ** BigInt(e + 1) - 1n) / (p - 1n);
    }
    return sum;
  }

  function classify(nRaw) {
    const n = absBI(toBI(nRaw));
    if (n === 0n) return 'Undefined';
    const aliquot = sigma(n) - n;
    if (aliquot === n) return `Perfect (aliquot sum = ${aliquot})`;
    if (aliquot > n) return `Abundant (aliquot sum = ${aliquot})`;
    return `Deficient (aliquot sum = ${aliquot})`;
  }

  function phi(nRaw) {
    const n = absBI(toBI(nRaw));
    if (n === 0n) return 0n;
    if (n === 1n) return 1n;
    let res = n;
    for (const p of factorMap(n).keys()) res -= res / p;
    return res;
  }

  function mu(nRaw) {
    const n = absBI(toBI(nRaw));
    if (n === 0n) return 0;
    if (n === 1n) return 1;
    const fm = factorMap(n);
    for (const e of fm.values()) if (e > 1) return 0;
    return fm.size % 2 === 0 ? 1 : -1;
  }

  function omega(nRaw) {
    const n = absBI(toBI(nRaw));
    if (n <= 1n) return 0;
    return factorMap(n).size;
  }

  function nextPrime(nRaw) {
    let n = toBI(nRaw) + 1n;
    if (n <= 2n) return 2n;
    if ((n & 1n) === 0n) n++;
    while (!isPrime(n)) n += 2n;
    return n;
  }

  function prevPrime(nRaw) {
    let n = toBI(nRaw) - 1n;
    if (n < 2n) throw new Error('No prime less than 2');
    if (n === 2n) return 2n;
    if ((n & 1n) === 0n) n--;
    while (n >= 2n && !isPrime(n)) n -= 2n;
    return n;
  }

  function primes(limitRaw) {
    const limit = Number(toBI(limitRaw));
    if (limit > 100000) throw new Error('primes(n) capped at 100,000');
    if (limit < 2) return [];
    const sieve = new Uint8Array(limit + 1);
    const out = [];
    for (let i = 2; i <= limit; i++) {
      if (!sieve[i]) {
        out.push(i);
        if (i * i <= limit) {
          for (let j = i * i; j <= limit; j += i) sieve[j] = 1;
        }
      }
    }
    return out;
  }

  function primePi(nRaw) {
    const n = Number(toBI(nRaw));
    if (n > 100000) throw new Error('primePi(n) capped at 100,000');
    return primes(n).length;
  }

  // Fast doubling BigInt Fibonacci
  function fib(nRaw) {
    const n = Number(toBI(nRaw));
    if (n < 0 || n > 5000) throw new Error('fib(n) supports 0 ≤ n ≤ 5000');
    function fd(k) {
      if (k === 0) return [0n, 1n];
      const [a, b] = fd(k >> 1);
      const c = a * (2n * b - a);
      const d = a * a + b * b;
      if (k & 1) return [d, c + d];
      return [c, d];
    }
    return fd(n)[0];
  }

  function digitSum(nRaw) {
    const s = absBI(toBI(nRaw)).toString();
    let sum = 0;
    for (const ch of s) sum += ch.charCodeAt(0) - 48;
    return sum;
  }

  function jacobi(aRaw, nRaw) {
    let a = toBI(aRaw);
    let n = toBI(nRaw);
    if (n <= 0n || (n & 1n) === 0n) throw new Error('jacobi requires odd positive integer n');
    a = mod(a, n);
    let t = 1;
    while (a !== 0n) {
      while ((a & 1n) === 0n) {
        a >>= 1n;
        const r = n & 7n;
        if (r === 3n || r === 5n) t = -t;
      }
      [a, n] = [n, a];
      if ((a & 3n) === 3n && (n & 3n) === 3n) t = -t;
      a %= n;
    }
    return n === 1n ? t : 0;
  }

  function legendre(aRaw, pRaw) {
    const p = toBI(pRaw);
    if (p <= 2n || !isPrime(p)) throw new Error('legendre requires odd prime p');
    return jacobi(aRaw, p);
  }

  function toBase(nRaw, baseRaw) {
    const base = Number(baseRaw);
    if (!Number.isInteger(base) || base < 2 || base > 36) throw new Error('Base must be 2–36');
    return toBI(nRaw).toString(base).toUpperCase();
  }

  function fromBase(str, baseRaw) {
    const base = Number(baseRaw);
    if (!Number.isInteger(base) || base < 2 || base > 36) throw new Error('Base must be 2–36');
    const s = String(str).trim().replace(/^["']|["']$/g, '').toUpperCase();
    const neg = s.startsWith('-');
    const body = neg ? s.slice(1) : s.replace(/^\+/, '');
    const digits = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    let acc = 0n;
    const bb = BigInt(base);
    for (const ch of body) {
      const idx = digits.indexOf(ch);
      if (idx < 0 || idx >= base) throw new Error(`Invalid digit "${ch}" for base ${base}`);
      acc = acc * bb + BigInt(idx);
    }
    return neg ? -acc : acc;
  }

  function factorialBI(nRaw) {
    const n = Number(toBI(nRaw));
    if (!Number.isInteger(n) || n < 0) throw new Error('Factorial requires non-negative integer');
    if (n > 2000) throw new Error('Factorial too large (max 2000)');
    let res = 1n;
    for (let i = 2n; i <= BigInt(n); i++) res *= i;
    return res;
  }

  function nPrBI(nRaw, rRaw) {
    const n = Number(toBI(nRaw)), r = Number(toBI(rRaw));
    if (!Number.isInteger(n) || !Number.isInteger(r) || n < 0 || r < 0 || r > n) {
      throw new Error(`Invalid nPr domain (${n}, ${r})`);
    }
    if (n > 5000) throw new Error('nPr operand too large (max 5000)');
    let res = 1n;
    for (let i = 0; i < r; i++) res *= BigInt(n - i);
    return res;
  }

  function nCrBI(nRaw, rRaw) {
    const n = Number(toBI(nRaw)), rRawNum = Number(toBI(rRaw));
    if (!Number.isInteger(n) || !Number.isInteger(rRawNum) || n < 0 || rRawNum < 0 || rRawNum > n) {
      throw new Error(`Invalid nCr domain (${n}, ${rRawNum})`);
    }
    if (n > 5000) throw new Error('nCr operand too large (max 5000)');
    const r = Math.min(rRawNum, n - rRawNum);
    let res = 1n;
    for (let i = 1; i <= r; i++) {
      res = (res * BigInt(n - r + i)) / BigInt(i);
    }
    return res;
  }

  return {
    toBI, mod, modPow, modInv, modSolve,
    gcd, lcm, egcd, crt, diophantine,
    isPrime, factorMap, formatFactor, divisors,
    tau, divCount: tau, sigma, divSum: sigma,
    classify, phi, mu, omega,
    nextPrime, prevPrime, primes, primePi, fib, digitSum,
    legendre, jacobi,
    toBin: (n) => `0b${toBase(n, 2)}`,
    toHex: (n) => `0x${toBase(n, 16)}`,
    toOct: (n) => `0o${toBase(n, 8)}`,
    toBase, fromBase,
    bitAnd: (a, b) => toBI(a) & toBI(b),
    bitOr: (a, b) => toBI(a) | toBI(b),
    bitXor: (a, b) => toBI(a) ^ toBI(b),
    bitNot: (a) => ~toBI(a),
    shl: (a, b) => {
      const s = toBI(b);
      if (s < 0n || s > 256n) throw new Error('Shift count must be 0–256');
      return toBI(a) << s;
    },
    shr: (a, b) => {
      const s = toBI(b);
      if (s < 0n || s > 256n) throw new Error('Shift count must be 0–256');
      return toBI(a) >> s;
    },
    factorialBI, nPrBI, nCrBI,
  };
});
