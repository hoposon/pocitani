// Kontrola banky příkladů: node tools/check-problems.js
// Nezávisle na generátoru ověří každý příklad po cifrách: výsledek, druh a rozklad.
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const ctx = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'problems.js'), 'utf8'), ctx);
const bank = ctx.window.PROBLEMS;

const digits = n => [n % 10, Math.floor(n / 10) % 10, Math.floor(n / 100)];
let errors = 0;
const seen = new Set();
const count = {};

bank.forEach((p, i) => {
  const [a, op, b, kind, ...steps] = p;
  const err = m => { errors++; console.log(`#${i} ${a} ${op} ${b} [${kind}] ${steps.join(',')}: ${m}`); };
  if (!Number.isInteger(a) || !Number.isInteger(b) || !['+', '-'].includes(op)) return err('špatný tvar');
  // výsledek písemně po cifrách
  const [au, at, ah] = digits(a), [bu, bt, bh] = digits(b);
  let carry = 0, r = 0;
  const cols = [[au, bu], [at, bt], [ah, bh]].map(([x, y], k) => {
    let d = op === '+' ? x + y + carry : x - y - carry;
    const over = op === '+' ? d >= 10 : d < 0;
    if (over) d += op === '+' ? -10 : 10;
    carry = over ? 1 : 0;
    r += d * 10 ** k;
    return over;
  });
  if (carry) return err('záporný výsledek nebo přes 999');
  if (r !== (op === '+' ? a + b : a - b)) err('nesedí výsledek po cifrách');
  if (r > 500 || a > 500 || r < 1 || b < 2) err(`mimo rozsah (výsledek ${r})`);
  const key = `${a}${op}${b}`;
  if (seen.has(key)) err('duplicita');
  seen.add(key);

  const unitsCross = cols[0];
  // přechod přes stovku = přenos z desítek, nebo výpůjčka přes ně
  const hundredCross = op === '+' ? a % 100 + b % 100 >= 100 : a % 100 < b % 100;
  const sum = steps.reduce((s, x) => s + x, 0);
  const go = (x, d) => (op === '+' ? x + d : x - d);
  if (steps.some(s => !Number.isInteger(s) || s < 1)) err('část rozkladu není kladné celé číslo');

  if (kind === 'ten') {
    if (b > 9) err('u přes desítku má být druhé číslo jednociferné');
    if (!unitsCross || a % 10 === 0) err('nepřechází přes desítku');
    if (op === '+' && a % 10 + b === 10) err('jen doplnění do desítky');
    if (steps.length !== 2 || sum !== b) err('rozklad nedává b');
    if (go(a, steps[0]) % 10 !== 0) err('první skok nekončí na celé desítce');
  } else if (kind === 'pv') {
    if (b < 11 || b > 99 || b % 10 === 0) err('druhé číslo má být dvojciferné, ne kulaté');
    if (!unitsCross || a % 10 === 0) err('jednotky nepřechází přes desítku');
    if (hundredCross) err('přechází přes stovku, má být jump');
    if (steps.length !== 2 || steps[0] !== b - b % 10 || steps[1] !== b % 10) err('rozklad není desítky + jednotky');
  } else if (kind === 'jump') {
    if (b < 11 || b > 99) err('druhé číslo má být dvojciferné');
    if (!hundredCross) err('nepřechází přes stovku');
    if (steps.length !== 2 || sum !== b) err('rozklad nedává b');
    if (go(a, steps[0]) % 100 !== 0) err('první skok nekončí na kulaté stovce');
    if (op === '-' && a < 100) err('odčítání přes stovku potřebuje a > 100');
  } else if (kind === 'plain') {
    if (steps.length) err('bez přechodu nemá mít rozklad');
    if (cols.some(Boolean)) err('má přechod, nemá být plain');
    if (op === '+' && (a % 10) + (b % 10) === 10) err('doplnění do desítky');
  } else err('neznámý druh');

  const lvl = Math.max(a, r) <= 20 ? 'do 20' : Math.max(a, r) <= 100 ? 'do 100' : 'do 500';
  count[kind] = count[kind] || {};
  count[kind][lvl] = (count[kind][lvl] || 0) + 1;
});

console.log(`${bank.length} příkladů`, JSON.stringify(count), errors ? `${errors} chyb` : 'vše OK');
process.exit(errors ? 1 : 0);
