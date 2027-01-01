# Feature Specification: Küçülen bölüm kartı

**Feature Branch**: `section-card` (temel: `main`) | **Created**: 2027-01-01 | **Status**: Uygulandı

## Özet
Haritanın üstündeki bölüm kartı haritanın üstünde yüzer. Harita açılınca geniştir; oyuncu kaydırınca küçülür ve harita daha çok görünür. Yeni açılan parça haritaya dönünce kartta bir kez gösterilir. Tahmin, ödül, ilerleme, RPC ve backend değişmez.

## Geniş kart
- FR-001 Bugünkü görünüm: bölüm, ad, tahmin butonu (küçük karttaki büyüteçle) ya da durum, sağda perdeli tablo.
- FR-002 İlerleme tek parça bar ve yanında "3/9"; kare sayısı ne olursa olsun aynı. Kilitli bölümde bar yok (bugünkü gibi sadece "Locked").
- FR-003 Uzun ad en fazla 2 satır. Ad bilinince altında sanatçı.

## Küçük kart (72 pt)
- FR-010 Solda 50 pt'ye sığan tablo (perdeli), ortada ad (1 satır, "…") ve altında ince bar + "3/9", sağda yuvarlak büyüteç ve chevron. Bölüm yazısı yok.
- FR-011 Büyüteç: tahmin edilebiliyorsa sarı, tahmin penceresini açar. Hiç parça yoksa soluk, basınca mevcut "Open a tile to guess" bilgisi. Adı bilinen, tamamlanmış, kilitli bölümde ve "Learn the Basics"te yok.
- FR-012 Gövdeye (tablo dahil) basınca kart genişler. Dokunma alanları en az 44 pt.

## Kayma
- FR-020 Oyuncunun parmağıyla başlayan kaydırma (bıraktıktan sonraki süzülmesi dahil) başladığı yerden herhangi bir yöne 48 pt gidince kart küçülür. Programatik kaydırma ve kısa dokunuş küçültmez.
- FR-021 Elle genişletilen kart yeni bir parmak hareketine kadar geniş kalır: o sırada süren süzülme de küçültmez.
- FR-022 Kart listenin üstünde durur; listenin üst boşluğu hep geniş kart kadar (158 pt). Kart boyutu listeyi ve kaydırma konumunu değiştirmez.
- FR-022a Üst bardan kartın ortasına kadar harita zemin rengiyle kapalıdır: kartın üstündeki boşlukta harita görünmez. Örtü kartla birlikte küçülür, kartın altına taşmaz, dokunuşu geçirir.
- FR-023 Haritanın bütün hesapları (ortaya alma, adım penceresinin yeri, ortadaki bölüm) geniş kartın altında kalan alana göredir: adım hiçbir zaman geniş kartın altına getirilmez.
- FR-024 Kartın çevresindeki saydam alan dokunuşu geçirir.
- FR-025 Kart ortadaki bölümü gösterir; bölüm ancak sınır 32 pt geçilince değişir, içerik kısa solmayla gelir, kartın boyu değişmez.

## Animasyon
- FR-030 Küçülme 280 ms, genişleme 300 ms; tek bir ilerleme değeri yüksekliği, tabloyu, yazıları ve butonları birlikte sürer (Reanimated, UI thread). Kaydırma React'i her karede çizdirmez. "Hareketi azalt" açıksa geçiş anında.

## Yeni parça
- FR-040 Harita öne gelince kart genişler. Oyuncunun telefonda son gördüğünden fazla parça varsa kart önce eski hâlini gösterir, 0,45 sn sonra yeni parçaların perdesi birlikte kalkar, bar dolar, birkaç küçük yıldız parlar.
- FR-041 Son gösterilen parçalar telefonda, oyuncuya göre (MMKV). Oynamaya başladığı an yazılır: her parça bir kez. İlk kurulumda ya da bu güncellemede var olanlar sessizce yazılır.
- FR-042 Veri haritanın kendi verisi olduğu için internetsiz çözümde de çalışır. Kaydırmayı engellemez.
- FR-043 Tam ekran tablo açılacaksa (son parça) kapanana kadar bekler.

## Ad
- FR-050 Gerçek ad ve sanatçı sadece tahmin edilince ya da tamamlanınca; öncesinde erişilebilirlik etiketlerinde de yok.

## Kararlar
1. Oyunda tahmin sınırsız (ilk parçadan sonra). "Hak yok" durumu bu yüzden sadece hiç parça açılmamışken var; "yeni hak ne zaman" bilgisi de bugünkü "Open a tile to guess" metni.
2. Kartın dolu yüzü dokunuşu tutar: altında görünmeyen bir adım yanlışlıkla açılmasın.
3. "Learn the Basics" bitene kadar küçük kartta "Painting ?" yerine kendi adını taşır: bölüm yazısı gizlenince hangi bölüm olduğu anlaşılsın.
4. Küçük telefonda ve en büyük yazı ayarında taşmasın diye karttaki yazı en fazla 1,15 kat büyür (bugünkü sınır).
5. Başka sekmeden dönünce de kart geniş ("harita açılınca").
