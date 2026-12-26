# Türkiye'nin Hâkimi

Türkiye'nin 81 ilinin gerçek sınırlarıyla oynanan, sıra tabanlı bir şehir fethetme oyunu. Bir il seçer, komşularını fetheder ve 80 yapay zekâ rakibe karşı haritanın tamamını almaya çalışırsın. 81 il tamamlanınca askerî temalı 2. Bölüm, 84 bölgelik Avrupa haritası açılır.

Tarayıcıda çalışır; telefon ve masaüstü ekranlarına uyumludur. Kurulum ya da derleme adımı yoktur.

## Çalıştırma

`index.html` dosyasını tarayıcıda aç ya da depo klasöründe küçük bir sunucu başlat:

```
python3 -m http.server 8000
```

Sonra `http://localhost:8000` adresine git. Yazı tipleri Google Fonts'tan yüklenir; internet yoksa sistem yazı tipi kullanılır.

## Nasıl oynanır

- Kendi iline dokun, **Saldır** de ve parlayan komşulardan birini seç. Hücumdan önce kazanma şansını görürsün.
- **Geliştir** ile asker al, savunmayı ve ekonomiyi güçlendir. Altın tüm ülken için ortaktır.
- **Buraya asker topla** iç şehirlerdeki orduları cepheye çeker.
- Teknoloji her seviyede tüm ordularını %8 güçlendirir.
- **İttifak** 10 tur saldırmazlık ve ortak komşulara karşı asker desteği sağlar. En çok 2 müttefikin olabilir.
- Zayıf, orta ve güçlü şehirlerin saldırı sahnesi ve ganimeti farklıdır.
- Haritanın tamamını alan bölümü bitirir.

Oyun her hamlede tarayıcıya kaydedilir ve sayfa yenilenince kaldığı yerden devam eder.

## Online mod

2-6 kişi aynı haritada eş zamanlı oynar. Kurucu 6 haneli oda kodunu ya da davet bağlantısını paylaşır, herkes lobide ilini seçer. Oyuncu sayısına göre başlangıç illeri arasında 3-5 adım mesafe zorunludur. 41 ili alan ya da ayakta kalan son oyuncu kazanır.

Oyunun kendi sunucusu yoktur. Mesajlar ücretsiz genel MQTT aktarım sunucularından geçer ve oda kodundan türetilen anahtarla şifrelenir. Bu sunucular deneme amaçlıdır, kesintisiz çalışma garantisi vermez. Liste `js/net.js` dosyasındaki `TH.BROKERS` dizisindedir. Online mod HTTPS ya da localhost gerektirir.

## Dosyalar

| Dosya | Görevi |
| --- | --- |
| `js/map-data.js` | İl sınırları ve komşuluklar (üretilmiş dosya) |
| `js/data.js` | Şehir özellikleri, rakip karakterleri, zorluk ayarları |
| `js/map-europe.js`, `js/data-europe.js` | Avrupa haritası ve şehirleri |
| `js/engine.js` | Oyun kuralları: ekonomi, savaş, tur |
| `js/ai.js` | Yapay zekâ rakipler |
| `js/mapview.js` | Harita çizimi, kamera, efektler |
| `js/audio.js` | Ses efektleri ve müzik |
| `js/net.js`, `js/online.js` | Online oda bağlantısı ve ekranları |
| `js/ui.js` | Paneller, kayıt ve oyun akışı |
| `tools/build_europe.js` | Avrupa haritasını üretir |
| `tools/build_map.py` | `map-data.js` dosyasını GeoJSON'dan üretir |

## Veri kaynakları

- İl sınırları: [alpers/Turkey-Maps-GeoJSON](https://github.com/alpers/Turkey-Maps-GeoJSON), Apache 2.0. İzdüşümü değiştirildi ve oyun biçimine çevrildi. Lisans metni `licenses/` klasöründe.
- Komşu kara parçaları: [world-atlas](https://github.com/topojson/world-atlas) (Natural Earth).
- Avrupa bölgeleri: [Natural Earth](https://www.naturalearthdata.com/) idari birimleri (kamu malı), ülke içinde en yakın büyük şehre göre birleştirildi.
- Nüfuslar yaklaşık 2023 değerleridir. Ekonomi ve asker sayıları oyun dengesi için türetilmiştir.
