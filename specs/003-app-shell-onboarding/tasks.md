# Tasks: Uygulama iskeleti, giriş ve onboarding

## Phase 1: İskelet
- [x] T001 Expo SDK 58 bağımlılıkları (`npx expo install`), `app.json` (scheme `chessgallery`, sonradan; ilk hali `artofchess`), kök `tsconfig.json`; `scripts/` ayrı tsconfig + `"type": "module"`
- [x] T002 `.gitignore` (Expo, native klasörler), `.env.example` (EXPO_PUBLIC_*, lokal 553xx)
- [x] T003 `npm run db:types` → `src/lib/database.types.ts`
- [x] T004 Tema (`src/theme.ts`), ortak bileşenler

## Phase 2: Giriş
- [x] T005 Supabase istemcisi + LargeSecureStore, AppState ile token yenileme
- [x] T006 `config.jsonc`: anonim giriş, manuel linkleme, redirect URL'leri
- [x] T007 `AuthProvider` (anonim giriş, tek istek), silinmiş kullanıcı kurtarma
- [x] T008 Ayarlar: Apple / Google `linkIdentity` iskeleti, `auth/callback`

## Phase 3: Onboarding ve tabs
- [x] T009 `src/api/` tipli hook'lar (7 RPC/sorgu), `RpcError`
- [x] T010 Guard (`Stack.Protected`, `useAppRouteState`)
- [x] T011 Karşılama, seviye, ad (sanatçı temalı öneri), `complete_onboarding`
- [x] T012 NativeTabs: Harita, Galerim, Sıralama, Profil (boş); Profil → Ayarlar

## Phase 4: Doğrulama
- [x] T013 `npm run typecheck`, `npx expo-doctor` (20/20), `supabase test db` (217)
- [x] T014 iOS simülatör (iPhone 17 Pro, Expo Go 58): anonim kullanıcı, onboarding ekranları, onboarding → tabs geçişi, `db reset` sonrası tek yeni anonim kullanıcı; ekran görüntüleri `screenshots/`

## Phase 5: Kararlar sonrası
- [x] T015 i18n (expo-localization + i18next), tüm metinler `src/i18n/{en,tr}.ts`'e taşındı
- [x] T016 Uygulama adı "Chess Gallery", bundle id / package `com.chessgallery.app`
- [x] T017 Tab ikonları temadan (PNG, iOS 26 cam tab bar dahil), Android Material Symbols
- [x] T018 `db:types` CLI varsayılanıyla, `db:types:remote`

## Sonraki ("hesap" dilimi)
- [ ] Gerçek Apple / Google anahtarları, dev build'de linkleme testi, çakışma durumları
