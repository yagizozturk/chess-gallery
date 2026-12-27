#!/usr/bin/env python3
"""Where the pupils may look. Prints, for every gaze the timelines use, the x and y to key on Pupil_L and
Pupil_R, and how far the pupil reaches toward the edge of the white (1.00 = it touches the edge).

    python3 tools/gaze_check.py                 # the table
    python3 tools/gaze_check.py --scene         # also checks every Pupil key in scene.rml against the same limit

Both eyes are the same drawing. The white is an ellipse 38 x 46 turned 33 degrees around the eye's middle;
the pupil is 18 x 30, turned 37 degrees. Pupil_L and Pupil_R are keyed in the head's own directions (x to
the right, y down), measured from the eye's middle. A blend between two keys that are inside is inside
too, because the white is convex.
"""
import math
import os
import re
import sys

LIMIT = 1.0
WHITE = (19.0, 23.0, 0.575959)    # half width, half height, turn
PUPIL = (9.0, 15.0, 0.645772)
REST = (-7.0, -7.0)
PUPILS = (("0:100", "L"), ("0:104", "R"))

# name: x, y
GAZES = {
    "the painting (rest)": (-7, -7),
    "the moon and the stars": (-1.8, -8.6),
    "the village": (-8.6, -1.5),
    "a little higher": (-3.9, -8.4),
    "a little to the left": (-8.5, -4),
    "the paint pot": (-6.8, 4),
    "the paw in the pot": (-6.2, 4.8),
    "the raised paw": (-8.3, 0.5),
    "the print on the canvas": (-8.5, -3.8),
    "the viewer": (0, 0),
}


def reach(x, y):
    """The largest value of the white's ellipse equation over the pupil's outline."""
    rx, ry, white_turn = WHITE
    px, py, pupil_turn = PUPIL
    worst = 0.0
    for i in range(360):
        a = math.radians(i)
        ox, oy = px * math.cos(a), py * math.sin(a)
        # the outline point in the head's directions
        qx = x + ox * math.cos(pupil_turn) - oy * math.sin(pupil_turn)
        qy = y + ox * math.sin(pupil_turn) + oy * math.cos(pupil_turn)
        # the same point along the white's own axes
        wx = qx * math.cos(white_turn) + qy * math.sin(white_turn)
        wy = -qx * math.sin(white_turn) + qy * math.cos(white_turn)
        worst = max(worst, math.sqrt((wx / rx) ** 2 + (wy / ry) ** 2))
    return worst


def table():
    print("%-26s %-16s %s" % ("gaze", "Pupil x, y", "reach"))
    ok = True
    for name, (x, y) in GAZES.items():
        r = reach(x, y)
        ok = ok and r <= LIMIT
        print("%-26s %6.1f %6.1f    %.2f%s" % (name, x, y, r, "" if r <= LIMIT else "   OUTSIDE"))
    return ok


def scene():
    """Every x key of a pupil paired with the y key of the same frame, in every timeline."""
    text = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "scene.rml")).read()
    bad = count = 0
    for timeline in re.finditer(r'<LinearAnimation [^>]*name="([^"]+)"[^>]*>(.*?)</LinearAnimation>', text, re.S):
        for object_id, side in PUPILS:
            block = re.search(r'<KeyedObject objectId="%s">(.*?)</KeyedObject>' % object_id, timeline.group(2), re.S)
            if not block:
                continue
            keys = {}
            for prop in ("x", "y"):
                found = re.search(r'<KeyedProperty property="%s">(.*?)</KeyedProperty>' % prop, block.group(1), re.S)
                keys[prop] = [(int(f), float(v)) for v, f in
                              re.findall(r'<KeyFrameDouble value="([-\d.]+)" frame="(\d+)"', found.group(1))] if found else []

            def at(prop, frame):
                last = REST[0] if prop == "x" else REST[1]
                for f, v in keys[prop]:
                    if f > frame:
                        break
                    last = v
                return last

            for frame in sorted({f for prop in keys for f, _ in keys[prop]}):
                x, y = at("x", frame), at("y", frame)
                r = reach(x, y)
                count += 1
                if r > LIMIT:
                    bad += 1
                    print("OUTSIDE  %s  Pupil_%s frame %d  x %.2f y %.2f  reach %.2f" % (timeline.group(1), side, frame, x, y, r))
    print("%d pupil keys checked, %d outside the white" % (count, bad))
    return bad == 0


good = table()
if "--scene" in sys.argv:
    good = scene() and good
sys.exit(0 if good else 1)
