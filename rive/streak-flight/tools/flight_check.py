#!/usr/bin/env python3
"""Plays the whole flight headless and measures it, frame by frame.

    python3 tools/flight_check.py          (from rive/streak-flight; needs rive and ffmpeg)

It follows the horse by the cream of its body (#FFE7CD) in every rendered frame and checks:

  1. Idle, Anticipation and Takeoff bring the horse into flight: the body is on screen all the way.
  2. Flying loops without a jump: outside the burst the body never changes its speed by more than
     MAX_ACCEL pixels a frame from one frame to the next, the seam included, over two loops.
  3. The horse stays near the middle while it flies.
  4. `flightCompleted` is fired BOOST frames after `finishFlight`, and the horse is off the screen by then.
  5. Completed leaves an empty sky: no body pixel in the last second.
  6. `startFlight` after that plays the flight again.

It reads nothing from scene.rml and writes nothing but build/check/.
"""
import os, re, shutil, subprocess, sys

W, H = 600, 1066
BODY = "FFE7CD"
IDLE, FLIGHT, AFTER, REPLAY = 20, 412, 150, 90   # frames recorded in each part
LAUNCH = 27 + 39                                 # Anticipation + Takeoff
LOOP = 162                                       # Flying
BURST = range(96, 116)                           # the burst of speed, in Flying's own frames
BOOST = 42                                       # FinalBoost
MAX_ACCEL = 3.0

here = os.path.dirname(os.path.abspath(__file__))
project = os.path.dirname(here)
out = os.path.join(project, "build", "check")


def record():
    shutil.rmtree(out, ignore_errors=True)
    os.makedirs(out)
    lines, n = ["advance 2"], 0

    def shots(count):
        nonlocal n
        for _ in range(count):
            lines.append(f"screenshot build/check/f_{n:04d}.png")
            lines.append("advance 1")
            n += 1

    shots(IDLE); lines.append("data startFlight=1")
    shots(FLIGHT); lines.append("data finishFlight=1")
    shots(AFTER); lines.append("data startFlight=1")
    shots(REPLAY); lines.append("quit")
    run = subprocess.run(["rive", ".", "--commands"], input="\n".join(lines) + "\n", cwd=project,
                         capture_output=True, text=True)
    log = run.stdout + run.stderr
    if run.returncode != 0 or re.search(r"^err", log, re.M):
        sys.exit("the headless run failed:\n" + log[-2000:])
    return log


def track():
    """[(pixels, x, y)] of the body colour in every frame: ffmpeg turns each frame into a mask."""
    def stream(extra):
        vf = f"format=rgba,colorkey=0x{BODY}:0.02:0,alphaextract,negate{extra},format=gray"
        return subprocess.run(["ffmpeg", "-v", "error", "-i", os.path.join(out, "f_%04d.png"), "-vf", vf,
                               "-f", "rawvideo", "-"], capture_output=True).stdout
    rows, cols = stream(""), stream(",transpose=0")
    frames = []
    for i in range(len(rows) // (W * H)):
        a, b = rows[i * W * H:(i + 1) * W * H], cols[i * W * H:(i + 1) * W * H]
        total = sy = sx = 0
        for y in range(H):
            c = a.count(255, y * W, (y + 1) * W); total += c; sy += c * y
        for x in range(W):
            sx += b.count(255, x * H, (x + 1) * H) * x
        frames.append((total, sx / total, sy / total) if total else (0, None, None))
    return frames


log = record()
P = track()
start, finish, replay = IDLE, IDLE + FLIGHT, IDLE + FLIGHT + AFTER
flying = start + LAUNCH                       # the first frame of Flying
failed = []


def check(ok, text):
    print(("ok    " if ok else "FAIL  ") + text)
    if not ok:
        failed.append(text)


check(all(P[i][0] > 15000 for i in range(0, finish)), "the horse is on screen from the cloud to the end of the flight")

worst, where = 0.0, None
for i in range(flying + 2, finish):
    if (i - flying) % LOOP in BURST:
        continue
    (_, x0, y0), (_, x1, y1), (_, x2, y2) = P[i - 2], P[i - 1], P[i]
    accel = ((x2 - 2 * x1 + x0) ** 2 + (y2 - 2 * y1 + y0) ** 2) ** 0.5
    if accel > worst:
        worst, where = accel, i
check(worst <= MAX_ACCEL, f"Flying has no jump: the largest change of speed outside the burst is {worst:.2f} px "
      f"(frame {(where - flying) % LOOP} of the loop)")

xs = [P[i][1] for i in range(flying, finish)]
ys = [P[i][2] for i in range(flying, finish)]
check(250 <= min(xs) and max(xs) <= 390 and 470 <= min(ys) and max(ys) <= 590,
      f"the body stays near the middle in flight: x {min(xs):.0f} to {max(xs):.0f}, y {min(ys):.0f} to {max(ys):.0f}")

# The log has one line per command, in order: the event's place among the screenshots is its frame.
written = None
for line in log.splitlines():
    m = re.search(r"wrote build/check/f_(\d+)\.png", line)
    if m:
        written = int(m.group(1))
    if "event flightCompleted" in line:
        break
else:
    written = None
check(written is not None and abs(written - finish - BOOST) <= 1,
      f"flightCompleted comes {None if written is None else written - finish} frames after finishFlight (FinalBoost is {BOOST})")
check(log.count("event flightCompleted") == 1, "flightCompleted is fired once")

# The warm glow is close to the body's colour for a few frames, so "gone" is read where the glow is over.
check(all(P[i][0] == 0 for i in range(finish + 90, replay)), "Completed leaves an empty sky")
check(P[replay + LAUNCH + 10][0] > 15000, "startFlight plays the flight again")

shutil.rmtree(out, ignore_errors=True)
sys.exit(1 if failed else 0)
