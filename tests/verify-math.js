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

console.log('=== StudyFlow v1.0.0 Automated STEM Verification Suite ===\n');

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

console.log(`\nResult: ${passed} passed, ${failed} failed.`);
if (failed > 0) process.exit(1);
