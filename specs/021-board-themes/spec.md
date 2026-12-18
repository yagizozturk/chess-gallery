# Feature Specification: Tahta renkleri

**Feature Branch**: `021-board-themes` | **Created**: 2026-12-15 | **Status**: Done

## Özet
Oyuncu Ayarlar → Tahta kartında 10 tahta renginden birini seçer (Lichess'in tahta seçicisi örnek alındı). Seçim cihazda tutulur, varsayılan bugünkü mor (Lavanta).

## Gereksinimler
- FR-001 Renkler tek yerde: `src/theme.ts` içinde `boardThemes` (id, light, dark, kare adlarının iki rengi, çerçeve ve çerçevenin alt kenarı). Sıra: sage (varsayılan), lavender, walnut, maple, ocean, meadow, marble, rose, coral, dusk. Önizleme: `palettes.png`.
- FR-002 Ayarlar'daki Tahta kartında "Kare adları" anahtarının altında "Tahta rengi": seçili temanın adı ve 5'li iki sıra halinde 2x2 küçük tahtalar; seçili olan sarı çerçeveli. Dokununca hemen uygulanır.
- FR-003 Seçim AsyncStorage'da `settings.board-theme` anahtarında. Bilinmeyen ya da silinmiş bir id varsayılana düşer.
- FR-004 Tema kareleri, kare adlarını, terfi seçicinin taş kutularını, tahta yüklenirken görünen yer tutucuyu ve Ayarlar'daki tahta ikonunu boyar. Çerçeve koyu karenin koyu tonudur, temayla değişir; Ayarlar'daki küçük tahtalar da çerçeveleriyle görünür. Son hamle, ipucu, işaret ve efekt renkleri her temada aynı kalır.

## Kararlar
- 10 seçenek varsayılan mor dahil (bizim yorumumuz).
- Renk tonları uygulamaya özel; Lichess'in değerleri birebir kopyalanmadı. Son hamlenin sarısıyla ve ipucunun turkuazıyla karışmasın diye sarı ve turkuaz tahta yok.
- Seçim sunucuya yazılmaz, cihazlar arasında taşınmaz (diğer Ayarlar anahtarları gibi).

## Doğrulama
- Jest: `src/features/settings/__tests__/board-theme.test.ts`. Typecheck.

## Açık sorular
1. Ekran simülatörde görsel olarak kontrol edilmedi.
