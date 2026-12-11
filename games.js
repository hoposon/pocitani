/* =========================================================
   HRY S ČÍSLY (bez odměn, jen pro radost a rekordy)
   Desítky / Stovky: najdi dvojice, které dají 10 (nebo 100), za minutu co nejvíc.
   Hodiny: 10 úloh, střídavě ciferník → vybrat čas ze čtyř a čas → vybrat ciferník ze čtyř (česky slovy, nebo digitálně 0:00–23:55).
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
    const nextU = UPGRADES.filter(u => !S.shop.owned.includes(u.id)).sort((x, y) => x.price - y.price)[0];
    $('#storeList').innerHTML = (nextU && S.shop.cash < nextU.price
      ? `<p class="store-next">Do další věci (${nextU.icon} ${esc(nextU.name)}) ti chybí <b>${nextU.price - S.shop.cash} Kč</b>.</p>` : '')
      + KINDS.map(([kind, title]) => {
        const list = UPGRADES.filter(u => u.kind === kind).sort((x, y) => x.price - y.price);
        const have = list.filter(u => S.shop.owned.includes(u.id)).length;
        return `<h3 class="store-h">${title} <small>${have} z ${list.length}</small></h3>` + list.map(u => {
          const own = S.shop.owned.includes(u.id), can = S.shop.cash >= u.price;
          const what = u.items ? `${u.items.map(i => i[0]).join(' ')}` : esc(u.note || '');
          return `<div class="store-item ${own ? 'have' : ''}"><span class="ico">${u.icon}</span>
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
    const steps = (items[0].qty > 1 ? ['mul'] : []).concat(items.length > 1 ? ['sum'] : [], ['change']);
    const guests = UPGRADES.filter(u => u.kind === 'guest' && owns(u.id));
    const guest = guests.length && Math.random() < 0.2 ? pick(guests) : null;
    return { who: guest ? guest.who : pick(PEOPLE), guest, items, total, paid, steps, served: true };
  }

  function startShop(key) {
    stopPatience();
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
    show('shop');
    $('#shop').classList.toggle('royal', owns('castle'));
    $('#shopEnd').hidden = true;
    fire('start');
    arrive();
  }

  const curC = () => P.customers[P.idx];
  const curStep = () => curC().steps[P.step];
  const answer = () => ({ mul: curC().items[0].price, sum: curC().total }[curStep()] ?? curC().paid - curC().total);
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
    const mulOpen = curStep() === 'mul';
    $('#shopItems').innerHTML = c.items.map((x, i) => x.qty > 1
      ? `<div class="item multi"><span class="many">${`<i>${x.e}</i>`.repeat(x.qty)}</span><small>${x.qty} × ${esc(x.name)}</small><b>${x.qty} × ${x.unit} Kč${i === 0 && !mulOpen ? ` = ${x.price} Kč` : ''}</b></div>`
      : `<div class="item"><span>${x.e}</span><small>${esc(x.name)}</small><b>${x.price} Kč</b></div>`).join('');
    const box = `<span class="box active">${esc(P.value)}</span>`;
    const n = v => `<span class="n">${v}</span>`, op = v => `<span class="op">${v}</span>`;
    if (mulOpen) {
      const x = c.items[0];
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
        c.gift = c.guest.gift;
        chips.push(`${c.who} ti dal ${c.gift} Kč navíc!`);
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
      showWin(pick(['Výborně!', 'Paráda!', 'Super prodavač!', 'Skvělá práce!']), `${c.who} Děkuju!`, chips);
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
      const x = c.items[0];
      msg.innerHTML = curStep() === 'mul'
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
    if (owns('van')) P.cash += 10;
    if (S.settings.shopUpgrades) { S.shop.cash += P.cash; save(); }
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

  /* ---------------- Hodiny ---------------- */
  // clock1: celé a půl, clock2: + čtvrt a tři čtvrtě (česky slovy), clock3: po 5 minutách, digitálně 0:00–23:55.
  // Úlohy se střídají: lichá = ciferník a 4 časy, sudá = čas a 4 ciferníky.
  const CLOCK_N = 10;
  const NOM = ['dvanáct', 'jedna', 'dvě', 'tři', 'čtyři', 'pět', 'šest', 'sedm', 'osm', 'devět', 'deset', 'jedenáct', 'dvanáct'];
  const ACC = ['dvanáct', 'jednu', 'dvě', 'tři', 'čtyři', 'pět', 'šest', 'sedm', 'osm', 'devět', 'deset', 'jedenáct', 'dvanáct'];
  const ORD = ['dvanácté', 'první', 'druhé', 'třetí', 'čtvrté', 'páté', 'šesté', 'sedmé', 'osmé', 'deváté', 'desáté', 'jedenácté', 'dvanácté'];
  let C = null;
  const h12 = h => ((h - 1 + 120) % 12) + 1;   // 0–23 → 1–12 (jak to ukazuje ciferník)
  /** Čas česky slovy (m 0/15/30/45). */
  function clockWords(h, m) {
    h = h12(h);
    const nx = h12(h + 1);
    if (m === 0) return h === 1 ? 'jedna hodina' : `${NOM[h]} ${h <= 4 ? 'hodiny' : 'hodin'}`;
    if (m === 15) return `čtvrt na ${ACC[nx]}`;
    if (m === 30) return `půl ${ORD[nx]}`;
    return `tři čtvrtě na ${ACC[nx]}`;
  }
  const digital = (h, m) => `${h}:${String(m).padStart(2, '0')}`;
  const clockLabel = (lvl, h, m) => (lvl === 3 ? digital(h, m) : clockWords(h, m));
  const sameFace = (a, b) => h12(a[0]) === h12(b[0]) && a[1] === b[1];
  function dayPart(h) {
    if (h < 5) return '🌙 Je noc';
    if (h < 9) return '🌅 Je ráno';
    if (h < 12) return '☀️ Je dopoledne';
    if (h < 13) return '☀️ Je poledne';
    if (h < 18) return '☀️ Je odpoledne';
    if (h < 22) return '🌆 Je večer';
    return '🌙 Je noc';
  }

  function clockSvg(h, m, small = false) {
    const ha = ((h % 12) + m / 60) * 30, ma = m * 6;
    let marks = '';
    for (let i = 0; i < 60; i += small ? 5 : 1) {
      const big = i % 5 === 0, a = i * 6 * Math.PI / 180, r1 = big ? 80 : 85;
      marks += `<line x1="${100 + r1 * Math.sin(a)}" y1="${100 - r1 * Math.cos(a)}" x2="${100 + 90 * Math.sin(a)}" y2="${100 - 90 * Math.cos(a)}" class="${big ? 'tk big' : 'tk'}"/>`;
    }
    let nums = '';
    for (let i = 1; i <= 12; i++) {
      const a = i * 30 * Math.PI / 180;
      nums += `<text x="${100 + 67 * Math.sin(a)}" y="${100 - 67 * Math.cos(a)}">${i}</text>`;
    }
    return `<svg class="clk" viewBox="0 0 200 200" role="img" aria-label="hodiny"><circle cx="100" cy="100" r="95" class="rim"/>${marks}${nums}
      <line x1="100" y1="100" x2="100" y2="52" class="hand-h" transform="rotate(${ha} 100 100)"/>
      <line x1="100" y1="100" x2="100" y2="24" class="hand-m" transform="rotate(${ma} 100 100)"/>
      <circle cx="100" cy="100" r="6" class="pin"/></svg>`;
  }

  function makeClock(lvl, rev) {
    const h = lvl === 3 ? rnd(0, 23) : rnd(1, 12);
    const ms = lvl === 1 ? [0, 30] : lvl === 2 ? [0, 15, 30, 45] : [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55];
    const m = pick(ms);
    const other = () => pick(ms.filter(x => x !== m));
    // typické záměny: o hodinu vedle (půl třetí × půl čtvrté), jiné minuty, prohozené ručičky,
    // a u 24 hodin ráno × odpoledne (4:30 × 16:30) – jen když se ukazuje ciferník a ptáme se na čas
    const cand = [[h + 1, m], [h - 1, m], [h, other()], [h + 1, other()], [h - 1, other()]];
    if (lvl === 3 && m / 5 !== h % 12) cand.push([m / 5, (h % 12) * 5 + (h >= 12 ? 0 : 0)]);
    if (lvl === 3 && !rev) cand.unshift([(h + 12) % 24, m]);
    const norm = ([ch, cm]) => [lvl === 3 ? (ch + 24) % 24 : h12(ch), cm];
    const right = [h, m];
    const opts = [right];
    const clash = c => opts.some(o => (rev ? sameFace(o, c) : clockLabel(lvl, ...o) === clockLabel(lvl, ...c)));
    const first = lvl === 3 && !rev ? cand.shift() : null;
    if (first && !clash(norm(first))) opts.push(norm(first));
    for (const c of shuffle(cand).map(norm)) { if (opts.length === 4) break; if (!clash(c)) opts.push(c); }
    while (opts.length < 4) { const c = norm([rnd(0, 23), pick(ms)]); if (!clash(c)) opts.push(c); }
    return { h, m, rev, right: digital(h, m), opts: shuffle(opts) };
  }

  /** Vysvětlení, proč je to tenhle čas. */
  function clockWhy(lvl, h, m) {
    const fh = h12(h), nx = h12(fh + 1);
    const minute = m === 0 ? 'velká ručička ukazuje nahoru na 12' : m === 30 ? 'velká ručička ukazuje dolů na 6'
      : m === 15 ? 'velká ručička ukazuje na 3' : m === 45 ? 'velká ručička ukazuje na 9' : `velká ručička je na ${m / 5}, to je ${m} minut`;
    const hour = m === 0 ? `malá ručička na ${fh}` : `malá ručička je mezi ${fh} a ${nx}`;
    let tail;
    if (lvl === 3) {
      tail = h >= 13 ? `Po poledni se k hodinám přičítá 12: ${fh} + 12 = ${h}, takže je ${digital(h, m)}.`
        : h === 0 ? `O půlnoci se počítá od nuly, takže je ${digital(h, m)}.` : `Je ${digital(h, m)}.`;
    } else {
      tail = `Je ${clockWords(h, m)}${m === 0 ? '' : `, to je ${digital(fh, m)}`}.`;
    }
    return `${minute[0].toUpperCase()}${minute.slice(1)}, ${hour}. ${tail}`;
  }

  function startClock(key) {
    const lvl = +key.slice(-1);
    C = { key, lvl, items: [], idx: 0, score: 0, busy: false };
    for (let i = 0; i < CLOCK_N; i++) C.items.push(makeClock(lvl, i % 2 === 1));
    show('clock');
    $('#clockEnd').hidden = true;
    renderClock();
  }
  function renderClock() {
    const it = C.items[C.idx], lvl = C.lvl;
    $('#clockPath').innerHTML = C.items.map((x, i) => `<span class="step${i < C.idx ? (x.ok ? ' s2' : ' s0') : i === C.idx ? ' cur' : ''}">${i < C.idx ? (x.ok ? '✓' : '✗') : i + 1}</span>`).join('');
    $('#clockScore').textContent = `⭐ ${C.score}`;
    $('#clockAsk').hidden = false;
    if (it.rev) {
      $('#clockAsk').innerHTML = `Které hodiny ukazují <b class="clock-target">${esc(clockLabel(lvl, it.h, it.m))}</b>?`;
      $('#clockFace').innerHTML = '';
      $('#clockFace').hidden = true;
      $('#clockOpts').className = 'clock-opts faces';
      $('#clockOpts').innerHTML = it.opts.map(([h, m]) => `<button class="clock-opt face" type="button" data-clock="${digital(h, m)}">${clockSvg(h, m, true)}</button>`).join('');
    } else {
      $('#clockAsk').innerHTML = lvl === 3 ? `${dayPart(it.h)}. Kolik je hodin?` : 'Kolik je hodin?';
      $('#clockFace').hidden = false;
      $('#clockFace').innerHTML = clockSvg(it.h, it.m);
      $('#clockOpts').className = 'clock-opts';
      $('#clockOpts').innerHTML = it.opts.map(([h, m]) => `<button class="btn clock-opt" type="button" data-clock="${digital(h, m)}">${esc(clockLabel(lvl, h, m))}</button>`).join('');
    }
    $('#clockMsg').innerHTML = ''; $('#clockMsg').className = 'msg';
  }
  function answerClock(o) {
    if (!C || C.busy) return;
    const it = C.items[C.idx];
    C.busy = true;
    it.ok = o === it.right;
    $$('#clockOpts .clock-opt').forEach(b => {
      b.disabled = true;
      if (b.dataset.clock === it.right) b.classList.add('right');
      else if (b.dataset.clock === o) b.classList.add('wrong');
    });
    if (it.ok) {
      C.score++;
      $('#clockScore').textContent = `⭐ ${C.score}`;
      $('#clockMsg').className = 'msg good';
      $('#clockMsg').textContent = `${pick(['Správně!', 'Výborně!', 'Ano!'])} ${clockLabel(C.lvl, it.h, it.m)} ✓`;
      SFX.ok();
      setTimeout(nextClock, 1100);
    } else {
      $('#clockMsg').className = 'msg bad';
      $('#clockMsg').innerHTML = `${it.rev ? 'Správné jsou zelené hodiny. ' : ''}${clockWhy(C.lvl, it.h, it.m)}<br><button class="btn btn-primary" type="button" data-clock-next>Další ➜</button>`;
      SFX.wrong();
    }
  }
  function nextClock() {
    if (!C || $('#clock').hidden) return;
    C.busy = false;
    C.idx++;
    if (C.idx < C.items.length) { renderClock(); return; }
    const r = setBest(C.key, C.score);
    $('#clockFace').innerHTML = ''; $('#clockOpts').innerHTML = ''; $('#clockMsg').innerHTML = ''; $('#clockAsk').hidden = true;
    $('#clockPath').innerHTML = C.items.map(x => `<span class="step ${x.ok ? 's2' : 's0'}">${x.ok ? '✓' : '✗'}</span>`).join('');
    $('#clockEnd').innerHTML = endHtml(C.score, '⭐', C.key, r, CLOCK_N);
    $('#clockEnd').hidden = false;
    SFX.reward();
    if (C.score === CLOCK_N) confetti(80);
  }

  /* ---------------- události ---------------- */
  document.addEventListener('click', e => {
    const play = e.target.closest('[data-play], [data-again]');
    if (play) {
      const key = play.dataset.play || play.dataset.again;
      if (key.startsWith('tiles')) startTiles(key); else if (key.startsWith('clock')) startClock(key); else startShop(key);
      return;
    }
    const co = e.target.closest('[data-clock]');
    if (co) { answerClock(co.dataset.clock); return; }
    if (e.target.closest('[data-clock-next]')) { nextClock(); return; }
    const t = e.target.closest('[data-tile]');
    if (t) { tapTile(+t.dataset.tile); return; }
    const k = e.target.closest('#shopKeypad [data-k]');
    if (k) { shopKey(k.dataset.k); return; }
    if (e.target.closest('[data-win-close]')) { closeWin(); return; }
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
    if ($('#shop').hidden || e.target.matches('input, textarea, select')) return;
    if (winOpen()) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); closeWin(); } return; }
    if (/^\d$/.test(e.key)) shopKey(e.key);
    else if (e.key === 'Backspace') shopKey('back');
    else if (e.key === 'Enter') { e.preventDefault(); shopKey('ok'); }
  });
  // menu her a obchod s vybavením se překreslí pokaždé, když se otevřou
  new MutationObserver(() => { if (!$('#games').hidden) renderGamesMenu(); }).observe($('#games'), { attributes: true, attributeFilter: ['hidden'] });
  new MutationObserver(() => { if (!$('#store').hidden) renderStore(); }).observe($('#store'), { attributes: true, attributeFilter: ['hidden'] });
})();
