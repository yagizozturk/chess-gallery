<!--
Sync Impact Report
- Version: (template) → 1.0.0
- Principles: hepsi yeni (I–V)
- Added sections: Teknik Kısıtlar, Geliştirme Akışı, Governance
- Removed sections: yok
- Templates: plan/spec/tasks şablonları değiştirilmedi (constitution'ı çalışma anında okurlar)
- Deferred TODOs: yok
-->

# Chess Gallery Constitution

## Core Principles

### I. Expo + TypeScript strict
- Uygulama Expo (React Native) ve Expo Router ile yazılır.
- TypeScript `strict: true`; `any` ve `@ts-ignore` gerekçesiz kullanılmaz.
- Script'ler (import, seed üretimi) de TypeScript'tir ve aynı strict ayarlarla derlenir.

### II. Supabase migration-first
- Veritabanı şemasının tek kaynağı `supabase/migrations/*.sql` dosyalarıdır. Dashboard'dan şema
  değişikliği yapılmaz; yapılırsa aynı gün migration'a dökülür.
- Lokal geliştirme `supabase start` (Docker) ile yapılır; `supabase db reset` her zaman hatasız
  çalışmalıdır (migration'lar + `supabase/seed.sql`).
- Buluta sadece `supabase db push` ile çıkılır. Uygulanmış bir migration düzenlenmez; düzeltme yeni
  migration ile yapılır.

### III. RLS her tabloda, oyuncu verisine yazma sadece RPC ile (NON-NEGOTIABLE)
- `public` şemasındaki her tabloda Row Level Security açıktır.
- İçerik tabloları (tablolar, section, chapter, puzzle, tema…) istemciye salt okunurdur.
- Oyuncu verisine (profil, rating, ilerleme, attempt, coin, seri, başarım) istemci doğrudan
  INSERT/UPDATE/DELETE yapamaz: bu yetkiler `anon` ve `authenticated` rollerinden alınır. Yazma
  yalnızca `auth.uid()` ile çalışan `SECURITY DEFINER` RPC'lerle olur; bu fonksiyonlar
  `set search_path = ''` kullanır ve girdilerini doğrular.
- İstemci kendi verisini yalnızca okuyabilir (`user_id = auth.uid()`); başkalarının verisi sadece
  bilinçli olarak açılmış özet view'lardan (ör. leaderboard) görünür.

### IV. Rating sunucuda, currency ayrı
- Oyuncu rating'i Glicko-2 ile, yalnızca sunucuda (Postgres fonksiyonlarında) hesaplanır. İstemci
  rating göndermez, sadece attempt sayaçlarını gönderir.
- Currency (coin) rating'den bağımsızdır: ayrı bir defterde (`currency_ledger`) tutulur, leaderboard'u
  besler ve kurallarına göre (ilk başarılı çözüm vb.) sunucuda hesaplanır.
- Formül sabitleri tek bir yerde (SQL fonksiyonu) tanımlanır; istemci gösterim için kopyalarsa
  sunucu değeri esas alınır.

### V. Belirsizlik uydurulmaz
- Emin olunmayan tasarım kararları sessizce seçilmez: spec'te "Açık Sorular" altında işaretlenir,
  seçilen varsayılan açıkça yazılır.

## Teknik Kısıtlar

- Stack: Expo + Expo Router, TypeScript strict, Supabase (Postgres, Auth, Storage), chess.js.
- Puzzle'lar move sequence'tir: `start_fen` rakibin otomatik hamlesinden (`setup_move`) ÖNCEKİ
  pozisyondur; `moves` oyuncunun ilk hamlesiyle başlar (UCI, boşlukla ayrılmış).
- Referans projeler (`../chessvolt.com`, `../chessvolt-mobile`) salt okunurdur; kod uyarlanarak kopyalanır.

## Geliştirme Akışı

- Spec Kit hafif kullanılır: `specify → plan → tasks → implement`.
- `clarify` ve `analyze` sadece büyük özelliklerde çalıştırılır.
- Her dilim (feature) `specs/NNN-isim/` altında spec, plan ve tasks dosyalarıyla yaşar.
- Bir dilim bitmiş sayılması için: `supabase db reset` hatasız, TypeScript derlemesi hatasız.

## Governance

- Bu constitution diğer pratiklerin üzerindedir. Değişiklik bu dosyada yapılır, versiyon semver ile
  artırılır (MAJOR: ilke kaldırma/yeniden tanımlama, MINOR: yeni ilke/bölüm, PATCH: ifade düzeltme).
- Her plan, "Constitution Check" bölümünde ilkelere uyumu kontrol eder; ihlal gerekçelendirilir.
- Günlük çalışma rehberi: `claude.md`.

**Version**: 1.0.1 | **Ratified**: 2026-12-09 | **Last Amended**: 2026-12-09 (proje adı: Chess Gallery)
