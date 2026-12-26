/* Şehir verileri: yaklaşık 2023 nüfusu (bin) ve özel avantajlar.
   Diğer sayılar (ekonomi, asker, gelir) oyun dengesi için nüfustan türetilir. */
window.TH = window.TH || {};
{
  /* Avantaj türleri. v: etki oranı */
  TH.PERK = {
    gelir:    { icon: 'coin',   t: v => `Bu şehrin geliri +%${v}` },
    ticaret:  { icon: 'coin',   t: v => `Tüm ülkenin geliri +%${v}` },
    sanayi:   { icon: 'hammer', t: v => `Asker maliyeti ülke genelinde −%${v}` },
    savunma:  { icon: 'shield', t: v => `Bu şehrin savunması +%${v}` },
    teknoloji:{ icon: 'flask',  t: v => `Teknoloji maliyeti −%${v}` },
    tarim:    { icon: 'wheat',  t: v => `Her tur ${v} gönüllü asker` },
    taarruz:  { icon: 'sword',  t: v => `Buradan çıkan ordular +%${v} güçlü` },
    lojistik: { icon: 'shield', t: v => `Savunma +%${v}, buradan çıkan ordular +%${v >> 1} güçlü` },
    yonetim:  { icon: 'crown',  t: v => `Tüm şehirlerinin savunması +%${v}` }
  };
  /* plaka: [nüfus(bin), tür, değer, avantaj adı] */
  TH.CITY = {
    1:[2270,'tarim',40,'Çukurova bereketi'], 2:[605,'savunma',20,'Nemrut gözcüleri'], 3:[751,'taarruz',12,'Kocatepe ruhu'],
    4:[511,'savunma',30,'Ağrı Dağı siperi'], 5:[340,'teknoloji',8,'Şehzadeler okulu'], 6:[5804,'yonetim',8,'Yönetim ve diplomasi'],
    7:[2696,'gelir',35,'Turizm cenneti'], 8:[172,'savunma',30,'Sarp vadiler'], 9:[1162,'gelir',20,'İncir ve zeytin'],
    10:[1274,'tarim',30,'Kuvayımilliye ruhu'], 11:[229,'taarruz',15,'Kuruluş toprağı'], 12:[285,'savunma',20,'Yüzen adalar'],
    13:[360,'savunma',25,'Beş minareli kale'], 14:[324,'gelir',20,'Orman ürünleri'], 15:[277,'gelir',20,'Göller yöresi'],
    16:[3215,'sanayi',6,'Otomotiv sanayisi'], 17:[570,'savunma',40,'Geçilmez boğaz'], 18:[206,'gelir',18,'Tuz mağaraları'],
    19:[529,'taarruz',10,'Hitit savaş arabaları'], 20:[1059,'ticaret',3,'Tekstil ihracatı'], 21:[1819,'savunma',30,'Bazalt surlar'],
    22:[419,'savunma',20,'Serhat şehri'], 23:[604,'savunma',25,'Harput Kalesi'], 24:[243,'savunma',18,'Dağ geçitleri'],
    25:[750,'savunma',40,'Aziziye tabyaları'], 26:[916,'teknoloji',15,'Havacılık ve teknoloji'], 27:[2164,'ticaret',4,'Ticaret ve ekonomi'],
    28:[462,'gelir',22,'Fındık bahçeleri'], 29:[149,'gelir',30,'Gümüş madenleri'], 30:[287,'savunma',35,'Cilo zirveleri'],
    31:[1545,'ticaret',3,'Liman ve sofra'], 32:[450,'gelir',22,'Gül bahçeleri'], 33:[1938,'ticaret',4,'Büyük liman'],
    34:[15656,'ticaret',8,'Ekonominin kalbi'], 35:[4480,'ticaret',6,'Ege ticaret yolu'], 36:[274,'savunma',30,'Kars Kalesi'],
    37:[389,'tarim',20,'İstiklal Yolu'], 38:[1446,'ticaret',4,'Kervan ticareti'], 39:[377,'gelir',18,'Trakya bağları'],
    40:[248,'yonetim',2,'Ahilik ocağı'], 41:[2102,'sanayi',8,'Sanayi üretimi'], 42:[2321,'tarim',60,'Tarım ve üretim'],
    43:[576,'gelir',20,'Çini atölyeleri'], 44:[742,'lojistik',24,'Savunma ve lojistik'], 45:[1476,'sanayi',4,'Fabrikalar şehri'],
    46:[1117,'taarruz',14,'Kahramanlık mirası'], 47:[889,'savunma',25,'Taş şehir'], 48:[1067,'gelir',28,'Mavi yolculuk'],
    49:[392,'taarruz',12,'Malazgirt ruhu'], 50:[316,'gelir',30,'Kapadokya balonları'], 51:[378,'tarim',20,'Patates ovası'],
    52:[776,'gelir',20,'Fındık diyarı'], 53:[351,'gelir',24,'Çay bahçeleri'], 54:[1099,'sanayi',4,'Vagon fabrikası'],
    55:[1377,'taarruz',12,'19 Mayıs ruhu'], 56:[347,'savunma',18,'Botan vadisi'], 57:[230,'savunma',25,'Yarımada kalesi'],
    58:[650,'yonetim',3,'Kongre şehri'], 59:[1167,'sanayi',4,'Trakya sanayisi'], 60:[607,'tarim',25,'Yeşilırmak ovası'],
    61:[825,'ticaret',3,'İpek Yolu limanı'], 62:[89,'savunma',45,'Munzur siperi'], 63:[2214,'tarim',45,'Harran ovası'],
    64:[378,'gelir',18,'Halı dokumacılığı'], 65:[1128,'savunma',25,'Van Kalesi'], 66:[420,'tarim',22,'Buğday tarlaları'],
    67:[591,'sanayi',4,'Kömür madenleri'], 68:[439,'sanayi',3,'Kamyon fabrikası'], 69:[86,'savunma',40,'Bayburt Kalesi'],
    70:[263,'gelir',22,'Elma bahçeleri'], 71:[284,'sanayi',6,'Savunma sanayisi'], 72:[648,'gelir',28,'Petrol kuyuları'],
    73:[570,'savunma',28,'Cudi siperi'], 74:[207,'gelir',20,'Amasra kıyıları'], 75:[93,'savunma',35,'Serhat kışı'],
    76:[209,'tarim',18,'Kayısı ovası'], 77:[305,'gelir',30,'Termal kaynaklar'], 78:[255,'sanayi',5,'Demir çelik'],
    79:[156,'savunma',25,'Ravanda Kalesi'], 80:[558,'taarruz',10,'Akıncı yurdu'], 81:[409,'gelir',18,'Orman ve deniz']
  };
  /* Rakip karakterleri. w: [ekonomi, asker, savunma, teknoloji] harcama ağırlığı; r: saldırı için aradığı güç oranı; h: saldırı isteği */
  TH.PERS = [
    { n: 'Savaşçı',   d: 'Sık saldırır, zayıfı affetmez.',      w: [2, 6, 1, 1], r: 1.15, h: .60 },
    { n: 'Tüccar',    d: 'Önce ekonomisini büyütür.',           w: [6, 3, 1, 1], r: 1.45, h: .30 },
    { n: 'Kale beyi', d: 'Surlarını örer, nadiren saldırır.',    w: [2, 3, 5, 1], r: 1.60, h: .20 },
    { n: 'Fırsatçı',  d: 'Komşusu zayıflayınca atılır.',        w: [3, 4, 1, 1], r: 1.35, h: .55 },
    { n: 'Bilgin',    d: 'Teknolojiyle güçlenir.',              w: [3, 3, 1, 4], r: 1.35, h: .30 },
    { n: 'Dengeli',   d: 'Her alana eşit yatırım yapar.',       w: [3, 3, 2, 2], r: 1.30, h: .40 }
  ];
  /* Zorluk. inc: rakip geliri, rise: sen büyüdükçe rakip gelirinin artışı, army: rakip başlangıç ordusu, h: saldırı isteği,
     focus: rakiplerin seni hedef alma eğilimi, grace: barış turu, money/troops: başlangıç hazinen ve ek askerin, cap: merkez desteği */
  TH.DIFF = [
    { n: 'Kolay',  d: 'Rakip orduları zayıf, 10 tur barış, bol altın.',             inc: .50, rise: 0,   army: .85, h: .45, focus: -.3, grace: 10, money: 1100, troops: 500, cap: 480 },
    { n: 'Normal', d: 'Dengeli rakipler, 7 tur barış. Büyüdükçe direnç artar.',      inc: .60, rise: 1.2, army: 1.0, h: .55, focus: .05, grace: 7,  money: 900,  troops: 380, cap: 400 },
    { n: 'Zor',    d: 'Güçlü ordular, 5 tur barış. Rakipler sana karşı birleşir.', inc: .66, rise: 2.8, army: 1.12, h: .65, focus: .18, grace: 5,  money: 800,  troops: 320, cap: 375 }
  ];
  /* Oyuncunun seçebileceği renkler */
  TH.COLORS = [
    ['Turkuaz', '#00cfc1'], ['Mor', '#8b2ff5'], ['Fuşya', '#ff2fa8'], ['Turuncu', '#ff8a00'],
    ['Sarı', '#ffd400'], ['Elektrik mavisi', '#1f6bff'], ['Yeşil', '#2fd13a'], ['Mercan', '#ff5147']
  ];
  /* Beylerin ittifaka yatkınlığı, TH.PERS sırasıyla */
  TH.ALLY = [-.18, .2, .05, 0, .15, .1];
  /* Bölümler */
  TH.CHAP = {
    1: { n: 'Türkiye', map: TH.MAP, city: TH.CITY, img: 'img/kabartma-turkiye.webp', box: [-800, -700, 4800, 2600], side: 'Beyliği', leader: 'Beyi', win: "Türkiye'nin Hâkimi", unit: 'il',
         seas: [['Karadeniz', 1960, 175], ['Akdeniz', 1330, 1490], ['Ege Denizi', -40, 860]], boats: [[700, 300, 1], [1900, 60, -1], [2900, 170, 1], [90, 1050, 1], [1250, 1580, -1], [2050, 1560, 1]] },
    2: { n: 'Avrupa', map: TH.MAP2, city: TH.CITY2, img: 'img/kabartma-avrupa.webp', box: [-500, -300, 4600, 3908], side: 'Ordusu', leader: 'komutanı', win: "Avrupa'nın Hâkimi", unit: 'bölge', me: 100, army: 1.25,
         seas: [['Akdeniz', 1650, 3330], ['Karadeniz', 3010, 2640], ['Kuzey Denizi', 980, 1560], ['Atlantik', 90, 2050]], boats: [[1150, 3150, 1], [3130, 2520, -1], [900, 1420, 1], [260, 2350, -1], [1660, 1700, 1], [420, 1300, 1]] }
  };
}
