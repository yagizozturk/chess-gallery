# Feature Specification: Puzzle oynatıcı

**Feature Branch**: `005-puzzle-player` | **Created**: 2026-12-09 | **Status**: Implemented

## Özet
Bölüm haritasındaki aktif adıma dokununca gerçek puzzle ekranı açılır. Tahta, rakibin ilk hamlesini (setup_move) animasyonla oynar ve oyuncu çözümü hamle hamle bulur. Doğru hamleye rakip otomatik cevap verir. Yanlış hamle geri alınır. En fazla iki kademeli ipucu var. Bitince `save_puzzle_attempt` çağrılır ve sonuç ekranı coin dökümünü, rating değişimini ve başarımları gösterir. "Devam" bölüm haritasına döner ve açılan karenin örtüsü kalkar. Bu dilimde 004'ün yer tutucu ekranı ve `__DEV__` "çözüldü / başarısız" düğmeleri kaldırıldı.

Aynı dilimde 004 kararları da uygulandı (ayrıntılar 004 spec'inde):
- dile göre tablo başlığı (`painting_titles`);
- "tam koleksiyon" rozeti (`full_collection`, 30 coin);
- bölüm haritasında yapışkan küçük tablo;
- sürümlü kare yolları (`{section_id}/v{n}/{tile}.webp`).

## User Stories

### US1: Puzzle'ı başlat ve setup hamlesini gör (P1)
- Aktif adım `next_puzzle_for_chapter` → `start_puzzle_attempt` çağırır.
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
- Her hamle için en fazla 2 ipucu:
  1. taşın karesi mavi;
  2. hedef kare de mavi.
- Mavi seçildi çünkü altın son hamle vurgusuyla karışıyordu.
- Her ipucu `hint_count`'u artırır. Hak bitince düğme pasifleşir ve "İpucu kalmadı" yazar.

### US4: Sonuç (P1)
- Son hamleden 650 ms sonra `save_puzzle_attempt` çağrılır (süre istemcide ölçülür, sunucu kendi saatiyle sınırlar).
- Sonuç ekranında şunlar var:
  - **rozet**;
  - **sayarak artan coin dökümü**:
    - çarpanlar: Temel 10, zorluk ×, doğruluk %, süre ×, seri ×;
    - toplamlar: Puzzle, Final bonusu, Başarımlar, Toplam;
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
- FR-005 Tahta `react-native-chessboard` + Skia + Gesture Handler üzerine kurulu (chessvolt-mobile `volt-board.tsx`'ten uyarlandı).
  - Programatik hamleler `onMove`'u tetiklediği için `autoMoveRef` ile süzülür.
  - `fen` prop'u sabit tutulur (`start_fen`); değişirse tahta sıfırlanıp vurgu kaybolur.
- FR-006 Vurgu önceliği: yanlış > doğru > seçili > ipucu (taş) > ipucu (hedef). Son hamle ve şah vurguları kütüphanenin kendi katmanlarındadır.
- FR-007 Kayıttan sonra `next-puzzle` sorguları silinir, `sectionStates` ve `journey` geçersiz kılınır. Böylece aynı adıma tekrar girilirse yeni atama gelir.
- FR-008 Bekleyen açılış (`pending-reveal.ts`) bellek içidir: `{sectionId, tileIndex, guessUnlocked}`.
  - Bölüm haritası odaklanınca, kare veride göründüğünde alınır ve animasyon oynar.
  - Uygulama kapanırsa animasyon kaybolur, kare yine açık görünür.
- FR-009 Tüm metinler i18n'de (tr / en). Sayılar sistem fontuyla yazılır (Cormorant'ın eski stil rakamları zor okunuyordu).

## Açık Sorular (seçilen varsayılanla)
1. **İpucu sınırı**: ChessVolt'taki gibi hamle başına 2, puzzle başına değil. Puzzle başına toplam 2 mi olmalı?
2. **Prompt metinleri**: tactic için "Beyaz oynar ve kazanır". opening ve famous_game için "Beyaz oynar: açılışı sürdür" / "Beyaz oynar: ustanın hamlesini bul" yazdım. Metinler senin onayını bekliyor.
3. **Temiz olmayan çözüm rating düşürür**: sunucu kuralı gereği hata veya ipucuyla çözülen puzzle rating açısından kayıp sayılıyor (örnekte "Çözdün!" ve −56). Bu kasıtlı mı? Kullanıcıya kafa karıştırıcı gelebilir.
4. **Temel coin**: döküm satırındaki "Temel 10" istemcide sabit (`private.puzzle_coins` ile aynı). Sunucu dönüşüne `coins.base` eklenirse sabit kalkar.
5. **Yarıda bırakma**: uygulama arka plana atılır veya kapatılırsa attempt `started` kalır. Geri dönüldüğünde aynı attempt ve aynı puzzle gelir, ancak `started_at` korunduğu için sunucu süresi aradaki zamanı da sayar ve süre çarpanı düşer. Arka planda geçen süre düşülsün mü, yoksa uzun aradan sonra attempt otomatik `abandoned` mı olsun?
6. **Pes edince**: bir sonraki girişte yeni puzzle atanır (`next_puzzle_for_chapter` çözülmemiş farklı bir puzzle seçer). Aynı puzzle'a dönmesi mi istenir?
7. **Sesler**: chessvolt-mobile'dan kopyalandı. Rakip hamlesi için ayrı ses yok, düşük sesle "doğru" sesi kullanılıyor. Galeri temasına özel ses seti gerekirse dosyalar `assets/audio/`'da değiştirilir.
8. **Terfi seçicisi** renkleri tema altınına ayarlandı. Tasarım referansı gelince gözden geçirilecek.
