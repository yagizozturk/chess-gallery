# Streak Flight

The streak horse, the white knight with the burning mane, sits on a cloud with a small flame under its
base. It crouches, shuts its eye, and takes off on a rocket flame. It flies up through the night sky for
as long as the app wants, mane streaming, flame tongues licking, blinking, an ear flicking, with a kick of
speed now and then. Then it pulls back, launches off the top of the screen, and a warm glow and a burst
of gold dust are left behind. The sky is empty and calm: the place for the streak result. The same
picture as `art/Ucus.svg`.

- Source: `scene.rml` (the horse, the rig, the state machine) and `scenery.rml` (the sky's parts) in this
  folder, a Rive CLI project. This is where the animation is edited.
- Output: `assets/rive/streak-flight.riv` (54 KB), the file the app plays. Artboard `StreakFlight`,
  600 x 1066, portrait, opaque, no text and no buttons.
- For the Rive Editor: `StreakFlight.rev` (82 KB), the same document as an Editor file. Every group, bone,
  timeline and state keeps its name there.
- State machine: `StreakFlight`, driven through the view model `StreakFlight`.
- In the app: no screen uses it yet. `example/streak-flight.tsx` is the component to start from.

![The flight](preview/flight.png)

Left to right, top to bottom: on the cloud, the crouch, the launch, in flight, the kick of speed, the pull
back, the final launch, leaving, the warm glow, the empty sky. `preview/flight.mp4` plays the 6 s;
`preview/flying.mp4` is the flying loop alone, twice round.

## What the app sets

The view model `StreakFlight` (instance `Default`):

| Property | Kind | Starts as | What it does |
| --- | --- | --- | --- |
| `startFlight` | trigger | | The horse takes off: Anticipation, Takeoff, then Flying for as long as nobody stops it. Fired again after a finished flight, it plays again from the cloud. Fired during a flight, it does nothing. |
| `finishFlight` | trigger | | The horse leaves: FinalBoost, then Completed. Fired before Flying is reached, it is remembered: the horse finishes its takeoff and leaves at once. Fired on the cloud, it does nothing. |
| `flightSpeed` | number | 1 | How fast the sky goes by: the clouds, the stars, the speed lines and the embers. 2 is twice as fast, 0.5 half. The horse keeps its own pace. Useful between 0.5 and 2.5; at 0 the world stands still. |
| `isFlying` | boolean | false | True from `startFlight` to `finishFlight`. The file writes it; the app reads it. The app may also write it instead of firing the triggers: true starts, false finishes. |

And what the file tells the app:

| Name | Kind | Fired when |
| --- | --- | --- |
| `flightCompleted` | trigger of the view model | The horse has left the screen: on entering Completed, 0.7 s after `finishFlight`. The moment to show the result. |
| `flightCompleted` | Rive event | The same moment, for runtimes that listen to Rive events (web, Flutter, the older native runtimes). |

**These are view model properties, not state machine inputs.** The Rive runtime this app ships
(`@rive-app/react-native`, its default backend) throws on `triggerInput`, `setNumberInputValue`,
`setBooleanInputValue` and on event listeners, and asks for data binding instead. The names and the kinds
are the ones that were asked for; only the door is different. The Rive event is in the file as well, so a
runtime that has events gets it.

## The states

One layer, `Flight`, has the six states. Each is one timeline, at 60 frames a second:

| State | Length | What happens | Leaves when |
| --- | --- | --- | --- |
| `Idle` | 2.4 s, loops | The horse hovers low over the clouds, a small flame under it. No speed lines, no embers; the sky barely drifts. | `isFlying` is true (100 ms blend) |
| `Anticipation` | 0.45 s | It sinks and squashes from the base (16% wider, 22% shorter), the head tucks, the eye shuts, the ear goes back, the mane lies down, the flame gathers under the base and its glow brightens. The ring flashes. | it ends |
| `Takeoff` | 0.65 s | The body stretches first (24% taller in 7 frames), then the base follows: up and to the right, past its place and back. The flames shoot out to full length, the mane bends back, the eye opens wide, speed lines and embers appear, the clouds drop, the picture shakes for a quarter of a second (3.5 px at most). | it ends |
| `Flying` | 2.7 s, loops | The horse drifts a little back along its path and leans up to 2.5 degrees to either side. At 1.7 s a kick of speed: a short squash, a stretch, the flames and the sky run faster, the ear and the mane are thrown back and settle. The ring catches the light once. | `isFlying` is false (120 ms blend) |
| `FinalBoost` | 0.7 s | It pulls back and squashes with its eye shut, the flames stretch to three times their length, and it leaves through the top right, slowly at first and then very fast. The picture shakes, the warm glow fills the middle, the sparkles and two rings of gold dust burst outward, the clouds drop away. | it ends |
| `Completed` | 1.6 s, holds | Fires `flightCompleted`. The glow fades, the sparkles come back, the sky slows to a drift. | `isFlying` is true: back to `Idle`, at once |

From `startFlight`, with `finishFlight` 3.8 s later: Anticipation 0 to 0.45 s, Takeoff to 1.1 s, Flying
to 3.8 s, FinalBoost to 4.5 s. Flying is one whole loop there; later is fine, it loops for ever.

Nine more layers never stop, each one timeline of its own length, so the horse never does the same thing
twice in the same way:

| Layer | Loop | What it moves |
| --- | --- | --- |
| `Mane Wave` | 1.1 s | A wave runs out along the mane bones, each one later and wider than the one before. |
| `Mane Tips` | 0.77 s | The three tips and the forelock flick and stretch, each at its own moment. |
| `Flame Outer` | 0.63 s | The three tongues of the outer flame turn and stretch; the middle tongue's tip lags behind its root. |
| `Flame Inner` | 0.43 s | The same for the inner flame, faster. |
| `Flame Core` | 0.3 s | The white-hot tip flickers. |
| `Flame Glow` | 0.5 s | The two fading tails sway apart. |
| `Blink` | 3.4 s | One blink and one double blink. |
| `Ear` | 2.9 s | Two flicks and a slow sway. |
| `Float` | 1.5 s | The whole horse bobs 14 px, straight up and down. |

The states move the big things (where the horse is, squash and stretch, how far back the mane lies, how
long the flames are); the layers move the small ones on top. A state scales a whole flame or a mane root,
a layer bends its tips, so the two never fight over one property.

## How it is built

Front to back, as the hierarchy reads in the file:

```
Camera                       a shake moves the whole picture
  Particles
    Golden Dust              Ring A, Ring B: the burst at the end
    Embers                   trailing sparks
    Sparkles                 the nine four-point stars
  Float                      the bob (the Float layer)
    Flight                   where the horse is
      Lean                   how it tilts; the drawing's 26 degrees and mirror
        Squash               squash and stretch, from the base
          Horse Root
            Golden Ring      with Glint, its flash
            Base
            Head             Mouth, Eye, Nostril, Ear
            Body
          Fire Mane          bones; Forelock, Highlights, Yellow Layer, Orange Layer, Red Layer
        Rocket Flames        Core, Inner Flame, Outer Flame, Glow, each with its bones
      Halo                   the warm light behind the horse
  Flash                      the warm glow at the end
  Background
    Speed Lines, Near Clouds, Middle Clouds, Far Clouds, Stars, Sky
```

- **Nothing is redrawn.** Every path is the drawing's own, converted with `rive svg`. Before the
  timelines were written, a render of the rigged artboard was laid over a render of `art/Ucus.svg`: the
  horse, the mane, the flames, the clouds and the sky were the same pixel for pixel. In flight the horse
  moves around the drawing's own place.
- **The eye, the ear and the mouth are inside `Head`**, not beside it, so they ride the head when it
  turns.
- **The mane and the flames are skinned.** 25 bones, 9 skins: the five mane shapes share one chain
  (`Mane Drag` > `Mane Root` > `Mane 1` > `Mane 2` > `Mane Tip`, with `Yellow Tip`, `Mane Low` > `Low Tip`
  and `Forelock Bone`), each flame has a base bone and a bone for each tongue. Every vertex is weighted
  to at most four bones, by hand: `tools/weights.py` is the table. The mane's bones follow the head
  through a transform constraint, so the mane stays on the head whatever the head does.
- **The sky is made of components** (`scenery.rml`), each drawn once and used several times: three star
  tiles (small, medium, large stars, each twinkling in two groups) laid 2 x 2 and scrolled at three
  speeds; one cloud bank per layer, used three times side by side with the middle one mirrored, at three
  speeds; eight speed lines; six embers; nine sparkles; one dust ring used twice.
- **The world moves, the horse stays.** The stars run down and to the left, against the flight. The
  clouds run sideways and sink at takeoff and at the end, so the drawing's cloud line stays in the
  picture while the horse flies. `flightSpeed` is bound to all of these, and the states multiply it (a
  drift on the cloud, full speed in flight, faster in the kick and at the end).
- **Cheap to draw.** No images, no blur, no scripts, no clipping but the artboard's own. About 360 path
  points in the whole file. The glows are single radial fills; one of them, the glow at the end, is
  screened over the sky and is on screen for about a second.

## Checking it

```sh
rive . --verify                   # compiles
rive inspect . --summary          # no problems; flightCompleted is fired by Completed
python3 tools/flight_check.py     # plays the flight headless and measures it
./preview/record.sh               # writes the videos and the picture above
```

`tools/flight_check.py` follows the horse's body in every frame of a whole flight and says whether: the
horse is on screen until the end, Flying loops without a jump (two loops, the seam included), the horse
stays near the middle, `flightCompleted` comes 42 frames after `finishFlight` and only once, the sky is
empty afterwards, and a second `startFlight` plays it again. Run it after changing a timeline.

## Changing it

Edit `scene.rml` and `scenery.rml` by hand; `rive .` opens a window that reloads on every save.
`rive docs` and `rive schema <Type>` are the reference.

- Every timeline of the `Flight` layer keys every property that any of them moves. A new property in one
  state needs a key in the other five, or it stays where the last state left it.
- `Takeoff` ends in the pose `Flying` begins with, and `Flying` ends as it begins. Keep both when moving
  keys.
- The bones' weights are in the file as packed numbers. To change them, change the table in
  `tools/weights.py`, run it, and paste what it prints over the old `CubicWeight` lines.

Then write the files again:

```sh
rive login                          # once
rive . --publish                    # ../../assets/rive/streak-flight.riv
rive . --rev=StreakFlight.rev       # the Editor file
```

On the free plan the `.riv` carries Rive's splash mark, like the app's other files.

To work in the Rive Editor instead: open `StreakFlight.rev` there, or run `rive push` here, which puts
the project in the Rive account as a file (and `rive pull` brings the Editor's changes back). The CLI
wrote the `.rev` and read it back into an identical project; nobody has opened it in the Editor yet.

## In the app

`example/streak-flight.tsx`:

```tsx
<View style={{ flex: 1, backgroundColor: "#100E33" }}>
  <StreakFlight onCompleted={() => setLanded(true)} />
  {landed ? <DayStreakResult /> : null}
</View>
```

It fills its parent and covers it (cropped at the sides on a tall phone; the horse is in the middle). It
takes off by itself 0.4 s after the file is there, flies one loop and leaves: 4.5 s. `flyFor={null}` with
`ref.finish()` lets the app decide when. With Reduce Motion, or if the file does not play, it draws
nothing and says `onCompleted` at once. The file has no sound and no haptics: the takeoff is 0.45 s
after `startFlight`, the final launch 0.2 s after `finishFlight`.

## Files

| | |
| --- | --- |
| `scene.rml` | The main artboard: the horse, the rig, the timelines, the state machine, the view model. |
| `scenery.rml` | The components: stars, clouds, speed lines, embers, sparkles, dust. |
| `rive.yaml` | The project: both files are one document; the output goes to `assets/rive`. |
| `StreakFlight.rev` | The same document for the Rive Editor. |
| `art/` | The drawing the paths come from, and its note. The layered originals are in `assets/animation/Ucus-SVG`. |
| `tools/weights.py` | The table of bone weights. |
| `tools/flight_check.py` | The measurements above. |
| `preview/` | `record.sh` and what it writes. |
| `example/streak-flight.tsx` | The React Native component. |
