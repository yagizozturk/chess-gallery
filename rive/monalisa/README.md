# Mona Lisa

Mona Lisa leans out of her frame and plays the knight one square to the left. The same picture as
`assets/splash/lisa.png`, animated after `sample-animaton/MonaLisa.mp4`.

- Source: `scene.rml` in this folder (a Rive CLI project).
- Output: `assets/rive/monalisa.riv`. Artboard `MonaLisa`, 1200x1299, transparent background.
- State machine: `Main`, driven by the view model `MonaLisa`.
- In the app: the splash after a cold start and the welcome screen, `src/features/splash/lisa.tsx`. On the
  splash `play` fires once, 1 s after the file is on screen, and the splash stays until the move is over
  (2.15 s: `MOVE_MS` there must follow the scene lengths below).

![The move](preview/move.png)

Left to right, top to bottom: idle, grab, lift, top of the lift, carry, coming down, landed, blink, hand off,
back to the first square on the next `play`. `preview/move.mp4` plays the move twice.

## View model

| Property | Type | What it does |
| --- | --- | --- |
| `play` | Trigger | Starts the move. Fired again after the move, the knight goes back first and the move replays. |

`play` is a property of the view model `MonaLisa` (instance `Default`), not a classic state machine input.
In the app:

```ts
const { riveFile } = useRiveFile(require("../assets/rive/monalisa.riv"));
const { instance } = useViewModelInstance(riveFile, { async: true });
useRiveTrigger("play", instance).trigger();
// <RiveView file={riveFile} dataBind={instance} />
```

A `play` fired while she is moving is ignored and not queued.

## Scenes

| Scene | What happens | Length |
| --- | --- | --- |
| Idle | Her hand rests on the knight, as drawn. Waits for `play`. | holds |
| Grab | The fingers tighten, she leans in, the accent strokes pull back. The knight starts to copy the hand. | 0.31 s |
| Carry | The arm lifts the knight about 95 px, reaches out to the left and sets it down 153 px over. | 1.15 s |
| Release | The knight stays. The strokes pop out beside it, the fingers open, the hand lifts off, she blinks. | 0.69 s |
| Idle Moved | The knight on its new square, her open hand over it. Waits for `play`. | holds |
| Return | Knight, shadow and strokes fade out, the arm goes back, they fade in on the first square. Then Grab. | 0.44 s |

The four scenes of the move are keyed at 24, 90, 54 and 34 frames (60 fps) and play at `speed="1.3"`: to
make the move faster or slower change that one number on each of them (and `MOVE_MS` in the app).

Two more layers run all the time: `Breath` (the body swells 0.8 % from the bottom of the picture, 3.7 s there
and back) and `Blink` (closed eyes for 100 ms every 4.2 s).

## How it is rigged

- The arm (`Kol`) turns at the shoulder under the hair. Its x axis points at the wrist, so `scaleX` makes the
  sleeve longer: the drawing has one short sleeve and no elbow, and the reach to the left needs 1.7 times its length.
- `El_kontrol` sits on the wrist. The palm (`El_on`), the thumb (`El_arka`) and, while the constraint `Elde`
  is on, the knight (`At`) copy it, so the knight stays between the two halves of the hand.
- The cuff (`Manset_sol`) sits on the wrist and turns with the arm. It carries the sleeve's clip
  (`Kol_maskesi`), which keeps a stretched sleeve from showing past the cuff.
- The knight's shadow follows it sideways only and shrinks while the piece is in the air. The hand's shadow on
  the frame fades when the hand leaves.
- The head is clipped to the picture, so its long locks never cross the frame when it turns.

## Preview

```bash
rive rive/monalisa                   # live window: idle, breath and blink
rive rive/monalisa --data=play=1     # the same, and the move plays once at the start
rive/monalisa/preview/record.sh      # rewrites preview/move.mp4 and preview/move.png (needs ffmpeg)
```

The CLI window takes view model values only at the start (`--data`). Headless,
`rive rive/monalisa --commands` takes `data play=1` between `advance` and `screenshot` lines.

The free plan's file carries Rive's own splash screen (extra artboards in the `.riv`). In the app it was
not seen (simulator, `@rive-app/react-native` 0.5.20): the view draws `MonaLisa` from its first frame, and
`play` 1 s after the file is on screen starts the move.

## Change and publish

```bash
rive rive/monalisa --verify     # after every edit to scene.rml
rive rive/monalisa --publish    # writes assets/rive/monalisa.riv
```

Publishing needs `rive login`. On the Free plan each publish counts against 50 a month and the file is
published with the Rive watermark.

## Source art

`art/MonaLisa.svg` (the whole scene in its start pose) and the closed eyes `art/Kapali_sol.svg` and
`art/Kapali_sag.svg`, converted once with `rive svg`. Layer names are the SVG group ids. Nothing was redrawn.
What the file adds to the drawing:

- Pivot nodes and their `_cizim` offset nodes, the hand control, the constraints and the two clips.
- The accent strokes (`Efekt`) show at rest, pull back when she grabs the knight and pop out again where it lands.
- The thumb slides behind the palm when the hand opens: its lower edge is cut to sit behind the knight.
