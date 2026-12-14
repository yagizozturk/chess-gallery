# Contract: tahta olay akışı ve tahtanın katmanları

## Olay akışı (`effects/events.ts`)
```ts
type BoardEvents = {
  emit(events: readonly BoardEvent[]): void;          // bir anın olayları, sırayla
  subscribe(listener: (events: readonly BoardEvent[]) => void): () => void;
};
```
- Yayın anlıktır (senkron), dinleyiciler abone oldukları sırayla çağrılır.
- Dinleyici abonelikten çıktıktan sonra çağrılmaz; yayın sırasında çıkan dinleyici o yayını almaz.
- Boş dizi yayınlanmaz.
- Olayları sadece puzzle oynatıcısı yayınlar; efektler ve titreşimler sadece dinler.

## Tahta (`GalleryBoard`)
- `underlay?: ReactNode`: karelerin ve kare renklerinin üstünde, taşların altında; köşeleri tahtayla kırpılır.
- `overlay?: ReactNode`: taşların üstünde; kırpılmaz (parçacıklar tahtadan taşabilir).
- İkisi de dokunuş almaz (`pointerEvents="none"`).
- `BoardMove.slideMs`: oyuncunun taşı kareye kaç ms'de varacak (sürüklemede 0, dokunmada SLIDE_MS).

## Puzzle oynatıcı (`usePuzzlePlayer(chapterId, { effects })`)
- `events`: akış (ekran ömrü boyunca aynı nesne).
- `status`: bugünküler + `celebrating` (çözüldü, kutlama sürüyor).
- `skipCelebration()`: kutlamayı bitirir.
- `effects: false` iken hiçbir olay yayınlanmaz ve `celebrating` hiç olmaz.
