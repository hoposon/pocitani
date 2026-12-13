/* =========================================================
   JÍZDA (Hry s čísly): auto z garáže jede po silnici se třemi pruhy. Nahoře je příklad,
   proti autu jedou brány se třemi čísly. Přejet do pruhu se správným výsledkem = zrychlení a ⭐,
   špatná brána = zpomalení a ukáže se správný výsledek. 12 bran, rekord = čas v cíli.
   Soupeř je „duch“ vlastní nejlepší jízdy (na liště vpravo), takže pravidla jsou jasná.
   Čas na přečtení příkladu (vzdálenost mezi branami při běžné rychlosti) je v nastavení: driveSec.
   Stav: S.drive = { car, kind, best: { 'kind-sec': { time, trace } }, last: { 'kind-sec': time } }.
   Používá app.js (S, save, show, $, $$, pick, shuffle, esc, SFX, confetti, CARS, notePlay, gen*).
   ========================================================= */
(function () {
  const GATES = 12, D = 100, VIEW = 130, LINE = 70;   // LINE = kde (v % výšky silnice) jsou brány „u auta“
  const TRACE_DT = 0.25;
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
  const recKey = kind => `${kind}-${readSec()}`;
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
    const box = $('#drvSetup');
    box.hidden = false;
    box.innerHTML = `<h3>🚗 Vyber auto</h3>` +
      (mine.length
        ? `<div class="drv-cars">${mine.map(c => `<button type="button" class="drv-pick${c.id === car.id ? ' sel' : ''}" data-drv-car="${c.id}">
            <span class="drv-photo" style="background-image:url('${c.img}')"></span><small>${esc(c.name)}</small></button>`).join('')}</div>`
        : `<p>V garáži zatím nemáš žádné auto, pojedeš půjčeným: <b>${esc(car.name)}</b>.</p>
           <div class="drv-cars"><span class="drv-pick sel"><span class="drv-photo" style="background-image:url('${car.img}')"></span></span></div>`) +
      `<h3>🔢 Co budeš počítat?</h3><div class="row-btns drv-kinds">${Object.entries(KINDS).map(([k, x]) => {
        const b = d.best[recKey(k)];
        return `<button type="button" class="btn${k === d.kind ? ' btn-primary' : ''}" data-drv-go="${k}">🏁 ${x.name}${b ? `<small>rekord ${fmtS(b.time)}</small>` : ''}</button>`;
      }).join('')}</div>`;
  }

  /* ---------- příklady a brány ---------- */
  function wrongs(t) {
    const r = t.result, c = new Set();
    const add = v => { if (Number.isInteger(v) && v >= 0 && v !== r) c.add(v); };
    if (t.op === '×') { add(t.a * (t.b + 1)); add(t.a * (t.b - 1)); add((t.a + 1) * t.b); add((t.a - 1) * t.b); }
    [1, -1, 2, -2, 10, -10].forEach(x => add(r + x));
    return shuffle([...c]).slice(0, 2);
  }
  function makeGates(kind) {
    const seen = new Set(), list = [];
    while (list.length < GATES) {
      let t = null;
      for (let i = 0; i < 6; i++) { t = KINDS[kind].gen(); if (t && !seen.has(t.key)) break; }
      if (!t) continue;
      seen.add(t.key);
      const nums = shuffle([t.result, ...wrongs(t)]);
      list.push({ t, nums, ok: nums.indexOf(t.result), at: (list.length + 1) * D, done: false });
    }
    return list;
  }

  /* ---------- jízda ---------- */
  function start(kind) {
    const d = st();
    d.kind = kind; save();
    const car = carOf();
    const v0 = D / readSec();
    R = { kind, car, gates: makeGates(kind), next: 0, x: 0, t: 0, f: 1, v0, lane: 1, stars: 0,
      trace: [0], end: (GATES + 0.6) * D, raf: 0, last: 0, ghost: (d.best[recKey(kind)] || {}).trace || null, over: false };
    $('#drvSetup').hidden = true;
    $('#drvEnd').hidden = true;
    $('#drvRide').hidden = false;
    $('#drvCar').style.backgroundImage = `url('${car.img}')`;
    $('#drvGhost').hidden = !R.ghost;
    $('#drvMsg').className = 'msg'; $('#drvMsg').textContent = 'Jeď do pruhu se správným výsledkem!';
    setLane(1);
    renderTask();
    R.raf = requestAnimationFrame(frame);
  }
  function stop() { if (R && R.raf) { cancelAnimationFrame(R.raf); R.raf = 0; } }

  function setLane(l) {
    if (!R || R.over) return;
    R.lane = Math.max(0, Math.min(2, l));
    $('#drvCar').style.left = `${R.lane * 33.333 + 2}%`;
  }

  function renderTask() {
    const g = R.gates[R.next];
    $('#drvTask').innerHTML = g ? `${opTxt(g.t)} = <span class="q">?</span>` : '🏁 Do cíle!';
    $('#drvScore').textContent = `⭐ ${R.stars} · ${Math.min(R.next, GATES)}/${GATES}`;
  }

  function frame(ts) {
    if (!R || $('#drive').hidden) { stop(); return; }
    if (document.hidden) { R.last = 0; R.raf = requestAnimationFrame(frame); return; }
    const dt = R.last ? Math.min(0.1, (ts - R.last) / 1000) : 0;
    R.last = ts;
    R.t += dt;
    R.f += (1 - R.f) * Math.min(1, dt * 0.6);
    R.x += R.v0 * R.f * dt;
    while (R.trace.length * TRACE_DT <= R.t) R.trace.push(Math.round(R.x));
    const g = R.gates[R.next];
    if (g && R.x >= g.at) pass(g);
    draw();
    if (R.x >= R.end) { finish(); return; }
    R.raf = requestAnimationFrame(frame);
  }

  function pass(g) {
    g.done = true;
    const msg = $('#drvMsg');
    if (R.lane === g.ok) {
      R.stars++; R.f = 1.35;
      msg.className = 'msg good'; msg.textContent = `✓ ${opTxt(g.t)} = ${g.t.result} · zrychluješ! 💨`;
      SFX.ok();
    } else {
      R.f = 0.5;
      msg.className = 'msg bad'; msg.textContent = `✗ ${opTxt(g.t)} = ${g.t.result}, ne ${g.nums[R.lane]}`;
      SFX.wrong();
      $('#drvCar').classList.remove('bump'); void $('#drvCar').offsetWidth; $('#drvCar').classList.add('bump');
    }
    R.next++;
    renderTask();
  }

  function draw() {
    const road = $('#drvRoad');
    $$('.drv-line', road).forEach(l => { l.style.backgroundPositionY = `${(R.x * 4) % 80}px`; });
    const html = [];
    for (let i = R.next; i < R.gates.length; i++) {
      const g = R.gates[i], dist = g.at - R.x;
      if (dist > VIEW) break;
      const top = (1 - dist / VIEW) * LINE;
      html.push(`<div class="drv-gate${i === R.next ? ' cur' : ''}" style="top:calc(${top}% - 3.2rem)">${g.nums.map(n => `<span>${n}</span>`).join('')}</div>`);
    }
    const fin = R.end - R.x;
    if (fin <= VIEW) html.push(`<div class="drv-finish" style="top:${(1 - fin / VIEW) * LINE}%"></div>`);
    $('#drvGates').innerHTML = html.join('');
    $('#drvMe').style.bottom = `${Math.min(100, R.x / R.end * 100)}%`;
    if (R.ghost) {
      const gx = R.ghost[Math.min(R.ghost.length - 1, Math.floor(R.t / TRACE_DT))];
      $('#drvGhost').style.bottom = `${Math.min(100, gx / R.end * 100)}%`;
    }
    $('#drvTime').textContent = fmtS(R.t);
  }

  function finish() {
    stop();
    R.over = true;
    const d = st(), key = recKey(R.kind), time = Math.round(R.t * 10) / 10;
    const old = d.best[key], last = d.last[key];
    const rec = !old || time < old.time;
    if (rec) d.best[key] = { time, trace: R.trace };
    d.last[key] = time;
    save();
    notePlay('drive');
    $('#drvRide').hidden = true;
    $('#drvTask').textContent = '';
    const vs = last != null ? `<p>Minule ${fmtS(last)}. ${time < last ? 'Byl jsi rychlejší! ⬆️' : time === last ? 'Stejně jako minule.' : 'Příště to bude rychlejší! 💪'}</p>` : '';
    $('#drvEnd').innerHTML = `<div class="drv-photo big" style="background-image:url('${R.car.img}')"></div>
      <h3>🏁 V cíli za ${fmtS(time)}</h3>
      <p>⭐ ${R.stars} z ${GATES} bran správně</p>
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
    const road = e.target.closest('#drvRoad');
    if (road) { const r = road.getBoundingClientRect(); setLane(Math.floor((e.clientX - r.left) / r.width * 3)); }
  });
  document.addEventListener('keydown', e => {
    if ($('#drive').hidden || !R || R.over) return;
    if (e.key === 'ArrowLeft') { e.preventDefault(); setLane(R.lane - 1); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); setLane(R.lane + 1); }
    else if (['1', '2', '3'].includes(e.key)) setLane(+e.key - 1);
  });
})();
