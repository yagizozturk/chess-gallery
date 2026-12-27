# Pony and knight

A curious chestnut pony stands nose to nose with a chess knight that looks just like him. Most of the time
he only breathes, blinks, glances at the ivory face, flicks an ear or his tail. Every now and then he leans
in, sniffs the carved nose twice and blinks; after an awkward pause the knight secretly blinks back. The
pony recoils, works out that he has made a friend, and smiles. Touch them and the knight winks at the
player instead, while the pony is looking the other way. The knight never moves: only its eye does. The
same picture as `art/PonyKnight.svg`.

- Source: `scene.rml` in this folder (a Rive CLI project).
- Output: `assets/rive/pony-knight.riv` (35 KB). Artboard `PonyKnight`, 1254x1254, transparent background.
- State machine: `PonyKnightController`, driven through the view model `PonyKnight`.
- In the app: on the journey map, a Rive figure in sections the player has reached
  (`src/features/map/rive-figures.ts`, played by `src/features/map/rive-figure.tsx`). Like the other
  figures there it takes two things from the screen: `isActive` and `paused`.

![The story](preview/story.png)

`FullStory`, left to right, top to bottom: at rest, the pony notices the knight, the sniff, the blink, the
two look at each other, the knight winks, the recoil with its two flashes, the surprise, the happy eye, at
rest again. `preview/story.mp4` plays the 6 s.

![The tap](preview/tap.png)

The tap reaction, `WhoBlinked`: the pony looks at the viewer, the knight winks at the player behind his
back, the pony checks the knight (a brow up), the suspicious look, at rest. Then the story with a tap in
the middle of the recoil: the sniff, the knight's wink, the recoil, and the reaction taking over from that
pose. `preview/tap.mp4` plays both; `preview/idle.mp4` is 25 s that nobody touches: the idle, and from
16 s the story the file starts by itself.

![At 120 px](preview/small.png)

The story's ten moments at 120 px wide on the map's wall colour.

## What the app sets

The view model `PonyKnight` (instance `Default`):

| Property | Kind | Starts as | What it does |
| --- | --- | --- | --- |
| `isActive` | boolean | true | True: the ambient idle, and the story by itself every 12 to 20 s. False: the pose at rest in 300 ms, then not one pixel moves (the breath stops too) and a touch does nothing. Turning it true again starts a new count of 12 to 20 s, so a story that came due while the two could not be seen is never played late. |
| `onTap` | trigger | | Plays the tap reaction, `WhoBlinked` (2.2 s). A touch on the pony or on the knight fires it inside the file. |
| `playStory` | trigger | | Plays the 6 s story now, from rest. The file fires it by itself too. |
| `blink` | trigger | | One blink of the pony. |
| `earFlick` | trigger | | One flick of the ear. |
| `tailSwish` | trigger | | One swish of the tail. |
| `showGround` | boolean | false | True shows the blue ground line (it fades in over 150 ms). Off by default: the map has no ground. |

And what the file tells the app, if it wants to listen:

| Property | Kind | Fired when |
| --- | --- | --- |
| `storyStarted` | trigger | The story starts, by itself or through `playStory`. |
| `tapStarted` | trigger | The tap reaction starts. |

The rules:

- **A tap wins over the story.** From any frame of the story the reaction takes over in 150 ms, from the
  pose the two are in: the flashes fade, the head comes back, the knight's eye opens if it was shut. The
  story does not come back afterwards.
- **A tap while the reaction plays does nothing**, so fast taps do not stack.
- `playStory` is taken only at rest: during a story or a tap reaction it is lost. `blink`, `earFlick` and
  `tailSwish` are taken only while that part is between two idle moves, so never during a story or a tap
  reaction and never over a move that is already playing. A trigger that is not taken is lost; nothing
  breaks.
- After a tap reaction the count to the next story starts again (12 to 20 s). A story the app starts
  counts as the story of that round.
- The knight never blinks in the idle. Its eye changes in two places only: once in the story, once in the
  tap reaction.

## What plays

Sixty frames a second.

| Timeline | Length | What happens |
| --- | --- | --- |
| `FullStory` | 6 s | The story, the table below. |
| `WhoBlinked` | 2.2 s | The tap reaction, the second table below. |
| `Breath` | 3.6 s, loops | The barrel grows 0.8 % tall and 0.4 % wide and sinks back. The legs, the hooves and the neck are other nodes and do not breathe. |
| `GlanceMuzzle`, `GlanceEye`, `GlanceGround` | 1.3, 1.5, 1.7 s | The pupil goes to the knight's nose, to its eye, to the ground between them, and back. |
| `Blink`, `DoubleBlink` | 0.27, 0.57 s | The open eye squeezes flat (50 ms), the closed line shows (80 ms), the eye opens (80 ms). One blink in six is double. |
| `EarFlick`, `EarTwitch` | 0.5, 0.6 s | 11° forward and back; two small twitches backward. |
| `TailSwish`, `TailFlick` | 1.6, 0.8 s | Up 7°, down 6° and three smaller swings; a 4° lift with the lock whipping after it. The lock always does what the root does, five frames later. |
| `ResetPose` | 1 frame | The pose at rest on every property anything moves. |
| `AmbientIdle` | 10 s | Empty on purpose: the resting state, and what every wait plays at a speed. |
| `GroundOn`, `GroundOff` | 1 frame | The ground line shown, hidden. |

`FullStory`, in frames (and seconds). The brief's beats are in the last column.

| Frames | Time | What happens | The brief |
| --- | --- | --- | --- |
| 0 – 54 | 0 – 0.90 | He notices. The pupil drops to the ivory nose (4–12) and jumps to the carved eye (20–26), the ear flicks forward (26–54), the brow lifts, and the head follows last (34–54). | 0 – 0.90 |
| 54 – 112 | 0.90 – 1.87 | He leans in 6 px and 2° (54–72) and sniffs twice (72–88, 92–108): the nostril grows 18 %, the head bobs 3 px, the forelock bounces after it. The noses stay 4 px apart. | 0.90 – 1.86 |
| 112 – 144 | 1.87 – 2.40 | He eases back. The slow blink: the eye is shut from 133 (2.22 s) and open on 144 (2.40 s). | 1.86 – 2.40 |
| 144 – 187 | 2.40 – 3.12 | Eye contact. Only the breath moves. | 2.40 – 3.12 |
| 187 – 202 | 3.12 – 3.37 | The knight winks, alone: its eye squeezes shut in two frames, the wink shows for 15, the eye is back three frames later. The pony does not move. | 3.12 – 3.36 |
| 202 – 252 | 3.37 – 4.20 | A beat of 0.1 s, then he recoils: the brow jumps 16 px, the mouth becomes the round one, the head goes back 22 px and tips 7° (a little past it and back), the pupil shrinks, the two flashes pop four frames (70 ms) apart, 0 → 116 % → 100 %. The ear, the forelock, the mane and the tail are thrown after the head. | 3.36 – 4.20 |
| 252 – 303 | 4.20 – 5.05 | He relaxes into the smile, the flashes fade (252–274), the happy eye shows from 272 to 300, the tail swishes (252–324). | 4.20 – 5.05 |
| 303 – 360 | 5.05 – 6.00 | He settles: the head is home on 336, the forelock six frames later. From 342 on it is the pose at rest, pixel for pixel. | 5.05 – 6.00 |

`WhoBlinked`:

| Frames | Time | What happens |
| --- | --- | --- |
| 0 – 20 | 0 – 0.33 | The pony looks at the player: the pupil slides to the middle of the eye (4–10), the ear flicks, the head tips toward the viewer. |
| 20 – 43 | 0.33 – 0.72 | While he looks away the knight winks at the player: shut from 22 to 40, open again by 43, before he looks back. |
| 46 – 80 | 0.77 – 1.33 | He looks back at the knight (46–52), one brow up 14 px, and leans 3 px toward it to check. The knight's eye is the drawn one. |
| 80 – 112 | 1.33 – 1.87 | The suspicious look: the pupil goes back to the player (80–87), the brow comes down and tilts, the eye narrows to 72 %, the smile shrinks, the ear lies back. |
| 112 – 132 | 1.87 – 2.20 | Back to rest: the head is home on 124, the forelock on 130. |

The idle is four layers that do not know of each other, each waiting its own random time:

| Layer | Waits | Then plays |
| --- | --- | --- |
| `Gaze` | 3, 4, 5.5 or 7 s | one of the three glances |
| `Blink` | 3, 4, 5, 6 or 7 s | `Blink`, or one time in six `DoubleBlink` |
| `Ear` | 5, 6.5, 8 or 10 s | `EarFlick` (3 in 5) or `EarTwitch` |
| `Tail` | 6, 9, 12 or 15 s | `TailSwish` (3 in 5) or `TailFlick` |

## The state machine

Nine layers, applied top to bottom; where two key the same property the later one wins.

| Layer | What it does |
| --- | --- |
| `Base` | Holds the pose at rest on every property anything animates. |
| `Breath` | The loop. |
| `Gaze`, `Blink`, `Ear`, `Tail` | The ambient idle. Each is the same loop: a state that picks one of several waits at random (`random` on the state, `randomWeight` on its transitions), the wait, a state that picks a clip at random, the clip, and around again. `blink`, `earFlick` and `tailSwish` are answered here, from a wait. Nothing here keys the knight. |
| `Act` | The performances: `FullStory` on `playStory`, `WhoBlinked` on `onTap` (from rest in 100 ms, from any frame of the story in 150 ms), `ResetPose` while `isActive` is false (300 ms). Its resting state, `AmbientIdle`, keys nothing and lets the idle show. `WhoBlinked` has one way out, its own end, which is why a second tap does nothing. |
| `Scheduler` | Picks one of nine waits, 12 to 20 s, fires `playStory`, sits out the story, picks again. A tap reaction restarts the count; `isActive` false stops it, true starts a new one. It is the only scheduler: the app has none. |
| `Ground` | `GroundOn` ⇄ `GroundOff` on `showGround` (150 ms). |

Three things keep the layers from fighting:

- **`FullStory`, `WhoBlinked` and `ResetPose` key the same properties**, with one resting key where they do
  nothing. So a performance covers the idle layers completely, and two of them cross-fade without leaving
  a part behind: that is the "cancel conflicting tracks" of a tap during the story. (The barrel is keyed by
  `ResetPose` only: the pony goes on breathing through a performance and stops when `isActive` is false.)
- **The idle layers rest while a performance plays.** When a performance really starts the file fires
  `storyStarted` or `tapStarted`, and each idle layer goes to a pause that ends 0.1 s before the
  performance does (5.9 s, 2.1 s). The wait that follows is at least 3 s, so no idle move is half-played
  when the performance lets go. They listen to what the file did, not to what the app asked for.
- **An alternate is a Solo.** The pony's eye (`Open` with the white and the pupil, `Blink`, `Happy_Eye`),
  his mouth (`Smile`, `Surprise`) and the knight's eye (`Knight_Eye`, `Knight_Wink`) are three Solos: a
  Solo draws one child, so two eye states can never be on screen together, whatever blends.

Two listeners fire `onTap`: a click on `Pony` and a click on `Knight`.

Randomness is the runtime's: the picks differ from run to run on a device. A headless `rive --commands`
run repeats the same picks every time, which is what makes the recordings repeatable.
`example/pony-knight.tsx` adds its own random start so two figures never count together.

## How it is rigged

The 39 parts of `art/Parts` are nested on the pivots of `art/Pivots.csv`. In front first, the way
`scene.rml` lists them; the ids are the ones the timelines key.

```
Root 0:10
├─ Spark 0:50                    the two flashes, hidden at rest (scale 0, opacity 0)
│  ├─ Flash_R 0:52
│  └─ Flash_L 0:51
├─ Knight 0:40                   on its base (866, 981). No keys at all, except:
│  ├─ Knight_EyeSolo 0:41        at 804, 520
│  │  ├─ Knight_Wink 0:43
│  │  └─ Knight_Eye 0:42         squeezed flat in two frames before the wink takes its place
│  └─ Ring, Base, Nostril, InnerEar, Face, Neck, Tuft, Mane
├─ Pony 0:12                     on the ground under him (360, 981)
│  ├─ Head 0:20                  turns where it meets the neck (415, 637)
│  │  ├─ MouthSolo 0:32          Smile 0:33, Surprise 0:34
│  │  ├─ Nostril 0:31
│  │  ├─ Muzzle 0:30
│  │  ├─ EyeSolo 0:24            on the eye's middle (515, 582)
│  │  │  ├─ Happy_Eye 0:29
│  │  │  ├─ Blink 0:28
│  │  │  └─ Open 0:25            its point is the line the eye closes onto, 10 px below the middle
│  │  │     ├─ Pupil 0:26
│  │  │     └─ Eye 0:27
│  │  ├─ Brow 0:23
│  │  ├─ Blaze
│  │  ├─ Ear 0:22                turns at 395, 523
│  │  ├─ Face
│  │  └─ Forelock 0:21           turns at 468, 470; lands 90 ms after a nod
│  ├─ Mane 0:17                  behind the head, turns at 384, 547
│  ├─ Hoof_Front, Front_Near, Hoof_Rear, Rear_Near      no keys
│  ├─ Neck 0:16                  leans a degree or two with the head
│  ├─ Barrel 0:15                the breath
│  ├─ Hoof_Front_Far, Front_Far, Hoof_Rear_Far, Rear_Far   no keys
│  └─ Tail 0:13                  turns at 263, 750
│     ├─ Tail_Lock 0:14          turns at 184, 727, five frames after the root
│     └─ Tail_Root
└─ Ground 0:11                   opacity 0 unless `showGround`
```

- The paint order is the designer's 01 to 39, back to front. Nothing was redrawn, recoloured, cropped or
  re-centred: the pose at rest is `art/PonyKnight.svg` pixel for pixel (see "Checks").
- **The legs and the hooves have no keys**, and they are not children of the barrel, so neither the breath
  nor the head can move them.
- **The head** carries the face, the eye, the brow, the ear, the muzzle and the forelock. The mane and the
  neck belong to the body: the neck leans a degree or two with the head, the mane swings after it. The
  head's base is drawn over the neck with room to spare: at 22 px back and 7° the two still overlap.
- **A blink** squeezes `Open` (the white and the pupil together) flat onto the closed line and then swaps
  the Solo to `Blink`; the happy eye is the same with `Happy_Eye`. The knight's wink is the same on
  `Knight_Eye` and `Knight_Wink`.
- **The pupil is not clipped.** It is drawn 0.7 px inside the right edge of the white, so every place it
  looks is chosen to stay inside, and `tools/gaze_check.py` plays every key and checks.

## Change it

| To change | Where |
| --- | --- |
| How often the story plays | The nine `Wait … s` states of the `Scheduler` layer: `speed` is 10 / seconds. |
| How busy the idle is | The `Wait … s` states of `Gaze`, `Blink`, `Ear`, `Tail` (same rule), and `randomWeight` on the transitions out of each picking state. |
| Where the pupil looks | The `x` and `y` keys of `Pupil` (`0:26`). The table of gazes is in the comment above the timelines in `scene.rml`; `tools/gaze_check.py` prints it and checks a new one. |
| How close the noses come | The `x` and `rotation` keys of `Head` (`0:20`) in `FullStory`, frames 54 to 112. x + 6 with −2° leaves 4 px; x + 10 would touch. `tools/pony_check.py` measures the gap on every frame. |
| How hard he recoils | The `Head` keys of `FullStory` from frame 208, and the parts thrown after it (`Ear`, `Forelock`, `Mane`, `Tail`). |
| The flashes | `Flash_L` (`0:51`) and `Flash_R` (`0:52`) in `FullStory`: scale and opacity, four frames apart. |
| The length of a performance | Its timeline, and then the places that sit it out: the `Pause …` states of the four idle layers and the `During a story` / `After a tap` states of the `Scheduler` (as `speed` = 10 / seconds). |
| How long a blend takes | `duration` on the `StateTransition` (milliseconds). |
| Show the ground line | Set `showGround` true in the app; it is off by default (the `Default` instance at the end of `scene.rml`). |

`scene.rml` is edited by hand and is the source. `tools/rig_svg.py` built `art/PonyKnight-Rig.svg` (the 39
parts nested as above, each on its pivot), which `rive svg` converted once; do not convert again over
`scene.rml`.

## Preview

```bash
rive rive/pony-knight                        # live window; click the pony or the knight
rive rive/pony-knight --commands --window    # the same window, taking commands from the terminal:
                                             #   data playStory=1     the story, now
                                             #   data onTap=1         the tap reaction
                                             #   data isActive=false  the pose at rest, nothing moves
rive/pony-knight/preview/record.sh           # rewrites the three mp4 and the three png in preview/ (needs ffmpeg)
```

The window is the real file with the real state machine: the random idle, the story by itself after 12
to 20 s, the tap. The mp4 files open in a browser or in QuickTime; they are cropped to the part of the
artboard the two draw in. There is no HTML page: this project's rule (`AGENTS.md`) is to preview with the
CLI. `rive rive/pony-knight --publish=web` would put the file on a public page with Rive's own player;
that is a publication, so it is left to whoever owns the account.

## In React Native

`example/pony-knight.tsx` plays the file with `@rive-app/react-native`, the way the map plays its figures
(`src/features/map/rive-figure.tsx`):

```tsx
const pony = useRef<PonyKnightHandle>(null);

<PonyKnight ref={pony} width={132} visible={isOnScreen} onStory={() => {}} />

pony.current?.playStory();
```

- `visible` true: the view draws, and after this figure's own random 0.35 to 2.35 s `isActive` turns
  true. The idle starts and the file counts 12 to 20 s to its first story, so the two never open with it.
- `visible` false, the app in the background, or Reduce Motion: `isActive` turns false (the pose at
  rest, the file's count stops), and 350 ms later the view is `paused` and draws nothing more. There is
  no JavaScript timer for the story: the one scheduler lives in the file and stops with `isActive`. The
  component's only timers are those two short ones, and leaving the screen clears them.
- A touch on the pony or the knight is the file's own listener. The handle's `tap()` plays the same
  reaction from the app, and `playStory()`, `blink()`, `earFlick()`, `tailSwish()` fire the other triggers.
- The box is the part of the artboard the two draw in (x 46, y 335, 1046 x 650 on the artboard: they
  draw in x 50 to 1087, y 339 to 980, whatever they do), so `width` is the width of the figure itself:
  132 pt wide is 82 pt tall.

On the map the two are one of the Rive figures (`rive-figures.ts`: the same crop, and the silhouette of
every frame of the story, a tap on each of them, the three triggers and 90 s of idle), 132 pt wide and
82 pt tall, in a bend's hollow:

![On the map](preview/map.png)

The file has run in the app on the iOS simulator (a Release build, 2026-12-27), through the map's own
player (`src/features/map/rive-figure.tsx`), not on a phone. The example component itself has only been
type-checked: it is that player with a handle for the triggers.

## Change and publish

```bash
rive rive/pony-knight --verify                          # after every edit to scene.rml
python3 rive/pony-knight/tools/pony_check.py --all      # the knight, the hooves, the noses, the taps: frame by frame
python3 rive/pony-knight/tools/gaze_check.py --scene    # the pupil stays in the white
rive rive/pony-knight --publish                         # writes assets/rive/pony-knight.riv
rive/pony-knight/tools/package.sh                       # packs the source, the previews and the .riv into build/pony-knight.zip
```

Publishing needs `rive login` (a sign-in in the browser). On the Free plan each publish counts against
50 a month and the file is published with the Rive watermark. The published file keeps the names an app
uses (the artboard, `PonyKnightController`, the view model and its nine properties); the names of the
timelines and states are dropped at publish and live in `scene.rml`, as in the app's other Rive files.

## Where it differs from the brief

- The file is `pony-knight.riv`, lower case like the app's other Rive files, not `PonyKnight.riv`. The
  artboard, the state machine and the inputs carry the brief's names.
- **No browser page.** The preview is the CLI's window and the recorded mp4 (see "Preview"). The story is
  replayed at once with `data playStory=1` in `--commands --window`.
- **The scheduler is in the file**, not in the app: one layer of the state machine. The app only says
  `isActive`; pausing off screen and in the background is `example/pony-knight.tsx`.
- **`isActive`, `playStory` and `onTap` are view model properties**, not classic state machine inputs,
  like in the app's other figures.
- **The knight's eye is squeezed for two frames** before the wink replaces it, and for three after. It is
  still the only part of the knight that changes, and the two are never drawn together.
- **A tap during the story ends the story.** The reaction blends in from the current pose and the two
  return to the idle; the story's remaining beats are not played.
- `isActive` false is complete stillness, the breath too, so a paused view and a still file look alike.
- Added: `showGround`, `blink`, `earFlick`, `tailSwish`, the two triggers the file fires, the `Gaze` idle
  layer with its three glances, and the idle clips `DoubleBlink`, `EarTwitch` and `TailFlick`. In the
  recoil the mane, the neck and the tail follow through as well as the ear and the forelock.

## Checks

Made on rendered frames (`rive --commands`), at the artboard's own 1254 px unless said.

By script, on every frame:

- `rive --verify`: 0 errors, 0 warnings. `rive inspect --summary`: no problems; 16 timelines, 9 layers,
  2 listeners, 3 Solos.
- The pose at rest against the designer's drawing (`rive svg` of `art/PonyKnight.svg`, without the ground
  and the flashes), pixel by pixel: no pixel differs by more than 3 in 255.
- `tools/pony_check.py`, the story:
  - The knight's 183 855 pixels outside the 48 px box around its eye are the same on every frame, bit
    for bit.
  - Its eye is the drawn one until two frames before the wink, the wink on frames 188 to 202 (15 frames,
    0.25 s), the drawn one again three frames later and to the end. Never more of it than the drawn eye
    (543 px), which both at once would be.
  - The pony does not move while the knight winks and his eye is open from 0.5 s before it; he recoils
    on frame 209, 0.1 s after the knight's eye is back.
  - The pony's eye is closed twice: frames 134 to 144 (the blink) and 272 to 299 (the happy eye).
  - The hooves and the lower legs are the same on every frame, bit for bit.
  - The noses: 10 px apart at rest, 4 px at the closest (the second sniff), measured to half a pixel
    (10.5 and 4.3 by geometry).
  - The nose's fastest frame is the first of the recoil, 16.1 px; it goes back 27 px in all.
  - On frame 366 every pixel outside the barrel is the pixel of the pose at rest. (The barrel breathes
    all the time, so it is left out of that comparison.)
- `--tap`: a click on the pony's body, on his head and on the knight each plays the reaction: the knight's
  wink on frames 22 to 39, the pony's eye open throughout, the noses 7 px apart at the closest, and on
  frame 138 every pixel at rest. A click beside them does nothing. Three taps 20 frames apart and a
  fourth just before the end: one reaction, one wink.
- `--taps`: a tap on frames 2, 8, 20, 60, 90, 108, 136, 170, 186, 190, 196, 204, 214, 222, 240, 262, 286
  and 330 of the story. Every time the reaction plays (the knight winks at the player 22 frames after
  the tap), the story does not come back, the nose never jumps, the noses stay 4 px apart or more, the
  knight and the hooves do not change, and 138 frames after the tap every pixel is at rest. A tap that
  lands on the knight's own wink (186, 190, 196) opens its eye over the 150 ms of the blend, and it
  winks again for the player.
- `--off`: `isActive` false on frames 100, 195 (the wink) and 222 (the recoil, flashes on) of the story
  and on frame 30 of the tap reaction (the wink). 0.4 s later the two are at rest, every pixel, and
  nothing moves for the 2 s it stays false. True again: 3 s of quiet, nothing is caught up on. False
  while a click, a `playStory` and an `onTap` arrive: nothing plays, then or after. False and true six
  times in a row, 1 to 60 frames apart, in the middle of a tap reaction: at rest afterwards, and the next
  tap plays one reaction.
- `isActive` false, 5 s of frames with a click and a `playStory` in them: every frame is the same, bit for
  bit, the barrel too.
- `--idle`, 90 s untouched: the story started by itself at 16.0 s, 42.1 s, 65.1 s and 83.1 s, that is
  16, 20, 17 and 12 s after the start or after the story before it ended. Outside the stories the knight
  never blinked and the pony's head never moved; he blinked 9 times, moved his ear 6 times and his tail
  5 times, at times that do not line up.
- `--extras`: `blink`, `earFlick` and `tailSwish` each play their move from rest and end at rest, every
  pixel. `showGround` shows the line while it is true and it is gone 150 ms after it is false.
- `tools/gaze_check.py --scene`: the 769 frames of every timeline that keys the pupil, played with their
  eases: the pupil never leaves the white. The closest it comes is the drawn pose, 0.7 px.
- What the two ever draw in, over the story, a tap on each of them, the three triggers and 90 s of
  idle: x 50 to 1087, y 339 to 980.

A headless run steps a frame for every `data` line and three for a `pointer click`, which a device does
not; `pony_check.py` allows for it.

By eye, on contact sheets and close-ups:

- The story at full size: the sniff (a sliver of background between the two noses), the blink, the
  knight's wink, the recoil (the surprise mouth, the two flashes, the head still joined to the neck), the
  happy eye, and the tail through its swish (it stays tucked behind the barrel, root and lock together).
- The tap reaction at full size: the look at the viewer, the wink behind his back, the check with one
  brow up, the narrowed suspicious eye.
- A tap in the middle of the recoil (`preview/tap.png`): the flashes go, the pony turns to the viewer,
  the knight winks again.
- The story at 120 px on the map's wall colour (`preview/small.png`): see "Open".
- The published `.riv` in the app, on the iOS simulator (a Release build, the real map, 75 s recorded,
  measured ten times a second and looked at in close-ups): the two stand in the hollow of a bend at
  132 x 82 pt, clear of the steps and the screen's edge. The pony blinks at his own times, and the story
  played by itself four times, 17, 17 and 15 s after the one before it ended: the sniff, the blink, the
  knight's wink (its eye is an arc of 12 x 6 device pixels for a quarter of a second), the recoil with both flashes,
  the happy eye, and back to the pose at rest.

Not checked: a phone; whether the runtime's random picks differ from launch to launch there; a tap in
the app (the map lets touches through, and nothing can tap in the simulator); the `--commands --window`
line of "Preview" (no window was opened).

## Open

- **At 100 to 150 px** the sniff, the pony's blink, the recoil with its flashes and the happy eye read.
  The knight's wink is the designer's 28 px arc: at 120 px wide it is three pixels, so what a player sees
  on the map is the pony's reaction, not the wink itself. Making it readable there is a drawing
  question (a bigger closed eye), not a timing one.
- **On the map nobody can tap them.** The map lets touches through its figures, so a touch meant for a
  step or for scrolling is never taken: `onTap` and `WhoBlinked` play only where a screen gives the
  figure the touch (`example/pony-knight.tsx`). The same holds for the map's other figures.
- **It stands in every section.** `notIn` is empty: none of the paintings is a pony with a chess knight.
  Napoleon Crossing the Alps has a horse in it; if the pony reads as a hint there, that section's id goes
  into `notIn` in `rive-figures.ts`.

## Source art

`art/PonyKnight.svg` (the whole picture), `art/PonyKnight-Parts.svg` and `art/Parts/` (one SVG a layer,
39). `art/PonyKnight-Motion.svg`, `art/Kilavuz.txt` and `art/Pivots.csv` are the designer's motion sketch,
note and pivots. `art/PonyKnight-Rig.svg` is what `tools/rig_svg.py` made of them. Nothing was redrawn or
recoloured.
