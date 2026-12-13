# Feature Specification: Puzzle ekranı

**Feature Branch**: `014-puzzle-screen` | **Created**: 2026-12-14 | **Status**: In progress

## Özet
Puzzle ekranı ve sonuç ekranı haritanın koyu temasına geçer (`mockups/01-puzzle.png`): lacivert duvar, üstte geri butonu ve stat hapları, "Puzzle 2 of 9" başlığı, altında puzzle'ın teması ve rating'i, "White to play" satırı ve hamle sayacı, mor tahta, sarı ipucu butonu.

## Gereksinimler
- FR-001 Üst bar: solda mor yuvarlak geri butonu (vazgeç onayı sorar), sağda haritadaki seri ve coin hapları (`TopBar`, `leading`). Veri önbellekteki `get_journey`'den; yoksa sadece geri butonu.
- FR-002 Başlık "Puzzle n of N". Altında hedef ikonu + tema, ayraç, yıldız + "Rating 1250". Tema yoksa sadece rating.
- FR-003 Tema: `start_puzzle_attempt` puzzle'ın en ağır temasını döner (`theme_slug`, `theme_title`; weight, sonra slug). Uygulama slug'ı `themes.*` ile çevirir; çevirisi olmayan (açılış adları) DB başlığıyla görünür.
- FR-004 "White to play" satırı: solda oynayan tarafın piyonu, sağda mor "Moves 0/2" hapı. Doğru, yanlış, rakip oynuyor, kaydediliyor gibi durumlar bu satırın yerine geçer (doğru yeşil, yanlış kırmızı) ve sıra oyuncuya dönünce satır geri gelir.
- FR-005 Tahta her section'da aynı mor (`boardColors`), mor çerçeve ve daha koyu alt kenar, yuvarlak köşeler. Sürüklenen taş tahtadan çıkabilir (köşeleri sadece kareler kırpılır).
- FR-006 İpucu butonu sarı, turuncu alt kenarlı, yanlarda mor yıldızlar. İpucu kalmayınca gri.
- FR-007 Puzzle ekranında tab bar yok.
- FR-008 Sonuç ekranı aynı koyu temada: koyu kartlar, Lilita/Fredoka, sarı "Devam" butonu.
- FR-009 Renkler `theme.ts` içinde: `puzzleColors`, `boardColors`.

## Kararlar
- Tema = en ağır tema (kullanıcı seçti).
- Tahta rengi section'dan bağımsız, hep mor.
- Tab bar puzzle ekranında görünmez.
- Durum mesajları "White to play" satırının yerinde.
- Sonuç ekranı da koyu temaya geçer (tasarımı bizim yorumumuz).
- Satırdaki metin artık puzzle türüne göre değişmez ("White to play and win" yerine "White to play"), tür bilgisini tema satırı verir.

## Doğrulama
- Jest, typecheck, `supabase test db` (`010_puzzle_theme.test.sql`). iOS simülatörü (`screenshots/01-puzzle.png`).

## Açık sorular
1. Taş görselleri: `assets/pieces/gallery` kullanıcıdan yenileri gelecek (mevcut `charcoal_queen.png` kesik). Gelene kadar SVG taşlar kalır. Taşlar karenin altına oturacak, uzun taşlar kareden taşabilecek.
2. Tasarımdaki 3D hedef, yıldız ve ampul ikonları yerine şimdilik sistem ikonları (SF Symbols) var; kullanıcı PNG verirse değişir.
3. Migration buluta gönderilmedi (`npm run db:push`); gönderilene kadar bulutta tema görünmez, sadece rating.
