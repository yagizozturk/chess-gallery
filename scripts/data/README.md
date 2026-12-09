Local data files (not committed).

- `lichess_db_puzzle.csv.zst`: https://database.lichess.org/#puzzles
  `npm run import:lichess -- --csv scripts/data/lichess_db_puzzle.csv.zst [--target local|remote] [--limit N]`
- Painting images for `scripts/slice-painting.ts` (any size; resized to a 1600 px long side):
  - `girl-with-a-pearl-earring.jpg` → section `00000000-0000-4000-8000-000000000101`
  - `starry-night.jpg` → section `00000000-0000-4000-8000-000000000102`
  `npm run slice:painting -- --image scripts/data/girl-with-a-pearl-earring.jpg --section 00000000-0000-4000-8000-000000000101 --target local`
  Re-run after `supabase db reset` (the reset drops the storage records).
