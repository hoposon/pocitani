# Hugovo počítání

Hra na procvičování počítání pro děti: **přes desítku** (8 + 5 = 8 + 2 + 3), sčítání a odčítání do 500,
malá násobilka (volitelně s dělením) a slovní úlohy. Čisté HTML/CSS/JS, bez buildu a bez serveru.
Všechno se ukládá do `localStorage` v zařízení.

## Jak to funguje

- Úvodní obrazovka má sekce: **🔢 Počítání** (Přes desítku, Sčítání a odčítání, Malá násobilka, Míchanice),
  **🌍 Ze života** (Slovní úlohy, Hodiny) a **⭐ Navíc** (Bonusové příklady, Hry s čísly).
- **Co hraje**: každé kolo i hra s čísly se zapíše do dne. Rodiče vidí, co hrál a co nehrál posledních 7 dní.
  **Dnešní bonus**: jeden režim, který už někdy hrál, ale poslední týden nejméně (hry, které ještě nezkusil,
  bonus nenabízí), má nahoře na úvodní obrazovce pruh s tlačítkem Hrát a jeho karta svítí; za první 2 kola
  v něm (aspoň na 50 %) je dílek auta navíc (když má všechna auta, nálepka). Když hraje potřetí za sebou totéž,
  místo bonusového příkladu se nabídne jiná hra (dnešní bonus, nebo co dlouho nehrál).
- **Hodiny** jsou normální kolo (časový limit ×1,5, písmenka hesla, odměny). Úlohy míchají obě varianty
  (ciferník → vybrat čas ze čtyř, čas → vybrat ze čtyř ciferníků) a úrovně do maxima z nastavení: celé a půl,
  čtvrtě (česky „čtvrt na pět“) a po 5 minutách ve 24hodinovém čase (16:30, u ciferníku s nápovědou „Je odpoledne“).
  Mezi možnostmi jsou typické záměny (o hodinu vedle, ráno × odpoledne). Logika je v [clock.js](clock.js).
- Kolo má tolik příkladů, kolik písmen má **tajné heslo** (4–12 podle nastavení).
- Každý příklad má časový limit. Při chybě nebo vypršení času je **druhý pokus** (s nápovědou),
  potom se ukáže výsledek a **postup, jak to spočítat** (rozklad, desítkové rámečky, 5 × n + …).
- Napoprvé = ⭐⭐ a zlaté písmenko, napodruhé = ⭐ a stříbrné písmenko, nevyšlo = `?` v hesle.
- Na konci se zadá heslo (chybějící písmenka se dají uhodnout) a otevře se dárek. Druh odměny je náhodný:
  - **peníze** do pokladničky (poměrně k hvězdičkám, max. nastavitelné),
  - **čas na YouTube** a **čas na hraní** na konto (výchozí max. 30 s za kolo, počítá se po 5 vteřinách; denní strop YouTube + hraní dohromady výchozí 10 minut, pak padají jiné odměny; rodič čas na stránce pro rodiče odečte, když ho Hugo vybere),
  - **skládačka**: dílky supersportu (0–3 za kolo podle výsledku), po 9 dílcích je auto v garáži,
  - **hádanka** (za ≥ 40 %, za bezchybné kolo dvě),
  - **nálepka** do alba (obyčejná / vzácná / zlatá podle výsledku),
  - **tajné auto** (políčka za nevyřešené příklady zůstanou zakrytá, za bezchybné kolo jde auto do garáže),
  - **poukázka** (jen za ≥ 80 % hvězdiček).
- Pokaždé se ukáže, co by dostal, kdyby všechno spočítal napoprvé (u peněz a minut srovnání „Máš / Mohl jsi mít“).
- Všechno (konto, sbírka, statistika) je v `localStorage` prohlížeče na tom zařízení. Když je tablet
  přihlášený k rodinnému účtu (níže), ukládá se to i na server a jde to obnovit na jiném zařízení.
- **Co mu nejde, se vrací.** Každý příklad patří k dovednosti (7 × 8, 13 − 8 přes desítku, přechod přes stovku).
  Po chybě se dovednost vrací v dalších kolech v obměnách (8 × 7, 56 : 7, 53 − 8). Naučeno je po 3 správných
  odpovědích napoprvé za sebou, rozložených v čase (hned, další den, za 3 dny); po týdnu přijde ještě kontrola.
  Opakování tvoří nejvýš 40 % kola. Seznam „Co ještě nejde“ je na stránce pro rodiče.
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

## Bonusové příklady a hry

- **Sčítání a odčítání** jde nejvýš do 100. Příklady do 500 jsou **bonusové**: bez rozkladu a bez časovače,
  mají vlastní dlaždici (normální kolo s heslem a odměnou) a po kole se občas (výchozí 40 %) nabídne
  jeden bonusový příklad navíc za extra odměnu (výchozí 2 Kč nebo 30 s). Nastavuje se na stránce pro rodiče.
- **Hry s čísly** ([games.js](games.js)), bez odměn, jen rekordy a srovnání s minulou hrou:
  - **Desítky / Stovky**: za minutu najít co nejvíc dvojic, které dají 10 (nebo 100). Ve Stovkách nejsou kulaté
    desítky; prvních 5 dvojic končí na pětku (35 + 65), pak libovolné (37 + 63); stejné číslo nejvýš dvakrát.
  - **Obchod / Velký obchod**: spočítat, kolik nákup stojí, a vrátit zákazníkovi (do 20 a do 100 Kč).
  - **Jízda** ([drive.js](drive.js)): auto z garáže (jeho fotka) jede po silnici se třemi pruhy, kolem ubíhají
    stromy, domy a popelnice. Nad silnicí je příklad (přes desítku, sčítání a odčítání, nebo násobilka), tři možné
    výsledky a ubývající čas na přečtení (*Hry s čísly: Jízda*, výchozí 8 s). Pak proti autu jedou kameny s těmi
    čísly, jeden po druhém v různých pruzích a vždy aspoň 1,6 s od sebe: správný sebrat (⭐ a zrychlení), špatným se
    vyhnout (náraz = zpomalení). Rychlost je opravdu vidět: kameny jedou 2× rychleji, silnice a věci kolem až 3,5×,
    při vyšší rychlosti rychlostní čáry na krajnici a chvějící se auto; tachometr ukazuje km/h do maxima auta.
    **Nitro**: 3 správné za sebou = modrý plamen za autem, silnice letí 2× rychleji, tachometr přeskočí maximum
    auta a další příklad přijede o 2 s dřív (nejméně 3 s na přečtení). **Stopař**: jednou za jízdu (když ho mine,
    ještě jednou) stojí na silnici s palcem nahoru; najetím nastoupí, kouká z okna a pokřikuje (nitro, náraz, ujetý
    kámen) a v cíli poděkuje.
    **Pohled zezadu za autem**: silnice běží do dálky k obzoru (canvas, perspektiva), kameny, stopař, domy
    a stromy přijíždějí z dálky a zvětšují se. Trať má zatáčky (rovinky, oblouky, esíčka): v dálce se silnice
    stáčí, kopce na obzoru ujíždějí bokem a auto se do zatáčky nakloní; značka u krajnice upozorní předem.
    Časování (driveSec, rozestupy kamenů, rekordy) je stejné jako dřív, na ovládání se nic nemění.
    **Benzínka**: v půlce jízdy auto zastaví u pumpy a přijde slovní úloha s tankováním (sčítání litrů,
    u násobilky litry × cena); při otázce čas stojí, správně = plná nádrž a nitro. **Mýto**: jednou za jízdu
    stojí přes silnici brána se třemi okénky a částkami (3 + 5 + 4 Kč, u násobilky 4 kola × 5 Kč); správné
    okénko = závora se zvedne a nitro, špatné = závora a zpomalení. Benzínka a mýto se do hvězd nepočítají.
    8 příkladů, rekord = čas v cíli (nové rekordy „v5“, starší z 12 příkladů se neukazují); soupeř je „duch“
    vlastní nejlepší jízdy na liště vpravo.
  - **Raketa** (`rocket.js`): mise do vesmíru, každý krok je výpočet podle zvoleného počítání (Přes desítku,
    Sčítání a odčítání, Násobilka). Vybrat cíl (Měsíc, Mars, Jupiter, Saturn, Neptun), klepáním postavit raketu
    z motoru, nádrže a kabiny (kolik váží raketa?), naložit náklad (raketa + náklad, u násobilky n beden po w t),
    natankovat tlačítky +1 / +5 / +10 podle pravidla na obrazovce (vzdálenost + váha, u násobilky dílky × spotřeba).
    Málo paliva = raketa v půlce cesty otočí a tankuje se znovu, přesně na litr = bonus. Trochu navíc
    (do 5 l nebo 25 %) = těžší raketa a o každý litr navíc méně prachu; víc = přetížená raketa se neodlepí
    od rampy a tankuje se znovu. Pak odpočet 5–1 a start
    (asi 5 s: kouř, třesení, raketa stoupá a kamera ji sleduje z oblohy do vesmíru, hlasitý řev motoru).
    Let je pohled zezadu za raketou v perspektivě (canvas jako v Jízdě): hvězdy letí proti raketě, tři dráhy
    se sbíhají k cílové planetě, která roste. Řady tří asteroidů s výsledky příkladu, prolétnout správným
    (✨ krystal). Mezi příklady letí překážky (kometa, družice, balvan, UFO), vždy i v dráze rakety: uhnout,
    každé vyhnutí = +1 ✨. Štít ❤️❤️❤️: každý náraz (překážka i špatný asteroid) ubere srdíčko, po třetím
    raketa vybuchne a astronaut se vrátí v záchranném modulu (prach jen za krystaly a uhnutí). První náraz
    do překážky prorazí nádrž: palivo uniká a přiletí vesmírná čerpací stanice 🛰️⛽ s výpočtem, kolik
    dotankovat (správně = opravená nádrž a srdíčko zpátky, špatně = palivo dojde a raketa se vrátí). Po přistání ✨ hvězdný prach podle cíle a podílu správných. V Hangáru se za prach kupuje větší nádrž (další planety), silnější motor (rychlejší
    let, víc prachu) a větší kabina (víc nákladu). Stav v `S.rocket`, díly se při slučování berou jako maximum.
    Zvuky jsou vyrobené přímo v prohlížeči (Web Audio, bez souborů) a vypínají se se všemi zvuky v nastavení:
    cvaknutí dílu, žuchnutí nákladu, bublání paliva, pípání odpočtu a zážeh, hukot motoru za letu (lepší motor
    hučí výš), cinknutí krystalu, rána asteroidu, škytání motoru, když dojde palivo, a dosednutí při přistání.
  - **Programátor** (`code.js`): auto se programuje z bloků a jezdí po nekonečném městě (2000 × 2000 políček,
    generované z hashe, pro všechny stejné). Čtvrti podle vzdálenosti od startu: pole, vesnice, předměstí, centrum,
    park s rybníky, dál náhodně. Mlha: každý úkol odkryje okolí cesty a odkryté zůstává (`S.code.seen`, buňky 4 × 4).
    Mapa se posouvá prstem, +/− zoom, 🗺️ přehled, 🎯 zpět na auto. Auto z garáže (fotka v hlavičce).
    Bloky: ⬆️ Rovně, ↰ ↱, ⏩ Jeď N a 🔁 Opakuj N× (dítě vybere číslo – Jeď 1–20, Opakuj 2–10 – a doplní mezeru
    v příkladu podle zvoleného počítání, např. 12 = 8 + ▢, 6 = 13 − ▢, 12 = 3 × ▢; když doplní špatně, auto jede
    podle toho, co doplnilo, a přijde o ⭐ za bez chyby), 📦 Doruč, ❓ Když je před tebou strom / jinak. Klepnutí na blok ho vybere a nové bloky se
    vkládají za něj (červený kurzor, klepnutím do mezery mezi bloky se přesune); druhé klepnutí na vybraný blok
    ho smaže. Klepnutí do těla Opakuj / Když přidává na jeho konec; ▶ Spustit jede krok po kroku a svítí blok.
    Úkoly podle počtu splněných: 0–2 rovně a otáčení (+ mince, na konci součet), 3–6 Jeď N, 7–10 mýto 🚧 s příkladem,
    11–14 pošta (schránky po 2–3 polích → Opakuj), 15–18 padající strom (❔ místa, program se zkouší ve všech
    scénářích a benzín nestačí na objíždění pořád → Když), pak náhodně. Nejkratší program počítá BFS přes stavy
    (x, y, směr). Často (50 %) je cíl za autem, takže se auto musí otočit (↰↰ / ↱↱).
    **Mince 🪙** (vlastní měna hry, `S.code.coins`): dojel +5, mince z cesty (když spočítá součet), nejkratší program +5,
    napoprvé bez chyby +3, vlastní blok v programu +2 a příjem vlastních staveb. Za perfektní úkol občas (30 %) dárek
    z hlavní aplikace (30 s YouTube / hraní, nálepka, dílek auta) se stejným denním stropem jako dárky v Obchodě.
    **🏗️ Stavebniny** (samostatná stránka jako sklad v Obchodě, lišta ← Zpět a mince zůstává nahoře): 🧩 vlastní bloky (1.–5. za 30–200 🪙; *Udělej blok* → klepnout na první a poslední blok jedné řady
    → vybrat obrázek; v programu se počítá jako 1 blok, zůstává do dalších úkolů, maže se ve Stavebninách dvojím klepnutím),
    stavby do města (🏠 až 🏰, 20–800 🪙, každá další stejná dražší; postaví se klepnutím na volnou trávu v odkryté části,
    po každém úkolu vydělávají) a elektrárny (🔆 🌀 🏭, osvětlí okolí 5–15 polí: lampy u silnic a rozsvícené stavby,
    které vydělávají dvakrát víc). **Hotové bloky a schopnosti auta (Stavebniny):** 🎁 hotové bloky 🔄 Otoč se, 🦘/🐸 Uhni vlevo/vpravo, 🧭 Průzkumník
    bludiště (pravidlo pravé ruky, od 15. úkolu) a 🚦 Opatrný řidič (od 18.) – jsou v `fx` s pevným id (`rturn`…),
    nezabírají místa na vlastní bloky. 🚗 Schopnosti `ab`: ⚡ Turbo (rovně až ke křižovatce) a ⤴️ Skok (o 2 políčka,
    přes cokoli; za překážkou musí být silnice). Při slučování `ab.*` maximum.
    **Zakázky od města (od 4. úkolu, asi třetina úkolů):** jen od staveb, které si postavil ve Stavebninách.
    🚒 hasiči – dojeď k ohni 🔥 do N polí, 🏥 nemocnice – vyzvedni pacienta 🤕 a odvez ho, 🏫 škola – posbírej 2–3 děti 🧒,
    🍦 zmrzlinárna – rozvez zmrzlinu dětem a vrať se, než roztaje (N polí). Vyzvedává se průjezdem (i v Jeď N),
    pořadí libovolné. Odměna +6/+8 🪙 navíc, počet zakázek `jobs`.
    **Senzory (od 12. úkolu):** 🌽 *kukuřičné bludiště* a 🚦 *dopravní hřiště* jsou dráhy vedle města (auto se pak vrátí,
    kde stálo). Program se pustí na 3 zkoušky a bludiště se pokaždé změní / semafory svítí jinak, takže vyklikaná cesta
    nestačí: potřeba jsou bloky 🔁 *Dokud nejsi v cíli*, ❓ *Když je volno* ⬆️/↰/↱ / *Když je červená* a ⏳ *Počkej*
    (na zelenou = chyba, auta troubí). Nejkratší: bludiště jen doprava 4 bloky, doleva i doprava 6, hřiště 4.
    Úrovně: 0 jízda, 2 Jeď N, 4 mýto, 7 pošta (Opakuj), 10 strom (Když), 12 bludiště, 15 hřiště, od 18 vše namíchané.
    Po správné odpovědi na sebrané mince se nabídne **🎲 bonusová hra** (může ji odmítnout), náhodně jedna ze tří:
    🃏 dvojice do počtu mincí (+1 🪙 za dvojici, 25 s), 💰 pokladna (zaplať částku co nejméně mincemi: nejméně = mince
    z cesty znovu, max 20, jinak +2) a 🎡 kolo štěstí (+2/+3/+5/×2, ale jen se správně spočítaným příkladem).
    Když program nebyl nejkratší, jde úkol hned **✂️ zkusit kratší**: stejný úkol
    se stejným programem k úpravě, za nejkratší +5 🪙 (nic jiného se znovu nevyplácí, počet úkolů se nezvýší).
    **🗺️ Volná jízda**: bez úkolu, program jede z místa, kde auto stojí (a tam zůstane). Ve Stavebninách:
    🎮 *Jízda šipkami* (50 🪙, do konce dneška; ↰ ⬆️ ↱ na obrazovce i šipky na klávesnici), 🚜 *Stavební stroj*
    (40 🪙; jezdí i po trávě, bloky 🛣️ Pokládej silnici / ✋ Přestaň, 1 🪙 za políčko, křižovatky vzniknou samy),
    💥 *Bourání* (60 🪙; blok Zbourej – dům, strom, silnici i vlastní stavbu před strojem) a 🪝 *Jeřáb* (80 🪙;
    Zvedni / Polož – přenese stavbu i dům z města). Úpravy města jsou v `S.code.ed` (x·2048+y → 'r' silnice /
    'g' tráva) a platí i pro úkoly, které se generují až z aktuálního města. Když si auto odřízne cestu,
    odtahovka ho vrátí na start (a silnice kolem startu opraví).
    Stav: `coins`, `slots` a `tools` (při slučování maximum), `built` [[x, y, id]] (id stavby nebo „o:🏡“
    přenesený dům), `fx`, `ed`, `free` (den průkazu), `mpos` (stroj), `carry` (co stroj veze).
    Stav v `S.code` (vše se při načtení převádí na čísla v rozsahu); poloha auta a rozdělaný úkol se při slučování
    berou z daného zařízení, odkryté buňky se sjednotí.
  - **Tržnice**: jako Velký obchod, ale každý zákazník chce víc kusů jedné věci (6 vajec po 4 Kč). Nejdřív se
    spočítá součin (malá násobilka), pak součet a vrácení.
    V nastavení dítěte (*Hry s čísly: Obchod*) jde zapnout / vypnout:
    - **vracení mincemi** (1–50 Kč) místo psaní čísla, pochvala za nejmenší počet mincí (obchod nepočítá hvězdičky ani rekord),
    - **Můj obchod**: tržba jde do pokladny obchodu, za ni se kupuje zboží, vybavení, atrakce a vzácní zákazníci
      (67 věcí od 30 do 40 000 Kč, katalog a efekty v [shop-items.js](shop-items.js)). Každá věc něco předvede hned
      po koupi a znovu tlačítkem „▶ Ukázat“; dražší mají i herní účinek (rozvoz +10 Kč, helikoptéra = 6. zákazník,
      jednorožec = dvojnásobné dýško, vzácní hosté dají peníze navíc nebo dárek),
    - **zakázky**: postava chce víc kusů dvou věcí (3 × lízátko, 2 × dort) za odměnu. Nová zakázka se nejdřív ukáže
      ke klidnému přečtení, pak zůstane nahoře v Hrách s čísly a v obchodě. Chybějící zboží je označené (cíl, na co
      šetřit). Když má všechno zboží, přijde zákazník se zakázkou ve Velkém obchodě nebo Tržnici; karta se dá přijmout
      nebo odmítnout a časovače do té doby stojí. Spočítá oba součiny, součet a vrácení.
    - **dárky** (zakázky a vzácní hosté): 🧩 dílek auta (nejvýš 1 denně), 30 s YouTube / hraní (do denního stropu),
      nálepka; nejvýš 3 dárky denně, pak peníze do pokladny obchodu,
    - **trpělivost zákazníků**: ubývá jim čas, kdo se nedočká, odejde bez nákupu (výchozí vypnuto).
    - **dýško**: při vracení běží časovač (15 s, ve Velkém obchodě a Tržnici 20 s); kdo stihne
      a nepotřebuje ukázat řešení, dostane do kasy 2 Kč (5 Kč).

## Slovní úlohy

Asi 70 % slovních úloh pochází z předgenerované banky v [word-problems.js](word-problems.js),
zbytek ze šablon v `app.js`. Banka se filtruje podle nastavení (rozsah čísel, řádky násobilky, dělení).
Novou úlohu stačí připsat na konec souboru (`{N}` = jméno dítěte) a ověřit:

```bash
node tools/check-word-problems.js
```

Žádné AI API za běhu, takže na veřejné stránce není žádný klíč.

Křížek ✖ v Jízdě, Raketě a Programátoru vrací uprostřed hry (jízda, mise, Hangár, úkol, volná jízda, Stavebniny)
na hlavní stránku hry a teprve odtud do Her s čísly. Desítky / Stovky a Obchod se spouští přímo ze seznamu her,
takže ✖ vede rovnou tam.

## Odemykání

Karty na úvodní obrazovce, hry s čísly i těžší úrovně uvnitř karet se odemykají podle pevné tabulky
v [levels.js](levels.js): kolik **dohraných kol** (aspoň polovina hvězdiček; u Desítek a Stovek aspoň 5 dvojic,
u Jízdy aspoň polovina příkladů, Obchod každá hra) musí mít v jiných kartách. Nejjednodušší věci jsou hned.
Zamčená karta je šedá a píše, co ještě chybí („🔒 ještě 3× Přes desítku“), odemčení oznámí okno „Odemkl jsi!“.
Nastavení rodiče (Sčítání do 100, úroveň Hodin…) zůstává stropem, odemykání se k němu jen postupně blíží.
Dnešní bonus, nabídky jiných her a „Hrát o zbytek“ berou jen odemčené. Na stránce pro rodiče je u dítěte
přehled, co má odemčené a co mu chybí, přepínač **Odemknout všechno** a u každé položky volba
podle pravidel / odemčeno / zamčeno (zamčeno má přednost). Při prvním spuštění si tablet jednou spočítá
dohraná kola z historie na serveru (`/api/device/round-counts`); dokud to nejde, nic nezamyká.

## Rodinné účty

Povinné. Při prvním spuštění se aplikace zeptá na přihlášení rodiče a teprve pak se dá počítat.

- **Rodina** = rodiče (e-mail + heslo) a děti (jen jméno, nepřihlašují se). Registrace je jen na pozvánku
  od správce, na [stránce pro rodiče](rodice.html). Tam se přidávají další rodiče a děti.
- **Tablet** přihlásí rodič jednou: na úvodní obrazovce aplikace (nebo stačí být přihlášený
  na stránce pro rodiče ve stejném prohlížeči) a vybere, které děti na něm budou počítat.
  Je-li jich víc, přepínají se na úvodní obrazovce v „Kdo počítá?“, bez hesla a i bez internetu;
  každé dítě má svoje data zvlášť. Do nastavení tabletu se vstupuje heslem rodiče (jen s internetem).
  Heslo se v tabletu neukládá.
- **Stránka pro rodiče** (`rodice.html`): konto odměn s vyplácením, přehled, co mu nejde, poslední kola
  a nastavení odměn a obtížnosti zvlášť pro každé dítě. Výplatu z konta odečte rovnou server ve stavu dítěte
  (zařízení si ji sloučí při další synchronizaci); do druhého dne jde zrušit a čas / peníze se vrátí. Dřív si
  výběr odečítal až tablet, a když se ozvala dvě zařízení naráz, odečetl se dvakrát a konto šlo do mínusu.
  Aplikace teď konto pod nulu nikdy nepustí.
- **Bez internetu** se kola ukládají v tabletu a odešlou se, až bude připojení.
- **Víc zařízení u jednoho dítěte** (tablet a počítač): každé zařízení si pamatuje verzi stavu, ze které vychází.
  Když mezitím ukládalo jiné zařízení, server stav nepřepíše a vrátí svůj; zařízení si do něj sloučí svoje změny
  (peníze, příklady, nálepky a dílky se sečtou, rekordy = lepší z obou) a pošle znovu. Zařízení z doby před
  slučováním při prvním uložení: vyhraje stav, ve kterém je spočítáno víc příkladů.
- **Zapomenuté heslo** zatím nastaví správce v sekci *Správa* na stránce pro rodiče (první registrovaný rodič je správce).

### Backend

Složka [api/](api/): Cloudflare Worker + databáze D1 (obojí zdarma), adresa je v `API_BASE` v [shared.js](shared.js).
Hesla jsou uložená jen jako PBKDF2 hash, tokeny přihlášení jen jako SHA-256.

```bash
cd api
npm install
npx wrangler login
npm run schema   # jen poprvé: vytvoří tabulky
npm run deploy
```

Povolené adresy aplikace (CORS) jsou v `ALLOWED_ORIGINS` ve [wrangler.jsonc](api/wrangler.jsonc).

## Fotky supersportů

Sbírka v garáži má 50 aut ve čtyřech vzácnostech (běžné, vzácné, legendární a nejvzácnější mýtické 🌈). Auto se získá ze skládačky
(9 dílků přes víc kol) nebo z tajného auta za bezchybné kolo. Fotky jsou z Wikimedia Commons, zmenšené kopie
leží ve složce `cars/`, autoři a licence jsou u každého auta v garáži a tady:

- Porsche 911 GT3 RS (běžné): foto [Alexander-93](https://commons.wikimedia.org/wiki/File:Porsche_911_GT3_RS_(2022)_1X7A7164.jpg), CC BY-SA 4.0
- Audi R8 V10 plus (běžné): foto [Vauxford](https://commons.wikimedia.org/wiki/File:2018_Audi_R8_Coupe_V10_plus_Front.jpg), CC BY-SA 4.0
- Mercedes-AMG GT Black Series (běžné): foto [Alexander-93](https://commons.wikimedia.org/wiki/File:Mercedes-AMG_GT_Black_Series_IMG_0324.jpg), CC BY-SA 4.0
- Nissan GT-R (běžné): foto [Calreyn88](https://commons.wikimedia.org/wiki/File:Nissan_GT-R_7.jpg), CC BY-SA 4.0
- Chevrolet Corvette C8 (běžné): foto [Alexander Migl](https://commons.wikimedia.org/wiki/File:Chevrolet_Corvette_C8_IAA_2021_1X7A0156.jpg), CC BY-SA 4.0
- Honda NSX (běžné): foto [Calreyn88](https://commons.wikimedia.org/wiki/File:2017_Honda_NSX_Auto_5.jpg), CC BY-SA 4.0
- Lamborghini Huracán (běžné): foto [Nikolai Bulykin](https://commons.wikimedia.org/wiki/File:%D0%A1%D0%B0%D0%BB%D0%BE%D0%BD%D0%B8%D0%BA%D0%B8%2C_Lamborghini_Huracan_2015_%D0%B2%D0%BE%D0%B7%D0%BB%D0%B5_Grand_Hotel_Palace_(2).jpg), CC BY-SA 4.0
- Ferrari 488 GTB (běžné): foto [Alexander-93](https://commons.wikimedia.org/wiki/File:Ferrari_488_GTB_1X7A7211.jpg), CC BY-SA 4.0
- McLaren 720S (běžné): foto [Ermell](https://commons.wikimedia.org/wiki/File:Mclaren_720S_PA280973-PSD.jpg), CC BY-SA 4.0
- Aston Martin Vantage (běžné): foto [Vauxford](https://commons.wikimedia.org/wiki/File:2019_Aston_Martin_Vantage_V8_Automatic_4.0_(1).jpg), CC BY-SA 4.0
- Maserati MC20 (běžné): foto [Alexander Migl](https://commons.wikimedia.org/wiki/File:Maserati_MC20_IAA_2021_1X7A0087.jpg), CC BY-SA 4.0
- Lotus Emira (běžné): foto [Alexander-93](https://commons.wikimedia.org/wiki/File:Lotus_Emira_IMG_8023.jpg), CC BY-SA 4.0
- Ferrari SF90 XX Spider (vzácné): foto [Calreyn88](https://commons.wikimedia.org/wiki/File:2024_Ferrari_SF90_XX_Spider_2.jpg), CC BY-SA 4.0
- Lamborghini Aventador (vzácné): foto [Alexander Migl](https://commons.wikimedia.org/wiki/File:Lamborghini_Aventador_LP700-4_IMG_0004.jpg), CC BY-SA 4.0
- McLaren Senna (vzácné): foto [Calreyn88](https://commons.wikimedia.org/wiki/File:McLaren_Senna_16.jpg), CC BY-SA 4.0
- Ford GT (vzácné): foto [Calreyn88](https://commons.wikimedia.org/wiki/File:2017_Ford_GT_(94302).jpg), CC BY-SA 4.0
- Porsche 918 Spyder (vzácné): foto [Chelsea Jay](https://commons.wikimedia.org/wiki/File:2015_Porsche_918_Spyder_4.6.jpg), CC BY-SA 4.0
- Lexus LFA (vzácné): foto [MrWalkr](https://commons.wikimedia.org/wiki/File:2011_Lexus_LFA_White.jpg), CC BY-SA 4.0
- Ferrari LaFerrari (vzácné): foto [Alexander-93](https://commons.wikimedia.org/wiki/File:Ferrari_LaFerrari_GIMS_2024_1X7A2272.jpg), CC BY-SA 4.0
- McLaren P1 (vzácné): foto [MrWalkr](https://commons.wikimedia.org/wiki/File:2013_McLaren_P1.jpg), CC BY-SA 4.0
- Mercedes-AMG One (vzácné): foto [Matti Blume](https://commons.wikimedia.org/wiki/File:Mercedes-AMG_Project_One%2C_Frankfurt_(1Y7A3473).jpg), CC BY-SA 4.0
- Lamborghini Revuelto (vzácné): foto [Alexander Migl](https://commons.wikimedia.org/wiki/File:Lamborghini_Revuelto_DSC_6985.jpg), CC BY-SA 4.0
- Bugatti Chiron (legendární): foto [MrWalkr](https://commons.wikimedia.org/wiki/File:Bugatti_Chiron_2017.jpg), CC BY-SA 4.0
- Bugatti Veyron (legendární): foto [M 93](https://commons.wikimedia.org/wiki/File:Bugatti_Veyron_16.4_%E2%80%93_Frontansicht_(3)%2C_5._April_2012%2C_D%C3%BCsseldorf.jpg), CC BY-SA 3.0 DE
- Koenigsegg Jesko (legendární): foto [Alexander-93](https://commons.wikimedia.org/wiki/File:Koenigsegg_Jesko_Auto_Zuerich_2023_1X7A1382.jpg), CC BY-SA 4.0
- Koenigsegg Agera RS (legendární): foto [Calreyn88](https://commons.wikimedia.org/wiki/File:Koenigsegg_Agera_RST_2.jpg), CC BY-SA 4.0
- Pagani Huayra (legendární): foto [MB-one (upraveno)](https://commons.wikimedia.org/wiki/File:Pagani_Huayra_GIMS_2024_noBG.jpg), CC BY-SA 4.0
- Pagani Zonda F (legendární): foto [MrWalkr](https://commons.wikimedia.org/wiki/File:Pagani_Zonda_F_Clubsport.jpg), CC BY-SA 4.0
- Rimac Nevera (legendární): foto [Miroslav.vajdic](https://commons.wikimedia.org/wiki/File:Rimac_-_Nevera_01.jpg), CC BY-SA 4.0
- Hennessey Venom F5 (legendární): foto [Matti Blume](https://commons.wikimedia.org/wiki/File:Hennessey_Venom_F5%2C_GIMS_2018%2C_Le_Grand-Saconnex_(1X7A1390).jpg), CC BY-SA 4.0

## Pro rodiče

Všechno nastavení (obtížnost, čas, odměny, vlastní poukázky a hesla), vyplácení z konta a přehled chyb
je na [stránce pro rodiče](rodice.html). Ozubené kolečko v aplikaci (heslo rodiče) má jen věci tabletu:
které děti na něm počítají, uložit teď, odhlásit zařízení a odkaz na stránku pro rodiče.

## Lokální spuštění

Na `localhost` / `127.0.0.1` aplikace i stránka pro rodiče volají **lokální API** s testovací databází
(adresa `http://127.0.0.1:8787`), takže testování nesahá na ostrá data. Oba servery spustí jeden skript
(Ctrl+C vypne obojí; `--reset` nejdřív založí čistou testovací databázi):

```bash
tools/local.sh
tools/local.sh --reset
```

Ručně po jednom:

```bash
cd api && npm run local:reset   # jen poprvé nebo pro čistý stav: smaže lokální DB a založí testovací rodinu
cd api && npm run local         # lokální API na 127.0.0.1:8787 (Worker + D1 na tomhle počítači)
python3 -m http.server 8765     # aplikace, z kořene repozitáře
```

Pak otevři http://127.0.0.1:8765 a přihlas se jako `rodic@pocitani.test` / `testtest`
(děti Testík a Testička; pozvánka pro další rodinu `LOKAL-TEST`). Před `local:reset` zastav `npm run local`.

Ostré API i lokálně: otevři `http://localhost:8765/?api=prod` (zapamatuje se), zpět `?api=local`.

## Nasazení

GitHub Pages ze složky rootu větve `main` (statické soubory, žádný build).

Před každým commitem spustit `python3 tools/bump-version.py`: zapíše novou verzi do `version.js`
a přidá `?v=…` ke skriptům a stylu v HTML. Aplikace verzi ukazuje dole v Nastavení (a na stránce
pro rodiče) a když na webu najde novější, nabídne tlačítko „Je nová verze aplikace – klepni pro načtení“.
GitHub Pages cachuje soubory až 10 minut, takže upozornění přijde nejpozději do 10 minut po pushi.
