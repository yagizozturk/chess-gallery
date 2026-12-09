# Implementation Plan: Yolculuk haritası

**Branch**: `004-journey-map` | **Date**: 2026-12-09 | **Spec**: [spec.md](./spec.md)

## Technical Context
- Expo SDK 58, Expo Router 58, TypeScript 6 strict.
- `react-native-reanimated` 4.7 + `react-native-worklets` 0.13, `react-native-svg` 15.16, `expo-image`.
- i18n: `i18next` + `react-i18next` + `expo-localization`.
- DB: yeni migration `20261209160000_journey.sql`; pgTAP `003_journey.test.sql`.

## Constitution Check
- II. Şema değişikliği yalnızca migration ile ✅
- III. Yeni okuma RPC'si SECURITY DEFINER; kilitli section'ın gizli alanları sunucuda süzülür, istemciye hiç gelmez ✅
- IV. pgTAP: toplam 248 test ✅
- V. Belirsizlikler spec'te ✅

## Project Structure
```
supabase/migrations/20261209160000_journey.sql   get_journey(), get_section_state + chapters
supabase/tests/database/003_journey.test.sql     anon reddi, kilitli section sızıntısı, chapters, tahmin sonrası
app/
  (tabs)/index.tsx            ana harita (duraklar, yol, otomatik kaydırma)
  section/[sectionId].tsx     bölüm haritası, tahmin düğmesi, sıradaki tablo
  puzzle/[chapterId].tsx      yer tutucu; __DEV__'de "çözüldü / başarısız" düğmeleri
src/
  api/journey.ts              useJourney
  api/signed-urls.ts          msUntilUrlRefresh (expire - 5 dk)
  components/toast.tsx        ToastProvider / useToast
  features/map/
    art/                      DEĞİŞTİRİLEBİLİR GÖRSELLER: parchment-background, cloth-cover,
                              painting-frame (locked/active/completed), icons (at, kilit, rozet, tik, yıldız)
    layout.ts                 tablo kutusu ölçüsü (oran 0.65–1.4), çerçeve kalınlığı
    tile-mosaic.tsx           ızgara: açık kare görsel, kapalı kare örtü, revealed → tam görsel
    winding-path.tsx          noktalardan yumuşak eğri; gölge, noktalı mürekkep, katedilen kısım altın
    pulse-halo.tsx            aktif parıltı
    journey-stop.tsx          ana harita durağı
    step-node.tsx             bölüm adımı (normal / aktif / final)
    guess-modal.tsx           tahmin modalı ve sonuç animasyonu
  i18n/                       en, tr, index (cihaz dili, varsayılan en)
scripts/generate-tab-icons.ts tema renkleriyle tab ikon PNG'leri
```

## Kararlar
- **Tek çağrı**: ana harita sadece `get_journey()` kullanır. Tüm kare yolları toplanıp tek `sign_storage_paths` çağrısıyla imzalanır.
- **Gizlilik sunucuda**: kilitli section'da `tiles` boş, `painting` sadece boyut. Ad / sanatçı / tam görsel sadece `revealed` iken gelir (doğru tahmin veya tüm kareler açık).
- **Önbellek**: `expo-image` `cacheKey = "{section}/{tile}"`. Token değişse de disk önbelleği kullanılır. `useJourney` ve `useSectionState` `refetchInterval`'ı `urls_expire_at`'e göre hesaplar. Görsel `onError` → sorgu geçersiz kılınır.
- **Tazelik**: `useSectionState` `staleTime: 0`; bölüm haritası her açılışta güncel durumu çeker. Tahmin ve puzzle kaydı `journey` ile `sectionState` sorgularını geçersiz kılar.
- **Yerleşim**:
  - ana harita: duraklar 0.4W / 0.6W zikzak, yol çerçeve merkezlerinden geçer;
  - bölüm haritası: adımlar `sin((i+1)·0.95)` ile salınır, final ortada;
  - kaydırma sadece aktif adımı göstermeye yetecek kadar yapılır.
- **Örtü kalkışı**: mozaik `revealed && !guessOpen` ile beslenir, yani örtüler modal kapandıktan sonra `FadeOut.delay(i·45)` ile sırayla kalkar.
- **Tab ikonları**: iOS 26 cam tab bar `iconColor`'ı yok sayıyor. Bu yüzden ikonlar tema renkleriyle önceden boyanmış PNG (`renderingMode="original"`). Tema değişirse `npm run icons:tabs` çalıştırılır. Android'de Material Symbols kullanılır.

## Çalıştırma
```
npm run db:reset        # reset + seed görselleri dilimle
npm run ios
```
