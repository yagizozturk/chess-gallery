# Feature Specification: Puzzle ekranı düzeltmeleri

**Feature Branch**: `puzzle-polish` (temel: `origin/main`) | **Created**: 2027-01-02 | **Status**: Uygulandı, birleştirilmedi

## Özet
Haritadaki altın adım doğrudan puzzle'ı açar. Taktiğin adı ancak çözünce söylenir. Zorlanan oyuncu ek ipucu alır. Hiç dokunulmamış puzzle'dan sormadan çıkılır. Migration, yeni paket ve yeni ses yok; sunucunun kuralları değişmez.

## Haritadan puzzle'a
- FR-001 Oynanabilir adıma basınca puzzle, derslerde ders hemen açılır. Adım popup'ı ve `get_chapter_preview` isteği uygulamadan kalkar (RPC sunucuda kalır: yayındaki 1.0 kullanıyor).
- FR-002 Arka arkaya dokunuş tek ekran açar; harita yeniden öne gelince kilit kalkar. Liste hareket ederken (ve durduktan sonraki 120 ms) adım açılmaz.
- FR-003 Kilitli, çözülmüş adımlar ve çarklar bugünkü gibi.
- FR-004 Dersler bitip tablo kapanınca harita ilk gerçek adıma kayar; "You know the rules. / Now solve your first real puzzle!" toast olarak gelir.

## Dokunulmamış puzzle
- FR-010 Bu puzzle'da (önceki ziyaretler dahil) hamle ve ipucu yoksa geri tuşu sormadan haritaya döner. Sunucuya ya da kuyruğa kayıt gitmez; açık deneme olduğu gibi kalır, adım aynı puzzle'la açılır (çevrimdışında paketin puzzle'ı).
- FR-011 Hamle ya da ipucu varsa bugünkü kural: sorulur, onaylanırsa bırakılmış sayılır.

## Taktik adı
- FR-020 Çözmeden önce hiçbir yerde yok: popup, tahtanın altı ve efektlerin "FORK! / PIN! / SKEWER!" yazıları dahil.
- FR-021 Çözünce balon: "Solved! That was a fork." Cümleler tema başına `puzzle.solvedThemes`'te. Açılış, oyun ortası, oyun sonu türleri, Best Move ve listede olmayan temalar: sadece "Solved!".
- FR-022 Cümleyi ses repliği ve combo ezmez; mat varsa önce "CHECKMATE!" (1,1 sn). Efektler kapalıyken cümle en az 2 sn kalır, tahtaya dokunmak ya da geri tuşu atlar.

## Ek ipucu
- FR-030 Puzzle'ın ipuçları bitince sayaç 0'dan başlar; 3 yanlış hamlede 2 ipucu daha verilir. Onlar da biterse kural tekrar işler.
- FR-031 Balon "Here are 2 more hints. You can do this!", buton "Hint · 2 left". Yeni ipucu aynı hamlede de baştan verilir (önce taş, sonra kare).
- FR-032 Sunucuya ve kuyruğa giden ipucu sayısı puzzle başına en fazla 2. Fırça hesabı değişmez.
- FR-033 Ek ipuçları ve sayaç telefonda (`puzzle-memory.ts`) tutulur: kapatıp dönünce ve puzzle baştan başlayınca kaldığı yerden devam eder.
- FR-034 Sadece adımların puzzle'larında; dersler ve bonus oyunlar aynı.

## Balon, buton, süre
- FR-040 İlk ipucu "Look at this piece.", ikinci "Move it here." Üçüncü yanlışta hâlâ ipucu varsa "Would you like a hint?". Bu cümleleri de ses repliği ezmez.
- FR-041 Yanlış hamle 800 ms kalır, "??" buna uyar.
- FR-042 Tahta yüklenirken buton pasif "Hint"; "No hints left" sadece ipuçları bitince.
- FR-043 Kayıt hatası: "Your solve isn't saved yet. Try again."
- FR-044 Tahtanın altında sadece ortalı hamle sayacı. Satırın yüksekliği sabit: tahta ve buton yerinde kalır.

## Vazgeçme penceresi
- FR-050 Tahmin penceresinin dilinde modal: "Give up this puzzle?", varsa fırça kaybı, açıklama; sarı "Keep playing", sade "Give up". Dışına basmak ve Android geri tuşu "Keep playing".

## Kararlar
1. Yanlış hamlenin 800 ms'si sadece adımların puzzle'ında: bonus oyunlar ve dersler 450 ms'de kalır.
2. Puzzle'ı başka bir hamleyle mat ederek çözene taktik adı söylenmez: onun hamlesi o taktik değildi.
3. Ek ipuçları verilince tahtadaki eski ipucu işareti kalkar, buton yeniden çalışır.
4. Dokunulmamış puzzle'dan çıkmak aksilik sayılmaz (değerlendirme isteğini geciktirmez); `first_puzzle_quit` yine gider.

## Bilinen sınır
- Sunucunun saati ilk açılışta başlar ve 10 dakika durmaz: dokunmadan çıkıp bu süre içinde dönenin hız puanı aradaki süreyi de sayar. Düzeltmesi migration ister.
