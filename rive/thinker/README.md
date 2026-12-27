# Thinker

"Düşünen Adam": a bronze statue of a thinker who, when nobody is watching, plays chess. He sits with his
chin on his fist over a small board and only his eyes move. Every now and then he works the position out,
a bulb lights over his head, and he goes back to being a statue. Touch him and he is caught moving. The
same picture as `art/Dusunen.svg`.

- Source: `scene.rml` in this folder (a Rive CLI project).
- Output: `assets/rive/thinker.riv`. Artboard `Thinker`,
  1254x1254, transparent background.
- State machine: `ThinkerController`, driven through the view model `Thinker`.
- In the app: on the journey map, a Rive figure in sections the player has reached (`src/features/map/rive-figures.ts`, played by `src/features/map/rive-figure.tsx`).

![The story](preview/story.png)

`FullStory`, left to right, top to bottom: the statue, the knight, the rook with the head forward, the
doubt, the frustration, the long look at the knight, the idea, the bulb with its rays, the knight's hop,
the bulb going. `preview/story.mp4` plays the 7 s.

![Caught](preview/caught.png)

`CaughtMoving`: caught, a blink, the look right, the look left, back in the pose, the secret glance, home
again. Then the story's idea, a tap while the bulb is lit, and the bulb gone five frames later.
`preview/caught.mp4` plays both; `preview/idle.mp4` is 25 s that nobody touches.

## What the app sets

The view model `Thinker` (instance `Default`):

| Property | Kind | Starts as | What it does |
| --- | --- | --- | --- |
| `isActive` | boolean | true | True: the ambient idle, and the story by itself every 12 to 20 s. False: the drawn pose, nothing moves, a touch does nothing. Turning it true again starts a new count of 12 to 20 s. |
| `onTap` | trigger | | Plays `CaughtMoving`. A touch on the statue fires it inside the file. |
| `playStory` | trigger | | Plays `FullStory` now, if he is idle. The file fires it by itself too. |
| `showIdea` | trigger | | Plays `Eureka` and then `ProudSmile` (2.4 s), if he is idle. |
| `blink` | trigger | | One blink. |
| `lookAround` | trigger | | `AnalyzeBoard`: knight, rook, black pawn, knight. |
| `raiseEyebrow` | trigger | | `SuspiciousLook`: one brow up, the other down. |
| `showGround` | boolean | false | True shows the blue ground line (it fades in over 150 ms). Off by default: the map has no ground. |

And what the file tells the app, if it wants to listen:

| Property | Kind | Fired when |
| --- | --- | --- |
| `storyStarted` | trigger | `FullStory` starts, by itself or through `playStory`. |
| `caughtStarted` | trigger | `CaughtMoving` starts. |
| `ideaStarted` | trigger | `Eureka` starts through `showIdea`. |

The rules:

- A tap wins over everything: it cuts the story or the idea, and the bulb is gone in 90 ms.
- A tap while `CaughtMoving` plays does nothing, so fast taps do not stack.
- `playStory` and `showIdea` are taken only while he idles. `blink`, `lookAround` and `raiseEyebrow` are
  taken only while that part of the face is between two idle moves. A trigger that is not taken is lost;
  nothing breaks.
- After a tap reaction or an idea, the count to the next story starts again (12 to 20 s).

## What plays

Sixty frames a second.

The performances, one at a time:

| Timeline | Length | What happens |
| --- | --- | --- |
| `FullStory` | 7 s | The whole story, the table below. |
| `CaughtMoving` | 2.2 s | The tap reaction, the second table below. |
| `Eureka` | 0.7 s | The idea on its own: a glance at the knight, eyes and brows open, the smile, the bulb and its rays. |
| `ProudSmile` | 1.7 s | Follows `Eureka`: eyes on the knight, a nod, the knight's hop, a content blink, the bulb goes, the frown is back. |
| `StatueStill` | 1 frame | The drawn pose. What `isActive` false shows. |
| `AmbientIdle` | 10 s | Empty on purpose: under it the idle moves below show. Every wait in the state machine plays it at a speed. |

The idle moves. Four parts of the face each wait a random time, play one of their own, and wait again:

| Part | Waits | Then plays one of |
| --- | --- | --- |
| Eyes | 1.5 to 3.8 s | `GlanceKnight` 1.3 s, `GlanceRook` 1.2 s, `GlancePawns` 2 s, `GazeDrift` 0.8 s (a pixel or two), and more rarely `AnalyzeBoard` 2.8 s or `SecretGlance` 1.1 s (a look at the player) |
| Lids | 5 to 10 s | `Blink` 0.23 s, one time in ten `DoubleBlink` 0.57 s |
| Brows | 5 to 10.5 s | `BrowLift` 1.4 s, `SuspiciousLook` 1.6 s, `BrowFurrow` 1.5 s |
| Head | 8 to 13 s | `DeepThinking` 3 s (the head sinks 2° onto the fist, the body settles 1 %, two fingers tap the knee), `HeadTilt` 2.5 s (1.3° back) |

`IdeaPulse` (0.8 s loop) makes the bulb glow and the rays breathe whenever the bulb is shown.
`GroundOn` and `GroundOff` are the two states of the ground line.

`FullStory`, beat by beat:

| Seconds | Frames | Beat |
| --- | --- | --- |
| 0 – 0.8 | 0 – 48 | A statue. Only the pupils shift a pixel or two, twice. |
| 0.8 – 1.7 | 48 – 102 | The eyes go to the white knight on b7 and stay 0.3 s, then to the black rook on f7. The brows come down, and only then the head leans 1.5° forward. |
| 1.7 – 2.6 | 102 – 156 | The black pawn on b2, the white pawn on f2, the knight again. One brow up and the other down, the head tips back, one quick blink. |
| 2.6 – 3.5 | 156 – 210 | Brows together and down, a squint, the head sinks onto the fist, the upper body settles by 1 %, the fingers on the knee tap twice, a glance at the rook and back. Nothing moves for 0.2 s. |
| 3.5 – 4.0 | 210 – 240 | The pupils snap to the knight and stay 0.4 s. A brow lifts, the head dips a little more. |
| 4.0 – 4.7 | 240 – 282 | Eyes 10 % wider, both brows up, the head lifts, the body straightens, the frown squashes flat and the smile pops in. The bulb: 0 → 120 % → 92 % → 100 % in 0.35 s, turning −8°, +6°, −3°, 0°. The rays: left, middle, right, 67 ms apart, each 0 → 125 % → 100 %. |
| 4.7 – 5.7 | 282 – 342 | The eyes go back to the knight, the brows relax, one nod, the knight hops 7.5 px and lands, a slow content blink. The bulb glows and the rays breathe. |
| 5.7 – 6.4 | 336 – 386 | The rays go (right, middle, left), the bulb swells 10 % and shrinks away, the smile squashes back into the frown, brows, head and body return. |
| 6.4 – 7.0 | 386 – 420 | The drawn pose, to the pixel. |

`CaughtMoving`:

| Seconds | Frames | Beat |
| --- | --- | --- |
| 0 – 0.2 | 0 – 12 | The pupils jump to the player in 4 frames, eyes 13 % wider, brows up, the mouth flattens. He freezes. |
| 0.2 – 0.55 | 12 – 33 | Two fast blinks, a look right, a look left. One brow stays higher. |
| 0.55 – 0.9 | 33 – 52 | Back into the pose: serious brows, chin on the fist. |
| 0.9 – 1.65 | 52 – 99 | A statue. Nothing moves at all. |
| 1.65 – 2.2 | 99 – 132 | Only the pupils creep back to the player (0.2 s), stay 0.25 s, and dart home. |

## The state machine

Nine layers, applied top to bottom; where two key the same property the later one wins.

| Layer | What it does |
| --- | --- |
| `Base` | Holds the drawn pose on every property anything animates. |
| `Eyes`, `Blink`, `Brows`, `Head` | The ambient idle. Each is the same loop: a state that picks one of several waits at random (`random` on the state, `randomWeight` on its transitions), the wait, a state that picks a clip at random, the clip, and around again. They do not know of each other, so their moves overlap in ever new ways. |
| `Act` | The performances. `AmbientIdle` → `FullStory` on `playStory`, → `Eureka` → `ProudSmile` on `showIdea`; any state → `CaughtMoving` on `onTap` (90 ms); any state → `StatueStill` while `isActive` is false (300 ms). Each performance ends in the drawn pose and goes back to `AmbientIdle`. |
| `Idea` | `IdeaPulse`, looping. It shows only while `Act` has scaled the bulb up. |
| `Scheduler` | Picks one of nine waits, 12 to 20 s, fires `playStory`, sits out the story, picks again. A tap reaction or an idea restarts the count; `isActive` false stops it. |
| `Ground` | `GroundOn` ⇄ `GroundOff` on `showGround` (150 ms). |

Two things keep the layers from fighting:

- **Every `Act` timeline keys the same 32 properties**, the ones `StatueStill` lists, with one resting key
  where it does nothing. So a performance covers the idle layers completely, and two performances
  cross-fade without leaving a part behind. A new moving part needs a key in all five.
- **The idle layers rest while a performance plays.** When `Act` really starts one it fires
  `caughtStarted`, `storyStarted` or `ideaStarted`, and each idle layer goes to a pause that ends 0.1 s
  before the performance does. The wait that follows is at least 1.5 s, so no idle move is half-played
  when the performance lets go. They listen to what `Act` did, not to what the app asked for.

The listener `Tap` fires `onTap` on a click anywhere on the `Statue` group (the man and his seat, not the
board or the bulb).

Randomness is the runtime's: the picks differ from run to run on a device. A headless `rive --commands`
run repeats the same picks every time (the first story at 15.9 s), which is what makes the recordings
repeatable. `example/thinker.tsx` adds its own random start so two characters never count together.

## How it is rigged

```
Root
├─ Idea                    scales and turns around 706, 293; hidden at rest (scale 0)
│  ├─ Ray_R, Ray_M, Ray_L  each scales from its own end by the bulb
│  └─ Socket, Bulb
├─ Chess                   never moves
│  ├─ Pawn_White, Pawn_Black, Rook
│  ├─ Knight               hops on `y`, lands where it stood
│  └─ Board
├─ Statue                  the click target
│  ├─ UpperBody            settles and straightens around the hips (308, 681)
│  │  ├─ Hand_Near         the fingers on the knee tap around 460, 682
│  │  ├─ Fist              follows the chin (a translation constraint)
│  │  ├─ Forearm_Far       a bone from the elbow (508, 679) that aims at the chin
│  │  ├─ Head              turns around 478, 480
│  │  │  ├─ Chin           an empty node at 557, 598: what the fist and the forearm follow
│  │  │  ├─ MouthSolo      a Solo: Frown or Smile
│  │  │  ├─ Brow_R, Brow_L
│  │  │  ├─ EyeSolo_R, EyeSolo_L    a Solo each: Open (Eye + Pupil, the pupil clipped by the eye) or Blink
│  │  │  └─ Nose, Curl_7 … Curl_1, Hair, Ear, Beard, Face
│  │  ├─ Arm_Near, Neck, UpperArm_Far, Belt, Tunic
│  ├─ LowerBody            Leg_Near, Boot_Near, Leg_Far, Boot_Far: no keys at all
│  └─ Seat
└─ Ground
```

- The order top to bottom is the draw order, front first: it is the order of the designer's 46 layers.
- The pivots are the designer's (`art/Pivots.csv`) and the ones in the brief.
- **The chin never leaves the fist** because nobody animates the fist. `Fist` copies the position of
  `Chin`, a point on the head, and `Forearm_Far` is a one-bone look-at from the elbow to the same point.
  Key the head and the arm follows; the elbow stays on the knee.
- The legs, the boots, the seat, the board, the rook and the pawns have no keys in any timeline.
- An eye is a `Solo` with two children, so the open eye and the closed lid cannot be drawn together.
  The mouth is a `Solo` too: it squashes flat in 4 frames, swaps, and pops back, which hides the swap.
- A pupil is clipped by the white of its own eye. Nothing else is masked.
- Everything rests at rotation 0 and scale 1, so the keys are plain offsets (radians, px).

What the file adds to the drawing: the groups `Statue`, `UpperBody`, `LowerBody`, `Head`, `Chess` and
`Idea`, the three `Solo`s, the two clips, the `Chin` node, the bone and the two constraints, and **one
shape that is not in the drawing**: `Joint patch`, a 14 px disc in the upper arm's dark colour, under the
beard at 526, 575. When the head lifts, the forearm swings off the upper arm's edge and a 3 px hole
opened there. The disc is covered by the beard and the forearm in the drawn pose.

## Change it

| To change | Where |
| --- | --- |
| How often the story plays | The nine `Wait … s` states of the `Scheduler` layer: `speed` is 10 / seconds. |
| How busy the idle is | The `Wait … s` states of `Eyes`, `Blink`, `Brows`, `Head` (same rule), and `randomWeight` on the transitions out of each `Pick a …` state. |
| Where the eyes look | The `x` and `y` keys of `Pupil_L` (`0:34`) and `Pupil_R` (`0:39`). The table of targets is in the comment above the timelines in `scene.rml`. At rest 10, 12 and −1, 10. |
| A blink | The white's `scaleY` goes to 0.45 in 2 frames, the `Solo` (`0:30`, `0:35`) shows the lid, then the white opens in 4 to 5 frames. |
| How far the head moves | The `rotation` keys of `Head` (`0:22`). It has been checked between −0.052 (back) and +0.055 (forward); past that look for holes at the neck and at the forearm. |
| The length of a performance | Its timeline, and then the three places that sit it out: the `Pause …` states of the four idle layers and the `After …` / `During a story` states of the `Scheduler` (0.1 s shorter than the performance, as `speed` = 10 / seconds). |
| How long a blend takes | `duration` on the `StateTransition` (milliseconds). |
| Show the ground line | Set `showGround` true in the app; it is off by default (the `Default` instance at the end of `scene.rml`). To take the line out of the file: delete the `Ground` node, the `Ground` layer, the two `Ground…` timelines and `showGround`. |

`scene.rml` is edited by hand and is the source. `tools/rig_svg.py` built `art/Thinker-Rig.svg` (the 46
parts nested as above, each on its pivot), which `rive svg` converted once; do not convert again over
`scene.rml`.

## Preview

```bash
rive rive/thinker                  # live window; click the statue to catch him
rive/thinker/preview/record.sh     # rewrites the three mp4 and the two png in preview/ (needs ffmpeg)
```

The window is the real file with the real state machine: the random idle, the story by itself after 12
to 20 s, the tap. The mp4 files open in a browser. There is no HTML page: a web runtime needs the
published `.riv`, and this project's rule (`AGENTS.md`) is to preview with the CLI.

## In React Native

`example/thinker.tsx` plays the file with `@rive-app/react-native`, the way `src/features/splash/lisa.tsx`
plays Lisa:

```tsx
<Thinker size={150} visible={isOnScreen} onStory={() => {}} />
```

- `visible` true: the view draws, and after this Thinker's own random 0.35 to 2.35 s `isActive` turns
  true. The idle starts and the file counts 12 to 20 s to its first story, so he never opens with it.
- `visible` false, the app in the background, or Reduce Motion: `isActive` turns false (the drawn pose,
  the file's count stops), and 350 ms later the view is `paused` and draws nothing more. There is no
  JavaScript timer for the story to cancel: the count lives in the file and stops with `isActive`.
- A touch on the statue is the file's own listener. `tapKey` plays the same reaction from the app.
- The view is capped at 30 frames a second.
- The artboard is square; the statue and the board fill about half its height. At 150 pt he is about
  75 pt tall.

It has not run on a phone yet, and two things are open:

- **Where he goes on the map.** The map's decorations come from the database as Lottie or pictures
  (`section_decorations`, `map_figures`); nothing there knows a `.riv`. How a Rive character is placed
  is a design decision that has not been made.
- **Touches inside the scrolling map.** Whether the Rive view lets a scroll that starts on the statue
  through has to be tried on a device. If it does not: `pointerEvents="none"` on the view and a
  `Pressable` around it that bumps `tapKey`.

## Change and publish

```bash
rive rive/thinker --verify     # after every edit to scene.rml
rive rive/thinker --publish    # writes assets/rive/thinker.riv
rive/thinker/tools/package.sh  # packs the source, the previews and the .riv into build/thinker.zip
```

Publishing needs `rive login` (a sign-in in the browser). On the Free plan each publish counts
against 50 a month and the file is published with the Rive watermark.

## Checks

Made on rendered frames (`rive --commands`), at 1254 px unless said:

- The drawn pose against `art/Dusunen.svg`, with the bulb shown: 71 of 1,572,516 pixels differ, all
  anti-aliasing around the eyes. At rest the file hides the bulb, which the drawing shows.
- No background shows through the statue in any frame of `FullStory`, `CaughtMoving` or 14 s of idle.
- The chin stays on the fist and the elbow on the knee at both ends of the head's travel. The feet, the
  seat, the board, the rook and the pawns have no keys; the knight lands on the pixel it left.
- The pupils stay inside the whites in every pose; the open eye and the lid are never drawn together.
- 80 s untouched: stories at 15.9 s, 35.6 s and 61.2 s (12 and 18 s after the one before ended), with
  quiet stretches of 3 to 5 s between idle moves.
- A tap at rest, a tap while the bulb is lit (gone in 5 frames), taps during the reaction (ignored), a
  tap right after it (plays again).
- `showIdea`, `lookAround`, `blink` and `playStory` fired in the middle of a story: ignored, and the
  story ends without a jump.
- `isActive` false in the middle of the story: the drawn pose in 300 ms, then not one pixel changes.
  A tap, `playStory` and `showIdea` while it is false: nothing. True again: the idle after 3 s, no story
  before 12 s.
- `showGround` false (the default since 2026-12-27): no line from the first frame; switched while it plays, the line fades and nothing else moves.
- The story reads at 150 px and at 100 px.

Not checked: a phone, and whether the runtime's random picks differ from launch to launch there.

## Source art

`art/Dusunen.svg` (the whole picture), `art/Dusunen-Parts.svg` and `art/Parts/` (one SVG a layer).
`art/Dusunen-Motion.svg`, `art/Kilavuz.txt`, `art/Pivots.csv` and `art/Squares.csv` are the designer's
motion sketch, note, pivots and the centre of each square of the board. Nothing was redrawn or recoloured.
