# Implementation Plan: Tablo ekranları

**Spec**: [spec.md](spec.md) | **Created**: 2026-12-22

## Özet
Yeni bir `painting_facts` tablosu (tablo, dil, sıra 1-3, başlık ≤ 28, metin ≤ 110) ve `localize_painting`'e
eklenen `facts` alanı; içerik `assets/map/painting-facts.json`'dan `npm run painting-fact:sync` ile.
İstemcide üç ekran tek bir klasörde (`src/features/painting/`): ortak altın çerçeve, bilgi kartı ve
müze süsleri (SVG'lerden react-native-svg bileşenleri). Galeri'nin açılmış tablo detayı tam ekran,
haritadaki görüntüleyici "Tablo açıldı" düzeni, eski alt panel yerine "Tablonun hikâyesi".

## Veri (migration `20261222120000_painting_facts.sql`, sadece ekleme)
- `public.painting_facts (painting_id → paintings on delete cascade, locale, position smallint 1..3,
  heading text ≤ 28 ve boş değil, body text ≤ 110 ve boş değil, pk (painting_id, locale, position))`.
  RLS açık, anon/authenticated'dan yetki yok, service_role yazar (painting_descriptions gibi).
- `private.painting_facts(painting_id, locale) → jsonb`: dil → dilin kökü → en; o dilde hiç satır yoksa
  sıradakine düşer (diller karışmaz). `[{heading, body}]` sıralı, yoksa null.
- `private.localize_painting` yeniden tanımlanır: bugünkü hâli + `facts`. Sadece başlığı olan (açılmış)
  tabloya eklenir; açıklama ve öbür alanlar aynen kalır. get_journey ve guess_painting böylece döner.
- Çevrimdışı paket değişmez (clarify: maddeler pakete girmez).
- Cümle sayısı (≤ 2) veritabanında değil: "c. 1665", "St." gibi kısaltmalar yüzünden güvenilir değil;
  sync script'i ve jest testi denetler.

## İçerik
- `assets/map/painting-facts.json`: tablo adı → `{ en: Fact[], tr: Fact[] }` ya da null;
  `Fact = { kind: "look" | "story" | "technique" | "matters", heading, body }`. `kind` sadece
  denetim için (her tabloda en az bir `look`), veritabanına gitmez.
- Kurallar tek yerde: `src/features/painting/fact-rules.ts` (saf). Sync script'i ve jest testi kullanır.
- `scripts/sync-painting-facts.ts` (painting-description:sync'in eşi): listelenen tablonun dillerini
  baştan yazar, listede olmayanı olduğu gibi bırakır, hata varsa hiçbir şeyi değiştirmez.
- `specs/032-painting-screens/facts-review.md`: her madde, tr/en, kaynak linki ve dayanak alıntısı.

## SVG'ler (assets/gallery → yerleri)
Projede SVG dosyası yükleyen bir transformer yok; mevcut düzen çizimleri react-native-svg ile kodda
tutar (`src/features/map/art/`). Aynısı: kaynak SVG'ler `assets/painting/` altına taşınır, çizimler
`src/features/painting/art.tsx`'te birebir (path/gradient aynen) bileşen olur.

| SVG | Nerede |
|---|---|
| spotlight.svg | Ekran 2: tablonun arkasında, üst kenarın ~50 birim üstünde ortalı ışık |
| violet-halo.svg | Ekran 1 ve 3: çerçevenin arkasında ortalı mor ışık |
| velvet-rope.svg | Ekran 2: müzenin altında kadife ip ve direkler (eski yeşil kaidenin yerine) |
| laurel-left/right.svg | Ekran 2: "SEVİYE N"in iki yanında |
| sparkle.svg | Ekran 2: tablonun iki yanında yıldızlar (Hareketi azalt kapalıyken hafif parıldar) |
| museum.svg | Ekran 1 ve 2: müze satırının ikonu |
| plaque.svg | Ekran 2: krem plaketin zemini (yazı uygulamada) |
| frame.svg | Kullanılmaz: sabit oranlı. Aynı görünüş `PaintingFrame.tsx`'in mantığıyla (altın kenar + krem paspartu) her oranda `gold-frame.tsx` |
| close.svg, share.svg, book.svg, arrow-right.svg | Uygulamanın kendi buton ve ikonları (lucide `x`, `share`, `book-open`, `arrow-right`) aynı çizgide; tutarlılık için onlar kullanılır. Dosyalar referans olarak `specs/032-painting-screens/reference/`'a taşınır |
| heart.svg | Kullanılmaz (beğeni yok); referansa taşınır |

Kodla çizilenler: bilgi kartındaki ince ayırıcı çizgi, ekranın üstündeki mor ışıma (radyal gradyan),
plaket yazısı. Eksik asset yok.

## İstemci
- `src/api/types.ts`: `PaintingFact = { heading, body }`, `PaintingInfo.facts?: PaintingFact[] | null`.
- `src/features/painting/`:
  - `facts.ts` (saf): `cardContent(painting)` → maddeler | açıklama | null (geçersiz maddeleri atar);
    `FACT_COLORS` sırası; `paintingYear(year, t)` ("c. " → `painting.circa`: "c. {{year}}" / "y. {{year}}");
    `artistLine`.
  - `layout.ts` (saf): `stageBox(painting, screen, reserved)` tablonun kutusu, min/max sınırlarla.
  - `art.tsx`: Spotlight, VioletHalo, VelvetRope, Laurel, Sparkle, MuseumIcon, Plaque.
  - `parts.tsx`: CloseButton, GoldFrame (altın kenar + krem paspartu), MuseumLine, FactCard (Ekran 1 ve 3'ün ortak kartı).
  - `painting-detail.tsx`: Ekran 1 ve 3'ün ortak tam ekranı (kapat + ortada başlık, kayan içerik, sabit alt buton).
- Ekran 1: `gallery/painting-modal.tsx` açılmış tabloyu tam ekran `PaintingDetail` ile açar
  ("Galerim", müze satırı, "Galeriye dön"); kilitli tablo bugünkü popup.
- Ekran 2: `map/painting-viewer.tsx` yeniden: üstte kapat + Paylaş (kazanma anı ve çevrimiçi), defne +
  "SEVİYE N", kazanma anında "Tablo açıldı!", ışık + yıldızlar + altın çerçevede TileMosaic (örtüler,
  konfeti bugünkü gibi), plaket, müze, kadife ip; sabit altta "Tabloyu keşfet" + "Devam et".
  Açılmamış tablo (clarify): plakette "Tablo ?" + "k/N kare açık", Keşfet yok, Devam et ana buton.
  Arkaya dokunmak artık kapatmaz (sadece kapat ve Devam et); tabloya dokunmak Keşfet'le aynı.
- Ekran 3 (revizyonda kalktı, aşağıya bak): aynı Modal içinde Ekran 2'nin üstünde bir katman (`PaintingDetail`, "Tablonun hikâyesi",
  "Tabloya dön"). Ekran 2 altta takılı kaldığı için örtü/konfeti tekrar oynamaz. Android geri tuşu önce
  hikâyeyi kapatır.
- i18n: `painting.*` (unlocked, explore, continue, storyTitle, backToPainting, circa, facts).
  Kullanılmayan `map.aboutPainting` kaldırılır.
- Hareketi azalt: yıldız parıltısı ve ışığın solarak gelmesi `useReducedMotion` ile kapalı; katman
  geçişleri Reanimated'ın sistem ayarına uyan FadeIn'i.
- Küçük ekran: üç ekranda içerik ScrollView'da, alt buton sabit; tablonun kutusu ekran yüksekliğinden
  pay ayrılarak hesaplanır, en az 160 pt; metinlerde `numberOfLines` yok (başlıklar sarar),
  `maxFontSizeMultiplier` ile büyük yazı sınırlanır.

## Test
- jest: `src/features/painting/__tests__/facts.test.ts` (kart önceliği, renk sırası, yıl, geçersiz madde),
  `fact-rules.test.ts` (kurallar + `painting-facts.json`'daki bütün tablolar: tr ve en, 2-3 madde,
  sınırlar, ≤ 2 cümle, en az bir look, kataloğun her tablosu var), `layout.test.ts` (dikey/yatay, SE).
- pgTAP: `supabase/tests/database/020_painting_facts.test.sql` (sınırlar, 4. madde, okuma yetkisi yok,
  açılmamışta facts yok, tahmin sonucu ve journey'de tr, en'e düşme, sıra, description duruyor,
  çevrimdışı pakette facts yok).
- Typecheck, jest, `supabase test db` (lokal).

## Riskler
- Eski sürüm: sadece yeni anahtar `facts` eklenir; eski istemci tanımadığı alanı görmez.
- Tahmin oyunu: `facts` sadece başlıkla birlikte eklenir; pgTAP açılmamış tablo için denetler.

## Doğrulama (2026-12-22)
- typecheck, jest (405), pgTAP (20 dosya, 593 test) geçti; `painting-fact:sync` lokal stack'te iki seed tablosuyla denendi.
- iPhone SE (3. nesil) simülatöründe, geçici bir önizlemeyle (commit'lenmedi) üç ekran ve durumları:
  İngilizce + en büyük yazı boyutu, Türkçe + varsayılan boyut. Kesilen metin yok, alt buton sabit, içerik kayıyor.
- Cihazda bakılacaklar: gerçek akışta (doğru tahmin, son kare) örtü + konfeti + ses zamanlaması; Keşfet → hikâye → Tabloya dön;
  Android geri tuşu; Hareketi azalt açıkken yıldızların durması; çok yatay tablo (Son Akşam Yemeği) ve dikey tablo.

## Revizyon 2026-12-22 (cihazda bakıldıktan sonra)
- Veri: yeni migration `20261222130000_painting_fact_kinds.sql`, sadece ekleme: `painting_facts.kind`
  (look, story, technique, matters; boş olabilir, eski satırlar için), `private.painting_facts` her maddeye
  `kind` ekler. Eski istemci tanımadığı alanı görmez.
- Kurallar: her dilde en az bir `look` ve bir `matters` (sanat tarihindeki yeri). İçerik sırası look,
  story|technique, matters. Sync `kind` yazar.
- Kart: `FactCard` her maddeyi bir satır yapar: türün ikonu (lucide Eye, ScrollText, Paintbrush, Award) renkli
  bir dairede, üstte küçük tür etiketi (`painting.kinds.*`), renkli başlık, metin. Bilinmeyen tür nokta ikonu.
  Maddesi olmayan tabloda açıklama satır satır madde (`descriptionLines`: baştaki •/-/– atılır).
- Ekran 2: "Tabloyu keşfet", hikâye katmanı ve "Tabloya dön" kalkar (`painting.explore`, `storyTitle`,
  `backToPainting` anahtarları silinir). Kart ipin altında, kaydırınca. "SEVİYE N" üst bara yaklaşır.
  Tablonun boyu sabit pay yerine `restHeight` ile: üst bar, seviye, başlık, ışık, plaket ve müze (yazı boyutuna
  göre tahminî satır sayısıyla, `estimateLines`), ip, alt buton. İp ilk ekranda tam görünür; tablo boyu örtüler
  kalkarken değişmesin diye açılmış hâlin metinleriyle hesaplanır. SE'de en az boy (180) yetmezse kayar.
- Açıklamalar: `painting-descriptions.json` aynı doğrulanmış maddelerden "• Başlık: metin" satırları. Yayındaki
  eski sürüm "Tablo hakkında"da bunları görür.
