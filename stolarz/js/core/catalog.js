/* Asystent Stolarski 2.0 – katalog surowców (S), łączników i okuć (H) oraz narzędzi.
   Ceny są SZACUNKOWE (est:true) – użytkownik wpisuje własne; brak ceny = „nie wyceniono”, nigdy 0.
   Wymiary rzeczywiste (T, W) są edytowalne: aplikacja nie zakłada, że wymiar nominalny = rzeczywisty. */
(function (g) {
  'use strict';
  const AS = g.AS || (g.AS = {});
  const CAT = AS.catalog = {};

  const lin = (id, name, sect, T, W, lengths, price, extra) => Object.assign({ id, kind: 'lin', name, sect, T, W, lengths, price, priceUnit: 'mb', est: true, cat: 'drewno', density: 470, grain: true }, extra || {});
  const sheet = (id, name, sect, T, L, W, price, extra) => Object.assign({ id, kind: 'sheet', name, sect, T, L, W, price, priceUnit: 'szt', est: true, cat: 'drewno', density: 650, grain: false, trim: 10 }, extra || {});

  CAT.stockDefaults = () => [
    lin('S01', 'Kantówka strugana 45×45', 'k45x45', 45, 45, [2500, 3000], 4.2),
    lin('S02', 'Kantówka strugana 45×70', 'k45x70', 45, 70, [3000, 4000], 6.5),
    lin('S03', 'Tarcica konstr. C24 strugana 45×95', 'k45x95', 45, 95, [3000, 4000, 5000, 6000], 9.5),
    lin('S04', 'Tarcica konstr. C24 strugana 45×145', 'k45x145', 45, 145, [3000, 4000, 5000, 6000], 14.5),
    lin('S05', 'Tarcica konstr. C24 strugana 45×195', 'k45x195', 45, 195, [4000, 5000, 6000], 21),
    lin('S06', 'Kantówka konstr. 70×70', 'k70x70', 70, 70, [3000, 4000], 12),
    lin('S07', 'Kantówka konstr. 95×95', 'k95x95', 95, 95, [3000, 4000, 5000, 6000], 19),
    lin('S08', 'Łata dachowa impregnowana 38×50', 'l38x50', 38, 50, [3000, 4000, 5000, 6000], 3.8),
    lin('S09', 'Deska heblowana 22×100', 'd22x100', 22, 100, [2500, 3000, 4000], 4.9),
    lin('S10', 'Deska heblowana 25×145', 'd25x145', 25, 145, [3000, 4000], 8.5),
    lin('S11', 'Deska tarasowa / donicowa 28×145', 'd28x145', 28, 145, [2400, 3000, 4000], 12),
    lin('S12', 'Listwa 20×40', 'l20x40', 20, 40, [2400], 2.6),
    lin('S13', 'Deska elewacyjna (podbitka) 19×121', 'd19x121', 19, 121, [3000, 4000], 6.2),
    sheet('S20', 'Płyta wiórowa laminowana 18 mm', 'plw18', 18, 2800, 2070, 230, { density: 650 }),
    sheet('S21', 'Sklejka liściasta 18 mm', 'skl18', 18, 2500, 1250, 290, { density: 620, grain: true }),
    sheet('S22', 'Płyta OSB/3 12 mm', 'osb12', 12, 2500, 1250, 68, { density: 620 }),
    sheet('S23', 'Płyta OSB/3 18 mm', 'osb18', 18, 2500, 1250, 98, { density: 620 }),
    sheet('S24', 'Płyta HDF 3 mm', 'hdf3', 3, 2800, 2070, 55, { density: 880 }),
    sheet('S25', 'Sklejka liściasta 12 mm', 'skl12', 12, 2500, 1250, 210, { density: 620, grain: true }),
    sheet('S26', 'Płyta poliwęglanowa lita 4 mm (okienko)', 'pc4', 4, 2050, 1250, 160, { density: 1200, cat: 'pozostale' }),
    { id: 'S30', kind: 'roll', name: 'Siatka zgrzewana ocynk. 19×19 / 1,45 mm, rolka 1000 mm × 25 m', sect: 'siatka1000', T: 1.5, W: 1000, lengths: [25000], price: 210, priceUnit: 'szt', est: true, cat: 'pozostale', density: 0, grain: false },
    { id: 'S31', kind: 'area', name: 'Gont bitumiczny (paczka 3 m²)', sect: 'gont', T: 3, pack: 3, price: 105, priceUnit: 'op', est: true, cat: 'pozostale', waste: 0.1 },
    { id: 'S32', kind: 'area', name: 'Papa podkładowa (rolka 1×15 m)', sect: 'papa', T: 1, pack: 15, price: 95, priceUnit: 'op', est: true, cat: 'pozostale', waste: 0.12 },
    { id: 'S33', kind: 'order', name: 'Blacha trapezowa T-8 z filcem antykondensacyjnym, na wymiar', sect: 'blacha', T: 0.5, coverW: 1150, price: 52, priceUnit: 'm2', est: true, cat: 'pozostale' },
    { id: 'S34', kind: 'order', name: 'Płyta bitumiczna falista 2000×950', sect: 'bitfala', T: 3, coverW: 860, price: 38, priceUnit: 'szt', est: true, cat: 'pozostale' },
    { id: 'S40', kind: 'unit', name: 'Bloczek betonowy fundamentowy 380×240×120', sect: 'bloczek', price: 6.5, priceUnit: 'szt', est: true, cat: 'pozostale', density: 2100 },
    { id: 'S41', kind: 'unit', name: 'Płyta chodnikowa 500×500×50 (pod słupek)', sect: 'plytka50', price: 14, priceUnit: 'szt', est: true, cat: 'pozostale', density: 2200 },
  ];

  /* Łączniki i okucia: pack – sztuk w opakowaniu (null = na sztuki) */
  CAT.hw = {
    'wkret-3.5x16': { name: 'Wkręt do drewna 3,5×16 (plecy HDF)', pack: 200, price: 12, cat: 'okucia' },
    'wkret-4x40': { name: 'Wkręt do drewna 4×40', pack: 200, price: 18.5, cat: 'okucia' },
    'wkret-4x50': { name: 'Wkręt do drewna 4×50', pack: 200, price: 21, cat: 'okucia' },
    'wkret-5x70': { name: 'Wkręt do drewna 5×70', pack: 100, price: 24, cat: 'okucia' },
    'wkret-6x120': { name: 'Wkręt konstrukcyjny 6×120 (łeb talerzowy)', pack: 50, price: 42, cat: 'okucia' },
    'wkret-6x160': { name: 'Wkręt konstrukcyjny 6×160 (łeb talerzowy)', pack: 50, price: 55, cat: 'okucia' },
    'wkret-dach': { name: 'Wkręt farmerski 4,8×35 z uszczelką', pack: 250, price: 49, cat: 'okucia' },
    'konfirmat-7x50': { name: 'Konfirmat 7×50 + zaślepka', pack: 100, price: 22, cat: 'okucia' },
    'kolek-8x35': { name: 'Kołek bukowy ryflowany 8×35', pack: 100, price: 9, cat: 'okucia' },
    'nosnik-5': { name: 'Nośnik półki Ø5 mm', pack: 50, price: 8, cat: 'okucia' },
    'gwozdz-pap': { name: 'Gwóźdź papowy ocynk. 3,0×20', pack: 1000, packUnit: 'g', price: 15, cat: 'okucia' },
    'zszywki': { name: 'Zszywki 10 mm + podkładki do siatki', pack: 1000, price: 14, cat: 'okucia' },
    'katownik-90': { name: 'Kątownik ciesielski 90×90×65 ocynk.', pack: null, price: 2.9, cat: 'okucia' },
    'lacznik-krokw': { name: 'Łącznik krokwiowy (LK) ocynk.', pack: null, price: 2.4, cat: 'okucia' },
    'kotwa-slupa': { name: 'Kotwa słupa / podstawa regulowana', pack: null, price: 28, cat: 'okucia' },
    'sruba-m10': { name: 'Śruba zamkowa M10×140 + nakrętka + podkładka', pack: null, price: 3.5, cat: 'okucia' },
    'zawias-pas': { name: 'Zawias pasowy 300 mm ocynk.', pack: null, price: 9, cat: 'okucia' },
    'zawias-maly': { name: 'Zawias pasowy 150 mm (klapa gniazd)', pack: null, price: 5, cat: 'okucia' },
    'zasuwa': { name: 'Zasuwa / skobel z kłódką', pack: null, price: 12, cat: 'okucia' },
    'kratka-went': { name: 'Kratka wentylacyjna z siatką 140×140', pack: null, price: 9, cat: 'okucia' },
    'prowadnica': { name: 'Prowadnice kulkowe pełnego wysuwu (para)', pack: null, price: 32, cat: 'okucia' },
    'uchwyt': { name: 'Uchwyt meblowy', pack: null, price: 7, cat: 'okucia' },
    'stopka': { name: 'Stopka regulowana meblowa', pack: null, price: 3, cat: 'okucia' },
    'antywyw': { name: 'Zabezpieczenie antywywrotne do ściany (komplet, kołki dobrać do ściany)', pack: null, price: 9, cat: 'okucia' },
    'wieszak-45': { name: 'Wieszak belki 45×70 ocynk. (z gwoździami)', pack: null, price: 2.2, cat: 'okucia' },
    'lacznik-plaski': { name: 'Łącznik płaski perforowany 40×200', pack: null, price: 1.6, cat: 'okucia' },
    'kotwa-blok': { name: 'Kotwienie podwaliny do bloczka: pręt M10 wklejany + kątownik', pack: null, price: 9, cat: 'okucia' },
    'gasior': { name: 'Gąsior / obróbka kalenicowa (mb)', pack: null, price: 22, cat: 'pozostale' },
    'filc-tasma': { name: 'Taśma uszczelniająca kalenicy (mb)', pack: null, price: 4, cat: 'pozostale' },
    'wkret-4x60': { name: 'Wkręt do drewna 4×60 (okładzina)', pack: 200, price: 26, cat: 'okucia' },
    'gwozdz-hdf': { name: 'Gwoździk / zszywka do pleców HDF', pack: 200, price: 7, cat: 'okucia' },
    'klej-d3': { name: 'Klej do drewna D3 (0,5 kg)', pack: null, price: 26, cat: 'wykonczenie' },
    'impregnat': { name: 'Impregnat / lazura do drewna (litr)', pack: null, price: 35, cat: 'wykonczenie' },
    'olej': { name: 'Olej do mebli (litr)', pack: null, price: 55, cat: 'wykonczenie' },
    'papier': { name: 'Papier ścierny P120/P180 (komplet)', pack: null, price: 15, cat: 'wykonczenie' },
    'folia-don': { name: 'Folia kubełkowa / geowłóknina do wyłożenia donicy (m²)', pack: null, price: 6, cat: 'pozostale' },
  };

  /* Narzędzia (profil użytkownika – preferencje, nie ograniczenia) */
  CAT.tools = [
    ['ukosnica', 'Piła ukośnica (miter + bevel)'], ['tarczowa', 'Pilarka tarczowa ręczna z prowadnicą'], ['stolowa', 'Pilarka stołowa'],
    ['wyrzynarka', 'Wyrzynarka'], ['tasmowa', 'Mała piła taśmowa'], ['reczna', 'Piła ręczna płatnica / japońska'],
    ['wkretarka', 'Wiertarko-wkrętarka'], ['wiertarka-st', 'Wiertarka stołowa'], ['frez-maly', 'Frezarka górnowrzecionowa mała (6/8 mm)'],
    ['frez-duzy', 'Frezarka górnowrzecionowa duża (8/12 mm)'], ['dluta', 'Dłuta + młotek'], ['przymiar', 'Przymiar do kołków / szablon'],
    ['scisk', 'Ściski stolarskie'], ['szlifierka', 'Szlifierka oscylacyjna / mimośrodowa'], ['zszywacz', 'Zszywacz tapicerski'], ['nozyce', 'Nożyce do blachy'],
  ];
  CAT.defaultTools = ['ukosnica', 'tarczowa', 'wyrzynarka', 'wkretarka', 'scisk', 'szlifierka', 'zszywacz'];

  /* Operacje: kolejność warsztatowa i narzędzia */
  CAT.ops = {
    cut: { name: 'Cięcie na długość', order: 1, tools: ['ukosnica', 'tarczowa', 'stolowa', 'reczna'] },
    angle: { name: 'Cięcie kątowe / skos', order: 2, tools: ['ukosnica', 'tarczowa', 'stolowa', 'reczna'] },
    rip: { name: 'Cięcie wzdłużne / formatowanie', order: 2, tools: ['stolowa', 'tarczowa'] },
    notch: { name: 'Wycięcie (wrąb, siodło, zacios)', order: 3, tools: ['tarczowa', 'wyrzynarka', 'tasmowa', 'reczna', 'dluta'] },
    tenon: { name: 'Czop', order: 3, tools: ['tarczowa', 'stolowa', 'tasmowa', 'reczna', 'frez-duzy'] },
    mortise: { name: 'Gniazdo', order: 4, tools: ['frez-duzy', 'frez-maly', 'dluta', 'wkretarka'] },
    groove: { name: 'Wpust / rowek', order: 4, tools: ['frez-maly', 'frez-duzy', 'stolowa'] },
    rebate: { name: 'Wręg', order: 4, tools: ['frez-maly', 'frez-duzy', 'stolowa'] },
    chamfer: { name: 'Faza / zaokrąglenie krawędzi', order: 6, tools: ['frez-maly', 'szlifierka'] },
    hole: { name: 'Wiercenie', order: 5, tools: ['wiertarka-st', 'wkretarka', 'przymiar'] },
    mark: { name: 'Oznaczenie (ID, baza, strona zewnętrzna)', order: 7, tools: [] },
    finish: { name: 'Wykończenie (szlif, impregnacja)', order: 9, tools: ['szlifierka'] },
  };

  /* Typy frezów (ilustracja + opis) */
  CAT.bits = {
    prosty: 'Frez prosty (palcowy) – wpusty, gniazda, wręby',
    rowkujacy: 'Frez rowkujący tarczowy – wąskie wpusty od krawędzi',
    wreg: 'Frez do wręgów z łożyskiem',
    fazujacy: 'Frez fazujący 45° z łożyskiem',
    zaokr: 'Frez zaokrąglający R z łożyskiem',
    kopiujacy: 'Frez kopiujący (wzorcujący) z łożyskiem – praca z szablonem',
  };

  CAT.sectDims = (stock, sect) => { const s = stock.find(x => x.sect === sect && !x.garage); return s ? { T: s.T, W: s.W } : null; };
  CAT.bySect = (stock, sect) => stock.filter(x => x.sect === sect);
  CAT.choices = (stock, kinds, filter) => stock.filter(s => kinds.includes(s.kind) && !s.garage && (!filter || filter(s))).map(s => ({ v: s.sect, label: s.name }));
})(typeof globalThis !== 'undefined' ? globalThis : window);
