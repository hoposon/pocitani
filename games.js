/* =========================================================
   HRY S ČÍSLY (bez odměn, jen pro radost a rekordy)
   Desítky / Stovky: najdi dvojice, které dají 10 (nebo 100), za minutu co nejvíc.
   Obchod: spočítej nákup a vrať zákazníkovi (mincemi), vydělané peníze jdou do pokladny obchodu
   a za ně se kupuje zboží a vybavení. Volitelně fronta s trpělivostí zákazníků.
   Tržnice (shopmul) je Velký obchod, kde každý zákazník chce víc kusů jedné věci (malá násobilka).
  Co je zapnuté, určuje nastavení dítěte (shopCoins, shopUpgrades, shopQueue, shopTip).
  Dýško: při vracení běží časovač; kdo vrátí včas a nepotřeboval ukázat řešení, dostane dýško do kasy.
   Katalog obchodu a efekty: shop-items.js (SHOP_UPGRADES).
   Používá pomocné funkce a stav z app.js (S, save, show, $, $$, rnd, pick, shuffle, esc, plural, SFX, confetti).
   ========================================================= */
(function () {
  const best = key => (S.games.best[key] || 0);
  function setBest(key, score) {
    const old = best(key);
    S.games.best[key] = Math.max(old, score);
    S.games.last = S.games.last || {};
    const last = S.games.last[key];
    S.games.last[key] = score;
    save();
    return { old, last };
  }
  function endHtml(score, unit, key, { old, last }, max, extra = '') {
    const rec = score > old && old > 0 ? '<p class="rec">🏆 Nový rekord!</p>' : '';
    const vs = last != null ? `<p>Minule ${last} ${unit}. ${score > last ? 'Zlepšil ses! ⬆️' : score === last ? 'Stejně jako minule.' : 'Příště to bude lepší! 💪'}</p>` : '';
    return `<h3>${score}${max ? ` z ${max}` : ''} ${unit}</h3>${rec}${vs}<p>Rekord: <b>${Math.max(old, score)}</b></p>${extra}
      <div class="row-btns"><button class="btn btn-primary" data-again="${key}">Hrát znovu 🔁</button><button class="btn" data-go="games">Jiná hra</button></div>`;
  }

  function renderGamesMenu() {
    $$('[data-best]').forEach(el => { const b = best(el.dataset.best); el.textContent = b ? `🏆 rekord ${b}` : ''; });
    $('#storeTile').hidden = !S.settings.shopUpgrades;
    $('#storeCash').textContent = `V pokladně ${S.shop.cash} Kč · vybaveno ${S.shop.owned.length} z ${UPGRADES.length}`;
    $('#gamesOrder').innerHTML = orderBox();
    const n = ownedCars().length, qt = $('[data-play="quartet"]');
    qt.disabled = n < QT_MIN_CARS;
    $('#qtTileSub').textContent = n < QT_MIN_CARS
      ? `Potřebuješ aspoň ${QT_MIN_CARS} auta v garáži (máš ${n}).`
      : 'Tvoje auta proti tabletu: kdo je rychlejší a o kolik?';
    showOrderNews();
  }

  /* ---------------- Desítky / Stovky ---------------- */
  const TILES_N = 20, TILES_TIME = 60e3;
  let T = null;

  // Stovky: nikdy kulaté desítky (30 + 70 je jen 3 + 7). Prvních 5 dvojic čísla na pětku (35 + 65), pak libovolné (37 + 63).
  function tileValue() {
    if (T.target === 10) return rnd(1, 9);
    let v;
    do { v = T.score < 5 ? 5 * rnd(1, 19) : rnd(1, 99); } while (v % 10 === 0);
    return v;
  }
  // polovina nových čísel doplňuje některé už na desce, ať je dvojic víc; stejné číslo nejvýš dvakrát.
  // skip = políčka, která se právě doplňují: jejich čísla se nedoplňují (jinak by nová dvojice vznikla
  // pořád na stejném místě), was = číslo, které tu bylo před chvílí (nemá se hned vrátit)
  function newTile(skip = [], was = null) {
    const all = T.cells.filter(x => x != null);
    const live = T.cells.filter((x, i) => x != null && !skip.includes(i));
    for (let k = 0; k < 30; k++) {
      const v = live.length && Math.random() < 0.5 ? T.target - pick(live) : tileValue();
      const pairsFresh = skip.some(i => T.cells[i] != null && T.cells[i] + v === T.target);
      if (v !== was && !pairsFresh && all.filter(x => x === v).length < 2 && (T.target === 10 || v % 10)) return v;
    }
    return tileValue();
  }

  // když na desce není žádná dvojice, jedno číslo se přepíše; ne na právě doplněných místech (fresh)
  function ensurePair(fresh = []) {
    const v = T.cells;
    for (let i = 0; i < v.length; i++) for (let j = i + 1; j < v.length; j++) if (v[i] + v[j] === T.target) return;
    const i = rnd(0, v.length - 1);
    let j; do { j = rnd(0, v.length - 1); } while (j === i || (fresh.includes(i) && fresh.includes(j)));
    v[j] = T.target - v[i];
  }

  function startTiles(key) {
    stopTiles();
    const target = key === 'tiles100' ? 100 : 10;
    T = { key, target, score: 0, sel: null, end: performance.now() + TILES_TIME, cells: [], timer: null };
    for (let i = 0; i < TILES_N; i++) T.cells.push(newTile());
    ensurePair();
    show('tiles');
    $('#tilesTarget').innerHTML = `Najdi dvojice, které dají <b>${target}</b>`;
    $('#tilesEnd').hidden = true;
    $('#tilesBoard').hidden = false;
    $('#tilesMsg').textContent = '';
    renderTiles();
    T.timer = setInterval(tickTiles, 100);
  }

  function stopTiles() { if (T && T.timer) { clearInterval(T.timer); T.timer = null; } }

  function tickTiles() {
    if ($('#tiles').hidden) { stopTiles(); return; }
    const left = T.end - performance.now();
    const fill = $('#tilesTimer');
    fill.style.width = `${Math.max(0, left / TILES_TIME) * 100}%`;
    fill.classList.toggle('warn', left < TILES_TIME * 0.25);
    if (left <= 0) endTiles();
  }

  function renderTiles(popped = []) {
    $('#tilesScore').textContent = `⭐ ${T.score}`;
    $('#tilesBoard').innerHTML = T.cells.map((v, i) =>
      `<button class="ntile${T.sel === i ? ' sel' : ''}${popped.includes(i) ? ' pop' : ''}" data-tile="${i}">${v}</button>`).join('');
  }

  function tapTile(i) {
    if (!T || !T.timer) return;
    if (T.sel === null || T.sel === i) { T.sel = T.sel === i ? null : i; renderTiles(); SFX.tap(); return; }
    const a = T.sel, b = i;
    T.sel = null;
    if (T.cells[a] + T.cells[b] === T.target) {
      T.score++;
      $('#tilesMsg').innerHTML = `<span class="good">${T.cells[a]} + ${T.cells[b]} = ${T.target} ✓</span>`;
      const was = [T.cells[a], T.cells[b]];
      T.cells[a] = null; T.cells[b] = null;
      T.cells[a] = newTile([a, b], was[0]); T.cells[b] = newTile([a, b], was[1]);
      ensurePair([a, b]);
      SFX.ok();
      renderTiles([a, b]);
    } else {
      $('#tilesMsg').innerHTML = `<span class="bad">${T.cells[a]} + ${T.cells[b]} = ${T.cells[a] + T.cells[b]}, to není ${T.target}</span>`;
      SFX.wrong();
      renderTiles();
      [a, b].forEach(k => { const el = $(`[data-tile="${k}"]`); el.classList.add('shake'); });
    }
  }

  function endTiles() {
    stopTiles();
    notePlay(T.key);
    const r = setBest(T.key, T.score);
    $('#tilesBoard').hidden = true;
    $('#tilesMsg').textContent = '⏰ Čas!';
    $('#tilesEnd').innerHTML = endHtml(T.score, plural(T.score, ['dvojice', 'dvojice', 'dvojic']), T.key, r);
    $('#tilesEnd').hidden = false;
    SFX.reward();
    if (T.score > r.old) confetti(60);
  }

  /* ---------------- Obchod: zboží a vybavení ---------------- */
  const BASE_ITEMS = [['🍎', 'jablko'], ['🍌', 'banán'], ['🧃', 'džus'], ['🥕', 'mrkev'], ['🍞', 'chleba'], ['🥛', 'mléko'], ['🥚', 'vejce'], ['🥖', 'rohlík']];
  const UPGRADES = SHOP_UPGRADES;   // katalog a efekty jsou v shop-items.js
  const owns = id => S.settings.shopUpgrades && S.shop.owned.includes(id);
  function shopItems() {
    const packs = UPGRADES.filter(u => u.items && (!S.settings.shopUpgrades || S.shop.owned.includes(u.id)));
    return BASE_ITEMS.concat(...packs.map(u => u.items));
  }
  const decorHtml = () => UPGRADES.filter(u => (u.kind === 'decor' || u.kind === 'show') && !['sign', 'mall', 'castle'].includes(u.id) && owns(u.id))
    .map(u => `<span class="d d-${u.id}">${u.icon}</span>`).join('');
  /** Spustí efekty koupených věcí pro danou chvíli hry (start / arrive / served / end / perfect). */
  function fire(when) {
    UPGRADES.filter(u => u.on === when && owns(u.id) && Math.random() < (u.chance ?? 1))
      .forEach((u, i) => setTimeout(u.fx, i * 700));
  }
  const KINDS = [['goods', '🛒 Nové zboží'], ['decor', '🪑 Vybavení'], ['show', '🎪 Atrakce'], ['guest', '🌟 Vzácní zákazníci']];

  function renderStore(msg = '') {
    $('#storeCashBig').textContent = `${S.shop.cash} Kč`;
    $('#storeMsg').innerHTML = msg;
    showOrderNews();
    const nextU = UPGRADES.filter(u => !S.shop.owned.includes(u.id)).sort((x, y) => x.price - y.price)[0];
    const need = S.shop.order ? missingPacks(S.shop.order).map(u => u.id) : [];
    $('#storeList').innerHTML = orderBox() + (nextU && S.shop.cash < nextU.price
      ? `<p class="store-next">Do další věci (${nextU.icon} ${esc(nextU.name)}) ti chybí <b>${nextU.price - S.shop.cash} Kč</b>.</p>` : '')
      + KINDS.map(([kind, title]) => {
        const list = UPGRADES.filter(u => u.kind === kind).sort((x, y) => x.price - y.price);
        const have = list.filter(u => S.shop.owned.includes(u.id)).length;
        return `<h3 class="store-h">${title} <small>${have} z ${list.length}</small></h3>` + list.map(u => {
          const own = S.shop.owned.includes(u.id), can = S.shop.cash >= u.price;
          const what = u.items ? `${u.items.map(i => i[0]).join(' ')}` : esc(u.note || '');
          return `<div class="store-item ${own ? 'have' : ''} ${need.includes(u.id) ? 'need' : ''}"><span class="ico">${u.icon}</span>
            <div><b>${esc(u.name)}</b><small>${what}</small></div>
            ${own ? `<button class="btn small" type="button" data-demo="${u.id}">▶ Ukázat</button>`
              : `<button class="btn small ${can ? 'btn-primary' : ''}" type="button" data-buy="${u.id}" ${can ? '' : 'disabled'}>${u.price} Kč</button>`}</div>`;
        }).join('');
      }).join('');
  }
  function buy(id) {
    const u = UPGRADES.find(x => x.id === id);
    if (!u || S.shop.owned.includes(id) || S.shop.cash < u.price) return;
    if (!confirm(`Koupit ${u.name} za ${u.price} Kč? V pokladně ti zbude ${S.shop.cash - u.price} Kč.`)) return;
    S.shop.cash -= u.price;
    S.shop.owned.push(id);
    save();
    SFX.reward();
    renderStore(`Koupeno: ${u.icon} ${esc(u.name)} 🎉`);
    setTimeout(u.fx, 600);   // hned ukázat, co to umí
  }
  function demo(id) {
    const u = UPGRADES.find(x => x.id === id);
    if (u && S.shop.owned.includes(id)) u.fx();
  }

  /* ---------------- Zakázky a dárky ----------------
     Zakázka: postava chce víc kusů dvou věcí. Jedno zboží Hugo má, druhé často ještě ne (cíl, na co šetřit).
     Když má všechno zboží, přijde zakázkový zákazník ve Velkém obchodě nebo na Tržnici: nejdřív karta
     k přečtení (časovače stojí), přijmout / odmítnout, pak součiny, součet a vrácení. Odměna je dárek.
     Dárky (zakázky i vzácní hosté): 🧩 dílek auta (nejvýš 1 denně), 30 s YouTube / hraní (do denního
     stropu), nálepka; celkem nejvýš GIFTS_PER_DAY denně, jinak peníze do pokladny obchodu. */
  const ORDER_WHO = [['👸', 'Princezna'], ['🧙', 'Čaroděj'], ['🧑‍🍳', 'Kuchař'], ['🤡', 'Klaun'], ['🧝', 'Elf'],
    ['🥷', 'Nindža'], ['🎅', 'Mikuláš'], ['🧛', 'Drákula'], ['🦸', 'Superhrdina'], ['🐻', 'Medvěd']];
  const GIFTS_PER_DAY = 3, ORDER_CASH = 30;
  const BASE_PACK = { id: 'base', items: BASE_ITEMS };
  const hasPack = id => id === 'base' || owns(id);
  const ordersOn = () => !!S.settings.shopUpgrades;

  function giftState() {
    const k = dayKey(new Date());
    if (!S.shop.gifts || S.shop.gifts.day !== k) S.shop.gifts = { day: k, n: 0, car: 0 };
    return S.shop.gifts;
  }
  function giftOptions() {
    const g = giftState(), rw = S.settings.rewards || {}, o = [];
    if (g.n >= GIFTS_PER_DAY) return o;
    if (!g.car && (rw.puzzle || rw.picture) && CARS.some(c => !S.cars[c.id])) o.push('car');
    if (rw.video && S.settings.videoSec > 0 && timeLeftToday() >= 30) o.push('video');
    if (rw.game && S.settings.gameSec > 0 && timeLeftToday() >= 30) o.push('game');
    if (rw.sticker) o.push('sticker');
    return o;
  }
  const GIFT_LABEL = { car: '🧩 dílek auta', video: '📺 30 s YouTube', game: '🎮 30 s hraní na tabletu', sticker: '📒 nálepka', cash: `💰 ${ORDER_CASH} Kč do pokladny` };
  /** Dá dárek; vrátí text pro pochvalu, nebo null, když dnes už nejde. */
  function giveGift(type) {
    if (!giftOptions().includes(type)) return null;
    const g = giftState();
    let txt;
    if (type === 'car') {
      const id = Object.keys(S.partCars).find(x => !S.cars[x] && CARS.some(c => c.id === x))
        || (S.puzzle && !S.cars[S.puzzle.id] ? S.puzzle.id : pick(CARS.filter(c => !S.cars[c.id])).id);
      const car = CARS.find(c => c.id === id);
      const r = addPieces(car, 1);
      g.car++;
      txt = r.done ? `🏁 Poslední dílek! ${car.name} je celé v garáži!` : `🧩 dílek auta ${car.name} (${r.have.length} z 9)`;
    } else if (type === 'video' || type === 'game') {
      const t = takeTime(30);
      if (!t) return null;
      S[type] += t; S[type + 'Total'] += t;
      txt = type === 'video' ? `📺 ${t} s YouTube` : `🎮 ${t} s hraní na tabletu`;
    } else {
      const { s } = giveSticker(Math.random() < 0.25 ? 'rare' : 'common');
      txt = `📒 nálepka ${s.emoji} ${s.name}`;
    }
    g.n++;
    save();
    return txt;
  }

  function newOrder() {
    const goods = UPGRADES.filter(u => u.kind === 'goods');
    const own = [BASE_PACK, ...goods.filter(u => owns(u.id))];
    const not = goods.filter(u => !owns(u.id)).sort((a, b) => a.price - b.price).slice(0, 3);
    const a = pick(own);
    const b = not.length && Math.random() < 0.6 ? pick(not) : pick(own.filter(u => u !== a));
    let lines, total;
    do {
      lines = [a, b].map(u => { const [e, name] = pick(u.items); return { e, name, pack: u.id, qty: rnd(2, 5), unit: rnd(2, 9) }; });
      total = lines.reduce((s, x) => s + x.qty * x.unit, 0);
    } while (total > 95 || total < 15);
    const [who, whoName] = pick(ORDER_WHO);
    const opts = giftOptions();
    return { who, whoName, lines, reward: opts.length ? pick(opts) : 'cash', seen: false, at: Date.now() };
  }
  function ensureOrder() {
    if (!ordersOn() || S.shop.order) return S.shop.order || null;
    S.shop.order = newOrder();
    save();
    return S.shop.order;
  }
  const missingPacks = o => [...new Set(o.lines.map(x => x.pack))].filter(id => !hasPack(id)).map(id => UPGRADES.find(u => u.id === id)).filter(Boolean);
  const orderReady = o => o && !missingPacks(o).length;
  function orderHtml(o, status = true) {
    const miss = missingPacks(o);
    return `<div class="order-head"><span class="order-who">${o.who}</span><div><b>${esc(o.whoName)}</b> má zakázku:` +
      `<ul class="order-lines">${o.lines.map(x => `<li><span>${x.e.repeat(Math.min(x.qty, 5))}</span> ${x.qty} × ${esc(x.name)}</li>`).join('')}</ul></div></div>` +
      `<p class="order-reward">🎁 Odměna: <b>${GIFT_LABEL[o.reward] || GIFT_LABEL.cash}</b></p>` +
      (!status ? '' : miss.length
        ? `<p class="order-status miss">🔒 Ještě nemáš zboží: ${miss.map(u => `<b>${u.icon} ${esc(u.name)}</b> (${u.price} Kč)`).join(', ')}. Kup ho v obchodě s vybavením.</p>`
        : '<p class="order-status ok">✅ Zboží máš! Zákazník přijde ve <b>Velkém obchodě</b> nebo na <b>Tržnici</b>.</p>');
  }
  /** Karta přes obrazovku: nová zakázka k přečtení, nebo zakázkový zákazník ve hře. */
  function orderModal(o, game) {
    let el = $('#orderModal');
    if (!el) { el = document.createElement('div'); el.id = 'orderModal'; el.className = 'order-modal'; document.body.appendChild(el); }
    el.innerHTML = `<div class="order-card"><h3>${game ? '📋 Přišel zákazník se zakázkou!' : '📋 Nová zakázka!'}</h3>${orderHtml(o, !game)}
      <div class="row-btns">${game
        ? '<button class="btn" type="button" data-order-decline>Odmítnout ✗</button><button class="btn btn-primary" type="button" data-order-accept>Přijmout, jdu na to ✓</button>'
        : '<button class="btn btn-primary" type="button" data-order-seen>Přečteno 👍</button>'}</div></div>`;
    el.hidden = false;
  }
  const hideOrderModal = () => { const el = $('#orderModal'); if (el) el.hidden = true; };
  function showOrderNews() {
    const o = ensureOrder();
    if (o && !o.seen) orderModal(o, false);
  }
  function orderBox() {
    const o = ensureOrder();
    return o ? `<div class="order-box">${orderHtml(o)}</div>` : '';
  }

  /* ---------------- Obchod: hra ---------------- */
  const PEOPLE = ['👧', '👦', '👩', '👨', '👵', '👴', '🧑', '👱'];
  const CUSTOMERS = 5;
  const COINS = { small: [1, 2, 5, 10], big: [1, 2, 5, 10, 20, 50] };
  const TIP_SECONDS = { small: 15, big: 20 };   // časovač běží jen při vracení
  const TIP_KC = { small: 2, big: 5 };
  let P = null;

  // nejmenší počet mincí (u českých mincí stačí brát vždy největší, která se vejde)
  function fewestCoins(amount, coins) {
    const out = [];
    for (const c of coins.slice().reverse()) while (amount >= c) { out.push(c); amount -= c; }
    return out;
  }

  function makeCustomer(big, market) {
    const pool = shopItems();
    let items, total;
    // Tržnice: každý zákazník chce víc kusů jedné věci → malá násobilka
    const mul = market;
    do {
      const n = big && !mul ? rnd(1, 3) : rnd(1, 2);
      items = shuffle(pool.slice()).slice(0, n).map(([e, name]) => ({ e, name, qty: 1, unit: 0, price: big ? rnd(5, 45) : rnd(1, 9) }));
      if (mul) {
        const x = items[0];
        x.qty = rnd(2, 10); x.unit = rnd(2, 10);
        x.price = x.qty * x.unit;
      }
      total = items.reduce((s, x) => s + x.price, 0);
    } while (total > (big ? 99 : 19) || (big && items.length === 1 && total % 10 === 0)
      || (mul && items[0].price < 12));
    const notes = big ? [50, 100] : [10, 20];
    let paid = notes.find(x => x >= total);
    if (paid === total) paid = notes[notes.length - 1];
    const steps = (items[0].qty > 1 ? ['mul:0'] : []).concat(items.length > 1 ? ['sum'] : [], ['change']);
    const guests = UPGRADES.filter(u => u.kind === 'guest' && owns(u.id));
    const guest = guests.length && Math.random() < 0.2 ? pick(guests) : null;
    return { who: guest ? guest.who : pick(PEOPLE), guest, items, total, paid, steps, served: true };
  }

  function startShop(key) {
    stopPatience();
    hideOrderModal();
    hideWin();
    const market = key === 'shopmul', big = key === 'shop100' || market, set = S.settings;
    P = {
      key, big, market, customers: [], idx: 0, step: 0, value: '', given: [], attempt: 1, cash: 0, busy: false,
      coins: set.shopCoins, queue: set.shopQueue, gone: 0, timer: null, patLeft: 0, patMax: 1, lastTick: 0,
      tip: set.shopTip, tipLeft: 0, tipMax: 1, tips: 0,
    };
    for (let i = 0; i < CUSTOMERS + (owns('heli') ? 1 : 0); i++) {
      const c = makeCustomer(big, market);
      P.customers.push(c);
    }
    // zakázka: když má všechno zboží, přijde zakázkový zákazník místo jednoho běžného
    const o = big && ensureOrder();
    if (orderReady(o)) P.customers[rnd(0, P.customers.length - 1)] = orderCustomer(o);
    show('shop');
    $('#shop').classList.toggle('royal', owns('castle'));
    $('#shopEnd').hidden = true;
    fire('start');
    arrive();
  }

  const curC = () => P.customers[P.idx];
  const curStep = () => curC().steps[P.step];
  const mulIdx = () => (curStep().startsWith('mul') ? +curStep().split(':')[1] : -1);
  const answer = () => (mulIdx() >= 0 ? curC().items[mulIdx()].price : curStep() === 'sum' ? curC().total : curC().paid - curC().total);
  /** Zakázkový zákazník: každá řádka je součin, pak součet a vrácení. */
  function orderCustomer(o) {
    const items = o.lines.map(x => ({ e: x.e, name: x.name, qty: x.qty, unit: x.unit, price: x.qty * x.unit }));
    const total = items.reduce((s, x) => s + x.price, 0);
    const paid = total < 50 ? 50 : 100;
    return { who: o.who, order: o, items, total, paid, steps: [...items.map((_, i) => `mul:${i}`), 'sum', 'change'], served: true };
  }
  const coinMode = () => P.coins && curStep() === 'change';
  const coinSet = () => (P.big ? COINS.big : COINS.small);
  const given = () => P.given.reduce((a, b) => a + b, 0);

  function arrive() {
    fire('arrive');
    if (curC().guest) setTimeout(curC().guest.fx, 400);
    if (P.queue) P.patMax = P.patLeft = (P.big ? 40 : 30) * 1000 * curC().steps.length;
    if (P.tip) P.tipMax = P.tipLeft = TIP_SECONDS[P.big ? 'big' : 'small'] * 1000;
    if (P.queue || P.tip) {
      P.lastTick = performance.now();
      if (!P.timer) P.timer = setInterval(tickPatience, 100);
    }
    renderShop();
    // zakázka: nejdřív karta k přečtení, časovače stojí (P.busy), dokud ji nepřijme nebo neodmítne
    if (curC().order && !curC().accepted) { P.busy = true; orderModal(curC().order, true); SFX.reward(); }
  }

  function stopPatience() { if (P && P.timer) { clearInterval(P.timer); P.timer = null; } }
  function tickPatience() {
    if (!P || $('#shop').hidden) { stopPatience(); return; }
    const t = performance.now(), dt = t - P.lastTick;
    P.lastTick = t;
    if (P.busy || P.idx >= P.customers.length) return;
    if (curStep() === 'change') { P.tipLeft -= dt; renderTip(); }
    if (!P.queue) return;
    P.patLeft -= dt;
    renderPatience();
    if (P.patLeft <= 0) {
      curC().served = false;
      P.gone++;
      $('#shopMsg').className = 'msg bad';
      $('#shopMsg').textContent = 'Zákazník to nevydržel a odešel 😠';
      SFX.fail();
      next(1800, true);
    }
  }
  function renderPatience() {
    const el = $('#shopPatience');
    el.hidden = !P.queue;
    if (!P.queue) return;
    const r = Math.max(0, P.patLeft / P.patMax);
    el.firstElementChild.style.width = `${r * 100}%`;
    el.classList.toggle('warn', r < 0.3);
    const mood = $('#shopMood');
    if (mood) mood.textContent = r > 0.6 ? '🙂' : r > 0.3 ? '😐' : '😠';
  }

  const tipKc = () => TIP_KC[P.big ? 'big' : 'small'];
  function renderTip() {
    const el = $('#shopTip');
    if (!el) return;
    el.style.visibility = P.tip && curStep() === 'change' ? 'visible' : 'hidden';
    if (!P.tip) return;
    const r = Math.max(0, P.tipLeft / P.tipMax);
    el.classList.toggle('gone', r <= 0);
    el.firstElementChild.textContent = r > 0 ? `⏱️ Dýško ${tipKc()} Kč` : '⏱️ Bez dýška';
    el.lastElementChild.firstElementChild.style.width = `${r * 100}%`;
  }

  function coinHtml(v, attrs = '') {
    const note = v >= 100;
    return `<button class="coin ${note ? 'note' : v >= 10 ? 'gold' : 'silver'}" type="button" ${attrs}>${v}${note ? ' Kč' : ''}</button>`;
  }

  function renderShop() {
    const c = curC();
    $('#shopPath').innerHTML = P.customers.map((x, i) => `<span class="step${i < P.idx ? (x.served ? ' s2' : ' s0') : i === P.idx ? ' cur' : ''}">${i < P.idx ? (x.served ? '✓' : '😠') : x.who}</span>`).join('');
    const signName = owns('castle') ? '🏰 Královský obchod' : owns('mall') ? '🏬 Obchodní dům' : owns('sign') ? '🪧 Obchod' : '';
    const sign = signName ? `<div class="shop-sign">${signName} • ${esc(S.settings.name || 'Hugo')}</div>` : '';
    const decor = decorHtml();
    $('#shopCustomer').innerHTML = `${sign}<span class="who">${c.who}${P.queue ? '<small id="shopMood"></small>' : ''}</span>
      <span class="cash">🏪 V kase: <b>${P.cash} Kč</b>${decor ? `<br><span class="decor">${decor}</span>` : ''}</span>
      ${P.tip ? '<span class="tip" id="shopTip"><span></span><span class="patience"><span></span></span></span>' : ''}`;
    const mulOpen = mulIdx() >= 0;
    const lineDone = i => { const k = c.steps.indexOf(`mul:${i}`); return k < 0 || k < P.step; };
    $('#shopItems').innerHTML = c.items.map((x, i) => x.qty > 1
      ? `<div class="item multi"><span class="many">${`<i>${x.e}</i>`.repeat(x.qty)}</span><small>${x.qty} × ${esc(x.name)}</small><b>${x.qty} × ${x.unit} Kč${lineDone(i) ? ` = ${x.price} Kč` : ''}</b></div>`
      : `<div class="item"><span>${x.e}</span><small>${esc(x.name)}</small><b>${x.price} Kč</b></div>`).join('');
    const box = `<span class="box active">${esc(P.value)}</span>`;
    const n = v => `<span class="n">${v}</span>`, op = v => `<span class="op">${v}</span>`;
    if (mulOpen) {
      const x = c.items[mulIdx()];
      $('#shopQ').innerHTML = `<p class="shop-ask">${esc(x.name[0].toUpperCase() + x.name.slice(1))} stojí <b>${x.unit} Kč</b>. Zákazník chce <b>${x.qty} ${plural(x.qty, ['kus', 'kusy', 'kusů'])}</b>. Kolik za ně zaplatí?</p>${n(x.qty)}${op('×')}${n(x.unit)}${op('=')}${box}`;
    } else if (curStep() === 'sum') {
      $('#shopQ').innerHTML = `<p class="shop-ask">Kolik to stojí dohromady?</p>${c.items.map(x => n(x.price)).join(op('+'))}${op('=')}${box}`;
    } else if (!P.coins) {
      $('#shopQ').innerHTML = `<p class="shop-ask">Nákup stojí <b>${c.total} Kč</b>. Zákazník platí <b>${c.paid} Kč</b> ${c.paid >= 50 ? '💵' : '🪙'}. Kolik mu vrátíš?</p>` +
        `${n(c.paid)}${op('−')}${n(c.total)}${op('=')}${box}`;
    } else {
      $('#shopQ').innerHTML = `<p class="shop-ask">Nákup stojí <b>${c.total} Kč</b>. Zákazník platí ${coinHtml(c.paid, 'disabled')} Vrať mu z kasy.</p>
        <div class="hand">${P.given.length ? P.given.map((v, i) => coinHtml(v, `data-ungive="${i}"`)).join('') : '<span class="hint">klepni na mince dole ⬇️<br><small>💡 zkus to co nejmíň mincemi</small></span>'}</div>
        <p class="given">Vracíš: <b>${given()} Kč</b>${P.given.length ? ` <small>· ${P.given.length} ${plural(P.given.length, ['mince', 'mince', 'mincí'])}</small>` : ''}</p>`;
    }
    $('#shopKeypad').hidden = coinMode();
    $('#shopKeypad').classList.remove('disabled');
    $('#shopCoins').hidden = !coinMode();
    if (coinMode()) {
      $('#shopCoins').innerHTML = `<div class="coin-tray">${coinSet().map(v => coinHtml(v, `data-give="${v}"`)).join('')}</div>
        <div class="row-btns"><button class="btn" type="button" data-coins-clear>↺ Vzít zpět</button>
        <button class="btn btn-primary" type="button" data-coins-ok>Hotovo ✓</button></div>`;
    }
    renderPatience();
    renderTip();
  }

  /** Vrácení doplňováním: 37 → 40 → 50, tedy 3 + 10 = 13. */
  function changeHow(total, paid) {
    const stops = [total];
    let at = total;
    if (at % 10) { at += 10 - at % 10; stops.push(at); }
    if (at < paid) stops.push(paid);
    const parts = stops.slice(1).map((s, i) => s - stops[i]);
    return `Doplň do ${paid}: ${stops.join(' → ')}, to je ${parts.length > 1 ? `${parts.join(' + ')} = ` : ''}<b>${paid - total} Kč</b>.`;
  }

  function shopKey(k) {
    if (!P || P.busy || $('#shop').hidden || P.idx >= P.customers.length) return;
    if (coinMode()) {
      if (k === 'back') { P.given.pop(); renderShop(); } else if (k === 'ok' && P.given.length) checkShop();
      return;
    }
    if (/^\d$/.test(k)) { if (P.value.length < 3) P.value = P.value === '0' ? k : P.value + k; SFX.tap(); }
    else if (k === 'back') P.value = P.value.slice(0, -1);
    else if (k === 'ok') { if (P.value) checkShop(); return; }
    renderShop();
  }

  function checkShop() {
    const c = curC(), right = answer();
    const msg = $('#shopMsg');
    const got = coinMode() ? given() : parseInt(P.value, 10);
    if (got === right) {
      const chips = [];
      if (coinMode() && P.given.length === fewestCoins(right, coinSet()).length) {
        chips.push(owns('robot') ? '🤖 Nejmíň mincí, jak to jde!' : '👌 Nejmíň mincí!');
      }
      const done = P.step + 1 === c.steps.length;
      if (P.tip && P.tipLeft > 0 && done) {
        c.tip = tipKc() * (owns('unicorn') ? 2 : 1);
        chips.push(`🪙 Dýško ${c.tip} Kč do kasy!${owns('unicorn') ? ' 🦄' : ''}`);
      }
      if (done && c.guest) {
        const opts = giftOptions();
        const txt = opts.length && Math.random() < 0.5 ? giveGift(pick(opts)) : null;
        if (txt) chips.push(`${c.who} ti nechal dárek: ${txt}`);
        else { c.gift = c.guest.gift; chips.push(`${c.who} ti dal ${c.gift} Kč navíc!`); }
      }
      if (done && c.order) {
        const txt = giveGift(c.order.reward);
        if (!txt) c.gift = (c.gift || 0) + ORDER_CASH;
        chips.push(`📋 Zakázka splněna! ${txt || GIFT_LABEL.cash}`);
        S.shop.order = null; S.shop.ordersDone = (S.shop.ordersDone || 0) + 1; save();
      }
      if (done) fire('served');
      SFX.ok();
      if (!done) {   // mezikrok (součin, součet): jen krátce ✓ a hned dál
        msg.className = 'msg good'; msg.textContent = '✓';
        next(600);
        return;
      }
      msg.className = 'msg'; msg.textContent = '';
      if (c.tip || c.gift) SFX.reward();
      // pochvala po obsloužení zůstane, dokud ji Hugo sám nezavře
      P.busy = true;
      showWin(pick(['Výborně!', 'Paráda!', 'Super prodavač!', 'Skvělá práce!']), `${c.who} ${c.order ? 'Děkuju za zakázku!' : 'Děkuju!'}`, chips);
    } else if (P.attempt === 1) {
      P.attempt = 2; P.value = '';
      msg.className = 'msg bad';
      msg.textContent = coinMode()
        ? `Vracíš ${got} Kč, to je ${got > right ? 'moc' : 'málo'}. Zkus to ještě jednou.`
        : 'To nesedí, zkus to ještě jednou.';
      SFX.wrong();
      renderShop();
    } else {
      P.tipLeft = 0;
      if (P.tip) renderTip();
      msg.className = 'msg bad';
      const x = c.items[Math.max(0, mulIdx())];
      msg.innerHTML = mulIdx() >= 0
        ? (x.qty <= 5
          ? `${x.qty} × ${x.unit} = ${Array(x.qty).fill(x.unit).join(' + ')} = <b>${x.price} Kč</b>.`
          : `${x.qty} × ${x.unit}: 5 × ${x.unit} = ${5 * x.unit} a ${x.qty - 5} × ${x.unit} = ${(x.qty - 5) * x.unit}, dohromady <b>${x.price} Kč</b>.`)
        : curStep() === 'sum'
        ? `Dohromady to stojí ${c.items.map(x => x.price).join(' + ')} = <b>${c.total} Kč</b>.`
        : changeHow(c.total, c.paid) + (P.coins ? ` Třeba takhle: ${fewestCoins(right, coinSet()).join(' + ')}.` : '');
      SFX.fail();
      next(4000);
    }
  }

  // velká pochvala přes obrazovku (nic neposouvá), zmizí s dalším krokem
  function showWin(title, thanks, chips) {
    let el = $('#shopWin');
    if (!el) { el = document.createElement('div'); el.id = 'shopWin'; el.className = 'shop-win'; $('#shop').appendChild(el); }
    el.innerHTML = `${thanks ? `<div class="thanks">${thanks}</div>` : ''}<b>${title}</b>${chips.map(x => `<span class="chip">${x}</span>`).join('')}
      <button class="btn btn-primary" type="button" data-win-close>${P.idx + 1 < P.customers.length ? 'Další zákazník ➜' : 'Hotovo ✓'}</button>`;
    el.hidden = false;
    el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
  }
  const hideWin = () => { const el = $('#shopWin'); if (el) el.hidden = true; };
  const winOpen = () => { const el = $('#shopWin'); return el && !el.hidden && !$('#shop').hidden; };
  function closeWin() { if (!winOpen()) return; hideWin(); next(0); }

  function next(delay, left = false) {
    P.busy = true;
    setTimeout(() => {
      hideWin();
      if (!P || $('#shop').hidden) return;
      P.busy = false; P.value = ''; P.given = []; P.attempt = 1;
      $('#shopMsg').textContent = ''; $('#shopMsg').className = 'msg';
      if (!left && P.step + 1 < curC().steps.length) { P.step++; renderShop(); return; }
      if (curC().served) { const c = curC(); P.cash += c.total + (c.tip || 0) + (c.gift || 0); P.tips += (c.tip || 0) + (c.gift || 0); }
      P.idx++; P.step = 0;
      if (P.idx < P.customers.length) { arrive(); return; }
      endShop();
    }, delay);
  }

  function endShop() {
    stopPatience();
    notePlay(P.key);
    if (owns('van')) P.cash += 10;
    if (S.settings.shopUpgrades) { S.shop.cash += P.cash; save(); }
    if (typeof syncSend === 'function' && kid()) syncSend(null);   // dárky (čas, dílky) ať vidí i rodiče
    setTimeout(() => { fire('end'); if (!P.gone) setTimeout(() => fire('perfect'), 1500); }, 600);
    $('#shopKeypad').hidden = false;
    $('#shopKeypad').classList.add('disabled');
    $('#shopCoins').hidden = true;
    $('#shopPatience').hidden = true;
    $('#shopQ').innerHTML = '';
    $('#shopItems').innerHTML = '';
    $('#shopCustomer').innerHTML = `<span class="who">🏪</span><span class="cash">Prodal jsi za <b>${P.cash} Kč</b>!${P.tips ? `<br>Z toho dýška a dárků: ${P.tips} Kč 🪙` : ''}${owns('van') ? '<br>🚚 Rozvoz: +10 Kč' : ''}${P.gone ? `<br>Odešlo bez nákupu: ${P.gone}` : ''}</span>`;
    const extra = S.settings.shopUpgrades
      ? `<p>💰 Tržba jde do pokladny obchodu, teď v ní je <b>${S.shop.cash} Kč</b>.</p><p><button class="btn" type="button" data-go="store">🏬 Vybavit obchod</button></p>` : '';
    // v obchodě se nepočítají hvězdičky ani rekord (ceny jsou náhodné), jen tržba
    $('#shopEnd').innerHTML = `${extra}<div class="row-btns"><button class="btn btn-primary" data-again="${P.key}">Hrát znovu 🔁</button><button class="btn" data-go="games">Jiná hra</button></div>`;
    $('#shopEnd').hidden = false;
    SFX.reward();
    if (!P.gone) confetti(80);
  }

  /* ---------------- Autokvarteto ----------------
     Hugo hraje s auty ze své garáže proti tabletu (ten má náhodná auta ze všech). Vybere vlastnost
     (km/h nebo koně), vyšší číslo vyhrává kolo. Pak spočítá, o kolik je auto rychlejší / silnější
     (odčítání, 2 pokusy, pak postup doplňováním). Rekord = počet správně spočítaných rozdílů. */
  const QT_ROUNDS = 8, QT_MIN_CARS = 3;
  const QT_STAT = { kmh: { icon: '🏁', unit: 'km/h', more: 'rychlejší' }, hp: { icon: '🐎', unit: 'koní', more: 'silnější' } };
  let Q = null;
  const ownedCars = () => CARS.filter(c => S.cars[c.id]);

  function startQuartet() {
    const mine = ownedCars();
    if (mine.length < QT_MIN_CARS) return;
    Q = { round: 0, me: 0, tab: 0, stars: 0, phase: 'pick', value: '', attempt: 1, deck: [] };
    for (let i = 0; i < QT_ROUNDS; i++) Q.deck.push(pick(mine));
    show('quartet');
    $('#qtEnd').hidden = true;
    qtDeal();
  }
  function qtDeal() {
    Q.my = Q.deck[Q.round];
    Q.op = pick(CARS.filter(c => c.id !== Q.my.id));
    Q.phase = 'pick'; Q.stat = null; Q.value = ''; Q.attempt = 1;
    $('#qtMsg').className = 'msg'; $('#qtMsg').textContent = 'Vyber, čím chceš vyhrát: rychlostí, nebo silou?';
    qtRender();
  }
  const qtCard = (c, mine) => {
    const t = TIER[c.tier];
    const stat = k => {
      const s = QT_STAT[k];
      const cls = Q.stat === k ? ' chosen' : '';
      return mine && Q.phase === 'pick'
        ? `<button class="btn qt-stat" type="button" data-qt-stat="${k}">${s.icon} ${c[k]} ${s.unit}</button>`
        : `<span class="qt-val${cls}">${s.icon} ${c[k]} ${s.unit}</span>`;
    };
    return `<div class="car-card ${c.tier} qt-card"><div class="car-photo" style="background-image:url('${c.img}')"></div>
      <div class="car-info"><b>${esc(c.name)}</b><span class="tier-badge">${t.icon} ${t.label}</span>
      <div class="qt-stats">${stat('kmh')}${stat('hp')}</div></div></div>`;
  };
  function qtRender() {
    $('#qtScore').textContent = `🧒 ${Q.me} : ${Q.tab} 📱 · ⭐ ${Q.stars}`;
    $('#qtPath').innerHTML = Q.deck.map((_, i) => `<span class="step${i < Q.round ? ' s2' : i === Q.round ? ' cur' : ''}">${i + 1}</span>`).join('');
    const back = '<div class="car-card qt-card qt-back"><div class="car-photo">📱❓</div><div class="car-info"><b>Auto tabletu</b></div></div>';
    $('#qtCards').innerHTML = `<div><p class="qt-who">🧒 Tvoje auto</p>${qtCard(Q.my, true)}</div>` +
      `<div><p class="qt-who">📱 Tablet</p>${Q.phase === 'pick' ? back : qtCard(Q.op, false)}</div>`;
    const ask = $('#qtAsk');
    if (Q.phase === 'diff') {
      const s = QT_STAT[Q.stat], a = Q.my[Q.stat], b = Q.op[Q.stat];
      const [hi, lo] = a > b ? [a, b] : [b, a];
      ask.innerHTML = `<p class="shop-ask">O kolik ${s.unit === 'km/h' ? 'km/h' : 'koní'} je ${a > b ? 'tvoje auto' : 'auto tabletu'} ${s.more}?</p>` +
        `<span class="n">${hi}</span><span class="op">−</span><span class="n">${lo}</span><span class="op">=</span><span class="box active">${esc(Q.value)}</span>`;
    } else ask.innerHTML = '';
    $('#qtKeypad').hidden = Q.phase !== 'diff';
    $('#qtNext').hidden = Q.phase !== 'done';
  }
  function qtPick(k) {
    if (!Q || Q.phase !== 'pick') return;
    Q.stat = k;
    const a = Q.my[k], b = Q.op[k], s = QT_STAT[k];
    const msg = $('#qtMsg');
    if (a === b) {
      Q.phase = 'done'; msg.className = 'msg'; msg.textContent = `Stejně: ${a} ${s.unit}. Remíza, nikdo nebere bod.`;
    } else {
      if (a > b) { Q.me++; msg.className = 'msg good'; msg.textContent = `🎉 Vyhrál jsi! Tvoje auto je ${s.more}.`; SFX.ok(); }
      else { Q.tab++; msg.className = 'msg bad'; msg.textContent = `📱 Tablet vyhrál, jeho auto je ${s.more}.`; SFX.wrong(); }
      Q.phase = 'diff';
    }
    qtRender();
  }
  /** Rozdíl doplňováním: 525 → 530 → 600 → 610, to je 5 + 70 + 10 = 85. */
  function diffHow(hi, lo) {
    const stops = [lo];
    let at = lo;
    if (at % 10 && at + (10 - at % 10) <= hi) { at += 10 - at % 10; stops.push(at); }
    if (at % 100 && at + (100 - at % 100) <= hi) { at += 100 - at % 100; stops.push(at); }
    const hundreds = Math.floor((hi - at) / 100) * 100;
    if (hundreds && at + hundreds < hi) { at += hundreds; stops.push(at); }
    if (at < hi) stops.push(hi);
    const parts = stops.slice(1).map((x, i) => x - stops[i]);
    return `Doplň od ${lo} do ${hi}: ${stops.join(' → ')}, to je ${parts.length > 1 ? `${parts.join(' + ')} = ` : ''}<b>${hi - lo}</b>.`;
  }
  function qtKey(k) {
    if (!Q || Q.phase !== 'diff' || $('#quartet').hidden) return;
    if (/^\d$/.test(k)) { if (Q.value.length < 4) Q.value = Q.value === '0' ? k : Q.value + k; SFX.tap(); }
    else if (k === 'back') Q.value = Q.value.slice(0, -1);
    else if (k === 'ok' && Q.value) { qtCheck(); return; }
    qtRender();
  }
  function qtCheck() {
    const a = Q.my[Q.stat], b = Q.op[Q.stat], hi = Math.max(a, b), lo = Math.min(a, b);
    const msg = $('#qtMsg');
    if (parseInt(Q.value, 10) === hi - lo) {
      if (Q.attempt === 1) Q.stars++;
      msg.className = 'msg good'; msg.innerHTML = `✓ Správně, o <b>${hi - lo}</b>!${Q.attempt === 1 ? ' ⭐' : ''}`;
      SFX.ok(); Q.phase = 'done';
    } else if (Q.attempt === 1) {
      Q.attempt = 2; Q.value = '';
      msg.className = 'msg bad'; msg.textContent = 'To nesedí, zkus to ještě jednou. 💡 Doplňuj od menšího čísla k většímu.';
      SFX.wrong();
    } else {
      msg.className = 'msg bad'; msg.innerHTML = diffHow(hi, lo);
      SFX.fail(); Q.phase = 'done';
    }
    qtRender();
  }
  function qtNext() {
    if (!Q || Q.phase !== 'done') return;
    Q.round++;
    if (Q.round < QT_ROUNDS) { qtDeal(); return; }
    Q.phase = 'end';
    notePlay('quartet');
    const r = setBest('quartet', Q.stars);
    $('#qtCards').innerHTML = ''; $('#qtAsk').innerHTML = ''; $('#qtKeypad').hidden = true; $('#qtNext').hidden = true;
    $('#qtMsg').className = 'msg'; $('#qtMsg').textContent = '';
    const verdict = Q.me > Q.tab ? `🏆 Vyhrál jsi ${Q.me} : ${Q.tab}!` : Q.me < Q.tab ? `📱 Tablet vyhrál ${Q.tab} : ${Q.me}. Příště ho porazíš!` : `🤝 Remíza ${Q.me} : ${Q.tab}.`;
    $('#qtEnd').innerHTML = `<p class="qt-verdict">${verdict}</p>` + endHtml(Q.stars, plural(Q.stars, ['rozdíl', 'rozdíly', 'rozdílů']) + ' napoprvé', 'quartet', r, QT_ROUNDS);
    $('#qtEnd').hidden = false;
    SFX.reward();
    if (Q.me > Q.tab) confetti(80);
    qtRender();
  }

  /* ---------------- události ---------------- */
  document.addEventListener('click', e => {
    const play = e.target.closest('[data-play], [data-again]');
    if (play) {
      const key = play.dataset.play || play.dataset.again;
      if (key.startsWith('tiles')) startTiles(key); else if (key === 'quartet') startQuartet(); else startShop(key);
      return;
    }
    const t = e.target.closest('[data-tile]');
    if (t) { tapTile(+t.dataset.tile); return; }
    const k = e.target.closest('#shopKeypad [data-k]');
    if (k) { shopKey(k.dataset.k); return; }
    const qk = e.target.closest('#qtKeypad [data-k]');
    if (qk) { qtKey(qk.dataset.k); return; }
    const qs = e.target.closest('[data-qt-stat]');
    if (qs) { qtPick(qs.dataset.qtStat); return; }
    if (e.target.closest('#qtNext')) { qtNext(); return; }
    if (e.target.closest('[data-win-close]')) { closeWin(); return; }
    if (e.target.closest('[data-order-seen]')) {
      if (S.shop.order) { S.shop.order.seen = true; save(); }
      hideOrderModal(); return;
    }
    if (e.target.closest('[data-order-accept]') && P && curC() && curC().order) {
      curC().accepted = true; S.shop.order.seen = true; hideOrderModal();
      P.busy = false; P.lastTick = performance.now(); renderShop(); return;
    }
    if (e.target.closest('[data-order-decline]') && P && curC() && curC().order) {
      S.shop.order = null; save(); hideOrderModal();
      P.customers.splice(P.idx, 1); P.busy = false;
      if (P.idx < P.customers.length) arrive(); else endShop();
      return;
    }
    if (P && !P.busy && !$('#shop').hidden) {
      const give = e.target.closest('[data-give]');
      if (give) { if (P.given.length < 15) { P.given.push(+give.dataset.give); P.given.sort((a, b) => b - a); SFX.tap(); } renderShop(); return; }
      const un = e.target.closest('[data-ungive]');
      if (un) { P.given.splice(+un.dataset.ungive, 1); renderShop(); return; }
      if (e.target.closest('[data-coins-clear]')) { P.given = []; renderShop(); return; }
      if (e.target.closest('[data-coins-ok]')) { shopKey('ok'); return; }
    }
    const b = e.target.closest('[data-buy]');
    if (b) buy(b.dataset.buy);
    const d = e.target.closest('[data-demo]');
    if (d) demo(d.dataset.demo);
  });
  document.addEventListener('keydown', e => {
    if (!$('#quartet').hidden && !e.target.matches('input, textarea, select')) {
      if (/^\d$/.test(e.key)) qtKey(e.key);
      else if (e.key === 'Backspace') qtKey('back');
      else if (e.key === 'Enter') { e.preventDefault(); if (Q && Q.phase === 'done') qtNext(); else qtKey('ok'); }
      return;
    }
    if ($('#shop').hidden || e.target.matches('input, textarea, select')) return;
    if (winOpen()) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); closeWin(); } return; }
    if ($('#orderModal') && !$('#orderModal').hidden) return;
    if (/^\d$/.test(e.key)) shopKey(e.key);
    else if (e.key === 'Backspace') shopKey('back');
    else if (e.key === 'Enter') { e.preventDefault(); shopKey('ok'); }
  });
  // menu her a obchod s vybavením se překreslí pokaždé, když se otevřou
  new MutationObserver(() => { if (!$('#games').hidden) renderGamesMenu(); }).observe($('#games'), { attributes: true, attributeFilter: ['hidden'] });
  new MutationObserver(() => { if (!$('#store').hidden) renderStore(); }).observe($('#store'), { attributes: true, attributeFilter: ['hidden'] });
})();
