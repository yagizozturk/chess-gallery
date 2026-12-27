#!/bin/sh
# Records Mona Lisa three times, at 60 frames a second, cropped to the part of the artboard she draws in:
#
#   story   FullStory, 8 s, started with `playStory`: the calm painting, she reads the board, decides,
#           grips the knight, carries it from c7 to e6, sets it down (the rays), admires it, looks at
#           the player and winks, carries it back, and is the painting again
#   tap     12.5 s: a tap on the painting at 0.5 s (OurLittleSecret, 2.5 s) with two more taps during
#           it that do nothing, then the story from 4 s and a tap while she carries the knight (she
#           looks at the player at once, and the hand finishes the trip)
#   idle    25 s that nobody touches: the ambient idle, and the story the file starts by itself
#           (in a headless run the random picks are the same every time: it starts at 12 s)
#
#   ./record.sh    write story.mp4, story.png, tap.mp4, tap.png and idle.mp4 (needs ffmpeg)
#
# A headless run steps one frame for a `data` line and three for a `pointer click`, on top of the
# `advance`. So the tap in the middle of the carry is sent as `data onTap=1`: a click there would show
# as a small skip that a device does not have.
set -e
cd "$(dirname "$0")/.."

# What she ever draws in, with a margin: x, y, width, height on the 1254 artboard.
CROP="crop=1000:750:128:260"

rm -rf preview/build && mkdir -p preview/build

# record <name> <frames>: one png per frame. The lines on standard input are "<frame> <command>":
# the command is sent just before that frame is stepped.
record() {
    name=$1
    frames=$2
    out=preview/build/$name
    mkdir -p "$out"
    cat > "preview/build/$name.cues"
    {
        i=0
        while [ "$i" -lt "$frames" ]; do
            sed -n "s/^$i //p" "preview/build/$name.cues"
            printf 'advance 1\nscreenshot %s/%04d.png\n' "$out" "$i"
            i=$((i + 1))
        done
        echo quit
    } | rive . --commands > "preview/build/$name.log" 2> "preview/build/$name.err" || { tail -5 "preview/build/$name.err" >&2; exit 1; }
    if grep -q '^err' "preview/build/$name.log"; then
        grep '^err' "preview/build/$name.log" >&2
        exit 1
    fi
    ffmpeg -y -loglevel error -framerate 60 -i "$out/%04d.png" -vf "$CROP,scale=800:600:flags=lanczos" \
        -c:v libx264 -pix_fmt yuv420p -crf 20 -movflags +faststart "preview/$name.mp4"
}

# sheet <name> <frame>...: ten moments, left to right, top to bottom
sheet() {
    name=$1
    shift
    rm -rf preview/build/sheet && mkdir -p preview/build/sheet
    n=0
    for f in "$@"; do
        cp "preview/build/$name/$(printf %04d "$f").png" "preview/build/sheet/$(printf %02d "$n").png"
        n=$((n + 1))
    done
    ffmpeg -y -loglevel error -i preview/build/sheet/%02d.png \
        -vf "$CROP,scale=480:360:flags=lanczos,tile=5x2:padding=4:color=0x0B0C1C" -frames:v 1 -update 1 "preview/$name.png"
}

record story 520 <<'CUES'
12 data playStory=1
CUES
# the painting, she reads the board, she decides, the grip, the carry,
# the knight on e6 and the rays, the look at the player, the wink, the trip back, the painting again
sheet story 8 93 148 168 213 268 338 358 428 500

record tap 750 <<'CUES'
30 pointer click@420,600
50 pointer click@420,600
70 pointer click@900,800
240 data playStory=1
440 data onTap=1
CUES
# she notices, the smile, the wink and the knight's hop, "your move", at rest again,
# the carry, the tap: eyes on the player, the knight set down, the wink, the trip back
sheet tap 44 76 96 130 200 436 452 480 504 660

record idle 1500 < /dev/null

echo "wrote preview/story.mp4, story.png, tap.mp4, tap.png and idle.mp4"
