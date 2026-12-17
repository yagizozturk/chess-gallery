Local data files (not committed).

- `lichess_db_puzzle.csv.zst`: https://database.lichess.org/#puzzles
  `npm run import:lichess -- --csv scripts/data/lichess_db_puzzle.csv.zst [--target local|remote] [--limit N]`
- Seed painting images (any size; resized to a 1600 px long side):
  - `girl-with-a-pearl-earring.jpg` → section `00000000-0000-4000-8000-000000000101`
  - `starry-night.jpg` → section `00000000-0000-4000-8000-000000000102`
  `npm run db:reset` slices them after the reset (`npm run seed:images` alone); missing files are skipped.
  One painting: `npm run slice:painting -- --image <file> --section <uuid> --target local|remote`
- Catalogue paintings (assets/map/paintings.json): `npm run painting:sync -- --target local|remote` downloads
  each image from Wikimedia Commons into `paintings/<slug>.jpg` (kept for re-runs), slices it and opens its section.
  After `npm run db:reset` run it again, then `gate:sync`, `section-name:sync` and `painting-description:sync`.
- Physical device: `npm run dev:device-signing` points signed tile URLs at this Mac's LAN address
  (`-- --reset` for 127.0.0.1). A reset brings back 127.0.0.1.
