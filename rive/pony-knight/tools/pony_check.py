#!/usr/bin/env python3
"""What the pony and the knight do on every frame, measured from rendered frames.

The scene is played headless (`rive . --commands`), every frame is written as a png, and the parts are
found by their colours on the #1D1D1D a headless run paints behind the drawing.

    python3 tools/pony_check.py            the story (`playStory`)
    python3 tools/pony_check.py --tap      a tap at rest: on the pony, on the knight, beside them, three in a row
    python3 tools/pony_check.py --taps     the story with a tap on eighteen different frames
    python3 tools/pony_check.py --off      `isActive` false and true again: in the story, in the tap reaction,
                                           six times in a row; taps and `playStory` while it is false
    python3 tools/pony_check.py --idle     90 s that nobody touches: when the stories start, what the idle does
    python3 tools/pony_check.py --extras   `blink`, `earFlick`, `tailSwish`, `showGround`
    python3 tools/pony_check.py --all      all of the above
    python3 tools/pony_check.py --keep     keep the frames in build/qc/<run>/

What it checks:
  - the knight: every pixel of it outside the 48 px box around its eye is the same on every frame
  - the knight's eye: it is the drawn eye, the wink, or the two or three frames of squeeze between them
    (a tap or `isActive` false that lands on the wink opens the eye over its own blend, 150 or 300 ms);
    how many winks there are and when; never more eye than the drawn one (both at once would be more)
  - the hooves and the lower legs do not change by one pixel
  - the gap between the two noses, on every frame (at rest 10.5 px; never under 3)
  - the pony's nose never moves more than 17 px in one frame, also across a tap or `isActive` (the first
    frame of the recoil is 16.1 px, the fastest thing it does; a missing blend would be 30 to 45)
  - when a performance is over, every pixel outside the barrel is the pixel of the pose at rest (the
    barrel breathes all the time, so it is left out of that comparison)
  - the three Solos in scene.rml hold the alternates, so two eye states can never be drawn together

A headless run steps time for every command it is sent, not only for `advance`: one frame for a `data`
line, three for a `pointer click`. A device does not do that. So the one step that spans such a command
is allowed that many frames' worth of movement. The first screenshot of a run is drawn a hair differently
from all the others (edges, by up to 2 in 255), so it is thrown away.

Needs `rive` and `ffmpeg` on the path. Nothing is written outside build/.
"""
import math
import os
import re
import shutil
import subprocess
import sys

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(HERE, "build", "qc")

SIZE = 1254
BG = bytes((0x1D, 0x1D, 0x1D))
PEACH = bytes((0xFF, 0xC4, 0x92))       # the pony's muzzle
WHITE = bytes((0xFF, 0xFE, 0xFB))       # the white of the pony's eye
KNIGHT_EYE = bytes((0xA3, 0x6A, 0x23))  # the knight's eye and its wink

# name: x, y, width, height on the artboard
KNIGHT = (660, 345, 434, 640)       # all of the knight
EYE_BOX = (780, 496, 48, 48)        # the knight's eye, open or winking
HOOVES = (198, 920, 345, 65)        # the four hooves and the lower legs (the tail swings down to y 905)
NOSE = (600, 520, 130, 200)         # where the two noses meet
MUZZLE = (470, 440, 260, 360)       # where the pony's muzzle can be
EYE_WHITE = (410, 450, 220, 240)    # where the white of the pony's eye can be
EAR = (330, 430, 100, 110)          # the ear, while the head is at rest
TAIL = (40, 600, 182, 330)          # the tail, left of the barrel
BARREL = (222, 712, 270, 175)       # what the breath changes, with a margin
GROUND = (200, 984, 800, 16)        # a piece of the ground line

MIN_GAP = 3.0           # px between the noses
MAX_STEP = 17.0         # px a frame, the pony's nose (the first frame of the recoil is the fastest: 16.1)
CLICK_STEPS = 3         # frames a headless `pointer click` steps by itself
DATA_STEPS = 1          # frames a headless `data` line steps by itself

STORY = 360             # frames
TAP = 132
WINK_AT = 187           # the story's frame on which the knight's wink is first drawn
TAP_WINK_AT = 22        # the same in the tap reaction


class Report:
    def __init__(self):
        self.failed = 0

    def line(self, ok, text):
        if not ok:
            self.failed += 1
        print(("  ok    " if ok else "  FAIL  ") + text)

    def note(self, text):
        print("        " + text)


# ---------------------------------------------------------------- rendering

def render(name, script):
    """Play `script`: command lines, "shot" (write the next frame) and "skip" (a screenshot that is thrown
    away). Returns the frame folder and, for every shot, how many frames the run had stepped by then."""
    folder = os.path.join(OUT, name)
    shutil.rmtree(folder, ignore_errors=True)
    os.makedirs(folder)
    lines, ticks, tick = [], [], 0
    for line in script:
        if line == "shot":
            lines.append(f"screenshot {folder}/f{len(ticks):04d}.png")
            ticks.append(tick)
        elif line == "skip":
            lines.append(f"screenshot {folder}/skip.png")
        else:
            lines.append(line)
            if line.startswith("advance "):
                tick += int(line.split()[1])
            elif line.startswith("data "):
                tick += DATA_STEPS
            elif line.startswith("pointer click"):
                tick += CLICK_STEPS
    lines.append("quit")
    done = subprocess.run(["rive", ".", "--commands"], cwd=HERE, input="\n".join(lines) + "\n",
                          capture_output=True, text=True)
    errors = [l for l in done.stdout.splitlines() if l.startswith("err")]
    if done.returncode != 0 or errors:
        sys.exit(f"rive failed: {errors or done.stderr[-400:]}")
    return folder, ticks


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


def whole(folder, shot):
    """One frame, all of it, as raw rgb."""
    done = subprocess.run(["ffmpeg", "-loglevel", "error", "-i", os.path.join(folder, f"f{shot:04d}.png"),
                           "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], capture_output=True, check=True)
    return done.stdout


def frames(n, every=1):
    out = []
    for _ in range(n):
        out += [f"advance {every}", "shot"]
    return out


START = ["advance 1", "skip"] + frames(29)      # 29 frames of the pose at rest; shot 0 is the reference


# ---------------------------------------------------------------- measuring

def strength(p):
    return abs(p[0] - 29) + abs(p[1] - 29) + abs(p[2] - 29)


class Knight:
    """The knight's own pixels, found once on the frame at rest: everything joined to its base."""

    def __init__(self, first):
        x0, y0, w, h = KNIGHT
        seen = bytearray(w * h)
        stack = [(866 - x0, 900 - y0)]
        while stack:
            x, y = stack.pop()
            if not (0 <= x < w and 0 <= y < h) or seen[y * w + x]:
                continue
            if first[(y * w + x) * 3:(y * w + x) * 3 + 3] == BG:
                continue
            seen[y * w + x] = 1
            stack += [(x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)]
        self.count = sum(seen)
        ex, ey, ew, eh = EYE_BOX
        self.spans = []     # (byte offset, byte length) of every run of knight pixels outside the eye box
        for y in range(h):
            row = seen[y * w:(y + 1) * w]
            if y0 + y in range(ey, ey + eh):
                for x in range(ex - x0, ex - x0 + ew):
                    row[x] = 0
            x = 0
            while True:
                a = row.find(1, x)
                if a == -1:
                    break
                b = row.find(0, a)
                b = w if b == -1 else b
                self.spans.append(((y * w + a) * 3, (b - a) * 3))
                x = b
        # the left edge of the knight on every row of the window where the noses meet: the first pixel
        # that is at least half knight
        # (`edge` is its first pixel at all: left of that, whatever is drawn is the pony)
        nx, ny, nw, nh = NOSE
        self.left, self.edge = {}, {}
        for y in range(ny, ny + nh):
            for x in range(max(nx, x0), nx + nw):
                i = ((y - y0) * w + (x - x0))
                if seen[i]:
                    self.edge.setdefault(y, x)
                    if strength(first[i * 3:i * 3 + 3]) > 302:
                        self.left[y] = x
                        break
        self.first = first

    def changed(self, frame):
        first = self.first
        return sum(1 for o, n in self.spans if frame[o:o + n] != first[o:o + n])

    def eye(self, frame):
        x0, y0, w, _ = KNIGHT
        ex, ey, ew, eh = EYE_BOX
        return b"".join(frame[((y - y0) * w + ex - x0) * 3:((y - y0) * w + ex - x0 + ew) * 3] for y in range(ey, ey + eh))


def nose_gap(knight, frame):
    """The clear distance between the pony and the knight in the NOSE window, or None when it is over 14 px."""
    nx, ny, nw, nh = NOSE
    tip = min(knight.left.values())
    pony = []
    for y in range(ny, ny + nh):
        end = knight.edge.get(y, nx + nw) - nx
        row = frame[(y - ny) * nw * 3:((y - ny) * nw + end) * 3]
        x = (len(row.rstrip(b"\x1d")) - 1) // 3
        while x >= 0 and strength(row[x * 3:x * 3 + 3]) <= 255:
            x -= 1
        if x >= 0 and nx + x >= tip - 16:
            pony.append((nx + x, y))
    if not pony:
        return None
    best = 99.0
    for ky, kx in knight.left.items():
        if kx > tip + 16:
            continue
        for px, py in pony:
            d = math.hypot(max(kx - px - 1, 0), max(abs(ky - py) - 1, 0))
            if d < best:
                best = d
    return best if best <= 14 else None


def muzzle(frame):
    """The middle of the pony's muzzle: (x, y), from the first and last peach pixel of every row."""
    mx, my, mw, mh = MUZZLE
    sw = sx = sy = 0.0
    for y in range(mh):
        row = frame[y * mw * 3:(y + 1) * mw * 3]
        a = row.find(PEACH)
        while a != -1 and a % 3:
            a = row.find(PEACH, a + 1)
        if a == -1:
            continue
        b = row.rfind(PEACH)
        while b % 3:
            b = row.rfind(PEACH, 0, b + 2)
        n = (b - a) // 3 + 1
        sw += n
        sx += n * (a + b) / 6.0
        sy += n * y
    if sw < 200:
        return None
    return (mx + sx / sw + 0.5, my + sy / sw + 0.5)


class Run:
    """Everything measured on one run, a list a frame."""

    def __init__(self, name, script, keep, wink=None):
        self.folder, self.ticks = render(name, script)
        regions = {"knight": KNIGHT, "hooves": HOOVES, "nose": NOSE, "muzzle": MUZZLE, "white": EYE_WHITE,
                   "ear": EAR, "tail": TAIL, "ground": GROUND}
        files = crops(self.folder, regions)
        handles = {n: open(f, "rb") for n, f in files.items()}
        sizes = {n: regions[n][2] * regions[n][3] * 3 for n in regions}
        self.knight_changed, self.eye, self.eye_amount = [], [], []
        self.hooves_changed, self.gap, self.muzzle, self.white = [], [], [], []
        self.ear_moved, self.tail_moved, self.ground = [], [], []
        knight = first = None
        for _ in self.ticks:
            data = {n: handles[n].read(sizes[n]) for n in regions}
            if knight is None:
                knight = Knight(data["knight"])
                first = data
                self.open_eye = knight.eye(data["knight"])
                self.open_amount = self.open_eye.count(KNIGHT_EYE)
            self.knight_changed.append(knight.changed(data["knight"]))
            eye = knight.eye(data["knight"])
            self.eye.append("open" if eye == self.open_eye else "wink" if eye == wink else "between")
            self.eye_amount.append(eye.count(KNIGHT_EYE))
            self.last_eye = eye
            self.hooves_changed.append(data["hooves"] != first["hooves"])
            self.gap.append(nose_gap(knight, data["nose"]))
            self.muzzle.append(muzzle(data["muzzle"]))
            self.white.append(data["white"].count(WHITE))
            self.ear_moved.append(data["ear"] != first["ear"])
            self.tail_moved.append(data["tail"] != first["tail"])
            self.ground.append(data["ground"] != first["ground"])
        for h in handles.values():
            h.close()
        for f in files.values():
            os.remove(f)
        self.keep = keep
        self.knight_pixels = knight.count

    def shot_at(self, tick):
        """The first shot taken on or after `tick`."""
        return next(i for i, t in enumerate(self.ticks) if t >= tick)

    def spans(self, flags):
        """[(first shot, last shot)] of every run of true values."""
        out, start = [], None
        for i, f in enumerate(flags):
            if f and start is None:
                start = i
            if not f and start is not None:
                out.append((start, i - 1))
                start = None
        if start is not None:
            out.append((start, len(flags) - 1))
        return out

    def winks(self):
        return self.spans([e == "wink" for e in self.eye])

    def at_rest(self, shot):
        """How many pixels outside the barrel differ between `shot` and shot 0, and by how much at most."""
        a, b = whole(self.folder, 0), whole(self.folder, shot)
        bx, by, bw, bh = BARREL
        count = worst = 0
        for y in range(SIZE):
            ra, rb = a[y * SIZE * 3:(y + 1) * SIZE * 3], b[y * SIZE * 3:(y + 1) * SIZE * 3]
            if ra == rb:
                continue
            for x in range(SIZE):
                if by <= y < by + bh and bx <= x < bx + bw:
                    continue
                p, q = ra[x * 3:x * 3 + 3], rb[x * 3:x * 3 + 3]
                if p != q:
                    count += 1
                    worst = max(worst, max(abs(p[i] - q[i]) for i in range(3)))
        return count, worst

    def done(self):
        if not self.keep:
            shutil.rmtree(self.folder)


def wink_picture():
    """The 48 px box around the knight's eye while it winks, from frame 195 of the story."""
    folder, _ = render("wink", ["advance 1", "skip", "advance 1", "shot", "data playStory=1", "advance 195", "shot"])
    files = crops(folder, {"knight": KNIGHT})
    size = KNIGHT[2] * KNIGHT[3] * 3
    with open(files["knight"], "rb") as f:
        knight = Knight(f.read(size))
        eye = knight.eye(f.read(size))
    shutil.rmtree(folder)
    if eye == knight.open_eye if hasattr(knight, "open_eye") else False:
        sys.exit("the knight does not wink on frame 195 of the story")
    return eye


# ---------------------------------------------------------------- the checks every run shares

def common(report, run, cuts=None, gap=True, between=4):
    """`cuts`: {shot: frames a command stepped just before that shot was drawn}. `between`: how many
    frames in a row the knight's eye may be neither the drawn eye nor the wink."""
    cuts = cuts or {}
    bad = [i for i, c in enumerate(run.knight_changed) if c]
    report.line(not bad, f"the knight ({run.knight_pixels} px, without its eye) is the same on every frame"
                + (f" (changes on {len(bad)} frames, first {bad[:6]})" if bad else ""))
    more = [i for i, a in enumerate(run.eye_amount) if a > run.open_amount]
    report.line(not more, f"never more of the knight's eye than the drawn one ({run.open_amount} px)"
                + (f" (more on {more[:6]})" if more else ""))
    spans = run.spans([e == "between" for e in run.eye])
    longest = max((run.ticks[b] - run.ticks[a] + 1 for a, b in spans), default=0)
    report.line(longest <= between, f"between the eye and the wink: {longest} frames at most (limit {between})")
    bad = [i for i, c in enumerate(run.hooves_changed) if c]
    report.line(not bad, "the hooves and the lower legs are the same on every frame"
                + (f" (change on {len(bad)} frames, first {bad[:6]})" if bad else ""))
    if gap:
        gaps = [(g, i) for i, g in enumerate(run.gap) if g is not None]
        if gaps:
            least, where = min(gaps)
            report.line(least >= MIN_GAP, f"the noses: {run.gap[0]:.1f} px apart at rest, {least:.1f} px at the closest "
                        f"(shot {where}); never under {MIN_GAP:g}")
        else:
            report.line(False, "the noses are never near each other: the window is wrong")
    hidden = [i for i, m in enumerate(run.muzzle) if m is None]
    report.line(not hidden, "the pony's muzzle is found on every frame" + (f" (not on {hidden[:6]})" if hidden else ""))
    steps = [(math.hypot(b[0] - a[0], b[1] - a[1]) / (run.ticks[i + 1] - run.ticks[i]), i + 1)
             for i, (a, b) in enumerate(zip(run.muzzle, run.muzzle[1:])) if a and b]
    biggest = max(steps)
    report.line(biggest[0] <= MAX_STEP, f"the nose moves {biggest[0]:.2f} px a frame at most (shot {biggest[1]}; limit {MAX_STEP:g})")


def rest(report, run, shot, what):
    count, worst = run.at_rest(shot)
    report.line(count == 0, f"{what}: outside the barrel " + ("every pixel is the pose at rest" if count == 0
                else f"{count} pixels differ from the pose at rest, by up to {worst}"))
    a, b = run.muzzle[0], run.muzzle[shot]
    report.line(b is not None and math.hypot(a[0] - b[0], a[1] - b[1]) < 0.05, "and the nose is where it started")


def seconds(tick):
    return f"{tick / 60:.2f} s"


# ---------------------------------------------------------------- the runs

def story(report, keep, wink):
    print("the story (`playStory`)")
    run = Run("story", START + ["data playStory=1"] + frames(430), keep, wink)
    t0 = run.ticks[28] + DATA_STEPS             # the frame the trigger is taken on
    f = lambda shot: run.ticks[shot] - t0       # the story's frame of a shot
    common(report, run)
    winks = run.winks()
    report.line(len(winks) == 1, f"the knight winks once: frames {[(f(a), f(b)) for a, b in winks]} of the story "
                f"(the brief: 187 to 202)")
    if len(winks) == 1:
        a, b = winks[0]
        report.line(abs(f(a) - 187) <= 2 and abs(f(b) - 201) <= 2, f"the wink is drawn for {b - a + 1} frames, {(b - a + 1) / 60:.2f} s")
        report.line(all(run.white[i] > 0 for i in range(a - 30, b + 6)), "the pony's eye is open from 0.5 s before the wink to its end")
        report.line(all(run.muzzle[i] and math.hypot(run.muzzle[i][0] - run.muzzle[a][0], run.muzzle[i][1] - run.muzzle[a][1]) < 0.5
                        for i in range(a, b + 1)), "the pony does not move while the knight winks")
        recoil = next(i for i in range(b, len(run.muzzle)) if run.muzzle[i][0] < run.muzzle[b][0] - 3)
        report.note(f"the pony recoils from frame {f(recoil)}: {(f(recoil) - f(b)) / 60:.2f} s after the eye is back")
        back = min(m[0] for m in run.muzzle) - run.muzzle[0][0]
        report.note(f"the nose goes back {-back:.1f} px at most")
    closed = run.spans([w == 0 for w in run.white])
    report.line(len(closed) == 2, f"the pony's eye is closed twice: frames {[(f(a), f(b)) for a, b in closed]} "
                f"(the blink 133 to 143, the happy eye 272 to 299)")
    report.line(run.eye[0] == "open" and all(e == "open" for e in run.eye[run.shot_at(t0 + 210):]),
                "the knight's own eye is drawn before the wink and from frame 210 on")
    rest(report, run, run.shot_at(t0 + STORY + 6), f"frame {STORY + 6}, the story is over")
    run.done()


def tap(report, keep, wink):
    for where, at in (("the pony", "400,800"), ("the knight", "866,900"), ("the pony's head", "500,600")):
        print(f"a tap on {where} at rest")
        run = Run("tap", START + [f"pointer click@{at}"] + frames(200), keep, wink)
        t0 = run.ticks[28] + CLICK_STEPS
        common(report, run, {29: CLICK_STEPS})
        winks = run.winks()
        report.line(len(winks) == 1, f"the knight winks once: frames {[(run.ticks[a] - t0, run.ticks[b] - t0) for a, b in winks]} "
                    f"of the reaction")
        report.line(min(run.white) > 0, "the pony's eye stays open")
        if len(winks) == 1:
            a, b = winks[0]
            away = [run.white[i] for i in range(a, b + 1)]
            report.note(f"the white of the pony's eye during the wink: {min(away)} to {max(away)} px ({run.white[0]} at rest)")
        rest(report, run, run.shot_at(t0 + TAP + 6), f"frame {TAP + 6}, the reaction is over")
        run.done()
    print("a tap beside them (150, 450) at rest")
    run = Run("tap", START + ["pointer click@150,450"] + frames(120), keep, wink)
    common(report, run, {29: CLICK_STEPS})
    report.line(not run.winks() and all(math.hypot(m[0] - run.muzzle[0][0], m[1] - run.muzzle[0][1]) < 0.05 for m in run.muzzle),
                "nothing happens: no wink, the head does not move")
    run.done()
    print("three taps, 20 frames apart, at rest, and one more 10 frames before the reaction ends")
    run = Run("tap", START + ["pointer click@400,800"] + frames(20) + ["pointer click@866,900"] + frames(20)
              + ["pointer click@400,800"] + frames(72) + ["data onTap=1"] + frames(160), keep, wink)
    common(report, run, {29: CLICK_STEPS, 49: CLICK_STEPS, 69: CLICK_STEPS, 141: DATA_STEPS})
    report.line(len(run.winks()) == 1, f"one reaction only: the knight winks {len(run.winks())} time(s)")
    rest(report, run, run.shot_at(run.ticks[28] + CLICK_STEPS + TAP + 6 + 2 * CLICK_STEPS + DATA_STEPS), "after the reaction")
    run.done()


def taps(report, keep, wink):
    for at in (2, 8, 20, 60, 90, 108, 136, 170, 186, 190, 196, 204, 214, 222, 240, 262, 286, 330):
        print(f"a tap on frame {at} of the story")
        run = Run("taps", START + ["data playStory=1"] + frames(at) + ["data onTap=1"] + frames(150 + 60), keep, wink)
        tap_shot = 29 + at
        t1 = run.ticks[tap_shot - 1] + DATA_STEPS
        # a tap on the knight's own wink: its eye opens over the 150 ms of the blend, not in three frames
        common(report, run, {tap_shot: DATA_STEPS}, between=11)
        winks = run.winks()
        after = [(a, b) for a, b in winks if a >= tap_shot]
        report.line(len(after) == 1 and abs(run.ticks[after[0][0]] - t1 - TAP_WINK_AT) <= 2,
                    f"the reaction plays: the knight winks at the player on frames "
                    f"{[(run.ticks[a] - t1, run.ticks[b] - t1) for a, b in after]} after the tap"
                    + (f"; {len(winks) - len(after)} wink(s) of the story before it" if len(winks) > len(after) else ""))
        rest(report, run, run.shot_at(t1 + TAP + 6), f"{TAP + 6} frames after the tap")
        report.line(all(e == "open" for e in run.eye[run.shot_at(t1 + 50):]) and not any(run.knight_changed),
                    "the story does not come back: the knight's eye stays open to the end")
        run.done()


def off(report, keep, wink):
    def still(run, a, b):
        """Whether shots a..b are all the pose at rest (compared with the frame `isActive` false gives from the start)."""
        return all(run.muzzle[i] and math.hypot(run.muzzle[i][0] - run.muzzle[0][0], run.muzzle[i][1] - run.muzzle[0][1]) < 0.05
                   and run.eye[i] == "open" and not run.ear_moved[i] and not run.tail_moved[i]
                   and run.white[i] == run.white[0] for i in range(a, b + 1))

    for name, start, at in (("the story", "data playStory=1", 222), ("the story", "data playStory=1", 195),
                            ("the story", "data playStory=1", 100), ("the tap reaction", "data onTap=1", 30)):
        print(f"`isActive` false on frame {at} of {name}, true again 2 s later")
        run = Run("off", START + [start] + frames(at) + ["data isActive=false"] + frames(120)
                  + ["data isActive=true"] + frames(240), keep, wink)
        off_shot = 29 + at
        # `isActive` false on the knight's wink: its eye opens over the 300 ms of that blend
        common(report, run, {off_shot: DATA_STEPS, off_shot + 120: DATA_STEPS}, between=19)
        report.line(still(run, off_shot + 24, off_shot + 119), "0.4 s later the two are in the pose at rest and nothing moves")
        count, worst = run.at_rest(off_shot + 60)
        report.line(count == 0, "outside the barrel every pixel is the pose at rest" if count == 0
                    else f"{count} pixels differ from the pose at rest, by up to {worst}")
        report.line(still(run, off_shot + 120, off_shot + 120 + 170), "true again: nothing is caught up on, the 3 s after it are quiet")
        run.done()

    print("false while a tap and `playStory` arrive, then true")
    run = Run("off", START + ["data isActive=false"] + frames(30) + ["pointer click@400,800"] + frames(30)
              + ["data playStory=1"] + frames(30) + ["data onTap=1"] + frames(30) + ["data isActive=true"] + frames(170), keep, wink)
    common(report, run)
    report.line(still(run, 29, len(run.ticks) - 1), "nothing plays, neither while it is false nor after")
    run.done()

    print("false and true six times in a row (on the tap reaction, 3 to 60 frames apart), then a tap")
    script = START + ["data onTap=1"] + frames(20)
    for gap_off, gap_on in ((3, 3), (10, 5), (60, 30), (1, 1), (24, 2), (40, 40)):
        script += ["data isActive=false"] + frames(gap_off) + ["data isActive=true"] + frames(gap_on)
    shots_before = (len([s for s in script if s == "shot"]))
    script += frames(60) + ["pointer click@400,800"] + frames(200)
    run = Run("off", script, keep, wink)
    common(report, run)
    report.line(still(run, shots_before + 20, shots_before + 59), "after the last one the two are at rest")
    winks = [w for w in run.winks() if w[0] >= shots_before + 60]
    report.line(len(winks) == 1, f"the tap after it plays the reaction: {len(winks)} wink(s)")
    rest(report, run, len(run.ticks) - 40, "and it ends")
    run.done()


def idle(report, keep, wink):
    total, every = 90, 3
    print(f"{total} s that nobody touches (a frame in {every})")
    run = Run("idle", ["advance 1", "skip", "advance 1", "shot"] + frames(total * 60 // every, every), keep, wink)
    common(report, run)
    starts = []
    for a, b in run.winks():
        starts.append(run.ticks[a] - WINK_AT)
    report.line(bool(starts), f"the story starts by itself at about {', '.join(seconds(s) for s in starts) or 'never'}")
    if starts:
        report.line(12 * 60 - every <= starts[0] <= 20 * 60 + every, f"the first one {seconds(starts[0])} after the start (12 to 20)")
        for a, b in zip(starts, starts[1:]):
            wait = b - a - STORY
            report.line(12 * 60 - every <= wait <= 20 * 60 + every, f"the next one {seconds(wait)} after the one before it ended (12 to 20)")
    in_story = lambda t: any(s - 20 <= t <= s + STORY + 6 for s in starts)
    report.line(all(e == "open" for e, t in zip(run.eye, run.ticks) if not in_story(t)), "outside the stories the knight never blinks")
    report.line(all(math.hypot(m[0] - run.muzzle[0][0], m[1] - run.muzzle[0][1]) < 0.05
                    for m, t in zip(run.muzzle, run.ticks) if not in_story(t)), "outside the stories the head does not move")
    for name, flags in (("blinks", [w == 0 for w in run.white]), ("ear flicks", run.ear_moved), ("tail swishes", run.tail_moved)):
        times = [run.ticks[a] for a, b in run.spans(flags) if not in_story(run.ticks[a])]
        report.line(len(times) >= 3, f"{len(times)} {name} outside the stories, at " + ", ".join(f"{t / 60:.1f}" for t in times) + " s")
    run.done()


def extras(report, keep, wink):
    for trigger, flags, what in (("blink", "white", "the pony's eye closes"), ("earFlick", "ear_moved", "the ear moves"),
                                 ("tailSwish", "tail_moved", "the tail moves")):
        print(f"`{trigger}` at rest")
        run = Run("extras", START + [f"data {trigger}=1"] + frames(120), keep, wink)
        common(report, run)
        values = getattr(run, flags)
        hit = [w == 0 for w in values] if flags == "white" else values
        spans = [s for s in run.spans(hit) if s[0] >= 29]
        report.line(len(spans) >= 1 and spans[0][0] < 29 + 12, f"{what}: shots {spans[:3]} (the trigger is sent before shot 29)")
        rest(report, run, len(run.ticks) - 1, "2 s later")
        run.done()
    print("`showGround` true, then false")
    run = Run("extras", START + ["data showGround=true"] + frames(20) + ["data showGround=false"] + frames(30), keep, wink)
    # it fades over 150 ms, nine frames
    report.line(not any(run.ground[:29]) and all(run.ground[29:49]) and not any(run.ground[49 + 10:]),
                "the ground line is hidden, shown while it is true, hidden again 150 ms after it is false")
    report.line(not any(run.hooves_changed[:29]) and not any(run.hooves_changed[49 + 10:]),
                "and the hooves are the same pixels before and after it")
    run.done()


def solos(report):
    print("scene.rml: the alternates are Solos")
    text = open(os.path.join(HERE, "scene.rml")).read()
    for solo, children in (("EyeSolo", ["Happy_Eye", "Blink", "Open"]), ("MouthSolo", ["Surprise", "Smile"]),
                           ("Knight_EyeSolo", ["Knight_Wink", "Knight_Eye"])):
        block = re.search(r'<Solo [^>]*name="%s"[^>]*>(.*?)</Solo>' % solo, text, re.S)
        found = re.findall(r'\n {20,24}<Node [^>]*name="(\w+)" id="0:\d+">', block.group(1)) if block else []
        found = [n for n in found if n in children]
        report.line(found == children, f"{solo} holds {', '.join(children)}: only one of them can be drawn")


def main():
    args = set(sys.argv[1:])
    keep = "--keep" in args
    everything = "--all" in args
    report = Report()
    solos(report)
    wink = wink_picture()
    if everything or not args - {"--keep"}:
        story(report, keep, wink)
    if everything or "--tap" in args:
        tap(report, keep, wink)
    if everything or "--taps" in args:
        taps(report, keep, wink)
    if everything or "--off" in args:
        off(report, keep, wink)
    if everything or "--idle" in args:
        idle(report, keep, wink)
    if everything or "--extras" in args:
        extras(report, keep, wink)
    print("all checks passed" if report.failed == 0 else f"{report.failed} checks FAILED")
    sys.exit(1 if report.failed else 0)


if __name__ == "__main__":
    main()
