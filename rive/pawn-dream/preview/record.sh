#!/bin/sh
# Records the pawn and its mirror, and makes the still picture the app shows under the file.
#
#   ./record.sh    write story.mp4, tap.mp4, idle.mp4, story.png, tap.png and still.png (needs ffmpeg)
#
# story.mp4  7.5 s: playStory at 0.5 s, then the 6 s story (DreamOfPromotion, CelebrationJump)
# tap.mp4    3 s:   a click on the pawn at 0.5 s, then the 1.8 s TapReaction
# idle.mp4   30 s:  what it does left alone: breathing, blinks, sparkles, the gleam at 10.3 s, two idle
#                   bits and the first story on its own at 10.5 s (a headless run always draws the
#                   same random numbers; in the app every run differs)
# still.png  the rest pose, transparent, 660 px: the file's first frame (tools/still.py)
#
# The dark grey behind the clips is the CLI's backdrop: the file itself has no background.
set -e
cd "$(dirname "$0")/.."

out=preview/build
rm -rf "$out" && mkdir -p "$out"

# record <name> <frames> <frame to run a line at> <the line>
record() {
    name=$1
    frames=$2
    at=$3
    line=$4
    mkdir -p "$out/$name"
    {
        i=0
        while [ "$i" -lt "$frames" ]; do
            if [ "$i" -eq "$at" ]; then echo "$line"; fi
            printf 'advance 1\nscreenshot %s/%s/%04d.png\n' "$out" "$name" "$i"
            i=$((i + 1))
        done
        echo quit
    } | rive . --commands --scale=0.5 > "$out/$name.log" 2> "$out/$name.err" || { tail -5 "$out/$name.err" >&2; exit 1; }
    if grep -q '^err' "$out/$name.log"; then
        grep '^err' "$out/$name.log" >&2
        exit 1
    fi
    ffmpeg -y -loglevel error -framerate 60 -i "$out/$name/%04d.png" \
        -vf "scale=600:-2:flags=lanczos" -c:v libx264 -pix_fmt yuv420p -crf 20 -movflags +faststart "preview/$name.mp4"
}

# sheet <name> <columns>x<rows> <frames...>: one frame per moment, left to right, top to bottom
sheet() {
    name=$1
    grid=$2
    shift 2
    rm -rf "$out/sheet" && mkdir -p "$out/sheet"
    n=0
    for f in "$@"; do
        cp "$out/$name/$(printf %04d "$f").png" "$out/sheet/$(printf %02d "$n").png"
        n=$((n + 1))
    done
    ffmpeg -y -loglevel error -i "$out/sheet/%02d.png" \
        -vf "scale=360:-1:flags=lanczos,tile=$grid:padding=4:color=0x0B0C1C" -frames:v 1 "preview/$name.png"
}

record story 450 30 'data playStory=1'
record tap 180 30 'pointer click@350,800'
record idle 1800 0 '# nothing: it plays on its own'

# The story, 0.5 s after the start of the clip: at rest, looking ahead, the look at the mirror, the head tips,
# "is that me?", the blink, the queen's wink, it understands, the crouch, the top of the jump, the landing,
# the queen's nod, proud, at rest again.
sheet story 5x3 20 60 82 100 134 147 180 222 245 263 280 290 322 342 420
# The tap, 0.5 s after the start: the look at the viewer, the crouch, up, the top, the landing, the queen's
# wink with both sparkles, the look back at the mirror, at rest.
sheet tap 4x2 38 45 52 60 76 86 112 150

python3 tools/still.py > /dev/null

echo "wrote preview/story.mp4, tap.mp4, idle.mp4, story.png, tap.png and still.png"
