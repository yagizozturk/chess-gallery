# Feature Specification: Unvan barı

**Feature Branch**: `035-title-bar` (main'de) | **Created**: 2026-12-28 | **Status**: Uygulandı; bulutta (FR-019 ve FR-020'nin migration'ı `20261229120000` hariç)
034 numarası `bonus-games` branch'inde kullanıldığı için 035.

## Özet
Her çözümde net bir ödül hissi. Tek görünen sayı fırça (kodda coins); toplamı bir unvan barını doldurur. Yeni para birimi yok, fırça harcanmaz, rating hiçbir ekranda gösterilmez.

## Kurallar
- FR-001 7 unvan × 3 kademe: Ziyaretçi, Çırak, Kalfa, Ressam, Usta, Büyük Usta, Efsane (Visitor, Apprentice, Journeyman, Painter, Master, Maestro, Legend). Eşikler 0, 20, 60, 120, 200, 300, 450, 650, 900, 1200, 1600, 2100, 2700, 3500, 4500, 5800, 7500, 9500, 12000, 15000, 19000. Sonra her 3000 fırça bir yıldız, üst sınır yok. Her kademenin kendi adı var, I/II/III yok: Ziyaretçi, Sanatsever, Öğrenci; Çırak, Eskizci, Çizer; Kalfa, Renkçi, Restoratör; Ressam, Portreci, Freskçi; Usta, Virtüöz, Saray Ressamı; Büyük Usta, Vizyoner, Dâhi; Efsane, İkon, Ölümsüz (İngilizcesi: Visitor, Art Lover, Student; Apprentice, Sketcher, Illustrator; Journeyman, Colorist, Restorer; Painter, Portraitist, Muralist; Master, Virtuoso, Court Painter; Maestro, Visionary, Genius; Legend, Icon, Immortal). Yıldızlar "Ölümsüz ★1". Master'ın kutlaması sadece 7 unvanın ilk kademesinde.
- FR-002 Seviye toplam fırçadan hesaplanır (saklanmaz). Kayıp toplamı bulunulan kademenin ya da yıldızın eşiğinin altına indirmez.
- FR-003 Kazanç: yanlışsız çözüm, `10 × zorluk × süre × seri × ipucu payı`. İpucu payı 0/1/2 ipucuda 1, 0,5, 0; eski doğruluk çarpanının yerine geçer.
- FR-004 Kayıp: en az bir yanlış hamleyle çözmek ya da bırakmak. `round(10 × clamp(1 + (oyuncu − bulmaca)/400, 0,5, 1,5) × k)`, k: 0,3 0,4 0,5 0,6 0,7 0,8 1,0. Yanlış ve ipucu sayısı değiştirmez. Bulmaca bitmez, çözünce kare açılır.
- FR-005 Aynı bulmacada en fazla bir kayıp; sonra çözmek 0 fırça, kare açılır. Tekrar oynamada ne kazanç ne kayıp. Tablo bonusu ve başarım ödülleri her durumda verilir.
- FR-006 Uygulamanın kapanması ve 10 dk boşta kalma kayıp yazmaz; o bulmacada yapılan yanlış unutulmaz.
- FR-007 Hesap sadece sunucuda. Ledger'a gerçekten düşen miktar yazılır (`puzzle_loss`, negatif). Çevrimdışı kuyruk oynanma sırasıyla aynı kurala girer.
- FR-008 Sıralama net fırçayı sayar; 0 ve altı listede yoktur, kendi satırında 0 görünür.
- FR-009 Bütün sayılar tek yerde: `app_config.brush_rules`; uygulama `get_journey.brush_rules`'tan alır.
- FR-019 İpucu da yanlış hamle gibi hatırlanır: alındığı anda `record_hint` ile sunucuya, ayrıca cihaza yazılır. Uygulama kapanıp açılınca (ya da 10 dk boşta kalınca) bulmacanın iki ipucundan düşer ve fırça payını belirler. Rating ve temiz seri eskisi gibi sadece o denemenin kendi hata ve ipucuna bakar.
- FR-020 Sürüm 1.0'da unvan barı yok. Yeni uygulama kuralları bildiğini söyler: `save_puzzle_attempt`'te `p_brush_rules` (varsayılan false), çevrimdışı kuyrukta her denemenin kendi `brush_rules` alanı. Söylemeyen sürümde kayıp yazılmaz, kazanç 1.0'ın formülüyledir (`private.puzzle_coins_v1`: doğruluk çarpanı), `brush_outcome` boş kalır ve o denemenin hatası, ipucu, bırakması güncellemeden sonra oyuncuya sayılmaz. 1.0'dan kalan kuyruk güncellemeden sonra da 1.0 kurallarıyla işlenir.

## Ekranlar
- FR-010 İpucu butonunda küçük yazı: ilk ipucuda "Yarım fırça", ikincide "0 fırça". Yanlış yapıldıysa, tekrar oynamada ya da bulmaca kaybedildiyse yok.
- FR-011 Bırakma penceresi kaybedilecek fırçayı yazar (0 ise yazmaz; çevrimdışında "yaklaşık").
- FR-012 Sonuç ekranı, sırayla: büyük tablo ve açılan kare (1,4 sn); tablo yukarı kalkıp tamamen gider, yerine boya tüpü gelir (0,4 sn); haznede net sayı sayar, boya hareket eder (kazançta tek ses ve hafif titreşim); unvan + kademe; altında üç ince çubuk. Boyanın üstündeki beyaz çizginin yanında oyuncunun toplam fırçası, tüpün üstünde sıradaki kademe ve eşiği ("Renkçi · 650"). Süreler `result-timing.ts`.
- FR-012a Üç çubuk (`solveMarks`, sunucunun `breakdown`'undan): Temiz (hata ve ipucu yok; yoksa "1 ipucu"), Hız (süre sınırı içinde; "48 sn"), Seri (bu çözümden önce üst üste 5 hatasız; "3/5"). Dolan altın olur ve tik alır, dolmayan mor kalır. Üçü de doluysa tüpün çerçevesi altın olur ve "Başyapıt!" mührü basılır. Kayıpta çubuklar boş ve soluk, Temiz "1 yanlış". Tekrar oynama, bırakma, daha önce kaybedilmiş bulmaca ve senkron bekleyen çözümde çubuk yok, "16 sn · %50 doğruluk" satırı var (bırakmada sadece süre).
- FR-013 Durumlar: kazanç "Bulmaca çözüldü!" +N; iki ipucu "İpucuyla çözüldü" 0; yanlışla "Zor oldu ama çözdün!" −N; bırakma "Bu sefer olmadı", tablo yok, tüple başlar. Eşikteyse −N yok. Bonus tek net sayıda, yanında "tablo bonusu". Kademe: boya üste vurur, tüp parlar, boşalır, artan dolar.
- FR-014 Yeni unvan: Devam'a basınca tam ekran kutlama (konfeti sadece burada, usta, balonda metin), sonra seri ekranları. Tahmin bonusu ya da senkronla gelen yeni unvan haritada kutlanır.
- FR-015 Devam baştan çalışır; ekrana dokunmak son hale atlar; "Hareketi azalt"ta önce açılmış tablo, sonra doğrudan son hal; iPhone SE'de kaydırmadan sığar.
- FR-016 Harita üst barında bar yok (2026-12-28'de kaldırıldı, kafa karıştırdı). Profilde unvan, kademe, yatay tüp, "Renkçi için N fırça" ve unvan yolu (FR-018). Sıralamada ismin altında unvan ve yıldız.
- FR-018 Unvan yolu (`title-road.tsx`): 7 unvan, sonu üstte, her satırda başladığı fırça. Oyuncunun unvanı üç kademesine açılır (Kalfa 450, Renkçi 650, Restoratör 900), diğerleri tek satır; ulaşılmamışlar soluk ve kilitli. Hep 9 satır; Ölümsüz ve yıldızlarda üç satır önceki, şimdiki ve sıradaki yıldızdır. Profilde sabit durur. Sonuç ekranında kademe atlanınca, ekran bittikten 0,8 sn sonra tüpün yerine gelir ve oyuncunun işareti eski satırdan yenisine tırmanır; ekran bitince tüpe dokunmak yolu her zaman açıp kapar. Yeni unvanda sıra: yol, Devam, usta kutlaması.
- FR-017 Rating kalktı: sonuç ekranı, Profil, adım popup'ı, bulmaca ekranı.

## Teknik
- Migration: `20261228120000_title_bar_enum.sql`, `20261228120100_title_bar.sql`, `20261229120000_title_bar_old_app.sql` (bu sonuncusu buluta 1.1'den önce gitmeli: yeni uygulama eski sunucuya kayıt yapamaz). Yeni sütunlar `puzzle_attempts.mistake`, `brush_outcome`, `coins_lost`; yeni RPC `record_wrong_move`.
- `save_puzzle_attempt` cevabı: `coins.lost`, `coins.outcome` (gain, hints, loss, spent, replay, unpaid), `balance { before, after }`. `coins.total` hiç negatif olmaz, eski sürüm bozulmaz.
- Çevrimdışında fırça miktarı bilinmez: tüpte "Bekliyor", sayı senkronla gelir.
- Mevcut oyuncu: cihaz ilk açılışta bulunduğu seviyeyi sessizce kaydeder (`title-seen.ts`), geçmiş kutlanmaz.
- PostHog: `title_level_up { level }`, `brush_lost { amount, level }`.
- `bonus-games` main'e birleşirken: o branch de `finish_attempt`, `start_puzzle_attempt` ve `get_journey`'i yeniden tanımlıyor; bu migration daha geç tarihli olduğu için ikisi elle birleştirilmeli.

## Doğrulama
- pgTAP: `021_title_bar.test.sql`, `022_title_bar_old_app.test.sql`. Jest: `src/features/titles/__tests__`, `src/features/puzzle/__tests__`.
