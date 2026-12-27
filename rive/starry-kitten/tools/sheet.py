#!/usr/bin/env python3
"""Renders chosen frames of the file in one headless run and tiles them into one picture.

    python3 tools/sheet.py build/qc/story.png 12 60 120 180          # frames counted from the start
    python3 tools/sheet.py out.png --crop 620:560:600:440 --cols 6 data:playStory=1 30 60 90
    python3 tools/sheet.py out.png --keep build/qc/frames 0-480/4     # every 4th frame, the pngs kept

A number is a frame to capture (60 a second, ascending). `a-b/s` is a range. `data:<name>=<value>`,
`click:<x>,<y>` and `start:<name>=<value>` are sent to the file at that place in the list (`start:` before
the first frame). A `data` line and a click step the state machine themselves (one frame and three): the
count allows for it, so the frame numbers stay true.
"""
import argparse
import os
import shutil
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
PROJECT = os.path.join(HERE, "..")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("out")
    parser.add_argument("items", nargs="+")
    parser.add_argument("--crop", default="660:600:560:420", help="w:h:x:y on the 1254 artboard")
    parser.add_argument("--scale", type=float, default=0.5)
    parser.add_argument("--cols", type=int, default=5)
    parser.add_argument("--keep", help="a folder to keep the full frames in")
    args = parser.parse_args()

    work = args.keep or os.path.join(PROJECT, "build", "qc", "_sheet")
    shutil.rmtree(work, ignore_errors=True)
    os.makedirs(work)

    lines, shots, now, starts = [], [], 0, []
    for item in args.items:
        if item.startswith("start:"):
            starts.append("--data=" + item[6:])
        elif item.startswith("data:"):
            lines.append("data " + item[5:])
            now += 1
        elif item.startswith("click:"):
            lines.append("pointer click@" + item[6:])
            now += 3
        else:
            if "-" in item:
                span, _, step = item.partition("/")
                first, last = (int(v) for v in span.split("-"))
                frames = range(first, last + 1, int(step or 1))
            else:
                frames = [int(item)]
            for frame in frames:
                if frame > now:
                    lines.append(f"advance {frame - now}")
                    now = frame
                path = os.path.join(work, f"{len(shots):04d}.png")
                lines.append(f"screenshot {path}")
                shots.append((frame, path))
    lines.append("quit")

    run = subprocess.run(["rive", PROJECT, "--commands", *starts], input="\n".join(lines) + "\n",
                         capture_output=True, text=True)
    errors = [line for line in run.stdout.splitlines() if line.startswith("err")]
    if run.returncode or errors:
        sys.exit("\n".join(errors) or run.stderr[-2000:])

    cols = min(args.cols, len(shots))
    rows = -(-len(shots) // cols)
    w, h, x, y = (int(v) for v in args.crop.split(":"))
    scale = f"scale={int(w * args.scale)}:{int(h * args.scale)}:flags=lanczos"
    out = os.path.abspath(args.out)
    os.makedirs(os.path.dirname(out), exist_ok=True)
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", os.path.join(work, "%04d.png"),
                    "-vf", f"crop={w}:{h}:{x}:{y},{scale},tile={cols}x{rows}:padding=4:color=0x0B0C1C",
                    "-frames:v", "1", "-update", "1", out], check=True)
    print("wrote", os.path.relpath(out), "frames", " ".join(str(f) for f, _ in shots))


if __name__ == "__main__":
    main()
