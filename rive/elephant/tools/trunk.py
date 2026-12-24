#!/usr/bin/env python3
"""Prints the trunk's skinned paths, to paste into scene.rml by hand.

The trunk is art/Parts/22-Trunk.svg: one outline and three darker creases. The script reads the curves
from here (copied from that file), cuts the long ones into shorter pieces that draw exactly the same
shape, and gives every point a share of the three trunk bones by where it lies along the trunk. More
points along the trunk make it bend like a trunk and not like a hinge.

    python3 tools/trunk.py            # the <PointsPath> elements of the outline and the creases
    python3 tools/trunk.py --table    # every point with its place along the trunk and its shares

It only prints: scene.rml is edited by hand and is the source.
"""
import math
import sys

# The bones, at their joints (artboard pixels). The line through them runs down the middle of the trunk.
ROOT = (709.0, 688.0)   # Trunk_root: the pivot the designer gave (Pivots.csv)
MID = (790.0, 733.0)    # Trunk_mid: the bottom of the U
TIP = (866.0, 696.0)    # Trunk_tip: where the trunk turns up to the bishop
END = (880.0, 618.0)    # where the bishop stands
SPINE = [ROOT, MID, TIP, END]
# Half the length over which one bone hands a point to the next, around each joint.
BLEND = 55.0

# The outline: cubic segments (p0, c1, c2, p1) and into how many pieces each is cut.
A, B, C, D, E = (661, 701), (756, 650), (849, 659), (881, 619), (913, 670)
OUTLINE = [
    ((A, (670, 640), (717, 611), B), 2),
    # a quadratic in the SVG (control point 799, 708), written as the same cubic
    ((B, (784.6667, 688.6667), (815.6667, 691.6667), C), 2),
    ((C, (819, 612), (862, 597), D), 1),
    ((D, (912, 593), (950, 641), E), 1),
    ((E, (881, 812), (694, 818), A), 4),
]


def quad(p0, c, p1):
    """A quadratic segment as the cubic that draws the same curve."""
    return (p0, (p0[0] + 2 / 3 * (c[0] - p0[0]), p0[1] + 2 / 3 * (c[1] - p0[1])),
            (p1[0] + 2 / 3 * (c[0] - p1[0]), p1[1] + 2 / 3 * (c[1] - p1[1])), p1)


def line(p0, p1):
    return (p0, p0, p1, p1)


# The three creases, each a closed path of its own.
CREASES = [
    [quad((682, 673), (703, 625), (745, 639)), quad((745, 639), (759, 647), (747, 650)),
     quad((747, 650), (706, 647), (693, 679)), quad((693, 679), (681, 686), (682, 673))],
    [quad((736, 711), (738, 678), (770, 667)), line((770, 667), (782, 675)),
     quad((782, 675), (752, 686), (749, 714)), quad((749, 714), (740, 729), (736, 711))],
    [line((794, 735), (808, 684)), line((808, 684), (824, 682)), line((824, 682), (807, 739)),
     quad((807, 739), (796, 749), (794, 735))],
]


def lerp(p, q, t):
    return (p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t)


def split(seg, t):
    """De Casteljau: the two cubics that together draw seg."""
    p0, c1, c2, p1 = seg
    a, b, c = lerp(p0, c1, t), lerp(c1, c2, t), lerp(c2, p1, t)
    d, e = lerp(a, b, t), lerp(b, c, t)
    m = lerp(d, e, t)
    return (p0, a, d, m), (m, e, c, p1)


def pieces(seg, n):
    out = []
    while n > 1:
        first, seg = split(seg, 1 / n)
        out.append(first)
        n -= 1
    return out + [seg]


def along(p):
    """How far along the spine the point lies (px from the root)."""
    best, best_d, walked = 0.0, float("inf"), 0.0
    for a, b in zip(SPINE, SPINE[1:]):
        ax, ay = b[0] - a[0], b[1] - a[1]
        length = math.hypot(ax, ay)
        t = ((p[0] - a[0]) * ax + (p[1] - a[1]) * ay) / length**2
        t = max(0.0, min(1.0, t))
        d = math.hypot(p[0] - (a[0] + ax * t), p[1] - (a[1] + ay * t))
        if d < best_d:
            best, best_d = walked + t * length, d
        walked += length
    return best


def smooth(t):
    t = max(0.0, min(1.0, t))
    return t * t * (3 - 2 * t)


def shares(p):
    """The point's share of Trunk_root, Trunk_mid and Trunk_tip, out of 255."""
    s = along(p)
    at_mid = math.hypot(MID[0] - ROOT[0], MID[1] - ROOT[1])
    at_tip = at_mid + math.hypot(TIP[0] - MID[0], TIP[1] - MID[1])
    past_mid = smooth((s - (at_mid - BLEND)) / (2 * BLEND))
    past_tip = smooth((s - (at_tip - BLEND)) / (2 * BLEND))
    raw = [1 - past_mid, past_mid - past_tip, past_tip]
    out = [round(v * 255) for v in raw]
    out[out.index(max(out))] += 255 - sum(out)
    return out


def packed(share):
    """A Weight's values and indices: one byte for each bone that moves the point, the first tendon is 1."""
    values = indices = 0
    slot = 0
    for bone, value in enumerate(share):
        if value:
            values |= value << (8 * slot)
            indices |= (bone + 1) << (8 * slot)
            slot += 1
    return values, indices


def number(v):
    text = f"{v:.3f}".rstrip("0").rstrip(".")
    return "0" if text == "-0" else text


def vertices(segments):
    """A closed path's vertices: each point with the handle that arrives at it and the one that leaves it."""
    out = []
    for i, seg in enumerate(segments):
        before = segments[i - 1]
        out.append((seg[0], before[2], seg[1]))
    return out


def element(point, handle_in, handle_out, indent):
    attrs = [f'x="{number(point[0])}"', f'y="{number(point[1])}"']
    for name, h in (("in", handle_in), ("out", handle_out)):
        dx, dy = h[0] - point[0], h[1] - point[1]
        if math.hypot(dx, dy) > 0.01:
            attrs.append(f'{name}Rotation="{number(math.atan2(dy, dx))}"')
            attrs.append(f'{name}Distance="{number(math.hypot(dx, dy))}"')
    # The handles take the point's own shares, so a smooth point stays smooth when the trunk bends.
    values, indices = packed(shares(point))
    weight = (f'<CubicWeight values="{values}" indices="{indices}" inValues="{values}" inIndices="{indices}" '
              f'outValues="{values}" outIndices="{indices}"/>')
    return (f'{indent}<CubicDetachedVertex {" ".join(attrs)}>\n{indent}    {weight}\n'
            f'{indent}</CubicDetachedVertex>')


SKIN = """{indent}<Skin name="Skin">
{indent}    <Tendon boneId="0:50" tx="709" ty="688" name="Trunk_root"/>
{indent}    <Tendon boneId="0:51" tx="790" ty="733" name="Trunk_mid"/>
{indent}    <Tendon boneId="0:52" tx="866" ty="696" name="Trunk_tip"/>
{indent}</Skin>"""


def path(segments, indent):
    lines = [f'{indent}<PointsPath isClosed="true" name="Path">']
    for point, handle_in, handle_out in vertices(segments):
        lines.append(element(point, handle_in, handle_out, indent + "    "))
    lines.append(SKIN.format(indent=indent + "    "))
    lines.append(f"{indent}</PointsPath>")
    return "\n".join(lines)


def main():
    outline = [piece for seg, n in OUTLINE for piece in pieces(seg, n)]
    if "--table" in sys.argv:
        for name, segments in [("outline", outline)] + [(f"crease {i + 1}", c) for i, c in enumerate(CREASES)]:
            print(name)
            for point, _, _ in vertices(segments):
                root, mid, tip = shares(point)
                print(f"  {point[0]:7.1f} {point[1]:7.1f}   along {along(point):6.1f}   "
                      f"root {root:3d}  mid {mid:3d}  tip {tip:3d}")
        return
    indent = " " * 32
    print("<!-- creases -->")
    for crease in CREASES:
        print(path(crease, indent))
    print("<!-- outline -->")
    print(path(outline, indent))


if __name__ == "__main__":
    main()
