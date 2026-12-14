# Feature Specification: Varsayılan kullanıcı adı

**Feature Branch**: `016-default-name` | **Created**: 2026-12-14 | **Status**: Done

## Özet
Onboarding'deki "Adım 2 / 2" isim ekranı kalkar. Oyuncuya otomatik bir sanatçı adı verilir ("Sessiz Vermeer"); adını Ayarlar'dan değiştirir. Aynı ad iki oyuncuda olamaz.

## Gereksinimler
- FR-001 Onboarding iki ekran: Hoş geldin → Seviye. Seviye ekranının butonu "Galeriye gir", `complete_onboarding`'i çağırır.
- FR-002 İstemci `suggestArtistName()` ile bir ad üretip `complete_onboarding`'e verir. Sunucu adı benzersiz yapar: alınmışsa sonuna sayı ekler ("Sessiz Vermeer 2"), 40 karakteri aşmaz.
- FR-003 Oyuncunun zaten bir adı varsa (giriş sağlayıcısından gelen) varsayılan ad onu ezmez.
- FR-004 `profiles.display_name` büyük/küçük harf duyarsız benzersiz (`lower(display_name)` unique index). Sağlayıcıdan gelen ad da (`handle_new_user`) benzersiz yapılır. Mevcut çiftlerde en eski profil adı korur, diğerlerine sayı eklenir.
- FR-005 `set_display_name(p_display_name)` RPC: ad kırpılır, 1–40 karakter; başka oyuncuda varsa `display_name_taken`. Sadece `authenticated`.
- FR-006 Ayarlar'ın en üstünde "Kullanıcı adı" kartı: mevcut ad alanda, değişince "Kaydet" açılır; alınmışsa alanın altında hata, başarıda toast.

## Kararlar
- Benzersizlik büyük/küçük harf duyarsız; boşluk içeren adlar serbest (önerilen adlar iki kelime) (bizim yorumumuz).
- Varsayılan ad istemcide üretilir, çünkü öneriler dile göre (tr/en) değişir.
- Ad değiştirme sınırı (sıklık, yasaklı kelime) yok.

## Doğrulama
- pgTAP: `supabase/tests/database/011_display_name.test.sql`. Jest, typecheck.

## Açık sorular
1. Ad değiştirmeye sıklık sınırı ya da küfür filtresi gerekecek mi?
2. Ekranlar simülatörde görsel olarak kontrol edilmedi.
