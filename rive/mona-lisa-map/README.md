# Mona Lisa (map figure)

Mona Lisa in her golden frame, reaching out of the painting over a small chessboard. She is the painting
most of the time: she breathes, blinks, glances at the pieces, sometimes almost smiles. Every now and then
she reads the board, picks up the white knight, sets it down one move away, looks at the player and winks,
and then quietly puts the knight back, as if nothing had happened. Touch her and she winks at once: "our
little secret". The same picture as `art/MonaLisa.svg`.

- Source: `scene.rml` in this folder (a Rive CLI project).
- Output: `assets/rive/mona-lisa-map.riv` (59 KB). Artboard `MonaLisa`, 1254x1254, transparent background.
- State machine: `MonaLisaController`, driven through the view model `MonaLisa`.
- In the app: on the journey map, a Rive figure in sections the player has reached, never in the Mona
  Lisa's own section (`src/features/map/rive-figures.ts`, played by `src/features/map/rive-figure.tsx`).
  The splash's Lisa (`assets/rive/monalisa.riv`, `rive/monalisa`) is another drawing and another file.

![The story](preview/story.png)

`FullStory`, left to right, top to bottom: the painting, she reads the board, she decides, the grip, the
carry, the knight on e6 with its rays, the look at the player, the wink, the trip back, the painting again.
`preview/story.mp4` plays the 8 s.

![The tap](preview/tap.png)

The tap reaction: she notices, the smile, the wink (the knight hops and the rays pop), "your move", at rest
again. Then the story with a tap in the middle of the carry: her eyes go to the player at once while the
hand keeps the knight, sets it down and, after the wink, takes it home. `preview/tap.mp4` plays both;
`preview/idle.mp4` is 25 s that nobody touches.

## What the app sets

The view model `MonaLisa` (instance `Default`):

| Property | Kind | Starts as | What it does |
| --- | --- | --- | --- |
| `isActive` | boolean | true | True: the ambient idle, and the story by itself every 12 to 20 s. False: the pose at rest in 300 ms (the knight on c7), then not one pixel moves and a touch does nothing. Turning it true again starts a new count of 12 to 20 s, so she never comes back with the story. |
| `onTap` | trigger | | Plays the tap reaction, `OurLittleSecret` (2.5 s). A touch on the painting, the board or the reaching hand fires it inside the file. |
| `playStory` | trigger | | Plays the 8 s story now, if the hand is at rest. The file fires it by itself too. |
| `playKnightMove` | trigger | | Only the knight move, c7 to e6 and back (6.2 s): her eyes follow the knight, her face stays calm. |
| `blink` | trigger | | One blink. |
| `wink` | trigger | | `ConfidentWink`: the left eye, with the right brow up and the smile. |
| `smile` | trigger | | `MysteriousSmile`: the smile comes and goes (3.3 s). |
| `lookAtPlayer` | trigger | | `GlancePlayer`: her eyes go to the player for a second. |
| `lookAtBoard` | trigger | | `AnalyzeBoard`: the rook, the black pawn, back to the knight, with a brow up and the head toward the board. |
| `showGround` | boolean | false | True shows the blue ground line (it fades in over 150 ms). Off by default: the map has no ground. |

And what the file tells the app, if it wants to listen:

| Property | Kind | Fired when |
| --- | --- | --- |
| `storyStarted` | trigger | The story starts, by itself or through `playStory`. |
| `tapStarted` | trigger | The tap reaction starts. |
| `moveStarted` | trigger | The hand starts to reach for the knight, in the story (1.8 s in) or through `playKnightMove`. |
| `knightPlaced` | trigger | The fingers let go of the knight on e6: the moment for a haptic or a sound. The file has neither. |

The rules:

- **A tap wins over the story, and the knight is never dropped.** Where the hand is decides what a tap
  gets:
  - at rest, and in the first 1.8 s of the story, while she only reads the board: the whole reaction. The
    story is called off; the knight hops 4 px on its square and the rays pop as she winks.
  - from the reach on (1.8 s to the end): her eyes are on the player within 100 ms and her face plays the
    reaction, while the hand keeps its grip, finishes the trip to e6 and brings the knight home. No hop.
- A tap while the reaction plays does nothing, so fast taps do not stack. The hand hops the knight only
  when her face takes the tap.
- `playStory` and `playKnightMove` are taken only while the hand is at rest. `blink`, `wink`, `smile`,
  `lookAtPlayer` and `lookAtBoard` are taken only while that part of her is between two idle moves, so
  never during a story or a tap reaction. A trigger that is not taken is lost; nothing breaks.
- After a tap reaction, and after a knight move the app asked for, the count to the next story starts
  again (12 to 20 s). A story the app starts counts as the story of that round.

## What plays

Sixty frames a second.

The performances:

| Timeline | Length | What happens |
| --- | --- | --- |
| `FullStory` | 8 s | Her face, head, hair and lean through the story, the table below. |
| `StoryLead` | 1.8 s | The hand's part of the first 1.8 s: it waits over the knight, the index taps twice. |
| `ReachKnight` | 0.6 s | The wrist draws back, thumb and index open 14° each, the hand comes down on the knight. |
| `GripKnight` | 0.25 s | The fingers close in 130 ms and hold 120 ms. |
| `LiftKnight` | 0.35 s | Straight up 46 px, slow at first. The shadow fades to 35 %. |
| `CarryKnight` | 0.7 s | 26 px higher (72 px in all) and over to e6 in one arc; the wrist turns 10°. |
| `PlaceKnight` | 0.45 s | The last 34 px down, slower and slower. It lands, gives 1.2 px, and the fingers hold it 100 ms. |
| `ReleaseKnight` | 0.27 s | The fingers open; the three rays pop 50 ms apart (0 → 115 % → 100 %). |
| `AdmireMove` | 2 s | The hand draws back and waits, open; the rays fade. |
| `ReturnKnight` | 1.6 s | The trip back, which is not the trip out in reverse: no reading, no wind-up, a lower arc (45 px) in half the time. |
| `OurLittleSecret` | 2.5 s | The tap reaction, her face: the table below. |
| `TapHand` | 2.5 s | The tap reaction, the hand at rest: on the wink the index flicks, the knight hops 4 px and the rays pop over it. |
| `FollowKnight` | 6.2 s | Her pupils through the knight move when the app asks for it alone. |
| `ResetPose` | 1 frame | The pose at rest. What `isActive` false shows. |
| `AmbientIdle` | 10 s | Empty on purpose: under it the idle moves below show. Every wait in the state machine plays it at a speed. |

The names the brief lists are all there: `AmbientIdle`, `Blink`, `MysteriousSmile`, `AnalyzeBoard`,
`ReachKnight`, `GripKnight`, `LiftKnight`, `CarryKnight`, `PlaceKnight`, `ReleaseKnight`, `AdmireMove`,
`ConfidentWink`, `ReturnKnight`, `FullStory`, `OurLittleSecret`.

The idle moves. Six parts each wait a random time, play one of their own, and wait again:

| Part | Waits | Then plays one of |
| --- | --- | --- |
| Eyes | 3 to 6 s | `GlanceRook` 1.2 s, `AnalyzeBoard` 1.8 s, `GlancePlayer` 1.8 s, `GazeDrift` 2.8 s |
| Blink | 4 to 8 s | `Blink` 0.23 s, one time in six `SlowBlink` 0.43 s |
| Brows | 8 to 14 s | `BrowLift` 1.5 s (the right brow, 6 px), `BrowBoth` 1.2 s |
| Head | 6 to 12 s | `HairSway` 2.7 s (the two locks, 2 to 3 px at their ends), `HeadTilt` 3.2 s (1.1° toward the board) |
| Smile | 14 to 24 s | `MysteriousSmile` 3.3 s |
| Fingers | 8 to 15 s | `FingerAdjust` 1.3 s, `FingerRipple` 1.7 s: the fingers over the knight, which they do not touch |

One loop never stops: `Breath` (4.5 s, she grows 0.6 % from the bottom of the frame; her shoulder, and so
the reaching arm, rides it). `GroundOn` and `GroundOff` are the two states of the ground line.

The story, beat by beat (`FullStory` on her face, the hand's clips under it, frame for frame):

| Seconds | Frames | Beat |
| --- | --- | --- |
| 0 – 0.9 | 0 – 54 | The painting: calm mouth, eyes on the knight. |
| 0.9 – 1.8 | 54 – 108 | She reads the board: the rook, the black pawn, the knight. The right brow goes up, the head turns 2.5° toward the board after the eyes, one blink. The index taps twice. |
| 1.8 – 2.4 | 108 – 144 | She decides: most of a smile, the lids come down a little, she leans 0.9°. The wrist draws back, the fingers open, the hand comes down. |
| 2.4 – 2.65 | 144 – 159 | The grip: the fingers close and hold 120 ms. Nothing else moves. |
| 2.65 – 3.7 | 159 – 222 | The lift and the carry: straight up, then one arc over to e6, 72 px above the board at its top. Her eyes follow the knight. The shadow slides to e6 on the board, wider and at about a third of its opacity. |
| 3.7 – 4.15 | 222 – 249 | The landing: slower and slower, on e6 at 3.93 s, a give of 1.2 px, the fingers hold it 100 ms. |
| 4.15 – 4.9 | 249 – 294 | The release: the fingers open, the three rays pop one after the other, the hand draws back. A glance at the rook. |
| 4.9 – 5.5 | 294 – 330 | The moment: her pupils slide to the player, her head follows by 3°, the right brow goes up, the mouth becomes the smile. |
| 5.5 – 6.1 | 330 – 366 | The wink: the left eye shuts, stays shut 250 ms, and opens slowly. |
| 6.1 – 6.4 | 366 – 384 | She looks back at the board, with a blink. |
| 6.4 – 7.4 | 384 – 444 | The hand takes the knight home: on it by 6.63 s, up at 6.8 s, down on c7 at 7.33 s. She checks the player from the side, lips pressed to half a smile. |
| 7.4 – 8 | 444 – 480 | The calm face returns, the hand lifts off the knight: the painting. |

The tap reaction (`OurLittleSecret`):

| Seconds | Beat |
| --- | --- |
| 0 – 0.35 | She notices: pupils on the player in 100 ms, the head after them, the right brow up. |
| 0.35 – 0.9 | The smile comes slowly, the head tilts 3° toward the player, the locks follow late. |
| 0.9 – 1.45 | The wink: the left eye shuts, stays shut 250 ms, opens. At rest the knight hops and the rays pop here. |
| 1.45 – 2 | "Your move": a glance at the board and back to the player, brow up again. |
| 2 – 2.5 | The brow, the mouth and the head go back to the painting. |

## The state machine

Twelve layers, applied top to bottom; where two key the same property the later one wins.

| Layer | What it does |
| --- | --- |
| `Base` | Holds the pose at rest on every property anything animates. |
| `Breath` | The loop. Its node has no other keys. |
| `Eyes`, `Blink`, `Brows`, `Head`, `Smile`, `Fingers` | The ambient idle. Each is the same loop: a state that picks one of several waits at random (`random` on the state, `randomWeight` on its transitions), the wait, a state that picks a clip at random, the clip, and around again. They do not know of each other, so their moves overlap in ever new ways. The triggers `blink`, `wink`, `smile`, `lookAtPlayer` and `lookAtBoard` are answered here, from a wait. |
| `Face` | Her face, head, hair and lean in the two performances: `FullStory` when the hand starts the story, `OurLittleSecret` on a tap, from rest or from any frame of the story. |
| `Hand` | The arm, the fingers, the knight, its shadow and the rays: `StoryLead` → the eight clips of the knight move on `playStory`, the eight clips alone on `playKnightMove`, `TapHand` when the face takes a tap while the hand is at rest or still in `StoryLead`. |
| `Scheduler` | Picks one of nine waits, 12 to 20 s, fires `playStory`, sits out the story, picks again. A tap reaction and a knight move restart the count; `isActive` false stops it. |
| `Ground` | `GroundOn` ⇄ `GroundOff` on `showGround` (150 ms). |

The eight systems of the brief, and where each lives: eye tracking in `Eyes` (and the pupil keys of `Face`),
brows and expressions in `Blink`, `Brows`, `Smile` and `Face`, head and hair in `Head` and `Face`; arm
and sleeve, wrist and fingers, the knight, its shadow and the golden rays are separate nodes with separate
keys inside the clips of `Hand` (and `Fingers` for the idle). The hand's parts share one layer because
they have to be on the same frame: a knight on one clock and fingers on another would drift apart.

Three things keep the layers from fighting:

- **`FullStory` and `OurLittleSecret` key every property of her face, head, hair and lean**, with one
  resting key where they do nothing. So a performance covers the idle layers completely, and the two
  cross-fade without leaving a part behind.
- **The idle layers rest while a performance plays.** When a performance really starts the file fires
  `storyStarted` or `tapStarted`, and each idle layer goes to a pause that ends 0.1 s before the
  performance does. The wait that follows is at least 3 s, so no idle move is half-played when the
  performance lets go. `moveStarted` stops only the fingers and gives the pupils to `FollowKnight`: in a
  knight move without the story her face goes on idling. They listen to what the file did, not to what
  the app asked for.
- **The face and the hand are two layers that start each other.** The hand fires `storyStarted` and the
  face starts `FullStory` on it; the face fires `tapStarted` and the hand plays `TapHand` on it. That is
  what lets a tap change her face in the middle of a carry while the hand goes on.

Three listeners fire `onTap`: a click on `Painting` (the frame and everything in it), on `Chess` (the board
and the pieces) and on `Reach` (the arm and the hand).

Randomness is the runtime's: the picks differ from run to run on a device. A headless `rive --commands`
run repeats the same picks every time (the first story at 12 s), which is what makes the recordings
repeatable. `example/mona-lisa.tsx` adds its own random start so two figures never count together.

## How it is rigged

```
Root
├─ Spark                   Ray_A, Ray_B, Ray_C: on the knight's square; each grows from its own middle
├─ Chess                   the board and the pieces; a click target
│  ├─ Pawn_White           no keys; drawn over the knight when it stands on e6, behind it
│  ├─ Knight               its x, y are a square; `Held` puts it on the hand's Grip point while it is 1
│  ├─ Shadow               its own node: it stays on the board
│  ├─ Pawn_Black, Rook     no keys
│  └─ Board                no keys
├─ Reach                   the arm that comes out of the painting; a click target
│  ├─ Hand                 the control: x, y are the pinch point of thumb and index
│  │  ├─ Grip              where the held knight stands; it does not turn with the wrist
│  │  └─ Hand_Rot          turns the hand around the pinch point
│  │     ├─ Wrist_Target   the wrist joint: what the forearm reaches for
│  │     ├─ Index, Thumb   drawn over the knight (draw rules)
│  │     └─ Middle_Finger, Little_Finger, Palm, Wrist    drawn under the knight and the board
│  └─ Arm                  hangs on the Shoulder point inside the painting
│     ├─ Upper → Fore      two bones, shoulder → elbow → wrist; Fore reaches Wrist_Target (IK)
│     │  └─ Cuff           rides on Fore
│     ├─ Anchor            a bone that does not turn: the end of the sleeve on her body
│     └─ Fold, Sleeve      skinned to Anchor, Upper and Fore
├─ Painting                a click target
│  ├─ Rest_Hand, Finial, Crest, Corner_BR, Corner_BL, Corner_TR, Corner_TL, Frame     no keys
│  ├─ MonaLisa             leans from the bottom of the frame (400, 915)
│  │  └─ Body              breathes from the same point
│  │     ├─ Shoulder       an empty point (490, 733): the arm hangs here
│  │     ├─ Rest_Sleeve
│  │     ├─ Head           turns around the top of the neck (402, 612)
│  │     │  ├─ Mouth → Smile          one line: the calm mouth, the smile, and everything between
│  │     │  ├─ Nose, Brow_R, Brow_L
│  │     │  ├─ EyeSolo_R, EyeSolo_L   a Solo each: Open (Lid, Pupil, Eye) or Blink
│  │     │  └─ Hair_Part, Hair_L, Face
│  │     ├─ Neckline, Dress, Neck
│  │     └─ Hair_R, Hair_Back
│  └─ River, Valley, Hills, Sky       no keys
└─ Ground
```

- The order top to bottom is the draw order, front first: the order of the designer's 53 layers, with
  the two alternates of each eye and of the mouth merged as described below.
- The pivots are the designer's (`art/Pivots.csv`) and the ones in the brief, except the lids (below).
- **The knight is never a child of the hand.** It is a child of `Chess` and stands on its own x and y,
  which are a square: c7 is 859.05, 847.5 on the artboard, e6 is 923.63, 868.5 (the bottom centre of the
  piece). A `TranslationConstraint` named `Held` pulls it onto the hand's `Grip` point. Its strength is 0
  except from the moment the fingers have closed to the moment they open, and a timeline switches it only
  on a frame where the square and the `Grip` point are the same place, so the knight cannot jump. While
  it is in the air its own x and y change to the other square, which is where it stands when `Held` lets
  go. `Grip` does not turn with the wrist, so the knight stays upright.
- **The shadow** is keyed apart from the knight: it stays on the board, slides from c7 to e6 under the
  carried knight, fades to about a third and is a little wider while the knight is up.
- **Draw order is not the hierarchy.** The thumb and the index are children of the hand but are drawn
  just above the knight (`DrawRules`); the rest of the hand is drawn under the knight and under the
  board, as the designer's note asks (parts 39 to 42 behind the knight, 49 and 50 in front).
- **The arm** is two bones with IK. Only `Hand` is keyed; the forearm reaches the wrist and takes the
  upper arm with it. The sleeve and the fold are skinned to the bones, so the drape bends at the elbow
  and its end follows the cuff. `python3 tools/arm_weights.py` prints the bones and the weights.
- **An eye is a `Solo`** with two children, so the open eye and the closed line cannot be drawn together.
  A blink squeezes the open eye onto the line and swaps. A wink is the left eye alone, with the right brow
  up.
- **The pupils stay in the whites without a clip**: every pupil key is one of nine gazes, and
  `python3 tools/gaze_check.py --scene` checks each of them against the white of its eye.
- **The lids** hang from the top of their dome (not the pivot in the CSV, which is the dome's middle), so
  a lowered lid comes down over the eye. They widen half as much as they lower: a dome that is only
  stretched down lets the white show beside it.
- **The mouth is one line.** `25-Smile` and `26-Mouth_Calm` have the same number of points, so the calm
  mouth is the smile flattened onto its chord, point for point, and the mouth can stop anywhere between
  the two ("half a smile", "most of a smile"). Nothing is swapped, so nothing pops.
- The frame, the landscape, the resting hand, the rook, the pawns and the board have no keys in any
  timeline.

What the file adds to the drawing: the groups, the two bones with their IK and the skin weights, the two
`Solo`s, the draw rules, the two constraints and four empty points (`Shoulder`, `Grip`, `Wrist_Target`,
`Anchor`). No shape was added, redrawn or recoloured; the long curves of the sleeve are cut into shorter
ones that draw the same shape, so it has enough points to bend. No clip, no blur, no image: it is all
vector.

## Change it

| To change | Where |
| --- | --- |
| How often the story plays | The nine `Wait … s` states of the `Scheduler` layer: `speed` is 10 / seconds. |
| How busy the idle is | The `Wait … s` states of `Eyes`, `Blink`, `Brows`, `Head`, `Smile`, `Fingers` (same rule), and `randomWeight` on the transitions out of each picking state. |
| Where the eyes look | The `x` and `y` keys of `Pupil_L` (`0:23`) and `Pupil_R` (`0:28`). The table of gazes is in the comment above the timelines in `scene.rml`; `tools/gaze_check.py` prints it and checks a new one. |
| Where the knight goes | The two squares are in the comment above the timelines. The knight's `x`, `y` (`0:71`), the shadow's (`0:74`), the `Hand` keys that hold it on e6 (`0:50`) and `Spark` (`0:80`) all carry them: `CarryKnight`, `PlaceKnight`, `ReleaseKnight`, `AdmireMove`, `ReturnKnight`. Then `python3 tools/knight_check.py` with the new square in `E6`. |
| How high the knight is carried | The `y` keys of `Hand` in `LiftKnight`, `CarryKnight` and `ReturnKnight`. |
| The smile | The `x`, `scaleX`, `scaleY` keys of `Smile` (`0:33`) and the thickness of its stroke (`0:34`): the four mouths are in the same comment. |
| The length of a performance | Its timeline, and then the places that sit it out: the `Pause …` states of the six idle layers and the `During …` / `After a tap` states of the `Scheduler` (as `speed` = 10 / seconds). The hand's clips and `FullStory` share their frames: move a beat in one and move it in the other. |
| How long a blend takes | `duration` on the `StateTransition` (milliseconds). |
| Show the ground line | Set `showGround` true in the app; it is off by default (the `Default` instance at the end of `scene.rml`). To take the line out of the file: delete the `Ground` node, the `Ground` layer, the two `Ground…` timelines and `showGround`. |

`scene.rml` is edited by hand and is the source. `tools/rig_svg.py` built `art/MonaLisa-Rig.svg` (the 53
parts nested as above, each on its pivot), which `rive svg` converted once; do not convert again over
`scene.rml`.

## Preview

```bash
rive rive/mona-lisa-map                  # live window; click her, the board or the hand
rive/mona-lisa-map/preview/record.sh     # rewrites the three mp4 and the two png in preview/ (needs ffmpeg)
```

The window is the real file with the real state machine: the random idle, the story by itself after 12
to 20 s, the tap. The mp4 files open in a browser or in QuickTime; they are cropped to the part of the
artboard she draws in. There is no HTML page: this project's rule (`AGENTS.md`) is to preview with the
CLI.

## In React Native

`example/mona-lisa.tsx` plays the file with `@rive-app/react-native`, the way the map plays its other
figures (`src/features/map/rive-figure.tsx`):

```tsx
const lisa = useRef<MonaLisaHandle>(null);

<MonaLisa ref={lisa} width={132} visible={isOnScreen} onKnightPlaced={() => {}} />

lisa.current?.wink();
```

- `visible` true: the view draws, and after this figure's own random 0.35 to 2.35 s `isActive` turns
  true. The idle starts and the file counts 12 to 20 s to its first story, so she never opens with it.
- `visible` false, the app in the background, or Reduce Motion: `isActive` turns false (the pose at
  rest, the knight on c7, the file's count stops), and 350 ms later the view is `paused` and draws
  nothing more. There is no JavaScript timer for the story to cancel: the count lives in the file and
  stops with `isActive`.
- A touch on her, the board or the hand is the file's own listener. The handle's `tap()` plays the same
  reaction from the app, and its other seven functions fire the other triggers.
- `onKnightPlaced` fires when the fingers let go of the knight on e6. The file has no sound.
- The box is the part of the artboard she draws in (x 141, y 270, 975 x 729 on the artboard: she draws in x 145 to 1111, y 273 to 995, whatever she does), so `width` is the width of the figure
  itself.

On the map she is one of the Rive figures (`rive-figures.ts`: the same crop, and the silhouette of every
frame of the three recordings in `preview/`), 132 pt wide and 99 pt tall, in a bend's hollow:

![On the map](preview/map.png)

It has run in the app on the iOS simulator (a Release build, 2026-12-27), not on a phone.

## Change and publish

```bash
rive rive/mona-lisa-map --verify           # after every edit to scene.rml
python3 rive/mona-lisa-map/tools/knight_check.py          # and --move, --taps, --off: the knight, frame by frame
python3 rive/mona-lisa-map/tools/gaze_check.py --scene    # the pupils stay in the whites
rive rive/mona-lisa-map --publish          # writes assets/rive/mona-lisa-map.riv
rive/mona-lisa-map/tools/package.sh        # packs the source, the previews and the .riv into build/mona-lisa-map.zip
```

Publishing needs `rive login` (a sign-in in the browser). On the Free plan each publish counts against
50 a month and the file is published with the Rive watermark. The published file keeps the names an app
uses (the artboard, `MonaLisaController`, the view model and its fourteen properties); the names of the
timelines and states are dropped at publish and live in `scene.rml`, as in the app's other Rive files.

## Where it differs from the brief

- The file is `mona-lisa-map.riv`: `monalisa.riv` is the splash's Lisa.
- **The mouth** is one path that morphs between `Mouth_Calm` and `Smile` (the brief: two parts, one shown
  at a time). The two end poses are the designer's, point for point.
- **The lids** hinge at the top of the dome, not on the CSV's pivot.
- **No clip on the pupils.** The brief asks to avoid clips where they are not needed; the pupils are kept
  inside the whites by their keys, and a script checks every key.
- **The layers.** The brief lists eight systems to keep apart. Eyes, lids, brows, head and hair, smile and
  fingers each have an idle layer; the two performances are two layers, `Face` and `Hand`, not eight (see
  "The state machine").
- **Tapped while she carries the knight**, she does not put it back first: she looks at the player, plays
  the reaction with her face, and the hand finishes the move it started (e6, then home). The knight does
  not hop in that case.
- `isActive` false is complete stillness, the breath too, so a paused view and a still file look alike.
  If it turns false in the middle of a carry, the knight is blended home to c7 in the same 300 ms as
  everything else. The app turns it false only when she cannot be seen.
- The river and the landscape do not move.
- Added: `showGround`, the four triggers the file fires, the hand clips `StoryLead` and `TapHand`, the
  eye clip `FollowKnight`, and the idle clips `GlanceRook`, `GlancePlayer`, `GazeDrift`, `SlowBlink`,
  `BrowLift`, `BrowBoth`, `HairSway`, `HeadTilt`, `FingerAdjust` and `FingerRipple`.

## Checks

Made on rendered frames (`rive --commands`), at the artboard's own 1254 px unless said.

By script, on every frame:

- `rive --verify`: 0 errors, 0 warnings. `rive inspect --summary`: no problems; 32 timelines, 12 layers,
  3 listeners.
- `tools/knight_check.py`, the story. It finds the knight on every frame by its eye, to about 0.05 px:
  on c7 at 859.03, 847.47 (c7 is 859.05, 847.5) and still until frame 160, after the fingers have
  closed; on e6 from frame 236 to 408 at 923.65, 868.48 (e6 is 923.63, 868.5); back on c7 on frame 440,
  where it stays. Lifted 72.0 px. The biggest move in one frame is 6.03 px, so it never jumps, and
  nothing ever covers its eye. The bars of the frame, the rook, the two pawns and the far end of the
  board are the same on every frame, bit for bit.
- `--move`: the same trip from `playKnightMove`, the same numbers.
- `--taps`: a tap on frames 40, 100, 120, 150, 170, 200, 230, 255, 300, 395, 420 and 450 of the story.
  On 40 and 100 the story is called off and the knight hops 4.03 px on c7. From 120 on the trip is the
  untouched one: e6 and c7 to the same 0.1 px, no jump. Three taps 20 frames apart: one reaction. A tap
  on the trip home and another when the hand is back: no hop.
- `--off`: `isActive` false in the middle of the carry. The knight is on c7 0.4 s later and stays there,
  also after `isActive` is true again; its biggest step on the way home is 8.42 px.
- `isActive` false, 4 s of frames with a tap, a `playStory` and a `wink` in them: every frame is the same
  file, bit for bit.
- `tools/gaze_check.py --scene`: 128 pupil keys, none outside the white of its eye.
- 90 s untouched: the story started by itself at 12.0 s, 40.2 s and 62.3 s (20 s and 14 s after the one
  before ended), each back at rest; a blink every 4 to 8 s. That run was made before the last two fixes
  (the lids, the hand's tap), which do not touch the scheduler; in the final file's 25 s recording
  (`preview/idle.mp4`) the story again starts at 12.0 s, the knight is on e6 from 15.9 s to 18.8 s and
  home at 19.4 s.
- What she ever draws in, over the story, the tap and 25 s of idle: x 145 to 1111, y 273 to 995, the
  frame and the board themselves. Nothing she does reaches past them.

A headless run steps a frame for every `data` line and three for a `pointer click`, which a device does
not; `knight_check.py` allows for it and says so in its report.

By eye, on contact sheets and close-ups:

- The pose at rest beside `art/MonaLisa.svg`: the same picture, apart from what the story needs: the
  calm mouth (the designer's alternate; its middle measured at 447.65, 583.63 against the drawing's
  447.5, 584, the difference is her breath), the rays hidden, and the hand lifted off the knight (6 px
  left of and 12 px above its grip, thumb and index 6 to 7° open), so that the grip can be seen.
- The story frame by frame through the reach, the grip, the lift, the carry, the landing, the release
  and the trip back: the fingers close before the knight moves, the knight stays upright and whole,
  thumb and index stay in front of it and the rest of the hand behind, no finger passes through it, the
  sleeve stays joined to the cuff and to her shoulder, the shadow stays on the board, the rays pop one
  after the other over the knight on e6 and clear the rook.
- A blink shows the closed line in both eyes, the wink in the left one only. With the lids lowered a
  sliver of white showed beside the dome: fixed (the lids now widen as they lower) and looked at again.
- A tap at rest (the listener fires from a click on her face; the wink, the hop and the rays fall on the
  same frames), a tap in the middle of the carry (`preview/tap.png`), and `blink`, `wink`, `smile`,
  `lookAtPlayer`, `lookAtBoard` each from rest.
- 90 s of idle on contact sheets: glances, blinks, a brow, the locks, the fingers, a smile now and then;
  no pop.
- The story at 130 px: see "Open".
- The published `.riv` in the app, on the iOS simulator (a Release build, the real map, a minute
  recorded and looked at frame by frame): she stands in the hollow of a bend at 132 x 99 pt, clear of
  the steps and the screen's edge; she idles (glances, blinks, a smile), and the story played by itself
  twice, about 22 s apart: the grip, the carry to e6, the rays, the wink, the trip back to c7.

Not checked: a phone; whether the runtime's random picks differ from launch to launch there.

## Open

- **On e6 the knight stands right behind the white pawn**, cream on cream: the pawn's head covers the
  knight's base. The square and the pieces are the designer's ("the layout of the pieces is decorative"),
  so nothing was moved. If it reads as one tall piece on the map, the fix is the designer's: another
  square for the pawn.
- **On the map nobody can tap her.** The map lets touches through its figures, so a touch meant for a
  step or for scrolling is never taken: `onTap` and "our little secret" play only where a screen gives
  her the touch (`example/mona-lisa.tsx`). The same holds for the map's other figures.
- **At 100 to 150 px** the figure, the reach, the knight's trip and the rays read; the wink is a few
  pixels. The drawing is wider than tall (4 : 3), so at 132 pt wide she is 99 pt tall.

## Source art

`art/MonaLisa.svg` (the whole picture), `art/MonaLisa-Parts.svg` and `art/Parts/` (one SVG a layer, 53).
`art/MonaLisa-Motion.svg`, `art/Kilavuz.txt`, `art/Pivots.csv` and `art/Squares.csv` are the designer's
motion sketch, note, pivots and the centre of each square of the board. `art/MonaLisa-Rig.svg` is what
`tools/rig_svg.py` made of them. Nothing was redrawn or recoloured.
