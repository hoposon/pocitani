/* =========================================================
   PROGRAMÁTOR (Hry s čísly): auto se programuje z bloků a jezdí po nekonečném městě.
   Město: 2000 × 2000 políček, generované z hashe (pro všechny stejné, nic se neukládá).
     Mřížka: uzly křižovatek na sudých souřadnicích, mezi nimi úseky silnic. Úsek existuje podle
     hustoty čtvrti; každá 6. linie (a mimo pole každá 3.) je vždy celá, takže je město souvislé.
     Čtvrti podle vzdálenosti od startu: pole, vesnice, předměstí, centrum, park (s rybníky),
     dál náhodně po blocích 24 × 24. Ostatní políčka jsou domy, stromy, zvířata… (emoji).
   Mlha: odkryté buňky 4 × 4 políčka (S.code.seen, čísla). Odkryté zůstává navždy. Každý nový úkol
     odkryje okolí cesty. Kreslí se jen to, co je vidět; mapa se posouvá prstem, +/− zoom, 🗺️ přehled.
   Bloky: ⬆️ Rovně (1 pole), ↰ ↱ otočení, ⏩ Jeď N (karta s příkladem), 🔁 Opakuj N× (karta),
     📦 Doruč, ❓ Když je před tebou strom [pak] / [jinak]. Klepnutí na blok v programu ho vybere
     a nové bloky se vkládají za něj (kurzor ▏, klepnutí do mezery ho přesune), druhé klepnutí na
     vybraný blok ho smaže. Klepnutí do těla Opakuj/Když přidává na jeho konec. ▶ Spustit jede krok po kroku a svítí blok.
   Jeď N / Opakuj N×: dítě vybere číslo (Jeď 1–20, Opakuj 2–10) a doplní mezeru v příkladu, který dá
     to číslo, podle zvoleného počítání (12 = 8 + ▢, 6 = 13 − ▢, 12 = 3 × ▢, 4 = ▢ : 3). Blok pak jede
     podle toho, co dítě doplnilo: kdo nespočítá, dojede jinam (a přijde o ⭐ za bez chyby).
   Úkoly podle počtu splněných: 0–2 jen rovně/otáčení (+ mince a otázka na součet), 3–6 Jeď N,
     7–10 mýto 🚧 (příklad při průjezdu), 11–14 pošta (schránky po s polích → Opakuj), 15–18 strom
     (❔ místa, program se zkouší ve všech scénářích, benzín nestačí na objíždění pořád → Když),
     potom náhodně všechno.
   Nejkratší program: BFS přes stavy (x, y, směr), u pošty a stromu podle konstrukce.
   Mince 🪙 za úkol: dojel +5, mince z cesty (správný součet), nejkratší program +5, napoprvé a bez chyby +3,
     vlastní blok v programu +2, příjem staveb (s elektřinou ×2). Perfektní úkol občas (30 %) dárek z hlavní
     aplikace (30 s YouTube / hraní, nálepka, dílek auta) přes window.codeGift, se stejným denním stropem jako Obchod.
     Hvězdy se dál počítají do statistiky. Auto zůstává, kde dojelo; často je cíl za autem (musí se otočit).
   Stavebniny: vlastní bloky (sloty 1–5), stavby do města (klepnutím na volnou trávu), elektrárny (osvětlí okolí).
     Vlastní blok: 🧩 Udělej blok, klepnout na první a poslední blok jedné řady, vybrat obrázek; počítá se jako 1 blok.
   Stav: S.code = { kind, car, pos: {x, y, d}, done, stars, seen: [buňky], task, coins, slots,
     built: [[x, y, id]], fx: [{ id, ico, p: [bloky] }] }.
   Vše ze stavu se při načtení převádí na čísla v rozsahu (stav přichází i ze serveru).
   Používá app.js (S, save, show, $, pick, shuffle, rnd, esc, SFX, confetti, lim, notePlay, noteDone, gen*).
   ========================================================= */
(function () {
  const WN = 2000, SX = 996, SY = 996;
  const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];          // směr 0 sever, 1 východ, 2 jih, 3 západ
  const KINDS = {
    desitka: { name: 'Přes desítku', gen: () => genDesitka() },
    addsub: { name: 'Sčítání a odčítání', gen: () => genAddSub() },
    mul: { name: 'Násobilka', gen: () => genMul('mul') },
  };
  const TYPES = ['go', 'jed', 'toll', 'post', 'tree', 'maze', 'light', 'job'];
  // zakázky od staveb, které si postavil ve Stavebninách (jen když danou stavbu má)
  const JOBS = {
    fire: { b: 'fire', e: '🚒', goal: '🔥', wp: '', coin: 6, name: 'hasičů' },
    hosp: { b: 'hosp', e: '🏥', goal: '🏥', wp: '🤕', coin: 8, name: 'nemocnice' },
    school: { b: 'school', e: '🏫', goal: '🏫', wp: '🧒', coin: 8, name: 'školy' },
    ice: { b: 'ice', e: '🍦', goal: '🍦', wp: '🧒', coin: 6, name: 'zmrzlinárny' },
  };
  const JOB_OF = Object.fromEntries(Object.entries(JOBS).map(([k, j]) => [j.b, k]));
  const goalIco = t => (t.type === 'job' ? JOBS[t.job].goal : t.type === 'maze' || t.type === 'light' ? '🏁' : DESTS[t.dest][0]);
  const isTrack = t => t && (t.type === 'maze' || t.type === 'light');   // úkol na zvláštní dráze vedle města
  const DESTS = [['⛽', 'na benzínku'], ['🏤', 'na poštu'], ['🏫', 'ke škole'], ['🚒', 'k hasičům'], ['🏥', 'k nemocnici'],
    ['🏪', 'do obchodu'], ['🍦', 'pro zmrzlinu'], ['🏟️', 'na stadion'], ['🎡', 'na pouť'], ['🏰', 'k hradu'], ['🚉', 'na nádraží'], ['📚', 'do knihovny']];
  // čtvrti: hustota úseků, barva země, objekty na volných políčkách ('' = jen tráva)
  const DIST = [
    { name: 'Pole', p: 0.14, ground: '#d6e7a4', objs: '🌾 🌾 🌾 🌻 🌳 🐄 🐑 🚜 🏚️ 🌾 🌼 , , , ,' },
    { name: 'Vesnice', p: 0.4, ground: '#bfe09a', objs: '🏡 🏡 🏡 🏠 🏠 🌳 🌳 🌳 🐓 ⛪ 🌲 🐕 🌷 , , ,' },
    { name: 'Předměstí', p: 0.6, ground: '#b6d99a', objs: '🏘️ 🏠 🏠 🏡 🏪 🌳 🌳 🏫 🏤 🛝 🌳 , ,' },
    { name: 'Centrum', p: 0.85, ground: '#d9d3c4', objs: '🏢 🏢 🏢 🏬 🏛️ 🏦 🏨 🏥 🏪 🏣 🏢 🏬 ⛲' },
    { name: 'Park', p: 0.5, ground: '#9fcf86', objs: '🌲 🌲 🌲 🌳 🌳 🌳 ⛲ 🏕️ 🦆 🌸 🌳 🪵 , ,' },
  ].map(d => ({ ...d, objs: d.objs.split(' ').map(o => (o === ',' ? '' : o)) }));
  const CAR_COL = { common: '#e63946', rare: '#3a86ff', legend: '#f4a300', mythic: '#9d4edd' };
  const LVL_AT = [0, 2, 4, 7, 10, 12, 15, 18];          // od kolika splněných úkolů je další úroveň
  const LVL_TYPE = ['go', 'jed', 'toll', 'post', 'tree', 'maze', 'light'];
  const MIX = LVL_TYPE.length;                           // poslední úroveň: všechno namíchané
  // Stavebniny: stavby (příjem 🪙 po každém úkolu, s elektřinou dvojnásobný), elektrárny (osvětlí okolí), vlastní bloky
  const BUILD = [
    { id: 'house', e: '🏠', name: 'Domek', price: 20, inc: 1 },
    { id: 'shop', e: '🏪', name: 'Obchod', price: 40, inc: 2 },
    { id: 'ice', e: '🍦', name: 'Zmrzlinárna', price: 60, inc: 3 },
    { id: 'fuel', e: '⛽', name: 'Benzínka', price: 90, inc: 4 },
    { id: 'fire', e: '🚒', name: 'Hasiči', price: 130, inc: 5 },
    { id: 'school', e: '🏫', name: 'Škola', price: 180, inc: 6 },
    { id: 'hosp', e: '🏥', name: 'Nemocnice', price: 250, inc: 8 },
    { id: 'fair', e: '🎡', name: 'Pouť', price: 350, inc: 10 },
    { id: 'stad', e: '🏟️', name: 'Stadion', price: 500, inc: 14 },
    { id: 'castle', e: '🏰', name: 'Hrad', price: 800, inc: 20 },
  ];
  const POWER = [
    { id: 'sun', e: '🔆', name: 'Solární panely', price: 50, r: 5 },
    { id: 'wind', e: '🌀', name: 'Větrná elektrárna', price: 120, r: 9 },
    { id: 'plant', e: '🏭', name: 'Elektrárna', price: 300, r: 15 },
  ];
  const BY_ID = Object.fromEntries([...BUILD, ...POWER].map(x => [x.id, x]));
  // Volná jízda: stavební stroj a jeho nástroje (bloky), jízda šipkami na celý den
  const TOOLS = [
    { id: 'mach', e: '🚜', name: 'Stavební stroj', price: 40, info: 'jezdí i po trávě a staví silnice: 🛣️ Pokládej / ✋ Přestaň (1 🪙 za políčko)' },
    { id: 'demo', e: '💥', name: 'Bourání', price: 60, info: 'blok 💥 Zbourej: zbourá, co je před strojem (dům, strom, silnici)' },
    { id: 'crane', e: '🪝', name: 'Jeřáb', price: 80, info: 'bloky 🪝 Zvedni a 📍 Polož: přenese stavbu nebo dům jinam' },
  ];
  const PASS_PRICE = 50;
  const ABIL = [
    { id: 'turbo', e: '⚡', name: 'Turbo', price: 100, info: 'blok ⚡ Turbo: auto jede rovně až k další křižovatce – nemusíš počítat políčka' },
    { id: 'jump', e: '⤴️', name: 'Skok', price: 150, info: 'blok ⤴️ Skok: přeskočí jedno políčko – strom, dům i trávu mezi dvěma ulicemi' },
  ];
  const OBJS = new Set(DIST.flatMap(d => d.objs).filter(Boolean));
  /** Stavba podle id: koupená (BUILD/POWER) nebo přenesený dům z města („o:🏡“). */
  const bInfo = id => BY_ID[id] || (typeof id === 'string' && id.startsWith('o:') && OBJS.has(id.slice(2)) ? { id, e: id.slice(2), inc: 0 } : null);
  const SLOT_PRICE = [30, 60, 100, 150, 200];             // 1. až 5. vlastní blok
  const FX_ICONS = ['🔄', '🦘', '🌀', '🐌', '🚀', '🐸', '⭐', '🎯', '🧭', '🚦'];
  // hotové bloky ve Stavebninách (ukázka, k čemu vlastní bloky jsou); nezabírají místo na vlastní bloky
  const J2 = { t: 'J', n: 2, e: '2' };
  const READY = [
    { id: 'rturn', ico: '🔄', name: 'Otoč se', price: 25, p: [{ t: 'R' }, { t: 'R' }], info: '↱ ↱ v jednom bloku' },
    { id: 'rleft', ico: '🦘', name: 'Uhni vlevo', price: 30, p: [{ t: 'L' }, J2, { t: 'R' }], info: '↰ ⏩2 ↱ – o ulici vlevo a dál stejným směrem' },
    { id: 'rright', ico: '🐸', name: 'Uhni vpravo', price: 30, p: [{ t: 'R' }, J2, { t: 'L' }], info: '↱ ⏩2 ↰ – o ulici vpravo a dál stejným směrem' },
    { id: 'rmaze', ico: '🧭', name: 'Průzkumník bludiště', price: 120, at: 15,
      p: [{ t: 'W', b: [{ t: 'Q', s: 'R', a: [{ t: 'R' }, { t: 'F' }], b: [{ t: 'Q', s: 'F', a: [{ t: 'F' }], b: [{ t: 'L' }] }] }] }],
      info: 'drží se pravé ruky: projede každé bludiště jedním blokem' },
    { id: 'rlite', ico: '🚦', name: 'Opatrný řidič', price: 80, at: 18,
      p: [{ t: 'W', b: [{ t: 'Q', s: 'red', a: [{ t: 'A' }], b: [{ t: 'F' }] }] }], info: 'dokud nejsi v cíli: na červenou počká, jinak jede' },
  ];
  const isReady = id => READY.some(x => x.id === id);
  const COIN = { task: 5, short: 5, clean: 3, fx: 2 };
  let T = null;          // běžící úkol (obrazovka)
  let V = { z: 44, cx: SX, cy: SY, over: false };          // kamera: velikost políčka, střed v políčkách

  /* ---------- svět ---------- */
  function h(x, y, s) {
    let n = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 1442695041)) | 0;
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    n ^= n >>> 16;
    return (n >>> 0) / 4294967296;
  }
  function district(x, y) {
    const r = Math.max(Math.abs(x - SX), Math.abs(y - SY));
    if (r < 14) return 0; if (r < 30) return 1; if (r < 48) return 2; if (r < 70) return 3; if (r < 90) return 4;
    return 1 + Math.floor(h(Math.floor(x / 24), Math.floor(y / 24), 7) * 4);
  }
  const inN = i => i >= 0 && i < WN / 2;
  function hEdge(i, j) {          // úsek z uzlu (i, j) do (i+1, j)
    if (!inN(i) || !inN(i + 1) || !inN(j)) return false;
    if (j % 6 === 0) return true;
    const d = district(2 * i + 1, 2 * j);
    if (j % 3 === 0 && d > 0) return true;
    return h(i, j, 1) < DIST[d].p;
  }
  function vEdge(i, j) {          // úsek z uzlu (i, j) do (i, j+1)
    if (!inN(i) || !inN(j) || !inN(j + 1)) return false;
    if (i % 6 === 0) return true;
    const d = district(2 * i, 2 * j + 1);
    if (i % 3 === 0 && d > 0) return true;
    return h(i, j, 2) < DIST[d].p;
  }
  const RC = new Map();
  /** Úpravy města stavebním strojem: S.code.ed[x * 2048 + y] = 'r' silnice / 'g' srovnáno do trávy. */
  const edAt = (x, y) => (S.code && S.code.ed ? S.code.ed[x * 2048 + y] : undefined);
  function road(x, y) {
    if (x < 0 || y < 0 || x >= WN || y >= WN) return false;
    const k = x * 2048 + y;
    const e = S.code && S.code.ed && S.code.ed[k];
    if (e === 'r') return true;
    if (e === 'g') return false;
    let v = RC.get(k);
    if (v !== undefined) return v;
    const ox = x & 1, oy = y & 1;
    if (ox && oy) v = false;
    else if (!ox && !oy) { const i = x / 2, j = y / 2; v = hEdge(i, j) || hEdge(i - 1, j) || vEdge(i, j) || vEdge(i, j - 1); }
    else if (ox) v = hEdge((x - 1) / 2, y / 2);
    else v = vEdge(x / 2, (y - 1) / 2);
    if (RC.size > 200000) RC.clear();
    RC.set(k, v);
    return v;
  }
  function water(x, y) { return district(x, y) === 4 && h(Math.floor(x / 3), Math.floor(y / 3), 9) < 0.22; }
  function objAt(x, y) { if (edAt(x, y) === 'g') return ''; const o = DIST[district(x, y)].objs; return o[Math.floor(h(x, y, 3) * o.length)]; }

  /* ---------- stav ---------- */
  const int = (v, lo, hi, def = lo) => { const n = Math.floor(Number(v)); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : def; };
  const pts = (a, n) => (Array.isArray(a) ? a.slice(0, n).map(p => (Array.isArray(p) ? [int(p[0], 0, WN - 1), int(p[1], 0, WN - 1), int(p[2], 0, 100)] : null)).filter(Boolean) : []);
  function cleanTask(t) {
    if (!t || typeof t !== 'object' || !TYPES.includes(t.type)) return null;
    const x = {
      type: t.type, sx: int(t.sx, 0, WN - 1), sy: int(t.sy, 0, WN - 1), sd: int(t.sd, 0, 3),
      tx: int(t.tx, 0, WN - 1), ty: int(t.ty, 0, WN - 1), dest: int(t.dest, 0, DESTS.length - 1),
      ref: int(t.ref, 1, 99, 9), fuel: int(t.fuel, 0, 999), lvl: int(t.lvl, 0, 9), news: int(t.news, 0, 9), tow: int(t.tow, 0, 1), retry: int(t.retry, 0, 1),
      coins: pts(t.coins, 6), tolls: pts(t.tolls, 3), boxes: pts(t.boxes, 8), spots: pts(t.spots, 4),
      seed: int(t.seed, 1, 2e9, 1), rt: int(t.rt, 0, 1),
      job: JOBS[t.job] ? t.job : '', wp: pts(t.wp, 3),
    };
    if (x.type === 'job' && !x.job) return null;
    return isTrack(x) || (road(x.sx, x.sy) && road(x.tx, x.ty)) ? x : null;
  }
  function st() {
    const r = S.code = S.code || {};
    r.kind = KINDS[r.kind] ? r.kind : 'desitka';
    r.car = typeof r.car === 'string' && CARS.some(c => c.id === r.car) ? r.car : null;
    const p = r.pos || {};
    r.pos = { x: int(p.x, 0, WN - 1, SX), y: int(p.y, 0, WN - 1, SY), d: int(p.d, 0, 3, 1) };
    if (!road(r.pos.x, r.pos.y)) r.pos = { x: SX, y: SY, d: 1 };
    r.done = int(r.done, 0, 1e6);
    r.stars = int(r.stars, 0, 1e7);
    r.seen = Array.isArray(r.seen) ? r.seen.filter(v => Number.isInteger(v) && v >= 0 && v < 512 * 512).slice(-200000) : [];
    r.task = cleanTask(r.task);
    r.coins = int(r.coins, 0, 1e7);
    const ed = {};
    if (r.ed && typeof r.ed === 'object' && !Array.isArray(r.ed)) {
      let n = 0;
      for (const [k, v] of Object.entries(r.ed)) { if (n >= 20000) break; const kk = +k; if (Number.isInteger(kk) && kk >= 0 && kk < 2048 * 2048 && (kk % 2048) < WN && (v === 'r' || v === 'g')) { ed[kk] = v; n++; } }
    }
    r.ed = ed;
    const tl = r.tools && typeof r.tools === 'object' ? r.tools : {};
    r.tools = Object.fromEntries(TOOLS.map(t => [t.id, int(tl[t.id], 0, 1)]));
    const ab = r.ab || {};
    r.ab = Object.fromEntries(ABIL.map(a => [a.id, int(ab[a.id], 0, 1)]));
    r.free = typeof r.free === 'string' && /^\d{4}-\d\d-\d\d$/.test(r.free) ? r.free : '';
    r.carry = bInfo(r.carry) ? r.carry : null;
    const mp = r.mpos || {};
    r.mpos = { x: int(mp.x, 0, WN - 1, r.pos.x), y: int(mp.y, 0, WN - 1, r.pos.y), d: int(mp.d, 0, 3, r.pos.d) };
    r.slots = int(r.slots, 0, SLOT_PRICE.length);
    r.jobs = int(r.jobs, 0, 1e6);
    const taken = new Set();
    r.built = (Array.isArray(r.built) ? r.built : []).filter(b => {
      if (!Array.isArray(b) || !bInfo(b[2])) return false;
      const x = int(b[0], 0, WN - 1), y = int(b[1], 0, WN - 1), k = x * 2048 + y;
      if (x !== b[0] || y !== b[1] || taken.has(k) || road(x, y)) return false;
      taken.add(k); return true;
    }).slice(0, 400);
    r.fx = (Array.isArray(r.fx) ? r.fx : []).filter(f => f && typeof f.id === 'string' && /^[a-z0-9]{1,12}$/.test(f.id))
      .slice(0, SLOT_PRICE.length + READY.length).map(f => ({ id: f.id, ico: FX_ICONS.includes(f.ico) ? f.ico : FX_ICONS[0], p: cleanProg(f.p, 0, { n: 0 }) }))
      .filter(f => f.p.length);
    return r;
  }
  /** Program ze stavu (vlastní bloky přicházejí i ze serveru): jen známé bloky, čísla v rozsahu, bez vlastních bloků uvnitř. */
  function cleanProg(l, depth, cnt) {
    if (!Array.isArray(l) || depth > 3) return [];
    const out = [];
    for (const b of l) {
      if (cnt.n >= 40) break;
      if (!b || typeof b !== 'object' || !BLK[b.t]) continue;
      cnt.n++;
      const x = { t: b.t };
      if (b.t === 'J' || b.t === 'P') { x.n = int(b.n, 0, 40); x.e = String(b.e ?? x.n).slice(0, 16); }
      if (b.t === 'P' || b.t === 'W') x.b = cleanProg(b.b, depth + 1, cnt);
      if (b.t === 'Q') x.s = Q_SENSE[b.s] ? b.s : 'F';
      if (b.t === 'I' || b.t === 'Q') { x.a = cleanProg(b.a, depth + 1, cnt); x.b = cleanProg(b.b, depth + 1, cnt); }
      out.push(x);
    }
    return out;
  }
  /* ---------- stavby a elektřina ---------- */
  let BMAP = null, BMAP_OF = null, BMAP_N = -1;
  function builtMap() {
    const r = S.code;
    if (BMAP_OF !== r.built || BMAP_N !== r.built.length) { BMAP = new Map(r.built.map(b => [b[0] * 2048 + b[1], b[2]])); BMAP_OF = r.built; BMAP_N = r.built.length; }
    return BMAP;
  }
  const plants = () => S.code.built.filter(b => bInfo(b[2]).r);
  const powered = (x, y, pl = plants()) => pl.some(p => Math.max(Math.abs(p[0] - x), Math.abs(p[1] - y)) <= bInfo(p[2]).r);
  /** Příjem staveb za jeden úkol (stavba s elektřinou dvojnásobek). */
  function income() {
    const pl = plants();
    let n = 0, lit = 0;
    S.code.built.forEach(b => { const x = bInfo(b[2]); if (!x.inc) return; const on = powered(b[0], b[1], pl); n += x.inc * (on ? 2 : 1); if (on) lit++; });
    return { n, lit };
  }
  const owned = id => S.code.built.filter(b => b[2] === id).length;
  const priceOf = x => Math.round(x.price * (1 + 0.25 * owned(x.id)) / 5) * 5;
  const fxOf = id => S.code.fx.find(f => f.id === id);
  const ownFx = () => S.code.fx.filter(f => !isReady(f.id)).length;   // vlastní (ne hotové) bloky zabírají místa
  let SEEN = null, SEEN_OF = null;
  function seenSet() {
    const r = S.code;
    if (SEEN_OF !== r.seen) { SEEN = new Set(r.seen); SEEN_OF = r.seen; }
    return SEEN;
  }
  const cellOf = (x, y) => (x >> 2) * 512 + (y >> 2);
  const isSeen = (x, y) => seenSet().has(cellOf(x, y));
  function reveal(x, y, rad) {
    const s = seenSet(), r = S.code;
    for (let cx = (x >> 2) - rad; cx <= (x >> 2) + rad; cx++) for (let cy = (y >> 2) - rad; cy <= (y >> 2) + rad; cy++) {
      if (cx < 0 || cy < 0 || cx >= 512 || cy >= 512) continue;
      const k = cx * 512 + cy;
      if (!s.has(k)) { s.add(k); r.seen.push(k); }
    }
  }
  const carOf = () => {
    const mine = CARS.filter(c => S.cars[c.id]);
    return mine.find(c => c.id === st().car) || mine[0] || null;
  };
  const lvlOf = done => { let l = 0; LVL_AT.forEach((a, i) => { if (done >= a) l = i; }); return l; };
  const rows = () => { const r = (S.settings.mulRows || []).filter(x => x > 1 && x <= 10); return r.length ? r : [2, 3, 4, 5]; };
  const opTxt = t => `${t.a} ${t.op === '-' ? '−' : t.op} ${t.b}`;
  function wrongs(res, mul) {
    const c = new Set();
    const add = v => { if (Number.isInteger(v) && v >= 0 && v !== res) c.add(v); };
    if (mul) { add(res + mul); add(res - mul); }
    [1, -1, 2, -2, 10, -10].forEach(x => add(res + x));
    return shuffle([...c]).slice(0, 2);
  }

  /* ---------- hledání cest ---------- */
  /** Vzdálenost po silnici z (x, y) ke všem políčkům v okruhu rad. */
  function distMap(x0, y0, rad) {
    const D = new Map([[x0 * 2048 + y0, 0]]), q = [[x0, y0]];
    for (let i = 0; i < q.length; i++) {
      const [x, y] = q[i], d = D.get(x * 2048 + y);
      for (let k = 0; k < 4; k++) {
        const nx = x + DX[k], ny = y + DY[k], key = nx * 2048 + ny;
        if (Math.abs(nx - x0) > rad || Math.abs(ny - y0) > rad || D.has(key) || !road(nx, ny)) continue;
        D.set(key, d + 1); q.push([nx, ny]);
      }
    }
    return D;
  }
  /** Nejméně bloků ze stavu (x, y, d) do cíle; vrací { cost, tiles } nebo null. allowJ = blok Jeď N. */
  function bfsBlocks(sx, sy, sd, goal, allowJ, block = () => false) {
    const K = (x, y, d) => (x * 2048 + y) * 4 + d;
    const par = new Map([[K(sx, sy, sd), null]]), q = [[sx, sy, sd, 0]];
    for (let i = 0; i < q.length; i++) {
      const [x, y, d, c] = q[i];
      if (goal(x, y, d)) {
        const tiles = []; let k = K(x, y, d);
        while (par.get(k)) { const p = par.get(k); tiles.push(...p.via); k = p.from; }
        tiles.push([sx, sy]);
        return { cost: c, tiles: tiles.reverse() };
      }
      const next = [[x, y, (d + 3) % 4, []], [x, y, (d + 1) % 4, []]];
      let nx = x, ny = y; const via = [];
      for (let n = 1; n <= (allowJ ? 20 : 1); n++) {   // stejně jako výběr čísla u Jeď N (1–20)
        nx += DX[d]; ny += DY[d];
        if (!road(nx, ny) || block(nx, ny) || Math.abs(nx - sx) > 26 || Math.abs(ny - sy) > 26) break;
        via.unshift([nx, ny]);
        next.push([nx, ny, d, [...via]]);
      }
      for (const [a, b, e, v] of next) {
        const k = K(a, b, e);
        if (par.has(k)) continue;
        par.set(k, { from: K(x, y, d), via: v });
        q.push([a, b, e, c + 1]);
      }
    }
    return null;
  }

  /* ---------- dráhy vedle města: kukuřičné bludiště a dopravní hřiště ---------- */
  let TRACK = null;   // Set políček dráhy, když se jede po ní (jinak null = město)
  const rd = (x, y) => (TRACK ? TRACK.has(x * 2048 + y) : road(x, y));
  function rng(seed) {
    let a = seed >>> 0;
    return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  /** Varianta v (0–2) dráhy úkolu: { cells: [[x, y]…] od startu do cíle, lights: [[x, y, červená 0/1]…] }. */
  function genTrack(t, v, salt = 0) {
    const K = (x, y) => x * 2048 + y;
    if (t.type === 'light') {
      const R = rng(t.seed), L = 8 + Math.floor(R() * 4), cells = [];
      for (let i = 0; i <= L; i++) cells.push([t.sx + DX[t.sd] * i, t.sy + DY[t.sd] * i]);
      const at = [];   // semafory na pevných, nepravidelných místech
      while (at.length < 3) { const i = 2 + Math.floor(R() * (L - 2)); if (!at.includes(i)) at.push(i); }
      at.sort((a, b) => a - b);
      // 3 zkoušky = 3 různé kombinace barev (vždy aspoň jedna červená)
      const C = rng(t.seed * 7 + 3), pats = [1, 2, 3, 4, 5, 6, 7].sort(() => C() - 0.5), pat = pats[v % 7];
      const red = at.map((_, j) => (pat >> j) & 1);
      return { cells, lights: at.map((i, j) => [cells[i][0], cells[i][1], red[j]]) };
    }
    const R = rng(t.seed * 31 + v * 7919 + salt * 104729 + 1), ri = (a, b) => a + Math.floor(R() * (b - a + 1));
    for (let n = 0; n < 300; n++) {
      const cells = [[t.sx, t.sy]], seen = new Set([K(t.sx, t.sy)]), L = ri(12, 17);
      let x = t.sx, y = t.sy, d = t.sd, turns = { 1: 0, 3: 0 };
      const free = (nx, ny, px, py) => {
        if (nx < 2 || ny < 2 || nx >= WN - 2 || ny >= WN - 2 || seen.has(K(nx, ny))) return false;
        for (let e = 0; e < 4; e++) { const ax = nx + DX[e], ay = ny + DY[e]; if (!(ax === px && ay === py) && seen.has(K(ax, ay))) return false; }
        return true;
      };
      let seg = ri(2, 4);
      while (cells.length <= L) {
        if (seg > 0 && free(x + DX[d], y + DY[d], x, y)) { x += DX[d]; y += DY[d]; cells.push([x, y]); seen.add(K(x, y)); seg--; continue; }
        const opts = t.rt ? [1] : R() < 0.5 ? [1, 3] : [3, 1];
        const o = opts.find(e => { const nd = (d + e) % 4; return free(x + DX[nd], y + DY[nd], x, y); });
        if (o == null) break;
        d = (d + o) % 4; turns[o]++; seg = ri(1, 4);
      }
      if (cells.length < 10 || turns[1] + turns[3] < 3 || (!t.rt && (!turns[1] || !turns[3]))) continue;
      // každá zkouška jiná: když vyjde stejně jako některá dřívější, zkusí se jiná
      const sig = JSON.stringify(cells);
      if (salt < 9 && Array.from({ length: v }, (_, u) => genTrack(t, u)).some(o => o && JSON.stringify(o.cells) === sig)) return genTrack(t, v, salt + 1);
      return { cells, lights: [] };
    }
    return null;
  }

  /* ---------- zakázky od města ---------- */
  /** Nejméně bloků: projet všechna políčka wps (libovolně, i průjezdem v Jeď N) a zastavit na cíli. */
  function bfsJob(sx, sy, sd, wps, tx, ty) {
    const full = (1 << wps.length) - 1, wi = (x, y) => wps.findIndex(p => p[0] === x && p[1] === y);
    const K = (x, y, d, m) => ((x * 2048 + y) * 4 + d) * 8 + m;
    const seen = new Set([K(sx, sy, sd, 0)]), q = [[sx, sy, sd, 0, 0]];
    for (let i = 0; i < q.length; i++) {
      const [x, y, d, m, c] = q[i];
      if (x === tx && y === ty && m === full) return c;
      if (c > 30) return null;
      const nx = [[x, y, (d + 3) % 4, m], [x, y, (d + 1) % 4, m]];
      let ax = x, ay = y, mm = m;
      for (let n = 1; n <= 20; n++) {
        ax += DX[d]; ay += DY[d];
        if (!road(ax, ay) || Math.abs(ax - sx) > 26 || Math.abs(ay - sy) > 26) break;
        const w = wi(ax, ay); if (w >= 0) mm |= 1 << w;
        nx.push([ax, ay, d, mm]);
      }
      for (const s of nx) { const k = K(...s); if (!seen.has(k)) { seen.add(k); q.push([...s, c + 1]); } }
    }
    return null;
  }
  /** Nejkratší cesta v políčkách přes všechna wps do cíle (na benzín / čas). */
  function tilesJob(sx, sy, wps, tx, ty) {
    const full = (1 << wps.length) - 1, wi = (x, y) => wps.findIndex(p => p[0] === x && p[1] === y);
    const K = (x, y, m) => (x * 2048 + y) * 8 + m, seen = new Set([K(sx, sy, 0)]), q = [[sx, sy, 0, 0]];
    for (let i = 0; i < q.length; i++) {
      const [x, y, m, c] = q[i];
      if (x === tx && y === ty && m === full) return c;
      for (let k = 0; k < 4; k++) {
        const ax = x + DX[k], ay = y + DY[k];
        if (!road(ax, ay) || Math.abs(ax - sx) > 26 || Math.abs(ay - sy) > 26) continue;
        const w = wi(ax, ay), mm = w >= 0 ? m | (1 << w) : m, key = K(ax, ay, mm);
        if (!seen.has(key)) { seen.add(key); q.push([ax, ay, mm, c + 1]); }
      }
    }
    return null;
  }
  function makeJob(lvl) {
    const r = st(), { x, y, d } = r.pos;
    const kinds = shuffle(Object.keys(JOBS).filter(k => owned(JOBS[k].b)));
    const D = distMap(x, y, 14);
    for (const job of kinds) {
      const J = JOBS[job], base = { type: 'job', job, sx: x, sy: y, sd: d, dest: 0, lvl, coins: [], tolls: [], boxes: [], spots: [], fuel: 0, wp: [] };
      if (job === 'fire') {   // oheň někde ve městě, dojet včas
        let tg = null, b = null;
        for (let g = 0; g < 8 && !(b && b.cost >= 3); g++) {   // ne rovnou před autem: aspoň 3 bloky
          tg = pickTarget(D, 6, 12); if (!tg) break;
          b = bfsBlocks(x, y, d, (a, c) => a === tg[0] && c === tg[1], lvl >= 1);
        }
        if (!tg || !b || b.cost < 3) continue;
        b.tiles.forEach(p => reveal(p[0], p[1], 1)); reveal(tg[0], tg[1], 2);
        return { ...base, tx: tg[0], ty: tg[1], ref: b.cost, fuel: D.get(tg[0] * 2048 + tg[1]) + 3 };
      }
      // cíl = silnice u stavby (nejbližší ze staveb toho druhu)
      const ends = [];
      r.built.filter(b => b[2] === J.b).forEach(b => { for (let k = 0; k < 4; k++) { const ax = b[0] + DX[k], ay = b[1] + DY[k], dd = D.get(ax * 2048 + ay); if (dd >= 3) ends.push([ax, ay, dd]); } });
      if (!ends.length) continue;
      ends.sort((a, b) => a[2] - b[2]);
      const [tx, ty] = ends[0];
      const n = job === 'hosp' ? 1 : rnd(2, 3);
      for (let g = 0; g < 12; g++) {
        const wps = [];
        for (let i = 0; i < n; i++) { const p = pickTarget(D, 3, 8, (a, c) => !(a === tx && c === ty) && !(a === x && c === y) && !wps.some(w => Math.abs(w[0] - a) + Math.abs(w[1] - c) < 3)); if (p) wps.push([p[0], p[1], 0]); }
        if (wps.length < n) continue;
        const ref = bfsJob(x, y, d, wps, tx, ty); if (ref == null || ref > 11) continue;   // dlouhé objížďky nebaví
        const tl = job === 'ice' ? tilesJob(x, y, wps, tx, ty) : 0;
        [...wps, [tx, ty]].forEach(p => reveal(p[0], p[1], 2));
        return { ...base, tx, ty, wp: wps, ref, fuel: tl ? tl + 4 : 0 };
      }
    }
    return null;
  }

  /* ---------- úkoly ---------- */
  function newTask() {
    const r = st(), lvl = lvlOf(r.done);
    if (lvl >= 2 && Math.random() < 0.35) {
      const j = makeJob(lvl);
      if (j) { j.news = r.jobs ? 0 : 1; r.task = j; save(); return j; }
    }
    let type = lvl < MIX ? LVL_TYPE[lvl] : pick(['jed', 'toll', 'post', 'tree', 'maze', 'light', 'maze', 'jed']);
    const tries = type === 'tree' ? ['tree', 'post', 'jed'] : type === 'post' ? ['post', 'jed'] : [type, 'jed', 'go'];
    for (const ty of tries) {
      for (let g = 0; g < 6; g++) {
        const t = makeTask(ty, lvl);
        if (t) {
          t.news = LVL_AT.includes(r.done) && lvl < MIX && ty === type ? 1 : 0;
          r.task = t; save(); return t;
        }
      }
    }
    // auto uvízlo někde bez úkolu: odtahovka na start (a kdyby byl start odříznutý, opraví silnice kolem něj)
    r.pos = { x: SX, y: SY, d: 1 };
    let t = makeTask('go', 0);
    if (!t) {
      for (const k of Object.keys(r.ed)) { const x = Math.floor(k / 2048), y = k % 2048; if (r.ed[k] === 'g' && Math.max(Math.abs(x - SX), Math.abs(y - SY)) <= 12) delete r.ed[k]; }
      t = makeTask('go', 0);
    }
    if (t) t.tow = 1;
    r.task = t; save(); return t;
  }
  function pickTarget(D, lo, hi, ok = () => true) {
    const c = [];
    for (const [k, d] of D) {
      if (d < lo || d > hi) continue;
      const x = Math.floor(k / 2048), y = k % 2048;
      if (!ok(x, y)) continue;
      c.push([x, y, Math.max(Math.abs(x - SX), Math.abs(y - SY)) + Math.random() * 8]);
    }
    c.sort((a, b) => b[2] - a[2]);
    return c.length ? c[Math.floor(Math.random() * Math.min(5, c.length))] : null;
  }
  function makeTask(type, lvl) {
    const r = st(), { x, y, d } = r.pos;
    const base = { type, sx: x, sy: y, sd: d, dest: rnd(0, DESTS.length - 1), lvl, coins: [], tolls: [], boxes: [], spots: [], fuel: 0 };
    const allowJ = lvl >= 1;
    if (type === 'go' || type === 'jed' || type === 'toll') {
      const D = distMap(x, y, 16);
      const [lo, hi] = type === 'go' ? [4, 8] : type === 'jed' ? [8, 15] : [10, 17];
      // často je cíl za autem: auto se musí otočit (↰↰ nebo ↱↱) – dobrý kandidát na vlastní blok
      const back = (a, c) => (a - x) * DX[d] + (c - y) * DY[d] <= -3;
      const tg = (r.done >= 1 && Math.random() < 0.5 && pickTarget(D, lo, hi, back)) || pickTarget(D, lo, hi); if (!tg) return null;
      const [tx, ty] = tg;
      const b = bfsBlocks(x, y, d, (a, c) => a === tx && c === ty, allowJ); if (!b) return null;
      const mid = b.tiles.slice(1, -1);
      if (type === 'toll') {
        const n = mid.length > 8 ? 2 : 1;
        shuffle(mid.slice(2, -1)).slice(0, n).forEach(p => base.tolls.push([p[0], p[1], 0]));
        if (!base.tolls.length) return null;
      } else {
        const n = rnd(2, 3), kind = r.kind;
        const v = rnd(2, 5);
        shuffle(mid).slice(0, n).forEach(p => base.coins.push([p[0], p[1], kind === 'mul' ? v : kind === 'desitka' ? rnd(4, 9) : rnd(1, 9)]));
      }
      reveal(x, y, 2); b.tiles.forEach(p => reveal(p[0], p[1], 1)); reveal(tx, ty, 2);
      return { ...base, tx, ty, ref: b.cost };
    }
    if (type === 'post') {
      const D = distMap(x, y, 8), cand = [];
      const n = rnd(3, 5), s = rnd(2, 3);
      for (const [k, dd] of D) {
        if (dd > 8) continue;
        const ax = Math.floor(k / 2048), ay = k % 2048;
        for (let e = 0; e < 4; e++) {
          let ok = true;
          for (let i = 1; i <= n * s && ok; i++) ok = road(ax + DX[e] * i, ay + DY[e] * i);
          if (ok) cand.push([ax, ay, e]);
        }
      }
      if (!cand.length) return null;
      const [ax, ay, e] = pick(cand);
      const b = bfsBlocks(x, y, d, (a, c, f) => a === ax && c === ay && f === e, true); if (!b) return null;
      for (let i = 1; i <= n; i++) base.boxes.push([ax + DX[e] * i * s, ay + DY[e] * i * s, 0]);
      const last = base.boxes[n - 1];
      reveal(x, y, 2); b.tiles.forEach(p => reveal(p[0], p[1], 1)); base.boxes.forEach(p => reveal(p[0], p[1], 1));
      return { ...base, tx: last[0], ty: last[1], ref: b.cost + 3 };
    }
    if (type === 'maze' || type === 'light') {
      const rt = type === 'maze' && (lvl === 5 && r.done < LVL_AT[5] + 2 || (lvl >= MIX && Math.random() < 0.3)) ? 1 : 0;
      const t = { ...base, dest: 0, seed: rnd(1, 2e9), rt, tx: x, ty: y };
      const tr = genTrack(t, 0); if (!tr) return null;
      const end = tr.cells[tr.cells.length - 1];
      // nejkratší: Dokud { Když volno ⬆️ { ⬆️ } jinak { (Když volno ↰ { ↰ } jinak) ↱ } } / Dokud { Když červená { ⏳ } jinak { ⬆️ } }
      return { ...t, tx: end[0], ty: end[1], ref: type === 'light' || rt ? 4 : 6 };
    }
    if (type === 'tree') {
      const D = distMap(x, y, 10), cand = [], k = 4;
      for (const [key, dd] of D) {
        const nx = Math.floor(key / 2048), ny = key % 2048;
        if (dd > 10 || nx % 2 || ny % 2) continue;
        for (let e = 0; e < 4; e++) for (const side of [3, 1]) {
          const p = (e + side) % 4;
          let ok = true;
          for (let m = 0; m <= k && ok; m++) {
            const mx = nx + DX[e] * 2 * m, my = ny + DY[e] * 2 * m;
            ok = road(mx, my) && road(mx + DX[p], my + DY[p]) && road(mx + 2 * DX[p], my + 2 * DY[p]);
            if (ok && m < k) ok = road(mx + DX[e], my + DY[e]) && road(mx + 2 * DX[p] + DX[e], my + 2 * DY[p] + DY[e]);
          }
          if (ok) cand.push([nx, ny, e, p]);
        }
      }
      if (!cand.length) return null;
      const [nx, ny, e] = pick(cand);
      const ms = shuffle([0, 1, 2, 3]).slice(0, 2);
      const spots = ms.map(m => [nx + DX[e] * (2 * m + 1), ny + DY[e] * (2 * m + 1), 0]);
      const block = (a, c) => spots.some(s => s[0] === a && s[1] === c);
      const b = bfsBlocks(x, y, d, (a, c, f) => a === nx && c === ny && f === e, true, block); if (!b) return null;
      const tx = nx + DX[e] * 2 * k, ty = ny + DY[e] * 2 * k;
      reveal(x, y, 2); b.tiles.forEach(p => reveal(p[0], p[1], 1));
      for (let m = 0; m <= 2 * k; m++) reveal(nx + DX[e] * m, ny + DY[e] * m, 1);
      // benzín: cesta k úseku + rovně + jedna objížďka (+4) a 2 pole navíc; objíždět každý úsek nestačí
      const fuel = (b.tiles.length - 1) + 2 * k + 4 + 2;
      return { ...base, tx, ty, spots, fuel, ref: b.cost + 10 };
    }
    return null;
  }

  /* ---------- karty s příklady ---------- */
  /** Příklad s mezerou, jehož výsledek je v: { a, op, b, gap: 'a'|'b' }, např. 12 = 8 + ▢. */
  function gapQ(v) {
    const k = st().kind;
    const plus = () => { const lo = Math.max(1, v - 9), a = rnd(lo, Math.max(lo, Math.min(9, v - 1))); return { a, op: '+', b: v - a, gap: 'b' }; };
    const minus = () => { const b = rnd(1, 9); return { a: v + b, op: '−', b, gap: 'b' }; };
    if (k === 'desitka') {
      if (v >= 11 && v <= 18) { const a = rnd(v - 9, 9); return { a, op: '+', b: v - a, gap: 'b' }; }
      const o = [];
      for (let a = 11; a <= v + 9; a++) { const b = a - v; if (b <= 9 && a % 10 < b) o.push(a); }
      if (o.length) { const a = pick(o); return { a, op: '−', b: a - v, gap: 'b' }; }
      return v >= 2 ? plus() : minus();
    }
    if (k === 'mul') {
      const f = [];
      for (let a = 2; a < v; a++) if (v % a === 0) f.push(a);
      if (S.settings.mulDivision && (Math.random() < 0.4 || !f.length)) { const c = pick(rows()); return { a: v * c, op: ':', b: c, gap: 'a' }; }
      if (f.length) { const a = pick(f); return { a, op: '×', b: v / a, gap: 'b' }; }
      return v >= 2 ? plus() : minus();
    }
    return v >= 2 && Math.random() < 0.5 ? plus() : minus();
  }
  const qVal = (q, x) => { const a = q.gap === 'a' ? x : q.a, b = q.gap === 'b' ? x : q.b;
    return q.op === '+' ? a + b : q.op === '−' ? a - b : q.op === '×' ? a * b : b ? a / b : 0; };
  const qText = (q, x) => `${q.gap === 'a' ? x : q.a} ${q.op} ${q.gap === 'b' ? x : q.b}`;

  /* ---------- program ---------- */
  const BLK = {
    F: { ico: '⬆️', name: 'Rovně', lvl: 0 },
    L: { ico: '↰', name: 'Doleva', lvl: 0 },
    R: { ico: '↱', name: 'Doprava', lvl: 0 },
    J: { ico: '⏩', name: 'Jeď', lvl: 1 },
    P: { ico: '🔁', name: 'Opakuj', lvl: 3 },
    D: { ico: '📦', name: 'Doruč', lvl: 3 },
    I: { ico: '❓', name: 'Když strom', lvl: 4 },
    W: { ico: '🔁', name: 'Dokud nejsi v cíli', lvl: 5 },
    Q: { ico: '❓', name: 'Když je…', lvl: 5 },
    A: { ico: '⏳', name: 'Počkej', lvl: 6 },
    B: { ico: '⚡', name: 'Turbo', lvl: 99, ab: 'turbo' },
    G: { ico: '⤴️', name: 'Skok', lvl: 99, ab: 'jump' },
    S: { ico: '🛣️', name: 'Pokládej silnici', lvl: 99, tool: 'mach' },
    X: { ico: '✋', name: 'Přestaň', lvl: 99, tool: 'mach' },
    Z: { ico: '💥', name: 'Zbourej', lvl: 99, tool: 'demo' },
    U: { ico: '🪝', name: 'Zvedni', lvl: 99, tool: 'crane' },
    K: { ico: '📍', name: 'Polož', lvl: 99, tool: 'crane' },
  };
  const Q_SENSE = { F: 'volno ⬆️ rovně', L: 'volno ↰ vlevo', R: 'volno ↱ vpravo', red: 'červená 🔴' };
  const bloku = n => `${n} ${n === 1 ? 'blok' : n >= 2 && n <= 4 ? 'bloky' : 'bloků'}`;
  const count = list => list.reduce((s, b) => s + 1 + (b.b ? count(b.b) : 0) + (b.a ? count(b.a) : 0), 0);
  /** Seznam podle cesty „“ / „1.b“ / „1.b.0.a“. */
  function listAt(path) {
    let l = T.prog;
    if (!path) return l;
    const p = path.split('.');
    for (let i = 0; i < p.length; i += 2) { const b = l[+p[i]]; if (!b || !b[p[i + 1]]) return null; l = b[p[i + 1]]; }
    return l;
  }
  function edit(fn) {
    T.hist.push(JSON.stringify(T.prog));
    if (T.hist.length > 60) T.hist.shift();
    fn();
    renderProg();
  }
  function addBlock(t, n, e, id) {
    const l = listAt(T.slot) || (T.slot = '', T.at = null, T.prog);
    const b = { t };
    const i = T.at == null || T.at > l.length ? l.length : T.at;
    if (e != null) { b.n = n; b.e = e; }
    if (t === 'C') b.id = id;
    if (t === 'P' || t === 'W') b.b = [];
    if (t === 'I') { b.a = []; b.b = []; }
    if (t === 'Q') { b.s = id; b.a = []; b.b = []; }
    edit(() => l.splice(i, 0, b));
    T.pick = '';
    if ('PIWQ'.includes(t)) { T.slot = `${T.slot ? T.slot + '.' : ''}${i}.${t === 'P' || t === 'W' ? 'b' : 'a'}`; T.at = null; }
    else T.at = i + 1 >= l.length ? null : i + 1;
    renderProg();
    SFX.tap();
  }
  function delBlock(path) {
    const p = path.split('.'), i = +p.pop(), l = listAt(p.join('.'));
    if (!l || !l[i]) return;
    edit(() => l.splice(i, 1));
    T.pick = ''; T.slot = p.join('.'); T.at = i >= l.length ? null : i;
    renderProg();
  }
  /** Mezera před i-tým blokem seznamu: klepnutím se tam přesune kurzor. */
  function gap(path, i, len) {
    const on = T.slot === path && (T.at == null ? i === len : T.at === i);
    return `<span class="cd-gap${on ? ' on' : ''}" data-cd-at="${path}|${i}"></span>`;
  }
  function listHtml(list, path) {
    return list.map((b, i) => gap(path, i, list.length) + blockHtml(b, path ? `${path}.${i}` : `${i}`)).join('') + gap(path, list.length, list.length);
  }
  function blockHtml(b, path) {
    const pk = T.pick === path ? ' pick' : '';
    if (b.t === 'P') return `<div class="cd-box rep"><button type="button" class="cd-blk cd-hd${pk}" data-cd-del="${path}">🔁 Opakuj <b>${esc(b.e)}</b> krát</button>
      ${bodyHtml(b.b, `${path}.b`)}</div>`;
    if (b.t === 'I') return `<div class="cd-box if"><button type="button" class="cd-blk cd-hd${pk}" data-cd-del="${path}">❓ Když je před tebou 🌳</button>
      ${bodyHtml(b.a, `${path}.a`)}<span class="cd-else">jinak</span>${bodyHtml(b.b, `${path}.b`)}</div>`;
    if (b.t === 'W') return `<div class="cd-box rep"><button type="button" class="cd-blk cd-hd${pk}" data-cd-del="${path}">🔁 Dokud nejsi v cíli 🏁</button>
      ${bodyHtml(b.b, `${path}.b`)}</div>`;
    if (b.t === 'Q') return `<div class="cd-box if"><button type="button" class="cd-blk cd-hd${pk}" data-cd-del="${path}">❓ Když je ${Q_SENSE[b.s]}</button>
      ${bodyHtml(b.a, `${path}.a`)}<span class="cd-else">jinak</span>${bodyHtml(b.b, `${path}.b`)}</div>`;
    if (b.t === 'C') { const f = fxOf(b.id); return `<button type="button" class="cd-blk cd-fx${pk}" data-cd-del="${path}" title="Vlastní blok">${f ? f.ico : '❔'}</button>`; }
    const x = BLK[b.t];
    return `<button type="button" class="cd-blk${pk}" data-cd-del="${path}" title="${x.name}">${x.ico}${b.t === 'J' ? ` <b>${esc(b.e)}</b>` : ''}</button>`;
  }
  function bodyHtml(list, path) {
    return `<div class="cd-body${T.slot === path ? ' sel' : ''}" data-cd-slot="${path}">${listHtml(list, path)}<span class="cd-plus">+</span></div>`;
  }
  function renderProg() {
    const el = $('#cdProg');
    el.innerHTML = (T.prog.length ? listHtml(T.prog, '') : '') + `<span class="cd-plus${T.slot ? '' : ' sel'}">${T.prog.length ? '+' : 'Sem klepnutím přidávej bloky ⬇️'}</span>` +
      (T.pick ? '<span class="cd-hint">Klepni na vybraný blok ještě jednou = smazat. Nové bloky se vloží za něj.</span>' : '');
    el.classList.toggle('sel', !T.slot);
    const n = count(T.prog);
    $('#cdCount').innerHTML = T.free ? `Bloků: <b>${n}</b>` : `Bloků: <b>${n}</b> · ✂️ nejkratší: ${T.task.ref}`;
    $('#cdUndo').disabled = !T.hist.length;
  }
  function renderPal() {
    const lvl = T.task.lvl >= MIX ? 9 : T.task.lvl, r = st();
    $('#cdPal').innerHTML = Object.entries(BLK).filter(([, x]) => (x.ab ? r.ab[x.ab] && T.veh !== 'mach' : x.lvl <= lvl || (T.free && T.veh === 'mach' && x.tool && r.tools[x.tool]))).map(([k, x]) =>
      `<button type="button" class="cd-pal-b" data-cd-add="${k}"><span>${x.ico}</span>${x.name}${k === 'J' ? ' N' : k === 'P' ? ' N×' : ''}</button>`).join('') +
      r.fx.map(f => `<button type="button" class="cd-pal-b fx" data-cd-add="C:${f.id}" title="${esc(fxText(f.p))}"><span>${f.ico}</span>${fxText(f.p, 4)}</button>`).join('') +
      (r.slots > ownFx() ? `<button type="button" class="cd-pal-b mk${T.mk ? ' on' : ''}" data-cd="mk"><span>🧩</span>${T.mk ? 'Zrušit' : 'Udělej blok'}</button>`
        : !r.slots && r.done >= 1 ? '<span class="cd-pal-hint">🧩 Vlastní blok koupíš ve 🏗️ Stavebninách</span>' : '');
  }
  /** Krátký popis obsahu vlastního bloku z ikon („↰ ↰“). */
  function fxText(p, max = 99) {
    const ic = [];
    const walk = l => l.forEach(b => { ic.push(b.t === 'J' || b.t === 'P' ? `${BLK[b.t].ico}${b.n}` : BLK[b.t].ico); if (b.b && (b.t === 'P' || b.t === 'W')) walk(b.b); });
    walk(p);
    return ic.length > max ? ic.slice(0, max).join('') + '…' : ic.join('');
  }
  /* ---------- tvorba vlastního bloku: klepni na první a poslední blok, vyber obrázek ---------- */
  function mkStart() {
    const r = st();
    if (T.mk) { T.mk = null; renderPal(); renderProg(); msg(''); return; }
    if (ownFx() >= r.slots) return;
    if (!T.prog.length) { msg('Nejdřív dej do programu bloky, ze kterých chceš udělat vlastní blok.', 'bad'); return; }
    T.mk = { a: null }; T.pick = '';
    renderPal(); renderProg();
    msg('🧩 Klepni na <b>první</b> blok, který má být ve vlastním bloku.');
  }
  function mkTap(path) {
    const p = path.split('.'), i = +p.pop(), list = p.join('.');
    if (!T.mk.a) { T.mk.a = { list, i }; T.pick = path; renderProg(); msg('🧩 Teď klepni na <b>poslední</b> blok (může to být i ten samý).'); return; }
    if (T.mk.a.list !== list) { msg('🧩 Poslední blok musí být ve stejné řadě jako první. Klepni znovu.', 'bad'); return; }
    const i0 = Math.min(T.mk.a.i, i), i1 = Math.max(T.mk.a.i, i);
    T.mk = { list, i0, i1 };
    T.pick = '';
    $('#cdCards').innerHTML = `<div class="cd-cards-in"><p><b>🧩 Jaký obrázek bude mít tvůj blok?</b></p>
      <div class="cd-num-grid">${FX_ICONS.map(e => `<button type="button" class="cd-card" data-cd-ico="${e}">${e}</button>`).join('')}</div>
      <button type="button" class="btn small" data-cd-card="x">Zpět</button></div>`;
    $('#cdCards').hidden = false;
  }
  function mkFinish(ico) {
    const r = st(), m = T.mk, l = listAt(m.list);
    $('#cdCards').hidden = true; T.mk = null;
    if (!l || !FX_ICONS.includes(ico)) { renderPal(); renderProg(); return; }
    const inline = list => list.flatMap(b => b.t === 'C' ? inline((fxOf(b.id) || { p: [] }).p)
      : [{ ...b, ...(b.b ? { b: inline(b.b) } : {}), ...(b.a ? { a: inline(b.a) } : {}) }]);
    const p = cleanProg(JSON.parse(JSON.stringify(inline(l.slice(m.i0, m.i1 + 1)))), 0, { n: 0 });
    if (!p.length) { renderPal(); renderProg(); return; }
    const id = Math.random().toString(36).slice(2, 10);
    r.fx.push({ id, ico, p });
    edit(() => l.splice(m.i0, m.i1 - m.i0 + 1, { t: 'C', id }));
    T.slot = m.list; T.at = m.i0 + 1 >= l.length ? null : m.i0 + 1;
    save(); SFX.reward(); confetti(30);
    renderPal(); renderProg();
    msg(`🧩 Hotovo! Tvůj blok ${ico} je dole v nabídce. Dá se použít kolikrát chceš a počítá se jako <b>1 blok</b>.`, 'good');
  }
  function delFx(id) {
    const r = st();
    r.fx = r.fx.filter(f => f.id !== id);
    if (T) {
      const strip = l => { for (let i = l.length - 1; i >= 0; i--) { const b = l[i]; if (b.t === 'C' && b.id === id) l.splice(i, 1); else { if (b.a) strip(b.a); if (b.b) strip(b.b); } } };
      strip(T.prog); T.hist = []; T.slot = ''; T.at = null; T.pick = '';
    }
    save();
  }
  /** Senzor pro blok „Když je…“: na co se auto dívá. */
  function senseCards() {
    const red = (T.task.lvl >= 6);
    $('#cdCards').innerHTML = `<div class="cd-cards-in"><p><b>❓ Na co se má auto podívat?</b></p>
      <div class="row-btns">${Object.entries(Q_SENSE).filter(([k]) => k !== 'red' || red).map(([k, v]) =>
        `<button type="button" class="btn" data-cd-q="${k}">Když je ${v}</button>`).join('')}</div>
      <p class="note">„Volno“ = auto tam může jet (je tam silnice a nic nestojí v cestě).</p>
      <button type="button" class="btn small" data-cd-card="x">Zpět</button></div>`;
    $('#cdCards').hidden = false;
  }
  /** Jeď N / Opakuj N×: 1) dítě vybere číslo, 2) doplní mezeru v příkladu, který dá to číslo. */
  function cards(t, n) {
    const el = $('#cdCards');
    if (!n) {
      T.pend = null;
      const max = t === 'J' ? 20 : 10, min = t === 'J' ? 1 : 2;
      el.innerHTML = `<div class="cd-cards-in"><p><b>${t === 'J' ? '⏩ Kolik polí má auto jet?' : '🔁 Kolikrát se má opakovat?'}</b> Spočítej to na mapě.</p>
        <div class="cd-num-grid">${Array.from({ length: max - min + 1 }, (_, i) => `<button type="button" class="cd-card" data-cd-n="${t}|${i + min}">${i + min}</button>`).join('')}</div>
        <button type="button" class="btn small" data-cd-card="x">Zpět</button></div>`;
    } else {
      T.pend = { t, n, q: gapQ(n), x: '' };
      renderGap();
    }
    el.hidden = false;
  }
  function renderGap() {
    const p = T.pend, q = p.q, box = `<span class="cd-gapbox${p.x ? '' : ' empty'}">${p.x || '?'}</span>`;
    const side = q.gap === 'a' ? `${box} ${q.op} ${q.b}` : `${q.a} ${q.op} ${box}`;
    $('#cdCards').innerHTML = `<div class="cd-cards-in"><p><b>${p.t === 'J' ? `⏩ Jeď ${p.n}` : `🔁 Opakuj ${p.n}×`}</b> – doplň číslo do příkladu:</p>
      <div class="cd-eq"><b>${p.n}</b> = ${side}</div>
      <div class="cd-pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(d => `<button type="button" class="cd-card" data-cd-k="${d}">${d}</button>`).join('')}
        <button type="button" class="cd-card" data-cd-k="del">⌫</button><button type="button" class="cd-card" data-cd-k="0">0</button>
        <button type="button" class="cd-card ok" data-cd-k="ok"${p.x ? '' : ' disabled'}>OK</button></div>
      <button type="button" class="btn small" data-cd-k="back">Zpět</button></div>`;
  }
  function gapKey(k) {
    const p = T.pend; if (!p) return;
    if (k === 'back') { cards(p.t); return; }
    if (k === 'del') p.x = p.x.slice(0, -1);
    else if (k === 'ok') {
      if (!p.x) return;
      const x = +p.x, v = qVal(p.q, x);
      const n = Number.isInteger(v) ? Math.max(0, Math.min(p.t === 'J' ? 40 : 20, v)) : 0;
      if (n !== p.n) T.gapBad++;
      $('#cdCards').hidden = true; T.pend = null;
      addBlock(p.t, n, qText(p.q, x));
      return;
    } else if (p.x.length < 3) p.x = (p.x === '0' ? '' : p.x) + k;
    SFX.tap(); renderGap();
  }

  /* ---------- kreslení ---------- */
  function draw() {
    const cv = $('#cdMap'); if (!cv || $('#code').hidden) return;
    const W = cv.clientWidth, H = cv.clientHeight, dpr = window.devicePixelRatio || 1;
    if (!W || !H) return;
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
    const g = cv.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const z = V.over ? 7 : V.z, x0 = V.cx - W / 2 / z, y0 = V.cy - H / 2 / z;
    const tx0 = Math.floor(x0), ty0 = Math.floor(y0), tx1 = Math.ceil(x0 + W / z), ty1 = Math.ceil(y0 + H / z);
    const sx = x => (x - x0) * z, sy = y => (y - y0) * z;
    g.fillStyle = '#cfd5de'; g.fillRect(0, 0, W, H);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    const bm = S.code ? builtMap() : new Map(), pl = S.code ? plants() : [], lamps = [];
    for (let x = tx0; x <= tx1; x++) for (let y = ty0; y <= ty1; y++) {
      const px = sx(x), py = sy(y);
      if (x < 0 || y < 0 || x >= WN || y >= WN) { g.fillStyle = '#8fa3b8'; g.fillRect(px, py, z + 1, z + 1); continue; }
      if (TRACK) {   // bludiště / hřiště místo města
        const on = TRACK.has(x * 2048 + y), mz = T.task.type === 'maze';
        g.fillStyle = on ? '#7d828a' : mz ? '#e3d58a' : '#b6d99a'; g.fillRect(px, py, z + 1, z + 1);
        if (!on && !V.over) {
          const e = mz ? (h(x, y, 7) < 0.85 ? '🌽' : '🌾') : h(x, y, 7) < 0.18 ? '🌳' : h(x, y, 7) < 0.24 ? '🌷' : '';
          if (e) { g.font = `${z * 0.78}px serif`; g.fillText(e, px + z / 2, py + z * 0.55); }
        }
        continue;
      }
      if (!isSeen(x, y)) {
        g.fillStyle = V.over ? '#aeb6c2' : '#dde2e9'; g.fillRect(px, py, z + 1, z + 1);
        if (!V.over && h(x, y, 5) < 0.12) { g.font = `${z * 0.7}px serif`; g.globalAlpha = 0.6; g.fillText('☁️', px + z / 2, py + z / 2); g.globalAlpha = 1; }
        continue;
      }
      const dd = district(x, y);
      if (road(x, y)) {
        g.fillStyle = '#7d828a'; g.fillRect(px, py, z + 1, z + 1);
        if (!V.over && z >= 24 && edAt(x, y) !== 'r') {
          g.fillStyle = 'rgba(255,255,255,.75)';
          const ox = x & 1, oy = y & 1, w = Math.max(2, z * 0.06);
          if (ox) g.fillRect(px + z * 0.25, py + z / 2 - w / 2, z * 0.5, w);
          if (oy) g.fillRect(px + z / 2 - w / 2, py + z * 0.25, w, z * 0.5);
          if (pl.length && !(x % 4) && !(y % 4) && powered(x, y, pl)) lamps.push([px + z * 0.15, py + z * 0.15]);
        }
        continue;
      }
      if (water(x, y)) { g.fillStyle = '#6fb7e8'; g.fillRect(px, py, z + 1, z + 1); continue; }
      g.fillStyle = DIST[dd].ground; g.fillRect(px, py, z + 1, z + 1);
      const b = bm.size ? bm.get(x * 2048 + y) : null;
      if (b) {
        const bi = bInfo(b), on = bi.inc || bi.r ? bi.r || (pl.length && powered(x, y, pl)) : false;
        if (V.over) { g.fillStyle = on ? '#ffd166' : '#e76f51'; g.fillRect(px, py, z + 1, z + 1); continue; }
        if (on) { g.fillStyle = '#ffe58a'; g.beginPath(); g.roundRect(px + z * 0.06, py + z * 0.06, z * 0.88, z * 0.88, z * 0.2); g.fill();
          g.strokeStyle = 'rgba(255,190,0,.9)'; g.lineWidth = Math.max(2, z * 0.06); g.stroke(); }
        g.font = `${z * 0.86}px serif`; g.fillText(bi.e, px + z / 2, py + z * 0.55);
        continue;
      }
      if (!V.over) { const o = objAt(x, y); if (o) { g.font = `${z * 0.72}px serif`; g.fillText(o, px + z / 2, py + z * 0.55); } }
    }
    lamps.forEach(([lx, ly]) => {
      const gr = g.createRadialGradient(lx, ly, 0, lx, ly, z * 0.55); gr.addColorStop(0, 'rgba(255,225,90,.9)'); gr.addColorStop(1, 'rgba(255,225,90,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(lx, ly, z * 0.55, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#fffbe0'; g.strokeStyle = '#c99700'; g.lineWidth = 1.5; g.beginPath(); g.arc(lx, ly, Math.max(3, z * 0.1), 0, Math.PI * 2); g.fill(); g.stroke();
    });
    if (!T) return;
    const t = T.task, icon = (p, e, k = 0.75) => { g.font = `${z * k}px serif`; g.fillText(e, sx(p[0]) + z / 2, sy(p[1]) + z * 0.55); };
    // cíl
    const pulse = 0.5 + 0.5 * Math.sin(performance.now() / 300);
    g.strokeStyle = `rgba(255,209,102,${0.5 + pulse * 0.5})`; g.lineWidth = Math.max(2, z * 0.1);
    if (!T.free) {
      g.beginPath(); g.arc(sx(t.tx) + z / 2, sy(t.ty) + z / 2, z * (V.over ? 2.5 : 0.62), 0, Math.PI * 2); g.stroke();
      if (t.type !== 'post') icon([t.tx, t.ty], goalIco(t), V.over ? 3 : 0.8);
    } else if (!V.over) {
      const r = S.code, o = T.veh === 'mach' ? r.pos : (r.tools.mach ? r.mpos : null);
      if (o) { g.globalAlpha = 0.7; icon([o.x, o.y], T.veh === 'mach' ? '🚗' : '🚜', 0.7); g.globalAlpha = 1; }
    }
    if (V.over) { drawCar(g, sx, sy, z, 3); return; }
    T.coins.forEach(c => { if (c.got) return; icon(c.p, '🪙', 0.6); g.font = `bold ${z * 0.32}px sans-serif`; g.fillStyle = '#5a3a00'; g.fillText(c.v, sx(c.p[0]) + z * 0.78, sy(c.p[1]) + z * 0.22); });
    t.tolls.forEach(p => icon(p, '🚧', 0.7));
    if (t.wp) t.wp.forEach((p, i) => {   // koho vyzvednout: žluté kolečko, ať je to ve městě vidět
      const got = T.wpHit && T.wpHit.has(i);
      if (!got) { g.fillStyle = 'rgba(255,209,102,.9)'; g.strokeStyle = '#c98a00'; g.lineWidth = 2; g.beginPath(); g.arc(sx(p[0]) + z / 2, sy(p[1]) + z / 2, z * 0.48, 0, Math.PI * 2); g.fill(); g.stroke(); }
      g.globalAlpha = got ? 0.4 : 1; icon(p, got ? '✅' : JOBS[t.job].wp, 0.75); g.globalAlpha = 1;
    });
    (T.lights || []).forEach(l => {   // semafor: barevné kolečko na silnici
      const cx = sx(l[0]) + z / 2, cy = sy(l[1]) + z / 2;
      g.fillStyle = l[2] ? 'rgba(230,57,70,.35)' : 'rgba(42,157,143,.35)'; g.fillRect(sx(l[0]), sy(l[1]), z, z);
      g.fillStyle = '#222'; g.beginPath(); g.roundRect(cx - z * 0.17, cy - z * 0.36, z * 0.34, z * 0.72, z * 0.08); g.fill();
      g.fillStyle = l[2] ? '#ff3b3b' : '#4a2222'; g.beginPath(); g.arc(cx, cy - z * 0.17, z * 0.12, 0, Math.PI * 2); g.fill();
      g.fillStyle = l[2] ? '#1d3b2f' : '#3ddc84'; g.beginPath(); g.arc(cx, cy + z * 0.17, z * 0.12, 0, Math.PI * 2); g.fill();
    });
    T.boxes.forEach(b => icon(b.p, b.done ? '📬' : '📫', 0.7));
    t.spots.forEach((p, i) => icon(p, T.trees && T.trees.includes(i) ? '🌳' : '❔', T.trees && T.trees.includes(i) ? 0.85 : 0.55));
    drawCar(g, sx, sy, z, 1 + (T.hop || 0));
    V.arrows = [];
    if (!T.free) { const a = edgeArrow(g, W, H, sx, sy, z, [t.tx, t.ty], t.type === 'post' ? '📫' : goalIco(t), '#e09f00'); if (a) V.arrows.push([...a, 'goal']); }
    const ca = edgeArrow(g, W, H, sx, sy, z, [Math.round(T.car.x), Math.round(T.car.y)], T.veh === 'mach' ? '🚜' : '🚗', '#d62828'); if (ca) V.arrows.push([...ca, 'car']);
  }
  function drawCar(g, sx, sy, z, k) {
    const c = T.car, car = carOf();
    if (T.veh === 'mach') {
      const cx = sx(c.x) + z / 2, cy = sy(c.y) + z / 2;
      g.font = `${z * 0.85 * k}px serif`; g.fillText('🚜', cx, cy + z * 0.05);
      g.save(); g.translate(cx, cy); g.rotate(c.ang * Math.PI / 2); g.fillStyle = '#e63946';
      g.beginPath(); g.moveTo(0, -z * 0.62 * k); g.lineTo(-z * 0.14 * k, -z * 0.42 * k); g.lineTo(z * 0.14 * k, -z * 0.42 * k); g.fill(); g.restore();
      if (T.carry) { g.font = `${z * 0.5 * k}px serif`; g.fillText(bInfo(T.carry).e, cx + z * 0.32, cy - z * 0.38); }
      return;
    }
    g.save();
    g.translate(sx(c.x) + z / 2, sy(c.y) + z / 2);
    g.rotate(c.ang * Math.PI / 2);
    g.scale(k, k);
    const w = z * 0.46, l = z * 0.74;
    g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(-w / 2 + 2, -l / 2 + 3, w, l);
    g.fillStyle = '#222';
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => g.fillRect(a * w / 2 - (a > 0 ? 0 : 3), b * l * 0.28 - 4, 3, 8));
    g.fillStyle = car ? CAR_COL[car.tier] || '#e63946' : '#e63946';
    g.beginPath(); g.roundRect(-w / 2, -l / 2, w, l, w * 0.3); g.fill();
    g.fillStyle = '#bfe6ff'; g.fillRect(-w * 0.35, -l * 0.28, w * 0.7, l * 0.18);
    g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(-w * 0.3, l * 0.18, w * 0.6, l * 0.1);
    g.fillStyle = '#fff6a8'; g.fillRect(-w * 0.4, -l / 2, w * 0.18, 3); g.fillRect(w * 0.22, -l / 2, w * 0.18, 3);
    g.restore();
  }
  let rafOn = false;
  function loop() {
    if (!T || $('#code').hidden) { rafOn = false; return; }
    draw();
    requestAnimationFrame(loop);
  }
  function startLoop() { if (!rafOn) { rafOn = true; requestAnimationFrame(loop); } }
  function center(onTask) {
    if (!T) return;
    const gb = $('[data-cd="goal"]'); if (gb) gb.hidden = !!T.free;   // ve volné jízdě cíl není
    if (onTask && !T.free) {
      let x0 = Math.min(T.task.sx, T.task.tx), x1 = Math.max(T.task.sx, T.task.tx), y0 = Math.min(T.task.sy, T.task.ty), y1 = Math.max(T.task.sy, T.task.ty);
      (T.task.wp || []).forEach(p => { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); });
      if (TRACK) for (const k of TRACK) { const x = Math.floor(k / 2048), y = k % 2048; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      V.cx = (x0 + x1) / 2 + 0.5; V.cy = (y0 + y1) / 2 + 0.5;
      const cv = $('#cdMap'), W = cv && cv.clientWidth, H = cv && cv.clientHeight;
      if (W && H) {   // celá cesta (auto i cíl, u bludiště celé bludiště) se musí vejít, jinak oddálit až na nejmenší zoom
        const fit = Math.min(W / (x1 - x0 + 3), H / (y1 - y0 + 3));
        if (fit < V.z) V.z = Math.max(22, Math.floor(fit));
      }
    }
    else { V.cx = T.car.x + 0.5; V.cy = T.car.y + 0.5; }
  }
  function centerGoal() { if (T && !T.free) { V.over = false; V.cx = T.task.tx + 0.5; V.cy = T.task.ty + 0.5; } }
  /** Šipka na okraji mapy, když je věc mimo výřez: ukazuje směr a dá se na ni klepnout. */
  function edgeArrow(g, W, H, sx, sy, z, p, e, col) {
    const px = sx(p[0]) + z / 2, py = sy(p[1]) + z / 2, m = 30, mr = 90;   // vpravo jsou tlačítka mapy
    if (px >= 0 && px <= W && py >= 0 && py <= H) return null;
    const cx = (m + W - mr) / 2, cy = H / 2, dx = px - cx, dy = py - cy;
    const k = Math.min((dx > 0 ? W - mr - cx : cx - m) / Math.abs(dx || 1e-6), (H / 2 - m) / Math.abs(dy || 1e-6));
    const ax = cx + dx * k, ay = cy + dy * k, ang = Math.atan2(dy, dx);
    g.save(); g.translate(ax, ay);
    g.fillStyle = 'rgba(255,255,255,.95)'; g.strokeStyle = col; g.lineWidth = 3;
    g.beginPath(); g.arc(0, 0, 22, 0, Math.PI * 2); g.fill(); g.stroke();
    g.rotate(ang); g.fillStyle = col;
    g.beginPath(); g.moveTo(34, 0); g.lineTo(22, -9); g.lineTo(22, 9); g.closePath(); g.fill();
    g.restore();
    g.font = '24px serif'; g.fillText(e, ax, ay + 2);
    return [ax, ay];
  }

  /* ---------- obrazovky ---------- */
  const head = (title, sc) => { $('#cdHead').innerHTML = title; $('#cdScore').innerHTML = sc; };
  const score = () => `🪙 ${st().coins}`;
  function openCode() {
    stopRun();
    const om = $('#orderModal'); if (om) om.hidden = true;
    show('code');
    menu();
  }
  function menu() {
    const r = st();
    if (T && T.place) { r.coins += T.place.pr; save(); }   // rozestavěná koupě: mince zpátky
    T = null;
    if (!r.seen.length) { reveal(SX, SY, 2); save(); }
    const mine = CARS.filter(c => S.cars[c.id]), car = carOf();
    head('🧑‍💻 Programátor', score());
    $('#cdPlay').hidden = true; $('#cdShop').hidden = true;
    const m = $('#cdMenu'); m.hidden = false;
    const lvl = lvlOf(r.done);
    const inc = income();
    m.innerHTML = `<p class="note">Poskládej z bloků program a auto podle něj pojede. Za každý úkol se odkryje kus města
        a dostaneš mince 🪙 – víc za nejkratší program a za úkol napoprvé bez chyby. Za mince si ve 🏗️ Stavebninách
        koupíš stavby do města, elektrárny a vlastní bloky.</p>
      <h3>🔢 Co budeš počítat?</h3>
      <div class="row-btns">${Object.entries(KINDS).map(([k, x]) =>
        `<button class="btn${k === r.kind ? ' btn-primary' : ''}" type="button" data-cd-kind="${k}">${x.name}</button>`).join('')}</div>
      <h3>🚗 Kterým autem pojedeš?</h3>
      ${mine.length ? `<div class="cd-cars">${mine.map(c => `<button type="button" class="cd-carpick${car && car.id === c.id ? ' on' : ''}" data-cd-car="${c.id}">
          <img src="${c.img}" alt=""><span>${esc(c.name)}</span></button>`).join('')}</div>`
        : '<p class="note">V garáži zatím nemáš žádné auto, pojedeš červeným autíčkem. Auta získáš za počítání.</p>'}
      <div class="cd-stats">🪙 ${r.coins} mincí · 🏗️ ${r.built.length} staveb${inc.n ? ` (+${inc.n} 🪙 za úkol)` : ''} · 🏁 ${r.done} úkolů · 🗺️ ${DIST[district(r.pos.x, r.pos.y)].name} · bloky: ${Object.values(BLK).filter(b => b.lvl <= lvl).map(b => b.ico).join(' ')}</div>
      <div class="row-btns"><button class="btn btn-primary" type="button" data-cd="play">${r.task ? 'Pokračovat v úkolu ▶' : 'Jedeme! ▶'}</button>
        <button class="btn" type="button" data-cd="free">🗺️ Volná jízda</button>
        <button class="btn" type="button" data-cd="shop">🏗️ Stavebniny</button>
        <button class="btn" type="button" data-go="games">Jiná hra</button></div>`;
  }

  /* ---------- Stavebniny ---------- */
  let shopFrom = 'play';
  /** Stavebniny jako samostatná stránka (jako sklad v Obchodě); lišta se Zpět zůstává nahoře. */
  function shop(note = '') {
    const r = st(), open = !$('#cdShop').hidden;
    if (!open) shopFrom = T ? 'play' : 'menu';
    if (!T) { play(); }
    if (T.run) return;
    if (T.place) { r.coins += T.place.pr; T.place = null; save(); }
    T.mk = null;
    const inc = income(), pl = plants();
    const card = (x, kind) => {
      const pr = priceOf(x), can = r.coins >= pr;
      const info = kind === 'b' ? `+${x.inc} 🪙 za úkol, s elektřinou +${x.inc * 2}${JOB_OF[x.id] ? ` · dává zakázky ${JOBS[JOB_OF[x.id]].goal}` : ''}` : `osvětlí okolí ${x.r} polí`;
      return `<button type="button" class="cd-item${can ? '' : ' poor'}" data-cd-buy="${x.id}"${can ? '' : ' disabled'}>
        <span class="cd-item-e">${x.e}</span><b>${x.name}</b><small>${info}${owned(x.id) ? ` · máš ${owned(x.id)}` : ''}</small><span class="cd-price">${pr} 🪙</span></button>`;
    };
    const slot = r.slots < SLOT_PRICE.length ? SLOT_PRICE[r.slots] : 0;
    const back = shopFrom === 'menu' ? '← Zpět do menu' : T.free ? `← Zpět do ${T.veh === 'mach' ? 'stavění' : 'volné jízdy'}` : T.done ? '← Zpět' : '← Zpět k úkolu';
    $('#cdShop').innerHTML = `<div class="cd-shop-top"><button type="button" class="btn" data-cd="shopx">${back}</button>
        <b>🏗️ Stavebniny</b><span class="cd-shop-coins">${r.coins} 🪙</span></div>
      <div class="cd-shop">${note ? `<p class="msg good">${note}</p>` : ''}${inc.n ? `<p class="note">Tvoje stavby ti dávají +${inc.n} 🪙 za každý úkol.</p>` : ''}
      <h4>🧩 Vlastní bloky</h4>
      <p class="note">Z několika bloků uděláš jeden svůj. V programu se pak počítá jako 1 blok a dá se použít kolikrát chceš.
        Hodí se na to, co děláš pořád dokola.</p>
      <details class="cd-fxhelp"${r.slots && !ownFx() ? ' open' : ''}><summary>💡 Jak na to a příklady</summary>
        <ol><li>Poskládej bloky do programu jako obvykle.</li>
          <li>Klepni u bloků na <b>🧩 Udělej blok</b>.</li>
          <li>Klepni na <b>první</b> a pak na <b>poslední</b> blok, který do něj patří.</li>
          <li>Vyber obrázek. Nový blok najdeš mezi ostatními bloky.</li></ol>
        <div class="cd-fxex"><span>↱ ↱</span><b>→ 🔄</b><small>Otoč se. Auto stojí často obráceně, tohle ušetří blok pokaždé.</small></div>
        <div class="cd-fxex"><span>↰ ⏩ Jeď 2 ↱</span><b>→ 🦘</b><small>Uhni o ulici vlevo a jeď dál stejným směrem.</small></div>
        <div class="cd-fxex"><span>↱ ⏩ Jeď 2 ↰</span><b>→ 🐸</b><small>To samé doprava.</small></div>
        <p class="note">Vlastní blok jde dát i do 🔁 Opakuj. Když ho už nepotřebuješ, smažeš ho tady 🗑️ a místo na nový ti zůstane.</p></details>
      <div class="cd-shop-grid">${slot ? `<button type="button" class="cd-item${r.coins >= slot ? '' : ' poor'}" data-cd-buy="slot"${r.coins >= slot ? '' : ' disabled'}>
          <span class="cd-item-e">🧩</span><b>${r.slots ? 'Další vlastní blok' : 'Vlastní blok'}</b><small>máš ${r.slots} z ${SLOT_PRICE.length}</small><span class="cd-price">${slot} 🪙</span></button>` : ''}
        ${r.fx.filter(f => !isReady(f.id)).map(f => `<div class="cd-item own"><span class="cd-item-e">${f.ico}</span><small>${esc(fxText(f.p))}</small>
          <button type="button" class="btn small" data-cd-fxdel="${f.id}">${T.fxDel === f.id ? 'Opravdu smazat?' : '🗑️'}</button></div>`).join('')}</div>
      <h4>🎁 Hotové bloky</h4>
      <p class="note">Bloky, které už někdo poskládal za tebe. Počítají se jako 1 blok a nezabírají místo na tvoje vlastní bloky.
        Podívej se, co je uvnitř – a pak si zkus udělat vlastní.</p>
      <div class="cd-shop-grid">${READY.map(x => {
        const have = fxOf(x.id), lock = x.at && r.done < x.at, can = !have && !lock && r.coins >= x.price;
        return have ? `<div class="cd-item own"><span class="cd-item-e">${x.ico}</span><b>${x.name}</b><small>${esc(fxText(x.p))} · ${x.info}</small><span class="cd-price">✓ máš</span></div>`
          : `<button type="button" class="cd-item${can ? '' : ' poor'}" data-cd-buy="fx:${x.id}"${can ? '' : ' disabled'}><span class="cd-item-e">${x.ico}</span><b>${x.name}</b>
            <small>${lock ? `🔒 od ${x.at}. úkolu` : `${esc(fxText(x.p))} · ${x.info}`}</small><span class="cd-price">${x.price} 🪙</span></button>`;
      }).join('')}</div>
      <h4>🚗 Schopnosti auta</h4>
      <p class="note">Nové bloky, které umí jen auto. Fungují v úkolech i ve volné jízdě.</p>
      <div class="cd-shop-grid">${ABIL.map(x => r.ab[x.id] ? `<div class="cd-item own"><span class="cd-item-e">${x.e}</span><b>${x.name}</b><small>${x.info}</small><span class="cd-price">✓ máš</span></div>`
        : `<button type="button" class="cd-item${r.coins >= x.price ? '' : ' poor'}" data-cd-buy="a:${x.id}"${r.coins >= x.price ? '' : ' disabled'}><span class="cd-item-e">${x.e}</span><b>${x.name}</b><small>${x.info}</small><span class="cd-price">${x.price} 🪙</span></button>`).join('')}</div>
      <h4>🚜 Volná jízda a stavění</h4>
      <p class="note">Ve 🗺️ Volné jízdě jezdíš městem bez úkolu. Stavebním strojem pokládáš silnice (křižovatky vzniknou samy), bouráš a přenášíš stavby – všechno programem z bloků.</p>
      <div class="cd-shop-grid">${TOOLS.map(x => r.tools[x.id] ? `<div class="cd-item own"><span class="cd-item-e">${x.e}</span><b>${x.name}</b><small>${x.info}</small><span class="cd-price">✓ máš</span></div>`
          : `<button type="button" class="cd-item${r.coins >= x.price && (x.id === 'mach' || r.tools.mach) ? '' : ' poor'}" data-cd-buy="t:${x.id}"${r.coins >= x.price && (x.id === 'mach' || r.tools.mach) ? '' : ' disabled'}>
          <span class="cd-item-e">${x.e}</span><b>${x.name}</b><small>${x.info}${x.id === 'mach' || r.tools.mach ? '' : ' (nejdřív stavební stroj)'}</small><span class="cd-price">${x.price} 🪙</span></button>`).join('')}
        ${passOn() ? `<div class="cd-item own"><span class="cd-item-e">🎮</span><b>Jízda šipkami</b><small>platí do konce dneška</small><span class="cd-price">✓ máš</span></div>`
          : `<button type="button" class="cd-item${r.coins >= PASS_PRICE ? '' : ' poor'}" data-cd-buy="pass"${r.coins >= PASS_PRICE ? '' : ' disabled'}>
          <span class="cd-item-e">🎮</span><b>Jízda šipkami</b><small>ve Volné jízdě řídíš auto šipkami bez programu, do konce dneška</small><span class="cd-price">${PASS_PRICE} 🪙</span></button>`}</div>
      <h4>🏠 Stavby do města</h4>
      <p class="note">Postavíš je na volné místo na mapě. Po každém úkolu ti něco vydělají.</p>
      <div class="cd-shop-grid">${BUILD.map(x => card(x, 'b')).join('')}</div>
      <h4>⚡ Elektrárny</h4>
      <p class="note">Rozsvítí lampy a okna v okolí. Stavby s elektřinou vydělávají dvakrát víc.${pl.length ? ` Máš ${pl.length}.` : ''}</p>
      <div class="cd-shop-grid">${POWER.map(x => card(x, 'p')).join('')}</div></div>`;
    $('#cdCards').hidden = true; $('#cdMenu').hidden = true; $('#cdPlay').hidden = true; $('#cdShop').hidden = false;
    if (!open) window.scrollTo(0, 0);
  }
  function shopClose(toMap) {
    $('#cdShop').hidden = true;
    if (!toMap && shopFrom === 'menu') menu(); else $('#cdPlay').hidden = false;
  }
  function buy(id) {
    const r = st();
    if (id.startsWith('fx:') || id.startsWith('a:')) {
      const x = id.startsWith('fx:') ? READY.find(o => `fx:${o.id}` === id) : ABIL.find(o => `a:${o.id}` === id);
      if (!x || r.coins < x.price) return;
      if (id.startsWith('fx:')) { if (fxOf(x.id) || (x.at && r.done < x.at)) return; r.fx.push({ id: x.id, ico: x.ico, p: cleanProg(JSON.parse(JSON.stringify(x.p)), 0, { n: 0 }) }); }
      else { if (r.ab[x.id]) return; r.ab[x.id] = 1; }
      r.coins -= x.price; save(); SFX.reward(); confetti(30);
      head($('#cdHead').innerHTML, score()); if (T) renderPal();
      shop(`${x.ico || x.e} <b>${x.name}</b> je tvůj! Najdeš ho mezi bloky.`);
      return;
    }
    if (id === 'slot') {
      const pr = SLOT_PRICE[r.slots]; if (!pr || r.coins < pr) return;
      r.coins -= pr; r.slots++; save(); SFX.reward(); confetti(30);
      head($('#cdHead').innerHTML, score()); renderPal();
      const how = 'Klepni u bloků na <b>🧩 Udělej blok</b>, pak na první a poslední blok v programu, ze kterých ho chceš složit.';
      msg(`🧩 Máš vlastní blok! ${how}`, 'good');
      shop(`🧩 Koupeno! ${how}`);
      return;
    }
    if (id === 'pass' || id.startsWith('t:')) {
      const tl = TOOLS.find(t => `t:${t.id}` === id);
      const pr = tl ? tl.price : PASS_PRICE;
      if (r.coins < pr || (tl && (r.tools[tl.id] || (tl.id !== 'mach' && !r.tools.mach))) || (!tl && passOn())) return;
      r.coins -= pr;
      if (tl) r.tools[tl.id] = 1; else r.free = dayKey();
      save(); SFX.reward(); confetti(30);
      head($('#cdHead').innerHTML, score());
      if (T.free) { taskBox(); renderPal(); }
      const t = `${tl ? `${tl.e} ${tl.name} je tvůj!` : '🎮 Jízda šipkami platí do konce dneška.'}${T.free ? '' : ' Najdeš to ve 🗺️ Volné jízdě (v menu).'}`;
      msg(t, 'good'); shop(t);
      return;
    }
    const x = BY_ID[id]; if (!x) return;
    const pr = priceOf(x); if (r.coins < pr) return;
    r.coins -= pr; save(); SFX.tap();
    T.place = { id, pr };
    shopClose(true); V.over = false; $('[data-cd="over"]')?.classList.remove('on');
    head($('#cdHead').innerHTML, score());
    msg(`${x.e} Klepni na mapě na <b>volné místo</b> (tráva, ne silnice), kam ${x.name.toLowerCase()} postavíš. Mapu můžeš posouvat.
      <div class="row-btns"><button type="button" class="btn small" data-cd="placex">Zrušit (vrátit ${pr} 🪙)</button></div>`);
  }
  function placeAt(px, py) {
    const r = st(), cv = $('#cdMap'), rc = cv.getBoundingClientRect(), z = V.z;
    const x = Math.floor(V.cx - cv.clientWidth / 2 / z + (px - rc.left) / z), y = Math.floor(V.cy - cv.clientHeight / 2 / z + (py - rc.top) / z);
    const x0 = BY_ID[T.place.id];
    if (x < 0 || y < 0 || x >= WN || y >= WN || !isSeen(x, y)) { msg(`${x0.e} Tam je mlha. Stav jen v odkryté části města.`, 'bad'); return; }
    if (road(x, y) || water(x, y)) { msg(`${x0.e} Na silnici ani do vody stavět nejde. Vyber trávu.`, 'bad'); return; }
    if (builtMap().has(x * 2048 + y)) { msg(`${x0.e} Tady už něco stojí. Vyber jiné místo.`, 'bad'); return; }
    r.built.push([x, y, x0.id]); T.place = null; save();
    SFX.reward(); confetti(20);
    const lit = !x0.r && powered(x, y);
    msg(`${x0.e} ${x0.name} stojí!${x0.r ? ` Rozsvítí okolí ${x0.r} polí.` : lit ? ' Má elektřinu, vydělá dvakrát víc. ⚡' : ' Bez elektřiny. Elektrárna poblíž by zdvojnásobila výdělek.'}
      ${T.done && !T.free ? `<div class="row-btns"><button class="btn btn-primary" type="button" data-cd="next">Další úkol ▶</button><button class="btn" type="button" data-cd="shop">🏗️ Stavebniny</button></div>` : ''}`, 'good');
  }
  function play() {
    TRACK = null;
    const r = st();
    const task = r.task || newTask();
    T = { task, prog: [], hist: [], slot: '', at: null, pick: '', pend: null, gapBad: 0, mk: null, place: null, fxDel: '', run: null, tries: 0, mv: 0,
      car: { x: task.sx, y: task.sy, d: task.sd, ang: task.sd }, coins: [], boxes: [], trees: null };
    resetObjs();
    $('#cdMenu').hidden = true; $('#cdShop').hidden = true; $('#cdPlay').hidden = false; $('#cdCards').hidden = true; $('#cdAsk').hidden = true;
    const car = carOf();
    head(`${car ? `<img class="cd-headcar" src="${car.img}" alt=""> ` : ''}🧑‍💻 Úkol ${task.retry ? `${r.done} znovu ✂️` : r.done + 1}`, score());
    $('#cdTask').innerHTML = taskText();
    msg('');
    renderPal(); renderProg(); setRunning(false);
    center(true);
    startLoop();
  }
  const passOn = () => st().free === dayKey();
  const freeHead = () => T.veh === 'mach' ? '🚜 Stavění' : '🗺️ Volná jízda';
  function playFree(veh) {
    TRACK = null;
    const r = st();
    if (veh === 'mach' && !r.tools.mach) veh = 'car';
    const p = veh === 'mach' ? r.mpos : r.pos;
    const task = { type: 'free', sx: p.x, sy: p.y, sd: p.d, tx: -9, ty: -9, dest: 0, ref: 0, fuel: 0, lvl: Math.min(9, lvlOf(r.done)),
      coins: [], tolls: [], boxes: [], spots: [] };
    T = { task, free: true, veh, prog: [], hist: [], slot: '', at: null, pick: '', pend: null, gapBad: 0, mk: null, place: null, fxDel: '',
      run: null, tries: 0, carry: r.carry, edited: false, car: null, coins: [], boxes: [], trees: null };
    resetObjs();
    reveal(p.x, p.y, 2);
    $('#cdMenu').hidden = true; $('#cdShop').hidden = true; $('#cdPlay').hidden = false; $('#cdCards').hidden = true; $('#cdAsk').hidden = true;
    head(freeHead(), score());
    taskBox();
    msg('');
    renderPal(); renderProg(); setRunning(false);
    center(false);
    startLoop();
  }
  /** Horní panel volné jízdy: přepínání auto / stroj, šipky (s průkazem na dnešek). */
  function taskBox() {
    const r = st(), car = T.veh !== 'mach';
    const arrows = car && passOn() ? `<div class="cd-arrows"><button type="button" class="cd-card" data-cd-arrow="L">↰</button>
        <button type="button" class="cd-card" data-cd-arrow="F">⬆️</button><button type="button" class="cd-card" data-cd-arrow="R">↱</button>
        <span>Jízda šipkami platí celý dnešek (i šipky na klávesnici).</span></div>` : '';
    $('#cdTask').innerHTML = `<div class="row-btns cd-veh">
        <button type="button" class="btn small${car ? ' btn-primary' : ''}" data-cd="veh-car">🚗 Auto</button>
        ${r.tools.mach ? `<button type="button" class="btn small${car ? '' : ' btn-primary'}" data-cd="veh-mach">🚜 Stavební stroj</button>` : ''}
        <button type="button" class="btn small" data-cd="shop">🏗️ Stavebniny</button>
        <button type="button" class="btn small" data-cd="menu">↩ Úkoly</button></div>
      <p>${car ? '🗺️ Jezdi městem, kam chceš. Program pojede z místa, kde auto stojí.' : `🚜 Stroj jezdí i po trávě. ${T.carry ? `Veze ${bInfo(T.carry).e}.` : ''}
        ${r.tools.demo || r.tools.crane ? '' : 'Bourání a jeřáb koupíš ve 🏗️ Stavebninách.'}`}
        ${!car || passOn() ? '' : ` Jízdu šipkami na celý dnešek koupíš ve 🏗️ Stavebninách za ${PASS_PRICE} 🪙.`}</p>${arrows}`;
  }
  function resetObjs() {
    const t = T.task;
    if (T.free && T.car) return;
    T.car = { x: t.sx, y: t.sy, d: t.sd, ang: t.sd };
    T.coins = t.coins.map(p => ({ p, v: p[2], got: false }));
    T.boxes = t.boxes.map(p => ({ p, done: false }));
    T.tollsHit = new Set(); T.wpHit = new Set();
    T.moved = 0; T.mistakes = 0; T.trees = null;
    TRACK = null; T.lights = null;
    if (isTrack(t)) {
      const tr = genTrack(t, T.mv || 0);
      if (tr) {
        TRACK = new Set(tr.cells.map(p => p[0] * 2048 + p[1]));
        T.lights = tr.lights.map(l => [...l]);
        const e = tr.cells[tr.cells.length - 1]; t.tx = e[0]; t.ty = e[1];
      }
    }
  }
  function taskText() {
    const t = T.task, [e, to] = DESTS[t.dest];
    const NEWS = { jed: '🆕 Nový blok <b>⏩ Jeď N</b>: vybereš kartu s příkladem, kolik polí má auto jet.',
      toll: '🆕 Na cestě je <b>mýto 🚧</b>: musíš jím projet a spočítat příklad. Objet ho nejde.',
      post: '🆕 Nové bloky <b>🔁 Opakuj</b> a <b>📦 Doruč</b>: bloky uvnitř Opakuj se zopakují tolikrát, kolik ukáže karta.',
      tree: '🆕 Nový blok <b>❓ Když</b>: když je před autem strom, udělá bloky nahoře, jinak bloky pod „jinak“.',
      maze: '🆕 Nové bloky <b>🔁 Dokud nejsi v cíli</b> a <b>❓ Když je volno</b>: auto se samo podívá, kam může jet. Zkus: <b>🔁 Dokud nejsi v cíli</b> → do něj <b>❓ Když je volno ⬆️</b> → do horní části ⬆️ Rovně, pod „jinak“ ↱ Doprava. Takový program projede jakékoli bludiště!',
      light: '🆕 Nový blok <b>⏳ Počkej</b> a nová otázka <b>❓ Když je červená 🔴</b>: auto pozná, že semafor před ním svítí červeně.' };
    let s = '';
    if (t.type === 'job') {
      const J = JOBS[t.job];
      s = t.job === 'fire' ? `🚒 <b>Zakázka od hasičů:</b> hoří! 🔥 Dojeď k ohni, než se rozhoří – stihneš to jen na <b>${t.fuel} ${t.fuel < 5 ? 'pole' : 'polí'}</b>.`
        : t.job === 'hosp' ? `🏥 <b>Zakázka od nemocnice:</b> vyzvedni pacienta 🤕 (projeď kolem něj) a odvez ho do nemocnice 🏥.`
        : t.job === 'school' ? `🏫 <b>Zakázka od školy:</b> posbírej ${t.wp.length === 3 ? 'tři děti' : 'dvě děti'} 🧒 (projeď kolem nich) a odvez je do školy 🏫. Pořadí si vyber sám.`
        : `🍦 <b>Zakázka od zmrzlinárny:</b> rozvez zmrzlinu ${t.wp.length === 3 ? 'třem dětem' : 'dvěma dětem'} 🧒 a vrať se do zmrzlinárny 🍦, než zmrzlina roztaje – vydrží <b>${t.fuel} ${t.fuel < 5 ? 'pole' : 'polí'}</b>.`;
      s += ` Za zakázku <b>+${J.coin} 🪙</b> navíc.`;
    }
    else if (t.type === 'maze') s = `🌽 <b>Kukuřičné bludiště</b>: dojeď do cíle 🏁. Při každé ze 3 zkoušek je bludiště jiné, takže vyklikaná cesta nestačí –
      auto se musí <b>samo dívat</b>, kam může jet (🔁 Dokud nejsi v cíli + ❓ Když je volno).${t.rt ? ' Tohle bludiště zatáčí <b>jen doprava</b>.' : ' Zatáčí doleva i doprava.'}`;
    else if (t.type === 'light') s = `🚦 <b>Dopravní hřiště</b>: dojeď rovně do cíle 🏁. Semafory svítí při každé ze 3 zkoušek jinak. Na červenou musíš ⏳ počkat,
      ale na zelenou se nestojí. Pomůže 🔁 Dokud nejsi v cíli + ❓ Když je červená.`;
    else if (t.type === 'post') s = `📦 Rozvez balíky do všech ${t.boxes.length} schránek 📫. Ve schránce zastav a dej <b>📦 Doruč</b>.`;
    else if (t.type === 'tree') s = `🌳 Dojeď ${to} ${e}. Na místech ❔ může spadnout strom, ale nevíš kde. Program musí dojet, ať spadne kdekoli nebo nikde.
      Benzín vystačí jen na <b>${t.fuel} polí</b>, objíždět pořád nejde.`;
    else s = `🎯 Dojeď ${to} ${e}.${t.coins.length ? ' Cestou můžeš sebrat mince 🪙.' : ''}${t.tolls.length ? ` Cestou musíš projet ${t.tolls.length > 1 ? 'oběma mýty' : 'mýtem'} 🚧, objet ${t.tolls.length > 1 ? 'je' : 'ho'} nejde.` : ''}`;
    if (t.retry) s = `✂️ <b>Stejný úkol znovu</b>: zkus ho kratším programem. Nejkratší má <b>${bloku(t.ref)}</b>, za něj dostaneš +${COIN.short} 🪙.
      Tvůj minulý program je dole, uprav ho.${t.lvl >= 1 ? ' <i>Tip: víc ⬆️ za sebou nahradí jeden blok ⏩ Jeď N. A zkus i jinou cestu, otáčení stojí bloky.</i>' : ''} ${s} <button type="button" class="btn small" data-cd="skip">Přeskočit</button>`;
    if (t.type === 'job' && t.news) s = `<span class="msg good">🆕 <b>Zakázka od města!</b> Stavby, které sis postavil, teď občas potřebují pomoc. Za zakázku dostaneš mince navíc.</span> ${s}`;
    return `${t.tow ? '<p class="msg">🚚 Auto bylo odříznuté od silnic, odtahovka ho vrátila na start.</p>' : ''}${t.news && NEWS[t.type] ? `<p class="msg good">${NEWS[t.type]}</p>` : ''}<p>${s}</p>`;
  }
  const msg = (t, cls = '') => { const m = $('#cdMsg'); m.className = `msg ${cls}`; m.innerHTML = t; };

  /* ---------- běh programu ---------- */
  class Stop { constructor(why) { this.why = why; } }
  function stopRun() { if (T && T.run) T.run.stop = true; }
  function anim(ms, fn) {
    const run = T.run;
    return new Promise((res, rej) => {
      const t0 = performance.now();
      const step = now => {
        if (run.stop || $('#code').hidden) { rej(new Stop('stop')); return; }
        const k = Math.min(1, (now - t0) / ms);
        fn(k);
        if (k < 1) requestAnimationFrame(step); else res();
      };
      requestAnimationFrame(step);
    });
  }
  const sleep = ms => anim(ms, () => {});
  function follow() {
    if (V.over) return;
    const cv = $('#cdMap'), W = cv.clientWidth / V.z, H = cv.clientHeight / V.z, c = T.car;
    if (Math.abs(c.x + 0.5 - V.cx) > W * 0.3) V.cx += (c.x + 0.5 - V.cx) * 0.08;
    if (Math.abs(c.y + 0.5 - V.cy) > H * 0.3) V.cy += (c.y + 0.5 - V.cy) * 0.08;
  }
  const treeAt = (x, y) => T.trees && T.task.spots.some((s, i) => T.trees.includes(i) && s[0] === x && s[1] === y);
  async function move(n) {
    const c = T.car;
    for (let i = 0; i < n; i++) {
      const nx = c.x + DX[c.d], ny = c.y + DY[c.d];
      if (!canGo(nx, ny)) {
        await anim(T.run.ms * 0.6, k => { const b = Math.sin(k * Math.PI) * 0.25; c.x = Math.round(c.x) + DX[c.d] * b; c.y = Math.round(c.y) + DY[c.d] * b; });
        c.x = Math.round(c.x); c.y = Math.round(c.y);
        throw new Stop(treeAt(nx, ny) ? 'tree' : T.veh === 'mach' ? (builtMap().has(nx * 2048 + ny) ? 'mbuilt' : 'medge') : 'crash');
      }
      if (T.task.fuel && T.moved >= T.task.fuel) throw new Stop('fuel');
      if ((T.lights || []).some(l => l[0] === nx && l[1] === ny && l[2])) {
        await anim(T.run.ms * 0.6, k => { const b = Math.sin(k * Math.PI) * 0.25; c.x = Math.round(c.x) + DX[c.d] * b; c.y = Math.round(c.y) + DY[c.d] * b; });
        c.x = Math.round(c.x); c.y = Math.round(c.y);
        throw new Stop('red');
      }
      const ox = c.x, oy = c.y;
      await anim(T.run.ms, k => { c.x = ox + DX[c.d] * k; c.y = oy + DY[c.d] * k; follow(); });
      c.x = nx; c.y = ny; T.moved++;
      if (T.free) { reveal(nx, ny, 1); if (T.lay) layRoad(nx, ny); }
      await arrive(nx, ny);
    }
  }
  /** Co se stane na políčku, kam auto dojelo: mince, vyzvednutí, mýto. */
  async function arrive(nx, ny) {
    {
      if (++T.run.steps > 400) throw new Stop('long');
      const coin = T.coins.find(o => !o.got && o.p[0] === nx && o.p[1] === ny);
      if (coin) { coin.got = true; SFX.tap(); }
      const wi = (T.task.wp || []).findIndex(p => p[0] === nx && p[1] === ny);
      if (wi >= 0 && T.wpHit && !T.wpHit.has(wi)) { T.wpHit.add(wi); if (!T.run.quiet) SFX.ok(); }
      const ti = T.task.tolls.findIndex(p => p[0] === nx && p[1] === ny);
      if (ti >= 0) { if (T.tollsHit) T.tollsHit.add(ti); if (!T.run.quiet) await toll(); }
    }
  }
  const junction = (x, y) => [0, 1, 2, 3].filter(k => rd(x + DX[k], y + DY[k])).length >= 3;
  /** ⚡ Turbo: rovně až ke křižovatce (nebo dokud to jde). */
  async function turbo() {
    const c = T.car, ms = T.run.ms; T.run.ms = ms * 0.5;
    try {
      let n = 0;
      do { await move(1); n++; } while (n < 30 && canGo(c.x + DX[c.d], c.y + DY[c.d]) && !junction(c.x, c.y));
    } finally { T.run.ms = ms; }
  }
  /** ⤴️ Skok: o dvě políčka dopředu, to mezi tím přeskočí. */
  async function hop() {
    const c = T.car, nx = c.x + 2 * DX[c.d], ny = c.y + 2 * DY[c.d];
    if (!canGo(nx, ny)) throw new Stop('jump');
    if (T.task.fuel && T.moved + 2 > T.task.fuel) throw new Stop('fuel');
    if ((T.lights || []).some(l => l[0] === nx && l[1] === ny && l[2])) throw new Stop('red');
    const ox = c.x, oy = c.y;
    if (!T.run.quiet) SFX.tap();
    await anim(T.run.ms * 1.6, k => { c.x = ox + 2 * DX[c.d] * k; c.y = oy + 2 * DY[c.d] * k; T.hop = Math.sin(k * Math.PI) * 0.7; follow(); });
    T.hop = 0; c.x = nx; c.y = ny; T.moved += 2;
    if (T.free) reveal(nx, ny, 1);
    await arrive(nx, ny);
  }
  /** Kam vozidlo smí: auto jen po silnici, stroj kamkoli kromě vody a staveb. */
  function canGo(x, y) {
    if (T.veh !== 'mach') return rd(x, y) && !treeAt(x, y);
    if (x < 0 || y < 0 || x >= WN || y >= WN) return false;
    return road(x, y) || (!water(x, y) && !builtMap().has(x * 2048 + y));
  }
  function layRoad(x, y) {
    const r = S.code, k = x * 2048 + y;
    if (road(x, y)) return;
    if (builtMap().has(k)) throw new Stop('mbuilt');
    if (r.coins < 1) throw new Stop('poor');
    r.coins -= 1; r.ed[k] = 'r'; T.edited = true;
  }
  /** Bloky stavebního stroje; pracují s políčkem před strojem (pokládání s tím, po kterém jede). */
  async function tool(t) {
    if (!T.free || T.veh !== 'mach') throw new Stop('mach');
    const r = S.code, c = T.car, fx = c.x + DX[c.d], fy = c.y + DY[c.d], k = fx * 2048 + fy, bm = builtMap();
    const inW = fx >= 0 && fy >= 0 && fx < WN && fy < WN;
    if (t === 'S') { T.lay = true; layRoad(c.x, c.y); }
    else if (t === 'X') T.lay = false;
    else if (t === 'Z') {
      if (!inW) throw new Stop('medge');
      if (fx === r.pos.x && fy === r.pos.y) throw new Stop('mcar');
      if (bm.has(k)) r.built = r.built.filter(b => b[0] !== fx || b[1] !== fy);
      else if (road(fx, fy) || objAt(fx, fy)) r.ed[k] = 'g';
      else throw new Stop('mnothing');
      T.edited = true; if (!T.run.quiet) SFX.wrong();
    } else if (t === 'U') {
      if (T.carry) throw new Stop('mfull');
      if (!inW) throw new Stop('medge');
      if (bm.has(k)) { T.carry = bm.get(k); r.built = r.built.filter(b => b[0] !== fx || b[1] !== fy); }
      else if (!road(fx, fy) && objAt(fx, fy)) { T.carry = `o:${objAt(fx, fy)}`; r.ed[k] = 'g'; }
      else throw new Stop('mnothing');
      r.carry = T.carry; T.edited = true; if (!T.run.quiet) SFX.tap();
    } else if (t === 'K') {
      if (!T.carry) throw new Stop('mempty');
      if (!inW || road(fx, fy) || water(fx, fy) || bm.has(k)) throw new Stop('mbusy');
      if (!isSeen(fx, fy)) reveal(fx, fy, 0);
      r.built.push([fx, fy, T.carry]); T.carry = null; r.carry = null; T.edited = true; if (!T.run.quiet) SFX.ok();
    }
    await sleep(T.run.ms * 0.5);
  }
  async function turn(dir) {
    const c = T.car, a0 = c.ang;
    await anim(T.run.ms * 0.6, k => { c.ang = a0 + dir * k; });
    c.ang = a0 + dir; c.d = (c.d + dir + 4) % 4;
    if (++T.run.steps > 400) throw new Stop('long');
  }
  async function exec(list, path, inner = false) {
    for (let i = 0; i < list.length; i++) {
      const b = list[i], p = path ? `${path}.${i}` : `${i}`;
      if (!inner) light(p);
      if (b.t === 'F') await move(1);
      else if (b.t === 'J') await move(b.n);
      else if (b.t === 'B') await turbo();
      else if (b.t === 'G') await hop();
      else if (BLK[b.t] && BLK[b.t].tool) await tool(b.t);
      else if (b.t === 'L') await turn(-1);
      else if (b.t === 'R') await turn(1);
      else if (b.t === 'D') {
        const bx = T.boxes.find(o => !o.done && o.p[0] === T.car.x && o.p[1] === T.car.y);
        if (bx) { bx.done = true; if (!T.run.quiet) SFX.ok(); }
        else { T.mistakes++; if (!T.run.quiet) { SFX.wrong(); msg('📦 Tady žádná schránka není.', 'bad'); } }
        await sleep(T.run.ms * 0.5);
      } else if (b.t === 'P') {
        for (let r = 0; r < b.n; r++) { if (!inner) light(p); await sleep(T.run.ms * 0.3); await exec(b.b, `${p}.b`, inner); }
      } else if (b.t === 'I') {
        const c = T.car, yes = treeAt(c.x + DX[c.d], c.y + DY[c.d]);
        await sleep(T.run.ms * 0.4);
        await exec(yes ? b.a : b.b, `${p}.${yes ? 'a' : 'b'}`, inner);
      } else if (b.t === 'W') {
        for (let k = 0; !(T.car.x === T.task.tx && T.car.y === T.task.ty); k++) {
          if (k >= 80 || T.task.type === 'free') throw new Stop('long');
          if (!inner) light(p);
          await sleep(T.run.ms * 0.2);
          await exec(b.b, `${p}.b`, inner);
        }
      } else if (b.t === 'Q') {
        const yes = sense(b.s);
        if (!inner) light(p);
        await sleep(T.run.ms * 0.4);
        await exec(yes ? b.a : b.b, `${p}.${yes ? 'a' : 'b'}`, inner);
      } else if (b.t === 'A') {
        const L = redAhead();
        if (!L) throw new Stop('honk');
        if (!T.run.quiet) msg('⏳ Čekáme na zelenou…');
        await sleep(T.run.ms * 2.5); L[2] = 0;
      } else if (b.t === 'C') {
        const f = fxOf(b.id);
        if (f) { await sleep(T.run.ms * 0.2); await exec(f.p, `${p}.x`, true); }
      }
    }
  }
  /** Semafor na políčku před autem, když svítí červeně. */
  function redAhead() { const c = T.car, x = c.x + DX[c.d], y = c.y + DY[c.d]; return (T.lights || []).find(l => l[0] === x && l[1] === y && l[2]) || null; }
  function sense(s) {
    if (s === 'red') return !!redAhead();
    const c = T.car, d = s === 'L' ? (c.d + 3) % 4 : s === 'R' ? (c.d + 1) % 4 : c.d;
    return canGo(c.x + DX[d], c.y + DY[d]);
  }
  function light(p) {
    $$('#cdProg .cd-blk.on').forEach(e => e.classList.remove('on'));
    const el = $(`#cdProg [data-cd-del="${p}"]`); if (el) el.classList.add('on');
  }
  /** Otázka se třemi odpověďmi (mýto, mince); vrací true/false. */
  function ask(q, res, mul) {
    return new Promise(done => {
      const a = $('#cdAsk');
      a.innerHTML = `<p>${q}</p><div class="row-btns">${shuffle([res, ...wrongs(res, mul)]).map(v =>
        `<button type="button" class="btn" data-cd-ans="${v}">${v}</button>`).join('')}</div>`;
      a.hidden = false;
      T.answer = v => {
        const ok = v === res;
        (ok ? SFX.ok : SFX.wrong)();
        a.innerHTML = `<p class="msg ${ok ? 'good' : 'bad'}">${ok ? '✓ Správně!' : `Správně je ${res}.`}</p>`;
        setTimeout(() => { a.hidden = true; T.answer = null; done(ok); }, ok ? 700 : 1500);
      };
    });
  }
  /* ---------- bonusová hra po minci (nabídne se, Hugo si vybere) ---------- */
  const bxWait = ms => new Promise(r => setTimeout(r, ms));
  function bxScreen(html) { const a = $('#cdAsk'); a.innerHTML = html; a.hidden = false; a.classList.add('bx'); return a; }
  function bxEnd(a) { a.hidden = true; a.classList.remove('bx'); if (T) T.bx = null; }
  /** Nabídka: vrací počet bonusových mincí (0, když nechce nebo nic nezíská). */
  function bonusGame(sum) {
    return new Promise(done => {
      const a = bxScreen(`<p>🎲 <b>Bonusová hra?</b> Můžeš si přidat pár mincí navíc.</p>
        <div class="row-btns"><button type="button" class="btn btn-primary" data-cd-bx="yes">🎲 Hrát bonus</button>
        <button type="button" class="btn" data-cd-bx="no">Pokračovat ▶</button></div>`);
      T.bx = v => {
        if (v === 'no') { bxEnd(a); done(0); return; }
        const g = pick([bxPairs, bxTill, bxWheel]);
        g(sum).then(n => { bxEnd(a); done(n); });
      };
    });
  }
  /** 1) Dvojice do čísla: najdi dvojice, které dají dohromady cíl. Každá +1 🪙, 25 s. */
  function bxPairs(sum) {
    return new Promise(done => {
      const goal = sum >= 6 && sum <= 20 ? sum : 10;
      const nums = [];
      for (let i = 0; i < 4; i++) { const x = rnd(1, goal - 1); nums.push(x, goal - x); }
      const cards = shuffle(nums.map((v, i) => ({ v, i })));
      let sel = null, found = 0, left = 25, over = false;
      const draw = () => bxScreen(`<p>🃏 <b>Najdi dvojice, které dají dohromady ${goal}</b> <small>· ⏱ ${left} s · ✓ ${found}</small></p>
        <div class="cd-bx-grid">${cards.map(c => `<button type="button" class="cd-bx-card${c.gone ? ' gone' : ''}${sel === c ? ' sel' : ''}" data-cd-bx="${c.i}"${c.gone ? ' disabled' : ''}>${c.v}</button>`).join('')}</div>`);
      const end = () => { if (over) return; over = true; clearInterval(tm);
        bxScreen(`<p class="msg ${found ? 'good' : ''}">${found ? `🃏 Našel jsi ${found} ${found === 1 ? 'dvojici' : found < 5 ? 'dvojice' : 'dvojic'}! <b>+${found} 🪙</b>` : 'Tentokrát nic. Příště!'}</p>`);
        bxWait(1600).then(() => done(found)); };
      const me = T, tm = setInterval(() => { left--; if (T !== me) { over = true; clearInterval(tm); } else if (left <= 0) end(); else if (!over) draw(); }, 1000);
      T.bx = v => {
        if (over) return;
        const c = cards.find(x => x.i === +v); if (!c || c.gone) return;
        if (!sel) { sel = c; SFX.tap(); }
        else if (sel === c) sel = null;
        else if (sel.v + c.v === goal) { sel.gone = c.gone = true; sel = null; found++; SFX.ok(); if (found === 4) { draw(); return end(); } }
        else { sel = null; SFX.wrong(); }
        draw();
      };
      draw();
    });
  }
  /** 2) Pokladna: zaplať částku co nejmenším počtem mincí. Nejméně mincí = mince z cesty ×2, jinak +2. */
  function bxTill(sum) {
    return new Promise(done => {
      const amt = Math.max(3, Math.min(sum, 49)), vals = amt >= 20 ? [1, 2, 5, 10, 20] : [1, 2, 5, 10];
      let best = 0, rest = amt; for (const v of [...vals].reverse()) { best += Math.floor(rest / v); rest %= v; }
      const tray = [];
      const tot = () => tray.reduce((a, b) => a + b, 0);
      const draw = () => bxScreen(`<p>💰 <b>Zaplať ${amt} 🪙 co nejméně mincemi.</b></p>
        <div class="row-btns">${vals.map(v => `<button type="button" class="btn cd-bx-coin" data-cd-bx="+${v}">${v}</button>`).join('')}</div>
        <p class="cd-bx-tray">${tray.length ? tray.map((v, i) => `<button type="button" class="cd-bx-coin small" data-cd-bx="-${i}">${v}</button>`).join('') : '<small>klepni na mince nahoře</small>'}</p>
        <p>Dáváš <b>${tot()}</b> z ${amt} · mincí: <b>${tray.length}</b></p>
        <div class="row-btns"><button type="button" class="btn btn-primary" data-cd-bx="ok"${tot() === amt ? '' : ' disabled'}>✓ Zaplatit</button></div>`);
      T.bx = v => {
        if (v === 'ok') {
          if (tot() !== amt) return;
          const top = tray.length <= best, n = top ? Math.min(amt, 20) : 2;
          (top ? SFX.reward : SFX.ok)();
          bxScreen(`<p class="msg good">${top ? `💰 Nejméně mincí (${best})! <b>+${n} 🪙</b>` : `Zaplaceno ${tray.length} mincemi. Jde to i ${best}. <b>+${n} 🪙</b>`}</p>`);
          T.bx = null; bxWait(1800).then(() => done(n)); return;
        }
        if (v[0] === '+') { if (tot() + +v.slice(1) <= amt) { tray.push(+v.slice(1)); SFX.tap(); } else SFX.wrong(); }
        else tray.splice(+v.slice(1), 1);
        draw();
      };
      draw();
    });
  }
  /** 3) Kolo štěstí: padne odměna, ale dostane ji jen se správným výpočtem. */
  function bxWheel(sum) {
    return new Promise(done => {
      const opts = [['+2', 2], ['+3', 3], ['+5', 5], ['×2', 0]];
      const draw = (hi, note = '') => bxScreen(`<p>🎡 <b>Kolo štěstí</b></p>
        <div class="cd-bx-wheel">${opts.map((o, i) => `<span class="${i === hi ? 'on' : ''}">${o[0]}</span>`).join('')}</div>${note}`);
      T.bx = () => {};
      (async () => {
        const end = rnd(0, 3), spins = 12 + end;
        for (let i = 0; i <= spins; i++) { draw(i % 4); SFX.tap(); await bxWait(60 + i * 12); }
        const [lab, add] = opts[end], s0 = Math.max(1, sum);
        const res = add ? s0 + add : s0 * 2, gain = add || Math.min(s0, 20);
        const wr = shuffle([...new Set([res - 1, res + 1, res + 2, res - 2].filter(x => x > 0 && x !== res))]).slice(0, 2);
        draw(end, `<p>Padlo <b>${lab}</b>! Kolik je <b>${s0} ${add ? '+ ' + add : '× 2'}</b>?</p>
          <div class="row-btns">${shuffle([res, ...wr]).map(v => `<button type="button" class="btn" data-cd-bx="${v}">${v}</button>`).join('')}</div>`);
        T.bx = v => {
          const ok = +v === res; (ok ? SFX.ok : SFX.wrong)(); T.bx = null;
          bxScreen(`<p class="msg ${ok ? 'good' : 'bad'}">${ok ? `🎡 Správně! <b>+${gain} 🪙</b>` : `Správně je ${res}. Tentokrát nic.`}</p>`);
          bxWait(1600).then(() => done(ok ? gain : 0));
        };
      })();
    });
  }
  async function toll() {
    const t = KINDS[st().kind].gen();
    const ok = await ask(`🚧 Mýto! Závora se zvedne, až spočítáš: <b>${opTxt(t)} = ?</b>`, t.result, t.op === '×' ? t.a : 0);
    if (!ok) T.mistakes++;
  }
  const FREE_WHY = { jump: '⤴️ Tam se doskočit nedá – za překážkou musí být silnice.', crash: '💥 Tam už silnice nevede.', tree: '🌳 Strom.', long: '🔁 Program běží moc dlouho.', err: 'Něco se pokazilo.',
    medge: '🚜 Dál stroj nemůže (voda nebo kraj světa).', mbuilt: '🚜 V cestě stojí stavba. Zbourej ji nebo ji objeď.',
    poor: '🪙 Došly mince na silnici (1 🪙 za políčko).', mach: 'Tenhle blok umí jen 🚜 stavební stroj.', mcar: '🚗 Tam parkuje auto, to bourat nejde.',
    mnothing: '💨 Před strojem nic není.', mfull: '🪝 Stroj už něco veze. Nejdřív to 📍 polož.', mempty: '📍 Stroj nic neveze. Nejdřív 🪝 zvedni stavbu.',
    mbusy: '📍 Tam položit nejde (silnice, voda nebo tam už stojí stavba).' };
  async function runFree(prog, quick) {
    let r = st(); const me = T;
    T.run = { stop: false, steps: 0, ms: quick ? 150 : 260, quiet: !!quick };
    T.moved = 0; T.lay = false;
    if (!quick) { setRunning(true); msg(T.veh === 'mach' ? '🚜 Stroj jede…' : '🚗 Jedeme…'); }
    let fail = null;
    try { await exec(prog, '', !!quick); } catch (e) { fail = e instanceof Stop ? e.why : 'err'; if (!(e instanceof Stop)) console.error(e); }
    if (T !== me) return;
    r = st();   // stav mohl být mezitím sloučený se serverem
    light('');
    T.run = null; T.lay = false;
    const c = T.car; c.x = Math.round(c.x); c.y = Math.round(c.y); c.ang = c.d;
    const p = { x: c.x, y: c.y, d: c.d };
    if (T.veh === 'mach') r.mpos = p; else r.pos = p;
    T.task.sx = p.x; T.task.sy = p.y; T.task.sd = p.d;
    if (T.edited) { r.task = null; T.edited = false; }
    reveal(p.x, p.y, 1);
    save();
    head(freeHead(), score());
    if (quick) { if (fail && fail !== 'stop') { SFX.wrong(); msg(FREE_WHY[fail] || '', 'bad'); } else msg(''); return; }
    setRunning(false);
    if (fail && fail !== 'stop') { SFX.fail(); msg(`${FREE_WHY[fail] || ''} ${T.veh === 'mach' ? 'Stroj zůstal, kde dojel' : 'Auto zůstalo, kde dojelo'}.`, 'bad'); }
    else msg(fail === 'stop' ? '⏹ Zastaveno.' : `✓ Hotovo. ${T.veh === 'mach' ? 'Stroj' : 'Auto'} stojí tady, další program pojede odsud.`, fail ? '' : 'good');
    taskBox();
  }
  async function run() {
    if (!T || T.run || T.done) return;
    const me = T;
    if (!T.prog.length) { msg('Nejdřív poskládej program z bloků dole. ⬇️', 'bad'); return; }
    if (T.free) { await runFree(T.prog); return; }
    $('#cdCards').hidden = true;
    const t = T.task;
    const scen = t.type === 'tree' ? shuffle([[0], [1]]).concat([[]]) : isTrack(t) ? [null, null, null] : [null];
    T.tries++;
    setRunning(true);
    msg('🚗 Jedeme…');
    let fail = null, si = 0;
    try {
      for (si = 0; si < scen.length; si++) {
        T.mv = si;
        resetObjs();
        T.trees = scen[si];
        T.run = { stop: false, steps: 0, ms: si === 0 ? 300 : 110, quiet: si > 0 };
        if (si > 0 && isTrack(t)) { msg(`🔁 Zkouška ${si + 1}/3: ${t.type === 'maze' ? 'bludiště se změnilo…' : 'semafory svítí jinak…'}`); center(false); await sleep(700); }
        else if (si > 0) { msg(scen[si].length ? `🔁 Zkouška ${si + 1}/${scen.length}: strom spadl jinde…` : `🔁 Zkouška ${si + 1}/${scen.length}: žádný strom…`); center(false); await sleep(600); }
        await exec(T.prog, '');
        if (t.type === 'post') { if (T.boxes.some(b => !b.done)) throw new Stop('boxes'); }
        else if (T.car.x !== t.tx || T.car.y !== t.ty) throw new Stop('end');
        if (t.tolls.length && T.tollsHit && T.tollsHit.size < t.tolls.length) throw new Stop('toll');
        if (t.wp && t.wp.length && T.wpHit.size < t.wp.length) throw new Stop('wp');
      }
    } catch (e) {
      fail = e instanceof Stop ? e.why : 'err';
      if (!(e instanceof Stop)) console.error(e);
    }
    if (T !== me) return;   // mezitím odešel do menu
    light('');
    const quietRun = T.run && T.run.quiet;
    T.run = null;
    setRunning(false);
    if (fail === 'stop') { if (T) { resetObjs(); msg('⏹ Zastaveno. Uprav program a zkus to znovu.'); } return; }
    if (fail) {
      SFX.fail();
      const why = { crash: '💥 Bum! Tam už silnice nevede.', tree: '🌳 Auto narazilo do stromu.',
        fuel: t.job === 'fire' ? '🔥 Než jsi dojel, oheň se rozhořel. Jeď kratší cestou!' : t.job === 'ice' ? '🫠 Zmrzlina roztála! Jeď kratší cestou.' : '⛽ Došel benzín! Objížděj jen tam, kde je strom.',
        long: '🔁 Program běží moc dlouho.', boxes: '📫 Některé schránky zůstaly bez balíku.', toll: '🚧 Mýto jsi objel! Cesta musí vést přes všechna mýta.',
        wp: t.job === 'hosp' ? '🤕 Pacient zůstal na ulici! Cestou pro něj musíš zajet.' : t.job === 'ice' ? '🧒 Některé dítě zmrzlinu nedostalo.' : '🧒 Některé dítě zůstalo na ulici.',
        red: '🚦 Projel jsi na červenou!', jump: '⤴️ Tam se doskočit nedá – za překážkou musí být silnice.', honk: '📢 Na zelenou se nestojí, auta za tebou troubí! ⏳ Počkej dávej jen, když svítí červená.', err: 'Něco se pokazilo.',
        end: `Program skončil, ale ${goalIco(t)} je jinde.` }[fail];
      msg(`${why}${quietRun ? ' (v jiné zkoušce, než jsi viděl)' : ''} Oprav program a pusť ho znovu. 🔧`, 'bad');
      setTimeout(() => { if (T && !T.run) { resetObjs(); center(false); } }, 1600);
      return;
    }
    await finish();
  }
  async function finish() {
    const t = T.task, me = T;
    let r = st();
    T.run = { stop: false, steps: 0, ms: 300, quiet: false };
    const got = T.coins.filter(c => c.got);
    let road$ = 0, bonus$ = 0;
    try {
      if (got.length) {
        const sum = got.reduce((s, c) => s + c.v, 0), same = got.every(c => c.v === got[0].v) && got.length > 1;
        const q = same && r.kind === 'mul' ? `🪙 Sebral jsi ${got.length} mince po ${got[0].v}. <b>Kolik mincí máš?</b>` : `🪙 Sebral jsi mince ${got.map(c => c.v).join(', ')}. <b>Kolik mincí máš dohromady?</b>`;
        if (await ask(q, sum, same ? got[0].v : 0)) { road$ = sum; bonus$ = await bonusGame(sum); } else T.mistakes++;
      }
    } catch (e) { /* odešel ze hry */ }
    if (T !== me) return;
    r = st();   // během otázky / bonusu mohla synchronizace načíst sloučený stav (nový objekt S): mince psát do aktuálního
    T.run = null; T.done = true;
    setRunning(false);
    const n = count(T.prog), short = n <= t.ref, clean = T.tries === 1 && !T.mistakes && !T.gapBad;
    const back = isTrack(t);   // z bludiště / hřiště zpátky do města, kde auto stálo
    if (t.retry) {   // opakovaný úkol: jde už jen o kratší program
      if (!back) r.pos = { x: T.car.x, y: T.car.y, d: T.car.d };
      r.task = null;
      if (short) r.coins += COIN.short;
      save();
      head(`🧑‍💻 Úkol ${r.done}`, score());
      if (short) { SFX.reward(); confetti(50); } else SFX.fail();
      T.again = short ? null : { task: { ...t }, prog: JSON.stringify(T.prog) };
      msg(short ? `<b>✂️ Zkrátil jsi to na ${bloku(n)}!</b> <b class="cd-earn">+${COIN.short} 🪙</b>`
        : `Dojel jsi, ale program má pořád ${bloku(n)}. Nejkratší má ${t.ref}.${r.fx.length ? ' Pomůže vlastní blok?' : ''}`, short ? 'good' : '');
      $('#cdMsg').insertAdjacentHTML('beforeend', `<div class="row-btns">${short ? '' : '<button class="btn btn-primary" type="button" data-cd="again">✂️ Zkusit znovu</button>'}
        <button class="btn${short ? ' btn-primary' : ''}" type="button" data-cd="next">Další úkol ▶</button>
        <button class="btn" type="button" data-cd="shop">🏗️ Stavebniny</button></div>`);
      return;
    }
    const stars = 1 + (short ? 1 : 0) + (clean ? 1 : 0);
    const usedFx = JSON.stringify(T.prog).includes('"t":"C"'), inc = income();
    const lines = [[`🏁 Dojel jsi`, COIN.task]];
    if (road$) lines.push([`🪙 Mince z cesty`, road$]);
    if (bonus$) lines.push([`🎲 Bonusová hra`, bonus$]);
    if (short) lines.push([`✂️ Nejkratší program (${bloku(n)})`, COIN.short]);
    if (clean) lines.push([`🎯 Napoprvé a bez chyby`, COIN.clean]);
    if (usedFx) lines.push([`🧩 Vlastní blok`, COIN.fx]);
    if (t.type === 'job') { lines.push([`${JOBS[t.job].e} Zakázka od ${JOBS[t.job].name}`, JOBS[t.job].coin]); r.jobs++; }
    if (inc.n) lines.push([`🏗️ Tvoje stavby${inc.lit ? ` (${inc.lit} s elektřinou ×2)` : ''}`, inc.n]);
    const earn = lines.reduce((a, l) => a + l[1], 0);
    r.coins += earn;
    const gift = short && clean && Math.random() < 0.3 && window.codeGift ? window.codeGift() : null;
    r.stars += stars; r.done++;
    T.again = short ? null : { task: { ...t, retry: 1, coins: [], news: 0, tow: 0 }, prog: JSON.stringify(T.prog) };
    if (!back) { r.pos = { x: T.car.x, y: T.car.y, d: T.car.d }; reveal(T.car.x, T.car.y, 2); }
    r.task = null;
    save();
    notePlay('code'); noteDone('code');
    SFX.reward(); confetti(stars * 25);
    head(`🧑‍💻 Úkol ${r.done} splněn!`, score());
    const next = lvlOf(r.done) > lvlOf(r.done - 1);
    msg(`<b>${t.type === 'post' ? '📬 Všechny balíky doručené!' : t.type === 'maze' ? '🌽 Prošel jsi všemi bludišti!' : t.type === 'light' ? '🚦 Projel jsi celé hřiště, ať svítilo cokoli!'
      : t.type === 'job' ? { fire: '🚒 Oheň je uhašený!', hosp: '🏥 Pacient je v nemocnici!', school: '🏫 Všechny děti jsou ve škole!', ice: '🍦 Všechny děti mají zmrzlinu!' }[t.job] : `Dojel jsi ${DESTS[t.dest][1]} ${DESTS[t.dest][0]}!`}</b> <b class="cd-earn">+${earn} 🪙</b>
      <div class="cd-lines">${lines.map(([a, v]) => `<span>${a} <b>+${v}</b></span>`).join('')}</div>
      ${short ? '' : `<span class="cd-tip">✂️ Tvůj program má ${bloku(n)}, jde to na ${t.ref}${r.fx.length ? ' – zkus vlastní blok' : ''}. Nejkratší dá +${COIN.short} 🪙.</span>`}
      ${clean ? '' : `<span class="cd-tip">${T.tries > 1 ? `Povedlo se na ${T.tries}. pokus.` : 'Byla tam chybička v počítání.'} Napoprvé bez chyby dá +${COIN.clean} 🪙.</span>`}
      ${gift ? `<p class="cd-gift">🎁 Za perfektní úkol dárek: <b>${gift}</b></p>` : ''}
      ${next ? '<br>🆕 Příště tě čeká nový blok!' : ''}
      <div class="row-btns">${short ? '' : `<button class="btn" type="button" data-cd="again">✂️ Zkusit kratší (+${COIN.short} 🪙)</button>`}
        <button class="btn btn-primary" type="button" data-cd="next">Další úkol ▶</button>
        <button class="btn" type="button" data-cd="shop">🏗️ Stavebniny</button>
        <button class="btn" type="button" data-cd="menu">Menu</button></div>`, 'good');
  }
  function setRunning(on) {
    $('#cdRun').textContent = on ? '⏹ Stop' : '▶ Spustit';
    const off = !!(on || T.done);
    $('#cdRun').disabled = !!T.done;
    $('#cdPal').classList.toggle('off', off); $('#cdProg').classList.toggle('off', off);
  }

  /* ---------- menu her ---------- */
  window.codeMenu = () => {
    const el = $('#cdBest'); if (!el) return;
    if (!S.code) { el.textContent = ''; return; }
    const r = st();
    el.textContent = r.done ? `⭐ ${r.stars} · 🏁 ${r.done} úkolů` : '';
  };
  window.openCode = openCode;

  /* ---------- ovládání ---------- */
  document.addEventListener('click', e => {
    if ($('#code').hidden) return;
    const a = e.target.closest('[data-cd]');
    if (a) {
      const k = a.dataset.cd;
      if (k === 'play' || k === 'next') play();
      else if (k === 'shop') shop();
      else if (k === 'shopx') shopClose(false);
      else if (k === 'again') { if (T && T.again) { const a = T.again, r = st(); r.task = a.task; r.pos = { x: a.task.sx, y: a.task.sy, d: a.task.sd }; save(); play(); T.prog = JSON.parse(a.prog); renderProg(); } }
      else if (k === 'skip') { const r = st(); r.task = null; save(); play(); }
      else if (k === 'free') { stopRun(); playFree('car'); }
      else if (k === 'veh-car' || k === 'veh-mach') { if (T && T.free && !T.run) playFree(k.slice(4)); }
      else if (k === 'mk') { if (T && !T.run && !T.done) mkStart(); }
      else if (k === 'placex') { if (T && T.place) { st().coins += T.place.pr; T.place = null; save(); head($('#cdHead').innerHTML, score()); msg('Stavba zrušená, mince jsou zpátky.'); } }
      else if (k === 'menu') { stopRun(); menu(); }
      else if (k === 'zin') V.z = Math.min(72, V.z + 10);
      else if (k === 'zout') V.z = Math.max(22, V.z - 10);
      else if (k === 'over') { V.over = !V.over; center(false); a.classList.toggle('on', V.over); }
      else if (k === 'me') { V.over = false; center(false); }
      else if (k === 'goal') centerGoal();
      return;
    }
    const kd = e.target.closest('[data-cd-kind]');
    if (kd) { st().kind = kd.dataset.cdKind; save(); menu(); return; }
    const cp = e.target.closest('[data-cd-car]');
    if (cp) { st().car = cp.dataset.cdCar; save(); menu(); return; }
    if (!T) return;
    const ar = e.target.closest('[data-cd-arrow]');
    if (ar) { arrowGo(ar.dataset.cdArrow); return; }
    const bx = e.target.closest('[data-cd-bx]');
    if (bx && T.bx) { T.bx(bx.dataset.cdBx); return; }
    const an = e.target.closest('[data-cd-ans]');
    if (an && T.answer) { T.answer(+an.dataset.cdAns); return; }
    if (e.target.closest('#cdRun')) { if (T.run) stopRun(); else run(); return; }
    if (!T.run) {   // Stavebniny jdou i po dojetí úkolu
      if (e.target.closest('[data-cd-card="x"]')) { $('#cdCards').hidden = true; T.pend = null; if (T.mk && T.mk.i0 != null) { T.mk = null; renderPal(); renderProg(); msg(''); } return; }
      const by = e.target.closest('[data-cd-buy]');
      if (by) { buy(by.dataset.cdBuy); return; }
      const fd = e.target.closest('[data-cd-fxdel]');
      if (fd) { const id = fd.dataset.cdFxdel; if (T.fxDel === id) { T.fxDel = ''; delFx(id); if (!T.done) { renderPal(); renderProg(); } } else T.fxDel = id; shop(); return; }
    }
    if (T.run || T.done) return;
    if (e.target.closest('#cdUndo')) { if (T.hist.length) { T.prog = JSON.parse(T.hist.pop()); T.pick = ''; T.at = null; if (!listAt(T.slot)) T.slot = ''; renderProg(); } return; }
    if (e.target.closest('#cdClear')) { if (T.prog.length) { edit(() => { T.prog = []; }); T.slot = ''; T.at = null; T.pick = ''; renderProg(); } return; }
    const ic = e.target.closest('[data-cd-ico]');
    if (ic && T.mk) { mkFinish(ic.dataset.cdIco); return; }
    const nb = e.target.closest('[data-cd-n]');
    if (nb) { const [t, v] = nb.dataset.cdN.split('|'); if (BLK[t]) { SFX.tap(); cards(t, +v); } return; }
    const kb = e.target.closest('[data-cd-k]');
    if (kb) { gapKey(kb.dataset.cdK); return; }
    const ad = e.target.closest('[data-cd-add]');
    if (ad && ad.dataset.cdAdd.startsWith('C:')) { const id = ad.dataset.cdAdd.slice(2); if (fxOf(id)) addBlock('C', 0, null, id); return; }
    if (ad) {
      const t = ad.dataset.cdAdd;
      if (!BLK[t]) return;
      if (t === 'J' || t === 'P') cards(t); else if (t === 'Q') senseCards(); else addBlock(t);
      return;
    }
    const qs = e.target.closest('[data-cd-q]');
    if (qs) { $('#cdCards').hidden = true; if (Q_SENSE[qs.dataset.cdQ]) addBlock('Q', 0, null, qs.dataset.cdQ); return; }
    const del = e.target.closest('[data-cd-del]');
    if (del && T.mk) { mkTap(del.dataset.cdDel); return; }
    if (del) {
      const path = del.dataset.cdDel;
      if (T.pick === path) { delBlock(path); SFX.tap(); return; }
      const p = path.split('.'), i = +p.pop();
      T.pick = path; T.slot = p.join('.'); T.at = i + 1 >= listAt(T.slot).length ? null : i + 1;
      renderProg(); return;
    }
    const gp = e.target.closest('[data-cd-at]');
    if (gp) { const [p, i] = gp.dataset.cdAt.split('|'); const l = listAt(p); T.pick = ''; T.slot = p; T.at = +i >= l.length ? null : +i; renderProg(); return; }
    const sl = e.target.closest('[data-cd-slot]');
    if (sl) { T.slot = sl.dataset.cdSlot; T.at = null; T.pick = ''; renderProg(); return; }
    if (e.target.closest('#cdProg')) { T.slot = ''; T.at = null; T.pick = ''; renderProg(); }
  });
  /** Jízda šipkami (s průkazem na dnešek): jeden krok bez programu. */
  function arrowGo(t) {
    if (!T || !T.free || T.veh === 'mach' || T.run || !passOn() || !['F', 'L', 'R'].includes(t)) return;
    runFree([{ t }], true);
  }
  document.addEventListener('keydown', e => {
    if ($('#code').hidden || !T || !T.free || T.veh === 'mach' || !passOn()) return;
    const t = { ArrowUp: 'F', ArrowLeft: 'L', ArrowRight: 'R' }[e.key];
    if (t && !e.target.closest('input, textarea')) { e.preventDefault(); arrowGo(t); }
  });
  // ✖ uvnitř hry vrací na hlavní stránku Programátora, teprve z ní do seznamu her
  document.addEventListener('click', e => {
    if (!e.target.closest('#code .game-head [data-go="games"]') || !$('#cdMenu').hidden) return;
    e.stopPropagation(); e.preventDefault();
    stopRun(); menu(); window.scrollTo(0, 0);
  }, true);
  // posouvání mapy prstem / myší
  let drag = null;
  document.addEventListener('pointerdown', e => {
    if (!e.target.closest || !e.target.closest('#cdMap') || !T) return;
    drag = { x: e.clientX, y: e.clientY, cx: V.cx, cy: V.cy };
    e.target.setPointerCapture && e.target.setPointerCapture(e.pointerId);
  });
  document.addEventListener('pointermove', e => {
    if (!drag) return;
    const z = V.over ? 7 : V.z;
    V.cx = drag.cx - (e.clientX - drag.x) / z; V.cy = drag.cy - (e.clientY - drag.y) / z;
  });
  document.addEventListener('pointerup', e => {
    const d = drag; drag = null;
    if (!d || !T || Math.abs(e.clientX - d.x) + Math.abs(e.clientY - d.y) >= 8) return;
    const rc = $('#cdMap').getBoundingClientRect(), hit = (V.arrows || []).find(([ax, ay]) => Math.hypot(e.clientX - rc.left - ax, e.clientY - rc.top - ay) < 30);
    if (hit) { if (hit[2] === 'goal') centerGoal(); else { V.over = false; center(false); } return; }
    if (T.place) placeAt(e.clientX, e.clientY);
  });
  document.addEventListener('pointercancel', () => { drag = null; });
})();
