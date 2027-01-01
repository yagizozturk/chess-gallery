# Plan: Learn the Basics

## Veritabanı
`20270102120000_learn_the_basics.sql`
- `complete_onboarding(p_start_level, p_display_name, p_new_to_chess default false)`: eskisi düşürülüp yeniden kurulur (belirsiz ikinci imza kalmasın), yetkiler aynı. True sadece `beginner` ile, rating 600.
- `public.player_basics` (user_id, status, recorded_at; `profiles`'a `on delete cascade`; RLS: kendi satırını okur).
- `public.record_basics(p_status)`: `finished`, `skipped`'ın üstüne yazar; tersi olmaz.

## Uygulama (`src/features/basics`)
- `lessons.ts` dersler; `lesson-rules.ts` hamle kontrolü; `lesson-game.ts` dersin durumu, yargı, ipucu oku (en kısa yol).
- `store.ts` ilerleme (telefon, oyuncuya göre), `use-basics.ts` telefon + sunucu + "yeni telefon" kuralı, `basics-sync.tsx` sonucu gönderir.
- `basics-section.ts` haritaya eklenen yapay `JourneySection`; harita bileşenleri onu normal bölüm gibi çizer.
- `painting.ts` gömülü görseller ve metinler; `src/features/map/image-source.ts` uzak adres ile gömülü görseli tek yerden çözer.
- `app/lesson/[lessonId].tsx` ders ekranı; `lesson-play.tsx` tahta ve çevresi, `use-lesson-player.ts` zamanlama, `lesson-marks.tsx` yeni çizimler (yanan kareler, ok, yıldız, boya, L, ışık), `tile-opening.tsx` açılan parça.
- `section-theme.ts` `sectionPlace`: numara ve renk, bölüm başa eklenince kaymasın diye tek yerde.
- Tahta: `BoardRules` prop'u ve atın zıplaması (`knightsLeap`), ikisi de varsayılanda kapalı.

## Betik
`npm run basics:painting -- --image <jpg>` görseli keser ve sıkıştırır.

## Testler
pgTAP `025_learn_the_basics`. Jest: 24 dersin oynatılması, hamle kontrolünün chess.js ile karşılaştırılması, ekran akışı, kayıt, harita, galeri, metin sızıntısı.
