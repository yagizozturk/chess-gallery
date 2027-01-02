# Plan: Puzzle ekranı düzeltmeleri

- `src/features/map/journey-map.tsx`, `use-open-once.ts`: adım doğrudan açılır, tek ekran; popup dosyaları ve önizleme isteği silindi.
- `src/features/puzzle/engine/puzzle-engine.ts`: ek ipucu kuralı (`moreHints`), sunucuya söylenen sayı (`countedHints`).
- `src/features/puzzle/use-line-player.ts`, `use-puzzle-player.ts`: yanlış hamlenin süresi, çözüm cümlesinin süresi, "dokunulmadı" bilgisi.
- `src/features/puzzle/puzzle-memory.ts`: dokunuldu mu ve ek ipuçları, telefonda.
- `src/features/puzzle/puzzle-status.ts`: balonun söylediği her şey tek saf fonksiyonda; cümleler `en.ts` `puzzle.solvedThemes`.
- `src/features/puzzle/mentor/mentor.tsx`: `keep` olan cümleyi ses ve combo ezmez.
- `src/features/puzzle/give-up-modal.tsx`, `app/puzzle/[chapterId].tsx`: vazgeçme penceresi, ortalı sayaç, ipucu butonu.
- `src/features/puzzle/board/effects`: taktik yazıları (FORK!, PIN!, SKEWER!) kalktı, CHECKMATE! kaldı.

Testler: `puzzle-engine`, `puzzle-memory`, `puzzle-status` (bütün temalar), `use-puzzle-player` (çevrimiçi ve çevrimdışı), `puzzle-screen` ve `journey-map` (bileşen).
