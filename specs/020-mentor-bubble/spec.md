# Feature Specification: Puzzle ekranında karakter ve konuşma baloncuğu

**Feature Branch**: `020-mentor-bubble` | **Created**: 2026-12-15 | **Status**: In progress

## Özet
Puzzle ekranının üstüne bir karakter gelir (`mockup.png`). Karakter tahtanın çerçevesine yaslanır ve yazılımla çizilen bir baloncukta konuşur. "Puzzle n of N" başlığı kalkar. Oyunun bütün büyük yazıları baloncukta görünür.

## Gereksinimler
- FR-001 Sıra: üst bar, karakter + baloncuk, tahta, altında tema | rating ve "Moves 0/2" hapı, ipucu butonu.
- FR-002 Karakter PNG'dir: `assets/char/old-father.png`'nin saydam kenarları kırpılmış hali `assets/puzzle/mentor.png`. Gövdesi çerçevenin üst kenarında biter, elleri çerçevenin üstüne biner (`MENTOR_OVERLAP`).
- FR-003 Baloncuk kodla çizilir: krem yuvarlak kutu, karaktere bakan SVG kuyruk. Renkler `puzzleColors.bubble*`.
- FR-004 Baloncuk her zaman durum satırını söyler (White to play, Correct!, Wrong, rakip oynuyor, kaydediliyor, Solved!); doğru yeşil, yanlış kırmızı.
- FR-005 Tahta efektleri açıkken oyunun yazıları baloncukta sırayla söylenir: tema etiketi (PIN!, FORK!, SKEWER!, CHECKMATE!), COMBO xN, çözüm hamlesinin notasyonu. Her biri `BUBBLE_LINE_MS` (1,1 sn) kalır; bitince durum satırı geri gelir. Puzzle baştan başlarsa sıra silinir.
- FR-006 Ekran okuyucu sadece durum satırını duyar.
- FR-007 "Puzzle n of N" puzzle ekranından ve sonuç popup'ından kalkar.

## Kararlar
- Taşın üstünden yükselen "MATERIAL +9" ve "x2/x3" tahtada kalır (kullanıcı seçti).
- Rakibin pes edince şahının yanında çıkan kendi balonu ("gg") yerinde kalır (kullanıcı seçti).
- Aynı anda birden fazla yazı: önemli olan önce, sırayla (kullanıcı seçti).
- specs/019'daki tahta üstü büyük başlıklar (FR-012, FR-014 notasyon) ve çerçevedeki COMBO hapı (FR-008) baloncuğa taşındı.

## Doğrulama
- Jest (`src/features/puzzle/mentor/__tests__/bubble-lines.test.ts`), typecheck. iOS simülatörü.

## Açık sorular
1. `assets/char/cabaplanca.png` de geldi; nerede kullanılacağı belli değil (başka bölüm, seçilebilir karakter?). Şimdilik kullanılmıyor.
