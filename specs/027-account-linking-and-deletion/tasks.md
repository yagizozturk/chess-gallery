# Tasks: Hesap bağlama ve silme

- [x] T001 Mevcut durumu incele: anonim giriş, Apple (native) ve Google (web OAuth) bağlama iskeleti, çıkış/silme yok
- [x] T002 `@react-native-google-signin/google-signin`, `app.config.ts` (URL şeması .env'den), `.env.example`, `env.ts`
- [x] T003 `credentials.ts`: Apple (SHA-256 nonce, authorization code), Google native; web OAuth yolu ve `auth/callback` kaldırıldı
- [x] T004 `account.ts`: bağla, çakışmada geç (eski misafiri sil), çıkış (local), sil
- [x] T005 `AuthProvider`: kullanıcı değişince React Query önbelleği temizlenir
- [x] T006 UI: Apple/Google butonları, Profil hesap kartı + Çıkış, Ayarlar kartı + Hesabımı sil, karşılamada "Zaten hesabım var", haritada hatırlatma
- [x] T007 Edge function `delete-account` + Apple token iptali; `verify_jwt` kapalı
- [x] T008 Metinler tr + en
- [x] T009 pgTAP `018_delete_account`, jest `account-rules.test.ts`, `npm run test:delete-account` (lokal, 9 kontrol)
- [ ] T010 Konsol ayarları (Supabase, Apple Developer, Google Cloud), Google client ID'leri `.env`'e (plan.md)
- [ ] T011 `delete-account`'ı buluta deploy, Apple secret'ları
- [ ] T012 Yeni native build ve TestFlight'ta plan.md'deki 13 adım
