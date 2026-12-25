#!/bin/sh
# Records the Scream three times, at 60 frames a second:
#
#   story   FullStory, 7 s, started with `playStory`: all is well, the king wobbles, the false
#           relief, the fall, the scream with the shaking frame and the alarm marks, the disbelief,
#           the exhaustion, the long blink that puts the king back
#   tap     12 s: a tap on the painting at 0.5 s (PleaseSaveMe, 2.8 s) with two more taps during
#           it that do nothing, then the story from 5 s and a tap at 9.3 s, while the king lies on
#           the board (he blames the player and resets)
#   idle    25 s that nobody touches: the ambient idle, and the story the file starts by itself
#           (in a headless run the random picks are the same every time: it starts at 13 s)
#
#   ./record.sh    write story.mp4, story.png, tap.mp4, tap.png and idle.mp4 (needs ffmpeg)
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
# all is well, the look at the king, the wobble, the false relief, the fall,
# the scream, the alarm marks, the disbelief, the exhaustion, the king back on his feet
sheet story 10 96 126 178 220 236 252 330 372 425

record tap 720 <<'CUES'
30 pointer click@430,600
60 pointer click@430,600
100 pointer click@834,986
300 data playStory=1
560 pointer click@430,600
CUES
# the look at the player, the hope, the fall, the scream, the blame,
# the reset, the story's scream, a tap while the king lies, the blame again, the king back
sheet tap 44 70 100 122 158 188 548 566 580 610

record idle 1500 < /dev/null

echo "wrote preview/story.mp4, story.png, tap.mp4, tap.png and idle.mp4"
