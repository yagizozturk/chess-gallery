#!/usr/bin/env python3
"""Assembles art/StarryKitten-Rig.svg: the 80 parts of art/Parts nested the way the rig moves them.

    python3 tools/rig_svg.py            # writes art/StarryKitten-Rig.svg and prints the bone numbers

Every part becomes a group that sits on its pivot, so a rotation or a scale keyed on it turns around
that point. The parts keep the order they are painted in (01 at the back, 80 in front), except that
the tail is inside the torso (it is the same cream as the legs it now covers) and the pot is listed
before the cat (scene.rml puts it back between the body, the painting arm and the head with two draw
rules). `rive svg art/StarryKitten-Rig.svg` turned this file into the nodes of scene.rml, once.
scene.rml is the source from then on and is edited by hand: do not convert again over it. What was
added there by hand: the bones (the groups T1 to T4, Upper, Fore and Hand became bones), the IK of the
arm and the skin of its two strokes, the Solo of each eye and of the mouth, the draw rules of the pot,
the empty points and every id.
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

GROUND = (992.0, 968.0)             # between the feet, on the ground line: the cat squashes and jumps from here
HIPS = (1000.0, 935.0)              # the bottom of the body: the torso leans, crouches and rises from here
NECK = (984.0, 727.0)               # the designer's turning point of the head
SHOULDER = (946.0, 761.0)           # the three joints of the painting arm, as drawn
ELBOW = (894.0, 746.0)
WRIST = (865.0, 706.0)
REST_SHOULDER = (983.0, 785.0)      # where the resting arm's stroke starts, under the chin
EYE_TURN = 27.0                     # the closed eye's arc is drawn turned by this much; the open eye closes onto it
PRINT = (783.0, 679.0)              # the paw print on the canvas
CANVAS = (638.0, 560.0)

# The tail: four bones through the middle of the three strokes. J1 cuts the base stroke in half.
TAIL = [(1026.0, 849.0), (1076.0, 860.0), (1096.0, 843.0), (1093.0, 785.0), (1110.0, 762.0)]

# Groups the drawing does not have, and pivots the drawing gives more exactly than the table.
PIVOTS.update({
    "StaticPainter": (0, 0), "Easel_Back": (0, 0), "Easel_Front": (0, 0),
    "Canvas_Kick": CANVAS, "Painting": CANVAS,
    "Paw_Print": PRINT, "Magic_Star": PRINT,
    "Shimmer": (772, 383),
    "Pot": (848, 968), "Pot_Back": (848, 968), "Pot_Front": (848, 968),
    "Paint_Drip": (868, 901),       # the drip hangs from the rim
    "Kitten": GROUND, "Cat": GROUND,
    "Leg_Far": (955, 945), "Leg_Near": (1035, 945),     # the ankles: a leg leans and stretches from its foot
    "Torso_Pivot": HIPS, "Torso": HIPS, "Breath": HIPS,
    "Head": NECK,
    "Mouth_Solo": PIVOTS["Mouth"],
    "Rest_Arm": REST_SHOULDER, "Rest_Paw": (937, 768),
})


def turned(point, degrees):
    """`point` seen from a frame turned by `degrees`."""
    a = math.radians(degrees)
    return (point[0] * math.cos(a) + point[1] * math.sin(a), -point[0] * math.sin(a) + point[1] * math.cos(a))


def angle(a, b):
    return math.degrees(math.atan2(b[1] - a[1], b[0] - a[0]))


def dist(a, b):
    return math.hypot(b[0] - a[0], b[1] - a[1])


def source(name):
    with open(os.path.join(ART, "Parts", FILES[name])) as handle:
        return re.search(r'<g id="[^"]+">(.*)</g></svg>', handle.read(), re.S).group(1)


def art(name, pivot):
    """The drawing of one part, in the space of a group that sits on `pivot`."""
    px, py = pivot
    inner = source(name)
    # A drawing turned around the pivot (an easel leg): the turn first, so its angle reads plainly.
    spun = re.fullmatch(r'<g transform="rotate\(([-\d.]+) ([-\d.]+) ([-\d.]+)\)">(.*)</g>', inner, re.S)
    if spun and (float(spun.group(2)), float(spun.group(3))) == (px, py):
        return (f'<g transform="rotate({spun.group(1)})"><g transform="translate({-px:g} {-py:g})">'
                f'{spun.group(4)}</g></g>')
    return f'<g transform="translate({-px:g} {-py:g})">{inner}</g>'


def pieces(name):
    """The shapes of a part, one string each."""
    return re.findall(r"<(?:path|ellipse|rect)[^>]*/>", source(name))


def eye(side):
    """One eye: the closed arc, and the open eye (white and pupil) in a frame turned like the arc, so that a
    scale across it closes the eye onto the arc. Inside, a frame turned back: the pupil's x and y are upright."""
    cx, cy = PIVOTS[f"Eye_{side}"]
    px, py = PIVOTS[f"Pupil_{side}"]
    return f"""<g id="Eye_{side}" transform="translate({cx - NECK[0]:g} {cy - NECK[1]:g})">
  <g id="Blink_{side}" transform="rotate({EYE_TURN:g})">
    <path fill="none" stroke="#301F2A" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" d="M-14 3q14 -22 28 0"/>
  </g>
  <g id="Open_{side}" transform="rotate({EYE_TURN:g})">
    <g id="Upright_{side}" transform="rotate({-EYE_TURN:g})">
      <g id="White_{side}"><ellipse fill="#FFFFFF" cx="0" cy="0" rx="19" ry="23" transform="rotate(33)"/></g>
      <g id="Pupil_{side}" transform="translate({px - cx:g} {py - cy:g})"><ellipse fill="#301F2A" cx="0" cy="0" rx="9" ry="15" transform="rotate(37)"/></g>
    </g>
  </g>
</g>
"""


def mouth():
    px, py = PIVOTS["Mouth"]
    return (f'<g id="Mouth_Solo" transform="translate({px - NECK[0]:g} {py - NECK[1]:g})">\n'
            f'  <g id="Mouth">{art("Mouth", (px, py))}</g>\n'
            f'  <g id="Happy_Mouth">{art("Happy_Mouth", (px, py))}</g>\n</g>\n')


def star(n):
    """A star of the painting: the halo and the core are two groups on the star's middle."""
    cx, cy = PIVOTS[f"Star_{n}"]
    return (f'<g id="Star_{n}" transform="translate({cx - CANVAS[0]:g} {cy - CANVAS[1]:g})">\n'
            f'  <g id="Star_{n}_Halo"><ellipse fill="#6FB3FA" cx="0" cy="0" rx="20" ry="20"/></g>\n'
            f'  <g id="Star_{n}_Core"><ellipse fill="#FFE544" cx="0" cy="0" rx="14" ry="14"/></g>\n</g>\n')


def windows():
    out = f'<g id="Windows" transform="translate({-CANVAS[0]:g} {-CANVAS[1]:g})">\n'
    for i, rect in enumerate(pieces("Windows"), 1):
        x, y = (float(v) for v in re.search(r'x="([\d.]+)" y="([\d.]+)"', rect).groups())
        out += (f'  <g id="Window_{i}" transform="translate({x + 5.5:g} {y + 7:g})">'
                f'<rect x="-5.5" y="-7" width="11" height="14" rx="2" fill="#FFE544"/></g>\n')
    return out + "</g>\n"


def paw_print():
    """The print: the pad and the four toe beans, each a group, on the print's middle."""
    shapes = pieces("Paw_Print")
    out = f'<g id="Paw_Print" transform="translate({PRINT[0] - CANVAS[0]:g} {PRINT[1] - CANVAS[1]:g})">\n'
    for name, shape in zip(("Pad", "Toe_1", "Toe_2", "Toe_3", "Toe_4"), shapes):
        out += f'  <g id="Print_{name}"><g transform="translate({-PRINT[0]:g} {-PRINT[1]:g})">{shape}</g></g>\n'
    return out + "</g>\n"


def magic_star():
    """Not in the drawing: the small golden star the print turns into at the reset, and the band of light
    that crosses the canvas. Both are hidden at rest."""
    return (f'<g id="Magic_Star" transform="translate({PRINT[0] - CANVAS[0]:g} {PRINT[1] - CANVAS[1]:g})">'
            f'<path fill="#FFE544" d="M0 -30Q5 -5 30 0Q5 5 0 30Q-5 5 -30 0Q-5 -5 0 -30Z"/></g>\n')


def shimmer():
    px, py = PIVOTS["Shimmer"]
    return (f'<g id="Shimmer" transform="translate({px - CANVAS[0]:g} {py - CANVAS[1]:g})">'
            f'<path fill="#FFE544" d="M0 0H64L4 352H-60Z"/></g>\n')


def paint_surface():
    shapes = pieces("Paint_Surface")
    px, py = PIVOTS["Pot"]
    out = f'<g id="Paint_Surface" transform="translate(0 {893 - py:g})">\n'
    for name, shape, cy in (("Paint_Edge", shapes[0], 893), ("Paint_Top", shapes[1], 897)):
        out += (f'  <g id="{name}" transform="translate(0 {cy - 893:g})">'
                f'<g transform="translate({-px:g} {-cy:g})">{shape}</g></g>\n')
    return out + "</g>\n"


def tail():
    """Four bones. A bone is a frame at its joint, turned along the bone; the next bone starts at its tip. The
    drawing of each piece is turned back, so it sits as drawn. The base stroke is cut in two at J1: the two
    halves draw the same curve (a quadratic cut at its middle)."""
    j = TAIL
    turn = [angle(j[i], j[i + 1]) for i in range(4)]
    length = [dist(j[i], j[i + 1]) for i in range(4)]
    stroke = 'fill="none" stroke="#FFE9CC" stroke-width="34" stroke-linecap="round" stroke-linejoin="round"'
    halves = [f'<path {stroke} d="{d}"/>' for d in ("M1026 849Q1058 865.5 1076 860", "M1076 860Q1094 854.5 1098 827")]

    def held(i, inner):
        return f'<g transform="rotate({-turn[i]:.4f})"><g transform="translate({-j[i][0]:g} {-j[i][1]:g})">{inner}</g></g>'

    out = f'<g id="T1" transform="translate({j[0][0] - HIPS[0]:g} {j[0][1] - HIPS[1]:g}) rotate({turn[0]:.4f})">\n'
    out += f'  <g id="Tail_Base_A">{held(0, halves[0])}</g>\n'
    out += f'  <g id="T2" transform="translate({length[0]:.4f} 0) rotate({turn[1] - turn[0]:.4f})">\n'
    out += f'    <g id="Tail_Base_B">{held(1, halves[1])}</g>\n'
    out += f'    <g id="T3" transform="translate({length[1]:.4f} 0) rotate({turn[2] - turn[1]:.4f})">\n'
    out += f'      <g id="Tail_Middle">{held(2, source("Tail_Middle"))}</g>\n'
    out += f'      <g id="T4" transform="translate({length[2]:.4f} 0) rotate({turn[3] - turn[2]:.4f})">\n'
    out += f'        <g id="Tail_Tip">{held(3, source("Tail_Tip"))}</g>\n'
    out += "      </g>\n    </g>\n  </g>\n</g>\n"
    return out


def arm():
    """The painting arm. The two strokes are placeholders: scene.rml skins them to the bones, point by point.
    Upper, Fore and Hand become bones; the paw and its coat of paint hang from Hand, turned back so they sit
    as drawn. Paw_Squash is in the bone's frame: its x runs along the forearm."""
    up, fore = angle(SHOULDER, ELBOW), angle(ELBOW, WRIST)
    out = f'<g id="Upper_Arm">{art("Upper_Arm", HIPS)}</g>\n<g id="Forearm">{art("Forearm", HIPS)}</g>\n'
    out += f'<g id="Upper" transform="translate({SHOULDER[0] - HIPS[0]:g} {SHOULDER[1] - HIPS[1]:g}) rotate({up:.4f})">\n'
    out += f'  <g id="Fore" transform="translate({dist(SHOULDER, ELBOW):.4f} 0) rotate({fore - up:.4f})">\n'
    out += f'    <g id="Hand" transform="translate({dist(ELBOW, WRIST):.4f} 0)">\n'
    out += f'      <g id="Paw_Squash"><g id="Paw_Hold" transform="rotate({-fore:.4f})">\n'
    out += f'        <g id="Paw">{art("Paw", WRIST)}</g>\n'
    out += f'        <g id="Paint_Coat">{art("Paint_Coat", WRIST)}</g>\n'
    out += "      </g></g>\n    </g>\n  </g>\n</g>\n"
    return out


def rest_arm():
    sx, sy = REST_SHOULDER
    px, py = PIVOTS["Rest_Paw"]
    return (f'<g id="Rest_Arm" transform="translate({sx - HIPS[0]:g} {sy - HIPS[1]:g})">\n'
            f'  <g id="Rest_Arm_Art">{art("Rest_Arm", (sx, sy))}</g>\n'
            f'  <g id="Rest_Paw" transform="translate({px - sx:g} {py - sy:g})">{art("Rest_Paw", (px, py))}</g>\n</g>\n')


CUSTOM = {
    "Eye_L": lambda: eye("L"), "Eye_R": lambda: eye("R"), "Mouth_Solo": mouth,
    "Star_1": lambda: star(1), "Star_2": lambda: star(2), "Star_3": lambda: star(3),
    "Star_4": lambda: star(4), "Star_5": lambda: star(5),
    "Windows": windows, "Paw_Print": paw_print, "Magic_Star": magic_star, "Shimmer": shimmer,
    "Paint_Surface": paint_surface, "Tail": tail, "Paint_Arm": arm, "Rest_Arm": rest_arm,
}

# Back to front, as SVG paints. A tuple is a group and its children.
TREE = [
    "Ground",
    ("StaticPainter", [
        "Shoes", "Trousers", "Coat", "Far_Sleeve", "Neck", "Ginger_Hair", "Artist_Face", "Ear", "Curls", "Beard",
        "Artist_Mouth", "Artist_Nose", "Artist_Eye_L", "Artist_Pupil_L", "Artist_Eye_R", "Artist_Pupil_R",
        "Artist_Brows", "Chin_Hand", "Brush_Sleeve", "Brush", "Brush_Hand",
    ]),
    ("Easel_Back", ["Leg_L", "Leg_M", "Leg_R", "Post"]),
    ("Canvas_Kick", [
        "Canvas",
        ("Painting", [
            "Sky", "Sky_Spiral", "Sky_Wave", "Horizon", "Hills", "Village", "Windows", "Cypress",
            "Moon_Halo", "Moon", "Star_1", "Star_2", "Star_3", "Star_4", "Star_5",
            "Shimmer", "Paw_Print", "Magic_Star",
        ]),
    ]),
    ("Easel_Front", ["Clamp", "Shelf"]),
    ("Pot", [
        ("Pot_Back", ["Pot_Base", "Pot_Rim", "Paint_Surface"]),
        ("Pot_Front", ["Pot_Front_Wall", "Paint_Drip"]),
    ]),
    ("Kitten", [
        ("Cat", [
            "Leg_Far", "Foot_Far", "Leg_Near", "Foot_Near",
            ("Torso_Pivot", [
                ("Torso", [
                    "Tail",
                    ("Breath", [
                        "Body", "Ginger_Spot", "Chest", "Neck_Shade",
                        "Paint_Arm",
                        "Rest_Arm",
                        ("Head", [
                            "Ear_L", "Ear_R", "Face", "Forehead", "Eye_L", "Eye_R", "Nose", "Mouth_Solo",
                        ]),
                    ]),
                ]),
            ]),
        ]),
    ]),
]

FILES["Pot_Front_Wall"] = FILES["Pot_Front"]
PIVOTS["Pot_Front_Wall"] = PIVOTS["Pot_Front"]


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


if __name__ == "__main__":
    svg = '<svg xmlns="http://www.w3.org/2000/svg" width="1254" height="1254" viewBox="0 0 1254 1254">\n'
    svg += '<g id="Root">\n'
    for top in TREE:
        svg += emit(top, (0, 0), 1)
    svg += "</g>\n</svg>\n"
    out = os.path.join(ART, "StarryKitten-Rig.svg")
    with open(out, "w") as handle:
        handle.write(svg)
    print("wrote", os.path.relpath(out), "with", svg.count("<g id="), "groups")

    rad = math.radians
    print("\nThe bones, as scene.rml writes them (angles in radians):")
    turn = [angle(TAIL[i], TAIL[i + 1]) for i in range(4)]
    for i in range(4):
        rel = turn[i] - (turn[i - 1] if i else 0)
        print(f"  T{i + 1}  rotation {rad(rel):.6f}  length {dist(TAIL[i], TAIL[i + 1]):.3f}")
    up, fore = angle(SHOULDER, ELBOW), angle(ELBOW, WRIST)
    print(f"  Upper  x {SHOULDER[0] - HIPS[0]:g}  y {SHOULDER[1] - HIPS[1]:g}  rotation {rad(up):.6f}  length {dist(SHOULDER, ELBOW):.3f}")
    print(f"  Fore   rotation {rad(fore - up):.6f}  length {dist(ELBOW, WRIST):.3f}")
    print("\nThe skin of the arm (tendons are the bones at rest, in artboard pixels):")
    for name, origin, a in (("Upper", SHOULDER, up), ("Fore", ELBOW, fore), ("Hand", WRIST, fore)):
        c, s = math.cos(rad(a)), math.sin(rad(a))
        print(f'  <Tendon xx="{c:.6f}" xy="{s:.6f}" yx="{-s:.6f}" yy="{c:.6f}" tx="{origin[0]:g}" ty="{origin[1]:g}" name="{name}"/>')
