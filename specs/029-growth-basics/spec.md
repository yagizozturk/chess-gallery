# Feature Specification: Büyüme temelleri

**Feature Branch**: `029-growth-basics` | **Created**: 2026-12-19 | **Status**: Done (konsol ayarları ve cihaz testi bekliyor)

## Özet
App Store'a çıkmadan önce dört temel: ürün analitiği (PostHog), hata takibi (Sentry), değerlendirme isteği (StoreKit) ve tablo kazanılınca paylaşım kartı.

## Kullanıcı hikâyeleri
1. Geliştirici oyuncuların nerede takıldığını görür: onboarding, puzzle başlatma/bitirme, kare açma, tahmin, bölüm bitirme, hesap bağlama, paylaşım ve değerlendirme isteği event olarak gelir. Kimlik Supabase user id'sidir; e-posta ve isim gitmez.
2. Oyuncu Profil → Ayarlar'daki "Kullanım analitiği paylaş" anahtarını kapatınca hiçbir analitik event'i gitmez.
3. Uygulama çökünce ya da yakalanmayan bir hata olunca geliştirici Sentry'de okunur bir stack trace görür (source map), oyuncunun sadece user id'siyle.
4. Oyunu seven oyuncu, iyi bir anında (tabloyu bildiğinde ya da bitirdiğinde, kutlamalar kapandıktan sonra) App Store değerlendirme penceresini görür; seyrek ve hiçbir zaman bir hatanın hemen ardından değil.
5. Tabloyu bilen ya da bölümü bitiren oyuncu "Paylaş" ile dikey bir görsel ve Wordle tarzı bir metin paylaşır.

## Gereksinimler

### Analitik
- FR-001 PostHog (`posthog-react-native`). Anahtar `.env`'de `EXPO_PUBLIC_POSTHOG_KEY`, host `EXPO_PUBLIC_POSTHOG_HOST` (varsayılan `https://eu.i.posthog.com`). Anahtar yoksa analitik sessizce kapalı; geliştirme (`__DEV__`) sürümünde de gönderilmez.
- FR-002 Tek sarmalayıcı `src/lib/analytics.ts`: `track(event, props)`, `identifyUser(id, { guest })`. Event adları ve alanları orada tiplidir. Ekranlar PostHog'u doğrudan çağırmaz.
- FR-003 Kimlik: Supabase user id ile `identify`. Misafir hesabı bağlayınca id değişmez, aynı kişi kalır. Başka bir kullanıcıya geçişte (çıkış, hesap değiştirme, silme) önce `reset`, sonra yeni id. Kişi özelliği sadece `guest` (true/false). E-posta, ad, kullanıcı adı gönderilmez.
- FR-004 Event'ler:
  - `onboarding_completed` { level }
  - `puzzle_started` { puzzle_rating, theme, restart } (restart: boşta kalan deneme süresi dolup baştan açıldı)
  - `puzzle_finished` { result: solved | abandoned, clean, duration_ms, hint_count, wrong_move_count, coins, first_solve }
  - `tile_revealed` { section_number, tile_index, tiles_open, total_tiles }
  - `guess_made` { section_number, correct, tiles_open, total_tiles }
  - `section_completed` { section_number, method: solve | guess, tiles_open, total_tiles } (tahminle bitmiş bölümde son puzzle'ın çözülmesi tekrar saymaz)
  - `account_linked` { provider: apple | google }
  - `share_tapped` { kind: guess | complete, section_number }
  - `review_prompted` {}
  - PostHog'un kendi uygulama yaşam döngüsü event'leri (Application Opened/Installed/Updated) açık: günlük aktif ve tutunma için.
- FR-005 Profil → Ayarlar'da "Gizlilik" kartı, "Kullanım analitiği paylaş" anahtarı (en: "Share usage analytics"), varsayılan açık, cihazda (`settings.analytics-enabled`). Kapalıyken: istemci hiç kurulmaz ya da `optOut`; sarmalayıcı da event'leri düşürür. Ayar cihazdan okunana kadar gelen event'ler bekler; ayar kapalıysa atılır.

### Hata takibi
- FR-006 Sentry (`@sentry/react-native`). DSN `.env`'de `EXPO_PUBLIC_SENTRY_DSN`; yoksa ya da `__DEV__`'de kapalı. `sendDefaultPii: false`, kullanıcı bağlamı sadece `{ id }`.
- FR-007 Source map: Expo config plugin (`@sentry/react-native/expo`) + `metro.config.js` (`getSentryExpoConfig`). Plugin `SENTRY_ORG` ve `SENTRY_PROJECT` varsa eklenir (yoksa build Sentry'siz, yükleme yok). Token `SENTRY_AUTH_TOKEN`: EAS'ta secret env, lokal Xcode build'de `.env.sentry-build-plugin` (gitignore'da).
- FR-008 Sentry "Kullanım analitiği paylaş" anahtarına bağlı değildir: çökme raporu anahtar kapalıyken de gider.

### Değerlendirme isteği
- FR-009 `expo-store-review`. Tetikleyici: doğru tahmin ya da bölümün son adımı; tablo tam ekran görüntüleyici (konfeti) ve önceki gün serisi/sonuç ekranları kapandıktan sonra haritada, üstünde hiçbir şey yokken.
- FR-010 Koşullar hepsi birden: (en az 2 bölüm tamamlanmış **ya da** en az 3 farklı günde uygulama açılmış) **ve** son istekten 90 gün geçmiş **ve** son 5 dakikada aksilik olmamış (yanlış tahmin, bırakılan puzzle, puzzle yükleme/kaydetme hatası, tahmin gönderme hatası). Son istek tarihi ve aktif günler AsyncStorage'da (`review.last-asked-at`, `review.active-days`). Aktif gün: uygulamanın ön plana geldiği yerel gün.
- FR-011 Misafirin "Koleksiyonunu kaydet" penceresi aynı anda gelirse o kazanır, değerlendirme isteği o seferlik düşer.

### Paylaşım kartı
- FR-012 Görüntüleyici bir kazanma anında açıldığında (doğru tahmin, son adım) üstte sağda "Paylaş" butonu.
- FR-013 `react-native-view-shot` ile 1080x1920 JPEG: koyu duvar, "Chess Gallery", "Bölüm n", çerçeveli tablo (tahminde ızgara: açık kareler görünür, kapalılar perdeli; bitirmede tablonun tamamı), başlık, "N karede tahmin ettim" ya da "N puzzle çözdüm", App Store linki. Fırça sayısı yok.
- FR-014 Tablonun adı ve ressamı sadece tablo tahmin edildiyse görselde. Tahmin edilmeden bitirilen bölümde ad yok.
- FR-015 Wordle tarzı metin: `Chess Gallery · Bölüm 3 · 5/12 karede tahmin`, altında satır satır 🟨 (açık) ⬛ (kapalı) ızgara, sonra link. Metinde tablonun adı hiç yok.
- FR-016 iOS'ta React Native `Share` (görsel + metin birlikte); Android'de `expo-sharing` (sadece görsel). App Store linki `.env`'de `EXPO_PUBLIC_APP_STORE_URL`; yoksa link yazılmaz.

### Genel
- FR-017 Metinler tr + en.

## Kararlar
- Sentry analitik anahtarından bağımsız (oyuncu kararı, 2026-12-19).
- Aksilik penceresi 5 dakika (oyuncu kararı, 2026-12-19).
- Kartta fırça sayısı yok (oyuncu kararı, 2026-12-19).
- Metinlerde uygulamanın geri kalanı gibi "kare" ("karo" değil).
- Paylaş sadece kazanma anında: tahmin anındaki açık kare sayısı sunucuda tutulmuyor, sonradan açılan görüntüleyicide doğru sayı bilinemez.
- `__DEV__`'de analitik ve Sentry gönderilmez; doğrulama Release build'de.
- PostHog'da `personProfiles: "identified_only"`, oturum kaydı ve otomatik dokunma yakalama kapalı.

## Doğrulama
- Jest: `src/lib/__tests__/analytics.test.ts` (opt-out, bekleyen event'ler, kimlik değişimi), `src/features/review/__tests__/review-rules.test.ts` (koşullar, 90 gün, aksilik penceresi, aktif günler), `src/features/share/__tests__/share-text.test.ts`.
- Typecheck, mevcut testler.
- Cihaz adımları: `plan.md`.

## Açık sorular
1. App Store linki: App Store Connect'teki uygulama id'si `.env`'e (`EXPO_PUBLIC_APP_STORE_URL=https://apps.apple.com/app/id…`) girilmeli.
2. Android'de paylaşımda metin gitmiyor (sadece görsel).
3. Görüntüleyiciye sonradan (Galeri, harita) paylaş eklensin mi?
