# Feature Specification: Gün serisi ekranı

**Feature Branch**: `024-day-streak-screen` | **Created**: 2026-12-17 | **Status**: Done

## Özet
Günün ilk çözümünden sonra, sonuç ekranından çıkarken bir kere tam ekran gün serisi gösterilir (kullanıcının mockup'ı; at görseli `assets/streak/streak-knight.png`).

## Gereksinimler
- FR-001 `save_puzzle_attempt` çözümde `day_streak` döner: `count` (private.day_streak, bu çözüm dahil), `first_today` (bugün, Europe/Istanbul, başka çözülmüş deneme yok), `week` (bu haftanın Pazartesi–Pazar günleri, çözüm olan gün true), `today` (0 = Pazartesi). Çözüm değilse null.
- FR-002 Sonuç ekranında Devam ya da Tekrar oyna: `first_today` ise önce gün serisi ekranı açılır, onun Devam'ı basılan işi yapar. Aynı puzzle ekranında bir kere. Tekrar oyunda `first_today` false olduğu için tekrar çıkmaz. Android geri = Devam.
- FR-003 Ekran: "◆ GÜNLÜK SERİ ◆", arkasında turuncu ışık ve çevresinde yıldız/damlalarla at (süzülür), büyük sarı sayı turuncu kenarlı, "günlük seri!", haftanın kartı, sarı Devam.
- FR-004 Sayı dünkü değerden başlar, ~0,9 sn sonra bugünle bir artar (zıplar, başarı titreşimi) ve bugünün dairesi alevle yanar. Hafta: geçmişte çözülen gün sarı daire + turuncu tik, bugün beyaz daire + alev + sarı halka, diğerleri mor. "Hareketi azalt" açıkken son hal hemen görünür.
- FR-005 Renkler `theme.ts` içinde `dayStreakColors`.

## Kararlar
- "Günde bir kere" sunucudan gelir (`first_today`), cihazda kayıt tutulmaz: başka cihazda çözülse de doğru.
- Seri, çözülen her deneme ile sayılır (yardımlı ve tekrar oyun dahil), profildeki gün serisiyle aynı.

## Doğrulama
- pgTAP: `supabase/tests/database/016_day_streak_screen.test.sql`. Jest: `src/features/puzzle/__tests__/day-streak-week.test.ts`. Typecheck.

## Açık sorular
1. Ekran simülatörde görsel olarak kontrol edilmedi.
2. Seri kırıldığında (dün çözmeyen, bugün 1) aynı ekran "1 günlük seri!" der; ayrı bir "seri yeniden başladı" metni yok.
