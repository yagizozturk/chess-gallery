# Feature Specification: Tahta efektleri

**Feature Branch**: `019-board-effects` | **Created**: 2026-12-14 | **Status**: Uygulandı (Aşama 1 ve 2); cihazda deneme bekliyor

**Input**: Kullanıcının isteği (`specs/016-board-effects` diye yazılmıştı; 016 dolu olduğu için 019): tahtaya oyun hissi veren, sinematik animasyonlar. Referans iki "Beats of Chess" tarzı video; görselleri, yazı tipi ve marka kopyalanmaz, sadece his alınır. İki aşama: temel efektler, sinematik anlar. Ayarlarda "Tahta efektleri" anahtarı.

## Özet
Puzzle tahtası hamleleri sahneler. Taş iz bırakarak kayar ve indiği kare parlar. Yenen taş parçalara ayrılır, şah kırmızı bir ışınla gösterilir, art arda doğru hamleler combo sayar, kamera hamleye doğru hafifçe yaklaşır. Puzzle'ı bitiren hamle kısa bir "parlak hamle" sahnesiyle kutlanır, ardından rakip beyaz bayrak çeker. Efektler sadece görseldir: puzzle kuralları, sunucuya giden sayaçlar, puan ve fırça değişmez.

## User Scenarios & Testing *(mandatory)*

### US1: Hamleler hissedilir (P1, Aşama 1)
Oyuncu ya da rakip oynadığında taşın arkasında kısa, solan parlak bir iz kalır. Taş karesine inince üstünde kısa bir dikey ışık sütunu yükselir, kare parlar. Kamera hamlenin olduğu bölgeye doğru hafifçe yaklaşır, kayar ve eğilir, sonra geri döner.

**Neden P1**: Bütün efektlerin temeli ve en sık görülenidir.
**Bağımsız test**: Bir puzzle açıp rakibin ilk hamlesini ve oyuncunun bir doğru hamlesini izlemek.

1. **Given** efektler açık, **When** rakibin ilk hamlesi oynanır, **Then** iz, ışık sütunu, kare parlaması ve kamera hareketi görünür, kamera 1 saniye içinde normale döner.
2. **Given** efektler açık, **When** oyuncu taşı sürükleyip bırakır, **Then** iniş efektleri bırakıldığı anda başlar. Dokunarak oynarsa taş kareye vardığı anda başlar.
3. **Given** efektler kapalı, **When** bir hamle oynanır, **Then** sadece taşın normal kayması görünür.

### US2: Yeme ve şah (P1, Aşama 1)
Yenen taşın yerinde 8–12 parçacık saçılır, kareden bir halka dalga yayılır, tahta hafifçe sarsılır (2–4 px, ~150 ms). Oyuncu vezir veya kale alırsa ek olarak yıldız patlaması ve "MATERYAL +9" gibi yükselip solan bir yazı çıkar. Şah çekilince saldıran taştan şaha kırmızı bir ışın uzanır, şahın üstünde "!" rozeti belirir, şahın karesi nabız gibi kırmızı parlar. Titreşimler efektle aynı anda gelir.

**Bağımsız test**: Yeme ve şah içeren bir puzzle.

1. **Given** efektler açık, **When** oyuncu bir piyon alır, **Then** 8 parçacık, halka, sarsıntı ve orta şiddette titreşim aynı anda, taş vardığında gelir.
2. **When** oyuncu bir vezir alır, **Then** 12 parçacık, yıldız patlaması, "MATERYAL +9" ve güçlü titreşim gelir.
3. **When** rakip oyuncunun vezirini alır, **Then** sadece normal yeme efekti gelir (yıldız ve yazı yok).
4. **When** geçerken alma oynanır, **Then** parçacıklar alınan piyonun karesinde çıkar.
5. **When** bir hamle şah çeker, **Then** şah çeken her taştan (açarak şahta açılan taştan, çifte şahta ikisinden) şaha ışın uzanır.

### US3: Combo (P2, Aşama 1)
Bir puzzle içinde art arda doğru hamlelerde, ikinciden başlayarak taşın üstünde "x2", "x3"… yükselip solar. Tahtanın üstünde "COMBO xN" sayacı her artışta nabız atar. Yanlış hamle combo'yu sıfırlar ve sayaç kaybolur. Combo sadece görseldir.

1. **Given** üç hamlelik bir puzzle, **When** ilk iki hamle doğru, **Then** ikinci hamlede taşın üstünde "x2" ve üstte "COMBO x2" görünür.
2. **When** ardından yanlış bir hamle gelir, **Then** sayaç kaybolur. Sonraki doğru hamle yeniden 1'den sayar ("x1" gösterilmez).
3. Sunucuya giden sayaçlar (doğru, yanlış, ipucu, en uzun seri) efektler açıkken ve kapalıyken aynıdır.

### US4: Ayar (P1, Aşama 1)
Ayarlar'da "Tahta efektleri" anahtarı. Varsayılan açık. Cihazda "Hareketi azalt" açıksa varsayılan kapalı. Oyuncu anahtarı kendisi değiştirdiyse onun seçimi geçerlidir.

1. **Given** yeni kurulum ve "Hareketi azalt" kapalı, **Then** efektler açık.
2. **Given** yeni kurulum ve "Hareketi azalt" açık, **Then** efektler kapalı.
3. **Given** oyuncu efektleri açtı, **When** "Hareketi azalt" açıktır, **Then** efektler yine oynar.

### US5: Taktik anlar (P2, Aşama 2)
- **Açmaz**: bir hamle karşı tarafın bir taşını şahına karşı açmaza sokarsa, hamleden sonra kısa süre açmazdaki taşın üstünde kilit ikonu ve ondan açmaza sokan taşa uzanan turuncu çizgi görünür.
- **Tehdit**: hamleden sonra karşı tarafın korumasız ve yeni tehdit altına giren taşının karesi kısa süre kırmızı olur. Tehdit eden at ise ondan hedefe L şeklinde bir ok çizilir.
- **Tema etiketi**: puzzle'ın temasına göre uygun anda üstte büyük, kısa bir başlık: "AÇMAZ!", "ÇATAL!", "ŞİŞLEME!", "MAT!".
- **İşaretler**: yanlış hamlede taşın üstünde dev ve sarsılan "??". Kritik doğru hamlede dev "!".

1. **Given** teması çatal olan bir puzzle, **When** oyuncu çatalı kuran hamleyi yapar, **Then** üstte "ÇATAL!" çıkar.
2. **When** oyuncu yanlış hamle yapar, **Then** taşın üstünde sarsılan "??" çıkar ve taş geri alınır. Yeme, şah ve kamera efekti oynamaz.

### US6: Parlak hamle ve rakibin pes etmesi (P2, Aşama 2)
Puzzle'ı çözen son hamlede güçlü bir zoom ve 3D eğilme, arkada ışınsal hız çizgileri, taşın yanında "!!" rozeti, üstte notasyon ("25. Bf6!!"). Yaklaşık 1,2 saniye sürer, sonra tahta normale döner. Ardından rakip şahın yanında beyaz bayrak ve konuşma balonu: önce kısa, rastgele bir tepki ("tamam, yeter ;(" vb.), sonra "gg". Sonra sonuç ekranı gelir.

1. **Given** efektler açık, **When** son hamle oynanır, **Then** sahne, bayrak ve balon oynar, sonuç ekranı en geç ~3,5 saniye sonra gelir.
2. **When** oyuncu bu sırada geri butonuna basar ya da tahtaya dokunur, **Then** kutlama atlanır ve sonuç (hazırsa hemen) gösterilir. Vazgeçme sorusu gelmez.
3. **Given** efektler kapalı, **Then** sonuç ekranı bugünkü sürede gelir.

### Edge Cases
- Yanlış hamle geri alınırken yeme, şah ve kamera efekti oynamaz.
- Terfi penceresi kapatılırsa hamle olmamıştır, efekt yok. Terfiyle yeme normal yeme efektidir.
- Rokta iz şahın hareketindedir.
- Puzzle süre aşımıyla baştan başlarsa ekrandaki efektler temizlenir, combo sıfırlanır.
- Ekran kapanırsa bekleyen efektler ve titreşimler çalmaz.
- Kısa ekranlarda tahta küçülür, efektler tahtayla birlikte ölçeklenir.
- Kamera tahtanın neresine dokunulacağını değiştirmez: hareket sırasında ve sonrasında dokunuş görünen kareye gider.

## Requirements *(mandatory)*

### Functional Requirements
- **FR-001** Tetikleyiciler (hamle, yeme, şah, açmaz, tehdit, doğru, yanlış, tema, çözüm, pes, sıfırlama) tek bir olay akışından gelir. Efektler ve titreşimler bu akışı dinler.
- **FR-002** Efektler puzzle kurallarını, sunucuya giden sayaçları, puanı ve fırça hesabını değiştirmez.
- **FR-003** İniş efektleri taş karesine vardığı anda başlar: sürüklemede hemen, dokunmada ve rakip hamlesinde kayma bitince. İz kayma boyunca görünür.
- **FR-004** Hareket efekti (iz, ışık sütunu, kare parlaması) oyuncunun doğru hamlelerinde ve rakibin her hamlesinde oynar, yanlış hamlede oynamaz.
- **FR-005** Yeme: alınan taşın değerine göre 8–12 parçacık (piyon 8, at ve fil 10, kale ve vezir 12), halka dalga, 2–4 px ~150 ms sarsıntı.
- **FR-006** Büyük yeme: oyuncu vezir veya kale alınca ek olarak yıldız patlaması ve "MATERYAL +N" (vezir 9, kale 5).
- **FR-007** Şah: şah çeken her taştan şaha kırmızı ışın, şahın üstünde "!" rozeti, şah karesinde üç atımlık kırmızı nabız (~1,2 sn).
- **FR-008** Combo: doğru hamlede bir artar, yanlış hamlede ve puzzle baştan başlayınca sıfırlanır. İki ve üstündeyken taşın üstünde "xN", üstte "COMBO xN".
- **FR-009** Kamera: her efektli hamlede hedef kareye doğru en fazla 1,08 kat yaklaşır, kayar ve birkaç derece eğilir, yumuşakça 1 saniye içinde geri döner.
- **FR-010** Açmaz: hamlenin yarattığı yeni mutlak açmazlar (karşı tarafın taşı, kendi şahına karşı, hamle yapanın uzun menzilli taşıyla), ~1,5 sn.
- **FR-011** Tehdit: karşı tarafın şah dışındaki bir taşı hamleden sonra saldırı altında ve korumasızsa, ve hamleden önce böyle değilse, karesi ~1,2 sn kırmızı. Saldıranlardan biri atsa L şeklinde ok.
- **FR-012** Tema etiketi: temanın deseni ilk görüldüğü doğru hamlede, puzzle başına bir kez. Her mat hamlesinde "MAT!".
- **FR-013** İşaretler: yanlış hamlede "??", kritik doğru hamlede "!", çözen hamlede "!!".
- **FR-014** Parlak hamle sahnesi son hamlede ~1,2 sn. Notasyon: hamle numarası, SAN ve "!!" (beyaz "25. Bf6!!", siyah "25... Bf6!!").
- **FR-015** Pes: sahne bitince bayrak ve balon, tepki ~1,1 sn, "gg" ~1 sn. Kutlama boyunca sonuç ekranı bekler, kayıt arkada sürer. Geri butonu ve tahtaya dokunmak kutlamayı atlar.
- **FR-016** "Tahta efektleri" ayarı cihazda saklanır. Kaydedilmiş bir seçim yoksa değer "Hareketi azalt"ın tersidir. Kapalıyken efekt, kamera ve kutlama beklemesi yoktur.
- **FR-017** Titreşimler efektle aynı anda gelir. Aynı ana düşen olaylar için tek titreşim çalar, en güçlüsü. Efektler kapalıyken bugünkü titreşimler değişmez.
- **FR-018** Ekranda aynı anda en fazla 30 parçacık bulunur (iz kıvılcımları, yeme parçacıkları, yıldız ışınları, hız çizgileri dahil).
- **FR-019** Renkler sadece tema dosyasından, metinler tr/en çevirilerinden gelir.
- **FR-020** Efektler dekoratiftir, ekran okuyucuya görünmez. Durumlar bugünkü durum satırından okunur.

### Key Entities
- **Tahta olayı**: bir anda olan şeylerden biri (hamle, yeme, şah, açmaz, tehdit, doğru, yanlış, tema, çözüm, pes, sıfırlama), kareleri ve başlama gecikmesiyle. Bir anın olayları birlikte yayınlanır.
- **Combo**: puzzle içindeki art arda doğru hamle sayısı, sadece ekranda.
- **Efekt ayarı**: cihazdaki açık/kapalı seçimi, yoksa sistemin "Hareketi azalt"ından gelen varsayılan.

## Success Criteria *(mandatory)*
- **SC-001** Efektli bir puzzle'da animasyonlar akıcıdır, orta sınıf bir telefonda gözle görülür takılma olmaz (hedef 60 fps).
- **SC-002** Efektler açıkken dokunuşla taşın hareket etmesi arasındaki süre, kapalıyken olduğu kadardır.
- **SC-003** Kamera hareketi sırasında ve sonrasında tahtaya yapılan dokunuşların hepsi görünen kareye gider.
- **SC-004** Bir puzzle'ın kaydedilen sayaçları efektler açıkken ve kapalıyken aynıdır (otomatik testle).
- **SC-005** Son hamleden sonuç ekranına geçiş efektler açıkken en fazla ~3,5 sn, kapalıyken bugünkü kadardır.
- **SC-006** "Hareketi azalt" açık bir cihazda yeni kurulumda efektler kapalı başlar.

## Assumptions
- Puzzle'ın bilinen tek teması, puzzle açılırken sunucunun verdiği en ağır temadır (014). Başka temalar uygulamaya gelmez.
- Yeni ses yok, mevcut sesler aynı anlarda çalar.
- Notasyon her dilde İngilizce harflerle yazılır (SAN), kullanıcının örneğindeki gibi.
- Yazılar uygulamanın kendi fontlarıyla (Lilita One, Fredoka) çizilir.
- Efektler oyuncu "Hareketi azalt"a rağmen açtıysa da oynar: bu durumda oyuncunun seçimi esastır.

## Kararlar
- **Kapalıyken**: sadece taşların normal kayması kalır. Mevcut sesler, titreşimler, kare renkleri ve yanlış hamlede tahtanın sallanması (005/014) değişmez.
- **Büyük yeme sadece oyuncuda**: rakibin vezir ya da kale alması normal yeme efektidir.
- **Kritik doğru hamle**: son hamle dışındaki her doğru hamle. Bir puzzle'da her doğru hamle o pozisyondaki tek kazandıran hamledir. Son hamle "!!" alır.
- **Açmaz ve tehdit** hamleyi kim yaptıysa onun yarattığı açmaz ve tehditlerdir (rakibin hamlesinden sonra oyuncunun taşı da gösterilir). Bir tarafın kendi kendine düştüğü açmaz ve tehditler gösterilmez, çünkü oyuncuya çözümü söyleyebilir. Puzzle'ı çözen hamlede gösterilmez, sahneyle çakışmasın.
- **Tema etiketi**: `pin` → "AÇMAZ!", `fork` → "ÇATAL!", `skewer` → "ŞİŞLEME!". Desen hiçbir doğru hamlede görülmezse etiket son hamlede çıkar. Mat eden her hamlede "MAT!" çıkar ve aynı anda başka etiket çıkmaz.
- **COMBO sayacı** tahta çerçevesinin üst kenarında, ortada; büyük etiket ve notasyon tahtanın üst çeyreğinin üstünde kısa süre durur.

## Açık sorular
1. **Kritik doğru hamle** başka bir şey mi olmalı (sadece fedalar, sadece tema anı)? Şimdilik son hamle dışındaki her doğru hamle.
2. **Büyük yeme rakipte**: rakip oyuncunun vezirini aldığında ayrı bir efekt (ör. kırmızı "MATERYAL -9") istenir mi? Şimdilik yok.
3. **Tema listesi**: sadece açmaz, çatal, şişleme ve mat var. Çifte şah, açarak saldırı, feda, terfi gibi temalara da etiket istenir mi?
4. **Kutlama süresi**: son hamleden sonuca ~3,3 sn. Uzun gelirse "gg" kısaltılabilir. Dokununca atlanıyor.
5. **Tepki metinleri** (tr/en) bizim yazdığımız beş cümle; değiştirilebilir.
6. **Yerleşim**: COMBO sayacı, büyük etiket ve notasyonun yeri için tasarım gelirse değişir.
7. **Efekt sesleri**: yeme, şah, combo ve kutlama için yeni ses istenir mi? Şimdilik yok.
8. **Kapalıyken yanlış hamle sallanması** da kalksın mı? Şimdilik kalıyor.
