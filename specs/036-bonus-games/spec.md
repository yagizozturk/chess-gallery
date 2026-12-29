# Feature Specification: Bonus oyunlar

**Feature Branch**: `bonus-games-v2` | **Created**: 2026-12-29 | **Status**: Uygulandı
`bonus-games` branch'indeki denemenin (034) temiz yeniden yazımı. O branch'ten kod birleştirilmedi.

## Özet
Haritada adımların arasında çarklar durur. Çark bir kere çevrilir, küçük bir satranç oyunu çıkar: Şah bombaları, Hatayı bul, Ünlü maç, Açılış. Bonus ekstradır: kare açmaz, ilerlemeyi, rating'i ve serileri değiştirmez, hiçbir zaman fırça eksiltmez.

## Dil
- FR-001 Uygulama sadece İngilizce, telefonun dili ne olursa olsun. Türkçe metinler dosyada durur, yüklenmez. Yeni metinler sadece `en.ts`'te. Tablo tahmininde Türkçe adlar kabul edilir.

## Çark
- FR-010 Yer: 9 adım → 5. adımdan sonra; 12 adım → 4 ve 8; 16 adım → 5 ve 11. Başka boyutta 12'den azsa 1, değilse 2, eşit aralıklı. Haritanın kendi noktası.
- FR-011 Adımı çözülünce ya da bölümün tablosu tahmin edilince açılır. Yolu tıkamaz.
- FR-012 Oyunu sunucu çeker ve kaydeder, oyuncu başına bir kere. Tür: aktif oyunu olanlar arasından, `bonus_rules.weights` ağırlığıyla; oyuncunun bütün oyunlarını kazandığı tür, kazanılmamışı olan tür varken çıkmaz. Tür içinde önce oynanmamış, sonra kazanılmamış, sonra en eski oynanan.
- FR-013 Şah bombaları ve Hatayı bul kaybedilince aynı türden başka bir konum gelir; hepsi denendiyse en eski oynanan. Skip ya da yarıda çıkmada konum aynı kalır.
- FR-014 Skip her ekranda (çark, tanıtım, oyun, ders, test, sonuç). Sormaz, bir şey kaybettirmez, haritaya döner.
- FR-015 Sadece çevrimiçi. Çevrimdışında nokta kilitli görünür, dokununca nedenini söyler.

## Ödül
- FR-020 İlk kazanışta 15 fırça + 15 dakika x2. Tekrar oynamak ödülsüz; tek istisna açılışta 15'ten 25'e tamamlama (10 fırça, x2 yok).
- FR-021 x2'nin bitişi sunucuda. Yenisi kalana eklenir, en fazla 30 dakika. Çarpan x2'yi geçmez. Haritada geri sayım.
- FR-022 x2 sadece çevrimiçi çözümün puzzle kazancını katlar (ipucu kesintisinden sonrakini). Final bonusunu, bonus ödülünü ve kaybı katlamaz. Çözüm kaydedildiği anda aktifse geçerli.
- FR-023 Bonus fırçası toplama girer (`currency_ledger`, reason `bonus`), unvanı ve sıralamayı etkiler. Unvan atlatırsa kutlama haritadaki mevcut yoldan gelir.
- FR-024 Ödülü sunucu hesaplar; aynı istek iki kere gelirse bir kere verir. Bütün sayılar `app_config.bonus_rules`'ta.

## Oyunlar
- FR-030 **Şah bombaları**: sıradaki tarafın şah çekebildiği her kareye bomba, 3–7 kare, 3 yanlışta biter. Süre oyuncunun rating'ine göre 20/15/12/10 sn, sunucu başlarken belirler ve denemeye yazar, +5 sn ağ payıyla denetler. Sonunda bombalar sırayla patlar.
- FR-031 **Hatayı bul**: rakibin hatasından sonraki konum, 2 tahmin. Boş kare ve kendi taşı hak götürmez. Sonunda cezalandıran hamleler oynar. FEN'den geçerken alma karesi ve sayaçlar silinir, son hamle vurgulanmaz.
- FR-032 **Ünlü maç**: maç en fazla ~15 sn'de oynar ve soru anında durur ("Now you are Morphy"); atlanabilir. Kalan 2–5 hamleyi oyuncu bulur. Her hamleyi sunucu denetler: bulunmamış hamle uygulamaya hiç gelmez. Geri/ileri ulaşılan son konumu geçmez. Hamle başına 2 ipucu, her biri ödülden 3 fırça, en az 5 kalır; ipuçları sunucuda kalır.
- FR-033 **Açılış**: ders (her hamle: usta gösterir ve anlatır, oyuncu aynısını oynar, rakibin cevabı anlatılır), sonra test. Doğruluk = puan / hamle (ilk denemede ipuçsuz 1, yoksa ½), sunucu hesaplar. %100: 25 + x2; %80–99: 15 + x2; altı: ödül yok, test hemen yeniden.

## Kararlar
1. Şah bombalarının süresi **oyuncunun** rating'ine göre (konumunkine değil): "sunucu başlarken belirler" ancak oyuncu değiştikçe anlamlı.
2. x2 sadece unvan barının kurallarını bilen uygulamada (`p_brush_rules`) işler. Sürüm 1.0 çarkı bilmez, kazancı 1.0'daki gibi kalır.
3. Kazancı katlayan çarpan cevapta ayrı alan: `coins.multiplier`; `coins.puzzle` katlanmış sayıdır, `breakdown.coins` katlanmamış.
4. Yarım kalan deneme kapanmaz, dönünce aynısı sürer: Hatayı bul'da harcanan tahmin, Ünlü maçta ipuçları ve bulunan hamleler kalır. Şah bombalarında saat, Açılışta test baştan başlar.
5. Ünlü maçta izleme, yarım kalan denemeye dönünce tekrarlanmaz, kalınan yerden sürer.
6. Kazanılmış bonus aynı oyunla tekrar oynanır.
7. İçerik script'i her bölüme çarkını koyar ve planda olmayan çarkı siler, ama bir oyuncunun çevirdiği çarkı silmez.
8. Oyun türlerinin başlığı ve açıklaması uygulamada (`en.ts`), tek tek maçların başlığı ve açıklaması içerikte (JSON → DB), sadece İngilizce.
9. Açılış testinde rakip taraf (siyah) hamlelerini kendi oynar, ipucu butonu iki seviye gösterir (önce taş, sonra kare); ilk seviyesi bile hamleyi yarım puana düşürür.
10. Ünlü maçta sadece maçta oynanan hamle doğrudur; tek istisna mat eden son hamle: orada mat eden her hamle kabul edilir (Fischer'in maçında iki mat var).
11. Ünlü maç kazanılınca sonuç kartı hemen gelmez: oyuncu maçta gezer, ödülü "Continue" ile görür. Fırça o anda sunucuda çoktan verilmiştir.
12. Turnuvası olmayan (serbest) maçlarda `event` null kalır, şehir yazılmaz.
13. Derste rakibin cevabından sonra "Next" ile geçilir: yorumu okumak için süre sınırı olmasın. Oyuncunun hamlesinin yorumu, o hamleyi oynayana kadar balonda kalır.
14. Açılışta (ders ve test) tahta efektleri yok: efektlerin son sahnesinde rakip pes ediyor, oysa açılışta kimse kaybetmez. Ünlü maçta ayara göre var.
15. Açılışa haritadan her girişte ders baştan başlar; testi hemen yeniden denemek (Try again) dersi atlar. Dersi atlama butonu yok, istenmedi.
16. Bonus ekranlarında ayrı geri butonu yok: başlıktaki "Skip" aynı işi yapar.
17. Ünlü maçta izleme bitince ya da atlanınca düğmeler 0,7 sn kapalı kalır: "Go to my move"a dokunan yanlışlıkla ipucu alıp 3 fırça kaybetmesin.
18. x2 geri sayımı çevrimdışında görünmez, çünkü x2 çevrimdışı çözümde işlemez.
19. Hatayı bul'da oyuncunun şah altında olduğu konumlar elenir: şah çeken taş cevabı ele verebilir.
20. Şah bombaları kaybedilince kaçırılan kareler önce gösterilir, sonra hepsi patlar. Tahtanın sarsılması tahta efektleri açıkken olur.
21. Ünlü maçta maçtakinden farklı hamle "yanlış" sayılmaz: "Good idea, but Morphy played something else. Try again.", isim maçın kazananı. Hamle düz hamle sesiyle oynanıp geri kayar; kırmızı kare, hata sesi, hata efekti ve üzgün Master yok. Hamlenin iyi mi kötü mü olduğuna bakılmaz, motor yok.
