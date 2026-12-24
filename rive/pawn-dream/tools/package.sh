#!/bin/sh
# Packs what is handed over into dist/PawnDream.zip: the source, the designer's art, the tools, the
# preview (page, clips, sheets, still picture), the app component and the README.
#
#   ./tools/package.sh
#
# PawnDream.riv is in the zip only when the file has been published (rive rive/pawn-dream --publish
# writes assets/rive/pawn-dream.riv). Without it the zip is made all the same, and says so.
set -e
cd "$(dirname "$0")/.."

riv=../../assets/rive/pawn-dream.riv
stage=build/package/PawnDream

rm -rf build/package dist
mkdir -p "$stage/preview" dist

cp README.md AGENTS.md CLAUDE.md rive.yaml scene.rml .gitignore "$stage"/
cp -R art tools integration "$stage"/
cp preview/index.html preview/record.sh preview/.gitignore preview/*.mp4 preview/*.png "$stage/preview"/

if [ -f "$riv" ]; then
    cp "$riv" "$stage/PawnDream.riv"
else
    echo "No assets/rive/pawn-dream.riv yet: the zip goes without PawnDream.riv."
fi

(cd build/package && zip -qr -X ../../dist/PawnDream.zip PawnDream -x '*.DS_Store')
rm -rf build/package
echo "dist/PawnDream.zip"
unzip -l dist/PawnDream.zip | tail -1
