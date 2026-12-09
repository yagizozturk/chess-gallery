# Feature Specification: Guess the Painting

**Feature Branch**: `002-guess-the-painting`
**Created**: 2026-12-09
**Status**: Implemented (DB + RPC; ekran yok)
**Input**: "Kareler oyuncu başına rastgele sırada açılır. En az 1 kare açıldıktan sonra oyuncu tablonun adını serbest metinle tahmin eder; yanlışta hak gider, 3 kare sonra geri gelir; doğruda bonus coin + achievement, tablo açılır, sonraki section açılır."

## User Scenarios & Testing

### User Story 1 — Tabloyu tahmin et (P1)

Oyuncu birkaç kare açtıktan sonra tablonun adını yazar. Doğruysa kapalı kare başına coin ve achievement kazanır, tablo tamamen açılır, sonraki section açılır.

**Acceptance Scenarios**:
1. **Given** section'da hiç açık kare yok, **When** tahmin eder, **Then** `no_tiles_open`.
2. **Given** 1+ açık kare ve 1 hak, **When** yanlış tahmin eder, **Then** hak 0 olur, `tiles_until_next_guess = 3`.
3. **Given** hak 0, **When** tahmin eder, **Then** `no_guesses_left`.
4. **Given** yanlış tahminden sonra 3 kare daha açıldı, **Then** `save_puzzle_attempt` `guess_unlocked: true` döner, hak 1 olur.
5. **When** yazım hatalı ama doğru ad yazar ("girl with a perl earing", "inci kupeli kiz"), **Then** doğru sayılır.
6. **When** sadece sanatçı adını yazar ("Johannes Vermeer"), **Then** yanlış.
7. **When** doğru tahmin eder, **Then** coin = `guess_bonus_per_tile × kapalı kare` (`guess_bonus` reason), `painting_guessed`; kapalı kareler ≥ %75 ise ayrıca `sharp_eye`.
8. **Given** tahminle bilinmiş section, **Then** sonraki section açılır; kalan chapter'lar oynanabilir, coin ve rating normal işler, final_bonus verilmez.

### User Story 2 — Rastgele kare sırası (P1)

Oyuncu section'a ilk girdiğinde (puzzle istemek, başlatmak veya section durumunu okumak) kareler sunucuda karıştırılır; chapter k, `tile_order[k]` karesini açar. Sıra oyuncu başına sabittir.

### User Story 3 — Cevap sızmaz (P1)

İstemci `paintings.title/artist/...` ve `painting_answers`'ı okuyamaz; tablo bilgileri sadece açıldığında (`revealed`) `get_section_state` içinde gelir.

### Edge Cases
- Tüm kareler açılmışsa tahmin yok (`painting_already_revealed`); doğru tahminden sonra tekrar tahmin yok (`already_guessed`).
- Kilitli section'da tahmin yok (`section_locked`); kilitli section için tile sırası oluşturulmaz.
- Tahmin metni en fazla 200 karakter.

## Requirements

### Functional Requirements
- **FR-001**: `chapters.tile_index` kaldırıldı; `player_section_state.tile_order` (0..n-1 permütasyonu) oyuncu başına.
- **FR-002**: `sections.guess_cooldown_tiles` (default 3), `sections.guess_bonus_per_tile` (default 5).
- **FR-003**: Tablolar: `painting_answers(painting_id, answer, locale)`, `player_section_state(user_id, section_id, tile_order, guesses_left, tiles_opened_at_last_wrong_guess, guessed_at, guessed_correctly)`, `guess_attempts(user_id, section_id, input_text, normalized_text, is_correct, tiles_open, created_at)`. `currency_reason`'a `guess_bonus`.
- **FR-004**: Normalize: unaccent (ı/İ dahil), küçük harf, kesme işaretleri silinir, diğer noktalama boşluğa, boşluklar tekilleşir, baştaki tek artikel (the, la, le, il, der, die, das, el) atılır.
- **FR-005**: Eşleşme: normalize edilmiş bir cevapla birebir, ya da `similarity >= 0.8`, ya da `levenshtein <= max(1, cevap uzunluğu / 8)`. Sanatçı adıyla eşleşen girdi yanlış; girdideki sanatçı adı kelimeleri (3+ harf) atılarak da denenir.
- **FR-006**: Bölüm bitişi = tüm chapter'lar çözüldü veya tablo bilindi. Bir section, önceki tüm aktif section'lar bitince açılır. Açık section'da chapter'lar sırayla.
- **FR-007**: RPC'ler: `get_section_state(section_id)`, `guess_painting(section_id, text)`; `save_puzzle_attempt` dönüşüne `guess_unlocked`, `revealed_tile_index`.
- **FR-008**: Seed: Vermeer, *Girl with a Pearl Earring* (3x3) ve Van Gogh, *The Starry Night* (4x4), cevap listeleri Wikidata etiket/aliaslarından (Q185372, Q45585).

## Success Criteria
- **SC-001**: `supabase db reset`, `supabase test db` (179 test), `supabase db lint` temiz.

## Açık Sorular (seçilen varsayılanla)

1. **Achievement'lar oyuncu başına bir kez** verilir (`player_achievements` PK). İkinci bir tabloyu bilmek `painting_guessed`'i tekrar vermez ve `achievements` listesinde görünmez. `coin_reward` 0. Section başına mı olmalı, coin ödülü olsun mu?
2. **İlk kare** tahmin hakkını kullanılabilir yapar ama `guess_unlocked` sadece yanlış tahminden sonra GERİ gelen hakta true. İlk karede de "Tahmin edebilirsin!" bildirimi istenir mi?
3. **Tüm kareler açıldıktan sonra tahmin yok** (bonus 0 olurdu ve achievement bedavaya gelirdi).
4. **Hak birikmez**: en fazla 1.
5. **Doğru tahminden sonra `next_chapter_id`**, harita sırasındaki ilk oynanabilir chapter'dır, yani tahmin edilen section'ın kalan chapter'ı. İstemci sonraki section'a geçmeyi önermek isterse `get_section_state` ile bakabilir.
6. **Türkçe ekler**: "Vermeer'in İnci Küpeli Kızı" yanlış sayılıyor ("vermeerin" sanatçı adı olarak atılamıyor). Ek toleransı istenir mi?
7. **Eşikler katı**: "Starry Nite" yanlış (Levenshtein 3 > 1, similarity < 0.8). Bilinçli mi?
8. **Görsel sızıntısı**: Tam görsel Storage'dan indirilebiliyorsa istemci kapalı kareleri görebilir veya görseli tersine arayabilir. Kareler ayrı dosyalar veya kare başına imzalı URL olarak mı sunulmalı? (Ekran dilimiyle karar.) Şimdilik `storage_path` adı içermiyor.
9. **`paintings` sütun yetkisi**: istemci sadece `id, storage_path, width, height` okuyabilir; `select *` hata verir.
10. **Görsel boyutları** (1200x1421, 1600x1267) Commons orijinallerinin küçültülmüş hali varsayıldı; yüklenecek dosyalar bu boyutta olmalı.
11. **"Girl with a Turban" (en)** Wikidata'da İngilizce alias değil; nl/fr/it "türbanlı kız" aliaslarının karşılığı olarak eklendi.
12. **`section_completed`** artık "bu chapter ile tüm kareler kazanıldı" demek (eskiden "final chapter çözüldü"; sıralı olduğu için aynı sonuç).
