# Tasks: Dilim 1 — Veritabanı şeması, RPC'ler ve seed

## Phase 1: Setup
- [x] T001 Spec Kit init, constitution (`.specify/memory/constitution.md`)
- [x] T002 `package.json` (supabase CLI, tsx, typescript, chess.js, supabase-js), `tsconfig.json`
- [x] T003 `supabase init`, portları 553xx'e taşı, project_id `art-of-chess`

## Phase 2: Şema
- [x] T004 İçerik şeması + chapter bütünlük trigger'ı + RLS (`20261209120000_content_schema.sql`)
- [x] T005 Oyuncu şeması + auth trigger + RLS + leaderboard view'ları (`20261209120100_player_schema.sql`)

## Phase 3: US1 — Çöz, kareyi aç
- [x] T006 Puan fonksiyonları: Glicko-2, süre faktörü, coin (`20261209120200_scoring_functions.sql`)
- [x] T007 RPC'ler: complete_onboarding, next_puzzle_for_chapter, save_puzzle_attempt (`20261209120300_player_rpcs.sql`)

## Phase 4: Seed
- [x] T008 `scripts/import-lichess.ts` (+ `scripts/lichess/*`)
- [x] T009 `supabase/seed.sql`: placeholder paintings, 3x3 + 4x4 section, 300 puzzle

## Phase 5: Doğrulama
- [x] T010 pgTAP testleri (`supabase/tests/database/001_schema_and_rpcs.test.sql`, 88 test)
- [x] T011 `supabase db reset`, `supabase test db`, `supabase db lint`, `npm run typecheck`

## Phase 6: Revizyon (kararlar)
- [x] T012 `puzzle_attempts`'e started_at/finished_at/client_duration_ms, chapter başına tek açık atama
- [x] T013 `start_puzzle_attempt`, `private.assign_puzzle`/`pick_puzzle`; `next_puzzle_for_chapter` atamayı döner; `save_puzzle_attempt(attempt_id, ...)` sunucu süresi
- [x] T014 Haftalık leaderboard Europe/Istanbul
- [x] T015 Import: `--ids-from-supabase` kaldırıldı, `--target local|remote`, `.env.example`
- [x] T016 Testler güncellendi (102), git init + ilk commit

## Sonraki
- [ ] Yeni Supabase projesi: `.env` doldur, `supabase link`, `supabase db push`, `npm run import:lichess -- --csv scripts/data/lichess_db_puzzle.csv.zst --target remote --limit 50000`
