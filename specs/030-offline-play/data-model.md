# Data Model: Çevrimdışı oyun

## Sunucu

### `public.app_config`
| Kolon | Tür | Not |
|---|---|---|
| key | text PK | `^[a-z0-9_]+$` |
| value | jsonb | sayı |
| description | text | |
RLS açık, istemciye grant yok. Okuma `private.config_int(key, default)`.

### `public.offline_packs`
| Kolon | Tür | Not |
|---|---|---|
| id | uuid PK | |
| user_id | uuid → profiles, on delete cascade | |
| created_at | timestamptz | saat penceresinin alt sınırı |
| min_steps | integer | o anki config |
| step_count | integer | senkron sınırı |
30 günden eskiler (son 3 hariç) yeni paket kurulurken silinir.

### `public.offline_pack_items`
| Kolon | Tür | Not |
|---|---|---|
| pack_id | uuid → offline_packs, cascade | PK (pack_id, position) |
| position | integer | 0'dan |
| chapter_id | uuid → chapters, cascade | unique (pack_id, chapter_id) |
| puzzle_id | uuid → puzzles, cascade | |
| target_rating | integer | null: önceden ayrılmış puzzle kaldı |

### `public.puzzle_attempts` (+)
| Kolon | Tür | Not |
|---|---|---|
| client_attempt_id | uuid | unique (user_id, client_attempt_id) |
| offline_pack_id | uuid → offline_packs, set null | |
| move_offsets_ms | integer[] | oyuncu hamlelerinin denemenin başından ms'si |
| offline_issue | text | null, `clock`, `moves`, `speed` |

**Durumlar**: paket → `started` (started_at null, ayrılmış) → senkronda `completed`/`abandoned`/`failed`.
Ayrılmış puzzle'ı farklı bir denemeyle kapatmak gerekirse eski açık deneme `expired` olur.

## Cihaz (MMKV)
- `offline.pack.<userId>`: `OfflinePack` (contracts/rpc.md).
- `offline.queue.<userId>`: `QueuedAttempt[]` sırayla.
- `offline.notices.<userId>`: gösterilecek "başka cihazda oynandı" sayısı.
- `analytics.queue`: `{ event, properties, at }[]`.
- `lottie.<url>`: JSON metni.
- `react-query`: persist edilen sorgular.

### QueuedAttempt
| Alan | Not |
|---|---|
| clientAttemptId | UUID v4 (expo-crypto) |
| packId, chapterId, sectionId, puzzleId | |
| status | completed, abandoned |
| durationMs | Date.now() − başlangıç |
| finishedAt | ISO, cihaz saati |
| moveOffsetsMs | number[] |
| correctMoveCount, wrongMoveCount, hintCount, maxCorrectStreak | motor sayaçları |
| tileIndex | açılan kare (iyimser harita) |
