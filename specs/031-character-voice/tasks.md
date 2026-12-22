# Tasks: Karakter sesi

**Input**: spec.md, plan.md, research.md
**Tests**: istendi (Jest, typecheck, cihazda manuel).

## Phase 1: Setup
- [x] T001 Yazım hatalı 4 mp3'ü yeniden adlandır (research.md tablosu) in assets/audio/eleven-labs/

## Phase 2: Foundational
- [x] T002 [P] Gruplar, replikler ve kurallar in src/features/puzzle/voice/voiceConfig.ts
- [x] T003 Saf yönetmen, hafıza, seri tahmini, idle sayacı in src/features/puzzle/voice/voice-director.ts
- [x] T004 [P] Jest: kurallar (ihtimaller, ilk puzzle, ilk yanlış, 8 sn, 3 sınır + bitiş ayrılığı, bitiş önceliği ve kesmesi, art arda aynı replik yok, idle tek, sayaç duraklaması) in src/features/puzzle/voice/__tests__/voice-director.test.ts
- [x] T005 [P] Jest: her replik için tr + en metin, grup sayıları, dosyalar require edilebilir in src/features/puzzle/voice/__tests__/voice-config.test.ts
- [x] T006 [P] Balon metinleri `voice.lines.*`, ayar metinleri in src/i18n/en.ts, src/i18n/tr.ts

## Phase 3: US1 Master konuşur (P1) 🎯 MVP
- [x] T007 [US1] Hook: tek oynatıcı, gecikme, bitiş olayı, kesme, AppState, idle zamanlayıcı in src/features/puzzle/voice/use-master-voice.ts
- [x] T008 [US1] Mentor balonu `voiceText` alır, çalarken onu gösterir in src/features/puzzle/mentor/mentor.tsx
- [x] T009 [US1] Puzzle ekranı: engine'den anlar, seri tahmini, hook ve balon in app/puzzle/[chapterId].tsx

## Phase 4: US2 Sesi kapatmak (P1)
- [x] T010 [US2] "Karakter sesi" ayarı in src/features/settings/voice-setting.ts
- [x] T011 [US2] Oyun sesleri kartına ikinci anahtar, açıklama güncel in src/features/settings/settings-cards.tsx

## Phase 5: US3 Rahatsız etmemek (P1)
- [x] T012 [US3] Ses oturumu (ambient, mixWithOthers) in src/features/sound/audio-session.ts; açılışta in app/_layout.tsx

## Phase 6: US4 Harita açılış sesi (P2)
- [x] T013 [US4] `whenSplashGone` in src/features/splash/app-splash.tsx
- [x] T014 [US4] Bir kere çalan açılış sesi in src/features/sound/journey-open-sound.ts; harita ekranından in app/(tabs)/index.tsx

## Phase 7: Polish
- [x] T015 CLAUDE.md'ye karakter sesi notu; Oyun sesleri notunu güncelle
- [x] T016 `npm test`, `npm run typecheck`; commit + push origin/main

## Dependencies
T001 → T002 → T003 → T004; T002 → T005; T003 + T006 → T007 → T009; T008 → T009; T010 → T007, T011; T013 → T014.
