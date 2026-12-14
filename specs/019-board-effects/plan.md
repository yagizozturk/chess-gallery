# Implementation Plan: Tahta efektleri

**Branch**: `019-board-effects` | **Date**: 2026-12-14 | **Spec**: [spec.md](./spec.md)

## Summary
Puzzle tahtasına oyun hissi veren efektler: hamle izi, yeme patlaması, şah ışını, combo, dinamik kamera (Aşama 1); açmaz, tehdit, tema etiketi, ?? / ! işaretleri, parlak hamle sahnesi, rakibin pes etmesi (Aşama 2). Puzzle oynatıcı her anı tek bir olay akışına yazar; efekt bileşenleri ve titreşimler bu akışı dinler. Animasyonların hepsi UI thread'de (reanimated worklet), JS thread'i olay başına bir kez çalışır. Tahtanın kendisi efektleri bilmez: sadece taşların altında ve üstünde iki boş katman açar.

## Technical Context
- **Dil**: TypeScript strict, Expo SDK 58, React Native 0.88 (New Architecture), Expo Router.
- **Kullanılan (hepsi projede var)**: `react-native-reanimated` 4.7, `react-native-worklets`, `react-native-gesture-handler` 3, `react-native-svg` (degrade parıltılar, L ok), `lucide-react-native` (kilit, bayrak), `expo-haptics`, `chess.js` 1.4, `@react-native-async-storage/async-storage`.
- **Eklenmeyen**: Skia, Lottie efektleri, yeni paket yok.
- **Depolama**: sadece cihaz (AsyncStorage `settings.board-effects`). Şema, RPC, sunucu değişmez.
- **Test**: Jest (jest-expo). Saf mantık: combo, olay akışı, hamle analizi, açmaz/tehdit/çatal/şişleme, titreşim seçimi, oynatıcının olayları ve kutlama beklemesi.
- **Hedef**: iOS ve Android, 60 fps, ekranda en fazla 30 parçacık.

## Constitution Check
- I. Expo + TypeScript strict: `any` yok ✅
- II. Migration-first: şema değişmez, `supabase db reset` etkilenmez ✅
- III. RLS / RPC: yeni yazma yok ✅
- IV. Rating sunucuda, currency ayrı: efektler `attemptCounters`'a dokunmaz; combo ayrı ve sadece ekranda, motorun `streak`'i değişmez ✅
- V. Belirsizlik uydurulmaz: spec'te "Açık sorular" ✅
- Referans projelere dokunulmaz ✅

## Project Structure
```text
src/features/puzzle/board/effects/
  events.ts            olay tipleri, createBoardEvents (tek akış, anlık yayın)
  timing.ts            süreler, parçacık bütçesi, efekt animasyon ayarları
  analysis.ts          describeMove: taş, yeme (geçerken alma dahil), şah çekenler, mat, SAN, hamle no. (saf)
  tactics.ts           açmaz, tehdit, çatal, şişleme (saf, chess.js)            [Aşama 2]
  combo.ts             combo sayacı (saf)
  puzzle-effects.ts    puzzle anlarını olaylara çevirir: combo, kritik, tema, çözüm, pes
  haptics.ts           anın titreşimini seçer (saf) + useEffectHaptics
  layout.ts            kare merkezi, çizgi (segment) stili; worklet
  board-stage.tsx      kamera + yeme sarsıntısı, üst HUD, hız çizgileri, kutlamayı atlama
  board-layers.tsx     BoardUnderEffects (taş altı) ve BoardOverEffects (taş üstü)
  parts/               tek tek efektler (iz, sütun, parıltı, patlama, ışın, rozet, yazı, açmaz, ok, işaret, bayrak)
  __tests__/
src/features/settings/board-effects-setting.ts   ayar; kayıt yoksa "Hareketi azalt"ın tersi
```
Değişen dosyalar: `gallery-board.tsx` (`underlay`/`overlay`, `BoardMove.slideMs`), `use-puzzle-player.ts` (olaylar, kutlama), `use-board-feedback.ts` (titreşim seçeneği), `switch-setting.ts` (varsayılan kaynağı), `app/puzzle/[chapterId].tsx`, `app/settings.tsx`, `theme.ts`, `i18n/en.ts`, `i18n/tr.ts`.

## Kararlar
- **Tek akış, anlık yayın**: bir anın bütün olayları (ör. hamle + yeme + şah + doğru) tek dizi halinde yayınlanır. Böylece titreşim aynı an için tek seçilir, kamera anın en güçlü olayına göre davranır.
- **Olayları oynatıcı üretir**: doğru/yanlış kararını sadece oynatıcı bilir. Yanlış hamlede yeme ve şah olayı hiç üretilmez. Tahta efekt bilmez.
- **Gecikme olayın içinde**: her olay `at` (ms) taşır: taşın kareye varma süresi. Sürüklemede 0, dokunmada ve rakip hamlesinde 220 (SLIDE_MS). Efektler `withDelay` ile UI thread'de başlar, titreşim aynı gecikmeyle JS'te.
- **Sabit havuzlar**: parçacıklar önceden takılı View'lardır, sadece shared value değişir; React render'ı yok. Bütçe: iz 4 + yeme 12 + yıldız 6 + hız çizgisi 8 = 30.
- **Yazılar**: metni değişen efektler (xN, MATERYAL, etiket, notasyon, balon) olay başına bir kez render edilir, `key` ile yeniden takılır; animasyon takılırken başlar, eski yazı bir kare bile görünmez.
- **Kamera**: tahtayı saran sahneye `perspective + translate + rotateX/Y + scale`. Dokunuşu alan View dönüşümün içinde olduğu için iOS ve Android dokunuşu görünen kareye çevirir. Odak değişimi de animasyonlu, sıçrama yok.
- **ReduceMotion.Never**: reanimated, sistemde "Hareketi azalt" açıkken animasyonları sona atlatır. Oyuncu efektleri bilerek açtıysa oynasınlar diye efekt animasyonları `ReduceMotion.Never` kullanır. Kapalıyken efekt katmanı hiç takılmaz.
- **Kutlama**: çözüm anında kayıt bugünkü gibi 650 ms sonra başlar; sonuç ekranı kutlama bitene kadar bekler (`celebrating` durumu). Geri butonu, Android geri ve tahtaya dokunmak kutlamayı atlar. Süre aşımıyla yeniden başlama kutlamayı kapatır.
- **Titreşim tek sahip**: efektler açıkken doğru/yanlış/çözüm titreşimleri efekt akışından gelir (`useBoardFeedback({ moveHaptics: false })`); kapalıyken bugünkü gibi. İpucu titreşimi değişmez.
- **Analiz maliyeti**: chess.js analizi sadece efektler açıkken ve hamle başına bir kez yapılır.

## Complexity Tracking
Yok.
