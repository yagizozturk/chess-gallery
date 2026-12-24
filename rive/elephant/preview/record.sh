#!/bin/sh
# Records the elephant twice, at 60 frames a second:
#
#   story      one turn of FullLoop, 6 s: rest, notice, examine, puzzled, the idea, the smile, settle
#   reactions  10 s at rest (isActive false) with a tap on the body at 0.75 s, then the
#              curious, surprise and happy triggers at 2.5 s, 5.5 s and 7.6 s
#
#   ./record.sh    write story.mp4, story.png, reactions.mp4 and reactions.png (needs ffmpeg)
set -e
cd "$(dirname "$0")/.."

rm -rf preview/build && mkdir -p preview/build

# record <name> <frames> <rive flags>: one png per frame. The lines on standard input are
# "<frame> <command>": the command is sent just before that frame is stepped.
record() {
    name=$1
    frames=$2
    flags=$3
    out=preview/build/$name
    mkdir -p "$out"
    cat > "preview/build/$name.cues"
    {
        echo "viewport 600x600"
        echo "fit contain"
        i=0
        while [ "$i" -lt "$frames" ]; do
            sed -n "s/^$i //p" "preview/build/$name.cues"
            printf 'advance 1\nscreenshot %s/%04d.png\n' "$out" "$i"
            i=$((i + 1))
        done
        echo quit
    } | rive . --commands $flags > "preview/build/$name.log" 2> "preview/build/$name.err" || { tail -5 "preview/build/$name.err" >&2; exit 1; }
    if grep -q '^err' "preview/build/$name.log"; then
        grep '^err' "preview/build/$name.log" >&2
        exit 1
    fi
    ffmpeg -y -loglevel error -framerate 60 -i "$out/%04d.png" \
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
        -vf "scale=360:-1:flags=lanczos,tile=5x2:padding=4:color=0x0B0C1C" -frames:v 1 "preview/$name.png"
}

record story 360 "" < /dev/null
# rest, the eyes find the bishop, the dip, the bishop up close, puzzled, the look at us,
# the idea, the smile with eyes shut, the sparkles fading, the last blink
sheet story 10 53 90 122 156 166 200 242 258 325

record reactions 600 "--data=isActive=false" <<'CUES'
45 pointer click@540,800
150 data curious=1
330 data surprise=1
455 data happy=1
CUES
# the tap: eyes to us, the smile · curious: the dip, the lift, the look · surprise: the gasp,
# the sparkles, the way down · happy: eyes shut, the sparkles
sheet reactions 53 66 180 216 250 340 350 388 472 486

echo "wrote preview/story.mp4, story.png, reactions.mp4 and reactions.png"
