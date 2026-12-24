#!/usr/bin/env python3
"""Prints where the bishop ends up for a pose of the head and the trunk, to plan keys before typing them.

The bishop stands on the tip bone, so its place follows from the angles above it: the head's turn and
slide, then the three trunk bones. Angles are degrees here (the keys in scene.rml are radians), positive
is clockwise on screen.

    python3 tools/pose.py head=-4 root=-11 mid=-9 tip=7 bishop=13
    python3 tools/pose.py head=3 x=8 y=-6 root=-8        # x, y: how far the head slides

It prints the bishop's foot (the point it touches the trunk, 880, 618 at rest), how far that is from
rest, the top of the bishop, and how far the bishop leans. It only prints.
"""
import math
import sys

HEAD = (513.0, 731.0)
ROOT = (709.0, 688.0)
MID = (81.0, 45.0)      # from Trunk_root's joint
TIP = (76.0, -37.0)     # from Trunk_mid's joint
FOOT = (14.0, -78.0)    # the bishop's foot, from Trunk_tip's joint
TOP = (45.0, -362.0)    # the top of the bishop's ball, from its foot
REST = (880.0, 618.0)


def turn(p, degrees):
    a = math.radians(degrees)
    return (p[0] * math.cos(a) - p[1] * math.sin(a), p[0] * math.sin(a) + p[1] * math.cos(a))


def add(p, q):
    return (p[0] + q[0], p[1] + q[1])


def main():
    pose = {"head": 0.0, "x": 0.0, "y": 0.0, "root": 0.0, "mid": 0.0, "tip": 0.0, "bishop": 0.0}
    for arg in sys.argv[1:]:
        name, value = arg.split("=")
        pose[name] = float(value)

    def to_artboard(p_from_tip_joint, with_bishop=False):
        p = p_from_tip_joint
        p = add(TIP, turn(p, pose["tip"]))
        p = add(MID, turn(p, pose["mid"]))
        p = add(ROOT, turn(p, pose["root"]))
        p = turn((p[0] - HEAD[0], p[1] - HEAD[1]), pose["head"])
        return (p[0] + HEAD[0] + pose["x"], p[1] + HEAD[1] + pose["y"])

    foot = to_artboard(FOOT)
    top = to_artboard(add(FOOT, turn(TOP, pose["bishop"])))
    lean = pose["head"] + pose["root"] + pose["mid"] + pose["tip"] + pose["bishop"]
    cup = pose["head"] + pose["root"] + pose["mid"] + pose["tip"]
    print(f"foot {foot[0]:6.1f} {foot[1]:6.1f}   moved {foot[0] - REST[0]:+6.1f} {foot[1] - REST[1]:+6.1f}   "
          f"top {top[0]:6.1f} {top[1]:6.1f}   bishop leans {lean:+5.1f}   trunk tip turned {cup:+5.1f}")


if __name__ == "__main__":
    main()
