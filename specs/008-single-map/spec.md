# Feature Specification: Tek harita

**Feature Branch**: `008-single-map` | **Created**: 2026-12-11 | **Status**: Implemented

> Düğmelerin görünümü ve yolun çizimi [009](../009-map-buttons/spec.md) ile değişti.

## Özet
İki harita ekranı (yolculuk haritası ve bölüm haritası) tek, kesintisiz, dikey kaydırılan bir haritaya indi. Tüm aktif section'lar sırayla tek listededir. Her section yapışkan bir başlık bandıyla başlar, altında adımları 1'den N'e iner. 004'ün iki ekranının yerini alır; 006 (harita görselleri) iptal edildi.

## User Stories

### US1: Tek listede yolculuk (P1)
- Section'lar sırayla, adımlar yukarıdan aşağıya. Adım sayısı = kare sayısı, son adım Büyük Açılış.
- Düğümler S / zigzag yolu izler; çözülen kısım düz ve renkli, kalan kısım noktalıdır.
- Her section'ın kendi renk teması vardır (arka plan, yol, bant, düğüm). Geçiş arka plan renginden anlaşılır.
- Düğüm durumları:
  - **çözülmüş**: section renginde, tik;
  - **sıradaki**: büyük, parlayan, at taşı;
  - **açık**: numaralı, renkli halka. Erken tahmin edilen tablonun sıradaki adımı; oynanabilir ama harita artık sonraki section'ı gösterir;
  - **kilitli**: gri, numaralı.
- **Kabul**: adım durumları `get_section_state` ile birebir aynı (pgTAP).

### US2: Başlık bandı (P1)
- Sol: "Bölüm {n}", ilerleme (4/9) ya da "Tam koleksiyon" rozeti. Altında tablonun adı: tahmin edilene veya section bitene kadar "Tablo ?", sonra kullanıcının dilinde gerçek ad.
- Adın altında:
  - tahmin hakkı varsa altın "Tabloyu Tahmin Et" düğmesi;
  - yoksa "Tahmin {n} kare sonra" ya da "Tahmin için bir kare aç";
  - ad belli olduysa sanatçı;
  - section kilitliyse "Kilitli".
- Sağ: tablonun o anki hali (açık kareler, kapalı kareler örtülü). Dokununca tam ekran açılır.
- Bant üstte sabit kalır, sonraki section'ın bandı onu yukarı iter.

### US3: Sıradaki adım (P1)
- Harita sıradaki adım ekranın ortalarındayken açılır.
- Adım görünmüyorsa altta yön oklu "Sıradaki adım" düğmesi çıkar; dokununca oraya kaydırır.
- Puzzle'dan dönünce (Büyük Açılış dışında) yeni karenin örtüsü banttaki resimde kalkar, ardından 4. kare açıldıysa ve tablo tahmin edilmediyse "Tablonun adını tahmin edebilirsin!" bildirimi gelir (tahmin ilk kareden beri açık, bildirim bekler). Section'ın sıradaki adımı görünmüyorsa harita oraya kayar.

### US4: Tabloyu tam ekran gör (P1)
- Banttaki resimden ya da çözülmüş Büyük Açılış adımından açılır.
- İki anda kendiliğinden açılır:
  - **doğru tahmin**: tahmin penceresi kapanınca tablo örtülü haliyle gelir, kalan örtüler sırayla kalkar;
  - **Büyük Açılış çözülünce**: son karenin örtüsü tam ekranda kalkar. Tablo daha önce tahmin edildiyse doğrudan açık gelir.
- Kendiliğinden açıldığında ad, örtüler kalktıktan sonra belirir.
- Tablo kendi oranında, ekrana sığan en büyük boyda gösterilir. Altında ad, sanatçı, yıl ve müze; ad belli değilse "Tablo ?" ve açık kare sayısı.
- Herhangi bir yere dokunmak kapatır.

## Gereksinimler
- FR-001 Harita tek RPC ile çizilir. `get_journey` her section için ayrıca `chapters`, `next_chapter_id`, `can_guess`, `guesses_left`, `tiles_until_next_guess` döner.
- FR-002 Kilitli section adımlarını listeler ama ilerleme, kare, ad, sanatçı ve oynanabilir adım vermez.
- FR-003 Liste sanallaştırılır ve her satırın yüksekliği sabittir (`map-rows.ts`).
- FR-004 Section renkleri tek yerdedir: `src/theme.ts` → `sectionPalettes`. Haritadaki sıraya göre atanır, palet bitince başa döner. Her palette bant yazısı ve arka plan yazısı en az 4.5:1 kontrast verir (Jest).
- FR-005 Sıradaki adım: `focus_section_id` section'ının `next_chapter_id`'si. Tüm section'lar bittiyse yarım kalan ilk section'ınki. O da yoksa düğme gösterilmez.
- FR-006 Örtüler kendi animasyonunu yönetir; layout animasyonu (`entering` / `exiting`) kullanılmaz.
- FR-007 Tahmin coin'inin bildirimi, tam ekranın altında kalmasın diye o kapanınca gösterilir.

## Doğrulama
- pgTAP 375, Jest 95, typecheck, `supabase db lint`, `supabase db diff` (migration zinciri boş veritabanında kuruluyor, fark yok).
- iOS simülatörü (iPhone 17 Pro, iOS 26.2, Expo Go), Türkçe, yeni bir misafir oyuncuyla: 9 adım çözüldü, 6. adımdan sonra tablo doğru tahmin edildi, Büyük Açılış tam ekran açıldı. Ayrıca 43 section'lık sahte listeyle uzun sıçramalar.
- Kendiliğinden açılma üç durumda denendi: tahminsiz final, doğru tahmin, önceden tahmin edilmiş tablonun finali.
- Düğmeler debugger üzerinden tetiklendi. **Gerçek parmak dokunuşu ve kaydırması denenmedi.**
- Görüntüler: `screenshots/` (mavi çark Expo Go'nun düğmesidir).

## Kararlar
1. **Büyük an** → tam ekran kendiliğinden açılır (US4, FR-007).
2. **Yakınlaştırma** → tam ekranda iki parmakla yakınlaştırma olmayacak.
3. **Yön**: ilk adım üstte, yol aşağı iner. Eski bölüm haritası aşağıdan yukarı çıkıyordu; section başındaki yapışkan bant yukarıdan aşağıyı gerektiriyor.
