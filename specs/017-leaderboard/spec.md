# Feature Specification: Sıralama ekranı

**Feature Branch**: `017-leaderboard` | **Created**: 2026-12-14 | **Status**: Done

## Özet
Sıralama sekmesi yer tutucudan gerçek ekrana geçer (kullanıcının tasarımı). Haftalık ve Tüm Zamanlar olmak üzere iki coin tablosu, ilk üç kişi kürsüde, diğerleri listede, oyuncunun kendi sırası tab bar'ın üstünde sabit.

## Gereksinimler
- FR-001 Başlıkta "Sıralama" ve haritadaki seri/coin hapları (TopBar).
- FR-002 Haftalık | Tüm Zamanlar anahtarı. İki tablo birlikte yüklenir, geçiş anında olur.
- FR-003 Haftalıkta "Bitişe 3g 12sa" geri sayımı. Hafta Pazartesi 00:00 Europe/Istanbul'da başlar ve biter (leaderboard_weekly view'ı ile aynı). Bir gün kala saat+dakika, bir saat kala dakika gösterilir. Sıfıra gelince tablo yeniden yüklenir. Haftalar için ayrı kayıt tutulmaz, tablo haftanın başından beri kazanılan coin'leri toplar.
- FR-004 Kürsü `assets/leaderboard/leader-stage.png`. Portreler, taç ve sıra rozetleri görselin parçası. İsim ve coin üç mor ön yüzün üstüne yazılır.
- FR-005 4. sıradan sonrası (en fazla 50 kişi) listede: sıra, avatar, isim, fırça ikonu, coin.
- FR-006 Oyuncunun satırı ("Sen") her zaman en altta, mor. Bu dönem coin'i yoksa sıra "–" ve 0.
- FR-007 Avatar, oyuncunun onboarding'de seçtiği seviyenin taşıdır: beginner piyon, easy at, medium fil, hard kale, expert taç. Seviye yoksa piyon.
- FR-008 `get_leaderboard(p_period 'weekly' | 'all_time', p_limit = 50)` RPC: `{ period, ends_at, entries[], me }`. Eşitlikte sıra paylaşılır (1, 1, 3), liste isme göre dizilir. Başka oyuncuların id'si dönmez. Sadece `authenticated`.
- FR-009 Puzzle kaydı ve tahmin sonrası tablo cache'i geçersiz olur. Sekme açılınca 30 sn'den eski veri yenilenir.

## Kararlar
- Avatarı seviye belirler, çünkü beş taş beş seviyeye denk geliyor (bizim yorumumuz).
- Oyuncu kürsüde veya listede ise adı altın sarısı görünür (bizim eklememiz, tasarımda yok).
- Kürsüde boş kalan yerlerde yazı olmaz. Tablo boşsa altında kısa bir çağrı metni çıkar.

## Doğrulama
- pgTAP: `supabase/tests/database/012_leaderboard.test.sql`. Jest: `countdown.test.ts`. Typecheck. Simülatörde örnek veriyle görsel kontrol.

## Açık sorular
1. Haftalık tablonun sonunda ödül, lig veya bildirim olacak mı? Şimdilik hafta sadece sıfırlanıyor.
2. Liste 50 kişide kesiliyor. Daha fazlası gerekir mi?
