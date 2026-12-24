"""When does it blink, gleam and jump? Plays the file headless and prints the moments, in seconds.

    python3 tools/timing_check.py [seconds] [second=command ...]      (from rive/pawn-dream)

    python3 tools/timing_check.py 150                      two and a half minutes left alone
    python3 tools/timing_check.py 8 "1=data onTap=1" "2=data onTap=1"     a tap, and one more during it
    python3 tools/timing_check.py 60 "0.5=data isActive=false" "20=data isActive=true"

It reads the colour at four points on every frame and reports when one differs from the first frame:
  jump    above the pawn's head: the pawn is in the air (the story's jump, or the tap's)
  pawn    the white of the pawn's left eye: a blink, or the eye shut or looking away
  queen   the white of the queen's left eye: the same for her
  gleam   a point on the glass the light band crosses
A headless run always draws the same random numbers, so two runs print the same; the waits inside one
run differ from each other, which is what to look for. Only prints.
"""
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHOT = os.path.join(HERE, "build", "timing_check.png")
POINTS = {"jump": (350, 600), "pawn": (332, 734), "queen": (693, 534), "gleam": (640, 640)}

seconds = float(sys.argv[1]) if len(sys.argv) > 1 else 60
events = sorted((float(a.split("=", 1)[0]), a.split("=", 1)[1]) for a in sys.argv[2:])

lines, stamps, frame, done = [], [], 0, 0
while frame < seconds * 60:
    while done < len(events) and events[done][0] * 60 <= frame:
        lines.append(events[done][1])
        done += 1
    lines += ["advance 1", f"screenshot {SHOT}"]
    frame += 1
    stamps.append(frame)

os.makedirs(os.path.dirname(SHOT), exist_ok=True)
flags = [f"--probe={x},{y}" for x, y in POINTS.values()]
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
    elif line.startswith("err"):
        print(line)

for index, name in enumerate(POINTS):
    spans, since = [], None
    for stamp, colours in zip(stamps, shots):
        changed = colours[index] != shots[0][index]
        if changed and since is None:
            since = stamp
        elif not changed and since is not None:
            spans.append((since, stamp))
            since = None
    if since is not None:
        spans.append((since, stamps[-1]))
    print(f"{name:6}" + "  ".join(f"{a / 60:.2f}-{b / 60:.2f}" for a, b in spans))
