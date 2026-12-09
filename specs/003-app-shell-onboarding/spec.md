# Feature Specification: Uygulama iskeleti, giriş ve onboarding

**Feature Branch**: `003-app-shell-onboarding` | **Created**: 2026-12-09 | **Status**: Implemented

## Özet
Expo (SDK 58) iskeleti, Supabase anonim giriş, hesap bağlama iskeleti, 3 adımlı onboarding ve 4 boş tab. Tahta yok.

## User Stories

### US1: İlk açılışta otomatik misafir hesap (P1)
Oyuncu uygulamayı ilk açtığında hiçbir şey sormadan anonim olarak giriş yapılır; oturum güvenli depoda saklanır ve sonraki açılışlarda aynı kullanıcı devam eder.
- **Kabul**: ilk açılışta `auth.users`'ta `is_anonymous = true` bir kullanıcı ve `profiles` satırı oluşur; uygulama yeniden açılınca yeni kullanıcı oluşmaz.

### US2: Onboarding (P1)
`complete_onboarding` çağırmamış oyuncu (profiles.start_level null):
1. Karşılama: puzzle çöz → karesini aç → tabloyu bil.
2. Seviye: Yeni Başlayan, Kolay, Orta, Zor, Uzman; kısa açıklamalarla, rating gösterilmez.
3. Görünen ad (opsiyonel): sanatçı temalı öneri; boş bırakılırsa öneri kullanılır.
4. `complete_onboarding` → ana harita.
- **Kabul**: onboarding bitmeden tabs'a, bitince onboarding'e gidilemez (router guard).

### US3: Ana sekmeler (P2)
Harita, Galerim, Sıralama, Profil. İçerik sonraki dilimlerde; Profil'de ad, seviye ve Ayarlar.

### US4: Hesabını bağla (P3, iskelet)
Ayarlar'da Apple (iOS) ve Google ile `linkIdentity`. Anonim kullanıcının id'si ve ilerlemesi korunur. Gerçek OAuth anahtarları sonra.

## Gereksinimler
- FR-001 Oturum: `@supabase/supabase-js` + LargeSecureStore (AES anahtarı Keychain'de, şifreli oturum AsyncStorage'da), PKCE.
- FR-002 Guard: `Stack.Protected` ile `loading | onboarding | app`.
- FR-003 Kullanıcısı silinmiş oturum (lokal `db reset`) yeni anonim kullanıcıyla düzelir.
- FR-004 Veri katmanı: React Query; her RPC için tipli hook (`src/api/`), DB tipleri `npm run db:types`.
- FR-005 Tema: tek dosya (`src/theme.ts`), krem / altın / koyu lacivert, başlıklarda Cormorant Garamond.
- FR-006 Uygulama ön plana gelince eskiyen sorgular yenilenir (imzalı kare URL'leri dahil).

## Kararlar (önceki açık sorular, 2026-12-09)
1. **Arayüz dili**: i18n (expo-localization + i18next), tr ve en, cihaz diline göre, varsayılan en. Seviye adları: tr Yeni Başlayan/Kolay/Orta/Zor/Uzman, en Beginner/Easy/Medium/Hard/Expert. Metinler `src/i18n/{en,tr}.ts`.
2. **Boş ad**: önerilen sanatçı adı kaydedilir.
3. **Bundle id**: `com.chessgallery.app` (iOS ve Android), uygulama adı "Chess Gallery", scheme `chessgallery`.
4. **Hesap bağlama / çakışma** (başka cihazda giriş, "zaten bağlı" hatası, gerçek OAuth anahtarları): sonraki "hesap" dilimine ertelendi.
5. **Tab ikonları**: seçili ve seçili olmayan renk temadan; iOS 26 cam tab bar renkleri yok saydığı için önceden boyanmış PNG'ler (`npm run icons:tabs` → `assets/tab-icons/`, `renderingMode="original"`). Android: Material Symbols (`md`).
6. **db:types**: `supabase gen types --lang typescript --schema public` (CLI varsayılanı lokal; bulut için `npm run db:types:remote` → `--remote`).
