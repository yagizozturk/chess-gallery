# Feature Specification: Guess the Painting

**Feature Branch**: `002-guess-the-painting`
**Created**: 2026-12-09
**Status**: Implemented (DB + RPC; ekran yok). Revize: 2026-12-09 (görseller, achievement coin, eşleştirme)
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

## Revizyon kararları (2026-12-09)

1. **Görseller**: Tam görsel istemciye açılmaz. `scripts/slice-painting.ts` görseli uzun kenarı 1600 px olacak şekilde küçültür, section'ın ızgarasına böler, private `tiles` bucket'ına `{section_id}/{tile_index}.webp` ve `{section_id}/full.webp` yükler, `paintings.width/height/storage_path`'i günceller (`--target local|remote`). `get_section_state` sadece açılmış karelerin imzalı URL'lerini (60 dk) döner (`tiles: [{tile_index, url}]`); `painting.full_image_url` sadece tablo bilinince veya section bitince. `open_tiles` artık sadece kazanılan kareler (tablo açılınca tam görsel geri kalanını kapsar).
2. **Achievement coin**: oyuncu başına bir kez; `painting_guessed` 25, `sharp_eye` 50 (reason `achievement`).
3. **İlk kare** açıldığında da `guess_unlocked: true`.
4. **Tüm kareler açıkken tahmin kapalı** (`painting_already_revealed`).
5. **Eşleştirme gevşedi**: Levenshtein ≤ max(1, uzunluk/6); kelime sonundaki Türkçe ekler (-ı -i -u -ü -sı -si -su -sü -nın -nin -in -ın, kökte en az 3 harf kalırsa) normalize'da düşer; girdide bir cevabın tamamı geçiyorsa kabul.

## Açık Sorular (seçilen varsayılanla)

1. **"Starry Nite" için ek kural**: `uzunluk/6` tek başına yetmiyor (Levenshtein 3, eşik 2; trigram 0.56). Kelime kelime Double Metaphone eklendi: kelime sayısı aynı, her kelime aynı harfle başlıyor ve aynı sesleniyor. Double Metaphone İngilizce odaklı; başka dillerde de gevşek davranabilir. Uygun mu?
2. **Türkçe ekler her dilde düşüyor** (cevaplar da aynı normalize'dan geçtiği için iki taraf tutarlı; ör. "inci" → "inc"). Sadece `tr` cevaplarına mı uygulansın?
3. **İmzalama yolu**: Postgres Storage URL'ini kendisi imzalayamadığı için veritabanı Storage'ın imzalama API'sini `http` uzantısıyla çağırıyor; service key Vault'ta (`storage_url`, `service_role_key`, lokalde `storage_internal_url`). Remote'ta bu secret'lar `slice-painting --target remote` çalışınca yazılıyor. Alternatif: imzalamayı bir Edge Function'a taşımak (RPC sadece yolları döner).
4. **Lokal URL'ler 127.0.0.1**: fiziksel cihazda test için `storage_url` LAN IP'siyle ayarlanmalı (`configure_storage_signing`).
5. **`supabase db reset` görselleri silmez ama kayıtlarını siler**: reset'ten sonra `slice-painting` tekrar çalıştırılmalı.
6. **Küçük görseller büyütülmüyor**: uzun kenarı 1600'den kısa kaynak olduğu gibi kalır.
7. **Yıldızlı Gece görseli indirilemedi** (Wikimedia, 44567 px'lik orijinalden küçük boyut üretmiyor, 422). Section 2 için kaynak görsel gerekli.
8. **İkinci bir tablo bilmek** `painting_guessed`'i tekrar vermez (oyuncu başına bir kez).
9. **Hak birikmez**: en fazla 1.
10. **Doğru tahminden sonra `next_chapter_id`**: harita sırasındaki ilk oynanabilir chapter (tahmin edilen section'ın kalan chapter'ı).
11. **"Girl with a Turban" (en)**: Wikidata'da İngilizce alias değil; nl/fr/it aliaslarının karşılığı.
