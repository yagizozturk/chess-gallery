#!/bin/sh
# Records the Thinker three times, at 60 frames a second:
#
#   story   FullStory, 7 s, started with `playStory`: the statue, the look at each piece, the doubt,
#           the frustration, the idea, the pride, the way back
#   caught  10 s: a tap on the statue at 0.75 s (CaughtMoving, 2.2 s), then the story again from
#           3.3 s and a second tap at 7.7 s, while the bulb is lit
#   idle    25 s that nobody touches: the ambient idle, and the story the file starts by itself
#           (in a headless run the random picks are the same every time: it starts at 15.9 s)
#
#   ./record.sh    write story.mp4, story.png, caught.mp4, caught.png and idle.mp4 (needs ffmpeg)
set -e
cd "$(dirname "$0")/.."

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
        echo "viewport 600x600"
        echo "fit contain"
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

record story 450 <<'CUES'
12 data playStory=1
CUES
# the statue, the knight, the rook with the head forward, the doubt, the frustration,
# the long look at the knight, the idea, the bulb with its rays, the knight's hop, the bulb going
sheet story 8 71 97 135 189 243 259 275 319 369

record caught 600 <<'CUES'
45 pointer click@430,600
200 data playStory=1
462 pointer click@430,600
CUES
# caught, a blink, the look right, the look left, back in the pose, the secret glance,
# home again, the story's idea, a tap while the bulb is lit, the bulb gone
sheet caught 51 60 72 77 92 161 178 458 464 470

record idle 1500 < /dev/null

echo "wrote preview/story.mp4, story.png, caught.mp4, caught.png and idle.mp4"
