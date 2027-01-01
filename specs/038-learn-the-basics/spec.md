# Feature Specification: Learn the Basics

**Feature Branch**: `learn-basics` (temel: `first-open`) | **Created**: 2027-01-01 | **Status**: Uygulandı

## Özet
Satranç kurallarını hiç bilmeyen oyuncuya taşları 24 kısa, animasyonlu ders öğretir. Her ders, sadece bu bölüme ait 24 parçalı bir tablonun bir parçasını açar. Bölümü sadece seviye ekranında "New to chess" seçen görür. Oyun metinleri sadece İngilizce.

## Seviye ekranı
- FR-001 En üstte yeni seçenek: "New to chess" / "Teach me how the pieces move.". Elo aralığı yazmaz. Diğer 5 seçenek aynı.
- FR-002 Seçilince harita yerine doğrudan 1. ders açılır (specs/037-first-open'daki ilk bulmacanın yerine), bir kere. Çıkarsa haritaya gider.
- FR-003 Sunucuda `beginner`, başlangıç rating'i 600: `complete_onboarding(..., p_new_to_chess)`. 1.0'ın iki parametreli çağrısı aynen çalışır.

## Dersler
- FR-010 24 ders tek tipli dosyada: `src/features/basics/lessons.ts`. DB'de ders yok; puzzle havuzu, sections ve chapters değişmez.
- FR-011 Sıra: kale, fil, vezir, at, piyon, şah; her taş 4 ders, dördüncüsü 2–3 hamlelik mini oyun.
- FR-012 Hamle kontrolü derse özel ve şahsız dizilimleri bilir (`lesson-rules.ts`); chess.js kullanılmaz. Tahta mevcut `GalleryBoard`, kuralları dışarıdan alır; verilmezse eskisi gibi chess.js.
- FR-013 Ne doğru sayılır: "göster" derslerinde ve mini oyunlarda kurallı her hamle (yıldıza gitmeyen kurallı hamle yanlış değildir); "parlayan kareye git", "taşı al" ve "mat et" derslerinde hedefe ulaşan her hamle.
- FR-014 Yanlış hamlede taş geri kayar, balon nedenini söyler (yanlış yön, yol kapalı, kare tehdit altında, hâlâ şah, hedef kaçtı). İkinci yanlışta ok tekrar görünür. Sınırsız deneme.
- FR-015 Mini oyunda rakip oynamaz. Tek istisna şah oyunu: kaçıştan sonra sabit cevap `b7–b6`.
- FR-016 Balonda tek kısa cümle, Master'ın sesi yok. Tahta sesleri "Oyun sesleri" anahtarına uyar.
- FR-017 Derslerin sunucuyla işi yoktur: fırça, rating, sıralama, unvan ve seriler değişmez.
- FR-018 Ders bitince tablonun parçası açılır, sonra "Next" ile sıradaki ders gelir. İlk derste "Your first piece!", her taşın sonunda "You learned the Rook!" ve "1/6". Normal sonuç ekranı yok.
- FR-019 Mevcut iz, parıltı, patlama, sallanma ve şah efektleri kullanılır. Yeni: yıldız, boya izi, at zıplaması (L yolu), piyonun ışıkla vezir olması. "Tahta efektleri" kapalıysa ("Hareketi azalt" da kapatır) dersler hareketsiz ama aynı bilgiyle oynanır.

## Harita
- FR-020 Bölüm haritanın en altında, kendi renginde; başlık "Learn the Basics", tablo adı yerine "Painting ?". Numara almaz, diğer bölümlerin numarası ve rengi değişmez.
- FR-021 24 adım. Kilitli adımda taşın ikonu; ulaşılmış adım diğerleri gibi oynat ya da tik gösterir, taş köşesindeki küçük rozettedir. Tahmin butonu, çark ve koleksiyon rozeti yok.
- FR-022 Bitene veya atlanana kadar normal bölümlerin hepsi kilitli görünür.
- FR-023 "I already know this" onay sorar; kabul edilirse bölüm kalkar, oyuncu Section 1'in ilk adımından devam eder.
- FR-024 24. dersten sonra mevcut tablo açılış ekranı ("Painting unlocked!"); ad ilk kez orada (o ana kadar üst bant da söylemez). Kapanınca harita ilk gerçek adıma kayar ve o adımın popup'ı "You know the rules. Now solve your first real puzzle!" ile açılır; butonu ilk bulmacayı açar. Bu anda hesap kaydetme ve puan isteme çıkmaz.

## Tablo
- FR-030 Hokusai, "The Great Wave off Kanagawa", 4 satır x 6 sütun, The Met Open Access (CC0, 45434). `paintings.json`'a konamaz (test yakalar).
- FR-031 Görsel uygulamanın içinde (`assets/basics`), dersler internetsiz çalışır.
- FR-032 Tablonun ve ressamın adı 24. ders bitene kadar hiçbir ekranda, erişilebilirlik etiketinde yok; paylaşım kartında hiç yok. Licenses'ta da adsız: "The painting in Learn the Basics" (bağlantısı müzenin sayfasını açar). Rastgele oyuncu adlarında "Hokusai" yerine "Cassatt". Resmin içindeki Japonca başlık ve imza iki parçada: en son açılan ikisi.
- FR-033 Ad, müze ve bilgi maddeleri `src/features/basics/painting.ts`'te, adın geçtiği tek dosya (test yakalar); kontrol listesi specs/032-painting-screens/facts-review.md'de.

## Kayıt
- FR-040 İlerleme telefonda, oyuncuya göre (MMKV). Uygulama kapanınca kaldığı dersten devam.
- FR-041 Sunucuda sadece `player_basics`: `finished` ya da `skipped`. RLS: oyuncu kendi satırını okur; yazma `record_basics` ile. İnternet yoksa sonra gider. Hesap silinince gider.
- FR-042 Bitirende tablo galeride görünür; "n / N" sayısına ve full collection'a girmez. Bitirmeyende görünmez.
- FR-043 Yeni telefon: `finished` → bölüm haritada bitmiş, tablo galeride; `skipped` → bölüm yok; kayıt yoksa 1. dersten başlar.

## PostHog
- FR-050 `basics_started`, `basics_lesson_completed` (`lesson`, `wrong`, `duration_ms`), `basics_skipped` (`lesson`), `basics_completed`. Her biri oyuncu başına bir kere, dersler ders başına bir kere.

## İlk gerçek bulmaca
- FR-060 Beginner kuralı (tek hamlede mat) onun için de geçerli.
- FR-061 "Your first piece!" en az bir ders bitirene tekrar çıkmaz, normal sonuç ekranı gelir. "Let's uncover your first masterpiece!" bölümü bitirene yazılmaz, atlayana yazılır. Unvan ve seri ekranları ilk bulmacadan sonra yine çıkmaz (specs/037-first-open).

## Kararlar
1. "New to chess" seçildiği sunucuda ayrıca tutulmaz (FR-041 sadece bitirdi/atladı ister). Yeni telefonda kaydı olmayan oyuncu şöyle anlaşılır: beginner, hiç adım çözmemiş ve rating'i hâlâ 600 (beginner 800'den başlar; gerçek bulmaca rating'i değiştirir, dersler bitmeden oynanamaz).
2. Yarım kalmış ilerleme telefon değişince taşınmaz: sadece telefonda tutulması istendi.
3. Bitmiş dersler haritadan tekrar oynanabilir; tekrar hiçbir şey saymaz.
4. Yıldız oyunlarında boşa giden iki hamleden sonra da ok çıkar: yanlış değil, yardım.
5. İmza ve başlık parçaları (sol üst) 23. ve 24. derste açılır.
