# Tasks: Büyüme temelleri

- [x] T001 Paketler: posthog-react-native (+ expo-application, expo-device), @sentry/react-native, expo-store-review, react-native-view-shot, expo-sharing
- [x] T002 `env.ts` + `.env.example`: PostHog key/host, Sentry DSN, App Store linki, SENTRY_ORG/PROJECT
- [x] T003 `src/lib/analytics.ts`: tipli event'ler, rıza ayarı (bekleyen çağrılar, opt-out), tembel PostHog, kimlik (reset + yeniden rıza)
- [x] T004 Event'ler: onboarding, puzzle başla/bitir, kare, tahmin, bölüm (çözerek/tahminle), hesap bağlama, paylaş, değerlendirme
- [x] T005 Profil → Ayarlar: Gizlilik kartı, "Kullanım analitiği paylaş"
- [x] T006 Sentry: `error-tracking.ts`, kök `Sentry.wrap`, user id; `app.config.ts` plugin'i (SENTRY_ORG/PROJECT varsa), `metro.config.js`, `eas.json`
- [x] T007 Değerlendirme: `review-rules.ts` (saf), `review.ts` (istek, aksilik, aktif günler, StoreReview), haritada `useReviewPrompt`, hatırlatma önceliği
- [x] T008 Paylaşım: `share-text.ts`, `share-card.tsx` (1080x1920), `use-share-painting.tsx`, görüntüleyicide Paylaş
- [x] T009 Metinler tr + en; lisanslar (`npm run licenses`, sentry-cocoa, metro-runtime)
- [x] T010 Jest: analytics, review-rules, share-text, puzzle oynatıcısının event'leri; typecheck
- [ ] T011 Konsollar: PostHog projesi + IP'yi at, Sentry projesi + token, App Store id (plan.md)
- [ ] T012 `pod install` (yeni native modüller), Sentry için prebuild, Release build; plan.md'deki 10 cihaz adımı (paylaşım kartının görünüşü dahil)
- [ ] T013 App Store Connect → App Privacy (plan.md'deki tablo)
