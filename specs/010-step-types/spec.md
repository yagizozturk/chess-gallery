# Feature Specification: Adım türleri

**Feature Branch**: `010-step-types` | **Created**: 2026-12-11 | **Status**: Implemented

## Özet
Haritadaki her adımın bir türü var ve düğmesindeki ikonu bu tür belirler. Tür veritabanında, `chapters.type` sütununda durur.

## Gereksinimler
- FR-001 `chapters.type`: mevcut `puzzle_type` enum'u, varsayılan `tactic`. `get_journey` ve `get_section_state` her adımla birlikte döndürür, kilitli section'larda da.
- FR-002 İkonlar (`src/features/map/step-icons.ts`): `tactic` Swords, `opening` BookOpen, `famous_game` Trophy. Uygulamanın tanımadığı tür yıldız gösterir (veritabanına sonradan tür eklenirse eski sürüm bozulmasın).
- FR-003 İkon her durumda görünür; durumu renk anlatır (altın çözülmüş, section rengi oynanabilir, gri kilitli). 009'daki tik, yıldız ve kilit kalktı.
- FR-004 Büyük Açılış türü ne olursa olsun resim ikonunu korur.
- FR-005 Ekran okuyucu türü de söyler: "Adım 3, Açılış".

## Kararlar
- **Tür puzzle'ı seçmez**: puzzle hâlâ yalnızca oyuncunun rating'ine göre seçilir. İçerikte sadece taktik puzzle'ları olduğu için "Açılış" adımında da taktik gelir.

## Bir adımın türünü değiştirmek
```sql
update public.chapters set type = 'opening' where section_id = '<section id>' and order_index = 3;
```
Yeni tür: migration ile enum'a değer, `step-icons.ts` içine ikon, `section.stepTypes` ve `puzzle.prompt` çevirileri.

## Doğrulama
- Jest, typecheck, `supabase test db` (377), `supabase db lint`. iOS simülatörü (`screenshots/01-types.png`).

## Açık sorular
1. Hangi adım hangi tür olacak? `seed.sql`'deki dağılım sadece örnek.
2. Açılış ve ünlü oyun puzzle'ları eklenince tür puzzle seçimini de belirlesin mi?
