#!/usr/bin/env python3
"""Prints the skin weights of the mane's vertices, to paste into scene.rml by hand.

It reads the five mane paths from scene.rml and never writes to it. Every point of the mane (a vertex or
one of its two curve handles) is weighted by where it lies, so the layers bend together:

- along the flow of the mane, from the head to the tips, the point moves from Kok (still) to Yele_1,
  Yele_2 and Yele_3;
- near a tip, the point also follows that tip's own bone;
- where the red tail and its shadow meet the neck they stay on Kok, so they never slide out from behind it.

    python3 tools/weights.py            # the <CubicWeight>/<Weight> element of every vertex, in order
    python3 tools/weights.py --table    # the same as a table of positions and shares, to read
"""
import math
import re
import sys
from pathlib import Path

SCENE = Path(__file__).resolve().parent.parent / "scene.rml"

# The flow: from Yele_1's joint toward the right tip.
ORIGIN = (258.0, 204.0)
FLOW = (272.0, -34.0)
# Where each chain bone takes over along the flow (px from ORIGIN) and how wide the handover is.
STEPS = [(-20.0, 80.0), (55.0, 80.0), (145.0, 80.0)]

# Tip bones: joint, tip, how far to the side they reach (full, none), and the vertices they bend
# (layer: numbers in path order). Only those vertices and their handles follow the tip bone, so a tip
# never drags the strand beside it.
TIPS = {
    "Tepe_uc": ((440, 62), (442, 15), (30, 90), {"yele_tepe": [2]}),
    "Sag_uc": ((530, 205), (530, 152), (30, 80), {"yele_sari": [4], "yele_orta": [3]}),
    "Kanca": ((455, 322), (387, 372), (40, 90), {"yele_orta": [4, 5]}),
}
# Points that stay still, on Kok alone: the end of the red tail and of its shadow, at the neck.
STILL = {
    "yele_alt": {5: ("point", "out")},
    "yele_golge": {2: ("point", "out"), 3: ("point", "in", "out")},
}
# The tendons of each layer's Skin, in order. A Weight's index is the place in this list plus one.
CHAIN = ["Kok", "Yele_1", "Yele_2", "Yele_3"]
TENDONS = {
    "yele_tepe": CHAIN + ["Tepe_uc"],
    "yele_sari": CHAIN + ["Sag_uc"],
    "yele_orta": CHAIN + ["Sag_uc", "Kanca"],
    "yele_golge": CHAIN,
    "yele_alt": CHAIN,
}


def smooth(t):
    t = max(0.0, min(1.0, t))
    return t * t * (3 - 2 * t)


def influences(layer, vertex, p, which="point"):
    """The bones that move point p (the vertex itself or a handle) of a layer's vertex, as {bone name: share}."""
    if which in STILL.get(layer, {}).get(vertex, ()):
        return {"Kok": 1.0}
    length = math.hypot(*FLOW)
    along = ((p[0] - ORIGIN[0]) * FLOW[0] + (p[1] - ORIGIN[1]) * FLOW[1]) / length
    level = sum(smooth((along - start) / width) for start, width in STEPS)
    low = min(int(level), len(CHAIN) - 1)
    high = min(low + 1, len(CHAIN) - 1)
    share = {CHAIN[low]: 1 - (level - low)}
    share[CHAIN[high]] = share.get(CHAIN[high], 0) + (level - low)

    for name, (joint, tip, (full, none), vertices) in TIPS.items():
        if vertex not in vertices.get(layer, ()):
            continue
        ax, ay = tip[0] - joint[0], tip[1] - joint[1]
        rx, ry = p[0] - joint[0], p[1] - joint[1]
        reach = math.hypot(ax, ay)
        u = (rx * ax + ry * ay) / reach**2
        side = abs(rx * ay - ry * ax) / reach
        w = smooth((u - 0.1) / 0.8) * (1 - smooth((side - full) / (none - full)))
        if w > 0:
            share = {bone: value * (1 - w) for bone, value in share.items()}
            share[name] = w
    return share


def pack(layer, share):
    """Bytes that total 255, packed as Rive wants them: (values, indices)."""
    order = TENDONS[layer]
    parts = sorted(((round(v * 255), order.index(b) + 1) for b, v in share.items()), reverse=True)
    parts = [(v, i) for v, i in parts if v > 2][:4]
    parts[0] = (parts[0][0] + 255 - sum(v for v, _ in parts), parts[0][1])
    values = sum(v << (8 * n) for n, (v, _) in enumerate(parts))
    indices = sum(i << (8 * n) for n, (_, i) in enumerate(parts))
    return values, indices


def mane():
    """{layer: [(vertex tag, point, in handle, out handle)]} in artboard space, read from scene.rml."""
    text = SCENE.read_text()
    out = {}
    for layer in TENDONS:
        block = re.search(r'<Node name="%s".*?</Node>' % layer, text, re.S).group(0)
        shape = re.search(r'<Shape x="([-\d.]+)" y="([-\d.]+)"', block)
        ox, oy = float(shape.group(1)), float(shape.group(2))
        vertices = []
        for tag, attrs in re.findall(r"<(CubicDetachedVertex|StraightVertex)\b([^>]*?)/?>", block):
            a = {k: float(v) for k, v in re.findall(r'(\w+)="([-\d.e]+)"', attrs)}
            p = (ox + a["x"], oy + a["y"])
            hin = (p[0] + math.cos(a.get("inRotation", 0)) * a.get("inDistance", 0),
                   p[1] + math.sin(a.get("inRotation", 0)) * a.get("inDistance", 0))
            hout = (p[0] + math.cos(a.get("outRotation", 0)) * a.get("outDistance", 0),
                    p[1] + math.sin(a.get("outRotation", 0)) * a.get("outDistance", 0))
            vertices.append((tag, p, hin, hout))
        out[layer] = (ox, oy, vertices)
    return out


def main():
    table = "--table" in sys.argv
    for layer, (ox, oy, vertices) in mane().items():
        print(f"\n{layer}  (Skin tx={ox:g} ty={oy:g}; tendons: {', '.join(TENDONS[layer])})")
        for n, (tag, p, hin, hout) in enumerate(vertices):
            if table:
                for label, q in (("point", p), ("in", hin), ("out", hout)):
                    shares = ", ".join(f"{b} {v:.2f}" for b, v in influences(layer, n, q, label).items() if v > 0.01)
                    print(f"  {n:2} {label:5} ({q[0]:6.1f}, {q[1]:6.1f})  {shares}")
                continue
            v, i = pack(layer, influences(layer, n, p, "point"))
            if tag == "StraightVertex":
                print(f'  {n:2} <Weight values="{v}" indices="{i}"/>')
                continue
            vi, ii = pack(layer, influences(layer, n, hin, "in"))
            vo, io = pack(layer, influences(layer, n, hout, "out"))
            print(f'  {n:2} <CubicWeight values="{v}" indices="{i}" inValues="{vi}" inIndices="{ii}" '
                  f'outValues="{vo}" outIndices="{io}"/>')


if __name__ == "__main__":
    main()
