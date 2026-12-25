#!/usr/bin/env python3
"""Where does the king's pivot go when the king leans? Prints the x and y of the `King` node for an angle.

    python3 tools/king_path.py                  the table used in scene.rml
    python3 tools/king_path.py -111 -105 -72 0  only these angles (degrees, as the brief counts them)

The brief's angle: -111 is upright, 0 is the drawn pose, lying on the board. The king is one rigid piece
that turns around the middle of its base (722, 843), so a plain turn would spin the base in place: the
edge it leans over would sink into the board and the other one would float. A real piece rocks on the
rim of its base. Its base is a bar with round ends (128 x 41, radius 20.5), so:

  upright, leaning right   it rolls on the right end of the bar, which stays on the board at y = 867
  upright, leaning left    the same on the left end
  lying down               it rolls on the same right end, which now rests where the drawing has it

The drawing's fallen king lies 94 px left of and 39 px below where a roll from the upright place would
end: the base kicks back as the piece comes down, toward the viewer. The fall blends from the first
roll to the last one: nothing for the first 15 degrees (a wobble only rocks), all of it at the end.

Only prints. The numbers go into the King keys of scene.rml by hand; `x`, `y` are in the Chess group.
"""
import math
import sys

PIVOT = (722.0, 843.0)          # the King node in the drawn pose
CHESS = (834.0, 986.0)          # the Chess group it sits in
RADIUS = 20.5                   # the round ends of the base
END = (43.5, -5.5)              # the middle of the right end, from the pivot, in the upright king
UPRIGHT = -111.0
GROUND = 867.0                  # the foot of the upright king
TIP = (0.0, -187.0)             # the top of the cross, from the pivot, in the upright king


def turn(point, degrees):
    c, s = math.cos(math.radians(degrees)), math.sin(math.radians(degrees))
    return (point[0] * c - point[1] * s, point[0] * s + point[1] * c)


def roll_up(lean):
    """The pivot while the upright king rocks on the board, `lean` degrees from upright (right is +)."""
    side = 1 if lean >= 0 else -1
    end = (side * END[0], END[1])
    centre = (PIVOT[0] + end[0] + RADIUS * math.radians(lean), GROUND - RADIUS)
    offset = turn(end, lean)
    return (centre[0] - offset[0], centre[1] - offset[1])


# What the fallen place adds to a roll that started upright: the kick of the base.
_at_rest = roll_up(-UPRIGHT)
KICK = (PIVOT[0] - _at_rest[0], PIVOT[1] - _at_rest[1])


def kick(lean):
    if lean <= 15:
        return 0.0
    return min(1.0, ((lean - 15) / (-UPRIGHT - 15)) ** 0.75)


def pivot(angle):
    lean = angle - UPRIGHT
    x, y = roll_up(lean)
    k = kick(lean)
    return (x + k * KICK[0], y + k * KICK[1])


def main():
    angles = [float(a) for a in sys.argv[1:]] or [
        -111, -109.5, -112.5, -105, -115, -101, -116, -97, -90, -72, -55, -35, -21, -10, -7, -4, -2, 0]
    print("angle   radians     King x   King y    cross tip (artboard)")
    for angle in angles:
        x, y = pivot(angle)
        tip = turn(TIP, angle - UPRIGHT)
        print(f"{angle:6.1f}  {math.radians(angle):9.5f}  {x - CHESS[0]:8.2f} {y - CHESS[1]:8.2f}    "
              f"{x + tip[0]:6.1f}, {y + tip[1]:6.1f}")
    print(f"\nthe kick of the base: {KICK[0]:.1f}, {KICK[1]:.1f}")


if __name__ == "__main__":
    main()
