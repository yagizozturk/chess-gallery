# Feature Specification: Koyu harita

**Feature Branch**: `013-dark-map` | **Created**: 2026-12-13 | **Status**: In progress

## Özet
Ana harita yeni bir görünüme geçiyor: koyu lacivert, kesintisiz bir arka plan üzerinde aşağıdan yukarı tırmanan bir yolculuk. Referans `mockups/01-map.png`. Büyük tablo ekranının yerleşimi için `mockups/02-viewer-layout.png` kullanılır, ama renkleri alınmaz.

## Kullanıcı senaryoları
1. **Haritayı açmak (P1)**: Oyuncu haritayı açar ve kaldığı adımı ekranın ortasında, pedestal üstündeki atın yerinde görür. Altta çözdüğü sarı adımlar, üstte kilitli adımlar ve bölümün final tablosu vardır.
2. **Yukarı tırmanmak (P1)**: Oyuncu bir puzzle çözer ve haritaya döner. Çözülen adım sarıya döner, at bir üstteki adıma geçer. Section bitince yol üstteki section'a devam eder.
3. **Section'ı tanımak (P1)**: Oyuncu haritayı kaydırır. Üstteki bant, ekranın büyük kısmını kaplayan section'ın bilgisini ve rengini gösterir.
4. **Tabloya bakmak (P2)**: Oyuncu section'ın en üstündeki final tabloya basar. Büyük tablo ekranı açılır ve sadece açılmış kareler görünür.
5. **Müze kapısı (P3)**: Bazı section'ların başında (altında) tam genişlikte bir müze kapısı görseli vardır.

## Gereksinimler
### Arka plan ve yön
- FR-001 Haritanın tamamında tek bir koyu arka plan var. Section değişince arka plan değişmez, kaydırıldıkça kesintisiz devam eder.
- FR-002 Arka planda soluk, yuvarlak köşeli tuğla blokları ve küçük dört köşeli yıldızlar dağınık durur. Bunlar kodla çizilir, ekranın kenarlarına yakın durur ve harita ile birlikte kayar. Her şeyin arkasındadırlar: adım, yol ya da süs her zaman üstte görünür.
- FR-003 Yolculuk aşağıdan yukarıya ilerler. Her section'ın ilk adımı altta, final adımı en üstte. Sonraki section bir öncekinin üstünde başlar. Harita, oyuncunun oynayacağı adım ekranın ortasına yakın olacak şekilde açılır.
- FR-004 Adımlar, şimdiki gibi düzgün bir S çizer (009). Dönemeçlerin boş tarafındaki süsler aynen kalır (012).

### Yol ve adımlar
- FR-005 Adımları noktalı bir yol bağlar. Oyuncunun geçtiği kısımdaki noktalar sarıdır, önündeki kısımdakiler soluk.
- FR-006 Path butonu yuvarlak ve kalındır, altında koyu bir kenarı ve yere düşen bir gölgesi vardır (mockup'taki sarı butonlar gibi).
  - Çözülen adım: sarı yüz, turuncu tik.
  - Oynanabilir adım: section'ın rengi, adım tipinin ikonu (010).
  - Kilitli adım: arka plana yakın, soluk bir renk ve ikon.
- FR-007 Oyuncunun kaldığı adım, section renginde normal bir buton; etrafındaki halka Duolingo'daki gibi büyüyüp küçülür (2 sn, scale 0,875→1, opaklık 0,45–1, butonun dış hattı biçiminde, en küçükken de tamamı görünür, `src/features/map/step-pulse.tsx`). "Hareketi azalt" açıksa halka durur. (Önceki at ve pedestal görseli, `assets/map/active-step.png`, kaldırıldı.)
- FR-008 Path butonlarının rengi section'a göre değişir. Renkler haritadaki sıraya göre `sectionPalettes`'ten gelir ve koyu arka plana göre yeniden seçilir.

### Final tablo
- FR-009 Her section'ın final adımı, kullanıcının vereceği "kapalı tablo" görselidir (çerçeve ve kapalı yüz). Tablonun açılmış kareleri görselin içinde gerçek tablodan görünür, kapalı kareler görselde olduğu gibi kalır. Sağ alt köşede mor bir puzzle parçası rozeti durur. Görsel gelene kadar çerçeve kodla çizilir (mockup'taki krem çerçeve), kapalı kareler bugünkü örtüyle kapalıdır.
- FR-009a Final adım oynanacak adım olduğunda at, pedestalıyla tablonun önünde (altında) durur. Ata basmak puzzle'ı açar, tabloya basmak büyük tablo ekranını.
- FR-010 Tablo, tahmin edilene ya da section bitene kadar açılan karelerden fazlasını göstermez.
- FR-011 Final tabloya basınca büyük tablo ekranı açılır. Yerleşimi `mockups/02-viewer-layout.png`'deki gibidir: üstte butonlar, ortada çerçeveli tablo, altta kaide üstünde "LEVEL n" yazısı. n, section'ın haritadaki sırasıdır. Doğru tahminden ve son adımdan sonra bu ekran kendiliğinden açılır (bugünkü gibi).

### Üst kısım
- FR-012 Ekranın en üstünde her zaman tek bir bant durur. Her section'ın başındaki yapışkan bantların yerini alır.
- FR-013 Bant, ekranın görünen kısmının büyük bölümünü kaplayan section'ı gösterir: rengi o section'ın rengidir, içeriği o section'ın bilgileridir. Kaydırma sırasında section değişince bant yumuşak bir geçişle güncellenir.
- FR-014 Bandın içeriği bugünkü section kartıyla aynıdır: "BÖLÜM n", ilerleme (açık kare / toplam), tablo adı ya da "Tablo ?", tahmin butonu ya da durum çipi ve tablonun açılan karelerini gösteren küçük resmi. Küçük resme basınca büyük tablo ekranı açılır.
- FR-015 Sol üst boş kalır. Sağ üstte oyun içi değerler (coin, temiz seri) ve en sağda bir ayarlar butonu durur. Ayarlar butonu mevcut ayarlar ekranını açar. Butonlar mockup'taki beyaz yuvarlak butonlar gibidir.

### Müze kapısı
- FR-016 Bazı section'ların ilk adımının altında, tam ekran genişliğinde bir müze kapısı görseli durur. Görseli kullanıcı verir.
- FR-016a Kapı section başına isteğe bağlıdır ve veritabanında tutulur (012'deki süsler gibi). Section başına en fazla bir kapı vardır. Dosya bir script ile yüklenir ya da kaldırılır, uygulama güncellemesi gerekmez. Kapı PNG, WebP ya da Lottie olabilir. SVG verilirse script onu PNG'ye çevirir.
- FR-016b Kapı, oranını korur. Yüksekliği ekran genişliği ile kapının oranından gelir.
- FR-016c Kapısı olmayan section'lar arasında küçük bir boşluk kalır.

### Dokunulmayanlar
- FR-017 Tab bar uygulamanın çizdiği koyu, yuvarlak bir bardır (mockups/03-band-tabbar.png): tam renkli ikonlar (assets/icons/icon-map, -gallery, -leader, -profile) altında adlarıyla, açık sekme daha açık mor bir zemin üstünde. Ekranların altında durur, üstlerine binmez.
- FR-017a Haritanın üst barında sağda iki beyaz hap: temiz seri (icon-streak), yanında coin (icon-art-pen). Ayarlar Profil'den açılır.
- FR-017b Bant (mockups/03-band-tabbar.png): section renginde, üstü daha açık, koyu alt kenarlı kart; "BÖLÜM n  açık/toplam", büyük yuvarlak harfli tablo adı, krem durum çipi (yazısı section'ın koyu renginde) ya da sarı tahmin butonu, sağda krem çerçeveli küçük resim, yanında iki sarı ışık çizgisi, arkasında açık bir bulut. Renkler sectionPalettes'ten (accentDark, bandEdge).
- FR-018 Sıralı ilerleme, kilitli adım uyarıları, tahmin akışı, "adıma dön" butonu ve geri dönünce perde kalkma animasyonu bugünkü gibi çalışır. Perde bandın küçük resminde kalkar, çünkü final tablo o sırada genelde ekranın dışındadır. Bant o anda başka bir section'ı gösteriyorsa perde kalkmaz, kare doğrudan açık görünür.

## Kullanıcıdan gelecek görseller
| Görsel | Format | Gelene kadar |
|---|---|---|
| Kapalı tablo (çerçeve ve kapalı yüz) | SVG ya da şeffaf PNG (@3x), içindeki tablo penceresinin konumu ile | Kodla çizilmiş çerçeve |
| Müze kapısı | SVG ya da şeffaf PNG, 1290 px genişlik. `npm run gate:set` ile section'a yüklenir | Kapı görünmez |
| At (isteğe bağlı) | Lottie JSON ya da şeffaf PNG, 512×512 | Kodla çizilmiş at |

GIF kullanılmaz, animasyonlar Lottie olur.

## Varsayımlar
- Renkler `mockups/01-map.png`'den alınır ve hepsi `src/theme.ts`'te tanımlanır.
- Tamamlanan adım tipine bakmadan tik gösterir (mockup böyle). Adım tipi ikonları oynanabilir ve kilitli adımlarda kalır.
- Büyük tablo ekranındaki "LEVEL n", section sırasıdır, oyuncu seviyesi değildir.
- Ekranın büyük kısmını kaplayan section, görünen alanın ortasındaki section olarak alınır.
- Onboarding ve puzzle ekranı bu spec'in dışındadır.

## Başarı ölçütleri
- SC-001 Harita açıldığında oyuncunun oynayacağı adım, hiç kaydırmadan görünen alanın ortasındaki üçte birlik bölümdedir.
- SC-002 İki section'ın sınırında kaydırırken bant, ekranın yarısından fazlasını kaplayan section'ı gösterir. Sınırda titreyip ileri geri gitmez.
- SC-003 Bir puzzle çözülüp haritaya dönülünce, 1 saniye içinde at yeni adımda ve yeni kare final tabloda görünür.
- SC-004 Kapanmamış bir tablonun hiçbir ekranda açılmamış karesi görünmez.
- SC-005 Kaydırma, en az 5 section'lı bir haritada da takılmadan akar.

## Kararlar
- Kapı section başına isteğe bağlı, DB'de (FR-016a).
- Bant, açılan kareleri küçük resimde göstermeye devam eder (FR-014).

## Doğrulama
- Jest (129), typecheck, `supabase test db` (398). `gate:set` lokal stack'te denendi: SVG'yi PNG'ye çevirip yükledi, oranı (0.3496) yazdı, `--remove` ile sildi.
- iOS simülatörü, Expo Go, lokal stack: `screenshots/01-start.png` (yeni oyuncu, at ilk adımda), `02-progress.png` (7/9: sarı adımlar, sarı yol, at, final tablo ve puzzle parçası), `03-viewer.png` (büyük tablo ekranı, kaide üstünde "LEVEL 1"). Lokal stack'te tablo görselleri yüklü olmadığı için kareler kapalı görünüyor.
- Sağ üstteki mavi dişli Expo Go'nun kendi butonu, ayarlar butonu onun altında kalıyor.
- Migration'lar (013 ve `drop_get_section_state`) buluta gönderildi. Kapı (`assets/map/section_1_gate.png`) bulutta ve lokalde section 1'e yüklendi, public URL 200 döndü. `screenshots/04-gate-knight.png`: kullanıcının at görseli ilk adımda, altında kapı.

## Açık sorular
1. Kapalı tablo görseli (kullanıcıdan bekleniyor).
2. At görselinin pedestalı yeşil, section renkleri değişince de yeşil kalıyor. Section rengini alması için ya her renk için ayrı bir görsel ya da pedestalsız bir at görseli gerekir (pedestal o zaman kodla çizilir).
