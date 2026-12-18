/* =========================================================
   RAKETA (Hry s čísly): mise do vesmíru. Každý krok je výpočet a čísla se řídí tím, co se počítá
   (Přes desítku, Sčítání a odčítání, Násobilka), stejně jako v Jízdě.
   1. Cíl: Měsíc, Mars, Jupiter, Saturn, Neptun. Dál se dostane jen s větší nádrží (Hangár).
   2. Stavba: klepnutím přidělá motor, nádrž a kabinu (každý díl má váhu) → kolik váží raketa?
   3. Náklad: naloží věci podle kabiny → kolik váží raketa i s nákladem (u násobilky: n beden po w t).
   4. Palivo: tankuje tlačítky +1 / +5 / +10. Pravidlo je na obrazovce: vzdálenost + váha
      (u násobilky dílky cesty × spotřeba na dílek). Málo paliva = raketa v půlce cesty otočí
      a tankuje se znovu; přesně = bonus. Trochu navíc (do max(5 l, 25 %)) = těžší raketa, o každý
      litr navíc méně prachu; víc = přetížená raketa se neodlepí od rampy a tankuje se znovu.
   5. Odpočet 5–1 a start: zážeh, kouř, raketa se třese a pak zrychluje vzhůru, kamera ji sleduje
      a obloha přejde do vesmíru (asi 5 s, hlasitý řev motoru).
      Let: pohled zezadu za raketou s perspektivou (canvas): hvězdy letí proti raketě, tři dráhy
      se sbíhají k cílové planetě, která se během letu zvětšuje. Proti raketě letí řady tří asteroidů
      s výsledky příkladu, prolétnout tím správným (✨ krystal), špatný = náraz. Mezi příklady letí
      překážky (kometa, stará družice, balvan) v jedné nebo dvou drahách, vždy i v té, kde raketa
      zrovna je: uhnout. Čas na přečtení je driveSec, silnější motor ho o kousek zkrátí.
      Štít ❤️❤️❤️: každý náraz (překážka i špatný asteroid) ubere srdíčko, po třetím raketa vybuchne
      a astronaut se vrátí v záchranném modulu (prach jen za krystaly a uhnutí). První náraz do překážky
      prorazí nádrž: palivo uniká (ručička klesá) a přiletí vesmírná čerpací stanice 🛰️⛽ s výpočtem,
      kolik dotankovat. Správně = opravená nádrž a srdíčko zpátky, špatně = palivo dojde a raketa se vrátí.
   6. Přistání a odměna ✨ hvězdný prach: podle cíle a podílu správných, + náklad, + motor.
   Zvuky: vyrobené přímo v prohlížeči (Web Audio, bez souborů), vypínají se s ostatními zvuky
   v nastavení. Cvaknutí dílu, žuchnutí nákladu, bublání paliva, pípání odpočtu, hukot motoru
   za letu (s lepším motorem vyšší), cinknutí krystalu, rána asteroidu, škytání motoru, když dojde
   palivo, a dosednutí při přistání.
   Hangár: za prach lepší nádrž (další planety), motor (rychlejší let, víc prachu) a kabina (víc nákladu).
   Stav: S.rocket = { kind, dust, up: { tank, motor, cargo }, visited: { moon: 3, … }, best: { kind-dest: ✨ } }.
   Používá app.js (S, save, show, $, $$, pick, shuffle, rnd, esc, SFX, confetti, lim, notePlay, noteDone, gen*).
   ========================================================= */
(function () {
  const KINDS = {
    desitka: { name: 'Přes desítku', gen: () => genDesitka() },
    addsub: { name: 'Sčítání a odčítání', gen: () => genAddSub() },
    mul: { name: 'Násobilka', gen: () => genMul('mul') },
  };
  const DESTS = [
    { id: 'moon', name: 'Měsíc', to: 'na Měsíc', at: 'na Měsíci', e: '🌕', tank: 1, dust: 10, fly: 3 },
    { id: 'mars', name: 'Mars', to: 'na Mars', at: 'na Marsu', e: '🔴', tank: 2, dust: 18, fly: 4 },
    { id: 'jupiter', name: 'Jupiter', to: 'k Jupiteru', at: 'u Jupiteru', e: '🟠', tank: 3, dust: 28, fly: 5 },
    { id: 'saturn', name: 'Saturn', to: 'k Saturnu', at: 'u Saturnu', e: '🪐', tank: 4, dust: 40, fly: 6 },
    { id: 'neptune', name: 'Neptun', to: 'k Neptunu', at: 'u Neptunu', e: '🔵', tank: 5, dust: 55, fly: 7 },
  ];
  const UP = {
    tank: { name: 'Nádrž', icon: '⛽', does: 'Větší nádrž = doletíš na další planetu.',
      levels: ['Malá nádrž', 'Střední nádrž', 'Velká nádrž', 'Obří nádrž', 'Super nádrž'], cost: [0, 25, 60, 120, 200] },
    motor: { name: 'Motor', icon: '🔥', does: 'Silnější motor = letíš rychleji a za každou misi je víc prachu.',
      levels: ['Motor Prskavka', 'Motor Raketka', 'Motor Kometa', 'Motor Blesk'], cost: [0, 30, 70, 140] },
    cargo: { name: 'Kabina', icon: '🧑‍🚀', does: 'Větší kabina uveze víc nákladu = víc prachu.',
      levels: ['Malá kabina', 'Kabina s kufrem', 'Nákladní kabina', 'Vesmírný kamion'], cost: [0, 20, 50, 100] },
  };
  const CARGO = [['🧑‍🚀', 'astronaut'], ['🚙', 'vozítko'], ['🛰️', 'družice'], ['🔭', 'dalekohled'], ['📦', 'zásoby'], ['🌱', 'sazenice'], ['🤖', 'robot']];
  const BOXES = [['📦', 'bedny', 'beden'], ['🛢️', 'sudy', 'sudů'], ['🧪', 'kontejnery', 'kontejnerů']];   // 2–4 / 5+
  const SPEED = [8, 12, 18, 25];          // km/s podle motoru (jen na ukázku)
  let M = null, F = null;

  /* ---------- zvuky (syntetizované, bez souborů; vypínají se s ostatními zvuky v nastavení) ---------- */
  const SND = (() => {
    let buf = null, eng = null;
    const ac = () => {
      if (!S.settings.sound) return null;
      try {
        AC = AC || new (window.AudioContext || window.webkitAudioContext)();
        if (AC.state === 'suspended') AC.resume();
        return AC;
      } catch (e) { return null; }
    };
    const noise = a => {
      if (!buf) {
        buf = a.createBuffer(1, a.sampleRate * 2, a.sampleRate);
        const d = buf.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      }
      const src = a.createBufferSource(); src.buffer = buf; return src;
    };
    const env = (g, t, peak, dur, attack = 0.01) => {
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(peak, t + attack);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    };
    /** Tón s klouzáním výšky f1 → f2. */
    function tone(f1, f2, dur, type = 'sine', peak = 0.2, delay = 0) {
      const a = ac(); if (!a) return;
      const t = a.currentTime + delay, o = a.createOscillator(), g = a.createGain();
      o.type = type; o.frequency.setValueAtTime(f1, t);
      if (f2 !== f1) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
      env(g, t, peak, dur); o.connect(g).connect(a.destination); o.start(t); o.stop(t + dur + 0.05);
    }
    /** Šum přes filtr (rána, syčení, svist). */
    function hiss(freq, q, dur, peak = 0.3, delay = 0, type = 'bandpass', f2 = 0) {
      const a = ac(); if (!a) return;
      const t = a.currentTime + delay, src = noise(a), f = a.createBiquadFilter(), g = a.createGain();
      f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
      if (f2) f.frequency.exponentialRampToValueAtTime(f2, t + dur);
      env(g, t, peak, dur, 0.005); src.connect(f).connect(g).connect(a.destination); src.start(t); src.stop(t + dur + 0.05);
    }
    return {
      clank() { hiss(2600, 5, 0.07, 0.3); tone(190, 95, 0.16, 'square', 0.07); tone(1250, 1180, 0.14, 'triangle', 0.07, 0.02); },
      thud() { tone(150, 55, 0.24, 'sine', 0.4); hiss(500, 1, 0.08, 0.15); },
      glug(n = 1) { for (let i = 0; i < n; i++) tone(240 + Math.random() * 90, 480 + Math.random() * 160, 0.08, 'sine', 0.2, i * 0.085); },
      drain() { tone(520, 110, 0.6, 'sine', 0.14); hiss(900, 1, 0.6, 0.12, 0, 'lowpass', 180); },
      beep(hi) { tone(hi ? 1320 : 880, hi ? 1320 : 880, hi ? 0.45 : 0.14, 'square', 0.07); },
      ignite() { hiss(250, 0.7, 1.6, 0.5, 0, 'lowpass', 1400); tone(60, 110, 1.4, 'sawtooth', 0.08); },
      /** Start: hlasitý řev motoru na dur s (zesílí, drží, na konci přejde do hukotu za letu). */
      roar(dur) {
        const a = ac(); if (!a) return;
        const t = a.currentTime;
        const mk = (type, freq, q, peak, f2) => {
          const src = noise(a), f = a.createBiquadFilter(), g = a.createGain();
          src.loop = true; f.type = type; f.Q.value = q;
          f.frequency.setValueAtTime(freq, t); if (f2) f.frequency.exponentialRampToValueAtTime(f2, t + dur);
          g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + 1.1);
          g.gain.setValueAtTime(peak, t + dur - 0.8); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
          src.connect(f).connect(g).connect(a.destination); src.start(t); src.stop(t + dur + 0.05);
        };
        mk('lowpass', 180, 0.8, 0.9, 700);        // dunění
        mk('bandpass', 900, 0.6, 0.25, 2200);     // syčení plamene
        mk('highpass', 3500, 0.5, 0.06);          // praskání
        const o = a.createOscillator(), og = a.createGain();
        o.type = 'sawtooth'; o.frequency.setValueAtTime(32, t); o.frequency.exponentialRampToValueAtTime(70, t + dur);
        og.gain.setValueAtTime(0.0001, t); og.gain.exponentialRampToValueAtTime(0.18, t + 1); og.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(og).connect(a.destination); o.start(t); o.stop(t + dur + 0.05);
      },
      crystal() { [1568, 2093, 2637].forEach((f, i) => tone(f, f, 0.35, 'sine', 0.13, i * 0.06)); tone(3136, 3136, 0.5, 'triangle', 0.04, 0.14); },
      crash() { hiss(320, 0.8, 0.5, 0.7, 0, 'lowpass', 70); tone(95, 38, 0.4, 'sine', 0.45); },
      whoosh() { hiss(500, 2, 0.45, 0.14, 0, 'bandpass', 2600); },
      explode() { hiss(700, 0.5, 2.2, 0.95, 0, 'lowpass', 50); tone(90, 22, 1.5, 'sine', 0.7); hiss(3200, 0.7, 0.5, 0.35); hiss(1500, 1, 1.2, 0.3, 0.25, 'bandpass', 200); },
      leak() { hiss(4200, 3, 0.9, 0.12, 0, 'bandpass', 2500); },
      buy() { [784, 988, 1175].forEach((f, i) => tone(f, f, 0.12, 'triangle', 0.12, i * 0.07)); hiss(5000, 2, 0.3, 0.1, 0.18); },
      /** Hukot motoru za letu; silnější motor hučí výš. */
      engineStart(level) {
        const a = ac(); if (!a || eng) return;
        const t = a.currentTime, src = noise(a); src.loop = true;
        const f = a.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 280 + level * 110;
        const o = a.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 40 + level * 7;
        const og = a.createGain(); og.gain.value = 0.25;
        const g = a.createGain();
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.16, t + 1);
        src.connect(f).connect(g); o.connect(og).connect(f); g.connect(a.destination);
        src.start(t); o.start(t);
        eng = { src, o, g, f, base: f.frequency.value };
      },
      /** Krátké zesílení (krystal = přidá plyn). */
      engineKick() {
        if (!eng || !AC) return;
        const t = AC.currentTime;
        eng.f.frequency.cancelScheduledValues(t);
        eng.f.frequency.setValueAtTime(eng.base * 2.2, t);
        eng.f.frequency.setTargetAtTime(eng.base, t + 0.1, 0.25);
      },
      engineStop(fade = 0.5) {
        if (!eng || !AC) { eng = null; return; }
        const t = AC.currentTime, e = eng; eng = null;
        e.g.gain.cancelScheduledValues(t);
        e.g.gain.setValueAtTime(Math.max(0.0001, e.g.gain.value), t);
        e.g.gain.exponentialRampToValueAtTime(0.0001, t + fade);
        e.src.stop(t + fade + 0.05); e.o.stop(t + fade + 0.05);
      },
      /** Dochází palivo: motor škytá a zhasne. */
      sputter() {
        if (!eng || !AC) return;
        const t = AC.currentTime, g = eng.g.gain;
        g.cancelScheduledValues(t);
        for (let i = 0; i < 6; i++) g.setValueAtTime(i % 2 ? 0.02 : 0.16, t + i * 0.14);
        const e = eng; eng = null;
        g.setValueAtTime(0.02, t + 0.84); g.exponentialRampToValueAtTime(0.0001, t + 1.1);
        e.src.stop(t + 1.2); e.o.stop(t + 1.2);
      },
    };
  })();

  const st = () => {
    const r = S.rocket = S.rocket || {};
    r.kind = KINDS[r.kind] ? r.kind : 'desitka';
    // stav přichází i ze serveru (synchronizace): vždy jen celá čísla v rozsahu, nikdy text do HTML
    const int = (v, lo, hi) => Math.min(hi, Math.max(lo, Math.floor(Number(v)) || lo));
    r.dust = int(r.dust, 0, 1e7);
    const u = r.up || {};
    r.up = Object.fromEntries(Object.keys(UP).map(k => [k, int(u[k], 1, UP[k].levels.length)]));
    const vis = r.visited || {};
    r.visited = Object.fromEntries(DESTS.filter(d => vis[d.id]).map(d => [d.id, int(vis[d.id], 0, 1e6)]));
    r.best = r.best && typeof r.best === 'object' ? r.best : {};
    return r;
  };
  const dilku = n => `${n} ${n === 1 ? 'dílek' : n >= 2 && n <= 4 ? 'dílky' : 'dílků'}`;
  const sum = a => a.reduce((x, y) => x + y, 0);
  const readSec = () => Math.min(20, Math.max(4, S.settings.driveSec || 8));
  const rows = () => { const r = (S.settings.mulRows || []).filter(x => x > 1 && x <= 10); return r.length ? r : [2, 3, 4, 5]; };
  const opTxt = t => `${t.a} ${t.op === '-' ? '−' : t.op} ${t.b}`;
  function wrongs(res, mul) {
    const c = new Set();
    const add = v => { if (Number.isInteger(v) && v >= 0 && v !== res) c.add(v); };
    if (mul) { add(res + mul); add(res - mul); }
    [1, -1, 2, -2, 10, -10].forEach(x => add(res + x));
    return shuffle([...c]).slice(0, 2);
  }
  const head = (title, score = '') => { $('#rktHead').innerHTML = title; $('#rktScore').innerHTML = score; };
  let atMenu = false;
  const box = html => { atMenu = false; $('#rktBox').innerHTML = html; $('#rktBox').hidden = false; $('#rktFly').hidden = true; };

  /* ---------- kosmodrom: výběr počítání a cíle ---------- */
  function openRocket() {
    stopFly();
    const om = $('#orderModal'); if (om) om.hidden = true;
    show('rocket');
    menu();
  }
  function menu() {
    const r = st();
    M = null;
    head('🚀 Kosmodrom', `✨ ${r.dust}`);
    box(`<div class="rkt-top"><span class="rkt-dust">✨ Hvězdný prach: <b>${r.dust}</b></span>
        <button class="btn" type="button" data-rkt="hangar">🛠️ Hangár</button></div>
      <h3>🔢 Co budeš počítat?</h3>
      <div class="row-btns">${Object.entries(KINDS).map(([k, x]) =>
        `<button class="btn${k === r.kind ? ' btn-primary' : ''}" type="button" data-rkt-kind="${k}">${x.name}</button>`).join('')}</div>
      <h3>🪐 Kam poletíš?</h3>
      <div class="rkt-dests">${DESTS.map((d, i) => {
        const ok = r.up.tank >= d.tank, v = r.visited[d.id];
        return `<button class="rkt-dest${ok ? '' : ' locked'}" type="button" data-rkt-go="${i}"${ok ? '' : ' disabled'}>
          <span class="rkt-planet">${d.e}</span><b>${d.name}</b>
          <small>${ok ? `odměna až ✨ ${d.dust}` : `🔒 potřebuješ: ${UP.tank.levels[d.tank - 1]}`}</small>
          ${v ? `<small class="rkt-been">✓ byl jsi tu ${v}×</small>` : ''}</button>`;
      }).join('')}</div>
      <p class="note">Postav raketu, nalož náklad, spočítej palivo a leť! Za každou misi dostaneš hvězdný prach a v Hangáru si koupíš lepší díly.</p>`);
    atMenu = true;
  }

  /* ---------- hangár ---------- */
  function hangar() {
    const r = st();
    head('🛠️ Hangár', `✨ ${r.dust}`);
    box(`<div class="rkt-top"><span class="rkt-dust">✨ Hvězdný prach: <b>${r.dust}</b></span>
        <button class="btn" type="button" data-rkt="menu">🚀 Zpátky na kosmodrom</button></div>
      <div class="rkt-hangar">${Object.entries(UP).map(([k, u]) => {
        const lv = r.up[k], next = u.levels[lv], cost = u.cost[lv];
        return `<div class="rkt-up"><div class="rkt-up-ico">${u.icon}</div>
          <div><b>${u.name}: ${u.levels[lv - 1]}</b> <small>(${lv}/${u.levels.length})</small><p class="note">${u.does}</p>
          ${next ? `<button class="btn${r.dust >= cost ? ' btn-primary' : ''}" type="button" data-rkt-buy="${k}"${r.dust >= cost ? '' : ' disabled'}>Koupit ${next} za ✨ ${cost}</button>`
            : '<p>⭐ Nejlepší, co existuje!</p>'}</div></div>`;
      }).join('')}</div>`);
  }
  function buy(k) {
    const r = st(), u = UP[k], lv = r.up[k], cost = u.cost[lv];
    if (!u.levels[lv] || r.dust < cost) return;
    r.dust -= cost; r.up[k] = lv + 1;
    save(); SND.buy(); SND.clank(); confetti(40);
    hangar();
    $('#rktBox').insertAdjacentHTML('afterbegin', `<p class="msg good">🎉 Máš ${u.levels[lv]}!${k === 'tank' && DESTS[lv] ? ` Teď doletíš ${DESTS[lv].to} ${DESTS[lv].e}` : ''}</p>`);
  }

  /* ---------- mise: čísla podle toho, co se počítá ---------- */
  function makeMission(kind, di) {
    const r = st(), d = DESTS[di], nItems = r.up.cargo;
    for (let g = 0; g < 400; g++) {
      if (kind === 'mul') {
        const dist = Math.min(10, [2, 3, 4, 5, 6][di] + rnd(0, 2));
        const parts = [rnd(2, 5), rnd(2, 5), rnd(1, 4)];
        const [e, few, many] = pick(BOXES), n = 1 + nItems, w = rnd(2, 5), nm = n <= 4 ? few : many;
        const c = pick(rows());
        return { kind, di, d, dist, parts, rw: sum(parts), box: { e, nm, n, w }, cw: n * w, burn: c, need: dist * c };
      }
      const big = kind === 'addsub' && lim().addSubMax > 20;
      const max = big ? Math.min(100, lim().addSubMax) : 20;
      const dist = big ? [10, 15, 20, 30, 40][di] + rnd(0, 5) : [3, 4, 5, 6, 7][di];
      const parts = big ? [rnd(3, 9), rnd(3, 9), rnd(2, 6)] : [rnd(1, 3), rnd(1, 3), rnd(1, 2)];
      const items = shuffle(CARGO).slice(0, nItems).map(([e, nm]) => ({ e, nm, w: big ? rnd(2, 9) : (Math.random() < 0.35 ? 2 : 1) }));
      const rw = sum(parts), cw = sum(items.map(x => x.w)), need = dist + rw + cw;
      if (need > max) continue;
      if (kind === 'desitka' && need <= 10) continue;          // palivo vždy přes desítku
      return { kind, di, d, dist, parts, rw, items, cw, need };
    }
    return null;
  }

  function startMission(di) {
    const r = st(), m = makeMission(r.kind, di);
    if (!m) return;
    M = { ...m, ok: 0, total: 0, step: 'build', built: 0, loaded: 0, fuel: 0, tries: 0, fuelExact: false, crystals: 0 };
    build();
  }
  /** Raketa z dílů, které už jsou přidělané (odspodu motor, nádrž, kabina). */
  function rocketPic(n, cargo = '') {
    const parts = [
      ['cab', UP.cargo.icon, UP.cargo.levels[st().up.cargo - 1], M.parts[2]],
      ['tank', UP.tank.icon, UP.tank.levels[st().up.tank - 1], M.parts[1]],
      ['motor', UP.motor.icon, UP.motor.levels[st().up.motor - 1], M.parts[0]],
    ];
    return `<div class="rkt-build">${n >= 3 ? '<div class="rkt-nose"></div>' : ''}${parts.map(([c, ic, nm, w], i) =>
      (3 - i <= n ? `<div class="rkt-part ${c}">${ic} ${nm} <b>${w} t</b>${c === 'cab' && cargo ? `<span class="rkt-load">${cargo}</span>` : ''}</div>` : '')).join('')}
      ${n >= 1 ? '<div class="rkt-fins"></div>' : ''}<div class="rkt-pad"></div></div>`;
  }
  const scoreTxt = () => `${M.d.e} ${M.d.name}<br><small>✓ ${M.ok} z ${M.total}</small>`;

  /** Otázka se třemi odpověďmi; po odpovědi zavolá next(správně?). */
  function ask(q, expr, res, unit, next, mul) {
    const opts = shuffle([res, ...wrongs(res, mul)]);
    return `<div class="rkt-q"><p>${q}</p><div class="rkt-expr">${expr} = <span class="q">?</span></div>
      <div class="row-btns">${opts.map(n => `<button class="btn rkt-ans" type="button" data-rkt-ans="${n}">${n} ${unit}</button>`).join('')}</div></div>`;
  }
  function answer(btn) {
    if (!M || M.answered) return;
    M.answered = true;
    const n = +btn.dataset.rktAns, ok = n === M.res;
    M.total++; if (ok) M.ok++;
    btn.classList.add(ok ? 'ok' : 'bad');
    if (!ok) $$('[data-rkt-ans]').forEach(b => { if (+b.dataset.rktAns === M.res) b.classList.add('ok'); });
    (ok ? SFX.ok : SFX.wrong)();
    const msg = $('#rktMsg');
    msg.className = `msg ${ok ? 'good' : 'bad'}`;
    msg.textContent = ok ? pick(['✓ Správně!', '✓ Přesně tak!', '✓ Výborně, inženýre!']) : `Správně je ${M.res} ${M.unit}. Nevadí, letíme dál.`;
    setTimeout(() => { if (M) { M.answered = false; M.after(); } }, ok ? 900 : 2000);
  }

  /* ---------- 2. stavba ---------- */
  function build() {
    M.step = 'build';
    head(`🔧 Stavba rakety ${M.d.to}`, scoreTxt());
    const left = ['motor', 'tank', 'cab'].slice(M.built);
    const names = { motor: [UP.motor.icon, UP.motor.levels[st().up.motor - 1], M.parts[0]], tank: [UP.tank.icon, UP.tank.levels[st().up.tank - 1], M.parts[1]], cab: [UP.cargo.icon, UP.cargo.levels[st().up.cargo - 1], M.parts[2]] };
    if (M.built < 3) {
      box(`<p class="msg" id="rktMsg">Klepni na díly a postav raketu: nejdřív motor, pak nádrž a nahoru kabinu.</p>
        <div class="rkt-stage">${rocketPic(M.built)}
          <div class="rkt-shelf">${left.map((c, i) => `<button class="rkt-part ${c}${i ? ' later' : ''}" type="button" data-rkt-part="${c}"${i ? ' disabled' : ''}>${names[c][0]} ${names[c][1]} <b>${names[c][2]} t</b></button>`).join('')}</div></div>`);
      return;
    }
    M.res = M.rw; M.unit = 't';
    M.after = () => cargo();
    box(`<p class="msg" id="rktMsg">Raketa stojí! Než naložíme, musíme vědět, kolik váží.</p>
      <div class="rkt-stage">${rocketPic(3)}
        ${ask('Kolik váží celá raketa?', `${M.parts.join(' t + ')} t`, M.rw, 't')}</div>`);
  }
  function attach() { M.built++; SND.clank(); build(); }

  /* ---------- 3. náklad ---------- */
  function cargoTxt() {
    if (M.kind === 'mul') return M.box.e.repeat(Math.min(M.box.n, 5));
    return M.items.slice(0, M.loaded).map(x => x.e).join('');
  }
  function cargo() {
    M.step = 'cargo';
    head(`📦 Nakládání ${M.d.to}`, scoreTxt());
    if (M.kind === 'mul') {
      const b = M.box;
      M.res = M.cw; M.unit = 't';
      M.after = () => fuel();
      box(`<p class="msg" id="rktMsg">Do kabiny se vejdou ${b.n} ${b.nm}, každý kus váží ${b.w} t.</p>
        <div class="rkt-stage">${rocketPic(3, b.e.repeat(Math.min(b.n, 5)))}
          ${ask(`Kolik váží celý náklad (${b.n} ${b.nm} po ${b.w} t)?`, `${b.n} × ${b.w} t`, M.cw, 't', null, b.w)}</div>`);
      return;
    }
    if (M.loaded < M.items.length) {
      box(`<p class="msg" id="rktMsg">Naklepej náklad do kabiny.</p>
        <div class="rkt-stage">${rocketPic(3, cargoTxt())}
          <div class="rkt-shelf">${M.items.map((x, i) => i < M.loaded ? '' :
            `<button class="rkt-item" type="button" data-rkt-item="${i}"><span>${x.e}</span>${x.nm} <b>${x.w} t</b></button>`).join('')}</div></div>`);
      return;
    }
    M.res = M.rw + M.cw; M.unit = 't';
    M.after = () => fuel();
    box(`<p class="msg" id="rktMsg">Naloženo! Teď celková váha, podle ní se tankuje.</p>
      <div class="rkt-stage">${rocketPic(3, cargoTxt())}
        ${ask('Kolik váží raketa i s nákladem?', `${M.rw} t + ${M.items.map(x => x.w).join(' t + ')} t`, M.res, 't')}</div>`);
  }
  function load() { M.loaded++; SND.thud(); cargo(); }

  /* ---------- 4. palivo ---------- */
  function rule() {
    return M.kind === 'mul'
      ? `Do cíle je <b>${dilku(M.dist)}</b> cesty. Raketa s nákladem spálí <b>${M.burn} l</b> na každý dílek.<br>Paliva potřebuješ: <b>dílky × litry na dílek</b>.`
      : `Do cíle je <b>${dilku(M.dist)}</b> cesty a raketa s nákladem váží <b>${M.rw + M.cw} t</b>.<br>Paliva potřebuješ: <b>vzdálenost + váha</b> (litrů).`;
  }
  function fuel(note = '') {
    M.step = 'fuel';
    head(`⛽ Tankování ${M.d.to}`, scoreTxt());
    const cap = Math.max(10, Math.ceil(M.need * 1.6 / 10) * 10);
    M.cap = cap;
    box(`<p class="msg${note ? ' bad' : ''}" id="rktMsg">${note || 'Spočítej, kolik paliva je potřeba, a natankuj přesně tolik.'}</p>
      <div class="rkt-stage">${rocketPic(3, M.kind === 'mul' ? M.box.e.repeat(Math.min(M.box.n, 5)) : cargoTxt())}
        <div class="rkt-fuel"><p class="rkt-rule">${rule()}</p>
          <div class="rkt-tankrow"><div class="rkt-tank"><i id="rktTankFill"></i><span id="rktLitres">0 l</span></div>
            <div class="rkt-pump">${[-1, 1, 5, 10].map(n => `<button class="btn" type="button" data-rkt-fuel="${n}">${n > 0 ? '+' : '−'}${Math.abs(n)} l</button>`).join('')}
              <button class="btn" type="button" data-rkt-fuel="0">Vylít</button></div></div>
          <button class="btn btn-primary rkt-go" type="button" data-rkt="launch">🚀 Natankováno, startujeme!</button></div></div>`);
    showFuel();
  }
  function addFuel(n) {
    M.fuel = n === 0 ? 0 : Math.max(0, Math.min(M.cap, M.fuel + n));
    if (n === 0) SND.drain(); else if (n < 0) SND.glug(1); else SND.glug(n >= 10 ? 4 : n >= 5 ? 2 : 1);
    showFuel();
  }
  function showFuel() {
    $('#rktLitres').textContent = `${M.fuel} l`;
    $('#rktTankFill').style.height = `${Math.round(M.fuel / M.cap * 100)}%`;
  }
  function launch() {
    if (!M || M.fuel <= 0) { $('#rktMsg').className = 'msg bad'; $('#rktMsg').textContent = 'Nádrž je prázdná! Natankuj palivo.'; return; }
    M.tries++;
    const exact = M.fuel === M.need;
    if (M.tries === 1) { M.total++; if (exact) { M.ok++; M.fuelExact = true; } }
    M.short = M.fuel < M.need;
    M.extra = M.fuel - M.need;
    if (M.extra > maxOver()) { strain(); return; }
    countdown();
  }
  /** Kolik litrů navíc ještě raketa unese (pak je přetížená). */
  const maxOver = () => Math.max(5, Math.round(M.need * 0.25));
  const fuelHint = () => (M.kind === 'mul' ? `${M.dist} × ${M.burn}` : `${M.dist} + ${M.rw + M.cw}`);
  /** Přetížená raketa: motor zařve, raketa se třese, ale neodlepí se. */
  function strain() {
    const b = $('#rktBox .rkt-build'); if (b) b.classList.add('strain');
    $$('#rktBox button').forEach(x => { x.disabled = true; });
    $('#rktMsg').className = 'msg'; $('#rktMsg').textContent = '🔥 Zážeh… motor řve, ale raketa se ani nehne!';
    SND.roar(1.9);
    setTimeout(() => {
      if (!M || M.step !== 'fuel') return;
      SFX.fail();
      fuel(`🏋️ Raketa je přetížená! S ${M.fuel} l paliva je moc těžká a motor ji neodlepil od rampy. Upusť palivo a spočítej ještě jednou: ${fuelHint()}.`);
    }, 2000);
  }

  /* ---------- 5. odpočet, start a let ---------- */
  const LAUNCH_SEC = 5.2;
  let L = null;                            // běžící start
  function countdown() {
    head(`🚀 Start ${M.d.to}`, scoreTxt());
    box(`<div class="rkt-launch" id="rktLaunch">
        <div class="rkt-world" id="rktWorld"><div class="rkt-sky"></div>
          <span class="rkt-cloud" style="left:8%;bottom:120%">☁️</span><span class="rkt-cloud" style="left:62%;bottom:180%">☁️</span>
          <span class="rkt-cloud" style="left:30%;bottom:260%">☁️</span><span class="rkt-cloud" style="left:75%;bottom:330%">☁️</span>
          <div class="rkt-ground"></div><div class="rkt-tower"></div></div>
        <div class="rkt-lift" id="rktLift">${rocketPic(3)}<div class="rkt-plume" id="rktPlume"></div></div>
        <div class="rkt-smoke" id="rktSmoke"></div>
        <div class="rkt-count" id="rktCount">5</div></div>`);
    let n = 5;
    const tick = () => {
      if (!M || $('#rocket').hidden) return;
      if (--n > 0) { $('#rktCount').textContent = n; SND.beep(false); setTimeout(tick, 700); return; }
      $('#rktCount').textContent = 'START! 🔥'; SND.beep(true);
      launch3();
    };
    SND.beep(false); setTimeout(tick, 700);
  }
  /** Zážeh a stoupání: raketa se třese, pak zrychluje nahoru; když je v půlce, jede za ní kamera. */
  function launch3() {
    SND.roar(LAUNCH_SEC + 0.6);
    const smoke = $('#rktSmoke');
    smoke.innerHTML = Array.from({ length: 14 }, (_, i) =>
      `<i style="left:${(50 + (Math.random() - 0.5) * 70).toFixed(0)}%;animation-delay:${(i * 0.09).toFixed(2)}s;--dx:${((Math.random() - 0.5) * 160).toFixed(0)}px"></i>`).join('');
    L = { t: 0, last: 0 };
    const step = ts => {
      if (!L || !M || $('#rocket').hidden) { L = null; return; }
      const dt = L.last ? Math.min(0.1, (ts - L.last) / 1000) : 0;
      L.last = ts; L.t += dt;
      const box = $('#rktLaunch'); if (!box) { L = null; return; }
      const H = box.clientHeight, t = L.t, IGN = 1.3;
      const s = t < IGN ? 0 : 60 * Math.pow(t - IGN, 2.4);          // uletěná výška v px, zrychluje
      const follow = H * 0.32, rise = Math.min(s, follow), cam = Math.max(0, s - follow);
      const shake = t < IGN + 1 ? (Math.random() - 0.5) * (t < IGN ? 3 + t * 3 : 6) : (Math.random() - 0.5) * 2;
      $('#rktLift').style.transform = `translate(calc(-50% + ${shake.toFixed(1)}px), ${(-rise).toFixed(1)}px)`;
      $('#rktPlume').style.transform = `scaleY(${(t < 0.25 ? t * 2 : Math.min(2.6, 0.6 + t * 0.6)).toFixed(2)})`;
      $('#rktWorld').style.transform = `translateY(${cam.toFixed(1)}px)`;
      $('#rktSmoke').style.transform = `translateY(${cam.toFixed(1)}px)`;
      box.style.setProperty('--space', Math.min(1, cam / (H * 2.2)).toFixed(3));
      if (t > 0.6) $('#rktCount').style.opacity = Math.max(0, 1 - (t - 0.6) * 1.5).toFixed(2);
      if (t >= LAUNCH_SEC) { L = null; fly(); return; }
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  /* --- let v perspektivě: z = vzdálenost před raketou (0 = raketa), Z0 = kde se objeví --- */
  const Z0 = 10, ZC = 1.15, LANE_W = 0.27;          // šířka dráhy u rakety (podíl šířky)
  const OBST = ['☄️', '🛰️', '🪨', '🛸'];
  function view() {
    const sp = $('#rktSpace'), W = sp.clientWidth, H = sp.clientHeight;
    return { W, H, hY: H * 0.28, yc: H * 0.84, lw: W * LANE_W };
  }
  const pOf = z => ZC / (z + ZC);
  /** Věc ve vzdálenosti z v dráze lane: kotva dole uprostřed, zmenšená perspektivou (čísla o něco větší). */
  function place(v, z, lane, k = 1) {
    const p = pOf(z), x = v.W / 2 + (lane - 1) * v.lw * p, y = v.hY + (v.yc - v.hY) * p;
    return `left:${x.toFixed(1)}px;top:${y.toFixed(1)}px;transform:translate(-50%,-100%) scale(${(Math.pow(p, 0.75) * k).toFixed(3)});z-index:${Math.round(500 - z * 40)}`;
  }

  function fly() {
    if (!M) return;
    const lv = st().up.motor;
    $('#rktBox').hidden = true; $('#rktFly').hidden = false;
    $('#rktRocks').innerHTML = '';
    $('#rktPlanet').textContent = M.d.e; $('#rktPlanet').hidden = false;
    F = { wave: -1, waves: M.short ? Math.max(1, Math.floor(M.d.fly / 2)) : M.d.fly, lane: 1, row: null, obs: [], t: 0, last: 0,
      nextAt: 0.8, landing: null, raf: 0, dist: 0, speed: 1 + 0.35 * (lv - 1),
      travel: Math.max(3.5, readSec() - (lv - 1) * 0.5),
      stars: Array.from({ length: 160 }, () => ({ x: (Math.random() - 0.5) * 6, y: (Math.random() - 0.5) * 4, z: 0.1 + Math.random() * 3 })) };
    M.dodged = M.dodged || 0; M.hits = M.hits || 0;
    Object.assign(F, { hp: 3, leak: false, leakL: 0, stationDue: false, station: null, st: null, stView: null, refuel: null, paused: false, stQ: null });
    if (!$('#rktHp')) $('#rktSpace .rkt-hud').insertAdjacentHTML('beforeend', '<span id="rktHp"></span><span id="rktFuelHud"></span>');
    const old = $('#rktStation'); if (old) old.remove();
    updateHp();
    setLane(1);
    SND.engineStart(lv);
    flyMsg(M.short ? '' : `Leť ${M.d.to}! Prolétni asteroidem se správným výsledkem ✨ a vyhýbej se překážkám.`);
    F.raf = requestAnimationFrame(frame);
  }
  function stopFly() { if (F && F.raf) cancelAnimationFrame(F.raf); F = null; L = null; SND.engineStop(0.4); }
  const flyMsg = (t, cls = '') => { const m = $('#rktFlyMsg'); m.className = `msg ${cls}`; m.textContent = t; };
  function setLane(l) {
    if (!F) return;
    F.lane = Math.max(0, Math.min(2, l));
    $('#rktShip').style.left = `${50 + (F.lane - 1) * LANE_W * 100}%`;
  }
  /** Další řada asteroidů s výsledky; po ní přiletí překážky (ne po poslední). */
  function nextRow() {
    F.wave++;
    if (F.wave >= F.waves) { F.row = null; endFlight(); return; }
    const t = KINDS[M.kind].gen();
    const nums = shuffle([{ n: t.result, ok: true }, ...wrongs(t.result, t.op === '×' ? t.a : 0).map(n => ({ n, ok: false }))]);
    F.row = { t, nums, z: Z0, done: false, arrive: F.t + F.travel };
    $('#rktTask').innerHTML = `${opTxt(t)} = <span class="q">?</span>`;
    $('#rktChoices').innerHTML = nums.map(x => x.n).sort((a, b) => a - b).map(n => `<span class="drv-chip">${n}</span>`).join('');
    $('#rktProg').textContent = `☄️ ${F.wave + 1} / ${F.waves}`;
  }
  /** Překážky: vždy v dráze, kde raketa je, u dalekých cílů někdy ještě v jedné (nikdy ve všech třech). */
  function spawnObstacles() {
    const lanes = [F.lane];
    if (M.di >= 2 || Math.random() < 0.3) lanes.push(pick([0, 1, 2].filter(l => l !== F.lane)));
    lanes.forEach(l => F.obs.push({ lane: l, z: Z0, e: pick(OBST), done: false, spin: Math.random() * 360 }));
  }
  function frame(ts) {
    if (!F || $('#rocket').hidden) { stopFly(); return; }
    const dt = F.last ? Math.min(0.1, (ts - F.last) / 1000) : 0;
    F.last = ts;
    if (F.paused) { draw(); F.raf = requestAnimationFrame(frame); return; }   // stanice / výbuch
    F.t += dt;
    const vz = Z0 / F.travel;                         // rychlost přibližování (z za s)
    F.dist += vz * dt;
    if (F.leak) F.leakL += dt * 2.5;
    // plán: řada → po ní překážky → za půl cesty další řada; po proražení nádrže nejdřív stanice
    if (!F.row && !F.station && F.landing === null && F.t >= F.nextAt) {
      if (F.stationDue) {                              // stanice přiletí, až zmizí poslední překážka
        if (!F.obs.length) {
          F.stationDue = false; F.station = { z: Z0, docked: false };
          flyMsg('🛰️⛽ Vpředu je vesmírná čerpací stanice. Zastavíme a opravíme nádrž!', 'good');
        }
      } else { nextRow(); if (!F) return; }
    }
    const sn = F.station;
    if (sn) {
      sn.z -= vz * dt;
      if (!sn.docked && sn.z <= 1.3) { sn.docked = true; dock(); draw(); F.raf = requestAnimationFrame(frame); return; }
      if (sn.z < -ZC * 0.8) { F.station = null; F.nextAt = F.t + 0.6; }
    }
    const rw = F.row;
    if (rw) {
      rw.z = rw.done ? rw.z - vz * dt : Z0 * Math.max(0, rw.arrive - F.t) / F.travel;
      if (!rw.done && rw.z <= 0) {
        rw.done = true; hit(rw);
        if (F.dead) { draw(); F.raf = requestAnimationFrame(frame); return; }
        if (F.wave + 1 < F.waves) { spawnObstacles(); F.nextAt = F.t + F.travel * 0.55; } else F.nextAt = F.t + 1;
      }
      if (rw.done && rw.z < -ZC * 0.7) F.row = null;
    }
    for (const o of F.obs) {
      o.z -= vz * dt; o.spin += dt * 90;
      if (!o.done && o.z <= 0) {
        o.done = true;
        if (o.lane === F.lane) {
          o.gone = true; M.hits++;
          SND.crash();
          const s = $('#rktShip'); s.classList.remove('bump'); void s.offsetWidth; s.classList.add('bump');
          if (damage()) break;
          if (!F.leak && !M.short) {
            F.leak = true; F.stationDue = true; F.stQ = stationTask(); SND.leak();
            flyMsg(`💥 Bum! Do ${o.e} jsi narazil a prorazil nádrž, uniká palivo! Míříme k čerpací stanici.`, 'bad');
          } else flyMsg(`💥 Bum! Do ${o.e} jsi narazil. Uhni, když letí proti tobě!`, 'bad');
        } else { M.dodged++; SND.whoosh(); }
      }
    }
    F.obs = F.obs.filter(o => o.z > -ZC * 0.7 && !o.gone);
    if (F.landing !== null) {
      F.landing += dt;
      if (F.landing >= 2.4) { SND.engineStop(1.2); stopFly(); SND.thud(); land(); return; }
    }
    draw();
    F.raf = requestAnimationFrame(frame);
  }
  /** Vesmír na canvas: hvězdy letí proti raketě, tři dráhy se sbíhají k planetě na obzoru. */
  function drawSpace(v, dt) {
    const cv = $('#rktCanvas'), dpr = window.devicePixelRatio || 1, { W, H, hY } = v;
    if (!W || !H) return;
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
    const g = cv.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const bg = g.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#03051a'); bg.addColorStop(0.3, '#0b1240'); bg.addColorStop(1, '#1a0f3d');
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    const neb = g.createRadialGradient(W / 2, hY, 0, W / 2, hY, W * 0.6);
    neb.addColorStop(0, 'rgba(120,90,255,.28)'); neb.addColorStop(1, 'rgba(120,90,255,0)');
    g.fillStyle = neb; g.fillRect(0, 0, W, H);
    // hvězdy: čím blíž, tím rychlejší a delší čára
    const sp = F.speed * (F.landing !== null ? Math.max(0.15, 1 - F.landing / 2) : 1);
    g.lineCap = 'round';
    for (const st of F.stars) {
      st.z -= dt * 0.9 * sp;
      if (st.z <= 0.05) { st.z = 3; st.x = (Math.random() - 0.5) * 6; st.y = (Math.random() - 0.5) * 4; }
      const pr = z => [W / 2 + st.x / z * W * 0.12, hY + st.y / z * H * 0.14];
      const [x1, y1] = pr(st.z), [x2, y2] = pr(st.z + 0.06 * sp);
      if (x1 < -20 || x1 > W + 20 || y1 < -20 || y1 > H + 20) continue;
      const a = Math.min(1, 1.2 - st.z / 3);
      g.strokeStyle = `rgba(255,255,255,${a.toFixed(2)})`; g.lineWidth = Math.max(1, 2.2 - st.z);
      g.beginPath(); g.moveTo(x2, y2); g.lineTo(x1, y1); g.stroke();
    }
    // dráhy: okraje jako zářící čáry, po nich běží světla (rychlost letu)
    const pB = (H - hY) / (v.yc - hY);
    g.lineWidth = 2;
    [-1.5, -0.5, 0.5, 1.5].forEach(b => {
      const outer = Math.abs(b) > 1;
      g.strokeStyle = outer ? 'rgba(0,229,255,.55)' : 'rgba(0,229,255,.22)';
      g.beginPath(); g.moveTo(W / 2, hY); g.lineTo(W / 2 + b * v.lw * pB, H); g.stroke();
      for (let j = 0; j < 12; j++) {
        const z = ((j * 1.2 - F.dist) % 14.4 + 14.4) % 14.4 - 0.8, p = pOf(z);
        if (p > pB) continue;
        g.fillStyle = outer ? 'rgba(120,240,255,.9)' : 'rgba(120,240,255,.5)';
        g.beginPath(); g.arc(W / 2 + b * v.lw * p, hY + (v.yc - hY) * p, Math.max(1, 4 * p), 0, Math.PI * 2); g.fill();
      }
    });
  }
  function draw() {
    const v = view(), dt = F.lastDraw ? Math.min(0.1, (F.t - F.lastDraw)) : 0;
    F.lastDraw = F.t;
    drawSpace(v, dt);
    const rw = F.row, tb = $('#rktTimer');
    const fade = z => Math.max(0, Math.min(1, (Z0 + 0.2 - z) / 1.5));
    $('#rktRocks').innerHTML = (rw ? rw.nums.map((x, i) => x.gone ? '' :
      `<span class="rkt-rock${rw.done ? ' past' : ''}" data-lane="${i}" style="${place(v, rw.z, i)};opacity:${((rw.done ? 0.5 : 1) * fade(rw.z)).toFixed(2)}">${x.n}</span>`).join('') : '') +
      F.obs.map(o => `<span class="rkt-obs" style="${place(v, o.z, o.lane, 1.1)};opacity:${fade(o.z).toFixed(2)}"><i style="rotate:${o.spin.toFixed(0)}deg">${o.e}</i></span>`).join('') +
      (F.station ? `<span class="rkt-obs rkt-stn" style="${place(v, Math.max(0.2, F.station.z), 1, 1.6)};opacity:${fade(F.station.z).toFixed(2)}">🛰️<i>⛽</i></span>` : '');
    tb.style.width = `${rw && !rw.done ? Math.max(0, Math.min(1, (rw.arrive - F.t) / F.travel)) * 100 : 0}%`;
    $('#rktSpeed').textContent = `${SPEED[st().up.motor - 1]} km/s`;
    const fh = $('#rktFuelHud');
    if (fh) {
      const pr = progNow();
      const lvl = F.stView !== null ? F.stView
        : F.refuel ? F.refuel.N * Math.max(0, 1 - (pr - F.refuel.p0) / Math.max(0.05, 1 - F.refuel.p0))
          : Math.max(F.leak && F.stQ ? F.stQ.R : 0, M.fuel - M.need * pr - F.leakL);   // uniká jen do stavu, který ukáže stanice
      fh.textContent = `⛽ ${Math.round(lvl)} l${F.leak ? ' 💧' : ''}`;
      fh.className = F.leak ? 'leak' : '';
    }
    $('#rktShip').classList.toggle('leak', !!F.leak);
    // cílová planeta na obzoru roste, jak se blíží; při přistání zaplní obrazovku
    const prog = Math.min(1, (F.wave + (rw && rw.done ? 1 : 0.5)) / Math.max(1, F.waves));
    const k = F.landing !== null ? 0.45 + Math.pow(Math.min(1, F.landing / 2.4), 2) * 3.2 : 0.12 + prog * 0.3;
    const pl = $('#rktPlanet');
    pl.style.top = `${(v.hY + (F.landing !== null ? Math.min(1, F.landing / 2.4) * v.H * 0.25 : 0)).toFixed(1)}px`;
    pl.style.transform = `translate(-50%, -50%) scale(${k.toFixed(3)})`;
  }
  function hit(rw) {
    const x = rw.nums[F.lane], t = rw.t;
    M.total++;
    x.gone = true;
    if (x.ok) {
      M.ok++; M.crystals++;
      SND.crystal(); SND.engineKick(); flyMsg(`✨ ${opTxt(t)} = ${t.result} · krystal!`, 'good');
      const s = $('#rktShip'); s.classList.remove('boost'); void s.offsetWidth; s.classList.add('boost');
    } else {
      SND.crash(); flyMsg(`💥 Au! ${opTxt(t)} = ${t.result}`, 'bad');
      const s = $('#rktShip'); s.classList.remove('bump'); void s.offsetWidth; s.classList.add('bump');
      if (damage()) return;
    }
    SND.whoosh();
  }
  const progNow = () => Math.min(1, Math.max(0, (F.wave + (F.row && F.row.done ? 1 : F.row ? 0.5 : 1)) / Math.max(1, F.waves)));
  function updateHp() {
    const el = $('#rktHp'); if (!el || !F) return;
    el.textContent = '❤️'.repeat(Math.max(0, F.hp)) + '🖤'.repeat(Math.max(0, 3 - F.hp));
  }
  /** Náraz: ubere srdíčko štítu; po posledním raketa vybuchne. Vrací true, když vybuchla. */
  function damage() {
    F.hp--; updateHp();
    if (F.hp > 0) return false;
    boom();
    return true;
  }
  function boom() {
    F.paused = true; F.dead = true;
    SND.engineStop(0.05); SND.explode();
    const s = $('#rktShip');
    s.insertAdjacentHTML('beforeend', '<b class="rkt-blast">💥</b>' + Array.from({ length: 14 }, (_, i) => {
      const a = i / 14 * Math.PI * 2, r = 90 + Math.random() * 90;
      return `<b class="rkt-deb" style="--dx:${(Math.cos(a) * r).toFixed(0)}px;--dy:${(Math.sin(a) * r).toFixed(0)}px">${pick(['🔩', '⚙️', '🔥', '✨', '💨'])}</b>`;
    }).join(''));
    s.classList.add('boom');
    $('#rktSpace').classList.add('flash');
    flyMsg('💥 BUM! Tři nárazy byly na štít moc a raketa vybuchla!', 'bad');
    $('#rktTask').innerHTML = ''; $('#rktChoices').innerHTML = '';
    setTimeout(() => {
      s.classList.remove('boom'); $$('.rkt-blast, .rkt-deb', s).forEach(x => x.remove());
      $('#rktSpace').classList.remove('flash');
      stopFly();
      if (M) abort('boom');
    }, 2600);
  }
  /** Úloha u čerpací stanice: kolik dotankovat (čísla podle počítání). */
  function stationTask() {
    if (M.kind === 'mul') {
      const k = Math.min(10, Math.max(2, F.waves - F.wave + rnd(0, 2))), b = M.burn;
      return { txt: `Do cíle zbývá ještě <b>${dilku(k)}</b> cesty a na každý spálíš <b>${b} l</b>. Z nádrže skoro všechno vyteklo.`,
        q: 'Kolik litrů natankuješ?', expr: `${k} × ${b}`, res: k * b, R: 0, N: k * b, mul: b };
    }
    let N, R;
    if (M.kind === 'desitka') { N = rnd(11, 18); R = rnd(N % 10 + 1, 9); }
    else {
      const max = lim().addSubMax > 20 ? Math.min(100, lim().addSubMax) : 20;
      N = rnd(Math.min(10, max), max); R = rnd(1, N - 2);
    }
    return { txt: `V nádrži zbývá už jen <b>${R} l</b>, ale do cíle potřebuješ ještě <b>${N} l</b>.`,
      q: 'Kolik litrů musíš dotankovat?', expr: `${N} − ${R}`, res: N - R, R, N, mul: 0 };
  }
  function dock() {
    F.paused = true;
    const q = F.st = F.stQ || stationTask();
    F.stView = q.R; F.leak = false;
    SND.engineStop(0.6); SND.thud();
    const opts = shuffle([q.res, ...wrongs(q.res, q.mul)]);
    $('#rktSpace').insertAdjacentHTML('beforeend', `<div class="rkt-station" id="rktStation">
      <h3>🛰️⛽ Vesmírná čerpací stanice</h3><p>${q.txt}</p><p><b>${q.q}</b></p>
      <div class="rkt-expr">${q.expr} = ?</div>
      <div class="row-btns">${opts.map(n => `<button class="btn" type="button" data-rkt-st="${n}">${n} l</button>`).join('')}</div></div>`);
  }
  function stationAnswer(v) {
    const q = F && F.st; if (!q) return;
    F.st = null; M.total++;
    const el = $('#rktStation'); if (el) el.remove();
    if (v === q.res) {
      M.ok++;
      F.hp = Math.min(3, F.hp + 1); updateHp();
      F.stView = null; F.leakL = 0; F.refuel = { N: q.N, p0: progNow() };
      SND.glug(5); SFX.ok();
      flyMsg(`✓ ${q.expr} = ${q.res}. Nádrž je opravená a natankovaná, štít dobitý ❤️. Letíme dál!`, 'good');
      SND.engineStart(st().up.motor);
      F.paused = false; F.last = 0;
      return;
    }
    SFX.wrong();
    M.stRes = q.res;
    flyMsg(`✗ ${q.expr} = ${q.res}. Natankoval jsi jen ${v} l…`, 'bad');
    F.stView = Math.max(0, q.R + Math.min(v, q.res));
    setTimeout(() => {
      if (!F) return;
      flyMsg('⛽ Palivo došlo, raketa se musí vrátit na Zemi.', 'bad');
      SND.engineStart(st().up.motor); SND.sputter();
      setTimeout(() => { stopFly(); if (M) abort('dry'); }, 1300);
    }, 1500);
  }
  const krystal = n => (n === 1 ? 'krystal' : n >= 2 && n <= 4 ? 'krystaly' : 'krystalů');
  /** Konec mise bez přistání (výbuch nebo prázdná nádrž): prach jen za krystaly a uhnutí. */
  function abort(kind) {
    const r = st(), boomed = kind === 'boom';
    const dust = M.crystals * 2 + (M.dodged || 0);
    r.dust += dust;
    save();
    notePlay('rocket');
    head(boomed ? '💥 Raketa vybuchla' : '⛽ Došlo palivo', `✨ ${r.dust}`);
    box(`<div class="rkt-end"><div class="rkt-landed rkt-pod">🌍<span>🪂</span></div>
      <h3>${boomed ? 'Raketa vybuchla, ale astronaut se zachránil v modulu a na padáku se snesl na Zemi.' : 'Palivo došlo a raketa se musela vrátit na Zemi.'}</h3>
      <p>✓ ${M.ok} z ${M.total} výpočtů správně · ✨ ${M.crystals} ${krystal(M.crystals)} z asteroidů</p>
      <p>${boomed ? 'Štít vydrží jen dva nárazy. Uhýbej překážkám a leť asteroidem se správným výsledkem.'
        : `U čerpací stanice bylo potřeba natankovat ${M.stRes} l.`}</p>
      <p class="rkt-gain">Záchranný modul přivezl: <b>+${dust} ✨</b> · celkem ✨ ${r.dust}</p>
      <div class="row-btns"><button class="btn btn-primary" type="button" data-rkt-go="${M.di}">Zkusit znovu 🔁</button>
        <button class="btn" type="button" data-rkt="hangar">🛠️ Hangár</button>
        <button class="btn" type="button" data-rkt="menu">🪐 Jiný cíl</button>
        <button class="btn" type="button" data-go="games">Jiná hra</button></div></div>`);
    SFX.fail();
    M = null;
  }
  function endFlight() {
    $('#rktTask').innerHTML = ''; $('#rktChoices').innerHTML = ''; $('#rktProg').textContent = '';
    if (M.short) {
      SND.sputter();
      stopFly();
      setTimeout(() => SFX.fail(), 900);
      setTimeout(() => { if (M) fuel(`⛽ Došlo palivo v půlce cesty, raketa se vrátila na Zemi! Natankoval jsi ${M.fuel} l. Spočítej ještě jednou: ${fuelHint()}.`); }, 200);
      return;
    }
    flyMsg(`${M.d.e} ${M.d.name} je na dohled, přistáváme!`, 'good');
    F.obs = []; F.stationDue = false;
    F.landing = 0;
  }

  /* ---------- 6. přistání a odměna ---------- */
  function land() {
    const r = st(), d = M.d, lv = r.up.motor;
    const share = M.total ? M.ok / M.total : 0;
    const load = M.kind === 'mul' ? M.box.n : M.items.length;
    const heavy = Math.max(0, M.extra || 0);             // litry navíc = těžší raketa = méně prachu
    const dust = Math.max(1, Math.round((d.dust * share + load * 2 + (M.fuelExact ? 3 : 0) + (M.dodged || 0) - heavy) * (1 + 0.2 * (lv - 1))));
    r.dust += dust;
    r.visited[d.id] = (r.visited[d.id] || 0) + 1;
    const key = `${M.kind}-${d.id}`, best = r.best[key] || 0;
    if (dust > best) r.best[key] = dust;
    save();
    notePlay('rocket');
    if (share >= 0.5) noteDone('rocket');
    const next = DESTS[r.up.tank], cost = UP.tank.cost[r.up.tank];
    head(`${d.e} Přistání ${d.at}`, `✨ ${r.dust}`);
    box(`<div class="rkt-end"><div class="rkt-landed">${d.e}<span>🚀</span></div>
      <h3>Přistál jsi ${d.at}! 🎉</h3>
      <p>✓ ${M.ok} z ${M.total} výpočtů správně · ✨ ${M.crystals} ${krystal(M.crystals)} z asteroidů</p>
      ${M.dodged || M.hits ? `<p>🛰️ Překážkám ses vyhnul ${M.dodged}×${M.hits ? `, narazil jsi ${M.hits}×` : ' a ani jednou nenarazil! 👏'}</p>` : ''}
      <p>${M.fuelExact ? '⛽ Palivo přesně na litr! +3 ✨' : heavy ? `⛽ Natankoval jsi o ${heavy} l víc, raketa byla těžší: −${heavy} ✨. Přesně na litr by bylo +3 ✨.` : '⛽ Napodruhé už paliva bylo dost.'}</p>
      <p class="rkt-gain">Hvězdný prach: <b>+${dust} ✨</b>${lv > 1 ? ` (motor +${(lv - 1) * 20} %)` : ''} · celkem ✨ ${r.dust}</p>
      ${dust > best && best ? '<p class="rec">🏆 Nejvíc prachu z téhle cesty!</p>' : ''}
      ${next && r.dust >= cost ? `<p class="msg good">🛠️ Máš dost prachu na nový díl v Hangáru (${UP.tank.levels[r.up.tank]}). Pak doletíš ${next.to} ${next.e}</p>` : ''}
      <div class="row-btns"><button class="btn btn-primary" type="button" data-rkt-go="${M.di}">Letět znovu 🔁</button>
        <button class="btn" type="button" data-rkt="hangar">🛠️ Hangár</button>
        <button class="btn" type="button" data-rkt="menu">🪐 Jiný cíl</button>
        <button class="btn" type="button" data-go="games">Jiná hra</button></div></div>`);
    SFX.reward(); confetti(80);
    M = null;
  }

  /* ---------- menu her: prach na dlaždici ---------- */
  window.rocketMenu = () => {
    const el = $('#rktBest'); if (!el) return;
    const r = S.rocket;
    if (!r) { el.textContent = ''; return; }
    const x = st();
    el.textContent = x.dust || Object.keys(x.visited).length ? `✨ ${x.dust} · 🪐 ${Object.keys(x.visited).length} z ${DESTS.length}` : '';
  };
  window.openRocket = openRocket;
  // ✖ během mise nebo v Hangáru vrací do Kosmodromu (hlavní stránky Rakety), teprve odtud do seznamu her
  document.addEventListener('click', e => {
    if (!e.target.closest('#rocket .game-head [data-go="games"]') || (atMenu && !F)) return;
    e.stopPropagation(); e.preventDefault();
    openRocket();
  }, true);

  /* ---------- ovládání ---------- */
  document.addEventListener('click', e => {
    if ($('#rocket').hidden) return;
    const a = e.target.closest('[data-rkt]');
    if (a) {
      const k = a.dataset.rkt;
      if (k === 'hangar') hangar(); else if (k === 'menu') menu(); else if (k === 'launch') launch();
      return;
    }
    const kd = e.target.closest('[data-rkt-kind]');
    if (kd) { st().kind = kd.dataset.rktKind; save(); menu(); return; }
    const go = e.target.closest('[data-rkt-go]');
    if (go) { startMission(+go.dataset.rktGo); return; }
    const b = e.target.closest('[data-rkt-buy]');
    if (b) { buy(b.dataset.rktBuy); return; }
    if (!M) return;
    if (e.target.closest('[data-rkt-part]')) { attach(); return; }
    if (e.target.closest('[data-rkt-item]')) { load(); return; }
    const an = e.target.closest('[data-rkt-ans]');
    if (an) { answer(an); return; }
    const fu = e.target.closest('[data-rkt-fuel]');
    if (fu) { addFuel(+fu.dataset.rktFuel); return; }
    if (!F) return;
    const sb = e.target.closest('[data-rkt-st]');
    if (sb) { stationAnswer(+sb.dataset.rktSt); return; }
    if (F.paused) return;
    if (e.target.closest('#rktLeft')) { setLane(F.lane - 1); return; }
    if (e.target.closest('#rktRight')) { setLane(F.lane + 1); return; }
    const sp = e.target.closest('#rktSpace');
    if (sp) { const r = sp.getBoundingClientRect(); setLane(Math.floor((e.clientX - r.left) / r.width * 3)); }
  });
  document.addEventListener('keydown', e => {
    if ($('#rocket').hidden || !F || F.paused) return;
    if (e.key === 'ArrowLeft') { e.preventDefault(); setLane(F.lane - 1); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); setLane(F.lane + 1); }
    else if (['1', '2', '3'].includes(e.key)) setLane(+e.key - 1);
  });
})();
