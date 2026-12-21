#!/usr/bin/env python3
"""Prints the keys of one looping sine track, to paste into scene.rml by hand.

A bone of the mane swings as  rest + amplitude * sin(2 pi (frame / period - lag)).  A timeline cannot
start in the middle of a swing with one ease, so the track has four keys: frame 0, the two turning
points and the last frame. The swing between the turning points is one sine ease; the two pieces that
meet at the loop's seam are `cubicValue` curves with the sine's own slope, so the seam does not show.

    python3 tools/wave.py <property> <amplitude> <lag 0..1> [period in frames, default 120] [rest, default 0]
    python3 tools/wave.py rotation 0.035 0.14
"""
import math
import sys


def fmt(v):
    text = f"{v:.4f}".rstrip("0").rstrip(".")
    return "0" if text in ("-0", "") else text


def main():
    prop, amplitude, lag = sys.argv[1], float(sys.argv[2]), float(sys.argv[3])
    period = int(sys.argv[4]) if len(sys.argv) > 4 else 120
    rest = float(sys.argv[5]) if len(sys.argv) > 5 else 0.0

    def value(frame):
        return rest + amplitude * math.sin(2 * math.pi * (frame / period - lag))

    def slope(frame):
        return amplitude * 2 * math.pi / period * math.cos(2 * math.pi * (frame / period - lag))

    turns = sorted(round(period * ((lag + q) % 1)) % period for q in (0.25, 0.75))
    frames = [0] + [t for t in turns if t != 0] + [period]
    pad = " " * 20
    print(f'{pad[:-4]}<KeyedProperty property="{prop}">')
    for a, b in zip(frames, frames[1:]):
        if a in turns and b in turns:
            print(f'{pad}<KeyFrameDouble value="{fmt(value(a))}" frame="{a}" interpolationType="cubic">')
            print(f'{pad}    <CubicEaseInterpolator x1="0.3642" y1="0" x2="0.6358" y2="1"/>')
        else:
            third = (b - a) / 3
            y1, y2 = value(a) + slope(a) * third, value(b) - slope(b) * third
            print(f'{pad}<KeyFrameDouble value="{fmt(value(a))}" frame="{a}" interpolationType="cubicValue">')
            print(f'{pad}    <CubicValueInterpolator x1="0.33333334" y1="{fmt(y1)}" x2="0.6666667" y2="{fmt(y2)}"/>')
        print(f"{pad}</KeyFrameDouble>")
    print(f'{pad}<KeyFrameDouble value="{fmt(value(period))}" frame="{period}"/>')
    print(f"{pad[:-4]}</KeyedProperty>")


if __name__ == "__main__":
    main()
