#!/usr/bin/env python3
"""Assembles art/Scream-Rig.svg: the 44 parts of art/Parts nested the way the rig moves them.

    python3 tools/rig_svg.py            # writes art/Scream-Rig.svg

Every part becomes a group that sits on its pivot (art/Pivots.csv), so a rotation or a scale keyed on it
turns around that point. The parts keep the order they are painted in (01 at the back, 44 in front).
`rive svg art/Scream-Rig.svg` turned this file into the nodes of scene.rml, once. scene.rml is the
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

# Groups the drawing does not have. The pivots are the brief's; where it gave none, a point that keeps
# the group's foot still (the figure and the painting stand on the bottom of the frame).
PIVOTS.update({
    "PaintingGroup": (430, 907),
    "Painting": (430, 907),
    "Landscape": (432, 608),        # what the frame clips: the middle of the canvas
    "Clouds_Drift": PIVOTS["Clouds"],
    "Robe_Breath": PIVOTS["Robe"],
    "Figure": (430, 915),           # the foot of the sleeves, on the frame's inner rim
    "Figure_Breath": (430, 915),
    "Head": (543, 675),
    "LeftEye": (560, 506), "Open_L": (560, 506),
    "RightEye": (650, 532), "Open_R": (650, 532),
    "Chess": PIVOTS["Board"],
    "Queen": (982, 875),
    "King": (722, 843),
    "Alarm": (918, 555),
    "Frame_Mask": PIVOTS["Frame"],
})

# The frame's own outline, filled: what the landscape is clipped by. Not painted (scene.rml takes its
# fill away); it is here so the converter writes its vertices.
FRAME_OUTLINE = ("M208 270H697Q726 270 722 303L661 916Q658 946 626 946H163Q135 946 140 909"
                 "L181 301Q183 270 208 270Z")


def eye(side, name):
    return (name, [(f"Open_{side}", [f"Socket_{side}", f"Eye_{side}", f"Pupil_{side}"]), f"Blink_{side}"])


# Back to front, as SVG paints. A tuple is a group and its children.
TREE = [
    "Ground",
    ("PaintingGroup", [
        ("Painting", [
            "Crest",
            "Frame_Mask",
            ("Landscape", ["Sky", ("Clouds", [("Clouds_Drift", ["Clouds_Art"])]), "Hills", "Fjord", "Bridge", "Railing"]),
            ("Robe", [("Robe_Breath", ["Robe_Art"])]),
            "Frame", "Corner_TL", "Corner_TR", "Corner_BL", "Corner_BR",
        ]),
        ("Figure", [
            ("Figure_Breath", [
                "Sleeve_L", "Sleeve_R",
                ("Head", [
                    "Head_Base", "Ear_L", "Ear_R",
                    eye("L", "LeftEye"), eye("R", "RightEye"),
                    "Brow_L", "Brow_R", "Nose", "Mouth",
                ]),
                "Hand_L", "Hand_R",
            ]),
        ]),
    ]),
    ("Chess", [
        "Board",
        ("Queen", ["Queen_Base", "Queen_Stem", "Queen_Crown"]),
        "King_Shadow",
        ("King", ["King_Base", "King_Stem", "King_Cross", "King_Collar"]),
    ]),
    ("Alarm", ["Alert_L", "Alert_R"]),
]

# Parts whose drawing sits one group deeper than the node that carries their name.
ART_OF = {"Clouds_Art": "Clouds", "Robe_Art": "Robe"}
for alias, real in ART_OF.items():
    PIVOTS[alias] = PIVOTS[real]


def art(name, pivot):
    """The drawing of one part, in the space of a group that sits on `pivot`."""
    px, py = pivot
    if name == "Frame_Mask":
        return f'<g transform="translate({-px:g} {-py:g})"><path fill="#FF00FF" d="{FRAME_OUTLINE}"/></g>'
    with open(os.path.join(ART, "Parts", FILES[ART_OF.get(name, name)])) as handle:
        source = handle.read()
    inner = re.search(r'<g id="[^"]+">(.*)</g></svg>', source, re.S).group(1)
    # An ellipse turned around the pivot (an eye, a pupil, the mouth): drawn on the pivot, the turn stays.
    turned = re.fullmatch(r'<ellipse fill="(#\w+)" cx="([-\d.]+)" cy="([-\d.]+)" rx="([\d.]+)" ry="([\d.]+)" '
                          r'transform="rotate\(([-\d.]+) ([-\d.]+) ([-\d.]+)\)"/>', inner)
    if turned and (float(turned.group(2)), float(turned.group(3))) == (px, py) == (float(turned.group(7)), float(turned.group(8))):
        return (f'<ellipse fill="{turned.group(1)}" cx="0" cy="0" rx="{turned.group(4)}" ry="{turned.group(5)}" '
                f'transform="rotate({turned.group(6)})"/>')
    # A drawing turned around the pivot (an alarm mark, the king's base): the turn first, so its angle reads plainly.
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
out = os.path.join(ART, "Scream-Rig.svg")
with open(out, "w") as handle:
    handle.write(svg)
print("wrote", os.path.relpath(out), "with", svg.count("<g id="), "groups")
