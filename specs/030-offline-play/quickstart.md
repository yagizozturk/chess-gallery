# Quickstart: Çevrimdışı oyun

## Otomatik
- `supabase db reset` → hatasız.
- `supabase test db` → `019_offline_play.test.sql` (paket kuralı, rezervasyon, idempotency, çakışma, süre tavanı, tutarlılık, saat toleransı, senkron sınırı) ve öncekiler geçer.
- `npm test` → `src/features/offline/__tests__` (kuyruk kalıcılığı, iyimser harita, paket kuralları, çevrimdışı deneme) ve öncekiler.
- `npm run typecheck`.

## Cihazda (Release build, yeni native modüller: MMKV, NetInfo)
Hazırlık: `pod install`, Release build (bkz. hafıza: iphone-install / simulator-release-check), oturum açılmış ve en az bir puzzle oynanmış hesap.

1. **Paket**: Wi-Fi açık, uygulamayı aç, haritada 10 sn bekle (paket arka planda iner).
2. **Uçak modu**: üstte "Çevrimdışısın" bandı. Sıradaki adıma bas → popup tema ve puanı gösterir → Başla → çöz.
   Sonuç: kare açılır, fırça ve puan kutusunda "Senkron bekliyor", Tekrar oyna yok. Devam → harita: adım tikli, kare açık, üst barda rozet.
3. **20+ adım**: tablolar bitince tam ekran açılır (ad "Tablo ?"), sonraki tablonun kapısı/süsleri görünür, ilk adımı oynanabilir.
   Paketin sonundaki adımda popup "İnternete bağlanınca yeni adımlar inecek".
4. **Kapalı özellikler**: tahmin → "İnternet gerekiyor"; Sıralama sekmesi "İnternet gerekiyor"; Profil'de hesap butonları ve Hesabımı sil kapalı.
5. **Kapat-aç**: uygulamayı tamamen kapat, uçak modunda aç → splash, harita, açılan kareler ve rozet yerinde.
6. **Senkron**: uçak modunu kapat → birkaç saniye içinde rozet kalkar, fırça ve puan güncellenir, harita aynı kalır. Profil'de gün serisi bugünü sayar.
7. **İki cihaz** (isteğe bağlı): aynı hesap iki cihazda, ikisi de çevrimdışı aynı adımı çözer; önce A bağlanır, sonra B → B'de "Bu adım başka bir cihazda oynandı", B'nin haritası A'nınkine döner.
8. **Analitik**: PostHog'da çevrimdışı oynanan puzzle'ların `puzzle_started` / `puzzle_finished` olayları gerçek zamanlarıyla ve `offline: true` ile gelir.
