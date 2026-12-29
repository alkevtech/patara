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

## Patara oyunları

`oyunlar/` altında Patara Kart ile oynanan oyunlar: <https://hakanatas.github.io/patara/oyunlar/>
Hepsi yalnızca Patara'nın pedlerinin gönderdiği girişlerle oynanır (↑ ↓ ← →, Space, Enter, sol tık, sağ tık); altta canlı bir ped şeridi dokunulan pedi gösterir. Oyun listesi de Patara ile gezilir (← → seç, Space aç).

### Patara'yı öğren (7–14 yaş)

| Oyun | İçerik |
| --- | --- |
| `kumsal.html` Kumsal Koşusu | Sonsuz koşu: yavru Patara Patara kumsalında ay ışığını izleyip denize koşar. SPACE (ya da ↑) zıpla: kısa dokunuş yeter, basılı tutunca zıplamaya devam eder, inişten hemen önceki basış da sayılır; ↓ eğil. Kum kaleleri, kova-kürek, kütük, yengeç, alçak ve yüksek uçan martılar; plastik çöp toplanır. Her engel türü ilk geldiğinde oyun yavaşlar ve "ŞİMDİ!" der. Kolay (5 can, ipuçlu) ve Normal (3 can); yüksek martının önü ve ardı hep boş bırakılır. Karşı kıyıda dağlar ve antik fener, köpüren kıyı, kafesli kaplumbağa yuvaları; oyun sonunda deniz kaplumbağaları hakkında gerçek bir bilgi |
| `ped-avcisi.html` Ped Avcısı | Ekrandaki Patara'nın pedlerine kıskaçlı kablolarla nesneler bağlıdır (sol kol muz, elma, oyun hamuru, kaşık; sağ kol folyo, madeni para, anahtar, kalem çizgisi). Bir nesne ve pedi yanar, süre bitmeden ona dokunulur; turdan önce 3-2-1 sayımı. Seviyeler: Keşfet (8 pedin hepsini bul; her dokunuşta pedin adı ve bilgisayara giden tuş), Sol kol, Sağ kol, İki kol, Şimşek. Yanlış pede dokununca hangi ped olduğunu gösterir; tepki süresi ölçülür |
| `ritim.html` Ritim Kaplumbağası | Notalar ← ↓ ↑ → şeritlerinden (pesten tize) ve SPACE davul şeridinden düşer; çizgiye gelince doğru pede dokunan melodiyi çalar. Notaların üstünde hangi pede dokunulacağını gösteren ok vardır; Normal ve Yavaş tempo. Ay ışığında kumsal konseri: ampul zinciri ritimle yanar, yengeç seyirciler vuruşta zıplar. Şarkılar: Küçük Yıldız, Neşeye Övgü, Frère Jacques ve özgün Patara Dansı. Ekrandaki Patara'nın piyanosunda çalınan nota yanar; oyun sonunda ezgi kartın piyanosu için nota adlarıyla yazılır |

**iPad:** Patara USB klavye ve fare olarak tanındığı için iPad'de de çalışması beklenir (USB-C iPad'de USB-C kablo, Lightning iPad'de Lightning–USB 3 Kamera Adaptörü). Oyunlar Safari için hazırlandı: ses ilk dokunuşta ya da tuşta açılır (Safari'nin ses kilidi), ekrana parmakla dokunmak oyunu başlatır ama Patara oyunlarında ped (sol tık) sayılmaz; Patara'nın L CLICK / R CLICK pedleri fare olarak sayılır. Dikey ekranda menü bütün alanı kullanır, uzun basma menüsü ve çift dokunuşta yakınlaşma kapalıdır. iPad ekranlarında (dikey, yatay, mini, Pro) öykünmeyle denendi; gerçek iPad ve kartla denenmedi.

Bu üç oyun ve Herkes için Patara oyunları düz Canvas 2D ile çizilir (`ortak.js` içindeki `OYUN.baslat` döngüsü, çizimler `O.onbellek` ile bir kez ekran dışına çizilir); rekorlar tarayıcıda saklanır.

### Herkes için Patara (özel eğitim, otizm)

Otizmli (OSB) öğrenciler için sakin oyunlar. Hepsi aynı akışla ilerler: menüde Önce–Sonra kartı ("Önce Duygular → Sonra balonlar"), üstte kaç tur kaldığını gösteren jeton panosu, jetonlar dolunca öğretmenin seçtiği kısa ödül, sonra hep aynı "Bitti" ekranı. Süre baskısı, puan, kaybetme ve hata sesi yok. Yanlış seçimde doğru kart yavaşça parlar ve yönerge yeniden söylenir (hatasız öğrenme). Yanıt gelmezse aynı ipucu belirli bir süre sonra kendiliğinden gelir. Renkler soluk, hareket yavaş, yanıp sönme yok, sesler kısık ve yumuşak; yönergeler tarayıcının Türkçe sesiyle okunur.

| Oyun | İçerik |
| --- | --- |
| `bas-gor.html` Bas ve Gör | Neden–sonuç. Her ped: herhangi bir pede (ya da ekrana) dokununca sakin bir an (balon, çiçek, Patara dansı, kabarcık, kayan yıldız, deniz kaplumbağası). Işıklı ped: yalnızca gösterilen pede dokun. Bekle, şimdi: "Bekle" kartı dolarken bekle, "Şimdi!" deyince dokun |
| `duygular.html` Duygular | Mutlu, üzgün, şaşkın, kızgın Patara yüzleri. Basamaklar: Tanış (gör ve duy), Aynısını bul (eşleme), Hangisi? (adı söylenen yüzü bul, okuma gerekmez), Dört yüz, Durumlar (dondurması düştü, hediye geldi, balon patladı, kulesi yıkıldı…) |
| `sira-bende.html` Sıra Bende | İki oyuncu, bir Patara: sol kol ve sağ kol. Sırası gelenin kartı parlar ve adı söylenir; birlikte kule yapılır, bahçeye çiçek dikilir ya da gizli resim açılır. Sırası olmayanın basışı sayılmaz, yalnızca "bekle" eli görünür. İkinci oyuncu öğretmen olabilir |
| `adim-adim.html` Adım Adım | Günlük rutinler görsel çizelgeyle: el yıkama, diş fırçalama, okula hazırlık, uyku. İzle (sıradaki adım gelir, dokununca yerine oturur), İki kart, Üç kart. Her biten rutin bir jeton |
| `eslestir.html` Eşleştir | Ortadaki nesneyi doğru kutuya koy: renk, şekil, aynı resim, üç kutu |
| `sakin-ol.html` Sakin Ol | Nefes molası: pedi basılı tut, nefes al (daire büyür, kaplumbağa yükselir); bırak, nefes ver. Rehberli (4 sn al, 5 sn ver), serbest ve süresiz "sessiz köşe" |

`ogretmen.html` öğretmen ayarları (oyunlarda sağ üstte ⚙): öğrencinin adı, Sıra Bende oyuncu adları, tur sayısı (3–10), ödül (balonlar, yıldızlar, Patara dansı, müzik ya da yalnızca "Aferin"), ses düzeyi, sesli yönerge, ipucu süresi, pedin kaç saniye basılı kalınca sayılacağı (kazara dokunuşlar için), art arda basma süzgeci, yüksek kontrast ve hareket. Her oyunun sonucu (bağımsız ve ipuçlu tur, süre) kayda geçer; kayıt tablosu öğrenciye göre süzülür, yazdırılır ya da CSV olarak indirilir. Ayarlar ve kayıtlar yalnızca o tarayıcıda tutulur. Seviye, menüde ↑ ↓ ile seçilir. Ortak katman `oyunlar/ozel.js` ve `ozel.css`'tir.

### BIOBUZZ (ortaokul)

Ortaokul öğrencileri ve FTC'ye hazırlanan takımlar için iki oyun.
FIRST Tech Challenge 2026–27 sezon oyunu BIOBUZZ™'ın arı, polen, nektar, kovan ve biyolojik çeşitlilik temasından esinlenir (resmî FIRST içeriği değildir).
Yalnızca Patara'nın pedlerinin gönderdiği girişlerle oynanır: ↑ ↓ ← →, Space, Enter, sol tık, sağ tık. Altta canlı bir ped şeridi dokunulan pedi gösterir.

| Oyun | İçerik |
| --- | --- |
| `arena.html` BIOBUZZ Arenası | Gerçek BIOBUZZ sahasının yayın kamerası açısından 3B canlandırması; ölçüler kılavuzdan (inç). Phaser Matter fiziğiyle yerde yuvarlanan toplar ve robotlar, 3B balistik atış (sabit hızlı fırlatıcı, hücre ağzından düşerse girer), tahterevalli gibi devrilen kovanlar, halka-boru çiçek kuleleri, sürüş ekipleri, FTC yayın skorbordu. Kurallar Yarışma Kılavuzu TU11: 2'ye 2, 30 sn AUTO (pedlerle yazılan program ve atış önizlemesi), 8 sn geçiş, 2 dk TELEOP; devirme +20 ve insan oyuncu nektarı, son 60 sn çiçeklere nektar (G410), çiçek sahipliği, en alttaki nektar, bahçe, ayrılma, park, G407/G408, Tablo 10-2 ve Sürü/Polenleyici RP. Sadeleştirme: devrilme eşiği yük birimiyle (polen 1, nektar 2; ≥ 7) |
| `atici.html` Kovan Atıcısı | 8 bölümlük eğik atış: açı, hız, rüzgâr, engeller, hareketli hedefler; hafif polen ve ağır nektar; her atıştan sonra menzil ve tepe yüksekliği (m) |

Oyunlar [Phaser 3.90](https://phaser.io) (MIT, `vendor/phaser/`) ile çalışır; görseller Devre Kasabası'nın mürekkep setiyle (`cocuk/js/patara-cizim.js`) çizilip Phaser dokusuna çevrilir. Ortak giriş, ses ve ped şeridi `oyunlar/ortak.js` içindedir.

## Patara Konsol (3B baskı)

`konsol/`: Patara'nın vidalarla takıldığı oyun konsolu; **her tuş tek parmakla çalışır**. Sol tarafta ↑ ↓ ← →, sağda SPACE ve ENTER. Her tuşta yan yana iki bombe başlı M4 vida var (merkezleri 9,6 mm, başların arası 2 mm): biri tuşun pedine, öbürü GND'ye bağlı; parmak ikisine birden değince devre parmak ucunda kapanır, avucun toprağa değmesi gerekmez. Yön haçında toprak vidaları içte, tuş vidaları dıştadır; SPACE'te tuş ortada, iki yanında toprak vardır. Toplam 13 vida (6 tuş + 7 toprak), pulsuz: Ø9 pul komşu vidaya değer. Pedler Patara'ya alt yüzdeki kanallardan geçen 24 AWG tek damarlı kabloyla bağlanır (yollar `uret.py` içinde A* ile bulunur); her yanda tek bir çıplak toprak teli derin oluklardan bütün toprak vidalarını dolaşır, bu vidalar alttan "T" ile işaretlidir. Konsol 240 × 174 mm: Bambu A1 (256 mm) tablasına döndürmeden, tek parça sığar. Patara yüzü yukarı yuvaya oturur, on topuz (M2 × 8 yıldız vida; `PATARA_VIDA` ile M2,5 de seçilebilir) pedlerin tam deliklerinden geçip alttaki somunlara vidalanır. Konsolun alt kenarı CN1–CN3 başlıklarının ağzına kadar geri çekilmiştir; Patara konsoldayken de bunlara Dupont kablo takılabilir. Büyük parçadan önce `patara-konsol-cift-vida-deneme.stl` basılır: 9,0 / 9,6 / 10,4 mm aralıklı üç tuş, en iyi çalışan aralık `CIFT` değerine yazılır. (Avuçluklu eski sürüm: git geçmişinde `90e2f3d`.)

| Dosya | İçerik |
| --- | --- |
| `konsol/index.html` | 3B önizleme (adım adım kurulum), malzeme listesi, baskı ayarları |
| `konsol/uret.py` | Bütün STL'leri üreten parametrik betik (`pip install manifold3d shapely trimesh numpy`) |
| `konsol/veri/patara-kart.json` | Kartın STEP modelinden (EasyEDA Pro) çıkarılan dış hattı, delikleri ve arka yüz parçaları (mm) |
| `konsol/stl/` | Tek parça (240 × 174 mm; `tek-parca.3mf` A1 tablasında düz ve ortalı) ya da sol ve sağ yarı (220 mm tablaya sığar): iki renkli 3MF (gövde + aksan tek nesnede) ve ayrı STL'ler; 2 hizalama kaması ve alt kapak (yalnızca iki yarı için), 10 topuz, çift vida / kol / somun deneme parçaları |
| `konsol/kontrol.py` | Baskı öncesi kontrol: A1 tablasına düz sığma, açık kenar, kopuk parça, gövde/aksan çakışması, 0,8 mm'den ince duvar, tek parmakla basma payı, sinyal–toprak ayrımı, vida/somun/kablo ölçüleri |
| `konsol/gorsel/` | Önizleme görüntüleri |

## Patara Elçisi rozeti (3B baskı)

`rozet/`: Patara elçisi öğrenciler için Ø56 mm, 3 mm kalınlığında, dört renkli rozet. Ortada kartın ön yüz görüntüsünden renklere ayrılan şapkalı Patara kaplumbağasının başı, altta yay üzerinde "PATARA ELÇİSİ", üstte "#24230 AG ROBOTİK", kenarda yeşil çerçeve. Renkler ön yüzde 0,6 mm kakma; rozet **ön yüzü tablada** basılır (model aynalıdır). Arkada ısıl perçin yuvası: 3 cm'lik kopçalı rozet iğnesinin plakası, deliklerinden iki pime (12 mm arayla) dik oturur; plakanın iki yanındaki alçak kenarlar yana kaymayı tutar. Pimler plakanın üstünden 1,8 mm taşar; iğnenin iğnesi açıkken her pimin ucuna temiz havya ucuyla (200–230 °C) 2–3 saniye bastırılır, uç mantar gibi yayılıp Ø~3 mm perçin başı olur. İğne bir daha çıkmaz (sökülmez). Pim çapı için `percin-deneme` parçası (Ø1,8 / 2,0 / 2,2 mm): plakanın zorlamadan oturduğu en kalın pim seçilir, perçin yapma denemesi de bu parçada yapılır.

**İsimli rozet:** `rozet/isimler.txt` dosyasına her satıra bir öğrencinin adını yazıp `python3 uret.py` çalıştır. Kaplumbağanın başı %80'e küçülür, ad başın altında, "PATARA ELÇİSİ" yayının içinde siyah kakma olarak yazılır. Ad önce normal yazıyla tek satıra sığdırılır (büyük harf 4 mm'ye kadar). Sığmazsa dar yazıya, o da olmazsa iki satıra (ad / soyad) geçer; en büyük okunur boyu veren seçilir, en küçük 2,8 mm. Yine sığmayan ad için yalnızca ilk adı yaz.

| Dosya | İçerik |
|---|---|
| `rozet/stl/patara-elcisi-rozet.3mf` | Tek rozet: beyaz, yeşil, bej, siyah parçalar tek nesnede |
| `rozet/stl/patara-elcisi-rozet-x12-a1.3mf` | Bambu A1 tablası için 12 rozet; üstte temizleme kulesine yer |
| `rozet/stl/patara-elcisi-rozet-*.stl` | Her renk ayrı STL |
| `rozet/stl/patara-elcisi-percin-deneme.stl` | Pim çapını seçmek ve havyayla perçin yapmayı denemek için üç yuvalı deneme parçası (Ø1,8 / 2,0 / 2,2 mm) |
| `rozet/isimler.txt` | İsimli rozetler için öğrenci listesi: her satıra bir ad |
| `rozet/stl/isimli/` | `isimler.txt` doluysa: her öğrenciye bir 3MF (`rozet-<ad>.3mf`) ve A1 tablasına 12'şer rozetlik plakalar (`plaka-1-a1.3mf` …); önizleme `gorsel/isimli-onizleme.png` |
| `rozet/uret.py` | Parametrik üretici (yazılar, çap, iğne yuvası, isim satırı `uret.py` başında) |
| `rozet/kontrol.py` | Baskı öncesi kontrol: kapalı parçalar, renk çakışması, 0,4 mm'den ince ayrıntı, tabla |
| `rozet/gorsel/` | Önizleme görüntüleri |

**İsim bantlı yuvarlak rozet (güncel tasarım):** `python3 yuvarlak.py`. Ø60 mm; yeşil çemberde beyaz "PATARA ELÇİSİ" ve "#24230 AG ROBOTİK", ortada kartın ön yüzündeki Patara (siyah konturlu), boydan boya bej isim bandı, altında piyano. Ad tek satırda, banda sığan en büyük boyda (en çok 6,6 mm). Dört filament: beyaz gövde, yeşil, bej, siyah; arkası dümdüz, yapışkanlı iğne yapıştırılır (`PERCIN = True` perçin pimlerini geri getirir). `stl/yuvarlak/yuvarlak-bos.3mf` ve 12'li A1 plakasında bant boştur; `isimler.txt` doluysa isimli rozetler de üretilir (commit etme: depo herkese açık). Kontrol: `yuvarlak_kontrol.py`.

**Kaplumbağa biçimli rozet (alternatif):** `python3 kaplumbaga.py`. Sevimli Patara (`sevimli.py`): büyük baş, iri gözler, açık gülümseme, el sallayan kol (60 × 69 mm, 3 mm). Şapkanın siperinde "PATARA ELÇİSİ", tepesinde "#24230 AG ROBOTİK"; göğüsteki 37 × 22 mm levha tümüyle ad içindir, altında piyano. Yazı tipi Baloo 2 (`veri/`, SIL OFL). Dört filament: yeşil gövde, bej, beyaz, siyah; arkada ısıl perçin yuvası. `TARZ = 'kart'` kartın ön yüzünü birebir izleyen ilk çizimi üretir. `stl/kaplumbaga/kaplumbaga-bos.3mf` ve 12'li A1 plakasında ad alanı boştur; `isimler.txt` doluysa isimli rozetler ve plakalar da üretilir (`Ad/Soyad`: satır oradan bölünür, her satır kendi genişliğine göre büyür). Öğrenci adları herkese açık depoya konmaz: `isimler.txt` değişikliğini ve isimli çıktıları commit etme. Kontrol: `kaplumbaga_kontrol.py`.

Baskı: 0,2 mm katman, destek yok, ön yüz tablada (pürüzsüz tablada en temiz sonuç). Renkler yalnızca ilk 3 katmanda değişir; 12'li plakada filament değişimi ve atık az olur. Rozet başına ~7 g beyaz, toplam ~1 g öbür renkler.

## Patara Taban (3B baskı)

`taban/`: Patara'nın altına giren ince taban. Patara'yı bir MDF plakaya, pedlerinden geçen vidalarla tutturur; kablolar MDF'nin altında döşenir. Kenarda kanat yok: taban kartla aynı hatta, kartın 0,3 mm içinde. Altı 1 mm kapalı zeminli sade bir çerçevedir: ortası tek büyük boşluk, kenarda 5 mm şerit, kolların altı ve vida deliklerinin çevresi dolu. Toplam 4,6 mm; zeminin üstünde 3,6 mm boşluk kalır, çünkü kartın arkasındaki en yüksek parça (buzzer) 3,0 mm; çerçeveye denk gelen birkaç parça üstten açılan ceplere girer, kart düz oturur.

1. Tabanı MDF'nin üstüne koy, deliklerinden Ø2,5–3 mm matkapla MDF'yi del. Taban aynı zamanda delme şablonudur.
2. Patara'yı tabanın üstüne koy. On pedin her birinden bir **M2 vida** geçir (konsoldaki vida): vida pedden, tabandan ve MDF'den geçer. Her pedin çevresinde kart Ø6,2 dolu halkaya basar.
3. MDF'nin altında: pul, kablonun soyulmuş ucu (vidaya "J" kıvrılır), pul, somun.

Vida boyu: 1,6 (kart) + 4,6 (taban) + MDF + yaklaşık 3,5 (pul, tel, somun). 3 mm MDF'de M2 × 14, 4 mm'de M2 × 14, 6 mm'de M2 × 16. Kartın 4 montaj deliğinden de isteğe bağlı M2 / M2,5 vida geçer (Ø2,8). CN1–CN3 başlıklarının ağzının önünde cep vardır (Dupont kablo). USB-C fişi kartın üst kenarından takılır ve kartın altına iner: taban orada (x 57–78, konsoldaki kanalla aynı yer) boydan boya açıktır. Başın iki yan kenarındaki **BOOT** (sol) ve **RESET** (sağ) tuşları kartın arkasında, yandan basılan tuşlardır (STEP modelinde yoklar; yerleri kartın fotoğrafından, ±1 mm): altlarında zemine kadar inen, kenara açık 8 mm'lik cep vardır, tuşlar tabana basmaz ve yandan kalem ucuyla basılır.

| Dosya | İçerik |
|---|---|
| `taban/stl/patara-taban.stl`, `patara-taban.3mf` | Taban (105 × 113 × 4,6 mm, PLA ~19 g); 3MF A1 tablasının ortasına yerleşik; destek gerekmez |
| `taban/uret.py` | Parametrik üretici: kalınlık, vida delikleri, parça açıklıkları; kart verisi `konsol/veri/patara-kart.json` |
| `taban/kontrol.py` | Baskı öncesi kontrol: parçalarla çakışma, ped halkaları ve delikleri, Dupont, USB, BOOT ve RESET cepleri, sarkma |
| `taban/gorsel/` | Önizleme ve ölçülü şema |

Baskı: 0,2 mm katman, en az 3 duvar, %20 dolgu.

## Kaynaklar

- Ürün deposu: <https://github.com/Robotistan/Patara-Board> (Apache‑2.0)
- Ürün kiti: <https://www.robotistan.com/patara-board-urun-kiti>
- Destek: <https://community.robotistan.com/>

## Üçüncü taraf

- Three.js r170 (MIT) — `vendor/three/` (bkz. `vendor/three/LICENSE`)
- Phaser 3.90.0 (MIT) — `vendor/phaser/` (bkz. `vendor/phaser/LICENSE.md`)
- Fraunces ve Instrument Sans (SIL Open Font License) — `assets/fonts/`
