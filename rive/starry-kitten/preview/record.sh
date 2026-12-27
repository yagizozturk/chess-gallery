#!/bin/sh
# Records the kitten three times, at 60 frames a second, cropped to the part of the artboard the picture
# draws in:
#
#   story   FullStory, 8 s, started with `playStory`: the kitten looks at the painting, finds the pot,
#           dips its paw, looks at the yellow paw, has the idea, stamps the canvas, admires the print,
#           is proud of it, shares the secret, and the print turns into a star and the canvas is clean
#   tap     18.5 s: a tap on the kitten at 0.5 s ("I am the artist!", 2.5 s) with two more taps during
#           it that do nothing; the story from 4 s and a tap while the paw is in the pot (the dip is
#           finished first, then the kitten shows a yellow paw, and the paw is cleaned); the story again
#           from 10 s and a tap while the paw is on the canvas (the stamp is finished first, the print
#           stays through the reaction, then the magical reset)
#   idle    25 s that nobody touches: the ambient idle, and the story the file starts by itself
#           (in a headless run the random picks are the same every time: it starts at 12 s)
#
#   ./record.sh    write story.mp4, story.png, tap.mp4, tap.png, idle.mp4 and small.png (needs ffmpeg)
#
# A headless run steps one frame for a `data` line and three for a `pointer click`, on top of the
# `advance`. So the taps in the middle of the story are sent as `data onTap=1`: a click there would show
# as a small skip that a device does not have.
set -e
cd "$(dirname "$0")/.."

# What the picture ever draws in, with a margin: x, y, width, height on the 1254 artboard.
CROP="crop=1140:720:72:276"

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
    ffmpeg -y -loglevel error -framerate 60 -i "$out/%04d.png" -vf "$CROP,scale=760:480:flags=lanczos" \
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
        -vf "$CROP,scale=570:360:flags=lanczos,tile=5x2:padding=4:color=0x0B0C1C" -frames:v 1 -update 1 "preview/$name.png"
}

record story 520 <<'CUES'
12 data playStory=1
CUES
# the painting, the pot, the paw in the paint, the yellow paw, the idea,
# the stamp, the print, the proud artist, the secret, the print turns into a star
sheet story 8 100 160 200 262 298 340 400 448 480

# The same ten moments at the size of the map (132 pt wide, three pixels a point), to see what still reads.
ffmpeg -y -loglevel error -i preview/build/sheet/%02d.png \
    -vf "$CROP,scale=396:250:flags=lanczos,tile=5x2:padding=4:color=0x0B0C1C" -frames:v 1 -update 1 preview/small.png

record tap 1110 <<'CUES'
30 pointer click@980,800
50 pointer click@980,800
70 pointer click@640,560
240 data playStory=1
380 data onTap=1
600 data playStory=1
886 data onTap=1
CUES
# the tap: the paw shown, the jump; the tap in the pot: the paw in the paint, out of it and yellow,
# the yellow paw shown, the jump, the paw clean again; the tap on the canvas: the stamp finished,
# the jump with the print on the canvas, the shimmer and the star
sheet tap 76 118 384 404 440 490 600 892 990 1080

record idle 1500 < /dev/null

echo "wrote preview/story.mp4, story.png, small.png, tap.mp4, tap.png and idle.mp4"
