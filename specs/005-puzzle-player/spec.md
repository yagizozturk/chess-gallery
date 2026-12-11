# Feature Specification: Puzzle oynatıcı

**Feature Branch**: `005-puzzle-player` | **Created**: 2026-12-09 | **Status**: Implemented

> "Bölüm haritası" artık tek haritadır ([008](../008-single-map/spec.md)); örtü başlık bandındaki resimde kalkar.

## Özet
Bölüm haritasındaki aktif adıma dokununca gerçek puzzle ekranı açılır. Tahta, rakibin ilk hamlesini (setup_move) animasyonla oynar ve oyuncu çözümü hamle hamle bulur. Doğru hamleye rakip otomatik cevap verir. Yanlış hamle geri alınır. En fazla iki kademeli ipucu var. Bitince `save_puzzle_attempt` çağrılır ve sonuç ekranı coin dökümünü, rating değişimini ve başarımları gösterir. "Devam" bölüm haritasına döner ve açılan karenin örtüsü kalkar. Bu dilimde 004'ün yer tutucu ekranı ve `__DEV__` "çözüldü / başarısız" düğmeleri kaldırıldı.

Aynı dilimde 004 kararları da uygulandı (ayrıntılar 004 spec'inde):
- dile göre tablo başlığı (`painting_titles`);
- "tam koleksiyon" rozeti (`full_collection`; coin'i kararlarla tablo başına oldu, bkz. Kararlar);
- bölüm haritasında yapışkan küçük tablo;
- sürümlü kare yolları (`{section_id}/v{n}/{tile}.webp`).

## User Stories

### US1: Puzzle'ı başlat ve setup hamlesini gör (P1)
- Aktif adım `start_puzzle_attempt` çağırır (puzzle'ı atar ve saati başlatır). Her ziyarette bir kez çağrılır.
- Tahta `start_fen` ile açılır. 300 ms sonra setup_move kayarak oynanır ve son hamle vurgulanır (from / to altın). Toplam süre ≤ 1 sn.
- Tahta oyuncunun rengine göre döner. Üstte "Beyaz oynar ve kazanır" / "Siyah oynar ve kazanır" satırı var (puzzle tipine göre metin).
- **Kabul**: ekran görüntüsü `01-opening-setup-move.png` (siyah, tahta çevrilmiş, c4→c2 vurgulu).

### US2: Çözüm serisi (P1)
- **Doğru hamle**: hamle kalır, 350 ms sonra rakip cevabı oynanır, "Doğru! Devam et." yazar.
- **Yanlış hamle**:
  - hamle 450 ms sonra geri alınır;
  - haptik (error) ve kırmızı kare vurgusu, çerçeve sallanır;
  - `wrong_move_count` artar.
- **Yasa dışı hamle**: tahta zaten izin vermez; sayılmaz.
- **Son hamlede alternatif mat** kabul edilir (Lichess davranışı, chess.js `isCheckmate`). Ara hamlelerde alternatif kabul edilmez.
- **Terfi**: tahtanın kendi seçicisi açılır (otomatik vezir yok). Beklenen taş karşılaştırılır; son hamlede başka bir taşla mat da kabul edilir.
- **Kabul**: motor testleri (doğru seri, yanlış hamle, ipucu, alternatif mat, terfi); `02-midgame-hints.png`, `03-wrong-move.png`.

### US3: İpucu (P1)
- Puzzle başına toplam en fazla 2 ipucu. Bir hamlede kademeler:
  1. taşın karesi mavi;
  2. hedef kare de mavi.
- İlk hamlede 1 ipucu alındıysa sonraki hamlede yalnızca 1. kademe kalır.
- Mavi seçildi çünkü altın son hamle vurgusuyla karışıyordu.
- Her ipucu `hint_count`'u artırır. Hak bitince düğme pasifleşir ve "İpucu kalmadı" yazar. Sunucu 2'den fazlasını reddeder.

### US4: Sonuç (P1)
- Son hamleden 650 ms sonra `save_puzzle_attempt` çağrılır (süre istemcide ölçülür, sunucu kendi saatiyle sınırlar).
- Sonuç ekranında şunlar var:
  - **rozet** ve başlık: temiz çözümde "Çözdün!", hatalı veya ipuçlu çözümde "Çözdün, ama yardım aldın";
  - **sayarak artan coin dökümü**:
    - çarpanlar: Temel 10, zorluk ×, doğruluk %, süre ×, seri ×;
    - toplamlar: Puzzle, Final bonusu, Tam koleksiyon, Başarımlar, Toplam;
    - "Temel" sunucudan gelir (`coins.breakdown.base`);
  - **rating kartı**: delta renkli; rating'siz durumda not çıkar;
  - **başarımlar**;
  - "Haritada yeni bir kare seni bekliyor".
- Kayıt hatası olursa "Tekrar dene" çıkar; aynı attempt'le yeniden denenir.
- "Devam" → bölüm haritası.
  - Tablo yapışkan küçük durumdaysa büyür.
  - Yeni karenin kadife örtüsü kalkar (yukarı, −8° dönerek, solarak). Örtü kalkınca tablo tekrar küçülür.
  - `guess_unlocked` ise toast çıkar: "Yeni tahmin hakkın var!"
- **Kabul**: `04-result.png`, `05-tile-lift.png`.

### US5: Pes et (P2)
- Sol üstteki X ve Android geri tuşu onay sorar ("Pes etmek istiyor musun?").
- Onaylanırsa `save_puzzle_attempt(... 'abandoned')` çağrılır ve haritaya dönülür.
- Adıma tekrar girilince farklı bir puzzle gelir.

### US7: Uzun ara (P2)
- 10 dakika hamle gelmeyen `started` attempt `expired` olur (son hamleden, hamle yoksa `started_at`'ten sayılır).
- İstemci her hamleyi `record_puzzle_move` ile bildirir.
- Oyuncu döndüğünde aynı puzzle yeni bir attempt ve yeni `started_at` ile baştan başlar. Durum satırında "Uzun süre hamle gelmedi, puzzle baştan başladı." yazar.
- Ne zaman fark edilir:
  - uygulama ön plana döndüğünde (istemci saati);
  - sunucu hamle bildirimini veya kaydı `attempt_expired` ile reddettiğinde.
- Expired attempt rating'i ve seriyi etkilemez, deneme sayılmaz: sonraki attempt yine rated'dır.

### US6: Ses ve haptik (P2)
- `expo-haptics`: doğru (light), yanlış (error), çözüldü (success).
- `expo-audio`: hamle, doğru, yanlış, ipucu, çözüldü. Kısa sesler `assets/audio/`'da.
- Ayarlar → Sesler anahtarı (AsyncStorage `settings.sound-enabled`, varsayılan açık).

## Gereksinimler
- FR-001 Motor saf TypeScript'tir (`src/features/puzzle/engine/`): React veya RN bağımlılığı yok, sadece chess.js. Durum değişmez nesnedir. Fonksiyonlar:
  - kurulum: `createPuzzle`, `applySetup`;
  - oynanış: `playMove`, `applyReply`;
  - ipucu: `requestHint`, `currentHint`;
  - kayıt: `attemptCounters`.
- FR-002 `createPuzzle` puzzle'ı doğrular:
  - hamle sayısı tek olmalı (oyuncu son hamleyi yapar);
  - her hamle sırayla yasal olmalı.
  Bozuk veri ekranda hata olarak görünür; oyun kilitlenmez.
- FR-003 `playMove` sonuçları: `illegal | wrong | correct{reply} | solved{alternative}`.
- FR-004 Sayaçlar `save_puzzle_attempt`'e gider:
  - correct / wrong / hint;
  - süre (ms);
  - `max_streak`: ardışık hatasız hamle.
  Coin ve rating sunucuda hesaplanır, istemci sadece gösterir.
- FR-005 Tahta kendi bileşenimizdir, bkz. [007-custom-board](../007-custom-board/spec.md) (önceden `react-native-chessboard` idi). `playMove` ile oynanan hamleler `onMove`'u tetiklemez. `fen` prop'u yalnızca ilk pozisyondur.
- FR-006 Vurgu önceliği: yanlış > doğru > seçili > ipucu (taş) > ipucu (hedef). Son hamle ve mat vurguları ayrı katmandadır (007).
- FR-007 Kayıttan sonra `sectionStates` ve `journey` geçersiz kılınır. Çözülen veya pes edilen puzzle geride `started` attempt bırakmaz; yeni attempt ancak oyuncu adıma tekrar girince açılır.
  - Atama yapan RPC'ler (`start_puzzle_attempt`, `next_puzzle_for_chapter`) sorgu (`useQuery`) olarak çağrılmaz, çünkü her yeniden okuma attempt açabilir. Test: `use-puzzle-player.test.tsx`.
- FR-008 Bekleyen açılış (`pending-reveal.ts`) bellek içidir: `{sectionId, tileIndex, guessUnlocked}`.
  - Bölüm haritası odaklanınca, kare veride göründüğünde alınır ve animasyon oynar.
  - Uygulama kapanırsa animasyon kaybolur, kare yine açık görünür.
- FR-010 Rating skoru (Glicko-2): temiz çözüm 1, hatalı veya ipuçlu çözüm 0.5, başarısız 0, abandoned 0. `save_puzzle_attempt` `clean` döndürür.
- FR-011 Expire kuralı:
  - `puzzle_attempts.last_move_at`, `private.attempt_idle_limit()` (10 dk), `private.attempt_is_idle`;
  - `private.assign_puzzle` boşta kalan attempt'i `expired` yapar ve aynı puzzle'la yeni attempt açar;
  - `record_puzzle_move` ve `save_puzzle_attempt` boşta kalan attempt'i `attempt_expired` ile reddeder (yazmadan);
  - istemci `expired` gönderemez (`invalid_status`).
- FR-012 Tam koleksiyon coin'i: her tam tablo için `currency_ledger(reason='full_collection', section_id)`, oyuncu ve section başına tek (kısmi unique index). Tutar `sections.full_collection_bonus` (varsayılan 30). `full_collection` başarımı ilk seferde verilir ve artık coin vermez. Dönüşte `coins.full_collection`.
- FR-009 Tüm metinler i18n'de (tr / en). Sayılar sistem fontuyla yazılır (Cormorant'ın eski stil rakamları zor okunuyordu).

## Açık Sorular (seçilen varsayılanla)
1. **İpucu sınırı** → *Karar*: puzzle başına toplam 2 (US3).
2. **Prompt metinleri** → *Karar*: onaylandı (tactic "Beyaz oynar ve kazanır", opening "Beyaz oynar: açılışı sürdür", famous_game "Beyaz oynar: ustanın hamlesini bul").
3. **Temiz olmayan çözüm rating düşürür** → *Karar*: skor temiz 1, hatalı veya ipuçlu 0.5, başarısız ve abandoned 0 (FR-010). Sonuç başlığı buna göre (US4).
4. **Temel coin** → *Karar*: sunucu döndürür (`coins.breakdown.base`), istemci sabiti kaldırıldı.
5. **Yarıda bırakma** → *Karar*: 10 dakika hamle gelmeyen attempt `expired` olur, aynı puzzle yeni `started_at` ile başlar, rating ve seri etkilenmez (US7, FR-011).
   - Varsayılan: ipucu almak hamle sayılmaz, saati yalnızca hamleler (doğru veya yanlış) tazeler.
   - Varsayılan: uygulama açıkken 10 dakika düşünüp sonra oynanan hamle de reddedilir ve puzzle baştan başlar.
6. **Pes edince** → *Karar*: farklı puzzle gelmesi kalsın.
7. **Sesler** → *Karar*: şimdilik ChessVolt seti kalsın.
8. **Terfi seçicisi** artık kendi penceremiz (007). Tasarım referansı gelince gözden geçirilecek.
9. **Tam koleksiyon tutarı**: section başına `full_collection_bonus` sütunu (varsayılan 30) eklendi, `final_bonus` gibi. Sabit bir tutar mı tercih edilir?
10. **Kayıt öncesi uzun ara + pes et**: 10 dakikadan uzun aradan sonra pes edilirse kayıt `attempt_expired` ile reddedilir ve ekran yine haritaya döner. Attempt sonra `expired` olur, bu yüzden adıma girilince farklı değil *aynı* puzzle gelir. Bu durumda da farklı puzzle mı istenir?
