# Tasks: Puzzle oynatıcı

## Phase 0: 004 kararları
- [x] T001 `painting_titles` (locale'li başlık / sanatçı), `private.painting_display` geri düşüşü (tam locale → dil → en → paintings); `get_journey`, `get_section_state`, `guess_painting` `p_locale` alır
- [x] T002 `full_collection` başarımı (30 coin): tüm kareler açılınca oyuncu başına bir kez; ledger + `coins_earned`; harita ve bölüm başlığında "Tam koleksiyon" rozeti
- [x] T003 Sürümlü kare yolları: `sections.tile_version`, `{section}/v{n}/{tile}.webp`, dilimleme scripti eski sürümleri siler; önbellek anahtarı imzasız yol
- [x] T004 Bölüm haritasında yapışkan tablo: kaydırınca küçülür, dokununca büyür, sürükleyince küçülür, en üstte tam boyut
- [x] T005 pgTAP `004_titles_collection_versions.test.sql`; `002` sürümlü yollara uyarlandı; `npm run db:types`

## Phase 1: Motor
- [x] T006 `uci.ts`, `puzzle-engine.ts` (createPuzzle doğrulama, setup, playMove, applyReply, ipucu, sayaçlar)
- [x] T007 Jest: doğru seri, yanlış hamle, yasa dışı hamle, ipucu kademeleri ve sınırı, alternatif mat (son hamlede kabul, arada ret), terfi (doğru taş, yanlış taş, alternatif taşla mat), bozuk puzzle

## Phase 2: Tahta
- [x] T008 `GalleryBoard` (react-native-chessboard + Skia + GH), yönelim, terfi seçicisi, programatik hamle süzme, işaret katmanı, tema renkleri (`boardColors`)
- [x] T009 Ses ve haptik (`use-board-feedback`), Ayarlar → Sesler

## Phase 3: Ekran
- [x] T010 `usePuzzlePlayer`: atama + başlat, setup animasyonu, doğru / yanlış / rakip cevabı, ipucu, kayıt, tekrar dene, pes et
- [x] T011 Puzzle ekranı: başlık, prompt, durum satırı, çerçeve ve sallanma, ipucu düğmesi, pes et onayı (X + Android geri)
- [x] T012 Sonuç ekranı: coin dökümü (sayarak artan), rating, başarımlar, kare açıldı notu, Devam
- [x] T013 Dönüşte örtü kalkışı (`pending-reveal`, `liftTileIndex`), "Yeni tahmin hakkın var!" toast'u
- [x] T014 Yer tutucu ve `__DEV__` "çözüldü / başarısız" düğmeleri kaldırıldı; i18n (tr / en)

## Phase 4: Doğrulama
- [x] T015 `npm run typecheck`, `npm test` (18), `npx expo-doctor`, `supabase db lint`, `supabase test db` (290)
- [x] T016 iOS simülatör (iPhone 17 Pro, Expo Go), görüntüler `screenshots/`:
  - açılış ve setup vurgusu;
  - oyun ortası ve ipuçları;
  - yanlış hamle;
  - sonuç;
  - dönüşte örtü kalkışı;
  - yapışkan tablo.
- [ ] T017 Simülatörde dokunma otomasyonu yok. Hamleler geçici bir geliştirme aracıyla ekranın kendi `onMove` yolundan sürüldü (araç commit'ten önce silindi). Gerçek parmakla sürükleme ve terfi seçicisi elle denenmeli.
- [ ] T018 `guess_unlocked` toast'u canlı denenmedi (seed section'da tahmin hakkı o an doluydu)

## Sonraki
- [ ] Android cihazda tahta ve haptik denemesi
- [ ] Açık soruların cevaplarına göre ipucu sınırı / prompt metinleri / yarıda bırakma
