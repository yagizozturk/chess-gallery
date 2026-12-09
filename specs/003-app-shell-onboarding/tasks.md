# Tasks: Uygulama iskeleti, giriş ve onboarding

## Phase 1: İskelet
- [x] T001 Expo SDK 58 bağımlılıkları (`npx expo install`), `app.json` (scheme `artofchess`), kök `tsconfig.json`; `scripts/` ayrı tsconfig + `"type": "module"`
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

## Sonraki
- [ ] Gerçek Apple / Google anahtarları, dev build'de linkleme testi
- [ ] Açık sorular (spec.md)
