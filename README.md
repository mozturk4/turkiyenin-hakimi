# Türkiye'nin Hâkimi

Türkiye'nin 81 ilinin gerçek sınırlarıyla oynanan, sıra tabanlı bir şehir fethetme oyunu. Bir il seçer, komşularını fetheder ve 80 yapay zekâ rakibe karşı haritanın tamamını almaya çalışırsın.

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
- 81 ilin tamamını alan kazanır.

Oyun her hamlede tarayıcıya kaydedilir ve sayfa yenilenince kaldığı yerden devam eder.

## Dosyalar

| Dosya | Görevi |
| --- | --- |
| `js/map-data.js` | İl sınırları ve komşuluklar (üretilmiş dosya) |
| `js/data.js` | Şehir özellikleri, rakip karakterleri, zorluk ayarları |
| `js/engine.js` | Oyun kuralları: ekonomi, savaş, tur |
| `js/ai.js` | Yapay zekâ rakipler |
| `js/mapview.js` | Harita çizimi, kamera, efektler |
| `js/audio.js` | Ses efektleri ve müzik |
| `js/ui.js` | Paneller, kayıt ve oyun akışı |
| `tools/build_map.py` | `map-data.js` dosyasını GeoJSON'dan üretir |

## Veri kaynakları

- İl sınırları: [alpers/Turkey-Maps-GeoJSON](https://github.com/alpers/Turkey-Maps-GeoJSON), Apache 2.0. İzdüşümü değiştirildi ve oyun biçimine çevrildi. Lisans metni `licenses/` klasöründe.
- Komşu kara parçaları: [world-atlas](https://github.com/topojson/world-atlas) (Natural Earth).
- Nüfuslar yaklaşık 2023 değerleridir. Ekonomi ve asker sayıları oyun dengesi için türetilmiştir.
