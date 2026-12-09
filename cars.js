// Sbírka supersportů. Fotky jsou z Wikimedia Commons pod licencí CC BY-SA (autor a odkaz u každé),
// zmenšené kopie leží ve složce cars/. Rychlost a výkon jsou údaje výrobců (zaokrouhlené).
// tier: common = běžné, rare = vzácné, legend = legendární
(function () {
  const C = 'https://commons.wikimedia.org/wiki/File:';
  const SA4 = 'CC BY-SA 4.0';
  window.CARS = [
    ['car01', 'Porsche 911 GT3 RS', 'common', 296, 525, 'Alexander-93', SA4, 'Porsche_911_GT3_RS_(2022)_1X7A7164.jpg'],
    ['car02', 'Audi R8 V10 plus', 'common', 330, 610, 'Vauxford', SA4, '2018_Audi_R8_Coupe_V10_plus_Front.jpg'],
    ['car03', 'Mercedes-AMG GT Black Series', 'common', 325, 730, 'Alexander-93', SA4, 'Mercedes-AMG_GT_Black_Series_IMG_0324.jpg'],
    ['car04', 'Nissan GT-R', 'common', 315, 570, 'Calreyn88', SA4, 'Nissan_GT-R_7.jpg'],
    ['car05', 'Chevrolet Corvette C8', 'common', 312, 502, 'Alexander Migl', SA4, 'Chevrolet_Corvette_C8_IAA_2021_1X7A0156.jpg'],
    ['car06', 'Honda NSX', 'common', 307, 581, 'Calreyn88', SA4, '2017_Honda_NSX_Auto_5.jpg'],
    ['car07', 'Lamborghini Huracán', 'common', 325, 610, 'Nikolai Bulykin', SA4, 'Салоники,_Lamborghini_Huracan_2015_возле_Grand_Hotel_Palace_(2).jpg'],
    ['car08', 'Ferrari 488 GTB', 'common', 330, 670, 'Alexander-93', SA4, 'Ferrari_488_GTB_1X7A7211.jpg'],
    ['car09', 'McLaren 720S', 'common', 341, 720, 'Ermell', SA4, 'Mclaren_720S_PA280973-PSD.jpg'],
    ['car10', 'Aston Martin Vantage', 'common', 314, 510, 'Vauxford', SA4, '2019_Aston_Martin_Vantage_V8_Automatic_4.0_(1).jpg'],
    ['car11', 'Maserati MC20', 'common', 325, 630, 'Alexander Migl', SA4, 'Maserati_MC20_IAA_2021_1X7A0087.jpg'],
    ['car12', 'Lotus Emira', 'common', 290, 405, 'Alexander-93', SA4, 'Lotus_Emira_IMG_8023.jpg'],
    ['car13', 'Ferrari SF90 XX Spider', 'rare', 320, 1030, 'Calreyn88', SA4, '2024_Ferrari_SF90_XX_Spider_2.jpg'],
    ['car14', 'Lamborghini Aventador', 'rare', 350, 700, 'Alexander Migl', SA4, 'Lamborghini_Aventador_LP700-4_IMG_0004.jpg'],
    ['car15', 'McLaren Senna', 'rare', 340, 800, 'Calreyn88', SA4, 'McLaren_Senna_16.jpg'],
    ['car16', 'Ford GT', 'rare', 348, 656, 'Calreyn88', SA4, '2017_Ford_GT_(94302).jpg'],
    ['car17', 'Porsche 918 Spyder', 'rare', 345, 887, 'Chelsea Jay', SA4, '2015_Porsche_918_Spyder_4.6.jpg'],
    ['car18', 'Lexus LFA', 'rare', 325, 560, 'MrWalkr', SA4, '2011_Lexus_LFA_White.jpg'],
    ['car19', 'Ferrari LaFerrari', 'rare', 350, 963, 'Alexander-93', SA4, 'Ferrari_LaFerrari_GIMS_2024_1X7A2272.jpg'],
    ['car20', 'McLaren P1', 'rare', 350, 916, 'MrWalkr', SA4, '2013_McLaren_P1.jpg'],
    ['car21', 'Mercedes-AMG One', 'rare', 352, 1063, 'Matti Blume', SA4, 'Mercedes-AMG_Project_One,_Frankfurt_(1Y7A3473).jpg'],
    ['car22', 'Lamborghini Revuelto', 'rare', 350, 1015, 'Alexander Migl', SA4, 'Lamborghini_Revuelto_DSC_6985.jpg'],
    ['car23', 'Bugatti Chiron', 'legend', 420, 1500, 'MrWalkr', SA4, 'Bugatti_Chiron_2017.jpg'],
    ['car24', 'Bugatti Veyron', 'legend', 407, 1001, 'M 93', 'CC BY-SA 3.0 DE', 'Bugatti_Veyron_16.4_–_Frontansicht_(3),_5._April_2012,_Düsseldorf.jpg'],
    ['car25', 'Koenigsegg Jesko', 'legend', 480, 1600, 'Alexander-93', SA4, 'Koenigsegg_Jesko_Auto_Zuerich_2023_1X7A1382.jpg'],
    ['car26', 'Koenigsegg Agera RS', 'legend', 447, 1176, 'Calreyn88', SA4, 'Koenigsegg_Agera_RST_2.jpg'],
    ['car27', 'Pagani Huayra', 'legend', 383, 730, 'MB-one (upraveno)', SA4, 'Pagani_Huayra_GIMS_2024_noBG.jpg'],
    ['car28', 'Pagani Zonda F', 'legend', 345, 650, 'MrWalkr', SA4, 'Pagani_Zonda_F_Clubsport.jpg'],
    ['car29', 'Rimac Nevera', 'legend', 412, 1914, 'Miroslav.vajdic', SA4, 'Rimac_-_Nevera_01.jpg'],
    ['car30', 'Hennessey Venom F5', 'legend', 500, 1842, 'Matti Blume', SA4, 'Hennessey_Venom_F5,_GIMS_2018,_Le_Grand-Saconnex_(1X7A1390).jpg'],
  ].map(([id, name, tier, kmh, hp, author, license, file]) =>
    ({ id, name, tier, kmh, hp, author, license, img: `cars/${id}.jpg`, source: C + encodeURIComponent(file) }));
})();
