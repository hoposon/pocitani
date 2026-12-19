'use strict';

/* =========================================================
   Hugovo počítání – trénink přes desítku, sčítání/odčítání,
   malá násobilka a slovní úlohy. Bez serveru, data v localStorage.
   ========================================================= */

/* ---------- pomocné ---------- */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const pick = arr => arr[Math.floor(Math.random() * arr.length)];
const shuffle = arr => {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
};
const OPS = { '+': '+', '-': '−', '×': '×', ':': ':' };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const norm = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, '').toUpperCase();
/** Česká koncovka podle čísla: forms = [1, 2–4, 5+] */
const plural = (n, forms) => (n === 1 ? forms[0] : n >= 2 && n <= 4 ? forms[1] : forms[2]);
const minutes = n => `${n} ${plural(n, ['minutu', 'minuty', 'minut'])}`;
const secs = n => `${n} ${plural(n, ['vteřinu', 'vteřiny', 'vteřin'])}`;
/** 90 → „1 minutu 30 vteřin“ */
const fmtTime = v => { const m = Math.floor(v / 60), r = v % 60; return m ? minutes(m) + (r ? ` ${secs(r)}` : '') : secs(r); };
const shortTime = v => { const m = Math.floor(v / 60), r = v % 60; return m ? `${m} min${r ? ` ${r} s` : ''}` : `${r} s`; };

/** Odměny, které se sčítají na konto: peníze (Kč) a čas (vteřiny). */
const BANKS = {
  money: { icon: '🪙', max: 'moneyMax', step: 0.1, fmt: fmtKc, short: fmtKc, what: '', where: 'V pokladničce máš teď' },
  video: { icon: '📺', max: 'videoSec', step: 5, fmt: fmtTime, short: shortTime, what: ' YouTube', where: 'Na kontě videí máš teď', time: true },
  game: { icon: '🎮', max: 'gameSec', step: 5, fmt: fmtTime, short: shortTime, what: ' hraní na tabletu', where: 'Na kontě hraní máš teď', time: true },
};

/* ---------- data: hesla, nálepky, obrázky ---------- */
const DEFAULT_WORDS = [
  'DRAK', 'KOLO', 'DORT', 'VLAK', 'TYGR', 'SOVA', 'AUTO',
  'PIRÁT', 'ROBOT', 'ZÁMEK', 'LIŠKA', 'OBLAK', 'MOTÝL', 'KOČKA',
  'ŽIRAFA', 'RAKETA', 'POKLAD', 'SLUNCE', 'MEDVĚD', 'HVĚZDA', 'HRAČKA',
  'TRAKTOR', 'VELRYBA', 'KAMARÁD', 'LETADLO', 'PONORKA',
  'DINOSAUR', 'ZMRZLINA', 'ČOKOLÁDA', 'PAPOUŠEK', 'PLAMEŇÁK', 'VRTULNÍK', 'MRAVENEC', 'KROKODÝL',
  'KOUZELNÍK', 'PALAČINKA', 'PRÁZDNINY', 'TAJNÁ MISE',
  'JEDNOROŽEC', 'TRAMPOLÍNA', 'FOTBALISTA', 'PŘEKVAPENÍ',
  'ZLATÝ POKLAD', 'PIRÁTSKÁ LOĎ', 'VESMÍRNÁ LOĎ', 'SUPERHRDINA', 'HORSKÁ DRÁHA', 'KOUZELNÝ HRAD',
];
const ROUND_RANGES = { short: [4, 6], medium: [7, 9], long: [10, 12] };

const STICKERS = {
  common: [
    ['🐶', 'Pejsek'], ['🐱', 'Kočička'], ['🐭', 'Myška'], ['🐹', 'Křeček'], ['🐰', 'Zajíček'],
    ['🦊', 'Liška'], ['🐻', 'Medvěd'], ['🐼', 'Panda'], ['🐨', 'Koala'], ['🐯', 'Tygr'],
    ['🦁', 'Lev'], ['🐮', 'Kravička'], ['🐷', 'Prasátko'], ['🐸', 'Žabka'], ['🐵', 'Opička'],
    ['🐔', 'Slepička'], ['🐧', 'Tučňák'], ['🐢', 'Želva'], ['🐝', 'Včelka'], ['🦋', 'Motýl'],
  ],
  rare: [
    ['🦖', 'T-rex'], ['🦕', 'Brontosaurus'], ['🐙', 'Chobotnice'], ['🦈', 'Žralok'], ['🐬', 'Delfín'],
    ['🐳', 'Velryba'], ['🦅', 'Orel'], ['🦉', 'Sova'], ['🦜', 'Papoušek'], ['🦩', 'Plameňák'],
    ['🐆', 'Gepard'], ['🦓', 'Zebra'], ['🦒', 'Žirafa'], ['🐘', 'Slon'], ['🦏', 'Nosorožec'], ['🐊', 'Krokodýl'],
  ],
  gold: [
    ['🦄', 'Jednorožec'], ['🐉', 'Drak'], ['🚀', 'Raketa'], ['🛸', 'Létající talíř'], ['👑', 'Koruna'],
    ['🏆', 'Pohár'], ['💎', 'Diamant'], ['🤖', 'Robot'], ['🧙', 'Čaroděj'], ['🦸', 'Superhrdina'],
    ['🌋', 'Sopka'], ['🏰', 'Hrad'],
  ],
};
const TIER_NAME = { common: 'obyčejná', rare: 'vzácná', gold: 'ZLATÁ' };
const ALL_STICKERS = Object.entries(STICKERS).flatMap(([tier, list]) =>
  list.map(([e, name]) => ({ id: e, emoji: e, name, tier })));

// Obrázky složené z emoji: [emoji, x %, y %, velikost (% šířky)]
const SCENES = [
  { id: 'dino', title: 'Dinosauří údolí', bg: 'linear-gradient(#8ecae6 0 55%, #90be6d 55%)',
    items: [['☀️', 88, 12, 12], ['☁️', 20, 12, 12], ['🌋', 68, 30, 26], ['🌴', 10, 50, 20], ['🌴', 92, 58, 16],
      ['🦖', 30, 68, 26], ['🦕', 68, 70, 24], ['🥚', 50, 88, 8], ['🦴', 14, 88, 8]] },
  { id: 'space', title: 'Ve vesmíru', bg: 'radial-gradient(circle at 30% 30%, #3a0ca3, #10002b)',
    items: [['🌍', 14, 18, 16], ['🌙', 46, 12, 10], ['🪐', 78, 26, 24], ['🚀', 30, 58, 26], ['🛸', 60, 52, 14],
      ['👽', 76, 76, 14], ['⭐', 8, 80, 6], ['⭐', 50, 86, 5], ['⭐', 92, 60, 5], ['✨', 40, 30, 6]] },
  { id: 'sea', title: 'Pod mořem', bg: 'linear-gradient(#48cae4, #023e8a)',
    items: [['🐳', 28, 20, 22], ['🐠', 64, 28, 10], ['🐟', 44, 44, 9], ['🐬', 78, 46, 16], ['🐙', 22, 66, 18],
      ['🪸', 56, 84, 13], ['🦀', 82, 86, 9], ['🐚', 10, 90, 8], ['🫧', 90, 14, 7]] },
  { id: 'castle', title: 'Rytířský hrad', bg: 'linear-gradient(#ffc8dd 0 60%, #74c69d 60%)',
    items: [['🌈', 22, 16, 22], ['🐉', 84, 18, 18], ['🏰', 52, 50, 40], ['🌳', 10, 68, 16], ['🌳', 92, 72, 14],
      ['🐴', 24, 84, 12], ['🛡️', 76, 86, 9]] },
  { id: 'farm', title: 'Na farmě', bg: 'linear-gradient(#bde0fe 0 50%, #a7c957 50%)',
    items: [['☀️', 86, 12, 14], ['🏡', 26, 42, 26], ['🌻', 58, 50, 9], ['🌻', 66, 52, 9], ['🚜', 72, 72, 20],
      ['🐄', 42, 76, 15], ['🐖', 14, 86, 10], ['🐓', 90, 88, 9], ['🐑', 56, 90, 9]] },
  { id: 'safari', title: 'Safari', bg: 'linear-gradient(#ffd166 0 55%, #e9c46a 55%)',
    items: [['☀️', 80, 12, 16], ['🌳', 12, 46, 24], ['🦒', 74, 46, 30], ['🦁', 30, 72, 20], ['🐘', 56, 74, 20],
      ['🦓', 90, 82, 12], ['🦜', 30, 22, 9]] },
  { id: 'winter', title: 'Zimní radovánky', bg: 'linear-gradient(#caf0f8, #ffffff)',
    items: [['🏔️', 70, 32, 36], ['🌲', 10, 54, 18], ['🌲', 92, 62, 14], ['⛄', 32, 66, 26], ['🛷', 66, 84, 12],
      ['❄️', 18, 14, 7], ['❄️', 44, 10, 6], ['❄️', 52, 36, 5]] },
  { id: 'race', title: 'Velké závody', bg: 'linear-gradient(#90e0ef 0 50%, #6c757d 50% 70%, #52b788 70%)',
    items: [['🎆', 16, 16, 14], ['🏆', 50, 22, 16], ['🏁', 86, 30, 16], ['🏎️', 24, 60, 20], ['🚓', 66, 62, 16],
      ['🚩', 6, 84, 8], ['🎉', 90, 86, 10]] },
];


/* ---------- slovní úlohy (šablony) ----------
   Tvary předmětů jsou ve 4. pádě: [1, 2–4, 5+]; 5+ tvar se hodí i za „kolik“. */
const THINGS = [
  ['kuličku', 'kuličky', 'kuliček'], ['autíčko', 'autíčka', 'autíček'], ['bonbon', 'bonbony', 'bonbonů'],
  ['kartičku', 'kartičky', 'kartiček'], ['jablko', 'jablka', 'jablek'], ['kostičku', 'kostičky', 'kostiček'],
  ['nálepku', 'nálepky', 'nálepek'], ['kaštan', 'kaštany', 'kaštanů'], ['pastelku', 'pastelky', 'pastelek'],
  ['šišku', 'šišky', 'šišek'],
];
// Které předměty se hodí ke které šabloně (koupit / nasbírat); null = jakékoli.
const BUYABLE = [0, 1, 2, 3, 4, 5, 6, 8];   // kuličky, autíčka, bonbony, kartičky, jablka, kostičky, nálepky, pastelky
const COLLECTABLE = [4, 7, 9];              // jablka, kaštany, šišky
const TEMPLATE_THINGS = { '+': [null, BUYABLE, COLLECTABLE, null], '×': [null, BUYABLE, null, null] };
const num = (n, forms) => `${n} ${plural(n, forms)}`;
const WORD_TEMPLATES = {
  '+': [
    (a, b, t, N) => `${N} měl ${num(a, t)}. Od táty dostal ještě ${num(b, t)}. Kolik ${t[2]} má ${N} teď?`,
    (a, b, t) => `Máma koupila ${num(a, t)} a táta přinesl ještě ${num(b, t)}. Kolik ${t[2]} mají dohromady?`,
    (a, b, t, N) => `${N} ráno nasbíral ${num(a, t)} a odpoledne ještě ${num(b, t)}. Kolik ${t[2]} nasbíral celkem?`,
    (a, b, t, N) => `Kamarád má ${num(a, t)} a ${N} ${num(b, t)}. Kolik ${t[2]} mají spolu?`,
  ],
  '-': [
    (a, b, t, N) => `${N} měl ${num(a, t)}. ${b} jich dal kamarádovi. Kolik ${t[2]} mu zůstalo?`,
    (a, b, t, N) => `${N} měl ${num(a, t)}. Cestou jich ${b} ztratil. Kolik ${t[2]} mu zůstalo?`,
    (a, b, t, N) => `V krabici bylo schováno ${a} ${t[2]}. ${N} jich ${b} vyndal. Kolik ${t[2]} v krabici zůstalo?`,
    (a, b, t, N) => `${N} potřebuje ${num(a, t)}. Zatím má ${num(b, t)}. Kolik ${t[2]} mu ještě chybí?`,
  ],
  '×': [
    (a, b, t, N) => `${N} má ${num(a, ['krabičku', 'krabičky', 'krabiček'])} a do každé dal ${num(b, t)}. Kolik ${t[2]} je ve všech krabičkách?`,
    (a, b, t, N) => `Jedno balení má ${num(b, t)}. ${N} koupil ${a} balení. Kolik ${t[2]} koupil celkem?`,
    (a, b, t, N) => `${N} jezdil na kole ${num(a, ['den', 'dny', 'dní'])} a každý den ujel ${b} km. Kolik km ujel celkem?`,
    (a, b, t) => `Na lavičce sedí ${num(a, ['dítě', 'děti', 'dětí'])} a každé má ${num(b, t)}. Kolik ${t[2]} mají všechny děti dohromady?`,
  ],
  ':': [
    (a, b, t, N) => `${N} má ${num(a, t)} a rozdělí je spravedlivě mezi ${num(b, ['kamaráda', 'kamarády', 'kamarádů'])}. Kolik ${t[2]} dostane každý?`,
    (a, b, t, N) => `${N} má ${num(a, t)} a do každé krabičky dá ${num(b, t)}. Kolik krabiček zaplní?`,
  ],
};
// Šablona „V krabici bylo schováno a …“ potřebuje a ≥ 5 kvůli gramatice („bylo 5 kuliček“) – jinak se přeskočí.

/* ---------- stav ---------- */
const STORE_KEY = 'hugo-pocitani-v1';                  // zařízení bez rodinného účtu
const kidKey = id => `pocitani-kid-${id}`;             // dítě z rodinného účtu (každé zvlášť)
const ACC_KEY = 'pocitani-account';
function loadAcc() {
  let a = {};
  try { a = JSON.parse(localStorage.getItem(ACC_KEY)) || {}; } catch (e) { /* prázdné */ }
  if (a.token && a.childId && !a.kids) {   // dřív jen jedno dítě na zařízení
    const st = localStorage.getItem(STORE_KEY);
    if (st) { localStorage.setItem(kidKey(a.childId), st); localStorage.removeItem(STORE_KEY); }
    a = { active: a.childId, kids: { [a.childId]: { token: a.token, name: a.childName, settingsAt: a.settingsAt, settingsDirty: a.settingsDirty, settingsEditedAt: a.settingsEditedAt } } };
    localStorage.setItem(ACC_KEY, JSON.stringify(a));
  }
  return { kids: {}, active: null, ...a };
}
let ACC = loadAcc();
const saveAcc = () => localStorage.setItem(ACC_KEY, JSON.stringify(ACC));
const kid = () => ACC.kids[ACC.active] || null;
const storeKey = () => (kid() ? kidKey(ACC.active) : STORE_KEY);

/** Dřív měla dílky jen Skládačka (puzzle.have); teď má každé rozdělané auto svoje dílky. */
function migratePartCars(s) {
  const pc = { ...(s.partCars || {}) };
  const p = s.puzzle;
  if (p && p.id && p.have && p.have.length && !(s.cars || {})[p.id]) pc[p.id] = [...new Set([...(pc[p.id] || []), ...p.have])];
  return pc;
}
function loadState() {
  let s = {};
  try { s = JSON.parse(localStorage.getItem(storeKey())) || {}; } catch (e) { /* prázdné */ }
  const set = s.settings || {};
  delete set.videoMax; delete set.gameMax; // dřív minuty, teď vteřiny (videoSec, gameSec)
  if (set.addSubMax > 100) set.addSubMax = 100; // nad 100 jsou teď bonusové příklady
  delete set.syncUrl; delete set.syncToken;     // dřív Google Tabulka
  const k = s.timeInSec ? 1 : 60;           // starší konta byla v minutách
  return {
    settings: mergeSettings(set),
    timeInSec: true,
    // konto nikdy pod nulu (dřív mohl výběr odečtený na dvou zařízeních naráz dát např. −8 min)
    money: Math.max(0, s.money || 0),
    moneyTotal: s.moneyTotal || 0,
    video: Math.max(0, (s.video || 0) * k),
    videoTotal: (s.videoTotal || 0) * k,
    game: Math.max(0, (s.game || 0) * k),
    gameTotal: (s.gameTotal || 0) * k,
    skills: s.skills || {},
    days: s.days || {},
    lastRound: s.lastRound || {},
    best: { streak: 0, day: 0, ...(s.best || {}) },
    goal: { stars: 0, reached: 0, ...(s.goal || {}) },
    puzzle: s.puzzle && s.puzzle.id ? { id: s.puzzle.id } : null,   // auto, na které jde Skládačka
    partCars: migratePartCars(s),                                    // rozdělaná auta: { id: [dílky 0–8] }
    riddles: s.riddles || [],
    playLog: s.playLog || [],          // posledních pár her (klíče režimů a her)
    dailyBonus: s.dailyBonus || null,  // { day, mode, left }: dnešní bonusová hra
    levels: s.levels || null,          // odemykání: dohraná kola, oznámené položky (levels.js)
    drive: s.drive || null,            // Jízda: auto, příklady, rekordy a duch (drive.js)
    rocket: s.rocket || null,          // Raketa: prach, díly v hangáru, navštívené planety (rocket.js)
    code: s.code || null,              // Programátor: auto, poloha ve městě, odkryté buňky, úkol (code.js)
    syncQueue: (s.syncQueue || []).filter(r => r && r.uid), // staré řádky pro Google Tabulku se zahodí
    lastSync: s.lastSync || 0,
    syncError: s.syncError || '',
    stickers: s.stickers || {},
    scenes: s.scenes || {},
    cars: s.cars || {},
    games: { best: {}, last: {}, ...(s.games || {}) },
    shop: { cash: 0, owned: [], ...(s.shop || {}) },   // pokladna a vybavení hry Obchod
    vouchers: s.vouchers || [],
    missed: s.missed || [],
    recent: s.recent || [],
    errors: s.errors || {},
    stats: { rounds: 0, tasks: 0, first: 0, second: 0, failed: 0, ...(s.stats || {}) },
  };
}
let S = loadState();
const save = () => localStorage.setItem(storeKey(), JSON.stringify(S));

/* ---------- zvuky ---------- */
let AC;
function beep(freqs, dur = 0.12, type = 'sine') {
  if (!S.settings.sound) return;
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    let t = AC.currentTime;
    for (const f of freqs) {
      const o = AC.createOscillator(), g = AC.createGain();
      o.type = type; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.18, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(AC.destination);
      o.start(t); o.stop(t + dur + 0.02);
      t += dur * 0.85;
    }
  } catch (e) { /* bez zvuku */ }
}
const SFX = {
  ok: () => beep([660, 880]),
  wrong: () => beep([320, 240], 0.16, 'triangle'),
  fail: () => beep([330, 262, 196], 0.2, 'triangle'),
  tap: () => beep([520], 0.04),
  reward: () => beep([523, 659, 784, 1047, 1319], 0.13),
};

function speak(text) {
  if (!('speechSynthesis' in window)) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'cs-CZ'; u.rate = 0.9;
  const v = speechSynthesis.getVoices().find(v => v.lang && v.lang.startsWith('cs'));
  if (v) u.voice = v;
  speechSynthesis.speak(u);
}

/* =========================================================
   GENERÁTORY PŘÍKLADŮ
   ========================================================= */
function makeTask(mode, op, a, b, extra = {}) {
  const result = op === '+' ? a + b : op === '-' ? a - b : op === '×' ? a * b : a / b;
  return { mode, op, a, b, result, key: `${a}${op}${b}`, ...extra };
}

/** Rozklad přes desítku pro a ± b (b jednociferné). */
function splitTen(t) {
  if (t.b < 2 || t.b > 9) return null;
  const u = t.a % 10;
  if (u === 0) return null;
  if (t.op === '+') {
    const p1 = 10 - u;
    if (p1 >= t.b) return null;
    return { p1, p2: t.b - p1, mid: t.a + p1 };
  }
  if (t.op === '-') {
    if (u >= t.b) return null;
    return { p1: u, p2: t.b - u, mid: t.a - u };
  }
  return null;
}

/** Rozklad druhého čísla na „desítky (a stovky)“ + jednotky: 38 → 30 + 8, 147 → 140 + 7. */
function splitPlace(t) {
  if (t.op !== '+' && t.op !== '-') return null;
  const u = t.b % 10, big = t.b - u;
  if (t.b < 10 || u === 0) return null;
  return { big, u, mid: t.op === '+' ? t.a + big : t.a - big };
}

/* ---------- banka příkladů (problems.js, kontroluje tools/check-problems.js) ---------- */
const BANK = (window.PROBLEMS || []).map(([a, op, b, kind, ...steps]) =>
  ({ a, op, b, kind, steps, top: Math.max(a, op === '+' ? a + b : a - b) }));
const BANK_KEY = new Map(BANK.map(p => [`${p.a}${p.op}${p.b}`, p]));

/** Náhodný příklad z banky, přednostně takový, který v posledních kolech nebyl. */
function fromBank(mode, filter) {
  const pool = BANK.filter(filter);
  if (!pool.length) return null;
  const recent = new Set(S.recent);
  const fresh = pool.filter(p => !recent.has(`${p.a}${p.op}${p.b}`));
  const p = pick(fresh.length ? fresh : pool);
  return makeTask(mode, p.op, p.a, p.b, { kind: p.kind, steps: p.steps });
}

function genDesitka(max = lim().desitkaMax) {
  const r = Math.random();
  const scope = max <= 20 ? 20 : max <= 100 ? (r < 0.45 ? 20 : 100) : (r < 0.3 ? 20 : r < 0.7 ? 100 : 500);
  const lo = scope === 20 ? 0 : scope === 100 ? 20 : 100;
  return fromBank('desitka', p => p.kind === 'ten' && p.top <= scope && p.top > lo)
    || fromBank('desitka', p => p.kind === 'ten' && p.top <= Math.max(20, max));
}

/** Bonusový příklad: do 500, bez rozkladu a bez časovače. */
function genBonus() {
  return fromBank('bonus', p => p.top > 100 && p.top <= 500);
}

// bez přechodu / přes desítku / dvojciferné přes desítku / přes stovku
const ADDSUB_MIX = [['plain', 0.2], ['ten', 0.2], ['pv', 0.3], ['jump', 0.3]];

function genAddSub(max = lim().addSubMax, mode = 'addsub') {
  max = Math.max(20, max);
  let r = Math.random(), kind = 'plain';
  for (const [k, w] of ADDSUB_MIX) { if ((r -= w) < 0) { kind = k; break; } }
  return fromBank(mode, p => p.kind === kind && p.top <= max && (kind !== 'ten' || max <= 20 || p.top > 20))
    || fromBank(mode, p => p.top <= max);
}

function genMul(mode = 'mul') {
  const rows = S.settings.mulRows.length ? S.settings.mulRows : [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  const a = pick(rows), b = rnd(1, 10);
  if (S.settings.mulDivision && Math.random() < 0.35) return makeTask(mode, ':', a * b, a);
  return Math.random() < 0.5 ? makeTask(mode, '×', a, b) : makeTask(mode, '×', b, a);
}

const WORD_BANK = window.WORD_BANK || [];
const bankResult = p => (p.op === '+' ? p.a + p.b : p.op === '-' ? p.a - p.b : p.op === '×' ? p.a * p.b : p.a / p.b);

/** Předgenerované úlohy, které odpovídají nastavení. */
function bankPool() {
  const max = S.settings.wordMax;
  const rows = S.settings.mulRows;
  return WORD_BANK.map((p, id) => ({ ...p, id })).filter(p => {
    if (Math.max(p.a, p.b, bankResult(p)) > max) return false;
    if (p.op === ':' && !S.settings.mulDivision) return false;
    if (p.op === '×' && !rows.includes(p.a) && !rows.includes(p.b)) return false;
    if (p.op === ':' && !rows.includes(p.b)) return false;
    return true;
  });
}

function genWord() {
  const pool = bankPool();
  if (pool.length && Math.random() < 0.7) {
    const p = pick(pool);
    return makeTask('word', p.op, p.a, p.b, { bank: p.id, key: `wb${p.id}` });
  }
  const max = S.settings.wordMax;
  const kind = Math.random();
  let t;
  if (kind < 0.35) t = genDesitka(Math.min(max, 100));
  else if (kind < 0.65) t = genAddSub(Math.min(max, lim().addSubMax));
  else {
    t = genMul();
    // „krát 1“ a „děleno 1“ dávají ve slovní úloze nesmysl (1 krabička, mezi 1 kamaráda)
    let guard = 0;
    while ((t.a === 1 || t.b === 1) && guard++ < 50) t = genMul();
    if (t.a === 1 || t.b === 1) t = makeTask('mul', '×', 3, 4);
  }
  const ops = WORD_TEMPLATES[t.op];
  let tplIdx;
  do { tplIdx = rnd(0, ops.length - 1); } while (t.op === '-' && tplIdx === 2 && t.a < 5);
  const allowed = (TEMPLATE_THINGS[t.op] || [])[tplIdx];
  const thing = allowed ? pick(allowed) : rnd(0, THINGS.length - 1);
  return makeTask('word', t.op, t.a, t.b, { tpl: tplIdx, thing, key: `w${t.a}${t.op}${t.b}` });
}

function storyText(t) {
  if (t.bank != null && WORD_BANK[t.bank]) return WORD_BANK[t.bank].t.replace(/\{N\}/g, S.settings.name || 'Hugo');
  return WORD_TEMPLATES[t.op][t.tpl](t.a, t.b, THINGS[t.thing], S.settings.name || 'Hugo');
}

function genForMode(mode) {
  if (mode === 'mix') {
    const opts = ['desitka', 'desitka', 'addsub', 'mul'];
    if (S.settings.wordInMix && isOpen('word')) opts.push('word');
    mode = pick(opts);
  }
  if (mode === 'desitka') return genDesitka();
  if (mode === 'addsub') return genAddSub();
  if (mode === 'word') return genWord();
  if (mode === 'bonus') return genBonus();
  if (mode === 'clock') return genClock();
  return genMul();
}

/** Hodiny: míchají se úrovně do nastaveného maxima a obě varianty (ciferník → čas, čas → ciferník). */
function genClock() {
  const top = Math.min(3, Math.max(1, lim().clockLevel || 3));
  const lvl = rnd(1, top), rev = Math.random() < 0.5;
  const c = CLOCK.make(lvl, rev);
  return {
    mode: 'clock', op: 'clock', a: c.h, b: c.m, result: c.right, clock: c,
    key: `clock:${lvl}:${rev ? 'r' : 'f'}:${c.right}`, label: `🕒 ${CLOCK.label(lvl, c.h, c.m)}`,
  };
}

function prepare(raw) {
  const t = { ...raw, expected: [raw.result], rozklad: false };
  if ((t.op === '+' || t.op === '-') && !t.kind) {
    // starší příklad z fronty opakování: druh a rozklad vezmeme z banky
    const p = BANK_KEY.get(`${t.a}${t.op}${t.b}`);
    t.kind = p ? p.kind : 'plain'; t.steps = p ? p.steps : [];
  }
  const wants = (t.mode === 'desitka' && S.settings.rozklad) || (t.mode === 'addsub' && S.settings.rozkladAddSub);
  if (!wants) return t;
  const [s1, s2] = t.steps || [];
  const go = (x, d) => (t.op === '+' ? x + d : x - d);
  if (t.kind === 'ten') {
    // přes desítku: 43 − 8 = 43 − [3] − [5] = 40 − 5 = [35]
    t.rozklad = 'ten'; t.expected = [s1, s2, t.result];
  } else if (t.kind === 'pv' && t.mode === 'addsub') {
    // desítky a jednotky: 47 + 38 = 47 + [30] + [8] = [77] + 8 = [85]
    t.rozklad = 'pv'; t.expected = [s1, s2, go(t.a, s1), t.result];
  } else if (t.kind === 'jump' && t.mode === 'addsub') {
    // přes stovku: 315 − 90 = 315 − [15] − [75] = [225], zastávka 300 se dopočítá
    t.rozklad = 'jump'; t.jumps = [[t.a, s1, go(t.a, s1)], [go(t.a, s1), s2, t.result]]; t.expected = [s1, s2, t.result];
  }
  // bez přechodu (427 − 21) rozklad nepomáhá: jen výsledek
  return t;
}

function pickWord() {
  const [lo, hi] = ROUND_RANGES[S.settings.roundLength] || ROUND_RANGES.medium;
  const custom = (S.settings.words || []).map(w => w.trim().toUpperCase()).filter(w => {
    const n = norm(w).length; return n >= 3 && n <= 15;
  });
  const pool = custom.length ? custom : DEFAULT_WORDS.filter(w => { const n = norm(w).length; return n >= lo && n <= hi; });
  return pick(pool.length ? pool : DEFAULT_WORDS);
}

function buildRound(mode, n) {
  const used = new Set(), reviewed = new Set(), tasks = [];
  const add = (t, review) => {
    if (!t || used.has(t.key)) return;
    const sk = skillOf(t);
    if (sk && reviewed.has(sk.key)) return;
    used.add(t.key);
    if (review && sk) reviewed.add(sk.key);
    tasks.push(prepare(review ? { ...t, review: true } : t));
  };
  // 1) co mu nešlo a je na řadě k zopakování (nejvýš 40 % kola)
  for (const key of dueSkills(mode).slice(0, Math.ceil(n * 0.4))) add(genForSkill(key, mode), true);
  // 2) přesně ty příklady, které minule nevyšly, a nové příklady
  const pool = shuffle(S.missed.filter(m => (mode === 'mix' ? m.task.mode !== 'bonus' : m.task.mode === mode) &&
    (m.task.mode !== 'addsub' || Math.max(m.task.a, m.task.result) <= lim().addSubMax)));
  let guard = 0;
  while (tasks.length < n && guard++ < 2000) {
    add(pool.length && Math.random() < 0.3 ? { ...pool.pop().task } : genForMode(mode), false);
  }
  while (tasks.length < n) tasks.push(prepare(genForMode(mode))); // pojistka u velmi úzkého nastavení
  S.recent = [...S.recent, ...tasks.map(t => t.key)].slice(-300);
  return shuffle(tasks);
}

/* ---------- co mu nejde: dovednosti a opakování ----------
   Každý příklad patří k „dovednosti“ (7 × 8, 13 − 8 přes desítku, přechod přes stovku).
   Po chybě jde dovednost do přihrádky 0 a vrací se v dalším kole. Každé správně napoprvé ji posune výš
   a další opakování přijde později (hned, za den, za 3 dny, za týden). Přihrádka 3 = naučeno,
   přihrádka 4 = ověřeno po čase, dál se už cíleně neopakuje. */
const DAY = 864e5;
const BOX_WAIT = [0, 0, DAY, 3 * DAY, 7 * DAY];
const LEARNED = 3;
const SKILL_MODES = { mul: ['mul', 'mix'], ten: ['desitka', 'addsub', 'mix'], jump: ['bonus'] };

function skillOf(t) {
  if (t.mode === 'clock') return null;
  if (t.op === '×' || t.op === ':') {
    const [x, y] = t.op === '×' ? [t.a, t.b] : [t.b, t.result];
    const m = Math.min(x, y), n = Math.max(x, y);
    if (m <= 1) return null;
    return { key: `mul:${m}x${n}`, label: `${m} × ${n}` };
  }
  const sp = splitTen(t);
  if (sp) {
    const u = t.a % 10;
    return { key: `ten:${t.op}:${u}:${t.b}`, label: t.op === '+' ? `${u} + ${t.b} (přes desítku)` : `${10 + u} − ${t.b} (přes desítku)` };
  }
  if (needsJump(t)) return { key: `jump:${t.op}`, label: t.op === '+' ? 'sčítání přes stovku' : 'odčítání přes stovku' };
  const pv = splitPlace(t);
  if (pv && splitTen({ a: pv.mid, b: pv.u, op: t.op })) return skillOf({ a: pv.mid, b: pv.u, op: t.op });
  return null;
}

function recordSkill(t, score) {
  const sk = skillOf(t);
  if (!sk) return;
  const s = S.skills[sk.key] || (S.skills[sk.key] = { label: sk.label, box: 0, due: 0, wrong: 0, right: 0 });
  const now = Date.now();
  if (score === 2) {
    s.right++;
    if (s.wrong) { s.box = Math.min(s.box + 1, 4); s.due = now + BOX_WAIT[s.box]; }
  } else {
    s.wrong++; s.box = 0; s.due = now;
  }
  s.last = now;
}

function dueSkills(mode) {
  const now = Date.now();
  return Object.entries(S.skills)
    .filter(([k, s]) => s.wrong && s.box < 4 && s.due <= now && (SKILL_MODES[k.split(':')[0]] || []).includes(mode))
    .filter(([k]) => !k.startsWith('mul:') || k.slice(4).split('x').some(v => S.settings.mulRows.includes(+v)))
    .sort((a, b) => a[1].box - b[1].box || b[1].wrong - a[1].wrong || Math.random() - 0.5)
    .map(([k]) => k);
}

/** Nový příklad na stejnou dovednost (7 × 8 → 8 × 7 nebo 56 : 7; 13 − 8 → 53 − 8). */
function genForSkill(key, mode) {
  const [kind, ...p] = key.split(':');
  if (kind === 'mul') {
    const [m, n] = p[0].split('x').map(Number);
    if (S.settings.mulDivision && Math.random() < 0.3) { const d = pick([m, n]); return makeTask('mul', ':', m * n, d); }
    return Math.random() < 0.5 ? makeTask('mul', '×', m, n) : makeTask('mul', '×', n, m);
  }
  if (kind === 'ten') {
    const op = p[0], u = +p[1], b = +p[2];
    const md = mode === 'addsub' ? 'addsub' : 'desitka';
    const max = Math.max(20, md === 'addsub' ? lim().addSubMax : lim().desitkaMax);
    return fromBank(md, x => x.kind === 'ten' && x.op === op && x.a % 10 === u && x.b === b && x.top <= max);
  }
  if (kind === 'jump') return fromBank('bonus', x => x.kind === 'jump' && x.op === p[0]);
  return null;
}

/* =========================================================
   VYSVĚTLENÍ (jak se to mělo spočítat)
   ========================================================= */
function tenFrames(t, sp) {
  const cells = [[], []];
  if (t.op === '+') {
    for (let i = 0; i < 10; i++) cells[0].push(i < t.a ? 'a' : 'b');
    for (let i = 0; i < 10; i++) cells[1].push(i < sp.p2 ? 'b' : '');
  } else {
    for (let i = 0; i < 10; i++) cells[0].push(i >= 10 - sp.p2 ? 'a x' : 'a');
    for (let i = 0; i < 10; i++) cells[1].push(i < sp.p1 ? 'a x' : '');
  }
  const frame = c => `<div class="frame">${c.map(k => `<i class="${k}"></i>`).join('')}</div>`;
  return `<div class="frames">${frame(cells[0])}${frame(cells[1])}</div>`;
}

function explainCrossing(t, sp) {
  const o = OPS[t.op];
  const L = [];
  if (t.op === '+') {
    L.push(`Číslo <b>${t.b}</b> rozdělíme na <b>${sp.p1}</b> a <b>${sp.p2}</b>.`);
    L.push(`Nejdřív doplníme do ${sp.mid}: <b>${t.a} + ${sp.p1} = ${sp.mid}</b>`);
    L.push(`Pak přičteme zbytek: <b>${sp.mid} + ${sp.p2} = ${t.result}</b>`);
  } else {
    L.push(`Číslo <b>${t.b}</b> rozdělíme na <b>${sp.p1}</b> a <b>${sp.p2}</b>.`);
    L.push(`Nejdřív odečteme ${sp.p1}, ať jsme na ${sp.mid}: <b>${t.a} − ${sp.p1} = ${sp.mid}</b>`);
    L.push(`Pak odečteme zbytek: <b>${sp.mid} − ${sp.p2} = ${t.result}</b>`);
  }
  L.push(`<span class="chain">${t.a} ${o} ${t.b} = ${t.a} ${o} ${sp.p1} ${o} ${sp.p2} = ${sp.mid} ${o} ${sp.p2} = ${t.result}</span>`);
  if ((t.op === '+' && t.a + t.b <= 20) || (t.op === '-' && t.a <= 20)) L.push(tenFrames(t, sp));
  return L;
}

function explainMul(a, b, res) {
  const [m, n] = a <= b ? [a, b] : [b, a];
  const L = [];
  if (a !== m) L.push(`Pořadí nevadí: ${a} × ${b} je totéž jako ${m} × ${n}.`);
  if (m === 1) L.push(`Krát jedna se číslo nemění: <b>${a} × ${b} = ${res}</b>`);
  else if (n === 10) L.push(`Krát deset = přidáme nulu: <b>${m} × 10 = ${m * 10}</b>`);
  else if (m === 2) L.push(`Dvakrát ${n} je ${n} + ${n} = <b>${res}</b>`);
  else if (m <= 4) {
    L.push(`${m} × ${n} je ${m}krát ${n}: <b>${Array(m).fill(n).join(' + ')} = ${res}</b>`);
    if (m === 4) L.push(`<span class="alt">Nebo dvakrát zdvojnásobíme: ${n} + ${n} = ${2 * n} a ${2 * n} + ${2 * n} = ${res}</span>`);
  } else if (m === 5) {
    L.push(`5 × ${n} je polovina z 10 × ${n} = ${10 * n}. <b>Polovina z ${10 * n} je ${res}.</b>`);
    L.push(`<span class="alt">Nebo sčítáním: ${Array(5).fill(n).join(' + ')} = ${res}</span>`);
  } else if (n === 9) {
    L.push(`${m} × 9 je skoro ${m} × 10, jen o jedno ${m} méně:`);
    L.push(`<b>${m} × 10 − ${m} = ${10 * m} − ${m} = ${res}</b>`);
  } else {
    L.push(`Rozdělíme ${m} na 5 a ${m - 5}: 5 × ${n} = ${5 * n} a ${m - 5} × ${n} = ${(m - 5) * n}`);
    L.push(`<b>${5 * n} + ${(m - 5) * n} = ${res}</b>`);
  }
  if (n === 9 && m >= 3 && m <= 5) L.push(`<span class="alt">Nebo: ${m} × 10 − ${m} = ${10 * m} − ${m} = ${res}</span>`);
  return L;
}

/** Přechod přes stovku, který by „po částech“ byl těžký (275 + 95, 410 − 25, 316 − 40). */
function needsJump(t) {
  if ((t.op !== '+' && t.op !== '-') || t.b < 10 || t.b % 100 === 0) return false;
  const a2 = t.a % 100, b2 = t.b % 100;
  return t.op === '+' ? a2 + b2 >= 100 : a2 < b2;
}

/** Skok přes stovku: nejdřív na kulatou stovku, pak zbytek (275 + 95 → 300 → 370, 315 − 90 → 300 → 225). */
function jumpSteps(t) {
  if (t.jumps) return t.jumps;
  if (!needsJump(t)) return null;
  const go = (x, d) => (t.op === '+' ? x + d : x - d);
  const r = t.a % 100, d1 = t.op === '+' ? 100 - r : r;
  if (!r || d1 >= t.b) return null;
  return [[t.a, d1, go(t.a, d1)], [go(t.a, d1), t.b - d1, go(t.a, t.b)]];
}

function explainAddSub(t) {
  const L = [];
  const o = OPS[t.op], plus = t.op === '+', verb = plus ? 'přičteme' : 'odečteme';
  const sp = splitTen(t);
  if (sp) return explainCrossing(t, sp);
  const pv = splitPlace(t);
  const js = jumpSteps(t);
  if (js && js.length > 1) {
    L.push(`Skočíme na kulatou stovku: <b>${[t.a, ...js.map(s => s[2])].join(' → ')}</b>`);
    for (const [from, d, to] of js) L.push(`${from} ${o} ${d} = <b>${to}</b>`);
    L.push(`<span class="chain">${t.a} ${o} ${t.b} = ${t.a} ${o} ${js.map(s => s[1]).join(` ${o} `)} = ${t.result}</span>`);
    const same = pv && js.length === 2 && js[0][1] === pv.big && js[1][1] === pv.u;
    if (pv && !same) L.push(`<span class="alt">Nebo po částech: ${t.a} ${o} ${pv.big} ${o} ${pv.u} = ${pv.mid} ${o} ${pv.u} = ${t.result}</span>`);
    return L;
  }
  if (pv) {
    L.push(`Číslo <b>${t.b}</b> rozdělíme na <b>${pv.big}</b> a <b>${pv.u}</b>.`);
    L.push(`Nejdřív ${verb} ${pv.big}: ${t.a} ${o} ${pv.big} = <b>${pv.mid}</b>`);
    const inner = splitTen({ a: pv.mid, b: pv.u, op: t.op });
    L.push(`Pak ${verb} ${pv.u}: ${pv.mid} ${o} ${pv.u} = <b>${t.result}</b>` +
      (inner ? ` <small>(přes desítku: ${pv.mid} ${o} ${inner.p1} ${o} ${inner.p2} = ${inner.mid} ${o} ${inner.p2})</small>` : ''));
    L.push(`<span class="chain">${t.a} ${o} ${t.b} = ${t.a} ${o} ${pv.big} ${o} ${pv.u} = ${pv.mid} ${o} ${pv.u} = ${t.result}</span>`);
    return L;
  }
  if (t.b < 10) {
    const u = t.a % 10, ur = plus ? u + t.b : u - t.b;
    if (ur === 10) L.push(`${u} + ${t.b} = 10, takže doplníme přesně do desítky.`);
    else if (ur === 0) L.push(`${u} − ${t.b} = 0, jednotky zmizí a zůstanou celé desítky.`);
    else L.push(`Stačí počítat jednotky: ${u} ${o} ${t.b} = ${ur}. Desítky se nemění.`);
  } else if (t.b % 100 === 0) {
    const hs = t.b / 100;
    L.push(`${plus ? 'Přičítáme' : 'Odečítáme'} jen ${hs} ${plural(hs, ['stovku', 'stovky', 'stovek'])}, desítky a jednotky zůstanou stejné.`);
  } else {
    const ta = Math.floor(t.a / 10), tb = t.b / 10, tr = plus ? ta + tb : ta - tb;
    L.push(`Počítáme v desítkách: ${ta} ${o} ${tb} = ${tr} ${plural(tr, ['desítka', 'desítky', 'desítek'])}.` +
      (t.a % 10 ? ` Jednotky (${t.a % 10}) zůstanou.` : ''));
  }
  L.push(`<b>${t.a} ${o} ${t.b} = ${t.result}</b>`);
  return L;
}

function explain(t) {
  if (t.mode === 'clock') return [CLOCK.why(t.clock.lvl, t.a, t.b)];
  const L = [];
  if (t.mode === 'word') L.push(`Počítáme: <b>${t.a} ${OPS[t.op]} ${t.b} = ${t.result}</b>`);
  if (t.op === '+' || t.op === '-') return L.concat(explainAddSub(t));
  if (t.op === '×') return L.concat(explainMul(t.a, t.b, t.result));
  // dělení
  L.push(`Hledáme, kolikrát se ${t.b} vejde do ${t.a}.`);
  L.push(`Protože <b>${t.result} × ${t.b} = ${t.a}</b>, je <b>${t.a} : ${t.b} = ${t.result}</b>.`);
  return L.concat(explainMul(t.result, t.b, t.a).slice(t.result > t.b ? 1 : 0));
}

function hint(t) {
  if (t.mode === 'clock') {
    return t.clock.lvl === 3 && !t.clock.rev
      ? '💡 Velká ručička ukazuje minuty (každé číslo je 5 minut), malá hodiny. A je ráno, nebo odpoledne?'
      : '💡 Velká ručička ukazuje minuty, malá hodiny. Když je malá mezi dvěma čísly, platí to menší.';
  }
  const sp = splitTen(t);
  if (sp && t.op === '+') return `💡 Kolik chybí od ${t.a} do ${sp.mid}? Pak přičti zbytek.`;
  if (sp && t.op === '-') return `💡 Nejdřív odečti ${sp.p1}, ať jsi na ${sp.mid}. Pak odečti zbytek.`;
  const pv = splitPlace(t);
  const verb = t.op === '+' ? 'přičti' : 'odečti';
  if (t.rozklad === 'pv') {
    return `💡 ${t.b} = ${pv.big} + ${pv.u}. Nejdřív ${verb} ${pv.big}: ${t.a} ${OPS[t.op]} ${pv.big} = ? Potom ${verb} ${pv.u}.`;
  }
  const js = jumpSteps(t);
  if (js && js.length > 1) return `💡 Skoč na kulatou stovku: ${[t.a, ...js.slice(0, -1).map(s => s[2])].join(' → ')} → ?`;
  if (pv) return `💡 Rozděl ${t.b} na ${pv.big} a ${pv.u}. Nejdřív ${verb} ${pv.big}.`;
  if (t.op === '+' || t.op === '-') return t.b >= 10 ? '💡 Počítej jen se stovkami a desítkami, jednotky se nemění.' : '💡 Podívej se na jednotky.';
  if (t.op === '×') {
    const m = Math.min(t.a, t.b), n = Math.max(t.a, t.b);
    if (n === 10) return '💡 Krát deset – stačí přidat nulu.';
    if (n === 9 && m > 1) return `💡 Zkus ${m} × 10 a uber ${m}.`;
    if (m === 5) return `💡 Zkus 10 × ${n} a vezmi polovinu.`;
    return m >= 6 ? `💡 Zkus 5 × ${n} a přidej ještě ${m - 5} × ${n}.` : `💡 Sčítej ${n} pořád dokola (${m}×).`;
  }
  return `💡 Které číslo krát ${t.b} dá ${t.a}?`;
}

/* =========================================================
   OBRAZOVKY
   ========================================================= */
function show(id) {
  if (!kid()) id = 'welcome';   // bez rodinného účtu se nepočítá: nejdřív přihlásí rodič
  $$('.screen').forEach(s => { s.hidden = s.id !== id; });
  if (id !== 'game' && G) stopTimer();
  if ('speechSynthesis' in window) speechSynthesis.cancel();
  if (id === 'home') renderHome();
  if (id === 'album') renderAlbum();
  if (id === 'welcome') renderPicker();
  window.scrollTo(0, 0);
}

function renderHome() {
  $('#kidName').textContent = S.settings.name || 'Hugo';
  $('#homeMoney').textContent = kcNum(S.money);
  $('#homeVideo').textContent = shortTime(S.video);
  $('#homeGame').textContent = shortTime(S.game);
  renderStreak();
  $('#homeStickers').textContent = Object.keys(S.stickers).length;
  $('#homeVouchers').textContent = S.vouchers.filter(v => !v.used).length;
  const cars = CARS.filter(c => S.cars[c.id]).length;
  $('#homeCars').textContent = cars;
  $('#homeCarsWord').textContent = plural(cars, ['auto', 'auta', 'aut']);
  $('#addsubSub').textContent = `do ${lim().addSubMax}`;
  $$('.mode-badge').forEach(x => x.remove());
  $$('.mode.bonus-glow').forEach(x => x.classList.remove('bonus-glow'));
  const db = dailyBonus();
  const tile = db.left > 0 && $(`.modes [data-mode="${db.mode}"]`);
  const bar = $('#dayBonusBar');
  bar.hidden = !tile;
  if (tile) {
    tile.classList.add('bonus-glow');
    tile.insertAdjacentHTML('beforeend', `<span class="mode-badge">⭐ Dnes bonus 🧩 ${db.left}×</span>`);
    bar.innerHTML = `<span>⭐ <b>Dnešní bonus: ${esc(playName(db.mode))}</b><br><small>Za ${db.left === 1 ? 'další kolo' : `${db.left} kola`} dostaneš navíc dílek auta 🧩</small></span>` +
      `<button class="btn btn-primary" type="button" data-mode="${db.mode}">Hrát ▶</button>`;
  }
  markLocks($('#home'), 'mode');
  renderKidSwitch();
  showUnlocks();
  backfillLevels();
}

/* =========================================================
   HRA
   ========================================================= */
let G = null;

function startGame(mode, target = null) {
  const word = pickWord();
  const letters = [...word].filter(ch => ch !== ' ');
  G = {
    mode, word, letters, target,
    tasks: buildRound(mode, letters.length),
    idx: 0, results: [], attempt: 1,
    values: [], locked: [], active: 0, phase: 'answer', timer: null,
  };
  show('game');
  nextTask();
}

const cur = () => G.tasks[G.idx];
const stars = () => G.results.reduce((s, r) => s + r.score, 0);

function renderPath() {
  $('#path').innerHTML = G.tasks.map((_, i) => {
    const r = G.results[i];
    let cls = 'step', label = '';
    if (r) {
      cls += r.score === 2 ? ' s2' : r.score === 1 ? ' s1' : ' s0';
      label = r.score ? esc(G.letters[i]) : '?';
    } else if (i === G.idx) { cls += ' cur'; label = i + 1; } else label = i + 1;
    return `<span class="${cls}">${label}</span>`;
  }).join('') + '<span class="step chest-step">🎁</span>';
  $('#score').textContent = `⭐ ${stars()}`;
}

function nextTask() {
  G.t0 = performance.now();
  G.attempt = 1; G.values = []; G.locked = []; G.active = 0; G.phase = 'answer';
  renderPath();
  renderTask();
  $('#msg').textContent = ''; $('#msg').className = 'msg';
  $('#solution').hidden = true;
  $('#keypad').classList.remove('disabled');
  startTimer();
}

function renderTask() {
  const t = cur();
  const box = i => `<span class="box" data-i="${i}"></span>`;
  const o = OPS[t.op];
  const n = v => `<span class="n">${v}</span>`, op = v => `<span class="op">${v}</span>`;
  let html;
  const brk = '<span class="brk"></span>';
  const auto = id => `<span class="auto" id="${id}"></span>`;
  if (t.rozklad === 'ten') {
    html = `${n(t.a)}${op(o)}${n(t.b)}${brk}${op('=')}${n(t.a)}${op(o)}${box(0)}${op(o)}${box(1)}${brk}` +
      `${op('=')}${auto('autoMid')}${op(o)}${auto('autoP2')}${op('=')}${box(2)}`;
    $('#taskHelp').textContent = t.op === '+' ? 'Doplň do desítky, pak přičti zbytek.' : 'Odečti do desítky, pak odečti zbytek.';
  } else if (t.rozklad === 'pv') {
    html = `${n(t.a)}${op(o)}${n(t.b)}${brk}${op('=')}${n(t.a)}${op(o)}${box(0)}${op(o)}${box(1)}${brk}` +
      `${op('=')}${box(2)}${op(o)}${auto('autoP2')}${op('=')}${box(3)}`;
    $('#taskHelp').textContent = `Rozděl ${t.b} na desítky a jednotky. Nejdřív ${t.op === '+' ? 'přičti' : 'odečti'} desítky, pak jednotky.`;
  } else if (t.rozklad === 'jump') {
    const k = t.jumps.length;
    html = `${n(t.a)}${op(o)}${n(t.b)}${brk}${op('=')}${n(t.a)}` +
      t.jumps.map((_, i) => `${op(o)}${box(i)}`).join('') + `${brk}${op('=')}${box(k)}` +
      `${brk}<span class="stops" id="stops"></span>`;
    $('#taskHelp').textContent = `Skoč přes stovku: nejdřív ${t.op === '+' ? 'přičti' : 'odečti'} jen tolik, abys byl na celé stovce, pak zbytek.`;
  } else if (t.mode === 'clock') {
    html = clockTaskHtml(t);
    $('#taskHelp').textContent = '';
  } else if (t.mode === 'word') {
    html = `${op('=')}${box(0)}`;
    $('#taskHelp').textContent = '';
  } else {
    html = `${n(t.a)}${op(o)}${n(t.b)}${op('=')}${box(0)}`;
    $('#taskHelp').textContent = '';
  }
  const story = $('#story');
  if (t.mode === 'word') {
    const text = storyText(t);
    story.hidden = false;
    story.innerHTML = `<p>${esc(text)}</p>${S.settings.readAloud ? '<button class="speak" aria-label="Přečíst nahlas">🔊</button>' : ''}`;
    if (S.settings.readAloud) $('.speak', story).onclick = () => speak(text);
  } else story.hidden = true;
  $('#task').innerHTML = html;
  $('#task').classList.toggle('clock-mode', t.mode === 'clock');
  $('#keypad').hidden = t.mode === 'clock';
  $('#game').classList.toggle('no-keypad', t.mode === 'clock');
  $('#task').classList.toggle('long', !!t.rozklad);
  $('#task').classList.toggle('longer', t.rozklad === 'jump' && t.jumps.length > 3);
  $$('#task .box').forEach(b => b.addEventListener('click', () => {
    if (G.phase !== 'answer' || G.locked[+b.dataset.i]) return;
    G.active = +b.dataset.i; updateBoxes();
  }));
  $('#attempt').textContent = t.review ? '🔁 Tohle ti minule nešlo' : '';
  updateBoxes();
}

function clockTaskHtml(t) {
  const c = t.clock, lvl = c.lvl;
  if (c.rev) {
    return `<p class="clock-ask">Které hodiny ukazují <b class="clock-target">${esc(CLOCK.label(lvl, c.h, c.m))}</b>?</p>
      <div class="clock-opts faces">${c.opts.map(([h, m]) => `<button class="clock-opt face" type="button" data-choice="${CLOCK.digital(h, m)}">${CLOCK.svg(h, m, true)}</button>`).join('')}</div>`;
  }
  return `<p class="clock-ask">${lvl === 3 ? `${CLOCK.dayPart(c.h)}. ` : ''}Kolik je hodin?</p>
    <div class="clock-face">${CLOCK.svg(c.h, c.m)}</div>
    <div class="clock-opts">${c.opts.map(([h, m]) => `<button class="btn clock-opt" type="button" data-choice="${CLOCK.digital(h, m)}">${esc(CLOCK.label(lvl, h, m))}</button>`).join('')}</div>`;
}
function chooseClock(v) {
  if (!G || G.phase !== 'answer' || $('#game').hidden || cur().mode !== 'clock') return;
  G.choice = v;
  evaluate(false);
}
function markClock(right) {
  const t = cur();
  $$('#task .clock-opt').forEach(b => {
    if (b.dataset.choice === G.choice && b.dataset.choice !== t.result) { b.classList.add('wrong'); b.disabled = true; }
    if (right && b.dataset.choice === t.result) b.classList.add('right');
  });
}

function updateBoxes() {
  $$('#task .box').forEach(b => {
    const i = +b.dataset.i;
    b.textContent = G.values[i] || '';
    b.classList.toggle('active', G.phase === 'answer' && i === G.active && !G.locked[i]);
    b.classList.toggle('locked', !!G.locked[i]);
  });
  // Mezikrok rozkladu: 43 − 3 − 5 → „40 − 5“ dopočítané z toho, co dítě napsalo
  const t = cur();
  if (t.rozklad === 'jump') {
    // zastávky: 275 → 280 → 300 → ? (poslední zastávku = výsledek píše dítě)
    let at = t.a, ok = true;
    const stops = [`<b>${t.a}</b>`];
    for (let i = 0; i < t.jumps.length - 1; i++) {
      const v = G.values[i];
      if (ok && v) { at = t.op === '+' ? at + +v : at - +v; stops.push(`<b class="filled">${at}</b>`); }
      else { ok = false; stops.push('<b>…</b>'); }
    }
    stops.push('<b>?</b>');
    $('#stops').innerHTML = stops.join(' → ');
  } else if (t.rozklad) {
    const v0 = G.values[0], v1 = G.values[1];
    const p2 = $('#autoP2');
    p2.textContent = v1 || '';
    p2.classList.toggle('filled', !!v1);
    const mid = $('#autoMid'); // jen u přes desítku; u desítek a jednotek mezivýsledek píše dítě
    if (mid) {
      mid.textContent = v0 ? (t.op === '+' ? t.a + +v0 : t.a - +v0) : '';
      mid.classList.toggle('filled', !!v0);
    }
  }
}

function timeFor(t) {
  if (t.mode === 'bonus') return 0; // bonusové příklady nemají časovač
  if (t.mode === 'clock' && S.settings.timeLimit) return S.settings.timeLimit * 1.5 * 1000;
  const base = S.settings.timeLimit;
  if (!base) return 0;
  const k = t.rozklad === 'jump' ? Math.max(2, t.expected.length / 2) : t.rozklad === 'pv' ? 2 : t.rozklad ? 1.5 : 1;
  return base * k * (t.mode === 'word' ? 2 : 1) * 1000;
}

function startTimer() {
  stopTimer();
  const total = timeFor(cur());
  const bar = $('#timer'), fill = $('#timerFill');
  bar.classList.toggle('off', !total);
  if (!total) return;
  const end = performance.now() + total;
  fill.style.width = '100%';
  fill.className = 'timer-fill';
  G.timer = setInterval(() => {
    const left = end - performance.now();
    const f = Math.max(0, left / total);
    fill.style.width = (f * 100) + '%';
    fill.classList.toggle('warn', f < 0.3);
    if (left <= 0) { stopTimer(); onTimeout(); }
  }, 100);
}
function stopTimer() { if (G && G.timer) { clearInterval(G.timer); G.timer = null; } }

function onKey(k) {
  if (!G || G.phase !== 'answer' || $('#game').hidden || cur().mode === 'clock') return;
  const i = G.active;
  if (/^\d$/.test(k)) {
    if (G.locked[i]) return;
    const v = G.values[i] || '';
    if (v.length >= 4) return;
    G.values[i] = v === '0' ? k : v + k;
    SFX.tap();
  } else if (k === 'back') {
    const v = G.values[i] || '';
    if (v && !G.locked[i]) G.values[i] = v.slice(0, -1);
    else moveActive(-1);
  } else if (k === 'next') {
    moveActive(1);
  } else if (k === 'ok') {
    submit(); return;
  }
  updateBoxes();
}

function moveActive(dir) {
  const n = cur().expected.length;
  for (let s = 1; s <= n; s++) {
    const j = (G.active + dir * s + n * 2) % n;
    if (!G.locked[j]) { G.active = j; return; }
  }
}

function submit() {
  const t = cur();
  const n = t.expected.length;
  const empty = [...Array(n).keys()].filter(i => !G.locked[i] && !G.values[i]);
  if (empty.includes(n - 1)) {
    // OK funguje jako „další okénko“, dokud není napsaný výsledek (rozklad je pomůcka, výsledek stačí)
    const after = empty.find(i => i > G.active);
    G.active = after !== undefined ? after : empty[0];
    updateBoxes();
    if (G.values[G.active] === undefined || G.values[G.active] === '') {
      $('#task').classList.remove('shake'); void $('#task').offsetWidth; $('#task').classList.add('shake');
    }
    return;
  }
  evaluate(false);
}

/** Co je v okénkách dobře. Rozklad se uzná jakýkoli, který dává dohromady druhé číslo (15 + 75 i 10 + 80). */
function judge(t) {
  const num = i => (G.values[i] ? parseInt(G.values[i], 10) : null);
  const last = t.expected.length - 1;
  const ok = t.expected.map((e, i) => num(i) === e);
  ok[last] = num(last) === t.result;
  if (t.rozklad) {
    const nParts = t.rozklad === 'pv' ? 2 : last;
    const parts = [...Array(nParts).keys()].map(num);
    const good = parts.every(x => x > 0) && parts.reduce((a, x) => a + x, 0) === t.b;
    for (let i = 0; i < nParts; i++) ok[i] = good;
    // když celek nesedí, aspoň první skok na kulaté číslo (275 + 25 → 300) zůstane uznaný
    const land = t.rozklad === 'jump' ? 100 : 10;
    if (!good && parts[0] > 0 && parts[0] < t.b) ok[0] = t.rozklad === 'pv' ? parts[0] === t.b - t.b % 10 : (t.op === '+' ? t.a + parts[0] : t.a - parts[0]) % land === 0;
    if (t.rozklad === 'pv') ok[2] = parts[0] > 0 && num(2) === (t.op === '+' ? t.a + parts[0] : t.a - parts[0]);
  }
  return ok;
}

function evaluate(timeout) {
  const t = cur();
  if (t.mode === 'clock') {
    const ok = [!timeout && G.choice === t.result];
    markClock(ok[0]);
    return ok[0] ? onCorrect(ok) : onWrong(ok, timeout);
  }
  const ok = judge(t);
  // správný výsledek stačí, i bez rozkladu
  if (!timeout && ok[ok.length - 1]) return onCorrect(ok);
  onWrong(ok, timeout);
}

function onTimeout() { evaluate(true); }

function markBoxes(ok) {
  $$('#task .box').forEach(b => {
    const i = +b.dataset.i;
    b.classList.remove('good', 'bad');
    if (G.values[i] && ok[i] !== undefined) b.classList.add(ok[i] ? 'good' : 'bad');
  });
}

const PRAISE = ['Výborně!', 'Super!', 'Paráda!', 'Správně!', 'Bomba!', 'Jsi borec!', 'Skvělé!', 'Přesně tak!'];

function onCorrect(ok) {
  stopTimer();
  const score = G.attempt === 1 ? 2 : 1;
  G.phase = 'feedback';
  markBoxes(ok.map(x => x || undefined)); // špatně rozložené necháme bez barvy, výsledek platí
  updateBoxes();
  const msg = $('#msg');
  msg.className = 'msg good';
  msg.innerHTML = score === 2
    ? `${pick(PRAISE)} Písmenko <b class="letter">${esc(G.letters[G.idx])}</b> ⭐⭐`
    : `Správně napodruhé! Písmenko <b class="letter">${esc(G.letters[G.idx])}</b> ⭐`;
  SFX.ok();
  record(score);
  setTimeout(advance, 1300);
}

function onWrong(ok, timeout) {
  stopTimer();
  const t = cur();
  const msg = $('#msg');
  if (G.attempt === 1) {
    G.attempt = 2;
    G.phase = 'feedback';
    markBoxes(ok);
    msg.className = 'msg bad';
    msg.textContent = timeout ? '⏰ Čas vypršel! Máš ještě jeden pokus.' : 'To není ono. Zkus to ještě jednou!';
    SFX.wrong();
    setTimeout(() => {
      if (!G || G.phase !== 'feedback') return;
      t.expected.forEach((_, i) => {
        if (ok[i] && G.values[i]) G.locked[i] = true; else G.values[i] = '';
      });
      $$('#task .box').forEach(b => b.classList.remove('bad'));
      G.active = t.expected.findIndex((_, i) => !G.locked[i]);
      if (G.active < 0) G.active = 0;
      G.phase = 'answer';
      $('#attempt').textContent = '2. pokus';
      msg.className = 'msg';
      msg.textContent = S.settings.hints ? hint(t) : '';
      updateBoxes();
      startTimer();
    }, 1400);
  } else {
    G.phase = 'solution';
    markBoxes(ok);
    updateBoxes();
    record(0);
    SFX.fail();
    msg.className = 'msg bad';
    msg.textContent = timeout ? '⏰ Čas vypršel. Podívej se, jak na to:' : 'Ani napodruhé to nevyšlo. Podívej se, jak na to:';
    const sol = $('#solution');
    if (t.mode === 'clock') markClock(true);
    const right = t.mode === 'clock' ? `<b>${esc(CLOCK.label(t.clock.lvl, t.a, t.b))}</b>` : t.rozklad
      ? `${t.a} ${OPS[t.op]} ${t.b} = <b>${t.result}</b>`
      : `${t.mode === 'word' ? '' : `${t.a} ${OPS[t.op]} ${t.b} `}= <b>${t.result}</b>`;
    sol.innerHTML = `<div class="right">${right}</div>` +
      explain(t).map(l => l.startsWith('<div') ? l : `<p>${l}</p>`).join('') +
      `<button class="btn btn-primary" id="btnContinue">Rozumím, dál ➜</button>`;
    sol.hidden = false;
    $('#keypad').classList.add('disabled');
    $('#btnContinue').onclick = advance;
    sol.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
}

function record(score) {
  const t = cur();
  const ms = Math.min(performance.now() - G.t0, 5 * 60e3);
  G.results.push({ task: t, score, ms });
  S.stats.tasks++;
  recordSkill(t, score);
  const d = today();
  d.tasks++; if (score === 2) d.first++;
  if (score) { d.ms += ms; d.timed++; }
  if (score === 2) S.stats.first++; else if (score === 1) S.stats.second++; else S.stats.failed++;
  // fronta k opakování
  const raw = { mode: t.mode, op: t.op, a: t.a, b: t.b, result: t.result, key: t.key, tpl: t.tpl, thing: t.thing, bank: t.bank, clock: t.clock, label: t.label };
  const m = S.missed.find(x => x.task.key === t.key);
  if (score === 2) {
    if (m && --m.n <= 0) S.missed = S.missed.filter(x => x !== m);
  } else {
    if (m) m.n = Math.min(m.n + (score ? 1 : 2), 5);
    else S.missed.push({ task: raw, n: score ? 1 : 2 });
    const label = t.label || `${t.a} ${OPS[t.op]} ${t.b}`;
    S.errors[label] = (S.errors[label] || 0) + 1;
    if (S.missed.length > 80) S.missed.shift();
  }
  save();
  renderPath();
}

function advance() {
  if (!G) return;
  G.idx++;
  if (G.idx >= G.tasks.length) { if (G.single) finishBonus(); else finishRound(); }
  else nextTask();
}

/* =========================================================
   HESLO
   ========================================================= */
let PW = null;

function finishRound() {
  stopTimer();
  S.stats.rounds++;
  notePlay(G.mode);
  if (stars() >= G.tasks.length) noteDone(G.mode);   // aspoň polovina hvězdiček
  G.compare = roundCompare();
  save();
  PW = { typed: [], tries: 0 };
  show('password');
  const got = stars(), max = G.tasks.length * 2;
  $('#pwSummary').innerHTML = summaryHtml(got, max);
  // písmenka podle výsledků
  let li = 0;
  const chars = [...G.word];
  $('#pwEarned').innerHTML = chars.map(ch => {
    if (ch === ' ') return '<span class="gap"></span>';
    const r = G.results[li++];
    const cls = r.score === 2 ? 's2' : r.score === 1 ? 's1' : 's0';
    return `<span class="tile ${cls}">${r.score ? esc(ch) : '?'}</span>`;
  }).join('');
  const missing = G.results.filter(r => !r.score).length;
  $('#pwGuessLead').textContent = missing
    ? `${missing === 1 ? 'Jedno písmenko chybí' : `${missing} ${plural(missing, ['písmenko', 'písmenka', 'písmenek'])} chybí`} – zkus heslo uhodnout a napiš ho:`
    : 'Máš všechna písmenka! Napiš heslo:';
  $('#pwMsg').textContent = '';
  renderPwInput();
  renderLetterKb();
}

function renderPwInput() {
  let li = 0;
  $('#pwInput').innerHTML = [...G.word].map(ch => {
    if (ch === ' ') return '<span class="gap"></span>';
    const v = PW.typed[li] || '';
    const cls = li === PW.typed.length ? 'tile input cur' : 'tile input';
    li++;
    return `<span class="${cls}">${esc(v)}</span>`;
  }).join('');
}

function renderLetterKb() {
  const rows = ['QWERTZUIOP', 'ASDFGHJKL', 'YXCVBNM'];
  $('#letterKb').innerHTML = rows.map(r => `<div class="kb-row">${[...r].map(c => `<button data-l="${c}">${c}</button>`).join('')}</div>`).join('') +
    '<div class="kb-row"><button data-l="back" class="wide">⌫ Smazat</button><button data-l="ok" class="wide k-ok">Otevřít 🔓</button></div>';
}

function onLetter(l) {
  if (!PW || $('#password').hidden) return;
  if (l === 'back') PW.typed.pop();
  else if (l === 'ok') return checkPassword();
  else if (PW.typed.length < G.letters.length) { PW.typed.push(l); SFX.tap(); }
  renderPwInput();
}

function checkPassword() {
  if (PW.typed.length < G.letters.length) {
    $('#pwMsg').className = 'msg bad'; $('#pwMsg').textContent = 'Ještě nejsou všechna písmenka.';
    return;
  }
  if (norm(PW.typed.join('')) === norm(G.word)) {
    SFX.reward();
    return openReward(true);
  }
  PW.tries++;
  SFX.wrong();
  if (PW.tries >= 3) {
    $('#pwMsg').className = 'msg';
    $('#pwMsg').innerHTML = `Heslo bylo <b>${esc(G.word)}</b>. Truhla se otevírá…`;
    setTimeout(() => openReward(false), 2200);
  } else {
    $('#pwMsg').className = 'msg bad';
    $('#pwMsg').textContent = `Tohle heslo to není. Zkus to znovu (${3 - PW.tries}×).`;
    PW.typed = [];
    renderPwInput();
  }
}

function summaryHtml(got, max) {
  const first = G.results.filter(r => r.score === 2).length;
  const second = G.results.filter(r => r.score === 1).length;
  const fail = G.results.filter(r => r.score === 0).length;
  return `<div class="stars-big">⭐ ${got} / ${max}</div>
    <div class="breakdown"><span>napoprvé ${first}</span><span>napodruhé ${second}</span><span>nevyšlo ${fail}</span></div>`;
}

/* =========================================================
   ODMĚNA
   ========================================================= */
function openReward(guessed) {
  show('reward');
  const got = stars(), max = G.tasks.length * 2;
  $('#rewardTitle').textContent = guessed ? 'Heslo platí! 🎉' : 'Došel jsi až k dárku!';
  $('#summary').innerHTML = summaryHtml(got, max) + (G.compare ? `<div class="compare-list">${G.compare}</div>` : '');
  const chest = $('#chest');
  chest.hidden = false; chest.className = 'chest';
  $('#chestHint').hidden = false;
  $('#rewardBody').hidden = true;
  $('#rewardActions').hidden = true;
  $('#bonusOffer').hidden = true;
  $('#confetti').innerHTML = '';
  chest.onclick = () => {
    chest.onclick = null;
    chest.classList.add('opening');
    SFX.tap();
    setTimeout(() => revealReward(got, max), 1100);
  };
}

function chooseRewardType() {
  const rw = S.settings.rewards;
  const opts = [];
  // čas jen dokud není vybraný denní strop; pak padají jiné odměny
  for (const k of Object.keys(BANKS)) if (rw[k] && S.settings[BANKS[k].max] > 0 && (!BANKS[k].time || timeLeftToday() > 0)) opts.push([k, 1]);
  if (rw.sticker) opts.push(['sticker', 1.3]);
  if (rw.picture) opts.push(['picture', 1]);
  if (rw.puzzle) opts.push(['puzzle', 1]);
  if (rw.riddle) opts.push(['riddle', 0.8]);
  if (rw.voucher && S.settings.vouchers.length) opts.push(['voucher', 0.7]);
  if (!opts.length) return 'sticker';
  let x = Math.random() * opts.reduce((s, o) => s + o[1], 0);
  for (const [k, w] of opts) { if ((x -= w) <= 0) return k; }
  return opts[0][0];
}

function stickerTier(r) { return r === 1 ? 'gold' : r >= 0.7 ? 'rare' : r >= 0.4 ? 'common' : null; }

function giveSticker(tier) {
  const pool = ALL_STICKERS.filter(s => s.tier === tier);
  const fresh = pool.filter(s => !S.stickers[s.id]);
  const s = fresh.length && Math.random() < 0.8 ? pick(fresh) : pick(pool);
  const isNew = !S.stickers[s.id];
  S.stickers[s.id] = (S.stickers[s.id] || 0) + 1;
  return { s, isNew };
}

function stickerCard(s, isNew) {
  return `<div class="sticker big ${s.tier}"><span>${s.emoji}</span><small>${s.name}</small></div>
    <p>${TIER_NAME[s.tier] === 'ZLATÁ' ? '<b>ZLATÁ</b>' : TIER_NAME[s.tier][0].toUpperCase() + TIER_NAME[s.tier].slice(1)} nálepka${isNew ? ' – <b>nová do sbírky!</b>' : ' (tuhle už máš)'}</p>`;
}

function revealReward(got, max) {
  const r = got / max;
  // hraje se o konkrétní rozdělané auto z garáže → odměnou jsou jeho dílky
  const type = G.target && S.partCars[G.target] && !S.cars[G.target] ? 'puzzle' : chooseRewardType();
  let html = '';
  let could = '';
  const perfect = r === 1;

  if (BANKS[type]) {
    const b = BANKS[type];
    const mx = S.settings[b.max];
    // plná částka jen za kolo celé napoprvé; jinak aspoň o krok míň (2 Kč max → 15/18 dá 1 Kč, ne 2)
    let full = roundKc(Math.round(mx * r / b.step) * b.step);
    if (!perfect && full >= mx) full = Math.max(0, roundKc(mx - b.step));
    const earned = b.time ? takeTime(full) : full;
    const capped = earned < full;
    G.rewardLog = `${b.icon} ${b.short(earned)}${b.what} (max ${b.short(mx)})`;
    S[type] = roundKc(S[type] + earned); S[type + 'Total'] = roundKc(S[type + 'Total'] + earned);
    html = `<div class="big-reward coin-pop">${b.icon}</div>
      <h3>${earned > 0 ? `Vyhrál jsi <b>${b.fmt(earned)}${b.what}</b>!` : 'Tentokrát nic 😕'}</h3>
      <p>${b.where} <b>${b.fmt(S[type])}</b>.${type === 'money' ? '' : ' Řekni tátovi nebo mámě, až je budeš chtít vybrat.'}</p>
      ${capped ? '<p class="note">⏳ Dnešní čas na YouTube a hraní je vybraný. Zítra zase!</p>' : ''}`;
    if (!perfect) {
      html += `<div class="compare">
        <div class="cmp-got"><small>Máš</small><b>${b.fmt(earned)}</b></div>
        <div class="cmp-could"><small>Mohl jsi mít</small><b>${b.fmt(mx)}</b></div></div>`;
      could = `Kdybys všechno spočítal napoprvé, měl bys <b>${b.fmt(mx)}${b.what}</b>. To je o <b>${b.fmt(mx - earned)} víc</b>!`;
    }
  }

  if (type === 'puzzle') {
    const res = givePuzzle(r, G.target);
    html = res.html;
    G.rewardLog = `🧩 ${res.got} ${plural(res.got, ['dílek', 'dílky', 'dílků'])} auta ${res.car.name}`;
    if (!perfect && !res.done) could = G.target ? `Kdybys všechno spočítal napoprvé, bylo by auto <b>celé tvoje</b>.`
      : res.got < 3 ? `Kdybys všechno spočítal napoprvé, dostal bys <b>3 dílky</b> auta.` : '';
  }

  if (type === 'riddle') {
    const n = perfect ? 2 : r >= 0.4 ? 1 : 0;
    const list = takeRiddles(n);
    html = n ? `<div class="big-reward">🤔</div><h3>${n === 2 ? 'Dvě hádanky' : 'Hádanka'} pro tebe!</h3>` +
      list.map((q, i) => `<div class="riddle"><p>${esc(q[0])}</p><button class="btn small" data-riddle="${i}">Ukaž odpověď</button><p class="answer" hidden>${esc(q[1])}</p></div>`).join('')
      : `<div class="big-reward">🙈</div><h3>Hádanka tentokrát utekla…</h3>`;
    G.rewardLog = `🤔 ${n} ${plural(n, ['hádanka', 'hádanky', 'hádanek'])}`;
    if (!perfect) could = `Kdybys všechno spočítal napoprvé, měl bys <b>${n ? 'ještě jednu hádanku navíc' : '2 hádanky'}</b>.`;
  }

  if (type === 'sticker') {
    const tier = stickerTier(r);
    if (tier) { const { s, isNew } = giveSticker(tier); html = stickerCard(s, isNew); }
    else html = `<div class="big-reward">🙈</div><h3>Nálepka tentokrát utekla…</h3>`;
    if (!perfect) could = `Kdybys všechno spočítal napoprvé, dostal bys <b>ZLATOU nálepku</b> ✨`;
  }

  if (type === 'picture') {
    // čím lepší kolo, tím větší šance na vzácné a legendární auto
    const car = pickCar(perfect ? { common: 3, rare: 4, legend: 3, mythic: 1 } : r >= 0.7 ? { common: 4, rare: 3, legend: 1, mythic: 0.3 } : { common: 5, rare: 2 });
    G.rewardLog = `🏎️ tajné auto ${car.name}${perfect ? ' (do garáže)' : ''}`;
    html = `<h3>Tajné auto!</h3>${carCard(car, { tiles: resultTiles() })}`;
    if (perfect) {
      const isNew = !S.cars[car.id];
      S.cars[car.id] = (S.cars[car.id] || 0) + 1;
      html += `<p>Celé auto! ${isNew ? `<b>${esc(car.name)} je teď v tvé garáži.</b> 🏁` : 'Tohle už v garáži máš.'}</p>`;
      delete S.partCars[car.id];
    } else {
      // napůl vyhrané auto jde do garáže po dílcích; o zbytek se dá hrát
      if (!S.cars[car.id]) {
        const before = (S.partCars[car.id] || []).length;
        const res = addPieces(car, Math.min(Math.round(r * 9), 8 - before));
        const have = res.have.length;
        if (have) html += `<p>🧩 Z auta máš <b>${have} z 9 dílků</b>. Najdeš ho v garáži a můžeš hrát o zbytek!</p>`;
        G.rewardLog += ` (${have}/9 dílků)`;
      }
      could = `Kdybys všechno spočítal napoprvé, viděl bys <b>celé auto</b> a ${esc(car.name)} by bylo <b>tvoje</b>.`;
    }
  }

  if (type === 'voucher') {
    const v = pick(S.settings.vouchers);
    const need = Math.ceil(max * 0.8);
    if (got >= need) {
      S.vouchers.push({ text: v, date: Date.now(), used: false });
      html = `<div class="voucher">🎟️ <b>POUKÁZKA</b><span>${esc(v)}</span></div><p>Ukaž ji tátovi nebo mámě! Najdeš ji ve sbírce.</p>`;
    } else {
      html = `<div class="voucher locked">🎟️ <b>POUKÁZKA</b><span>${esc(v)}</span></div>
        <h3>Ach jo! Na tuhle poukázku bylo potřeba aspoň ${need} ⭐ a ty máš ${got} ⭐.</h3>`;
      const tier = stickerTier(r);
      if (tier) { const { s, isNew } = giveSticker(tier); html += `<p>Aspoň nálepka pro útěchu:</p>${stickerCard(s, isNew)}`; }
      could = `Kdybys všechno spočítal napoprvé, poukázka by byla tvoje.`;
    }
  }

  if (!G.rewardLog) G.rewardLog = { sticker: '⭐ nálepka', picture: '🏎️ tajné auto', voucher: '🎟️ poukázka' }[type] || type;
  html += dayBonusHtml(r);
  if (perfect) html = `<div class="perfect">🌟 Všechno napoprvé! Plná odměna! 🌟</div>` + html;
  if (could) html += `<div class="could">🤔 ${could}<br><span>Příště to zkus napoprvé! 💪</span></div>`;
  html += goalHtml(got, max);
  if (!G.rewardLog) G.rewardLog = { sticker: '⭐ nálepka', picture: '🏎️ tajné auto', voucher: '🎟️ poukázka' }[type] || type;

  save();
  $('#chest').hidden = true;
  $('#chestHint').hidden = true;
  const body = $('#rewardBody');
  body.innerHTML = html;
  body.hidden = false;
  $('#rewardActions').hidden = false;
  SFX.reward();
  if (r >= 0.6) confetti(perfect ? 120 : 60);
  if (type === 'picture') revealTiles();
  if (type === 'puzzle') setTimeout(() => $$('#rewardBody .tile-cover.new').forEach((el, i) => setTimeout(() => el.classList.add('open'), i * 400)), 400);
  $$('#rewardBody [data-riddle]').forEach(b => b.onclick = () => { b.hidden = true; b.nextElementSibling.hidden = false; });
  syncSend(roundRow(got, max));
  offerBonus();
}

/* ---------- co hraje: záznam her, dnešní bonus a nabídka jiné hry ----------
   Každé dohrané kolo a hra (Desítky, Obchod…) se zapíše do dne (days[den].modes).
   Dnešní bonus: jeden režim, který poslední týden hrál nejméně; za první BONUS_ROUNDS kola v něm je
   dílek auta (nebo nálepka) navíc. Když hraje potřetí za sebou totéž, místo bonusového příkladu
   se nabídne jiná hra. */
const BONUS_MODES = ['desitka', 'addsub', 'mul', 'word', 'clock'];
const OTHER_GAMES = { tiles10: 'Desítky', tiles100: 'Stovky', shop20: 'Obchod', shop100: 'Velký obchod', shopmul: 'Tržnice', drive: 'Jízda', rocket: 'Raketa', code: 'Programátor' };
const BONUS_ROUNDS = 2;
const playName = k => MODE_NAME[k] || OTHER_GAMES[k] || ({ quartet: 'Autokvarteto' })[k] || k;   // quartet: zrušená hra, ve starých záznamech
function notePlay(key) {
  const d = today();
  d.modes = d.modes || {};
  d.modes[key] = (d.modes[key] || 0) + 1;
  S.playLog = [...S.playLog, key].slice(-10);
  save();
}
/* ---------- odemykání (pravidla v levels.js) ----------
   S.levels = { counts: { klíč: dohraná kola }, seen: [ids, o kterých už ví], back: true po dopočtu z historie }. */
const lvState = () => (S.levels = S.levels || { counts: {}, seen: [], back: false });
// dokud není dopočítaná historie ze serveru, nezamykat nic (kromě toho, co rodič zamkl ručně)
const isOpen = id => levelOpen(id, lvState().counts,
  lvState().back ? S.settings.unlocks : { ...S.settings.unlocks, all: true });
const lockText = id => levelMissingText(id, lvState().counts);
/** Dohrané kolo (aspoň polovina správně) v kartě / hře key. */
function noteDone(key) { const c = lvState().counts; c[key] = (c[key] || 0) + 1; save(); }
/** Nastavení rodiče jako strop, omezené tím, co je odemčené. */
function lim() {
  const s = S.settings;
  return {
    addSubMax: isOpen('addsub100') ? s.addSubMax : Math.min(20, s.addSubMax),
    desitkaMax: isOpen('desitka100') ? s.desitkaMax : 20,
    clockLevel: Math.min(s.clockLevel || 3, isOpen('clock3') ? 3 : isOpen('clock2') ? 2 : 1),
  };
}
// další úroveň uvnitř karty (jen pokud ji nastavení rodiče vůbec dovolí)
const NEXT_LEVEL = {
  desitka: () => (S.settings.desitkaMax > 20 ? ['desitka100'] : []),
  addsub: () => (S.settings.addSubMax > 20 ? ['addsub100'] : []),
  clock: () => ['clock2', 'clock3'].slice(0, Math.max(0, (S.settings.clockLevel || 3) - 1)),
};
function nextLevelNote(id) {
  const nx = (NEXT_LEVEL[id] ? NEXT_LEVEL[id]() : []).find(x => !isOpen(x));
  const t = nx && lockText(nx);
  return t ? `🔓 ${LEVEL[nx].name}: ${t}` : '';
}
/** Zámek na kartě: šedá karta s tím, co ještě chybí (nebo poznámka o další úrovni). */
function markLocks(root, attr) {
  $$(`[data-${attr}]`, root).forEach(b => {
    const id = b.dataset[attr], open = isOpen(id);
    b.classList.toggle('locked', !open);
    const old = b.querySelector('.lock-note'); if (old) old.remove();
    const note = open ? nextLevelNote(id) : `🔒 ${lockText(id) || 'zamčeno rodičem'}`;
    if (note) b.insertAdjacentHTML('beforeend', `<span class="lock-note">${esc(note)}</span>`);
  });
}
function lockedTap(el) {
  SFX.wrong();
  el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake');
}
/** Nově odemčené položky (oznámí se jednou). */
function showUnlocks() {
  const lv = lvState();
  if (!lv.back || $('.unlock-pop')) return;
  const fresh = LEVELS.filter(l => isOpen(l.id) && !lv.seen.includes(l.id));
  if (!fresh.length) return;
  lv.seen.push(...fresh.map(l => l.id)); save();
  const el = document.createElement('div');
  el.className = 'unlock-pop';
  el.innerHTML = `<div class="unlock-card"><div class="unlock-big">🔓</div><h3>Odemkl jsi!</h3>
    <ul>${fresh.map(l => `<li>${esc(l.name)}</li>`).join('')}</ul>
    <button class="btn btn-primary" type="button">Super! 🎉</button></div>`;
  el.querySelector('button').onclick = () => el.remove();
  document.body.appendChild(el);
  SFX.reward(); confetti(60);
}
// Jednou: dohraná kola z historie kol na serveru (kola se tam ukládají od připojení k rodinnému účtu).
const MODE_OF_NAME = [[/^Přes desítku/i, 'desitka'], [/^Sčítání/i, 'addsub'], [/násob/i, 'mul'], [/^Slovní/i, 'word'],
  [/hodin|ciferník/i, 'clock'], [/^Míchanice/i, 'mix'], [/^Bonus/i, 'bonus']];
let backfilling = false;
async function backfillLevels() {
  const lv = lvState();
  if (lv.back || backfilling || !kid()) return;
  backfilling = true;
  try {
    const counts = (await api('/api/device/round-counts', { token: kid().token })).counts || {};
    const sum = {};
    for (const [name, n] of Object.entries(counts)) {
      const m = MODE_OF_NAME.find(([re]) => re.test(name));
      if (m) sum[m[1]] = (sum[m[1]] || 0) + n;
    }
    for (const [k, n] of Object.entries(sum)) lv.counts[k] = Math.max(lv.counts[k] || 0, n);
    // Obchod se do historie nezapisoval; kdo už si v něm něco koupil nebo vydělal, hrál ho dost.
    if (S.shop && ((S.shop.owned || []).length || S.shop.cash)) lv.counts.shop20 = Math.max(lv.counts.shop20 || 0, 5);
    lv.seen = LEVELS.filter(l => isOpen(l.id)).map(l => l.id);   // co je odemčené hned, neoznamovat
    lv.back = true;
    save();
    if (!$('#home').hidden) renderHome();
  } catch (e) { /* bez připojení: zkusí se příště */ }
  finally { backfilling = false; }
}

function weekPlays() {
  const out = {};
  for (let i = 0; i < 7; i++) {
    const m = (S.days[dayKey(new Date(Date.now() - i * DAY))] || {}).modes || {};
    for (const [k, n] of Object.entries(m)) out[k] = (out[k] || 0) + n;
  }
  return out;
}
/** Režimy, které už někdy dohrál: bonus ho vrací k zanedbaným hrám, ne k těm, na které ještě nemá. */
function playedModes() {
  const seen = new Set([...S.playLog, ...Object.keys(S.lastRound)]);
  for (const d of Object.values(S.days)) for (const k of Object.keys(d.modes || {})) seen.add(k);
  return BONUS_MODES.filter(m => seen.has(m) && isOpen(m));
}
function dailyBonus() {
  const k = dayKey();
  const cur = S.dailyBonus;
  if (cur && !BONUS_MODES.includes(cur.mode)) cur.mode = null;   // stav ze serveru: jen známé režimy
  if (cur) cur.left = Math.max(0, Math.min(BONUS_ROUNDS, Math.floor(Number(cur.left)) || 0));
  if (!S.dailyBonus || S.dailyBonus.day !== k || !S.dailyBonus.mode) {
    const w = weekPlays(), was = S.dailyBonus && S.dailyBonus.day !== k && S.dailyBonus.mode;
    const known = playedModes();
    let cand = known.filter(m => m !== was);
    if (!cand.length) cand = known;
    const min = Math.min(...cand.map(m => w[m] || 0));
    S.dailyBonus = cand.length
      ? { day: k, mode: pick(cand.filter(m => (w[m] || 0) === min)), left: BONUS_ROUNDS }
      : { day: k, mode: null, left: 0 };
    save();
  }
  return S.dailyBonus;
}
/** Dílek auta (rozdělané auto má přednost), když už má všechna auta, nálepka. */
function bonusGift(r) {
  const rw = S.settings.rewards;
  const free = CARS.filter(c => !S.cars[c.id]);
  if ((rw.puzzle || rw.picture) && free.length) {
    const id = Object.keys(S.partCars).find(x => free.some(c => c.id === x)) || (S.puzzle && free.some(c => c.id === S.puzzle.id) ? S.puzzle.id : pick(free).id);
    const car = CARS.find(c => c.id === id);
    const res = addPieces(car, 1);
    return res.done ? `🏁 poslední dílek – ${esc(car.name)} je celé v garáži!` : `🧩 dílek auta ${esc(car.name)} (${res.have.length} z 9)`;
  }
  const { s } = giveSticker(r >= 0.8 ? 'rare' : 'common');
  return `📒 nálepka ${s.emoji} ${esc(s.name)}`;
}
/** Po kole: dnešní bonus, pokud se hrál bonusový režim. */
function dayBonusHtml(r) {
  const db = dailyBonus();
  if (G.mode !== db.mode || db.left <= 0 || G.target || r < 0.5) return '';
  db.left--;
  const txt = bonusGift(r);
  G.rewardLog += ' + ⭐ bonus dne';
  return `<div class="day-bonus">⭐ Dnešní bonus za ${esc(playName(db.mode))}: ${txt}${db.left ? `<br><small>Ještě ${db.left}× dnes.</small>` : ''}</div>`;
}
/** Hraje pořád totéž? Nabídni jinou hru (dnešní bonus, nebo co dlouho nehrál). */
function suggestOther() {
  const last = S.playLog.slice(-3);
  if (last.length < 3 || last.some(k => k !== G.mode)) return false;
  const db = dailyBonus(), w = weekPlays();
  let to, why;
  if (db.left > 0 && db.mode !== G.mode) { to = db.mode; why = 'dnes je tam bonus 🧩!'; }
  else {
    const all = [...BONUS_MODES, ...Object.keys(OTHER_GAMES)].filter(k => k !== G.mode && isOpen(k));
    const min = Math.min(...all.map(k => w[k] || 0));
    to = pick(all.filter(k => (w[k] || 0) === min));
    why = (w[to] || 0) ? 'dlouho jsi ji nehrál.' : 'tento týden jsi ji ještě nehrál.';
  }
  const box = $('#bonusOffer');
  box.innerHTML = `<b>🎲 Hraješ pořád ${esc(playName(G.mode))}.</b><span>Zkus taky <b>${esc(playName(to))}</b> – ${why}</span>` +
    `<button class="btn btn-primary" type="button" ${OTHER_GAMES[to] ? `data-play="${to}"` : `data-mode="${to}"`}>Zkusím ${esc(playName(to))} ➜</button>`;
  box.hidden = false;
  return true;
}

/* ---------- bonusový příklad po kole: těžší, bez časovače, odměna navíc ---------- */
const bonusAmount = k => (k === 'money' ? S.settings.bonusMoney : S.settings.bonusSec);

function offerBonus() {
  const box = $('#bonusOffer');
  box.hidden = true;
  if (G.mode !== 'bonus' && !G.single && suggestOther()) return;
  if (!S.settings.bonus || !isOpen('bonus') || G.mode === 'bonus' || Math.random() * 100 >= S.settings.bonusChance) return;
  const types = Object.keys(BANKS).filter(k => S.settings.rewards[k] && bonusAmount(k) > 0 && (!BANKS[k].time || timeLeftToday() >= bonusAmount(k)));
  if (!types.length) return;
  const type = pick(types), amount = bonusAmount(type), b = BANKS[type];
  box.innerHTML = `<b>⭐ Bonusový příklad!</b><span>Je těžší, ale nemá časovač. Když ho spočítáš, dostaneš navíc <b>${b.fmt(amount)}${b.what}</b>.</span>` +
    `<button class="btn btn-primary" id="btnBonus">Zkusím to! 💪</button>`;
  box.hidden = false;
  $('#btnBonus').onclick = () => startBonus(type, amount);
}

function startBonus(type, amount) {
  const prevMode = G.mode;
  G = {
    mode: 'bonus', prevMode, single: { type, amount }, word: '★', letters: ['★'],
    tasks: [prepare(genBonus())], idx: 0, results: [], attempt: 1,
    values: [], locked: [], active: 0, phase: 'answer', timer: null,
  };
  show('game');
  nextTask();
}

function finishBonus() {
  stopTimer();
  const { type, amount } = G.single, b = BANKS[type];
  const ok = G.results.length && G.results[0].score > 0;
  if (ok) { const got = b.time ? takeTime(amount) : amount; S[type] = roundKc(S[type] + got); S[type + 'Total'] = roundKc(S[type + 'Total'] + got); }
  G.rewardLog = ok ? `⭐ bonus ${b.short(amount)}${b.what}` : '⭐ bonus nevyšel';
  save();
  show('reward');
  $('#rewardTitle').textContent = ok ? 'Bonus je tvůj! 🎉' : 'Bonus tentokrát nevyšel';
  $('#summary').innerHTML = '';
  $('#chest').hidden = true; $('#chestHint').hidden = true; $('#bonusOffer').hidden = true;
  const body = $('#rewardBody');
  body.innerHTML = ok
    ? `<div class="big-reward">${b.icon}</div><h3>+ ${b.fmt(amount)}${b.what}</h3><p>${b.where} <b>${b.fmt(S[type])}</b>.</p>`
    : `<div class="big-reward">💪</div><h3>Nevadí, bonusové příklady jsou těžké.</h3><p>Příště to vyjde!</p>`;
  body.hidden = false;
  $('#rewardActions').hidden = false;
  if (ok) { SFX.reward(); confetti(80); }
  syncSend(roundRow(ok ? 2 : 0, 2));
  G.mode = G.prevMode; // „Hrát znovu“ pokračuje v tom, co hrál předtím
}

function sceneHtml(scene, withTiles) {
  const items = scene.items.map(([e, x, y, s]) =>
    `<span style="left:${x}%;top:${y}%;font-size:${s}cqw">${e}</span>`).join('');
  return `<div class="scene" style="background:${scene.bg}">${items}${withTiles ? resultTiles() : ''}</div>`;
}

/** Políčka přes obrázek: odkryté za napoprvé, rozmazané za napodruhé, zakryté za nevyšlo. */
function resultTiles() {
  let tiles = '';
  {
    const n = G.results.length;
    const cols = n <= 4 ? n : n <= 6 ? 3 : n <= 8 ? 4 : n <= 10 ? 5 : 4;
    const rows = Math.ceil(n / cols);
    const states = shuffle(G.results.map(r => r.score));
    while (states.length < cols * rows) states.push(2);
    tiles = `<div class="tiles" style="grid-template-columns:repeat(${cols},1fr);grid-template-rows:repeat(${rows},1fr)">` +
      states.map(s => `<div class="tile-cover" data-s="${s}">?</div>`).join('') + '</div>';
  }
  return tiles;
}

/* ---------- sbírka supersportů (cars.js) ---------- */
const CARS = window.CARS || [];
const TIER = { common: { label: 'Běžné', icon: '🚗' }, rare: { label: 'Vzácné', icon: '💜' }, legend: { label: 'Legendární', icon: '👑' }, mythic: { label: 'Mýtické', icon: '🌈' } };

/** Auto podle vah vzácnosti; přednostně takové, které ještě v garáži není. */
function pickCar(weights) {
  const tiers = Object.keys(weights).filter(t => weights[t] > 0);
  let x = Math.random() * tiers.reduce((s, t) => s + weights[t], 0), tier = tiers[0];
  for (const t of tiers) { if ((x -= weights[t]) <= 0) { tier = t; break; } }
  const pool = CARS.filter(c => c.tier === tier);
  const fresh = pool.filter(c => !S.cars[c.id]);
  return pick(fresh.length ? fresh : pool);
}

function carCard(car, { tiles = '' } = {}) {
  const t = TIER[car.tier];
  return `<div class="car-card ${car.tier}"><div class="car-photo" style="background-image:url('${car.img}')">${tiles}</div>
    <div class="car-info"><b>${esc(car.name)}</b><span class="tier-badge">${t.icon} ${t.label}</span>
    <span class="car-stats">🏁 ${car.kmh} km/h · 🐎 ${car.hp} koní</span></div></div>`;
}

const carCredit = c => `📷 <a href="${c.source}" target="_blank" rel="noopener">${esc(c.author)}</a>, ${esc(c.license)}`;

function revealTiles() {
  $$('#rewardBody .tile-cover').forEach((el, i) => {
    setTimeout(() => {
      el.textContent = '';
      el.classList.add(el.dataset.s === '2' ? 'open' : el.dataset.s === '1' ? 'half' : 'closed');
    }, 300 + i * 180);
  });
}

function confetti(n) {
  const box = $('#confetti');
  const colors = ['#ffb703', '#fb8500', '#8ecae6', '#219ebc', '#e63946', '#90be6d', '#c77dff'];
  let html = '';
  for (let i = 0; i < n; i++) {
    html += `<i style="left:${Math.random() * 100}%;background:${pick(colors)};animation-delay:${Math.random() * 0.8}s;animation-duration:${2 + Math.random() * 2}s;transform:rotate(${rnd(0, 360)}deg)"></i>`;
  }
  box.innerHTML = html;
  setTimeout(() => { box.innerHTML = ''; }, 5000);
}

/* ---------- dílky aut: 9 dílků, sbírají se přes víc kol ---------- */
const piecesOf = id => S.partCars[id] || [];
/** Přidá autu n nových dílků; s 9 dílky je auto celé v garáži. */
function addPieces(car, n) {
  const old = piecesOf(car.id).slice();
  const fresh = shuffle([...Array(9).keys()].filter(i => !old.includes(i))).slice(0, Math.max(0, n));
  const have = [...old, ...fresh];
  const done = have.length >= 9;
  if (done) { S.cars[car.id] = (S.cars[car.id] || 0) + 1; delete S.partCars[car.id]; }
  else if (have.length) S.partCars[car.id] = have;
  return { old, fresh, have, done };
}
function piecesTiles(have, fresh = []) {
  return `<div class="tiles" style="grid-template-columns:repeat(3,1fr);grid-template-rows:repeat(3,1fr)">` +
    [...Array(9).keys()].map(i => fresh.includes(i) ? '<div class="tile-cover new">✨</div>'
      : have.includes(i) ? '<div class="tile-cover open"></div>' : '<div class="tile-cover">🧩</div>').join('') + '</div>';
}

/** Skládačka: dílky k autu. target = auto z garáže, o které se hraje (pak padá i víc dílků). */
function givePuzzle(r, target) {
  let car = target && CARS.find(c => c.id === target && !S.cars[c.id]);
  if (!car) {
    if (!S.puzzle || S.cars[S.puzzle.id] || !CARS.find(c => c.id === S.puzzle.id)) S.puzzle = { id: pickCar({ common: 5, rare: 3, legend: 1, mythic: 0.4 }).id };
    car = CARS.find(c => c.id === S.puzzle.id);
  }
  const missing = 9 - piecesOf(car.id).length;
  const got = target
    // celé auto za kolo bez chyby; jinak nejvýš o dílek míň (poslední dílek stačí aspoň 80 %)
    ? (r === 1 ? missing : missing === 1 ? (r >= 0.8 ? 1 : 0) : Math.min(missing - 1, Math.max(r >= 0.4 ? 1 : 0, Math.round(r * missing))))
    : Math.min(missing, r === 1 ? 3 : r >= 0.7 ? 2 : r >= 0.4 ? 1 : 0);
  const res = addPieces(car, got);
  let html = `<h3>${got ? `${got} ${plural(got, ['nový dílek', 'nové dílky', 'nových dílků'])} auta!` : 'Dílek tentokrát utekl…'}</h3>` +
    carCard(car, { tiles: piecesTiles(res.old, res.fresh) });
  if (res.done) {
    html += `<p><b>Hotovo! ${esc(car.name)} je teď v tvé garáži.</b> 🏁🎉</p>`;
    if (S.puzzle && S.puzzle.id === car.id) S.puzzle = null;
  } else html += `<p>Máš ${res.have.length} z 9 dílků. Chybí ještě ${9 - res.have.length}.</p>`;
  return { html, got, car, done: res.done };
}

/* ---------- hádanky ---------- */
const RIDDLES = [
  ['Co má zuby, a přece nekouše?', 'Hřeben.'],
  ['Co má krk, ale nemá hlavu?', 'Láhev.'],
  ['Čím víc z ní odebereš, tím je větší. Co je to?', 'Díra.'],
  ['Co má nohy, a přece nechodí?', 'Stůl (nebo židle).'],
  ['Co je mokré tím víc, čím víc suší?', 'Ručník.'],
  ['Má oko, ale nic nevidí. Co je to?', 'Jehla.'],
  ['Co je těžší: kilo peří, nebo kilo železa?', 'Obojí stejně, obojí je kilo.'],
  ['Na stole leží 3 jablka. Dvě si vezmeš. Kolik jablek máš?', 'Dvě – ta, která sis vzal.'],
  ['Kolik je dvakrát dva a ještě dva?', 'Šest.'],
  ['Co patří tobě, ale ostatní to používají víc než ty?', 'Tvoje jméno.'],
  ['Co běží, ale nemá nohy?', 'Čas (nebo voda v řece).'],
  ['Kterou rukou je nejlepší míchat čaj?', 'Žádnou – na to je lžička.'],
  ['Kolik nohou mají dva psi a jedna kočka dohromady?', 'Dvanáct (4 + 4 + 4).'],
  ['Co se zvětšuje, když ho postavíš vzhůru nohama?', 'Číslo 6 – je z něj 9.'],
  ['Kolik měsíců v roce má 28 dní?', 'Všech dvanáct.'],
  ['Co má klíče, ale neotevře žádné dveře?', 'Klavír.'],
  ['Kdo chodí ráno po čtyřech, v poledne po dvou a večer po třech?', 'Člověk: miminko leze, dospělý chodí, dědeček s holí.'],
  ['Mám 10 prstů na rukou. Kolik prstů má 10 rukou?', '50 (každá ruka má 5 prstů).'],
  ['Když je 5 ptáčků na plotě a 2 přiletí, kolik jich je?', 'Sedm.'],
  ['Co je vždycky před tebou, a přece to nevidíš?', 'Budoucnost.'],
];
function takeRiddles(n) {
  if (!n) return [];
  let free = RIDDLES.map((_, i) => i).filter(i => !S.riddles.includes(i));
  if (free.length < n) { S.riddles = []; free = RIDDLES.map((_, i) => i); }
  const chosen = shuffle(free).slice(0, n);
  S.riddles.push(...chosen);
  return chosen.map(i => RIDDLES[i]);
}

/* ---------- velký cíl: hvězdičky se sbírají do jedné větší odměny ---------- */
function addGoalStars(got) {
  const s = S.settings;
  if (!s.goalText) return '';
  S.goal.stars += got;
  if (S.goal.stars >= s.goalStars) {
    S.goal.stars -= s.goalStars;
    S.goal.reached++;
    S.vouchers.push({ text: `🏁 ${s.goalText}`, date: Date.now(), used: false });
    return `<div class="perfect">🏁 VELKÝ CÍL SPLNĚN: ${esc(s.goalText)}! Najdeš ho v poukázkách.</div>`;
  }
  return '';
}
function goalHtml(got, max) {
  const s = S.settings;
  if (!s.goalText) return '';
  const pct = Math.min(100, Math.round(100 * S.goal.stars / s.goalStars));
  return `<div class="goal"><div>🏁 ${esc(s.goalText)}: <b>${S.goal.stars} / ${s.goalStars} ⭐</b></div>
    <div class="goal-bar"><i style="width:${pct}%"></i></div>
    ${got < max ? `<small>Napoprvé bys byl o ${max - got} ⭐ blíž.</small>` : ''}</div>`;
}

/* ---------- série a srovnání se sebou samým ---------- */
const pad2 = n => String(n).padStart(2, '0');
const dayKey = (d = new Date()) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
function today() {
  const k = dayKey();
  return S.days[k] || (S.days[k] = { rounds: 0, tasks: 0, first: 0, ms: 0, timed: 0, stars: 0 });
}
/** Kolik vteřin YouTube + hraní ještě dnes jde vyhrát (denní strop z nastavení). */
const timeLeftToday = () => (S.settings.dailyTimeSec > 0 ? Math.max(0, S.settings.dailyTimeSec - (today().timeSec || 0)) : Infinity);
/** Připíše čas na dnešní účet, vrátí kolik se opravdu vešlo pod strop. */
function takeTime(sec) {
  const got = Math.min(sec, timeLeftToday());
  today().timeSec = (today().timeSec || 0) + got;
  return got;
}
function streak() {
  const d = new Date();
  if (!(S.days[dayKey(d)] || {}).rounds) d.setDate(d.getDate() - 1);
  let n = 0;
  while ((S.days[dayKey(d)] || {}).rounds) { n++; d.setDate(d.getDate() - 1); }
  return n;
}
function prevDay() {
  const t = dayKey();
  const k = Object.keys(S.days).filter(x => x < t && S.days[x].tasks).sort().pop();
  return k ? { key: k, ...S.days[k] } : null;
}
function dayLabel(k) {
  const y = new Date(); y.setDate(y.getDate() - 1);
  if (k === dayKey(y)) return 'včera';
  const [, m, d] = k.split('-').map(Number);
  return `minule (${d}. ${m}.)`;
}
const cap = s => s[0].toUpperCase() + s.slice(1);
const ex = n => `${n} ${plural(n, ['příklad', 'příklady', 'příkladů'])}`;

function renderStreak() {
  const st = streak(), td = S.days[dayKey()] || { tasks: 0, rounds: 0 }, pv = prevDay();
  const lines = [];
  lines.push(st ? `🔥 <b>${st} ${plural(st, ['den', 'dny', 'dní'])} v řadě</b>${td.rounds ? ' – dnes splněno ✓' : ' – dnes ještě jedno kolo a série poroste!'}`
    : '🔥 Spočítej dnes aspoň jedno kolo a začni sérii!');
  if (pv) {
    lines.push(td.tasks > pv.tasks
      ? `📈 Dnes ${ex(td.tasks)}, ${dayLabel(pv.key)} ${pv.tasks}. Už jsi to překonal! 💪`
      : `📈 ${cap(dayLabel(pv.key))} jsi spočítal ${ex(pv.tasks)}. Dnes zatím ${td.tasks} – ještě ${pv.tasks - td.tasks + 1} a máš víc!`);
  }
  if (S.settings.goalText) {
    const pct = Math.min(100, Math.round(100 * S.goal.stars / S.settings.goalStars));
    lines.push(`🏁 ${esc(S.settings.goalText)}: <b>${S.goal.stars} / ${S.settings.goalStars} ⭐</b><span class="goal-bar"><i style="width:${pct}%"></i></span>`);
  }
  $('#streak').innerHTML = lines.map(l => `<div>${l}</div>`).join('');
}

/** Po kole: srovnání s minulým kolem stejného druhu a s minulým dnem. Vrací HTML. */
function roundCompare() {
  const n = G.results.length;
  const first = G.results.filter(r => r.score === 2).length;
  const ok = G.results.filter(r => r.score);
  const avg = ok.length ? Math.round(ok.reduce((s, r) => s + r.ms, 0) / ok.length / 1000) : 0;
  const got = stars(), max = n * 2;
  const prev = S.lastRound[G.mode];
  const td = today(), pv = prevDay();
  const wasFirstToday = !td.rounds;
  td.rounds++; td.stars += got;
  const goalMsg = addGoalStars(got);
  const L = [];
  let t = `🎯 Napoprvé <b>${first} z ${n}</b>.`;
  if (prev) {
    const a = first / n, b = prev.first / prev.n;
    t += a > b ? ` Minule ${prev.first} z ${prev.n} – zlepšil ses! ⬆️` : a === b ? ' Stejně jako minule.' : ` Minule ${prev.first} z ${prev.n} – příště to dáš líp!`;
  }
  L.push(t);
  if (avg) {
    t = `⏱️ Průměrně <b>${avg} s</b> na příklad.`;
    if (prev && prev.avg) t += avg < prev.avg ? ` Minule ${prev.avg} s – jsi rychlejší o ${prev.avg - avg} s! 🚀`
      : avg === prev.avg ? ' Stejně rychle jako minule.' : ` Minule ${prev.avg} s – zkus příště zrychlit.`;
    L.push(t);
  }
  if (pv) {
    L.push(td.tasks > pv.tasks
      ? `📅 Dnes už <b>${ex(td.tasks)}</b> – víc než ${dayLabel(pv.key)} (${pv.tasks})! 🏆`
      : `📅 Dnes ${ex(td.tasks)}, ${dayLabel(pv.key)} ${pv.tasks}. Ještě ${pv.tasks - td.tasks + 1} a překonáš to!`);
  }
  const st = streak();
  if (wasFirstToday && st > 1) L.push(`🔥 Série pokračuje: <b>${st} ${plural(st, ['den', 'dny', 'dní'])} v řadě!</b>`);
  else if (wasFirstToday) L.push('🔥 Dnešek je v sérii! Zítra pokračuj.');
  if (st > S.best.streak) S.best.streak = st;
  if (td.tasks > S.best.day) S.best.day = td.tasks;
  S.lastRound[G.mode] = { first, n, avg, date: Date.now() };
  G.roundAvg = avg;
  return goalMsg + L.map(l => `<div>${l}</div>`).join('');
}

/* ---------- řádek kola a přehled pro stránku rodičů ---------- */
const MODE_NAME = { desitka: 'Přes desítku', addsub: 'Sčítání a odčítání', mul: 'Násobilka', word: 'Slovní úlohy', clock: 'Hodiny', mix: 'Míchanice', bonus: 'Bonusové' };
function roundRow(got, max) {
  const d = new Date();
  return {
    datum: `${dayKey(d)} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`,
    rezim: MODE_NAME[G.mode] || G.mode,
    prikladu: G.results.length,
    napoprve: G.results.filter(r => r.score === 2).length,
    napodruhe: G.results.filter(r => r.score === 1).length,
    nevyslo: G.results.filter(r => !r.score).length,
    hvezdicky: `${got} / ${max}`,
    prumer_s: G.roundAvg || '',
    odmena: G.rewardLog || '',
    chyby: G.results.filter(r => r.score < 2).map(r => `${r.task.label || `${r.task.a} ${OPS[r.task.op]} ${r.task.b}`}${r.score ? ' (napodruhé)' : ''}`).join(', '),
  };
}
function syncSummary() {
  const unused = S.vouchers.filter(v => !v.used).map(v => v.text);
  return [
    ['Peníze v pokladničce', `${fmtKc(S.money)} (celkem ${fmtKc(S.moneyTotal)})`],
    ['YouTube na kontě', `${fmtTime(S.video)} (celkem ${fmtTime(S.videoTotal)})`],
    ['Hraní na kontě', `${fmtTime(S.game)} (celkem ${fmtTime(S.gameTotal)})`],
    ['Poukázky k využití', unused.join(', ') || '–'],
    ['Velký cíl', S.settings.goalText ? `${S.settings.goalText}: ${S.goal.stars} / ${S.settings.goalStars} ⭐` : '–'],
    ['Série', `${streak()} ${plural(streak(), ['den', 'dny', 'dní'])} v řadě (nejdelší ${S.best.streak})`],
    ['Kol / příkladů celkem', `${S.stats.rounds} / ${S.stats.tasks}`],
    ['Napoprvé', `${S.stats.tasks ? Math.round(100 * S.stats.first / S.stats.tasks) : 0} %`],
    ['Nálepek', `${Object.keys(S.stickers).length} z ${ALL_STICKERS.length}`],
    ['Aut v garáži', `${CARS.filter(c => S.cars[c.id]).length} z ${CARS.length}`],
    ['Hrál posledních 7 dní', Object.entries(weekPlays()).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${playName(k)} ${n}×`).join(', ') || '–'],
    ['Nehrál posledních 7 dní', [...BONUS_MODES, 'mix', 'bonus', ...Object.keys(OTHER_GAMES)].filter(k => !weekPlays()[k]).map(playName).join(', ') || '–'],
  ];
}
function syncSkills() {
  return Object.values(S.skills).filter(s => s.wrong).sort((a, b) => a.box - b.box || b.wrong - a.wrong)
    .map(s => [s.label, s.wrong, s.right, `${Math.min(s.box, LEARNED)} / ${LEARNED}`, s.box >= LEARNED ? 'ano' : 'ne']);
}
/* ---------- rodinný účet a ukládání na server ----------
   Na jednom zařízení může počítat víc dětí. ACC (viz začátek souboru) = { kids: { id: kid }, active: id },
   kid = { token, name, settingsAt, settingsDirty, settingsEditedAt }. token je token zařízení pro to dítě.
   Data každého dítěte jsou v localStorage zvlášť (kidKey). Heslo rodiče se v zařízení neukládá. */
let parentToken = '';   // jen v paměti, po odemčení nastavení heslem
// Přihlášení ze stránky pro rodiče (rodice.html) na stejném zařízení: aplikace podle něj nabídne výběr dítěte.
const PARENT_TOKEN_KEY = 'pocitani-parent-token';
const storedParentToken = () => localStorage.getItem(PARENT_TOKEN_KEY) || '';
const kidIds = () => Object.keys(ACC.kids).map(Number);
const anyKidToken = () => (Object.values(ACC.kids)[0] || {}).token || '';

/* ---------- slučování stavu z víc zařízení ----------
   Každé zařízení si pamatuje „základ“ = stav dítěte, jak byl na serveru, když se naposledy shodli
   (localStorage pocitani-kid-ID-base, verze k.stateAt). Když mezitím uložilo jiné zařízení, server stav
   nepřepíše a vrátí svůj. Pak se sloučí: co se u nás od základu nezměnilo, vezme se ze serveru; co se
   změnilo jen u nás, zůstane naše; čísla, která se změnila na obou, se sečtou (peníze, počty příkladů,
   nálepky, dílky…). Rekordy (best) = lepší z obou, „naposledy“ (last, lastRound) = naše.
   Sloučený stav se hned pošle znovu. */
// MERGE-START
function mergeKid(base, local, server, path = '') {
  const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const clone = v => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
  if (eq(local, base)) return clone(server);
  if (eq(server, base)) return clone(local);
  if (local === undefined) return undefined;          // u nás smazané (např. dokončené rozdělané auto)
  if (server === undefined || server === null) return clone(local);
  const isObj = v => v && typeof v === 'object' && !Array.isArray(v);
  if (typeof local === 'number' && typeof server === 'number') {
    if (/(^|\.)last(\.|$)|^lastRound/.test(path)) return local;
    if (/(^|\.)best(\.|$)/.test(path)) return Math.max(local, server);
    if (/^rocket\.up\./.test(path)) return Math.max(local, server);   // díl koupený na dvou zařízeních není 2× lepší
    if (path === 'code.slots' || /^code\.(tools|ab)\./.test(path)) return Math.max(local, server);
    const b = typeof base === 'number' ? base : 0;
    return Math.round((server + local - b) * 100) / 100;
  }
  if (Array.isArray(local) && Array.isArray(server)) {
    const bs = Array.isArray(base) ? base : [];
    const keyOf = x => (isObj(x) ? (x.uid ?? x.date ?? x.id ?? JSON.stringify(x)) : JSON.stringify(x));
    const bMap = new Map(bs.map(x => [keyOf(x), x]));
    const lMap = new Map(local.map(x => [keyOf(x), x]));
    const out = [], seen = new Set();
    for (const x of server) {
      const k = keyOf(x);
      if (bMap.has(k) && !lMap.has(k)) continue;                     // u nás odebrané
      const l = lMap.get(k);
      out.push(l !== undefined && !eq(l, bMap.get(k)) ? clone(l) : clone(x));
      seen.add(k);
    }
    for (const x of local) { const k = keyOf(x); if (!seen.has(k) && !bMap.has(k)) { out.push(clone(x)); seen.add(k); } }
    return out;
  }
  if (isObj(local) && isObj(server)) {
    if (/^code\.(pos|mpos|task)$/.test(path)) return clone(local);     // poloha auta a rozdělaný úkol: platí ten z tohohle zařízení
    if (/^drive\.best\.[^.]+$/.test(path)) return clone((local.time || 1e9) <= (server.time || 1e9) ? local : server);
    const out = {};
    for (const k of new Set([...Object.keys(server), ...Object.keys(local)])) {
      const v = mergeKid(isObj(base) ? base[k] : undefined, local[k], server[k], path ? `${path}.${k}` : k);
      if (v !== undefined) out[k] = v;
    }
    return out;
  }
  return clone(local);
}
// MERGE-END
const baseKey = id => `${kidKey(id)}-base`;
function loadBase(id) { try { return JSON.parse(localStorage.getItem(baseKey(id))); } catch (e) { return null; } }
const saveBase = (id, st) => localStorage.setItem(baseKey(id), JSON.stringify(st));
/** Převezme sloučený stav; nastavení, frontu neodeslaných kol a stav synchronizace nechá zařízení. */
function adoptState(st) {
  const keep = { settings: S.settings, syncQueue: S.syncQueue, syncError: S.syncError, lastSync: S.lastSync };
  localStorage.setItem(storeKey(), JSON.stringify({ ...st, ...keep }));
  S = loadState();
}

function syncState() {
  const st = JSON.parse(JSON.stringify(S));
  delete st.syncQueue; delete st.settings; delete st.syncError; delete st.lastSync;
  return st;
}
let syncing = null;
function syncSend(row) {
  if (row) {
    S.syncQueue.push({ uid: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`, at: Date.now(), data: row });
    if (S.syncQueue.length > 300) S.syncQueue.shift();
  }
  save();
  if (!kid()) return Promise.resolve(false);
  if (syncing) return syncing.then(() => syncSend(null));
  syncing = syncNow().finally(() => { syncing = null; });
  return syncing;
}
// Ukládá vždy aktivní dítě. Přepnutí dítěte počká, než doběhne (switchKid).
async function syncNow(tries = 0) {
  const id = ACC.active, k = kid();
  const sent = S.syncQueue.slice();
  const state = syncState();
  const body = {
    rounds: sent.filter(r => r.uid),
    state,
    summary: { summary: syncSummary(), skills: syncSkills() },
    knownSettingsAt: k.settingsAt || 0,
    baseStateAt: k.stateAt || 0,
  };
  if (k.settingsDirty) { body.settings = S.settings; body.settingsAt = k.settingsEditedAt || Date.now(); }
  try {
    const d = await api('/api/device/sync', { method: 'POST', body, token: k.token });
    S.syncQueue = S.syncQueue.filter(r => !sent.includes(r));
    if (k.settingsDirty && d.settingsAt === body.settingsAt) k.settingsDirty = false;
    if (d.settings) { S.settings = mergeSettings(d.settings); k.settingsDirty = false; }
    k.settingsAt = d.settingsAt;
    k.name = S.settings.name || k.name;
    if (d.conflict) {
      // mezitím ukládalo jiné zařízení: sloučit naše změny do jeho stavu
      const server = d.state || {};
      let base = loadBase(id);
      // zařízení z doby před slučováním nemá základ: vyhraje to, kde se spočítalo víc příkladů
      if (!base) base = ((state.stats || {}).tasks || 0) >= ((server.stats || {}).tasks || 0) ? server : state;
      adoptState(mergeKid(base, syncState(), server));
      saveBase(id, server);
      k.stateAt = d.stateAt;
    } else if (d.stateAt !== undefined) {
      saveBase(id, state);
      k.stateAt = d.stateAt;
    }
    for (const p of d.payouts || []) if (p.kind in BANKS) S[p.kind] = Math.max(0, roundKc(S[p.kind] - p.amount));
    S.lastSync = Date.now(); S.syncError = '';
    saveAcc(); save();
    if (!$('#home').hidden) renderHome();
    if (d.conflict && tries < 3) return syncNow(tries + 1);   // poslat sloučený stav
    if ((d.payouts || []).length) await syncNow(); // poslat stav už po odečtení
    return true;
  } catch (e) {
    S.syncError = String(e.message || e); save();
    if (e.status === 401) { removeKid(id); if (!kid()) show('welcome'); }   // dítě bylo smazané z účtu
    return false;
  }
}

// Přepnutí dítěte na úvodní obrazovce: bez hesla, funguje i bez internetu.
async function switchKid(id) {
  if (id === ACC.active || !ACC.kids[id]) return;
  if (syncing) await syncing;
  save();
  ACC.active = id; saveAcc();
  S = loadState();
  show('home');
  syncSend(null);
}

function removeKid(id) {
  delete ACC.kids[id];
  localStorage.removeItem(kidKey(id));
  localStorage.removeItem(baseKey(id));
  if (ACC.active === id) ACC.active = kidIds()[0] || null;
  saveAcc();
  S = loadState();
}

// Rodič přidá dítě na zařízení (potřebuje parentToken).
async function pairChild(childId, activate = true) {
  const d = await api(`/api/children/${childId}/device`, { method: 'POST', token: parentToken });
  const c = d.child;
  const known = ACC.kids[c.id], first = !kidIds().length;
  if (ACC.active) { if (syncing) await syncing; save(); }
  if (!known) {
    if (c.state) localStorage.setItem(kidKey(c.id), JSON.stringify(c.state));
    else if (first && localStorage.getItem(STORE_KEY)) localStorage.setItem(kidKey(c.id), localStorage.getItem(STORE_KEY)); // první dítě převezme data nepřihlášeného zařízení
    else localStorage.removeItem(kidKey(c.id));
    if (first && localStorage.getItem(STORE_KEY)) {
      // data nepřihlášeného tabletu nemazat: když dítě už má stav na serveru, nechat je jako zálohu
      if (c.state) localStorage.setItem(`${STORE_KEY}-zaloha-${Date.now()}`, localStorage.getItem(STORE_KEY));
      localStorage.removeItem(STORE_KEY);
    }
  }
  ACC.kids[c.id] = known ? { ...known, token: d.token, name: c.name }
    : { token: d.token, name: c.name, settingsAt: c.settingsAt, settingsDirty: !c.settings, settingsEditedAt: Date.now(),
        stateAt: c.state ? c.stateAt : 0 };
  if (!known && c.state) saveBase(c.id, c.state);
  // nastavení ze serveru (nové dítě bez nastavení dostane výchozí a nahraje je)
  const prev = ACC.active;
  ACC.active = c.id;
  S = loadState();
  if (!known) S.settings = mergeSettings(c.settings || { ...DEFAULT_SETTINGS, name: c.name });
  save();
  if (!activate && prev) { ACC.active = prev; S = loadState(); }
  saveAcc();
  if (ACC.active === c.id) await syncSend(null);
}

async function unpair() {
  if (!await syncSend(null) && !confirm('Nepodařilo se uložit poslední data na server. Odhlásit i tak?')) return;
  for (const id of kidIds()) { localStorage.removeItem(kidKey(id)); localStorage.removeItem(baseKey(id)); }
  ACC = { kids: {}, active: null }; saveAcc(); parentToken = '';
  localStorage.removeItem(STORE_KEY);
  S = loadState();
  show('welcome');
}

/* ---------- úvodní obrazovka: kdo počítá ---------- */
function renderKidSwitch() {
  const el = $('#kidSwitch');
  const ids = kidIds();
  el.hidden = ids.length < 2;
  if (el.hidden) return;
  el.innerHTML = `<span>Kdo počítá?</span>` + ids.map(id =>
    `<button class="chip ${id === ACC.active ? 'active' : ''}" type="button" data-kid="${id}">${esc(ACC.kids[id].name)}</button>`).join('');
  $$('[data-kid]', el).forEach(b => b.onclick = () => switchKid(+b.dataset.kid));
}

async function pairWithStored(ids) {
  const keep = parentToken;
  parentToken = storedParentToken();
  try { for (const [i, id] of ids.entries()) await pairChild(id, i === 0); } catch (e) { alert(e.message); }
  parentToken = keep;
  show('home');
}

/* ---------- nastavení: rodinný účet ---------- */
function renderAccount() {
  const el = $('#account');
  if (!el || !kid()) return;
  const st = S.syncError ? `⚠️ Poslední uložení selhalo: ${esc(S.syncError)}${S.syncQueue.length ? ` Čeká ${S.syncQueue.length} kol.` : ''}`
    : S.lastSync ? `Uloženo na server ${new Date(S.lastSync).toLocaleString('cs-CZ')}.` : '';
  const names = kidIds().map(id => esc(ACC.kids[id].name)).join(', ');
  el.innerHTML = `<p>Na tomhle zařízení počítá: <b>${names}</b>. Teď je vybrané <b>${esc(kid().name)}</b>
    ${kidIds().length > 1 ? '(přepíná se na úvodní obrazovce, bez hesla)' : ''}.</p>
    <p class="note">${st}</p>
    <div class="row-btns">
      <button class="btn small" type="button" id="accSync">Uložit teď</button>
      <button class="btn small" type="button" id="accKids">Které děti tu počítají</button>
      <button class="btn small" type="button" id="accLogout">Odhlásit zařízení</button>
    </div>
    <div id="accPick"></div>`;
  $('#accSync').onclick = async () => { $('#accSync').disabled = true; await syncSend(null); renderAccount(); };
  $('#accKids').onclick = () => renderPicker();
  $('#accLogout').onclick = async () => {
    if (!confirm('Odhlásit zařízení? Data zůstanou v účtu, ze zařízení se smažou. Počítat půjde až po novém přihlášení.')) return;
    await unpair();
  };
}

const onWelcome = () => !$('#welcome').hidden;
// Po změně dětí na zařízení: na úvodní obrazovce zůstat ve výběru, v nastavení obnovit přehled.
function afterPick() {
  if (onWelcome()) renderPicker();
  else { openSettings(); renderPicker(); }
}

async function renderPicker() {
  const box = onWelcome() ? $('#welcomePick') : $('#accPick');
  if (!box) return;
  if (!parentToken) parentToken = storedParentToken();
  if (!parentToken) {
    box.innerHTML = `<form class="acc-login" id="accLogin">
        <label>E-mail rodiče <input name="email" type="email" autocomplete="username" required></label>
        <label>Heslo <input name="password" type="password" autocomplete="current-password" required></label>
        <button class="btn btn-primary" type="submit">Přihlásit</button> <span class="gate-err" id="accErr"></span>
      </form>`;
    $('#accLogin').onsubmit = async e => {
      e.preventDefault();
      const f = e.target;
      try {
        parentToken = (await api('/api/login', { method: 'POST', body: { email: f.email.value, password: f.password.value } })).token;
        renderPicker();
      } catch (err) { $('#accErr').textContent = err.message; }
    };
    return;
  }
  box.innerHTML = '<p class="note">Načítám…</p>';
  try {
    const fam = await api('/api/family', { token: parentToken });
    box.innerHTML = `<p>Které děti budou na tomhle zařízení počítat? (${esc(fam.family.name)})</p>
      <div class="kid-list">${fam.children.map(c => ACC.kids[c.id]
        ? `<div>✓ <b>${esc(c.name)}</b> <button class="btn small" type="button" data-unpair="${c.id}">Odebrat ze zařízení</button></div>`
        : `<div>${esc(c.name)} <button class="btn small btn-primary" type="button" data-child="${c.id}">Přidat na zařízení</button></div>`).join('')}</div>
      <form class="acc-login" id="accNew"><label>Nové dítě v rodině <input name="name" type="text" placeholder="jméno" required></label>
        <button class="btn small" type="submit">Založit</button></form>
      <span class="gate-err" id="accErr"></span>
      ${onWelcome() && kid() ? '<p><button class="btn btn-primary" type="button" data-go="home">▶ Hotovo, začít počítat</button></p>' : ''}`;
    $$('[data-child]', box).forEach(b => b.onclick = async () => {
      b.disabled = true;
      try { await pairChild(+b.dataset.child, !kid()); afterPick(); }
      catch (err) { $('#accErr').textContent = err.message; b.disabled = false; }
    });
    $$('[data-unpair]', box).forEach(b => b.onclick = async () => {
      const id = +b.dataset.unpair;
      if (!confirm(`Odebrat ${ACC.kids[id].name} z tohoto zařízení? Data zůstanou v účtu.`)) return;
      if (id === ACC.active && !await syncSend(null) && !confirm('Poslední kola se nepodařilo uložit na server. Odebrat i tak?')) return;
      removeKid(id); afterPick();
    });
    $('#accNew').onsubmit = async e => {
      e.preventDefault();
      try { await api('/api/children', { method: 'POST', body: { name: e.target.name.value }, token: parentToken }); renderPicker(); }
      catch (err) { $('#accErr').textContent = err.message; }
    };
  } catch (err) {
    if (err.status === 401) {
      if (parentToken === storedParentToken()) localStorage.removeItem(PARENT_TOKEN_KEY);
      parentToken = ''; return renderPicker();
    }
    box.innerHTML = `<p class="gate-err">${esc(err.message)}</p>`;
  }
}

/* =========================================================
   ALBUM
   ========================================================= */
let albumTab = 'stickers';
function renderAlbum() {
  $('#albumMoney').textContent = kcNum(S.money);
  $('#albumVideo').textContent = fmtTime(S.video);
  $('#albumGame').textContent = fmtTime(S.game);
  $$('.tab').forEach(t => t.classList.toggle('active', t.dataset.tab === albumTab));
  const body = $('#albumBody');
  if (albumTab === 'stickers') {
    const owned = Object.keys(S.stickers).length;
    body.innerHTML = `<p class="album-count">Máš ${owned} z ${ALL_STICKERS.length} nálepek</p>` +
      ['gold', 'rare', 'common'].map(tier => `<h3>${tier === 'gold' ? '✨ Zlaté' : tier === 'rare' ? '💜 Vzácné' : '🙂 Obyčejné'}</h3>
      <div class="sticker-grid">${ALL_STICKERS.filter(s => s.tier === tier).map(s => {
        const c = S.stickers[s.id];
        return c ? `<div class="sticker ${tier}"><span>${s.emoji}</span><small>${s.name}${c > 1 ? ` ×${c}` : ''}</small></div>`
          : `<div class="sticker missing"><span>?</span><small>&nbsp;</small></div>`;
      }).join('')}</div>`).join('');
  } else if (albumTab === 'cars') {
    const owned = CARS.filter(c => S.cars[c.id]).length;
    const part = CARS.filter(c => !S.cars[c.id] && piecesOf(c.id).length).length;
    const old = SCENES.filter(sc => S.scenes[sc.id]);
    body.innerHTML = `<p class="album-count">V garáži máš ${owned} z ${CARS.length} aut${part ? ` a ${part} ${plural(part, ['rozdělané', 'rozdělaná', 'rozdělaných'])} 🧩 – klepni na ${part === 1 ? 'něj' : 'ně'} a hraj o zbytek` : ''}. Auto získáš ze skládačky nebo z tajného auta, když spočítáš všechno napoprvé.</p>` +
      ['common', 'rare', 'legend', 'mythic'].filter(t => CARS.some(c => c.tier === t)).map(t => `<h3>${TIER[t].icon} ${TIER[t].label}</h3><div class="car-grid">` +
        CARS.filter(c => c.tier === t).map(c => S.cars[c.id]
          ? `<figure class="car-zoomable" data-car="${c.id}">${carCard(c)}<figcaption class="credit">${carCredit(c)}</figcaption></figure>`
          : piecesOf(c.id).length
          ? `<figure class="car-zoomable car-part" data-car="${c.id}">${carCard(c, { tiles: piecesTiles(piecesOf(c.id)) })}` +
            `<span class="part-badge">🧩 ${piecesOf(c.id).length}/9</span></figure>`
          : `<figure><div class="car-card locked ${t}"><div class="car-photo">❓</div><div class="car-info"><b>???</b>` +
            `<span class="tier-badge">${TIER[t].icon} ${TIER[t].label}</span></div></div></figure>`).join('') + '</div>').join('') +
      (old.length ? `<h3>Starší obrázky</h3><div class="scene-grid">${old.map(sc =>
        `<figure>${sceneHtml(sc, false)}<figcaption>${esc(sc.title)}</figcaption></figure>`).join('')}</div>` : '');
  } else {
    const list = S.vouchers.slice().reverse();
    body.innerHTML = list.length ? list.map((v, i) => {
      const idx = S.vouchers.length - 1 - i;
      return `<div class="voucher ${v.used ? 'used' : ''}">🎟️ <span>${esc(v.text)}</span>
        <small>${new Date(v.date).toLocaleDateString('cs-CZ')}</small>
        ${v.used ? '<em>využito ✓</em>' : `<button class="btn small" data-use="${idx}">Využito</button>`}</div>`;
    }).join('') : '<p class="album-count">Zatím žádné poukázky. Získáš je za skoro bezchybné kolo!</p>';
    $$('[data-use]', body).forEach(b => b.onclick = () => {
      if (!confirm('Označit poukázku jako využitou?')) return;
      S.vouchers[+b.dataset.use].used = true; save(); renderAlbum();
    });
  }
}

/* =========================================================
   RODIČE: brána + nastavení
   ========================================================= */
function openGate(offline) {
  $('#gateErr').textContent = offline || navigator.onLine === false ? 'Bez internetu to nejde. Zkus to, až bude připojení.' : '';
  $('#gatePw').value = '';
  show('gate');
  setTimeout(() => $($('#gateEmail').value ? '#gatePw' : '#gateEmail').focus(), 50);
}
async function submitGate(e) {
  e.preventDefault();
  $('#gateErr').textContent = 'Ověřuji…';
  try {
    const d = await api('/api/device/unlock', { method: 'POST', body: { email: $('#gateEmail').value, password: $('#gatePw').value }, token: anyKidToken() });
    parentToken = d.token;
    localStorage.setItem('pocitani-parent-email', $('#gateEmail').value.trim());
    openSettings();
  } catch (err) {
    if (err.offline) openGate(true);
    else $('#gateErr').textContent = err.message;
  }
}

function openSettings() {
  renderAccount();
  show('settings');
}

/* =========================================================
   UDÁLOSTI
   ========================================================= */
/** Auto z garáže přes celou obrazovku; zavře se klepnutím kamkoli (kromě odkazu na autora fotky). */
const PLAY_FOR = ['desitka', 'addsub', 'mul', 'word', 'clock', 'mix', 'bonus'];
function openCar(id) {
  const c = CARS.find(x => x.id === id);
  if (!c) return;
  const have = piecesOf(c.id).length;
  if (!S.cars[c.id] && !have) return;
  const el = document.createElement('div');
  const part = !S.cars[c.id];
  el.className = part ? 'car-zoom part' : 'car-zoom';
  el.innerHTML = `<button class="icon-btn car-zoom-x" type="button" aria-label="Zavřít">✖</button>` +
    (part ? carCard(c, { tiles: piecesTiles(piecesOf(c.id)) }) +
      `<div class="car-part-bar"><span>🧩 Máš <b>${have} z 9</b> dílků. Chybí ${9 - have}.</span>` +
      `<button class="btn btn-primary" type="button" data-play-for>🎯 Hrát o zbytek</button></div>` +
      `<div class="car-part-modes" hidden><p>Vyber si hru. Když spočítáš všechno napoprvé, je auto celé tvoje!</p>` +
      PLAY_FOR.filter(isOpen).map(m => `<button class="btn" type="button" data-play-mode="${m}">${esc(MODE_NAME[m])}</button>`).join('') + '</div>'
      : carCard(c) + `<p class="credit">${carCredit(c)}</p>`);
  el.addEventListener('click', e => {
    if (e.target.closest('a')) return;
    if (e.target.closest('[data-play-for]')) {
      $('.car-part-bar', el).hidden = true; $('.car-part-modes', el).hidden = false; return;
    }
    const m = e.target.closest('[data-play-mode]');
    if (m) { el.remove(); startGame(m.dataset.playMode, c.id); return; }
    if (e.target.closest('.car-part-modes')) return;
    el.remove();
  });
  document.body.appendChild(el);
}
document.addEventListener('keydown', e => { if (e.key === 'Escape') $$('.car-zoom').forEach(x => x.remove()); });

document.addEventListener('click', e => {
  const car = e.target.closest('[data-car]');
  if (car && !e.target.closest('a')) { openCar(car.dataset.car); return; }
  const go = e.target.closest('[data-go]');
  if (go) { if (go.dataset.albumTab) albumTab = go.dataset.albumTab; show(go.dataset.go); return; }
  const mode = e.target.closest('[data-mode]');
  if (mode) { if (!isOpen(mode.dataset.mode)) { lockedTap(mode); return; } startGame(mode.dataset.mode); return; }
  const choice = e.target.closest('#task [data-choice]');
  if (choice) { chooseClock(choice.dataset.choice); return; }
  const k = e.target.closest('#keypad [data-k]');
  if (k) { onKey(k.dataset.k); return; }
  const l = e.target.closest('#letterKb [data-l]');
  if (l) { onLetter(l.dataset.l); return; }
  const tab = e.target.closest('.tab');
  if (tab) { albumTab = tab.dataset.tab; renderAlbum(); }
});

document.addEventListener('keydown', e => {
  if (e.target.matches('input, textarea, select')) return;
  if (!$('#game').hidden) {
    if (/^\d$/.test(e.key)) onKey(e.key);
    else if (e.key === 'Backspace') onKey('back');
    else if (e.key === 'Enter') { e.preventDefault(); if (G && G.phase === 'solution') advance(); else onKey('ok'); }
    else if (e.key === 'Tab' || e.key === 'ArrowRight') { e.preventDefault(); onKey('next'); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); if (G) { moveActive(-1); updateBoxes(); } }
  } else if (!$('#password').hidden) {
    if (/^[a-z]$/i.test(e.key)) onLetter(e.key.toUpperCase());
    else if (e.key === 'Backspace') onLetter('back');
    else if (e.key === 'Enter') onLetter('ok');
  }
});

$('#btnQuit').onclick = () => {
  if (confirm('Opravdu skončit? Odměnu za tohle kolo nedostaneš.')) { stopTimer(); G = null; show('home'); }
};
$('#btnAgain').onclick = () => startGame(G ? G.mode : 'desitka', G && G.target && S.partCars[G.target] ? G.target : null);
$('#btnHome').onclick = () => show('home');
$('#btnParent').onclick = () => openGate();
$('#gateForm').onsubmit = submitGate;
$('#gateEmail').value = localStorage.getItem('pocitani-parent-email') || '';
if ('speechSynthesis' in window) speechSynthesis.getVoices();
show('home');
// Odkaz „Počítat jako …“ ze stránky pro rodiče: rodice.html → ./#pair=ID
{
  const m = /^#pair=(\d+)$/.exec(location.hash);
  if (m) {
    history.replaceState(null, '', location.pathname);
    // přepnutí už spárovaného zařízení jen po potvrzení (odkaz může přijít odkudkoli)
    const id = +m[1];
    if (ACC.kids[id]) switchKid(id);   // už je na zařízení: přepnout jde i bez hesla
    // přidat dítě na už přihlášené zařízení jen po potvrzení (odkaz může přijít odkudkoli)
    else if (storedParentToken() && (!kidIds().length || confirm('Přidat další dítě na tohle zařízení?'))) pairWithStored([id]);
  }
}
// Uložit kola odehraná bez připojení a stáhnout změny od rodičů (nastavení, výběry z konta).
syncSend(null);
document.addEventListener('visibilitychange', () => { if (!document.hidden && $('#game').hidden) syncSend(null); });
window.addEventListener('online', () => syncSend(null));
