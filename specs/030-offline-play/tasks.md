# Tasks: Çevrimdışı oyun

**Input**: spec.md, plan.md, research.md, data-model.md, contracts/rpc.md, quickstart.md
**Tests**: istendi (pgTAP, Jest, manuel).

## Phase 1: Setup
- [x] T001 Paketler: `npx expo install react-native-mmkv @react-native-community/netinfo @tanstack/react-query-persist-client @tanstack/query-async-storage-persister` (package.json)
- [x] T002 [P] Kalıcı depo arayüzü ve MMKV/bellek uygulamaları in src/lib/kv-store.ts
- [x] T003 [P] NetInfo → onlineManager, `useOnline`, `isOnline` in src/lib/network.ts

## Phase 2: Foundational (sunucu ve ortak altyapı)
- [x] T004 Migration: `app_config` (key `^[a-z0-9_]+$`, jsonb value, RLS, grant yok) + `private.config_int`; varsayılanlar research.md tablosundaki gibi in supabase/migrations/20261221120000_offline_play.sql
- [x] T005 Aynı migration: `offline_packs`, `offline_pack_items` (cascade FK'lar, RLS, grant yok); `puzzle_attempts` + `client_attempt_id` (unique (user_id, client_attempt_id)), `offline_pack_id` (set null), `move_offsets_ms integer[]`, `offline_issue` (null|clock|moves|speed)
- [x] T006 Aynı migration: `save_puzzle_attempt_impl` gövdesi → `private.finish_attempt(..., p_finished_at, ..., p_pay_coins)`; impl sadece sunucu kontrolleri + çağrı; `public.save_puzzle_attempt` kapanışı → `private.attempt_saved_extras(user, attempt, result, pay_coins)` (gün serisi denemenin gününe göre)
- [x] T007 Aynı migration: `assign_puzzle` açık deneme bulsa da tamamlanmamış ve oynanamaz adımda `chapter_locked`
- [x] T008 Aynı migration: `private.pack_chapters(user, min)` (tablo sınırı) + `public.get_offline_pack()` (rezervasyon, −100..+150 kolaydan zora, bütün kareler ve tam görsel imzalı, eski paketleri buda) — contracts/rpc.md
- [x] T009 Aynı migration: `public.sync_offline_attempts(p_attempts)` (sıra, idempotent, played_elsewhere, not_in_pack, chapter_locked, invalid, süre tavanı, tutarlılık, saat penceresi, senkron sınırı, savepoint) — contracts/rpc.md
- [x] T010 pgTAP in supabase/tests/database/019_offline_play.test.sql: paket kuralı (tablo sınırı, min config'ten), rezervasyon (çevrimiçi aynı puzzle, kilitli adım açılamaz), idempotency, çakışma, süre tavanı, tutarlılık (fırça yok, kare açık, puan işler), saat toleransı (ileri, paketten önce, son senkrondan önce), senkron sınırı, çevrimiçi kayıt değişmedi
- [x] T011 `supabase db reset`, `supabase test db`, `npm run db:types` → src/lib/database.types.ts
- [x] T012 [P] RPC çağrıları in src/api/offline.ts; tipler in src/features/offline/types.ts
- [x] T013 Paket + kuyruk deposu (kullanıcıya göre anahtar, abonelik, `useOfflinePack`, `useAttemptQueue`) in src/features/offline/store.ts
- [x] T014 [P] Saf kurallar in src/features/offline/pack-rules.ts (paketin adımı, kalan adım, `shouldRefreshPack`, oynama modu)
- [x] T015 [P] Saf iyimser harita in src/features/offline/optimistic-journey.ts (`applyOfflineProgress`)
- [x] T016 [P] Saf kuyruk kaydı + yerel sonuç in src/features/offline/offline-attempt.ts

## Phase 3: US1 Uçakta oynamak (P1) 🎯 MVP
**Bağımsız test**: paket indikten sonra uçak modunda adım oyna, sonuç ve harita iyimser.
- [x] T017 [P] [US1] Lottie önbelleği in src/features/offline/lottie-cache.ts; `LoopingLottie` önce depodan in src/features/map/side-decoration.tsx
- [x] T018 [US1] Paket indirme (görseller `writeToCacheAsync` ile `imageCacheKey`, süs/kapı/figür) in src/features/offline/pack-download.ts
- [x] T019 [US1] `usePlayJourney` (journey + kuyruk) in src/features/offline/use-play-journey.ts; harita, puzzle ekranı ve galeri onu kullanır (app/(tabs)/index.tsx, app/puzzle/[chapterId].tsx, app/(tabs)/gallery.tsx)
- [x] T020 [US1] Puzzle oynatıcısında çevrimdışı yol (UUID, hamle zamanları, kuyruk, yerel sonuç; bekleyen kuyruk varsa önce senkron) in src/features/puzzle/use-puzzle-player.ts
- [x] T021 [US1] Sonuç ekranı: "Senkron bekliyor" rozeti, Tekrar oyna yok, gün serisi yok in src/features/puzzle/puzzle-result.tsx, app/puzzle/[chapterId].tsx
- [x] T022 [US1] Popup: çevrimdışında paketten tema/puan, paket dışında "İnternete bağlanınca yeni adımlar inecek" in src/features/map/step-popup.tsx
- [x] T023 [US1] Üst bar rozeti in src/features/map/top-bar.tsx; çevrimdışı bandı in src/features/offline/offline-banner.tsx + src/features/map/journey-map.tsx
- [x] T024 [P] [US1] Jest: iyimser harita, paket kuralları (tablo sınırı), çevrimdışı deneme in src/features/offline/__tests__/

## Phase 4: US2 Kapanınca kaybolmamak (P1)
- [x] T025 [US2] React Query persist (profile, rating, journey; 30 gün) in src/lib/query-client.ts, app/_layout.tsx
- [x] T026 [US2] Çevrimdışı soğuk başlangıç: saklı oturumla devam in src/features/auth/auth-provider.tsx
- [x] T027 [P] [US2] Jest: kuyruk kalıcılığı (depo yeniden açılınca aynı) in src/features/offline/__tests__/store.test.ts

## Phase 5: US3 Senkron (P1)
- [x] T028 [US3] Senkron (tek seferde bir, sonuçları uygula, deferred tekrar, journey yenile, paket yenile) in src/features/offline/sync.ts
- [x] T029 [US3] Tetikleyici (bağlantı, ön plan, oturum yenileme) in src/features/offline/offline-sync.tsx; app/_layout.tsx
- [x] T030 [P] [US3] Jest: senkron sonuçlarının kuyruğa uygulanması in src/features/offline/__tests__/sync-results.test.ts

## Phase 6: US4 İki cihaz (P2)
- [x] T031 [US4] "Bu adım başka bir cihazda oynandı" bildirimi (bir kere) in src/features/offline/offline-sync.tsx

## Phase 7: US5 Sadece çevrimiçi (P2)
- [x] T032 [US5] `requireOnline` in src/features/offline/require-online.ts; tahmin (section-band), paylaşım (painting-viewer), sıralama (leaderboard), hesap butonları/çıkış/silme/ad kartı, kayıt hatırlatması, açılış hatası metni

## Phase 8: Polish
- [x] T033 [P] Analitik: PostHog'un kendi kalıcı kuyruğu yeterli (research.md); sadece `offline` alanı in src/lib/analytics.ts; testi in src/lib/__tests__/analytics.test.ts
- [x] T034 [P] Sentry: `maxCacheItems`, `offline` etiketi, senkrondan sonra flush in src/lib/error-tracking.ts
- [x] T035 [P] Metinler tr + en in src/i18n/tr.ts, src/i18n/en.ts
- [x] T036 CLAUDE.md'ye kavram satırı; spec durumu
- [x] T037 typecheck, jest, pgTAP; commit + push
- [ ] T038 Manuel uçak modu senaryosu (quickstart.md) — yeni native build gerekir

## Dependencies
Setup → Foundational (T004–T011 sırayla; T012–T016 paralel) → US1 → US2, US3 (US3 US1'in kuyruğunu kullanır) → US4 (US3'ün sonuçları) → US5 → Polish.

## Parallel
- T002, T003 birlikte. T014, T015, T016 birlikte. T017 ile T019. T033, T034, T035 birlikte.

## Strategy
MVP: Phase 1–3 (çevrimdışı oynama + iyimser harita). Ardından kalıcılık ve senkron (US2, US3) olmadan ilerleme sunucuya gitmez: üçü birlikte çıkar.
