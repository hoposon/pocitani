// Lokální testovací databáze (jen na tomhle počítači, ostrých dat se nedotkne).
// Smaže lokální D1, založí tabulky a testovací rodinu:
//   rodič: rodic@pocitani.test / testtest (správce), děti Testík a Testička.
// Spuštění: npm run local:reset   (pak npm run local)
import { execFileSync } from 'node:child_process';
import { rmSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const EMAIL = 'rodic@pocitani.test', PASSWORD = 'testtest';
const b64 = buf => Buffer.from(buf).toString('base64');
const ITER = 100000;
const salt = crypto.getRandomValues(new Uint8Array(16));
const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(PASSWORD), 'PBKDF2', false, ['deriveBits']);
const hash = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: ITER }, key, 256);
const pw = `pbkdf2$${ITER}$${b64(salt)}$${b64(hash)}`;
const t = Date.now();

rmSync(new URL('./.wrangler/state', import.meta.url), { recursive: true, force: true });
const wr = (...args) => execFileSync('npx', ['wrangler', 'd1', 'execute', 'pocitani', '--local', ...args], { stdio: 'inherit', cwd: new URL('.', import.meta.url) });
wr('--file=schema.sql');

const sql = `
INSERT INTO families (id, name, created) VALUES (1, 'Testovací rodina', ${t});
INSERT INTO parents (family_id, email, name, pw, is_admin, created) VALUES (1, '${EMAIL}', 'Rodič', '${pw}', 1, ${t});
INSERT INTO children (family_id, name, created) VALUES (1, 'Testík', ${t}), (1, 'Testička', ${t});
INSERT INTO invites (code, created, note) VALUES ('LOKAL-TEST', ${t}, 'lokální test');
`;
const f = join(mkdtempSync(join(tmpdir(), 'pocitani-seed-')), 'seed.sql');
writeFileSync(f, sql);
wr(`--file=${f}`);
console.log(`\nHotovo. Přihlášení: ${EMAIL} / ${PASSWORD}  (pozvánka pro další rodinu: LOKAL-TEST)`);
