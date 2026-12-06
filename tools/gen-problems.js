// Vygeneruje pevnou banku příkladů na sčítání a odčítání: node tools/gen-problems.js
// Výsledek je v problems.js. Po vygenerování spusť kontrolu: node tools/check-problems.js
//
// Druhy příkladů (a jejich jediný „učebnicový“ rozklad):
//   ten   – přes desítku, druhé číslo jednociferné:   47 + 8  = 47 + 3 + 5   (47 → 50 → 55)
//   pv    – dvojciferné číslo, přes desítku v jednotkách: 47 + 38 = 47 + 30 + 8 (77 + 8 = 85)
//   jump  – přes stovku skokem na kulatou stovku:      315 − 90 = 315 − 15 − 75 (315 → 300 → 225)
//   plain – bez přechodu, rozklad nepotřebuje:         427 − 21, 340 + 50, 245 + 132
// Trojciferné + trojciferné s přechodem v bance záměrně není (patří k písemnému sčítání).
const fs = require('fs');
const path = require('path');

// pevné semínko: každé spuštění dá stejnou banku
let seed = 20261206;
const rand = () => {
  seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const sample = (arr, n) => {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a.slice(0, n);
};
const res = (a, op, b) => (op === '+' ? a + b : a - b);

const out = { ten: [], pv: [], jump: [], plain: [] };
const seen = new Set();
const add = (kind, a, op, b, steps = []) => {
  const k = `${a}${op}${b}`;
  if (seen.has(k)) return;
  seen.add(k);
  out[kind].push([a, op, b, kind, ...steps]);
};

/* ---------- přes desítku ---------- */
function tenSteps(a, op, b) {
  const u = a % 10;
  const p1 = op === '+' ? 10 - u : u;
  return [p1, b - p1];
}
const tenAll = [];
for (let a = 2; a <= 499; a++) {
  const u = a % 10;
  if (!u) continue;
  for (let b = 2; b <= 9; b++) {
    if (u + b > 10 && a + b <= 500 && (a >= 10 || a + b <= 20)) tenAll.push([a, '+', b]);
    if (a >= 11 && u < b) tenAll.push([a, '-', b]);
  }
}
// do 100 všechny, nad 100 výběr
tenAll.filter(([a, op, b]) => Math.max(a, res(a, op, b)) <= 100).forEach(p => add('ten', ...p, tenSteps(...p)));
sample(tenAll.filter(([a, op, b]) => Math.max(a, res(a, op, b)) > 100), 260).forEach(p => add('ten', ...p, tenSteps(...p)));

/* ---------- dvojciferné číslo, přes desítku v jednotkách, bez přechodu stovky ---------- */
const pv2 = [], pv3 = [];
for (let a = 11; a <= 489; a++) {
  if (a % 10 === 0) continue;
  for (let b = 11; b <= 99; b++) {
    if (b % 10 === 0) continue;
    const plus = a % 10 + b % 10 > 10 && a % 100 + b < 100;
    const minus = a % 10 < b % 10 && a % 100 >= b;
    const bucket = a < 100 ? pv2 : pv3;
    if (plus) bucket.push([a, '+', b]);
    if (minus) bucket.push([a, '-', b]);
  }
}
const pvSteps = (a, op, b) => [b - b % 10, b % 10];
const half = (arr, n) => [...sample(arr.filter(p => p[1] === '+'), n / 2), ...sample(arr.filter(p => p[1] === '-'), n / 2)];
half(pv2, 260).forEach(p => add('pv', ...p, pvSteps(...p)));
half(pv3, 160).forEach(p => add('pv', ...p, pvSteps(...p)));

/* ---------- přes stovku: skok na kulatou stovku a zbytek ---------- */
const jumps = [];
for (let a = 11; a <= 499; a++) {
  const r = a % 100;
  if (!r) continue;
  for (let b = 11; b <= 99; b++) {
    const up = 100 - r;
    if (up < b && a + b <= 500) jumps.push([a, '+', b, up, b - up]);
    if (a > 100 && r < b) jumps.push([a, '-', b, r, b - r]);
  }
}
// rovnoměrně přes stovky (75 + 38, 175 + 38, …) a obě operace
for (const op of ['+', '-']) {
  for (let h = 0; h <= 4; h++) {
    const pool = jumps.filter(p => p[1] === op && Math.floor((op === '+' ? p[0] : p[0] - 1) / 100) === h);
    sample(pool, 42).forEach(([a, o, b, ...st]) => add('jump', a, o, b, st));
  }
}

/* ---------- bez přechodu ---------- */
const plain = { one: [], two: [], round: [], three: [] };
for (let a = 10; a <= 498; a++) {
  for (const b of [2, 3, 4, 5, 6, 7, 8, 9, ...Array.from({ length: 489 }, (_, i) => i + 11)]) {
    for (const op of ['+', '-']) {
      const r = res(a, op, b);
      if (r < 0 || r > 500 || (op === '-' && r < 1)) continue;
      const noCarry = op === '+'
        ? a % 10 + b % 10 < 10 && a % 100 + b % 100 < 100
        : a % 10 >= b % 10 && a % 100 >= b % 100;
      if (!noCarry) continue;
      if (op === '+' && a % 10 + b % 10 === 10) continue;
      const kind = b < 10 ? 'one' : b % 10 === 0 ? 'round' : b < 100 ? 'two' : 'three';
      plain[kind].push([a, op, b]);
    }
  }
}
// 427 − 21, 56 + 3, 340 + 50, 470 − 200, 245 + 132 – zvlášť do 100 a nad 100, bez nesmyslů typu 385 − 383
const small = ([a, op, b]) => Math.max(a, res(a, op, b)) <= 100;
const sane = ([a, op, b]) => res(a, op, b) >= (b < 10 ? 2 : 10);
for (const [kind, nSmall, nBig] of [['one', 30, 30], ['two', 40, 40], ['round', 30, 30], ['three', 0, 40]]) {
  const pool = plain[kind].filter(sane);
  if (nSmall) half(pool.filter(small), nSmall).forEach(p => add('plain', ...p));
  half(pool.filter(p => !small(p)), nBig).forEach(p => add('plain', ...p));
}

/* ---------- zápis ---------- */
const total = Object.values(out).reduce((s, l) => s + l.length, 0);
const lines = [
  '// Banka příkladů na sčítání a odčítání. NEUPRAVOVAT RUČNĚ:',
  '// vytváří ji tools/gen-problems.js, kontroluje tools/check-problems.js.',
  '// [a, operace, b, druh, …rozklad]  druh: ten | pv | jump | plain',
  `// ${total} příkladů: ${Object.entries(out).map(([k, l]) => `${k} ${l.length}`).join(', ')}`,
  'window.PROBLEMS = [',
];
for (const [kind, list] of Object.entries(out)) {
  lines.push(`  // ${kind}`);
  list.sort((x, y) => x[0] - y[0] || (x[1] < y[1] ? -1 : x[1] > y[1] ? 1 : 0) || x[2] - y[2]);
  for (let i = 0; i < list.length; i += 6) {
    lines.push('  ' + list.slice(i, i + 6).map(p => JSON.stringify(p)).join(', ') + ',');
  }
}
lines.push('];', '');
fs.writeFileSync(path.join(__dirname, '..', 'problems.js'), lines.join('\n'));
console.log(`problems.js: ${total} příkladů`, Object.fromEntries(Object.entries(out).map(([k, l]) => [k, l.length])));
