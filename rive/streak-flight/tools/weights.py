#!/usr/bin/env python3
"""Prints the skin weights of the mane and the flames, to paste into scene.rml by hand.

It never reads or writes scene.rml. The table below says, for every vertex of every skinned path (in
path order), which bones move it and by how much. A vertex's two curve handles get the same weights as
the vertex, so a curve keeps its shape around the point while the point follows its bones.

    python3 tools/weights.py              # every layer: its tendons, then one element per vertex
    python3 tools/weights.py "Red Layer"  # one layer

Paste each printed element inside its vertex, and keep the layer's <Tendon> elements in the order
printed here: a weight names a bone by its place in that list.
"""
import sys

# layer: (tendons in order, [(kind, {bone: share}), ...] one per vertex in path order)
C, S = "CubicWeight", "Weight"

LAYERS = {
    # ----- Fire Mane. Positions are the drawing's own (art space), for reading only. -----
    "Forelock": (
        ["Mane Head", "Mane Root", "Forelock"],
        [
            (C, {"Mane Head": 0.5, "Forelock": 0.5}),   # 0 (410,328) front tip, on the forehead
            (C, {"Forelock": 1.0}),                     # 1 (493,262) top tip
            (C, {"Forelock": 0.8, "Mane Head": 0.2}),   # 2 (465,282)
            (C, {"Mane Root": 0.6, "Mane Head": 0.4}),  # 3 (553,341) where it meets the mane
            (C, {"Mane Head": 1.0}),                    # 4 (474,351) on the head
        ],
    ),
    "Highlights": (
        ["Mane Head", "Mane Root", "Mane 1", "Mane 2", "Yellow Tip"],
        [
            (C, {"Mane Head": 0.8, "Mane Root": 0.2}),  # 0 (419,252) over the forehead
            (C, {"Yellow Tip": 0.7, "Mane 1": 0.3}),    # 1 (628,118) the top tip
            (C, {"Mane 1": 0.9, "Mane Root": 0.1}),     # 2 (559,246)
            (C, {"Mane 1": 0.8, "Mane 2": 0.2}),        # 3 (577,237)
        ],
    ),
    "Yellow Layer": (
        ["Mane Root", "Mane 1", "Mane 2", "Mane Tip", "Mane Low"],
        [
            (C, {"Mane Root": 0.5, "Mane 1": 0.5}),     # 0 (531,279)
            (C, {"Mane 1": 0.8, "Mane 2": 0.2}),        # 1 (577,236)
            (C, {"Mane 2": 0.5, "Mane Tip": 0.5}),      # 2 (660,192) upper tip
            (C, {"Mane 1": 0.4, "Mane 2": 0.6}),        # 3 (625,282) notch
            (C, {"Mane Tip": 0.75, "Mane 2": 0.25}),    # 4 (705,231) the far tip
            (C, {"Mane 1": 0.6, "Mane Low": 0.4}),      # 5 (592,308)
        ],
    ),
    "Orange Layer": (
        ["Mane Anchor", "Mane Head", "Mane Root", "Mane 1", "Mane 2", "Mane Tip", "Mane Low", "Low Tip"],
        [
            (C, {"Mane Head": 1.0}),                    # 0 (377,319) behind the head
            (C, {"Mane Root": 0.65, "Mane Head": 0.35}),  # 1 (475,177) the crest
            (C, {"Mane 1": 0.5, "Mane 2": 0.5}),        # 2 (619,272) notch
            (C, {"Mane Tip": 0.75, "Mane 2": 0.25}),    # 3 (705,231) the far tip
            (C, {"Mane Low": 0.7, "Mane Anchor": 0.3}),  # 4 (565,430) lower edge
            (C, {"Low Tip": 0.7, "Mane Low": 0.3}),     # 5 (641,366) lower tip
            (C, {"Mane Head": 0.6, "Mane Root": 0.4}),  # 6 (498,302)
            (C, {"Mane Head": 1.0}),                    # 7 (420,297) on the head
            (C, {"Mane Head": 0.75, "Mane Root": 0.25}),  # 8 (401,254) front tuft
        ],
    ),
    "Red Layer": (
        ["Mane Anchor", "Mane Head", "Mane Root", "Mane 1", "Mane 2", "Mane Tip", "Mane Low", "Low Tip"],
        [
            (C, {"Mane Head": 1.0}),                    # 0 (410,338) behind the head
            (C, {"Mane Root": 0.65, "Mane Head": 0.35}),  # 1 (483,178) the crest
            (C, {"Mane 1": 0.5, "Mane 2": 0.5}),        # 2 (624,264) notch
            (C, {"Mane Tip": 0.75, "Mane 2": 0.25}),    # 3 (705,231) the far tip
            (C, {"Low Tip": 0.6, "Mane Low": 0.4}),     # 4 (608,416) lower tip
            (C, {"Mane Anchor": 1.0}),                  # 5 (505,512) at the neck: never slides
        ],
    ),
    # ----- Rocket Flames. A tongue's tip follows its own bone, the valleys between tongues are shared. -----
    "Core": (
        ["Core Base", "Core Tip"],
        [
            (C, {"Core Base": 1.0}),                    # 0 (396,641)
            (C, {"Core Tip": 1.0}),                     # 1 (450,733) the tip
            (C, {"Core Base": 1.0}),                    # 2 (493,641)
        ],
    ),
    "Inner Flame": (
        ["Inner Base", "Inner L", "Inner M", "Inner R"],
        [
            (C, {"Inner Base": 1.0}),                                  # 0 (366,641)
            (C, {"Inner L": 1.0}),                                     # 1 (408,746) left tip
            (C, {"Inner L": 0.5, "Inner M": 0.3, "Inner Base": 0.2}),  # 2 (407,709) valley
            (C, {"Inner M": 1.0}),                                     # 3 (453,838) middle tip
            (C, {"Inner M": 0.4, "Inner R": 0.4, "Inner Base": 0.2}),  # 4 (481,698) valley
            (C, {"Inner R": 1.0}),                                     # 5 (503,724) right tip
            (C, {"Inner Base": 1.0}),                                  # 6 (523,641)
        ],
    ),
    "Outer Flame": (
        ["Outer Base", "Outer L", "Outer M", "Outer M Tip", "Outer R"],
        [
            (C, {"Outer Base": 1.0}),                                    # 0 (338,639)
            (C, {"Outer L": 1.0}),                                       # 1 (362,814) left tip
            (C, {"Outer L": 0.45, "Outer M": 0.35, "Outer Base": 0.2}),  # 2 (398,757) valley
            (C, {"Outer M Tip": 0.7, "Outer M": 0.3}),                   # 3 (456,939) middle tip
            (C, {"Outer R": 0.45, "Outer M": 0.35, "Outer Base": 0.2}),  # 4 (505,740) valley
            (C, {"Outer R": 1.0}),                                       # 5 (534,792) right tip
            (C, {"Outer Base": 1.0}),                                    # 6 (550,639)
        ],
    ),
    "Glow": (
        ["Glow Base", "Glow A", "Glow B"],
        [
            (C, {"Glow Base": 1.0}),                                 # 0 (324,626)
            (C, {"Glow A": 1.0}),                                    # 1 (403,1034) left tail
            (S, {"Glow A": 0.4, "Glow B": 0.4, "Glow Base": 0.2}),   # 2 (432,832) between the tails
            (S, {"Glow B": 1.0}),                                    # 3 (481,1180) right tail
            (S, {"Glow Base": 1.0}),                                 # 4 (566,626)
        ],
    ),
}


def pack(tendons, share):
    """Bytes that total 255, packed as Rive wants them: (values, indices). Slot 0 is the low byte."""
    parts = sorted(((round(v * 255), tendons.index(b) + 1) for b, v in share.items()), reverse=True)
    assert len(parts) <= 4, "at most four bones per vertex"
    parts[0] = (parts[0][0] + 255 - sum(v for v, _ in parts), parts[0][1])
    values = sum(v << (8 * n) for n, (v, _) in enumerate(parts))
    indices = sum(i << (8 * n) for n, (_, i) in enumerate(parts))
    return values, indices


def main():
    wanted = sys.argv[1:] or list(LAYERS)
    for layer in wanted:
        tendons, vertices = LAYERS[layer]
        print(f"== {layer} ==  tendons, in order: {', '.join(tendons)}")
        for n, (kind, share) in enumerate(vertices):
            assert abs(sum(share.values()) - 1) < 1e-6, (layer, n)
            values, indices = pack(tendons, share)
            if kind == C:
                element = (f'<CubicWeight values="{values}" indices="{indices}" inValues="{values}" '
                           f'inIndices="{indices}" outValues="{values}" outIndices="{indices}"/>')
            else:
                element = f'<Weight values="{values}" indices="{indices}"/>'
            who = ", ".join(f"{b} {round(v * 100)}%" for b, v in share.items())
            print(f"  {n}: {element}   <!-- {who} -->")
        print()


if __name__ == "__main__":
    main()
