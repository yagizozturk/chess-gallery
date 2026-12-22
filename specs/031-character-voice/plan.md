# Implementation Plan: Karakter sesi

**Branch**: `main` (dilim `031-character-voice`) | **Date**: 2026-12-22 | **Spec**: [spec.md](spec.md)

## Summary
31 İngilizce mp3 `assets/audio/eleven-labs/` içinde gömülü kalır (yazım hatalı 4 dosya yeniden adlandırılır).
Gruplar, dosyalar, ihtimaller, süreler ve sınırlar `src/features/puzzle/voice/voiceConfig.ts` içinde.
Hangi anda hangi repliğin çalacağına saf bir modül karar verir (`voice-director.ts`: rastgelelik, zaman ve
uygulama boyu hafıza dışarıdan). Puzzle ekranındaki `useMasterVoice` hook'u oyuncunun anlarını (sıra,
doğru, yanlış, ipucu, bekleme, bitiş) yönetmene verir, kararı tek bir expo-audio oynatıcısıyla çalar, çalan
repliğin metnini balona verir. Profil'deki Oyun sesleri kartına ikinci bir anahtar ("Karakter sesi")
eklenir. Uygulama açılışında ses oturumu `ambient` (sessiz modda sessiz, müzikle karışır) ayarlanır.
Harita, splash kalktıktan sonra ilk göründüğünde journey_open.wav bir kere çalar.

## Technical Context
- **Language/Version**: TypeScript strict (Expo SDK 58, React Native 0.88, React 19.3).
- **Primary Dependencies**: var olan `expo-audio` (tek `AudioPlayer`, `replace` + `play`, `playbackStatusUpdate.didJustFinish`, `setAudioModeAsync`), `react-i18next`, AsyncStorage (`createSwitchSetting`). Yeni paket yok.
- **Storage**: ayar cihazda (AsyncStorage, `settings.voice-enabled`). DB yok.
- **Testing**: Jest (`jest-expo`), typecheck.
- **Target Platform**: iOS (öncelik), Android.
- **Constraints**: mp3'ler Metro'nun varsayılan asset uzantılarında; yeni native modül yok → JS değişikliği, ama yeni asset'ler için build gerekir (dev client'ta Metro yeterli).
- **Scale/Scope**: 1,2 MB ses; 31 replik; bir puzzle'da en fazla 3 çalma.

## Constitution Check
| İlke | Durum |
|---|---|
| I. Expo + TS strict | Uyar: yeni kod strict, `any` yok. |
| II. Migration-first | Etkilenmez: DB değişikliği yok. |
| III. RLS + yazma sadece RPC | Etkilenmez. |
| IV. Rating sunucuda, currency ayrı | Uyar: seri eşiği sadece replik seçmek için istemcide tahmin edilir; puana ve seriye dokunmaz. |
| V. Belirsizlik uydurulmaz | Uyar: iki yorum clarify'da soruldu; kalanlar spec'te Varsayımlar. |

## Project Structure
```
assets/audio/eleven-labs/*.mp3            31 replik (4'ü yeniden adlandırıldı)
assets/audio/journey_open.wav             harita açılış sesi
src/features/puzzle/voice/
  voiceConfig.ts                          gruplar → replikler (id + require), ihtimaller, süreler, sınırlar
  voice-director.ts                       saf: anlar → çalınacak replik (ya da null); idle sayacı
  use-master-voice.ts                     hook: yönetmen + expo-audio + AppState + idle zamanlayıcı
  __tests__/voice-director.test.ts        kurallar (sabit rastgelelik ve zaman)
  __tests__/voice-config.test.ts          her replik için tr + en metin, grup sayıları
src/features/settings/voice-setting.ts    "Karakter sesi" (createSwitchSetting, varsayılan açık)
src/features/settings/settings-cards.tsx  Oyun sesleri kartına ikinci anahtar
src/features/sound/audio-session.ts       setAudioModeAsync({ playsInSilentMode: false, interruptionMode: "mixWithOthers" })
src/features/sound/journey-open-sound.ts  uygulama açılışında bir kere, splash kalkınca
src/features/splash/app-splash.tsx        + whenSplashGone(listener)
src/features/puzzle/mentor/mentor.tsx     + voiceText: çalan repliğin metni balonda
app/puzzle/[chapterId].tsx                hook'u bağlar (anlar, seri tahmini, bitiş)
app/(tabs)/index.tsx                      harita görününce journey-open
app/_layout.tsx                           ses oturumu
src/i18n/en.ts, tr.ts                     voice.lines.*, settings.voiceLabel/Hint
```

## Tasarım

### voiceConfig.ts
`VOICE_GROUPS: Record<VoiceGroup, VoiceLine[]>`, `VoiceLine = { id, source }`. Balon metni
`voice.lines.<id>` (i18n). Sayılar tek nesnede: `VOICE_RULES` — ihtimaller (turn 0.75, firstTurn 1,
correct 0.75, wrong 1 (sadece ilk), hint 0.75, solved 0.75, mate 1, streak 1), `minGapMs` 8000,
`maxLinesPerPuzzle` 3, `reservedForFinish` 1, `idleMs` 30000, `maxIdlePerPuzzle` 1,
`streakThresholds` [3, 5, 10], `lineFallbackMs` (bitiş olayı gelmezse replik bu kadar sonra bitmiş sayılır),
`startDelayMs` (anına göre: tahta sesinin üstüne binmesin diye).

### voice-director.ts (saf)
- `createVoiceMemory()`: uygulama boyu: grubun son repliği, ilk puzzle tüketildi mi. Modül düzeyinde tek bir
  tane (`appVoiceMemory`), testte yenisi.
- `createVoiceDirector({ random, memory, rules?, groups? })` puzzle başına; metotlar `now` alır:
  `turnStarted(side, now)`, `correctMove(now)`, `wrongMove(now)`, `hintUsed(now)`, `idle(now)`,
  `finished({ mate, streak }, now)`, `lineEnded(now)`. Her biri `{ line, group, interrupt } | null` döner.
- Bitiş dışı kapı: bitti mi → çalıyor mu (çalmaya başlayıp `lineFallbackMs` içinde bitmemiş) → son bitişten
  `minGapMs` geçti mi → bitiş dışı sayaç < `max − reserved` → ihtimal. Kapıdan geçemeyen an atlanır.
- Bitiş: en fazla bir; mate > streak (`streakThresholds` içinde) > solved (ihtimal); keser (`interrupt: true`).
- Seçim: gruptan, hafızadaki son replik hariç, `random` ile.
- `streakAfterSolve({ before, clean, replay })`: replay ya da hatalıysa null, değilse before + 1.
- `createIdleClock()`: `start(now)`, `pause(now)`, `resume(now)`, `stop()`, `remaining(now)` — arka planda durur.

### use-master-voice.ts
- `enabled = useSoundEnabled() && useVoiceEnabled()`. Kapalıyken yönetmene olay verilmez, çalan durur.
- Tek `useAudioPlayer()`; çalma: `replace(source)` + `play()`. `playbackStatusUpdate.didJustFinish` →
  `lineEnded`, balon temizlenir. Gecikme (`startDelayMs`) zamanlayıcıyla; bitiş bekleyen bir repliği iptal eder.
- AppState arka plan → `pause`, bekleyen iptal, `lineEnded`, idle sayacı durur; ön plan → sayaç devam.
- Unmount → zamanlayıcılar temizlenir, oynatıcı durur (hook release eder).
- `waiting` (oyuncunun sırası ve tahta boş) true olunca idle sayacı baştan başlar; false olunca durur.

### Puzzle ekranı bağlantısı
`engine` değişimlerinden anlar: `phase` setup → player: `turnStarted(playerSide)`; `wrongMoveCount` arttı:
`wrongMove`; `correctMoveCount` arttı ve phase solved değil: `correctMove`; `hintCount` arttı: `hintUsed`;
phase solved oldu: `finished({ mate, streak })`. Seri tahmini için adımın başta tamamlanmış olup olmadığı ve
haritadaki `clean_streak` ilk değerden alınır (sunucu cevabı gelmeden). Mentor'a `voiceText`.

### Ses oturumu
`setAudioModeAsync({ playsInSilentMode: false, interruptionMode: "mixWithOthers" })` → iOS `.ambient`:
sessiz anahtar sesi keser, müzik durmaz. Android: zil sessizken çalmaz, odak istemez. Bütün oyun sesleri için geçerli.

## Complexity Tracking
Yok.
