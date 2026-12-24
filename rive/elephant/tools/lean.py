#!/usr/bin/env python3
"""Where the bishop is and how far it leans, frame by frame, in one timeline of scene.rml.

    python3 tools/lean.py FullLoop            every 4th frame
    python3 tools/lean.py Curious 2           every 2nd frame
    python3 tools/lean.py FullLoop 1 180 240  every frame from 180 to 240

It reads the keys of the head, the neck, the body, the three trunk bones and the bishop,
plays them the way Rive does (hold or cubic ease per key) and prints, for each frame:
the bishop's lean in degrees (0 is the drawn pose, negative leans toward the elephant),
where its foot is on the artboard, and how far the foot moved since the previous line.

A lean that stays within about 6 degrees and changes gently reads as a piece being carried.
This only prints. It never writes scene.rml.
"""
import math
import pathlib
import re
import sys

SCENE = pathlib.Path(__file__).resolve().parent.parent / "scene.rml"

# Resting values of the parts on the way from the artboard to the bishop.
REST = {
    ("0:12", "scaleY"): 1.0,
    ("0:19", "y"): 0.0,
    ("0:20", "x"): 513.0,
    ("0:20", "y"): 731.0,
    ("0:20", "rotation"): 0.0,
    ("0:50", "rotation"): 0.0,
    ("0:51", "rotation"): 0.0,
    ("0:52", "rotation"): 0.0,
    ("0:53", "rotation"): 0.0,
}


def read_keys(name):
    text = SCENE.read_text()
    m = re.search(r'<LinearAnimation[^>]*name="%s"[^>]*>(.*?)</LinearAnimation>' % re.escape(name), text, re.S)
    if not m:
        sys.exit("no timeline named %s" % name)
    duration = int(re.search(r'duration="(\d+)"', m.group(0)).group(1))
    keys = {}
    for obj in re.finditer(r'<KeyedObject objectId="([^"]+)">(.*?)</KeyedObject>', m.group(1), re.S):
        for prop in re.finditer(r'<KeyedProperty property="([^"]+)">(.*?)</KeyedProperty>', obj.group(2), re.S):
            rows = []
            for key in re.finditer(
                r'<KeyFrameDouble value="([^"]+)" frame="(\d+)"(?: interpolationType="cubic"><CubicEaseInterpolator '
                r'x1="([^"]+)" y1="([^"]+)" x2="([^"]+)" y2="([^"]+)"/></KeyFrameDouble>|/>)',
                prop.group(2),
            ):
                ease = tuple(float(v) for v in key.groups()[2:]) if key.group(3) else None
                rows.append((int(key.group(2)), float(key.group(1)), ease))
            if rows:
                keys[(obj.group(1), prop.group(1))] = rows
    return duration, keys


def bezier(ease, t):
    """y of the ease curve at x = t."""
    x1, y1, x2, y2 = ease
    lo, hi = 0.0, 1.0
    for _ in range(40):
        s = (lo + hi) / 2
        x = 3 * (1 - s) ** 2 * s * x1 + 3 * (1 - s) * s * s * x2 + s ** 3
        if x < t:
            lo = s
        else:
            hi = s
    s = (lo + hi) / 2
    return 3 * (1 - s) ** 2 * s * y1 + 3 * (1 - s) * s * s * y2 + s ** 3


def value(keys, which, frame):
    rows = keys.get(which)
    if not rows:
        return REST[which]
    if frame <= rows[0][0]:
        return rows[0][1]
    for (f0, v0, ease), (f1, v1, _) in zip(rows, rows[1:]):
        if f0 <= frame < f1:
            if ease is None:
                return v0
            return v0 + (v1 - v0) * bezier(ease, (frame - f0) / (f1 - f0))
    return rows[-1][1]


def turn(point, angle):
    c, s = math.cos(angle), math.sin(angle)
    return (point[0] * c - point[1] * s, point[0] * s + point[1] * c)


def bishop(keys, frame):
    v = lambda obj, prop: value(keys, (obj, prop), frame)
    head, root, mid, tip, piece = (v(o, "rotation") for o in ("0:20", "0:50", "0:51", "0:52", "0:53"))
    # From the bishop's foot back up to the artboard, one parent at a time.
    p = (14.0, -78.0)
    p = turn(p, tip)
    p = (p[0] + 76.0, p[1] - 37.0)
    p = turn(p, mid)
    p = (p[0] + 81.0, p[1] + 45.0)
    p = turn(p, root)
    p = (p[0] + 709.0 - 513.0, p[1] + 688.0 - 731.0)
    p = turn(p, head)
    p = (p[0] + v("0:20", "x"), p[1] + v("0:20", "y") + v("0:19", "y"))
    p = (p[0], 981.0 + (p[1] - 981.0) * v("0:12", "scaleY"))
    return math.degrees(head + root + mid + tip + piece), p


def main():
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    duration, keys = read_keys(sys.argv[1])
    step = int(sys.argv[2]) if len(sys.argv) > 2 else 4
    first = int(sys.argv[3]) if len(sys.argv) > 3 else 0
    last = int(sys.argv[4]) if len(sys.argv) > 4 else duration
    print("frame   lean    foot x  foot y   moved")
    before = None
    for frame in range(first, last + 1, step):
        lean, foot = bishop(keys, frame)
        moved = math.dist(foot, before) if before else 0.0
        print("%5d  %+5.1f   %6.1f  %6.1f  %6.1f" % (frame, lean, foot[0], foot[1], moved))
        before = foot


if __name__ == "__main__":
    main()
