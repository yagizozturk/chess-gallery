# Feature Specification: Çevrimdışı oyun

**Feature Branch**: `030-offline-play` | **Created**: 2026-12-21 | **Status**: Implemented (manuel uçak modu testi bekliyor)

## Özet
Oyuncu internet yokken de yolculuğa devam eder. İnternet varken önden bir paket iner: sıradaki en az
`offline_pack_min_steps` (varsayılan 20) adım, her zaman bir tablonun sonunda biten, puzzle'ları sunucuda
ayrılmış ve görselleri cihazda. Çevrimdışı çözümler cihazda kalıcı bir kuyruğa yazılır, haritada kare
hemen açılır; bağlantı gelince kuyruk sırayla sunucuya gider ve puan, fırça, kare, seri ve başarım
çevrimiçindeki kurallarla hesaplanır. Sunucu, saati ve süreyi istemciden aldığı için çözümün tutarlı
olup olmadığını kontrol eder; tutarsız çözüm kareyi açar ama fırça vermez.

## Clarifications

### Session 2026-12-21
- Q: Çözümün cihaz saati izin verilen pencerenin dışındaysa ne olsun? → A: Kare açılır, tutarsız sayılır, fırça yok; gün serisine senkron anıyla yazılır.
- Q: Tutarsız çözümde puan ve hatasız seri işlesin mi? → A: İşler; sadece fırça kesilir.
- Q: Çevrimdışı tamamlanan tablonun adı görünsün mü? → A: Senkrona kadar "Tablo ?"; ad pakette yok.
- Q: 10 dakikayı aşan deneme ne olsun? → A: 10 dakika sayılır, geçerli kalır.

## Kullanıcı hikâyeleri

### 1. Uçakta oynamak (P1)
Oyuncu uygulamayı internet varken açmış, sonra uçak moduna geçmiştir. Haritada sıradaki adıma basar,
popup puzzle'ın temasını ve puanını gösterir, Başla ile puzzle açılır, çözer; sonuç ekranında kare açılır,
fırça ve puan yerine "senkron bekliyor" rozeti görünür. Haritaya döner, sıradaki adımı oynar. 20+ adım
böyle gider; paketin son tablosu bitince sıradaki adımda "İnternete bağlanınca yeni adımlar inecek" yazar.

**Kabul**:
1. Paket indiyse, uçak modunda sıradaki adımın popup'ı puzzle'ın temasını ve puanını gösterir; Başla ile puzzle açılır.
2. Çevrimdışı çözümden sonra sonuç ekranında açılan kare görünür; fırça ve puan kutularında "senkron bekliyor" rozeti var.
3. Haritada çözülen adım tikli, kare açık, sıradaki adım oynanabilir; bir tablonun son adımından sonra tablo tam ekran açılır ve sonraki tablonun ilk adımı oynanabilir olur.
4. Paketin son adımından sonraki adımda (ya da paket hiç yoksa sıradaki adımda) "İnternete bağlanınca yeni adımlar inecek" yazar, puzzle açılmaz.
5. Ekranın üstünde ince bir "Çevrimdışısın" bandı durur.

### 2. Uygulama kapanınca kaybolmamak (P1)
Oyuncu çevrimdışı 5 adım çözüp uygulamayı kapatır. Uçak modunda tekrar açar: splash, harita, açılan 5 kare
ve sıradaki adım yerindedir.

**Kabul**:
1. Çevrimdışı soğuk başlangıçta (daha önce oturum açılmış cihazda) uygulama hata ekranı değil haritayı açar.
2. Kuyruktaki çözümler ve haritadaki iyimser durum uygulama kapanıp açılınca aynıdır.

### 3. Senkron (P1)
Oyuncu internete bağlanır. Kuyruk kendiliğinden sunucuya gider; rozetler kalkar, fırça ve puan gerçek
değerlerine döner. Uygulama ön plana geldiğinde de senkron denenir.

**Kabul**:
1. Bağlantı gelince (ya da uygulama ön plana gelince, bağlantı varsa) kuyruk gönderilir, oyuncunun bir şey yapmasına gerek yoktur.
2. Kabul edilen çözümler kuyruktan çıkar; harita sunucunun verisine geçer, açılan kareler aynı kalır.
3. Aynı çözüm iki kez gönderilse de (bağlantı yarıda koptu, tekrar denendi) bir kez sayılır.
4. Senkron bitince, bağlantı varsa yeni paket iner.

### 4. İki cihaz (P2)
Oyuncu aynı hesapla iki cihazda çevrimdışı aynı adımı oynar. İlk senkron eden kazanır; diğer cihaz
senkron edince "Bu adım başka bir cihazda oynandı" görür ve haritası sunucununkine döner.

**Kabul**:
1. İkinci cihazın aynı adım için çözümü reddedilir, fırça ve puan vermez, kuyruktan çıkar.
2. İkinci cihazda bir kere "Bu adım başka bir cihazda oynandı" bildirimi görünür.

### 5. Sadece çevrimiçi olanlar (P2)
Çevrimdışıyken sıralama, tablo tahmini, paylaşım, hesap bağlama ve çıkış, hesap silme, kullanıcı adı
değiştirme nazik bir mesajla kapalıdır. İlk açılış ve onboarding internet ister.

**Kabul**:
1. Sıralama sekmesi "İnternet gerekiyor" der; tahmin butonu basınca "İnternet gerekiyor" bildirimi verir; görüntüleyicide Paylaş görünmez ya da basınca aynı bildirim gelir; Profil'deki hesap butonları ve Hesabımı sil kapalıdır.
2. İlk açılışta internet yoksa karşılama "İnternet gerekiyor" der ve tekrar dene butonu verir.

## Gereksinimler

### Paket (sunucu)
- FR-001 `get_offline_pack(p_locale)` paket kurar ve döner. Adımlar: oyuncunun oynayacağı ilk adımdan
  (current chapter) başlayarak harita sırasında henüz çözülmemiş adımlar; önce mevcut tablonun kalan
  adımları, sonra sonraki tablolar baştan sona. Toplam `offline_pack_min_steps` adıma ulaşınca o tablonun
  sonunda durur; hiçbir tablo yarım alınmaz. Kalan adım yoksa paket boştur.
- FR-002 `offline_pack_min_steps` kodda sabit değil, `app_config` tablosundan okunur (varsayılan 20).
  Aynı tabloda çevrimdışı kuralların diğer sayıları da durur (puan aralığı, süre sınırı, saat toleransı,
  en kısa hamle aralığı).
- FR-003 Puzzle'lar paket kurulurken atanır ve sunucuda ayrılır (rezerve): çevrimiçi oynanınca aynı adım
  aynı puzzle'ı verir, başka adıma verilmez. Adımda zaten ayrılmış bir puzzle varsa o kalır. Yeni
  atanacaklar oyuncunun puanının biraz altından biraz üstüne doğru, paket sırasıyla kolaydan zora yayılır:
  hedef puan `rating + low + (high − low) × i / (n − 1)`, varsayılan low −100, high +150.
- FR-004 Paket, içindeki tabloların bütün karelerinin ve tam görselinin imzalı adreslerini, her adımın
  kare numarasını (oyuncunun karıştırılmış kare sırasından) ve puzzle'ın oynanması için gerekenleri
  (başlangıç pozisyonu, ilk rakip hamlesi, hamleler, tema, puan, tür, final mi) içerir. Tablonun adı,
  ressamı ve açıklaması pakette yoktur.
- FR-005 Henüz oynanamayan bir adım için ayrılmış puzzle çevrimiçi akışla açılamaz ve kaydedilemez
  (ayırma sırayı bozamaz).

### Cihazda saklama
- FR-006 Paket ve senkron kuyruğu kalıcı depoda (MMKV) tutulur; uygulama kapanınca kaybolmaz.
- FR-007 Paketteki tabloların bütün kareleri ve tam görseli, bölümün kapısı, süsleri ve harita figürleri
  cihaza iner. Görseller expo-image disk önbelleğinde imzasız yol anahtarıyla (`imageCacheKey`) durur;
  imzalı adresin süresi dolsa da önbellekten açılır. Lottie dosyaları (süs, kapı, figür) JSON olarak
  cihazda saklanır ve oradan oynatılır.
- FR-008 `get_journey` sonucu (ve açılış için gereken profil ve puan) React Query persist ile cihazda
  saklanır; çevrimdışı soğuk başlangıçta harita bunlardan açılır.
- FR-009 Oturum: daha önce oturum açılmış cihazda çevrimdışı açılışta saklı oturum kullanılır (süresi
  dolmuş olsa da); yeni misafir hesabı açılmaz. Bağlantı gelince oturum yenilenir.

### Çevrimdışı oynama
- FR-010 Bağlantı NetInfo ile izlenir ve React Query `onlineManager`'a bağlanır.
- FR-011 Çevrimdışıyken (ya da kuyrukta gönderilmemiş çözüm varken) paketteki sıradaki adım cihazdaki
  puzzle ile oynanır; ipucu, hatalı hamle, efektler, sesler çevrimiçindeki gibidir. Her denemeye cihazda
  bir UUID verilir; her oyuncu hamlesinin (doğru ve hatalı) denemenin başından itibaren zamanı (ms) tutulur.
- FR-012 Deneme bitince (çözüm ya da bırakma) kuyruğa yazılır: UUID, paket, adım, puzzle, durum, süre,
  çözüm anı (cihaz saati), hamle zamanları, sayaçlar.
- FR-013 Sonuç ekranı çevrimdışında açılan kareyi gösterir (örtü kalkar); süre ve doğruluk cihazda
  hesaplanır; fırça ve puan kutularında "senkron bekliyor" rozeti. Gün serisi ekranı çevrimdışında
  gösterilmez. "Tekrar oyna" çevrimdışında yoktur.
- FR-014 Harita iyimserdir: kuyruktaki çözümler adımı tamamlanmış, kareyi açık, tabloyu (bütün kareler
  açıldıysa) açılmış, sonraki tabloyu açık gösterir. Tablonun son adımından sonra tablo tam ekran açılır
  (adı "Tablo ?" kalır, senkronda gelir). 4. karede tahmin bildirimi gelmez (tahmin çevrimdışı kapalı).
- FR-015 Üst bardaki fırça ve seri sayısının yanında, kuyrukta çözüm varken küçük bir "senkron bekliyor"
  rozeti durur.
- FR-016 Çevrimdışıyken haritanın üstünde ince bir bant: "Çevrimdışısın · ilerlemen bağlanınca kaydedilecek".
- FR-017 Paketin dışındaki (ya da paket yokken) adımda popup "İnternete bağlanınca yeni adımlar inecek" der,
  Başla yoktur.

### Senkron (sunucu)
- FR-018 `sync_offline_attempts(p_attempts)` kuyruğu verildiği sırayla işler, her deneme için sonuç döner:
  `accepted` (işlendi), `duplicate` (bu UUID daha önce işlendi: ilk sonucu döner), `rejected` (sebebiyle),
  `deferred` (bu çağrının sınırı doldu, sonra tekrar gönderilecek).
- FR-019 İdempotent: aynı UUID iki kez işlenmez.
- FR-020 Çakışma: adım zaten tamamlanmışsa (başka cihazda ya da çevrimiçi) deneme `played_elsewhere` ile
  reddedilir; ilk senkron eden kazanır.
- FR-021 Deneme paketin verdiği (adım, puzzle) çiftinde değilse `not_in_pack`, adım oynanabilir değilse
  `chapter_locked`, sayaçlar puzzle'a uymuyorsa `invalid` ile reddedilir.
- FR-022 Kabul edilen deneme çevrimiçi kayıtla aynı ortak fonksiyonlardan geçer: Glicko-2, fırça (aynı
  formül ve miktar), kare, final bonusu, tam koleksiyon, başarım, hatasız seri, gün serisi. Kod
  kopyalanmaz: çevrimiçi `save_puzzle_attempt` ve `sync_offline_attempts` aynı iç fonksiyonları çağırır.
- FR-023 Süre istemciden gelir, deneme başına en fazla 10 dakika (`offline_attempt_max_ms`) sayılır.
- FR-024 Tutarlılık: hamle zamanlarının sayısı doğru + hatalı hamle sayısına eşit, sıralı, 0 ile süre
  arasında; ardışık hamle arası en az `offline_min_move_gap_ms` (imkânsız hız); çözümde son hamle ile süre
  arası birkaç saniyeyi geçmez. Uymayan deneme `inconsistent` işaretlenir: kare açılır, puan ve seri
  işler, fırça verilmez (puzzle, final, tam koleksiyon, başarım fırçası dahil).
- FR-025 Saat: çözüm anı sunucu saatinin ilerisinde, paketin indirildiği andan önce ya da oyuncunun son
  kabul edilen çevrimdışı çözümünden önce olamaz (tolerans `offline_clock_tolerance_seconds`, varsayılan
  120 sn). Uymayan deneme `inconsistent` sayılır ve çözüm anı senkron anı yazılır (gün serisine cihaz
  saatiyle yazılmaz).
- FR-026 Senkron başına en fazla paket boyutu kadar çözüm kabul edilir (oyuncunun son paketinin adım
  sayısı); fazlası `deferred` döner ve kuyrukta kalır.
- FR-027 Reddedilen deneme kuyruktan çıkar; `played_elsewhere` için oyuncuya bir kere "Bu adım başka bir
  cihazda oynandı" gösterilir.

### Senkronu tetikleme
- FR-028 Senkron bağlantı gelince ve uygulama ön plana gelince (bağlantı varsa) kendiliğinden çalışır;
  aynı anda bir tane. Başarılı senkrondan sonra journey yenilenir; kuyruk boşsa ve paketin kalan adımı
  `offline_pack_min_steps`'ten azsa, paket yoksa ya da paket artık haritaya uymuyorsa yeni paket iner.

### Sadece çevrimiçi
- FR-029 İlk açılış ve onboarding, giriş ve hesap bağlama, çıkış, hesap silme, kullanıcı adı, sıralama,
  paylaşım, tahmin çevrimdışıyken kapalıdır ve "İnternet gerekiyor" der.

### Analitik ve hata takibi
- FR-030 Çevrimdışıyken `track` olayları cihazda kalıcı bir kuyruğa (zamanıyla) yazılır, bağlantı gelince
  gerçek zamanlarıyla gönderilir. Çevrimdışı oynanan puzzle'ların olaylarında `offline: true`.
- FR-031 Sentry hataları çevrimdışında native SDK'nın disk önbelleğinde bekler, bağlantı gelince/sonraki
  açılışta gider; senkrondan sonra bekleyenler gönderilir (flush).

### Genel
- FR-032 Metinler tr + en.

## Başarı ölçütleri
- SC-001 Paket indikten sonra uçak modunda en az 20 adım arka arkaya oynanabilir, hiçbiri hata ekranı vermez.
- SC-002 Uygulama çevrimdışı kapanıp açılınca kuyruktaki çözümlerin %100'ü yerindedir.
- SC-003 Bağlantı geldikten sonra kuyruk, oyuncu bir şey yapmadan bir dakika içinde boşalır.
- SC-004 Aynı deneme kaç kez gönderilirse gönderilsin puan, fırça ve kare bir kez işlenir.
- SC-005 Tutarlı bir çevrimdışı çözüm, aynı çözüm çevrimiçi yapılsaydı alacağı kadar fırça alır.

## Ana varlıklar
- **Uygulama ayarı** (`app_config`): anahtar → değer. `offline_pack_min_steps` vb.
- **Çevrimdışı paket** (`offline_packs`, `offline_pack_items`): oyuncu, indirildiği an, adımlar (adım,
  puzzle, sıra, hedef puan).
- **Deneme** (`puzzle_attempts`): + istemci UUID'si, çevrimdışı mı, paket, hamle zamanları, tutarsızlık sebebi.
- **Senkron kuyruğu** (cihazda): bekleyen denemeler.

## Kararlar (oyuncu, 2026-12-21)
1. Paket en az `offline_pack_min_steps` (20) adım, tablo sonunda biter, tablo yarım inmez.
2. Puzzle'lar indirmede atanır, −100..+150 kolaydan zora, sunucuda ayrılır.
3. Bütün kareler, tam görsel, kapı, süs ve figürler cihaza iner.
4. Tahmin çevrimdışı kapalı, eşleştirme sunucuda.
5. Süre istemciden, 10 dk sınır, hamle zamanları; tutarsızsa fırça yok, kare açık; fırça çevrimiçiyle aynı; senkron başına en fazla paket boyutu.
6. Gün serisi için çözüm anı; ileri ve geri saat sınırları, tolerans.
7. İstemci UUID'si, ilk senkron eden kazanır, "Bu adım başka bir cihazda oynandı".
8. Kuyruk MMKV'de; senkron çevrimiçi kuralları ortak fonksiyonlarla kullanır.
9. NetInfo + onlineManager, journey persist, bağlanınca ve ön plana gelince senkron.
10. İyimser harita, "senkron bekliyor" rozeti, çevrimdışı bandı, paket sonu mesajı.
11. Sadece çevrimiçi: ilk açılış, onboarding, hesap, sıralama, paylaşım, tahmin.
12. Analitik ve Sentry çevrimdışında kuyruklanır.

## Varsayımlar
- Gün serisi ekranı çevrimdışında gösterilmez.
- "Tekrar oyna" ve tamamlanmış adımların tekrarı çevrimdışında yok.
- Bağlantı varken de kuyrukta çözüm bekliyorsa sıradaki adım cihazdaki paketle oynanır (sunucu sırayı
  henüz bilmiyor); senkron bitince çevrimiçi akış döner.

## Açık sorular
1. Gün serisi ekranı çevrimdışı günün ilk çözümünde gösterilsin mi? (Şimdilik hayır: haftanın günleri cihazda yok.)
2. Çevrimdışı tamamlanan tablonun kazanma anı (konfeti, Paylaş) senkrondan sonra tekrar gösterilsin mi? (Şimdilik konfeti çevrimdışında oynar, Paylaş yok, senkrondan sonra tekrar gelmez.)
