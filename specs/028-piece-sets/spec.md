# Feature Specification: Taş setleri

**Feature Branch**: `028-piece-sets` | **Created**: 2026-12-18 | **Status**: Done

## Özet
Oyuncu Ayarlar'daki "Taşlar" kartından açılan ekranda tahtadaki taşların görünüşünü seçer: Da Vinci, Michelangelo, Rafael. Seçim cihazda tutulur, varsayılan Da Vinci.

## Gereksinimler
- FR-001 Setler `assets/pieces/<id>/{w|b}{k|q|r|b|n|p}.png` (150 px kare, taş her karede aynı çizgide). Liste tek yerde: `src/features/puzzle/board/piece-sets.ts` içinde `pieceSets`. Sıra: leonardoDaVinci (varsayılan, en üstte), michelangelo, raphael (eski cases-2d).
- FR-002 Ayarlar'da Tahta kartının altında ayrı bir "Taşlar" kartı, Tahta kartı gibi: solda seçili setin beyaz atı tahtanın açık rengindeki krem çerçeveli karede, "TAŞLAR", setin adı, kısa açıklama ve ok. Bütün kart basılır, Taşlar ekranını (`app/pieces.tsx`) açar.
- FR-003 Taşlar ekranı: her set bir kartta, adı ve seçili tahta renginde 6x2'lik önizleme (üstte siyah, altta beyaz şah, vezir, kale, fil, at, piyon). Seçili kart sarı çerçeveli ve tikli. Dokununca hemen uygulanır, ekran açık kalır.
- FR-004 Seçim AsyncStorage'da `settings.piece-set` anahtarında. Bilinmeyen ya da silinmiş bir id varsayılana düşer.
- FR-005 Set tahtadaki taşları ve terfi seçicisini değiştirir (ikisi de `PieceArt`).

## Kararlar
- Varsayılan Da Vinci (oyuncu kararı, 2026-12-18): seçim yapmamış herkesin tahtası Rafael'den Da Vinci'ye geçti.
- Adlar: en Da Vinci / Michelangelo / Raphael, tr Da Vinci / Michelangelo / Rafael.
- Seçim sunucuya yazılmaz, cihazlar arasında taşınmaz (diğer Ayarlar anahtarları gibi).

## Doğrulama
- Jest: `src/features/settings/__tests__/piece-set.test.ts`. Typecheck.
- Taşlar ekranı simülatörde görüldü.

## Açık sorular
1. Ayarlar'daki "Taşlar" kartı simülatörde görsel olarak kontrol edilmedi.
2. Setlerin kaynağı ve lisansı Lisanslar ekranında yok (cases-2d için de yoktu).
