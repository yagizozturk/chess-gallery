# Feature Specification: Puzzle serisi ekranı

**Feature Branch**: `033-puzzle-streak-screen` | **Created**: 2026-12-24 | **Status**: Done

## Özet
Hatasız seri (üst bardaki alev, `clean_streak`) bir eşiğe ulaşınca, sonuç ekranından çıkarken gün serisi ekranı gibi tam ekran "kaç puzzle'ı üst üste hatasız çözdün" ekranı gösterilir. Aynı at (Rive, streak-knight).

## Gereksinimler
- FR-001 Eşikler: 3, 5, 10, sonra her 5 (15, 20, 25…). Sadece ilk denemede (`rated`), hatasız ve ipuçsuz (`clean`) çözümde, sunucunun döndüğü `streak.current` eşikse. Çevrimdışı (`pending`) çözümde gösterilmez (seri senkronda belli olur).
- FR-002 Sonuç ekranında Devam ya da Tekrar oyna: ekran açılır, onun Devam'ı basılan işi yapar. Aynı çözümde gün serisi ekranı da gelecekse sadece gün serisi gösterilir. Android geri = Devam.
- FR-003 Ekran: "◆ PUZZLE SERİSİ ◆", gün serisindeki at, ışık ve kıvılcımlar; büyük sarı sayı (bir öncekinden başlar, ~0,9 sn sonra bir artar, zıplar, başarı titreşimi), "üst üste hatasız!"; altında kartta bir sonraki eşiğe giden daireler ve "15 için 5 kaldı!"; altında "En iyi: N" (bu seri en iyiyse "En iyi serin!"); sarı Devam.
- FR-004 Daireler: bir sonraki eşiğe biten en fazla 10 puzzle (3 → 5: 5 daire, 5 → 10: 10, 10 → 15: 6..15). Önceden çözülenler sarı + tik, bu çözüm beyaz + alev + sarı halka (gün serisindeki bugün gibi), kalanlar mor. "Hareketi azalt" açıkken son hal hemen.
- FR-005 Renkler gün serisiyle aynı (`dayStreakColors`), parçalar ortak (`streak-parts.tsx`).

## Kararlar (kullanıcı, 2026-12-24)
- Her hatasız çözümde değil, sadece eşiklerde.
- Gün serisi ekranıyla çakışırsa sadece gün serisi.
- Altta bir sonraki hedef ve en iyi seri.

## Doğrulama
- Jest: `src/features/puzzle/__tests__/puzzle-streak-goal.test.ts`. Typecheck.

## Açık sorular
1. Ekran cihazda görsel olarak kontrol edilmedi.
