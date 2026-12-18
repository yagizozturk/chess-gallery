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

### US4: Kare adları (P2)
- a–h alt sıranın, 1–8 sol sütunun karelerinin köşesinde görünür. Küçük ve soluktur, taşların altında kalır, tahta çevrilince onlar da çevrilir.
- Ayarlar → Tahta → Kare adları (AsyncStorage `settings.coordinates-shown`, varsayılan açık).

### US5: Lisanslar (P2)
- Ayarlar → Lisanslar: önce görseller ve yazı tipleri (Cburnett telif notu ve BSD metni, Cormorant Garamond, Material Symbols), sonra açık kaynak yazılımlar.
- Satıra dokununca bağlantı ve lisansın tam metni açılır.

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
- FR-007 Lisans verisi `npm run licenses` ile üretilir (`src/features/licenses/notices.json`). Liste, üretim paketlerinin source map'lerinden ve Expo native modüllerinden çıkar; dolaylı bağımlılıklar dahildir. Eksik bir bağımlılık olursa Jest testi düşer.
- FR-008 `AppText`, varyantından büyük bir `fontSize` verilince satır yüksekliğini de büyütür. Yoksa iOS rakamların üstünü kesiyordu (sonuç ekranı).

## Doğrulama
- Jest: kare hesabı, clamp, çevirme, tahta dışı, terfi, taş takibi (rok, en passant, geri alma).
- Simülatör (iPhone 17, iOS 26.2, Expo Go), XCUITest ile üretilen dokunuşlarla:
  - oyuncunun taşı 41 kez tahta dışına sürüklendi (çoğu 2500–9000 pt/sn; dört yön ve köşeler, iki yönelim): her seferinde yerine döndü, çökme ve sayılan hamle yok;
  - boş kareden veya rakip taşından başlayan 5 hızlı sürükleme hiçbir şeyi değiştirmedi;
  - iki puzzle baştan sona çözüldü (dokunarak ve sürükleyerek, biri terfili).
- Görüntüler: `screenshots/`.

## Kararlar
1. **Taş seti** → Cburnett kalıyor (BSD lisansı, tema renkleriyle). ChessVolt'taki Merida (GPL) ve Cardinal (ticari kullanıma kapalı) lisansları yüzünden alınmadı.
   - Güncelleme (2026-12-15): Cburnett yerine oyunun kendi fildişi/kömür seti geldi. Kaynaklar assets/pieces/{ivory,charcoal}_chess (1024 px kare tuval, ortak alt çizgi), `npm run pieces:build` 256 px'e küçültüp assets/pieces/board/ içine yazar. Cburnett lisans notu kaldırıldı.
   - Güncelleme (2026-12-15): fildişi/kömür set beğenilmedi, tahta şimdilik assets/pieces/cases setini kullanıyor (150 px kare, {w|b}{k|q|r|b|n|p}.png, doğrudan bağlı). Lisansı belirsiz, yayından önce netleştirilmeli.
   - Güncelleme (2026-12-15): tahta assets/pieces/cases-2d setine geçti (cases'in renkli, gölgeli hali; aynı 150 px kare ve alt çizgi). Eski setler (fildişi/kömür, cases) ve `pieces:build` silindi.
   - Güncelleme (2026-12-18): cases-2d'nin adı raphael oldu; oyuncu Ayarlar'dan Da Vinci (varsayılan), Michelangelo ve Rafael setlerinden birini seçer (specs/028-piece-sets).
2. **Lisanslar** → Ayarlar → Lisanslar sayfası (US5).
3. **Kare adları** → kenarda, küçük ve soluk; Ayarlar'dan kapatılabilir, varsayılan açık (US4).

## Açık Sorular
1. **Android native kütüphaneleri** (Glide, OkHttp, Media3…) lisans listesinde yok. İlk Android sürümünden önce eklenmeli.
2. **Tahta sesleri** ChessVolt'tan geldi; kaynakları ve lisansları belli değil. Yayından önce netleşmeli.
