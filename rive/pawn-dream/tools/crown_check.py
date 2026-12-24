"""Does the queen's crown stay clear of the mirror frame?

    python3 tools/crown_check.py [gap ...]      (from rive/pawn-dream; default gaps: 1 2 4)

As drawn, the crown's left ball is 7 px from the inner edge of the frame, so the queen's keys have very
little room (scene.rml, the note above DreamOfPromotion). This plays the story, a tap and 50 s of idle
headless, and on every frame reads the colour at a ring of points `gap` px inside the frame's inner edge,
around the top half of the glass. A crown colour on the ring means the crown came that close.

The glass is an ellipse of 432 x 622 around (750, 606); the frame covers its outer 13 px. Only prints.
"""
import math
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHOT = os.path.join(HERE, "build", "crown_check.png")
FRAME_COVERS = 13


def ring(gap):
    k = FRAME_COVERS + gap
    return [
        (round(750 + (216 - k) * math.cos(math.radians(d))), round(606 + (311 - k) * math.sin(math.radians(d))))
        for d in range(180, 361, 3)
    ]


def crown_colour(argb):
    r, g, b = int(argb[2:4], 16), int(argb[4:6], 16), int(argb[6:8], 16)
    return r > 0xD8 and g > 0xC0 and b > 0x90


def frames(points):
    lines = ["advance 10", "data playStory=1"]
    for _ in range(400):
        lines += ["advance 1", f"screenshot {SHOT}"]
    lines.append("data onTap=1")
    for _ in range(130):
        lines += ["advance 1", f"screenshot {SHOT}"]
    for _ in range(1500):
        lines += ["advance 2", f"screenshot {SHOT}"]
    flags = [f"--probe={x},{y}" for x, y in points]
    out = subprocess.run(
        ["rive", HERE, "--commands", "--scale=0.2", *flags],
        input="\n".join(lines) + "\n", stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True,
    ).stdout
    shots, colours = [], []
    for line in out.splitlines():
        if line.startswith("probe "):
            colours.append(line.split()[2])
        elif line.startswith("ok screenshot"):
            shots.append(colours)
            colours = []
    return shots


os.makedirs(os.path.dirname(SHOT), exist_ok=True)
for gap in [int(a) for a in sys.argv[1:]] or [1, 2, 4]:
    shots = frames(ring(gap))
    hit = [i for i, colours in enumerate(shots) if any(crown_colour(c) for c in colours)]
    verdict = "clear" if not hit else f"the crown is there on {len(hit)} frames, first at frame {hit[0]}"
    print(f"{gap} px inside the frame, {len(shots)} frames: {verdict}")
