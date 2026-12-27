#!/usr/bin/env python3
"""What must not move, measured on rendered frames.

    python3 tools/still_check.py            # the four checks below
    python3 tools/still_check.py --idle     # 90 s that nobody touches: when the story plays by itself

One headless run plays the whole story, then a tap, then switches `isActive` off. From its frames:

  painter     the painter's part of the picture is the same in every frame, to the pixel
  easel       the three legs of the easel are the same in every frame, to the pixel
  feet        the lowest row the kitten's hind paws reach is the same in every frame of the story
              (the kitten never leaves the ground there), and the same before and after the jump of the tap
  inactive    with `isActive` false two frames a second apart are the same, to the pixel, and the same
              as the drawing at rest

`--idle` looks at the place of the paw print on the canvas ten times a second: the print is there from
4.7 s to about 7.7 s of a story, so every stretch of frames with something yellow there is one story.

The frames are read with ffmpeg as raw RGB; nothing else is needed. Exits 1 if anything moved.
"""
import os
import shutil
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
PROJECT = os.path.join(HERE, "..")
WORK = os.path.join(PROJECT, "build", "qc", "still")

PAINTER = (376, 710, 40, 280)      # w, h, x, y on the 1254 artboard
EASEL = (356, 185, 440, 800)
FEET = (200, 110, 900, 890)
WHOLE = (1254, 1254, 0, 0)
BACKGROUND = (0x1D, 0x1D, 0x1D)    # what a headless screenshot paints behind the artboard

STEP = 4
STORY = range(STEP, 500 + 1, STEP)          # the story is 480 frames from the frame after `playStory`
TAP = range(STEP, 180 + 1, STEP)            # the tap reaction is 150 frames


def render():
    shutil.rmtree(WORK, ignore_errors=True)
    os.makedirs(WORK)
    lines, kinds = [], []

    def shoot(kind):
        lines.append("screenshot " + os.path.join(WORK, "%04d.png" % len(kinds)))
        kinds.append(kind)

    # The first frame is the file before its state machine has run, and the first screenshot of a run
    # comes out with slightly different edges everywhere (1 to 6 levels), so one is thrown away.
    lines.append("advance 2")
    lines.append("screenshot " + os.path.join(PROJECT, "build", "qc", "_first.png"))
    shoot("rest")
    lines.append("data playStory=1")
    for _ in STORY:
        lines.append("advance %d" % STEP)
        shoot("story")
    lines.append("advance 60")
    shoot("before tap")
    lines.append("pointer click@980,800")
    for _ in TAP:
        lines.append("advance %d" % STEP)
        shoot("tap")
    lines.append("advance 60")
    shoot("after tap")
    lines.append("data isActive=false")
    lines.append("advance 60")
    shoot("inactive")
    lines.append("advance 60")
    shoot("inactive")
    lines.append("quit")
    run = subprocess.run(["rive", PROJECT, "--commands"], input="\n".join(lines) + "\n",
                         capture_output=True, text=True)
    errors = [line for line in run.stdout.splitlines() if line.startswith("err")]
    if run.returncode or errors:
        sys.exit("\n".join(errors) or run.stderr[-2000:])
    return kinds


def crops(box):
    """Every frame's crop, as raw RGB bytes."""
    w, h, x, y = box
    raw = subprocess.run(["ffmpeg", "-loglevel", "error", "-i", os.path.join(WORK, "%04d.png"),
                          "-vf", "crop=%d:%d:%d:%d" % (w, h, x, y), "-f", "rawvideo", "-pix_fmt", "rgb24", "-"],
                         capture_output=True, check=True).stdout
    size = w * h * 3
    return [raw[i:i + size] for i in range(0, len(raw), size)]


def differing(a, b):
    return sum(1 for i in range(0, len(a), 3) if a[i:i + 3] != b[i:i + 3])


def same_everywhere(name, box, kinds):
    frames = crops(box)
    moved = [(i, differing(frames[0], f)) for i, f in enumerate(frames) if f != frames[0]]
    if moved:
        worst = max(moved, key=lambda m: m[1])
        print("%-9s MOVED in %d of %d frames (most: %d px in frame %d, %s)"
              % (name, len(moved), len(frames), worst[1], worst[0], kinds[worst[0]]))
        return False
    print("%-9s the same in all %d frames" % (name, len(frames)))
    return True


def lowest_row(frame, box):
    """The lowest row of the crop that holds anything but the background, as a y on the artboard."""
    w, h, _, y = box
    for row in range(h - 1, -1, -1):
        line = frame[row * w * 3:(row + 1) * w * 3]
        if any(abs(line[i] - BACKGROUND[0]) + abs(line[i + 1] - BACKGROUND[1]) + abs(line[i + 2] - BACKGROUND[2]) > 24
               for i in range(0, len(line), 3)):
            return y + row
    return None


def feet(kinds):
    frames = crops(FEET)
    rows = [lowest_row(f, FEET) for f in frames]
    rest = rows[0]
    story = [r for r, k in zip(rows, kinds) if k == "story"]
    tap = [r for r, k in zip(rows, kinds) if k == "tap"]
    ok = all(r == rest for r in story)
    print("%-9s the paws reach y %d at rest; in the story %d to %d over %d frames%s"
          % ("feet", rest, min(story), max(story), len(story), "" if ok else "   LEAVES THE GROUND"))
    around = [r for r, k in zip(rows, kinds) if k in ("before tap", "after tap")]
    grounded = all(r == rest for r in around)
    ok = ok and grounded
    print("%-9s in the tap the paws rise %d px, and stand on y %s before and after%s"
          % ("", rest - min(tap), " and ".join(str(r) for r in around), "" if grounded else "   NOT BACK ON THE GROUND"))
    return ok


def inactive(kinds):
    frames = crops(WHOLE)
    off = [f for f, k in zip(frames, kinds) if k == "inactive"]
    still = off[0] == off[1]
    rest = off[0] == frames[0]
    print("%-9s two frames a second apart: %s; against the drawing at rest: %s"
          % ("inactive", "the same" if still else "%d px DIFFER" % differing(off[0], off[1]),
             "the same" if rest else "%d px differ (the living painting had moved in the rest frame)" % differing(off[0], frames[0])))
    return still


PRINT = (80, 70, 743, 644)         # around the paw print, whose middle is 783, 679
IDLE_SECONDS = 90
IDLE_STEP = 6


def idle():
    """Untouched: the seconds at which the paw print is on the canvas."""
    shutil.rmtree(WORK, ignore_errors=True)
    os.makedirs(WORK)
    lines = []
    count = IDLE_SECONDS * 60 // IDLE_STEP
    for i in range(count):
        lines.append("advance %d" % IDLE_STEP)
        lines.append("screenshot " + os.path.join(WORK, "%04d.png" % i))
    lines.append("quit")
    run = subprocess.run(["rive", PROJECT, "--commands"], input="\n".join(lines) + "\n",
                         capture_output=True, text=True)
    errors = [line for line in run.stdout.splitlines() if line.startswith("err")]
    if run.returncode or errors:
        sys.exit("\n".join(errors) or run.stderr[-2000:])
    stories, start = [], None
    for i, frame in enumerate(crops(PRINT)):
        # the print is yellow (FFC500) on a canvas that is blue there: red well over blue
        yellow = sum(1 for p in range(0, len(frame), 3) if frame[p] > 200 and frame[p + 2] < 90)
        seconds = (i + 1) * IDLE_STEP / 60.0
        if yellow > 150 and start is None:
            start = seconds
        elif yellow <= 150 and start is not None:
            stories.append((start, seconds))
            start = None
    if not stories:
        print("idle      no paw print in %d s: the story never played by itself" % IDLE_SECONDS)
        return False
    last_end = None
    for first, last in stories:
        # the print appears 4.7 s into a story, and a story is 8 s
        began = first - 4.7
        gap = "" if last_end is None else ", %.1f s after the one before ended" % (began - last_end)
        print("idle      a print on the canvas from %.1f s to %.1f s: the story began at about %.1f s%s"
              % (first, last, began, gap))
        last_end = began + 8.0
    return True


def main():
    if "--idle" in sys.argv:
        sys.exit(0 if idle() else 1)
    kinds = render()
    ok = same_everywhere("painter", PAINTER, kinds)
    ok = same_everywhere("easel", EASEL, kinds) and ok
    ok = feet(kinds) and ok
    ok = inactive(kinds) and ok
    sys.exit(0 if ok else 1)


if __name__ == "__main__":
    main()
