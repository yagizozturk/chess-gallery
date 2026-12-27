# Starry Kitten (map figure)

Van Gogh stands back from his Starry Night, brush in hand, lost in thought. Beside the easel a ginger
and cream kitten looks the painting over. Most of the time it only looks: it breathes, blinks, flicks an
ear, sways its tail, and the painting twinkles. Every now and then it finds the pot of yellow paint, dips
a paw, looks at the paw, has an idea, and stamps a golden paw print on the night sky. It is very proud of
it. Then the print turns into one more star and the canvas is clean, as if nothing had happened. Touch
it and it shows its paw and jumps: "I am the artist!". The painter never moves. The same picture as
`art/StarryKitten.svg`.

- Source: `scene.rml` in this folder (a Rive CLI project).
- Output: `assets/rive/starry-kitten.riv` (59 KB). Artboard `StarryKitten`, 1254x1254, transparent
  background.
- State machine: `StarryKittenController`, driven through the view model `StarryKitten`.
- In the app: on the journey map, a Rive figure in sections the player has reached, never in the
  Starry Night's own section (`src/features/map/rive-figures.ts`, played by
  `src/features/map/rive-figure.tsx`).

![The story](preview/story.png)

`FullStory`, left to right, top to bottom: the painting, the pot, the paw in the paint, the yellow paw, the
idea, the stamp, the print, the proud artist, the secret, the print turns into a star. `preview/story.mp4`
plays the 8 s; `preview/small.png` is the same ten moments at the size of the map.

![The tap](preview/tap.png)

The tap reaction: the paw shown, the jump. Then a tap while the paw is in the paint: the dip is finished
first, the kitten shows a yellow paw, jumps, and the paw is clean again. Then a tap while the paw is on
the canvas: the stamp is finished first, the print stays through the jump, and the shimmer turns it into
a star. `preview/tap.mp4` plays all three; `preview/idle.mp4` is 25 s that nobody touches.

## What the app sets

The view model `StarryKitten` (instance `Default`):

| Property | Kind | Starts as | What it does |
| --- | --- | --- | --- |
| `isActive` | boolean | true | True: the living painting, the ambient idle, and the story by itself every 12 to 20 s. False: the pose at rest in 300 ms (a clean paw, a clean canvas), then not one pixel moves and a touch does nothing. Turning it true again starts a new count of 12 to 20 s, so the kitten never comes back with the story. |
| `onTap` | trigger | | Plays the tap reaction, `TapReaction` (2.5 s). A touch on the kitten, the canvas or the paint pot fires it inside the file. |
| `playStory` | trigger | | Plays the 8 s story now, if the kitten is idle. The file fires it by itself too. |
| `blink` | trigger | | One blink. |
| `earTwitch` | trigger | | `EarTwitch`: the right ear flicks out and settles. |
| `tailWag` | trigger | | `TailWag`: one wave from the base of the tail to its tip. |
| `lookAtPainting` | trigger | | `InspectPainting` with `CuriousLook`: the pupils go up to the stars and down to the village, the head leans toward the canvas. |
| `lookAtPaintPot` | trigger | | `DiscoverPaint` with `CuriousLook`: a look down at the pot and back. |
| `sparkle` | trigger | | `StarrySparkle`: the five stars flare one after the other (1.2 s). |
| `showGround` | boolean | false | True shows the blue ground line. Off by default: the map has no ground. |

And what the file tells the app, if it wants to listen:

| Property | Kind | Fired when |
| --- | --- | --- |
| `storyStarted` | trigger | The story starts, by itself or through `playStory`. |
| `tapStarted` | trigger | The tap reaction starts (which can be a moment after the tap, see the rules). |
| `pawDipped` | trigger | The paw goes into the paint, 2.2 s into the story. |
| `pawStamped` | trigger | The paw meets the canvas and the print appears, 4.7 s into the story: the moment for a haptic or a sound. The file has neither. |

`tapQueued` is the file's own: it carries a tap from the moment it arrives to the moment the kitten can
take it. The app leaves it alone.

The rules:

- **A tap wins over the story, but never in the middle of a contact.** What the paw is doing decides
  what a tap gets:

  | The tap arrives | What happens |
  | --- | --- |
  | at rest, or in the first 2.2 s of the story (the kitten has only looked) | The reaction at once, with a clean paw. The story is called off. |
  | while the paw is in the paint (2.2 to 2.7 s) | The dip is finished first: the paw comes out yellow, then the reaction. |
  | while the paw is yellow and on its way (2.7 to 4.7 s) | The reaction at once, with a yellow paw. No print. The paint fades from the paw in the half second after the reaction. |
  | while the paw is on the canvas (4.7 to 5.1 s) | The stamp is finished first: the print is there, then the reaction. |
  | while the print is on the canvas (5.1 to 7.4 s) | The reaction at once; the print and the yellow paw stay through it, and then the magical reset plays. |
  | during the magical reset (7.4 to 8 s) | The reset is finished first, then the reaction. |

- A tap while the reaction plays does nothing, so fast taps do not stack: one reaction, however many taps.
- `playStory` is taken only while the kitten is idle. `blink`, `earTwitch`, `tailWag`, `lookAtPainting`,
  `lookAtPaintPot` are taken only while that part of the kitten is between two idle moves, so never during
  a story or a tap reaction; `sparkle` only while the stars are not already flaring. A trigger that is
  not taken is lost; nothing breaks.
- After a tap reaction the count to the next story starts again (12 to 20 s). A story the app starts
  counts as the story of that round.

## What plays

Sixty frames a second.

The performances:

| Timeline | Length | What happens |
| --- | --- | --- |
| `FullStory` | 8 s | The kitten through the story: the table below. |
| `TapReaction` | 2.5 s | "I am the artist!": the table below. |
| `StoryLead` | 2.2 s | The paint's part of the first 2.2 s of the story: nothing yet. |
| `DipPaw` | 0.5 s | The paw is in the paint: the surface ripples, the drip on the rim stretches, the yellow coat fades in while the paw is behind the front wall of the pot. |
| `ExaminePaw` | 0.7 s | The paw is yellow. |
| `ReachCanvas` | 1.3 s | The paw is yellow. Ends on the frame the paw meets the canvas. |
| `StampPawPrint` | 0.4 s | The print is there from the first frame of contact, at 85 % of its size, swells to 105 % and settles. The canvas gives way by 1.6 px and a quarter of a degree and comes back. |
| `AdmirePrint` | 0.7 s | The paw is yellow, the print is on the canvas. |
| `ProudArtist` | 1.6 s | The same. Its state fires `sparkle`. |
| `MagicalReset` | 0.6 s | A band of golden light crosses the canvas; under it the print shrinks into a small golden star that turns, drifts up into the sky and goes out. The paint fades from the paw. |
| `CoatHold`, `PrintHold` | 2.5 s | What the paw and the canvas keep during a tap reaction that came in the middle of the story. |
| `CleanPaw` | 0.5 s | The paint fades from the paw after such a reaction, if there is no print to reset. |
| `StarrySparkle` | 1.2 s | The five stars flare one after the other: the core to 140 %, the halo to 135 %. |
| `ResetPose` | 1 frame | The pose at rest. What `isActive` false shows. |
| `AmbientIdle` | 10 s | Empty on purpose: under it the idle moves below show. Every wait in the state machine plays it at a speed. |

The clips from `StoryLead` to `MagicalReset` are 480 frames together, the length of `FullStory`, and run
beside it frame for frame: `FullStory` moves the kitten, they change the paw's colour, the pot, the
print and the canvas.

The names the brief lists are all there: `AmbientIdle`, `Blink`, `EarTwitch`, `TailWag`, `CuriousLook`,
`InspectPainting`, `DiscoverPaint`, `DipPaw`, `ExaminePaw`, `ReachCanvas`, `StampPawPrint`, `ProudArtist`,
`StarrySparkle`, `MagicalReset`, `FullStory`, `TapReaction`.

The idle moves. Six parts each wait a random time, play one of their own, and wait again:

| Part | Waits | Then plays one of |
| --- | --- | --- |
| Eyes | 2 to 5 s | `InspectPainting` 2.2 s (the stars, then the village), `DiscoverPaint` 1.8 s (a look down at the pot), `GazeDrift` 2.5 s |
| Blink | 3 to 7 s | `Blink` 0.23 s, one time in six `SlowBlink` 0.43 s |
| Ears | 4 to 9 s | `EarTwitch` 0.37 s (the right ear), `EarTwitchLeft` 0.37 s, `EarFlick` 0.5 s (both, one after the other) |
| Tail | 3 to 6 s | `TailWag` 1.6 s, `TailCurl` 2.2 s (the tip curls in, stays, lets go) |
| Head | 8 to 14 s | `CuriousLook` 2.5 s (6° toward the canvas), `HeadTilt` 2.8 s (7° the other way) |
| Resting paw | 10 to 16 s | `RestPawAdjust` 1.2 s: the arm on the chest sinks a little and the paw rocks twice |

The loops, which never stop while `isActive` is true:

| Loop | Length | What it does |
| --- | --- | --- |
| `Breath` | 4 s | The chest and the head grow 1.2 % from the hips and sink back. |
| `Twinkle` | 11 s | Each of the five stars breathes between 94 % and 106 % on keys of its own, so no two swell together; two of them flare once to 113 to 114 %. |
| `MoonGlow` | 6.5 s | The blue halo behind the moon swells 4.5 % and sinks back. |
| `SkyDrift` | 9 s | The swirl and the wave under it move by 2 to 3 px, as points of their paths. The points on the edge of the canvas are not moved. |
| `WindowGlow` | 13 s | Three of the six windows of the village brighten for about a second, one at a time. |

The cypress, the hills and the village do not move. `GroundOn` and `GroundOff` are the two states of the
ground line.

The story, beat by beat:

| Seconds | Frames | Beat |
| --- | --- | --- |
| 0 – 0.9 | 0 – 54 | The kitten looks over the painting: the stars, then the village. An ear flicks, one blink. The canvas is clean, the paw is clean. |
| 0.9 – 1.7 | 54 – 102 | The pupils drop to the paint pot, the head follows by 8°, a blink. |
| 1.7 – 2.2 | 102 – 132 | The body bends 24° over the pot from the hips and the paw comes down over it. |
| 2.2 – 2.7 | 132 – 162 | The dip: the paw goes straight down inside the rim, behind the front wall of the pot, stays 0.2 s while the surface ripples, and comes out the same way, yellow. |
| 2.7 – 3.4 | 162 – 204 | It holds the paw up and looks at it: head tilted the other way, eyes wide, two sniffs. The tail is still. |
| 3.4 – 4.3 | 204 – 258 | The idea: from the paw to the canvas and back, ears up, the tail curls. It crouches (5 %). |
| 4.3 – 4.7 | 258 – 282 | It rises on its hind paws (4 % taller, the legs 10 % longer) and swings the paw to the canvas in a scoop from under its chin. |
| 4.7 – 5.1 | 282 – 306 | The stamp: the paw meets the canvas at 783, 679, flattens against it for 0.15 s and lets go. The print appears on the frame of contact, under the paw. |
| 5.1 – 5.8 | 306 – 348 | It draws the paw back and looks at the print, head to one side, then the other. |
| 5.8 – 6.8 | 348 – 408 | The proud artist: it turns to the viewer, closes its eyes, smiles, bounces twice with both paws on the ground. The stars flare. |
| 6.8 – 7.4 | 408 – 444 | The secret: it opens its eyes, glances at the print and back, and blinks slowly, the paw still up. |
| 7.4 – 8 | 444 – 480 | The magical reset: the paw comes down as the print turns into a star. The last frame is the first. |

The tap reaction (`TapReaction`):

| Seconds | Beat |
| --- | --- |
| 0 – 0.37 | It notices: pupils on the viewer in 130 ms, ears up, eyes a little wider, the head turns. |
| 0.37 – 0.9 | It shows its painting paw: lifts it, waves it once. The smile. |
| 0.9 – 1.1 | It crouches (8 %). |
| 1.1 – 1.63 | It jumps 42 px with its eyes closed, ears back, legs hanging, tail up. The stars flare at the top. |
| 1.63 – 1.93 | It lands, sinks 7 % and recovers; the tail whips down. |
| 1.8 – 2.23 | It opens its eyes, head to one side (8°), still smiling. |
| 2.23 – 2.5 | Back to the pose at rest. |

## The state machine

Eighteen layers, applied top to bottom; where two key the same property the later one wins.

| Layer | What it does |
| --- | --- |
| `Base` | Holds the pose at rest on every property anything animates. |
| `Breath` | The breathing loop. Its node has no other keys. |
| `Stars`, `Moon`, `Sky`, `Windows` | The living painting: one loop each, on nodes nothing else keys. |
| `Sparkle` | `StarrySparkle` on `sparkle` (the app's, or the one `ProudArtist` fires), and one second into a tap reaction, which is the top of the jump. It keys the core and the halo inside each star, `Twinkle` the star itself, so the two multiply and never fight. |
| `Eyes`, `Blink`, `Ears`, `Tail`, `Head`, `RestPaw` | The ambient idle. Each is the same loop: a state that picks one of four waits at random (`random` on the state, `randomWeight` on its transitions), the wait, a state that picks a clip at random, the clip, and around again. They do not know of each other, so their moves overlap in ever new ways. The triggers `blink`, `earTwitch`, `tailWag`, `lookAtPainting` and `lookAtPaintPot` are answered here, from a wait. |
| `Paint` | The clock of the story and the gate of the tap. It walks through `StoryLead` → `DipPaw` → `ExaminePaw` → `ReachCanvas` → `StampPawPrint` → `AdmirePrint` → `ProudArtist` → `MagicalReset` on `playStory`, and it alone decides when a tap is taken: `DipPaw`, `StampPawPrint` and `MagicalReset` have no way out but their own end. Taking a tap it goes to `TapClean`, `TapCoated` (then `CleanPaw`) or `TapStamped` (then `MagicalReset`), by what the paw and the canvas carry at that moment. It keys the yellow coat, the pot, the print, the canvas, the shimmer and the star. |
| `Kitten` | The kitten in the two performances: `FullStory` when `Paint` fires `storyStarted`, `TapReaction` when it fires `tapStarted`, from rest or from any frame of the story; `ResetPose` while `isActive` is false. |
| `Latch` | Remembers a tap. On `onTap` it fires `tapQueued` every few frames until `Paint` has taken it (`tapStarted`), then rests 2.4 s, deaf to taps. That is what lets a tap in the middle of the dip wait for the dip, and what keeps fast taps from stacking. |
| `Scheduler` | Picks one of nine waits, 12 to 20 s, fires `playStory`, sits out the story, picks again. A tap reaction restarts the count; `isActive` false stops it. |
| `Ground` | `GroundOn` ⇄ `GroundOff` on `showGround`. |

The eight systems of the brief, and where each lives: the eyes and the face in `Eyes` and `Blink`; ears
and head in `Ears` and `Head`; body and legs in `Breath`, `RestPaw` and `Kitten`; the tail's bone chain
in `Tail`; the painting arm and its paw in `Kitten`; the paint pot and its surface, and the paw print, in
`Paint`; the landscape in `Stars`, `Moon`, `Sky`, `Windows` and `Sparkle`. In a performance the kitten's
parts share one layer because they have to be on the same frame: a paw on one clock and a body on
another would drift apart.

Three things keep the layers from fighting:

- **`FullStory` and `TapReaction` key every property of the kitten**, with one resting key where they do
  nothing. So a performance covers the idle layers completely, and the two cross-fade without leaving a
  part behind.
- **The idle layers rest while a performance plays.** When a performance really starts the file fires
  `storyStarted` or `tapStarted`, and each idle layer goes to a pause that ends 0.1 s before the
  performance does. The wait that follows is at least 2 s, so no idle move is half-played when the
  performance lets go. They listen to what the file did, not to what the app asked for.
- **The paint and the kitten are two layers that start each other.** `Paint` fires `storyStarted` and
  `tapStarted`, and `Kitten` plays on them. Because `Paint` holds a tap back until a contact is over,
  the kitten cannot be pulled out of the pot or off the canvas half-way, and the coat and the print are
  always what the paw really did.

Three listeners fire `onTap`: a click on `Kitten`, on `Canvas_Kick` (the canvas and the painting) and on
`Pot`.

Randomness is the runtime's: the picks differ from run to run on a device. A headless `rive --commands`
run repeats the same picks every time (the first story at 12 s), which is what makes the recordings
repeatable. `example/starry-kitten.tsx` adds its own random start so two figures never count together.

## How it is rigged

```
Root
├─ Kitten                  on the ground between the feet (992, 968); a click target
│  └─ Cat                  squashes, stretches and jumps from the ground
│     ├─ Cat_Space
│     │  └─ Paw_Target     the control of the painting paw: an x and a y on the artboard
│     ├─ Torso_Pivot
│     │  └─ Torso          leans, bends over the pot and rises from the hips (1000, 935)
│     │     ├─ Breath      the breathing loop: everything above the hips
│     │     │  ├─ Head     turns around the designer's point (984, 727)
│     │     │  │  ├─ Mouth_Solo        a Solo: Mouth or Happy_Mouth
│     │     │  │  ├─ Nose
│     │     │  │  ├─ Eye_R, Eye_L      a Solo each: Open (Pupil, White) or Blink (the closed arc)
│     │     │  │  ├─ Forehead, Face
│     │     │  │  └─ Ear_R, Ear_L      each turns around its base
│     │     │  ├─ Rest_Arm → Rest_Paw  the arm on the chest
│     │     │  ├─ Upper → Fore → Hand  two bones and the paw, shoulder → elbow → wrist; Fore reaches Paw_Target (IK)
│     │     │  │  └─ Paw_Squash        flattens the paw along the arm
│     │     │  │     ├─ Paint_Coat     the yellow coat, hidden until the paw has been in the paint
│     │     │  │     └─ Paw
│     │     │  ├─ Forearm, Upper_Arm   two strokes skinned to the bones
│     │     │  └─ Neck_Shade, Chest, Ginger_Spot, Body
│     │     └─ T1 → T2 → T3 → T4       the tail: four bones from the base to the tip, each carrying its piece
│     └─ Foot_Near, Leg_Near, Foot_Far, Leg_Far      on the ground; the legs stretch from the ankles
├─ Pot                     a click target
│  ├─ Pot_Front            the front wall and the drip: drawn over the painting paw (draw rule)
│  └─ Pot_Back             the paint (Paint_Top, Paint_Edge), the rim and the base: drawn under the painting arm
├─ Easel_Front             Shelf, Clamp: no keys
├─ Canvas_Kick             gives way when the paw lands (638, 560); a click target
│  ├─ Painting
│  │  ├─ Magic_Star, Shimmer           the two shapes the reset adds, hidden at rest
│  │  ├─ Paw_Print                     the designer's print, hidden at rest; grows from its own middle
│  │  ├─ Star_1 … Star_5               each: Core and Halo
│  │  ├─ Moon, Moon_Halo
│  │  ├─ Cypress, Windows, Village, Hills, Horizon     no keys but the colour of three windows
│  │  └─ Sky_Wave, Sky_Spiral, Sky     the swirl moves as points of its paths
│  └─ Canvas
├─ Easel_Back              Post, Leg_R, Leg_M, Leg_L: no keys
├─ StaticPainter           the painter and his brush: no keys
└─ Ground
```

- The order top to bottom is the draw order, front first: the order of the designer's 80 layers, with
  two exceptions. The tail hangs inside the torso, so it leans with the body; it is the same cream as the
  legs it now covers, and the pose at rest is the drawing's. And the pot stands before the kitten in the
  list while two draw rules put it back between the kitten's parts: its front wall and the drip over the
  painting paw, the rest of it under the painting arm. That is what makes the paw go into the pot.
- The pivots are the designer's (`art/Pivots.csv`), plus the ground point, the hips, and the three
  joints of the painting arm as drawn: shoulder 946, 761, elbow 894, 746, wrist 865, 706.
- **The painter has no keys in any timeline**, and neither have the easel's shelf, clamp, post and legs.
  The canvas alone gives way under the paw (`Canvas_Kick`), by 1.6 px.
- **The painting arm** is two bones with IK. Only `Paw_Target` is keyed; the forearm reaches it and takes
  the upper arm with it, so shoulder, elbow and paw cannot come apart. The arm is 103.5 px long; where
  the kitten has to reach further the two bones are keyed longer by the same factor: 5 % into the bottom
  of the pot and to show the paw, 12 % onto the canvas.
- **The paw goes into the paint, not through the pot.** It comes down inside the rim, the front wall
  covers it from the rim down, and the yellow coat fades in only while the wall hides it. It leaves the
  same way.
- **The print is the designer's `Paw_Print`**, in its drawn place. It is shown on the frame the paw
  arrives, which then covers it; nothing moves it afterwards except the canvas it is on.
- **The tail** is four bones, base to tip. A wag gives every bone the same turn five frames after the
  one below it, so the wave travels from the base to the tip.
- **The feet do not move.** The legs are outside the torso and stand on the ground; the body bends,
  crouches and rises from the hips above them. Only the tap's jump lifts them.
- **An eye is a `Solo`** with two children, so the open eye and the closed arc cannot be drawn together.
  A blink squeezes the open eye onto the arc and swaps. The mouth is a `Solo` of the two mouths.
- **The pupils stay in the whites without a clip**: every pupil key is one of ten gazes, and
  `python3 tools/gaze_check.py --scene` checks each of them against the white of its eye.

What the file adds to the drawing: the groups, the bones with the IK and the skin of the arm's two
strokes, the three `Solo`s, the two draw rules, the empty point `Paw_Target`, and two small shapes drawn
by hand for the reset, `Magic_Star` (a four-pointed golden star) and `Shimmer` (a slanted band of light,
a gradient that is clear at both ends). Nothing of the designer's was redrawn or recoloured. No clip, no
blur, no image: it is all vector.

## Change it

| To change | Where |
| --- | --- |
| How often the story plays | The nine `Wait … s` states of the `Scheduler` layer: `speed` is 10 / seconds. |
| How busy the idle is | The `Wait … s` states of `Eyes`, `Blink`, `Ears`, `Tail`, `Head`, `RestPaw` (same rule), and `randomWeight` on the transitions out of each picking state. |
| Where the eyes look | The `x` and `y` keys of `Pupil_L` (`0:100`) and `Pupil_R` (`0:104`). The table of gazes is in the comment above the timelines in `scene.rml`; `tools/gaze_check.py` prints it and checks a new one. |
| Where the paw goes | The `x` and `y` keys of `Paw_Target` (`0:73`): the places are in the same comment. A place further than 103.5 px from the shoulder needs the two `length` keys of `Upper` (`0:84`) and `Fore` (`0:85`). |
| How the painting lives | `Twinkle`, `MoonGlow`, `SkyDrift`, `WindowGlow`: each a loop of its own. |
| The length of a performance | Its timeline, and then the places that sit it out: the `Pause …` states of the six idle layers and the `During a story` / `After a tap` states of the `Scheduler` (as `speed` = 10 / seconds). `FullStory` and the clips of the `Paint` layer share their frames: move a beat in one and move it in the other. |
| How long a blend takes | `duration` on the `StateTransition` (milliseconds). |
| Show the ground line | Set `showGround` true in the app; it is off by default (the `Default` instance at the end of `scene.rml`). To take the line out of the file: delete the `Ground` node, the `Ground` layer, the two `Ground…` timelines and `showGround`. |

`scene.rml` is edited by hand and is the source. `tools/rig_svg.py` built `art/StarryKitten-Rig.svg` (the
80 parts nested as above, each on its pivot), which `rive svg` converted once; do not convert again over
`scene.rml`.

## Preview

```bash
rive rive/starry-kitten                  # live window; click the kitten, the canvas or the pot
rive/starry-kitten/preview/record.sh     # rewrites the three mp4 and the three png in preview/ (needs ffmpeg)
```

The window is the real file with the real state machine: the random idle, the story by itself after 12
to 20 s, the tap. The mp4 files open in a browser or in QuickTime; they are cropped to the part of the
artboard the picture draws in. There is no HTML page: this project's rule (`AGENTS.md`) is to preview
with the CLI.

## In React Native

`example/starry-kitten.tsx` plays the file with `@rive-app/react-native`, the way the map plays its
figures (`src/features/map/rive-figure.tsx`):

```tsx
const kitten = useRef<StarryKittenHandle>(null);

<StarryKitten ref={kitten} width={132} visible={isOnScreen} onPawStamped={() => {}} />

kitten.current?.tailWag();
```

- `visible` true: the view draws, and after this figure's own random 0.35 to 2.35 s `isActive` turns
  true. The idle starts and the file counts 12 to 20 s to its first story, so the kitten never opens
  with it.
- `visible` false, the app in the background, or Reduce Motion: `isActive` turns false (the pose at
  rest, a clean canvas, the file's count stops), and 350 ms later the view is `paused` and draws nothing
  more. There is no JavaScript timer for the story to cancel: the count lives in the file and stops with
  `isActive`.
- A touch on the kitten, the canvas or the pot is the file's own listener. The handle's `tap()` plays the
  same reaction from the app, and its other seven functions fire the other triggers.
- `onPawStamped` fires when the paw meets the canvas, `onPawDipped` when it goes into the paint. The
  file has no sound.
- The box is the part of the artboard the picture draws in (x 90, y 299, 1109 x 673 on the artboard: it
  draws in x 94 to 1195, y 303 to 968, whatever the kitten does), so `width` is the width of the figure
  itself. It is wider than tall: at 132 pt wide it is 80 pt tall.

On the map it is one of the Rive figures (`rive-figures.ts`: the same crop, and the silhouette of every
frame of the three recordings in `preview/`, of 90 s of idle and of the six triggers), 132 pt wide and
80 pt tall, in a bend's hollow:

![On the map](preview/map.png)

The file has run in the app on the iOS simulator (a Release build, 2026-12-27), through the map's own
player (`src/features/map/rive-figure.tsx`), not on a phone. The example component itself has only been
type-checked: it is that player with a handle for the triggers and the four events.

The scheduling is the file's own (the `Scheduler` layer and the random waits of the idle layers), so the
app needs none; the example adds only the random start.

## Change and publish

```bash
rive rive/starry-kitten --verify           # after every edit to scene.rml
python3 rive/starry-kitten/tools/still_check.py           # the painter, the easel, the feet, isActive false; --idle: the story by itself
python3 rive/starry-kitten/tools/gaze_check.py --scene    # the pupils stay in the whites
python3 rive/starry-kitten/tools/sheet.py out.png data:playStory=1 132-162/2    # any frames as one picture
rive rive/starry-kitten --publish          # writes assets/rive/starry-kitten.riv
rive/starry-kitten/tools/package.sh        # packs the source, the previews and the .riv into build/starry-kitten.zip
```

Publishing needs `rive login` (a sign-in in the browser). On the Free plan each publish counts against
50 a month and the file is published with the Rive watermark. The published file keeps the names an app
uses (the artboard, `StarryKittenController`, the view model and its properties); the names of the
timelines and states are dropped at publish and live in `scene.rml`, as in the app's other Rive files.

## Where it differs from the brief

- The file is `starry-kitten.riv`, named like the app's other Rive files.
- **The preview is not a web page.** The brief asks for a browser preview; this project previews with
  the CLI (`AGENTS.md`), so there is the live window and three recordings.
- **The scheduling is in the file**, not in React Native: the runtime's random states do it, as in the
  other map figures.
- **Two shapes were added**, `Magic_Star` and `Shimmer`: the reset the brief describes needs a star and
  a shimmer, and the drawing has neither.
- **The tail is drawn over the legs** (see "How it is rigged"). The drawing at rest is unchanged.
- **The reach is a scoop, not an arc over the top.** A paw that swings to the canvas over the kitten's
  head passes behind the head and is lost; from under the chin it stays in sight all the way.
- **The proud bounce keeps both hind paws on the ground**: the body bounces from the hips. The kitten
  leaves the ground only in the tap's jump (42 px).
- **A tap in the middle of the story** is taken at once except during the dip, the stamp and the reset,
  which are finished first (the brief names the dip and the stamp; the reset is 0.6 s and ends clean).
- **Taps on the canvas and on the pot** also count, not only taps on the kitten.
- `isActive` false is complete stillness, the painting too, so a paused view and a still file look
  alike. If it turns false in the middle of the story, the paw and the canvas are clean again within the
  same 300 ms.
- The cypress does not move ("almost still" in the brief).
- Added: `showGround`, the four triggers the file fires, `tapQueued`, the paint clips `StoryLead`,
  `AdmirePrint`, `CoatHold`, `PrintHold` and `CleanPaw`, and the idle clips `EarTwitchLeft`, `EarFlick`,
  `TailCurl`, `HeadTilt`, `GazeDrift`, `SlowBlink` and `RestPawAdjust`.

## Checks

Made on rendered frames (`rive --commands`), at the artboard's own 1254 px unless said.

By script:

- `rive --verify`: 0 errors, 0 warnings. `rive inspect --summary`: no problems; 36 timelines, 18 layers,
  3 listeners.
- `tools/still_check.py`, 175 frames of the story, a tap and `isActive` false: the painter's part of the
  picture is the same on every frame, to the pixel; so are the three legs of the easel. The hind paws
  reach y 968 on every frame of the story; in the tap they rise 42 px and stand on y 968 before and
  after. With `isActive` false two frames a second apart are the same, to the pixel.
- `tools/still_check.py --idle`, 90 s untouched: the story began by itself at 11.9 s, 38.0 s and 66.2 s
  (18.1 s and 20.2 s after the one before ended), and each time the canvas was clean again.
- `tools/gaze_check.py --scene`: 94 pupil keys, none outside the white of its eye. (The first pass found
  48 of them up to 6 % over the edge, about a pixel; the gazes were pulled in.)
- What the picture ever draws in, over the three recordings (3130 frames: the story, three taps with
  their jumps, 25 s of idle): x 94 to 1195, y 303 to 968. The same over 90 s of idle and the six
  triggers, each from rest (2460 more frames); they add 8 pixels inside that box and change no cell of
  the map's silhouette.

A headless run steps a frame for every `data` line and three for a `pointer click`, which a device does
not, and its first screenshot differs from all later ones by a few levels on every edge; the tools allow
for both.

By eye, on contact sheets and close-ups:

- The pose at rest beside `art/StarryKitten.svg`: the same picture, apart from what the story needs (the
  print and the yellow coat hidden, as the designer's note asks, and no ground line).
- The dip frame by frame (2.0 to 2.8 s of the story; every frame while it was made, every second frame
  of the final file): the paw comes down inside the rim, the front wall covers it, the coat appears
  while it is covered, it comes out yellow. It never crosses a wall.
- The stamp frame by frame (4.3 to 5.1 s, the same way): the paw stays in sight through the scoop, the
  print appears on the frame the paw arrives and under it, the paw flattens, holds, lets go, and the
  print stays where it is drawn.
- The first render of the reach had the paw pass behind the head; the path was changed to the scoop and
  looked at again. The tail at the stamp folded onto the back; its base now turns with the lean.
- A tap at rest (the listener fires from a click on the kitten), and a tap in each part of the story:
  before the dip, in the dip, with a yellow paw on its way, on the canvas, while proud, and during the
  reset. Each did what the table above says; the paw and the canvas were clean at the end of each.
- Eight taps in two seconds: one reaction.
- `isActive` false in the middle of the stamp: at rest and clean 0.3 s later, still for the 3 s after;
  true again: idle, no story at once, and a tap answered.
- `blink`, `earTwitch`, `tailWag`, `lookAtPainting`, `lookAtPaintPot`, `sparkle` and `showGround`, each
  from rest. The flare of the stars stays inside the canvas.
- 25 s and 90 s of idle on contact sheets: blinks, ears, the tail, glances; no pop.
- The story at 132 px wide (`preview/small.png` is three times that, as a phone draws it): the painter,
  the easel, the kitten, the yellow paw and the print read; the blink and the pupils are a few pixels.
- The published `.riv` in the app, on the iOS simulator (a Release build, the real map, 86 s and
  150 s recorded and measured ten times a second): the picture stands in the hollow of a bend at
  132 x 80 pt, clear of the steps and the screen's edge. The kitten glances, blinks and shifts its head
  and tail at its own times (a contact sheet of 17 s of idle). The story began by itself ten times;
  the print came onto the canvas each time and stayed 3.2 to 3.3 s (the tenth was cut by the end of
  the recording). One of them on a contact sheet, a frame every 0.4 s: the look at the painting, the
  dip, the yellow paw, the stamp, the print, the proud artist, the shimmer and the star, a clean
  canvas. The waits between two stories (stamp to stamp, less the 8.1 s the scheduler sits out) were
  16, 16, 16, 12, 19, 17, 20 and 19 s. On 24 screenshots taken over half a minute the painter is the
  same to the pixel while the painting and the kitten change.

Not checked: a phone; whether the runtime's random picks differ from launch to launch there; a tap in
the app (the map lets touches through, and nothing can tap in the simulator).

## Open

- **On the map nobody can tap it.** The map lets touches through its figures, so a touch meant for a
  step or for scrolling is never taken: `onTap` and "I am the artist!" play only where a screen gives
  the kitten the touch (`example/starry-kitten.tsx`). The same holds for the map's other figures.
- **It stays out of one section.** `notIn` holds the Starry Night's section (a seed section, the same
  id in the cloud): the picture on the easel is that painting. If another painting should not have it
  beside it, its section's id goes into `notIn` in `rive-figures.ts`.
- **At 100 to 150 px** the kitten is under a third of the picture's width: the paw, the yellow and the
  print read, the face is small. The painter and the easel take the rest; they are the designer's
  picture and were left alone.

## Source art

`art/StarryKitten.svg` (the whole picture), `art/StarryKitten-Parts.svg` and `art/Parts/` (one SVG a
layer, 80). `art/StarryKitten-Motion.svg`, `art/Kilavuz.txt` and `art/Pivots.csv` are the designer's
motion sketch, note and pivots. `art/StarryKitten-Rig.svg` is what `tools/rig_svg.py` made of them.
Nothing was redrawn or recoloured. The originals are in `assets/animation/StarryKitten-Rive/`.
