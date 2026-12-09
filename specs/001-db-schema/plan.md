# Implementation Plan: Dilim 1 — Veritabanı şeması, RPC'ler ve seed

**Branch**: `001-db-schema` | **Date**: 2026-12-09 | **Spec**: [spec.md](./spec.md)

## Summary
Supabase'te migration-first şema: içerik tabloları (salt okunur), oyuncu tabloları (sahibine okunur, yazma yok), puan fonksiyonları (`private` şema) ve üç RPC. Seed, Lichess CSV'sinden script ile üretilir.

## Technical Context
- Postgres 17 (Supabase CLI 3.5, lokal Docker; portlar 553xx, başka lokal stack ile çakışmasın diye)
- PL/pgSQL, pgTAP (`supabase test db`), plpgsql_check (`supabase db lint`)
- Script: Node 22 + tsx, TypeScript strict, chess.js 1.4, @supabase/supabase-js
- Lichess puzzle DB (`lichess_db_puzzle.csv.zst`, ~5.6M satır): `zstd -dc` ile stream edilir

## Constitution Check
- I. TS strict: `tsconfig.json` strict + noUncheckedIndexedAccess ✅
- II. Migration-first: şema sadece `supabase/migrations/` ✅, `db reset` hatasız ✅
- III. RLS + RPC: tüm tablolarda RLS, anon/authenticated'dan yazma yetkileri alındı, RPC'ler SECURITY DEFINER + `search_path = ''` ✅
- IV. Rating sunucuda: Glicko-2 `private.glicko2_update`, coin `private.puzzle_coins` ✅
- V. Belirsizlikler spec'te "Açık Sorular" altında ✅

## Project Structure
```
supabase/
  config.jsonc
  migrations/
    20261209120000_content_schema.sql    paintings, sections, chapters (+ bütünlük trigger'ı), move_sequences, puzzles, themes
    20261209120100_player_schema.sql     profiles, player_*, puzzle_attempts, currency_ledger, achievements, leaderboard view'ları
    20261209120200_scoring_functions.sql private: start_rating, glicko2_update, time_allowance_ms, time_factor, puzzle_coins
    20261209120300_player_rpcs.sql       complete_onboarding, next_puzzle_for_chapter, start_puzzle_attempt, save_puzzle_attempt
  seed.sql                               elle: paintings/sections/chapters; üretilen: puzzle bloğu
  tests/database/001_schema_and_rpcs.test.sql
scripts/
  import-lichess.ts
  lichess/csv.ts, lichess/themes.ts, lichess/lichess-theme-map.json (ChessVolt'tan)
```

## Kararlar
- **Chapter bütünlüğü**: deferred constraint trigger; aktif section'da n = rows×cols chapter, order 1..n, tile 0..n-1, tek final ve sonuncu. Seed section'ları pasif ekleyip chapter'lardan sonra aktive eder.
- **Atama**: chapter'ın puzzle'ı açık bir `puzzle_attempts` satırı (status `started`); `(user_id, chapter_id) where status='started'` unique. Tekrar sormak aynı satırı döner. `started_at` sadece `start_puzzle_attempt` ile ve bir kez yazılır; `save` süreyi `now() - started_at` ile ölçer.
- **Sıralı ilerleme**: `private.current_chapter_id` = aktif section'lar içinde (section.order_index, chapter.order_index) sırasıyla tamamlanmamış ilk chapter.
- **Eşzamanlılık**: `save_puzzle_attempt` oyuncunun `player_ratings` satırını `for update` kilitler; "ilk deneme/ilk çözüm" kontrolleri yarışmaz.
- **Yuvarlama**: coin `numeric` round ile (yarımlar yukarı), double round çifte yuvarlardı.
- **Leaderboard**: `security_invoker = false` view'lar; sadece ad + toplam açılır.
- **Deterministik id'ler**: import UUIDv5(lichess id) kullanır; script tekrar çalışınca aynı satırlar. Veritabanı hedefleri `upsert(..., ignoreDuplicates)` ile 1000'lik parçalar yazar (service role).
