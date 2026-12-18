/* Peníze po desetníkách: 1,70 Kč; celé koruny bez desetinných míst (3 Kč). */
const roundKc = n => Math.round((Number(n) || 0) * 100) / 100;
const kcNum = n => { const v = roundKc(n); return Number.isInteger(v) ? String(v) : v.toFixed(2).replace('.', ','); };
const fmtKc = n => `${kcNum(n)} Kč`;
// Sdílené mezi aplikací (index.html) a stránkou pro rodiče (rodice.html):
// výchozí nastavení, formulář nastavení a volání API.

// Na localhost/127.0.0.1 lokální API s testovací databází (api/: npm run local), jinak ostré.
// Ostré API i lokálně: přidej do adresy ?api=prod (zapamatuje se, zpět ?api=local).
const API_BASE = (() => {
  const prod = 'https://pocitani-api.pocitani-api.workers.dev';
  if (!/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) return prod;
  const q = new URLSearchParams(location.search).get('api');
  if (q === 'prod' || q === 'local') localStorage.setItem('pocitani.api', q);
  return localStorage.getItem('pocitani.api') === 'prod' ? prod : 'http://127.0.0.1:8787';
})();

async function api(path, { method = 'GET', body, token } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;
  let r;
  try {
    r = await fetch(API_BASE + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  } catch (e) {
    const err = new Error('Bez připojení k internetu.'); err.offline = true; throw err;
  }
  let d = null;
  try { d = await r.json(); } catch (e) { /* prázdné */ }
  if (!d || !d.ok) { const err = new Error((d && d.error) || `Chyba ${r.status}`); err.status = r.status; throw err; }
  return d;
}

const DEFAULT_VOUCHERS = [
  '15 minut hraní s tátou',
  'Vybereš si pohádku na večer',
  'Vybereš, co bude k večeři',
  'Malá dobrota',
  'O 15 minut později spát',
  'Výlet na hřiště podle tvého výběru',
];

const DEFAULT_SETTINGS = {
  name: 'Hugo',
  roundLength: 'medium',
  timeLimit: 30,
  hints: true,
  sound: true,
  readAloud: false,   // slovní úlohy: tlačítko 🔊 Přečíst nahlas
  clockLevel: 3,      // Hodiny: 1 celé a půl, 2 + čtvrtě, 3 + po 5 minutách a 24 hodin
  desitkaMax: 100,
  rozklad: true,
  rozkladAddSub: true,
  addSubMax: 100,
  bonus: true,       // po kole občas nabídnout bonusový příklad
  bonusChance: 40,   // v procentech
  bonusMoney: 2,     // Kč za bonusový příklad
  bonusSec: 30,      // vteřiny YouTube / hraní za bonusový příklad
  mulRows: [2, 3, 4, 5, 6, 7, 8, 9, 10],
  mulDivision: false,
  wordMax: 100,
  wordInMix: true,
  shopCoins: true,     // Obchod: vracet mincemi
  shopUpgrades: true,  // Obchod: tržba → pokladna → vybavení
  shopQueue: false,    // Obchod: trpělivost zákazníků (časový tlak)
  shopTip: true,       // Obchod: dýško za rychlé obsloužení (časovač)
  driveSec: 8,         // Jízda: vteřin na přečtení příkladu (vzdálenost mezi branami)
  moneyMax: 2,
  videoSec: 30,
  gameSec: 30,
  dailyTimeSec: 600,  // nejvýš vteřin YouTube + hraní za den dohromady (0 = bez limitu)
  rewards: { money: true, video: true, game: true, sticker: true, picture: true, voucher: true, puzzle: true, riddle: true },
  vouchers: DEFAULT_VOUCHERS,
  words: [],
  goalText: '',
  goalStars: 300,
  unlocks: { all: false, force: {} },   // odemykání (levels.js): všechno, nebo jednotlivé položky true / false
};

function mergeSettings(s) {
  s = s || {};
  const u = s.unlocks || {};
  return { ...DEFAULT_SETTINGS, ...s, rewards: { ...DEFAULT_SETTINGS.rewards, ...(s.rewards || {}) },
    unlocks: { all: !!u.all, force: { ...(u.force || {}) } } };
}

const SETTINGS_FORM_HTML = `
    <fieldset>
      <legend>Obecné</legend>
      <label>Jméno <input name="name" type="text"></label>
      <label>Délka kola (= délka hesla)
        <select name="roundLength">
          <option value="short">krátké (4–6 příkladů)</option>
          <option value="medium">střední (7–9 příkladů)</option>
          <option value="long">dlouhé (10–12 příkladů)</option>
        </select>
      </label>
      <label>Čas na příklad (s, 0 = bez limitu) <input name="timeLimit" type="number" min="0" max="300" step="5"></label>
      <label class="check"><input name="hints" type="checkbox"> Při druhém pokusu ukázat nápovědu</label>
      <label class="check"><input name="sound" type="checkbox"> Zvuky</label>
      <label class="check"><input name="readAloud" type="checkbox"> Slovní úlohy: tlačítko 🔊 pro přečtení nahlas</label>
    </fieldset>

    <fieldset>
      <legend>Přes desítku</legend>
      <label>Rozsah
        <select name="desitkaMax">
          <option value="20">do 20</option>
          <option value="100">do 100</option>
          <option value="500">do 500</option>
        </select>
      </label>
      <label class="check"><input name="rozklad" type="checkbox"> Psát rozklad (8 + ▢ + ▢ = ▢), čas ×1,5</label>
    </fieldset>

    <fieldset>
      <legend>Sčítání a odčítání</legend>
      <label>Do kolika (nejvýš 100) <input name="addSubMax" type="number" min="20" max="100" step="10"></label>
      <label class="check"><input name="rozkladAddSub" type="checkbox"> Psát rozklad (47 + ▢ + ▢ = ▢ + 8 = ▢), čas ×2</label>
    </fieldset>

    <fieldset>
      <legend>Bonusové příklady (do 500)</legend>
      <p class="note">Bez rozkladu a bez časovače. Mají vlastní dlaždici na úvodní obrazovce a po kole se občas nabídne jeden navíc.</p>
      <label class="check"><input name="bonus" type="checkbox"> Nabízet po kole bonusový příklad</label>
      <label>Jak často (% kol) <input name="bonusChance" type="number" min="0" max="100" step="5"></label>
      <label>Odměna v penězích (Kč) <input name="bonusMoney" type="number" min="0" max="100"></label>
      <label>Odměna v čase (minuty, YouTube nebo hraní) <input name="bonusMin" type="number" min="0" max="60" step="0.25"></label>
    </fieldset>

    <fieldset>
      <legend>Násobilka</legend>
      <div class="rows mul-rows"></div>
      <label class="check"><input name="mulDivision" type="checkbox"> Přidat i dělení (56 : 8)</label>
    </fieldset>

    <fieldset>
      <legend>Slovní úlohy</legend>
      <label>Čísla do <input name="wordMax" type="number" min="20" max="500" step="10"></label>
      <label class="check"><input name="wordInMix" type="checkbox"> Přidávat slovní úlohy do Míchanice</label>
    </fieldset>

    <fieldset>
      <legend>Hodiny</legend>
      <label>Co se objevuje <select name="clockLevel">
        <option value="1">celé hodiny a půl (tři hodiny, půl čtvrté)</option>
        <option value="2">+ čtvrtě (čtvrt na pět, tři čtvrtě na osm)</option>
        <option value="3">+ po pěti minutách a 24 hodin (7:25, 16:40)</option>
      </select></label>
    </fieldset>

    <fieldset>
      <legend>Hry s čísly: Obchod</legend>
      <label class="check"><input name="shopCoins" type="checkbox"> Vracet mincemi a bankovkami (jinak napsat číslo)</label>
      <label class="check"><input name="shopUpgrades" type="checkbox"> Za tržbu si kupovat zboží a vybavení obchodu</label>
      <label class="check"><input name="shopQueue" type="checkbox"> Zákazníci mají trpělivost a můžou odejít (časový tlak)</label>
      <label class="check"><input name="shopTip" type="checkbox"> Dýško do kasy, když zákazníka obslouží rychle (ukazuje se časovač)</label>
    </fieldset>

    <fieldset>
      <legend>Hry s čísly: Jízda</legend>
      <label>Čas na přečtení příkladu (s, 4–20) <input name="driveSec" type="number" min="4" max="20" step="1"></label>
    </fieldset>

    <fieldset>
      <legend>Odměny</legend>
      <label class="check"><input name="rw_money" type="checkbox"> Peníze do pokladničky</label>
      <label>Maximum za kolo (Kč) <input name="moneyMax" type="number" min="0" max="100"></label>
      <label class="check"><input name="rw_video" type="checkbox"> Čas na YouTube</label>
      <label>Maximum za kolo (minuty, např. 1 nebo 0,5) <input name="videoMax" type="number" min="0" max="60" step="0.25"></label>
      <label class="check"><input name="rw_game" type="checkbox"> Čas na hraní na tabletu</label>
      <label>Maximum za kolo (minuty, např. 1 nebo 0,5) <input name="gameMax" type="number" min="0" max="60" step="0.25"></label>
      <label>Nejvýš času za den (minuty, YouTube a hraní dohromady, i z bonusů; 0 = bez limitu) <input name="dailyTimeMin" type="number" min="0" max="240" step="1"></label>
      <label class="check"><input name="rw_sticker" type="checkbox"> Nálepky do alba</label>
      <label class="check"><input name="rw_picture" type="checkbox"> Tajné auto (za bezchybné kolo jde do garáže)</label>
      <label class="check"><input name="rw_puzzle" type="checkbox"> Skládačka (auto po dílcích sbírané přes víc kol)</label>
      <label class="check"><input name="rw_riddle" type="checkbox"> Hádanky</label>
      <label class="check"><input name="rw_voucher" type="checkbox"> Poukázky (za ≥ 80 % hvězdiček)</label>
      <label>Poukázky (jedna na řádek) <textarea name="vouchers" rows="5"></textarea></label>
      <label>Vlastní hesla (jedno na řádek, prázdné = výchozí) <textarea name="words" rows="3"></textarea></label>
    </fieldset>

    <fieldset>
      <legend>Velký cíl</legend>
      <p class="note">Všechny hvězdičky ze všech kol se sbírají do jedné větší odměny. Po splnění dostane poukázku a sbírá se znovu.</p>
      <label>Co to bude (prázdné = vypnuto) <input name="goalText" type="text" placeholder="např. Výlet do ZOO"></label>
      <label>Kolik hvězdiček je potřeba <input name="goalStars" type="number" min="10" max="5000" step="10"></label>
    </fieldset>

    <fieldset class="levels-fs">
      <legend>Odemykání her a úrovní</legend>
      <p class="note">Karty a těžší úrovně se odemykají podle počtu dohraných kol (aspoň polovina správně).
        Tady jde odemknout všechno, nebo každou položku zvlášť odemknout či zamknout.</p>
      <label class="check"><input name="unlockAll" type="checkbox"> Odemknout všechno</label>
      <table class="levels-table">${LEVELS.map(l => `<tr><th>${l.name}</th><td class="lv-status" data-lv-status="${l.id}"></td>
        <td><select name="lv_${l.id}"><option value="">podle pravidel</option><option value="open">odemčeno</option><option value="lock">zamčeno</option></select></td></tr>`).join('')}</table>
    </fieldset>

`;

function fillSettingsForm(f, s) {
  if (!f.elements.name) f.querySelector('.settings-fields').innerHTML = SETTINGS_FORM_HTML;
  f.name.value = s.name;
  f.roundLength.value = s.roundLength;
  f.timeLimit.value = s.timeLimit;
  f.hints.checked = s.hints;
  f.sound.checked = s.sound;
  f.readAloud.checked = s.readAloud;
  f.clockLevel.value = String(s.clockLevel);
  f.desitkaMax.value = String(s.desitkaMax);
  f.rozklad.checked = s.rozklad;
  f.rozkladAddSub.checked = s.rozkladAddSub;
  f.addSubMax.value = s.addSubMax;
  f.mulDivision.checked = s.mulDivision;
  f.wordMax.value = s.wordMax;
  f.wordInMix.checked = s.wordInMix;
  f.shopCoins.checked = s.shopCoins;
  f.shopUpgrades.checked = s.shopUpgrades;
  f.shopQueue.checked = s.shopQueue;
  f.shopTip.checked = s.shopTip;
  f.driveSec.value = s.driveSec;
  f.moneyMax.value = s.moneyMax;
  f.videoMax.value = s.videoSec / 60;
  f.bonus.checked = s.bonus;
  f.bonusChance.value = s.bonusChance;
  f.bonusMoney.value = s.bonusMoney;
  f.bonusMin.value = s.bonusSec / 60;
  f.gameMax.value = s.gameSec / 60;
  f.dailyTimeMin.value = s.dailyTimeSec / 60;
  f.rw_puzzle.checked = s.rewards.puzzle;
  f.rw_riddle.checked = s.rewards.riddle;
  f.goalText.value = s.goalText;
  f.goalStars.value = s.goalStars;
  const u = s.unlocks || {};
  f.unlockAll.checked = !!u.all;
  for (const l of LEVELS) { const v = (u.force || {})[l.id]; f[`lv_${l.id}`].value = v === true ? 'open' : v === false ? 'lock' : ''; }
  f.rw_money.checked = s.rewards.money;
  f.rw_video.checked = s.rewards.video;
  f.rw_game.checked = s.rewards.game;
  f.rw_sticker.checked = s.rewards.sticker;
  f.rw_picture.checked = s.rewards.picture;
  f.rw_voucher.checked = s.rewards.voucher;
  f.vouchers.value = s.vouchers.join('\n');
  f.words.value = (s.words || []).join('\n');
  f.querySelector('.mul-rows').innerHTML = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(r =>
    `<label class="row-chk"><input type="checkbox" value="${r}" ${s.mulRows.includes(r) ? 'checked' : ''}><span>${r}</span></label>`).join('');
}

function readSettingsForm(f, prev) {
  const clamp = (v, lo, hi, d) => { const n = parseInt(v, 10); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };
  const lines = v => v.split('\n').map(x => x.trim()).filter(Boolean);
  const minToSec = (v, d) => { const n = parseFloat(String(v).replace(',', '.')); return Number.isFinite(n) ? Math.min(3600, Math.max(0, Math.round(n * 60 / 5) * 5)) : d; };
  const rows = [...f.querySelectorAll('.mul-rows input:checked')].map(i => +i.value);
  return {
    ...prev,
    name: f.name.value.trim() || 'Hugo',
    roundLength: f.roundLength.value,
    timeLimit: clamp(f.timeLimit.value, 0, 300, 30),
    hints: f.hints.checked,
    sound: f.sound.checked,
    readAloud: f.readAloud.checked,
    clockLevel: Math.min(3, Math.max(1, parseInt(f.clockLevel.value, 10) || 3)),
    desitkaMax: +f.desitkaMax.value,
    rozklad: f.rozklad.checked,
    rozkladAddSub: f.rozkladAddSub.checked,
    addSubMax: clamp(f.addSubMax.value, 20, 100, 100),
    mulRows: rows.length ? rows : DEFAULT_SETTINGS.mulRows,
    mulDivision: f.mulDivision.checked,
    wordMax: clamp(f.wordMax.value, 20, 500, 100),
    wordInMix: f.wordInMix.checked,
    shopCoins: f.shopCoins.checked,
    shopUpgrades: f.shopUpgrades.checked,
    shopQueue: f.shopQueue.checked,
    shopTip: f.shopTip.checked,
    driveSec: clamp(f.driveSec.value, 4, 20, 8),
    moneyMax: clamp(f.moneyMax.value, 0, 100, 2),
    videoSec: minToSec(f.videoMax.value, 30),
    gameSec: minToSec(f.gameMax.value, 30),
    dailyTimeSec: (v => (Number.isFinite(v) ? Math.min(14400, Math.max(0, Math.round(v) * 60)) : 600))(parseFloat(String(f.dailyTimeMin.value).replace(',', '.'))),
    bonus: f.bonus.checked,
    bonusChance: clamp(f.bonusChance.value, 0, 100, 40),
    bonusMoney: clamp(f.bonusMoney.value, 0, 100, 2),
    bonusSec: minToSec(f.bonusMin.value, 30),
    rewards: {
      money: f.rw_money.checked, video: f.rw_video.checked, game: f.rw_game.checked, sticker: f.rw_sticker.checked,
      picture: f.rw_picture.checked, voucher: f.rw_voucher.checked, puzzle: f.rw_puzzle.checked, riddle: f.rw_riddle.checked,
    },
    goalText: f.goalText.value.trim(),
    goalStars: clamp(f.goalStars.value, 10, 5000, 300),
    unlocks: {
      all: f.unlockAll.checked,
      force: Object.fromEntries(LEVELS.map(l => [l.id, f[`lv_${l.id}`].value]).filter(([, v]) => v).map(([id, v]) => [id, v === 'open'])),
    },
    vouchers: lines(f.vouchers.value),
    words: lines(f.words.value),
  };
}
