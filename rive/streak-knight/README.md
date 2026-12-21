# Streak knight

The knight with the burning mane. The mane waves, its tips flicker, the eye looks around and blinks. The
same picture as `assets/streak/streak-knight.png`.

- Source: `scene.rml` in this folder (a Rive CLI project).
- Output: `assets/rive/streak-knight.riv`. Artboard `StreakKnight`, 600x668, transparent background.
- State machine: `Main`. It has no view model and takes no input: everything plays on its own.
- In the app: the day streak screen, `src/features/puzzle/streak-knight.tsx`.

![Moments](preview/idle.png)

Left to right, top to bottom: the drawn pose it starts from, the wave at five moments (the eye looks back at
the mane in the first two), the look forward and down, half closed, closed, open again. `preview/idle.mp4`
plays the first 8 s.

## What plays

Each row is a layer of the state machine. The loops have different lengths, so the whole picture repeats
only after a long while.

| Layer | What happens | Length |
| --- | --- | --- |
| `Yele` | The wave of the mane: it runs from the head to the tips. The tips travel about 15 px each way. | 2 s loop |
| `Alev` | The three tips grow and shrink by 6 to 7 %, each at its own moment. | 1.4 s loop |
| `Goz_kirpma` | A blink at 1.8 s and a double blink at 4.8 s. One blink is half, closed, half: 167 ms. | 6.7 s loop |
| `Bakis` | The eye slides: up and back at the mane at 1.5 s (3.5 px, 2 px), forward and down at 4.2 s (4 px, 1.5 px). | 6 s loop |

The mane does not move for the first 1.1 s (the two `Dur` states): it holds the drawn pose, then the wave
and the flicker grow in over 0.7 s. The app shows the still picture under the file for its first second
(the Rive view draws nothing at first), and the two must look the same until the picture goes. The eye
waits 1.5 s for the same reason. If you shorten the hold, shorten `STILL_MS` in the app with it.

## How it is rigged

- The five mane paths (`yele_tepe`, `yele_sari`, `yele_orta`, `yele_golge`, `yele_alt`) are skinned to one
  set of bones, so the layers bend together and their edges stay where the designer put them.
- `Kok` never moves and holds the roots at the head. `Yele_1`, `Yele_2`, `Yele_3` run along the flow of
  the mane; each starts its swing a little after the one before it, which makes the wave.
- Three tips have a bone of their own: `Tepe_uc` (the yellow tip on top), `Sag_uc` (the right tip that the
  amber and the orange share) and `Kanca` (the orange hook).
- The end of the red tail and of its shadow stay on `Kok`: they sit at the edge of the neck and would
  slide out from behind it.
- Every bone rests at rotation 0, so the keys are plain angles around 0.
- The eye is a `Solo` with the three poses. The `Solo` itself slides for the look, so a blink follows it.

## Change it

| To change | Where |
| --- | --- |
| How far the mane swings | The values of the `rotation` keys in `Yele` (radians). Print a track with a new amplitude: `python3 tools/wave.py rotation 0.05 0.24` and paste it. |
| How fast it waves | `duration` of `Yele` cannot just be changed: the keys sit on its frames. Print every track again with the new period as the fourth argument. |
| How much the tips flicker | The `scaleX` and `scaleY` keys in `Alev`. `python3 tools/wave.py scaleY 0.07 0 84 1`. |
| When it blinks or looks | The frames in `Goz_kirpma` and `Bakis` (60 a second). |
| Which part follows which bone | `tools/weights.py` (the rule is at its top), then paste what it prints into the vertices. |

`tools/wave.py` and `tools/weights.py` only print: `scene.rml` is edited by hand and is the source.

## Preview

```bash
rive rive/streak-knight                  # live window
rive/streak-knight/preview/record.sh     # rewrites preview/idle.mp4 and preview/idle.png (needs ffmpeg)
```

The free plan's file carries Rive's own splash screen (extra artboards in the `.riv`).

## Change and publish

```bash
rive rive/streak-knight --verify     # after every edit to scene.rml
rive rive/streak-knight --publish    # writes assets/rive/streak-knight.riv
```

Publishing needs `rive login`. On the Free plan each publish counts against 50 a month and the file is
published with the Rive watermark.

## Source art

`art/Streak-Knight.svg` (the whole knight) and the two eye poses `art/Goz_yari.svg` and `art/Goz_kapali.svg`,
converted once with `rive svg`. Layer names are the SVG group ids. `art/Kilavuz.txt` is the designer's note
on pivots and angles. Nothing was redrawn. What the file adds to the drawing: the bones, the skin weights
and the `Solo` around the eye.
