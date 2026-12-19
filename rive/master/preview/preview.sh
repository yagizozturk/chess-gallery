#!/bin/sh
# Plays the Master through every state.
#
# The Rive CLI window cannot change view model values over time, so tour.rml
# nests the Master and keys its view model on a timeline (idle, blink, think,
# talk, sad, happy, celebrate, surprised, hint, lookX). Nesting needs a component
# artboard, so master.rml is a throwaway copy of ../scene.rml with that flag
# set. Never edit master.rml: edit ../scene.rml and run this again.
#
#   ./preview.sh           open the tour in a window (rebuilds as tour.rml changes)
#   ./preview.sh record    write tour.mp4 and states.png (needs ffmpeg)
set -e
cd "$(dirname "$0")"

sed 's/<Artboard defaultStateMachineId="0:2"/<Artboard isComponent="true" defaultStateMachineId="0:2"/' ../scene.rml > master.rml
grep -q 'isComponent="true"' master.rml || { echo "could not mark the Master artboard as a component" >&2; exit 1; }

if [ "${1:-watch}" != "record" ]; then
    exec rive .
fi

frames=1590
rm -rf build/frames && mkdir -p build/frames
{
    i=0
    while [ "$i" -lt "$frames" ]; do
        printf 'advance 1\nscreenshot build/frames/%04d.png\n' "$i"
        i=$((i + 1))
    done
    echo quit
} | rive . --commands > build/record.log 2> build/record.err || { tail -5 build/record.err >&2; exit 1; }
if grep -q '^err' build/record.log; then
    grep '^err' build/record.log >&2
    exit 1
fi

ffmpeg -y -loglevel error -framerate 60 -i build/frames/%04d.png \
    -c:v libx264 -pix_fmt yuv420p -crf 20 -movflags +faststart tour.mp4

# one frame per state, left to right, top to bottom:
# idle, blink, think, talk, sad / happy, celebrate, surprised, hint, lookX = 1
rm -rf build/sheet && mkdir -p build/sheet
n=0
for f in 60 232 400 507 720 852 1020 1150 1296 1520; do
    cp "build/frames/$(printf %04d "$f").png" "build/sheet/$(printf %02d "$n").png"
    n=$((n + 1))
done
ffmpeg -y -loglevel error -i build/sheet/%02d.png \
    -vf "scale=320:320:flags=lanczos,tile=5x2:padding=4:color=0x0B0C1C" -frames:v 1 states.png
echo "wrote tour.mp4 and states.png"
