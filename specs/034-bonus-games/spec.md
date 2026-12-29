# Feature Specification: Bonus oyunlar (paket 1)

**Feature Branch**: `bonus-games` | **Created**: 2026-12-27 | **Status**: Uygulandı (lokal), buluta gönderilmedi

## Özet
Haritada yolun üstünde, adımların arasında sandıklar ve çarklar durur (Duolingo'daki gibi, kendi noktaları). Altındaki adım çözülünce açılır, içinden küçük bir satranç oyunu çıkar. Bonus atlanabilir, sonradan oynanabilir; tablo karesi açmaz, puanı, seriyi ve ilerlemeyi değiştirmez.

## Gereksinimler
- FR-001 Bonus = haritada bir yer (`bonus_placements`): section, `after_step` (o adım çözülünce açılır), tür (`chest`: oyunu belli, `wheel`: oyunu sunucu çeker).
- FR-002 Oyun tipleri: `check_bombs`, `find_blunder`, `finish_like_master`, `famous_game`. Sonrakiler: opening, threat_finder, safe_move, vs_computer (yapılmadı).
- FR-003 check_bombs: sıradaki tarafın şah çekebildiği (açarak şah, terfi, mat dahil) her kareye 10 sn içinde bomba. 3 yanlışta biter. Oyun bitince (kazanınca da kaybedince de) konan bombalar sırayla patlar, kareler isli kalır; bulunmayan kareler gösterilmez. Uygulama her dokunuşa kendi hesabıyla anında cevap verir, sonucu sunucu doğrular (süre + 5 sn ağ payı).
- FR-004 find_blunder: rakibin hatasından sonraki pozisyon, "Hangi taş hatalı oynadı?". 2 hak, her tahmini sunucu değerlendirir. Son hamle vurgusu yok; FEN'in geçerken alma karesi ve hamle sayaçları da silinir. Bitince cezalandıran yol tahtada oynar. Boş kareye ya da kendi taşına dokunmak hak götürmez.
- FR-005 finish_like_master ve famous_game mevcut puzzle player ile oynanır (`usePuzzlePlayer`, `bonus`). Çözen kazanır; yanlış hamle tekrar denenir. Her hamlede 2 ipucu (önce taş, sonra kare); her ipucu ilk kazanışın ödülünden 3 fırça eksiltir, en az 5 fırça kalır. Kalan ödül oyun sırasında yazar, hesabı sunucu yapar. "Usta gibi bitir"de oyuncu adı geçmez.
- FR-005a famous_game: tahtanın altında iki tarafın adı, oyuncunun tarafı işaretli.
- FR-006 Kaybeden istediği kadar dener. Kazanılmış bonus ödülsüz tekrar oynanır.
- FR-007 Çark oyuncu başına bir kere çevrilir. Sonucu sunucu ağırlıklı seçer ve kaydeder; animasyon orada durur. Yarıda çıkan oyuncu dönünce çıkan oyunu bulur.
- FR-008 Ödül yalnız ilk kazanışta: sandık 25 fırça; çark 15 fırça + 15 dk x2. Aynı cevap iki kere gelirse aynı sonuç döner, ödül bir kere verilir.
- FR-009 x2: bitişi sunucuda. Yalnız çevrimiçi çözümün puzzle fırçası çarpılır (final bonusu, bonus ve başarım değil; çevrimdışı çözüm değil). Yeni x2 süreye eklenir, en fazla 30 dk birikir, çarpan x2 kalır. Haritada sağ üstte geri sayım.
- FR-010 Rozetler: her tipte ilk kazanış ve 10. kazanış (farklı bonuslar sayılır). Mevcut `achievements` tablosu, fırça ödülleri 0.
- FR-011 Çevrimdışında düğüm kilitli görünür, dokununca "Bonus oyunlar internetle oynanır".
- FR-012 "Hareketi azalt" açıkken çark dönmez, sonucu gösterir; bombalar animasyonsuz iz bırakır; düğümün ışığı durur; konfeti yok.
- FR-013 Metinler İngilizce (uygulama şimdilik sadece İngilizce, 2026-12-29); Türkçeleri tr.ts'te ve DB'de duruyor ama gösterilmiyor.

## Sayılar
Hepsi `app_config`'de, `bonus_` ile başlar: ödüller, ipucu bedeli (`bonus_hint_cost`) ve taban (`bonus_min_coins`), x2 süresi ve sınırı, yanlış ve tahmin hakkı, çark ağırlıkları (varsayılan 3 / 3 / 3, ünlü maç 1).

## Kararlar (uygulamada verildi, değiştirilebilir)
- finish_like_master ve famous_game'de kaybetme yok: normal puzzle gibi çözülene kadar denenir.
- Rozetlerin fırça ödülü 0.
- "10 kazanış" aynı bonusu tekrar kazanmayı saymaz.
- Sandık oyunları sırayla döner; ünlü maç varsa o da sıraya girer.

## Bilinen sınırlar
- `move_sequences` tablosu bu işten önce de istemciye açıktı (normal puzzle'lar için). find_blunder'ın RPC'leri cevabı göndermez, ama API'yi elle sorgulayan biri aynı dizilimi o tabloda arayıp hatalı hamleyi bulabilir. Kapatmak tablonun okuma iznini kaldırmayı gerektirir.
- Bonusun puzzle'ı havuzda da kalır: oyuncu aynı puzzle'a ileride bir adımda rastlayabilir.
- İkonlar geçici, hepsi `src/features/bonus/bonus-art.tsx` içinde.
