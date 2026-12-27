# Plan: Bonus oyunlar

## Veri (supabase/migrations/20261227120000, 20261227120100, 20261227120200, 20261227120300)
| Tablo | İçerik |
|---|---|
| `bonus_games` | tip, `source_key` (script tekrar çalışınca aynı satır), `move_sequence_id`, `start_fen`, `answer_squares`, `time_limit_seconds`, tr/en başlık ve açıklama, ünlü maçta oyuncular, yıl, turnuva, `is_active` |
| `bonus_placements` | section, `after_step`, `kind`, sandıkta `game_id` |
| `player_bonus_spins` | çarktan çıkan oyun (oyuncu + yer başına bir) |
| `bonus_attempts` | denemeler (`puzzle_attempts`'e hiç yazılmaz) |
| `player_bonus_rewards` | kazanılan bonus: anahtar oyuncu + yer, ödül bununla birlikte verilir |
| `player_boosts` | x2'nin bitişi |

Altısı da RLS açık ve istemciye tamamen kapalı. `currency_ledger`'a `bonus_placement_id` ve `bonus` sebebi eklendi. `finish_attempt` (x2) ve `get_journey` (`bonuses`, `boost`) aynı imzayla yenilendi.

## RPC'ler
- `get_bonus(placement, locale)`: oyunun adı, ödülü; pozisyon yok.
- `spin_bonus_wheel(placement, locale)`: çeker ya da daha önce çekileni döner.
- `start_bonus_game(placement)`: yeni deneme, pozisyon, sunucu saati. Kare oyunlarında cevap yok.
- `submit_bonus_answer(attempt, squares | sayaçlar)`: değerlendirir, ilk kazanışta öder.

## Uygulama
```
app/bonus/[placementId].tsx          çark → tanıtım → oyun → sonuç
src/api/bonus.ts                     RPC'ler
src/features/bonus/check-squares.ts  şah kareleri (script de bunu kullanır)
src/features/bonus/square-hunt.ts    kare seçme kuralları
src/features/bonus/boost.ts, wheel.ts, famous-game.ts   saf kurallar
src/features/bonus/bonus-art.tsx     bütün geçici çizimler
src/features/bonus/games/            oyunlar; index.ts tip → ekran
src/features/bonus/blast.ts, hint-prize.ts   patlama zamanlaması, ipuculu ödül
src/features/map/map-rows.ts         BonusRow: yolun kendi noktası, `points` = adım + bonus
```

## İçerik
- `npm run bonus:famous -- --target local`: elle düzenlenen `assets/bonus/famous-games.json`. Maçın hamleleri (PGN) ve oyuncunun ilk hamlesi (`"from": "16w"`) yazılır, gerisini chess.js çıkarır ve doğrular. Emin olunmayan turnuva `null`.
- `npm run bonus:generate -- --target local [--count 20]`: veritabanındaki puzzle'lardan ilk üç tip, sonra haritaya yerleştirme (her section'a sandık, her ikinciye çark). Tekrar çalışır, silmez.
- Önce `bonus:famous`, sonra `bonus:generate`: böylece ünlü maçlar da sandıklara dağılır.

## Yeni oyun tipi eklemek
`bonus_game_type` değeri, `bonus_games` kontrolü, `app_config` ağırlığı, iki başarım, `submit_bonus_answer` dalı; uygulamada `games/index.ts`, `WHEEL_GAMES`, `GAME_ICONS`, `bonusColors.slices`, metinler.

## Test
- pgTAP: `supabase/tests/database/021_bonus_games.test.sql`.
- Jest: `src/features/bonus/__tests__/`.
