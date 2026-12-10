# Implementation Plan: Kendi tahtamız

**Branch**: `007-custom-board` | **Date**: 2026-12-10 | **Spec**: [spec.md](./spec.md)

## Technical Context
- Kaldırılan: `react-native-chessboard`, `@shopify/react-native-skia` (yalnızca o paket için vardı).
- Kullanılan (hepsi projede vardı): `chess.js`, `react-native-svg`, `react-native-gesture-handler` 3 (`usePanGesture`, `useTapGesture`, `useCompetingGestures`), `react-native-reanimated` 4, `react-native-worklets`.
- `GestureHandlerRootView` artık `app/_layout.tsx`'te. Önceden paketin içindeydi.

## Project Structure
```
src/features/puzzle/board/
  geometry.ts            nokta ↔ kare, clamp, çevirme, tahta dışı (saf)
  board-rules.ts         yasal hedefler, hamle kararı, terfi, taş takibi (saf, chess.js)
  use-board-gestures.ts  Pan + Tap, sürüklenen taşın konumu, tek scheduleOnRN
  piece-view.tsx         tek taş: karesinde, kayarken, parmağın altında
  piece-art.tsx          SVG taşlar (Cburnett, BSD)
  board-squares.tsx      ızgara, kare renkleri, yasal hedefler
  promotion-picker.tsx   terfi penceresi
  gallery-board.tsx      hepsini birleştirir; dış API aynı
  __tests__/             geometry, board-rules
```

## Kararlar
- **Hook API**: Gesture Handler 3'te `Gesture.Pan()` / `Gesture.Tap()` eski (legacy) API'dir. İstenen yeni hook API'si olduğu için `usePanGesture` / `useTapGesture` kullanıldı.
- **Tüm tahtaya tek dedektör**: taş başına jest olsaydı, alınan taşın jesti hareket ortasında sökülebilirdi.
- **Her dokunuş ya tap ya pan**: ikisinin eşiği aynı (5 pt) ve tap'in süre sınırı pratikte yok, arada kaybolan dokunuş kalmaz.
- **Başlangıç karesi `onBegin`'den**: hızlı fırlatmada pan, parmağın indiği yerden kareler ötede etkinleşir.
- **Parmak inince seçim** `onTouchStart` ile JS'te yapılır. Böylece sürüklerken hedefler görünür ve worklet'ten ikinci bir çağrı gerekmez.
- **`onRelease` sabittir**: en son işleyiciyi ref üzerinden çağırır; jestler sürükleme ortasında yeniden kaydedilmez.
- **Taş kimliği**: `trackPieces` her pozisyonda taşlara aynı kimliği verir. Rokta kale, terfide piyon, geri almada taş aynı View ile kayar.
- **`playMove` süreyi zamanlayıcıyla bekler**, animasyon callback'iyle değil (worklet'ten oyuna dönüş yok). Tahta sökülürse söz askıda kalır, eski attempt devam etmez.

## Constitution Check
- II, III: şema ve sunucu değişmedi ✅
- IV: Jest 63 ✅
- V: belirsizlikler spec'te ✅
