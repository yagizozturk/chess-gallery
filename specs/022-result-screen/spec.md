# Feature Specification: Sonuç ekranı

> Bu ekranın yerini specs/035-title-bar aldı.

**Feature Branch**: `022-result-screen` | **Created**: 2026-12-17 | **Status**: Done

## Özet
Puzzle çözülünce çıkan başarı popup'ı tam ekran bir sonuç ekranına dönüştü (`mockup.png`; mockup'taki kupanın yerinde tablo var, kupa sadece tekrar çözümde). Süre, doğruluk, fırça ve puan dört kutuda; oyuncu kendi seviyesinin üstünde bir puzzle'ı temiz çözdüyse ayrıca tebrik edilir.

## Gereksinimler
- FR-001 Ekran puzzle ekranının tamamını kaplar (popup değil), koyu duvar renginde, güvenli alan içinde; küçük ekranda kayar. Android geri = Devam.
- FR-002 Üstte, arkasında mor bir ışıkla, tablo eskisi gibi: açılan kareler ve bu çözümle açılan karenin örtüsü kalkar. Kare açılmadıysa (tekrar çözüm) `assets/animation/animation-trophy.json` kupası Lottie olarak döner ("Hareketi azalt" açıkken durur, son karede).
- FR-003 "Puzzle çözüldü!" ve altında: puzzle oyuncunun puanından en az 100 yüksekse ve ilk denemede hatasız, ipuçsuz çözüldüyse defne yapraklarıyla "Seviyenin üstünde!" ve "Puanından N puan yüksek bir puzzle'ı çözdün."; değilse "Kusursuz!" ya da "Biraz yardımla".
- FR-004 2x2 kutu, her biri renkli bantta adıyla: Süre (sunucunun duration_ms'i; 60 sn altı "24 sn", üstü "1:05"), Doğruluk (%), Fırça (+n), Puan (+n / −n; tekrar oyunda "—"). Sayılar sırayla sayarak gelir.
- FR-005 Doğruluk fırça hesabındaki formül (private.puzzle_coins): 100 − min(hata/hamle, 1)·70 − min(ipucu/hamle, 1)·50. Sunucu fırçayla birlikte değeri döndüyse (coins.breakdown.accuracy) o gösterilir, yoksa (tekrar oyun) uygulama aynı formülle hesaplar.
- FR-006 Kutuların altında gerekirse kısa not: fırça bonusları / "zaten kazandın", tekrar oyunda "Puanın sadece ilk denemende değişir."
- FR-007 Altta sarı Devam, altında yazı olarak "↺ Tekrar oyna". Davranışları değişmedi.
- FR-008 Renkler `theme.ts` içinde `puzzleColors` (stat*, kudos, glow).

## Kararlar
- Tablo kalır, kupa sadece kare açılmadığında (kullanıcı kararı).
- "Seviyenin üstünde" eşiği +100 (kullanıcı kararı); sadece puanlı ve temiz çözümde, çünkü yardımlı çözüm puanı düşürür.
- Combo ödül vermez; ekranda yok.

## Doğrulama
- Jest: `src/features/puzzle/__tests__/result-notes.test.ts` (aboveLevelBy, solveAccuracy, formatSolveTime). Typecheck.

## Açık sorular
1. Ekran simülatörde görsel olarak kontrol edilmedi.
2. Android'de defne ikonu yok, yerine `military_tech` kullanılıyor.
