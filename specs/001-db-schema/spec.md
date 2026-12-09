# Feature Specification: Dilim 1 — Veritabanı şeması, RPC'ler ve seed

**Feature Branch**: `001-db-schema`
**Created**: 2026-12-09
**Status**: Implemented (revised 2026-12-09: puzzle assignment, import targets)
**Input**: "Dilim 1: Şema. Tablolar, RLS, save_puzzle_attempt ve next_puzzle_for_chapter RPC'leri, 2 section + ~300 Lichess puzzle'lık seed ve scripts/import-lichess.ts."

## User Scenarios & Testing

Bu dilimde ekran yok; senaryolar veritabanı ve RPC seviyesinde test edilir (`supabase test db`).

### User Story 1 — Oyuncu bir chapter'ı çözüp kareyi açar (P1)

Oyuncu onboarding'de seviyesini seçer, haritadaki sıradaki chapter için bir puzzle alır, çözer; kare açılır, rating ve coin güncellenir.

**Independent Test**: Yeni kullanıcı → `complete_onboarding` → `start_puzzle_attempt` → `save_puzzle_attempt(completed)` → `player_progress`'te 1 satır, ledger'da coin, rating değişmiş.

**Acceptance Scenarios**:
1. **Given** onboarding yapmamış kullanıcı, **When** puzzle ister, **Then** `onboarding_required` hatası.
2. **Given** `medium` seçen kullanıcı, **Then** rating 1400, rd 350, volatility 0.06.
3. **Given** sıradaki chapter 1, **When** chapter 2 için puzzle ister, **Then** `chapter_locked`.
4. **Given** rating R, **When** puzzle ister, **Then** R±150 içinde, daha önce çözmediği aktif bir puzzle atanır (yoksa aralık 150'şer genişler).
4a. **Given** chapter'a atanmış bir puzzle, **When** `next_puzzle_for_chapter` veya `start_puzzle_attempt` tekrar çağrılır, **Then** aynı puzzle ve aynı attempt döner; başka puzzle aranamaz.
4b. **When** `save_puzzle_attempt` çağrılır, **Then** süre sunucuda `started_at`'ten ölçülür; istemcinin süresi sunucununkini 5 sn'den fazla aşarsa `invalid_duration`.
5. **When** puzzle'ı hatasız/ipuçsuz çözer, **Then** rating artar, coin = formül, kare açılır, seri +1.
6. **When** başarısız olur, **Then** rating düşer, coin yok, kare açılmaz, seri sıfırlanır.
7. **When** section'ın final chapter'ını çözer, **Then** puzzle coin'ine ek olarak `final_bonus` ledger'a yazılır.

### User Story 2 — İstemci kuralları atlatamaz (P1)

**Independent Test**: `authenticated` rolüyle oyuncu tablolarına INSERT/UPDATE denemeleri `42501` ile reddedilir; başka oyuncunun satırları görünmez.

### User Story 3 — Leaderboard (P2)

Haftalık ve tüm zamanlar sıralaması currency_ledger toplamından gelir; oyuncular birbirinin sadece adını ve toplamını görür.

### Edge Cases
- Tamamlanmış chapter tekrar açılırsa aynı puzzle döner; tekrar çözmek rating, coin ve seriyi değiştirmez.
- Başlatılmamış (`started_at` boş) attempt kaydedilemez (`attempt_not_started`); bitmiş attempt tekrar kaydedilemez (`attempt_already_finished`).
- Başarısız/yarıda bırakılan attempt'ten sonra chapter'a yeni puzzle atanır (önce hiç denenmemişler).
- `completed` için `correct_move_count` oyuncunun hamle sayısına eşit olmalı; sayaçlar negatif veya aşırı büyük olamaz.
- Aktif bir section'ın chapter sayısı `grid_rows*grid_cols` değilse veya final son chapter değilse commit reddedilir.

## Requirements

### Functional Requirements
- **FR-001**: Şema tabloları: paintings, sections, chapters, move_sequences, puzzles, themes, puzzle_themes, profiles, player_ratings, player_progress, puzzle_attempts, currency_ledger, player_streaks, achievements, player_achievements; view'lar: leaderboard_weekly, leaderboard_all_time.
- **FR-002**: Her tabloda RLS açık; içerik salt okunur, oyuncu verisi sadece sahibine okunur, yazma yalnız SECURITY DEFINER RPC'lerle.
- **FR-003**: `start_puzzle_attempt(chapter_id)` puzzle'ı atar (açık `puzzle_attempts` satırı, status `started`) ve `started_at`'i bir kez yazar. `next_puzzle_for_chapter` aynı atamayı döner (yoksa oluşturur, saati başlatmaz). `save_puzzle_attempt(attempt_id, ...)` attempt'i bitirir, Glicko-2 ile rating'i günceller, coin'i hesaplar (sadece puzzle'ın ilk başarılı çözümünde), ledger, progress ve seriyi günceller.
- **FR-004**: Coin = round(10 × zorluk × accuracy/100 × süre × seri) (+ final ise section.final_bonus).
  - zorluk = clamp(1 + (puzzle_rating − player_rating)/400, 0.5, 1.5)
  - accuracy = clamp(100 − (wrong/moves)×70 − (hints/moves)×50, 0, 100); moves = oyuncunun hamle sayısı
  - süre = 1.0; puzzle rating'ine göre süre hakkı (ChessVolt tablosu: 1200→45s, 1400→50, 1600→55, 1800→60, 2000→90, 2200→120, 2400→150, 2600→180, aralar lineer) aşılınca 2/3 hak süresi boyunca lineer 0.8'e iner; süre sunucunun ölçtüğü süredir
  - seri = min(1 + 0.1 × current_clean_streak, 1.5)
- **FR-005**: `next_puzzle_for_chapter` oyuncunun rating'inin ±150'sinde, çözmediği aktif puzzle seçer; gerekirse aralığı genişletir.
- **FR-006**: Başlangıç rating'i seviyeden: beginner 800, easy 1100, medium 1400, hard 1700, expert 2000.
- **FR-007**: `supabase/seed.sql`: 2 section (3x3, 4x4), placeholder painting'ler, ~300 puzzle; puzzle kısmı `scripts/import-lichess.ts` ile üretilir.
- **FR-008**: Import: kaynak sadece Lichess CSV. FEN → start_fen, Moves[0] → setup_move, Moves[1..] → moves. Hedef: seed.sql (varsayılan), `--target local` (lokal stack) veya `--target remote` (`.env`: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY). `--limit` ile büyük import (ör. 50000); veritabanı hedeflerinde var olan satırlar atlanır.
- **FR-009**: Haftalık leaderboard Pazartesi 00:00 Europe/Istanbul'da sıfırlanır.

### Key Entities
- **Painting** → **Section** (1 tablo, ızgara) → **Chapter** (1 kare, sıra, tile_index, is_final)
- **MoveSequence** ← **Puzzle** (type, rating, kaynak) ↔ **Theme**
- **Profile** (start_level) → **PlayerRating** (Glicko-2), **PlayerProgress** (açılan kareler), **PuzzleAttempt**, **CurrencyLedger**, **PlayerStreak**

## Success Criteria
- **SC-001**: `supabase db reset` hatasız.
- **SC-002**: `supabase test db` geçer (scoring, chapter bütünlüğü, RPC akışı, RLS).
- **SC-003**: `supabase db lint` uyarısız.

## Assumptions
- Expo uygulama iskeleti bu dilimde kurulmadı; sadece script'ler için package.json/tsconfig var.
- RPC'ler istemciden doğrudan (`supabase.rpc`) çağrılır ve `auth.uid()` ile çalışır; ara bir API sunucusu yok.
- Onboarding için şemada olmayan bir RPC eklendi: `complete_onboarding(start_level, display_name)`. İstemci profile yazamadığı için gerekli.

## Kararlar (2026-12-09)

1. Süre hakkı: ChessVolt tablosu.
2. Glicko-2 skoru: Lichess modeli; sadece hatasız ve ipuçsuz çözüm galibiyet, hatalı/ipuçlu tamamlama, başarısızlık ve `abandoned` mağlubiyet.
3. Puzzle ataması sunucuda saklanır (`start_puzzle_attempt`), süre sunucuda ölçülür.
4. Yeni Supabase projesi puzzle'ların yazılacağı hedef; kaynak sadece Lichess CSV.
5. final_bonus 50/100; haftalık leaderboard Europe/Istanbul; Lichess puzzle'ları `tactic`.

## Açık Sorular (seçilen varsayılanla)

1. **Rating ve seri sadece puzzle'ın ilk denemesinde** değişir (ChessVolt'taki "puzzle başına bir kez" kuralı).
2. **Seri çarpanı**, bu çözümden ÖNCEKİ seriyle hesaplanır (ilk temiz çözüm ×1.0).
3. **Glicko-2 sabitleri**: tau 0.5, RD [45, 350], puzzle RD yoksa 75; puzzle rating'i değişmez; uzun aradan sonra RD artmaz.
4. **Saat kapatılan uygulamada da işler**: başlatılmış bir puzzle'a ertesi gün dönülürse süre faktörü 0.8 olur (süre en fazla 1 gün sayılır). Uygulama kapanınca saat duraklasın mı?
5. **Atama, istemci attempt'i kaydetmeden bırakırsa** süresiz açık kalır; aynı chapter'a dönünce aynı puzzle gelir.
6. **İçerik anon'a açık** (giriş yapmadan harita önizlemesi); leaderboard sadece giriş yapmış kullanıcıya.
7. **display_name** sadece onboarding'de verilebiliyor; sonradan değiştirme RPC'si yok.
8. **`--target` verilmezse** import seed.sql'i yazar (`local`/`remote` veritabanına yazar).
