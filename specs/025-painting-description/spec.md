# Feature Specification: Tablo açıklaması

**Feature Branch**: `025-painting-description` | **Created**: 2026-12-17 | **Status**: Done (ekranları specs/032-painting-screens değiştirdi: açıklama artık maddesi olmayan tablonun bilgi kartında)

## Özet
Açılmış bir tablonun birkaç cümlelik açıklaması var. Haritadaki tam ekran görüntüleyicide tabloya basınca alttan bir panelde, Galeri popup'ında müzenin altında görünür. Şimdilik metinler lorem ipsum.

## Gereksinimler
- FR-001 Açıklama sadece tablo açıldıktan sonra (revealed) gelir; açılmamış tabloda hiçbir RPC açıklama döndürmez, tabloyu ele vermesin.
- FR-002 Veri `painting_descriptions` (tablo, dil, metin ≤ 2000). `private.localize_painting` başlıkla birlikte `description` ekler: oyuncunun dili, yoksa İngilizce, yoksa null. get_journey ve guess_painting böylece döner.
- FR-003 Metinler elle düzenlenen `assets/map/painting-descriptions.json`'da (tablo adı → { en, tr } ya da null), `npm run painting-description:sync -- --target local|remote` ile yüklenir.
- FR-004 Görüntüleyici: açıklaması olan açık tablonun çerçevesinin köşesinde "i" rozeti. Tabloya basmak "Tablo hakkında" panelini açar (uzun metin kayar), herhangi bir yere basmak paneli kapatır. Tablonun dışına basmak eskisi gibi görüntüleyiciyi kapatır.
- FR-005 Galeri popup'ı: açıklama müzenin altında, ortalı, en fazla 150 pt, uzunsa kayar.

## Doğrulama
- pgTAP: `supabase/tests/database/017_painting_descriptions.test.sql`. Typecheck, jest.

## Açık sorular
1. Gerçek metinler kim yazacak, kaç cümle? Şimdilik lorem ipsum.
2. Ekran cihazda görsel olarak kontrol edilmedi.
3. Android geri tuşu panel açıkken görüntüleyiciyi doğrudan kapatıyor.
