#!/usr/bin/env python3
"""Assembles art/Thinker-Rig.svg: the 46 parts of art/Parts nested the way the rig moves them.

    python3 tools/rig_svg.py            # writes art/Thinker-Rig.svg

Every part becomes a group that sits on its pivot (art/Pivots.csv), so a rotation or a scale keyed on it
turns around that point. The parts keep the order they are painted in (01 at the back, 46 in front).
`rive svg art/Thinker-Rig.svg` turned this file into the nodes of scene.rml, once. scene.rml is the
source from then on and is edited by hand: do not convert again over it.
"""
import csv
import os
import re

HERE = os.path.dirname(os.path.abspath(__file__))
ART = os.path.join(HERE, "..", "art")

PIVOTS = {}
FILES = {}
with open(os.path.join(ART, "Pivots.csv")) as handle:
    for row in csv.DictReader(handle):
        name = row["file"][3:-4]
        PIVOTS[name] = (float(row["pivot_x"]), float(row["pivot_y"]))
        FILES[name] = row["file"]

# Groups the drawing does not have: the body, its two halves, the head, what a Solo will swap.
PIVOTS.update({
    "Statue": PIVOTS["Seat"],
    "LowerBody": PIVOTS["Leg_Far"],
    "UpperBody": PIVOTS["Tunic"],       # the hips: the upper body leans and settles around them
    "Head": (478, 480),
    "EyeSolo_L": PIVOTS["Eye_L"], "Open_L": PIVOTS["Eye_L"],
    "EyeSolo_R": PIVOTS["Eye_R"], "Open_R": PIVOTS["Eye_R"],
    "MouthSolo": PIVOTS["Frown"],
    "Chess": (850, 985),
    "Idea": (706, 293),
})


def eye(side):
    return (f"EyeSolo_{side}", [(f"Open_{side}", [f"Eye_{side}", f"Pupil_{side}"]), f"Blink_{side}"])


# Back to front, as SVG paints. A tuple is a group and its children.
TREE = [
    "Ground",
    ("Statue", [
        "Seat",
        ("LowerBody", ["Boot_Far", "Leg_Far", "Boot_Near", "Leg_Near"]),
        ("UpperBody", [
            "Tunic", "Belt", "UpperArm_Far", "Neck", "Arm_Near",
            ("Head", [
                "Face", "Beard", "Ear", "Hair",
                "Curl_1", "Curl_2", "Curl_3", "Curl_4", "Curl_5", "Curl_6", "Curl_7",
                "Nose", eye("L"), eye("R"), "Brow_L", "Brow_R",
                ("MouthSolo", ["Frown", "Smile"]),
            ]),
            "Forearm_Far", "Fist", "Hand_Near",
        ]),
    ]),
    ("Chess", ["Board", "Knight", "Rook", "Pawn_Black", "Pawn_White"]),
    ("Idea", ["Bulb", "Socket", "Ray_L", "Ray_M", "Ray_R"]),
]


def art(name, pivot):
    """The drawing of one part, in the space of a group that sits on `pivot`."""
    with open(os.path.join(ART, "Parts", FILES[name])) as handle:
        source = handle.read()
    inner = re.search(r'<g id="[^"]+">(.*)</g></svg>', source, re.S).group(1)
    px, py = pivot
    # An ellipse turned around the pivot (an eye, a pupil): drawn on the pivot, the turn stays.
    turned = re.fullmatch(r'<ellipse fill="(#\w+)" cx="([-\d.]+)" cy="([-\d.]+)" rx="([\d.]+)" ry="([\d.]+)" '
                          r'transform="rotate\(([-\d.]+) ([-\d.]+) ([-\d.]+)\)"/>', inner)
    if turned and (float(turned.group(2)), float(turned.group(3))) == (px, py) == (float(turned.group(7)), float(turned.group(8))):
        return (f'<ellipse fill="{turned.group(1)}" cx="0" cy="0" rx="{turned.group(4)}" ry="{turned.group(5)}" '
                f'transform="rotate({turned.group(6)})"/>')
    # A drawing turned around the pivot (the bulb, a ray): the turn first, so its angle reads plainly.
    spun = re.fullmatch(r'<g transform="rotate\(([-\d.]+) ([-\d.]+) ([-\d.]+)\)">(.*)</g>', inner, re.S)
    if spun and (float(spun.group(2)), float(spun.group(3))) == (px, py):
        return (f'<g transform="rotate({spun.group(1)})"><g transform="translate({-px:g} {-py:g})">'
                f'{spun.group(4)}</g></g>')
    return f'<g transform="translate({-px:g} {-py:g})">{inner}</g>'


def emit(node, parent, depth):
    pad = "  " * depth
    if isinstance(node, str):
        px, py = PIVOTS[node]
        return (f'{pad}<g id="{node}" transform="translate({px - parent[0]:g} {py - parent[1]:g})">\n'
                f'{pad}  {art(node, (px, py))}\n{pad}</g>\n')
    name, children = node
    px, py = PIVOTS[name]
    out = f'{pad}<g id="{name}" transform="translate({px - parent[0]:g} {py - parent[1]:g})">\n'
    for child in children:
        out += emit(child, (px, py), depth + 1)
    return out + f"{pad}</g>\n"


svg = '<svg xmlns="http://www.w3.org/2000/svg" width="1254" height="1254" viewBox="0 0 1254 1254">\n'
svg += '<g id="Root">\n'
for top in TREE:
    svg += emit(top, (0, 0), 1)
svg += "</g>\n</svg>\n"
out = os.path.join(ART, "Thinker-Rig.svg")
with open(out, "w") as handle:
    handle.write(svg)
print("wrote", os.path.relpath(out), "with", svg.count("<g id="), "groups")
