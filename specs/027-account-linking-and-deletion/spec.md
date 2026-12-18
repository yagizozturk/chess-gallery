# Feature Specification: Hesap bağlama ve silme

**Feature Branch**: `027-account-linking-and-deletion` | **Created**: 2026-12-17 | **Status**: Done (konsol ayarları ve cihaz testi bekliyor)

## Özet
App Store'dan önce hesap akışları: misafir (anonim) oyuncu ilerlemesini Apple ya da Google hesabına bağlar, çıkış yapar, eski hesabına geri döner ve hesabını bütün verisiyle siler (Guideline 5.1.1(v)).

## Başlangıç durumu (bu spec'ten önce)
- Anonim giriş ve "silinmiş kullanıcı" kurtarma vardı (specs/003). Ayarlar'da Apple (native, nonce'lu `linkIdentity`) ve Google (web OAuth, `chessgallery://auth/callback`) bağlama iskeleti vardı.
- Yoktu: Google native girişi, "bu hesap başka oyuncuya bağlı" durumu, çıkış, geri dönüş yolu, hatırlatma, hesap silme, kullanıcı değişince önbelleğin temizlenmesi.

## Kullanıcı hikâyeleri
1. Misafir oyuncu Apple ya da Google ile hesabını kaydeder; kullanıcı id'si aynı kalır, ilerlemesi (denemeler, fırçalar, kareler, seviye, başarımlar) olduğu gibi kalır.
2. Kaydettiği Apple/Google hesabı başka bir oyuncuya bağlıysa sorulur: "O hesaba geç" (bu cihazdaki misafir ilerlemesi silinir, uyarılır) ya da "Vazgeç". Hesaplar birleştirilmez.
3. Çıkış yapan ya da uygulamayı yeniden kuran oyuncu karşılama ekranındaki "Zaten hesabım var" ile hesabına döner, seviye sorulmadan haritaya gelir.
4. Oyuncu Ayarlar → "Hesabımı sil" ile iki onaydan sonra hesabını ve bütün verisini siler; uygulama yeni bir misafir hesapla baştan başlar. Misafir de silebilir.

## Gereksinimler
- FR-001 Google girişi native: `@react-native-google-signin/google-signin` (iosClientId; webClientId sadece Android için gerekir), ID token Supabase'e. iOS URL şeması iOS client ID'den türetilir (`app.config.ts`). Client ID'ler `.env`'de (`EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID`, Android için `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`); platformun ID'si yoksa Google butonu gösterilmez.
- FR-002 Apple girişi native (`expo-apple-authentication`, `usesAppleSignIn`), SHA-256 nonce: hash Apple'a, ham nonce Supabase'e. Sadece iOS.
- FR-003 Kaydetme önce `linkIdentity` (ID token) ile mevcut kullanıcıya yapılır, yeni hesap açılmaz. Hata `identity_already_exists`, `email_exists` ya da `user_already_exists` ise çakışma sayılır.
- FR-004 Çakışma: misafir onboarding'i bitirmişse uyarılı soru; onboarding'deki taze misafirde (kaybedecek bir şey yok) soru sorulmadan geçilir; bağlı hesapta soru, uyarısız (o hesap silinmez). Geçiş = aynı ID token ile `signInWithIdToken`. Geçiş başarılıysa eski misafir hesabı eski oturumun token'ıyla `delete-account`'a gönderilir, sıralamada sahipsiz kalmasın.
- FR-005 Profil'de "Hesap" kartı: misafirde "Hesabını kaydet" + Apple/Google; bağlıda "Apple ile bağlı" (Google ise e-posta) ve eklenebilecek diğer sağlayıcı (gösterecek bir şey yoksa kart yok). "Çıkış yap" (onaylı) ziyaretçi kartında, puanın altında kırmızı (mercan, colors.dangerFace) buton. Misafire çıkış gösterilmez.
- FR-006 Çıkış sadece bu cihazdan (`scope: local`), Google oturumu da kapanır; yeni misafir hesap açılır, onboarding'e dönülür.
- FR-007 Karşılama ekranında "Zaten hesabım var": giriş sayfası. Hesap bulunursa ona geçilir (taze misafir silinir); bulunmazsa taze misafir bu hesaba bağlanır ve seviye seçimine gidilir.
- FR-008 Hatırlatma: misafir 1., 3. ve 10. tabloyu bitirince (section `completed`) haritada bir kez "Koleksiyonunu kaydet" penceresi; görüntüleyici, tahmin ve adım popup'ı kapalıyken. Gösterilen eşik cihazda kullanıcı başına tutulur; birden çok eşik birden aşılmışsa bir kez gösterilir.
- FR-009 Ayarlar'ın en altında "Hesabımı sil": iki onay (açıklama → "Emin misin?"). Apple'a bağlı hesapta üçüncü adım Apple ile yeniden doğrulama (authorization code); vazgeçilirse hiçbir şey silinmez.
- FR-010 Edge function `delete-account` (service role): çağıranın JWT'sini doğrular, Apple kodu varsa Apple token'ını iptal eder, auth kullanıcısını siler. Bütün oyuncu tabloları `profiles → auth.users` üzerinden `on delete cascade`; sıralama `currency_ledger`'dan hesaplandığı için oyuncu oradan da düşer.
- FR-011 Apple iptali: kod `https://appleid.apple.com/auth/token`'da refresh token'a çevrilir, `/auth/revoke` ile iptal edilir; client secret ES256 JWT (Team ID, Key ID, .p8, client_id = bundle id). Secret'lar yoksa ya da iptal başarısızsa silme yine yapılır, sonuç `apple_revoked: false` döner ve loglanır.
- FR-012 Silmeden sonra Google erişimi de geri alınır (`revokeAccess`, en iyi çaba), oturum lokal kapatılır, yeni misafir hesapla onboarding.
- FR-013 Kullanıcı değişince (çıkış, geçiş, silme) React Query önbelleği temizlenir; eski oyuncunun haritası görünmez.
- FR-014 Metinler tr + en.

## Doğrulama
- pgTAP `018_delete_account.test.sql`: auth kullanıcısını silmek oyuncunun bütün satırlarını siler, sıralamadan düşürür, başkasına dokunmaz; `public`'teki her oyuncu tablosunun FK'si cascade.
- jest: çakışma hatası sınıflandırma, çakışma modu, hatırlatma eşikleri, Google URL şeması.
- `npm run test:delete-account` (lokal stack): edge function'ın uçtan uca testi ve Apple client secret imzası.
- Cihaz (TestFlight) adımları: `plan.md`.

## Açık sorular
1. Android için Google'da Android OAuth client (SHA-1) yok; Android'de Google girişi çalışmaz. Apple Android'de gösterilmez.
2. Bağlı hesap ikinci bir sağlayıcıyı (Apple + Google) Ayarlar'dan bağlayabilir; bağlantıyı koparma (unlink) yok.
3. Silme sırasında ağ koparsa sunucuda silinmiş ama cihazda oturumu açık bir kullanıcı kalabilir; bir sonraki açılışta "silinmiş kullanıcı" kurtarması yeni misafir açar.
