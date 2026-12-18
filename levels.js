/* =========================================================
   ODEMYKÁNÍ: co je dítěti přístupné. Každá karta (režim, hra s čísly) i stupeň obtížnosti uvnitř karty
   má pevnou podmínku = kolik „dohraných kol“ musí mít v jiných kartách. Dohrané kolo = kolo s aspoň
   polovinou správně (u her s čísly viz noteDone v app.js). Bez podmínky = odemčené hned.
   Rodič může na stránce pro rodiče odemknout všechno, nebo každou položku zvlášť odemknout / zamknout
   (nastavení unlocks: { all, force: { id: true | false } }). Nastavení rodiče (addSubMax, clockLevel…)
   zůstává jako strop, odemykání se k němu jen postupně blíží.
   Používá app.js i rodice.js, proto bez závislostí.
   ========================================================= */
const LEVELS = [
  { id: 'desitka', name: 'Přes desítku' },
  { id: 'desitka100', name: 'Přes desítku nad 20', need: { desitka: 5 } },
  { id: 'addsub', name: 'Sčítání a odčítání do 20' },
  { id: 'addsub100', name: 'Sčítání a odčítání nad 20', need: { addsub: 5 } },
  { id: 'mul', name: 'Malá násobilka' },
  { id: 'mix', name: 'Míchanice', need: { desitka: 3, addsub: 3, mul: 3 } },
  { id: 'word', name: 'Slovní úlohy', need: { addsub: 5 } },
  { id: 'clock', name: 'Hodiny: celé a půl' },
  { id: 'clock2', name: 'Hodiny: čtvrtě', need: { clock: 5 } },
  { id: 'clock3', name: 'Hodiny: po 5 minutách', need: { clock: 10 } },
  { id: 'bonus', name: 'Bonusové příklady do 500', need: { addsub: 15 } },
  { id: 'tiles10', name: 'Desítky' },
  { id: 'tiles100', name: 'Stovky', need: { desitka: 5 } },
  { id: 'shop20', name: 'Obchod' },
  { id: 'shop100', name: 'Velký obchod', need: { shop20: 5 } },
  { id: 'shopmul', name: 'Tržnice', need: { mul: 5 } },
  { id: 'drive', name: 'Jízda' },
  { id: 'rocket', name: 'Raketa' },
  { id: 'code', name: 'Programátor' },
];
const LEVEL = Object.fromEntries(LEVELS.map(l => [l.id, l]));
// jak se jmenuje to, co se počítá (v textu „ještě 3× …“)
const DONE_NAME = { desitka: 'Přes desítku', addsub: 'Sčítání a odčítání', mul: 'Násobilka', clock: 'Hodiny', shop20: 'Obchod',
  word: 'Slovní úlohy', mix: 'Míchanice', bonus: 'Bonusové', tiles10: 'Desítky', tiles100: 'Stovky', shop100: 'Velký obchod',
  shopmul: 'Tržnice', drive: 'Jízda', rocket: 'Raketa', code: 'Programátor' };

/** Co ještě chybí: [{ key, left }] (prázdné = podmínka splněná). */
function levelMissing(id, counts) {
  const need = (LEVEL[id] || {}).need || {};
  return Object.entries(need).map(([key, n]) => ({ key, left: n - ((counts || {})[key] || 0) })).filter(x => x.left > 0);
}
/** Je položka odemčená? unlocks = nastavení rodiče { all, force }. */
function levelOpen(id, counts, unlocks) {
  if (!LEVEL[id]) return true;
  const u = unlocks || {}, f = (u.force || {})[id];
  if (f === false) return false;          // zamčené rodičem má přednost i před „odemknout všechno“
  if (f === true || u.all) return true;
  return !levelMissing(id, counts).length;
}
/** „ještě 3× Přes desítku a 2× Násobilka“ */
function levelMissingText(id, counts) {
  const m = levelMissing(id, counts);
  const parts = m.map(x => `${x.left}× ${DONE_NAME[x.key] || x.key}`);
  return parts.length ? `ještě ${parts.length > 1 ? `${parts.slice(0, -1).join(', ')} a ${parts.at(-1)}` : parts[0]}` : '';
}
