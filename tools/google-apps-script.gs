/**
 * Záloha a přehled Hugova počítání v Google Tabulce.
 *
 * Nastavení (jednou, asi 5 minut):
 * 1. Založ novou Google Tabulku (třeba „Hugovo počítání“).
 * 2. Rozšíření → Apps Script. Smaž ukázkový kód a vlož celý tento soubor.
 * 3. Níže změň TOKEN na vlastní tajné slovo (to samé pak napíšeš do aplikace).
 * 4. Nasadit → Nové nasazení → typ „Webová aplikace“.
 *    Spustit jako: Já. Kdo má přístup: Kdokoli. → Nasadit → povolit přístup.
 * 5. Zkopíruj adresu webové aplikace (končí /exec) a vlož ji v aplikaci do
 *    Nastavení → Záloha a přehled v Google Tabulce, spolu s tajným klíčem. Ulož a dej „Odeslat teď“.
 *
 * Listy, které skript vytvoří:
 *   Kola     – jeden řádek za každé odehrané kolo (výsledek, průměrný čas, odměna, chyby)
 *   Přehled  – stav konta, poukázky, série, úspěšnost (přepisuje se po každém kole)
 *   Co nejde – dovednosti, ve kterých chyboval, a jak daleko je k „naučeno“
 *   Záloha   – kompletní data aplikace (pro „Obnovit ze zálohy“ na jiném zařízení)
 */
const TOKEN = 'ZMEN-MNE';

const ROUND_COLS = [
  ['datum', 'Datum'], ['rezim', 'Režim'], ['prikladu', 'Příkladů'], ['napoprve', 'Napoprvé'],
  ['napodruhe', 'Napodruhé'], ['nevyslo', 'Nevyšlo'], ['hvezdicky', 'Hvězdičky'],
  ['prumer_s', 'Průměr (s)'], ['odmena', 'Odměna'], ['chyby', 'Chyby'],
];
const CHUNK = 45000; // jedna buňka unese 50 000 znaků

function doPost(e) {
  let d;
  try { d = JSON.parse(e.postData.contents); } catch (err) { return out({ ok: false, error: 'špatná data' }); }
  if (d.token !== TOKEN) return out({ ok: false, error: 'špatný tajný klíč' });
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    if (d.action === 'load') return out({ ok: true, state: loadState_(ss) });

    if (d.rounds && d.rounds.length) {
      const sh = sheet_(ss, 'Kola', ROUND_COLS.map(c => c[1]));
      const rows = d.rounds.map(r => ROUND_COLS.map(c => (r[c[0]] === undefined ? '' : r[c[0]])));
      sh.getRange(sh.getLastRow() + 1, 1, rows.length, ROUND_COLS.length).setValues(rows);
    }
    if (d.summary) {
      const sh = sheet_(ss, 'Přehled', ['Co', 'Stav']);
      replaceBody_(sh, d.summary.concat([['Naposledy aktualizováno', new Date()]]), 2);
    }
    if (d.skills) {
      const sh = sheet_(ss, 'Co nejde', ['Dovednost', 'Chyb', 'Správně', 'Napoprvé v řadě', 'Naučeno']);
      replaceBody_(sh, d.skills, 5);
    }
    if (d.state) saveState_(ss, d.state);
    return out({ ok: true });
  } finally {
    lock.releaseLock();
  }
}

function sheet_(ss, name, header) {
  let sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    sh.getRange(1, 1, 1, header.length).setValues([header]).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  return sh;
}

function replaceBody_(sh, rows, cols) {
  if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, cols).clearContent();
  if (rows.length) sh.getRange(2, 1, rows.length, cols).setValues(rows);
}

function saveState_(ss, state) {
  const sh = sheet_(ss, 'Záloha', ['Uloženo', 'Data (JSON po částech)']);
  const json = JSON.stringify(state);
  const parts = [];
  for (let i = 0; i < json.length; i += CHUNK) parts.push([json.slice(i, i + CHUNK)]);
  if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, 2).clearContent();
  sh.getRange(2, 1).setValue(new Date());
  sh.getRange(2, 2, parts.length, 1).setValues(parts);
}

function loadState_(ss) {
  const sh = ss.getSheetByName('Záloha');
  if (!sh || sh.getLastRow() < 2) return null;
  const json = sh.getRange(2, 2, sh.getLastRow() - 1, 1).getValues().map(r => r[0]).join('');
  return json ? JSON.parse(json) : null;
}

function out(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
