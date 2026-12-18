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
   Hvězdy za úkol: ⭐ dojel, ⭐ program nejvýš tak dlouhý jako nejkratší, ⭐ napoprvé a bez chyby.
   Peníze hra nedává (jako Jízda a Raketa). Auto zůstává, kde dojelo.
   Stav: S.code = { kind, car, pos: {x, y, d}, done, stars, seen: [buňky], task }.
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
  const TYPES = ['go', 'jed', 'toll', 'post', 'tree'];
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
  const LVL_AT = [0, 3, 7, 11, 15, 19];                   // od kolika splněných úkolů je další úroveň
  const LVL_TYPE = ['go', 'jed', 'toll', 'post', 'tree'];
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
  function road(x, y) {
    if (x < 0 || y < 0 || x >= WN || y >= WN) return false;
    const k = x * 2048 + y;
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
  function objAt(x, y) { const o = DIST[district(x, y)].objs; return o[Math.floor(h(x, y, 3) * o.length)]; }

  /* ---------- stav ---------- */
  const int = (v, lo, hi, def = lo) => { const n = Math.floor(Number(v)); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : def; };
  const pts = (a, n) => (Array.isArray(a) ? a.slice(0, n).map(p => (Array.isArray(p) ? [int(p[0], 0, WN - 1), int(p[1], 0, WN - 1), int(p[2], 0, 100)] : null)).filter(Boolean) : []);
  function cleanTask(t) {
    if (!t || typeof t !== 'object' || !TYPES.includes(t.type)) return null;
    const x = {
      type: t.type, sx: int(t.sx, 0, WN - 1), sy: int(t.sy, 0, WN - 1), sd: int(t.sd, 0, 3),
      tx: int(t.tx, 0, WN - 1), ty: int(t.ty, 0, WN - 1), dest: int(t.dest, 0, DESTS.length - 1),
      ref: int(t.ref, 1, 99, 9), fuel: int(t.fuel, 0, 999), lvl: int(t.lvl, 0, 9), news: int(t.news, 0, 9),
      coins: pts(t.coins, 6), tolls: pts(t.tolls, 3), boxes: pts(t.boxes, 8), spots: pts(t.spots, 4),
    };
    return road(x.sx, x.sy) && road(x.tx, x.ty) ? x : null;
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
    return r;
  }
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
      for (let n = 1; n <= (allowJ ? 10 : 1); n++) {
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

  /* ---------- úkoly ---------- */
  function newTask() {
    const r = st(), lvl = lvlOf(r.done);
    let type = lvl < 5 ? LVL_TYPE[lvl] : pick(['jed', 'toll', 'post', 'tree', 'jed']);
    const tries = type === 'tree' ? ['tree', 'post', 'jed'] : type === 'post' ? ['post', 'jed'] : [type, 'jed', 'go'];
    for (const ty of tries) {
      for (let g = 0; g < 6; g++) {
        const t = makeTask(ty, lvl);
        if (t) {
          t.news = LVL_AT.includes(r.done) && lvl < 5 && ty === type ? 1 : 0;
          r.task = t; save(); return t;
        }
      }
    }
    // auto uvízlo někde bez úkolu: zpátky na start
    r.pos = { x: SX, y: SY, d: 1 };
    const t = makeTask('go', 0);
    r.task = t; save(); return t;
  }
  function pickTarget(D, lo, hi) {
    const c = [];
    for (const [k, d] of D) {
      if (d < lo || d > hi) continue;
      const x = Math.floor(k / 2048), y = k % 2048;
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
      const tg = pickTarget(D, lo, hi); if (!tg) return null;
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
  };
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
  function addBlock(t, n, e) {
    const l = listAt(T.slot) || (T.slot = '', T.at = null, T.prog);
    const b = { t };
    const i = T.at == null || T.at > l.length ? l.length : T.at;
    if (e != null) { b.n = n; b.e = e; }
    if (t === 'P') b.b = [];
    if (t === 'I') { b.a = []; b.b = []; }
    edit(() => l.splice(i, 0, b));
    T.pick = '';
    if (t === 'P' || t === 'I') { T.slot = `${T.slot ? T.slot + '.' : ''}${i}.${t === 'P' ? 'b' : 'a'}`; T.at = null; }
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
    $('#cdCount').innerHTML = `Bloků: <b>${n}</b> · ⭐ nejkratší: ${T.task.ref}`;
    $('#cdUndo').disabled = !T.hist.length;
  }
  function renderPal() {
    const lvl = T.task.lvl >= 5 ? 9 : T.task.lvl;
    $('#cdPal').innerHTML = Object.entries(BLK).filter(([, x]) => x.lvl <= lvl).map(([k, x]) =>
      `<button type="button" class="cd-pal-b" data-cd-add="${k}"><span>${x.ico}</span>${x.name}${k === 'J' ? ' N' : k === 'P' ? ' N×' : ''}</button>`).join('');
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
    for (let x = tx0; x <= tx1; x++) for (let y = ty0; y <= ty1; y++) {
      const px = sx(x), py = sy(y);
      if (x < 0 || y < 0 || x >= WN || y >= WN) { g.fillStyle = '#8fa3b8'; g.fillRect(px, py, z + 1, z + 1); continue; }
      if (!isSeen(x, y)) {
        g.fillStyle = V.over ? '#aeb6c2' : '#dde2e9'; g.fillRect(px, py, z + 1, z + 1);
        if (!V.over && h(x, y, 5) < 0.12) { g.font = `${z * 0.7}px serif`; g.globalAlpha = 0.6; g.fillText('☁️', px + z / 2, py + z / 2); g.globalAlpha = 1; }
        continue;
      }
      const dd = district(x, y);
      if (road(x, y)) {
        g.fillStyle = '#7d828a'; g.fillRect(px, py, z + 1, z + 1);
        if (!V.over && z >= 24) {
          g.fillStyle = 'rgba(255,255,255,.75)';
          const ox = x & 1, oy = y & 1, w = Math.max(2, z * 0.06);
          if (ox) g.fillRect(px + z * 0.25, py + z / 2 - w / 2, z * 0.5, w);
          if (oy) g.fillRect(px + z / 2 - w / 2, py + z * 0.25, w, z * 0.5);
        }
        continue;
      }
      if (water(x, y)) { g.fillStyle = '#6fb7e8'; g.fillRect(px, py, z + 1, z + 1); continue; }
      g.fillStyle = DIST[dd].ground; g.fillRect(px, py, z + 1, z + 1);
      if (!V.over) { const o = objAt(x, y); if (o) { g.font = `${z * 0.72}px serif`; g.fillText(o, px + z / 2, py + z * 0.55); } }
    }
    if (!T) return;
    const t = T.task, icon = (p, e, k = 0.75) => { g.font = `${z * k}px serif`; g.fillText(e, sx(p[0]) + z / 2, sy(p[1]) + z * 0.55); };
    // cíl
    const pulse = 0.5 + 0.5 * Math.sin(performance.now() / 300);
    g.strokeStyle = `rgba(255,209,102,${0.5 + pulse * 0.5})`; g.lineWidth = Math.max(2, z * 0.1);
    g.beginPath(); g.arc(sx(t.tx) + z / 2, sy(t.ty) + z / 2, z * (V.over ? 2.5 : 0.62), 0, Math.PI * 2); g.stroke();
    if (t.type !== 'post') icon([t.tx, t.ty], DESTS[t.dest][0], V.over ? 3 : 0.8);
    if (V.over) { drawCar(g, sx, sy, z, 3); return; }
    T.coins.forEach(c => { if (c.got) return; icon(c.p, '🪙', 0.6); g.font = `bold ${z * 0.32}px sans-serif`; g.fillStyle = '#5a3a00'; g.fillText(c.v, sx(c.p[0]) + z * 0.78, sy(c.p[1]) + z * 0.22); });
    t.tolls.forEach(p => icon(p, '🚧', 0.7));
    T.boxes.forEach(b => icon(b.p, b.done ? '📬' : '📫', 0.7));
    t.spots.forEach((p, i) => icon(p, T.trees && T.trees.includes(i) ? '🌳' : '❔', T.trees && T.trees.includes(i) ? 0.85 : 0.55));
    drawCar(g, sx, sy, z, 1);
  }
  function drawCar(g, sx, sy, z, k) {
    const c = T.car, car = carOf();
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
    if (onTask) { V.cx = (T.task.sx + T.task.tx) / 2 + 0.5; V.cy = (T.task.sy + T.task.ty) / 2 + 0.5; }
    else { V.cx = T.car.x + 0.5; V.cy = T.car.y + 0.5; }
  }

  /* ---------- obrazovky ---------- */
  const head = (title, score) => { $('#cdHead').innerHTML = title; $('#cdScore').innerHTML = score; };
  function openCode() {
    stopRun();
    const om = $('#orderModal'); if (om) om.hidden = true;
    show('code');
    menu();
  }
  function menu() {
    const r = st();
    T = null;
    if (!r.seen.length) { reveal(SX, SY, 2); save(); }
    const mine = CARS.filter(c => S.cars[c.id]), car = carOf();
    head('🧑‍💻 Programátor', `⭐ ${r.stars}`);
    $('#cdPlay').hidden = true;
    const m = $('#cdMenu'); m.hidden = false;
    const lvl = lvlOf(r.done);
    m.innerHTML = `<p class="note">Poskládej z bloků program a auto podle něj pojede. Za každý úkol se odkryje kus města.
        Čím kratší program, tím víc hvězd.</p>
      <h3>🔢 Co budeš počítat?</h3>
      <div class="row-btns">${Object.entries(KINDS).map(([k, x]) =>
        `<button class="btn${k === r.kind ? ' btn-primary' : ''}" type="button" data-cd-kind="${k}">${x.name}</button>`).join('')}</div>
      <h3>🚗 Kterým autem pojedeš?</h3>
      ${mine.length ? `<div class="cd-cars">${mine.map(c => `<button type="button" class="cd-carpick${car && car.id === c.id ? ' on' : ''}" data-cd-car="${c.id}">
          <img src="${c.img}" alt=""><span>${esc(c.name)}</span></button>`).join('')}</div>`
        : '<p class="note">V garáži zatím nemáš žádné auto, pojedeš červeným autíčkem. Auta získáš za počítání.</p>'}
      <div class="cd-stats">⭐ ${r.stars} hvězd · 🏁 ${r.done} úkolů · 🗺️ ${DIST[district(r.pos.x, r.pos.y)].name} · bloky: ${Object.values(BLK).filter(b => b.lvl <= lvl).map(b => b.ico).join(' ')}</div>
      <div class="row-btns"><button class="btn btn-primary" type="button" data-cd="play">${r.task ? 'Pokračovat v úkolu ▶' : 'Jedeme! ▶'}</button>
        <button class="btn" type="button" data-go="games">Jiná hra</button></div>`;
  }
  function play() {
    const r = st();
    const task = r.task || newTask();
    T = { task, prog: [], hist: [], slot: '', at: null, pick: '', pend: null, gapBad: 0, run: null, tries: 0,
      car: { x: task.sx, y: task.sy, d: task.sd, ang: task.sd }, coins: [], boxes: [], trees: null };
    resetObjs();
    $('#cdMenu').hidden = true; $('#cdPlay').hidden = false; $('#cdCards').hidden = true; $('#cdAsk').hidden = true;
    const car = carOf();
    head(`${car ? `<img class="cd-headcar" src="${car.img}" alt=""> ` : ''}🧑‍💻 Úkol ${r.done + 1}`, `⭐ ${r.stars}`);
    $('#cdTask').innerHTML = taskText();
    msg('');
    renderPal(); renderProg(); setRunning(false);
    center(true);
    startLoop();
  }
  function resetObjs() {
    const t = T.task;
    T.car = { x: t.sx, y: t.sy, d: t.sd, ang: t.sd };
    T.coins = t.coins.map(p => ({ p, v: p[2], got: false }));
    T.boxes = t.boxes.map(p => ({ p, done: false }));
    T.moved = 0; T.mistakes = 0; T.trees = null;
  }
  function taskText() {
    const t = T.task, [e, to] = DESTS[t.dest];
    const NEWS = { jed: '🆕 Nový blok <b>⏩ Jeď N</b>: vybereš kartu s příkladem, kolik polí má auto jet.',
      toll: '🆕 Na cestě je <b>mýto 🚧</b>: když jím projedeš, spočítáš příklad.',
      post: '🆕 Nové bloky <b>🔁 Opakuj</b> a <b>📦 Doruč</b>: bloky uvnitř Opakuj se zopakují tolikrát, kolik ukáže karta.',
      tree: '🆕 Nový blok <b>❓ Když</b>: když je před autem strom, udělá bloky nahoře, jinak bloky pod „jinak“.' };
    let s = '';
    if (t.type === 'post') s = `📦 Rozvez balíky do všech ${t.boxes.length} schránek 📫. Ve schránce zastav a dej <b>📦 Doruč</b>.`;
    else if (t.type === 'tree') s = `🌳 Dojeď ${to} ${e}. Na místech ❔ může spadnout strom, ale nevíš kde. Program musí dojet, ať spadne kdekoli nebo nikde.
      Benzín vystačí jen na <b>${t.fuel} polí</b>, objíždět pořád nejde.`;
    else s = `🎯 Dojeď ${to} ${e}.${t.coins.length ? ' Cestou můžeš sebrat mince 🪙.' : ''}${t.tolls.length ? ' Na cestě je mýto 🚧.' : ''}`;
    return `${t.news && NEWS[t.type] ? `<p class="msg good">${NEWS[t.type]}</p>` : ''}<p>${s}</p>`;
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
      if (!road(nx, ny) || treeAt(nx, ny)) {
        await anim(T.run.ms * 0.6, k => { const b = Math.sin(k * Math.PI) * 0.25; c.x = Math.round(c.x) + DX[c.d] * b; c.y = Math.round(c.y) + DY[c.d] * b; });
        c.x = Math.round(c.x); c.y = Math.round(c.y);
        throw new Stop(treeAt(nx, ny) ? 'tree' : 'crash');
      }
      if (T.task.fuel && T.moved >= T.task.fuel) throw new Stop('fuel');
      const ox = c.x, oy = c.y;
      await anim(T.run.ms, k => { c.x = ox + DX[c.d] * k; c.y = oy + DY[c.d] * k; follow(); });
      c.x = nx; c.y = ny; T.moved++;
      if (++T.run.steps > 400) throw new Stop('long');
      const coin = T.coins.find(o => !o.got && o.p[0] === nx && o.p[1] === ny);
      if (coin) { coin.got = true; SFX.tap(); }
      if (T.task.tolls.some(p => p[0] === nx && p[1] === ny) && !T.run.quiet) await toll();
    }
  }
  async function turn(dir) {
    const c = T.car, a0 = c.ang;
    await anim(T.run.ms * 0.6, k => { c.ang = a0 + dir * k; });
    c.ang = a0 + dir; c.d = (c.d + dir + 4) % 4;
    if (++T.run.steps > 400) throw new Stop('long');
  }
  async function exec(list, path) {
    for (let i = 0; i < list.length; i++) {
      const b = list[i], p = path ? `${path}.${i}` : `${i}`;
      light(p);
      if (b.t === 'F') await move(1);
      else if (b.t === 'J') await move(b.n);
      else if (b.t === 'L') await turn(-1);
      else if (b.t === 'R') await turn(1);
      else if (b.t === 'D') {
        const bx = T.boxes.find(o => !o.done && o.p[0] === T.car.x && o.p[1] === T.car.y);
        if (bx) { bx.done = true; if (!T.run.quiet) SFX.ok(); }
        else { T.mistakes++; if (!T.run.quiet) { SFX.wrong(); msg('📦 Tady žádná schránka není.', 'bad'); } }
        await sleep(T.run.ms * 0.5);
      } else if (b.t === 'P') {
        for (let r = 0; r < b.n; r++) { light(p); await sleep(T.run.ms * 0.3); await exec(b.b, `${p}.b`); }
      } else if (b.t === 'I') {
        const c = T.car, yes = treeAt(c.x + DX[c.d], c.y + DY[c.d]);
        await sleep(T.run.ms * 0.4);
        await exec(yes ? b.a : b.b, `${p}.${yes ? 'a' : 'b'}`);
      }
    }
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
  async function toll() {
    const t = KINDS[st().kind].gen();
    const ok = await ask(`🚧 Mýto! Závora se zvedne, až spočítáš: <b>${opTxt(t)} = ?</b>`, t.result, t.op === '×' ? t.a : 0);
    if (!ok) T.mistakes++;
  }
  async function run() {
    if (!T || T.run || T.done) return;
    if (!T.prog.length) { msg('Nejdřív poskládej program z bloků dole. ⬇️', 'bad'); return; }
    $('#cdCards').hidden = true;
    const t = T.task;
    const scen = t.type === 'tree' ? shuffle([[0], [1]]).concat([[]]) : [null];
    T.tries++;
    setRunning(true);
    msg('🚗 Jedeme…');
    let fail = null, si = 0;
    try {
      for (si = 0; si < scen.length; si++) {
        resetObjs();
        T.trees = scen[si];
        T.run = { stop: false, steps: 0, ms: si === 0 ? 300 : 110, quiet: si > 0 };
        if (si > 0) { msg(scen[si].length ? `🔁 Zkouška ${si + 1}/${scen.length}: strom spadl jinde…` : `🔁 Zkouška ${si + 1}/${scen.length}: žádný strom…`); center(false); await sleep(600); }
        await exec(T.prog, '');
        if (t.type === 'post') { if (T.boxes.some(b => !b.done)) throw new Stop('boxes'); }
        else if (T.car.x !== t.tx || T.car.y !== t.ty) throw new Stop('end');
      }
    } catch (e) {
      fail = e instanceof Stop ? e.why : 'err';
      if (!(e instanceof Stop)) console.error(e);
    }
    light('');
    const quietRun = T.run && T.run.quiet;
    T.run = null;
    setRunning(false);
    if (fail === 'stop') { if (T) { resetObjs(); msg('⏹ Zastaveno. Uprav program a zkus to znovu.'); } return; }
    if (fail) {
      SFX.fail();
      const why = { crash: '💥 Bum! Tam už silnice nevede.', tree: '🌳 Auto narazilo do stromu.', fuel: '⛽ Došel benzín! Objížděj jen tam, kde je strom.',
        long: '🔁 Program běží moc dlouho.', boxes: '📫 Některé schránky zůstaly bez balíku.', err: 'Něco se pokazilo.',
        end: `Program skončil, ale ${DESTS[t.dest][0]} je jinde.` }[fail];
      msg(`${why}${quietRun ? ' (v jiné zkoušce, než jsi viděl)' : ''} Oprav program a pusť ho znovu. 🔧`, 'bad');
      setTimeout(() => { if (T && !T.run) { resetObjs(); center(false); } }, 1600);
      return;
    }
    await finish();
  }
  async function finish() {
    const t = T.task, r = st();
    T.run = { stop: false, steps: 0, ms: 300, quiet: false };
    const got = T.coins.filter(c => c.got);
    try {
      if (got.length) {
        const sum = got.reduce((s, c) => s + c.v, 0), same = got.every(c => c.v === got[0].v) && got.length > 1;
        const q = same && r.kind === 'mul' ? `🪙 Sebral jsi ${got.length} mince po ${got[0].v} Kč. <b>Kolik Kč máš?</b>` : `🪙 Sebral jsi mince ${got.map(c => `${c.v} Kč`).join(', ')}. <b>Kolik Kč máš dohromady?</b>`;
        if (!await ask(q, sum, same ? got[0].v : 0)) T.mistakes++;
      }
    } catch (e) { /* odešel ze hry */ }
    T.run = null; T.done = true;
    setRunning(false);
    const n = count(T.prog), short = n <= t.ref, clean = T.tries === 1 && !T.mistakes && !T.gapBad;
    const stars = 1 + (short ? 1 : 0) + (clean ? 1 : 0);
    r.stars += stars; r.done++;
    r.pos = { x: T.car.x, y: T.car.y, d: T.car.d };
    reveal(T.car.x, T.car.y, 2);
    r.task = null;
    save();
    notePlay('code'); noteDone('code');
    SFX.reward(); confetti(stars * 25);
    head(`🧑‍💻 Úkol ${r.done} splněn!`, `⭐ ${r.stars}`);
    const next = lvlOf(r.done) > lvlOf(r.done - 1);
    msg(`<b>${t.type === 'post' ? '📬 Všechny balíky doručené!' : `Dojel jsi ${DESTS[t.dest][1]} ${DESTS[t.dest][0]}!`}</b> ${'⭐'.repeat(stars)}${'☆'.repeat(3 - stars)}<br>
      ✓ Dojel jsi · ${short ? `⭐ Nejkratší program (${bloku(n)})!` : `Tvůj program má ${bloku(n)}, jde to na ${t.ref}.`} ·
      ${clean ? '⭐ Napoprvé a bez chyby!' : T.tries > 1 ? `Povedlo se na ${T.tries}. pokus.` : 'Byla tam chybička v počítání.'}
      ${next ? '<br>🆕 Příště tě čeká nový blok!' : ''}
      <div class="row-btns"><button class="btn btn-primary" type="button" data-cd="next">Další úkol ▶</button>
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
      else if (k === 'menu') { stopRun(); menu(); }
      else if (k === 'zin') V.z = Math.min(72, V.z + 10);
      else if (k === 'zout') V.z = Math.max(22, V.z - 10);
      else if (k === 'over') { V.over = !V.over; center(false); a.classList.toggle('on', V.over); }
      else if (k === 'me') { V.over = false; center(false); }
      return;
    }
    const kd = e.target.closest('[data-cd-kind]');
    if (kd) { st().kind = kd.dataset.cdKind; save(); menu(); return; }
    const cp = e.target.closest('[data-cd-car]');
    if (cp) { st().car = cp.dataset.cdCar; save(); menu(); return; }
    if (!T) return;
    const an = e.target.closest('[data-cd-ans]');
    if (an && T.answer) { T.answer(+an.dataset.cdAns); return; }
    if (e.target.closest('#cdRun')) { if (T.run) stopRun(); else run(); return; }
    if (T.run || T.done) return;
    if (e.target.closest('#cdUndo')) { if (T.hist.length) { T.prog = JSON.parse(T.hist.pop()); T.pick = ''; T.at = null; if (!listAt(T.slot)) T.slot = ''; renderProg(); } return; }
    if (e.target.closest('#cdClear')) { if (T.prog.length) { edit(() => { T.prog = []; }); T.slot = ''; T.at = null; T.pick = ''; renderProg(); } return; }
    if (e.target.closest('[data-cd-card="x"]')) { $('#cdCards').hidden = true; T.pend = null; return; }
    const nb = e.target.closest('[data-cd-n]');
    if (nb) { const [t, v] = nb.dataset.cdN.split('|'); if (BLK[t]) { SFX.tap(); cards(t, +v); } return; }
    const kb = e.target.closest('[data-cd-k]');
    if (kb) { gapKey(kb.dataset.cdK); return; }
    const ad = e.target.closest('[data-cd-add]');
    if (ad) {
      const t = ad.dataset.cdAdd;
      if (!BLK[t]) return;
      if (t === 'J' || t === 'P') cards(t); else addBlock(t);
      return;
    }
    const del = e.target.closest('[data-cd-del]');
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
  document.addEventListener('pointerup', () => { drag = null; });
  document.addEventListener('pointercancel', () => { drag = null; });
})();
