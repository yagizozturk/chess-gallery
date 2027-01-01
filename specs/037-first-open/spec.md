# Feature Specification: İlk açılış

**Feature Branch**: `first-open` | **Created**: 2027-01-01 | **Status**: Uygulandı

## Özet
Yeni oyuncu seviyesini seçince haritayı değil, doğrudan ilk bulmacasını görür. Bu bulmacayı sunucu kolay ve tatmin edici olanlardan seçer. Çözünce "ilk parçan" der ve haritaya götürür. Yeni ekran, yeni animasyon yok.

## Metinler (sadece İngilizce)
- FR-001 Karşılama: "Solve chess puzzles.\nReveal masterpieces, piece by piece."
- FR-002 Seviye ekranının alt metni "Puzzles adapt to your skill as you play.", başlık ve Elo aralıkları aynı. Görünen adlar Beginner, Casual, Intermediate, Advanced, Expert; enum değerleri (beginner, easy, medium, hard, expert) aynı.
- FR-003 İlk yükleme hatası: "Couldn't load your journey" / "Check your connection and try again." / "Try Again". Cihazda gösterecek hiçbir şey yokken, hem bağlantı yokken hem de sunucu hatasında.

## İlk bulmaca doğrudan açılır
- FR-010 Seviye kaydedilince harita yerine ilk bulmaca açılır, bir kere. İşaret bellektedir: uygulama kapanırsa bir daha zorla açılmaz.
- FR-011 Oyuncu çıkarsa haritaya gider, arada sonuç ekranı gelmez.
- FR-012 Mevcut hesabıyla giriş yapan oyuncu haritaya gider: işareti sadece seviye kaydı koyar.
- FR-013 Yolculuk yüklenemezse FR-003'teki hata çıkar; "Try Again" başarılı olunca bulmaca açılır.

## İlk bulmacanın seçimi (sunucu)
- FR-020 Hiç bulmaca tamamlamamış oyuncunun sıradaki adımına kuralla seçilir. Bölüme sabit bulmaca bağlanmaz.
- FR-021 beginner, easy, medium: `checkmate` teması ve tek oyuncu hamlesi. hard, expert: iki oyuncu hamlesi.
- FR-022 Rating aralıkları `app_config.first_puzzle_rules`'ta, migration'sız değişir:

| Seviye | Başlangıç rating'i | Aralık | Hamle |
|---|---|---|---|
| beginner | 800 | 600–700 | 1, mat |
| easy | 1100 | 800–1050 | 1, mat |
| medium | 1400 | 1000–1300 | 1, mat |
| hard | 1700 | 1500–1650 | 2 |
| expert | 2000 | 1800–1950 | 2 |

- FR-023 Uygun olanların en popüler 50'sinden rastgele biri. Oyuncunun daha önce gördüğü bulmaca gelmez.
- FR-024 Uygun bulmaca yoksa mevcut seçim (`private.pick_puzzle`) çalışır.
- FR-025 Çevrimdışı paket aynı kuralı ilk adımına uygular, çünkü seviye kaydından hemen sonra iner ve ilk bulmacayı o da ayırabilir.

## İlk bulmacada
- FR-030 Balonda "Let's uncover your first masterpiece!". Bu yazı dururken Master konuşmaz, rakibin ilk hamlesi ses çıkarmaz, haritanın açılış sesi çalmaz ve oyun yazıları (CHECK! gibi) yerine geçmez.
- FR-031 Sonuç: "Your first piece!" ve "Solve puzzles to reveal the entire painting.". Tek buton haritaya götürür.
- FR-032 Bu çözümden sonra gün serisi, hatasız seri, unvan, hesap kaydetme ve puan isteme ekranı çıkmaz. Seri, fırça ve rating sunucuda normal işler.

## Diğer
- FR-040 Splash, uygulama nereye gideceğini bildiği anda solar; en az süre ve Lisa'nın hamlesini bekleme yok.
- FR-041 PostHog: `first_puzzle_started`, `first_puzzle_solved`, `first_puzzle_quit`, hepsi `level` ile.

## Kararlar
1. "İlk bulmaca" = oyuncunun hiç çözülmüş adımı yokken açılan bulmaca. Bırakıp haritadan tekrar açarsa yine ilk bulmacadır: kural, balon ve "Your first piece!" yine geçerli.
2. Balondaki yazı oyuncunun sırası geldikten 3,5 sn sonra ya da ilk hamlede (ipucunda) yerini normal duruma ("White to play") bırakır: oyuncu hangi tarafı oynadığını bilmeli.
3. Sonuçta tablo ekranda kalır; boya tüpü, üç çubuk, unvan yolu ve "Play again" bu seferlik yok. "Entire painting" yazısı tablonun yanında anlamlı.
4. Kazanma sesi bu ekranda parça açılırken çalar (normalde tüp dolarken).
5. Lisa splash'te artık hamle yapmaz, sadece nefes alır: splash beklemeden kapandığı için hamle yarıda kesilirdi. Hamlesini karşılama ekranında, splash kalkınca oynar.
6. Haritanın açılış sesi, ilk bulmacadan haritaya ilk dönüşte çalar.
7. Hesap kaydetme ve puan isteme zaten ilk biten tabloyla gelir, tek parçayla gelmez; bu kural onlar için ek kod gerektirmez.
8. Kural 1.0 oyuncusuna da uygulanır: sunucudadır, RPC'lerin adı, parametresi ve cevabı değişmez.
