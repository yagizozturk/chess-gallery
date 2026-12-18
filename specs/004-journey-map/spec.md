# Feature Specification: Yolculuk haritası

**Feature Branch**: `004-journey-map` | **Created**: 2026-12-09 | **Status**: Implemented, ekranları [008](../008-single-map/spec.md) ile değişti

> Ana harita ve bölüm haritası ekranları (US1, US2, FR-007, FR-012) artık yok; yerlerini tek harita aldı. Tahmin akışı (US3), `get_journey`, imzalı URL ve başlık kuralları geçerli.

## Özet
İki seviyeli harita. Ana harita (Harita tab'ı) her tablo için bir durak gösterir. Bölüm haritası tek tablonun adımlarını (chapter) ve üstte çerçeveli tabloyu gösterir. Tahmin modalı ve yer tutucu puzzle ekranı da bu dilimde. Veri tek RPC'den gelir: `get_journey()`. Bölüm haritası için `get_section_state` genişletildi.

## User Stories

### US1: Ana harita (P1)
Parşömen / galeri planı üzerinde dikey, kıvrımlı bir yol çizilir; her aktif section bir duraktır.
- Durak, çerçeveli bir tablo kutusudur. Açılmış kareler imzalı URL ile görünür, kapalı kareler kadife örtü altındadır.
- Etiket: bilinmiyorsa "Tablo {n}" + ilerleme (4/9); tahmin edildiyse ya da bittiyse ad + sanatçı.
- Durumlar:
  - **kilitli**: gri, kilit simgesi;
  - **aktif**: nefes alan parıltı;
  - **tamamlandı**: altın çerçeve ve rozet.
- Açılışta aktif durağa otomatik kaydırılır.
- Kilitli durağa dokununca "Önceki tabloyu tamamla veya tahmin et" mesajı çıkar.
- **Kabul**: kilitli section için istemciye kare URL'si, ad veya sanatçı gelmez (pgTAP).

### US2: Bölüm haritası (P1)
- Yol aşağıdan başlar, kıvrılarak yukarı çıkar; adım sayısı = grid_rows × grid_cols.
- Adım durumları:
  - **tamamlandı**: altın, tik;
  - **aktif**: büyük, parlayan, at taşı;
  - **kilitli**: gri, numaralı.
- Final adımı daha büyük, kare biçimli bir "Final Reveal / Büyük Açılış" adımıdır.
- Üstte büyük çerçeveli tablo var: açılmış kareler görünür, kapalı kareler örtülüdür.
- Aktif adıma dokunmak puzzle ekranını açar (bu dilimde yer tutucu).
- **Kabul**: adım durumları `get_section_state.chapters` ile birebir uyuşur.

### US3: Tabloyu tahmin et (P1)
- Üstteki "Tabloyu Tahmin Et" düğmesi:
  - tahmin hakkı varsa aktiftir;
  - yoksa pasiftir ve "{n} kare sonra" yazar;
  - henüz hiç kare açılmadıysa "Önce bir kare aç" yazar.
- Serbest metin modalı `guess_painting`'i çağırır.
  - Yanlış tahminde modal sallanır ve bir sonraki hakkın ne zaman geleceği söylenir.
  - Doğru tahminde pencere kapanır, tablo tam ekran açılır ve konfeti patlar; coin görüntüleyici kapanınca bildirilir (başarımlar şimdilik gösterilmez). Modal kapanınca örtüler kare kare kalkar ve tam görsel görünür.
- `guess_unlocked` geldiğinde (puzzle sonrası) "Yeni tahmin hakkın var!" mesajı çıkar.
- Doğru tahminden sonra:
  - düğme "Sıradaki tabloya geç" olur;
  - oyuncu aynı section'daki puzzle'lara devam edebilir.

## Gereksinimler
- FR-001 `get_journey()`: SECURITY DEFINER, sadece `authenticated`. Tek çağrıda tüm aktif section'ları döner. İmzalama tek seferde yapılır (`private.sign_storage_paths`, 60 dk).
- FR-002 Kilitli section: `tiles = []`, `tiles_open = 0`, `painting` sadece `{id, width, height}` (oran için). Ad, sanatçı, tam görsel ve kare yolları dönmez.
- FR-003 `get_section_state` dönüşüne `chapters: [{chapter_id, order_index, is_final, completed}]` eklendi.
- FR-004 Görseller `expo-image` ile önbelleğe alınır. Önbellek anahtarı token'sız yoldur (`cacheKey`), bu yüzden yenilenen imzalı URL görseli tekrar indirmez.
- FR-005 URL süresi:
  - sorgular `urls_expire_at`'ten 5 dk önce kendini yeniler;
  - bir görsel yine de yüklenemezse (`onError`) sorgu geçersiz kılınır ve URL'ler yeniden istenir.
- FR-006 Animasyonlar Reanimated ile (parıltı, örtü kalkışı, modal), yol `react-native-svg` ile çizilir.
- FR-007 Görsel dil: sıcak, el çizimi hissi. Şimdilik basit şekil ve renkler kullanılıyor. Görseller `src/features/map/art/` altında tek yerde toplandı; gerçek illüstrasyonlar gelince sadece bu dosyalar değişir.
- FR-008 Tüm metinler i18n'de (tr / en).

## Açık Sorular (seçilen varsayılanla)
1. **Görsel referanslar**: mesajda sözü edilen referanslar bana ulaşmadı. "Sıcak, el çizimi" yorumum:
   - parşömen zemin, mürekkep noktalı yol, altın varak;
   - kadife örtü, ceviz / altın çerçeve.
   → *Güncelleme*: referansların `docs/design/` altında olduğu söylendi ama klasör projede yok. Gözden geçirme henüz yapılamadı.
   → *Karar*: `docs/design` yok; harita görselleri ayrı bir dilimde gelecek. Kapandı.
2. **"Tamamlandı" tanımı**: section, doğru tahmin edilince ya da tüm kareler açılınca "completed" sayılır (altın çerçeve). Tahmin edilip bitirilmemiş section'da oyuncu oynamaya devam edebilir. Sonraki section tahminle açılır. → *Karar*: kalsın. Tüm kareleri açılmış section'lar ayrıca "Tam koleksiyon" rozeti alır (bkz. FR-009).
3. **`focus_section_id`**: açık olup bitmemiş ilk section. Hepsi bittiyse son tamamlanan, hiçbiri yoksa ilki. Haritanın otomatik kaydırdığı durak budur.
4. **Final Reveal'ın Türkçesi**: "Büyük Açılış". → *Karar*: kalsın.
5. **Tablo adları** → *Karar*: `painting_titles` ile dile göre gösterilir, yoksa en'e düşer (FR-010).
6. **Sıradaki tabloya geç**: journey'de bu section'dan sonra gelen ilk kilitsiz section'a gider (bitmiş olsa bile). Yoksa düğme gizlenir.
7. **Önbellek** → *Karar*: kare yolları sürümlü (FR-011), yeniden dilimlemede önbellek anahtarı değişir.
8. **Uzun section'larda kaydırma** → *Karar*: tablo üstte küçük ve yapışkan durur (FR-012).

## Güncelleme (005 dilimiyle uygulandı)
- FR-009 **Tam koleksiyon**:
  - tüm kareleri açılan section ana harita etiketinde ve bölüm başlığında altın "Tam koleksiyon" rozeti gösterir;
  - `save_puzzle_attempt` section'ı bitiren çözümde `full_collection` başarımını verir.
  - → *Karar (005 kararları)*: coin her tam section için ayrı verilir: `currency_ledger` reason `full_collection` + `section_id`, section başına tek, tutar `sections.full_collection_bonus` (30). Başarım ilk seferde kalır ve coin vermez.
- FR-010 **Dile göre başlık**:
  - `painting_titles(painting_id, locale, title, artist_display)` tablosu, RLS açık, istemciye kapalı;
  - `get_journey`, `get_section_state` ve `guess_painting` `p_locale` alır (varsayılan en);
  - sıra: tam locale → dil kısmı → en → `paintings.title/artist`;
  - seed'de tr ve en var.
- FR-011 **Sürümlü kare yolları**:
  - yol `{section_id}/v{n}/{tile}.webp`, sürüm `sections.tile_version`'da;
  - dilimleme scripti sürümü artırır, yükler, sonra `tile_version`'ı günceller ve eski sürümleri siler.
- FR-012 **Yapışkan tablo**:
  - en üstte tablo tam boyuttadır;
  - kaydırdıkça 104 pt yüksekliğe küçülür ve üstte sabit kalır, arkasında parşömen geçişi olur;
  - küçükken dokununca büyür (arka plan kararır); tekrar dokunmak veya kaydırmaya başlamak küçültür.
