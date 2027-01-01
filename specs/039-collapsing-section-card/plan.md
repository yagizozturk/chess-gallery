# Plan: Küçülen bölüm kartı

- `src/features/map/card-rules.ts`: sayılar ve saf kurallar (küçülme durumu, büyüteç, ad). Testler bunu okur.
- `src/features/map/use-card-collapse.ts`: kuralların UI thread'deki hâli; kaydırma olayları ve 0→1 ilerleme.
- `src/features/map/section-card.tsx` (`section-band.tsx` yerine): geniş ve küçük yerleşim tek kartta, tablo tek parça halinde taşınır.
- `src/features/map/tile-seen.ts`, `use-card-reveal.ts`: telefonda son gösterilen parçalar, bir kez oynatma.
- `src/features/map/map-rows.ts` `bandSectionAt`: sınırda titremeyen bölüm seçimi.
- `src/features/map/journey-map.tsx`: kart listenin üstünde; liste `paddingTop` = kartın geniş yeri. Listenin kaydırma değeri aynı kalır, çünkü boşluk kadar aşağıdan başlayan içerik, boşluk kadar kısa bir pencereye eşittir.
- `tile-mosaic.tsx` birden fazla perdeyi kaldırabilir; `map-backdrop.tsx` boşluk kadar kayar.

Testler: `card-rules`, `tile-seen`, `section-card` (bileşen), `map-rows`.
