# Devam notu: Tahta efektleri

Makine kapanmadan önce bırakılan yer (2026-12-14). Aşama 2 bitince bu dosya silinir.

## Nerede
- Branch `019-board-effects`, worktree `.claude/worktrees/019-board-effects`. Komutlar orada çalışır.
- Push yok. Kullanıcı: "Her aşama bitince commit'le ama main e pushlama".

## Biten: Aşama 1 (T001–T025)
- Tek olay akışı (`effects/events.ts`), olayları oynatıcı üretir (`puzzle-effects.ts`, `use-puzzle-player.ts`).
- Hamle izi, ışık sütunu, kare parlaması; yeme parçacıkları, halka, yıldız, sarsıntı; şah ışını, "!" rozeti, kırmızı nabız; "MATERYAL +N", "xN", "COMBO xN"; kamera (≤ 1.08, eğilme); efektlerle aynı anda titreşim.
- Ayarlar → "Tahta efektleri". Oyuncu seçmediyse açık; sistemde "Hareketi azalt" açıksa kapalı.
- `npm run typecheck` temiz, `npm test` 16 suite / 169 test geçti.
- Simülatörde henüz denenmedi (T037).

## Kalan: Aşama 2 (T026–T036) ve T037
1. **Sıradaki adım: T026–T027.** `effects/tactics.ts`: mutlak açmaz, korumasız ve yeni tehdit (hamleyi yapan tarafa göre), atın L yolu, çatal, şişleme. Testleri `__tests__/tactics.test.ts` içinde. Kurallar `research.md` → "chess.js ile analiz" bölümünde.
2. **T028, T031.** `createPuzzleEffects(events, { theme, random })` içinde:
   - açmaz ve tehdit olayları (yanlış hamlede ve çözüm hamlesinde yok);
   - tema etiketi bir kez çıkar, gerekirse son hamlede; mat olursa her zaman "MAT!" çıkar;
   - çözüm notasyonu `${number} ${san}!!`;
   - pes olayı taş indikten `BRILLIANT_MS` sonra, tepki a–e arasından rastgele.
   - `use-puzzle-player` `theme: started.theme_slug` geçirir.
3. **T029, T030, T032, T033.** `parts/` altına:
   - tactic-marks: lucide Lock ve turuncu çizgi; tehdit karesi ve SVG L ok;
   - hud-labels: tema etiketi ve notasyon;
   - move-marks: "!", sallanan "??", "!!";
   - sahnede tahtanın arkasında 8 hız çizgisi;
   - parlak hamle kamerası: 1.2 yakınlık, 8° eğim, ~650 ms bekleme;
   - resign-scene: bayrak ve balon, önce tepki sonra "gg".
4. **T034.** `celebrating` durumu ve `skipCelebration` eklenecek. Yeniden başlama kutlamayı kapatır. Geri butonu, Android geri ve tahtaya dokunma kutlamayı atlar; terk etme sayılmaz (`setPendingReveal` kaybolmasın). Oynatıcı testine efektler açıkken bir durum eklenecek: olaylar yayınlanır, sayaçlar değişmez, sonuç kutlama bitene kadar bekler.
5. **T035, T036.** CLAUDE.md'ye not ve spec durumu. Sonra typecheck ve test, ardından Aşama 2 commit'i (push yok).
6. **T037.** Simülatörde kontrol edilecekler:
   - kameranın eğilme yönü;
   - 3B dönüşüm altında dokunuşun doğru kareye düşmesi (iOS ve Android);
   - COMBO hapının çerçevenin üst kenarındaki yeri;
   - tahta kenarındaki yazılar.

## Açık sorular (spec.md → Açık sorular)
1. Kritik hamlenin tanımı.
2. Rakip büyük taş aldığında efekt olacak mı?
3. Tema listesi.
4. Kutlama süresi (~3,3 sn).
5. Tepki metinleri.
6. COMBO, etiket ve notasyonun yerleşimi.
7. Efekt sesleri.
8. Efektler kapalıyken yanlış hamle sallanması kalsın mı?

## Notlar
- Worktree durdukça ana klasörde jest "Haste module naming collision: chess-gallery" uyarısı veriyor. Testler yine geçiyor.
- Paylaşılan klasörde diğer oturumun bu branch'e düşen iki commit'i (edf30ab, a4c033b) yerel main'e fast-forward ile alındı. Uzak main'e dokunulmadı.
