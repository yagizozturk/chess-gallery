# Pawn dream

A pawn stands in front of a golden mirror and sees itself as a queen. A decoration for the journey map:
left alone it breathes, blinks and looks around, every 12 to 20 s it plays a 6 s story, and a tap makes
it jump. The artwork is the designer's, part for part (`art/`, from `assets/animation/Piyon-Rive`).

- Source: `scene.rml` in this folder (a Rive CLI project), written by hand.
- Output: `assets/rive/pawn-dream.riv`. Artboard `PawnDream`, 1254x1254, transparent background.
- State machine: `PawnDreamController`, driven by the view model `PawnDream`.
- In the app: on the journey map, a Rive figure in sections the player has reached (`src/features/map/rive-figures.ts`, played by `src/features/map/rive-figure.tsx`).

![The story](preview/story.png)

The story, left to right, top to bottom: at rest, looking ahead, the look at the mirror, the head tips,
"is that really me?", the blink, the queen's wink, it understands, the crouch, the top of the jump, the
landing, the queen's nod, proud, at rest again. `preview/story.mp4` plays it, `preview/tap.mp4` the tap,
`preview/idle.mp4` the first 30 s left alone.

![The tap](preview/tap.png)

## The view model

The app sets these on the view model instance. They carry the names the brief gave the state machine's
inputs; they are view model properties because the app's Rive runtime no longer reads inputs.

| Property | Kind | What it does |
| --- | --- | --- |
| `isActive` | boolean, on in the file | The two may act. Off: they ease back to rest in 0.3 s and only breathe, blink, twinkle and gleam; no idle bits, no story, and a tap does nothing. On again: the wait for the first story starts over (8 to 13 s). |
| `onTap` | trigger | `TapReaction`, 1.8 s, from anywhere, the story included. A tap while it plays does nothing. Afterwards the wait for the next story starts over. A click on the artboard fires it too (a listener in the file). |
| `playStory` | trigger | The 6 s story now, from an idle bit. Ignored during the story and during a tap. |
| `pawnBlink`, `queenBlink` | trigger | One blink, now. |
| `queenWink` | trigger | The queen winks her right eye for 0.25 s, with a small tip of the head. Meant for when she is idle: it holds her head for its 0.6 s. |
| `mirrorGleam` | trigger | The band of light crosses the glass, now. |

## What plays

Six layers, in this order; where two key the same thing, the later one wins.

| Layer | What it does | States |
| --- | --- | --- |
| `RestPose` | Holds every part the layers below move at rest, so a part nothing keys is at rest. | `Rest` |
| `AmbientIdle` | Breathing: the pawn 1.3% taller, the queen 0.4% lower, 3.2 s loop, out of step. | `AmbientIdle` |
| `MirrorSparkle` | The two sparkles swell, brighten and turn 10 to 15 degrees, three times each in a 9.4 s loop, never together. | `MirrorSparkle` |
| `MirrorGleam` | A soft white band crosses the glass in 0.8 s, after a wait of 10, 12.5, 15 or 18 s picked at random, or on `mirrorGleam`. | four waits, `MirrorGleam` |
| `Story` | The idle bits, the story and the tap (below). | `PawnCuriosity`, `IdleSway`, `CrownSway`, `IdleGaze`, `DreamOfPromotion`, `CelebrationJump`, `TapReaction`, the gate |
| `Blinks` | The pawn blinks every 3.3 to 6.1 s, the queen every 4.4 to 8.3 s, never together: four rows of waits and blinks, one picked at random after another. The triggers play theirs at once. | `PawnBlink`, `QueenBlink`, `QueenWink`, the waits |

### The Story layer

- Between stories it plays three idle bits, each picked at random from four: `PawnCuriosity` (5 s: a look up
  at the crown, one brow up, the head tips), `IdleSway` (4 s: a small sway and a glance at the viewer),
  `CrownSway` (6 s: the crown rocks, both look at it), `IdleGaze` (6.5 s: the pawn looks away and back).
  Three bits are 12 to 19.5 s, counted from the end of the story.
- Then the story: `DreamOfPromotion` (3.4 s) and `CelebrationJump` (2.6 s), which starts on the pose the
  first ends on. Their comments in `scene.rml` list every beat with its time.
- The first wait, and the wait after `isActive` turns on, is two bits: 8 to 13 s. So the story never plays
  the moment the picture appears.
- A tap goes to `TapReaction` from any state (0.1 s blend), then back to the first of three bits.
- All of the timing is in the file: the random pick is the `random` flag on the states. The app sets no
  timers for it.

## How it is rigged

- `Root > Pawn > Pawn_Breath > (Pawn_Base, Pawn_Stem, Pawn_Collar, Pawn_Head > brows, eyes, mouth)`, with
  the three rays on `Pawn`, so they jump with it. `Pawn` turns and squashes around the middle of its base
  (350, 993): a squash keeps the base on the ground.
- `Root > Mirror > (stands, crest, Glass, Gleam, Queen, sparkles, Gleam_Front, Frame, hinges)`, back to front. The mirror
  itself has no keys: it never moves.
- `Queen > Queen_Breath > (base, stem, collar, Queen_Head > brows, eyes, mouth, Queen_Crown)`. `Queen` and
  `Gleam_Front` are clipped to `Glass`, so nothing of them can show outside it.
- Each eye is a `Solo`: the open eye (white and pupil) or the closed one. The right eye's pupil and size
  follow the left one's through constraints, so one set of keys moves both. The mouth is a `Solo` too:
  the smile or the open mouth.
- Each sparkle is two nodes: the story keys the outer one (`Spark_L`), the twinkle loop the inner one
  (`Spark_L_Twinkle`), and the two multiply.
- There is no ground line: the blue line of the drawing (`Ground`, a child of `Root`) was taken out on
  2026-12-27, the map has none. It is still in `art/`.
- `Hit` is an invisible rectangle over the whole artboard, at the very back: the click listener's target.
- The paint order is the designer's. Two things are not where a plain tree would put them: the queen's
  collar is painted above her head by a draw rule, and the pupils are ellipses on their pivots.

The rig was assembled once from the designer's parts and pivots with `tools/rig_svg.py` and
`rive svg`, and compared with `art/Piyon.svg`: 40 of 1,572,516 pixels differ. Since then `scene.rml` is
the source.

## What differs from the brief

- **Rest pose.** The designer's picture has both mouths open and the rays out. At rest the two smile with
  closed mouths and the rays are hidden: the open mouth and the rays are the story's "it understands".
- **`Queen_Crown` is a child of `Queen_Head`**, not of `Queen`: the crown has to follow the head when it
  tips.
- **The queen's crown has almost no room.** As drawn, its left ball is 7 px from the frame. So the queen
  never rises or leans left: her head tips clockwise, her bounces and her crown go down and come back,
  her nod lowers the head. The crown stays 4 px or more from the frame on every frame
  (`tools/crown_check.py`).
- **The gleam is a white band in front of the queen** (30%), a copy of the middle band of the designer's
  `Gleam`. In the glass's own colour behind her it could not be seen.
- **Blinks are a plain swap** to the closed eye for 0.12 s, with no squash before and after. A blink that
  keyed the open eye would open the eyes for a moment in the middle of a jump.
- **Extra states** beyond the ten named: `Rest`, `Hold` (what a wait plays), and the idle bits `IdleSway`,
  `CrownSway` and `IdleGaze`.
- **No scripts generate `scene.rml`.** The tools only read it or print.

## Change it

| To change | Where |
| --- | --- |
| How often the story plays | The idle bits' `duration` (frames, 60 a second), or the number of bits before the story: the three groups of states in the `Story` layer. |
| When a blink comes | The `exitTime` values (ms) in the rows of the `Blinks` layer. |
| When the gleam comes | The four `exitTime` values in the `MirrorGleam` layer. |
| A beat of the story | The keys of `DreamOfPromotion` and `CelebrationJump`. The second one's first keys must equal the first one's last. |
| How high it jumps | `Pawn` `y` in `CelebrationJump` (993 is the ground, 883 the top) and in `TapReaction` (913). |
| A new moving part | Key its rest value in `Rest` too, and in the three timelines that key everything (`DreamOfPromotion`, `CelebrationJump`, `TapReaction`). |
| Anything on the queen | Then run `python3 tools/crown_check.py`. |

After every edit: `rive . --verify`, then look at it (`./preview/record.sh`, or `rive .` for the window).

## Checks

- `python3 tools/crown_check.py`: the crown and the frame, on every frame of a story, a tap and 50 s idle.
- `python3 tools/timing_check.py 150`: when it blinks, gleams and jumps. Add events to try the triggers:
  `python3 tools/timing_check.py 8 "1=data onTap=1" "2=data onTap=1"`.
- A headless run always draws the same random numbers, so two runs agree; inside one run the waits
  differ. In the app each run differs: the runtime seeds its random numbers from the clock when the
  state machine starts (`state_machine_instance.cpp` in rive-runtime).

## Preview and publish

```sh
rive rive/pawn-dream              # the live window: click the picture to tap it
./rive/pawn-dream/preview/record.sh    # the clips, the two sheets and the still picture
rive login                        # once
rive rive/pawn-dream --publish    # writes assets/rive/pawn-dream.riv
./rive/pawn-dream/tools/package.sh     # dist/PawnDream.zip: all of this folder, and the .riv once published
```

Publishing needs `rive login`. On the Free plan each publish counts against 50 a month and the file is
published with the Rive watermark: Rive's own splash screen (extra artboards in the `.riv`). In the app
the other characters' files do not show it (`@rive-app/react-native` 0.5.20); a browser plays it for the
first 3 to 4 s, black with the Rive mark, and then the picture.

`preview/index.html` plays the published file in a browser, with a button for each trigger. Serve the
repository (`python3 -m http.server 8000`) and open `http://localhost:8000/rive/pawn-dream/preview/`.
In the zip the file is next to the folders, so serve the unzipped folder and open `/preview/`.
Checked in Chrome with the published file: the splash ends after 3.3 s, then the story plays on its own,
a click on the picture and `playStory` do theirs, and with `isActive` off a click does nothing while the
blinks and the gleam go on.

## In the app

`integration/pawn-dream.tsx` is the whole of it: `<PawnDream size={150} onScreen={visible} />`.

- It turns `isActive` on a random 0.4 to 3 s after the picture comes on screen, and off when it leaves
  or the app goes to the background. With that and the file's own random waits, two of them on the map do
  not move in step, and coming back on screen never starts a story.
- Off screen and in the background the view is `paused`: nothing is drawn.
- A tap goes to `onTap`. The view does not take touches, so the map scrolls from the picture.
- `preview/still.png` (the file's first frame, transparent) shows under the file for its first 0.6 s, and
  instead of it with Reduce Motion on or when the file fails to play.
- `onScreen` comes from the list the picture is in: the map is a `FlatList`, so its
  `onViewableItemsChanged` says which rows are on screen.

It is not on the map yet. The map's decorations come from the database as Lottie or pictures; where
this one goes, and whether it ships in the app or comes from the bucket, is still to decide.
