// Počítání – API pro rodinné účty (Cloudflare Worker + D1).
// Rodič: e-mail + heslo → token rodiče (30 dní od posledního použití).
// Tablet: rodič ho spáruje s dítětem → token zařízení, kterým tablet ukládá kola a stav.

const PARENT_TTL = 30 * 24 * 3600 * 1000;
const PBKDF2_ITER = 100000;
const MAX_FAILS = 5, LOCK_MS = 10 * 60 * 1000;
const MAX_BODY = 512 * 1024;
const PAYOUT_KINDS = ['money', 'video', 'game'];

class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
const fail = (status, msg) => { throw new HttpError(status, msg); };

/* ---------- pomocné ---------- */
const enc = new TextEncoder();
const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf)));
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const b64url = buf => b64(buf).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const randomToken = (n = 32) => b64url(crypto.getRandomValues(new Uint8Array(n)));
const sha256 = async s => b64(await crypto.subtle.digest('SHA-256', enc.encode(s)));
const now = () => Date.now();
const normEmail = e => String(e || '').trim().toLowerCase();
const str = (v, max = 200) => String(v ?? '').trim().slice(0, max);
const parseJson = s => { try { return s ? JSON.parse(s) : null; } catch { return null; } };

async function pbkdf2(password, salt, iter) {
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  return crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: iter }, key, 256);
}
async function hashPassword(password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return `pbkdf2$${PBKDF2_ITER}$${b64(salt)}$${b64(await pbkdf2(password, salt, PBKDF2_ITER))}`;
}
async function checkPassword(password, stored) {
  const [alg, iter, salt, hash] = String(stored).split('$');
  if (alg !== 'pbkdf2') return false;
  const got = new Uint8Array(await pbkdf2(password, unb64(salt), +iter));
  const want = unb64(hash);
  if (got.length !== want.length) return false;
  let diff = 0;
  for (let i = 0; i < got.length; i++) diff |= got[i] ^ want[i];
  return diff === 0;
}
function validPassword(p) {
  if (typeof p !== 'string' || p.length < 8) fail(400, 'Heslo musí mít aspoň 8 znaků.');
  if (p.length > 200) fail(400, 'Heslo je moc dlouhé.');
}
function validEmail(e) {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) || e.length > 200) fail(400, 'Neplatný e-mail.');
}

/* ---------- přihlášení ---------- */
async function newSession(db, kind, familyId, parentId, childId) {
  const token = randomToken();
  await db.prepare('INSERT INTO sessions (token, kind, family_id, parent_id, child_id, created, used) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .bind(await sha256(token), kind, familyId, parentId ?? null, childId ?? null, now(), now()).run();
  return token;
}

async function auth(req, db, kind) {
  const m = /^Bearer (.+)$/.exec(req.headers.get('Authorization') || '');
  if (!m) fail(401, 'Nejsi přihlášený.');
  const h = await sha256(m[1]);
  const s = await db.prepare('SELECT * FROM sessions WHERE token = ?').bind(h).first();
  if (!s || s.kind !== kind) fail(401, 'Přihlášení vypršelo, přihlas se znovu.');
  if (kind === 'parent' && now() - s.used > PARENT_TTL) {
    await db.prepare('DELETE FROM sessions WHERE token = ?').bind(h).run();
    fail(401, 'Přihlášení vypršelo, přihlas se znovu.');
  }
  if (now() - s.used > 3600 * 1000) await db.prepare('UPDATE sessions SET used = ? WHERE token = ?').bind(now(), h).run();
  s.tokenHash = h;
  return s;
}

async function verifyLogin(db, email, password) {
  const fails = await db.prepare('SELECT * FROM login_fails WHERE email = ?').bind(email).first();
  if (fails && fails.count >= MAX_FAILS && fails.until > now()) fail(429, 'Moc pokusů. Zkus to za 10 minut.');
  const p = await db.prepare('SELECT * FROM parents WHERE email = ?').bind(email).first();
  const ok = p && await checkPassword(password, p.pw);
  if (!ok) {
    const count = fails && fails.until > now() ? fails.count + 1 : 1;
    await db.prepare('INSERT OR REPLACE INTO login_fails (email, count, until) VALUES (?, ?, ?)').bind(email, count, now() + LOCK_MS).run();
    fail(401, 'Špatný e-mail nebo heslo.');
  }
  if (fails) await db.prepare('DELETE FROM login_fails WHERE email = ?').bind(email).run();
  return p;
}

async function childOf(db, s, id) {
  const c = await db.prepare('SELECT * FROM children WHERE id = ? AND family_id = ?').bind(+id, s.family_id).first();
  if (!c) fail(404, 'Dítě nenalezeno.');
  return c;
}

const publicParent = p => ({ id: p.id, email: p.email, name: p.name, isAdmin: !!p.is_admin });
// Starý způsob: výběr čekal, až si ho odečte tablet (applied_at IS NULL). Nové výběry odečítá rovnou server
// ve stavu dítěte, takže tady zbydou jen ty zadané před změnou. Když se oba tablety ozvaly naráz, odečetly
// výběr dvakrát a konto šlo do mínusu.
async function pendingPayouts(db, childId) {
  return (await db.prepare('SELECT id, kind, amount, at FROM payouts WHERE child_id = ? AND applied_at IS NULL ORDER BY id')
    .bind(childId).all()).results;
}
/** Výběry za poslední den (jde je ještě zrušit) a staré čekající. */
async function recentPayouts(db, childId) {
  return (await db.prepare('SELECT id, kind, amount, at, applied_at FROM payouts WHERE child_id = ? AND (applied_at IS NULL OR at > ?) ORDER BY id')
    .bind(childId, now() - 86400000).all()).results.map(p => ({ ...p, pending: p.applied_at === null }));
}
/** Přičte k číslu ve stavu dítěte (záporné = odečte), nikdy pod nulu; posune verzi stavu, aby si to
    zařízení při další synchronizaci sloučila. kind je jen money | video | game (kontroluje se dřív). */
function addToState(db, childId, kind, delta) {
  const path = `$.${kind}`;
  return db.prepare(`UPDATE children SET state = json_set(state, '${path}', max(0, round(coalesce(json_extract(state, '${path}'), 0) + ?, 2))),
      state_at = max(?, state_at + 1) WHERE id = ? AND state IS NOT NULL`).bind(delta, now(), childId);
}
function childFull(c) {
  return { id: c.id, name: c.name, settings: parseJson(c.settings), settingsAt: c.settings_at, state: parseJson(c.state), stateAt: c.state_at };
}

/* ---------- trasy ---------- */
const routes = [];
const route = (method, path, fn) => routes.push({ method, re: new RegExp(`^${path.replace(/:\w+/g, '([^/]+)')}$`), fn });

// --- registrace a přihlášení rodiče ---
route('POST', '/api/register', async ({ db, body }) => {
  const code = str(body.invite, 64), email = normEmail(body.email), family = str(body.family, 80) || 'Rodina';
  validEmail(email); validPassword(body.password);
  const inv = await db.prepare('SELECT * FROM invites WHERE code = ?').bind(code).first();
  if (!inv || inv.used_at) fail(400, 'Pozvánka neplatí nebo už byla použitá.');
  if (await db.prepare('SELECT 1 FROM parents WHERE email = ?').bind(email).first()) fail(400, 'Tenhle e-mail už je registrovaný.');
  const pw = await hashPassword(body.password);
  const fam = await db.prepare('INSERT INTO families (name, created) VALUES (?, ?) RETURNING id').bind(family, now()).first();
  const first = !(await db.prepare('SELECT 1 FROM parents LIMIT 1').first()); // první registrovaný = správce
  const par = await db.prepare('INSERT INTO parents (family_id, email, name, pw, is_admin, created) VALUES (?, ?, ?, ?, ?, ?) RETURNING id')
    .bind(fam.id, email, str(body.name, 80), pw, first ? 1 : 0, now()).first();
  await db.prepare('UPDATE invites SET used_at = ?, family_id = ? WHERE code = ?').bind(now(), fam.id, code).run();
  return { token: await newSession(db, 'parent', fam.id, par.id) };
});

route('POST', '/api/login', async ({ db, body }) => {
  const p = await verifyLogin(db, normEmail(body.email), String(body.password || ''));
  return { token: await newSession(db, 'parent', p.family_id, p.id) };
});

route('POST', '/api/logout', async ({ req, db }) => {
  const s = await auth(req, db, 'parent');
  await db.prepare('DELETE FROM sessions WHERE token = ?').bind(s.tokenHash).run();
  return {};
});

// --- rodina ---
route('GET', '/api/family', async ({ req, db }) => {
  const s = await auth(req, db, 'parent');
  const fam = await db.prepare('SELECT id, name FROM families WHERE id = ?').bind(s.family_id).first();
  const parents = (await db.prepare('SELECT * FROM parents WHERE family_id = ? ORDER BY id').bind(s.family_id).all()).results;
  const children = (await db.prepare('SELECT id, name, summary, state_at FROM children WHERE family_id = ? ORDER BY id').bind(s.family_id).all()).results;
  return {
    family: fam,
    me: publicParent(parents.find(p => p.id === s.parent_id)),
    parents: parents.map(publicParent),
    children: children.map(c => ({ id: c.id, name: c.name, stateAt: c.state_at, summary: parseJson(c.summary) })),
  };
});

route('PUT', '/api/family', async ({ req, db, body }) => {
  const s = await auth(req, db, 'parent');
  const name = str(body.name, 80);
  if (!name) fail(400, 'Vyplň název rodiny.');
  await db.prepare('UPDATE families SET name = ? WHERE id = ?').bind(name, s.family_id).run();
  return {};
});

route('POST', '/api/parents', async ({ req, db, body }) => {
  const s = await auth(req, db, 'parent');
  const email = normEmail(body.email);
  validEmail(email); validPassword(body.password);
  if (await db.prepare('SELECT 1 FROM parents WHERE email = ?').bind(email).first()) fail(400, 'Tenhle e-mail už je registrovaný.');
  await db.prepare('INSERT INTO parents (family_id, email, name, pw, created) VALUES (?, ?, ?, ?, ?)')
    .bind(s.family_id, email, str(body.name, 80), await hashPassword(body.password), now()).run();
  return {};
});

route('DELETE', '/api/parents/:id', async ({ req, db, params }) => {
  const s = await auth(req, db, 'parent');
  if (+params[0] === s.parent_id) fail(400, 'Sám sebe smazat nemůžeš.');
  const p = await db.prepare('SELECT id FROM parents WHERE id = ? AND family_id = ?').bind(+params[0], s.family_id).first();
  if (!p) fail(404, 'Rodič nenalezen.');
  await db.batch([
    db.prepare('DELETE FROM sessions WHERE parent_id = ?').bind(p.id),
    db.prepare('UPDATE payouts SET parent_id = NULL WHERE parent_id = ?').bind(p.id),
    db.prepare('DELETE FROM parents WHERE id = ?').bind(p.id),
  ]);
  return {};
});

route('POST', '/api/password', async ({ req, db, body }) => {
  const s = await auth(req, db, 'parent');
  const p = await db.prepare('SELECT * FROM parents WHERE id = ?').bind(s.parent_id).first();
  if (!await checkPassword(String(body.old || ''), p.pw)) fail(400, 'Současné heslo nesedí.');
  validPassword(body.password);
  await db.batch([
    db.prepare('UPDATE parents SET pw = ? WHERE id = ?').bind(await hashPassword(body.password), p.id),
    db.prepare("DELETE FROM sessions WHERE parent_id = ? AND token != ?").bind(p.id, s.tokenHash),
  ]);
  return {};
});

// --- děti ---
route('POST', '/api/children', async ({ req, db, body }) => {
  const s = await auth(req, db, 'parent');
  const name = str(body.name, 40);
  if (!name) fail(400, 'Vyplň jméno.');
  const settings = body.settings && typeof body.settings === 'object' ? JSON.stringify({ ...body.settings, name }) : null;
  const c = await db.prepare('INSERT INTO children (family_id, name, settings, settings_at, created) VALUES (?, ?, ?, ?, ?) RETURNING id')
    .bind(s.family_id, name, settings, settings ? now() : 0, now()).first();
  return { id: c.id };
});

route('GET', '/api/children/:id', async ({ req, db, params }) => {
  const s = await auth(req, db, 'parent');
  const c = await childOf(db, s, params[0]);
  const rounds = (await db.prepare('SELECT at, data FROM rounds WHERE child_id = ? ORDER BY at DESC LIMIT 100').bind(c.id).all()).results;
  return {
    ...childFull(c),
    summary: parseJson(c.summary),
    rounds: rounds.map(r => ({ at: r.at, ...parseJson(r.data) })),
    payouts: await recentPayouts(db, c.id),
  };
});

route('PUT', '/api/children/:id', async ({ req, db, params, body }) => {
  const s = await auth(req, db, 'parent');
  const c = await childOf(db, s, params[0]);
  const name = str(body.name ?? c.name, 40) || c.name;
  if (body.settings && typeof body.settings === 'object') {
    const settings = JSON.stringify({ ...body.settings, name });
    if (settings.length > MAX_BODY) fail(413, 'Nastavení je moc velké.');
    await db.prepare('UPDATE children SET name = ?, settings = ?, settings_at = ? WHERE id = ?').bind(name, settings, now(), c.id).run();
  } else {
    await db.prepare('UPDATE children SET name = ? WHERE id = ?').bind(name, c.id).run();
  }
  return {};
});

route('DELETE', '/api/children/:id', async ({ req, db, params }) => {
  const s = await auth(req, db, 'parent');
  const c = await childOf(db, s, params[0]);
  await db.batch([
    db.prepare('DELETE FROM sessions WHERE child_id = ?').bind(c.id),
    db.prepare('DELETE FROM rounds WHERE child_id = ?').bind(c.id),
    db.prepare('DELETE FROM payouts WHERE child_id = ?').bind(c.id),
    db.prepare('DELETE FROM children WHERE id = ?').bind(c.id),
  ]);
  return {};
});

route('POST', '/api/children/:id/payout', async ({ req, db, params, body }) => {
  const s = await auth(req, db, 'parent');
  const c = await childOf(db, s, params[0]);
  const amount = Math.round(+body.amount);
  if (!PAYOUT_KINDS.includes(body.kind) || !(amount > 0) || amount > 100000) fail(400, 'Neplatná částka.');
  const have = Number((parseJson(c.state) || {})[body.kind]) || 0;
  const take = Math.min(amount, Math.floor(have));
  if (!(take > 0)) fail(400, 'Na kontě nic není.');
  // odečte rovnou server (atomicky se zápisem výběru); tablety si to sloučí při další synchronizaci
  await db.batch([
    addToState(db, c.id, body.kind, -take),
    db.prepare('INSERT INTO payouts (child_id, kind, amount, parent_id, at, applied_at) VALUES (?, ?, ?, ?, ?, ?)')
      .bind(c.id, body.kind, take, s.parent_id, now(), now()),
  ]);
  return { amount: take };
});

route('DELETE', '/api/children/:id/payout/:pid', async ({ req, db, params }) => {
  const s = await auth(req, db, 'parent');
  const c = await childOf(db, s, params[0]);
  const p = await db.prepare('SELECT * FROM payouts WHERE id = ? AND child_id = ?').bind(+params[1], c.id).first();
  if (!p) return {};
  if (p.applied_at === null) {                     // starý čekající výběr: jen smazat
    await db.prepare('DELETE FROM payouts WHERE id = ? AND applied_at IS NULL').bind(p.id).run();
  } else {
    if (p.at < now() - 86400000) fail(400, 'Výběr starší než den už zrušit nejde.');
    await db.batch([addToState(db, c.id, p.kind, p.amount), db.prepare('DELETE FROM payouts WHERE id = ?').bind(p.id)]);
  }
  return {};
});

// Spárovat tablet s dítětem (dělá rodič přihlášený na tabletu).
route('POST', '/api/children/:id/device', async ({ req, db, params }) => {
  const s = await auth(req, db, 'parent');
  const c = await childOf(db, s, params[0]);
  return { token: await newSession(db, 'device', s.family_id, null, c.id), child: childFull(c) };
});

// --- tablet ---
route('GET', '/api/device', async ({ req, db }) => {
  const s = await auth(req, db, 'device');
  const c = await db.prepare('SELECT * FROM children WHERE id = ?').bind(s.child_id).first();
  if (!c) fail(401, 'Dítě už v účtu není.');
  return childFull(c);
});

// Odemykání (levels.js): kolik „dohraných kol“ (aspoň polovina hvězdiček) má dítě v historii, podle režimu.
// Tablet si to stáhne jednou, při přechodu na odemykání.
route('GET', '/api/device/round-counts', async ({ req, db }) => {
  const s = await auth(req, db, 'device');
  const rows = (await db.prepare('SELECT data FROM rounds WHERE child_id = ?').bind(s.child_id).all()).results;
  const counts = {};
  for (const r of rows) {
    const d = parseJson(r.data) || {};
    const m = /^(\d+)\s*\/\s*(\d+)$/.exec(String(d.hvezdicky || '').trim());
    if (!m || !+m[2] || +m[1] / +m[2] < 0.5) continue;
    const k = str(d.rezim, 60);
    if (k) counts[k] = (counts[k] || 0) + 1;
  }
  return { counts };
});

// Rodič na tabletu zadá heslo, aby se dostal do nastavení.
route('POST', '/api/device/unlock', async ({ req, db, body }) => {
  const s = await auth(req, db, 'device');
  const p = await verifyLogin(db, normEmail(body.email), String(body.password || ''));
  if (p.family_id !== s.family_id) fail(401, 'Špatný e-mail nebo heslo.');
  return { token: await newSession(db, 'parent', p.family_id, p.id) };
});

// Uložení kol a stavu z tabletu. Vrací nové nastavení (pokud se změnilo) a výběry z konta k odečtení.
route('POST', '/api/device/sync', async ({ req, db, body }) => {
  const s = await auth(req, db, 'device');
  const c = await db.prepare('SELECT * FROM children WHERE id = ?').bind(s.child_id).first();
  if (!c) fail(401, 'Dítě už v účtu není.');
  const stmts = [];
  for (const r of (Array.isArray(body.rounds) ? body.rounds : []).slice(0, 300)) {
    if (!r || !r.uid) continue;
    stmts.push(db.prepare('INSERT OR IGNORE INTO rounds (child_id, uid, at, data) VALUES (?, ?, ?, ?)')
      .bind(c.id, str(r.uid, 64), +r.at || now(), JSON.stringify(r.data || {})));
  }
  // Stav dítěte: nový klient posílá baseStateAt (verzi stavu, ze které jeho data vycházejí). Když mezitím
  // uložilo jiné zařízení, stav se nepřepíše; server vrátí svůj stav a zařízení si změny sloučí a pošle znovu.
  // Starý klient (bez baseStateAt) přepisuje jako dřív.
  const versioned = body.baseStateAt !== undefined;
  let stateAt = c.state_at, stateIdx = -1;
  if (body.state && typeof body.state === 'object') {
    stateAt = Math.max(now(), (c.state_at || 0) + 1);
    if (versioned) {
      stateIdx = stmts.length;
      stmts.push(db.prepare('UPDATE children SET state = ?, summary = ?, state_at = ? WHERE id = ? AND state_at = ?')
        .bind(JSON.stringify(body.state), JSON.stringify(body.summary || null), stateAt, c.id, +body.baseStateAt || 0));
    } else {
      stmts.push(db.prepare('UPDATE children SET state = ?, summary = ?, state_at = ? WHERE id = ?')
        .bind(JSON.stringify(body.state), JSON.stringify(body.summary || null), stateAt, c.id));
    }
  }
  let settingsAt = c.settings_at;
  if (body.settings && typeof body.settings === 'object' && +body.settingsAt > c.settings_at) {
    settingsAt = +body.settingsAt;
    const name = str(body.settings.name, 40) || c.name;
    stmts.push(db.prepare('UPDATE children SET name = ?, settings = ?, settings_at = ? WHERE id = ?')
      .bind(name, JSON.stringify(body.settings), settingsAt, c.id));
  }
  const payouts = await pendingPayouts(db, c.id);
  if (payouts.length) {
    stmts.push(db.prepare(`UPDATE payouts SET applied_at = ? WHERE id IN (${payouts.map(() => '?').join(',')})`)
      .bind(now(), ...payouts.map(p => p.id)));
  }
  const res = stmts.length ? await db.batch(stmts) : [];
  const out = { payouts, settingsAt };
  if (versioned) {
    if (stateIdx >= 0 && res[stateIdx].meta.changes === 1) out.stateAt = stateAt;
    else {
      const cur = await db.prepare('SELECT state, state_at FROM children WHERE id = ?').bind(c.id).first();
      out.conflict = true; out.state = parseJson(cur.state); out.stateAt = cur.state_at;
    }
  }
  if (c.settings_at > (+body.knownSettingsAt || 0) && settingsAt === c.settings_at) out.settings = parseJson(c.settings);
  return out;
});

// --- správce (Lukáš) ---
async function admin(req, db) {
  const s = await auth(req, db, 'parent');
  const p = await db.prepare('SELECT is_admin FROM parents WHERE id = ?').bind(s.parent_id).first();
  if (!p || !p.is_admin) fail(403, 'Jen pro správce.');
  return s;
}

route('GET', '/api/admin', async ({ req, db }) => {
  await admin(req, db);
  const families = (await db.prepare(`SELECT f.id, f.name, f.created,
      (SELECT group_concat(email, ', ') FROM parents WHERE family_id = f.id) AS parents,
      (SELECT group_concat(name, ', ') FROM children WHERE family_id = f.id) AS children
    FROM families f ORDER BY f.id`).all()).results;
  const invites = (await db.prepare('SELECT code, note, created, used_at FROM invites ORDER BY created DESC LIMIT 50').all()).results;
  return { families, invites };
});

route('POST', '/api/admin/invite', async ({ req, db, body }) => {
  await admin(req, db);
  const code = randomToken(6);
  await db.prepare('INSERT INTO invites (code, created, note) VALUES (?, ?, ?)').bind(code, now(), str(body.note, 80)).run();
  return { code };
});

route('POST', '/api/admin/password', async ({ req, db, body }) => {
  await admin(req, db);
  const email = normEmail(body.email);
  validPassword(body.password);
  const p = await db.prepare('SELECT id FROM parents WHERE email = ?').bind(email).first();
  if (!p) fail(404, 'Takový e-mail tu není.');
  await db.batch([
    db.prepare('UPDATE parents SET pw = ? WHERE id = ?').bind(await hashPassword(body.password), p.id),
    db.prepare("DELETE FROM sessions WHERE parent_id = ? AND kind = 'parent'").bind(p.id),
    db.prepare('DELETE FROM login_fails WHERE email = ?').bind(email),
  ]);
  return {};
});

/* ---------- vstup ---------- */
function cors(req, env) {
  const origin = req.headers.get('Origin') || '';
  const allowed = String(env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean);
  const h = { 'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS', 'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Max-Age': '86400', Vary: 'Origin' };
  if (allowed.includes(origin)) h['Access-Control-Allow-Origin'] = origin;
  return h;
}

export default {
  async fetch(req, env) {
    const headers = cors(req, env);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { ...headers, 'Content-Type': 'application/json; charset=utf-8' } });
    try {
      const url = new URL(req.url);
      if (url.pathname === '/' || url.pathname === '/api') return json({ ok: true, app: 'pocitani' });
      for (const r of routes) {
        const m = r.method === req.method && r.re.exec(url.pathname);
        if (!m) continue;
        let body = {};
        if (req.method === 'POST' || req.method === 'PUT') {
          const text = await req.text();
          if (text.length > MAX_BODY) fail(413, 'Moc velká data.');
          body = parseJson(text) || {};
        }
        const out = await r.fn({ req, env, db: env.DB, body, params: m.slice(1) });
        return json({ ok: true, ...out });
      }
      return json({ ok: false, error: 'Nenalezeno.' }, 404);
    } catch (e) {
      if (e instanceof HttpError) return json({ ok: false, error: e.message }, e.status);
      console.error(e);
      return json({ ok: false, error: 'Chyba serveru.' }, 500);
    }
  },
};
