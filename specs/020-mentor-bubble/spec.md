# Feature Specification: Puzzle ekranında karakter ve konuşma baloncuğu

**Feature Branch**: `020-mentor-bubble` | **Created**: 2026-12-15 | **Status**: In progress

## Özet
Puzzle ekranının üstüne bir karakter gelir (`mockup.png`). Karakter tahtanın çerçevesine yaslanır ve yazılımla çizilen bir baloncukta konuşur. "Puzzle n of N" başlığı kalkar. Oyunun bütün büyük yazıları baloncukta görünür.

## Gereksinimler
- FR-001 Sıra: üst bar, karakter + baloncuk, tahta, altında solda alt alta tema ve puan, sağda "Moves 0/2" hapı, ipucu butonu.
- FR-002 (Yerini Master aldı: assets/rive/master.riv, tepkileri src/features/puzzle/mentor/master-cues.ts. PNG karakterler ve rastgele seçim kaldırıldı.) Karakter `assets/char/` içindeki PNG'lerden biridir, her puzzle'da rastgele, art arda aynısı gelmez. Klasör `require.context` ile taranır: yeni karakter için dosyayı oraya koymak yeter. Hepsi aynı tuvalde çizilir: 500 genişlik, figür ortada (x 100–400), gövde yüksekliğin ~%88'inde biter, eller onun altında. Gövde çerçevenin üst kenarında biter, eller çerçevenin üstüne biner.
- FR-002b Puan satırı "Rating: 1500" ("Puan: 1500"). Parantezde seviye denendi, vazgeçildi.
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
- Jest (`mentor/__tests__/bubble-lines.test.ts`, `pick-character.test.ts`), typecheck. iOS simülatörü (`screenshot.png`).

## Açık sorular
1. Yeni karakterler aynı tuvale uymazsa (farklı kenar boşluğu) eller çerçeveye oturmaz; o zaman karakter başına ayar gerekir.
