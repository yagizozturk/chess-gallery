# Implementation Plan: Uygulama iskeleti, giriş ve onboarding

**Branch**: `003-app-shell-onboarding` | **Date**: 2026-12-09 | **Spec**: [spec.md](./spec.md)

## Technical Context
- Expo SDK 58 (React Native 0.88, React 19.3), Expo Router 58 (`Stack.Protected`, `NativeTabs`), TypeScript 6 strict (+ `noUncheckedIndexedAccess`), React Compiler açık.
- `@supabase/supabase-js` 2, `@tanstack/react-query` 5, `expo-secure-store` + AsyncStorage + `aes-js` (LargeSecureStore, chessvolt-mobile'dan uyarlandı), `expo-apple-authentication`, `expo-web-browser`, `expo-symbols`, `@expo-google-fonts/cormorant-garamond`.
- Lokal Supabase: `enable_anonymous_sign_ins`, `enable_manual_linking` açık; redirect allow list'e `chessgallery://**`, `exp://**`.
- `scripts/` ayrı: kendi `tsconfig.json`'u ve `package.json` (`"type": "module"`); kök `tsconfig.json` Expo'nun. `npm run typecheck` ikisini de çalıştırır.

## Constitution Check
- I. Expo + strict TS + Expo Router ✅
- II. Şema değişikliği yok (sadece `config.jsonc` auth ayarları) ✅
- III. İstemci sadece `profiles`'ı okur (RLS: kendi satırı) ve RPC çağırır; yazma yok ✅
- V. Belirsizlikler spec'te ✅

## Project Structure
```
app/
  _layout.tsx              providers, fonts, splash, Stack.Protected guard'ları
  loading.tsx              bekleme / hata + tekrar dene
  auth/callback.tsx        OAuth dönüşü
  onboarding/              _layout, index (karşılama), level, name
  (tabs)/                  _layout (NativeTabs), index (Harita), gallery, leaderboard, profile
  settings.tsx             Hesabını bağla
src/
  api/                     errors (RpcError), keys, types (jsonb dönüşleri), profile, onboarding, puzzles, sections
  components/              app-text, button, screen, gilded-frame, option-card, placeholder-screen
  features/auth/           auth-provider (anonim giriş), use-app-route-state (guard), link-identity
  features/onboarding/     levels, artist-names
  lib/                     env, supabase, large-secure-store, query-client, database.types (üretilen)
  theme.ts                 renkler, fontlar, boşluklar, tipografi
```

## Kararlar
- **Guard**: `useAppRouteState` tek kaynak. Oturum yok / profil yükleniyor / hata → `loading`; `start_level` null → `onboarding`; değilse `app`. `complete_onboarding` başarılı olunca profil cache'i güncellenir, guard kendiliğinden `(tabs)`'a geçer.
- **Anonim giriş**: `onAuthStateChange` `INITIAL_SESSION` veya `SIGNED_OUT` oturumsuz gelirse `signInAnonymously` (callback içinde değil, `setTimeout` ile; aynı anda tek istek).
- **Silinmiş kullanıcı**: profil sorgusu `null` dönerse (RLS: satır yok) oturum lokal olarak kapatılır, yeni anonim kullanıcı açılır. Sadece saklanan oturum hâlâ o kullanıcıya aitse.
- **RPC hook'ları**: `useNextPuzzle`, `useStartPuzzleAttempt`, `useSavePuzzleAttempt`, `useSectionState` (30 dk stale + yenileme, URL'ler 60 dk), `useGuessPainting`, `useCompleteOnboarding`, `useProfile`. jsonb dönüşleri `src/api/types.ts`'te elle tiplendi.
- **Odak**: `focusManager` AppState'e bağlı; ön plana dönünce eskiyen sorgular yenilenir.

## Çalıştırma
```
npm run db:start && npm run db:reset
cp .env.example .env   # EXPO_PUBLIC_SUPABASE_ANON_KEY = npx supabase status → ANON_KEY
npm run ios            # Expo Go, iOS simülatör
```
