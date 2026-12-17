# Feature Specification: Tablo kataloğu

**Feature Branch**: `026-painting-catalog` | **Created**: 2026-12-17 | **Status**: Done

## Özet
Haritaya elle tek tek tablo eklemek yerine, tablolar elle düzenlenen bir listeden (`assets/map/paintings.json`) otomatik kurulur: görsel Wikimedia Commons'tan indirilir, ızgaraya bölünür, section ve adımları açılır. İlk parti 30 ünlü tablo (heykel yok), seed'deki iki tablonun arkasına eklenir. Tablo sırası herkes için aynı; her adımdaki puzzle zaten oyuncunun seviyesine göre seçiliyor (`private.pick_puzzle`).

## Gereksinimler
- FR-001 Liste dizidir, sırası yolculuğun sırasıdır. Her tablo: `slug` (değişmez anahtar; tablo ve section id'leri bundan UUIDv5), İngilizce `title` (diğer JSON'larda anahtar), `artist`, `year`, `museum`, Commons dosya adı `image`, isteğe bağlı `grid`, Türkçe `tr.title`/`tr.artist`, dillere göre kabul edilen `answers` (en ve tr zorunlu).
- FR-002 Izgara: `grid` yoksa görselin oranından, kareler kareye yakın kalsın diye: en/boy 0,8–1,25 ise 3x3, daha dikse 4x3, daha yataysa 3x4. 4x4 (16) sadece listede açıkça istenirse; nadiren, çok kalabalık eserlerde.
- FR-003 `npm run painting:sync -- --target local|remote`: tabloyu, görünen başlıkları (en, tr) ve cevapları yazar (cevaplar tam listedekiler; iki dilde geçen cevap bir kez, ilk dilde). Haritada olmayan tablo için en sona section açar (adım türleri seed'deki gibi karışık, son adım final; final_bonus 9/12/16 kare için 50/75/100), görseli indirir (sadece kamu malı ya da CC0), keser, yükler ve section'ı ancak kareler yüklendikten sonra açar. Var olan section'ın yeri ve ızgarası değişmez. Tekrar çalıştırmak güvenli; `--reslice` kareleri yeniden keser.
- FR-004 İndirilen görseller `scripts/data/paintings/<slug>.jpg` içinde saklanır, push'lanmaz. Wikimedia'ya genel bir User-Agent ile, istekler arasında bekleyerek gidilir; yönlendirilen dosya adları izlenir.
- FR-005 Kapı, oda adı ve açıklama kendi dosyalarında kalır: yeni tabloların hepsinin kapısı şimdilik `section-default.png`; oda adları tabloyu ele vermeyen salon adları; açıklamalar sanat tarihi anlatır gibi, sade dille, en ve tr (iki eski tablonun lorem ipsum'u da değişti).

## İlk parti
Mona Lisa, Öpücük, Çığlık, Venüs'ün Doğuşu, Kaplumbağa Terbiyecisi, Gece Devriyesi, Ayçiçekleri, Son Akşam Yemeği, Halka Yol Gösteren Özgürlük, Sis Denizi Üzerindeki Gezgin, İzlenim Gün Doğumu, Alpleri Geçen Napolyon, Âdem'in Yaratılışı, La Grande Jatte, Elçiler, Fatih Sultan Mehmed Portresi, Karda Avcılar, Whistler'ın Annesi, 3 Mayıs 1808, Arnolfini Portresi, Atina Okulu (4x4), Kâğıt Oyuncuları, Medusa'nın Salı, Moulin de la Galette'te Dans, Salıncak, Başak Toplayan Kadınlar, Savaşçı Temeraire, Nedimeler (4x4), Uyuyan Çingene, Folies-Bergère'de Bir Bar. Sonuç: 8 tane 9'luk, 20 tane 12'lik, 2 tane 16'lık.

## Doğrulama
- Yerelde: script iki kez çalıştı (ikincisi hiçbir şey değiştirmedi), get_journey 32 section'ı oda adı, kapı ve ızgarayla döndü, başlık tahminden önce gizli. Tahmin eşleşmesi örnek cevaplarla denendi (Türkçe adlar, sanatçı adıyla birlikte; sanatçı adı tek başına kabul edilmiyor).
- Typecheck, jest.

## Açık sorular
1. Wikidata etiketleri vandalizme açık (bir tablonun İngilizce adı bozuk bulundu), bu yüzden başlık ve cevaplar elle yazıldı; yeni tablo eklemek hâlâ elle liste düzenlemek demek.
2. Bazı tablolarda çıplaklık var (Venüs'ün Doğuşu, Âdem'in Yaratılışı, Halka Yol Gösteren Özgürlük, Medusa'nın Salı). Mağaza yaş sınırı açısından sorun olursa değiştirilmeli.
3. Yeni ızgaralar (4x3, 3x4) cihazda görsel olarak kontrol edilmedi.
