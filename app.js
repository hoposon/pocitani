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

/** Odměny, které se sčítají na konto: peníze a minuty. */
const BANKS = {
  money: { icon: '🪙', max: 'moneyMax', fmt: n => `${n} Kč`, what: '', where: 'V pokladničce máš teď' },
  video: { icon: '📺', max: 'videoMax', fmt: minutes, what: ' YouTube', where: 'Na kontě videí máš teď' },
  game: { icon: '🎮', max: 'gameMax', fmt: minutes, what: ' hraní na tabletu', where: 'Na kontě hraní máš teď' },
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

const DEFAULT_VOUCHERS = [
  '15 minut hraní s tátou',
  'Vybereš si pohádku na večer',
  'Vybereš, co bude k večeři',
  'Malá dobrota',
  'O 15 minut později spát',
  'Výlet na hřiště podle tvého výběru',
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
const STORE_KEY = 'hugo-pocitani-v1';
const DEFAULT_SETTINGS = {
  name: 'Hugo',
  roundLength: 'medium',
  timeLimit: 30,
  hints: true,
  sound: true,
  desitkaMax: 100,
  rozklad: true,
  rozkladAddSub: true,
  addSubMax: 500,
  mulRows: [2, 3, 4, 5, 6, 7, 8, 9, 10],
  mulDivision: false,
  wordMax: 100,
  wordInMix: true,
  moneyMax: 2,
  videoMax: 15,
  gameMax: 20,
  rewards: { money: true, video: true, game: true, sticker: true, picture: true, voucher: true },
  vouchers: DEFAULT_VOUCHERS,
  words: [],
};

function loadState() {
  let s = {};
  try { s = JSON.parse(localStorage.getItem(STORE_KEY)) || {}; } catch (e) { /* prázdné */ }
  const set = s.settings || {};
  return {
    settings: { ...DEFAULT_SETTINGS, ...set, rewards: { ...DEFAULT_SETTINGS.rewards, ...(set.rewards || {}) } },
    money: s.money || 0,
    moneyTotal: s.moneyTotal || 0,
    video: s.video || 0,
    videoTotal: s.videoTotal || 0,
    game: s.game || 0,
    gameTotal: s.gameTotal || 0,
    stickers: s.stickers || {},
    scenes: s.scenes || {},
    vouchers: s.vouchers || [],
    missed: s.missed || [],
    errors: s.errors || {},
    stats: { rounds: 0, tasks: 0, first: 0, second: 0, failed: 0, ...(s.stats || {}) },
  };
}
let S = loadState();
const save = () => localStorage.setItem(STORE_KEY, JSON.stringify(S));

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

function genDesitka(max = S.settings.desitkaMax) {
  const r = Math.random();
  const scope = max <= 20 ? 20 : max <= 100 ? (r < 0.45 ? 20 : 100) : (r < 0.3 ? 20 : r < 0.7 ? 100 : 500);
  const op = Math.random() < 0.5 ? '+' : '-';
  let a, b;
  if (op === '+') {
    do {
      if (scope === 20) { a = rnd(2, 9); b = rnd(2, 9); } else { a = rnd(11, scope - 11); b = rnd(2, 9); }
    } while (a % 10 === 0 || (a % 10) + b <= 10 || a + b > scope);
  } else {
    do {
      if (scope === 20) { a = rnd(11, 18); b = rnd(2, 9); } else { a = rnd(21, scope - 1); b = rnd(2, 9); }
    } while (a % 10 === 0 || a % 10 >= b);
  }
  return makeTask('desitka', op, a, b);
}

function genAddSub(max = S.settings.addSubMax, mode = 'addsub') {
  max = Math.max(20, max);
  const t = Math.random();
  let x, y;
  if (t < 0.3 || max < 40) {
    y = rnd(2, 9); x = rnd(10, max - y);
  } else if (t < 0.6) {
    y = rnd(11, Math.min(99, max - 10)); x = rnd(10, max - y);
  } else if (t < 0.8) {
    y = 10 * rnd(1, Math.min(9, Math.floor((max - 10) / 10)));
    x = Math.random() < 0.5 ? 10 * rnd(1, Math.floor((max - y) / 10)) : rnd(10, max - y);
  } else {
    y = max >= 200 ? rnd(100, max - 100) : rnd(11, max - 10);
    x = rnd(Math.min(10, max - y), max - y);
  }
  return Math.random() < 0.5 ? makeTask(mode, '+', x, y) : makeTask(mode, '-', x + y, y);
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
  else if (kind < 0.65) t = genAddSub(Math.min(max, S.settings.addSubMax));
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
    if (S.settings.wordInMix) opts.push('word');
    mode = pick(opts);
  }
  if (mode === 'desitka') return genDesitka();
  if (mode === 'addsub') return genAddSub();
  if (mode === 'word') return genWord();
  return genMul();
}

function prepare(raw) {
  const t = { ...raw, expected: [raw.result], rozklad: false };
  const wants = (t.mode === 'desitka' && S.settings.rozklad) || (t.mode === 'addsub' && S.settings.rozkladAddSub);
  if (!wants) return t;
  const sp = splitTen(t);
  if (sp) {
    // přes desítku: 43 − 8 = 43 − [3] − [5] = 40 − 5 = [35]
    t.rozklad = 'ten'; t.expected = [sp.p1, sp.p2, t.result];
  } else if (t.mode === 'addsub') {
    const js = jumpSteps(t);
    if (js && js.length > 1) {
      // přes stovku skoky: 275 + 95 = 275 + [5] + [20] + [70] = [370], zastávky 275 → 280 → 300 se dopočítají
      t.rozklad = 'jump'; t.jumps = js; t.expected = [...js.map(s => s[1]), t.result];
      return t;
    }
    const pv = splitPlace(t);
    // desítky a jednotky: 247 + 38 = 247 + [30] + [8] = [277] + 8 = [285]
    if (pv) { t.rozklad = 'pv'; t.expected = [pv.big, pv.u, pv.mid, t.result]; }
  }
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
  const used = new Set(), tasks = [];
  const pool = shuffle(S.missed.filter(m => mode === 'mix' || m.task.mode === mode));
  let guard = 0;
  while (tasks.length < n && guard++ < 2000) {
    const t = pool.length && Math.random() < 0.3 ? { ...pool.pop().task } : genForMode(mode);
    if (used.has(t.key)) continue;
    used.add(t.key);
    tasks.push(prepare(t));
  }
  return tasks;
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

/** Skoky po kulatých číslech: 275 + 95 → 275 + 5 = 280, 280 + 20 = 300, 300 + 70 = 370. */
function jumpSteps(t) {
  if (!needsJump(t)) return null;
  const plus = t.op === '+';
  const round = t.b % 10 === 0; // u kulatého čísla jednotky necháme být (316 − 40: 316 → 306 → 276)
  let cur = t.a, rem = t.b;
  const steps = [];
  const go = d => { const to = plus ? cur + d : cur - d; steps.push([cur, d, to]); cur = to; rem -= d; };
  if (!round && cur % 10) { const d = plus ? 10 - cur % 10 : cur % 10; if (d <= rem) go(d); }
  const tens = cur % 100 - (round ? cur % 10 : 0);
  if (tens > 0) { const d = plus ? 100 - tens : tens; if (d <= rem) go(d); }
  if (rem > 0) {
    // od kulaté stovky se přičítá snadno (300 + 70, 300 + 170); odčítá se po stovkách, desítkách a jednotkách
    if (plus) go(rem);
    else [Math.floor(rem / 100) * 100, Math.floor(rem % 100 / 10) * 10, rem % 10].filter(Boolean).forEach(go);
  }
  return steps;
}

function explainAddSub(t) {
  const L = [];
  const o = OPS[t.op], plus = t.op === '+', verb = plus ? 'přičteme' : 'odečteme';
  const sp = splitTen(t);
  if (sp) return explainCrossing(t, sp);
  const pv = splitPlace(t);
  const js = jumpSteps(t);
  if (js && js.length > 1) {
    L.push(`Skáčeme po kulatých číslech: <b>${[t.a, ...js.map(s => s[2])].join(' → ')}</b>`);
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
  const sp = splitTen(t);
  if (sp && t.op === '+') return `💡 Kolik chybí od ${t.a} do ${sp.mid}? Pak přičti zbytek.`;
  if (sp && t.op === '-') return `💡 Nejdřív odečti ${sp.p1}, ať jsi na ${sp.mid}. Pak odečti zbytek.`;
  const pv = splitPlace(t);
  const verb = t.op === '+' ? 'přičti' : 'odečti';
  if (t.rozklad === 'pv') {
    return `💡 ${t.b} = ${pv.big} + ${pv.u}. Nejdřív ${verb} ${pv.big}: ${t.a} ${OPS[t.op]} ${pv.big} = ? Potom ${verb} ${pv.u}.`;
  }
  const js = jumpSteps(t);
  if (js && js.length > 1) return `💡 Skákej po kulatých číslech: ${[t.a, ...js.slice(0, -1).map(s => s[2])].join(' → ')} → ?`;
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
  $$('.screen').forEach(s => { s.hidden = s.id !== id; });
  if (id !== 'game' && G) stopTimer();
  if ('speechSynthesis' in window) speechSynthesis.cancel();
  if (id === 'home') renderHome();
  if (id === 'album') renderAlbum();
  window.scrollTo(0, 0);
}

function renderHome() {
  $('#kidName').textContent = S.settings.name || 'Hugo';
  $('#homeMoney').textContent = S.money;
  $('#homeVideo').textContent = S.video;
  $('#homeGame').textContent = S.game;
  $('#homeStickers').textContent = Object.keys(S.stickers).length;
  $('#homeVouchers').textContent = S.vouchers.filter(v => !v.used).length;
  $('#addsubSub').textContent = `do ${S.settings.addSubMax}`;
}

/* =========================================================
   HRA
   ========================================================= */
let G = null;

function startGame(mode) {
  const word = pickWord();
  const letters = [...word].filter(ch => ch !== ' ');
  G = {
    mode, word, letters,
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
  const auto = id => `<span class="auto" id="${id}">…</span>`;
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
    $('#taskHelp').textContent = `Skákej po kulatých číslech: nejdřív ${t.op === '+' ? 'přičti' : 'odečti'} jen tolik, abys byl na celé desítce nebo stovce.`;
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
    story.innerHTML = `<p>${esc(text)}</p><button class="speak" aria-label="Přečíst nahlas">🔊</button>`;
    $('.speak', story).onclick = () => speak(text);
  } else story.hidden = true;
  $('#task').innerHTML = html;
  $('#task').classList.toggle('long', !!t.rozklad);
  $('#task').classList.toggle('longer', t.rozklad === 'jump' && t.jumps.length > 3);
  $$('#task .box').forEach(b => b.addEventListener('click', () => {
    if (G.phase !== 'answer' || G.locked[+b.dataset.i]) return;
    G.active = +b.dataset.i; updateBoxes();
  }));
  $('#attempt').textContent = '';
  updateBoxes();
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
    p2.textContent = v1 || '…';
    p2.classList.toggle('filled', !!v1);
    const mid = $('#autoMid'); // jen u přes desítku; u desítek a jednotek mezivýsledek píše dítě
    if (mid) {
      mid.textContent = v0 ? (t.op === '+' ? t.a + +v0 : t.a - +v0) : '…';
      mid.classList.toggle('filled', !!v0);
    }
  }
}

function timeFor(t) {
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
  if (!G || G.phase !== 'answer' || $('#game').hidden) return;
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
  if (empty.length) {
    // OK funguje jako „další okénko“, dokud nejsou všechna vyplněná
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

function evaluate(timeout) {
  const t = cur();
  const ok = t.expected.map((e, i) => parseInt(G.values[i], 10) === e);
  if (!timeout && ok.every(Boolean)) return onCorrect();
  onWrong(ok, timeout);
}

function onTimeout() { evaluate(true); }

function markBoxes(ok) {
  $$('#task .box').forEach(b => {
    const i = +b.dataset.i;
    b.classList.remove('good', 'bad');
    if (G.values[i]) b.classList.add(ok[i] ? 'good' : 'bad');
  });
}

const PRAISE = ['Výborně!', 'Super!', 'Paráda!', 'Správně!', 'Bomba!', 'Jsi borec!', 'Skvělé!', 'Přesně tak!'];

function onCorrect() {
  stopTimer();
  const score = G.attempt === 1 ? 2 : 1;
  G.phase = 'feedback';
  markBoxes(cur().expected.map(() => true));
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
    const right = t.rozklad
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
  G.results.push({ task: t, score });
  S.stats.tasks++;
  if (score === 2) S.stats.first++; else if (score === 1) S.stats.second++; else S.stats.failed++;
  // fronta k opakování
  const raw = { mode: t.mode, op: t.op, a: t.a, b: t.b, result: t.result, key: t.key, tpl: t.tpl, thing: t.thing, bank: t.bank };
  const m = S.missed.find(x => x.task.key === t.key);
  if (score === 2) {
    if (m && --m.n <= 0) S.missed = S.missed.filter(x => x !== m);
  } else {
    if (m) m.n = Math.min(m.n + (score ? 1 : 2), 5);
    else S.missed.push({ task: raw, n: score ? 1 : 2 });
    const label = `${t.a} ${OPS[t.op]} ${t.b}`;
    S.errors[label] = (S.errors[label] || 0) + 1;
    if (S.missed.length > 80) S.missed.shift();
  }
  save();
  renderPath();
}

function advance() {
  if (!G) return;
  G.idx++;
  if (G.idx >= G.tasks.length) finishRound();
  else nextTask();
}

/* =========================================================
   HESLO
   ========================================================= */
let PW = null;

function finishRound() {
  stopTimer();
  S.stats.rounds++;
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
  $('#summary').innerHTML = summaryHtml(got, max);
  const chest = $('#chest');
  chest.hidden = false; chest.className = 'chest';
  $('#chestHint').hidden = false;
  $('#rewardBody').hidden = true;
  $('#rewardActions').hidden = true;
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
  for (const k of Object.keys(BANKS)) if (rw[k] && S.settings[BANKS[k].max] > 0) opts.push([k, 1]);
  if (rw.sticker) opts.push(['sticker', 1.3]);
  if (rw.picture) opts.push(['picture', 1]);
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
  const type = chooseRewardType();
  let html = '';
  let could = '';
  const perfect = r === 1;

  if (BANKS[type]) {
    const b = BANKS[type];
    const mx = S.settings[b.max];
    const earned = Math.round(mx * r);
    S[type] += earned; S[type + 'Total'] += earned;
    html = `<div class="big-reward coin-pop">${b.icon}</div>
      <h3>${earned > 0 ? `Vyhrál jsi <b>${b.fmt(earned)}${b.what}</b>!` : 'Tentokrát nic 😕'}</h3>
      <p>${b.where} <b>${b.fmt(S[type])}</b>.${type === 'money' ? '' : ' Řekni tátovi nebo mámě, až je budeš chtít vybrat.'}</p>`;
    if (!perfect) {
      html += `<div class="compare">
        <div class="cmp-got"><small>Máš</small><b>${b.fmt(earned)}</b></div>
        <div class="cmp-could"><small>Mohl jsi mít</small><b>${b.fmt(mx)}</b></div></div>`;
      could = `Kdybys všechno spočítal napoprvé, měl bys <b>${b.fmt(mx)}${b.what}</b>. To je o <b>${b.fmt(mx - earned)} víc</b>!`;
    }
  }

  if (type === 'sticker') {
    const tier = stickerTier(r);
    if (tier) { const { s, isNew } = giveSticker(tier); html = stickerCard(s, isNew); }
    else html = `<div class="big-reward">🙈</div><h3>Nálepka tentokrát utekla…</h3>`;
    if (!perfect) could = `Kdybys všechno spočítal napoprvé, dostal bys <b>ZLATOU nálepku</b> ✨`;
  }

  if (type === 'picture') {
    const scene = pick(SCENES);
    html = `<h3>Tajný obrázek: ${esc(scene.title)}</h3>${sceneHtml(scene, true)}`;
    if (perfect) {
      const isNew = !S.scenes[scene.id];
      S.scenes[scene.id] = true;
      html += `<p>Celý obrázek! ${isNew ? '<b>Uložil se ti do alba.</b>' : 'Tenhle už v albu máš.'}</p>`;
    } else {
      could = `Kdybys všechno spočítal napoprvé, viděl bys <b>celý obrázek</b> a uložil by se ti do alba.`;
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

  if (perfect) html = `<div class="perfect">🌟 Všechno napoprvé! Plná odměna! 🌟</div>` + html;
  if (could) html += `<div class="could">🤔 ${could}<br><span>Příště to zkus napoprvé! 💪</span></div>`;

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
}

function sceneHtml(scene, withTiles) {
  const items = scene.items.map(([e, x, y, s]) =>
    `<span style="left:${x}%;top:${y}%;font-size:${s}cqw">${e}</span>`).join('');
  let tiles = '';
  if (withTiles) {
    const n = G.results.length;
    const cols = n <= 4 ? n : n <= 6 ? 3 : n <= 8 ? 4 : n <= 10 ? 5 : 4;
    const rows = Math.ceil(n / cols);
    const states = shuffle(G.results.map(r => r.score));
    while (states.length < cols * rows) states.push(2);
    tiles = `<div class="tiles" style="grid-template-columns:repeat(${cols},1fr);grid-template-rows:repeat(${rows},1fr)">` +
      states.map(s => `<div class="tile-cover" data-s="${s}">?</div>`).join('') + '</div>';
  }
  return `<div class="scene" style="background:${scene.bg}">${items}${tiles}</div>`;
}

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

/* =========================================================
   ALBUM
   ========================================================= */
let albumTab = 'stickers';
function renderAlbum() {
  $('#albumMoney').textContent = S.money;
  $('#albumVideo').textContent = minutes(S.video);
  $('#albumGame').textContent = minutes(S.game);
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
  } else if (albumTab === 'scenes') {
    body.innerHTML = `<p class="album-count">Celé obrázky dostaneš, když spočítáš všechno napoprvé.</p><div class="scene-grid">` +
      SCENES.map(sc => S.scenes[sc.id]
        ? `<figure>${sceneHtml(sc, false)}<figcaption>${esc(sc.title)}</figcaption></figure>`
        : `<figure><div class="scene locked-scene">❓</div><figcaption>???</figcaption></figure>`).join('') + '</div>';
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
let gateAnswer = 0;
function openGate() {
  const a = rnd(12, 19), b = rnd(12, 19);
  gateAnswer = a * b;
  $('#gateQ').textContent = `${a} × ${b}`;
  $('#gateA').value = '';
  $('#gateErr').textContent = '';
  show('gate');
  setTimeout(() => $('#gateA').focus(), 50);
}

function openSettings() {
  const f = $('#settingsForm'), s = S.settings;
  f.name.value = s.name;
  f.roundLength.value = s.roundLength;
  f.timeLimit.value = s.timeLimit;
  f.hints.checked = s.hints;
  f.sound.checked = s.sound;
  f.desitkaMax.value = String(s.desitkaMax);
  f.rozklad.checked = s.rozklad;
  f.rozkladAddSub.checked = s.rozkladAddSub;
  f.addSubMax.value = s.addSubMax;
  f.mulDivision.checked = s.mulDivision;
  f.wordMax.value = s.wordMax;
  f.wordInMix.checked = s.wordInMix;
  f.moneyMax.value = s.moneyMax;
  f.videoMax.value = s.videoMax;
  f.gameMax.value = s.gameMax;
  f.rw_money.checked = s.rewards.money;
  f.rw_video.checked = s.rewards.video;
  f.rw_game.checked = s.rewards.game;
  f.rw_sticker.checked = s.rewards.sticker;
  f.rw_picture.checked = s.rewards.picture;
  f.rw_voucher.checked = s.rewards.voucher;
  f.vouchers.value = s.vouchers.join('\n');
  f.words.value = (s.words || []).join('\n');
  $('#mulRows').innerHTML = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(r =>
    `<label class="row-chk"><input type="checkbox" value="${r}" ${s.mulRows.includes(r) ? 'checked' : ''}><span>${r}</span></label>`).join('');
  $('#savedMsg').textContent = '';
  renderParentInfo();
  show('settings');
}

function renderParentInfo() {
  $('#setMoney').textContent = S.money;
  $('#setMoneyTotal').textContent = S.moneyTotal;
  $('#setVideo').textContent = minutes(S.video);
  $('#setVideoTotal').textContent = minutes(S.videoTotal);
  $('#setGame').textContent = minutes(S.game);
  $('#setGameTotal').textContent = minutes(S.gameTotal);
  const st = S.stats;
  const pct = st.tasks ? Math.round(100 * st.first / st.tasks) : 0;
  const top = Object.entries(S.errors).sort((a, b) => b[1] - a[1]).slice(0, 12);
  $('#stats').innerHTML = `<p>Kol: <b>${st.rounds}</b> · příkladů: <b>${st.tasks}</b> · napoprvé: <b>${pct} %</b>
    · napodruhé: <b>${st.second}</b> · nevyšlo: <b>${st.failed}</b></p>
    <p>K opakování čeká: <b>${S.missed.length}</b> příkladů (vrací se do dalších kol, dokud je nespočítá napoprvé).</p>
    ${top.length ? `<p>Nejčastější chyby:</p><ul class="errs">${top.map(([k, v]) => `<li>${esc(k)} <b>${v}×</b></li>`).join('')}</ul>` : ''}`;
}

function saveSettings(e) {
  e.preventDefault();
  const f = $('#settingsForm');
  const clamp = (v, lo, hi, d) => { const n = parseInt(v, 10); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };
  const lines = v => v.split('\n').map(x => x.trim()).filter(Boolean);
  const rows = $$('#mulRows input:checked').map(i => +i.value);
  S.settings = {
    ...S.settings,
    name: f.name.value.trim() || 'Hugo',
    roundLength: f.roundLength.value,
    timeLimit: clamp(f.timeLimit.value, 0, 300, 30),
    hints: f.hints.checked,
    sound: f.sound.checked,
    desitkaMax: +f.desitkaMax.value,
    rozklad: f.rozklad.checked,
    rozkladAddSub: f.rozkladAddSub.checked,
    addSubMax: clamp(f.addSubMax.value, 20, 1000, 500),
    mulRows: rows.length ? rows : DEFAULT_SETTINGS.mulRows,
    mulDivision: f.mulDivision.checked,
    wordMax: clamp(f.wordMax.value, 20, 500, 100),
    wordInMix: f.wordInMix.checked,
    moneyMax: clamp(f.moneyMax.value, 0, 100, 2),
    videoMax: clamp(f.videoMax.value, 0, 120, 15),
    gameMax: clamp(f.gameMax.value, 0, 120, 20),
    rewards: { money: f.rw_money.checked, video: f.rw_video.checked, game: f.rw_game.checked, sticker: f.rw_sticker.checked, picture: f.rw_picture.checked, voucher: f.rw_voucher.checked },
    vouchers: lines(f.vouchers.value),
    words: lines(f.words.value),
  };
  save();
  $('#savedMsg').textContent = 'Uloženo ✓';
}

/* =========================================================
   UDÁLOSTI
   ========================================================= */
document.addEventListener('click', e => {
  const go = e.target.closest('[data-go]');
  if (go) { show(go.dataset.go); return; }
  const mode = e.target.closest('[data-mode]');
  if (mode) { startGame(mode.dataset.mode); return; }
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
$('#btnAgain').onclick = () => startGame(G ? G.mode : 'desitka');
$('#btnHome').onclick = () => show('home');
$('#btnParent').onclick = openGate;
$('#gateForm').onsubmit = e => {
  e.preventDefault();
  if (parseInt($('#gateA').value, 10) === gateAnswer) openSettings();
  else $('#gateErr').textContent = 'To nesedí.';
};
$('#settingsForm').onsubmit = saveSettings;
$$('[data-payout]').forEach(btn => {
  btn.onclick = () => {
    const k = btn.dataset.payout, b = BANKS[k];
    if (!S[k]) return;
    const v = prompt(`Kolik vybral? Na kontě je ${b.fmt(S[k])}.`, S[k]);
    if (v === null) return;
    const n = parseInt(v, 10);
    if (!Number.isFinite(n) || n <= 0) return;
    S[k] = Math.max(0, S[k] - n); save(); renderParentInfo();
  };
});
$('#btnReset').onclick = () => {
  if (!confirm('Opravdu smazat sbírku, pokladničku, poukázky i statistiky? Nastavení zůstane.')) return;
  const settings = S.settings;
  localStorage.removeItem(STORE_KEY);
  S = loadState(); S.settings = settings; save(); renderParentInfo();
};

if ('speechSynthesis' in window) speechSynthesis.getVoices();
show('home');
