#!/bin/sh
# Packs what belongs to the Scream into build/scream.zip: the source (scene.rml, rive.yaml), the
# designer's art, the tools, the React Native example, the recorded previews, the README and, once it
# has been published, assets/rive/scream.riv.
#
#   tools/package.sh
set -e
cd "$(dirname "$0")/.."

mkdir -p build
rm -f build/scream.zip
zip -q -r build/scream.zip README.md rive.yaml scene.rml art tools example \
    preview/record.sh preview/story.mp4 preview/story.png preview/tap.mp4 preview/tap.png preview/idle.mp4 \
    -x '*.DS_Store'

if [ -f ../../assets/rive/scream.riv ]; then
    zip -q -j build/scream.zip ../../assets/rive/scream.riv
    echo "wrote build/scream.zip"
else
    echo "wrote build/scream.zip without scream.riv: publish first (README), then run this again"
fi
