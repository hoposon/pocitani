/* =========================================================
   JÍZDA (Hry s čísly): auto z garáže jede po silnici se třemi pruhy, kolem ubíhají stromy, domy
   a popelnice. Nad silnicí je příklad a tři možné výsledky s ubývajícím časem. Pak proti autu jedou
   kameny s těmi čísly, jeden po druhém v různých pruzích a vždy s rozestupem: správný sebrat
   (⭐ a zrychlení), špatným se vyhnout (náraz = zpomalení). Rychlost je vidět: silnice jede rychleji a tachometr ukazuje km/h
   až do maxima daného auta. 12 příkladů, rekord = čas v cíli, soupeř je „duch“ nejlepší jízdy.
   Nitro: 3 správné v řadě = modrý plamen, silnice letí 2× rychleji a další příklad přijede o 2 s dřív.
   Stopař: jednou za jízdu (a když ho mine, ještě jednou) stojí na silnici; najetím nastoupí, kouká z okna
   a pokřikuje (nitro, náraz, cíl).
   Pohled zezadu za autem: silnice běží do dálky k obzoru (perspektiva na canvasu po řádcích),
   kameny, stopař a věci kolem přijíždějí z dálky a zvětšují se. Herní logika ale počítá dál
   „shora“: kámen má y od spawnY() k řádku auta (CAR_LINE) a vzdálenost před autem je jen jiné
   zobrazení téhož, takže časování (driveSec, rozestupy, rekordy) zůstává stejné.
   Zatáčky: trať má osu X(d) podle ujeté vzdálenosti d ze sklonu, který se střídá (rovinka,
   oblouk doleva / doprava, někdy esíčko). Kamera kouká ve směru silnice u auta, takže v dálce
   se silnice stáčí, kopce na obzoru ujíždějí bokem a auto se do zatáčky lehce nakloní.
   U krajnice předem upozorní značka. Na ovládání se nic nemění.
   Čas na přečtení: první kámen dorazí k autu driveSec vteřin po tom, co se ukáže příklad,
   takže ani ve vysoké rychlosti nespěchá na počítání.
   Stav: S.drive = { car, kind, best: { 'v4-kind-sec': { time, trace } }, last: { … } }.
   Používá app.js (S, save, show, $, $$, pick, shuffle, esc, SFX, confetti, CARS, notePlay, gen*).
   ========================================================= */
(function () {
  const TASKS = 12, TRACE_DT = 0.25;
  const CAR_LINE = 0.72;          // horní hrana auta (podíl výšky silnice)
  const F_MIN = 0.3, F_START = 0.4, F_OK = 0.13, F_BAD = 0.15, F_MISS = 0.07;
  const HIKERS = ['🧑‍🦰', '👵', '🧔', '👩‍🦱', '🤠', '👴', '👧', '🧑‍🚀'];
  const NITRO_SEC = 3.5;
  const SIDE = ['🌳', '🌲', '🏠', '🏡', '🗑️', '🌳', '🚏', '🌻', '🏘️', '🌲'];
  const KINDS = {
    desitka: { name: 'Přes desítku', gen: () => genDesitka() },
    addsub: { name: 'Sčítání a odčítání', gen: () => genAddSub() },
    mul: { name: 'Násobilka', gen: () => genMul('mul') },
  };
  let R = null;

  const st = () => (S.drive = S.drive || { car: null, kind: 'desitka', best: {}, last: {} });
  const owned = () => CARS.filter(c => S.cars[c.id]);
  const carOf = () => {
    const mine = owned(), d = st();
    return mine.find(c => c.id === d.car) || mine[0] || CARS.find(c => c.tier === 'common');
  };
  const readSec = () => Math.min(20, Math.max(4, S.settings.driveSec || 8));
  const recKey = kind => `v4-${kind}-${readSec()}`;
  const opTxt = t => `${t.a} ${t.op === '-' ? '−' : t.op} ${t.b}`;
  const fmtS = t => `${t.toFixed(1).replace('.', ',')} s`;

  /* ---------- výběr auta a příkladů ---------- */
  function openDrive() {
    stop();
    const om = $('#orderModal'); if (om) om.hidden = true;   // zakázka z menu her by zakryla silnici
    const d = st(), mine = owned(), car = carOf();
    show('drive');
    $('#drvRide').hidden = true;
    $('#drvEnd').hidden = true;
    $('#drvHead').hidden = true;
    const box = $('#drvSetup');
    box.hidden = false;
    box.innerHTML = `<h3>🚗 Vyber auto</h3>` +
      (mine.length
        ? `<div class="drv-cars">${mine.map(c => `<button type="button" class="drv-pick${c.id === car.id ? ' sel' : ''}" data-drv-car="${c.id}">
            <span class="drv-photo" style="background-image:url('${c.img}')"></span><small>${esc(c.name)} · ${c.kmh} km/h</small></button>`).join('')}</div>`
        : `<p>V garáži zatím nemáš žádné auto, pojedeš půjčeným: <b>${esc(car.name)}</b>.</p>
           <div class="drv-cars"><span class="drv-pick sel"><span class="drv-photo" style="background-image:url('${car.img}')"></span></span></div>`) +
      `<h3>🔢 Co budeš počítat?</h3><div class="row-btns drv-kinds">${Object.entries(KINDS).map(([k, x]) => {
        const b = d.best[recKey(k)];
        return `<button type="button" class="btn${k === d.kind ? ' btn-primary' : ''}" data-drv-go="${k}">🏁 ${x.name}${b ? `<small>rekord ${fmtS(b.time)}</small>` : ''}</button>`;
      }).join('')}</div>
      <p class="note">Nahoře uvidíš příklad a tři výsledky. Pak přijedou kameny s čísly: seber ten správný ⭐, ostatním se vyhni. Za každý správný zrychlíš!</p>`;
  }

  /* ---------- příklady ---------- */
  function wrongs(t) {
    const r = t.result, c = new Set();
    const add = v => { if (Number.isInteger(v) && v >= 0 && v !== r) c.add(v); };
    if (t.op === '×') { add(t.a * (t.b + 1)); add(t.a * (t.b - 1)); add((t.a + 1) * t.b); add((t.a - 1) * t.b); }
    [1, -1, 2, -2, 10, -10].forEach(x => add(r + x));
    return shuffle([...c]).slice(0, 2);
  }
  function makeTasks(kind) {
    const seen = new Set(), list = [];
    let guard = 0;
    while (list.length < TASKS && guard++ < 200) {
      const t = KINDS[kind].gen();
      if (!t || (seen.has(t.key) && guard < 100)) continue;
      seen.add(t.key);
      list.push(t);
    }
    return list;
  }

  /* ---------- jízda ---------- */
  function start(kind) {
    const d = st();
    d.kind = kind; save();
    const car = carOf();
    R = { kind, car, tasks: makeTasks(kind), w: -1, t: 0, f: F_START, fShow: F_START, lane: 1, stars: 0, top: 0,
      stones: [], row: null, side: [], sideAcc: 0, scroll: 0, finishY: null,
      streak: 0, nitroUntil: 0, boost: 0, hiker: null, buddy: null, sayUntil: 0,
      trk: null,
      hikerWaves: (w => [w, w + 4])(2 + Math.floor(Math.random() * 4)),
      trace: [0], raf: 0, last: 0, ghost: (d.best[recKey(kind)] || {}).trace || null, over: false };
    $('#drvSetup').hidden = true;
    $('#drvEnd').hidden = true;
    $('#drvRide').hidden = false;
    $('#drvHead').hidden = false;
    $('#drvCar').style.backgroundImage = `url('${car.img}')`;
    $('#drvMax').textContent = `max ${car.kmh}`;
    $('#drvGhost').hidden = !R.ghost;
    $('#drvMsg').className = 'msg'; $('#drvMsg').textContent = 'Spočítej, který výsledek je správný, a seber jeho kámen!';
    $('#drvStones').innerHTML = ''; $('#drvSide').innerHTML = '';
    $('#drvBuddy').hidden = true; $('#drvSay').hidden = true; $('#drvRoad').classList.remove('nitro');
    setLane(1);
    R.H = $('#drvRoad').offsetHeight;
    R.trk = { xs: [0], base: 0, d: 0, x: 0, s: 0, s0: 0, s1: 0, pos: 0, len: R.H * 1.6, turn: false };
    extendTrack(R.H * (FAR + 0.5));
    for (let z = 40; z < R.H * FAR; z += 70 + Math.random() * 90)   // ať kolem silnice něco je hned od startu
      R.side.push({ e: pick(SIDE), left: Math.random() < 0.5, z, x: Math.random() });
    nextWave();
    R.raf = requestAnimationFrame(frame);
  }
  function stop() { if (R && R.raf) { cancelAnimationFrame(R.raf); R.raf = 0; } }

  function setLane(l) {
    if (!R || R.over) return;
    R.lane = Math.max(0, Math.min(2, l));
    $('#drvCar').style.left = `${R.lane * 33.333 + 3}%`;
    $('#drvCar').classList.toggle('buddy-right', R.lane === 0);
  }

  // Rychlost: kameny jedou od horního okraje k autu za 2,8 s (nejpomaleji) až 1,4 s (maximum auta).
  // Silnice, čáry a věci kolem jedou ještě rychleji (až 3,5×), aby bylo zrychlení opravdu vidět.
  const pxs = (f = R.f) => R.H * CAR_LINE / (3.4 - 2 * f);
  const roadPxs = () => pxs(R.fShow) * (1 + 2.5 * R.fShow * R.fShow) * (1 + R.boost);
  const nitro = () => R.t < R.nitroUntil;
  /** Stopař v autě něco zakřičí (bublina nad autem). */
  function say(text) {
    if (!R.buddy) return;
    $('#drvSay').textContent = text; $('#drvSay').hidden = false; R.sayUntil = R.t + 1.6;
  }
  // px mezi kameny: aspoň 1,6 s jízdy a víc než půl silnice, aby šlo počkat, až soused projede, a přejet i o dva pruhy
  const GAP_SEC = 1.6;
  const gap = () => Math.max(R.H * 0.55, pxs() * GAP_SEC);
  // kameny a stopař se objeví daleko před autem (v perspektivě malé u obzoru)
  const spawnY = () => -R.H * 0.6;

  /* ---------- trať se zatáčkami ---------- */
  const STEP = 6;                         // vzorek osy silnice každých 6 px ujeté vzdálenosti
  const SLOPES = [0.3, 0.45];            // sklon v oblouku (bokem px na px dopředu)
  /** Další úsek trati: po rovince oblouk (změna sklonu se zjemněním), po oblouku rovinka. */
  function newSeg() {
    const T = R.trk, H = R.H;
    T.s0 = T.s; T.pos = 0;
    if (T.turn) { T.turn = false; T.s1 = T.s; T.len = H * (T.s ? 0.3 + Math.random() * 0.7 : 1.2 + Math.random() * 2.3); return; }
    T.turn = true;
    T.len = H * (1 + Math.random() * 0.7);
    const dir = T.s ? -Math.sign(T.s) : (Math.random() < 0.5 ? -1 : 1);
    T.s1 = T.s && Math.random() < 0.65 ? 0 : dir * pick(SLOPES);   // z oblouku většinou rovně, někdy esíčko
    if (T.s1 && Math.abs(T.s1) > Math.abs(T.s0) * 0.5) {
      const left = T.s1 < T.s0;
      R.side.push({ e: left ? '↩️' : '↪️', left, z: T.d - R.scroll - H * 0.6, x: 0, sign: true });
    }
  }
  /** Dopočítá osu trati dopředu až do vzdálenosti upto, staré vzorky za autem zahodí. */
  function extendTrack(upto) {
    const T = R.trk;
    while (T.d < upto) {
      if (T.pos >= T.len) newSeg();
      T.pos += STEP; T.d += STEP;
      const k = Math.min(1, T.pos / T.len);
      T.s = T.s0 + (T.s1 - T.s0) * (1 - Math.cos(Math.PI * k)) / 2;
      T.x += T.s * STEP;
      T.xs.push(T.x);
    }
    const drop = Math.floor((R.scroll - R.H - T.base) / STEP);
    if (drop > 300) { T.xs.splice(0, drop); T.base += drop * STEP; }
  }
  /** Osa trati ve vzdálenosti d. */
  function trackX(d) {
    const T = R.trk, i = (d - T.base) / STEP, a = Math.max(0, Math.min(T.xs.length - 1, Math.floor(i)));
    const b = Math.min(T.xs.length - 1, a + 1), f = Math.max(0, Math.min(1, i - a));
    return T.xs[a] + (T.xs[b] - T.xs[a]) * f;
  }
  /* ---------- perspektiva (pohled zezadu za autem) ----------
     z = vzdálenost před autem (0 = předek auta). Měřítko p(z) = ZC / (z + ZC): u auta 1, v dálce → 0.
     Řádek obrazovky y(z) = obzor + (řádek auta − obzor) · p(z); šířka silnice u auta = 72 % šířky. */
  const FAR = 8;                          // silnici kreslíme do 8 výšek dopředu
  const CURVE_K = 6;                      // zesílení zatáček v dálce (jinak by byly skoro neznát)
  /** Geometrie pohledu pro aktuální rozměry silnice. */
  function view() {
    const road = $('#drvRoad'), car = $('#drvCar');
    const W = road.clientWidth, H = road.clientHeight;
    const hY = H * 0.3, yc = Math.max(hY + 40, car.offsetTop + 5 + car.offsetHeight * 0.55);
    return { W, H, hY, yc, zc: R.H * 0.16, half: W * 0.36, laneW: (W * 0.72 - 10) / 3,
      x0: trackX(R.scroll), s0: (trackX(R.scroll + 20) - trackX(R.scroll - 20)) / 40 };
  }
  const pOf = (v, z) => v.zc / (z + v.zc);
  /** Střed silnice na obrazovce ve vzdálenosti z (zatáčky = odchylka od směru u auta). */
  function cxOf(v, z, p) {
    const dev = trackX(R.scroll + z) - v.x0 - v.s0 * z;
    return v.W / 2 + Math.max(-v.W * 1.5, Math.min(v.W * 1.5, dev * CURVE_K * p));
  }

  /** Další příklad: nad silnicí tři možné výsledky, po driveSec přijede první kámen, další za ním
      (každý v jiném pruhu, s rozestupem). Správný sebrat, špatným se vyhnout. */
  function nextWave() {
    R.w++;
    renderTask();
    if (R.w >= TASKS) { R.row = null; R.finishY = -40; return; }
    const t = R.tasks[R.w];
    const nums = shuffle([{ n: t.result, ok: true }, ...wrongs(t).map(n => ({ n, ok: false }))]);
    let lane = -1;
    nums.forEach(x => { x.lane = lane = pick([0, 1, 2].filter(l => l !== lane)); });
    const wait = nitro() ? Math.max(3, readSec() - 2) : readSec();   // v nitru přijede příklad o 2 s dřív
    R.row = { wave: R.w, nums, board: nums.map(x => x.n).sort((p, q) => p - q), next: 0, arrive: R.t + wait };
    if (!R.buddy && !R.hiker && R.hikerWaves.includes(R.w))
      R.hiker = { e: pick(HIKERS), lane: pick([0, 1, 2]), arrive: R.t + wait * 0.4, y: -80, on: false, done: false };
  }

  function renderTask() {
    const now = R.tasks[R.w];
    $('#drvTask').innerHTML = now ? `${opTxt(now)} = <span class="q">?</span>` : '🏁 Do cíle!';
    $('#drvScore').textContent = `⭐ ${R.stars} · ${Math.min(R.w, TASKS)}/${TASKS}`;
  }

  function frame(ts) {
    if (!R || $('#drive').hidden) { stop(); return; }
    if (document.hidden) { R.last = 0; R.raf = requestAnimationFrame(frame); return; }
    const dt = R.last ? Math.min(0.1, (ts - R.last) / 1000) : 0;
    R.last = ts;
    R.t += dt;
    R.H = $('#drvRoad').offsetHeight || R.H;
    R.fShow += (R.f - R.fShow) * Math.min(1, dt * 3);
    R.boost += ((nitro() ? 1 : 0) - R.boost) * Math.min(1, dt * 4);
    const dy = pxs() * dt, dRoad = roadPxs() * dt;
    R.scroll += dRoad;
    extendTrack(R.scroll + R.H * (FAR + 0.5));
    while (R.trace.length * TRACE_DT <= R.t) R.trace.push(Math.max(0, R.w));

    // kameny příkladu: první dojede k autu přesně po driveSec, další s rozestupem za ním
    const carTop = R.H * CAR_LINE, rw = R.row;
    if (rw && rw.next < rw.nums.length) {
      const prev = R.stones.find(s => s.wave === rw.wave && s.idx === rw.next - 1);
      const go = rw.next === 0 ? R.t >= rw.arrive - (carTop - 56 - spawnY()) / pxs() : !prev || prev.y >= spawnY() + gap();
      // první kámen: když už je na cestu z dálky pozdě, objeví se blíž, aby dojel přesně včas
      const y = rw.next === 0 ? Math.max(spawnY(), carTop - 56 - pxs() * Math.max(0, rw.arrive - R.t)) : spawnY();
      if (go) { R.stones.push({ ...rw.nums[rw.next], idx: rw.next, wave: rw.wave, y, done: false }); rw.next++; }
    }
    const h = R.hiker;
    if (h) {
      if (!h.on && R.t >= h.arrive - (carTop - 60 - spawnY()) / pxs()) {
        h.on = true; h.y = Math.max(spawnY(), carTop - 60 - pxs() * Math.max(0, h.arrive - R.t));
      }
      if (h.on) h.y += dy;
      if (h.on && !h.done && h.y + 60 >= carTop) {
        h.done = true;
        if (h.lane === R.lane) pickUp(h);
      }
      if (h.y > carTop + R.H * 0.12 || h.gone) R.hiker = null;
    }
    for (const s of R.stones) {
      s.y += dy;
      if (!s.done && s.y + 56 >= carTop) { s.done = true; touch(s); }
    }
    R.stones = R.stones.filter(s => s.y < carTop + R.H * 0.12 && !s.gone);
    if (R.w < TASKS && !R.row) nextWave();

    // věci kolem silnice (podle ujeté vzdálenosti, takže při rychlosti jich víc)
    R.sideAcc += dRoad;
    if (R.sideAcc > 70 + Math.random() * 90) {
      R.sideAcc = 0;
      R.side.push({ e: pick(SIDE), left: Math.random() < 0.5, z: R.H * FAR, x: Math.random() });
    }
    for (const o of R.side) o.z -= dRoad;
    R.side = R.side.filter(o => o.z > -R.H * 0.1);

    if (R.finishY !== null) {
      R.finishY += dRoad;
      if (R.finishY >= carTop) { draw(); finish(); return; }
    }
    draw();
    R.raf = requestAnimationFrame(frame);
  }

  /** Kámen dojel k autu: v našem pruhu sebrat (správný) / narazit (špatný); správný mimo = ujel. */
  function touch(s) {
    const msg = $('#drvMsg'), t = R.tasks[s.wave];
    if (s.lane === R.lane) {
      s.gone = true;
      if (s.ok) {
        R.stars++; R.f = Math.min(1, R.f + F_OK);
        msg.className = 'msg good'; msg.textContent = `✓ ${opTxt(t)} = ${t.result} · zrychluješ! 💨`;
        SFX.ok();
        if (++R.streak >= 3) {
          R.streak = 0; R.nitroUntil = R.t + NITRO_SEC;
          msg.textContent = `✓ ${opTxt(t)} = ${t.result} · 🔥 NITRO! 3 správně za sebou!`;
          SFX.reward(); say(pick(['Juchůůů! 🤩', 'Jééé, letíme! 🚀', 'Rychlejc! 😆']));
        } else if (Math.random() < 0.4) say(pick(['Jo! 👍', 'Super! 😄', 'Paráda! ✨']));
        const car = $('#drvCar'); car.classList.remove('boost'); void car.offsetWidth; car.classList.add('boost');
        endWave(s.wave);
      } else {
        R.f = Math.max(F_MIN, R.f - F_BAD);
        msg.className = 'msg bad'; msg.textContent = `💥 ${s.n} je špatně, ${opTxt(t)} = ${t.result}`;
        SFX.wrong();
        R.streak = 0; R.nitroUntil = 0; say(pick(['Auuu! 😱', 'Bacha! 😵', 'Au, moje hlava! 🤕']));
        $('#drvCar').classList.remove('bump'); void $('#drvCar').offsetWidth; $('#drvCar').classList.add('bump');
      }
    } else if (s.ok) {
      R.f = Math.max(F_MIN, R.f - F_MISS);
      msg.className = 'msg bad'; msg.textContent = `Ujel ti správný kámen: ${opTxt(t)} = ${t.result}`;
      SFX.wrong();
      R.streak = 0; say(pick(['Ujeté! 🙈', 'Ten byl náš! 😩']));
      endWave(s.wave);
    }
    R.top = Math.max(R.top, Math.round(R.car.kmh * R.f));
  }
  /** Najel na stopaře: nastoupí a kouká z okna. */
  function pickUp(h) {
    h.gone = true;
    R.buddy = h.e;
    $('#drvBuddy').textContent = h.e; $('#drvBuddy').hidden = false;
    $('#drvMsg').className = 'msg good'; $('#drvMsg').textContent = `${h.e} Nastoupil stopař! Sveze se s tebou do cíle.`;
    SFX.ok();
    say('Ahoj! Díky! 😄');
  }
  /** Příklad je vyřízený: zbylé kameny před autem zmizí, přijde další příklad. */
  function endWave(w) {
    R.stones.forEach(s => { if (s.wave === w && !s.done) { s.done = true; s.gone = true; } });
    if (R.row && R.row.wave === w) R.row = null;
  }

  /** Obloha, kopce a silnice do dálky na canvas: řádek po řádku od obzoru dolů. */
  function drawRoad(v) {
    const cv = $('#drvCanvas'), { W, H, hY, yc } = v, dpr = window.devicePixelRatio || 1;
    if (!W || !H) return;
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
    const g = cv.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    // obloha a kopce; v zatáčce kopce ujíždějí bokem (podle směru silnice u auta)
    const sky = g.createLinearGradient(0, 0, 0, hY);
    sky.addColorStop(0, '#6ec6ff'); sky.addColorStop(1, '#d6f0ff');
    g.fillStyle = sky; g.fillRect(0, 0, W, hY + 1);
    const pan = -Math.atan(v.s0) * W * 1.4;
    g.fillStyle = '#8fbf7a';
    g.beginPath(); g.moveTo(0, hY + 1);
    for (let x = 0; x <= W; x += 8) {
      const u = (x - pan) / W;
      g.lineTo(x, hY - 14 - 12 * Math.sin(u * 7.1) - 8 * Math.sin(u * 17.3 + 1));
    }
    g.lineTo(W, hY + 1); g.closePath(); g.fill();
    const fz = R.finishY !== null ? R.H * CAR_LINE - R.finishY : null;
    for (let y = Math.floor(hY) + 1; y < H; y += 2) {
      const p = (y - hY) / (yc - hY), z = v.zc / p - v.zc;
      if (z > R.H * FAR) {                         // úplně vzadu jen opar
        g.fillStyle = '#a9d48f'; g.fillRect(0, y, W, 2.5); continue;
      }
      const d = R.scroll + z, cx = cxOf(v, z, p), hw = v.half * p, rb = Math.max(1, W * 0.03 * p);
      g.fillStyle = Math.floor(d / 60) % 2 ? '#78c05a' : '#6ab04c';
      g.fillRect(0, y, W, 2.5);
      g.fillStyle = Math.floor(d / 40) % 2 ? '#e63946' : '#f1f1f1';     // červenobílé obrubníky
      g.fillRect(cx - hw - rb, y, hw * 2 + rb * 2, 2.5);
      g.fillStyle = '#5b5f66'; g.fillRect(cx - hw, y, hw * 2, 2.5);
      if (fz !== null && z >= fz - 8 && z < fz + 22) {                   // cílová páska (šachovnice)
        const n = 12, cw = hw * 2 / n, row = Math.floor((z - fz) / 10);
        for (let i = 0; i < n; i++) { g.fillStyle = (i + row) % 2 ? '#111' : '#fff'; g.fillRect(cx - hw + i * cw, y, cw + 0.5, 2.5); }
        continue;
      }
      if (((d % 80) + 80) % 80 < 40) {
        const lw = Math.max(1, 6 * p), li = (hw * 2 - 10 * p) / 3;
        g.fillStyle = 'rgba(255,255,255,.85)';
        g.fillRect(cx - hw + 5 * p + li - lw / 2, y, lw, 2.5);
        g.fillRect(cx - hw + 5 * p + li * 2 - lw / 2, y, lw, 2.5);
      }
    }
    // rychlost: čáry od obzoru k okrajům
    const fast = Math.max(0, (R.fShow - 0.45) / 0.55) + R.boost * 0.6;
    if (fast > 0.02) {
      g.strokeStyle = `rgba(255,255,255,${Math.min(0.7, fast * 0.5).toFixed(2)})`; g.lineWidth = 2;
      const vx = cxOf(v, R.H * 2, pOf(v, R.H * 2));
      [-0.3, -0.05, 0.12, 0.88, 1.05, 1.3].forEach((ex, i) => {
        const a = ((R.scroll * 0.0012 + i * 0.37) % 1), b = Math.min(1, a + 0.18);
        const pt = u => [vx + (ex * W - vx) * u * u, hY + (H - hY) * u * u];
        const [x1, y1] = pt(a), [x2, y2] = pt(b);
        g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
      });
    }
  }

  function draw() {
    const H = R.H, v = view(), carTop = H * CAR_LINE;
    drawRoad(v);
    // věc ve vzdálenosti z, bokem o lx px (měřeno u auta): kotva dole uprostřed, zmenšená perspektivou
    const place = (z, lx, k = 1) => {
      const p = pOf(v, z), x = cxOf(v, z, p) + lx * p, y = v.hY + (v.yc - v.hY) * p;
      return `left:${x.toFixed(1)}px;top:${y.toFixed(1)}px;transform:translate(-50%,-100%) scale(${(p * k).toFixed(3)});z-index:${Math.round(1000 - z / 4)}`;
    };
    // kameny a stopař se v dálce zmenšují pomaleji než silnice, ať jdou čísla přečíst dřív
    const big = z => Math.pow(pOf(v, z), -0.35);
    const fade = z => Math.max(0, Math.min(1, (carTop - spawnY() - z) / (R.H * 0.25)));
    $('#drvStones').innerHTML = R.stones.map(s => {
      const z = carTop - 56 - s.y;
      return `<span class="drv-stone${s.wave === R.w ? ' cur' : ''}" data-lane="${s.lane}" style="${place(z, (s.lane - 1) * v.laneW, big(z))};opacity:${((s.wave === R.w ? 1 : 0.5) * fade(z)).toFixed(2)}">${s.n}</span>`;
    }).join('') +
      (R.hiker && R.hiker.on ? `<span class="drv-hiker" style="${place(carTop - 60 - R.hiker.y, (R.hiker.lane - 1) * v.laneW, big(carTop - 60 - R.hiker.y))}">${R.hiker.e}<small>👍</small></span>` : '');
    $('#drvRoad').classList.toggle('nitro', R.boost > 0.3);
    // v zatáčce se auto nakloní na stranu, kam silnice vpředu uhýbá
    const bendAhead = (trackX(R.scroll + R.H * 0.9) - trackX(R.scroll + R.H * 0.7)) / (R.H * 0.2) - v.s0;
    $('#drvCar').style.rotate = `${Math.max(-7, Math.min(7, bendAhead * 30)).toFixed(1)}deg`;
    if (R.sayUntil && R.t > R.sayUntil) { R.sayUntil = 0; $('#drvSay').hidden = true; }
    const rw = R.row, board = rw ? rw.board.join(',') : '';
    if (board !== R.boardKey) {
      R.boardKey = board;
      $('#drvChoices').innerHTML = rw ? rw.board.map(n => `<span class="drv-chip">${n}</span>`).join('') : '';
    }
    $('#drvTimer').style.width = `${rw ? Math.min(1, Math.max(0, rw.arrive - R.t) / readSec()) * 100 : 0}%`;
    $('#drvRoad').classList.toggle('vroom', R.fShow > 0.8);
    $('#drvSide').innerHTML = R.side.filter(o => o.z < R.H * FAR).map(o => {
      // domy a stromy jsou velké a v dálce se zmenšují pomaleji než silnice; stojí kus od krajnice, aby ji nezakryly
      const lx = (o.left ? -1 : 1) * (v.half + (o.sign ? 40 : 80 + o.x * v.W * 0.25));
      const k = (o.sign ? 2.4 : 4) * Math.pow(pOf(v, o.z), -0.25);
      return `<span${o.sign ? ' class="sign"' : ''} style="${place(o.z, lx, k)}">${o.e}</span>`;
    }).join('');
    const kmh = Math.round(R.car.kmh * R.fShow * (1 + 0.3 * R.boost));   // nitro: přes maximum auta
    $('#drvKmh').textContent = kmh;
    R.top = Math.max(R.top, kmh);
    $('#drvGauge').style.width = `${Math.round(Math.min(1, R.fShow) * 100)}%`;
    const prog = Math.min(TASKS, Math.max(0, R.w)) / TASKS;
    $('#drvMe').style.bottom = `${prog * 100}%`;
    if (R.ghost) {
      const g = R.ghost[Math.min(R.ghost.length - 1, Math.floor(R.t / TRACE_DT))];
      $('#drvGhost').style.bottom = `${Math.min(1, g / TASKS) * 100}%`;
    }
    $('#drvTime').textContent = fmtS(R.t);
    void H;
  }

  function finish() {
    stop();
    R.over = true;
    while (R.trace.length * TRACE_DT <= R.t + TRACE_DT) R.trace.push(TASKS);
    const d = st(), key = recKey(R.kind), time = Math.round(R.t * 10) / 10;
    const old = d.best[key], last = d.last[key];
    const rec = !old || time < old.time;
    if (rec) d.best[key] = { time, trace: R.trace };
    d.last[key] = time;
    save();
    notePlay('drive');
    if (R.stars >= TASKS / 2) noteDone('drive');
    $('#drvRide').hidden = true;
    $('#drvHead').hidden = true;
    const vs = last != null ? `<p>Minule ${fmtS(last)}. ${time < last ? 'Byl jsi rychlejší! ⬆️' : time === last ? 'Stejně jako minule.' : 'Příště to bude rychlejší! 💪'}</p>` : '';
    $('#drvEnd').innerHTML = `<div class="drv-photo big" style="background-image:url('${R.car.img}')"></div>
      <h3>🏁 V cíli za ${fmtS(time)}</h3>
      <p>⭐ ${R.stars} z ${TASKS} příkladů správně · nejvyšší rychlost ${R.top} km/h (auto umí ${R.car.kmh})</p>
      ${rec && old ? '<p class="rec">🏆 Nový rekord! Ujel jsi duchovi 👻</p>' : rec ? '<p class="rec">🏆 První rekord! Příště pojedeš proti duchovi 👻</p>' : `<p>Rekord: <b>${fmtS(old.time)}</b> 👻</p>`}
      ${vs}
      ${R.buddy ? `<p>${R.buddy} Svezl jsi stopaře až do cíle. Děkuje a mává! 👋</p>` : ''}
      <div class="row-btns"><button class="btn btn-primary" type="button" data-drv-go="${R.kind}">Jet znovu 🔁</button>
        <button class="btn" type="button" data-drv-setup>Jiné auto / příklady</button>
        <button class="btn" type="button" data-go="games">Jiná hra</button></div>`;
    $('#drvEnd').hidden = false;
    SFX.reward();
    if (rec) confetti(80);
  }

  /* ---------- menu her: rekord na dlaždici ---------- */
  window.driveMenu = () => {
    const el = $('#drvBest'); if (!el) return;
    const d = st(), b = Object.keys(KINDS).map(k => d.best[recKey(k)]).filter(Boolean).map(x => x.time);
    el.textContent = b.length ? `🏆 rekord ${fmtS(Math.min(...b))}` : '';
  };
  window.openDrive = openDrive;

  /* ---------- ovládání ---------- */
  document.addEventListener('click', e => {
    const c = e.target.closest('[data-drv-car]');
    if (c) { st().car = c.dataset.drvCar; save(); openDrive(); return; }
    const go = e.target.closest('[data-drv-go]');
    if (go) { start(go.dataset.drvGo); return; }
    if (e.target.closest('[data-drv-setup]')) { openDrive(); return; }
    if (!R || R.over) return;
    if (e.target.closest('#drvLeft')) { setLane(R.lane - 1); return; }
    if (e.target.closest('#drvRight')) { setLane(R.lane + 1); return; }
    const road = e.target.closest('#drvRoad');
    if (road) { const r = road.getBoundingClientRect(); setLane(Math.floor(((e.clientX - r.left) / r.width - 0.14) / 0.72 * 3)); }
  });
  document.addEventListener('keydown', e => {
    if ($('#drive').hidden || !R || R.over) return;
    if (e.key === 'ArrowLeft') { e.preventDefault(); setLane(R.lane - 1); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); setLane(R.lane + 1); }
    else if (['1', '2', '3'].includes(e.key)) setLane(+e.key - 1);
  });
})();
