#!/usr/bin/env python3
"""Where the knight is on every frame, measured from rendered frames.

The scene is played headless (`rive . --commands`), every frame is written as a png, and the knight is
found by its eye: the only A96C42 in the drawing, 13 px left of and 94 px above the knight's own point
(the bottom centre of the piece). The eye's edge pixels are weighed by how much eye they hold, so the
position is good to about 0.05 px.

    python3 tools/knight_check.py            the story (`playStory`)
    python3 tools/knight_check.py --move     the knight move alone (`playKnightMove`)
    python3 tools/knight_check.py --taps     the story with a tap at twelve moments, a triple tap, and a
                                             tap on the trip home followed by one when the hand is back
    python3 tools/knight_check.py --off      `isActive` false in the middle of the carry, then true
    python3 tools/knight_check.py --keep     keep the frames in build/qc/<run>/

What it checks:
  - the knight stands on c7 until the grip, on e6 after it is set down, on c7 again at the end,
    each within 0.1 px
  - it never moves more than 7 px in one frame (no jump), and its eye is never covered. With `isActive`
    false the knight is blended home in 300 ms, from wherever it is, like every other part (the app
    turns it false only when she cannot be seen): there the limit is 12 px
  - it is lifted 65 to 80 px
  - the rook, the two pawns, the far end of the board and the frame do not change by one pixel

A headless run steps time for every command it is sent, not only for `advance`: one frame for a `data`
line, three for a `pointer click` (measured: the knight is that many frames further on the next
screenshot). A device does not do that. So the one step that spans such a command is allowed that many
frames' worth of movement, and everything after a tap is that many frames early.

Needs `rive` and `ffmpeg` on the path. Nothing is written outside build/.
"""
import math
import os
import shutil
import subprocess
import sys

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(HERE, "build", "qc")

C7 = (859.05, 847.5)
E6 = (923.63, 868.5)
EYE = (0xA9, 0x6C, 0x42)        # the knight's eye
CREAM = (0xFF, 0xE8, 0xBE)      # the knight's body, around the eye
EYE_AT = (-13.0, -94.0)         # the eye, from the knight's point
TOLERANCE = 0.1                 # px, on a square
MAX_STEP = 7.0                  # px a frame
MAX_STEP_OFF = 12.0             # px a frame, while `isActive` false blends the knight home
CLICK_STEPS = 3                 # frames a headless `pointer click` steps by itself
DATA_STEPS = 1                  # frames a headless `data` line steps by itself

# name: x, y, width, height on the artboard. KNIGHT is where the knight can be; the others are parts of
# things that must not move, picked clear of the knight, its shadow, the hand and the rays.
KNIGHT = (760, 560, 280, 340)
STILL = {
    "frame, left bar": (160, 420, 40, 440),
    "frame, top bar": (250, 335, 310, 30),
    "rook, foot": (985, 800, 60, 68),
    "black pawn": (766, 850, 49, 90),
    "white pawn, foot": (888, 895, 52, 50),
    "board, far end": (1040, 880, 60, 80),
}


def render(name, script):
    """Play `script` (a list of command lines; "shot" writes the next frame) and return the frame folder."""
    folder = os.path.join(OUT, name)
    shutil.rmtree(folder, ignore_errors=True)
    os.makedirs(folder)
    lines, n = [], 0
    for line in script:
        if line == "shot":
            lines.append(f"screenshot {folder}/f{n:04d}.png")
            n += 1
        else:
            lines.append(line)
    lines.append("quit")
    done = subprocess.run(["rive", ".", "--commands"], cwd=HERE, input="\n".join(lines) + "\n",
                          capture_output=True, text=True)
    errors = [l for l in done.stdout.splitlines() if l.startswith("err")]
    if done.returncode != 0 or errors:
        sys.exit(f"rive failed: {errors or done.stderr[-400:]}")
    return folder, n


def crops(folder, regions):
    """One ffmpeg run: every region of every frame, as raw rgb, one file a region."""
    names = list(regions)
    split = "".join(f"[s{i}]" for i in range(len(names)))
    graph = f"[0:v]split={len(names)}{split};" + ";".join(
        f"[s{i}]crop={regions[n][2]}:{regions[n][3]}:{regions[n][0]}:{regions[n][1]}[o{i}]"
        for i, n in enumerate(names))
    command = ["ffmpeg", "-y", "-loglevel", "error", "-framerate", "60", "-i", os.path.join(folder, "f%04d.png"),
               "-filter_complex", graph]
    files = {}
    for i, n in enumerate(names):
        files[n] = os.path.join(folder, f"region{i}.raw")
        command += ["-map", f"[o{i}]", "-f", "rawvideo", "-pix_fmt", "rgb24", files[n]]
    subprocess.run(command, check=True)
    return files


def track(raw, region):
    """The knight's point on every frame: (x, y, how much eye was seen), or None where the eye is hidden."""
    x0, y0, w, h = region
    size = w * h * 3
    delta = tuple(e - c for e, c in zip(EYE, CREAM))
    dd = sum(d * d for d in delta)
    needle = bytes(EYE)
    out = []
    with open(raw, "rb") as f:
        while True:
            frame = f.read(size)
            if len(frame) < size:
                break
            core = []
            for y in range(h):
                row = frame[y * w * 3:(y + 1) * w * 3]
                i = row.find(needle)
                while i != -1:
                    if i % 3 == 0:
                        core.append((i // 3, y))
                    i = row.find(needle, i + 1)
            if len(core) < 8:
                out.append(None)
                continue
            mx = sorted(p[0] for p in core)[len(core) // 2]
            my = sorted(p[1] for p in core)[len(core) // 2]
            sw = sx = sy = 0.0
            for y in range(max(0, my - 7), min(h, my + 8)):
                for x in range(max(0, mx - 7), min(w, mx + 8)):
                    p = frame[(y * w + x) * 3:(y * w + x) * 3 + 3]
                    v = [p[k] - CREAM[k] for k in range(3)]
                    t = sum(v[k] * delta[k] for k in range(3)) / dd
                    off = math.sqrt(sum((v[k] - t * delta[k]) ** 2 for k in range(3)))
                    if off > 14 or t < 0.04:
                        continue
                    t = min(t, 1.0)
                    sw += t
                    sx += t * (x + 0.5)
                    sy += t * (y + 0.5)
            out.append((sx / sw + x0 - EYE_AT[0], sy / sw + y0 - EYE_AT[1], sw))
    return out


def still(raw, region):
    """How many frames differ from the second one, and by how much at most. (The first screenshot of a
    headless run is drawn a hair differently from all the others, by up to 3 in 255, so it is left out.)"""
    size = region[2] * region[3] * 3
    changed, worst = 0, 0
    with open(raw, "rb") as f:
        f.read(size)
        first = f.read(size)
        while True:
            frame = f.read(size)
            if len(frame) < size:
                break
            if frame != first:
                changed += 1
                worst = max(worst, max(abs(a - b) for a, b in zip(frame, first)))
    return changed, worst


def near(p, square):
    return p is not None and abs(p[0] - square[0]) <= TOLERANCE and abs(p[1] - square[1]) <= TOLERANCE


class Report:
    def __init__(self):
        self.failed = 0

    def line(self, ok, text):
        if not ok:
            self.failed += 1
        print(("  ok    " if ok else "  FAIL  ") + text)


def measure(name, script, keep):
    folder, n = render(name, script)
    regions = dict(STILL)
    regions["knight"] = KNIGHT
    files = crops(folder, regions)
    path = track(files["knight"], KNIGHT)
    stills = {r: still(files[r], STILL[r]) for r in STILL}
    if keep:
        for f in files.values():
            os.remove(f)
    else:
        shutil.rmtree(folder)
    return path, stills


def common(report, path, stills, cuts=None, limit=MAX_STEP):
    """`cuts`: {frame: frames a command stepped just before that frame was drawn}."""
    cuts = cuts or {}
    hidden = [i for i, p in enumerate(path) if p is None]
    report.line(not hidden, "the knight's eye is seen on every frame" + (f" (hidden on {hidden[:8]})" if hidden else ""))
    seen = [p for p in path if p is not None]
    full = seen[0][2]
    covered = [i for i, p in enumerate(path) if p is not None and abs(p[2] - full) > 0.05 * full]
    report.line(not covered, "nothing covers the knight's eye" + (f" (covered on {covered[:8]})" if covered else ""))
    steps = [(math.hypot(b[0] - a[0], b[1] - a[1]), i + 1) for i, (a, b) in enumerate(zip(path, path[1:]))
             if a is not None and b is not None]
    biggest = max(s for s in steps if s[1] not in cuts)
    report.line(biggest[0] <= limit, f"biggest move in one frame: {biggest[0]:.2f} px, on frame {biggest[1]} (limit {limit:g})")
    for frame, extra in sorted(cuts.items()):
        step = next((s[0] for s in steps if s[1] == frame), None)
        if step is not None:
            each = step / (1 + extra)
            report.line(each <= limit, f"across the command before frame {frame} ({1 + extra} frames in one): "
                                          f"{step:.2f} px, {each:.2f} px a frame")
    for r, (changed, worst) in stills.items():
        report.line(changed == 0, f"{r}: " + ("the same on every frame" if changed == 0 else f"changes on {changed} frames, by up to {worst}"))


def trip(report, path, start):
    """The checks of a full trip c7 -> e6 -> c7 that starts moving after frame `start`."""
    seen = [(i, p) for i, p in enumerate(path) if p is not None]
    first = seen[0][1]
    report.line(near(first, C7), f"at the start the knight is on c7: {first[0]:.2f}, {first[1]:.2f} (c7 is {C7[0]}, {C7[1]})")
    leaves = next((i for i, p in seen if not near(p, C7)), None)
    report.line(leaves is not None and leaves >= start, f"it does not move before the grip: first moves on frame {leaves}")
    on_e6 = [i for i, p in seen if near(p, E6)]
    report.line(bool(on_e6), "it reaches e6" + (f": frames {on_e6[0]} to {on_e6[-1]}" if on_e6 else ""))
    if on_e6:
        p = path[on_e6[len(on_e6) // 2]]
        report.line(True, f"on e6 it stands at {p[0]:.2f}, {p[1]:.2f} (e6 is {E6[0]}, {E6[1]})")
        back = next((i for i, q in seen if i > on_e6[-1] and near(q, C7)), None)
        report.line(back is not None, f"it is back on c7 from frame {back}")
        if back is not None:
            after = [q for i, q in seen if i >= back + 8]
            report.line(all(near(q, C7) for q in after), "and stays there to the end")
    top = min(p[1] for _, p in seen)
    lift = C7[1] - top
    report.line(65 <= lift <= 80, f"it is lifted {lift:.1f} px above c7 (65 to 80)")


def frames(n):
    out = []
    for _ in range(n):
        out += ["advance 1", "shot"]
    return out


def main():
    args = set(sys.argv[1:])
    keep = "--keep" in args
    report = Report()
    if "--taps" in args:
        # A tap on her face on a frame of the story. Before 108 the hand has not moved yet: the story is
        # called off and the knight only hops. From 108 on the hand finishes the trip.
        for at in (40, 100, 120, 150, 170, 200, 230, 255, 300, 395, 420, 450):
            print(f"tap on frame {at} of the story")
            script = ["advance 30", "shot", "data playStory=1"] + frames(at) + ["pointer click@420,600"] + frames(540 - at)
            path, stills = measure(f"tap{at}", script, keep)
            common(report, path, stills, {at + 1: CLICK_STEPS})
            if at < 108:
                far = max(math.hypot(p[0] - C7[0], p[1] - C7[1]) for p in path if p is not None)
                report.line(far <= 4.3, f"the story is called off, the knight only hops: {far:.2f} px at most")
                report.line(near(path[-1], C7), "it ends on c7")
            else:
                trip(report, path, 150)
        print("three taps, 20 frames apart, at rest")
        script = ["advance 30", "shot", "pointer click@420,600"] + frames(20) + ["pointer click@420,600"] + frames(20) \
            + ["pointer click@900,800"] + frames(260)
        path, stills = measure("taps3", script, keep)
        common(report, path, stills, {1: CLICK_STEPS, 21: CLICK_STEPS, 41: CLICK_STEPS})
        hops = sum(1 for a, b in zip(path, path[1:]) if a and b and near(a, C7) and not near(b, C7))
        report.line(hops == 2, f"one reaction only: the knight leaves c7 {hops} times (the hop and its 1 px bounce)")
        report.line(near(path[-1], C7), "it ends on c7")
        # Her face is still in the reaction (it started on frame 400) when the hand is home (frame 477):
        # the second tap must not make the hand play its own half of a reaction.
        print("a tap on frame 400 of the story, on the trip home, and one more on frame 500, when the hand is back")
        script = ["advance 30", "shot", "data playStory=1"] + frames(400) + ["pointer click@420,600"] + frames(100) \
            + ["pointer click@420,600"] + frames(200)
        path, stills = measure("tap400", script, keep)
        common(report, path, stills, {401: CLICK_STEPS, 501: CLICK_STEPS})
        trip(report, path, 150)
        home = next(i for i, p in enumerate(path) if i > 420 and near(p, C7))
        report.line(all(near(p, C7) for p in path[home + 8:]), f"home from frame {home}, and the second tap does not make it hop")
    elif "--off" in args:
        print("`isActive` false on frame 200 of the story, true again 2 s later")
        script = ["advance 30", "shot", "data playStory=1"] + frames(200) + ["data isActive=false"] + frames(120) \
            + ["data isActive=true"] + frames(300)
        path, stills = measure("off", script, keep)
        common(report, path, stills, {201: DATA_STEPS, 321: DATA_STEPS}, MAX_STEP_OFF)
        rest = [p for p in path[200 + 24:]]
        report.line(all(near(p, C7) for p in rest), "0.4 s after `isActive` goes false the knight is on c7 and stays there, also after it is true again")
    else:
        move = "--move" in args
        print("the knight move alone (`playKnightMove`)" if move else "the story (`playStory`)")
        script = ["advance 30", "shot", "data playKnightMove=1" if move else "data playStory=1"] + frames(400 if move else 520)
        path, stills = measure("move" if move else "story", script, keep)
        common(report, path, stills)
        trip(report, path, 40 if move else 150)
    print("all checks passed" if report.failed == 0 else f"{report.failed} checks FAILED")
    sys.exit(1 if report.failed else 0)


if __name__ == "__main__":
    main()
