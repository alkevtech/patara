# Patara Board — 3B ürün tanıtım sitesi

[Patara Board](https://github.com/Robotistan/Patara-Board) için, masa üstünde duran etkileşimli bir 3B sahne olarak
tasarlanmış ürün tanıtım sitesi. Safari şapkalı kaplumbağa Patara masada duruyor; muz, elma, kaşık ve oyun hamuru kıskaçlı kablolarla kollarındaki pedlere bağlı; nesnelere
tıkladığınızda akım kablo boyunca ilerler, ped yanar, LED matris ok gösterir ve arkadaki bilgisayar tuşu görür.

Sekiz bölümlük tur (Tak → Kıskaçla → Oyna → Kollar → LED & piyano → Tuşlar → Etkinlikler → Kutuda) ürünü adım adım
anlatır. Her şey yereldir: derleme adımı, paket yöneticisi ya da CDN yoktur.

## Canlı

GitHub Pages ile yayınlanır: <https://hakanatas.github.io/patara/>
`.github/workflows/pages.yml` iş akışı `main` ve geliştirme dalına yapılan her push'ta siteyi yeniden yayınlar.
Depo ayarlarında **Settings → Pages → Source: GitHub Actions** seçili olmalıdır (iş akışı ilk çalıştığında Pages'i
kendisi etkinleştirmeyi dener).

## Yerelde çalıştırma

```bash
node serve.mjs          # → http://localhost:8080
# ya da
python3 -m http.server 8080
```

ES modülleri `http://` gerektirir; `index.html` dosyasını diskten doğrudan açmak çalışmaz.

## İçerik

| Özellik | Nerede |
| --- | --- |
| Kart: gerçek ön/arka baskı (`assets/board-front.webp`, `assets/board-back.webp`; kaynak SVG'ler `assets/` altında) ince bir PCB olarak kesilir, silüet alfa kanalından izlenir; üstüne altın pedler, 5×5 LED, ayak pinleri ve USB‑C eklenir; yön / X / Y tuşları ve piyano baskı üzerinde tıklanabilir | `js/artwork.js`, `js/board.js` |
| İletken nesneler (muz, elma, oyun hamuru, kaşık, kalem çizgisi; folyo, madeni para, anahtar), kıskaçlı kablolar, GND bilekliği, etkinlik kitabı | `js/objects.js`, `js/config.js` |
| Bilgisayar ekranı: kartın kontrol ettiği mini oyun ve “bilgisayarın gördüğü” tuş günlüğü | `js/monitor.js` |
| Sekiz bölümlük tur, kamera odakları ve yüzen etiketler | `js/steps.js`, `js/main.js` |
| Sentezlenmiş ses efektleri (ses dosyası yok) | `js/audio.js` |
| Kaydırmalı klasik sürüm (önceki tasarım) | `klasik/` |

### Kontroller

- **Mutfak / Kırtasiye** nesne setini değiştirir · **GND**: siyah GND kablosunun kıskacını sürükleyip "sen" figürünün eline bırakırsın (elinden çekince kopar; alttaki GND anahtarı ve G tuşu kısayoldur). Kıskaç elinde değilken devre açık kalır: akım nesneden sana geçer, karta dönemez. Kıskaçla bölümünde canlı devre şeması vardır
- **Ses**, **Otomatik** (bölümleri kendi kendine gezer) · **Arayüzü gizle** (veya `H`)
- Klavye: `←` `→` bölüm · `W` `A` `S` `D` yön nesnelerine dokun · boşluk = Space nesnesi · `Enter` bölüm eylemi · `G` GND · `M` ses · `O` otomatik · `R` oyunu sıfırla
- Fare: nesnelere, pedlere, piyano tuşlarına, yön ve X/Y tuşlarına, bilekliğe ve kitaba tıklanabilir; sürükleyerek döndür, tekerlekle yaklaş

`prefers-reduced-motion` animasyonları kısaltır.

## Çocuklar için: Devre Kasabası

`cocuk/` altında ilkokul ve ortaokul öğrencileri (7–14 yaş) için ayrı bir öğrenme sitesi var: <https://hakanatas.github.io/patara/cocuk/>
Yan kaydırmalı, el çizimi bir kasabada yedi istasyon gezilir. Kasabada herkes bir elektronik parçadır (yürüyen LED'ler, dirençler, çip böcekleri, jumper kablolar, butonlar, bazır kuşları, USB treni); dokununca kendilerini anlatırlar. İstasyonlar: Tanış → Tak → Kıskaçla → Halka → İletken mi? → Işık ve müzik → Oyun zamanı.
Her istasyon bir "Sence?" tahminiyle açılır, yakın planda 2–4 görevle sürer ve kısa bir açıklamayla kapanır. Kasabaya 6 iletken nesne saklıdır.

| Dosya | İçerik |
| --- | --- |
| `cocuk/js/metinler.js` | Bütün metinler (istasyonlar, görevler, ipuçları, öğretmen notları); kod bilmeden düzenlenebilir |
| `cocuk/js/kasabalilar.js` | Kasabalılar ve kasaba yapıları (çip evi, kondansatör kulesi, direnç evi, LED lambalar, halka anıtı) |
| `cocuk/js/patara-cizim.js` | Mürekkep çizim seti ve karakterler (Patara, Kıvılcım, Timsah Kıskaç, İletken Dostlar, Silgi, Deniz, Bilgi) |
| `cocuk/js/kamp.js` | Dünya motoru, istasyon kartı, yakın plan ve rehber |
| `cocuk/js/istasyonlar.js` | Yedi istasyonun yakın plan tahtaları |
| `tasarim/karakterler.html` | Karakter tasarım sayfası |

Klavyeyle de oynanır: kasabada `←` `→` (ya da `A` `D`) Patara'yı yürütür, `Enter` istasyona girer, `Boşluk` yakındaki kasabalıyla konuşur ya da nesneyi toplar, `1`–`7` istasyona atlar. Tahtalarda oklar parçalar arasında gezer, `Enter` dokunur ya da parçayı alıp bırakır, `Esc` vazgeçer, `H` ipucu açar. Oyun Salonu'nda oklar Patara'yı yürütür, nesneler `Tab` ile seçilir.

Adres parametreleri: `?tanitimsiz` tanıtımı atlar, `?sifirla` ilerlemeyi siler, `?istasyon=halka` doğrudan bir istasyonla açar.

## Patara ile arı oyunları (BIOBUZZ)

`oyunlar/` altında Patara Kart ile meyvelere dokunarak oynanan dört oyun var: <https://hakanatas.github.io/patara/oyunlar/>
FIRST Tech Challenge 2026–27 sezon oyunu BIOBUZZ™'ın arı, polen, nektar, kovan ve biyolojik çeşitlilik temasından esinlenir (resmî FIRST içeriği değildir).
Hepsi yalnızca Patara'nın pedlerinin gönderdiği girişlerle oynanır: ↑ ↓ ← →, Space, Enter, sol tık, sağ tık. Altta canlı bir ped şeridi dokunulan pedi gösterir.

| Oyun | Pedler | İçerik |
| --- | --- | --- |
| `ucus.html` Polen Uçuşu | ↑ ↓ | Arıyla uç, polen topla, ilaç bulutlarından kaç, kovana bal taşı; çeşitlilik bonusu |
| `dans.html` Sallanma Dansı | ← ↓ ↑ → | Dört şeritli ritim oyunu; dansçı arı gerçek sallanma dansını yapar, sonunda yönü ve uzaklığı açıklanır |
| `bahce.html` Tozlaşma Bahçesi | oklar · Space · Enter | Beş bahçelik bulmaca: polen al, aynı türden tomurcuğu tozlaştır; Enter dans ipucu |
| `yaris.html` Kovan Yarışı | ← → · Space Enter (sol/sağ tık) | İki takım ya da robot arıya karşı: iki pede sırayla dokunarak kanat çırp |

Ortak motor `oyunlar/ortak.js` (giriş, ölçekleme, ses, arı/çiçek/kovan çizimleri), görünüm `oyunlar/ortak.css`; çizimler Devre Kasabası'nın mürekkep setini (`cocuk/js/patara-cizim.js`) kullanır.

## Kaynaklar

- Ürün deposu: <https://github.com/Robotistan/Patara-Board> (Apache‑2.0)
- Ürün kiti: <https://www.robotistan.com/patara-board-urun-kiti>
- Destek: <https://community.robotistan.com/>

## Üçüncü taraf

- Three.js r170 (MIT) — `vendor/three/` (bkz. `vendor/three/LICENSE`)
- Fraunces ve Instrument Sans (SIL Open Font License) — `assets/fonts/`
