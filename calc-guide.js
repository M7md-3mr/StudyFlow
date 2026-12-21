(() => {
  'use strict';

  const api = window.popoutAPI;
  const navEl = document.getElementById('guide-nav');
  const contentEl = document.getElementById('guide-content');
  const searchEl = document.getElementById('guide-search');
  const statusEl = document.getElementById('guide-status');

  const SECTIONS = [
    {
      id: 'basics', title: '1. Basics & Pro Tips',
      items: [
        { sig: '2x, 3(x-1), xy', rule: 'Implicit multiplication works everywhere in algebra and equations.', ex: '2(3+4) + 5!', out: '134' },
        { sig: 'a := expr', rule: 'Assigns a persistent session variable you can reuse in later formulas.', ex: 'k := 9.81', out: 'k = 9.81' },
        { sig: 'Ans', rule: 'Recalls the last evaluated scalar result automatically.', ex: 'Ans * 2', out: '19.62' },
        { sig: 'DEG/RAD • STD/SCI/ENG • DEC/FRAC', rule: 'Toggle modes in the Calculator header bar anytime.', ex: 'sin(30)', out: '0.5 (DEG)' },
        { sig: '; and => / ?', rule: 'Separate multiple equations with ";" and evaluate a target expression with "=>" or "?".', ex: 'x+y=5; x-y=1 => x*y', out: '6' },
      ],
    },
    {
      id: 'equations', title: '2. Free-Form Equations & Systems',
      items: [
        { sig: 'LHS = RHS', rule: 'No standard form needed! Automatically filters poles & extraneous roots.', ex: '1/x + x = 5', out: 'x = 0.2087, 4.7913' },
        { sig: 'Rational Hole Guard', rule: 'Rejects roots where denominators equal 0.', ex: '(x^2 - 1)/(x - 1) = 3', out: 'x = 2 (rejects 1)' },
        { sig: 'Radical Extraneous Check', rule: 'Plugs every candidate back into LHS - RHS.', ex: 'sqrt(x + 3) = x - 1', out: 'x = 3.5616' },
        { sig: '2- & 3-Var Linear Systems', rule: 'Exact RREF with arbitrary variable names.', ex: 'x+y+z=6; 2x-y=z-1; z=3x-2', out: 'x=5/3, y=4/3, z=3' },
        { sig: 'Nonlinear Systems', rule: 'Multi-start damped Newton-Raphson finds all real pairs.', ex: 'x + y = 5; x*y = 6', out: '(2, 3) ; (3, 2)' },
        { sig: 'Target Invariant (=>)', rule: 'Detects when a target expression is constant across infinite solutions!', ex: '2x + 3y = 10 => 4x + 6y', out: '20 (invariant)' },
      ],
    },
    {
      id: 'comb', title: '3. Combinatorics & Discrete',
      items: [
        { sig: 'nCr / C / 5C2', rule: 'Inline C & P operators work with numbers, variables, and parentheses.', ex: '3Cx = 3', out: 'x = 1, 2' },
        { sig: 'yC3 = 20', rule: 'Exact BigInt integer domain search (0 ≤ r ≤ n).', ex: 'yC3 = 20', out: 'y = 6' },
        { sig: '2-Var Discrete System', rule: 'Exact search with < 150ms safety cap.', ex: 'xCy = 10; xPy = 60 => x + y', out: 'x + y = 8' },
        { sig: 'Parenthesized P & C', rule: 'Supports (x+y)P2 and (x-y)C2 seamlessly.', ex: '(x+y)P2 = 90; (x-y)C2 = 6 => x*y', out: 'x*y = 21' },
        { sig: 'Factorial Equation', rule: 'Solves discrete factorial ratios directly.', ex: 'n! / (n-2)! = 30', out: 'n = 6' },
        { sig: 'pascal(n) / binomial(a,b,n)', rule: 'Pascal row & full binomial expansion (ax + by)^n.', ex: 'binomial(2, -1, 3)', out: '8x^3 - 12x^2y + ...' },
      ],
    },
    {
      id: 'nt', title: '4. Number Theory (BigInt)',
      items: [
        { sig: 'isPrime(n) / factor(n)', rule: 'Deterministic 64-bit Miller-Rabin + Pollard Rho factorization.', ex: 'factor(360)', out: '2^3 × 3^2 × 5' },
        { sig: 'divisors(n) / tau(n) / sigma(n)', rule: 'All divisors, divisor count τ(n), divisor sum σ(n).', ex: 'divisors(28)', out: '[1,2,4,7,14,28]' },
        { sig: 'phi(n) / mu(n) / omega(n)', rule: 'Euler Totient φ(n), Möbius μ(n), distinct primes ω(n).', ex: 'phi(36)', out: '12' },
        { sig: 'classify(n) / fib(n)', rule: 'Perfect/abundant/deficient check & fast doubling Fibonacci.', ex: 'classify(28)', out: 'Perfect' },
        { sig: 'gcd / lcm / egcd / diophantine', rule: 'Variadic gcd/lcm, Extended GCD & linear Diophantine ax+by=c.', ex: 'diophantine(6, 9, 15)', out: 'x=-15+3t, y=15-2t' },
        { sig: 'modPow / modInv / modSolve / crt', rule: 'Modular arithmetic & Chinese Remainder Theorem.', ex: 'crt([2,3,2], [3,5,7])', out: 'x ≡ 23 (mod 105)' },
        { sig: 'toBin / toHex / toBase / fromBase', rule: 'Base-N conversions & bitwise bitAnd, bitOr, bitXor, shl, shr.', ex: 'toHex(255)', out: '0xFF' },
      ],
    },
    {
      id: 'graph', title: '5. Graphing & Visual Modes',
      items: [
        { sig: 'y = f(x)  or  f(x)', rule: 'Auto-breaks vertical asymptotes & jump discontinuities.', ex: '1/(x - 2)', out: 'Asymptote dashed', graph: true },
        { sig: 'Implicit Conic', rule: 'Marching Squares renders ellipses, circles, hyperbolas.', ex: 'x^2/9 + y^2/4 = 1', out: 'Ellipse', graph: true },
        { sig: 'Inequality / LP Region', rule: 'Shades feasible half-planes clearly.', ex: 'y <= 2x + 3', out: 'Shaded half-plane', graph: true },
        { sig: 'param(x(t), y(t), t0, t1)', rule: 'Parametric curve plotting.', ex: 'param(3*cos(t), 2*sin(t), 0, 2*pi)', out: 'Parametric ellipse', graph: true },
        { sig: 'polar(r(t), t0, t1)', rule: 'Polar rose & spiral graphs.', ex: 'polar(3*cos(4*t), 0, 2*pi)', out: '8-petal rose', graph: true },
        { sig: 'slopefield(expr_xy)', rule: 'ODE direction field — click canvas to trace Euler curve!', ex: 'slopefield(x - y)', out: 'Slope field', graph: true },
      ],
    },
    {
      id: 'trig', title: '6. Trigonometry & Triangles',
      items: [
        { sig: 'sin, cos, tan, csc, sec, cot', rule: 'Plus inverses (asin…) & hyperbolic (sinh…). Respects DEG/RAD.', ex: 'csc(30)', out: '2' },
        { sig: 'coterminal(angleDeg)', rule: 'Principal angle in [0°, 360°) and quadrant.', ex: 'coterminal(-45)', out: '315° (Q IV)' },
        { sig: 'triangle(mode, p1, p2, p3)', rule: 'Solves SSS, SAS, ASA, AAS, SSA via Sine/Cosine Laws.', ex: 'triangle("SSS", 3, 4, 5)', out: 'A=36.9°, Area=6' },
      ],
    },
    {
      id: 'poly', title: '7. Polynomials & Quadratics',
      items: [
        { sig: 'polyDiv(P, D)', rule: 'Polynomial long division returning quotient & remainder.', ex: 'polyDiv([1,-3,2], [1,-1])', out: 'Q=[1,-2], R=[0]' },
        { sig: 'polyRoots([coeffs])', rule: 'All real AND complex roots (exact deg 1–2, Durand-Kerner deg ≥ 3).', ex: 'polyRoots([1, 0, 1])', out: 'i, -i' },
        { sig: 'parabola(a, b, c)', rule: 'Vertex, focus, directrix, discriminant Δ & vertex form.', ex: 'parabola(1, -4, 3)', out: 'Vertex (2, -1)' },
      ],
    },
    {
      id: 'mat', title: '8. Matrices & Linear Prog.',
      items: [
        { sig: '[[a,b],[c,d]] +/*/- [[...]]', rule: 'Direct N×N matrix addition, subtraction, multiplication.', ex: '[[1,2],[3,4]] * [[2,0],[1,2]]', out: '[[4,4],[10,8]]' },
        { sig: 'det(A) / inv(A) / trans(A)', rule: 'Determinant, matrix inverse, transpose, rank, trace.', ex: 'det([[3,8],[4,6]])', out: '-14' },
        { sig: 'rref(A) / cramer(A, b)', rule: 'Reduced row echelon form & Cramer system solver.', ex: 'rref([[1,2,5],[3,4,11]])', out: '[[1,0,1],[0,1,2]]' },
        { sig: 'linprog([cx,cy], constraints)', rule: '2-var LP optimal max/min across all feasible vertices.', ex: 'linprog([3,5], [[1,0,"<=",4],[0,2,"<=",12],[3,2,"<=",18],[1,0,">=",0],[0,1,">=",0]])', out: 'Max=36 @ (2,6)' },
      ],
    },
    {
      id: 'calc', title: '9. Calculus & ODEs',
      items: [
        { sig: 'lim(f(x), a)', rule: 'Two-sided limit, jump/infinite detection, supports inf/-inf.', ex: 'lim(sin(x)/x, 0)', out: '1 (in RAD)' },
        { sig: 'diff / diff2 / diffN', rule: '4th-order central derivatives & higher order up to n=6.', ex: 'diff(x^3 + 2x, 2)', out: '14' },
        { sig: 'tangent(f(x), x0)', rule: 'Exact tangent line equation and normal slope.', ex: 'tangent(x^2, 3)', out: 'y = 6x - 9' },
        { sig: 'int(f(x), a, b)', rule: 'Adaptive Simpson with fast singularity guard (1/x errors cleanly).', ex: 'int(x^2, 0, 3)', out: '9' },
        { sig: 'riemann / areaBetween / volX', rule: 'Riemann sums, area between curves, revolution volume.', ex: 'areaBetween(x, x^2, 0, 1)', out: '0.166667' },
        { sig: 'extrema / motion / euler', rule: 'Critical points, total distance, Euler ODE solver.', ex: 'euler(x + y, 0, 1, 0.1, 10)', out: 'y(1) ≈ 3.1875' },
      ],
    },
    {
      id: 'complex', title: '10. Complex & Sequences',
      items: [
        { sig: 'demoivre(z, n) / croots(z, n)', rule: 'De Moivre powers & n-th roots of unity (also graphable!).', ex: 'croots(1, 3)', out: '1, -0.5±0.866i', graph: true },
        { sig: 'sum / prod', rule: 'Sigma & product loops over integer index k.', ex: 'sum(k^2, k, 1, 10)', out: '385' },
        { sig: 'arithSeq / geomSeq', rule: 'nth term, partial sum Sn, and infinite geometric sum S∞.', ex: 'geomSeq(2, 0.5, 5)', out: 'a5=0.125, S∞=4' },
      ],
    },
    {
      id: 'stats', title: '11. Statistics & Probability',
      items: [
        { sig: 'mean / median / mode / stdev', rule: '1-var stats + quartiles(list) & summary(list).', ex: 'quartiles([2,4,6,8,10,12])', out: 'Q1=4, Q2=7, Q3=10' },
        { sig: 'pearson / spearman / linreg', rule: 'Correlation r, r², rank ρ, and least-squares regression line.', ex: 'linreg([1,2,3,4], [2,4,5,8])', out: 'y = 1.9x + 0' },
        { sig: 'normcdf / invnorm / binomcdf', rule: 'Normal (Acklam inverse) & Binomial probability distributions.', ex: 'invnorm(0.95, 0, 1)', out: '1.644854' },
        { sig: 'expected(vals, probs)', rule: 'Discrete random variable E(X), Var(X), σ.', ex: 'expected([1,2,3], [0.2,0.5,0.3])', out: 'E(X)=2.1' },
      ],
    },
    {
      id: 'vec', title: '12. 3D Vectors, Mechanics & Units',
      items: [
        { sig: 'mag / unit / dot / cross / proj', rule: 'Full 3D vector algebra + vangle, dircos, distPointPlane.', ex: 'cross([1,0,0], [0,1,0])', out: '[0, 0, 1]' },
        { sig: 'suvat(u, v, a, s, t)', rule: 'Use "?" for unknowns — solves any 3-knowns combination!', ex: 'suvat(0, ?, 9.81, ?, 3)', out: 'v=29.43, s=44.145' },
        { sig: 'projectile(v0, deg, y0, g)', rule: 'Range, Hmax, flight time, peak time, velocity components.', ex: 'projectile(20, 45)', out: 'Range=40.77 m' },
        { sig: 'resultant / lami / incline / circular', rule: 'Force equilibrium, inclined plane friction, centripetal motion.', ex: 'resultant([[3,0], [4,90]])', out: 'R=5 ∠ 53.13°' },
        { sig: 'Inline Unit Conversion', rule: 'Use "<val> <from> to <to>" (case-sensitive SI prefixes).', ex: '12 eV to J', out: '1.9226e-18 J' },
        { sig: 'Temperature & Pressure', rule: 'Covers °C/°F/K, atm/kPa/bar/mmHg, data, freq↔λ.', ex: '25 C to K', out: '298.15 K' },
      ],
    },
    {
      id: 'chem', title: '13. Chemistry',
      items: [
        { sig: 'molar(formula)', rule: 'Exact molar mass (g/mol), atom breakdown & mass % from 118 elements. Supports nested ()/[] & hydrates (. or ·).', ex: 'molar(CuSO4.5H2O)', out: '249.677 g/mol' },
        { sig: 'molar(Co) vs molar(CO)', rule: 'Strictly case-sensitive element symbols (Cobalt vs Carbon Monoxide).', ex: 'molar(Al2(SO4)3)', out: '342.132 g/mol' },
        { sig: 'balance(equation)', rule: 'Exact BigInt rational nullspace balancer. Accepts ->, =>, or = and ionic charges.', ex: 'balance(KMnO4 + HCl -> KCl + MnCl2 + H2O + Cl2)', out: '2KMnO4 + 16HCl → 2KCl + 2MnCl2 + 8H2O + 5Cl2' },
        { sig: 'moles(mass_g, formula) / mass(n_mol, formula)', rule: 'Converts mass ↔ moles ↔ particle count (N_A = 6.022e23).', ex: 'moles(18.015, H2O)', out: '1 mol' },
        { sig: 'molarity(M=..., n=..., V=...) / dilute(...)', rule: 'Solves omitted variable in M=n/V or M1·V1=M2·V2 (supports mL, L, mmol).', ex: 'molarity(n=0.5, V=250mL)', out: 'M = 2 mol/L' },
        { sig: 'gas(P=..., V=..., n=..., T=...)', rule: 'Ideal gas law PV=nRT with inline units (kPa, Pa, bar, mmHg, atm, mL, m3, C, F, K).', ex: 'gas(P=101.325kPa, V=22.414L, T=0C)', out: 'n = 1 mol' },
        { sig: 'ph(H=...) / ph(OH=...) / ph(c=..., Ka|Kb=...)', rule: 'Strong acid/base & exact quadratic weak acid/base pH, pOH, [H+], [OH-].', ex: 'ph(c=0.1, Ka=1.8e-5)', out: 'pH = 2.875' },
      ],
    },
    {
      id: 'em', title: '14. Electricity & Magnetism',
      items: [
        { sig: 'rser / rpar / cser / cpar', rule: 'Equivalent series/parallel resistance (Ω) and capacitance (F).', ex: 'rpar(10, 20)', out: 'Req = 6.6667 Ω' },
        { sig: 'ohm(V=..., I=..., R=..., P=...)', rule: 'Provide any 2 variables to solve the remaining 2 (V=IR, P=VI).', ex: 'ohm(V=12, R=4)', out: 'I = 3 A, P = 36 W' },
        { sig: 'vdiv(Vin=..., R1=..., R2=...)', rule: 'Voltage divider across R2 plus branch current.', ex: 'vdiv(Vin=12, R1=1000, R2=2000)', out: 'Vout = 8 V • I = 4 mA' },
        { sig: 'kirchhoff(eq1, eq2) / kvl([[...]])', rule: 'Linear DC loop/nodal RREF solver returning currents & branch differences.', ex: 'kvl([[10,-4,12],[-4,12,0]])', out: 'I1 = 1.3846 A • I2 = 0.4615 A' },
        { sig: 'rc(R=..., C=..., [V0=..., t=...])', rule: 'Time constant τ=RC plus charging Vc(t), discharging Vd(t), I(t).', ex: 'rc(R=1000, C=1e-6, V0=5, t=0.001)', out: 'τ = 1 ms • Vc = 3.1606 V' },
        { sig: 'rlc(R=..., L=..., C=..., f=..., [V=...])', rule: 'XL, XC, impedance Z, phase φ°, resonance f0, power factor & Irms/P.', ex: 'rlc(R=100, L=0.1, C=10e-6, f=159.155, V=10)', out: 'Z = 100 Ω • φ = 0°' },
        { sig: 'coulomb(q1=..., q2=..., r=..., F=...)', rule: 'Solves missing variable in F = ke·|q1·q2|/r² with force nature.', ex: 'coulomb(q1=1e-6, q2=-2e-6, r=0.1)', out: 'F = 1.7975 N (Attractive)' },
        { sig: 'lorentz(q=..., v=..., B=..., [theta, m, particle])', rule: 'Magnetic force + cyclotron r, T, f. Presets: particle=proton or electron.', ex: 'lorentz(particle=proton, v=2e6, B=0.5)', out: 'F = 160.22 fN • r = 41.76 mm' },
        { sig: 'wireforce / bwire / bloop / bsolenoid', rule: 'F=BIL sinθ and B-fields for straight wire, circular loop & solenoid.', ex: 'bwire(I=5, d=0.1)', out: 'B = 10 μT' },
        { sig: 'mflux / faraday / transformer', rule: 'Φ=NBA cosθ (θ to normal), |ε|=N|ΔΦ/Δt| & ideal transformer ratios.', ex: 'transformer(Vp=240, Np=1200, Ns=100, Ip=0.5)', out: 'Vs = 20 V • Is = 6 A' },
      ],
    },
  ];

  let activeSecId = SECTIONS[0].id;

  function applyPrefs(prefs) {
    if (!prefs) return;
    if (prefs.theme) document.documentElement.setAttribute('data-theme', prefs.theme);
    if (typeof prefs.perfMode === 'boolean') document.body.classList.toggle('perf-mode', prefs.perfMode);
  }

  function renderNav() {
    navEl.innerHTML = '';
    SECTIONS.forEach((sec) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `nav-btn${sec.id === activeSecId && !searchEl.value.trim() ? ' active' : ''}`;
      btn.textContent = sec.title;
      btn.addEventListener('click', () => {
        activeSecId = sec.id;
        searchEl.value = '';
        renderNav();
        renderContent();
      });
      navEl.appendChild(btn);
    });
  }

  function renderContent() {
    const q = searchEl.value.trim().toLowerCase();
    contentEl.innerHTML = '';
    const list = q
      ? SECTIONS.map((s) => ({
          ...s,
          items: s.items.filter((it) => `${s.title} ${it.sig} ${it.rule} ${it.ex} ${it.out}`.toLowerCase().includes(q)),
        })).filter((s) => s.items.length > 0)
      : SECTIONS.filter((s) => s.id === activeSecId);

    if (list.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'card';
      empty.textContent = 'No matching syntax entries found.';
      contentEl.appendChild(empty);
      return;
    }

    list.forEach((sec) => {
      const t = document.createElement('div');
      t.className = 'sec-title';
      t.textContent = sec.title;
      contentEl.appendChild(t);

      sec.items.forEach((it) => {
        const card = document.createElement('div');
        card.className = 'card';
        const top = document.createElement('div'); top.className = 'card-top';
        const sig = document.createElement('span'); sig.className = 'card-sig'; sig.textContent = it.sig;
        const btns = document.createElement('div'); btns.className = 'card-btns';

        const copyBtn = document.createElement('button');
        copyBtn.type = 'button'; copyBtn.className = 'btn'; copyBtn.textContent = 'Copy';
        copyBtn.addEventListener('click', async () => {
          await api.copyText(it.ex);
          statusEl.textContent = `Copied: ${it.ex}`;
        });

        const tryBtn = document.createElement('button');
        tryBtn.type = 'button'; tryBtn.className = 'btn try';
        tryBtn.textContent = it.graph ? 'Graph →' : 'Try →';
        tryBtn.addEventListener('click', () => {
          api.sendCalcExample(it.ex, it.graph ? { mode: 'graph' } : undefined);
          statusEl.textContent = `Sent to Calculator: ${it.ex}`;
        });

        btns.append(copyBtn, tryBtn);
        top.append(sig, btns);

        const rule = document.createElement('div'); rule.className = 'card-rule'; rule.textContent = it.rule;
        const ex = document.createElement('div'); ex.className = 'card-ex';
        const exIn = document.createElement('span'); exIn.className = 'ex-in'; exIn.textContent = it.ex;
        const exOut = document.createElement('span'); exOut.className = 'ex-out'; exOut.textContent = `→ ${it.out}`;
        ex.append(exIn, exOut);

        card.append(top, rule, ex);
        contentEl.appendChild(card);
      });
    });
  }

  searchEl.addEventListener('input', () => { renderNav(); renderContent(); });
  document.getElementById('guide-close').addEventListener('click', () => api.closeSelf());
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape') api.closeSelf(); });
  api.onThemeSync((th) => document.documentElement.setAttribute('data-theme', th || 'obsidian'));
  api.onPrefsSync((p) => applyPrefs(p));

  (async () => {
    if (api.getPopoutState) applyPrefs(await api.getPopoutState());
    renderNav();
    renderContent();
  })();
})();
