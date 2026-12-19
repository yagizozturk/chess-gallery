# Plan: Büyüme temelleri

## Teknik
- Yeni paketler (`npx expo install`): `posthog-react-native` (+ `expo-application`, `expo-device`: uygulama sürümü ve cihaz modeli için), `@sentry/react-native`, `expo-store-review`, `react-native-view-shot`, `expo-sharing`. Native modüller: yeni build gerekir.
- PostHog istemcisi tembel kurulur: ayar cihazdan okunup açık çıkınca. Kapalıyken hiç kurulmaz, sonradan kapanırsa `optOut`. `reset()` PostHog'da opt-out'u da sıfırladığı için sarmalayıcı her reset'ten sonra rızayı yeniden uygular.
- `$device_name` PostHog'da cihazın model adıdır ("iPhone 15"), kişinin verdiği ad değil.
- Sentry: `app/_layout.tsx` başında `initErrorTracking()`, kök bileşen `Sentry.wrap`. Kullanıcı id'si AuthProvider'dan (`identifyUser`).

## Dosyalar
```
src/lib/analytics.ts                 sarmalayıcı: event tipleri, rıza ayarı, PostHog (tembel), identifyUser
src/lib/error-tracking.ts            Sentry init, setErrorUser
src/features/settings/switch-setting.ts   `loaded`: ayar cihazdan okunduğunda
src/features/settings/settings-cards.tsx  Gizlilik kartı
src/features/auth/auth-provider.tsx  kullanıcı değişince identifyUser
src/features/review/review-rules.ts  saf kurallar (koşullar, aktif günler)
src/features/review/review.ts        istek bayrağı, aksilikler, aktif gün kaydı, StoreReview
src/features/review/review-prompt.tsx haritada sakin anı bekleyip sorar
src/features/share/share-text.ts     emoji ızgara, metin
src/features/share/share-card.tsx    1080x1920 kart (360x640 pt, 3x yakalanır)
src/features/share/use-share-painting.tsx  kartı ekran dışında çizer, görseller yüklenince yakalar, paylaşır
app.config.ts                        Sentry plugin (SENTRY_ORG/PROJECT varsa)
metro.config.js                      getSentryExpoConfig
eas.json                             EAS build profilleri
```

## Akışlar
- **Event'ler**: onboarding (`level.tsx`), puzzle başla/bitir (`use-puzzle-player.ts`), kare + bölüm (çözerek) (`app/puzzle/[chapterId].tsx`), tahmin + bölüm (tahminle) (`guess-modal.tsx`), hesap bağlama (`use-connect-account.ts`), paylaş (`use-share-painting.tsx`), değerlendirme (`review.ts`).
- **Değerlendirme**: harita görüntüleyiciyi bir kazanma anı için açar (`moment`), kapanınca `requestReview()` bayrağı kalkar. `ReviewPrompt` harita sakinken (popup, tahmin, görüntüleyici, bekleyen açılış yok) 1,5 sn bekler, bayrağı alır, kuralları sorar, `StoreReview.requestReview()`. "Koleksiyonunu kaydet" 0,7 sn'de açılır ve bayrağı düşürür.
- **Paylaş**: görüntüleyicide Paylaş → kart görüntüleyicinin altında (arka planın arkasında) çizilir → görseller yüklenince (en çok 4 sn) `captureRef` → iOS `Share.share({ url, message })`.

## Konsollarda yapılacaklar
### PostHog
1. EU bulutta proje aç (eu.posthog.com). Project API key → `.env`: `EXPO_PUBLIC_POSTHOG_KEY=phc_...`.
2. Project settings → **"Discard client IP data" açık** (IP'den konum çıkarılmasın; App Privacy'de konum beyanı gerekmesin).
3. Session replay kapalı kalsın (istemcide de kapalı).

### Sentry
1. React Native projesi aç. DSN → `.env`: `EXPO_PUBLIC_SENTRY_DSN=...`.
2. `.env`'e `SENTRY_ORG=<org slug>`, `SENTRY_PROJECT=<project slug>` (secret değil, build sırasında okunur).
3. Organization auth token (scope: project:releases, org:read) → lokal: proje kökünde `.env.sentry-build-plugin` dosyasına `SENTRY_AUTH_TOKEN=...` (commit'lenmez). EAS: `eas env:create --name SENTRY_AUTH_TOKEN --visibility secret --environment production`.
4. Settings → Security & Privacy → "Prevent Storing of IP Addresses" açık.
5. `CI=1 npx expo prebuild --platform ios --no-install` (Sentry build fazları eklenir; bkz. hafıza notu: DEVELOPMENT_TEAM, package.json scriptleri), `pod install`, Release build.

### EAS (kullanılırsa)
- `.env` gitignore'da olduğu için EAS'a gitmez: `EXPO_PUBLIC_*`, `SENTRY_ORG`, `SENTRY_PROJECT` EAS environment variables'a, `SENTRY_AUTH_TOKEN` secret olarak.

### App Store Connect
- Uygulama id'si → `.env`: `EXPO_PUBLIC_APP_STORE_URL=https://apps.apple.com/app/id<ID>`.
- App Privacy (bkz. aşağı).

## App Privacy (App Store Connect)
Takip (tracking): **Hayır**. Hiçbir veri reklam ya da üçüncü taraf veri birleştirme için kullanılmıyor.

| Veri türü | Neden | Kimliğe bağlı mı |
|---|---|---|
| Contact Info → Email Address | Apple/Google ile bağlanan hesapta (Supabase Auth). App Functionality | Evet |
| Identifiers → User ID | Supabase user id; PostHog ve Sentry'de de bu id. App Functionality, Analytics | Evet |
| Usage Data → Product Interaction | PostHog event'leri. Analytics | Evet |
| Usage Data → Other Usage Data | Oyun ilerlemesi, puanlar, tahminler (sunucu). App Functionality | Evet |
| User Content → Other User Content | Kullanıcı adı (sıralamada görünür). App Functionality | Evet |
| Diagnostics → Crash Data | Sentry. App Functionality | Evet (user id) |
| Diagnostics → Performance Data | Sentry oturum/uygulama sağlığı. App Functionality | Evet |
| Diagnostics → Other Diagnostic Data | Sentry breadcrumb'ları, cihaz modeli ve iOS sürümü (PostHog/Sentry). Analytics, App Functionality | Evet |

İşaretlenmeyenler: konum (IP'den konum PostHog/Sentry'de kapatılırsa), kişiler, fotoğraflar (paylaşım kartı cihazda üretilir, toplanmaz), satın alma, finans, sağlık, hassas bilgi, arama/tarama geçmişi, reklam verisi.

## Gerçek cihazda manuel test
Hazırlık: `.env`'de PostHog key, Sentry DSN/org/project, `.env.sentry-build-plugin`'de token; prebuild + Release build.
1. **İlk açılış**: PostHog → Activity: "Application Installed", "Application Opened"; Persons'ta kişi = Supabase user id, `guest: true`, e-posta/ad yok.
2. **Onboarding**: seviye seç → `onboarding_completed { level }`.
3. **Puzzle**: başla → `puzzle_started`; çöz → `puzzle_finished { result: solved }`, `tile_revealed`; başka puzzle'ı bırak → `puzzle_finished { result: abandoned }`.
4. **Tahmin**: yanlış → `guess_made { correct: false }`; doğru → `guess_made { correct: true }`, `section_completed { method: guess }`. Görüntüleyicide Paylaş → paylaşım sayfası: görsel (ızgara, ad, "N karoda tahmin ettim", fırça, link) + metin; `share_tapped`.
5. **Değerlendirme**: (2. bölüm bitmiş ya da 3 gün) doğru tahmin → görüntüleyiciyi kapat → ~1,5 sn sonra değerlendirme penceresi (TestFlight'ta görünmez; `review_prompted` event'i gelir). Aynı gün tekrar: gelmez (90 gün).
6. **Aksilik**: yanlış tahmin, sonra doğru tahmin → değerlendirme gelmez.
7. **Bitirme**: bir bölümün son adımını çöz → `section_completed { method: solve }`, görüntüleyicide Paylaş: ad yok, "N puzzle çözdüm".
8. **Opt-out**: Profil → Gizlilik → kapat → bir puzzle çöz → PostHog'da yeni event yok. Aç → event'ler geri gelir.
9. **Hesap**: Apple ile bağla → `account_linked { provider: apple }`, kişi aynı (`guest: false`).
10. **Sentry**: geçici bir test hatası (ör. Ayarlar'da gizli bir buton ya da `Sentry.captureException`) → Sentry'de okunur stack trace (dosya/satır), user id dolu, IP yok.
