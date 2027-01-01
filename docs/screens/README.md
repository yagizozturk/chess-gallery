# Ekran haritası

Uygulamadaki bütün ekranlar, pencereler ve önemli durumlar. Görüntüler Türkçe, iPhone 17 Pro simülatöründen ve sadece yerel Supabase ile çekildi. Her klasördeki `_akis.png`, o akışın bütün ekranlarını soldan sağa, altında adlarıyla gösterir (Freeform'a bunu sürükle).

- [Yenilemek](#yenilemek)
- [Genel harita](#genel-harita)
- [1. İlk açılış](#1-ilk-açılış) · [2. Harita](#2-harita) · [3. Puzzle](#3-puzzle) · [4. Sonuç](#4-sonuç) · [5. Tablo](#5-tablo) · [6. Galerim](#6-galerim) · [7. Sıralama](#7-sıralama) · [8. Profil](#8-profil) · [10. Dersler](#10-dersler)
- [Otomatik ulaşılamayanlar](#otomatik-ulaşılamayanlar)

## Yenilemek

```sh
npm run screens                         # hepsi
npm run screens -- 03-puzzle 04-sonuc   # sadece bu akışlar
npm run screens -- --no-build           # uygulama değişmediyse, derlemeden
```

Gerekenler: Docker (açık), Xcode, `ios/` klasörü (`npx expo prebuild -p ios`), internet, Java 17 (`brew install openjdk@17`) ve [Maestro](https://docs.maestro.dev) (2.14.0 ile denendi).

Komut kendi yerel Supabase'ini (`chess-gallery-screens`, port 564xx) ve kendi simülatörünü ("Chess Gallery Screens") açar, uygulamayı ona göre derler, akışları gezer, bitince ikisini de kapatır; verisi bir sonraki çalıştırmaya kadar durur. Bulut adresi içeren bir derlemeyi kurmaz. Günlük yerel Supabase'ine dokunmaz. Bir akış başarısız olursa bir kere daha dener, yine olmazsa eski görüntülerini bırakır ve sonunda söyler.

| Ne | Nerede |
| --- | --- |
| Akışlar (Maestro) | `scripts/screens/flows/*.yaml` |
| Ekran adları ve sırası | `scripts/screens/names.ts` |
| Oyuncuyu istenen duruma getirme (fırça, seri, çözülen adım) | `scripts/screens/players.ts` |
| Hata, gecikme ve kısa anların görüntüsü | `scripts/screens/proxy.ts` |

Yeni ekran eklemek: akışa bir `takeScreenshot`, `names.ts`'e bir satır, bu dosyaya bir satır.

## Genel harita

```mermaid
flowchart LR
  acilis([Açılış]) --> yukleme{Oyuncu hazır mı?}
  yukleme -- "ilk kez" --> karsilama[Karşılama]
  yukleme -- "var" --> harita
  yukleme -- "hata" --> hata[Bağlantı hatası]
  hata -- "Tekrar dene" --> yukleme
  karsilama --> seviye[Seviye seçimi] -- "ilk bulmaca" --> puzzle
  seviye -- "New to chess: ilk ders" --> ders[Ders] --> harita

  subgraph sekmeler [Alt sekmeler]
    harita[Harita]
    galeri[Galerim]
    siralama[Sıralama]
    profil[Profil]
  end

  harita --> adim[Adım penceresi] --> puzzle[Puzzle] --> sonuc[Sonuç]
  harita --> dersp[Ders penceresi] --> ders
  sonuc --> kutlama[Unvan / seri ekranları] --> harita
  sonuc --> harita
  harita --> tahmin[Tahmin penceresi] --> tablo[Tablo görüntüleyici] --> harita
  galeri --> detay[Tablo detayı]
  galeri --> kilitli[Kilitli tablo] --> harita
  profil --> taslar[Taşlar]
  profil --> lisanslar[Lisanslar]
  profil -- "çıkış / hesap silme" --> karsilama
```

## 1. İlk açılış

![İlk açılış](01-onboarding/_akis.png)

| Görüntü | Ne işe yarar | Nereden gelinir | Nereye gidilir |
| --- | --- | --- | --- |
| [Açılış](01-onboarding/01-acilis.png) | Logo ve Lisa, uygulama hazır olana kadar | Uygulamayı açınca | Karşılama ya da Harita (kendiliğinden) |
| [Karşılama](01-onboarding/02-karsilama.png) | Oyunu tanıtır | Açılış, çıkış yapma, hesap silme | Seviye seçimi, Hesapla giriş |
| [Hesapla giriş](01-onboarding/03-hesapla-giris.png) | Kayıtlı hesapla devam | "Zaten hesabım var" | Harita (hesap bulunursa), Seviye seçimi (bulunmazsa), "Vazgeç" ile Karşılama |
| [Seviye seçimi](01-onboarding/04-seviye-secimi.png) | Başlangıç seviyesi, buton kapalı | "Başla" | Seviye seçildi, geri butonu |
| [Seviye seçildi](01-onboarding/05-seviye-secildi.png) | Buton açık | Bir seviyeye dokununca | İlk bulmaca (bir kere; "New to chess" seçilirse [ilk ders](#10-dersler)), sonra Harita |
| [Seviye kaydedilemedi](01-onboarding/06-seviye-kayit-hatasi.png) | Hata, butonun üstünde | "Devam", bağlantı kesikse | "Tekrar dene" |
| [İlk açılışta bağlantı hatası](01-onboarding/07-ilk-acilis-hatasi.png) | Oyuncu oluşturulamadı | Açılış | "Tekrar dene" |

```mermaid
flowchart LR
  A([Açılış]) --> K[Karşılama]
  A -- "hata" --> H[Bağlantı hatası] -- "Tekrar dene" --> A
  K -- "Zaten hesabım var" --> G[Hesapla giriş] -- "Vazgeç" --> K
  K -- "Başla" --> S[Seviye seçimi] --> D[Seviye seçildi]
  S -- "geri" --> K
  D -- "Devam" --> P[İlk bulmaca] -- "çözünce ya da bırakınca" --> M[Harita]
  D -- "hata" --> E[Kaydedilemedi] -- "Tekrar dene" --> P
  G -- "hesap bulundu" --> M
  G -- "yolculuk yok" --> S
```

## 2. Harita

![Harita](02-harita/_akis.png)

| Görüntü | Ne işe yarar | Nereden gelinir | Nereye gidilir |
| --- | --- | --- | --- |
| [İlk harita](02-harita/01-ilk-harita.png) | Hiç adım çözülmemiş, tahmin kapalı | Seviye seçimi | Adım penceresi, sekmeler |
| [Devam eden harita](02-harita/02-devam-eden-harita.png) | Kaldığı adım altın buton | Açılış, Puzzle, "Harita" sekmesi | Adım penceresi, Tahmin penceresi, Açılmamış tablo |
| [Adım penceresi](02-harita/03-adim-penceresi.png) | Puzzle'ın teması ve sırası | Altın adım | "Başla" ile Puzzle, dışına dokununca Harita |
| [Bildirim: çözülmüş adım](02-harita/04-cozulmus-adim-bildirimi.png) | Bu adım tekrar açılmaz | Tikli adım | Kendiliğinden kapanır |
| [Bildirim: sırası gelmemiş adım](02-harita/05-siradaki-olmayan-adim-bildirimi.png) | Önce öncekiler | Gri adım | Kendiliğinden kapanır |
| [Açılmamış tablo](02-harita/06-acilmamis-tablo.png) | Şimdiye kadar açılan kareler, tam ekran | Üst banttaki küçük tablo | Harita |
| [İki bölümün arası](02-harita/07-bolum-gecisi.png) | Yukarı kaydırınca sonraki oda | Harita | Ok butonu kaldığı adıma döndürür |
| [Kilitli bölüm](02-harita/08-kilitli-bolum.png) | Adımlar gri, ad gizli | Yukarı kaydırınca | Ok butonu |
| [Bildirim: kilitli bölüm](02-harita/09-kilitli-bolum-bildirimi.png) | Önceki tabloyu bitir ya da tahmin et | Kilitli bölümün adımı | Kendiliğinden kapanır |
| [Yükleniyor](02-harita/10-yukleniyor.png) | Harita gelene kadar | Açılış | Harita |
| [Harita yüklenemedi](02-harita/11-harita-hatasi.png) | Bağlantı hatası | Açılış | "Tekrar dene" |
| [Boş harita](02-harita/12-bos-harita.png) | Yayında hiç tablo yok | Açılış | "Tekrar dene", sekmeler |

```mermaid
flowchart LR
  M[Harita] -- "altın adım" --> P[Adım penceresi] -- "Başla" --> Z[Puzzle]
  P -- "dışına dokun" --> M
  M -- "çözülmüş, sırasız ya da kilitli adım" --> B([Bildirim]) --> M
  M -- "küçük tablo" --> T[Açılmamış tablo] -- "Devam et" --> M
  M -- "yukarı kaydır" --> K[Kilitli bölüm] -- "ok butonu" --> M
  Y[Yükleniyor] --> M
  Y --> H[Harita yüklenemedi] -- "Tekrar dene" --> Y
  Y --> O[Boş harita] -- "Tekrar dene" --> Y
```

## 3. Puzzle

![Puzzle](03-puzzle/_akis.png)

| Görüntü | Ne işe yarar | Nereden gelinir | Nereye gidilir |
| --- | --- | --- | --- |
| [Tahta hazırlanıyor](03-puzzle/01-tahta-hazirlaniyor.png) | Puzzle sunucudan geliyor | Adım penceresi, "Tekrar oyna" | Oyuncunun sırası |
| [Oyuncunun sırası](03-puzzle/02-oyuncunun-sirasi.png) | Rakip oynadı, sıra oyuncuda | Rakibin hamlesi | Hamle, ipucu, geri |
| [Taş seçili](03-puzzle/03-tas-secili.png) | Gidebileceği kareler | Taşa dokununca | Hamle |
| [İlk ipucu](03-puzzle/04-ilk-ipucu.png) | Oynanacak taşı gösterir, fırça yarıya iner | "İpucu" | Hamle, ikinci ipucu |
| [İkinci ipucu](03-puzzle/05-ikinci-ipucu.png) | Hedef kare için, fırça 0 | "İpucu" | Hamle |
| [Doğru hamle](03-puzzle/06-dogru-hamle.png) | Tahta efektleri | Hamle | Sonraki hamle ya da kutlama |
| [Çözüm kutlaması](03-puzzle/07-cozum-kutlamasi.png) | Kısa kutlama, dokununca atlanır | Son hamle | Sonuç |
| [Yanlış hamle](03-puzzle/08-yanlis-hamle.png) | Hamle geri alınır | Hamle | Oyuncunun sırası |
| [Vazgeçme uyarısı](03-puzzle/09-vazgecme-uyarisi.png) | Kaybedilecek fırçayı söyler | Geri butonu | "Vazgeç" ile Sonuç, "Oynamaya devam et" |
| [Uzun süre hamle yok](03-puzzle/10-uzun-sure-hamle-yok.png) | 10 dakika sonra aynı puzzle baştan başlar. **Şu an "Rakip oynuyor…"da takılıyor.** | Geç gelen hamle | Geri butonu |
| [Terfi seçimi](03-puzzle/11-terfi-secimi.png) | Piyonun yeni taşı | Piyon son sıraya gelince | Hamle |
| [Sonuç kaydedilemedi](03-puzzle/12-kayit-hatasi.png) | Çözüm sunucuya gitmedi | Son hamle | "Tekrar dene" ile Sonuç |
| [Puzzle yüklenemedi](03-puzzle/13-puzzle-yuklenemedi.png) | Puzzle gelmedi | Adım penceresi | "Tekrar dene", "Geri" ile Harita |

```mermaid
flowchart LR
  A[Adım penceresi] --> H[Tahta hazırlanıyor] --> S[Oyuncunun sırası]
  H -- "hata" --> Y[Puzzle yüklenemedi] -- "Geri" --> M[Harita]
  Y -- "Tekrar dene" --> H
  S -- "İpucu" --> I[İpucu] --> S
  S -- "yanlış" --> X[Yanlış hamle] --> S
  S -- "piyon son sırada" --> T[Terfi seçimi] --> D
  S -- "doğru" --> D[Doğru hamle] -- "rakip oynar" --> S
  D -- "son hamle" --> C[Çözüm kutlaması] --> R[Sonuç]
  C -- "kayıt hatası" --> E[Kaydedilemedi] -- "Tekrar dene" --> R
  S -- "geri" --> V[Vazgeçme uyarısı] -- "Vazgeç" --> R
  V -- "Oynamaya devam et" --> S
  V -- "Vazgeç, kaybedecek fırça yoksa" --> M
```

## 4. Sonuç

![Sonuç](04-sonuc/_akis.png)

| Görüntü | Ne işe yarar | Nereden gelinir | Nereye gidilir |
| --- | --- | --- | --- |
| [Açılan kare](04-sonuc/01-acilan-kare.png) | Tablo ve yeni açılan parça, ilk saniyeler | İlk çözüm | Boya tüpü (kendiliğinden) |
| [Kazanç: başyapıt](04-sonuc/02-basyapit.png) | Üç çubuk da dolu | Hatasız, hızlı, serili çözüm | "Devam", "Tekrar oyna" |
| [Tekrar çözüm](04-sonuc/03-tekrar-cozum.png) | Fırça kazandırmaz | "Tekrar oyna" | "Devam", "Tekrar oyna" |
| [Kazanç: ipucuyla](04-sonuc/04-ipucuyla-cozum.png) | Yarım fırça | Bir ipucuyla çözüm | "Devam", "Tekrar oyna" |
| [Kayıp: hatalı çözüm](04-sonuc/05-hatali-cozum-kayip.png) | Fırça eksilir, parça yine açılır | Yanlış hamleden sonra çözüm | "Devam", "Tekrar oyna" |
| [Kayıp: vazgeçildi](04-sonuc/06-vazgecildi-kayip.png) | Fırça eksilir, parça açılmaz | Vazgeçme uyarısı | "Devam", "Tekrar oyna" |
| [Kademe atladı](04-sonuc/07-kademe-atladi.png) | Tüp dolar, boşalır | Eşiği geçen çözüm | Unvan yolu (kendiliğinden) |
| [Kademe atladı: unvan yolu](04-sonuc/08-kademe-atladi-unvan-yolu.png) | İşaret yeni kademeye tırmanır | Kademe atlama, tüpe dokunma | "Devam" |
| [Yeni unvan](04-sonuc/09-yeni-unvan.png) | Tam ekran kutlama | Yeni unvanda "Devam" | Seri ekranları ya da Harita |
| [Gün serisi](04-sonuc/10-gun-serisi.png) | Günün ilk çözümü | Sonuçta "Devam" | Harita |
| [Puzzle serisi](04-sonuc/11-puzzle-serisi.png) | 3, 5, 10… hatasız çözüm | Sonuçta "Devam" | Harita |

```mermaid
flowchart LR
  P[Puzzle] -- "ilk çözüm" --> K[Açılan kare] --> T[Boya tüpü: kazanç ya da kayıp]
  P -- "tekrar ya da vazgeçme" --> T
  T -- "kademe atladı" --> U[Unvan yolu]
  T -- "Tekrar oyna" --> P
  T -- "Devam" --> Q{Kutlanacak bir şey var mı?}
  U -- "Devam" --> Q
  Q -- "yeni unvan" --> Y[Yeni unvan] --> S{Seri?}
  Q -- "sadece seri" --> S
  S -- "günün ilk çözümü" --> G[Gün serisi] --> M[Harita]
  S -- "3, 5, 10… hatasız" --> Z[Puzzle serisi] --> M
  S -- "yok" --> M
  Q -- "yok" --> M
```

## 5. Tablo

![Tablo](05-tablo/_akis.png)

| Görüntü | Ne işe yarar | Nereden gelinir | Nereye gidilir |
| --- | --- | --- | --- |
| [Bildirim: tahmin edebilirsin](05-tablo/01-tahmin-bildirimi.png) | 4. kare açılınca bir kere | Sonuç → Harita | Kendiliğinden kapanır |
| [Tahmin penceresi](05-tablo/02-tahmin-penceresi.png) | Tablonun adını yazma | "Tabloyu Tahmin Et" | Tahmin, çarpı ile Harita |
| [Yanlış tahmin](05-tablo/03-yanlis-tahmin.png) | Tahmin sınırsız | Tahmin | Yeniden tahmin |
| [Tahmin gönderilemedi](05-tablo/04-tahmin-hatasi.png) | Bağlantı hatası | Tahmin | "Tekrar dene" |
| [Doğru tahmin](05-tablo/05-dogru-tahmin.png) | Konfeti, tablo tam ekran | Tahmin | Tablo açıldı |
| [Tablo açıldı (tahminle)](05-tablo/06-tablo-acildi.png) | Tablo, ressam, müze | Doğru tahmin | "Devam et", "Paylaş", aşağıda bilgi kartı |
| [Bilgi kartı](05-tablo/07-bilgi-karti.png) | Tablo hakkında üç kısa madde | Aşağı kaydırınca | "Devam et" |
| [Paylaşım](05-tablo/08-paylasim.png) | iPhone'un paylaşma menüsü | "Paylaş" | Tablo açıldı |
| [Koleksiyonunu kaydet](05-tablo/09-koleksiyonunu-kaydet.png) | Misafire 1., 3. ve 10. tabloda | Tablo kapanınca, Harita | "Şimdi değil" ya da hesap bağlama |
| [Bölümün son adımı](05-tablo/10-son-adim.png) | Tablonun köşesindeki adım | Harita | Son adım penceresi |
| [Son adım penceresi](05-tablo/11-son-adim-penceresi.png) | Diğer adımlarla aynı | Son adım | Puzzle |
| [Tablo açıldı (son adımla)](05-tablo/12-son-adimla-acildi.png) | Tahmin etmeden bitirince | Sonuçta "Devam" | "Devam et", "Paylaş" |
| [Değerlendirme isteği](05-tablo/13-degerlendirme-istegi.png) | App Store'un kendi penceresi | Kazanılan tablo kapanınca, Harita | Harita |

```mermaid
flowchart LR
  S[Sonuç] -- "4. kare" --> B([Bildirim]) --> M[Harita]
  M -- "Tabloyu Tahmin Et" --> T[Tahmin penceresi]
  T -- "yanlış ya da hata" --> T
  T -- "doğru" --> A[Tablo açıldı]
  M -- "son adım" --> P[Puzzle] --> S
  S -- "son kare" --> A
  A -- "kaydır" --> I[Bilgi kartı]
  A -- "Paylaş" --> H[Paylaşım] --> A
  A -- "Devam et" --> Q{Sıradaki istek}
  Q -- "misafir, 1/3/10. tablo" --> K[Koleksiyonunu kaydet] --> M
  Q -- "koşullar uygunsa" --> D[Değerlendirme isteği] --> M
  Q -- "yok" --> M
```

## 6. Galerim

![Galerim](06-galeri/_akis.png)

| Görüntü | Ne işe yarar | Nereden gelinir | Nereye gidilir |
| --- | --- | --- | --- |
| [Hepsi kilitli](06-galeri/01-ilk-galeri.png) | Yeni oyuncunun galerisi | "Galerim" sekmesi | Kilitli tablo, filtreler |
| [Açık tablo yok](06-galeri/02-acik-tablo-yok.png) | Boş durum | "Açık" filtresi | Filtreler |
| [Galeri](06-galeri/03-galeri.png) | Açık ve kilitli tablolar | "Galerim" sekmesi | Tablo detayı, Kilitli tablo |
| [Tablo detayı](06-galeri/04-tablo-detayi.png) | Açılmış tablo, tam ekran | Açık tablo | "Galeriye Dön" |
| [Tablo detayı: bilgi](06-galeri/05-tablo-detayi-bilgi.png) | Üç kısa madde | Aşağı kaydırınca | "Galeriye Dön" |
| [Kilitli tablo](06-galeri/06-kilitli-tablo.png) | Çözülen puzzle sayısı | Kilitli tablo | "Yolculuğa Devam" ile Harita |
| [Kilitli tablo kalmadı](06-galeri/07-kilitli-tablo-kalmadi.png) | Hepsi açılmış | "Kilitli" filtresi | Filtreler |
| [Galeri yüklenemedi](06-galeri/08-galeri-hatasi.png) | Bağlantı hatası | "Galerim" sekmesi | "Tekrar dene" |

```mermaid
flowchart LR
  G[Galeri] -- "açık tablo" --> D[Tablo detayı] -- "Galeriye Dön" --> G
  G -- "kilitli tablo" --> K[Kilitli tablo] -- "çarpı" --> G
  K -- "Yolculuğa Devam" --> M[Harita]
  G -- "Açık / Kilitli filtresi" --> B[Boş liste] --> G
  G -- "hata" --> H[Galeri yüklenemedi] -- "Tekrar dene" --> G
```

## 7. Sıralama

![Sıralama](07-siralama/_akis.png)

| Görüntü | Ne işe yarar | Nereden gelinir | Nereye gidilir |
| --- | --- | --- | --- |
| [Haftalık](07-siralama/01-haftalik.png) | Bu haftanın fırçaları, pazartesi sıfırlanır | "Sıralama" sekmesi | Tüm zamanlar |
| [Haftalık, devamı](07-siralama/02-haftalik-devami.png) | Kendi satırı altta sabit | Aşağı kaydırınca | |
| [Tüm zamanlar](07-siralama/03-tum-zamanlar.png) | Toplam fırça | Üstteki seçici | Haftalık |
| [Boş hafta](07-siralama/04-bos-hafta.png) | Bu hafta kimse fırça kazanmamış | "Sıralama" sekmesi | Tüm zamanlar |
| [Sıralama yüklenemedi](07-siralama/05-siralama-hatasi.png) | Bağlantı hatası | "Sıralama" sekmesi | "Tekrar dene" |

```mermaid
flowchart LR
  H[Haftalık] <--> T[Tüm zamanlar]
  H -- "kimse yok" --> B[Boş hafta]
  H -- "hata" --> E[Yüklenemedi] -- "Tekrar dene" --> H
```

## 8. Profil

![Profil](08-profil/_akis.png)

| Görüntü | Ne işe yarar | Nereden gelinir | Nereye gidilir |
| --- | --- | --- | --- |
| [Profil](08-profil/01-profil.png) | Ziyaretçi kartı ve unvan, unvan yolu kapalı | "Profil" sekmesi | Aşağıdaki bütün kartlar |
| [Unvan yolu ve istatistikler](08-profil/02-unvan-yolu-ve-istatistikler.png) | 7 unvan, gün serisi, fırça | Unvan kartına dokununca | Gün serisi, karta dokununca yol kapanır |
| [Gün serisi (tekrar)](08-profil/03-gun-serisi-tekrar.png) | Günlük ekranı oyuncunun bu haftasıyla yeniden izletir | "Gün serisi" kartı (seri varsa) | "Devam" ile Profil |
| [Hesap ve kullanıcı adı](08-profil/04-hesap-ve-kullanici-adi.png) | Misafirin hesabını bağlaması | Aşağı kaydırınca | Apple / Google penceresi |
| [Ayarlar: sesler](08-profil/05-ayarlar.png) | Oyun ve karakter sesi | Aşağı kaydırınca | |
| [Ayarlar: tahta ve taşlar](08-profil/06-ayarlar-tahta-ve-taslar.png) | Kare adları, tahta rengi, taşlar | Aşağı kaydırınca | Taşlar |
| [Taşlar](08-profil/07-taslar.png) | Taş seti seçimi | "Taşlar" kartı | Geri butonu |
| [Ayarların sonu](08-profil/08-ayarlar-sonu.png) | Efektler, gizlilik, lisanslar, hesap silme | Aşağı kaydırınca | Lisanslar, Hesap silme uyarısı |
| [Lisanslar](08-profil/09-lisanslar.png) | Kullanılan eserler ve yazılımlar | "Lisanslar" kartı | Lisans metni, geri butonu |
| [Lisans metni](08-profil/10-lisans-metni.png) | Satır yerinde açılır | Bir satıra dokununca | Aynı satır kapatır |
| [Ad değiştirme](08-profil/11-ad-degistirme.png) | Kullanıcı adı alanı, "Kaydet" klavyenin üstünde | Karttaki isim | "Kaydet" |
| [Ad alınmış](08-profil/12-ad-alinmis.png) | Başka biri kullanıyor | Kaydetme | Yeniden yazma |
| [Bildirim: ad kaydedildi](08-profil/13-ad-kaydedildi.png) | Ad değişti | Kaydetme | Kendiliğinden kapanır |
| [Hesap silme uyarısı](08-profil/14-hesap-silme-uyarisi.png) | Neyin silineceğini söyler | "Hesabımı sil" | Son uyarı, "Vazgeç" |
| [Hesap silme, son uyarı](08-profil/15-hesap-silme-son-uyari.png) | İkinci onay | "Devam et" | Hesap silindi, "Vazgeç" |
| [Hesap silindi](08-profil/16-hesap-silindi.png) | Yeni misafir olarak baştan | Son uyarı | Karşılama |
| [Kayıtlı hesabın profili](08-profil/17-kayitli-hesap-profili.png) | "Çıkış yap" görünür | "Profil" sekmesi | Çıkış uyarısı |
| [Çıkış uyarısı](08-profil/18-cikis-uyarisi.png) | İlerleme hesapta kalır | "Çıkış yap" | Karşılama, "Vazgeç" |
| [Kayıtlı hesap kartı](08-profil/19-kayitli-hesap-karti.png) | Bağlı yöntem, diğerini ekleme | Aşağı kaydırınca | Apple / Google penceresi |

```mermaid
flowchart LR
  P[Profil] -- "Gün serisi" --> G[Gün serisi] -- "Devam" --> P
  P -- "unvan kartı" --> U[Unvan yolu] -- "unvan kartı" --> P
  P -- "isim" --> A[Ad değiştirme]
  A -- "alınmış" --> A
  A -- "kaydedildi" --> P
  P -- "Taşlar" --> T[Taşlar] -- "geri" --> P
  P -- "Lisanslar" --> L[Lisanslar] -- "geri" --> P
  P -- "Hesabımı sil" --> S1[Uyarı] -- "Devam et" --> S2[Son uyarı] -- "Hesabımı sil" --> K[Karşılama]
  S1 -- "Vazgeç" --> P
  S2 -- "Vazgeç" --> P
  P -- "Çıkış yap" --> C[Çıkış uyarısı] --> K
  C -- "Vazgeç" --> P
  P -- "Apple / Google" --> X[Sistemin giriş penceresi] --> P
```

## 10. Dersler

![Dersler](10-dersler/_akis.png)

"Learn the Basics" (specs/038-learn-the-basics): sadece seviye ekranında "New to chess" seçen görür. Görüntüler İngilizce, uygulama gibi. 9 numara bonus oyunlarının akışına ayrıldı.

| Görüntü | Ne işe yarar | Nereden gelinir | Nereye gidilir |
| --- | --- | --- | --- |
| [Seviye: New to chess](10-dersler/01-yeni-baslayan.png) | Taşları bilmeyen için en üstteki seçenek | "Start" | "Continue" ile ilk ders (bir kere) |
| [İlk ders: göster](10-dersler/02-ilk-ders.png) | Taşın gidebildiği kareler sırayla yanar, sonra ok çizilir | Seviye seçimi, Ders penceresi | Yanlış hamle, İlk parça, geri butonuyla Harita |
| [Yanlış hamle ve nedeni](10-dersler/03-yanlis-hamle.png) | Taş geri kaydı, balon nedenini söylüyor; deneme sınırsız | Yanlış hamle | Aynı ders |
| [İlk parça](10-dersler/04-ilk-parca.png) | Dersin karesi açılır; ilkinde "Your first piece!" | Doğru hamle | "Next" ile sıradaki ders |
| [Parlayan kareye git](10-dersler/05-parlayan-kare.png) | Ok yok, hedef kare parlar; iki yanlıştan sonra ok çıkar | "Next" | Parça, sıradaki ders |
| [Taş alma](10-dersler/06-tas-alma.png) | Alınacak taşın karesi parlar | "Next" | Parça, sıradaki ders |
| [Kale oyunu](10-dersler/07-kale-oyunu.png) | Üç hamlede üç yıldız; rakip oynamaz | "Next" | Taş öğrenildi |
| [Taş öğrenildi](10-dersler/08-tas-ogrenildi.png) | Her taşın 4. dersinden sonra, konfetiyle | Mini oyun | "Next" ile sıradaki taş, geri butonuyla Harita |
| [Haritada dersler](10-dersler/09-haritada-dersler.png) | Bölüm en altta, kendi renginde; adımlarda taşın ikonu | Dersten geri | Ders penceresi, Atlama uyarısı, sekmeler |
| [Ders penceresi](10-dersler/10-ders-penceresi.png) | Taş ve "Lesson n of 24" | Altın adım; bitmiş adımda "Play again" | "Start" ile ders, dışına dokununca Harita |
| [Atlama uyarısı](10-dersler/11-atlama-uyarisi.png) | Derslerin haritadan kalkacağını söyler | "I already know this" | "Skip" ile 1. bölüm, "Keep learning" ile Harita |
| [Fil oyunu](10-dersler/12-fil-oyunu.png) | Fil geçtiği kareleri boyar | "Next" | Taş öğrenildi |
| [Vezir oyunu](10-dersler/13-vezir-oyunu.png) | Üç taşı tek tek alır | "Next" | Taş öğrenildi |
| [At oyunu](10-dersler/14-at-oyunu.png) | Taşların üstünden zıplar, L yolu çizilir | "Next" | Taş öğrenildi |
| [Piyon oyunu](10-dersler/15-piyon-oyunu.png) | Atı alır, son kareye koşar, vezir olur | "Next" | Taş öğrenildi |
| [Bildirim: önce dersler](10-dersler/16-kilitli-bolum-bildirimi.png) | Diğer bölümler dersler bitene kadar kilitli | 1. bölümün adımı | Kendiliğinden kapanır |
| [Şah: tehdit altındaki kareler](10-dersler/17-sah-tehdit.png) | Kırmızı karelere gidemez | Ders penceresi | Parça, sıradaki ders |
| [Şah mat](10-dersler/18-mat.png) | Okla gösterilen tek hamlelik mat | "Next" | Parça, sıradaki ders |
| [Son parça](10-dersler/19-son-parca.png) | 24. dersin sonu | Şah oyunu | "See the painting" ile Tablo açıldı |
| [Tablo açıldı](10-dersler/20-tablo-acildi.png) | Tablonun adı ilk kez burada | Son parça | "Share", "Continue" ile Harita |
| [İlk bulmacaya davet](10-dersler/21-ilk-bulmacaya-davet.png) | Harita ilk gerçek adıma kayar, penceresi açık | Tablo açıldı | "Solve a puzzle" ile Puzzle |
| [Biten bölüm](10-dersler/22-biten-bolum.png) | Dersler tikli kalır, tekrar oynanabilir | Aşağı kaydırınca | Ders penceresi, Tablo |
| [Galeride](10-dersler/23-galeride.png) | Tablo duvarda, sayıya girmeden | "Gallery" sekmesi | Tablo detayı |

```mermaid
flowchart LR
  S[Seviye: New to chess] -- "Continue" --> D[Ders]
  D -- "yanlış hamle" --> Y[Nedeni] --> D
  D -- "doğru hamle" --> P[Açılan parça] -- "Next" --> D
  D -- "geri" --> M[Harita]
  P -- "geri" --> M
  M -- "altın ya da bitmiş adım" --> W[Ders penceresi] --> D
  M -- "I already know this" --> A[Atlama uyarısı]
  A -- "Skip" --> B[1. bölüm]
  A -- "Keep learning" --> M
  P -- "24. ders" --> T[Tablo açıldı] -- "Continue" --> I[İlk bulmacaya davet] --> Z[Puzzle]
```

## Otomatik ulaşılamayanlar

Bunların görüntüsü yok. Ulaşmak için uygulamaya özel kod eklenmedi.

| Ekran ya da durum | Neden |
| --- | --- |
| Çevrimdışı: "İnternet gerekiyor" (ilk açılış, harita, sıralama, puzzle), haritadaki ve puzzle'daki çevrimdışı şeridi | Simülatör Mac'in internetini kullanır; tek başına çevrimdışı yapılamaz |
| Çevrimdışı oyunun sonucu ("Senkron bekliyor"), "İnternete bağlanınca yeni adımlar inecek", "Bu adım başka bir cihazda oynandı" | Aynı neden |
| Çevrimdışıyken sadece çevrimiçi çalışan bir şeye dokunma bildirimi (tahmin, ad, hesap) | Aynı neden |
| Apple ve Google'ın giriş pencereleri | Gerçek bir Apple / Google hesabı ister |
| "Bu hesap zaten kullanılıyor", "bağlanamadı" uyarıları, "Tekrar hoş geldin!", "Hesabın kaydedildi" ve "Yolculuk bulunamadı" bildirimleri | Gerçek girişten sonra çıkar |
| "Hesabın silinemedi" ve "Paylaşılamadı" uyarıları | iPhone'un standart uyarı penceresi, düzeni diğerleriyle aynı; akışa eklenmedi |
| Apple hesabıyla silerken yeniden doğrulama | Gerçek Apple hesabı ister |
