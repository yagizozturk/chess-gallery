# Implementation Plan: Çevrimdışı oyun

**Branch**: `main` (dilim `030-offline-play`) | **Date**: 2026-12-21 | **Spec**: [spec.md](spec.md)

## Summary
İnternet varken `get_offline_pack` sıradaki ≥20 adımı (tablo sınırında) puzzle'larıyla ayırır ve
görselleriyle cihaza indirir. Çevrimdışı çözümler MMKV'deki kuyruğa yazılır, harita kuyruğu journey'nin
üstüne iyimser olarak uygular. Bağlantı gelince `sync_offline_attempts` kuyruğu sırayla işler; puan,
fırça, kare, seri ve başarım çevrimiçi kayıtla aynı iç fonksiyonlardan geçer (`private.finish_attempt`,
`private.attempt_saved_extras`). Sunucu, istemciden gelen süre ve saatleri `app_config` sınırlarıyla
kontrol eder; tutarsız çözüm kareyi açar, fırça vermez.

## Technical Context
- **Language/Version**: TypeScript strict (Expo SDK 58, React Native 0.88, React 19.3); PL/pgSQL (Postgres 17, Supabase).
- **Primary Dependencies**: yeni: `react-native-mmkv` 4 (Nitro; proje zaten `react-native-nitro-modules` kullanıyor), `@react-native-community/netinfo` (Expo'nun paketlediği sürüm), `@tanstack/react-query-persist-client`, `@tanstack/query-async-storage-persister` (sync sürümü kullanımdan kalkmış). Var olan: expo-image, lottie-react-native, supabase-js, React Query 5, posthog-react-native, @sentry/react-native.
- **Storage**: sunucuda Postgres; cihazda MMKV (paket, kuyruk, Lottie JSON'ları, React Query önbelleği), expo-image disk önbelleği (görseller).
- **Testing**: pgTAP (`supabase test db`), Jest (`jest-expo`), typecheck.
- **Target Platform**: iOS (öncelik), Android.
- **Performance Goals**: paket indirme arka planda; 20 adımlık paket ≈ 2–4 tablo ≈ 50 görsel. Senkron 20 deneme tek çağrıda.
- **Constraints**: native modül (MMKV, NetInfo) → yeni build gerekir; Expo Go'da MMKV yok.
- **Scale/Scope**: oyuncu başına birkaç paket satırı (30 günden eski paketler silinir, son 3 kalır).

## Constitution Check
| İlke | Durum |
|---|---|
| I. Expo + TS strict | Uyar: yeni kod strict, `any` yok. |
| II. Migration-first | Uyar: tek migration `20261221120000_offline_play.sql`; uygulanmış migration'lar değişmez, fonksiyonlar `create or replace` ile yeni migration'da. |
| III. RLS + yazma sadece RPC | Uyar: `app_config`, `offline_packs`, `offline_pack_items` RLS açık, istemciye grant yok; yazma `get_offline_pack` ve `sync_offline_attempts` (SECURITY DEFINER, `search_path = ''`, girdiler doğrulanır). |
| IV. Rating sunucuda, currency ayrı | Uyar: istemci çevrimdışında puan ve fırça hesaplamaz, "senkron bekliyor" gösterir; Glicko ve fırça formülü tek yerde (`private.finish_attempt` → `glicko2_update`, `puzzle_coins`). |
| V. Belirsizlik uydurulmaz | Uyar: yorumlar clarify'da soruldu; kalanlar spec'te Açık sorular. |

Tasarım sonrası tekrar: ihlal yok. Not: çevrimdışında süre istemciden gelir (IV'ün ruhu: hesap sunucuda; süre girdisi kontrol edilir ve tavanlanır).

## Project Structure
```
supabase/migrations/20261221120000_offline_play.sql   app_config, paket tabloları, deneme kolonları,
                                                      finish_attempt / attempt_saved_extras (ortak),
                                                      assign_puzzle (sıra kontrolü), get_offline_pack,
                                                      sync_offline_attempts
supabase/tests/database/019_offline_play.test.sql     pgTAP
src/lib/kv-store.ts                 MMKV sarmalayıcı (testte bellek)
src/lib/network.ts                  NetInfo → onlineManager, useOnline
src/lib/query-client.ts             + persister (journey, profil, puan)
src/lib/analytics.ts                + çevrimdışı olay kuyruğu
src/lib/error-tracking.ts           + çevrimdışı önbellek, flush
src/api/offline.ts                  get_offline_pack, sync_offline_attempts çağrıları
src/features/offline/
  types.ts                          OfflinePack, QueuedAttempt, SyncResult
  store.ts                          paket + kuyruk (kalıcı, kullanıcıya göre), React abonelikleri
  pack-rules.ts                     paketin adımı, kalan adım, yenileme kararı (saf)
  optimistic-journey.ts             applyOfflineProgress (saf)
  offline-attempt.ts                kuyruk kaydı ve yerel sonuç (saf)
  pack-download.ts                  paketi al, görselleri/Lottie'leri indir, sakla
  lottie-cache.ts                   Lottie JSON'ları cihazda
  sync.ts                           kuyruğu gönder, sonuçları uygula, paketi yenile (tek seferde bir)
  offline-sync.tsx                  bağlantı/ön plan tetikleyicisi, "başka cihazda" bildirimi
  use-play-journey.ts               journey + iyimser kuyruk, bekleyen sayısı
  offline-banner.tsx                ince bant
  require-online.ts                 "İnternet gerekiyor" bildirimi
  __tests__/                        Jest
```
Değişenler: `app/_layout.tsx` (PersistQueryClientProvider, OfflineSync), `auth-provider.tsx` (çevrimdışı saklı oturum),
`use-puzzle-player.ts` (çevrimdışı yol), `app/puzzle/[chapterId].tsx`, `puzzle-result.tsx` (rozet, Tekrar oyna yok),
`step-popup.tsx`, `journey-map.tsx`, `top-bar.tsx`, `app/(tabs)/index.tsx`, `gallery.tsx`, `leaderboard.tsx`,
`section-band`/`painting-viewer` (tahmin, paylaşım), hesap butonları, ad kartı, hesap silme, `side-decoration.tsx`,
`i18n/tr.ts`, `en.ts`, `database.types.ts`.

## Akışlar
- **Paket**: oturum + bağlantı varken, kuyruk boşsa ve `shouldRefreshPack` (paket yok / kalan < min / ilk adımı
  haritadaki sıradaki adım değil) ise `get_offline_pack` → görseller (`Image.loadAsync` + `writeToCacheAsync`,
  anahtar `imageCacheKey`) ve süsler (görsel: `Image.prefetch` disk; Lottie: fetch → MMKV) → paket MMKV'ye.
- **Oynama**: popup/puzzle ekranı modu seçer: çevrimiçi ve kuyruk boş → bugünkü akış; değilse adım paketteyse
  çevrimdışı (UUID, hamle zamanları, kuyruk, yerel sonuç); değilse "İnternete bağlanınca yeni adımlar inecek".
  Bağlantı var ama kuyruk doluysa Başla önce senkronu bekler.
- **Senkron**: `onlineManager` çevrimiçine dönünce ve AppState `active` olunca; tek seferde bir.
  Sonuç: accepted/duplicate/rejected → kuyruktan çıkar; deferred → kalır, hemen bir tur daha.
  Sonra journey yenilenir, Sentry flush, paket yenilenir.
- **Oturum**: INITIAL_SESSION boş gelir ama depoda oturum varsa (token yenilenemedi: çevrimdışı) o oturumla
  devam; misafir açılmaz. Bağlantı gelince `getSession()` yeniler (TOKEN_REFRESHED).

## Complexity Tracking
| Karmaşıklık | Neden | Basit alternatif neden yetmedi |
|---|---|---|
| `save_puzzle_attempt_impl`'ın gövdesi `finish_attempt`'e taşınıyor | Kod kopyalanmasın (karar 8) | Senkronun ayrı bir kopyası kural kaymasına yol açar |
| Ayırma için `puzzle_attempts`'te `started_at` boş açık deneme | Var olan "bir bölüme bir açık deneme" kuralı ve `pick_puzzle` dışlaması bedavaya rezervasyon verir | Ayrı rezervasyon tablosu iki kaynağı senkron tutmayı gerektirirdi |

## Cihazda manuel test
`quickstart.md`.
