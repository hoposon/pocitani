/* =========================================================
   HRY S ČÍSLY (bez odměn, jen pro radost a rekordy)
   Desítky: najdi dvojice, které dají 10 (nebo 100), za minutu co nejvíc.
   Obchod: spočítej, kolik nákup stojí a kolik vrátíš.
   Používá pomocné funkce a stav z app.js (S, save, show, $, $$, rnd, pick, shuffle, esc, SFX, confetti).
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
  function endHtml(score, unit, key, { old, last }, max) {
    const rec = score > old && old > 0 ? '<p class="rec">🏆 Nový rekord!</p>' : '';
    const vs = last != null ? `<p>Minule ${last} ${unit}. ${score > last ? 'Zlepšil ses! ⬆️' : score === last ? 'Stejně jako minule.' : 'Příště to bude lepší! 💪'}</p>` : '';
    return `<h3>${score}${max ? ` z ${max}` : ''} ${unit}</h3>${rec}${vs}<p>Rekord: <b>${Math.max(old, score)}</b></p>
      <div class="row-btns"><button class="btn btn-primary" data-again="${key}">Hrát znovu 🔁</button><button class="btn" data-go="games">Jiná hra</button></div>`;
  }

  function renderGamesMenu() {
    $$('[data-best]').forEach(el => { const b = best(el.dataset.best); el.textContent = b ? `🏆 rekord ${b}` : ''; });
  }

  /* ---------------- Desítky ---------------- */
  const TILES_N = 20, TILES_TIME = 60e3;
  let T = null;

  const tileValue = target => (target === 10 ? rnd(1, 9) : 5 * rnd(1, 19));
  // polovina nových čísel doplňuje některé už na desce, ať je dvojic víc
  const newTile = () => (T.cells.length && Math.random() < 0.5 ? T.target - pick(T.cells) : tileValue(T.target));

  function ensurePair() {
    const v = T.cells;
    for (let i = 0; i < v.length; i++) for (let j = i + 1; j < v.length; j++) if (v[i] + v[j] === T.target) return;
    const i = rnd(0, v.length - 1);
    let j; do { j = rnd(0, v.length - 1); } while (j === i);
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
      T.cells[a] = newTile(); T.cells[b] = newTile();
      ensurePair();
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

  /* ---------------- Obchod ---------------- */
  const ITEMS = [['🍦', 'zmrzlina'], ['🍫', 'čokoláda'], ['🧃', 'džus'], ['🍎', 'jablko'], ['🥨', 'preclík'], ['🍌', 'banán'],
    ['🍭', 'lízátko'], ['🧁', 'dortík'], ['🥐', 'croissant'], ['🍪', 'sušenka'], ['🎈', 'balónek'], ['✏️', 'tužka'],
    ['📓', 'sešit'], ['🧸', 'medvídek'], ['⚽', 'míč'], ['🚗', 'autíčko'], ['🪀', 'jojo'], ['🖍️', 'pastelky'], ['🧩', 'puzzle'], ['🎲', 'kostky']];
  const PEOPLE = ['👧', '👦', '👩', '👨', '👵', '👴', '🧑', '👱'];
  const CUSTOMERS = 5;
  let P = null;

  function makeCustomer(big) {
    let items, total;
    do {
      const n = big ? rnd(1, 3) : rnd(1, 2);
      items = shuffle(ITEMS.slice()).slice(0, n).map(([e, name]) => ({ e, name, price: big ? rnd(5, 45) : rnd(1, 9) }));
      total = items.reduce((s, x) => s + x.price, 0);
    } while (total > (big ? 99 : 19) || (big && items.length === 1 && total % 10 === 0));
    const notes = big ? [50, 100] : [10, 20];
    let paid = notes.find(x => x >= total);
    if (paid === total) paid = notes[notes.length - 1];
    const steps = items.length > 1 ? ['sum', 'change'] : ['change'];
    return { who: pick(PEOPLE), items, total, paid, steps };
  }

  function startShop(key) {
    const big = key === 'shop100';
    P = { key, big, customers: [], idx: 0, step: 0, stars: 0, max: 0, value: '', attempt: 1, cash: 0, busy: false };
    for (let i = 0; i < CUSTOMERS; i++) { const c = makeCustomer(big); P.customers.push(c); P.max += 2 * c.steps.length; }
    show('shop');
    $('#shopEnd').hidden = true;
    $('#shopKeypad').classList.remove('disabled');
    renderShop();
  }

  const curC = () => P.customers[P.idx];
  const curStep = () => curC().steps[P.step];
  const answer = () => (curStep() === 'sum' ? curC().total : curC().paid - curC().total);

  function renderShop() {
    const c = curC();
    $('#shopPath').innerHTML = P.customers.map((x, i) => `<span class="step${i < P.idx ? ' s2' : i === P.idx ? ' cur' : ''}">${i < P.idx ? '✓' : x.who}</span>`).join('');
    $('#shopScore').textContent = `⭐ ${P.stars}`;
    $('#shopCustomer').innerHTML = `<span class="who">${c.who}</span><span class="cash">🏪 V kase: <b>${P.cash} Kč</b></span>`;
    $('#shopItems').innerHTML = c.items.map(x => `<div class="item"><span>${x.e}</span><small>${x.name}</small><b>${x.price} Kč</b></div>`).join('');
    const box = `<span class="box active">${esc(P.value)}</span>`;
    const n = v => `<span class="n">${v}</span>`, op = v => `<span class="op">${v}</span>`;
    if (curStep() === 'sum') {
      $('#shopQ').innerHTML = `<p class="shop-ask">Kolik to stojí dohromady?</p>${c.items.map(x => n(x.price)).join(op('+'))}${op('=')}${box}`;
    } else {
      $('#shopQ').innerHTML = `<p class="shop-ask">Nákup stojí <b>${c.total} Kč</b>. Zákazník platí <b>${c.paid} Kč</b> ${c.paid >= 50 ? '💵' : '🪙'}. Kolik mu vrátíš?</p>` +
        `${n(c.paid)}${op('−')}${n(c.total)}${op('=')}${box}`;
    }
  }

  /** Vrácení doplňováním: 37 → 40 → 50, tedy 3 + 10 = 13. */
  function changeHow(total, paid) {
    const stops = [total];
    let at = total;
    if (at % 10) { at += 10 - at % 10; stops.push(at); }
    if (at < paid) stops.push(paid);
    const parts = stops.slice(1).map((s, i) => s - stops[i]);
    return `Doplň do ${paid}: ${stops.join(' → ')}, to je ${parts.join(' + ')} = <b>${paid - total} Kč</b>.`;
  }

  function shopKey(k) {
    if (!P || P.busy || $('#shop').hidden) return;
    if (/^\d$/.test(k)) { if (P.value.length < 3) P.value = P.value === '0' ? k : P.value + k; SFX.tap(); }
    else if (k === 'back') P.value = P.value.slice(0, -1);
    else if (k === 'ok') { if (P.value) checkShop(); return; }
    renderShop();
  }

  function checkShop() {
    const c = curC(), right = answer();
    const msg = $('#shopMsg');
    if (parseInt(P.value, 10) === right) {
      const got = P.attempt === 1 ? 2 : 1;
      P.stars += got;
      msg.className = 'msg good';
      msg.textContent = `${pick(['Výborně!', 'Správně!', 'Paráda!'])} ${'⭐'.repeat(got)}`;
      SFX.ok();
      next(1100);
    } else if (P.attempt === 1) {
      P.attempt = 2; P.value = '';
      msg.className = 'msg bad';
      msg.textContent = 'To nesedí, zkus to ještě jednou.';
      SFX.wrong();
      renderShop();
    } else {
      msg.className = 'msg bad';
      msg.innerHTML = curStep() === 'sum'
        ? `Dohromady to stojí ${c.items.map(x => x.price).join(' + ')} = <b>${c.total} Kč</b>.`
        : changeHow(c.total, c.paid);
      SFX.fail();
      next(3500);
    }
  }

  function next(delay) {
    P.busy = true;
    setTimeout(() => {
      if (!P || $('#shop').hidden) return;
      P.busy = false; P.value = ''; P.attempt = 1;
      $('#shopMsg').textContent = ''; $('#shopMsg').className = 'msg';
      if (P.step + 1 < curC().steps.length) { P.step++; renderShop(); return; }
      P.cash += curC().total;
      P.idx++; P.step = 0;
      if (P.idx < P.customers.length) { renderShop(); return; }
      endShop();
    }, delay);
  }

  function endShop() {
    const r = setBest(P.key, P.stars);
    $('#shopKeypad').classList.add('disabled');
    $('#shopQ').innerHTML = '';
    $('#shopItems').innerHTML = '';
    $('#shopCustomer').innerHTML = `<span class="who">🏪</span><span class="cash">Prodal jsi za <b>${P.cash} Kč</b>!</span>`;
    $('#shopEnd').innerHTML = endHtml(P.stars, '⭐', P.key, r, P.max);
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
    if (k) shopKey(k.dataset.k);
  });
  document.addEventListener('keydown', e => {
    if ($('#shop').hidden || e.target.matches('input, textarea, select')) return;
    if (/^\d$/.test(e.key)) shopKey(e.key);
    else if (e.key === 'Backspace') shopKey('back');
    else if (e.key === 'Enter') { e.preventDefault(); shopKey('ok'); }
  });
  // menu her ukáže rekordy pokaždé, když se otevře
  new MutationObserver(() => { if (!$('#games').hidden) renderGamesMenu(); }).observe($('#games'), { attributes: true, attributeFilter: ['hidden'] });
})();
