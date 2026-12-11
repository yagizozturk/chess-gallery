# Feature Specification: Harita düğmeleri ve S yolu

**Feature Branch**: `009-map-buttons` | **Created**: 2026-12-11 | **Status**: Implemented

> Düğmelerin ikonları [010](../010-step-types/spec.md) ile değişti: tik, yıldız ve kilit yerine adımın türü.

## Özet
008 haritasının adımları kalın, oval, basınca çöken SVG düğmelere döndü. Adımlar düzgün bir S çizer, S'nin boş kalan yanlarına animasyon veya görsel konabilir. Liste, bant ve tam ekran tablo 008'deki gibi.

## Gereksinimler
- FR-001 Düğme: `path-button.tsx`. Ölçüler kullanıcının verdiği `PathButton`'dan: yüz 0.84, kalınlık 0.12, basınca 0.10 iner, 45° tek parlama şeridi. İkonlar lucide, tek tek içe aktarılır (`lucide-react-native/icons/...`; kök paket tüm ikonları bundle'a sokar).
- FR-002 Durumlar:
  - **çözülmüş**: altın, tik;
  - **sıradaki**: section renginde, dolgulu yıldız, nabız gibi atan hale;
  - **açık**: sıradaki gibi, halesiz;
  - **kilitli**: gri, kilit, parlamasız. Dokununca neden kilitli olduğu yine söylenir;
  - **Büyük Açılış**: daha büyük, resim ikonu, altında adı.
- FR-003 Renkler: oynanabilir adım `sectionPalettes`'teki `accent` / `accentDark`, altın ve gri `stepColors` (`src/theme.ts`).
- FR-004 Yol: sinüs. Her section ortada başlar, önce sola kıvrılır, ortada (Büyük Açılış) biter. Bir kıvrım yaklaşık 4 adım; kıvrım sayısı adım sayısına göre yuvarlanır (3×3 → 2, 4×4 → 4).
- FR-005 Adımları bağlayan çizgi yok; S'yi düğmelerin kendisi çizer.
- FR-006 Her kıvrımın boş yanında kare bir yer var (320 pt ekranda 125, 402 pt'de 160 pt). İçine Lottie JSON, görsel (SVG, PNG, GIF, WebP) ya da kodla çizilmiş bileşen gelir. Dokunmayı engellemez. Yerler düğmelerle çakışmaz (Jest, 4–36 adım, 320–820 pt).
- FR-007 Lottie, harita önde değilken durur; "Hareketi Azalt" açıkken hiç oynamaz.

## Yana süs eklemek
Dosyayı `assets/map/` içine koy, `src/features/map/decorations.ts` içinde section id'siyle yaz:
```ts
"<section id>": [
  { type: "lottie", source: require("@/../assets/map/cat.json") }, // 1. kıvrım, sağ
  { type: "image", source: require("@/../assets/map/vase.svg") },  // 2. kıvrım, sol
],
```
`null` o kıvrımı boş bırakır. Süs, tablo tahmin edilmeden de görünür: tabloyu ele vermemeli. SVG dosyasının içindeki CSS / SMIL animasyonu oynamaz; hareket için Lottie ya da bileşen kullan.

## Kararlar
- **Süs hangi satırda çizilir**: süs bir satırdan uzun, her satır bir öncekinin üstüne boyanır. Bu yüzden süsü değdiği en alttaki satır çizer, yukarı taşar.
- **`hue` yerine palet**: verilen formül (doygunluk 78, açıklık 62) zeytin, mor ve turkuazda neona kaçıyor, hardalda "çözülmüş" altınıyla aynı renge düşüyordu.

## Doğrulama
- Jest, typecheck. iOS simülatörü (iPhone 17 Pro, Expo Go): durumlar, yol, örnek Lottie, SVG ve bileşen (`screenshots/03` örnekleri repoda yok).
- **Denenmedi**: parmakla basma animasyonu, Android, development build. Lottie native modüldür: development build yeniden derlenmeli.

## Açık sorular
1. Süsler hangileri olacak? Şu an hiçbir section'da süs yok.
