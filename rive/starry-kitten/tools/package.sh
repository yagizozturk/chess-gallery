#!/bin/sh
# Packs what belongs to the Starry Kitten into build/starry-kitten.zip: the source (scene.rml, rive.yaml),
# the designer's art, the tools, the React Native example, the recorded previews, the README and, once
# it has been published, assets/rive/starry-kitten.riv.
#
#   tools/package.sh
set -e
cd "$(dirname "$0")/.."

mkdir -p build
rm -f build/starry-kitten.zip
zip -q -r build/starry-kitten.zip README.md rive.yaml scene.rml art tools example \
    preview/record.sh preview/story.mp4 preview/story.png preview/small.png preview/map.png preview/tap.mp4 preview/tap.png \
    preview/idle.mp4 \
    -x '*.DS_Store' -x '*__pycache__*'

if [ -f ../../assets/rive/starry-kitten.riv ]; then
    zip -q -j build/starry-kitten.zip ../../assets/rive/starry-kitten.riv
    echo "wrote build/starry-kitten.zip"
else
    echo "wrote build/starry-kitten.zip without starry-kitten.riv: publish first (README), then run this again"
fi
