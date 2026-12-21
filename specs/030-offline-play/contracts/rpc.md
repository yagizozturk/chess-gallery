# RPC contracts: Çevrimdışı oyun

## `get_offline_pack() → jsonb`
Parametre yok: pakette ad ya da metin yok (tablo adı senkrona kadar "Tablo ?"), dil gerekmez.
Yetki: `authenticated`. Hatalar: `not_authenticated`, `onboarding_required`.
Her çağrı yeni bir paket satırı açar; önceden ayrılmış puzzle'lar korunur.

```json
{
  "pack_id": "uuid",
  "created_at": "2026-12-21T10:00:00Z",
  "min_steps": 20,
  "steps": [
    {
      "position": 0,
      "chapter_id": "uuid",
      "section_id": "uuid",
      "order_index": 3,
      "is_final": false,
      "tile_index": 7,
      "puzzle": {
        "puzzle_id": "uuid",
        "puzzle_type": "tactic",
        "puzzle_rating": 1450,
        "theme_slug": "fork",
        "theme_title": "Fork",
        "start_fen": "…",
        "setup_move": "e2e4",
        "moves": "…"
      }
    }
  ],
  "sections": [
    {
      "section_id": "uuid",
      "total_tiles": 12,
      "tiles": [{ "tile_index": 0, "url": "https://…/object/sign/tiles/<section>/v1/0.webp?token=…" }],
      "full_image_url": "https://…/full.webp?token=…"
    }
  ],
  "urls_expire_at": "…"
}
```
`steps` harita sırasında; `sections` paketteki tablolar (her birinin bütün kareleri). Tablo adı yok.

## `sync_offline_attempts(p_attempts jsonb) → jsonb`
Yetki: `authenticated`. Hatalar (bütün çağrı): `not_authenticated`, `onboarding_required`, `invalid_arguments` (dizi değil ya da 200'den uzun).

Girdi (dizi, kuyruk sırasıyla):
```json
[{
  "client_attempt_id": "uuid",
  "pack_id": "uuid",
  "chapter_id": "uuid",
  "puzzle_id": "uuid",
  "status": "completed",
  "duration_ms": 41250,
  "finished_at": "2026-12-21T10:12:03.120Z",
  "move_offsets_ms": [3120, 9800, 40600],
  "correct_move_count": 3,
  "wrong_move_count": 0,
  "hint_count": 0,
  "max_correct_streak": 3
}]
```

Çıktı:
```json
{
  "results": [
    { "client_attempt_id": "uuid", "outcome": "accepted", "issue": null, "result": { "…": "save_puzzle_attempt ile aynı" } },
    { "client_attempt_id": "uuid", "outcome": "duplicate", "result": { "status": "completed", "coins_earned": 12, "rating_after": 1462.3, "issue": null } },
    { "client_attempt_id": "uuid", "outcome": "rejected", "reason": "played_elsewhere" },
    { "client_attempt_id": "uuid", "outcome": "deferred", "reason": "sync_limit" }
  ],
  "synced_at": "…"
}
```
`reason`: `played_elsewhere`, `not_in_pack`, `chapter_locked`, `invalid` (+ `detail`), `sync_limit`.
`issue` (kabul edildi ama fırça yok): `clock`, `moves`, `speed`.
