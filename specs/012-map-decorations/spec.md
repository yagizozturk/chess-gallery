# Feature Specification: Harita süsleri DB'de

**Feature Branch**: `012-map-decorations` | **Created**: 2026-12-12 | **Status**: In progress

## Özet
Haritadaki her section'ın her dönemecinin boş tarafına bir süs konabilir: Lottie animasyonu ya da animasyon yoksa resim. Süsler artık koddaki `sectionDecorations` yerine veritabanında tutulur, dosyalar Storage'dan gelir.

## Gereksinimler
- FR-001 Tablo `section_decorations (section_id, bend, kind, storage_path)`, PK `(section_id, bend)`. `bend` 0'dan başlar: 0 sağda, 1 solda… `kind`: `lottie` (JSON) | `image` (PNG, WebP, GIF; WebP ve GIF animasyonlu olabilir). RLS açık, istemci tabloyu okuyamaz ve yazamaz.
- FR-002 Dosyalar public `decorations` bucket'ında (en fazla 2 MB; json, png, webp, gif). Yol `{section_id}/{bend}-{hash}.{ext}`: yeni dosya yeni yol, cihaz eskisini cache'ten göstermez.
- FR-003 `get_journey` her section'a `decorations: [{ bend, kind, path }]` ekler (bend sırasıyla). Kilitli section'lar da süslerini gösterir.
- FR-004 İstemci (`decorations.ts` → `decorationsByBend`) public URL'yi `supabase.storage.getPublicUrl` ile kurar; section'ın dönemeç sayısını aşan satırları yok sayar. Lottie döngüde oynar, harita arkadayken durur, Reduce Motion açıkken oynamaz. Resimler `expo-image` ile diske cache'lenir.
- FR-005 Yükleme: `npm run decoration:set -- --section <uuid> --bend <n> --file <path> --target local|remote`, kaldırma: `--remove`. Script dönemeç sayısını, uzantıyı, boyutu ve Lottie JSON'unu kontrol eder, eski dosyayı siler.
- FR-005b Toplu düzen: assets/map/decorations.json (tablo adı → { "dönemeç": "assets/map içindeki dosya" } ya da null), `npm run decoration:sync -- --target local|remote`. Listedeki tablonun section'ları tam yazılan süsleri alır; yazılmayan dönemeç ve null elle süsü kaldırır (rastgele figür yine gelebilir). Listede olmayan tablo değişmez, haritada olmayan tablo atlanır. Ad, dönemeç ya da dosya hatalıysa hiçbir şey değişmez; aynı dosya tekrar yüklenmez.

## Kararlar
- Her dönemece ayrı süs (section başına tek değil).
- SVG ve kodla çizilen süsler yok: SVG animasyonları RN'de oynamaz, kod DB'den gelemez.
- Süsler tabloyu ele vermemeli (içerik kuralı, kodda denetlenmez).

## Doğrulama
- Jest, typecheck, `supabase test db` (391). Script lokal stack'te denendi (yükleme, değiştirme, eski dosyanın silinmesi, dönemeç sınırı).
- Migration buluta gönderildi. Bulutta test süsleri yüklendi, public URL'leri 200 döndü, sonra silindi.
- iOS simülatörü, lokal stack'e bağlı (`screenshots/01-decorations.png`): dönemeç 0'da (sağ) Lottie oynuyor, dönemeç 1'de (sol) PNG.

## Açık sorular
1. Gerçek süs dosyaları (kullanıcıdan bekleniyor).
2. Bulut projesinde anonim girişler kapalı: uygulama yeni oturum açamıyor ("Anonymous sign-ins are disabled"). Bilerek mi kapatıldı?
