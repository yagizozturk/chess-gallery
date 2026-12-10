# Feature Specification: Kendi tahtamız

**Feature Branch**: `007-custom-board` | **Created**: 2026-12-10 | **Status**: Implemented

## Özet
`react-native-chessboard` kaldırıldı, yerine kendi tahtamız geldi. Sebep: taş hızla tahta dışına sürüklenince uygulama çöküyordu. Yeni tahta View ızgarası ve SVG taşlardan oluşur, kuralları chess.js bilir. Worklet'ler yalnızca taşın yerini hareket ettirir. Puzzle oynatıcının gördüğü API (`GalleryBoard` prop'ları, `reset`, `playMove`, `onMove`) aynı kaldı.

## User Stories

### US1: Taşı oyna (P1)
- **Dokun-dokun**: kendi taşına dokununca taş seçilir ve yasal hedefler görünür. Hedefe dokununca taş kayarak gider. Seçili taşa tekrar dokunmak veya yasal olmayan bir kareye dokunmak seçimi bırakır.
- **Sürükle-bırak**: taş parmağın altında büyür ve yasal hedefler görünür. Hedefe bırakılınca orada kalır.
- Tahta dışına veya gidemeyeceği kareye bırakılan taş kayarak yerine döner. Hamle sayılmaz, taş seçili kalır.
- Sistem dokunuşu keserse (ör. arama) taş yerine döner.

### US2: Rakibin hamlesi (P1)
- Setup hamlesi ve rakibin cevapları kayarak oynanır (220 ms). Son hamlenin iki karesi altın rengidir.
- Yanlış hamle geri alınırken taş geri kayar, alınan taş geri gelir.

### US3: Terfi (P1)
- Piyon son sıraya gelince kendi penceremiz açılır: vezir, kale, fil, at. Otomatik vezir yok.
- Pencere seçim yapmadan kapatılırsa piyon geri döner ve hamle sayılmaz.

## Gereksinimler
- FR-001 Kurallar yalnızca chess.js'ten gelir (`board-rules.ts`, saf fonksiyonlar, JS thread'i).
- FR-002 Worklet'lerde yalnızca konum animasyonu bulunur. Hamle kararı JS'te verilir. Tahtada `scheduleOnRN` tek yerdedir (`use-board-gestures.ts`, `release`) ve her dokunuşta bir kez, parmak kalkınca çağrılır.
- FR-003 Koordinattan hesaplanan satır ve sütun her zaman 0..7'dir (sonsuz ve NaN dahil). Parmağın tahtada olup olmadığına ayrıca bakılır (`dropSquare`).
- FR-004 Tahta oyuncunun rengine göre çevrilir.
- FR-005 Vurgular, alttan üste:
  1. son hamle (altın);
  2. mat olan şah (kırmızı);
  3. kare başına tek işaret. Öncelik: yanlış (kırmızı) > doğru (yeşil) > seçili > ipucu taşı (mavi) > ipucu hedefi (açık mavi);
  4. yasal hedefler: boş karede nokta, alınacak taşın çevresinde halka.
- FR-006 Tüm renkler `theme.ts` → `boardColors`'tan gelir.

## Doğrulama
- Jest: kare hesabı, clamp, çevirme, tahta dışı, terfi, taş takibi (rok, en passant, geri alma).
- Simülatör (iPhone 17, iOS 26.2, Expo Go), XCUITest ile üretilen dokunuşlarla:
  - oyuncunun taşı 41 kez tahta dışına sürüklendi (çoğu 2500–9000 pt/sn; dört yön ve köşeler, iki yönelim): her seferinde yerine döndü, çökme ve sayılan hamle yok;
  - boş kareden veya rakip taşından başlayan 5 hızlı sürükleme hiçbir şeyi değiştirmedi;
  - iki puzzle baştan sona çözüldü (dokunarak ve sürükleyerek, biri terfili).
- Görüntüler: `screenshots/`.

## Açık Sorular
1. **Taş seti**: Cburnett çizimleri tema renkleriyle kullanıldı (BSD lisansı). ChessVolt'taki Merida (GPL) ve Cardinal (ticari kullanıma kapalı) lisansları yüzünden alınmadı. Sanat yönüne özel bir set istenir mi?
2. **Lisans ekranı**: BSD, telif notunun uygulamada gösterilmesini ister. Uygulamada henüz lisans ekranı yok; yayından önce gerekli.
3. **Kare adları (a–h, 1–8)**: eski tahtada da kapalıydı, eklenmedi. İstenir mi?
