# Elephant

A baby elephant that holds a white bishop on the tip of its trunk ("fil" is both the elephant and the
bishop in Turkish). It rests, notices the bishop, brings it close, is puzzled, gets the idea, smiles and
settles. The same picture as `art/Fil.svg`.

- Source: `scene.rml` in this folder (a Rive CLI project).
- Output: `assets/rive/elephant.riv`. Artboard `Elephant`, 1254x1254, transparent background.
- State machine: `ElephantController`, driven through the view model `Elephant`.
- In the app: on the journey map, a Rive figure in sections the player has reached (`src/features/map/rive-figures.ts`, played by `src/features/map/rive-figure.tsx`).

![The story](preview/story.png)

`FullLoop`, left to right, top to bottom: rest, the eyes find the bishop, the dip, the bishop up close,
puzzled, the look at us, the idea, the smile with eyes shut, the sparkles fading, the last blink.
`preview/story.mp4` plays the 6 s.

![The reactions](preview/reactions.png)

The tap (eyes to us, the smile), `curious` (the dip, the lift, the look), `surprise` (the gasp, the
sparkles, the way down), `happy` (eyes shut, the sparkles). `preview/reactions.mp4` plays them in that order.

## What the app sets

The view model `Elephant` (instance `Default`):

| Property | Kind | Starts as | What it does |
| --- | --- | --- | --- |
| `isActive` | boolean | true | True plays `FullLoop` over and over. False rests in `Idle`. |
| `onTap` | trigger | | Plays `TapReaction`. A touch on the elephant or the bishop fires it inside the file. |
| `curious` | trigger | | Plays `Curious`. |
| `surprise` | trigger | | Plays `Surprise`. |
| `happy` | trigger | | Plays `Happy`. |
| `showGround` | boolean | false | True shows the blue ground line (it fades in over 150 ms). Off by default: the map has no ground. |

The React Native runtime cannot play a timeline by its name, so the three reactions have a trigger each.

A trigger is lost when it arrives while the elephant is in a reaction, or while two states are still
blending (150 to 400 ms, see below). Nothing breaks: that tap does nothing.

## What plays

Sixty frames a second.

| Timeline | Length | What happens |
| --- | --- | --- |
| `Idle` | 6 s loop | Two breaths, a blink and a double blink, a flick of each ear, a slow tail, a short look aside, the bishop bobbing under 1 degree. |
| `FullLoop` | 6 s loop | The whole story, the table below. |
| `TapReaction` | 1.2 s | The eyes come to us, the brows go up, a small hop, the bishop is held up a little, a smile, back to rest. |
| `Curious` | 2.5 s | The eyes find the bishop, the head follows, the trunk dips and brings it close, back to rest behind a blink. |
| `Surprise` | 1.6 s | A gasp and a hop, wide eyes, both brows up, the ears out, the bishop high with its sparkles, down again behind a blink. |
| `Happy` | 1.5 s | The smile pops in, the eyes shut for 0.2 s, a small hop, the ears bounce once, the tail wags, the bishop rocks under two small sparkles. |
| `GroundOn`, `GroundOff` | 1 frame | The ground line shown and hidden, for `showGround`. |

`FullLoop`, beat by beat:

| Seconds | Frames | Beat |
| --- | --- | --- |
| 0 – 0.8 | 0 – 48 | Rest: breath, a blink, a flick of the ears. |
| 0.8 – 1.3 | 48 – 78 | The pupils jump to the bishop (5 frames), then the far brow, the head (4°) and the near brow. The ears and the tuft trail the head. |
| 1.3 – 2.3 | 78 – 138 | The trunk dips, then lifts the bishop 37 px left and 72 px up. The head leans in, the pupils follow, the bishop rocks and comes to rest. |
| 2.3 – 3.1 | 140 – 186 | The head tips the other way, the near brow goes up and the far one down, the eyes grow 5 %, the mouth opens, a glance at us and back, the trunk shifts. |
| 3.1 – 3.8 | 186 – 228 | A squash, then the hop: the eyes at 113 %, both brows up, the ears out one after the other, the bishop at its highest, the two sparkles pop to 120 % and settle, 4 frames apart. |
| 3.8 – 4.7 | 228 – 282 | The mouth squashes shut and the smile pops in, the eyes shut for 0.2 s, a small hop, the ears bounce once, the tail wags, the sparkles fade. |
| 4.7 – 5.5 | 282 – 330 | The trunk, the head and the brows come down, the smile gives way to the small mouth, the tail settles. |
| 5.5 – 6.0 | 330 – 360 | A blink, the pupils are home behind it, the bishop stops rocking. Frame 360 is frame 0. |

## The state machine

Two layers.

`Main`:

- It starts in `FullLoop` when `isActive` is true and in `Idle` when it is false.
- `Idle` → `FullLoop` when `isActive` turns true (300 ms), `FullLoop` → `Idle` when it turns false (400 ms).
- From `Idle` or `FullLoop`, each trigger goes to its reaction (100 to 180 ms).
- A reaction plays to its end, then goes to `FullLoop` if `isActive` is true and to `Idle` if not (200 ms).
  `FullLoop` starts from its beginning.
- The listener `Tap` fires `onTap` on a click anywhere on the `Body` group: the elephant and the bishop.

`Ground`: `GroundOn` ⇄ `GroundOff` on `showGround` (150 ms). It moves nothing but the ground line.

## How it is rigged

```
Root
├─ Body                    squashes and stretches from the ground (540, 981)
│  ├─ Neck                 lifts the head 2 px with each breath
│  │  └─ Head              turns around 513, 731 and slides
│  │     ├─ Trunk_root → Trunk_mid → Trunk_tip     three bones
│  │     │  └─ Bishop      stands on the tip bone at 880, 618
│  │     │     └─ Flash_A, Flash_B
│  │     ├─ Trunk, Trunk_creases                   skinned to the three bones
│  │     ├─ Mouth_rig      a Solo: Mouth (the O) or Smile
│  │     ├─ Eye_Far, Eye_Near    a Solo each: the open eye with its pupil, or the closed eye
│  │     ├─ Brow_Far, Brow_Near, Ear_Near, Head_shape, Tuft, Ear_Far
│  ├─ Arm_Near, Foot_Near, Arm_Far
│  ├─ Torso                grows 1 to 1.4 % with each breath
│  ├─ Foot_Far, Tail
└─ Ground
```

- The order top to bottom is the draw order, front first: it is the order of the designer's layers.
- The pivots are the designer's (`art/Pivots.csv`).
- The trunk's outline and its three creases are skinned to the three bones. `tools/trunk.py` cut the long
  curves into shorter ones that draw the same shape and gave every point its share of each bone, so the
  trunk bends along its length and not at two hinges. Keep the bones within about −15° and +8° each: past
  that the inside of the bend pinches.
- The bishop is a node on the tip bone, placed at the point where it touches the trunk, so it cannot slide
  or float. Its own `rotation` turns it back against the head and the trunk, a little late, which is the
  rocking. The sparkles are its children and follow it.
- The feet and the arms have no keys. The body's squash moves them under 2 px.
- Every bone and every moving part rests at rotation 0, so the keys are plain angles around 0 (radians).
- The resting pose is not the drawn pose: the mouth is at 60 %, the pupils look ahead (in the drawing they
  look at the bishop) and the sparkles are hidden. With the drawn values the file matches `art/Fil.svg`
  to the pixel but for the anti-aliasing along the trunk.

One rule holds the state machine together: **every timeline of `Main` keys every property that any of
them moves** (41 of them), with one resting key where it does nothing. A property that one timeline keys
and the next does not would stay where the first left it. A new moving part needs a key in all six.

## Change it

| To change | Where |
| --- | --- |
| How high the bishop goes | The `rotation` keys of `Trunk_root`, `Trunk_mid`, `Trunk_tip` (`0:50`, `0:51`, `0:52`) and of `Bishop` (`0:53`). Plan the pose first: `python3 tools/pose.py head=-5.5 x=8 root=-10.5 mid=-9.5 tip=7 bishop=13.5`. |
| Whether the bishop stays upright | After changing those keys: `python3 tools/lean.py FullLoop`. The lean should stay within about 6° and change gently. |
| Where the eyes look | The `x` and `y` keys of `Pupil_Near` (`0:33`) and `Pupil_Far` (`0:38`), from the middle of each eye. At rest 15, 3 and 11, 9. |
| A blink | The open eye's `scaleY` goes to 0.35 in 2 frames, the `Solo` shows the closed eye for 5 frames, the open eye comes back at 0.35 and opens in 3. The closed eye is shown at scale 1. |
| How long a blend takes | `duration` on the `StateTransition` (milliseconds). |
| Which part of the trunk follows which bone | `tools/trunk.py` (the rule is at its top), then paste what it prints into the `Trunk` and `Trunk_creases` shapes. |
| Show the ground line | Set `showGround` true in the app; it is off by default (the `Default` instance at the end of `scene.rml`). To take the line out of the file: delete the `Ground` node, the `Ground` layer of the state machine, the two `Ground…` timelines and `showGround`. |

The three tools only print: `scene.rml` is edited by hand and is the source.

## Preview

```bash
rive rive/elephant                  # live window; a click on the elephant plays the tap
rive/elephant/preview/record.sh     # rewrites the two mp4 and the two png in preview/ (needs ffmpeg)
```

The mp4 files open in a browser. The free plan's file carries Rive's own splash screen (extra artboards
in the `.riv`).

## In React Native

`example/elephant.tsx` is a component that plays the file with `@rive-app/react-native`, the way
`src/features/splash/lisa.tsx` plays Lisa:

```tsx
const { riveFile } = useRiveFile(require("assets/rive/elephant.riv"));
const { instance } = useViewModelInstance(riveFile, { async: true });
const { setValue: setActive } = useRiveBoolean("isActive", instance);
const tap = useRiveTrigger("onTap", instance).trigger;

<RiveView file={riveFile} dataBind={instance} autoPlay fit={Fit.Contain} style={{ width: 150, height: 150 }} />
```

`<Elephant size={150} active />` plays the story; `ground` adds the blue ground line. The state machine
is the artboard's default, so the view needs no name for it. The artboard is square and the elephant fills
about two thirds of it: at 150 pt it is about 100 pt wide.

It has played in the iOS simulator (2026-12-27, a Release build, `example/elephant.tsx` on a temporary
screen at 300, 220 and 132 pt): the story loops as in `preview/story.mp4`, and no watermark shows. Not
tried there: a touch on the elephant, the triggers, `isActive` and `showGround` changed while it plays.
It has not run on a phone. For Reduce Motion the app needs a still picture of the resting pose.
`rive rive/elephant --screenshot=elephant.png --advance=0` draws that pose, but on the previewer's dark
background (#1D1D1D), not on a transparent one: the still for the app has to be cut out of it or exported
from the Rive editor.

## Change and publish

```bash
rive rive/elephant --verify     # after every edit to scene.rml
rive rive/elephant --publish    # writes assets/rive/elephant.riv
rive/elephant/tools/package.sh  # packs the source, the previews and the .riv into build/elephant.zip
```

Publishing needs `rive login`. On the Free plan each publish counts against 50 a month and the file is
published with the Rive watermark.

## Checks

Made on the frames that `preview/record.sh` renders:

- The resting pose with the drawn values against `art/Fil.svg`: 0.06 % of the pixels differ, all along the
  trunk's edge.
- The bishop's lean stays between −5.7° and +4° in every timeline and its foot is always on the trunk tip
  (`tools/lean.py`). The fastest it moves is 19 px a frame of 1254, in the hop of `Surprise`.
- The loop: the last frame of `FullLoop` and its first are as alike as two frames of a still picture
  (PSNR 67 dB; two neighbouring frames while it moves are at 21 to 28 dB).
- The pupils stay inside the whites in every pose. The story reads at 125 px.
- A tap on the body, each trigger, a tap in the middle of the story and `isActive` turned off in the
  middle of the story all blend without a jump.

## Source art

`art/Fil.svg` (the whole picture), `art/Fil-Parts.svg` and `art/Parts/` (one SVG a layer), converted once
with `rive svg`. `art/Fil-Motion.svg`, `art/Kilavuz.txt` and `art/Pivots.csv` are the designer's motion
sketch, note and pivots. Nothing was redrawn. What the file adds to the drawing: the three bones and the
skin weights of the trunk, the extra points along the trunk, the `Solo` around each eye and the mouth, and
the empty groups `Body`, `Neck` and `Head` that carry the motion.
