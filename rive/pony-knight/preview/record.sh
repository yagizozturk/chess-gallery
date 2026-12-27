#!/bin/sh
# Records the pony and the knight three times, at 60 frames a second, cropped to the part of the
# artboard they draw in:
#
#   story   FullStory, 6 s, started with `playStory`: the pony notices the knight, leans in and sniffs
#           twice, eases back and blinks, the two look at each other, the knight winks, the pony
#           recoils (the two flashes), relaxes into a smile with a happy eye and a swish of the tail,
#           and settles
#   tap     10 s: a tap on the pony at 0.5 s (WhoBlinked, 2.2 s) with two more taps during it that do
#           nothing, then the story from 3.3 s and a tap in the middle of the recoil (the reaction
#           takes over from that pose)
#   idle    25 s that nobody touches: the ambient idle, and the story the file starts by itself
#           (in a headless run the random picks are the same every time: it starts at 16 s)
#
#   ./record.sh    write story.mp4, story.png, tap.mp4, tap.png, idle.mp4 and small.png (needs ffmpeg)
#
# small.png is the story's ten moments again at 120 px wide on the map's wall colour: what is left of
# each expression at the size of a map figure.
#
# A headless run steps one frame for a `data` line and three for a `pointer click`, on top of the
# `advance`. So the tap in the middle of the recoil is sent as `data onTap=1`: a click there would show
# as a small skip that a device does not have.
set -e
cd "$(dirname "$0")/.."

# What the two ever draw in, with a margin: x, y, width, height on the 1254 artboard.
CROP="crop=1064:665:36:327"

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
    ffmpeg -y -loglevel error -framerate 60 -i "$out/%04d.png" -vf "$CROP,scale=800:500:flags=lanczos" \
        -c:v libx264 -pix_fmt yuv420p -crf 20 -movflags +faststart "preview/$name.mp4"
}

# pick <name> <frame>...: copies those frames to preview/build/sheet, numbered from 00
pick() {
    name=$1
    shift
    rm -rf preview/build/sheet && mkdir -p preview/build/sheet
    n=0
    for f in "$@"; do
        cp "preview/build/$name/$(printf %04d "$f").png" "preview/build/sheet/$(printf %02d "$n").png"
        n=$((n + 1))
    done
}

# sheet <name> <frame>...: ten moments, left to right, top to bottom
sheet() {
    pick "$@"
    ffmpeg -y -loglevel error -i preview/build/sheet/%02d.png \
        -vf "$CROP,scale=480:300:flags=lanczos,tile=5x2:padding=4:color=0x0B0C1C" -frames:v 1 -update 1 "preview/$1.png"
}

# small <name> <frame>...: the same ten at 120 px wide, on the map's wall (#14162E) instead of the
# grey a headless run paints
small() {
    pick "$@"
    ffmpeg -y -loglevel error -i preview/build/sheet/%02d.png -filter_complex \
        "color=c=0x14162E:s=1064x665[wall];[0:v]$CROP,colorkey=0x1D1D1D:0.02:0.0[two];[wall][two]overlay=shortest=1,scale=120:75:flags=lanczos,tile=5x2:padding=12:margin=12:color=0x14162E" \
        -frames:v 1 -update 1 preview/small.png
}

record story 420 <<'CUES'
12 data playStory=1
CUES
# at rest, the pony notices, the sniff, the blink, the two look at each other,
# the knight winks, the recoil and the flashes, the surprise, the happy eye, at rest again
MOMENTS="6 60 104 151 180 208 232 250 300 400"
sheet story $MOMENTS
small story $MOMENTS

record tap 600 <<'CUES'
30 pointer click@400,800
60 pointer click@866,900
90 pointer click@400,800
200 data playStory=1
424 data onTap=1
CUES
# the pony looks at the viewer, the knight winks at the player, the pony checks the knight, the
# suspicious glance, at rest; the story's sniff, its wink, the recoil, the tap: the reaction takes
# over, the knight winks again
sheet tap 44 62 96 136 190 294 396 423 438 458

record idle 1500 < /dev/null

echo "wrote preview/story.mp4, story.png, tap.mp4, tap.png, idle.mp4 and small.png"
