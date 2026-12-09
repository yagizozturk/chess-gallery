# Tasks: Guess the Painting

## Phase 1: Şema
- [x] T001 Uzantılar, `currency_reason += guess_bonus`, `sections.guess_cooldown_tiles/guess_bonus_per_tile`
- [x] T002 `chapters.tile_index` kaldır, chapter bütünlük kontrolünü güncelle
- [x] T003 `painting_answers`, `player_section_state`, `guess_attempts`, ledger `guess_attempt_id`, RLS
- [x] T004 `paintings` sütun yetkileri (başlık gizli), achievement satırları

## Phase 2: Fonksiyonlar
- [x] T005 Eşleştirme: `normalize_answer`, `answer_matches`, `guess_matches_painting`
- [x] T006 Section kilidi ve oynanabilir chapter; `assign_puzzle`, `current_chapter_id`, `next_chapter_id`
- [x] T007 `get_section_state`, `guess_painting`
- [x] T008 `save_puzzle_attempt`: `guess_unlocked`, `revealed_tile_index`, tahminli section'da final_bonus yok

## Phase 3: Seed ve test
- [x] T009 Seed: Vermeer + Van Gogh, cevap listeleri, `tile_index`'siz chapter'lar
- [x] T010 pgTAP `002_guess_the_painting.test.sql` (77 test); 001 güncellendi
- [x] T011 `db reset`, `test db` (179), `db lint`, typecheck

## Phase 4: Revizyon
- [x] T012 `tiles` bucket (private), `private.sign_storage_paths` (http + Vault), `configure_storage_signing`, `section_image_paths`; `get_section_state` imzalı URL'ler
- [x] T013 `scripts/slice-painting.ts` (sharp), `scripts/lib/supabase-target.ts` (import ile ortak)
- [x] T014 Achievement coin (25 / 50); `private.on_tile_opened` (ilk karede `guess_unlocked`)
- [x] T015 Eşleştirme: Türkçe ekler, içerme, Levenshtein /6, Double Metaphone
- [x] T016 Testler (205), uçtan uca imzalı URL kontrolü (lokal)

## Phase 5: Revizyon 2
- [x] T017 `20261209150000_locale_aware_matching.sql`: `normalize_answer(text, locale)`, `text_similar`/`answer_matches` locale'li, `strip_artist`
- [x] T018 `scripts/lib/slice.ts`, `scripts/seed-images.ts` (`db:reset` sonrası), `scripts/device-signing.ts`
- [x] T019 Testler (217)

## Sonraki
- [ ] Yıldızlı Gece kaynak görseli (`scripts/data/starry-night.jpg`, `npm run db:reset` dilimler)
- [ ] Açık sorular (spec.md)
