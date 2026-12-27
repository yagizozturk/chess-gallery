#!/usr/bin/env python3
"""Where the pony's pupil may look. Prints, for every gaze the timelines use, the x and y to key on Pupil
(0:26) and how far the pupil stays inside the white of the eye.

    python3 tools/gaze_check.py             the table
    python3 tools/gaze_check.py --scene     also plays every Pupil key in scene.rml, frame by frame, with
                                            its ease, and checks every frame against the same limit

The white is an ellipse of 48 x 51 turned -40 degrees around the eye's middle (515, 582 on the artboard).
The pupil is 19 x 25, turned -9 degrees. It is drawn at 544, 579: 29 right of the middle and 3 above it,
0.7 px inside the right edge of the white. Pupil sits under Open, whose own point is 10 px below the eye's
middle (the line the eye closes onto), so a key's y is the gaze's y minus 10. Open scales the white and the
pupil together, so squeezing it changes nothing here; the pupil's own scale (it shrinks in the surprise)
is counted.
"""
import math
import os
import re
import sys

BLINK_LINE = 10.0
WHITE = (48.0, 51.0, math.radians(-40))
PUPIL = (19.0, 25.0, math.radians(-9))
REST = (29.0, -13.0)

# name: the x and y keyed on Pupil
GAZES = {
    "at rest (the knight's face)": (29, -13),
    "the knight's muzzle": (27, -3),
    "the knight's eye": (26, -20),
    "the ground": (18, 6),
    "the viewer": (2, -7),
    "the viewer, from the side": (-2, -5),
}


def outline(x, y, scale, n=72):
    """Points on the pupil's edge, from the eye's middle."""
    rx, ry, turn = PUPIL
    out = []
    for i in range(n):
        a = 2 * math.pi * i / n
        px, py = rx * scale * math.cos(a), ry * scale * math.sin(a)
        out.append((x + px * math.cos(turn) - py * math.sin(turn), y + BLINK_LINE + px * math.sin(turn) + py * math.cos(turn)))
    return out


def reach(x, y, scale=1.0):
    """The largest value of the white's ellipse equation over the pupil's edge: 1.00 touches the edge."""
    rx, ry, turn = WHITE
    worst = 0.0
    for qx, qy in outline(x, y, scale):
        ex = qx * math.cos(turn) + qy * math.sin(turn)
        ey = -qx * math.sin(turn) + qy * math.cos(turn)
        worst = max(worst, math.sqrt((ex / rx) ** 2 + (ey / ry) ** 2))
    return worst


EDGE = [(WHITE[0] * math.cos(a) * math.cos(WHITE[2]) - WHITE[1] * math.sin(a) * math.sin(WHITE[2]),
         WHITE[0] * math.cos(a) * math.sin(WHITE[2]) + WHITE[1] * math.sin(a) * math.cos(WHITE[2]))
        for a in (2 * math.pi * i / 1440 for i in range(1440))]


def margin(x, y, scale=1.0):
    """How many px of white are left between the pupil and the edge, at the narrowest place."""
    if reach(x, y, scale) > 1:
        return -1.0
    return min(math.hypot(qx - ex, qy - ey) for qx, qy in outline(x, y, scale, 180) for ex, ey in EDGE)


def table():
    print("%-30s %-12s %-7s %s" % ("gaze", "Pupil x, y", "reach", "white left"))
    ok = True
    for name, (x, y) in GAZES.items():
        r = reach(x, y)
        ok = ok and r <= 1
        print("%-30s %4g %5g   %.3f   %5.1f px%s" % (name, x, y, r, margin(x, y), "" if r <= 1 else "   OUTSIDE"))
    return ok


def ease(x1, y1, x2, y2, u):
    """A cubic bezier ease: the y where its x is u."""
    lo, hi = 0.0, 1.0
    for _ in range(40):
        t = (lo + hi) / 2
        x = 3 * (1 - t) ** 2 * t * x1 + 3 * (1 - t) * t * t * x2 + t ** 3
        if x < u:
            lo = t
        else:
            hi = t
    t = (lo + hi) / 2
    return 3 * (1 - t) ** 2 * t * y1 + 3 * (1 - t) * t * t * y2 + t ** 3


def value(keys, frame, rest):
    """A property on a frame. keys: [(frame, value, ease or None)]. A key without an ease holds."""
    if not keys:
        return rest
    if frame <= keys[0][0]:
        return keys[0][1]
    for (f0, v0, e), (f1, v1, _) in zip(keys, keys[1:]):
        if f0 <= frame < f1:
            if e is None:
                return v0
            return v0 + (v1 - v0) * ease(*e, (frame - f0) / (f1 - f0))
    return keys[-1][1]


def scene():
    text = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "scene.rml")).read()
    bad = count = 0
    for timeline in re.finditer(r'<LinearAnimation [^>]*duration="(\d+)"[^>]*name="([^"]+)"[^>]*>(.*?)</LinearAnimation>', text, re.S):
        block = re.search(r'<KeyedObject objectId="0:26">(.*?)</KeyedObject>', timeline.group(3), re.S)
        if not block:
            continue
        keys = {}
        for prop in ("x", "y", "scaleX", "scaleY"):
            found = re.search(r'<KeyedProperty property="%s">(.*?)</KeyedProperty>' % prop, block.group(1), re.S)
            keys[prop] = []
            for line in (found.group(1).splitlines() if found else []):
                key = re.search(r'<KeyFrameDouble value="([-\d.]+)" frame="(\d+)"', line)
                if not key:
                    continue
                curve = re.search(r'<CubicEaseInterpolator x1="([-\d.]+)" y1="([-\d.]+)" x2="([-\d.]+)" y2="([-\d.]+)"', line)
                keys[prop].append((int(key.group(2)), float(key.group(1)), tuple(float(c) for c in curve.groups()) if curve else None))
        worst = (0.0, 0)
        for frame in range(int(timeline.group(1)) + 1):
            x, y = value(keys["x"], frame, REST[0]), value(keys["y"], frame, REST[1])
            scale = max(value(keys["scaleX"], frame, 1.0), value(keys["scaleY"], frame, 1.0))
            r = reach(x, y, scale)
            count += 1
            worst = max(worst, (r, frame))
            if r > 1:
                bad += 1
                print("OUTSIDE  %s frame %d  x %.2f y %.2f scale %.2f  reach %.3f" % (timeline.group(2), frame, x, y, scale, r))
        print("%-14s %3d Pupil keys, reach %.3f at the most (frame %d)"
              % (timeline.group(2), sum(len(k) for k in keys.values()), worst[0], worst[1]))
    print("%d frames played, %d with the pupil outside the white" % (count, bad))
    return bad == 0


good = table()
if "--scene" in sys.argv:
    good = scene() and good
sys.exit(0 if good else 1)
