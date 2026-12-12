/* =========================================================
   MŮJ OBCHOD: co se dá koupit za tržbu a co to dělá.
   kind: goods  = nové zboží (zákazníci ho pak kupují)
         decor  = vybavení u pokladny (některé něco dělá)
         show   = atrakce (animace při hře)
         guest  = vzácný zákazník (občas přijde místo běžného a dá něco navíc)
   on: kdy se fx spustí ve hře – start, arrive (přišel zákazník), served (obsloužený), end (konec hry);
   chance: jak často (výchozí vždy). fx() se spustí i hned po koupi jako ukázka.
   Herní účinky (rozvoz, helikoptéra, jednorožec, hosté…) řeší games.js podle id.
   Používá z app.js: beep, confetti, S.
   ========================================================= */
const SHOP_FX = (() => {
  const layer = () => document.body;
  /** Emoji, které přeletí / přejde / spadne přes obrazovku. */
  function fly(emoji, cls, ms = 3500, vars = {}) {
    const el = document.createElement('div');
    el.className = `fx-fly ${cls}`;
    el.textContent = emoji;
    for (const [k, v] of Object.entries(vars)) el.style.setProperty(`--${k}`, v);
    el.style.animationDuration = `${ms}ms`;
    layer().appendChild(el);
    setTimeout(() => el.remove(), ms + 100);
  }
  /** Bublina s textem uprostřed nahoře. */
  function bubble(text, ms = 1800) {
    const el = document.createElement('div');
    el.className = 'fx-bubble';
    el.textContent = text;
    layer().appendChild(el);
    setTimeout(() => el.remove(), ms);
  }
  const later = (ms, fn) => setTimeout(fn, ms);
  const shake = () => { document.body.classList.remove('fx-shake'); void document.body.offsetWidth; document.body.classList.add('fx-shake'); later(700, () => document.body.classList.remove('fx-shake')); };
  const rain = (emojis, n = 10) => { for (let i = 0; i < n; i++) later(i * 120, () => fly(emojis[i % emojis.length], 'drop', 2600 + Math.random() * 900, { x: `${5 + Math.random() * 90}vw` })); };
  const tune = (notes, d = 0.14, type = 'sine') => beep(notes, d, type);
  return { fly, bubble, later, shake, rain, tune };
})();

const SHOP_UPGRADES = (() => {
  const { fly, bubble, later, shake, rain, tune } = SHOP_FX;
  const goods = (id, icon, name, price, items) => ({ id, icon, name, price, kind: 'goods', items, fx: () => rain(items.map(i => i[0]), 12) });
  return [
    // ---------- zboží ----------
    goods('sweets', '🍭', 'Sladkosti', 30, [['🍭', 'lízátko'], ['🍫', 'čokoláda'], ['🍬', 'bonbon'], ['🍩', 'kobliha']]),
    goods('bakery', '🥐', 'Pekárna', 60, [['🥐', 'croissant'], ['🥨', 'preclík'], ['🍪', 'sušenka'], ['🧁', 'dortík']]),
    goods('veg', '🥦', 'Zelenina', 80, [['🥦', 'brokolice'], ['🍅', 'rajče'], ['🥒', 'okurka'], ['🌽', 'kukuřice'], ['🧅', 'cibule']]),
    goods('drinks', '🥤', 'Nápoje', 90, [['🥤', 'limonáda'], ['☕', 'kakao'], ['🍵', 'čaj'], ['🧋', 'bubble tea']]),
    goods('ice', '🍦', 'Zmrzlinový stánek', 100, [['🍦', 'zmrzlina'], ['🍧', 'ledová tříšť'], ['🍨', 'pohár']]),
    goods('school', '✏️', 'Papírnictví', 150, [['✏️', 'tužka'], ['📓', 'sešit'], ['🖍️', 'pastelka'], ['📏', 'pravítko']]),
    goods('dairy', '🧀', 'Mlékárna', 180, [['🧀', 'sýr'], ['🧈', 'máslo'], ['🥣', 'jogurt']]),
    goods('fish', '🐟', 'Rybárna', 220, [['🐟', 'ryba'], ['🦐', 'krevety'], ['🦀', 'krab'], ['🦑', 'kalamáry']]),
    goods('toys', '🧸', 'Hračkářství', 250, [['🧸', 'medvídek'], ['🪀', 'jojo'], ['🚗', 'autíčko'], ['🎲', 'kostka'], ['🧩', 'puzzle']]),
    goods('books', '📚', 'Knihkupectví', 280, [['📚', 'knížka'], ['📰', 'noviny'], ['🗺️', 'mapa'], ['📖', 'pohádky']]),
    goods('fruit', '🍓', 'Exotické ovoce', 350, [['🍓', 'jahoda'], ['🍍', 'ananas'], ['🥝', 'kiwi'], ['🥭', 'mango'], ['🍉', 'meloun']]),
    goods('pizza', '🍕', 'Pizzerie', 380, [['🍕', 'pizza'], ['🍝', 'špagety'], ['🥗', 'salát']]),
    goods('sport', '⚽', 'Sport', 400, [['⚽', 'míč'], ['🛹', 'skateboard'], ['🏓', 'pingpong'], ['🪁', 'drak']]),
    goods('clothes', '👕', 'Oblečení', 450, [['👕', 'tričko'], ['👖', 'kalhoty'], ['🧦', 'ponožky'], ['🧢', 'kšiltovka'], ['👟', 'boty']]),
    goods('pets', '🐠', 'Zverimex', 500, [['🐠', 'rybička'], ['🦴', 'kost pro psa'], ['🐢', 'želvička'], ['🪺', 'ptačí budka']]),
    goods('art', '🎨', 'Výtvarné potřeby', 550, [['🎨', 'barvy'], ['🖌️', 'štětec'], ['✂️', 'nůžky'], ['🧶', 'vlna']]),
    goods('music', '🎸', 'Hudebniny', 700, [['🎸', 'kytara'], ['🥁', 'buben'], ['🎺', 'trumpeta'], ['🎹', 'klávesy']]),
    goods('garden', '🌻', 'Zahradnictví', 900, [['🌻', 'slunečnice'], ['🌹', 'růže'], ['🌵', 'kaktus'], ['🪴', 'kytka v květináči']]),
    goods('bistro', '🍔', 'Bistro', 1100, [['🍔', 'hamburger'], ['🌭', 'párek v rohlíku'], ['🍟', 'hranolky'], ['🌮', 'taco']]),
    goods('games', '🎮', 'Hry', 1400, [['🎮', 'ovladač'], ['🃏', 'karty'], ['♟️', 'šachy'], ['🎯', 'terč']]),
    goods('sushi', '🍣', 'Sushi bar', 1800, [['🍣', 'sushi'], ['🍙', 'rýžová koule'], ['🍜', 'polévka'], ['🥟', 'knedlíček']]),
    goods('space', '🔭', 'Vesmírné suvenýry', 3000, [['🔭', 'dalekohled'], ['🪐', 'model planety'], ['🛰️', 'družice'], ['☄️', 'kometa ve skle']]),
    goods('jewels', '💎', 'Klenotnictví', 5000, [['💍', 'prsten'], ['💎', 'diamant'], ['👑', 'korunka'], ['📿', 'náhrdelník']]),
    goods('cakes', '🎂', 'Cukrárna', 600, [['🎂', 'dort'], ['🍰', 'zákusek'], ['🥧', 'koláč'], ['🍮', 'pudink']]),
    goods('bikes', '🚲', 'Kola a koloběžky', 1200, [['🚲', 'kolo'], ['🛴', 'koloběžka'], ['🛼', 'brusle'], ['⛑️', 'helma']]),
    goods('camping', '⛺', 'Kempink', 1600, [['⛺', 'stan'], ['🔦', 'baterka'], ['🎒', 'batoh'], ['🧭', 'kompas']]),
    goods('tech', '🎧', 'Elektronika', 2200, [['🎧', 'sluchátka'], ['📱', 'mobil'], ['💻', 'notebook'], ['⌚', 'hodinky']]),
    goods('models', '✈️', 'Modelářství', 2600, [['✈️', 'letadlo'], ['🚂', 'vláček'], ['⛵', 'plachetnice'], ['🚁', 'vrtulník']]),
    goods('magic', '🪄', 'Kouzelnický krám', 4000, [['🪄', 'kouzelná hůlka'], ['🎩', 'klobouk'], ['🔮', 'křišťálová koule'], ['🧪', 'lektvar']]),
    goods('autos', '🏎️', 'Autosalon hraček', 8000, [['🏎️', 'závoďák'], ['🚙', 'džíp'], ['🚓', 'policejní auto'], ['🚒', 'hasiči']]),
    goods('treasure', '🪙', 'Pirátský poklad', 12000, [['🪙', 'zlaťák'], ['🗝️', 'klíč od truhly'], ['🧭', 'pirátský kompas'], ['🏴‍☠️', 'vlajka']]),

    // ---------- vybavení ----------
    { id: 'flowers', icon: '🌷', name: 'Květiny ve výloze', price: 40, kind: 'decor', note: 'ozdobí pult', fx: () => rain(['🌷', '🌸', '🌼'], 8) },
    { id: 'bell', icon: '🔔', name: 'Zvonek u dveří', price: 50, kind: 'decor', note: 'cinkne, když přijde zákazník', on: 'arrive',
      fx: () => { tune([1568, 1319], 0.18); bubble('🔔 Cink!', 900); } },
    { id: 'balloons', icon: '🎈', name: 'Balónky u vchodu', price: 70, kind: 'decor', note: 'za každého obslouženého zákazníka uletí balónek', on: 'served',
      fx: () => fly('🎈', 'up', 3500, { x: `${10 + Math.random() * 80}vw` }) },
    { id: 'cat', icon: '🐈', name: 'Kočka na pultu', price: 120, kind: 'decor', note: 'občas přejde přes obchod a zamňouká', on: 'arrive', chance: 0.3,
      fx: () => { fly('🐈', 'across rev', 4500, { y: '72vh' }); later(900, () => { bubble('Mňau! 🐾', 1400); tune([880, 660], 0.16, 'triangle'); }); } },
    { id: 'radio', icon: '📻', name: 'Rádio', price: 160, kind: 'decor', note: 'na začátku hry zahraje písničku', on: 'start',
      fx: () => { tune([523, 659, 784, 659, 523, 587, 659, 523], 0.2, 'triangle'); fly('🎵', 'up', 2600, { x: '30vw' }); later(400, () => fly('🎶', 'up', 2600, { x: '60vw' })); } },
    { id: 'lights', icon: '✨', name: 'Světýlka', price: 200, kind: 'decor', note: 'u pokladny se třpytí', fx: () => rain(['✨', '⭐', '💫'], 12) },
    { id: 'sign', icon: '🪧', name: 'Cedule se jménem obchodu', price: 300, kind: 'decor', note: 'nad pultem bude „Obchod • tvoje jméno“', fx: () => bubble(`🪧 Obchod • ${S.settings.name || 'Hugo'}`, 2200) },
    { id: 'dog', icon: '🐕', name: 'Pes hlídač', price: 450, kind: 'decor', note: 'občas zaštěká na zákazníka a zavrtí ocasem', on: 'arrive', chance: 0.3,
      fx: () => { fly('🐕', 'across', 4000, { y: '74vh' }); later(700, () => { bubble('Haf! Haf! 🐶', 1400); tune([300, 300], 0.1, 'square'); }); } },
    { id: 'robot', icon: '🤖', name: 'Robot pomocník', price: 600, kind: 'decor', note: 'pochválí tě, když vrátíš nejmíň mincí', fx: () => { bubble('🤖 Bip bup! Nejmíň mincí, jak to jde!', 2200); tune([880, 1175, 880, 1319], 0.09, 'square'); } },
    { id: 'aquarium', icon: '🐡', name: 'Akvárium', price: 700, kind: 'decor', note: 'za každého obslouženého zákazníka propluje rybička', on: 'served',
      fx: () => fly(['🐠', '🐟', '🐡'][Math.floor(Math.random() * 3)], 'swim', 4000, { y: `${60 + Math.random() * 25}vh` }) },
    { id: 'mall', icon: '🏬', name: 'Obchodní dům', price: 1500, kind: 'decor', note: 'z obchodu je obchodní dům (cedule)', fx: () => { bubble(`🏬 Obchodní dům • ${S.settings.name || 'Hugo'}`, 2400); confetti(50); } },
    { id: 'wallclock', icon: '🕰️', name: 'Hodiny na zdi', price: 250, kind: 'decor', note: 'na začátku hry odbijí', on: 'start',
      fx: () => { tune([784, 659, 523, 392], 0.35, 'triangle'); bubble('🕰️ Bim bam!', 1600); } },
    { id: 'parrot', icon: '🦜', name: 'Papoušek', price: 900, kind: 'decor', note: 'občas se se zákazníkem rozloučí', on: 'served', chance: 0.35,
      fx: () => { fly('🦜', 'across high', 3200, { y: '20vh' }); later(600, () => { bubble(pick(['🦜 Děkujeme, přijďte zas!', '🦜 Krásný den!', '🦜 Nashledanou!']), 1600); tune([1200, 1500, 1200], 0.08, 'square'); }); } },
    { id: 'fountain', icon: '⛲', name: 'Fontána', price: 2500, kind: 'decor', note: 'na začátku hry vystříkne voda', on: 'start',
      fx: () => { fly('⛲', 'grow', 2600); rain(['💧', '💦'], 14); } },
    { id: 'disco', icon: '🪩', name: 'Disko koule', price: 3500, kind: 'decor', note: 'na konci hry diskotéka', on: 'end',
      fx: () => { fly('🪩', 'spin big', 3000); rain(['✨', '🎵', '💃', '🕺'], 14); tune([523, 659, 523, 784, 523, 659, 880, 784], 0.12, 'square'); } },

    // ---------- atrakce ----------
    { id: 'carousel', icon: '🎠', name: 'Kolotoč před obchodem', price: 800, kind: 'show', note: 'točí se u pokladny a na konci hry zahraje', on: 'end',
      fx: () => { tune([392, 523, 659, 523, 392, 523, 659, 784], 0.16, 'triangle'); fly('🎠', 'spin', 3000); } },
    { id: 'van', icon: '🚚', name: 'Dodávka na rozvoz', price: 1000, kind: 'show', note: 'na konci hry rozveze objednávku: +10 Kč do kasy', on: 'end',
      fx: () => { fly('🚚', 'across', 3500, { y: '70vh' }); later(1500, () => bubble('🚚 Rozvoz doručen: +10 Kč', 1800)); } },
    { id: 'rocket', icon: '🚀', name: 'Raketa na střeše', price: 1200, kind: 'show', note: 'na konci hry odstartuje', on: 'end',
      fx: () => { shake(); tune([200, 260, 340, 440, 560, 720], 0.12, 'sawtooth'); fly('🚀', 'launch', 2600, { x: '50vw' }); later(1600, () => confetti(60)); } },
    { id: 'ferris', icon: '🎡', name: 'Ruské kolo', price: 2000, kind: 'show', note: 'na začátku hry se roztočí', on: 'start',
      fx: () => fly('🎡', 'spin big', 3200) },
    { id: 'rainbow', icon: '🌈', name: 'Duha nad obchodem', price: 2500, kind: 'show', note: 'když obsloužíš všechny zákazníky, objeví se duha', on: 'perfect',
      fx: () => { fly('🌈', 'grow', 3500); tune([523, 659, 784, 1047], 0.2); } },
    { id: 'heli', icon: '🚁', name: 'Helikoptéra', price: 5000, kind: 'show', note: 'přiveze jednoho zákazníka navíc (6 místo 5)', on: 'start',
      fx: () => { fly('🚁', 'across high', 3500, { y: '14vh' }); tune([110, 110, 110, 110, 110, 110], 0.06, 'square'); later(1200, () => bubble('🚁 Přivezl jsem dalšího zákazníka!', 1800)); } },
    { id: 'fireworks', icon: '🎆', name: 'Ohňostroj', price: 6000, kind: 'show', note: 'na konci každé hry ohňostroj', on: 'end',
      fx: () => { for (let i = 0; i < 6; i++) later(i * 350, () => { fly(i % 2 ? '🎆' : '🎇', 'boom', 1400, { x: `${15 + Math.random() * 70}vw`, y: `${10 + Math.random() * 40}vh` }); tune([1200 - i * 80, 400], 0.1, 'triangle'); }); confetti(120); } },
    { id: 'unicorn', icon: '🦄', name: 'Jednorožec', price: 10000, kind: 'show', note: 'proběhne po každém zákazníkovi a dýško je dvojnásobné', on: 'served',
      fx: () => { fly('🦄', 'across rev gallop', 3000, { y: '30vh' }); later(300, () => fly('🌈', 'across rev', 3000, { y: '33vh' })); } },
    { id: 'castle', icon: '🏰', name: 'Královský hrad', price: 20000, kind: 'show', note: 'z obchodu je královský obchod: zlatá cedule a zlaté mince', on: 'start',
      fx: () => { bubble(`🏰 Královský obchod • ${S.settings.name || 'Hugo'}`, 2600); tune([523, 659, 784, 1047, 784, 1047], 0.18); confetti(90); } },
    { id: 'train', icon: '🚂', name: 'Vláček kolem obchodu', price: 7000, kind: 'show', note: 'na začátku hry projede vláček', on: 'start',
      fx: () => { fly('🚂', 'across', 4000, { y: '78vh' }); later(350, () => fly('🚃', 'across', 4000, { y: '78vh' })); later(700, () => fly('🚃', 'across', 4000, { y: '78vh' })); tune([660, 660, 880], 0.2, 'square'); later(800, () => bubble('🚂 Šuuu, šuuu!', 1500)); } },
    { id: 'volcano', icon: '🌋', name: 'Sopka za obchodem', price: 12000, kind: 'show', note: 'na konci hry vybuchne (neboj, jen trochu)', on: 'end',
      fx: () => { shake(); fly('🌋', 'grow', 3000); tune([90, 70, 60], 0.3, 'sawtooth'); later(600, () => rain(['🔥', '💥', '🪨'], 16)); } },
    { id: 'zeppelin', icon: '🎈', name: 'Vzducholoď s reklamou', price: 25000, kind: 'show', note: 'na začátku hry přeletí s nápisem tvého obchodu', on: 'start',
      fx: () => { fly('🎈', 'across high', 5000, { y: '12vh' }); later(1000, () => bubble(`🎈 Nakupujte u ${S.settings.name || 'Huga'}!`, 2400)); } },
    { id: 'statue', icon: '🗽', name: 'Zlatá socha prodavače', price: 40000, kind: 'show', note: 'na konci hry zazáří zlatá socha a ohňostroj', on: 'end',
      fx: () => { fly('🗽', 'grow', 3500); rain(['🌟', '🪙', '✨'], 20); tune([523, 659, 784, 1047, 1319, 1568], 0.18); confetti(120); } },

    // ---------- vzácní zákazníci (přijdou občas místo běžného zákazníka) ----------
    { id: 'king', icon: '👑', name: 'Král jako zákazník', price: 3000, kind: 'guest', who: '🤴', gift: 10, line: 'Jsem král a nakupuji jen u nejlepších!',
      note: 'občas přijde král a dá 10 Kč navíc nebo dárek', fx: () => { tune([523, 523, 784, 1047], 0.18, 'triangle'); bubble('🤴 Jsem král a nakupuji jen u nejlepších!', 2200); } },
    { id: 'dino', icon: '🦖', name: 'Dinosaurus jako zákazník', price: 4000, kind: 'guest', who: '🦖', gift: 12, line: 'RAAAWR! Chci nakupovat!',
      note: 'občas přidupe dinosaurus (všechno se otřese) a dá 12 Kč navíc nebo dárek', fx: () => { shake(); tune([110, 90, 70], 0.25, 'sawtooth'); bubble('🦖 RAAAWR! Chci nakupovat!', 2000); } },
    { id: 'alien', icon: '👽', name: 'Mimozemšťan jako zákazník', price: 8000, kind: 'guest', who: '👽', gift: 15, line: 'Bip bip, pozemšťane! Prodej mi něco.',
      note: 'občas přiletí UFO s mimozemšťanem, dá 15 Kč navíc nebo dárek', fx: () => { fly('🛸', 'land', 2600); tune([1400, 1000, 1400, 1000, 1600], 0.1, 'sine'); later(1500, () => bubble('👽 Bip bip, pozemšťane!', 1800)); } },
    { id: 'dragon', icon: '🐉', name: 'Drak jako zákazník', price: 15000, kind: 'guest', who: '🐉', gift: 20, line: 'Platím zlatem z mého pokladu!',
      note: 'občas přiletí drak a dá 20 Kč navíc nebo dárek', fx: () => { fly('🐉', 'across high', 3500, { y: '18vh' }); later(900, () => { fly('🔥', 'across high', 2600, { y: '20vh' }); tune([150, 120, 100, 80], 0.2, 'sawtooth'); bubble('🐉 Platím zlatem z mého pokladu!', 2000); }); } },
    { id: 'ghost', icon: '👻', name: 'Strašidlo jako zákazník', price: 5000, kind: 'guest', who: '👻', gift: 13, line: 'Búúú! Mám rád sladkosti!',
      note: 'občas přiletí strašidlo a dá 13 Kč navíc nebo dárek', fx: () => { fly('👻', 'across rev high', 3200, { y: '24vh' }); tune([400, 350, 300, 250], 0.25, 'sine'); later(700, () => bubble('👻 Búúú! Mám rád sladkosti!', 1800)); } },
    { id: 'pirate', icon: '🏴‍☠️', name: 'Pirát jako zákazník', price: 6000, kind: 'guest', who: '🏴‍☠️', gift: 14, line: 'Arrr! Zaplatím zlaťáky!',
      note: 'občas připluje pirát a dá 14 Kč navíc nebo dárek', fx: () => { fly('⛵', 'across', 3500, { y: '70vh' }); tune([294, 392, 294, 440], 0.18, 'square'); later(900, () => bubble('🏴‍☠️ Arrr! Zaplatím zlaťáky!', 1800)); } },
    { id: 'mermaid', icon: '🧜‍♀️', name: 'Mořská panna jako zákazník', price: 10000, kind: 'guest', who: '🧜‍♀️', gift: 16, line: 'Přináším perly z moře!',
      note: 'občas připluje mořská panna a dá 16 Kč navíc nebo dárek', fx: () => { fly('🧜‍♀️', 'swim', 4000, { y: '65vh' }); rain(['🫧', '🐚'], 10); later(800, () => bubble('🧜‍♀️ Přináším perly z moře!', 1800)); } },
    { id: 'astronaut', icon: '🧑‍🚀', name: 'Astronaut jako zákazník', price: 25000, kind: 'guest', who: '🧑‍🚀', gift: 25, line: 'Přiletěl jsem z Měsíce!',
      note: 'občas přiletí astronaut a dá 25 Kč navíc nebo dárek', fx: () => { fly('🚀', 'land', 2600); tune([200, 300, 450, 700], 0.15, 'sawtooth'); later(1500, () => bubble('🧑‍🚀 Přiletěl jsem z Měsíce!', 1800)); } },
  ];
})();
