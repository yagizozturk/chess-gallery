# Feature Specification: Tablo ekranları

**Feature Branch**: `032-painting-screens` | **Created**: 2026-12-22 | **Status**: Implemented (cihazda bakılacaklar: plan.md sonu)

## Özet
Tablonun gösterildiği ekranlar yeniden tasarlanır (referans: kullanıcının verdiği 3 ekranlık görsel ve
`assets/gallery` içindeki SVG'ler): Galeri'deki tablo detayı tam ekran olur, tablonun açıldığı an müze
havasında bir "Tablo açıldı!" ekranına döner, "Tablo hakkında" alt paneli yerine tam ekran bir "Tablonun
hikâyesi" gelir. Oyuncular uzun paragrafı okumadığı için açıklamanın yerini tablo başına 2-3 kısa,
başlıklı sanat tarihi bilgisi (bilgi maddesi) alır. Renk, yazı ve butonlar uygulamanın mevcut koyu
temasından gelir; görseldeki tablolar temsilidir, uygulama kendi tablo görsellerini gösterir.

## Clarifications

### Session 2026-12-22
- Q: Bilgi maddeleri çevrimdışı pakete girsin mi? → A: Hayır. Tablo adı gibi: çevrimdışında biten tablonun maddeleri senkrondan sonra gelir. Zaten açılmış tabloların maddeleri kayıtlı journey ile çevrimdışında da görünür.
- Q: Haritada final tablosuna kazanma anı dışında basınca hangi tasarım? → A: Aynı ekran, duruma göre. Açılmış tablo: Ekran 2 düzeni, "SEVİYE N", "Tablo açıldı!" başlığı ve konfeti yok; Keşfet ve Devam et var. Açılmamış tablo: aynı düzen, plakette "Tablo ?" ve "k/N kare açık", Keşfet yok, sadece Devam et.
- Q: Galeri'de kilitli tablo tam ekran mı? → A: Hayır, bugünkü popup kalır. Sadece açılmış tablonun detayı tam ekran olur.

### Revizyon 2026-12-22 (cihazda bakıldıktan sonra, kullanıcı geri bildirimi)
- "SEVİYE N" biraz yukarı alınır; ilk ekranda kadife ip tamamen görünür.
- "Tabloyu keşfet" butonu ve haritadan açılan ayrı "Tablonun hikâyesi" ekranı kalkar: bilgi kartı Ekran 2'de ipin altındadır, kaydırınca görünür. Altta sadece "Devam et".
- Bütün yazılar sanat tarihi önemi açısından yeniden değerlendirilir ve maddeleştirilir: her tabloda sırayla 1) tabloda neye bakmalı, 2) hikâyesi ya da tekniği, 3) sanat tarihindeki yeri. Zayıf (salt ilginç bilgi, boş övgü) maddeler doğrulanmış olanlarla değiştirilir.
- Kart daha maddesel: her maddenin türüne göre ikonu (göz, parşömen, fırça, madalya), küçük tür etiketi, renkli başlık ve kısa metin. Türü veritabanında da tutulur (`painting_facts.kind`, ekleme migration'ı).
- Uzun açıklamalar da (`painting_descriptions`) madde madde yazılır: yayındaki eski sürüm de maddeleri görür; yeni sürümde maddesi olmayan tablonun kartı açıklamayı satır satır madde olarak gösterir.

## Kullanıcı hikâyeleri

### 1. Galeride açılmış bir tabloya bakmak (P1)
Oyuncu Galeri'de açılmış bir tabloya basar. Tam ekran açılır: üstte kapat ve ortada "Galerim", altında
arkasından yumuşak bir ışık vuran altın çerçeveli tablo, adı, "Ressam · yıl", müze ikonuyla müze ve
şehir. Altında üç kısa, renkli başlıklı bilgi. En altta sabit "Galeriye dön".

**Kabul**:
1. Açılmış tablo tam ekran açılır; kapat ve "Galeriye dön" galeriye döner.
2. Tablo kendi en-boy oranıyla, kırpılmadan görünür; dikey ve yatay tablo sığar.
3. Bilgi kartında tablonun 2-3 maddesi sırayla yeşil, sarı, lila başlıkla, aralarında ince çizgiyle görünür.
4. Maddesi olmayan tabloda kartta mevcut açıklama görünür; o da yoksa kart hiç görünmez.
5. Kalp/beğeni yoktur; başlık ortadadır.

### 2. Tablonun açıldığı an (P1)
Oyuncu tabloyu doğru tahmin eder ya da son kareyi açar. Ekran açılır: üstte kapat ve Paylaş, defne
yaprakları arasında "SEVİYE N", altında "Tablo açıldı!". Yukarıdan ışık vurur, yıldızlar parlar, altın
çerçeveli tablonun örtüleri kalkar, konfeti patlar, zafer sesi çalar. Altında krem bir plakette tablonun
adı ve "Ressam · yıl", altında müze, onun altında kadife ip ve altın direkler. Kaydırınca ipin altında
bilgi kartı. Altta sabit "Devam et" haritaya döner.

**Kabul**:
1. Örtülerin kalkması, konfeti ve sesler bugünkü gibi olur; eski yeşil kaide yoktur.
2. "Devam et" ve kapat, bugünkü kapatma akışının aynısını yapar (değerlendirme isteği, hesap hatırlatıcısı, toast).
3. Bilgi kartı ipin altında, örtüler kalkınca görünür; ilk ekranda ip tamamen görünür, kart kaydırınca okunur.
4. Paylaş sadece kazanma anında görünür (bugünkü gibi).

### 3. Tablonun hikâyesi (revizyonla kalktı)
Ayrı ekran yok: aynı bilgi kartı Ekran 2'de ipin altında (kaydırınca) ve Galeri'de. Kart iki yerde aynı
bileşen, aynı kurallarla (madde → açıklama → hiçbiri).

### 4. İçerik ve gizlilik (P1)
Bilgi maddeleri tablo adı gibi korunur: tablo açılmadan (tamamlanmadan ya da doğru tahmin edilmeden)
istemciye gitmez, yoksa tahmin oyunu bozulur.

**Kabul**:
1. Açılmamış tablo için hiçbir yanıtta madde yoktur.
2. Uygulamanın yayındaki eski sürümü eskisi gibi çalışır (açıklama ve mevcut alanlar değişmez).

## Gereksinimler
- **FR-001** Tablo başına dil başına (tr, en) sıralı 2-3 madde. Madde = başlık (≤ 28 karakter) + metin (≤ 110 karakter, en fazla 2 kısa cümle). Karakter sınırları ve 3 madde sınırı veritabanında da denetlenir.
- **FR-002** Maddeler oyuncunun dilinde gelir; yoksa İngilizce, o da yoksa hiç. Sadece açılmış tabloya eklenir.
- **FR-003** Değişiklik yalnızca ekleme yapar: mevcut açıklama ve yanıt alanları silinmez, değişmez.
- **FR-004** Bilgi kartı: maddeler → yoksa açıklama (satır satır madde) → yoksa kart yok. Her madde: türünün ikonu (Yakından bak / Hikâyesi / Nasıl yapıldı / Sanat tarihindeki yeri), küçük tür etiketi, başlık, metin. Renkler sırayla yeşil, sarı, lila.
- **FR-005** Yıl yaklaşıksa dile göre "c. 1665" / "y. 1665" görünür.
- **FR-006** Üç ekranda tablo özgün oranında, kırpılmadan; küçük ekranda içerik kayar, alt buton sabit kalır, hiçbir metin yarıda kesilmez (iPhone SE, büyük yazı boyutu).
- **FR-007** "Hareketi azalt" açıkken ışık/yıldız/ip hareketsizdir, ekran geçişleri sadece solar; konfeti bugünkü kurallara uyar.
- **FR-008** Bütün metinler i18n'den gelir (tr, en).
- **FR-009** Mevcut bütün tablolar için tr ve en maddeler yazılır; her tabloda sırayla "tabloda neye bakmalı", hikâye ya da teknik, "sanat tarihindeki yeri" (en az bir look ve bir matters zorunlu). Her bilgi güvenilir bir kaynakla (öncelikle müze sayfası) doğrulanır; `facts-review.md` kaynak linkleriyle listeler.
- **FR-010** Maddeler çevrimdışı pakete girmez (tablo adı gibi). Çevrimdışında biten tablo senkrondan önce "Tablo ?" ve kartsız görünür; zaten açılmış tablolar kayıtlı journey'den maddeleriyle görünür.
- **FR-011** Haritada final tablosuna kazanma anı dışında basınca Ekran 2 düzeni açılır: açılmış tabloda "SEVİYE N", plaket, müze, ip ve altında bilgi kartı ("Tablo açıldı!" ve konfeti yok); açılmamış tabloda plakette "Tablo ?" ve "k/N kare açık", kart yok. Altta her zaman sadece "Devam et".
- **FR-013** Uzun açıklamalar (`painting_descriptions`) madde madde: her satır bir madde, aynı doğrulanmış içerikten.
- **FR-012** Galeri'de kilitli tablo bugünkü popup'ta kalır; sadece açılmış tablonun detayı tam ekrandır.

## Key Entities
- **Bilgi maddesi**: tablo, dil, sıra (1-3), tür (look, story, technique, matters), başlık, metin. Tablo adı gibi gizli; sadece açılmış tabloyla gelir.

## Başarı kriterleri
- **SC-001** Bir tablonun bütün bilgisi ekranda kaydırmadan ya da en fazla bir kaydırmayla okunur (iPhone 15'te varsayılan yazı boyutu).
- **SC-002** Mevcut 32 tablonun hepsinde tr ve en, 2-3 madde var; her maddenin kaynağı `facts-review.md`'de.
- **SC-003** Açılmamış tablolar için hiçbir yanıtta madde dönmez (otomatik testle doğrulanır).
- **SC-004** iPhone SE'de en büyük yazı boyutunda hiçbir metin kesilmez, alt buton her zaman görünür.

## Varsayımlar
- Tam görsel (full.webp) kırpılmadan saklanıyor (`scripts/lib/slice.ts` `fit: inside`), genişlik/yükseklik veritabanında; kırpılmış görsel sorunu yok.
- "SEVİYE N" haritadaki sıra numarasıdır (bugünkü kaide yazısı).
- Kart ve buton renkleri mevcut temadan; defne, ışık, ip, plaket, müze ikonu `assets/gallery` SVG'lerinden.
