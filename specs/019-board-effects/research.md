# Research: Tahta efektleri

## Animasyon motoru
- **Karar**: reanimated 4 shared value + `useAnimatedStyle`, sabit View havuzları; degrade parıltılar için statik `react-native-svg`.
- **Neden**: kare başına iş UI thread'de kalır, JS olay başına bir kez çalışır. Paketler projede var.
- **Alternatifler**: Skia (yasak, ağır), Lottie (her efekt için dosya gerekir, tahtanın karelerine göre konumlanamaz), React state ile kare kare animasyon (JS thread'i bloklar).

## Sistemin "Hareketi azalt" ayarı
- **Karar**: `AccessibilityInfo.isReduceMotionEnabled()` ve `reduceMotionChanged` dinleyicisi; efekt animasyonlarında `ReduceMotion.Never`.
- **Neden**: reanimated'in `useReducedMotion()` değeri uygulama açılışında okunur, sonra değişmez. Animasyonların varsayılanı `ReduceMotion.System`: sistem ayarı açıkken animasyon sona atlar, oyuncu efektleri açsa da hiçbir şey görünmezdi.

## Dönüşüm altında dokunuş
- **Karar**: kamera dönüşümü, dokunuşu alan tahta View'ını da içeren sahneye uygulanır.
- **Neden**: iOS'ta dokunuş konumu (`locationInView`) ve isabet testi katman dönüşümünü (3D dahil) hesaba katar. Android'de Gesture Handler ve RN dokunuş hedefleyicisi View matrisinin tersini kullanır. Sürüklenen taş da aynı yerel koordinatta çizildiği için parmağın altında kalır.
- **Alternatif**: sadece görüntüyü dönüştürüp dokunuşu düz bırakmak. Reddedildi: kamera hareketi sırasında dokunuş ile görünen kare ayrışır.

## chess.js ile analiz
- `attackers(square, color)` kendi taşını koruyan taşları da sayar (savunma için kullanılabilir), açmazdaki taşı da saldıran sayar (yaklaşık "korunuyor" için yeterli).
- Geçerken almada alınan piyon `to` karesinde değil: `to` sütunu, `from` satırı.
- Şah çekenler: hamleden sonra şahın karesine `attackers(king, mover)`. Açarak şah ve çifte şah kendiliğinden çıkar.
- Açmaz (mutlak): şahtan sekiz yönde ilk taş kendi taşıysa ve arkasından gelen ilk taş o yönde giden rakip uzun menzilli taşsa (kale/vezir düz, fil/vezir çapraz). Lichess de "pin" temasında mutlak açmaza bakar.
- Çatal (Lichess'e yakın): oynanan taş en az iki rakip taşa saldırır; her biri şah, ya da saldırandan değerli, ya da korumasız.
- Şişleme: oynanan uzun menzilli taşın bir yönünde ilk rakip taş değerli (şah/vezir/kale) ve hemen arkasındaki rakip taş ondan değersiz.

## Titreşim
- **Karar**: anın olaylarından en güçlü tek titreşim: success > error > heavy > rigid > medium > light > selection. JS `setTimeout(at)` ile, animasyonun `withDelay(at)`'i ile aynı anda.
- **Alternatif**: worklet'ten `scheduleOnRN` ile titreşim. Reddedildi: tahtada worklet'ten JS'e tek dönüş kuralı (007 FR-002).
