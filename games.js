/* =========================================================
   HRY S ČÍSLY (bez odměn, jen pro radost a rekordy)
   Desítky / Stovky: najdi dvojice, které dají 10 (nebo 100), za minutu co nejvíc.
   Obchod: spočítej nákup a vrať zákazníkovi (mincemi), vydělané peníze jdou do pokladny obchodu
   a za ně se kupuje zboží a vybavení. Volitelně fronta s trpělivostí zákazníků.
   Tržnice (shopmul) je Velký obchod, kde každý zákazník chce víc kusů jedné věci (malá násobilka).
  Co je zapnuté, určuje nastavení dítěte (shopCoins, shopUpgrades, shopQueue, shopTip).
  Dýško: při vracení běží časovač; kdo vrátí včas a nepotřeboval ukázat řešení, dostane dýško do kasy.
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
  const UPGRADES = [
    { id: 'sweets', icon: '🍭', name: 'Sladkosti', price: 30, items: [['🍭', 'lízátko'], ['🍫', 'čokoláda'], ['🍬', 'bonbon'], ['🍩', 'kobliha']] },
    { id: 'flowers', icon: '🌷', name: 'Květiny ve výloze', price: 40 },
    { id: 'bell', icon: '🔔', name: 'Zvonek u dveří', price: 50, note: 'cinkne, když přijde zákazník' },
    { id: 'bakery', icon: '🥐', name: 'Pekárna', price: 60, items: [['🥐', 'croissant'], ['🥨', 'preclík'], ['🍪', 'sušenka'], ['🧁', 'dortík']] },
    { id: 'balloons', icon: '🎈', name: 'Balónky u vchodu', price: 70 },
    { id: 'veg', icon: '🥦', name: 'Zelenina', price: 80, items: [['🥦', 'brokolice'], ['🍅', 'rajče'], ['🥒', 'okurka'], ['🌽', 'kukuřice'], ['🧅', 'cibule']] },
    { id: 'ice', icon: '🍦', name: 'Zmrzlinový stánek', price: 100, items: [['🍦', 'zmrzlina'], ['🍧', 'ledová tříšť'], ['🍨', 'pohár']] },
    { id: 'cat', icon: '🐈', name: 'Kočka na pultu', price: 120 },
    { id: 'school', icon: '✏️', name: 'Papírnictví', price: 150, items: [['✏️', 'tužka'], ['📓', 'sešit'], ['🖍️', 'pastelka'], ['📏', 'pravítko']] },
    { id: 'radio', icon: '📻', name: 'Rádio', price: 160 },
    { id: 'dairy', icon: '🧀', name: 'Mlékárna', price: 180, items: [['🧀', 'sýr'], ['🧈', 'máslo'], ['🥣', 'jogurt']] },
    { id: 'lights', icon: '✨', name: 'Světýlka', price: 200 },
    { id: 'toys', icon: '🧸', name: 'Hračkářství', price: 250, items: [['🧸', 'medvídek'], ['🪀', 'jojo'], ['🚗', 'autíčko'], ['🎲', 'kostka'], ['🧩', 'puzzle']] },
    { id: 'sign', icon: '🪧', name: 'Cedule se jménem obchodu', price: 300 },
    { id: 'fruit', icon: '🍓', name: 'Exotické ovoce', price: 350, items: [['🍓', 'jahoda'], ['🍍', 'ananas'], ['🥝', 'kiwi'], ['🥭', 'mango'], ['🍉', 'meloun']] },
    { id: 'sport', icon: '⚽', name: 'Sport', price: 400, items: [['⚽', 'míč'], ['🛹', 'skateboard'], ['🏓', 'pingpong'], ['🪁', 'drak']] },
    { id: 'dog', icon: '🐕', name: 'Pes hlídač', price: 450 },
    { id: 'pets', icon: '🐠', name: 'Zverimex', price: 500, items: [['🐠', 'rybička'], ['🦴', 'kost pro psa'], ['🐢', 'želvička'], ['🪺', 'ptačí budka']] },
    { id: 'robot', icon: '🤖', name: 'Robot pomocník', price: 600, note: 'pochválí tě, když vrátíš nejmíň mincí' },
    { id: 'aquarium', icon: '🐡', name: 'Akvárium', price: 700 },
    { id: 'carousel', icon: '🎠', name: 'Kolotoč před obchodem', price: 800 },
    { id: 'garden', icon: '🌻', name: 'Zahradnictví', price: 900, items: [['🌻', 'slunečnice'], ['🌹', 'růže'], ['🌵', 'kaktus'], ['🪴', 'kytka v květináči']] },
    { id: 'van', icon: '🚚', name: 'Dodávka na rozvoz', price: 1000 },
    { id: 'rocket', icon: '🚀', name: 'Raketa na střeše', price: 1200 },
    { id: 'mall', icon: '🏬', name: 'Obchodní dům', price: 1500, note: 'z obchodu je obchodní dům' },
  ];
  const owns = id => S.settings.shopUpgrades && S.shop.owned.includes(id);
  function shopItems() {
    const packs = UPGRADES.filter(u => u.items && (!S.settings.shopUpgrades || S.shop.owned.includes(u.id)));
    return BASE_ITEMS.concat(...packs.map(u => u.items));
  }
  const decorHtml = () => UPGRADES.filter(u => !u.items && !['sign', 'mall'].includes(u.id) && owns(u.id)).map(u => u.icon).join(' ');

  function renderStore(msg = '') {
    $('#storeCashBig').textContent = `${S.shop.cash} Kč`;
    $('#storeMsg').innerHTML = msg;
    $('#storeList').innerHTML = UPGRADES.map(u => {
      const have = S.shop.owned.includes(u.id), can = S.shop.cash >= u.price;
      const what = u.items ? `Nové zboží: ${u.items.map(i => i[0]).join(' ')}` : (u.note || 'Vybavení obchodu');
      return `<div class="store-item ${have ? 'have' : ''}"><span class="ico">${u.icon}</span>
        <div><b>${esc(u.name)}</b><small>${what}</small></div>
        ${have ? '<em>✓ Máš</em>' : `<button class="btn small ${can ? 'btn-primary' : ''}" type="button" data-buy="${u.id}" ${can ? '' : 'disabled'}>${u.price} Kč</button>`}</div>`;
    }).join('');
  }
  function buy(id) {
    const u = UPGRADES.find(x => x.id === id);
    if (!u || S.shop.owned.includes(id) || S.shop.cash < u.price) return;
    if (!confirm(`Koupit ${u.name} za ${u.price} Kč? V pokladně ti zbude ${S.shop.cash - u.price} Kč.`)) return;
    S.shop.cash -= u.price;
    S.shop.owned.push(id);
    save();
    SFX.reward(); confetti(40);
    renderStore(`Koupeno: ${esc(u.name)} 🎉`);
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
    return { who: pick(PEOPLE), items, total, paid, steps, served: true };
  }

  function startShop(key) {
    stopPatience();
    hideWin();
    const market = key === 'shopmul', big = key === 'shop100' || market, set = S.settings;
    P = {
      key, big, market, customers: [], idx: 0, step: 0, stars: 0, max: 0, value: '', given: [], attempt: 1, cash: 0, busy: false,
      coins: set.shopCoins, queue: set.shopQueue, gone: 0, timer: null, patLeft: 0, patMax: 1, lastTick: 0,
      tip: set.shopTip, tipLeft: 0, tipMax: 1, tips: 0,
    };
    for (let i = 0; i < CUSTOMERS; i++) {
      const c = makeCustomer(big, market);
      P.customers.push(c);
      P.max += 2 * c.steps.length + (P.coins ? 1 : 0); // + hvězdička za nejmíň mincí
    }
    show('shop');
    $('#shopEnd').hidden = true;
    arrive();
  }

  const curC = () => P.customers[P.idx];
  const curStep = () => curC().steps[P.step];
  const answer = () => ({ mul: curC().items[0].price, sum: curC().total }[curStep()] ?? curC().paid - curC().total);
  const coinMode = () => P.coins && curStep() === 'change';
  const coinSet = () => (P.big ? COINS.big : COINS.small);
  const given = () => P.given.reduce((a, b) => a + b, 0);

  function arrive() {
    if (owns('bell')) SFX.tap();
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
    $('#shopScore').textContent = `⭐ ${P.stars}`;
    const sign = owns('sign') || owns('mall') ? `<div class="shop-sign">${owns('mall') ? '🏬 Obchodní dům' : '🪧 Obchod'} • ${esc(S.settings.name || 'Hugo')}</div>` : '';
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
      const stars = P.attempt === 1 ? 2 : 1;
      let bonus = 0;
      const chips = [];
      if (coinMode() && P.given.length === fewestCoins(right, coinSet()).length) {
        bonus = 1;
        chips.push(owns('robot') ? '🤖 Nejmíň mincí, jak to jde!' : '👌 Nejmíň mincí!');
      }
      P.stars += stars + bonus;
      const done = P.step + 1 === c.steps.length;
      if (P.tip && P.tipLeft > 0 && done) {
        c.tip = tipKc();
        chips.push(`🪙 Dýško ${c.tip} Kč do kasy!`);
      }
      msg.className = 'msg'; msg.textContent = '';
      showWin(done ? pick(['Výborně!', 'Paráda!', 'Super prodavač!', 'Skvělá práce!']) : pick(['Správně!', 'Ano!', 'Přesně tak!']),
        '⭐'.repeat(stars), done ? `${c.who} Děkuju!` : '', chips);
      if (c.tip) SFX.reward(); else SFX.ok();
      next(1600 + (done ? 500 : 0) + chips.length * 700);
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
  function showWin(title, stars, thanks, chips) {
    let el = $('#shopWin');
    if (!el) { el = document.createElement('div'); el.id = 'shopWin'; el.className = 'shop-win'; $('#shop').appendChild(el); }
    el.innerHTML = `${thanks ? `<div class="thanks">${thanks}</div>` : ''}<b>${title}</b><div class="stars">${stars}</div>${chips.map(x => `<span class="chip">${x}</span>`).join('')}`;
    el.hidden = false;
    el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
  }
  const hideWin = () => { const el = $('#shopWin'); if (el) el.hidden = true; };

  function next(delay, left = false) {
    P.busy = true;
    setTimeout(() => {
      hideWin();
      if (!P || $('#shop').hidden) return;
      P.busy = false; P.value = ''; P.given = []; P.attempt = 1;
      $('#shopMsg').textContent = ''; $('#shopMsg').className = 'msg';
      if (!left && P.step + 1 < curC().steps.length) { P.step++; renderShop(); return; }
      if (curC().served) { P.cash += curC().total + (curC().tip || 0); P.tips += curC().tip || 0; }
      P.idx++; P.step = 0;
      if (P.idx < P.customers.length) { arrive(); return; }
      endShop();
    }, delay);
  }

  function endShop() {
    stopPatience();
    const r = setBest(P.key, P.stars);
    if (S.settings.shopUpgrades) { S.shop.cash += P.cash; save(); }
    $('#shopKeypad').hidden = false;
    $('#shopKeypad').classList.add('disabled');
    $('#shopCoins').hidden = true;
    $('#shopPatience').hidden = true;
    $('#shopQ').innerHTML = '';
    $('#shopItems').innerHTML = '';
    $('#shopCustomer').innerHTML = `<span class="who">🏪</span><span class="cash">Prodal jsi za <b>${P.cash} Kč</b>!${P.tips ? `<br>Z toho dýška: ${P.tips} Kč 🪙` : ''}${P.gone ? `<br>Odešlo bez nákupu: ${P.gone}` : ''}</span>`;
    const extra = S.settings.shopUpgrades
      ? `<p>💰 Tržba jde do pokladny obchodu, teď v ní je <b>${S.shop.cash} Kč</b>.</p><p><button class="btn" type="button" data-go="store">🏬 Vybavit obchod</button></p>` : '';
    $('#shopEnd').innerHTML = endHtml(P.stars, '⭐', P.key, r, P.max, extra);
    $('#shopEnd').hidden = false;
    SFX.reward();
    if (P.stars === P.max) confetti(80);
  }

  /* ---------------- události ---------------- */
  document.addEventListener('click', e => {
    const play = e.target.closest('[data-play], [data-again]');
    if (play) {
      const key = play.dataset.play || play.dataset.again;
      if (key.startsWith('tiles')) startTiles(key); else startShop(key);
      return;
    }
    const t = e.target.closest('[data-tile]');
    if (t) { tapTile(+t.dataset.tile); return; }
    const k = e.target.closest('#shopKeypad [data-k]');
    if (k) { shopKey(k.dataset.k); return; }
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
  });
  document.addEventListener('keydown', e => {
    if ($('#shop').hidden || e.target.matches('input, textarea, select')) return;
    if (/^\d$/.test(e.key)) shopKey(e.key);
    else if (e.key === 'Backspace') shopKey('back');
    else if (e.key === 'Enter') { e.preventDefault(); shopKey('ok'); }
  });
  // menu her a obchod s vybavením se překreslí pokaždé, když se otevřou
  new MutationObserver(() => { if (!$('#games').hidden) renderGamesMenu(); }).observe($('#games'), { attributes: true, attributeFilter: ['hidden'] });
  new MutationObserver(() => { if (!$('#store').hidden) renderStore(); }).observe($('#store'), { attributes: true, attributeFilter: ['hidden'] });
})();
