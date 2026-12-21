'use strict';

const assert = require('assert');
const Calc = require('../modules/calculator.js');

let passed = 0;
let failed = 0;

function check(name, expr, validator, opts = { angleMode: 'RAD' }) {
  const t0 = Date.now();
  const res = Calc.evaluate(expr, opts);
  const dt = Date.now() - t0;
  try {
    assert(dt < 150, `Too slow (${dt}ms >= 150ms)`);
    validator(res, dt);
    passed++;
    console.log(`  PASS [${dt}ms] ${name}`);
  } catch (err) {
    failed++;
    console.error(`  FAIL [${dt}ms] ${name} -> got:`, res, '| reason:', err.message);
  }
}

console.log('=== StudyFlow v1.1.0 Automated STEM Verification Suite ===\n');

// 1. Free-form 1-variable equations (with extraneous root & pole filtering)
check('1/x + x = 5', '1/x + x = 5', (r) => {
  assert(r.ok && r.solutions.length === 2);
  assert(Math.abs(r.solutions[0].x - (5 - Math.sqrt(21)) / 2) < 1e-4);
  assert(Math.abs(r.solutions[1].x - (5 + Math.sqrt(21)) / 2) < 1e-4);
});
check('(x^2-1)/(x-1) = 3 rejects x=1', '(x^2-1)/(x-1) = 3', (r) => {
  assert(r.ok && r.solutions.length === 1 && Math.abs(r.solutions[0].x - 2) < 1e-6);
});
check('sqrt(x+3) = x-1 rejects extraneous', 'sqrt(x+3) = x-1', (r) => {
  assert(r.ok && r.solutions.length === 1 && Math.abs(r.solutions[0].x - (3 + Math.sqrt(17)) / 2) < 1e-4);
});
check('1/x = 0 has no real solution', '1/x = 0', (r) => {
  assert(r.ok && r.solutions.length === 0 && /no real solution/i.test(r.display));
});
check('|2x - 3| = x + 4', '|2x - 3| = x + 4', (r) => {
  assert(r.ok && r.solutions.length === 2);
  assert(Math.abs(r.solutions[0].x + 1 / 3) < 1e-4);
  assert(Math.abs(r.solutions[1].x - 7) < 1e-4);
});
check('2^x + x = 10', '2^x + x = 10', (r) => {
  assert(r.ok && r.solutions.length === 1 && Math.abs(r.solutions[0].x - 2.839966) < 1e-3);
});
check('ln(x) + x = 3', 'ln(x) + x = 3', (r) => {
  assert(r.ok && r.solutions.length === 1 && Math.abs(r.solutions[0].x - 2.20794) < 1e-3);
});
check('sin(x) = x/2', 'sin(x) = x/2', (r) => {
  assert(r.ok && r.solutions.length === 3);
});

// 2. Linear & Nonlinear Systems
check('2x + 3y = 7; y = 4x - 1', '2x + 3y = 7; y = 4x - 1', (r) => {
  assert(r.ok && r.solutions.length === 1);
  assert(Math.abs(r.solutions[0].x - 5 / 7) < 1e-5);
  assert(Math.abs(r.solutions[0].y - 13 / 7) < 1e-5);
});
check('3-var linear system', 'x + y + z = 6; 2x - y = z - 1; z = 3x - 2', (r) => {
  assert(r.ok && r.solutions.length === 1);
  assert(Math.abs(r.solutions[0].x - 5 / 3) < 1e-5);
  assert(Math.abs(r.solutions[0].y - 4 / 3) < 1e-5);
  assert(Math.abs(r.solutions[0].z - 3) < 1e-5);
});
check('Nonlinear x+y=5; x*y=6', 'x + y = 5; x*y = 6', (r) => {
  assert(r.ok && r.solutions.length === 2);
});

// 3. Combinatorics & Discrete Systems
check('3Cx = 3', '3Cx = 3', (r) => {
  assert(r.ok && r.solutions.map((s) => s.x).join(',') === '1,2');
});
check('yC3 = 20', 'yC3 = 20', (r) => {
  assert(r.ok && r.solutions.length === 1 && r.solutions[0].y === 6);
});
check('12Cx = 12C(x+4)', '12Cx = 12C(x+4)', (r) => {
  assert(r.ok && r.solutions.length === 1 && r.solutions[0].x === 4);
});
check('(n+1)C3 = 2 * nC2', '(n+1)C3 = 2 * nC2', (r) => {
  assert(r.ok && r.solutions.length === 1 && r.solutions[0].n === 5);
});
check('nP2 = 56', 'nP2 = 56', (r) => {
  assert(r.ok && r.solutions.length === 1 && r.solutions[0].n === 8);
});
check('n! / (n-2)! = 30', 'n! / (n-2)! = 30', (r) => {
  assert(r.ok && r.solutions.length === 1 && r.solutions[0].n === 6);
});
check('xCy = 10; xPy = 60', 'xCy = 10; xPy = 60', (r) => {
  assert(r.ok && r.solutions.length === 1 && r.solutions[0].x === 5 && r.solutions[0].y === 3);
});
check('xC2 + yC3 = 16; x + y = 9', 'xC2 + yC3 = 16; x + y = 9', (r) => {
  assert(r.ok && r.solutions.length >= 1);
});

// 4. Target Expression Evaluation (`=>`) & Invariant Detection
check('xCy = 10; xPy = 60 => x + y = 8', 'xCy = 10; xPy = 60 => x + y', (r) => {
  assert(r.ok && r.value === 8);
});
check('(x+y)P2 = 90; (x-y)C2 = 6 => x*y = 21', '(x+y)P2 = 90; (x-y)C2 = 6 => x*y', (r) => {
  assert(r.ok && r.value === 21);
});
check('1/x + x = 5 => x^2 + 1/x^2 = 23', '1/x + x = 5 => x^2 + 1/x^2', (r) => {
  assert(r.ok && Math.abs(r.value - 23) < 1e-4);
});
check('x + y = 5; x*y = 6 => x^2 + y^2 = 13', 'x + y = 5; x*y = 6 => x^2 + y^2', (r) => {
  assert(r.ok && Math.abs(r.value - 13) < 1e-4);
});
check('2x + 3y = 10 => 4x + 6y = 20 (invariant)', '2x + 3y = 10 => 4x + 6y', (r) => {
  assert(r.ok && r.kind === 'invariant' && Math.abs(r.value - 20) < 1e-5);
});

// 5. Number Theory
check('factor(360)', 'factor(360)', (r) => { assert(r.ok && r.display === '2^3 × 3^2 × 5'); });
check('isPrime(104729)', 'isPrime(104729)', (r) => { assert(r.ok && r.value === true); });
check('egcd(240, 46)', 'egcd(240, 46)', (r) => { assert(r.ok && r.value.g === 2n); });
check('diophantine(6, 9, 15)', 'diophantine(6, 9, 15)', (r) => { assert(r.ok && r.value.solvable === true); });
check('modPow(7, 1000, 13)', 'modPow(7, 1000, 13)', (r) => { assert(r.ok && r.display === '9'); });
check('modInv(3, 11)', 'modInv(3, 11)', (r) => { assert(r.ok && r.display === '4'); });
check('crt([2,3,2],[3,5,7])', 'crt([2,3,2],[3,5,7])', (r) => { assert(r.ok && r.value.x === 23n && r.value.modulus === 105n); });
check('phi(36)', 'phi(36)', (r) => { assert(r.ok && r.display === '12'); });

// 6. Matrices, LP, Stats, Calculus, Complex, ODE
check('rref', 'rref([[1,2,5],[3,4,11]])', (r) => { assert(r.ok && r.display.includes('[1, 0, 1]')); });
check('det', 'det([[3,8],[4,6]])', (r) => { assert(r.ok && r.value === -14); });
check('linprog', 'linprog([3,5], [[1,0,"<=",4],[0,2,"<=",12],[3,2,"<=",18],[1,0,">=",0],[0,1,">=",0]])', (r) => {
  assert(r.ok && r.value.max.val === 36);
});
check('linreg', 'linreg([1,2,3,4], [2,4,5,8])', (r) => { assert(r.ok && Math.abs(r.value.m - 1.9) < 1e-4); });
check('pearson', 'pearson([1,2,3,4], [2,4,6,8])', (r) => { assert(r.ok && Math.abs(r.value - 1) < 1e-5); });
check('spearman', 'spearman([1,2,3,4], [4,3,2,1])', (r) => { assert(r.ok && Math.abs(r.value + 1) < 1e-5); });
check('invnorm(0.95, 0, 1)', 'invnorm(0.95, 0, 1)', (r) => { assert(r.ok && Math.abs(r.value - 1.644854) < 1e-4); });
check('lim(sin(x)/x, 0)', 'lim(sin(x)/x, 0)', (r) => { assert(r.ok && Math.abs(r.value - 1) < 1e-4); });
check('croots(1, 3)', 'croots(1, 3)', (r) => { assert(r.ok && r.value.length === 3); });
check('euler(x+y, 0, 1, 0.1, 10)', 'euler(x + y, 0, 1, 0.1, 10)', (r) => { assert(r.ok && Math.abs(r.value - 3.187485) < 1e-3); });

// 7. Mechanics, Units, Variable Assignment & Ans
check('suvat(0, ?, 9.81, ?, 3)', 'suvat(0, ?, 9.81, ?, 3)', (r) => { assert(r.ok && r.display.includes('29.43')); });
check('projectile(20, 45)', 'projectile(20, 45)', (r) => { assert(r.ok && r.display.includes('40.77')); });
check('25 C to K', '25 C to K', (r) => { assert(r.ok && Math.abs(r.value - 298.15) < 1e-5); });
check('12 eV to J', '12 eV to J', (r) => { assert(r.ok && Math.abs(r.value - 1.92261196e-18) < 1e-24); });
check('m := 2; c := 3; m*c^2', 'm := 2; c := 3; m*c^2', (r) => { assert(r.ok && r.value === 18); });
check('Ans recall', 'Ans * 2', (r) => { assert(r.ok && r.value === 10); }, { ans: 5, angleMode: 'RAD' });

// 8. Pathological inputs MUST error cleanly & fast (< 150ms)
check('int(1/x, -1, 1) errors fast', 'int(1/x, -1, 1)', (r) => { assert(!r.ok && /singularity|diverg/i.test(r.error)); });
check('1/0 errors cleanly', '1/0', (r) => { assert(!r.ok); });
check('20000! errors cleanly', '20000!', (r) => { assert(!r.ok); });

// 9. Grapher f(x) / g(x) compilation verification
const Grapher = require('../modules/grapher.js');
try {
  const t0 = Date.now();
  const c1 = Grapher.compileExpression('f(x) = 3x', 'RAD');
  assert(c1 && c1.mode === 'explicit' && Math.abs(c1.evalAt(4) - 12) < 1e-9);
  const c2 = Grapher.compileExpression('g(x) = x^2 - 1', 'RAD');
  assert(c2 && c2.mode === 'explicit' && Math.abs(c2.evalAt(3) - 8) < 1e-9);
  const c3 = Grapher.compileExpression('h(x) = sin(x)', 'RAD');
  assert(c3 && c3.mode === 'explicit' && Math.abs(c3.evalAt(Math.PI / 2) - 1) < 1e-9);
  const c4 = Grapher.compileExpression('3x = f(x)', 'RAD');
  assert(c4 && c4.mode === 'explicit' && Math.abs(c4.evalAt(5) - 15) < 1e-9);
  passed++;
  console.log(`  PASS [${Date.now() - t0}ms] Grapher f(x)/g(x)/h(x) & reversed notation`);
} catch (err) {
  failed++;
  console.error('  FAIL Grapher f(x) test:', err.message);
}

// 10. Chemistry Module (Offline exact 118-element masses + BigInt rational balancer)
console.log('\n--- Chemistry Module ---');
check('molar(H2SO4)', 'molar(H2SO4)', (r) => { assert(r.ok && r.kind === 'chem' && Math.abs(r.value - 98.072) < 0.05); });
check('molar(CuSO4.5H2O) hydrate', 'molar(CuSO4.5H2O)', (r) => { assert(r.ok && Math.abs(r.value - 249.68) < 0.1); });
check('molar(Al2(SO4)3) nested parens', 'molar(Al2(SO4)3)', (r) => { assert(r.ok && Math.abs(r.value - 342.13) < 0.1); });
check('molar([Cu(NH3)4]SO4) brackets', 'molar([Cu(NH3)4]SO4)', (r) => { assert(r.ok && Math.abs(r.value - 227.72) < 0.15); });
check('molar(Co) vs molar(CO) case-sensitive', 'molar(Co)', (r) => {
  const co = Calc.evaluate('molar(CO)');
  assert(r.ok && co.ok && Math.abs(r.value - 58.933) < 0.05 && Math.abs(co.value - 28.01) < 0.05);
});
check('balance(Fe + O2 -> Fe2O3)', 'balance(Fe + O2 -> Fe2O3)', (r) => {
  assert(r.ok && r.display === '4Fe + 3O2 → 2Fe2O3');
});
check('balance(KMnO4 + HCl -> ...)', 'balance(KMnO4 + HCl -> KCl + MnCl2 + H2O + Cl2)', (r) => {
  assert(r.ok && r.display === '2KMnO4 + 16HCl → 2KCl + 2MnCl2 + 8H2O + 5Cl2');
});
check('balance(=> arrow)', 'balance(H2 + O2 => H2O)', (r) => {
  assert(r.ok && r.display === '2H2 + O2 → 2H2O');
});
check('balance(= arrow)', 'balance(N2 + H2 = NH3)', (r) => {
  assert(r.ok && r.display === 'N2 + 3H2 → 2NH3');
});
check('balance(ionic NH4+ + OH- -> NH3 + H2O)', 'balance(NH4+ + OH- -> NH3 + H2O)', (r) => {
  assert(r.ok && r.display === 'NH4+ + OH- → NH3 + H2O');
});
check('moles(18.015, H2O)', 'moles(18.015, H2O)', (r) => { assert(r.ok && Math.abs(r.value - 1) < 1e-3); });
check('mass(2, NaCl)', 'mass(2, NaCl)', (r) => { assert(r.ok && Math.abs(r.value - 116.88) < 0.1); });
check('molarity(n=0.5, V=250mL)', 'molarity(n=0.5, V=250mL)', (r) => { assert(r.ok && Math.abs(r.value - 2) < 1e-6); });
check('dilute(M1=2, V1=100mL, M2=0.5)', 'dilute(M1=2, V1=100mL, M2=0.5)', (r) => { assert(r.ok && Math.abs(r.value - 400) < 1e-4); });
check('gas(P=101.325kPa, V=22.414L, T=0C)', 'gas(P=101.325kPa, V=22.414L, T=0C)', (r) => { assert(r.ok && Math.abs(r.value - 1) < 1e-3); });
check('gas(P=1, n=1, T=25C)', 'gas(P=1, n=1, T=25C)', (r) => { assert(r.ok && Math.abs(r.value - 24.465) < 0.05); });
check('ph(0.01) strong acid', 'ph(0.01)', (r) => { assert(r.ok && Math.abs(r.value - 2) < 1e-4); });
check('ph(OH=0.001) strong base', 'ph(OH=0.001)', (r) => { assert(r.ok && Math.abs(r.value - 11) < 1e-4); });
check('ph(c=0.1, Ka=1.8e-5) weak acid quadratic', 'ph(c=0.1, Ka=1.8e-5)', (r) => { assert(r.ok && Math.abs(r.value - 2.875) < 0.01); });
check('ph(c=0.1, Kb=1.8e-5) weak base quadratic', 'ph(c=0.1, Kb=1.8e-5)', (r) => { assert(r.ok && Math.abs(r.value - 11.125) < 0.01); });
check('molar(Xx2) invalid symbol errors', 'molar(Xx2)', (r) => { assert(!r.ok && /unknown element/i.test(r.error)); });
check('molar(Ca(OH2) mismatched bracket errors', 'molar(Ca(OH2)', (r) => { assert(!r.ok && /bracket/i.test(r.error)); });
check('balance(H2 -> O2) unbalanceable errors', 'balance(H2 -> O2)', (r) => { assert(!r.ok && /cannot balance/i.test(r.error)); });

// 11. Electricity & Magnetism Module
console.log('\n--- Electricity & Magnetism Module ---');
check('rser(10, 20, 30)', 'rser(10, 20, 30)', (r) => { assert(r.ok && r.kind === 'em' && Math.abs(r.value - 60) < 1e-9); });
check('rpar(10, 20)', 'rpar(10, 20)', (r) => { assert(r.ok && Math.abs(r.value - (20 / 3)) < 1e-6); });
check('cser(10, 20)', 'cser(10, 20)', (r) => { assert(r.ok && Math.abs(r.value - (20 / 3)) < 1e-6); });
check('cpar(10, 20)', 'cpar(10, 20)', (r) => { assert(r.ok && Math.abs(r.value - 30) < 1e-9); });
check('ohm(V=12, R=4)', 'ohm(V=12, R=4)', (r) => { assert(r.ok && Math.abs(r.value.I - 3) < 1e-9 && Math.abs(r.value.P - 36) < 1e-9); });
check('vdiv(Vin=12, R1=1000, R2=2000)', 'vdiv(Vin=12, R1=1000, R2=2000)', (r) => { assert(r.ok && Math.abs(r.value - 8) < 1e-9); });
check('kvl([[10,-4,12],[-4,12,0]])', 'kvl([[10, -4, 12], [-4, 12, 0]])', (r) => {
  assert(r.ok && Math.abs(r.value[0] - 1.384615) < 1e-4 && Math.abs(r.value[1] - 0.461538) < 1e-4);
});
check('kirchhoff(10*I1 - 4*I2 = 12, -4*I1 + 12*I2 = 0)', 'kirchhoff(10*I1 - 4*I2 = 12, -4*I1 + 12*I2 = 0)', (r) => {
  assert(r.ok && Math.abs(r.value[0] - 1.384615) < 1e-4 && Math.abs(r.value[1] - 0.461538) < 1e-4);
});
check('rc(R=1000, C=1e-6, V0=5, t=0.001)', 'rc(R=1000, C=1e-6, V0=5, t=0.001)', (r) => {
  assert(r.ok && Math.abs(r.value.tau - 0.001) < 1e-9 && Math.abs(r.value.vc - 5 * (1 - Math.exp(-1))) < 1e-5);
});
check('rlc resonance', 'rlc(R=100, L=0.1, C=10e-6, f=159.155, V=10)', (r) => {
  assert(r.ok && Math.abs(r.value.Z - 100) < 0.05 && Math.abs(r.value.phiDeg) < 0.05);
});
check('coulomb(q1=1e-6, q2=-2e-6, r=0.1)', 'coulomb(q1=1e-6, q2=-2e-6, r=0.1)', (r) => {
  assert(r.ok && Math.abs(r.value - 1.79751) < 1e-3 && /Attractive/.test(r.sub));
});
check('lorentz(particle=proton, v=2e6, B=0.5)', 'lorentz(particle=proton, v=2e6, B=0.5)', (r) => {
  assert(r.ok && Math.abs(r.value.F - 1.602176634e-13) < 1e-18 && Math.abs(r.value.r - 0.04176) < 1e-4);
});
check('lorentz(particle=electron, v=1e7, B=0.01)', 'lorentz(particle=electron, v=1e7, B=0.01)', (r) => {
  assert(r.ok && Math.abs(r.value.r - 0.0056856) < 1e-5);
});
check('wireforce(B=0.5, I=2, L=0.4, theta=30)', 'wireforce(B=0.5, I=2, L=0.4, theta=30)', (r) => {
  assert(r.ok && Math.abs(r.value - 0.2) < 1e-9);
});
check('bwire(I=5, d=0.1)', 'bwire(I=5, d=0.1)', (r) => { assert(r.ok && Math.abs(r.value - 1e-5) < 1e-11); });
check('bloop(I=2, r=0.05, N=10)', 'bloop(I=2, r=0.05, N=10)', (r) => { assert(r.ok && Math.abs(r.value - (4 * Math.PI * 1e-7 * 20) / 0.1) < 1e-10); });
check('bsolenoid(I=3, N=500, L=0.25)', 'bsolenoid(I=3, N=500, L=0.25)', (r) => { assert(r.ok && Math.abs(r.value - (4 * Math.PI * 1e-7 * 2000 * 3)) < 1e-9); });
check('mflux(B=0.4, A=0.2, theta=60, N=5)', 'mflux(B=0.4, A=0.2, theta=60, N=5)', (r) => {
  assert(r.ok && Math.abs(r.value - 0.2) < 1e-9 && /normal/i.test(r.sub));
});
check('faraday(N=100, dPhi=0.02, dt=0.1)', 'faraday(N=100, dPhi=0.02, dt=0.1)', (r) => { assert(r.ok && Math.abs(r.value - 20) < 1e-9); });
check('transformer(Vp=240, Np=1200, Ns=100, Ip=0.5)', 'transformer(Vp=240, Np=1200, Ns=100, Ip=0.5)', (r) => {
  assert(r.ok && Math.abs(r.value.Vs - 20) < 1e-9 && Math.abs(r.value.Is - 6) < 1e-9);
});

// 12. Lexer Non-Interference alongside Chemistry & E&M
console.log('\n--- Lexer Non-Interference ---');
check('non-interference: 3Cx=3', '3Cx = 3', (r) => { assert(r.ok && r.solutions.length === 2); });
check('non-interference: yC3=20', 'yC3 = 20', (r) => { assert(r.ok && r.solutions[0].y === 6); });
check('non-interference: cos(0)', 'cos(0)', (r) => { assert(r.ok && Math.abs(r.value - 1) < 1e-9); });
check('non-interference: m := 2; c := 3; m*c^2', 'm := 2; c := 3; m*c^2', (r) => { assert(r.ok && r.value === 18); });

// 13. Offline Markdown + KaTeX Rendering & Zero-XSS Safety
console.log('\n--- Markdown + KaTeX Security & Rendering ---');
const katex = require('../vendor/katex/katex.min.js');
const MD = require('../modules/markdown.js');
function checkMd(name, fn) {
  const t0 = Date.now();
  try {
    fn();
    passed++;
    console.log(`  PASS [${Date.now() - t0}ms] ${name}`);
  } catch (err) {
    failed++;
    console.error(`  FAIL [${Date.now() - t0}ms] ${name} ->`, err.message);
  }
}
checkMd('inline math $F=qvB$ renders .katex', () => {
  const html = MD.renderMarkdownToHtml('Force is $F=qvB$ here.', { katex });
  assert(html.includes('class="katex"'));
});
checkMd('single-line display math $$...$$ renders .katex-display', () => {
  const html = MD.renderMarkdownToHtml('$$\\int_0^1 x^2\\,dx = \\frac{1}{3}$$', { katex });
  assert(html.includes('md-math-block') && html.includes('katex-display'));
});
checkMd('multi-line display math $$...$$ renders .katex-display', () => {
  const html = MD.renderMarkdownToHtml('$$\nE = mc^2\n$$', { katex });
  assert(html.includes('md-math-block') && html.includes('katex-display'));
});
checkMd('currency "$5 to $10" stays plain text (NO .katex)', () => {
  const html = MD.renderMarkdownToHtml('Budget is $5 to $10 total.', { katex });
  assert(!html.includes('katex') && html.includes('$5 to $10'));
});
checkMd('fenced code block protects $not_math$', () => {
  const html = MD.renderMarkdownToHtml('```\n$not_math$\n$$also_not$$\n```', { katex });
  assert(!html.includes('katex') && html.includes('$not_math$') && html.includes('$$also_not$$'));
});
checkMd('inline code protects `$not_math$`', () => {
  const html = MD.renderMarkdownToHtml('Run `$not_math$` now.', { katex });
  assert(!html.includes('katex') && html.includes('<code class="md-code">$not_math$</code>'));
});
checkMd('XSS payloads escaped and KaTeX trust:false blocks javascript: links', () => {
  const html = MD.renderMarkdownToHtml('<script>alert(1)</script> <img src=x onerror=alert(1)> $\\href{javascript:alert(1)}{x}$', { katex });
  assert(!/<script\b/i.test(html) && !/<img\b/i.test(html) && !/<a\b/i.test(html));
  assert(!/href\s*=\s*["']?javascript:/i.test(html));
  assert(html.includes('&lt;script&gt;') && html.includes('&lt;img src=x onerror=alert(1)&gt;'));
});
checkMd('interactive checklist + inline LaTeX preserves data-line-idx', () => {
  const html = MD.renderMarkdownToHtml('# Notes\n- [ ] Verify $E=mc^2$\n- [x] Done', { katex });
  assert(html.includes('data-line-idx="1"') && html.includes('data-line-idx="2"') && html.includes('katex'));
});

console.log(`\nResult: ${passed} passed, ${failed} failed.`);
if (failed > 0) process.exit(1);
