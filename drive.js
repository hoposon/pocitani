/* =========================================================
   JÍZDA (Hry s čísly): auto z garáže jede po silnici se třemi pruhy, kolem ubíhají stromy, domy
   a popelnice. Nahoře je příklad, nad každým pruhem tabule s jedním možným výsledkem a ubývajícím
   časem. Pak přijede řada tří kamenů se stejnými čísly: zajet do pruhu se správným výsledkem
   (⭐ a zrychlení), špatný = náraz a zpomalení. Jedna řada na příklad, takže se kameny nikdy nenahustí. Rychlost je vidět: silnice jede rychleji a tachometr ukazuje km/h
   až do maxima daného auta. 12 příkladů, rekord = čas v cíli, soupeř je „duch“ nejlepší jízdy.
   Čas na přečtení: řada kamenů dorazí k autu driveSec vteřin po tom, co se ukáže příklad a tabule,
   takže ani ve vysoké rychlosti nespěchá na počítání.
   Stav: S.drive = { car, kind, best: { 'v3-kind-sec': { time, trace } }, last: { … } }.
   Používá app.js (S, save, show, $, $$, pick, shuffle, esc, SFX, confetti, CARS, notePlay, gen*).
   ========================================================= */
(function () {
  const TASKS = 12, TRACE_DT = 0.25;
  const CAR_LINE = 0.72;          // horní hrana auta (podíl výšky silnice)
  const MIN_APPROACH = 2.2;       // s: kámen od horního okraje k autu při maximální rychlosti
  const F_MIN = 0.3, F_START = 0.4, F_OK = 0.13, F_BAD = 0.15, F_MISS = 0.07;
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
  const recKey = kind => `v3-${kind}-${readSec()}`;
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
      <p class="note">Nad pruhy se ukážou tři výsledky. Zajeď do pruhu se správným, než přijedou kameny ⭐ Za každý správný zrychlíš!</p>`;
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
      trace: [0], raf: 0, last: 0, ghost: (d.best[recKey(kind)] || {}).trace || null, over: false };
    $('#drvSetup').hidden = true;
    $('#drvEnd').hidden = true;
    $('#drvRide').hidden = false;
    $('#drvHead').hidden = false;
    $('#drvCar').style.backgroundImage = `url('${car.img}')`;
    $('#drvMax').textContent = `max ${car.kmh}`;
    $('#drvGhost').hidden = !R.ghost;
    $('#drvMsg').className = 'msg'; $('#drvMsg').textContent = 'Najdi správný výsledek na tabuli a zajeď do jeho pruhu!';
    $('#drvStones').innerHTML = ''; $('#drvSide').innerHTML = '';
    setLane(1);
    R.H = $('#drvAsphalt').offsetHeight;
    nextWave();
    R.raf = requestAnimationFrame(frame);
  }
  function stop() { if (R && R.raf) { cancelAnimationFrame(R.raf); R.raf = 0; } }

  function setLane(l) {
    if (!R || R.over) return;
    R.lane = Math.max(0, Math.min(2, l));
    $('#drvCar').style.left = `${R.lane * 33.333 + 3}%`;
  }

  const pxs = () => R.H * CAR_LINE / MIN_APPROACH * R.f;   // rychlost silnice v px/s

  /** Další příklad: nad každým pruhem tabule s jedním výsledkem, po driveSec s přijede řada kamenů. */
  function nextWave() {
    R.w++;
    renderTask();
    if (R.w >= TASKS) { R.row = null; R.finishY = -40; return; }
    const t = R.tasks[R.w], lanes = shuffle([0, 1, 2]);
    const nums = shuffle([{ n: t.result, ok: true }, ...wrongs(t).map(n => ({ n, ok: false }))])
      .map((x, i) => ({ ...x, lane: lanes[i] }));
    R.row = { wave: R.w, nums, arrive: R.t + readSec(), spawned: false };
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
    R.H = $('#drvAsphalt').offsetHeight || R.H;
    R.fShow += (R.f - R.fShow) * Math.min(1, dt * 3);
    const dy = pxs() * dt;
    R.scroll += dy;
    while (R.trace.length * TRACE_DT <= R.t) R.trace.push(Math.max(0, R.w));

    // řada kamenů vyjede tak, aby k autu dojela přesně po driveSec od ukázání tabulí
    const carTop = R.H * CAR_LINE, rw = R.row;
    if (rw && !rw.spawned && R.t >= rw.arrive - (carTop + 4) / pxs()) {
      rw.spawned = true;
      R.stones.push(...rw.nums.map(x => ({ ...x, wave: rw.wave, y: -60, done: false })));
    }
    for (const s of R.stones) s.y += dy;
    const hit = R.stones.filter(s => !s.done && s.y + 56 >= carTop);
    if (hit.length) { hit.forEach(s => { s.done = true; }); resolve(hit); }
    R.stones = R.stones.filter(s => s.y < R.H + 60 && !s.gone);
    if (R.w < TASKS && !R.row) nextWave();

    // věci kolem silnice
    R.sideAcc += dy;
    if (R.sideAcc > 70 + Math.random() * 90) {
      R.sideAcc = 0;
      R.side.push({ e: pick(SIDE), left: Math.random() < 0.5, y: -50, x: 1 + Math.random() * 5 });
    }
    for (const o of R.side) o.y += dy;
    R.side = R.side.filter(o => o.y < R.H + 60);

    if (R.finishY !== null) {
      R.finishY += dy;
      if (R.finishY >= carTop) { draw(); finish(); return; }
    }
    draw();
    R.raf = requestAnimationFrame(frame);
  }

  /** Řada kamenů dojela k autu: kámen v našem pruhu se sebere (správný) nebo do něj narazíme. */
  function resolve(row) {
    const msg = $('#drvMsg'), t = R.tasks[row[0].wave], mine = row.find(s => s.lane === R.lane);
    if (mine) mine.gone = true;
    if (mine && mine.ok) {
      R.stars++; R.f = Math.min(1, R.f + F_OK);
      msg.className = 'msg good'; msg.textContent = `✓ ${opTxt(t)} = ${t.result} · zrychluješ! 💨`;
      SFX.ok();
    } else if (mine) {
      R.f = Math.max(F_MIN, R.f - F_BAD);
      msg.className = 'msg bad'; msg.textContent = `💥 ${mine.n} je špatně, ${opTxt(t)} = ${t.result}`;
      SFX.wrong();
      $('#drvCar').classList.remove('bump'); void $('#drvCar').offsetWidth; $('#drvCar').classList.add('bump');
    } else {
      R.f = Math.max(F_MIN, R.f - F_MISS);
      msg.className = 'msg bad'; msg.textContent = `Ujel ti správný kámen: ${opTxt(t)} = ${t.result}`;
      SFX.wrong();
    }
    R.row = null;
    R.top = Math.max(R.top, Math.round(R.car.kmh * R.f));
  }

  function draw() {
    const H = R.H;
    $$('.drv-line').forEach(l => { l.style.backgroundPositionY = `${R.scroll % 80}px`; });
    $('#drvVerges').style.backgroundPositionY = `${R.scroll % 60}px`;
    $('#drvStones').innerHTML = R.stones.map(s =>
      `<span class="drv-stone${s.wave === R.w ? ' cur' : ''}" style="left:${s.lane * 33.333 + 6.5}%;top:${s.y}px">${s.n}</span>`).join('') +
      (R.finishY !== null ? `<div class="drv-finish" style="top:${R.finishY}px"></div>` : '');
    const rw = R.row;
    $('#drvSigns').hidden = !rw;
    if (rw) {
      const frac = Math.min(1, Math.max(0, rw.arrive - R.t) / readSec());
      $('#drvSigns').innerHTML = [0, 1, 2].map(l => {
        const x = rw.nums.find(n => n.lane === l);
        return `<span class="drv-sign${l === R.lane ? ' mine' : ''}">${x ? x.n : ''}</span>`;
      }).join('') + `<i class="drv-timer" style="width:${frac * 100}%"></i>`;
    }
    $('#drvSide').innerHTML = R.side.map(o =>
      `<span style="${o.left ? 'left' : 'right'}:${o.x}%;top:${o.y}px">${o.e}</span>`).join('');
    const kmh = Math.round(R.car.kmh * R.fShow);
    $('#drvKmh').textContent = kmh;
    $('#drvGauge').style.width = `${Math.round(R.fShow * 100)}%`;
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
    const road = e.target.closest('#drvAsphalt');
    if (road) { const r = road.getBoundingClientRect(); setLane(Math.floor((e.clientX - r.left) / r.width * 3)); }
  });
  document.addEventListener('keydown', e => {
    if ($('#drive').hidden || !R || R.over) return;
    if (e.key === 'ArrowLeft') { e.preventDefault(); setLane(R.lane - 1); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); setLane(R.lane + 1); }
    else if (['1', '2', '3'].includes(e.key)) setLane(+e.key - 1);
  });
})();
