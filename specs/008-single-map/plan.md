# Implementation Plan: Tek harita

**Branch**: `008-single-map` | **Date**: 2026-12-11 | **Spec**: [spec.md](./spec.md)

## Technical Context
- Yeni bağımlılık yok.
- DB: `20261211120000_single_map.sql`; pgTAP `006_single_map.test.sql`.

## Constitution Check
- II. Şema değişikliği yalnızca migration ile ✅
- III. `get_journey` SECURITY DEFINER; kilitli section sunucuda süzülür; yardımcı fonksiyon istemciye kapalı ✅
- IV. Rating ve coin kuralları değişmedi ✅
- V. Belirsizlikler spec'te ✅

## Project Structure
```
app/(tabs)/index.tsx        sorgu, yükleniyor / hata / boş
src/theme.ts                sectionPalettes (section renklerinin tek yeri)
src/features/map/
  journey-map.tsx           liste, kaydırma, dokunuşlar, tahmin ve tam ekran panelleri
  map-rows.ts               satırlar ve yerleri, sıradaki adım, düğüm durumu (saf)
  section-theme.ts          sıra → palet
  section-band.tsx          başlık bandı
  sticky-bands.tsx          üstte sabit duran bant
  step-path.tsx             bir satırın yolu
  step-node.tsx             düğüm
  painting-viewer.tsx       tam ekran tablo
  __tests__/                map-rows, section-theme
```
Silinenler: `app/section/[sectionId].tsx`, `journey-stop.tsx`, `winding-path.tsx`, `useSectionState` ve sorgu anahtarları.

## Kararlar
- **`get_journey` genişledi**: `private.journey_json` olduğu gibi kaldı, yeni alanları `private.section_map_progress` ekler. Tahmin kuralı `section_state_json`'da da var; pgTAP her durumda ikisini karşılaştırır.
- **`get_section_state` duruyor**: istemci artık kullanmıyor, testler kullanıyor. (2026-12-13: kaldırıldı, testler get_journey'i doğrudan kontrol ediyor.)
- **Yapışkan bant bizim**: `stickyHeaderIndices` denendi. React Native, sonradan bağlanan başlığı ancak bir sonraki kaydırma olayında yerine koyuyor; uzun sıçramadan sonra bant kayboluyordu. Satır yerleri bilindiği için bant listenin üstünde, UI thread'inde konumlanır. Komşu section'ların bandı da hazır bekler, geçişte render beklenmez.
- **Yol satır satır**: her satır komşularına giden eğrinin tamamını çizer, kendi alanı keser. Komşu satır aynı eğriyi çizdiği için çizgi ve noktalar kesintisizdir.
- **Örtüler**: `exiting` animasyonu, liste bandı sökünce de çalışıyor ve resmi ekranda asılı bırakıyordu. Örtü artık kendi opaklığını yönetir.
- **Tahminden tam ekrana geçiş**: iOS, kapanmakta olan bir modal varken ikincisini açamaz. Tam ekran bu yüzden tahmin modalının `onDismiss`'inde açılır; Android'de bu olay yok, orada hemen açılır.
- **Bandın yüksekliği sabit** olduğu için içindeki yazı büyütmesi 1.15 ile sınırlıdır.

## Renkleri veritabanına taşımak
`SectionTheme` alanlarını (`background`, `path`, `accent`, `accentDark`) section ile birlikte döndürüp `sectionTheme(index)` çağrılarını değiştirmek yeterli.
