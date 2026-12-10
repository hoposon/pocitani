-- Počítání: rodinné účty. Spuštění: npx wrangler d1 execute pocitani --remote --file=schema.sql
CREATE TABLE IF NOT EXISTS families (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  created INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS parents (
  id INTEGER PRIMARY KEY,
  family_id INTEGER NOT NULL REFERENCES families(id),
  email TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL DEFAULT '',
  pw TEXT NOT NULL,                      -- pbkdf2$iterace$sůl$hash (base64)
  is_admin INTEGER NOT NULL DEFAULT 0,
  created INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS children (
  id INTEGER PRIMARY KEY,
  family_id INTEGER NOT NULL REFERENCES families(id),
  name TEXT NOT NULL,
  settings TEXT,                         -- JSON nastavení (odměny, obtížnost…)
  settings_at INTEGER NOT NULL DEFAULT 0,
  state TEXT,                            -- JSON stavu z tabletu (konto, sbírky, statistiky)
  summary TEXT,                          -- JSON {summary, skills} pro stránku rodičů
  state_at INTEGER NOT NULL DEFAULT 0,
  created INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS rounds (
  id INTEGER PRIMARY KEY,
  child_id INTEGER NOT NULL REFERENCES children(id),
  uid TEXT NOT NULL,                     -- id z tabletu, aby se kolo nezapsalo dvakrát
  at INTEGER NOT NULL,
  data TEXT NOT NULL,
  UNIQUE (child_id, uid)
);
CREATE INDEX IF NOT EXISTS rounds_child ON rounds(child_id, at);

CREATE TABLE IF NOT EXISTS payouts (
  id INTEGER PRIMARY KEY,
  child_id INTEGER NOT NULL REFERENCES children(id),
  kind TEXT NOT NULL,                    -- money | video | game
  amount INTEGER NOT NULL,               -- Kč nebo vteřiny
  parent_id INTEGER,
  at INTEGER NOT NULL,
  applied_at INTEGER                     -- kdy si to tablet odečetl
);

CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,                -- SHA-256 tokenu, samotný token se neukládá
  kind TEXT NOT NULL,                    -- parent | device
  family_id INTEGER NOT NULL,
  parent_id INTEGER,
  child_id INTEGER,
  created INTEGER NOT NULL,
  used INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS invites (
  code TEXT PRIMARY KEY,
  created INTEGER NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  used_at INTEGER,
  family_id INTEGER
);

CREATE TABLE IF NOT EXISTS login_fails (
  email TEXT PRIMARY KEY,
  count INTEGER NOT NULL,
  until INTEGER NOT NULL
);
