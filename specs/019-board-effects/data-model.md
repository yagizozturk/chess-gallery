# Data Model: Tahta efektleri

Hepsi istemcide ve bellekte; sunucu ve şema değişmez.

## BoardEvent (tek akışın öğesi)
Ortak alan: `at` = olayın başlama gecikmesi (ms, taşın kareye varması). Bir anın olayları bir dizi olarak birlikte yayınlanır.

| type | alanlar | ne zaman |
|---|---|---|
| `move` | mover (player/opponent), from, to, piece, color, travelMs | doğru oyuncu hamlesi, rakibin her hamlesi |
| `capture` | mover, square, piece, color, value, big | hamle taş aldıysa; `big` = oyuncu vezir/kale aldı |
| `check` | king, attackers[], mate | hamle şah çektiyse |
| `pin` | pinned, pinner, king | hamle yeni mutlak açmaz yarattıysa (Aşama 2) |
| `threat` | square, knight (L ok için at karesi ya da null) | hamle korumasız bir taşı yeni tehdit ettiyse (Aşama 2) |
| `correct` | square, combo, critical | doğru oyuncu hamlesi |
| `wrong` | square | yanlış oyuncu hamlesi |
| `theme` | label (pin/fork/skewer/mate) | temanın anı (Aşama 2) |
| `solved` | square, notation, brilliant ms | çözen hamle (Aşama 2) |
| `resign` | king, reaction | sahneden sonra (Aşama 2) |
| `reset` | — | puzzle baştan başladı |

## Combo
- Durum: sayı (0..). Doğru → +1, yanlış → 0, sıfırlama → 0.
- Görünür: ≥ 2.

## PuzzleEffects (oynatıcının efekt kaynağı)
- Durum: combo, tema etiketinin gösterilip gösterilmediği, oyuncunun rengi, tema slug'ı.
- Girdi: rakip hamlesi (FEN, UCI), oyuncu hamlesi (BoardMove + sonuç), yanlış hamle, sıfırlama.

## Efekt ayarı
- AsyncStorage `settings.board-effects`: `"1"`, `"0"` ya da yok.
- Değer: kayıt varsa o, yoksa `!reduceMotion`.
