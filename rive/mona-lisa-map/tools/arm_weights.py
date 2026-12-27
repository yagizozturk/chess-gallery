#!/usr/bin/env python3
"""Prints the numbers of the arm rig in scene.rml: the two bones, and the points of the sleeve and the fold
with their skin weights.

    python3 tools/arm_weights.py            # the bones, then every skinned path as RML vertex lines
    python3 tools/arm_weights.py --reach    # how far the wrist is from the shoulder in the poses the timelines use

It writes nothing. scene.rml is edited by hand: when a number here changes, paste the lines it prints
over the old ones (the `Sleeve` and `Fold` shapes under `Arm`, and the three bones above them).

The drawing's long curves are cut into shorter ones that draw exactly the same shape, so the sleeve has
enough points to bend. A point follows three bones:
  Anchor   stays at the shoulder: the end of the sleeve that lies on her body
  Upper    shoulder to elbow: the drape's lower kink
  Fore     elbow to wrist: the end under the cuff
"""
import math
import sys

SHOULDER = (490.0, 733.0)
ELBOW = (548.0, 790.0)
WRIST = (719.0, 636.0)
PINCH = (846.0, 722.0)

TAIL = (392.0, 833.0)      # where the sleeve meets her body
CUFF = (705.0, 660.0)      # the middle of the sleeve's end, under the cuff

# The drawing (art/Parts/36-Sleeve.svg, 37-Fold.svg): closed outlines as quadratic curves (from, control, to),
# and where each curve is cut (0..1 along it).
PATHS = [
    ("Sleeve", "dark", "FF552417", [((392, 833), (453, 606), (693, 586)), ((693, 586), (760, 622), (710, 733)),
                                    ((710, 733), (612, 708), (552, 791)), ((552, 791), (487, 846), (392, 833))],
     {0: [0.3, 0.55, 0.8], 2: [0.5], 3: [0.5]}),
    ("Sleeve", "light", "FF874626", [((392, 831), (476, 633), (691, 586)), ((691, 586), (657, 613), (639, 665)),
                                     ((639, 665), (566, 691), (524, 758)), ((524, 758), (481, 806), (392, 831))],
     {0: [0.3, 0.55, 0.8], 2: [0.5], 3: [0.5]}),
    ("Fold", "dark", "FF72371F", [((415, 835), (477, 816), (526, 737)), ((526, 737), (555, 693), (586, 688)),
                                  ((586, 688), (553, 722), (533, 768)), ((533, 768), (475, 849), (415, 835))],
     {0: [0.5], 3: [0.5]}),
    ("Fold", "light", "FFA55930", [((468, 724), (544, 628), (673, 597)), ((673, 597), (522, 655), (468, 724))],
     {0: [0.33, 0.67], 1: [0.33, 0.67]}),
]


def cubic(p0, q, p2):
    return [p0, (p0[0] + 2 / 3 * (q[0] - p0[0]), p0[1] + 2 / 3 * (q[1] - p0[1])),
            (p2[0] + 2 / 3 * (q[0] - p2[0]), p2[1] + 2 / 3 * (q[1] - p2[1])), p2]


def cut(c, t):
    lerp = lambda a, b: (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)
    a, b, d = lerp(c[0], c[1]), lerp(c[1], c[2]), lerp(c[2], c[3])
    e, f = lerp(a, b), lerp(b, d)
    g = lerp(e, f)
    return [c[0], a, e, g], [g, f, d, c[3]]


def cubics(quads, cuts):
    out = []
    for i, (p0, q, p2) in enumerate(quads):
        rest, done = cubic(p0, q, p2), 0.0
        for t in cuts.get(i, []):
            first, rest = cut(rest, (t - done) / (1 - done))
            out.append(first)
            done = t
        out.append(rest)
    return out


def smooth(t):
    t = max(0.0, min(1.0, t))
    return t * t * (3 - 2 * t)


def weights(p):
    """(anchor, upper, fore) for a point of the drawing, as three bytes that add up to 255."""
    ax, ay = CUFF[0] - TAIL[0], CUFF[1] - TAIL[1]
    along = ((p[0] - TAIL[0]) * ax + (p[1] - TAIL[1]) * ay) / (ax * ax + ay * ay)
    fore = smooth((along - 0.30) / 0.55)
    upper = min(0.75 * math.exp(-(math.dist(p, ELBOW) / 70.0) ** 2), 1 - fore)
    f, u = round(fore * 255), round(upper * 255)
    return 255 - f - u, u, f


def packed(w):
    """The three weights as Rive packs them: a byte a slot, slot 0 lowest, tendon numbers from 1, no empty slot."""
    values = indices = 0
    slot = 0
    for tendon, value in enumerate(w, start=1):
        if value:
            values |= value << (8 * slot)
            indices |= tendon << (8 * slot)
            slot += 1
    return values, indices


def polar(frm, to):
    return math.atan2(to[1] - frm[1], to[0] - frm[0]), math.dist(frm, to)


def bones():
    a1 = math.atan2(ELBOW[1] - SHOULDER[1], ELBOW[0] - SHOULDER[0])
    a2 = math.atan2(WRIST[1] - ELBOW[1], WRIST[0] - ELBOW[0])
    print("Upper   rotation %.6f  length %.3f   tendon xx %.6f xy %.6f yx %.6f yy %.6f tx %g ty %g"
          % (a1, math.dist(SHOULDER, ELBOW), math.cos(a1), math.sin(a1), -math.sin(a1), math.cos(a1), *SHOULDER))
    print("Fore    rotation %.6f  length %.3f   tendon xx %.6f xy %.6f yx %.6f yy %.6f tx %g ty %g"
          % (a2 - a1, math.dist(ELBOW, WRIST), math.cos(a2), math.sin(a2), -math.sin(a2), math.cos(a2), *ELBOW))
    print("Anchor  rotation 0                         tendon tx %g ty %g" % SHOULDER)
    print("the forearm on screen: %.6f rad; the cuff under it is turned back by the same" % a2)
    print()


def vertices():
    for part, tone, colour, quads, cuts in PATHS:
        cs = cubics(quads, cuts)
        print("<!-- %s, %s (%s): %d points -->" % (part, tone, colour, len(cs)))
        for i, c in enumerate(cs):
            before = cs[i - 1]
            point, handle_in, handle_out = c[0], before[2], c[1]
            in_rot, in_dist = polar(point, handle_in)
            out_rot, out_dist = polar(point, handle_out)
            v, vi = packed(weights(point))
            a, ai = packed(weights(handle_in))
            b, bi = packed(weights(handle_out))
            print('<CubicDetachedVertex x="%.3f" y="%.3f" inRotation="%.5f" inDistance="%.3f" outRotation="%.5f" outDistance="%.3f">'
                  % (point[0], point[1], in_rot, in_dist, out_rot, out_dist))
            print('    <CubicWeight values="%d" indices="%d" inValues="%d" inIndices="%d" outValues="%d" outIndices="%d"/>'
                  % (v, vi, a, ai, b, bi))
            print("</CubicDetachedVertex>")
        print()


def reach():
    """The wrist's distance from the shoulder against the arm's length, for hand keys (x, y, degrees)."""
    total = math.dist(SHOULDER, ELBOW) + math.dist(ELBOW, WRIST)
    poses = [("drawn grip on c7", 846, 722, 0), ("hover over c7", 840, 710, 0), ("lifted", 846, 676, -5),
             ("top of the arc", 870, 650, -8), ("over e6", 910.58, 709, -10), ("grip on e6", 910.58, 743, -10),
             ("hover by e6", 892, 722, -4), ("return arc", 880, 690, -8)]
    for name, x, y, degrees in poses:
        a = math.radians(degrees)
        dx, dy = WRIST[0] - PINCH[0], WRIST[1] - PINCH[1]
        wrist = (x + dx * math.cos(a) - dy * math.sin(a), y + dx * math.sin(a) + dy * math.cos(a))
        print("%-18s hand %7.2f %7.2f %4g deg   wrist %6.1f %6.1f   reach %5.1f of %.1f (%.0f %%)"
              % (name, x, y, degrees, *wrist, math.dist(SHOULDER, wrist), total, 100 * math.dist(SHOULDER, wrist) / total))


if "--reach" in sys.argv:
    reach()
else:
    bones()
    vertices()
