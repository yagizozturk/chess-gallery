# Implementation Plan: Puzzle oynatıcı

**Branch**: `005-puzzle-player` | **Date**: 2026-12-09 | **Spec**: [spec.md](./spec.md)

## Technical Context
- Expo SDK 58, Expo Router 58, TypeScript 6 strict, React Compiler.
- Yeni bağımlılıklar:
  - tahta: `react-native-chessboard` ^0.2.0, `chess.js` 1.4, `@shopify/react-native-skia` 2.14, `react-native-gesture-handler` 3.3;
  - geri bildirim: `expo-haptics`, `expo-audio`;
  - test: `jest` 30 + `jest-expo` 58.
- DB: yeni migration `20261209170000_titles_collection_tile_versions.sql` (004 kararları + `save_puzzle_attempt` sarmalayıcısı, `full_collection`); pgTAP `004_titles_collection_versions.test.sql`.
- Kararlar: `20261209180000_puzzle_decisions_enums.sql` (enum değerleri ayrı dosyada, çünkü yeni değer aynı transaction'da kullanılamaz) ve `20261209180100_puzzle_decisions.sql`; pgTAP `005_puzzle_decisions.test.sql`.
- Referanslar (sadece okundu):
  - chessvolt-mobile `volt-board.tsx`: tahta;
  - chessvolt.com `use-move-sequence-controller.ts`: seri mantığı, alternatif mat;
  - chessvolt-mobile `assets/audio`: sesler.

## Constitution Check
- II. Şema değişikliği yalnızca migration ile ✅
- III. Attempt'i sadece `save_puzzle_attempt` (SECURITY DEFINER) yazar. Coin, rating ve başarım sunucuda hesaplanır; istemci sayaçları gönderir ✅
- IV. Testler:
  - pgTAP toplam 340;
  - Jest motor testleri 20 (doğru seri, yanlış hamle, ipucu ve puzzle başına sınır, alternatif mat, terfi, doğrulama) ✅
- V. Belirsizlikler spec'te ✅

## Project Structure
```
src/features/puzzle/
  engine/
    uci.ts                    UCI ayrıştırma ve doğrulama
    puzzle-engine.ts          saf durum makinesi (chess.js), React yok
    __tests__/puzzle-engine.test.ts
  board/
    gallery-board.tsx         react-native-chessboard sarmalayıcısı: reset(fen, lastMove), playMove(uci), işaretler
    use-board-feedback.ts     expo-audio + expo-haptics, ses ayarına bağlı
    use-board-size.ts         ekran genişliğine göre kare boyutu
  use-puzzle-player.ts        atama → başlat → setup → hamleler → kayıt; ekran durumu
  puzzle-result.tsx           rozet, sayarak artan coin dökümü, rating, başarımlar
  pending-reveal.ts           puzzle → bölüm haritası örtü kalkışı bilgisi
src/features/settings/sound-setting.ts   ses aç / kapa (AsyncStorage + useSyncExternalStore)
src/features/map/tile-mosaic.tsx         liftTileIndex: tek karenin örtüsünü kaldırma animasyonu
app/puzzle/[chapterId].tsx               puzzle ekranı (yer tutucu ve __DEV__ düğmeleri kaldırıldı)
app/section/[sectionId].tsx              yapışkan tablo + dönüşte açılış animasyonu
app/settings.tsx                         Sesler anahtarı
assets/audio/                            move-correct, move-wrong, hint, solved
```

## Kararlar
- **Motor ve görünüm ayrı**:
  - motor sadece FEN ve UCI bilir, tahtaya dokunmaz;
  - `use-puzzle-player` motor sonucunu tahta komutlarına çevirir: `playMove`, `undo` (reset ile), vurgular;
  - böylece mantık Jest ile cihazsız test edilir.
- **Zamanlama**:
  - setup 300 ms;
  - rakip cevabı 350 ms;
  - yanlış hamlenin geri alınması 450 ms;
  - sonuca geçiş 650 ms.
  Setup bekleme + kaydırma animasyonu toplamda ≤ 1 sn.
- **Geri alma**: yanlış hamle `reset(fenBefore, {lastMove, slideBack})` ile yapılır. Taş geri kayar ve önceki son hamle vurgusu geri gelir. Tahta hamleyi yargılamaz, kararı ekran verir.
- **Alternatif mat**: sadece son oyuncu hamlesinde. Hamle chess.js'te oynanır, `isCheckmate()` true ise `solved{alternative:true}` döner. Terfide taş harfi küçük harfe çevrilerek karşılaştırılır.
- **İpucu**: hamle başına 2 kademe, puzzle başına toplam 2. `hintLevel` her doğru hamlede sıfırlanır, `hintCount` toplam sayıdır ve sınırı belirler.
- **Expire**: sunucu kuralı tek yerde (`private.attempt_is_idle`). Expire işlemi tembeldir: zamanlanmış iş yok, bir sonraki atamada yapılır. `record_puzzle_move` ve kayıt reddederken yazmaz (exception transaction'ı geri alır). İstemci 10 dk + 5 sn eşiğiyle ön plana dönüşte baştan başlatır; geç gelen "expired" cevabı attempt id'si eşleşmezse yok sayılır.
- **Tahta `fen` prop'u** `start_fen`'e sabitlenir; motorun FEN'i geçirilirse her hamlede tahta sıfırlanır ve son hamle vurgusu kaybolur. Tahta `key={attempt_id}` ile yeni attempt'te yeniden kurulur.
- **Kayıt sonrası önbellek**: `next-puzzle` sorguları silinir (aynı attempt tekrar kullanılmasın). `sectionStates` ve `journeyAll` geçersiz kılınır.
- **Örtü kalkışı**: `pending-reveal` bellek içi tek değişkendir. Bölüm haritası açılış animasyonunu şu üç koşul sağlanınca başlatır:
  - ekran odakta;
  - kare veride var;
  - bekleyen bir açılış var.
  Tablo küçükse animasyon süresince büyütülür.
- **Ses**: oyuncular bir kez oluşturulur, her çalışta `seekTo(0)`. Fast Refresh'te bırakılmış oyuncuya erişim hatası `try/catch` ile yutulur.

## Çalıştırma
```
npm test                 # motor testleri
npm run db:reset
npm run ios
```
