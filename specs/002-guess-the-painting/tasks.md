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

## Sonraki
- [ ] Açık sorular (spec.md), özellikle görselin kare kare sunulması (Storage tasarımı)
