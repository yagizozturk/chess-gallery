# Plan: Bonus oyunlar

## Veritabanı
`20261230120000_bonus_enums.sql` (enum değerleri), `20261230120100_bonus_games.sql` (gerisi).

- İçerik: `bonus_games` (tür, konum, hamleler, cevap kareleri, `details`), `bonus_wheels` (bölüm, hangi adımdan sonra).
- Oyuncu: `player_wheels` (çekilen oyun, ödenen fırça), `bonus_attempts` (deneme), `player_boosts` (x2'nin bitişi). Hepsi `profiles`'a cascade, RLS açık, istemciye kapalı.
- RPC: `get_bonus`, `spin_bonus_wheel`, `start_bonus_game`; oyun başına `submit_check_bombs`, `submit_blunder_guess`, `submit_famous_move`, `take_famous_hint`, `submit_opening_test`.
- `get_journey` + `sections[].wheels`, `boost`. `finish_attempt` + x2 (`coins.multiplier`).

## Uygulama
- `src/features/puzzle/use-line-player.ts`: bütün hamleleri bilinen bir diziyi tahtada oynatan ortak hook. Adımların puzzle'ı (`use-puzzle-player.ts`) ve açılış testi bunu kullanır.
- Ünlü maç bunu kullanamaz, çünkü bulunmamış hamle uygulamada yok: hamleyi sunucu denetler (`famous-game.tsx`), izleme `use-watch.ts`, gezinme `timeline.ts`. Ders `use-lesson.ts`, adımlarının sırası `lesson.ts`.
- `src/features/bonus/`: ekranın akışı, çark, sonuç, x2; `games/` altında her oyun kendi modülünde; kurallar saf ve testli dosyalarda; geçici ikonlar tek dosyada (`bonus-art.tsx`).
- Rota `app/bonus/[wheelId].tsx`.

## İçerik
- `npm run bonus:games` (bombalar ve hatalar, mevcut puzzle'lardan), `bonus:famous` (`assets/bonus/famous-games.json`), `bonus:openings` (`assets/bonus/openings.json`, onaysızı remote'a yüklemez), `bonus:wheels` (çarkların yeri). Hepsi `-- --target local|remote`, tekrar çalıştırılabilir.
