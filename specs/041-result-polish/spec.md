# Feature Specification: Sonuç ekranı ve sonrası

**Feature Branch**: `result-polish` (temel: `origin/main`) | **Created**: 2027-01-02 | **Status**: Uygulandı, birleştirilmedi

## Özet
Vazgeçen oyuncu doğrudan haritaya döner. Sonuçtan sonra en fazla bir tam ekran çıkar, atlanan seri haritada küçük bir bildirim olur. Açılan parça ve tablonun ilerlemesi daha belli. Migration, yeni paket, yeni ses ve yeni çizim yok; fırça kuralları, tüp, çubuklar, mühür, tekrar çözüm, ilk puzzle, dersler ve bonus oyunlar aynı.

## Vazgeçme
- FR-001 Vazgeçmeyi onaylayınca sonuç ekranı açılmaz, harita gelir. Kayıt, fırça kaybı, kuyruk ve analitik aynı.
- FR-002 Haritadaki fırça sayısı ekran kayınca eskisinden yenisine sayarak iner (yaklaşık 0,7 sn). "Hareketi azalt" açıksa direkt yeni sayı. Çevrimdışında kayıp senkronla öğrenilir, sayı o zaman iner.
- FR-003 Kayıt başarısızsa eskisi gibi haritaya dönülür, sayı değişmez.

## Sonuçtan sonra
- FR-010 En fazla bir tam ekran: yeni unvan > gün serisi > puzzle serisi.
- FR-011 Çözüm tabloyu tamamladıysa seri ekranı yok; yeni unvan yine gösterilir.
- FR-012 Atlanan seri haritada bir kere bildirim: "3-day streak!" ya da "10 clean solves in a row!"; ikisi de atlandıysa sadece gün serisi. Harita sakinken gelir: tablo, tahmin, unvan ve hesap penceresi kapanmadan çıkmaz.
- FR-013 Gün serisi 1 iken ekran da bildirim de yok. Sayım aynı.
- FR-014 Puzzle serisi ekranı 5, 10, 25, 50, 100 ve sonra her 50'de. Para sırası yeni hedefe göre; hedef ondan uzaksa sırada bu çözüm, hemen öncesi ve sonrası, "···" ve hedef durur.

## Açılan parça
- FR-020 Tablonun altında haritadaki kartın çubuğu ve "4/9": perde kalkarken 3/9'dan 4/9'a dolar. Çözülen adımlar sayılır, tablo tahmin edilmiş olsa da. Tabloyla birlikte gider. Ad yazmaz.
- FR-021 Yeni parça kısa süre altın çerçeveyle parlar; "Hareketi azalt" açıksa çerçeve sabit durur.
- FR-022 Tablo 2 sn kalır. Dokunmak sona atlar, Continue ilk andan çalışır.

## Unvan yolu
- FR-030 Yeni unvanda yol kendiliğinden açılmaz (arkasından kutlama gelir); aynı unvanın kademesinde eskisi gibi açılır.
- FR-031 Tüpe dokunmak yolu her zaman açıp kapar. Tüpün üstündeki sıradaki kademe küçük bir buton gibi görünür.

## Kararlar
1. Gün serisi ekranı gösterildiyse aynı çözümde atlanan puzzle serisi de bildirim olur.
2. Fırça sadece vazgeçince sayarak iner; hatalı çözümün kaybını sonuç ekranı zaten saydı.
3. Çubuk ve parıltı ilk puzzle'da ("Your first piece!") yok: o akış olduğu gibi kaldı.
4. Master'ın seri replikleri (3, 5, 10) değişmedi: onlar ekran değil ses.
5. Değerlendirme isteği seri bildirimini bekler.
