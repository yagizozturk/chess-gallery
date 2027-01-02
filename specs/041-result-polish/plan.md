# Plan: Sonuç ekranı ve sonrası

- `src/features/puzzle/after-result.ts`: sonuçtan sonra hangi ekran, hangi bildirim; saf.
- `src/features/puzzle/streak-news.ts`: atlanan seri bellekte bekler, harita bir kere alır.
- `src/features/puzzle/puzzle-streak-goal.ts`: yeni hedefler ve para sırası.
- `src/features/puzzle/use-puzzle-player.ts`: vazgeçme sonuç bırakmaz, sadece fırça gidip gitmediğini söyler.
- `src/features/map/brush-drop.ts`, `counting-top-bar.tsx`: haritadaki sayının inişi.
- `src/features/map/progress-line.tsx`: kartın çubuğu ortak parça oldu; `tile-mosaic.tsx` `glowTileIndex`.
- `src/features/puzzle/puzzle-result.tsx`, `tube-marks.tsx`, `result-timing.ts`: çubuk, parıltı, süre, unvan yolu, buton.

Testler: `after-result`, `puzzle-streak-goal`, `use-puzzle-player` ve `puzzle-screen` (vazgeçme: çevrimiçi, çevrimdışı, kayıt hatası), `puzzle-result` (çubuk, unvan yolu), `counting-top-bar`, `journey-map` (bildirim).
