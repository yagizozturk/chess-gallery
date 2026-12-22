# Feature Specification: Karakter sesi

**Feature Branch**: `031-character-voice` | **Created**: 2026-12-22 | **Status**: Implemented (cihazda ses testi bekliyor)

## Özet
Puzzle ekranındaki Master (specs/020-mentor-bubble) artık konuşur: 31 kısa İngilizce replik, uygulamaya
gömülü, çevrimdışında da çalışır. Her hamlede değil, puzzle başına ortalama 1-2 replik: sıra oyuncuya
geçince, doğru ve yanlış hamlede, ipucunda, uzun beklemede ve puzzle bitince. Replik çalarken balon aynı
sözü oyuncunun dilinde gösterir; ses her dilde İngilizcedir. Profil'de ses efektlerinden ayrı bir
"Karakter sesi" düğmesi vardır. Ayrıca harita, uygulama açıldıktan sonra ilk göründüğünde bir kere kısa
bir açılış sesi çalar (journey_open.wav).

## Clarifications

### Session 2026-12-22
- Q: (sonradan) Replikler daha sık çıksın mı? → A: Evet: ihtimali %100 olmayan anlar (sıra başı, doğru hamle, ipucu, solved) %75. 8 sn sessizlik ve 3 replik sınırı aynı.
- Q: journey_open.wav ne zaman çalsın? → A: Sadece uygulama açılışından sonra harita ilk göründüğünde, bir kere. Sekme geçişinde ve puzzle'dan dönüşte çalmaz.
- Q: "Oyun sesleri" kapalı, "Karakter sesi" açıkken Master konuşsun mu? → A: Hayır. Oyun sesleri ana anahtardır: kapalıysa hiçbir ses yok; Karakter sesi sadece Master'ı ayrıca kapatır.

## Kullanıcı hikâyeleri

### 1. Master puzzle'da konuşur (P1)
Oyuncu uygulamayı açıp ilk puzzle'ı başlatır. Rakibin kurulum hamlesinden sonra Master "White to play."
der, balonda "Hamle beyazda." yazar. Oyuncu yanlış oynar: "Not quite." Doğru oynar, bazen "Excellent!"
duyar. Şah matla bitirir: "And that is checkmate." Puzzle boyunca en fazla üç replik duyar.

**Kabul**:
1. Uygulama açılışından sonraki ilk puzzle'da, kurulum hamlesi oynanıp sıra oyuncuya geçince oyuncunun rengine göre white ya da black grubundan bir replik çalar.
2. Puzzle'daki ilk yanlış hamlede wrong grubundan bir replik çalar (sessizlik ve sınır kuralları izin verdikçe); ikinci yanlışta çalmaz.
3. Son pozisyon matsa bitiş repliği mate grubundandır.
4. Replik çalarken balonda replikle aynı anlamda metin, oyuncunun dilinde görünür; replik bitince balon eski durumuna döner.
5. Bir puzzle'da en fazla 3 replik duyulur; iki replik arası (bitiş hariç) en az 8 sn sessizdir; iki replik aynı anda çalmaz.

### 2. Sesi kapatmak (P1)
Oyuncu Profil'de "Karakter sesi"ni kapatır. Puzzle'da Master konuşmaz, balon ve tahta sesleri eskisi gibi
sürer. Oyun seslerini kapatan oyuncu Master'ı da duymaz.

**Kabul**:
1. "Karakter sesi" varsayılan açıktır; seçim cihazda saklanır, uygulama kapanıp açılınca korunur.
2. Karakter sesi kapalıyken ya da Oyun sesleri kapalıyken hiçbir replik çalmaz; balon ve görsel geri bildirim değişmez.
3. Replik çalarken düğme kapatılırsa replik durur.

### 3. Rahatsız etmemek (P1)
Oyuncu telefonunu sessize almıştır, müzik dinliyordur. Master konuşmaz (sessiz modda), müzik kesilmez.
Puzzle'dan çıkınca ya da uygulamayı arka plana atınca konuşma hemen susar.

**Kabul**:
1. iPhone sessiz moddayken replik duyulmaz.
2. Başka bir uygulamadan çalan müzik replik yüzünden durmaz.
3. Ekrandan çıkınca ya da uygulama arka plana geçince çalan replik durur; arka planda beklerken bekleme sayacı işlemez.

### 4. Harita açılış sesi (P2)
Oyuncu uygulamayı açar; splash kalkıp harita göründüğünde kısa bir açılış sesi çalar. Puzzle'dan dönünce
ya da başka sekmeden gelince çalmaz.

**Kabul**:
1. Soğuk başlangıçta harita ilk göründüğünde (splash kalktıktan sonra) journey_open.wav bir kere çalar.
2. Aynı oturumda haritaya tekrar gelince çalmaz. Oyun sesleri kapalıysa hiç çalmaz.

## Gereksinimler

### Sesler
- FR-001 31 mp3 uygulamaya gömülüdür (assets/audio/eleven-labs), indirilmez; çevrimdışında da çalar.
- FR-002 Yazım hatalı dosya adları istenen adlara çevrilir; eşleşmeyen ya da eksik dosyanın repliği
  atlanır ve raporlanır, uygulama derlenmeye devam eder.
- FR-003 Replikler gruplara ayrılır: white (3), black (2), correct (5), wrong (5), hint (2), idle (3),
  solved (6), mate (2), streak (3). Grup içinde rastgele seçilir; aynı replik o grupta art arda gelmez
  (gruptaki tek replik hariç).

### Ne zaman konuşur
- FR-004 white/black: kurulum hamlesinden sonra sıra oyuncuya geçince, oyuncunun rengine göre. İhtimal
  %75; uygulama açılışından sonraki ilk puzzle'da %100.
- FR-005 correct: puzzle'ı bitirmeyen doğru hamlede %75.
- FR-006 wrong: puzzle'daki ilk yanlış hamlede %100; sonraki yanlışlarda yok.
- FR-007 hint: ipucu kullanılınca %75.
- FR-008 idle: oyuncunun sırasında 30 sn hamle gelmezse; puzzle başına en fazla 1. Sayaç her yeni oyuncu
  sırasında baştan başlar, uygulama arka plandayken durur.
- FR-009 Bitiş: puzzle çözülünce en fazla bir replik. Öncelik: mate (son pozisyon gerçekten mat, %100) >
  streak (hatasız seri bu çözümle 3, 5 ya da 10 olduysa, %100) > solved (%75).

### Sınırlar
- FR-010 İki replik arasında en az 8 sn sessizlik (birinin bitişinden diğerinin başına). Erken gelen
  replik atlanır, kuyruğa girmez. Replik çalarken gelen (bitiş dışı) replik de atlanır.
- FR-011 Puzzle başına en fazla 3 replik; 1'i bitişe ayrılır (bitiş dışı en fazla 2).
- FR-012 Bitiş repliği 8 sn kuralına takılmaz ve çalan repliği keser. Diğerleri hiçbir şeyi kesmez.
  Aynı anda tek replik çalar.
- FR-013 Gruplar, dosyalar, ihtimaller, süreler, eşikler ve sınırlar tek bir config dosyasındadır
  (voiceConfig.ts). Yeni replik: dosyayı koy, config'e bir satır yaz, balon metnini tr + en ekle.

### Davranış
- FR-014 Ekrandan çıkınca ya da uygulama arka plana geçince ses durur.
- FR-015 Replik çalarken balon repliğin metnini oyuncunun dilinde (tr/en, i18n) gösterir, Master konuşur.
  Ses çalmıyorsa ya da kapalıysa balon ve geri bildirim aynen sürer. Ekran okuyucu yine durum satırını duyar.
- FR-016 Profil'deki Ayarlar'da Oyun sesleri kartında ayrı "Karakter sesi" düğmesi: varsayılan açık,
  cihazda saklanır. Oyun sesleri kapalıysa Master da susar.
- FR-017 Sessiz modda ses yok (iOS), başka uygulamanın müziği kesilmez (karışarak çalar).
- FR-018 Replik seçme, sıklık ve öncelik mantığı arayüzden ayrı, saf bir modüldedir; rastgelelik ve
  zaman dışarıdan verilir, testte sabitlenir.

### Harita açılış sesi
- FR-019 journey_open.wav, uygulama açılışından sonra harita ilk göründüğünde (splash kalkmışken) bir
  kere çalar; Oyun seslerine bağlıdır, aynı oturumda tekrar çalmaz.

### Genel
- FR-020 Veritabanı değişikliği yok. Metinler tr + en.

## Başarı ölçütleri
- SC-001 Ortalama bir puzzle'da (2-3 oyuncu hamlesi, bir yanlış) 2-3 replik duyulur; hiçbir puzzle'da 3'ten fazla duyulmaz.
- SC-002 Bitiş dışında iki replik arasında 8 sn'den az sessizlik hiç olmaz; iki replik hiç üst üste binmez.
- SC-003 Sessiz moddaki iPhone'da hiç ses çıkmaz; arka planda çalan müzik hiç durmaz.
- SC-004 Ekrandan çıkıştan ya da arka plana geçişten sonra ses en geç yarım saniyede susar.

## Ana varlıklar
- **Replik**: kimlik, grup, ses dosyası, balon metni (tr, en).
- **Seslendirme ayarı** (cihazda): Karakter sesi açık/kapalı.

## Varsayımlar
- "Puzzle başına" = puzzle ekranının bir açılışı; Tekrar oyna yeni puzzle sayılır. Süresi dolup baştan
  başlayan deneme aynı puzzle sayılır (sayaçlar sıfırlanmaz).
- Seri eşiği çözüm anında, sunucu cevabını beklemeden tahmin edilir: adım daha önce tamamlanmamışsa ve
  çözüm hatasız/ipuçsuzsa yeni seri = haritadaki seri + 1. Tekrar oynanan adım seriyi değiştirmez.
  Çevrimdışı kuyruk doluyken haritadaki seri eski olabilir.
- Eşikler tam değerlerdir (3, 5, 10); 10'dan sonra seri repliği yok.
- Replikler tahta seslerinin hemen üstüne binmesin diye anına göre kısa bir gecikmeyle başlar (config'te).
- Uygulama açılışından sonraki ilk puzzle kuralı, karakter sesi açıkken oynanan ilk puzzle'da tüketilir.
- Aynı replik art arda gelmez kuralı uygulama açık kaldıkça puzzle'lar arasında da geçerlidir.
- Balon, replik çalarken tahta efektlerinin yazılarının (COMBO, CHECKMATE!) yerine de replik metnini gösterir.
