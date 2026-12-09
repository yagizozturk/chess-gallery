# Implementation Plan: Guess the Painting

**Branch**: `002-guess-the-painting` | **Date**: 2026-12-09 | **Spec**: [spec.md](./spec.md)

## Summary
İki yeni migration: şema (uzantılar, yeni tablolar, `tile_index` kaldırma, `paintings` sütun yetkileri) ve fonksiyonlar (eşleştirme, section kilidi, RPC'ler, `save_puzzle_attempt`'in yeni hali). Seed'de gerçek iki tablo ve cevapları.

## Technical Context
- Uzantılar (`extensions` şeması): `unaccent`, `pg_trgm` (similarity), `fuzzystrmatch` (levenshtein)
- 1. dilimin migration'ları commit'lendi; bu dilim onları değiştirmez, `create or replace` ile üzerine yazar.

## Constitution Check
- II. Migration-first: yeni dosyalar `20261209130000_*`, `20261209130100_*` ✅
- III. RLS: üç yeni tabloda RLS; `painting_answers`'a istemci erişimi yok; oyuncu tabloları sadece sahibine okunur; yazma RPC'lerle ✅
- V. Belirsizlikler spec'te ✅

## Project Structure
```
supabase/migrations/
  20261209130000_guess_the_painting_schema.sql  extensions, guess_bonus, sections.guess_*, chapters −tile_index,
                                                paintings column grants, painting_answers, player_section_state,
                                                guess_attempts, currency_ledger.guess_attempt_id, achievements rows
  20261209130100_guess_the_painting_rpcs.sql    private: normalize_answer, answer_matches, guess_matches_painting,
                                                section_tiles_open/finished/unlocked, ensure_section_state,
                                                chapter_playable, current_chapter_id, next_chapter_id, assign_puzzle,
                                                section_state_json; public: get_section_state, guess_painting,
                                                save_puzzle_attempt
  20261209140000_guess_the_painting_revisions.sql  http extension, tiles bucket, Vault signing, section_image_paths,
                                                section_state_json (signed URLs), achievement coins, on_tile_opened,
                                                save_puzzle_attempt, normalize_answer / text_similar / answer_matches
supabase/tests/database/002_guess_the_painting.test.sql
scripts/slice-painting.ts, scripts/lib/supabase-target.ts
```

## Kararlar
- **Karıştırma**: `private.ensure_section_state` (`array_agg(i order by random())`), section'a ilk girişte; `on conflict do nothing` ile bir kez. Satırı `for update` kilitler: tahminler ve `save` aynı satırda sıralanır.
- **Kilit**: `section_unlocked` = aktif ve önceki aktif section'lar bitmiş (chapter'lar tamam veya tahmin). `chapter_playable` = section açık ve chapter section'daki ilk eksik. `assign_puzzle` artık tek "current chapter" yerine bunu kullanır.
- **Hak geri gelmesi**: `save` kare açtığında `guesses_left = 0` ve `tiles_open − tiles_opened_at_last_wrong_guess >= guess_cooldown_tiles` (ve kapalı kare kaldıysa) → `guesses_left = 1`, `guess_unlocked = true`.
- **Sanatçı adı**: sanatçı adıyla eşleşen girdi reddedilir; ayrıca sanatçı adı kelimeleri atılmış girdi de cevaplarla denenir, boş kalırsa yanlış.
- **Gizlilik**: `paintings` için `select` sadece `(id, storage_path, width, height)`; başlık vs. `get_section_state` içinde `revealed` olunca.
- **Görseller**: `tiles` bucket private, `storage.objects`'ta istemci policy'si yok; dosyalara sadece imzalı URL'le erişilir. `section_state_json` açık karelerin (ve açıldıysa full.webp) yollarını tek istekte imzalatır (`POST /object/sign/tiles`, 3600 sn). İmzalama başarısızsa URL'ler `null` döner, RPC hata vermez.
- **Remote kurulum**: `.env` → `supabase link` → `supabase db push` → `npm run slice:painting -- --image <dosya> --section <uuid> --target remote` (Vault secret'larını da yazar) → `npm run import:lichess -- --csv ... --target remote --limit 50000`.
