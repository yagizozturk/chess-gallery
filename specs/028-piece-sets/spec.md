# Feature Specification: Taş setleri

**Feature Branch**: `028-piece-sets` | **Created**: 2026-12-18 | **Status**: Done

## Özet
Oyuncu Ayarlar → Tahta kartındaki "Taşlar" satırından açılan ekranda tahtadaki taşların görünüşünü seçer: Rafael, Michelangelo, Da Vinci. Seçim cihazda tutulur, varsayılan Rafael (tahtanın bugüne kadarki seti).

## Gereksinimler
- FR-001 Setler `assets/pieces/<id>/{w|b}{k|q|r|b|n|p}.png` (150 px kare, taş her karede aynı çizgide). Liste tek yerde: `src/features/puzzle/board/piece-sets.ts` içinde `pieceSets`. Sıra: raphael (varsayılan, eski cases-2d), michelangelo, leonardoDaVinci.
- FR-002 Ayarlar'daki Tahta kartında "Tahta rengi"nin altında "Taşlar" satırı: seçili setin beyaz atı tahta renginde küçük bir karede, setin adı ve ok. Dokununca Taşlar ekranı (`app/pieces.tsx`) açılır.
- FR-003 Taşlar ekranı: her set bir kartta, adı ve seçili tahta renginde 6x2'lik önizleme (üstte siyah, altta beyaz şah, vezir, kale, fil, at, piyon). Seçili kart sarı çerçeveli ve tikli. Dokununca hemen uygulanır, ekran açık kalır.
- FR-004 Seçim AsyncStorage'da `settings.piece-set` anahtarında. Bilinmeyen ya da silinmiş bir id varsayılana düşer.
- FR-005 Set tahtadaki taşları ve terfi seçicisini değiştirir (ikisi de `PieceArt`).

## Kararlar
- Adlar: en Raphael / Michelangelo / Da Vinci, tr Rafael / Michelangelo / Da Vinci.
- Seçim sunucuya yazılmaz, cihazlar arasında taşınmaz (diğer Ayarlar anahtarları gibi).

## Doğrulama
- Jest: `src/features/settings/__tests__/piece-set.test.ts`. Typecheck.
- Taşlar ekranı simülatörde görüldü.

## Açık sorular
1. Ayarlar'daki "Taşlar" satırı simülatörde görsel olarak kontrol edilmedi.
2. Setlerin kaynağı ve lisansı Lisanslar ekranında yok (cases-2d için de yoktu).
