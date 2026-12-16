# Chess Gallery

React Native (Expo, TypeScript) satranç puzzle oyunu. Oyuncu puzzle çözdükçe müzelerdeki gerçek bir tablonun ızgaraya bölünmüş kareleri tek tek açılır. Ana ekran Duolingo tarzı, tek ve kesintisiz bir yolculuk haritası.

## Kavramlar
- section = bir tablo. Izgara boyutu (grid_rows x grid_cols) section'a göre değişir, is_active ile açılıp kapanır.
- chapter = haritadaki bir adım = bir kare = bir puzzle. Chapter sayısı = grid_rows*grid_cols. Son chapter is_final ve haritada farklı gösterilir.
- Harita tek ekrandır (specs/008-single-map, görünümü specs/013-dark-map): tüm section'lar tek dikey listede, koyu ve kesintisiz bir duvar üstünde, aşağıdan yukarı tırmanılır (section'ın ilk adımı altta, final tablosu üstte, sonraki section onun üstünde). En üstte tek bir bant, ekranın ortasındaki section'ı gösterir. Ayrı bölüm ekranı yok. Veri tek RPC'den gelir: get_journey.
- Oyuncunun kaldığı adımda pedestal üstünde at durur. Bazı section'ların ilk adımının altında tam genişlikte bir kapı görseli olur: section_gates. Hangi tablonun hangi kapıyı alacağı elle düzenlenen assets/map/gates.json'da (tablo adı → assets/map içindeki dosya ya da null), `npm run gate:sync -- --target local|remote` ile yüklenir; tek section için `npm run gate:set` (specs/013-dark-map).
- Section'ın başladığı yer haritada bir çizgiyle belli (src/features/map/section-divider.tsx): kapının (yoksa ilk adımın) altında section renginde çizgi, "◆ SECTION n ◆" ve altında section'ın adı. Ad tablonunki değil, odanın adı ("The Grand Gallery"), tabloyu ele vermemeli. DB'de section_names (section, dil, ad), get_journey dile göre `name` döner (yoksa İngilizce, yoksa null). Elle düzenlenen assets/map/section-names.json (tablo adı → { en, tr } ya da null), `npm run section-name:sync -- --target local|remote` ile yüklenir.
- Harita adımları PathButton'dır, dolgun bir S çizer: her dönemeç yarım elips, yol ortadaki adımdan yana çıkar, iki adım arasında 4 nokta (specs/009-map-buttons, src/features/map/map-rows.ts). Her dönemecin boş tarafındaki süs (Lottie JSON ya da PNG/WebP/GIF) DB'de: section_decorations + public decorations bucket, get_journey ile gelir, `npm run decoration:set` ile yüklenir (specs/012-map-decorations). Süs tabloyu ele vermemeli. DB süsü olmayan dönemeçlere buluttaki figürlerden rastgele biri konur (map_figures + decorations bucket'ında figures/, get_journey'de en üstte `figures`; kaynak assets/map/fig-* dosyaları, `npm run figure:sync -- --target local|remote` yükler, klasörden silineni de kaldırır, uygulamaya gömülmez): section başına 1, 15+ adımlı section'da 2, yan yana dönemeçlerde değil (src/features/map/figure-places.ts). Figür yeri boyunda, ekran kenarından 8 pt içeride; çevresindeki tuğla ve yıldızlar bütün olarak silinir (src/features/map/wall.ts, figures.ts). Uygulama açıkken sabit, her açılışta değişir. Kalan yerlerde duvarın tuğlaları.
- Adımın ikonu chapters.type'tan gelir (specs/010-step-types), durumu renk anlatır. Eşleme src/features/map/step-icons.ts içinde. Bu tür şimdilik puzzle seçimini etkilemez.
- Tablonun adı tahmin edilene veya section bitene kadar "Tablo ?" görünür. Tahmin sınırsızdır: ilk kare açılınca istediği kadar tahmin eder. Tablo tam ekran görüntüleyicide büyütülür; doğru tahminden ve son adımdan sonra kendiliğinden açılır. Yakınlaştırma yok.
- Section renkleri haritadaki sıraya göre src/theme.ts içindeki sectionPalettes'ten gelir, başka yerde tanımlanmaz. Adımın rengi durumunu Duolingo gibi net anlatır (section-theme.ts stepTone): çözülen section'ın parlak renginde + beyaz tik, oynanabilir parlak + tür ikonu, kilitli bütün section'larda gri + soluk ikon (darkMapColors.lockedStep).
- İlerleme sıralıdır, oyuncu tablo seçemez.
- Puzzle ekranı haritanın koyu temasında (specs/014-puzzle-screen): tab bar yok, tahtanın ve çerçevesinin rengini oyuncu Ayarlar'dan seçer (specs/021-board-themes: theme.ts içinde boardThemes, varsayılan mor, cihazda tutulur), tahtanın altında alt alta puzzle'ın en ağır teması ve puanı "Rating: 1500" (start_puzzle_attempt döner). Renkler theme.ts içinde puzzleColors ve boardColors.
- Tahtanın üstünde assets/char/ içinden rastgele bir karakter (yeni PNG klasöre konur, aynı 500 genişlik tuval) kodla çizilen baloncukta konuşur (specs/020-mentor-bubble): durum satırı ve oyunun büyük yazıları (COMBO, PIN!, CHECKMATE!) sırayla baloncukta. Yapılan hamle ve "Puzzle n of N" yazılmaz; hatalı hamle kırmızı yazılmaz, tahta sallanmaz.
- Açılış (soğuk başlangıç): koyu duvar üstünde logo ve Lisa en az 2 sn görünür, uygulama hazır olunca kaybolur (src/features/splash/app-splash.tsx). Native splash sadece koyu renk; JS splash ekrana gelince gizlenir. Arka plandan dönüşte gösterilmez.
- Bütün ekranlar haritanın koyu temasında (specs/015-dark-screens): ortak palet theme.ts içinde `colors`, yazılar Lilita One / Fredoka. Ortak parçalar src/components: Button (sarı/mor, Chunky), Card, ScreenHeader (mor geri butonu), Screen.
- Başarı popup'ında Devam'ın altında "Tekrar oyna" var: aynı adım yeni bir ekranla açılır, sunucu adımın çözüldüğü puzzle'ı verir. Tekrar oynama puanı, fırçayı ve seriyi değiştirmez (sunucu sadece ilk denemeyi sayar). İlk çözümün harita bilgisi (sıradaki adım, final tablosu, tahmin bildirimi) korunur.
- Başarı popup'ı madalya yerine tabloyu gösterir: açılan kareler görünür, bu çözümle açılan karenin örtüsü orada kalkar (kare açılmadıysa madalya). Haritada aynı kare tekrar açılmaz; son adımdan sonra tablo yine tam ekran açılır.
- Puzzle'ların type'ı var (tactic, opening, famous_game) ama hepsi bir move sequence.
- Rakibin ilk hamlesi (setup_move) ekranda otomatik oynanır, oyuncu son hamleyi görür. Bu yüzden start_fen bu hamleden ÖNCEKİ pozisyondur.
- Rating: Glicko-2, sunucuda hesaplanır. Sadece hatasız ve ipuçsuz çözüm 1 sayılır; hatalı hamle ya da ipucuyla çözüm, başarısızlık ve bırakma 0. Başlangıç seviyesi onboarding'de sorulur (beginner 800, easy 1100, medium 1400, hard 1700, expert 2000).
- Onboarding'de isim sorulmaz (specs/016-default-name): oyuncuya otomatik sanatçı adı verilir, Ayarlar'dan set_display_name ile değişir. display_name büyük/küçük harf duyarsız benzersizdir.
- Currency (coin; oyuncuya "brushes" / "fırça" diye görünür, kodda ve DB'de adı coins kalır) rating'den ayrıdır ve leaderboard'u besler. Sadece ilk başarılı çözümde verilir.
- Sıralama ekranı (specs/017-leaderboard): haftalık (Pazartesi 00:00 Europe/Istanbul'da sıfırlanır) ve tüm zamanlar, tek RPC get_leaderboard. Avatar oyuncunun başlangıç seviyesinin taşıdır.
- Seriler: üst bardaki alev hatasız seri (clean_streak, üst üste hatasız ve ipuçsuz çözülen puzzle). Profildeki alev gün serisi (day_streak, Europe/Istanbul'da çözüm yapılan ardışık gün; dün çözdüyse bugün bitene kadar sayılır). İkisi de sunucuda, get_journey ile gelir.
- Galeri ekranı (specs/018-gallery): haritadaki bütün tablolar, tablo `revealed` olunca açık sayılır. Veri get_journey. Kilitli popup'taki "Yolculuğa Devam" haritayı oynanacak adıma kaydırır.
- Tahta efektleri (specs/019-board-effects): puzzle oynatıcısı her anı tek olay akışına yazar (src/features/puzzle/board/effects/events.ts); tahtanın altındaki/üstündeki katmanlar, kamera ve titreşimler sadece dinler, tahta efekt bilmez. Ayarlar'da "Tahta efektleri": kayıt yoksa açık, "Hareketi azalt" açıksa kapalı. Efektler sayaçlara, puana ve fırçaya dokunmaz. Çözümden sonra kutlama (~3,3 sn) sonuç ekranını bekletir, kayıt arkada sürer; geri ya da tahtaya dokunmak atlar.

## Teknik kurallar
- Supabase migration-first: şema sadece supabase/migrations/*.sql içinde. Lokal: `supabase start` (Docker), reset: `supabase db reset`, bulut: `supabase db push`.
- Her tabloda RLS açık. Oyuncu verisine istemci doğrudan yazamaz, yazma sadece SECURITY DEFINER RPC'lerle.
- TypeScript strict, Expo Router.
- Spec Kit hafif kullanılır: specify → plan → tasks → implement. clarify/analyze sadece büyük özelliklerde.
- Emin olmadığın tasarım kararlarını uydurma, soru olarak işaretle.
- Remote: https://github.com/yagizozturk/chess-gallery (origin, main branch). Yoksa ekle.
- Her dilim veya karar seti bittiğinde, testler geçtikten sonra commit'le ve origin/main'e push'la.
- .env, scripts/data/ ve büyük veri dosyaları asla push'lanmaz.

## Referans projeler (SADECE OKUMA)
- ../chessvolt.com: Supabase şeması ve migration'lar, Lichess import (app/(admin)/admin/puzzles/lib/lichess/), move-sequence oynatıcı (features/move-sequence/hooks/use-move-sequence-controller.ts), attempt güvenlik modeli (save_sequence_attempt RPC), accuracy ve süre hesapları (components/calculator/).
- ../chessvolt-mobile: tahta bileşeni (src/components/board/volt-board.tsx, react-native-chessboard + chess.js).
Bu klasörlerde ASLA dosya değiştirme, commit atma veya komut çalıştırma. Sadece oku ve gerekeni chess-gallery'ye uyarlayarak kopyala.