#!/bin/sh
# Packs what belongs to the pony and the knight into build/pony-knight.zip: the source (scene.rml,
# rive.yaml), the designer's art, the tools, the React Native example, the recorded previews, the
# README and, once it has been published, assets/rive/pony-knight.riv.
#
#   tools/package.sh
set -e
cd "$(dirname "$0")/.."

mkdir -p build
rm -f build/pony-knight.zip
zip -q -r build/pony-knight.zip README.md rive.yaml scene.rml art tools example \
    preview/record.sh preview/story.mp4 preview/story.png preview/tap.mp4 preview/tap.png preview/idle.mp4 \
    preview/small.png preview/map.png \
    -x '*.DS_Store' -x '*__pycache__*'

if [ -f ../../assets/rive/pony-knight.riv ]; then
    zip -q -j build/pony-knight.zip ../../assets/rive/pony-knight.riv
    echo "wrote build/pony-knight.zip"
else
    echo "wrote build/pony-knight.zip without pony-knight.riv: publish first (README), then run this again"
fi
