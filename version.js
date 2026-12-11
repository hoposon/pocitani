/* Verze aplikace. Nastavuje tools/bump-version.py (spustit před commitem). */
const APP_VERSION = '2026-12-11 18:30';

// Zobrazit verzi a hlídat, jestli na webu není novější (pak nabídnout načtení).
(() => {
  const fill = () => document.querySelectorAll('[data-app-version]').forEach(e => { e.textContent = APP_VERSION; });
  async function check() {
    try {
      const r = await fetch(`version.js?t=${Date.now()}`, { cache: 'no-store' });
      const m = (await r.text()).match(/^const APP_VERSION = '([^']*)'/m);
      if (!m || !m[1] || m[1] === APP_VERSION || document.getElementById('updateBar')) return;
      const b = document.createElement('button');
      b.id = 'updateBar'; b.type = 'button'; b.className = 'update-bar';
      b.textContent = '🔄 Je nová verze aplikace – klepni pro načtení';
      b.onclick = () => location.reload();
      document.body.appendChild(b);
    } catch { /* offline */ }
  }
  fill();
  check();
  document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
})();
