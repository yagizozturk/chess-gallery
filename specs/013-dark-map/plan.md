# Plan: Koyu harita (013)

## Veri
- Migration `20261213120000_section_gates.sql`: `section_gates (section_id PK, kind decoration_kind, storage_path, aspect)`. `aspect` = yükseklik / genişlik. RLS açık, istemci okuyamaz ve yazamaz. Dosyalar `decorations` bucket'ında, yol `{section_id}/gate-{hash}.{ext}`.
- `get_journey` her section'a `gate: { kind, path, aspect } | null` ekler.
- `scripts/set-gate.ts` (`npm run gate:set`): `--section --file|--remove --target`. PNG, WebP ve GIF dosyalarının oranını sharp okur, Lottie'ninkini `w/h` alanlarından alır. SVG verilirse sharp onu 1290 px genişlikte PNG'ye çevirir.
- pgTAP: `009_section_gates.test.sql`.

## Harita (istemci)
- `theme.ts`: `darkMapColors` (arka plan, tuğla, yıldız, nokta, adım, at, çerçeve, puzzle parçası, üst butonlar). `sectionPalettes` koyu temaya göre yeniden seçilir (`accent`, `accentDark`); `background` alanı kalkar.
- `map-rows.ts`: satırlar yukarıdan aşağı ekrandaki sırayla kurulur. Son section en üstte, her section'da final en üstte, adım 1 en altta, altında kapı ya da boşluk. Satır türleri `step | gate | gap`. `slot` = section içinde yukarıdan sıra, S eğrisi ve süs yerleri slot'a göre hesaplanır. `sectionAt(y)` = görünen alanın ortasındaki section.
- Noktalı yol: her adım satırı, kendi merkezinden bir alttaki adıma kadar olan noktaları çizer. Alttaki satır sonra boyandığı için noktalar butonun altında kalır.
- `path-button.tsx`: yuvarlak, kalın, gölgeli buton (parlaklık yok).
- `knight-marker.tsx`: pedestal, at ve parıltı. Reduce Motion kapalıyken at hafifçe zıplar.
- `final-painting.tsx`: krem çerçeve, içinde `TileMosaic`, mor puzzle parçası.
- `map-backdrop.tsx`: tekrar eden tuğla ve yıldız deseni, listenin arkasında kaydırmayla birlikte kayar.
- `top-bar.tsx` (`stat-bar.tsx` yerine): sağda coin ve seri hapları, en sağda ayarlar butonu.
- `section-band.tsx`: tek bant, listenin dışında ve üstte. Rengi section değişince yumuşakça geçer.
- `gate-art.tsx`: kapı satırı (PNG ya da Lottie).
- `painting-viewer.tsx`: koyu arka plan, sol üstte kapatma, ortada çerçeveli tablo, altta "LEVEL n" kaidesi.
- Kalkanlar: `sticky-bands.tsx`, `stat-bar.tsx`, `pulse-halo.tsx`.

## Görevler
1. [ ] Migration, pgTAP testi, tipler, `gate:set` scripti
2. [ ] Tema renkleri
3. [ ] `map-rows` (sıra, slot, kapı ve boşluk satırları, noktalar, `sectionAt`) ve testleri
4. [ ] PathButton, StepNode, KnightMarker, FinalPainting
5. [ ] Backdrop, TopBar, tek bant, kapı satırı
6. [ ] JourneyMap'in yeni düzeni
7. [ ] Büyük tablo ekranı
8. [ ] Jest, typecheck, `supabase test db`, iOS simülatörü ekran görüntüsü
