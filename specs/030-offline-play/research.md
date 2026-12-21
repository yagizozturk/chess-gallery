# Research: Çevrimdışı oyun

## Kalıcı depo: MMKV
- **Decision**: `react-native-mmkv` 4 (Nitro), `createMMKV({ id })`. Paket, kuyruk, Lottie JSON'ları ve React Query önbelleği ayrı anahtarlarda. Kodda `KeyValueStore` arayüzü; testte bellek deposu.
- **Rationale**: senkron okuma (iyimser harita ilk karede hazır), React Query'nin sync persister'ıyla doğrudan çalışır; proje Nitro'yu zaten kullanıyor.
- **Alternatives**: expo-sqlite (sorgu gerekmiyor, async), AsyncStorage (zaten var ama async ve kararda MMKV/SQLite istendi).

## Bağlantı
- **Decision**: `@react-native-community/netinfo` → `onlineManager.setEventListener`. Çevrimiçi: `isConnected && isInternetReachable !== false`.
- **Rationale**: React Query sorguları ve mutasyonları çevrimdışında kendiliğinden bekler, bağlantı gelince devam eder.

## React Query persist
- **Decision**: `PersistQueryClientProvider` + `createSyncStoragePersister` (MMKV). Sadece `profile`, `rating`, `journey` saklanır; `maxAge` 30 gün; bu sorguların `gcTime`'ı 30 gün; `buster` şema sürümü.
- **Rationale**: profil açılışı (onboarding mi uygulama mı) ve harita çevrimdışında gerekiyor; sıralama/önizleme gibi atamalı ya da anlık veriler saklanmaz.

## Görsel önbelleği
- **Decision**: kare ve tam görsel için `Image.getCachePathAsync(key)` yoksa `Image.loadAsync({ uri, cacheKey })` ve gerekirse `Image.writeToCacheAsync(ref, key)`; anahtar `imageCacheKey(url)` (imzasız yol). Süs/kapı/figür görselleri imzasız genel URL'li: `Image.prefetch(url, { cachePolicy: "disk" })`.
- **Rationale**: `Image.prefetch` önbellek anahtarı almaz (URL'yi anahtar yapar, imzalı URL her seferinde değişir). `writeToCacheAsync` aynı anahtarı sonradan `<Image source={{ uri, cacheKey }}>` ile okunur kılar; anahtar varsa ağa gidilmez, süresi dolmuş URL sorun olmaz.

## Lottie
- **Decision**: Lottie süsleri JSON olarak `fetch` edilip MMKV'de URL anahtarıyla saklanır; `LoopingLottie` önce depoya bakar (`source` = JSON nesnesi), yoksa URI ile açar ve arka planda depolar.
- **Rationale**: lottie-react-native URI'den her seferinde ağdan alır, disk önbelleği yok.

## Sentry
- **Decision**: native SDK'nın çevrimdışı önbelleği (varsayılan açık); `maxCacheItems: 100`; senkrondan sonra `Sentry.flush()`; çevrimdışıyken `offline` etiketi.
- **Rationale**: sentry-cocoa / sentry-android zarfları diske yazar, bağlantı gelince/sonraki açılışta gönderir; JS tarafında ayrı kuyruk gereksiz.

## PostHog
- **Decision**: ayrı kuyruk yok. posthog-react-native olayları kendi kalıcı kuyruğuna (en çok 1000) yakalama anının zaman damgasıyla yazar; ağ hatasında partiyi tutar (`shouldRetainBatchOnError`), bağlantı gelince gönderir. Sarmalayıcıya sadece `offline` alanı eklendi.
- **Rationale**: uygulanırken SDK okundu (@posthog/core `_flushRoute`): ilk taslaktaki MMKV kuyruğu SDK'nın zaten yaptığını tekrar ederdi.

## Rezervasyon
- **Decision**: paket, adımlara `status = 'started'`, `started_at = null` deneme açar (var olan atama biçimi). `pick_puzzle` açık denemelerdeki puzzle'ları zaten dışlar; çevrimiçi atama açık denemeyi bulup aynı puzzle'ı verir. `assign_puzzle`'a: açık deneme bulunsa da adım oynanabilir değilse `chapter_locked`.
- **Alternatives**: ayrı `puzzle_reservations` tablosu (iki kaynak).

## Ortak kayıt mantığı
- **Decision**: `save_puzzle_attempt_impl` gövdesi `private.finish_attempt(user, attempt, status, duration, client_duration, finished_at, sayaçlar, pay_coins)` olur; çevrimiçi impl sadece sunucu saatini ve denemenin durumunu kontrol edip onu çağırır. `public.save_puzzle_attempt`'in kapanışı (tam koleksiyon, başarım, gün serisi) `private.attempt_saved_extras(user, attempt, result, pay_coins)` olur. `sync_offline_attempts` ikisini de çağırır.

## Tutarlılık sınırları (`app_config`)
| Anahtar | Varsayılan | Not |
|---|---|---|
| `offline_pack_min_steps` | 20 | paket alt sınırı |
| `offline_rating_low` / `offline_rating_high` | −100 / +150 | kolaydan zora hedef puan |
| `offline_attempt_max_ms` | 600000 | süre tavanı (10 dk) |
| `offline_clock_tolerance_seconds` | 120 | saat penceresi toleransı |
| `offline_min_move_gap_ms` | 250 | ardışık oyuncu hamleleri arası en az (uygulamada ≥ 300 ms: kurulum 300, cevap 350, hatalı 450 ms beklemesi) |
| `offline_end_tolerance_ms` | 10000 | son hamle ile süre sonu arası en çok (sonuç 650 ms sonra kaydedilir) |
