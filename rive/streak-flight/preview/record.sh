#!/bin/sh
# Records the flight at 60 frames a second, the whole 600 x 1066 artboard:
#
#   flight   6 s: half a second on the cloud (Idle), `startFlight`, Anticipation (0.45 s), Takeoff
#            (0.65 s), one loop of Flying (2.7 s), `finishFlight`, FinalBoost (0.7 s, `flightCompleted`
#            at its end) and the first second of Completed, the empty sky the result screen comes over
#   flying   5.4 s of Flying alone, two loops: the seam is at 2.7 s
#
#   ./record.sh    write flight.mp4, flight.png, flying.mp4 (needs ffmpeg)
#
# A headless run steps one frame for a `data` line, on top of the `advance`.
set -e
cd "$(dirname "$0")/.."

rm -rf preview/build && mkdir -p preview/build

# record <name> <frames> [first]: one png per frame, from frame <first> on (0 if not given). The lines
# on standard input are "<frame> <command>": the command is sent just before that frame is stepped.
record() {
    name=$1
    frames=$2
    first=${3:-0}
    out=preview/build/$name
    mkdir -p "$out"
    cat > "preview/build/$name.cues"
    {
        i=0
        while [ "$i" -lt "$frames" ]; do
            sed -n "s/^$i //p" "preview/build/$name.cues"
            echo 'advance 1'
            if [ "$i" -ge "$first" ]; then
                printf 'screenshot %s/%04d.png\n' "$out" "$((i - first))"
            fi
            i=$((i + 1))
        done
        echo quit
    } | rive . --commands > "preview/build/$name.log" 2> "preview/build/$name.err" || { tail -5 "preview/build/$name.err" >&2; exit 1; }
    if grep -q '^err' "preview/build/$name.log"; then
        grep '^err' "preview/build/$name.log" >&2
        exit 1
    fi
    ffmpeg -y -loglevel error -framerate 60 -i "$out/%04d.png" -vf "scale=540:960:flags=lanczos" \
        -c:v libx264 -pix_fmt yuv420p -crf 20 -movflags +faststart "preview/$name.mp4"
}

# sheet <name> <frame>...: ten moments, left to right, top to bottom
sheet() {
    name=$1
    shift
    rm -rf preview/build/sheet && mkdir -p preview/build/sheet
    n=0
    for f in "$@"; do
        cp "preview/build/$name/$(printf '%04d' "$f").png" "preview/build/sheet/$(printf '%02d' "$n").png"
        n=$((n + 1))
    done
    ffmpeg -y -loglevel error -i preview/build/sheet/%02d.png -vf "scale=300:533:flags=lanczos,tile=5x2" \
        -frames:v 1 "preview/$name.png"
}

# startFlight at 0.5 s, finishFlight 3.8 s later: the timing of the brief.
record flight 360 <<'EOF'
30 data startFlight=1
258 data finishFlight=1
EOF
# on the cloud, squashed with the eye shut, the launch, in flight, the burst, pulled back, the final
# launch, leaving, the warm glow, the empty sky
sheet flight 10 56 62 120 196 270 276 284 300 350

# Flying only: the first 100 frames (the launch) are stepped but not kept.
record flying 424 100 <<'EOF'
2 data startFlight=1
EOF

echo "preview/flight.mp4 preview/flight.png preview/flying.mp4"
