#!/usr/bin/env python3
"""Assembles art/MonaLisa-Rig.svg: the 53 parts of art/Parts nested the way the rig moves them.

    python3 tools/rig_svg.py            # writes art/MonaLisa-Rig.svg

Every part becomes a group that sits on its pivot (art/Pivots.csv), so a rotation or a scale keyed on it
turns around that point. The parts keep the order they are painted in (01 at the back, 53 in front).
`rive svg art/MonaLisa-Rig.svg` turned this file into the nodes of scene.rml, once. scene.rml is the
source from then on and is edited by hand: do not convert again over it. What was added there by hand:
the two arm bones and their IK, the skin of the sleeve and the fold (tools/arm_weights.py), the Solo of
each eye, the draw rules of the thumb and the index, the constraints and the empty points.
"""
import csv
import math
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

C7 = (859.05, 847.5)                # the knight's square: the bottom centre of the piece
SHOULDER = (490.0, 733.0)
ELBOW = (548.0, 790.0)              # in the drape's lower kink
WRIST = (719.0, 636.0)
PINCH = (846.0, 722.0)              # where the thumb and the index meet, on the knight's ear
EYE_TURN = -20.0                    # the eyes are drawn turned by this much
MOUTH_TURN = math.degrees(math.atan2(-9, 41))   # the smile's chord, (428, 583) to (469, 574)
BLINK_LINE = 5.4                    # where the closed eye's curve crosses the middle of the eye, in the eye's frame
LID_TOP = -28.0                     # the top of the lid's dome, in the eye's frame

# Groups the drawing does not have, and pivots the drawing gives more exactly than the table.
PIVOTS.update({
    "Painting": PIVOTS["Frame"],
    "MonaLisa": (400, 915),         # she leans from the bottom of the frame
    "Body": (400, 915),             # and breathes from there
    "Head": (402, 612),             # the top of the neck, behind the chin
    "EyeSolo_L": PIVOTS["Eye_L"], "EyeSolo_R": PIVOTS["Eye_R"],
    "Mouth": (447.5, 584),          # the middle of the calm mouth
    "Reach": (0, 0),
    "Arm": SHOULDER,
    "Hand": PINCH, "Hand_Rot": PINCH,
    "Chess": PIVOTS["Board"],
    "Knight": C7, "Shadow": C7,
    "Rook": (1013.53, 855.5), "Pawn_Black": (790.55, 932.5), "Pawn_White": (914.21, 938.5),
    "Spark": C7,
})

FORE_TURN = math.degrees(math.atan2(WRIST[1] - ELBOW[1], WRIST[0] - ELBOW[0]))


def turned(point, degrees):
    """`point` seen from a frame turned by `degrees`."""
    a = math.radians(degrees)
    return (point[0] * math.cos(a) + point[1] * math.sin(a), -point[0] * math.sin(a) + point[1] * math.cos(a))


def eye(side):
    """One eye, in its own turned frame: the open eye (white, pupil, lid) and the closed one."""
    cx, cy = PIVOTS[f"Eye_{side}"]
    half = 29 if side == "L" else 22
    lash_from = -32 if side == "L" else -25
    lash = 61 if side == "L" else 47
    px, py = PIVOTS[f"Pupil_{side}"]
    u, v = turned((px - cx, py - cy), EYE_TURN)
    head = PIVOTS["Head"]
    return f"""<g id="EyeSolo_{side}" transform="translate({cx - head[0]:g} {cy - head[1]:g}) rotate({EYE_TURN:g})">
  <g id="Blink_{side}" transform="rotate({-EYE_TURN:g})">
    <path fill="none" stroke="#502619" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" d="M{-half} 0q{half} 18 {2 * half} -13"/>
  </g>
  <g id="Open_{side}" transform="translate(0 {BLINK_LINE:g})">
    <g id="Eye_{side}" transform="translate(0 {-BLINK_LINE:g})"><ellipse fill="#FFF9F3" cx="0" cy="0" rx="{half}" ry="25"/></g>
    <g id="Pupil_{side}" transform="translate({u:.3f} {v - BLINK_LINE:.3f})"><ellipse fill="#312023" cx="0" cy="0" rx="10" ry="13" transform="rotate({18 - EYE_TURN:g})"/></g>
    <g id="Lid_{side}" transform="translate(0 {LID_TOP - BLINK_LINE:g})">
      <path fill="#E9915F" d="M{-half} 20q{half} -40 {2 * half} 0Z"/>
      <path fill="none" stroke="#4A2117" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" d="M{lash_from} 20h{lash}"/>
    </g>
  </g>
</g>
"""


def mouth():
    """The smile, drawn in a frame that lies along its chord, so a scale across it flattens it to the calm mouth."""
    px, py = PIVOTS["Mouth"]
    head = PIVOTS["Head"]
    points = [turned((x - px, y - py), MOUTH_TURN) for x, y in ((428, 583), (453, 600), (469, 574))]
    d = "M%.3f %.3fQ%.3f %.3f %.3f %.3f" % (*points[0], *points[1], *points[2])
    return f"""<g id="Mouth" transform="translate({px - head[0]:g} {py - head[1]:g}) rotate({MOUTH_TURN:.4f})">
  <g id="Smile"><path fill="none" stroke="#AC4F2A" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" d="{d}"/></g>
</g>
"""


def cuff():
    """The cuff, as it will hang from the forearm bone: a frame at the elbow along the bone, the drawing turned back."""
    cx, cy = PIVOTS["Cuff"]
    u, v = turned((cx - ELBOW[0], cy - ELBOW[1]), FORE_TURN)
    return (f'<g id="Fore" transform="translate({ELBOW[0] - SHOULDER[0]:g} {ELBOW[1] - SHOULDER[1]:g}) rotate({FORE_TURN:.4f})">\n'
            f'  <g id="Cuff" transform="translate({u:.3f} {v:.3f}) rotate({-FORE_TURN:.4f})">{art("Cuff", (cx, cy))}</g>\n</g>\n')


CUSTOM = {"EyeSolo_L": lambda: eye("L"), "EyeSolo_R": lambda: eye("R"), "Mouth": mouth, "Fore": cuff}

# Back to front, as SVG paints. A tuple is a group and its children.
TREE = [
    "Ground",
    ("Painting", [
        "Sky", "Hills", "Valley", "River",
        ("MonaLisa", [
            ("Body", [
                "Hair_Back", "Hair_R", "Neck", "Dress", "Neckline",
                ("Head", [
                    "Face", "Hair_L", "Hair_Part", "EyeSolo_L", "EyeSolo_R",
                    "Brow_L", "Brow_R", "Nose", "Mouth",
                ]),
                "Rest_Sleeve",
            ]),
        ]),
        "Frame", "Corner_TL", "Corner_TR", "Corner_BL", "Corner_BR", "Crest", "Finial",
        "Rest_Hand",
    ]),
    ("Reach", [
        ("Arm", ["Sleeve", "Fold", "Fore"]),
        ("Hand", [
            ("Hand_Rot", ["Wrist", "Palm", "Little_Finger", "Middle_Finger", "Thumb", "Index"]),
        ]),
    ]),
    ("Chess", ["Board", "Rook", "Pawn_Black", "Shadow", "Knight", "Pawn_White"]),
    ("Spark", ["Ray_A", "Ray_B", "Ray_C"]),
]


def art(name, pivot):
    """The drawing of one part, in the space of a group that sits on `pivot`."""
    px, py = pivot
    with open(os.path.join(ART, "Parts", FILES[name])) as handle:
        source = handle.read()
    inner = re.search(r'<g id="[^"]+">(.*)</g></svg>', source, re.S).group(1)
    # A piece drawn around its own foot: the foot is the pivot, so the drawing is used as it is.
    placed = re.fullmatch(r'<g transform="translate\(([-\d.]+) ([-\d.]+)\)">(.*)</g>', inner, re.S)
    if placed and (float(placed.group(1)), float(placed.group(2))) == (px, py):
        return placed.group(3)
    # A drawing turned around the pivot (a ray): the turn first, so its angle reads plainly.
    spun = re.fullmatch(r'<g transform="rotate\(([-\d.]+) ([-\d.]+) ([-\d.]+)\)">(.*)</g>', inner, re.S)
    if spun and (float(spun.group(2)), float(spun.group(3))) == (px, py):
        return (f'<g transform="rotate({spun.group(1)})"><g transform="translate({-px:g} {-py:g})">'
                f'{spun.group(4)}</g></g>')
    return f'<g transform="translate({-px:g} {-py:g})">{inner}</g>'


def emit(node, parent, depth):
    pad = "  " * depth
    if isinstance(node, str):
        if node in CUSTOM:
            return "".join(pad + line + "\n" for line in CUSTOM[node]().splitlines())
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
out = os.path.join(ART, "MonaLisa-Rig.svg")
with open(out, "w") as handle:
    handle.write(svg)
print("wrote", os.path.relpath(out), "with", svg.count("<g id="), "groups")
