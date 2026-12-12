# Feature Specification: Harita header'ı

**Feature Branch**: `011-map-header` | **Created**: 2026-12-12 | **Status**: In progress

## Özet
Harita ekranının üst kısmı Duolingo tarzına geçer: en üstte coin ve seriyi gösteren bir istatistik barı, altında her section için kenarlardan içeride, yuvarlak köşeli, altı koyu "3D" kenarlı bir kart.

## Gereksinimler
- FR-001 İstatistik barı (`src/features/map/stat-bar.tsx`): sol boş, sağda coin bakiyesi ve temiz çözüm serisi, ikonlarıyla. Seri 0 iken alev gri. Bar, en üstteki section'ın arka plan rengini alır; status bar koyu.
- FR-002 Veri `get_journey`'den gelir: `player: { coins, clean_streak }`. `coins` = `currency_ledger` toplamı (leaderboard_all_time ile aynı), `clean_streak` = `player_streaks.current_clean_streak`. Çözüm ve tahminden sonra journey zaten yenilendiği için ek sorgu yok.
- FR-003 Section kartı (`section-band.tsx`): section'ın arka planı üzerinde, yanlardan `spacing.lg` içeride, `radius.lg` köşeli, `accentDark` renkli 5 px alt kenarlı. İçerik aynı: "BÖLÜM n", ilerleme, "Tablo ?", tahmin/durum çipi, sağda tablonun küçük resmi. Yapışkan davranış aynı; `HEADER_HEIGHT` 132.
- FR-004 Renkler `theme.ts` içinde: kart renkleri `sectionPalettes`'ten, bar ikonları `statColors`'tan.
- FR-005 Ekran okuyucu: "1240 coin", "Temiz seri: 3 çözüm".

## Kararlar
- Header'da sadece coin ve seri (rating yok, enerji/can yok).
- Seri = temiz çözüm serisi (hatasız, ipucusuz arka arkaya çözüm). Günlük seri yok.
- Alt navigasyon native iOS tab bar'ı olarak kalır, 4 sekme (Harita, Galeri, Sıralama, Profil). Sadece ikonlar değişecek; ikonları kullanıcı verecek (`assets/tab-icons/`, `*-default` / `*-selected`, @1x/@2x/@3x PNG).

## Doğrulama
- Jest, typecheck, `supabase test db` (384), `supabase db lint`. iOS simülatörü (`screenshots/01-header.png`). Migration buluta gönderildi.

## Açık sorular
1. Tab ikonları (kullanıcıdan bekleniyor).
