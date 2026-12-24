#!/bin/sh
# Packs what belongs to the elephant into build/elephant.zip: the source (scene.rml, rive.yaml), the
# designer's art, the tools, the React Native example, the recorded previews, the README and, once it
# has been published, assets/rive/elephant.riv.
#
#   tools/package.sh
set -e
cd "$(dirname "$0")/.."

mkdir -p build
rm -f build/elephant.zip
zip -q -r build/elephant.zip README.md rive.yaml scene.rml art tools example \
    preview/record.sh preview/story.mp4 preview/story.png preview/reactions.mp4 preview/reactions.png \
    -x '*.DS_Store'

if [ -f ../../assets/rive/elephant.riv ]; then
    zip -q -j build/elephant.zip ../../assets/rive/elephant.riv
    echo "wrote build/elephant.zip"
else
    echo "wrote build/elephant.zip without elephant.riv: publish first (README), then run this again"
fi
