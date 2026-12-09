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

## Açık Sorular (seçilen varsayılanla)
1. **Arayüz dili**: Türkçe (tab adları Türkçe verildiği için). Seviye adları da Türkçe (Yeni Başlayan … Uzman). İngilizce adlar mı, yoksa i18n mi?
2. **Boş ad**: öneri adı kaydedilir (sıralamada herkesin adı olsun diye). Alternatif: `display_name` null kalır, sıralamada başka bir şey gösterilir.
3. **Google linkleme** web OAuth (PKCE) ile, Apple native (ID token). Google için native SDK (`@react-native-google-signin`) istenirse dev build gerekir.
4. **Bağlı hesapla başka cihazda giriş** (signIn, sadece link değil) ve "bu hesap zaten başka kullanıcıya bağlı" durumu bu dilimde yok.
5. **Expo Go**: iskelet Expo Go'da çalışıyor; Apple linkleme gerçek cihazda ve dev build'de (`usesAppleSignIn`, bundle id `com.artofchess.app` varsayımı) denenmeli.
6. **Android**: tab ikonları SF Symbols (iOS); Android ikonları sonraki dilimde.
