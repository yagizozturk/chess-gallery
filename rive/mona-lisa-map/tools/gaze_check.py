#!/usr/bin/env python3
"""Where the pupils may look. Prints, for every gaze the timelines use, the x and y to key on Pupil_L and
Pupil_R, and how far the pupil reaches toward the edge of the white (1.00 = it touches the edge).

    python3 tools/gaze_check.py                 # the table
    python3 tools/gaze_check.py --scene         # also checks every Pupil key in scene.rml against the same limit

An eye is drawn turned -20 degrees; inside it x runs along the eye and y across it. The white is an
ellipse around the eye's middle: 29 x 25 (left eye), 22 x 25 (right eye). The pupil is 10 x 13, turned
38 degrees in that frame. Pupil_ sits under Open_, which is 5.4 px below the eye's middle, so a key's y
is the gaze's y minus 5.4. The drawn gaze (at the knight on c7) reaches 0.96 in the right eye. A blend
between two keys that are inside is inside too, because the white is convex.
"""
import math
import re
import sys

BLINK_LINE = 5.4
LIMIT = 1.0
WHITE = {"L": (29.0, 25.0), "R": (22.0, 25.0)}

# name: (left eye x, y), (right eye x, y), in the eye's frame, from the eye's middle
GAZES = {
    "knight on c7 (rest)": ((6.661, 10.938), (6.661, 10.938)),
    "knight lifted": ((7.6, 7.6), (7.0, 7.8)),
    "knight at the top": ((9.4, 5.0), (8.0, 5.4)),
    "knight over e6": ((11.0, 7.6), (8.8, 7.8)),
    "knight on e6": ((10.2, 10.2), (8.2, 10.2)),
    "rook": ((13.0, 5.6), (9.6, 6.0)),
    "black pawn": ((0.5, 12.2), (1.4, 12.2)),
    "player": ((-11.0, 6.4), (-7.4, 6.4)),
    "player, sideways": ((-9.0, 8.6), (-5.4, 8.6)),
    "drift up": ((4.0, 7.6), (4.0, 7.6)),
    "drift far": ((11.0, 9.0), (8.6, 9.2)),
}


def reach(side, x, y):
    """The largest value of the white's ellipse equation over the pupil's outline."""
    rx, ry = WHITE[side]
    turn = math.radians(38)
    worst = 0.0
    for i in range(360):
        a = math.radians(i)
        px, py = 10 * math.cos(a), 13 * math.sin(a)
        qx = x + px * math.cos(turn) - py * math.sin(turn)
        qy = y + px * math.sin(turn) + py * math.cos(turn)
        worst = max(worst, math.sqrt((qx / rx) ** 2 + (qy / ry) ** 2))
    return worst


def table():
    print("%-22s %-18s %-6s %-18s %-6s" % ("gaze", "Pupil_L x, y", "reach", "Pupil_R x, y", "reach"))
    ok = True
    for name, (left, right) in GAZES.items():
        rl, rr = reach("L", *left), reach("R", *right)
        ok = ok and rl <= LIMIT and rr <= LIMIT
        print("%-22s %7.2f %7.2f    %.2f   %7.2f %7.2f    %.2f%s"
              % (name, left[0], left[1] - BLINK_LINE, rl, right[0], right[1] - BLINK_LINE, rr,
                 "" if rl <= LIMIT and rr <= LIMIT else "   OUTSIDE"))
    return ok


def scene():
    """Every x key of a pupil paired with the y key of the same frame, in every timeline."""
    import os
    text = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "scene.rml")).read()
    bad = 0
    count = 0
    for timeline in re.finditer(r'<LinearAnimation [^>]*name="([^"]+)"[^>]*>(.*?)</LinearAnimation>', text, re.S):
        for object_id, side in (("0:23", "L"), ("0:28", "R")):
            block = re.search(r'<KeyedObject objectId="%s">(.*?)</KeyedObject>' % object_id, timeline.group(2), re.S)
            if not block:
                continue
            keys = {}
            for prop in ("x", "y"):
                found = re.search(r'<KeyedProperty property="%s">(.*?)</KeyedProperty>' % prop, block.group(1), re.S)
                keys[prop] = [(int(f), float(v)) for v, f in re.findall(r'<KeyFrameDouble value="([-\d.]+)" frame="(\d+)"', found.group(1))] if found else []
            def at(prop, frame):
                last = 6.661 if prop == "x" else 5.538
                for f, v in keys[prop]:
                    if f > frame:
                        break
                    last = v
                return last
            for frame in sorted({f for prop in keys for f, _ in keys[prop]}):
                x, y = at("x", frame), at("y", frame) + BLINK_LINE
                r = reach(side, x, y)
                count += 1
                if r > LIMIT:
                    bad += 1
                    print("OUTSIDE  %s  Pupil_%s frame %d  x %.2f y %.2f  reach %.2f" % (timeline.group(1), side, frame, x, y - BLINK_LINE, r))
    print("%d pupil keys checked, %d outside the white" % (count, bad))
    return bad == 0


good = table()
if "--scene" in sys.argv:
    good = scene() and good
sys.exit(0 if good else 1)
