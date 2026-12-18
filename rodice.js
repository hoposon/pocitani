// Stránka pro rodiče: přihlášení, rodina, děti, odměny a nastavení každého dítěte.
const TOKEN_KEY = 'pocitani-parent-token';
let token = localStorage.getItem(TOKEN_KEY) || '';
let fam = null, childId = null, child = null;
const app = document.getElementById('app');

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const fmtTime = sec => { sec = Math.max(0, Math.round(sec || 0)); const m = Math.floor(sec / 60), s = sec % 60; return m ? (s ? `${m} min ${s} s` : `${m} min`) : `${s} s`; };
const fmtDate = t => t ? new Date(t).toLocaleString('cs-CZ', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'zatím nikdy';
const call = (path, opt = {}) => api(path, { ...opt, token });
const BANK = {
  money: { icon: '💰', label: 'Pokladnička', fmt: fmtKc, btn: 'Vyplatit', ask: 'Kolik Kč vyplatit (celé koruny)?', toUnits: x => Math.floor(x) },
  video: { icon: '📺', label: 'YouTube', fmt: fmtTime, btn: 'Vybral', ask: 'Kolik minut vybral?', toUnits: x => Math.round(x * 60) },
  game: { icon: '🎮', label: 'Hraní', fmt: fmtTime, btn: 'Vybral', ask: 'Kolik minut vybral?', toUnits: x => Math.round(x * 60) },
};

// Formulář se zpětnou vazbou: chyba se ukáže u formuláře, úspěch volitelnou zprávou.
function onForm(form, fn, okMsg) {
  form.onsubmit = async e => {
    e.preventDefault();
    const out = $('.err', form) || form.appendChild(Object.assign(document.createElement('p'), { className: 'err' }));
    const btn = $('button[type=submit]', form);
    out.className = 'err'; out.textContent = '';
    if (btn) btn.disabled = true;
    try { await fn(Object.fromEntries(new FormData(form))); if (okMsg) { out.className = 'ok'; out.textContent = okMsg; } }
    catch (err) {
      if (err.status === 401 && token) return logout();
      out.textContent = err.message;
    } finally { if (btn) btn.disabled = false; }
  };
}

/* ---------- přihlášení / registrace ---------- */
function renderLogin(tab = location.hash.startsWith('#invite=') ? 'register' : 'login') {
  const invite = decodeURIComponent((location.hash.match(/^#invite=(.+)$/) || [])[1] || '');
  app.innerHTML = `<h1>🧮 Počítání – pro rodiče</h1>
    <div class="tabs2">
      <button class="btn small ${tab === 'login' ? 'btn-primary' : ''}" data-tab="login">Přihlášení</button>
      <button class="btn small ${tab === 'register' ? 'btn-primary' : ''}" data-tab="register">Nová rodina</button>
    </div>
    <div class="settings">${tab === 'login' ? `
      <form id="fLogin"><fieldset><legend>Přihlášení</legend>
        <label>E-mail <input name="email" type="email" autocomplete="username" required></label>
        <label>Heslo <input name="password" type="password" autocomplete="current-password" required></label>
        <button class="btn btn-primary" type="submit">Přihlásit</button>
        <p class="note">Zapomenuté heslo? Napiš Lukášovi, nastaví ti nové.</p>
      </fieldset></form>` : `
      <form id="fReg"><fieldset><legend>Založit rodinný účet</legend>
        <p class="note">Registrace je jen na pozvánku. Kód ti dá Lukáš.</p>
        <label>Kód pozvánky <input name="invite" required value="${esc(invite)}"></label>
        <label>Název rodiny <input name="family" placeholder="např. Novákovi" required></label>
        <label>Tvoje jméno <input name="name" placeholder="např. Táta"></label>
        <label>E-mail <input name="email" type="email" autocomplete="username" required></label>
        <label>Heslo (aspoň 8 znaků) <input name="password" type="password" autocomplete="new-password" minlength="8" required></label>
        <button class="btn btn-primary" type="submit">Založit</button>
      </fieldset></form>`}
    </div>`;
  $$('[data-tab]').forEach(b => b.onclick = () => renderLogin(b.dataset.tab));
  const f = $('#fLogin') || $('#fReg');
  onForm(f, async v => {
    const d = await api(tab === 'login' ? '/api/login' : '/api/register', { method: 'POST', body: v });
    token = d.token; localStorage.setItem(TOKEN_KEY, token);
    if (location.hash) history.replaceState(null, '', location.pathname);
    await load();
  });
}

async function logout() {
  try { if (token) await call('/api/logout', { method: 'POST' }); } catch (e) { /* nevadí */ }
  token = ''; localStorage.removeItem(TOKEN_KEY); fam = null; child = null; childId = null;
  renderLogin('login');
}

/* ---------- hlavní přehled ---------- */
async function load() {
  if (!token) return renderLogin();
  try { fam = await call('/api/family'); }
  catch (e) { if (e.status === 401) return logout(); app.innerHTML = `<p class="err">${esc(e.message)}</p>`; return; }
  if (childId && !fam.children.some(c => c.id === childId)) childId = null;
  if (!childId && fam.children.length) childId = fam.children[0].id;
  child = childId ? await call(`/api/children/${childId}`) : null;
  render();
}

function balance(c, k) {
  // odečíst jen staré čekající výběry; nové už jsou odečtené ve stavu na serveru
  const pend = (c.payouts || []).filter(p => p.kind === k && p.pending !== false).reduce((a, p) => a + (Number(p.amount) || 0), 0);
  const num = v => Number(v) || 0; // stav posílá tablet: vždy jen číslo, nikdy HTML
  return { now: Math.max(0, num((c.state || {})[k]) - pend), total: num((c.state || {})[`${k}Total`]), pend };
}

function render() {
  app.innerHTML = `<h1>🧮 ${esc(fam.family.name)} <span class="spacer"></span>
      <a class="btn small" href="./">Aplikace</a>
      <button class="btn small" id="bLogout">Odhlásit</button></h1>
    <div class="kids">${fam.children.map(c => `<button class="kid ${c.id === childId ? 'active' : ''}" data-kid="${c.id}">
        <b>${esc(c.name)}</b>${(c.summary && c.summary.summary || []).slice(0, 3).map(r => `<div>${esc(r[0])}: ${esc(r[1])}</div>`).join('')}
        <small>Naposledy: ${fmtDate(c.stateAt)}</small></button>`).join('')}
      <form class="kid" id="fKid" style="cursor:auto"><b>+ Přidat dítě</b>
        <input name="name" placeholder="jméno" required style="width:100%;margin:6px 0">
        <button class="btn small" type="submit">Přidat</button></form>
    </div>
    <div id="child">${child ? childHtml() : '<p class="note">Přidej první dítě. Pak se na tabletu v aplikaci otevři „Pro rodiče“ → „Rodinný účet“, přihlas se a vyber ho.</p>'}</div>
    ${familyHtml()}
    ${fam.me.isAdmin ? '<div id="admin"><h2>Správa (jen ty)</h2><p class="note">Načítám…</p></div>' : ''}`;
  $('#bLogout').onclick = logout;
  $$('[data-kid]').forEach(b => b.onclick = async () => { childId = +b.dataset.kid; child = await call(`/api/children/${childId}`); render(); });
  onForm($('#fKid'), async v => { const d = await call('/api/children', { method: 'POST', body: { name: v.name, settings: { ...DEFAULT_SETTINGS, name: v.name } } }); childId = d.id; await load(); });
  if (child) bindChild();
  bindFamily();
  if (fam.me.isAdmin) renderAdmin();
}

/* ---------- dítě ---------- */
function childHtml() {
  const c = child, sum = c.summary || {};
  const banks = Object.entries(BANK).map(([k, b]) => {
    const v = balance(c, k);
    return `<div class="bal">${b.icon} <b>${b.label}: ${b.fmt(v.now)}</b> <span class="note">(celkem ${b.fmt(v.total)})</span>
      <button class="btn small" type="button" data-pay="${k}" ${v.now ? '' : 'disabled'}>${b.btn}</button>
      ${v.pend ? `<span class="pending">čeká na tablet: −${b.fmt(v.pend)}</span>` : ''}</div>`;
  }).join('');
  const pend = (c.payouts || []).map(p => `<li>${BANK[p.kind].icon} −${BANK[p.kind].fmt(p.amount)} (${fmtDate(p.at)}${p.pending === false ? '' : ', čeká na tablet'})
      <button class="btn small" type="button" data-unpay="${p.id}">Zrušit</button></li>`).join('');
  const rounds = c.rounds || [];
  return `<h2>${esc(c.name)} <a class="btn small btn-primary" href="./#pair=${c.id}" target="_blank">▶ Počítat jako ${esc(c.name)} na tomhle zařízení</a></h2>
    <div class="settings">
      <fieldset><legend>Konto odměn</legend>${banks}
        ${pend ? `<p class="note">Poslední výběry (už jsou odečtené, do druhého dne jdou zrušit):</p><ul>${pend}</ul>` : ''}
        ${c.state ? `<p class="note">Stav z tabletu: ${fmtDate(c.stateAt)}</p>` : '<p class="note">Tablet zatím nic neposlal.</p>'}
      </fieldset>
      ${(sum.summary || []).length ? `<fieldset><legend>Přehled</legend><table>${sum.summary.map(r => `<tr><th>${esc(r[0])}</th><td>${esc(r[1])}</td></tr>`).join('')}</table></fieldset>` : ''}
      ${(sum.skills || []).length ? `<fieldset><legend>Co ještě nejde</legend><div class="scroll"><table>
        <tr><th>Dovednost</th><th>Chyb</th><th>Správně</th><th>Krabička</th><th>Umí</th></tr>
        ${sum.skills.map(r => `<tr>${r.map(x => `<td>${esc(x)}</td>`).join('')}</tr>`).join('')}</table></div></fieldset>` : ''}
      <fieldset><legend>Poslední kola</legend>${rounds.length ? `<div class="scroll"><table>
        <tr><th>Kdy</th><th>Režim</th><th>Hvězdičky</th><th>Napoprvé / napodruhé / nevyšlo</th><th>Odměna</th><th>Chyby</th></tr>
        ${rounds.slice(0, 30).map(r => `<tr><td>${esc(r.datum)}</td><td>${esc(r.rezim)}</td><td>${esc(r.hvezdicky)}</td>
          <td>${esc(r.napoprve)} / ${esc(r.napodruhe)} / ${esc(r.nevyslo)}</td><td>${esc(r.odmena)}</td><td>${esc(r.chyby)}</td></tr>`).join('')}
        </table></div>` : '<p class="note">Zatím žádná kola.</p>'}</fieldset>
    </div>
    <h2>Nastavení a odměny pro ${esc(c.name)}</h2>
    <p class="note">Změny se na tablet dostanou, jakmile bude připojený (při otevření aplikace).</p>
    <form id="settingsForm" class="settings">
      <div class="settings-fields"></div>
      <button class="btn btn-primary" type="submit">Uložit nastavení</button>
      <p class="err"></p>
    </form>
    <div class="settings"><fieldset><legend>Smazat dítě</legend>
      <button class="btn btn-danger" type="button" id="bDelKid">Smazat ${esc(c.name)} i se všemi daty</button></fieldset></div>`;
}

function bindChild() {
  const f = $('#settingsForm');
  fillSettingsForm(f, mergeSettings(child.settings || { name: child.name }));
  // odemykání: stav podle dohraných kol z tabletu (a uloženého nastavení rodiče)
  const lv = (child.state || {}).levels, unl = mergeSettings(child.settings).unlocks;
  f.querySelectorAll('[data-lv-status]').forEach(td => {
    const id = td.dataset.lvStatus, counts = (lv || {}).counts || {}, miss = levelMissingText(id, counts);
    td.textContent = !lv ? 'tablet zatím neposlal'
      : levelOpen(id, counts, unl) ? '✓ odemčeno'
      : miss ? `🔒 ${miss}` : '🔒 zamčeno';
  });
  onForm(f, async () => {
    const settings = readSettingsForm(f, mergeSettings(child.settings));
    await call(`/api/children/${childId}`, { method: 'PUT', body: { name: settings.name, settings } });
    child.settings = settings; child.name = settings.name;
    const k = fam.children.find(x => x.id === childId); if (k) k.name = settings.name;
  }, 'Uloženo ✓');
  $$('[data-pay]').forEach(b => b.onclick = async () => {
    const k = b.dataset.pay, bank = BANK[k], v = balance(child, k);
    const ans = prompt(`${bank.ask} Na kontě je ${bank.fmt(v.now)}.`, k === 'money' ? Math.floor(v.now) : Math.round(v.now / 6) / 10);
    if (ans === null) return;
    const amount = Math.min(v.now, bank.toUnits(parseFloat(String(ans).replace(',', '.'))));
    if (!(amount > 0)) return;
    try { await call(`/api/children/${childId}/payout`, { method: 'POST', body: { kind: k, amount } }); await load(); }
    catch (e) { alert(e.message); }
  });
  $$('[data-unpay]').forEach(b => b.onclick = async () => {
    await call(`/api/children/${childId}/payout/${b.dataset.unpay}`, { method: 'DELETE' }); await load();
  });
  $('#bDelKid').onclick = async () => {
    if (prompt(`Opravdu smazat ${child.name}? Smaže se konto, sbírky, statistiky i všechna kola a nejde to vrátit. Napiš jméno pro potvrzení:`) !== child.name) return;
    await call(`/api/children/${childId}`, { method: 'DELETE' }); childId = null; await load();
  };
}

/* ---------- rodina ---------- */
function familyHtml() {
  return `<h2>Rodina</h2><div class="settings">
    <fieldset><legend>Rodiče</legend>
      <table>${fam.parents.map(p => `<tr><td>${esc(p.name) || '–'}</td><td>${esc(p.email)}</td>
        <td>${p.id === fam.me.id ? '(ty)' : `<button class="btn small" type="button" data-delpar="${p.id}">Odebrat</button>`}</td></tr>`).join('')}</table>
      <form class="inline" id="fPar" style="margin-top:10px">
        <label>Jméno <input name="name" placeholder="např. Máma"></label>
        <label>E-mail <input name="email" type="email" required autocomplete="off"></label>
        <label>Heslo <input name="password" type="password" minlength="8" required autocomplete="new-password"></label>
        <button class="btn small" type="submit">Přidat rodiče</button>
      </form>
      <p class="note">Heslo mu pak předej sám, e-mail se neposílá.</p>
    </fieldset>
    <fieldset><legend>Název rodiny</legend>
      <form class="inline" id="fFam"><label><input name="name" value="${esc(fam.family.name)}" required></label>
        <button class="btn small" type="submit">Uložit</button></form>
    </fieldset>
    <fieldset><legend>Změnit moje heslo</legend>
      <form class="inline" id="fPw">
        <label>Současné <input name="old" type="password" required autocomplete="current-password"></label>
        <label>Nové (aspoň 8 znaků) <input name="password" type="password" minlength="8" required autocomplete="new-password"></label>
        <button class="btn small" type="submit">Změnit</button>
      </form>
    </fieldset></div>`;
}

function bindFamily() {
  onForm($('#fPar'), async v => { await call('/api/parents', { method: 'POST', body: v }); await load(); });
  onForm($('#fFam'), async v => { await call('/api/family', { method: 'PUT', body: v }); await load(); });
  onForm($('#fPw'), async v => { await call('/api/password', { method: 'POST', body: v }); $('#fPw').reset(); }, 'Heslo změněno ✓');
  $$('[data-delpar]').forEach(b => b.onclick = async () => {
    if (!confirm('Odebrat tohoto rodiče z rodiny?')) return;
    await call(`/api/parents/${b.dataset.delpar}`, { method: 'DELETE' }); await load();
  });
}

/* ---------- správa ---------- */
async function renderAdmin() {
  const box = $('#admin');
  let d;
  try { d = await call('/api/admin'); } catch (e) { box.innerHTML = `<p class="err">${esc(e.message)}</p>`; return; }
  const link = code => `${location.origin}${location.pathname}#invite=${encodeURIComponent(code)}`;
  box.innerHTML = `<h2>Správa (jen ty)</h2><div class="settings">
    <fieldset><legend>Pozvánky</legend>
      <form class="inline" id="fInv"><label>Pro koho (poznámka) <input name="note" placeholder="např. Petr"></label>
        <button class="btn small" type="submit">Nová pozvánka</button></form>
      <table>${d.invites.map(i => `<tr><td>${esc(i.note) || '–'}</td><td>${i.used_at ? `použitá ${fmtDate(i.used_at)}` : `<span class="code">${esc(link(i.code))}</span>`}</td></tr>`).join('')}</table>
    </fieldset>
    <fieldset><legend>Nastavit heslo jinému rodiči</legend>
      <form class="inline" id="fReset">
        <label>E-mail <input name="email" type="email" required autocomplete="off"></label>
        <label>Nové heslo <input name="password" type="text" minlength="8" required autocomplete="off"></label>
        <button class="btn small" type="submit">Nastavit</button>
      </form>
    </fieldset>
    <fieldset><legend>Rodiny</legend><div class="scroll"><table>
      <tr><th>Rodina</th><th>Rodiče</th><th>Děti</th><th>Od</th></tr>
      ${d.families.map(f => `<tr><td>${esc(f.name)}</td><td>${esc(f.parents)}</td><td>${esc(f.children)}</td><td>${new Date(f.created).toLocaleDateString('cs-CZ')}</td></tr>`).join('')}
    </table></div></fieldset></div>`;
  onForm($('#fInv'), async v => { await call('/api/admin/invite', { method: 'POST', body: v }); await renderAdmin(); });
  onForm($('#fReset'), async v => { await call('/api/admin/password', { method: 'POST', body: v }); $('#fReset').reset(); }, 'Heslo nastaveno ✓ (předej ho dotyčnému)');
}

load();
