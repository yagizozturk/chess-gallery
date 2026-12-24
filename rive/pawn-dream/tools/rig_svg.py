#!/usr/bin/env python3
"""Assembles art/PawnDream-Rig.svg: the 43 parts of art/Parts nested the way the rig moves them.

    python3 tools/rig_svg.py            # writes art/PawnDream-Rig.svg

Every part becomes a group that sits on its pivot (art/Pivots.csv), so a rotation or a scale keyed on it
turns around that point. The parts keep the order they are painted in (01 at the back, 43 in front).
`rive svg art/PawnDream-Rig.svg` turned this file into the nodes of scene.rml, once. scene.rml is the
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

# Groups the drawing does not have: roots, the two breathing bodies, what a Solo will swap.
PIVOTS.update({
    "Pawn": (350, 993), "Pawn_Breath": (350, 993),
    "Mirror": (750, 606),
    "Queen": (744, 897), "Queen_Breath": (744, 897),
    "Pawn_EyeSolo_L": PIVOTS["Pawn_Eye_L"], "Pawn_Open_L": PIVOTS["Pawn_Eye_L"],
    "Pawn_EyeSolo_R": PIVOTS["Pawn_Eye_R"], "Pawn_Open_R": PIVOTS["Pawn_Eye_R"],
    "Pawn_MouthSolo": PIVOTS["Pawn_Mouth"],
    "Queen_EyeSolo_L": PIVOTS["Queen_Eye_L"], "Queen_Open_L": PIVOTS["Queen_Eye_L"],
    "Queen_EyeSolo_R": PIVOTS["Queen_Eye_R"], "Queen_Open_R": PIVOTS["Queen_Eye_R"],
    "Queen_MouthSolo": PIVOTS["Queen_Mouth"],
    "Spark_L_Twinkle": PIVOTS["Spark_L"], "Spark_R_Twinkle": PIVOTS["Spark_R"],
    "Gleam_Sweep": PIVOTS["Gleam"],
})


def eye(who, side):
    return [(f"{who}_EyeSolo_{side}", [
        (f"{who}_Open_{side}", [f"{who}_Eye_{side}", f"{who}_Pupil_{side}"]),
        f"{who}_Blink_{side}",
    ])]


def face(who):
    return ([f"{who}_Brow_L"] + eye(who, "L") + [f"{who}_Brow_R"] + eye(who, "R")
            + [(f"{who}_MouthSolo", [f"{who}_Mouth", f"{who}_Smile"])])


# Back to front, as SVG paints. A tuple is a group and its children; "@Name" is that group's own art.
TREE = [
    "Ground",
    ("Mirror", [
        "Stand_L", "Stand_R", "Crest", "Glass",
        ("Gleam", ["@Gleam", "Gleam_Sweep"]),
        ("Queen", [("Queen_Breath", [
            "Queen_Stem", "Queen_Base", "Queen_Collar",
            ("Queen_Head", ["@Queen_Head"] + face("Queen") + ["Queen_Crown"]),
        ])]),
        ("Spark_L", [("Spark_L_Twinkle", ["@Spark_L"])]),
        ("Spark_R", [("Spark_R_Twinkle", ["@Spark_R"])]),
        "Frame", "Hinge_L", "Hinge_R",
    ]),
    ("Pawn", [
        ("Pawn_Breath", [
            "Pawn_Stem", "Pawn_Base", "Pawn_Collar",
            ("Pawn_Head", ["@Pawn_Head"] + face("Pawn")),
        ]),
        "Pawn_Ray_A", "Pawn_Ray_B", "Pawn_Ray_C",
    ]),
]

# The band of the gleam that sweeps: the middle band of 06-Gleam.svg, the same colour.
SWEEP = '<path fill="#95DEDA" d="M578 734L925 384L945 449L611 805Z"/>'


def art(name, pivot):
    """The drawing of one part, in the space of a group that sits on `pivot`."""
    if name == "Gleam_Sweep":
        inner = SWEEP
    else:
        with open(os.path.join(ART, "Parts", FILES[name])) as handle:
            source = handle.read()
        inner = re.search(r'<g id="[^"]+">(.*)</g></svg>', source, re.S).group(1)
    px, py = pivot
    # A part drawn as "move to the pivot, turn": the move is the group's own, the turn stays.
    turned = re.fullmatch(r'<g transform="translate\(([-\d.]+) ([-\d.]+)\)( rotate\(([-\d.]+)\))?">(.*)</g>', inner, re.S)
    if turned and (float(turned.group(1)), float(turned.group(2))) == (px, py):
        if turned.group(4):
            return f'<g transform="rotate({turned.group(4)})">{turned.group(5)}</g>'
        return turned.group(5)
    # An ellipse turned around the pivot (a pupil): drawn on the pivot, the turn stays.
    pupil = re.fullmatch(r'<ellipse fill="(#\w+)" cx="([-\d.]+)" cy="([-\d.]+)" rx="([\d.]+)" ry="([\d.]+)" '
                         r'transform="rotate\(([-\d.]+) ([-\d.]+) ([-\d.]+)\)"/>', inner)
    if pupil and (float(pupil.group(2)), float(pupil.group(3))) == (px, py) == (float(pupil.group(7)), float(pupil.group(8))):
        return (f'<ellipse fill="{pupil.group(1)}" cx="0" cy="0" rx="{pupil.group(4)}" ry="{pupil.group(5)}" '
                f'transform="rotate({pupil.group(6)})"/>')
    return f'<g transform="translate({-px:g} {-py:g})">{inner}</g>'


def emit(node, parent, depth):
    pad = "  " * depth
    if isinstance(node, str):
        if node.startswith("@"):
            return f"{pad}{art(node[1:], parent)}\n"
        name, children = node, [f"@{node}"]
    else:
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
out = os.path.join(ART, "PawnDream-Rig.svg")
with open(out, "w") as handle:
    handle.write(svg)
print("wrote", os.path.relpath(out), "with", svg.count("<g id="), "groups")
