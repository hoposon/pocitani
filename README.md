# Hugovo počítání

Hra na procvičování počítání pro děti: **přes desítku** (8 + 5 = 8 + 2 + 3), sčítání a odčítání do 500,
malá násobilka (volitelně s dělením) a slovní úlohy. Čisté HTML/CSS/JS, bez buildu a bez serveru.
Všechno se ukládá do `localStorage` v zařízení.

## Jak to funguje

- Kolo má tolik příkladů, kolik písmen má **tajné heslo** (4–12 podle nastavení).
- Každý příklad má časový limit. Při chybě nebo vypršení času je **druhý pokus** (s nápovědou),
  potom se ukáže výsledek a **postup, jak to spočítat** (rozklad, desítkové rámečky, 5 × n + …).
- Napoprvé = ⭐⭐ a zlaté písmenko, napodruhé = ⭐ a stříbrné písmenko, nevyšlo = `?` v hesle.
- Na konci se zadá heslo (chybějící písmenka se dají uhodnout) a otevře se dárek. Druh odměny je náhodný:
  - **peníze** do pokladničky (poměrně k hvězdičkám, max. nastavitelné),
  - **minuty YouTube** a **minuty hraní na tabletu** na konto (stejně jako peníze; rodič je v nastavení odečte, když je Hugo vybere),
  - **nálepka** do alba (obyčejná / vzácná / zlatá podle výsledku),
  - **tajný obrázek** (políčka za nevyřešené příklady zůstanou zakrytá, celý obrázek jde do alba),
  - **poukázka** (jen za ≥ 80 % hvězdiček).
- Pokaždé se ukáže, co by dostal, kdyby všechno spočítal napoprvé (u peněz a minut srovnání „Máš / Mohl jsi mít“).
- Všechno (konto, sbírka, statistika) je jen v `localStorage` prohlížeče na tom zařízení: jiné zařízení nebo
  smazání dat prohlížeče = začíná se od nuly.
- Chybné příklady se vracejí v dalších kolech, dokud je nespočítá napoprvé.

## Slovní úlohy

Asi 70 % slovních úloh pochází z předgenerované banky v [word-problems.js](word-problems.js),
zbytek ze šablon v `app.js`. Banka se filtruje podle nastavení (rozsah čísel, řádky násobilky, dělení).
Novou úlohu stačí připsat na konec souboru (`{N}` = jméno dítěte) a ověřit:

```bash
node tools/check-word-problems.js
```

Žádné AI API za běhu, takže na veřejné stránce není žádný klíč.

## Pro rodiče

Ozubené kolečko vpravo nahoře, odemyká se příkladem typu 17 × 13. Najdeš tam:
nastavení obtížnosti, času, odměn, vlastní poukázky a hesla, vyplacení pokladničky a statistiku chyb.

## Lokální spuštění

```bash
python3 -m http.server 8765
```

Pak otevři http://localhost:8765.

## Nasazení

GitHub Pages ze složky rootu větve `main` (statické soubory, žádný build).
