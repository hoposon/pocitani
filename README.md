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
  - **čas na YouTube** a **čas na hraní** na konto (výchozí max. 1 minuta za kolo, počítá se po 5 vteřinách; rodič čas v nastavení odečte, když ho Hugo vybere),
  - **skládačka**: dílky obrázku (0–3 za kolo podle výsledku), po 9 dílcích je obrázek v albu,
  - **hádanka** (za ≥ 40 %, za bezchybné kolo dvě),
  - **nálepka** do alba (obyčejná / vzácná / zlatá podle výsledku),
  - **tajný obrázek** (políčka za nevyřešené příklady zůstanou zakrytá, celý obrázek jde do alba),
  - **poukázka** (jen za ≥ 80 % hvězdiček).
- Pokaždé se ukáže, co by dostal, kdyby všechno spočítal napoprvé (u peněz a minut srovnání „Máš / Mohl jsi mít“).
- Všechno (konto, sbírka, statistika) je v `localStorage` prohlížeče na tom zařízení. Bez zálohy
  do Google Tabulky (níže) jiné zařízení nebo smazání dat prohlížeče = začíná se od nuly.
- **Co mu nejde, se vrací.** Každý příklad patří k dovednosti (7 × 8, 13 − 8 přes desítku, přechod přes stovku).
  Po chybě se dovednost vrací v dalších kolech v obměnách (8 × 7, 56 : 7, 53 − 8). Naučeno je po 3 správných
  odpovědích napoprvé za sebou, rozložených v čase (hned, další den, za 3 dny); po týdnu přijde ještě kontrola.
  Opakování tvoří nejvýš 40 % kola. Seznam „Co ještě nejde“ je v nastavení pro rodiče.
- **Série a srovnání se sebou**: na úvodní obrazovce dny v řadě a kolik spočítal minule; po kole srovnání
  s minulým kolem (napoprvé, průměrný čas) a s minulým dnem.
- **Velký cíl** (volitelný): hvězdičky ze všech kol se sčítají do jedné větší odměny, třeba výletu.

## Příklady na sčítání a odčítání

Nelosují se za běhu, ale z pevné banky [problems.js](problems.js) (asi 1 900 příkladů). Každý má jeden
„učebnicový“ rozklad, který se ukazuje v nápovědě a ve vysvětlení:

- **přes desítku** (jednociferné číslo): 47 + 8 = 47 + 3 + 5,
- **dvojciferné přes desítku**: 47 + 38 = 47 + 30 + 8 = 77 + 8,
- **přes stovku**: skok na kulatou stovku a zbytek, 315 − 90 = 315 − 15 − 75 (315 → 300 → 225),
- **bez přechodu** (427 − 21, 340 + 50): rozklad nepomáhá, píše se jen výsledek.

Trojciferné + trojciferné s přechodem v bance není (patří k písemnému sčítání).
Okénka rozkladu jsou pomůcka: **rozhoduje výsledek**, a když Hugo rozklad vyplní, uzná se jakýkoli správný
(315 − 10 − 80 stejně jako 315 − 15 − 75). Banku vytváří a ověřuje:

```bash
node tools/gen-problems.js
node tools/check-problems.js
```

Kontrola každý příklad nezávisle přepočítá po cifrách a ověří druh i rozklad. Násobilka se losuje
(je jen 100 spojů), slovní úlohy mají vlastní banku níže.

## Slovní úlohy

Asi 70 % slovních úloh pochází z předgenerované banky v [word-problems.js](word-problems.js),
zbytek ze šablon v `app.js`. Banka se filtruje podle nastavení (rozsah čísel, řádky násobilky, dělení).
Novou úlohu stačí připsat na konec souboru (`{N}` = jméno dítěte) a ověřit:

```bash
node tools/check-word-problems.js
```

Žádné AI API za běhu, takže na veřejné stránce není žádný klíč.

## Záloha a přehled v Google Tabulce

Volitelné. Po každém kole se do tvé Google Tabulky zapíše řádek s výsledkem, průměrným časem, odměnou
a chybami, přepíše se list s přehledem konta a seznam toho, co mu nejde, a uloží se záloha všech dat.
Zálohu jde na jiném zařízení (nebo po smazání dat prohlížeče) načíst zpátky.

1. Založ novou Google Tabulku.
2. **Rozšíření → Apps Script**, smaž ukázkový kód a vlož obsah [tools/google-apps-script.gs](tools/google-apps-script.gs).
3. V kódu změň `TOKEN` na vlastní tajné slovo.
4. **Nasadit → Nové nasazení → Webová aplikace**, spustit jako *Já*, přístup *Kdokoli*. Povol přístup.
5. Adresu (končí `/exec`) a tajné slovo vlož v aplikaci do **Nastavení → Záloha a přehled v Google Tabulce**,
   ulož a klepni na **Odeslat teď**.

Adresa i klíč se ukládají jen v prohlížeči na zařízení, ne do repozitáře. Bez klíče skript nic nezapíše ani nevrátí.
Když je tablet offline, kola se zapíšou při dalším připojení.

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
