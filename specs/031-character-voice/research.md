# Research: Karakter sesi

## Dosyalar (2026-12-22)
`assets/audio/eleven-labs/` içinde 31 mp3, istenen 31 repliğin hepsi var. Eksik yok.

| Eski ad | Yeni ad |
|---|---|
| briliiantly_done.mp3 | brilliantly_done.mp3 |
| i_couldnot_do_it_better_myself.mp3 | i_could_not_do_it_better_myself.mp3 |
| wow_you_will_be_taeaching_me_soon.mp3 | wow_you_will_be_teaching_me_soon.mp3 |
| youhave_made_an_old_man_produ.mp3 | you_have_made_an_old_man_proud.mp3 |

Süreler 0,78–2,22 sn (afinfo). Toplam 1,2 MB. İçerik dosya adına göre eşlendi, kulakla doğrulanmadı.

## Tek oynatıcı
- Karar: puzzle ekranında tek `AudioPlayer`, her replikte `replace(source)` + `play()`.
- Neden: "aynı anda tek ses" kendiliğinden sağlanır; 31 ayrı oynatıcı açılmaz. Bitiş repliği `replace` ile çalanı keser.
- Alternatif: replik başına `useAudioPlayer` (31 hook, hepsi önden yüklenir) — gereksiz.

## Ses oturumu
- expo-audio iOS: `playsInSilentMode: false` + `mixWithOthers` → `AVAudioSession.Category.ambient`. Sessiz
  anahtar sesi keser, başka uygulamanın müziği durmaz. Varsayılan da bu, ama açıkça ayarlanır (ileride
  biri `playsInSilentMode: true` yaparsa kural görünür olsun).

## Bitiş zamanı
- Karar: `playbackStatusUpdate` içindeki `didJustFinish` repliğin bitişi; gelmezse `lineFallbackMs` (3 sn) sonra
  bitmiş sayılır (yönetmen "çalıyor" durumunda takılı kalmasın).
- Sessizlik bitişten ölçülür (8 sn).

## Seri tahmini
- Sunucu (`private.finish_attempt`) hatasız seriyi sadece puzzle'ın ilk denemesinde değiştirir: temizse +1,
  değilse 0. İstemci çözüm anında: adım başta tamamlanmamışsa ve 0 hata 0 ipucu → haritadaki seri + 1.
- Neden: bitiş repliği çözüm anında çalar; save cevabı 650 ms + ağ sonra gelir.

## Harita açılış sesi
- Splash haritanın üstünde ~4 sn durur; ses splash kalkınca çalmalı. `app-splash.tsx`'e `whenSplashGone`
  eklenir; harita ekranı ilk kez veriyle göründüğünde ondan sonra bir kere çalar.
