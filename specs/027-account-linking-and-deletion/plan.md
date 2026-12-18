# Plan: Hesap bağlama ve silme

## Teknik
- `@react-native-google-signin/google-signin` 17 (ücretsiz "Original" sürüm). Native modül: yeni build gerekir, Expo Go'da çalışmaz.
- `app.config.ts`: app.json'u okur, `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` varsa Google plugin'ini `iosUrlScheme` ile ekler (ID'nin tersi). ID yoksa plugin yok, prebuild yine çalışır.
- Web OAuth yolu (`link-identity.ts`, `app/auth/callback.tsx`) kaldırıldı; iki sağlayıcı da ID token ile.

## Dosyalar
```
app.config.ts                               Google URL şeması (.env'den)
src/features/auth/
  credentials.ts       Apple/Google native sheet → ID token (+ nonce, Apple authorization code)
  account.ts           connectAccount (linkIdentity), switchAccount (signInWithIdToken + eski misafiri sil),
                       signOut (local), deleteAccount (Apple yeniden doğrulama → delete-account → signOut)
  account-rules.ts     saf kurallar: çakışma hatası, soru modu, hatırlatma eşikleri, bağlı yöntemler, e-posta
  use-connect-account.ts  bağla / çakışmada sor / geç; Alert ve toast
  account-buttons.tsx  Apple'ın native butonu + Google butonu (beyaz, dört renkli G)
  account-sheet.tsx    şövalyeli popup (onboarding girişi, hatırlatma)
  account-card.tsx     Profil: misafirde kaydet, bağlıda yöntem + Çıkış yap
  delete-account-card.tsx  Ayarlar: Hesabımı sil (iki onay)
  save-account-reminder.tsx  haritada 1/3/10. tablo hatırlatması (AsyncStorage, kullanıcı başına)
  auth-provider.tsx    kullanıcı değişince queryClient.clear()
supabase/functions/delete-account/  index.ts (service role), apple.ts (ES256 client secret, token → revoke)
supabase/config.jsonc  functions.delete-account.verify_jwt = false
```

## Akışlar
- **Kaydet**: sheet → ID token → `linkIdentity({ provider, token, nonce })`. Başarı: aynı user id, `is_anonymous` false.
- **Çakışma** (`identity_already_exists` / `email_exists` / `user_already_exists`): `switchPrompt` → sor → `signInWithIdToken` aynı token ile → eski oturum misafirse `delete-account` eski access token'la (sahipsiz satır ve sıralama kaydı kalmasın).
- **Çıkış**: Google `signOut`, `supabase.auth.signOut({ scope: "local" })` → AuthProvider yeni misafir açar → onboarding.
- **Sil**: iki Alert → (Apple bağlıysa) Apple sheet, authorization code → `functions.invoke("delete-account")` → Google `revokeAccess` → `signOut(local)` → yeni misafir.
- **Neden verify_jwt kapalı**: proje yeni asimetrik JWT anahtarlarını kullanıyor; gateway kontrolü onlarla uyumsuz. Fonksiyon `auth.getUser(token)` ile kendisi doğrular (imza, süre, kullanıcı var mı).

## Konsollarda yapılacaklar
### Supabase (Chess Gallery projesi)
1. Authentication → Sign In / Providers → "Allow anonymous sign-ins" açık (zaten), **"Allow manual linking" açık** (yoksa `linkIdentity` `manual_linking_disabled` döner).
2. Google provider: Enabled; **Client IDs** = `IOS_CLIENT_ID` (web client varsa `WEB_CLIENT_ID,IOS_CLIENT_ID`, virgülle, boşluksuz; web client yoksa token'ın audience'ı iOS ID'sidir); **"Skip nonce checks" açık** (ücretsiz SDK iOS'ta nonce'u bize vermiyor ama token'a kendisi koyuyor; açık olmazsa "Passed nonce and nonce in id_token should either both exist or not").
3. Apple provider: Enabled; **Client IDs** = `com.chessgallery.app`. Secret Key (OAuth) boş kalabilir: sadece native giriş var.
4. Edge Functions → Secrets: `APPLE_TEAM_ID`, `APPLE_KEY_ID`, `APPLE_PRIVATE_KEY` (.p8 dosyasının tamamı, BEGIN/END satırlarıyla), `APPLE_CLIENT_ID` = `com.chessgallery.app`. CLI: `npx supabase secrets set APPLE_TEAM_ID=... APPLE_KEY_ID=... APPLE_CLIENT_ID=com.chessgallery.app` ve `npx supabase secrets set APPLE_PRIVATE_KEY="$(cat AuthKey_XXXX.p8)"`.
5. Deploy: `npx supabase functions deploy delete-account --no-verify-jwt`. Migration yok.

### Apple Developer
1. Identifiers → App ID `com.chessgallery.app` → **Sign In with Apple** capability işaretli ("Enable as a primary App ID"). Xcode'un otomatik imzası entitlement'tan ekleyebilir; yine de kontrol et.
2. Keys → + → ad "Chess Gallery Sign in with Apple" → **Sign in with Apple** işaretle → Configure → Primary App ID `com.chessgallery.app` → Save → Register → **.p8'i indir** (bir kez iner) ve **Key ID**'yi not et.
3. Membership details → **Team ID**.
4. Services ID gerekmez (web/Android Apple girişi yok).

### Google Cloud
1. iOS client: Bundle ID `com.chessgallery.app` (yapıldı). Web client sadece Android için gerekir; iOS'a özel uygulamada yok.
2. OAuth consent screen (Google Auth Platform → Audience): **Publishing status "In production"**. "Testing"te kalırsa sadece test kullanıcıları girebilir. Kapsamlar email/profile/openid: doğrulama gerekmez.
3. Client ID'leri `.env`'e: `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` (Android için `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`), sonra `npx expo prebuild --clean` ve yeni build.

### App Store Connect
- Review notes: "Account deletion: Profile → gear (Settings) → Delete my account". Sign in with Apple, Google'la eşdeğer seçenek olarak var (Guideline 4.8).
- App Privacy: User ID, (bağlarsa) e-posta, oyun içeriği; hepsi hesapla ilişkili, takip yok.

## Gerçek cihazda (TestFlight) manuel test
Hazırlık: yukarıdaki konsol adımları, `.env`'de Google ID'leri, yeni native build.
1. **İlk açılış**: temiz kurulum → onboarding → seviye → 2 puzzle çöz. Profil → Hesap: "Misafir olarak oynuyorsun", Apple ve Google butonları; Çıkış yok.
2. **Apple ile kaydet**: Profil → Apple ile devam et → Face ID → "Hesabın kaydedildi". Kart "Apple ile giriş yapıldı" + Çıkış yap. Fırça, puan, açık kareler aynı. Supabase → Users: aynı id, Apple identity, anonymous değil.
3. **İkinci yöntem**: Ayarlar → Google ile devam et → iki yöntem listelenir (Google'ın e-postasıyla).
4. **Çıkış**: Profil → Çıkış yap → onay → karşılama ekranı. Haritada eski veriler görünmemeli.
5. **Geri dönüş**: Karşılama → Zaten hesabım var → Apple → seviye sorulmadan harita, ilerleme yerinde.
6. **Yeni hesap**: Çıkış → Zaten hesabım var → hiç kullanılmamış bir Google hesabı → "Yolculuk bulunamadı" → seviye seçimi → yeni yolculuk bu hesaba kayıtlı (Profil: Google ile giriş yapıldı).
7. **Çakışma**: Çıkış → Başla → seviye → 1 puzzle çöz → Profil → Apple ile devam et (2. adımdaki Apple) → "Bu hesap zaten kullanılıyor", misafir ilerlemesinin silineceği yazıyor → Vazgeç: hiçbir şey değişmez. Tekrar → Hesaba geç → eski hesabın ilerlemesi; Sıralama'da misafirin adı yok; Supabase'de misafir kullanıcı silinmiş.
8. **Hatırlatma**: misafirle ilk tabloyu bitir → tablo tam ekran açılır, kapanınca "Koleksiyonunu kaydet" → Şimdi değil → uygulamayı kapatıp aç: bir daha çıkmaz (3. tabloda yine çıkar).
9. **Sil, Apple**: Ayarlar → Hesabımı sil → Devam et → Hesabımı sil → Apple sheet → karşılama ekranı, "Hesabın silindi". Supabase: kullanıcı yok; Sıralama: ad yok; Edge Function logs: "Apple revoke failed" yok; iPhone Ayarlar → Apple Hesabı → Oturum Açma ve Güvenlik → Apple ile giriş → Chess Gallery listede yok.
10. **Sil, Apple sheet'te vazgeç**: hiçbir şey silinmez, hesap aynı.
11. **Sil, misafir**: yeni misafir → Hesabımı sil → Apple sheet çıkmaz → karşılama ekranı.
12. **Sil, Google**: Google'la bağlı hesap → sil → myaccount.google.com/permissions'ta uygulama yok.
13. **Ağ yok**: uçak modu → Hesabımı sil → "Hesabın silinemedi", hesap duruyor.
