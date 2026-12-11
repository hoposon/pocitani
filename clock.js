/* =========================================================
   HODINY: ciferník, české názvy časů, generování úloh a vysvětlení.
   Úroveň 1: celé a půl (slovy), 2: + čtvrt a tři čtvrtě (slovy), 3: po 5 minutách, digitálně 0:00–23:55.
   rev = obrácená úloha: čas je napsaný a vybírá se ze čtyř ciferníků.
   Používá z app.js: rnd, pick, shuffle.
   ========================================================= */
const CLOCK = (() => {
  const NOM = ['dvanáct', 'jedna', 'dvě', 'tři', 'čtyři', 'pět', 'šest', 'sedm', 'osm', 'devět', 'deset', 'jedenáct', 'dvanáct'];
  const ACC = ['dvanáct', 'jednu', 'dvě', 'tři', 'čtyři', 'pět', 'šest', 'sedm', 'osm', 'devět', 'deset', 'jedenáct', 'dvanáct'];
  const ORD = ['dvanácté', 'první', 'druhé', 'třetí', 'čtvrté', 'páté', 'šesté', 'sedmé', 'osmé', 'deváté', 'desáté', 'jedenácté', 'dvanácté'];
  const h12 = h => ((h - 1 + 120) % 12) + 1;   // 0–23 → 1–12 (jak to ukazuje ciferník)

  /** Čas česky slovy (m 0/15/30/45). */
  function words(h, m) {
    h = h12(h);
    const nx = h12(h + 1);
    if (m === 0) return h === 1 ? 'jedna hodina' : `${NOM[h]} ${h <= 4 ? 'hodiny' : 'hodin'}`;
    if (m === 15) return `čtvrt na ${ACC[nx]}`;
    if (m === 30) return `půl ${ORD[nx]}`;
    return `tři čtvrtě na ${ACC[nx]}`;
  }
  const digital = (h, m) => `${h}:${String(m).padStart(2, '0')}`;
  const label = (lvl, h, m) => (lvl === 3 ? digital(h, m) : words(h, m));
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

  function svg(h, m, small = false) {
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

  /** Úloha: { lvl, rev, h, m, right, opts: [[h, m] ×4] }. */
  function make(lvl, rev) {
    const h = lvl === 3 ? rnd(0, 23) : rnd(1, 12);
    const ms = lvl === 1 ? [0, 30] : lvl === 2 ? [0, 15, 30, 45] : [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55];
    const m = pick(ms);
    const other = () => pick(ms.filter(x => x !== m));
    // typické záměny: o hodinu vedle (půl třetí × půl čtvrté), jiné minuty, prohozené ručičky,
    // u 24 hodin ráno × odpoledne (4:30 × 16:30) – jen když se ukazuje ciferník a ptáme se na čas
    const cand = [[h + 1, m], [h - 1, m], [h, other()], [h + 1, other()], [h - 1, other()]];
    if (lvl === 3 && m / 5 !== h % 12) cand.push([m / 5, (h % 12) * 5]);
    const norm = ([ch, cm]) => [lvl === 3 ? (ch + 24) % 24 : h12(ch), cm];
    const opts = [[h, m]];
    const clash = c => opts.some(o => (rev ? sameFace(o, c) : label(lvl, ...o) === label(lvl, ...c)));
    if (lvl === 3 && !rev) { const c = norm([h + 12, m]); if (!clash(c)) opts.push(c); }
    for (const c of shuffle(cand).map(norm)) { if (opts.length === 4) break; if (!clash(c)) opts.push(c); }
    while (opts.length < 4) { const c = norm([rnd(0, 23), pick(ms)]); if (!clash(c)) opts.push(c); }
    return { lvl, rev, h, m, right: digital(h, m), opts: shuffle(opts) };
  }

  /** Vysvětlení, proč je to tenhle čas. */
  function why(lvl, h, m) {
    const fh = h12(h), nx = h12(fh + 1);
    const minute = m === 0 ? 'velká ručička ukazuje nahoru na 12' : m === 30 ? 'velká ručička ukazuje dolů na 6'
      : m === 15 ? 'velká ručička ukazuje na 3' : m === 45 ? 'velká ručička ukazuje na 9' : `velká ručička je na ${m / 5}, to je ${m} minut`;
    const hour = m === 0 ? `malá ručička na ${fh}` : `malá ručička je mezi ${fh} a ${nx}`;
    let tail;
    if (lvl === 3) {
      tail = h >= 13 ? `Po poledni se k hodinám přičítá 12: ${fh} + 12 = ${h}, takže je ${digital(h, m)}.`
        : h === 0 ? `O půlnoci se počítá od nuly, takže je ${digital(h, m)}.` : `Je ${digital(h, m)}.`;
    } else {
      tail = `Je ${words(h, m)}${m === 0 ? '' : `, to je ${digital(fh, m)}`}.`;
    }
    return `${minute[0].toUpperCase()}${minute.slice(1)}, ${hour}. ${tail}`;
  }

  return { words, digital, label, dayPart, svg, make, why, h12 };
})();
