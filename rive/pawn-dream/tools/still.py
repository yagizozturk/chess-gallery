"""The still picture of the rest pose, with a transparent background: preview/still.png, 660 px.

    python3 tools/still.py      (from rive/pawn-dream; needs ffmpeg)

The app shows it under the file for the file's first moment, and instead of it with Reduce Motion or
when the file fails to play, so it has to be the file's own first frame.

The CLI draws a capture over an opaque backdrop, so one capture has no transparency. This takes two, of
copies of the scene in build/still whose `Hit` rectangle (the invisible one at the very back) is made
solid white in one and solid black in the other, and works each pixel out from the pair:
alpha = 1 - (on white - on black), colour = on black / alpha. scene.rml is only read.
"""
import os
import subprocess

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WORK = os.path.join(HERE, "build", "still")
SIZE = 660


def capture(name, colour):
    scene = open(os.path.join(HERE, "scene.rml")).read()
    start = scene.index('opacity="0" name="Hit"')
    end = scene.index("</Shape>", start)
    hit = scene[start:end].replace('opacity="0" name="Hit"', 'opacity="1" name="Hit"')
    hit = hit.replace('colorValue="FFFFFFFF"', f'colorValue="{colour}"')
    folder = os.path.join(WORK, name)
    os.makedirs(folder, exist_ok=True)
    open(os.path.join(folder, "scene.rml"), "w").write(scene[:start] + hit + scene[end:])
    open(os.path.join(folder, "rive.yaml"), "w").write("name: still\nmain: PawnDream\n")
    shot = os.path.join(folder, "shot.png")
    lines = f"data isActive=false\nadvance 1\nscreenshot {shot}\nquit\n"
    subprocess.run(["rive", folder, "--commands"], input=lines, capture_output=True, text=True, check=True)
    raw = subprocess.run(
        ["ffmpeg", "-loglevel", "error", "-i", shot, "-vf", f"scale={SIZE}:{SIZE}:flags=lanczos",
         "-f", "rawvideo", "-pix_fmt", "rgba", "-"],
        capture_output=True, check=True,
    ).stdout
    assert len(raw) == SIZE * SIZE * 4, "the capture did not decode"
    return raw


white, black = capture("white", "FFFFFFFF"), capture("black", "FF000000")
out = bytearray(len(black))
for i in range(0, len(black), 4):
    # each channel gives alpha; the three agree up to rounding, so take their mean
    alpha = 255 - (white[i] - black[i] + white[i + 1] - black[i + 1] + white[i + 2] - black[i + 2]) / 3
    alpha = max(0.0, min(255.0, alpha))
    if alpha < 0.5:
        continue
    for c in range(3):
        out[i + c] = min(255, round(black[i + c] * 255 / alpha))
    out[i + 3] = round(alpha)

target = os.path.join(HERE, "preview", "still.png")
subprocess.run(
    ["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgba", "-s", f"{SIZE}x{SIZE}", "-i", "-",
     target],
    input=bytes(out), check=True,
)
print("wrote preview/still.png")
