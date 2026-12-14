# Feature Specification: Bütün ekranlar koyu temada

**Feature Branch**: `015-dark-screens` | **Created**: 2026-12-14 | **Status**: In progress

## Özet
Harita (013) ve puzzle (014) ekranlarının dili uygulamanın geri kalanına taşınır: koyu duvar (#14162E), kalın alt kenarlı koyu kartlar, mor vurgular, sarı ana buton, Lilita One / Fredoka yazılar. Eski krem/lacivert müze teması ve Cormorant Garamond kalkar.

## Gereksinimler
- FR-001 Ortak palet `theme.ts` içinde `colors`; `typography` Lilita/Fredoka ve açık renk yazılar. Harita, puzzle ve tahta paletleri (`darkMapColors`, `puzzleColors`, `boardColors`) olduğu gibi kalır.
- FR-002 `Button`: `Chunky` tabanlı; primary sarı + turuncu kenar, secondary mor + koyu mor kenar, ghost sadece yazı. `Chunky` ve `BackButton` `src/components` altına taşındı.
- FR-003 `Card`: koyu kart, ince kenarlık, koyu alt kenar. `GildedFrame` kaldırıldı.
- FR-004 Galerim ve Sıralama (yer tutucu): büyük başlık, kartta tab bar'ın kendi ikonu, "yakında" hapı.
- FR-005 Profil: avatar, ad, seviye, hesap durumu hapı; altında temiz seri ve coin kartları (haritanın ikonlarıyla, önbellekteki `get_journey`'den); mor Ayarlar butonu.
- FR-006 Ayarlar ve Lisanslar: native başlık yerine mor yuvarlak geri butonu + ortada başlık (`ScreenHeader`); bölümler kart, anahtarlar mor.
- FR-007 Yükleme, harita hata/boş durumu, toast, tablo tahmin penceresi ve terfi seçicisi koyu temada.
- FR-008 Onboarding: sarı duvar yerine koyu duvar ve koyu kart; kurdele, rozet ve renkli kareler kalır; ana buton sarı.
- FR-009 Status bar her yerde açık renk.

## Kararlar
- Onboarding'in renkli kareleri (mercan, turkuaz, yeşil, mor) korunur, sadece zemin ve kart koyulaşır (bizim yorumumuz).
- Profil'e seri ve coin kartları eklendi (bizim yorumumuz).
- `@expo-google-fonts/cormorant-garamond` paketi ve Lisanslar'daki kaydı kaldırıldı (kullanıcı onayladı).

## Doğrulama
- Jest, typecheck. iOS simülatörü (`screenshots/`).

## Açık sorular
1. Onboarding, tahmin penceresi ve toast simülatörde görsel olarak kontrol edilmedi (onboarding'e giriş için yeni hesap gerekiyor).
2. Bu ekranlar için kullanıcının bir mockup'ı yok; tasarım harita ve puzzle mockup'larından türetildi.
