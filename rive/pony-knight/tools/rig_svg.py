#!/usr/bin/env python3
"""Assembles art/PonyKnight-Rig.svg: the 39 parts of art/Parts nested the way the rig moves them.

    python3 tools/rig_svg.py            # writes art/PonyKnight-Rig.svg

Every part becomes a group that sits on its pivot (art/Pivots.csv), so a rotation or a scale keyed on it
turns around that point. The parts keep the order they are painted in (01 at the back, 39 in front).
`rive svg art/PonyKnight-Rig.svg` turned this file into the nodes of scene.rml, once. scene.rml is the
source from then on and is edited by hand: do not convert again over it. What was added there by hand:
the three Solos (the pony's eye, its mouth, the knight's eye) and the ids.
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

EYE = PIVOTS["Eye"]
# Where the open eye is squeezed to in a blink: the height of the closed eye's line (the drawn curve
# runs from y 582 at its ends to y 599 in the middle).
BLINK_LINE = 10.0

# Groups the drawing does not have.
PIVOTS.update({
    "Pony": (360, 981),             # between the hooves, on the ground: nothing turns around it
    "Tail": PIVOTS["Tail_Root"],    # the root of the tail; the lock hangs from it
    "Head": (415, 637),             # the brief's: where the head meets the neck
    "EyeSolo": EYE,
    "Open": (EYE[0], EYE[1] + BLINK_LINE),
    "MouthSolo": PIVOTS["Smile"],
    "Knight": PIVOTS["Knight_Base"],
    "Knight_EyeSolo": PIVOTS["Knight_Eye"],
    "Spark": (700, 443),            # between the two flashes
})

# Back to front, as SVG paints. A tuple is a group and its children.
TREE = [
    "Ground",
    ("Pony", [
        ("Tail", ["Tail_Root", "Tail_Lock"]),
        "Rear_Far", "Hoof_Rear_Far", "Front_Far", "Hoof_Front_Far",
        "Barrel", "Neck",
        "Rear_Near", "Hoof_Rear", "Front_Near", "Hoof_Front",
        "Mane",
        ("Head", [
            "Forelock", "Face", "Ear", "Blaze", "Brow",
            ("EyeSolo", [("Open", ["Eye", "Pupil"]), "Blink", "Happy_Eye"]),
            "Muzzle", "Nostril",
            ("MouthSolo", ["Smile", "Surprise"]),
        ]),
    ]),
    ("Knight", [
        "Knight_Mane", "Knight_Tuft", "Knight_Neck", "Knight_Face", "Knight_InnerEar",
        ("Knight_EyeSolo", ["Knight_Eye", "Knight_Wink"]),
        "Knight_Nostril", "Knight_Base", "Knight_Ring",
    ]),
    ("Spark", ["Flash_L", "Flash_R"]),
]


def art(name, pivot):
    """The drawing of one part, in the space of a group that sits on `pivot`."""
    px, py = pivot
    with open(os.path.join(ART, "Parts", FILES[name])) as handle:
        source = handle.read()
    inner = re.search(r'<g id="[^"]+">(.*)</g></svg>', source, re.S).group(1)
    # An ellipse turned around the pivot (an eye, a pupil, a nostril): drawn on the pivot, the turn stays.
    turned = re.fullmatch(r'<ellipse fill="(#\w+)" cx="([-\d.]+)" cy="([-\d.]+)" rx="([\d.]+)" ry="([\d.]+)" '
                          r'transform="rotate\(([-\d.]+) ([-\d.]+) ([-\d.]+)\)"/>', inner)
    if turned and (float(turned.group(2)), float(turned.group(3))) == (px, py) == (float(turned.group(7)), float(turned.group(8))):
        return (f'<ellipse fill="{turned.group(1)}" cx="0" cy="0" rx="{turned.group(4)}" ry="{turned.group(5)}" '
                f'transform="rotate({turned.group(6)})"/>')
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
out = os.path.join(ART, "PonyKnight-Rig.svg")
with open(out, "w") as handle:
    handle.write(svg)
print("wrote", os.path.relpath(out), "with", svg.count("<g id="), "groups")
