# Scream

"Çığlık": the figure of Munch's painting in a golden frame, next to a small chessboard with a white king
and a black queen. He is always a little worried. Every now and then the king wobbles, stands, and then
falls over next to the queen, and he screams so hard the frame shakes. Touch him and he looks at you for
help, the king falls anyway, and he blames you for it. The same picture as `art/Ciglik.svg`.

- Source: `scene.rml` in this folder (a Rive CLI project).
- Output: `assets/rive/scream.riv` (68 KB). Artboard `Scream`, 1254x1254, transparent background.
- State machine: `ScreamController`, driven through the view model `Scream`.
- In the app: on the journey map, a Rive figure in sections the player has reached (`src/features/map/rive-figures.ts`, played by `src/features/map/rive-figure.tsx`).

![The story](preview/story.png)

`FullStory`, left to right, top to bottom: all is well, the look at the king, the wobble, the false
relief, the fall, the scream, the alarm marks, the disbelief, the exhaustion, the king back on his feet.
`preview/story.mp4` plays the 7 s.

![The tap](preview/tap.png)

The tap reaction: the look at the player, the hope, the fall, the scream, the blame, the reset. Then the
story's scream, a tap while the king lies, the blame again, and the king back. `preview/tap.mp4` plays
both; `preview/idle.mp4` is 25 s that nobody touches.

## What the app sets

The view model `Scream` (instance `Default`):

| Property | Kind | Starts as | What it does |
| --- | --- | --- | --- |
| `isActive` | boolean | true | True: the ambient idle, and the story by itself every 12 to 20 s. False: the pose at rest in 300 ms, then not one pixel moves and a touch does nothing. Turning it true again starts a new count of 12 to 20 s, so he never comes back with the story. |
| `onTap` | trigger | | Plays the tap reaction (2.8 s). A touch on the painting or on the board fires it inside the file. |
| `playStory` | trigger | | Plays `FullStory` now, if he is idle. The file fires it by itself too. |
| `blink` | trigger | | One blink. |
| `nervousLook` | trigger | | `NervousLook`: queen, king, queen, king, with worried brows. |
| `kingWobble` | trigger | | `KingWobble`: the king rocks 2°; he looks at it and breathes out when it stands. |
| `triggerScream` | trigger | | The king falls now and he screams: the tap reaction without its first 0.85 s (1.95 s). |
| `showGround` | boolean | false | True shows the blue ground line (it fades in over 150 ms). Off by default: the map has no ground. |

And what the file tells the app, if it wants to listen:

| Property | Kind | Fired when |
| --- | --- | --- |
| `storyStarted` | trigger | `FullStory` starts, by itself or through `playStory`. |
| `tapStarted` | trigger | The tap reaction starts at `PleaseSaveMe`. |
| `fallStarted` | trigger | `KingFall` starts in the tap reaction or through `triggerScream`. |
| `screamStarted` | trigger | `Scream` starts in the tap reaction: the king has just hit the board. |
| `disbeliefStarted` | trigger | `Disbelief` starts: he glares at the player. |
| `kingWobbled` | trigger | The king rocked in the idle. |

The rules:

- A tap wins over the story. Where the story is decides what the tap plays, so the king never jumps:
  before the king falls (0 to 3.1 s) and once it rises again (6.2 s on) the whole reaction plays; in
  between, while the king falls and lies, the reaction starts at its last part, the blame and the reset.
- A tap while the reaction plays does nothing, so fast taps do not stack.
- `playStory` and `triggerScream` are taken only while he idles. `blink`, `nervousLook` and `kingWobble`
  are taken only while that part is between two idle moves. A trigger that is not taken is lost; nothing
  breaks.
- After a tap reaction the count to the next story starts again (12 to 20 s).

## What plays

Sixty frames a second.

The performances, one at a time:

| Timeline | Length | What happens |
| --- | --- | --- |
| `FullStory` | 7 s | The whole story, the table below. |
| `PleaseSaveMe` | 0.85 s | The tap reaction, part 1: he looks at the player, the brows go up, he bats his eyes. |
| `KingFall` | 0.55 s | Part 2: the king leans back 3°, tips over and lands on the last frame. |
| `Scream` | 0.6 s | Part 3: the king bounces twice, the eyes and the mouth burst open, the head recoils, the alarm marks pop, the landscape shudders. |
| `Disbelief` | 0.8 s | Part 4: the mouth shuts tight, he glares at the player (0.4 s), then a long blink behind which the king springs up. |
| `FrameShake` | 0.7 s | The frame rings when `Scream` starts. A layer of its own. |
| `ResetPose` | 1 frame | The pose at rest. What `isActive` false shows. |
| `AmbientIdle` | 10 s | Empty on purpose: under it the idle moves below show. Every wait in the state machine plays it at a speed. |

The idle moves. Five parts each wait a random time, play one of their own, and wait again:

| Part | Waits | Then plays one of |
| --- | --- | --- |
| Eyes | 2 to 4.6 s | `GazeDrift` 2 s, `QueenGlance` 1.3 s, `KingCheck` 1.2 s, `NervousLook` 1.5 s, `PlayerGlance` 1.3 s |
| Lids | 3 to 7 s | `Blink` 0.23 s, one time in six `DoubleBlink` 0.5 s |
| Face | 5 to 10 s | `BrowTwitch` 0.7 s, `BrowWorry` 1.8 s, `MouthQuiver` 0.7 s |
| Head | 8 to 14 s | `HeadFidget` 1.7 s (he leans to the board), `HeadShake` 1 s (a small "no, no, no") |
| King | 9 to 16 s | `KingWobble` 0.55 s: 2° one way, 1.5° the other. The eyes answer with `KingCheck`, the face with `FalseRelief` 2.2 s. |

Three loops never stop: `Breath` (4 s, the figure and the robe grow about 1 %), `PaintingAlive` (16 s, the
clouds drift 4 px each way and three points of the fjord rise and sink; the hills stay still) and `Shiver`
(0.2 s, shows only while a scream raises it). `GroundOn` and `GroundOff` are the two states of the ground
line.

`FullStory`, beat by beat:

| Seconds | Frames | Beat |
| --- | --- | --- |
| 0 – 0.8 | 0 – 48 | Everything seems fine: the pose at rest. |
| 0.8 – 1.6 | 48 – 96 | Something is wrong: a look at the queen, a brow up, the king, the queen again, a blink. |
| 1.6 – 2.4 | 96 – 144 | The king rocks 6°, 4° and then 10°, where it teeters. The pupils go with it. |
| 2.4 – 2.9 | 144 – 174 | False relief: the king stands, he breathes out, and nothing moves for 0.2 s. |
| 2.9 – 3.6 | 174 – 216 | Disaster: the king leans back, tips over and falls faster and faster. He sees it at 3.2 s. |
| 3.6 – 4.3 | 216 – 258 | The scream: the king lands at 3.6 s and bounces twice (7°, 2°), the eyes and the mouth burst open, the head recoils, the frame rings (1.7° down to 0.4°, five swings a second), the two alarm marks pop four frames apart (0 → 125 % → 100 %), the clouds, the hills and the fjord shudder one after the other. |
| 4.3 – 5.2 | 258 – 312 | Disbelief: the scream holds and trembles. A look at the queen, who has not moved, back at the king, a double blink. |
| 5.2 – 6.0 | 312 – 360 | Exhaustion: the trembling stops, the alarm marks go, the head sinks. |
| 6.0 – 7.0 | 360 – 420 | Reset: a long blink, and behind it the king springs up. He opens his eyes on it, one brow up, and is back at rest. |

The tap reaction is the four parts in a row:

| Seconds | State | Beat |
| --- | --- | --- |
| 0 – 0.35 | `PleaseSaveMe` | The pupils go to the player. |
| 0.35 – 0.85 | `PleaseSaveMe` | Hope: brows up, eyes wide, he bats his eyes. |
| 0.85 – 1.4 | `KingFall` | The king falls. He keeps looking at the player until the last moment. |
| 1.4 – 2.0 | `Scream` | The scream, bigger than the story's: eyes to 112 %, alarm marks to 135 %, a harder frame shake. |
| 2.0 – 2.4 | `Disbelief` | He glares at the player. |
| 2.4 – 2.8 | `Disbelief` | A long blink, the king springs up, back at rest. |

## The state machine

Thirteen layers, applied top to bottom; where two key the same property the later one wins.

| Layer | What it does |
| --- | --- |
| `Base` | Holds the pose at rest on every property anything animates. |
| `Breath`, `Painting`, `Shiver` | The three loops. Each has nodes of its own, so nothing else fights them. |
| `Eyes`, `Blink`, `Face`, `Head`, `King` | The ambient idle. Each is the same loop: a state that picks one of several waits at random (`random` on the state, `randomWeight` on its transitions), the wait, a state that picks a clip at random, the clip, and around again. They do not know of each other, so their moves overlap in ever new ways. |
| `Act` | The performances. `AmbientIdle` → `FullStory` on `playStory`, → `PleaseSaveMe` → `KingFall` → `Scream` → `Disbelief` on `onTap`, → `KingFall` → … on `triggerScream`; any state → `ResetPose` while `isActive` is false (300 ms). Each performance ends in the pose at rest and goes back to `AmbientIdle`. |
| `Frame` | `FrameShake` when `Scream` starts. It comes after `Act`, so its shake shows over `Act`'s resting key. |
| `Scheduler` | Picks one of nine waits, 12 to 20 s, fires `playStory`, sits out the story, picks again. A tap reaction restarts the count; `isActive` false stops it. |
| `Ground` | `GroundOn` ⇄ `GroundOff` on `showGround` (150 ms). |

Two things keep the layers from fighting:

- **Every `Act` timeline keys the same 56 properties**, the ones `ResetPose` lists, with one resting key
  where it does nothing. So a performance covers the idle layers completely, and two performances
  cross-fade without leaving a part behind. A new moving part needs a key in all six.
- **The idle layers rest while a performance plays.** When `Act` really starts one it fires
  `storyStarted`, `tapStarted`, `fallStarted` or `disbeliefStarted`, and each idle layer goes to a pause
  that ends 0.1 s before the performance does. The wait that follows is at least 2 s, so no idle move is
  half-played when the performance lets go. They listen to what `Act` did, not to what the app asked for.

Two listeners fire `onTap`: a click on `PaintingGroup` (the frame and everything in it) and a click on
`Chess` (the board and the two pieces).

Randomness is the runtime's: the picks differ from run to run on a device. A headless `rive --commands`
run repeats the same picks every time (the first story at 13 s), which is what makes the recordings
repeatable. `example/scream.tsx` adds its own random start so two characters never count together.

## How it is rigged

```
Root
├─ Alarm                   Alert_R, Alert_L: each scales from its own end by the queen; hidden at rest
├─ Chess                   the second click target; pivot 834, 986
│  ├─ King                 one rigid group of four parts; turns and rolls around 722, 843
│  ├─ King_Shadow          its own node: short under the standing king, long under the lying one
│  ├─ Queen                no keys at all
│  └─ Board                no keys at all
├─ PaintingGroup           the first click target; the frame shake turns it around 430, 907
│  ├─ Figure
│  │  └─ Figure_Shiver     follows the empty point Shiver by as much as Tremble is strong (0 at rest)
│  │     └─ Figure_Breath
│  │        ├─ Hand_R, Hand_L      in front of the face; keyed with the head (see below)
│  │        ├─ Head                turns, squashes and stretches around 543, 675
│  │        │  ├─ Mouth            scales around 558, 644: 0.35 at rest, 1 in the drawn scream
│  │        │  ├─ Nose, Brow_R, Brow_L
│  │        │  ├─ RightEye, LeftEye   a Solo each: Open (Pupil, Eye, Socket; the pupil clipped
│  │        │  │                      by the eye) or Blink
│  │        │  └─ Ear_R, Ear_L, Head_Base
│  │        └─ Sleeve_R, Sleeve_L  behind the head
│  └─ Painting
│     ├─ Corner_BR, Corner_BL, Corner_TR, Corner_TL, Frame
│     ├─ Robe              breathes from its lower edge
│     ├─ Landscape         clipped by Frame_Mask, the inside of the frame
│     │  └─ Railing, Bridge, Fjord, Hills, Clouds, Sky
│     └─ Crest
└─ Ground
```

- The order top to bottom is the draw order, front first: it is the order of the designer's 44 layers.
- The pivots are the designer's (`art/Pivots.csv`) and the ones in the brief.
- **The king.** Its angle is the brief's: −111° is upright, 0 is the drawn pose, lying on the board. It
  rocks and rolls on the round ends of its base, so every angle has its own x and y, and it never floats
  or sinks into the board. `python3 tools/king_path.py <degrees>` prints them. It lands where the designer
  drew it, its cross just in front of the queen, and does not touch her on the way. The shadow is keyed
  apart from it.
- **The hands stay on the cheeks** because every key of the head has a matching key on each hand and
  sleeve. For a head offset (dx, dy), a turn θ and a scale (sx, sy): `Hand_L` moves by
  (dx + 75θ − 73(sx−1), dy − 73θ − 75(sy−1)) and `Hand_R` by (dx + 65θ + 77(sx−1), dy + 77θ − 65(sy−1)).
- An eye is a `Solo` with two children, so the open eye and the closed lid cannot be drawn together.
- Three clips: each pupil by the white of its eye, the landscape by the inside of the frame.
- The queen, the board, the frame's parts and the crest have no keys in any timeline. The frame moves
  only as one piece, with `PaintingGroup`.

What the file adds to the drawing: the groups, the two `Solo`s, the three clips, the `Shiver` point and
its constraint. No shape was added, redrawn or recoloured.

## Change it

| To change | Where |
| --- | --- |
| How often the story plays | The nine `Wait … s` states of the `Scheduler` layer: `speed` is 10 / seconds. |
| How busy the idle is | The `Wait … s` states of `Eyes`, `Blink`, `Face`, `Head`, `King` (same rule), and `randomWeight` on the transitions out of each picking state. |
| Where the eyes look | The `x` and `y` keys of `Pupil_L` (`0:34`) and `Pupil_R` (`0:39`). The table of targets is in the comment above the timelines in `scene.rml`. |
| How the king falls | The `rotation`, `x` and `y` keys of `King` (`0:54`) and the keys of `King_Shadow` (`0:53`). Take x and y from `tools/king_path.py`; the table of the angles in use is in the same comment. |
| How hard the frame shakes | `FrameShake`, and the `PaintingGroup` (`0:12`) keys of `FullStory`. |
| The length of a performance | Its timeline, and then the places that sit it out: the `Pause …` states of the five idle layers and the `After …` / `During a story` states of the `Scheduler` (0.1 s shorter than the performance, as `speed` = 10 / seconds). For `FullStory`, also the 44 % and 89 % on its tap transitions: where the king starts to fall and where it starts to rise. |
| How long a blend takes | `duration` on the `StateTransition` (milliseconds). |
| Show the ground line | Set `showGround` true in the app; it is off by default (the `Default` instance at the end of `scene.rml`). To take the line out of the file: delete the `Ground` node, the `Ground` layer, the two `Ground…` timelines and `showGround`. |

`scene.rml` is edited by hand and is the source. `tools/rig_svg.py` built `art/Scream-Rig.svg` (the 44
parts nested as above, each on its pivot), which `rive svg` converted once; do not convert again over
`scene.rml`.

## Preview

```bash
rive rive/scream                  # live window; click the painting or the board
rive/scream/preview/record.sh     # rewrites the three mp4 and the two png in preview/ (needs ffmpeg)
```

The window is the real file with the real state machine: the random idle, the story by itself after 12
to 20 s, the tap. The mp4 files open in a browser. There is no HTML page: this project's rule
(`AGENTS.md`) is to preview with the CLI.

## In React Native

`example/scream.tsx` plays the file with `@rive-app/react-native`, the way `src/features/splash/lisa.tsx`
plays Lisa:

```tsx
<Scream size={150} visible={isOnScreen} onScream={() => {}} />
```

- `visible` true: the view draws, and after this Scream's own random 0.35 to 2.35 s `isActive` turns
  true. The idle starts and the file counts 12 to 20 s to its first story, so he never opens with it.
- `visible` false, the app in the background, or Reduce Motion: `isActive` turns false (the pose at
  rest, the file's count stops), and 350 ms later the view is `paused` and draws nothing more. There is
  no JavaScript timer for the story to cancel: the count lives in the file and stops with `isActive`.
- A touch on the painting or the board is the file's own listener. `tapKey` plays the same reaction
  from the app.
- `onScream` fires when the king hits the board in the tap reaction: the place for a haptic. The file
  has no sound.
- The artboard is square; the painting and the board fill about four fifths of its width. At 150 pt
  the painting is about 95 pt tall.

It has not run on a phone yet, and two things are open:

- **Where he goes on the map.** The map's decorations come from the database as Lottie or pictures
  (`section_decorations`, `map_figures`); nothing there knows a `.riv`. How a Rive character is placed
  is a design decision that has not been made.
- **Touches inside the scrolling map.** Whether the Rive view lets a scroll that starts on the painting
  through has to be tried on a device. If it does not: `pointerEvents="none"` on the view and a
  `Pressable` around it that bumps `tapKey`.

## Change and publish

```bash
rive rive/scream --verify     # after every edit to scene.rml
rive rive/scream --publish    # writes assets/rive/scream.riv
rive/scream/tools/package.sh  # packs the source, the previews and the .riv into build/scream.zip
```

Publishing needs `rive login` (a sign-in in the browser). On the Free plan each publish counts against
50 a month and the file is published with the Rive watermark.

## Where it differs from the brief

- The file is `scream.riv`, lower case like the app's other Rive files.
- The tap reaction "PleaseSaveMe" is four states in a row (`PleaseSaveMe`, `KingFall`, `Scream`,
  `Disbelief`) with the brief's timing, 2.8 s in all. That lets `triggerScream` start at the fall, and a
  tap while the king already lies start at the blame.
- `triggerScream` plays the fall before the scream: the scream has no reason without it.
- `isActive` false is complete stillness, the loops too, so a paused view and a still file look alike.
- Added: `showGround`, the six triggers the file fires, and the idle clips `KingCheck`, `GazeDrift`,
  `PlayerGlance`, `BrowTwitch`, `BrowWorry`, `MouthQuiver`, `HeadFidget` and `HeadShake`.

## Checks

Made on rendered frames (`rive --commands`), at 600 px unless said:

- The scream frame beside `art/Ciglik.svg`: the same picture. Compared by eye, not pixel by pixel.
- `FullStory` and the tap reaction, frame by frame on contact sheets: the hands stay on the cheeks, the
  sleeves stay joined, the pupils stay in the whites, the landscape stays inside the frame, the king
  stays whole, lands on the board and does not touch the queen. The queen and the board do not move.
- 80 s untouched: stories at 13 s, 39.9 s and 65.5 s, each back at rest.
- Three taps in a row: one reaction. A tap 1.7 s into the story: the whole reaction. A tap at 4.3 s,
  while the king lies: the blame, and the king rises once. A tap at 6.6 s: the whole reaction.
- `blink`, `nervousLook`, `kingWobble` (the eyes and the face answer it) and `triggerScream`.
- `isActive` false: not one pixel changes between frames, and a tap does nothing. True again: the
  first story 17.5 s later.
- `showGround` false (the default since 2026-12-27): no line from the first frame; switched while it plays, the line fades and nothing else moves.
- The story reads at 130 px.

Not checked: a phone, and whether the runtime's random picks differ from launch to launch there.

## Source art

`art/Ciglik.svg` (the whole picture), `art/Ciglik-Parts.svg` and `art/Parts/` (one SVG a layer).
`art/Ciglik-Motion.svg`, `art/Kilavuz.txt`, `art/Pivots.csv` and `art/Squares.csv` are the designer's
motion sketch, note, pivots and the centre of each square of the board. Nothing was redrawn or recoloured.
