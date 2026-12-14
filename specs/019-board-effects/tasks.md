# Tasks: Tahta efektleri

**Input**: `specs/019-board-effects/` (spec, plan, research, data-model, contracts, quickstart)
**Testler**: istendi (combo sayacı, açmaz/tehdit tespiti, olay akışı). Mevcut testler bozulmayacak.
**Teslim**: Aşama 1 (US1–US4) ve Aşama 2 (US5–US6) ayrı commit'ler, `019-board-effects` branch'inde, main'e push yok.

## Phase 1: Setup
- [X] T001 Efekt süreleri, parçacık bütçesi (30) ve `ReduceMotion.Never` animasyon ayarları: src/features/puzzle/board/effects/timing.ts
- [X] T002 [P] Efekt renk token'ları `boardColors` ve `puzzleColors` altında: src/theme.ts
- [X] T003 [P] Efekt ve ayar metinleri (tr/en): src/i18n/en.ts, src/i18n/tr.ts

## Phase 2: Foundational
- [X] T004 Olay tipleri ve tek akış `createBoardEvents`: src/features/puzzle/board/effects/events.ts
- [X] T005 [P] Akış testi (sıra, abonelikten çıkma, boş yayın): src/features/puzzle/board/effects/__tests__/events.test.ts
- [X] T006 Hamle analizi `describeMove` (taş, yeme ve geçerken alma karesi, şah çekenler, mat, SAN, hamle numarası): src/features/puzzle/board/effects/analysis.ts
- [X] T007 [P] Analiz testi: src/features/puzzle/board/effects/__tests__/analysis.test.ts
- [X] T008 Tahtaya `underlay`/`overlay` katmanları ve `BoardMove.slideMs`: src/features/puzzle/board/gallery-board.tsx (+ test literal'i src/features/puzzle/__tests__/use-puzzle-player.test.tsx)
- [X] T009 [P] Kare merkezi ve çizgi stili worklet'leri: src/features/puzzle/board/effects/layout.ts
- [X] T010 Oynatıcı olayları üretir (`createPuzzleEffects`: rakip hamlesi, doğru, yanlış, sıfırlama): src/features/puzzle/board/effects/puzzle-effects.ts; `usePuzzlePlayer(chapterId, { effects })` içinde yayın: src/features/puzzle/use-puzzle-player.ts
- [X] T011 Titreşim seçimi (anın en güçlüsü) ve `useEffectHaptics`; `useBoardFeedback({ moveHaptics })`: src/features/puzzle/board/effects/haptics.ts, src/features/puzzle/board/use-board-feedback.ts
- [X] T012 [P] Titreşim ve oynatıcı olay testleri: src/features/puzzle/board/effects/__tests__/haptics.test.ts, src/features/puzzle/board/effects/__tests__/puzzle-effects.test.ts

## Phase 3: US1 Hamleler hissedilir (P1) — Aşama 1
**Bağımsız test**: setup hamlesi ve bir doğru hamlede iz, sütun, parlama, kamera.
- [X] T013 [P] [US1] İz, ışık sütunu, hedef kare parlaması: src/features/puzzle/board/effects/parts/move-effects.tsx
- [X] T014 [US1] Taş altı/üstü katmanları: src/features/puzzle/board/effects/board-layers.tsx
- [X] T015 [US1] Kamera (yaklaşma ≤ 1.08, kayma, eğilme, dönüş) ve sahne: src/features/puzzle/board/effects/use-board-camera.ts, src/features/puzzle/board/effects/board-stage.tsx
- [X] T016 [US1] Puzzle ekranında sahne, katmanlar ve titreşim: app/puzzle/[chapterId].tsx

## Phase 4: US2 Yeme ve şah (P1) — Aşama 1
**Bağımsız test**: piyon, vezir alma ve şah çeken bir puzzle.
- [X] T017 [P] [US2] Yeme parçacıkları (8–12), halka, yıldız: src/features/puzzle/board/effects/parts/capture-burst.tsx; sarsıntı (2–4 px, ~150 ms): board-stage.tsx
- [X] T018 [P] [US2] Yükselip solan yazı ("MATERYAL +N", "xN"): src/features/puzzle/board/effects/parts/floating-text.tsx
- [X] T019 [P] [US2] Şah ışını, "!" rozeti, kırmızı nabız: src/features/puzzle/board/effects/parts/check-effects.tsx

## Phase 5: US3 Combo (P2) — Aşama 1
- [X] T020 [US3] Combo sayacı: src/features/puzzle/board/effects/combo.ts
- [X] T021 [P] [US3] Combo testi: src/features/puzzle/board/effects/__tests__/combo.test.ts
- [X] T022 [US3] "xN" taşın üstünde, "COMBO xN" HUD'da nabız: src/features/puzzle/board/effects/parts/combo-counter.tsx, board-stage.tsx

## Phase 6: US4 Ayar (P1) — Aşama 1
- [X] T023 [US4] Varsayılanı dışarıdan gelen anahtar ayarı ve "Hareketi azalt": src/features/settings/switch-setting.ts, src/features/settings/board-effects-setting.ts
- [X] T024 [US4] Ayarlar'da "Tahta efektleri" satırı: app/settings.tsx
- [X] T025 [US4] Ayar kapalıyken katman yok, kamera yok, titreşim bugünkü gibi: app/puzzle/[chapterId].tsx

**Checkpoint Aşama 1**: `npm run typecheck`, `npm test` → commit (push yok).

## Phase 7: US5 Taktik anlar (P2) — Aşama 2
- [X] T026 [US5] Açmaz, tehdit (korumasız + yeni), atın L yolu, çatal, şişleme: src/features/puzzle/board/effects/tactics.ts
- [X] T027 [P] [US5] Taktik testleri: src/features/puzzle/board/effects/__tests__/tactics.test.ts
- [X] T028 [US5] Açmaz/tehdit/tema/kritik olayları ve testleri: puzzle-effects.ts, __tests__/puzzle-effects.test.ts
- [X] T029 [P] [US5] Kilit + turuncu çizgi, tehdit karesi + L ok: src/features/puzzle/board/effects/parts/tactic-marks.tsx
- [X] T030 [P] [US5] Tema etiketi (HUD), "!" ve "??" işaretleri: src/features/puzzle/board/effects/parts/hud-labels.tsx, src/features/puzzle/board/effects/parts/move-marks.tsx

## Phase 8: US6 Parlak hamle ve pes (P2) — Aşama 2
- [X] T031 [US6] Çözüm ve pes olayları (notasyon, rastgele tepki) ve testleri: puzzle-effects.ts
- [X] T032 [US6] Güçlü kamera, hız çizgileri, "!!" rozeti, notasyon: use-board-camera.ts, board-stage.tsx, parts/
- [X] T033 [P] [US6] Beyaz bayrak ve konuşma balonu: src/features/puzzle/board/effects/parts/resign-scene.tsx
- [X] T034 [US6] `celebrating` durumu, `skipCelebration`, geri ve dokunma ile atlama, test: use-puzzle-player.ts, app/puzzle/[chapterId].tsx, __tests__/use-puzzle-player.test.tsx

## Phase 9: Polish
- [X] T035 Parçacık bütçesi testi, efektlerin erişilebilirlikten gizlenmesi
- [X] T036 CLAUDE.md notu, spec durumu, `npm run typecheck`, `npm test` → commit Aşama 2 (push yok)
- [ ] T037 Simülatörde quickstart adımları

## Dependencies
- Setup → Foundational → US1 → (US2, US3 paralel) → US4 → Aşama 1 commit → US5 → US6 → Polish.
- US2 ve US3, US1'in katmanlarını ve sahnesini kullanır. US6, US5'in HUD'unu kullanır.

## Parallel örnekler
- Foundational: T005, T007, T009, T012 ayrı dosyalarda.
- US2: T017, T018, T019 ayrı parçalar.
- US5: T027, T029, T030.

## Implementation Strategy
- MVP: US1 + US4 (hamle efektleri, kamera, ayar). Sonra US2, US3 → Aşama 1 commit. Sonra US5, US6 → Aşama 2 commit.
