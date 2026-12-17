# Feature Specification: Adım popup'ı

**Feature Branch**: `023-step-popup` | **Created**: 2026-12-17 | **Status**: Done

## Özet
Haritada oynanabilir bir adıma basınca puzzle hemen açılmıyor; Duolingo'daki gibi ("Course refresher" kartı) adımı gösteren küçük bir popup çıkıyor: puzzle'ın teması, kaçıncı adım olduğu, puzzle'ın puanı ve Başla butonu. Puzzle Başla ile açılır.

## Gereksinimler
- FR-001 Oynanabilir adım (at, ya da final tablosunun önündeki at) popup açar. Kilitli ve çözülmüş adımlar eskisi gibi kısa bildirim gösterir.
- FR-002 Popup section'ın renginde (sectionTheme accent, alt kenarı accentDark), oku adımı gösterir. Ekranda sığıyorsa adımın altında, sığmıyorsa üstünde; ikisine de sığmıyorsa harita altına sığacak kadar kayar. Harita kaydıkça popup adımla birlikte gider.
- FR-003 İçerik: başlık puzzle'ın en ağır teması (puzzle ekranındaki çeviriyle; tema yoksa "Puzzle"), altında "Adım 3 / 12" (section içinde), altında "Puan: 1500". Tema ve puan gelene kadar yer tutucu çubuklar görünür; hata olursa başlık "Puzzle", puan gizli. Başla her zaman basılabilir.
- FR-004 Başka bir yere dokunmak ya da Android geri popup'ı kapatır. Ekran değişince kapanır.
- FR-005 Veri yeni RPC `get_chapter_preview(chapter_id)`: puzzle'ı atar (start_puzzle_attempt aynı puzzle'ı açar) ama saati başlatmaz; puzzle_rating, theme_slug, theme_title döner, hamleleri döndürmez. Tekrar çağrı aynı puzzle'ı verir.

## Kararlar
- Önizleme puzzle'ı atar: puzzle başlatılırken değil, popup açılırken seçilir. Seçim zaten bölüm başına bir kez yapılıyor, oyuncunun puanı arada değişmez.
- İstemcide react-query sorgusu (staleTime sonsuz, arka planda yenilenmez).

## Doğrulama
- pgTAP: `supabase/tests/database/015_chapter_preview.test.sql`. Jest: `src/features/map/__tests__/step-popup-place.test.ts`. Typecheck.

## Açık sorular
1. Çözülmüş adıma basınca da popup açılıp "Tekrar oyna" sunulsun mu? Kilitli adım Duolingo'daki gibi gri bir popup göstersin mi?
2. Popup cihazda görsel olarak kontrol edilmedi.
