# Feature Specification: Galeri ekranı

**Feature Branch**: `018-gallery` | **Created**: 2026-12-14 | **Status**: Done

## Özet
Galeri sekmesi yer tutucudan gerçek ekrana geçer (kullanıcının tasarımı, üç ekran: ızgara, açık tablo popup'ı, kilitli tablo popup'ı). Haritadaki bütün tablolar iki sütunda, açılanlar sergide, diğerleri perde altında.

## Gereksinimler
- FR-001 Başlıkta "Galerim" ve haritadaki seri/fırça hapları (TopBar).
- FR-002 "24 tablodan 4 tanesi açık" ve sarı ilerleme çubuğu.
- FR-003 Tümü | Açık | Kilitli anahtarı (components/segmented-switch, sıralama ekranıyla ortak).
- FR-004 Tablo, haritadaki "Tablo ?" kuralıyla açılır: doğru tahmin ya da section bitince (`revealed`). Sıra harita sırasıdır.
- FR-005 Açık kart: krem çerçevede tablonun tam görseli (kırpılmış), altında adı. Kilitli kart: perde ve kilit, altında "Kilitli".
- FR-006 Açık tablo popup'ı: tablonun tamamı, adı, ressam · yıl, müze. "Galeriye Dön".
- FR-007 Kilitli tablo popup'ı: "Tablo Kilitli", "Bölüm N" (harita sırası), "9 puzzle'dan 3 tanesi çözüldü" ve ilerleme çubuğu. Section henüz kilitliyse haritadaki kilit mesajı. "Yolculuğa Devam" haritaya gider ve oynanacak adımı görünür yapar (features/map/step-focus).
- FR-008 Veri get_journey'den gelir, yeni RPC veya şema yok.

## Kararlar
- Popup'ta açıklama cümlesi yok (tasarımdaki "Her smile…"). Şema değişmez.
- Popup'tan tam ekran görüntüleyici açılmıyor.
- Perde, kodla çizilmiş bir yer tutucu (haritanın kadifesi ve altın kilit). Tasarımdaki görsel gelince `assets/gallery/locked-curtain.png` olarak eklenip features/gallery/locked-cover.tsx içinde kullanılacak.

## Doğrulama
- Jest: `gallery-items.test.ts`. Typecheck. Simülatörde ızgara kontrol edildi.

## Açık sorular
1. Perde PNG'si.
2. Tabloya dair kısa açıklama ileride istenirse painting_titles'a dile göre bir kolon eklenebilir.
