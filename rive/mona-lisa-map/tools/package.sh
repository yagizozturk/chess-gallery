#!/bin/sh
# Packs what belongs to Mona Lisa (the map figure) into build/mona-lisa-map.zip: the source (scene.rml,
# rive.yaml), the designer's art, the tools, the React Native example, the recorded previews, the
# README and, once it has been published, assets/rive/mona-lisa-map.riv.
#
#   tools/package.sh
set -e
cd "$(dirname "$0")/.."

mkdir -p build
rm -f build/mona-lisa-map.zip
zip -q -r build/mona-lisa-map.zip README.md rive.yaml scene.rml art tools example \
    preview/record.sh preview/story.mp4 preview/story.png preview/tap.mp4 preview/tap.png preview/idle.mp4 \
    -x '*.DS_Store' -x '*__pycache__*'

if [ -f ../../assets/rive/mona-lisa-map.riv ]; then
    zip -q -j build/mona-lisa-map.zip ../../assets/rive/mona-lisa-map.riv
    echo "wrote build/mona-lisa-map.zip"
else
    echo "wrote build/mona-lisa-map.zip without mona-lisa-map.riv: publish first (README), then run this again"
fi
