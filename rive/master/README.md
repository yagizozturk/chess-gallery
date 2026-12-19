# Master

The old grandmaster and museum curator who sits above the chess board.

- Source: `scene.rml` in this folder (a Rive CLI project, written by hand).
- Output: `assets/rive/master.riv`. Artboard `Master`, 480x480, transparent background.
- State machine: `Master`, driven by the view model `Master`.
- In the app: the puzzle screen's mentor, `src/features/puzzle/mentor/master.tsx`.

![States](preview/states.png)

Left to right, top to bottom: idle, blink, think, talk, sad, happy, celebrate, surprised, hint, `lookX = 1`.
`preview/tour.mp4` plays all of them in that order.

## View model

| Property | Type | Values |
| --- | --- | --- |
| `mood` | Number | `0` idle, `1` think, `2` talk, `3` sad |
| `happy` | Trigger | plays once, then back to the current mood |
| `celebrate` | Trigger | plays once, then back to the current mood |
| `surprised` | Trigger | plays once, then back to the current mood |
| `hint` | Trigger | plays once, then back to the current mood |
| `lookX` | Number | `-1` to `1`: pupils look left to right, 5 px each way |

These are properties of the view model `Master` (instance `Default`), not classic state machine inputs:
`@rive-app/react-native` no longer supports inputs on its default runtime. In the app:

```ts
const { riveFile } = useRiveFile(require("../assets/rive/master.riv"));
const { instance } = useViewModelInstance(riveFile, { async: true });
useRiveNumber("mood", instance).setValue(2);
useRiveTrigger("happy", instance).trigger();
// <RiveView file={riveFile} dataBind={instance} />
```

`mood` is rounded to the nearest state. A trigger fired while another reaction plays replaces it.
`lookX` moves the pupils at once, so ease the value in the app if the eyes should glide.
The pupils do not follow the finger during `hint`: set `lookX` to `1` with it if you want that.

## States

| State | What happens | Length |
| --- | --- | --- |
| idle | Breathing: body and head move 1 to 2 px. Always running, under every other state. | 3.5 s loop |
| blink | Pupils swap to closed eyes for 0.15 s, at random every 3 to 6 s, in every state. | 0.15 s |
| think | Pupils up and to the side, right brow raised, slight head tilt. | 4 s loop |
| talk | Mouth alternates Smile and Talking, mustache moves with it. | 0.9 s loop |
| sad | Worried brows, Frown mouth, shoulders and head drop. | holds |
| happy | Raised brows, Happy eyes, Laugh mouth, small hop. | 1.2 s |
| celebrate | Celebrate arms, two jumps, bow tie wiggle, Laugh mouth, raised brows. | 2.1 s |
| surprised | Raised brows, Surprised mouth, glasses hop, eye whites. | 1.1 s |
| hint | Right hand swaps to Point, the arm lifts and pokes twice to the side. | 2.2 s |

Mood changes blend over 0.2 s. Reactions blend in over 0.15 s. Parts that swap (mouth, brows, eyes, arms)
change in one frame.

The state machine has five layers, applied in this order: `Idle`, `Mood`, `Look`, `Reaction`, `Blink`.
A later layer wins when two key the same thing, which is how a reaction covers the mood and then gives it back.
`idle` also sets every part a reaction touches back to rest, so an interrupted reaction leaves nothing behind.
`neutral`, `look-left`, `look-center`, `look-right`, `eyes-open` and `no-reaction` are helper timelines for those layers.

## Preview

```bash
rive rive/master                         # live window: idle and blink only
rive rive/master --data=mood=1           # the same, in another mood
rive/master/preview/preview.sh           # live window: a tour through every state
rive/master/preview/preview.sh record    # rewrites preview/tour.mp4 and preview/states.png (needs ffmpeg)
```

The CLI window takes view model values only at the start (`--data`). `preview/tour.rml` works around that:
it nests the Master with its own view model instance and keys the values on a timeline. Change the timeline
there to try other combinations. Headless, `rive rive/master --commands` takes `data happy=1` and the like
between `advance` and `screenshot` lines.

The free plan's file plays a short Rive splash screen when it loads in the app; a paid plan publishes without it.

## Change and publish

```bash
rive rive/master --verify     # after every edit to scene.rml
rive rive/master --publish    # writes assets/rive/master.riv
```

Publishing needs `rive login`. On the Free plan each publish counts against 50 a month and the file is
published with the Rive watermark.

## Source art

`art/Grandfather-Assembled.svg` (rest pose) and `art/Grandfather-Parts.svg` (alternate parts), converted once
with `rive svg`. Layer names are the SVG group ids. What differs from the sheets:

- `HandLeft` and `HandRight` are children of the rest arms. A draw rule keeps every hand in front of the body.
- The eye whites show only in `surprised`.
- The Angry brows are in the file but no state uses them yet.
- In `celebrate` the arms hold about 17 degrees more open than on the sheet, where the hands cover the ears.
  To use the sheet pose, set the `-0.3` rotation keys of `CelebrateLeft` and `CelebrateRight` to `0`.
