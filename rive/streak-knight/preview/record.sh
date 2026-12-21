#!/bin/sh
# Records the knight for 8 s: it holds the drawn pose for 1.1 s, then the mane waves, the tips flicker,
# and the eye looks around and blinks.
#
#   ./record.sh    write idle.mp4 and idle.png (needs ffmpeg)
set -e
cd "$(dirname "$0")/.."

frames=480
out=preview/build/frames
rm -rf preview/build && mkdir -p "$out"
{
    i=0
    while [ "$i" -lt "$frames" ]; do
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
    -vf "scale=600:-2:flags=lanczos" -c:v libx264 -pix_fmt yuv420p -crf 20 -movflags +faststart preview/idle.mp4

# one frame per moment, left to right, top to bottom:
# the drawn pose it starts from, the wave at five moments (the eye looks back at the mane in the first two),
# the look forward and down, half closed, closed, and open again
rm -rf preview/build/sheet && mkdir -p preview/build/sheet
n=0
for f in 30 150 174 198 222 246 270 290 293 330; do
    cp "$out/$(printf %04d "$f").png" "preview/build/sheet/$(printf %02d "$n").png"
    n=$((n + 1))
done
ffmpeg -y -loglevel error -i preview/build/sheet/%02d.png \
    -vf "scale=360:-1:flags=lanczos,tile=5x2:padding=4:color=0x0B0C1C" -frames:v 1 preview/idle.png
echo "wrote preview/idle.mp4 and preview/idle.png"
