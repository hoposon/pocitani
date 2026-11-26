// Kontrola banky slovních úloh: node tools/check-word-problems.js
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const ctx = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'word-problems.js'), 'utf8'), ctx);
const bank = ctx.window.WORD_BANK;
const calc = ({ op, a, b }) => (op === '+' ? a + b : op === '-' ? a - b : op === '×' ? a * b : a / b);
let errors = 0;
const seen = new Set();
bank.forEach((p, i) => {
  const err = m => { errors++; console.log(`#${i} (${p.a} ${p.op} ${p.b}): ${m}`); };
  if (!['+', '-', '×', ':'].includes(p.op)) err('neznámá operace');
  const r = calc(p);
  if (!Number.isInteger(r) || r < 0) err(`výsledek ${r} není přirozené číslo`);
  const nums = (p.t.match(/\d+/g) || []).map(Number);
  for (const n of [p.a, p.b]) if (!nums.includes(n)) err(`číslo ${n} chybí v textu`);
  if (!p.t.trim().endsWith('?') && !p.t.trim().endsWith(')')) err('text nekončí otázkou');
  if (seen.has(p.t)) err('duplicitní text');
  seen.add(p.t);
});
const by = {};
bank.forEach(p => { by[p.op] = (by[p.op] || 0) + 1; });
console.log(`${bank.length} úloh`, by, errors ? `${errors} chyb` : 'vše OK');
process.exit(errors ? 1 : 0);
