# Ekran haritası

Uygulamadaki bütün ekranlar, pencereler ve önemli durumlar. Görüntüler İngilizce (uygulamanın tek dili), iPhone 17 Pro simülatöründen ve sadece yerel Supabase ile çekildi. Her klasördeki `_akis.png`, o akışın bütün ekranlarını soldan sağa, altında adlarıyla gösterir (Freeform'a bunu sürükle).

- [Yenilemek](#yenilemek)
- [Genel harita](#genel-harita)
- [1. İlk açılış](#1-ilk-açılış) · [2. Harita](#2-harita) · [3. Puzzle](#3-puzzle) · [4. Sonuç](#4-sonuç) · [5. Tablo](#5-tablo) · [6. Galerim](#6-galerim) · [7. Sıralama](#7-sıralama) · [8. Profil](#8-profil) · [9. Bonus](#9-bonus)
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
  hata -- "Try again" --> yukleme
  karsilama --> seviye[Seviye seçimi] --> harita

  subgraph sekmeler [Alt sekmeler]
    harita[Harita]
    galeri[Galerim]
    siralama[Sıralama]
    profil[Profil]
  end

  harita --> adim[Adım penceresi] --> puzzle[Puzzle] --> sonuc[Sonuç]
  sonuc --> kutlama[Unvan / seri ekranları] --> harita
  sonuc --> harita
  harita --> cark[Çark] --> bonus[Bonus oyunu] --> harita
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
| [Açılış](01-onboarding/01-acilis.png) | Logo ve atını oynatan Lisa, uygulama hazırlanırken | Uygulamayı açınca | Karşılama ya da Harita (kendiliğinden) |
| [Karşılama](01-onboarding/02-karsilama.png) | Oyunu tanıtır | Açılış, çıkış yapma, hesap silme | Seviye seçimi, Hesapla giriş |
| [Hesapla giriş](01-onboarding/03-hesapla-giris.png) | Kayıtlı hesapla devam | "I already have an account" | Harita (hesap bulunursa), Seviye seçimi (bulunmazsa), "Cancel" ile Karşılama |
| [Seviye seçimi](01-onboarding/04-seviye-secimi.png) | Başlangıç seviyesi, buton kapalı | "Start" | Seviye seçildi, geri butonu |
| [Seviye seçildi](01-onboarding/05-seviye-secildi.png) | Buton açık | Bir seviyeye dokununca | Harita |
| [Seviye kaydedilemedi](01-onboarding/06-seviye-kayit-hatasi.png) | Hata, butonun üstünde | "Continue", bağlantı kesikse | "Try again" |
| [İlk açılışta bağlantı hatası](01-onboarding/07-ilk-acilis-hatasi.png) | Oyuncu oluşturulamadı | Açılış | "Try again" |

```mermaid
flowchart LR
  A([Açılış]) --> K[Karşılama]
  A -- "hata" --> H[Bağlantı hatası] -- "Try again" --> A
  K -- "I already have an account" --> G[Hesapla giriş] -- "Cancel" --> K
  K -- "Start" --> S[Seviye seçimi] --> D[Seviye seçildi]
  S -- "geri" --> K
  D -- "Continue" --> M[Harita]
  D -- "hata" --> E[Kaydedilemedi] -- "Try again" --> M
  G -- "hesap bulundu" --> M
  G -- "yolculuk yok" --> S
```

## 2. Harita

![Harita](02-harita/_akis.png)

| Görüntü | Ne işe yarar | Nereden gelinir | Nereye gidilir |
| --- | --- | --- | --- |
| [İlk harita](02-harita/01-ilk-harita.png) | Hiç adım çözülmemiş, tahmin kapalı | Seviye seçimi | Adım penceresi, sekmeler |
| [Devam eden harita](02-harita/02-devam-eden-harita.png) | Kaldığı adım altın buton | Açılış, Puzzle, "Map" sekmesi | Adım penceresi, Tahmin penceresi, Açılmamış tablo |
| [Adım penceresi](02-harita/03-adim-penceresi.png) | Puzzle'ın teması ve sırası | Altın adım | "Start" ile Puzzle, dışına dokununca Harita |
| [Bildirim: çözülmüş adım](02-harita/04-cozulmus-adim-bildirimi.png) | Bu adım tekrar açılmaz | Tikli adım | Kendiliğinden kapanır |
| [Bildirim: sırası gelmemiş adım](02-harita/05-siradaki-olmayan-adim-bildirimi.png) | Önce öncekiler | Gri adım | Kendiliğinden kapanır |
| [Açılmamış tablo](02-harita/06-acilmamis-tablo.png) | Şimdiye kadar açılan kareler, tam ekran | Üst banttaki küçük tablo | Harita |
| [İki bölümün arası](02-harita/07-bolum-gecisi.png) | Yukarı kaydırınca sonraki oda | Harita | Ok butonu kaldığı adıma döndürür |
| [Kilitli bölüm](02-harita/08-kilitli-bolum.png) | Adımlar gri, ad gizli | Yukarı kaydırınca | Ok butonu |
| [Bildirim: kilitli bölüm](02-harita/09-kilitli-bolum-bildirimi.png) | Önceki tabloyu bitir ya da tahmin et | Kilitli bölümün adımı | Kendiliğinden kapanır |
| [Yükleniyor](02-harita/10-yukleniyor.png) | Harita gelene kadar | Açılış | Harita |
| [Harita yüklenemedi](02-harita/11-harita-hatasi.png) | Bağlantı hatası | Açılış | "Try again" |
| [Boş harita](02-harita/12-bos-harita.png) | Yayında hiç tablo yok | Açılış | "Try again", sekmeler |

```mermaid
flowchart LR
  M[Harita] -- "altın adım" --> P[Adım penceresi] -- "Start" --> Z[Puzzle]
  P -- "dışına dokun" --> M
  M -- "çözülmüş, sırasız ya da kilitli adım" --> B([Bildirim]) --> M
  M -- "küçük tablo" --> T[Açılmamış tablo] -- "Continue" --> M
  M -- "yukarı kaydır" --> K[Kilitli bölüm] -- "ok butonu" --> M
  Y[Yükleniyor] --> M
  Y --> H[Harita yüklenemedi] -- "Try again" --> Y
  Y --> O[Boş harita] -- "Try again" --> Y
```

## 3. Puzzle

![Puzzle](03-puzzle/_akis.png)

| Görüntü | Ne işe yarar | Nereden gelinir | Nereye gidilir |
| --- | --- | --- | --- |
| [Tahta hazırlanıyor](03-puzzle/01-tahta-hazirlaniyor.png) | Puzzle sunucudan geliyor | Adım penceresi, "Play again" | Oyuncunun sırası |
| [Oyuncunun sırası](03-puzzle/02-oyuncunun-sirasi.png) | Rakip oynadı, sıra oyuncuda | Rakibin hamlesi | Hamle, ipucu, geri |
| [Taş seçili](03-puzzle/03-tas-secili.png) | Gidebileceği kareler | Taşa dokununca | Hamle |
| [İlk ipucu](03-puzzle/04-ilk-ipucu.png) | Oynanacak taşı gösterir, fırça yarıya iner | "Hint" | Hamle, ikinci ipucu |
| [İkinci ipucu](03-puzzle/05-ikinci-ipucu.png) | Hedef kare için, fırça 0 | "Hint" | Hamle |
| [Doğru hamle](03-puzzle/06-dogru-hamle.png) | Tahta efektleri | Hamle | Sonraki hamle ya da kutlama |
| [Çözüm kutlaması](03-puzzle/07-cozum-kutlamasi.png) | Kısa kutlama, dokununca atlanır | Son hamle | Sonuç |
| [Yanlış hamle](03-puzzle/08-yanlis-hamle.png) | Hamle geri alınır | Hamle | Oyuncunun sırası |
| [Vazgeçme uyarısı](03-puzzle/09-vazgecme-uyarisi.png) | Kaybedilecek fırçayı söyler | Geri butonu | "Give up" ile Sonuç, "Keep playing" |
| [Uzun süre hamle yok](03-puzzle/10-uzun-sure-hamle-yok.png) | 10 dakika sonra aynı puzzle baştan başlar. | Geç gelen hamle, uygulamaya dönüş | Oyuncunun sırası |
| [Terfi seçimi](03-puzzle/11-terfi-secimi.png) | Piyonun yeni taşı | Piyon son sıraya gelince | Hamle |
| [Sonuç kaydedilemedi](03-puzzle/12-kayit-hatasi.png) | Çözüm sunucuya gitmedi | Son hamle | "Try again" ile Sonuç |
| [Puzzle yüklenemedi](03-puzzle/13-puzzle-yuklenemedi.png) | Puzzle gelmedi | Adım penceresi | "Try again", "Back" ile Harita |

```mermaid
flowchart LR
  A[Adım penceresi] --> H[Tahta hazırlanıyor] --> S[Oyuncunun sırası]
  H -- "hata" --> Y[Puzzle yüklenemedi] -- "Back" --> M[Harita]
  Y -- "Try again" --> H
  S -- "Hint" --> I[İpucu] --> S
  S -- "yanlış" --> X[Yanlış hamle] --> S
  S -- "piyon son sırada" --> T[Terfi seçimi] --> D
  S -- "doğru" --> D[Doğru hamle] -- "rakip oynar" --> S
  D -- "son hamle" --> C[Çözüm kutlaması] --> R[Sonuç]
  C -- "kayıt hatası" --> E[Kaydedilemedi] -- "Try again" --> R
  S -- "geri" --> V[Vazgeçme uyarısı] -- "Give up" --> R
  V -- "Keep playing" --> S
  V -- "Give up, kaybedecek fırça yoksa" --> M
```

## 4. Sonuç

![Sonuç](04-sonuc/_akis.png)

| Görüntü | Ne işe yarar | Nereden gelinir | Nereye gidilir |
| --- | --- | --- | --- |
| [Açılan kare](04-sonuc/01-acilan-kare.png) | Tablo ve yeni açılan parça, ilk saniyeler | İlk çözüm | Boya tüpü (kendiliğinden) |
| [Kazanç: başyapıt](04-sonuc/02-basyapit.png) | Üç çubuk da dolu | Hatasız, hızlı, serili çözüm | "Continue", "Play again" |
| [Tekrar çözüm](04-sonuc/03-tekrar-cozum.png) | Fırça kazandırmaz | "Play again" | "Continue", "Play again" |
| [Kazanç: ipucuyla](04-sonuc/04-ipucuyla-cozum.png) | Yarım fırça | Bir ipucuyla çözüm | "Continue", "Play again" |
| [Kayıp: hatalı çözüm](04-sonuc/05-hatali-cozum-kayip.png) | Fırça eksilir, parça yine açılır | Yanlış hamleden sonra çözüm | "Continue", "Play again" |
| [Kayıp: vazgeçildi](04-sonuc/06-vazgecildi-kayip.png) | Fırça eksilir, parça açılmaz | Vazgeçme uyarısı | "Continue", "Play again" |
| [Kademe atladı](04-sonuc/07-kademe-atladi.png) | Tüp dolar, boşalır | Eşiği geçen çözüm | Unvan yolu (kendiliğinden) |
| [Kademe atladı: unvan yolu](04-sonuc/08-kademe-atladi-unvan-yolu.png) | İşaret yeni kademeye tırmanır | Kademe atlama, tüpe dokunma | "Continue" |
| [Yeni unvan](04-sonuc/09-yeni-unvan.png) | Tam ekran kutlama | Yeni unvanda "Continue" | Seri ekranları ya da Harita |
| [Gün serisi](04-sonuc/10-gun-serisi.png) | Günün ilk çözümü | Sonuçta "Continue" | Harita |
| [Puzzle serisi](04-sonuc/11-puzzle-serisi.png) | 3, 5, 10… hatasız çözüm | Sonuçta "Continue" | Harita |

```mermaid
flowchart LR
  P[Puzzle] -- "ilk çözüm" --> K[Açılan kare] --> T[Boya tüpü: kazanç ya da kayıp]
  P -- "tekrar ya da vazgeçme" --> T
  T -- "kademe atladı" --> U[Unvan yolu]
  T -- "Play again" --> P
  T -- "Continue" --> Q{Kutlanacak bir şey var mı?}
  U -- "Continue" --> Q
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
| [Tahmin penceresi](05-tablo/02-tahmin-penceresi.png) | Tablonun adını yazma | "Guess the Painting" | Tahmin, çarpı ile Harita |
| [Yanlış tahmin](05-tablo/03-yanlis-tahmin.png) | Tahmin sınırsız | Tahmin | Yeniden tahmin |
| [Tahmin gönderilemedi](05-tablo/04-tahmin-hatasi.png) | Bağlantı hatası | Tahmin | "Try again" |
| [Doğru tahmin](05-tablo/05-dogru-tahmin.png) | Konfeti, tablo tam ekran | Tahmin | Tablo açıldı |
| [Tablo açıldı (tahminle)](05-tablo/06-tablo-acildi.png) | Tablo, ressam, müze | Doğru tahmin | "Continue", "Share", aşağıda bilgi kartı |
| [Bilgi kartı](05-tablo/07-bilgi-karti.png) | Tablo hakkında üç kısa madde | Aşağı kaydırınca | "Continue" |
| [Paylaşım](05-tablo/08-paylasim.png) | iPhone'un paylaşma menüsü | "Share" | Tablo açıldı |
| [Koleksiyonunu kaydet](05-tablo/09-koleksiyonunu-kaydet.png) | Misafire 1., 3. ve 10. tabloda | Tablo kapanınca, Harita | "Not now" ya da hesap bağlama |
| [Bölümün son adımı](05-tablo/10-son-adim.png) | Tablonun köşesindeki adım | Harita | Son adım penceresi |
| [Son adım penceresi](05-tablo/11-son-adim-penceresi.png) | Diğer adımlarla aynı | Son adım | Puzzle |
| [Tablo açıldı (son adımla)](05-tablo/12-son-adimla-acildi.png) | Tahmin etmeden bitirince | Sonuçta "Continue" | "Continue", "Share" |
| [Değerlendirme isteği](05-tablo/13-degerlendirme-istegi.png) | App Store'un kendi penceresi | Kazanılan tablo kapanınca, Harita | Harita |

```mermaid
flowchart LR
  S[Sonuç] -- "4. kare" --> B([Bildirim]) --> M[Harita]
  M -- "Guess the Painting" --> T[Tahmin penceresi]
  T -- "yanlış ya da hata" --> T
  T -- "doğru" --> A[Tablo açıldı]
  M -- "son adım" --> P[Puzzle] --> S
  S -- "son kare" --> A
  A -- "kaydır" --> I[Bilgi kartı]
  A -- "Share" --> H[Paylaşım] --> A
  A -- "Continue" --> Q{Sıradaki istek}
  Q -- "misafir, 1/3/10. tablo" --> K[Koleksiyonunu kaydet] --> M
  Q -- "koşullar uygunsa" --> D[Değerlendirme isteği] --> M
  Q -- "yok" --> M
```

## 6. Galerim

![Galerim](06-galeri/_akis.png)

| Görüntü | Ne işe yarar | Nereden gelinir | Nereye gidilir |
| --- | --- | --- | --- |
| [Hepsi kilitli](06-galeri/01-ilk-galeri.png) | Yeni oyuncunun galerisi | "Gallery" sekmesi | Kilitli tablo, filtreler |
| [Açık tablo yok](06-galeri/02-acik-tablo-yok.png) | Boş durum | "Unlocked" filtresi | Filtreler |
| [Galeri](06-galeri/03-galeri.png) | Açık ve kilitli tablolar | "Gallery" sekmesi | Tablo detayı, Kilitli tablo |
| [Tablo detayı](06-galeri/04-tablo-detayi.png) | Açılmış tablo, tam ekran | Açık tablo | "Back to Gallery" |
| [Tablo detayı: bilgi](06-galeri/05-tablo-detayi-bilgi.png) | Üç kısa madde | Aşağı kaydırınca | "Back to Gallery" |
| [Kilitli tablo](06-galeri/06-kilitli-tablo.png) | Çözülen puzzle sayısı | Kilitli tablo | "Continue Journey" ile Harita |
| [Kilitli tablo kalmadı](06-galeri/07-kilitli-tablo-kalmadi.png) | Hepsi açılmış | "Locked" filtresi | Filtreler |
| [Galeri yüklenemedi](06-galeri/08-galeri-hatasi.png) | Bağlantı hatası | "Gallery" sekmesi | "Try again" |

```mermaid
flowchart LR
  G[Galeri] -- "açık tablo" --> D[Tablo detayı] -- "Back to Gallery" --> G
  G -- "kilitli tablo" --> K[Kilitli tablo] -- "çarpı" --> G
  K -- "Continue Journey" --> M[Harita]
  G -- "Unlocked / Locked filtresi" --> B[Boş liste] --> G
  G -- "hata" --> H[Galeri yüklenemedi] -- "Try again" --> G
```

## 7. Sıralama

![Sıralama](07-siralama/_akis.png)

| Görüntü | Ne işe yarar | Nereden gelinir | Nereye gidilir |
| --- | --- | --- | --- |
| [Haftalık](07-siralama/01-haftalik.png) | Bu haftanın fırçaları, pazartesi sıfırlanır | "Leaderboard" sekmesi | Tüm zamanlar |
| [Haftalık, devamı](07-siralama/02-haftalik-devami.png) | Kendi satırı altta sabit | Aşağı kaydırınca | |
| [Tüm zamanlar](07-siralama/03-tum-zamanlar.png) | Toplam fırça | Üstteki seçici | Haftalık |
| [Boş hafta](07-siralama/04-bos-hafta.png) | Bu hafta kimse fırça kazanmamış | "Leaderboard" sekmesi | Tüm zamanlar |
| [Sıralama yüklenemedi](07-siralama/05-siralama-hatasi.png) | Bağlantı hatası | "Leaderboard" sekmesi | "Try again" |

```mermaid
flowchart LR
  H[Haftalık] <--> T[Tüm zamanlar]
  H -- "kimse yok" --> B[Boş hafta]
  H -- "hata" --> E[Yüklenemedi] -- "Try again" --> H
```

## 8. Profil

![Profil](08-profil/_akis.png)

| Görüntü | Ne işe yarar | Nereden gelinir | Nereye gidilir |
| --- | --- | --- | --- |
| [Profil](08-profil/01-profil.png) | Ziyaretçi kartı ve unvan, unvan yolu kapalı | "Profile" sekmesi | Aşağıdaki bütün kartlar |
| [Unvan yolu ve istatistikler](08-profil/02-unvan-yolu-ve-istatistikler.png) | 7 unvan, gün serisi, fırça | Unvan kartına dokununca | Gün serisi, karta dokununca yol kapanır |
| [Gün serisi (tekrar)](08-profil/03-gun-serisi-tekrar.png) | Günlük ekranı oyuncunun bu haftasıyla yeniden izletir | "Day streak" kartı (seri varsa) | "Continue" ile Profil |
| [Hesap ve kullanıcı adı](08-profil/04-hesap-ve-kullanici-adi.png) | Misafirin hesabını bağlaması | Aşağı kaydırınca | Apple / Google penceresi |
| [Ayarlar: sesler](08-profil/05-ayarlar.png) | Oyun ve karakter sesi | Aşağı kaydırınca | |
| [Ayarlar: tahta ve taşlar](08-profil/06-ayarlar-tahta-ve-taslar.png) | Kare adları, tahta rengi, taşlar | Aşağı kaydırınca | Taşlar |
| [Taşlar](08-profil/07-taslar.png) | Taş seti seçimi | "Pieces" kartı | Geri butonu |
| [Ayarların sonu](08-profil/08-ayarlar-sonu.png) | Efektler, gizlilik, lisanslar, hesap silme | Aşağı kaydırınca | Lisanslar, Hesap silme uyarısı |
| [Lisanslar](08-profil/09-lisanslar.png) | Kullanılan eserler ve yazılımlar | "Licences" kartı | Lisans metni, geri butonu |
| [Lisans metni](08-profil/10-lisans-metni.png) | Satır yerinde açılır | Bir satıra dokununca | Aynı satır kapatır |
| [Ad değiştirme](08-profil/11-ad-degistirme.png) | Kullanıcı adı alanı, "Save" klavyenin üstünde | Karttaki isim | "Save" |
| [Ad alınmış](08-profil/12-ad-alinmis.png) | Başka biri kullanıyor | Kaydetme | Yeniden yazma |
| [Bildirim: ad kaydedildi](08-profil/13-ad-kaydedildi.png) | Ad değişti | Kaydetme | Kendiliğinden kapanır |
| [Hesap silme uyarısı](08-profil/14-hesap-silme-uyarisi.png) | Neyin silineceğini söyler | "Delete my account" | Son uyarı, "Cancel" |
| [Hesap silme, son uyarı](08-profil/15-hesap-silme-son-uyari.png) | İkinci onay | "Continue" | Hesap silindi, "Cancel" |
| [Hesap silindi](08-profil/16-hesap-silindi.png) | Yeni misafir olarak baştan | Son uyarı | Karşılama |
| [Kayıtlı hesabın profili](08-profil/17-kayitli-hesap-profili.png) | "Log out" görünür | "Profile" sekmesi | Çıkış uyarısı |
| [Çıkış uyarısı](08-profil/18-cikis-uyarisi.png) | İlerleme hesapta kalır | "Log out" | Karşılama, "Cancel" |
| [Kayıtlı hesap kartı](08-profil/19-kayitli-hesap-karti.png) | Bağlı yöntem, diğerini ekleme | Aşağı kaydırınca | Apple / Google penceresi |

```mermaid
flowchart LR
  P[Profil] -- "Day streak" --> G[Gün serisi] -- "Continue" --> P
  P -- "unvan kartı" --> U[Unvan yolu] -- "unvan kartı" --> P
  P -- "isim" --> A[Ad değiştirme]
  A -- "alınmış" --> A
  A -- "kaydedildi" --> P
  P -- "Pieces" --> T[Taşlar] -- "geri" --> P
  P -- "Licences" --> L[Lisanslar] -- "geri" --> P
  P -- "Delete my account" --> S1[Uyarı] -- "Continue" --> S2[Son uyarı] -- "Delete my account" --> K[Karşılama]
  S1 -- "Cancel" --> P
  S2 -- "Cancel" --> P
  P -- "Log out" --> C[Çıkış uyarısı] --> K
  C -- "Cancel" --> P
  P -- "Apple / Google" --> X[Sistemin giriş penceresi] --> P
```

## 9. Bonus

![Bonus](09-bonus/_akis.png)

| Görüntü | Ne işe yarar | Nereden gelinir | Nereye gidilir |
| --- | --- | --- | --- |
| [Bildirim: kilitli çark](09-bonus/01-kilitli-cark-bildirimi.png) | Hangi adımın çarkı açacağını söyler | Haritada kilitli çark | Kendiliğinden kapanır |
| [Haritada açık çark](09-bonus/02-acik-cark.png) | Yanındaki adım çözüldü, çark dönüyor | Harita | Çark |
| [Çark](09-bonus/03-cark.png) | Dört oyundan birini seçer | Açık çark | "Spin" ile Oyunun tanıtımı, "Skip" ile Harita |
| [Oyunun tanıtımı](09-bonus/04-bonus-tanitimi.png) | Çıkan oyun, kuralı ve ödülü | Çark dönünce, çevrilmiş çark | "Play" ile oyun, "Skip" ile Harita |
| [Şah bombaları](09-bonus/05-sah-bombalari.png) | Şah çekilebilecek karelere bomba koyma, süreli, üç hak | "Play" | Bombalar patlıyor ya da Bonus kaybedildi |
| [Bombalar patlıyor](09-bonus/06-bombalar-patliyor.png) | Bütün kareler bulundu | Son doğru kare | Bonus kazanıldı |
| [Bonus kazanıldı](09-bonus/07-bonus-kazanildi.png) | Ödül: fırça ve bir süre bulmacalardan x2 fırça | Kazanılan oyun | "Continue" ile Harita |
| [Haritada x2](09-bonus/08-x2-haritada.png) | Çark tikli, x2'nin kalan süresi üstte | Bonus kazanıldı | Adım penceresi |
| [Hatayı bul](09-bonus/09-hatayi-bul.png) | Hatayı yapan taşa dokunma, iki hak | "Play" | Bonus kazanıldı ya da kaybedildi |
| [Bonus kaybedildi](09-bonus/10-bonus-kaybedildi.png) | Ödül yok, fırça da eksilmez | Süre ya da hak bitince, test %80'in altında kalınca | "Try again", "Skip" ile Harita |
| [Ünlü maç: tanıtım](09-bonus/11-unlu-mac-tanitimi.png) | Maçın oyuncuları ve yılı | Çark | "Play" |
| [Ünlü maç: izleme](09-bonus/12-unlu-mac-izleme.png) | Maç, oyuncunun hamlesine kadar kendi oynar | "Play" | Sıra oyuncuda, "Go to my move" ile hemen |
| [Ünlü maç: sıra oyuncuda](09-bonus/13-unlu-mac-sira-oyuncuda.png) | Ustanın hamlesini bulma | İzleme bitince | Hamle, ipucu |
| [Ünlü maç: farklı hamle](09-bonus/14-unlu-mac-farkli-hamle.png) | Yanlış denmez: usta başka oynadı, taş geri döner | Maçtakinden farklı hamle | Oyuncunun sırası |
| [Ünlü maç: çözüldü](09-bonus/15-unlu-mac-cozuldu.png) | Ustanın hamleleri bulundu, maçta gezilebilir | Son hamle | "Continue" ile Bonus kazanıldı |
| [Açılış: ders](09-bonus/16-acilis-dersi.png) | Gösterilen hamleyi aynen oynama, her hamlenin nedeni | "Play" | "Next", son hamleden sonra testin kuralı |
| [Açılış: testin kuralı](09-bonus/17-acilis-kurallari.png) | Bu kez hamleler gösterilmez | Ders bitince | "Start the test" |
| [Açılış: test](09-bonus/18-acilis-testi.png) | Hamleleri akıldan oynama | "Start the test" | Açılış: sonuç |
| [Açılış: sonuç](09-bonus/19-acilis-sonucu.png) | Doğruluk yüzdesi ve ödül | Testin son hamlesi | "Continue" ile Harita, "Try for a perfect test" |
| [Cevap gönderilemedi](09-bonus/20-cevap-gonderilemedi.png) | Bağlantı oyunun ortasında kesildi | Herhangi bir cevap | "Try again", "Skip" ile Harita |
| [Bonus yüklenemedi](09-bonus/21-bonus-yuklenemedi.png) | Oyun gelmedi | Açık çark | "Try again", "Skip" ile Harita |

```mermaid
flowchart LR
  M[Harita] -- "kilitli çark" --> B([Bildirim]) --> M
  M -- "açık çark" --> C[Çark] -- "Spin" --> T[Oyunun tanıtımı]
  M -- "çevrilmiş çark" --> T
  M -- "hata" --> Y[Bonus yüklenemedi] -- "Try again" --> C
  T -- "Play" --> S[Şah bombaları] & H[Hatayı bul] & U[Ünlü maç: izleme] & A[Açılış: ders]
  U --> U2[Ünlü maç: sıra oyuncuda]
  A --> A2[Açılış: test]
  S & H & U2 & A2 --> R{Kazandı mı?}
  R -- "evet" --> K[Bonus kazanıldı] -- "Continue" --> X[Haritada x2]
  R -- "hayır" --> L[Bonus kaybedildi] -- "Skip" --> M
  L -- "Try again" --> T
```

## Otomatik ulaşılamayanlar

Bunların görüntüsü yok. Ulaşmak için uygulamaya özel kod eklenmedi.

| Ekran ya da durum | Neden |
| --- | --- |
| Çevrimdışı: "Internet needed" (ilk açılış, harita, sıralama, puzzle), haritadaki ve puzzle'daki çevrimdışı şeridi | Simülatör Mac'in internetini kullanır; tek başına çevrimdışı yapılamaz |
| Çevrimdışı oyunun sonucu ("Syncing later"), "New steps download when you're online", "This step was played on another device" | Aynı neden |
| Çevrimdışıyken sadece çevrimiçi çalışan bir şeye dokunma bildirimi (tahmin, ad, hesap, çark) | Aynı neden |
| Apple ve Google'ın giriş pencereleri | Gerçek bir Apple / Google hesabı ister |
| "This account is already in use", "Couldn't connect" uyarıları, "Welcome back!", "Account saved" ve "No journey found" bildirimleri | Gerçek girişten sonra çıkar |
| "Couldn't delete your account" ve "Couldn't share" uyarıları | iPhone'un standart uyarı penceresi, düzeni diğerleriyle aynı; akışa eklenmedi |
| Apple hesabıyla silerken yeniden doğrulama | Gerçek Apple hesabı ister |
