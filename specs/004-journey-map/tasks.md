# Tasks: Yolculuk haritası

## Phase 1: DB
- [x] T001 `get_journey()` (SECURITY DEFINER, authenticated), kilitli section süzme, tek imzalama, `focus_section_id`, `urls_expire_at`
- [x] T002 `get_section_state` + `chapters`
- [x] T003 pgTAP `003_journey.test.sql`: anon reddi, açık kareler `tile_order` ile, kilitli section'da kare / ad / sanatçı / yol yok, chapters, doğru tahmin sonrası completed + sonraki section aktif + focus
- [x] T004 `npm run db:types`

## Phase 2: Altyapı
- [x] T005 `useJourney`, `useSectionState.chapters`, URL yenileme (`msUntilUrlRefresh`), invalidation
- [x] T006 Toast, i18n anahtarları (map, section, guess, achievements, puzzle)
- [x] T007 `art/`: parşömen, kadife örtü, çerçeve varyantları, ikonlar

## Phase 3: Ana harita
- [x] T008 Durak (çerçeve + mozaik + etiket + durum), kıvrımlı yol, otomatik kaydırma, kilitli dokunma mesajı

## Phase 4: Bölüm haritası
- [x] T009 Adımlar (tamamlandı / aktif / kilitli / final), yol, üstte tablo
- [x] T010 Tahmin düğmesi durumları, tahmin modalı, sonuç animasyonu, örtü kalkışı
- [x] T011 "Yeni tahmin hakkın var!", "Sıradaki tabloya geç"
- [x] T012 Yer tutucu puzzle ekranı (+ `__DEV__` çözüldü / başarısız; 005'te gerçek oynatıcıyla değişti)

## Phase 5: Doğrulama
- [x] T013 `npm run typecheck`, `npx expo-doctor`, `supabase db lint`, `supabase test db` (248)
- [x] T014 iOS simülatör (iPhone 17 Pro, Expo Go): ana harita aktif / tamamlandı, bölüm haritası aktif / final / açılmış, Türkçe arayüz; görüntüler `screenshots/`
- [ ] T015 Tahmin modalı ve toast'lar gerçek dokunuşla denenmedi (simülatörde dokunma otomasyonu yok); durumlar RPC ile sürüldü

## Sonraki
- [x] Gerçek illüstrasyonlar: iptal (006), yerini 008'deki renk temaları aldı
- [x] Puzzle ekranı (tahta, move sequence) → `specs/005-puzzle-player`
- [x] Tam koleksiyon, dile göre başlık, sürümlü yollar, yapışkan tablo → 005 dilimiyle
