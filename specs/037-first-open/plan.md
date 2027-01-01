# Plan: İlk açılış

## Veritabanı
`20270101120000_first_puzzle.sql`
- `app_config.first_puzzle_rules`: seviye başına `mate`, `player_moves`, `min`, `max`; ortak `popular_pool`.
- `private.pick_first_puzzle(user_id)`: kuralla seçer; oyuncunun tamamlanmış bulmacası varsa ya da uygun bulmaca yoksa null.
- `private.assign_puzzle` ve `public.get_offline_pack` (ilk adım) önce ona sorar. Gövdelerinin gerisi aynı.

## Uygulama
- `src/features/onboarding/first-open.ts`: bir kerelik işaret (bellekte) ve açılacak adım. `useCompleteOnboarding` profil değişmeden önce kurar, harita sekmesi harcar.
- `src/features/onboarding/use-first-puzzle.ts`: bu ekran ilk bulmaca mı, balondaki yazının süresi, PostHog olayları.
- `puzzle-result.tsx` `first`: tablo kalır, tüp gelmez.
- `app-splash.tsx`, `lisa.tsx`: bekleme süreleri kalktı.

## Testler
pgTAP `024_first_puzzle`, Jest `first-open`, `use-first-puzzle`.
