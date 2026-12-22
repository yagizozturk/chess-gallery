# Tasks: Tablo ekranları

## Veri
- [x] T001 Migration `supabase/migrations/20261222120000_painting_facts.sql`: tablo, `private.painting_facts`, `localize_painting` + facts
- [x] T002 pgTAP `supabase/tests/database/020_painting_facts.test.sql`; lokal uygula ve çalıştır
- [x] T003 `src/features/painting/fact-rules.ts` + `scripts/sync-painting-facts.ts` + `npm run painting-fact:sync`
- [x] T004 `src/lib/database.types.ts`: painting_facts tablosu

## İçerik
- [x] T005 32 tablonun tr/en maddeleri, kaynakla doğrulanmış (`assets/map/painting-facts.json`)
- [x] T006 `specs/032-painting-screens/facts-review.md`

## Asset
- [x] T007 SVG'leri `assets/painting/`'e, kullanılmayanları ve önizlemeyi `specs/032-painting-screens/reference/`'a taşı; `assets/gallery` boşalır
- [x] T008 `src/features/painting/art.tsx`, renkler `theme.ts` → `paintingScreenColors`

## İstemci
- [x] T009 Tipler (`PaintingFact`, `facts`), `facts.ts`, `layout.ts`
- [x] T010 `parts.tsx` (GoldFrame, FactCard, MuseumLine, CloseButton), `painting-detail.tsx`
- [x] T011 Ekran 1: Galeri tam ekran detay (kilitli popup aynı)
- [x] T012 Ekran 2: `painting-viewer.tsx` yeni düzen, durumlar (kazanma, açık, açılmamış)
- [x] T013 Ekran 3: hikâye katmanı, Android geri
- [x] T014 i18n (en, tr), eski `map.aboutPainting` kaldır

## Test ve bitiş
- [x] T015 jest: facts, fact-rules (+ JSON), layout
- [x] T016 typecheck, jest, pgTAP
- [x] T017 CLAUDE.md, spec 025'e not, spec durumu
- [ ] T018 Commit + push
