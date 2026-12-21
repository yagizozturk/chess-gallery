#!/bin/sh
# Records Mona Lisa's move: she waits, `play` fires, she plays the knight; `play` fires again, the knight
# goes back with a short fade and the move replays.
#
#   ./record.sh    write move.mp4 and move.png (needs ffmpeg)
set -e
cd "$(dirname "$0")/.."

frames=480
out=preview/build/frames
rm -rf preview/build && mkdir -p "$out"
{
    i=0
    while [ "$i" -lt "$frames" ]; do
        # `play` on frames 30 and 250
        case "$i" in 30|250) echo "data play=1" ;; esac
        printf 'advance 1\nscreenshot %s/%04d.png\n' "$out" "$i"
        i=$((i + 1))
    done
    echo quit
} | rive . --commands > preview/build/record.log 2> preview/build/record.err || { tail -5 preview/build/record.err >&2; exit 1; }
if grep -q '^err' preview/build/record.log; then
    grep '^err' preview/build/record.log >&2
    exit 1
fi

ffmpeg -y -loglevel error -framerate 60 -i "$out/%04d.png" \
    -vf "scale=600:-2:flags=lanczos" -c:v libx264 -pix_fmt yuv420p -crf 20 -movflags +faststart preview/move.mp4

# one frame per moment, left to right, top to bottom:
# idle, grab, lift, top of the lift, carry / coming down, landed, blink, hand off, back to the first square
rm -rf preview/build/sheet && mkdir -p preview/build/sheet
n=0
for f in 20 50 74 94 116 134 150 168 210 280; do
    cp "$out/$(printf %04d "$f").png" "preview/build/sheet/$(printf %02d "$n").png"
    n=$((n + 1))
done
ffmpeg -y -loglevel error -i preview/build/sheet/%02d.png \
    -vf "scale=360:-1:flags=lanczos,tile=5x2:padding=4:color=0x0B0C1C" -frames:v 1 preview/move.png
echo "wrote preview/move.mp4 and preview/move.png"
