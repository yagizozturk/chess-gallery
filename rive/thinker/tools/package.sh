#!/bin/sh
# Packs what belongs to the Thinker into build/thinker.zip: the source (scene.rml, rive.yaml), the
# designer's art, the tools, the React Native example, the recorded previews, the README and, once it
# has been published, assets/rive/thinker.riv.
#
#   tools/package.sh
set -e
cd "$(dirname "$0")/.."

mkdir -p build
rm -f build/thinker.zip
zip -q -r build/thinker.zip README.md rive.yaml scene.rml art tools example \
    preview/record.sh preview/story.mp4 preview/story.png preview/caught.mp4 preview/caught.png preview/idle.mp4 \
    -x '*.DS_Store'

if [ -f ../../assets/rive/thinker.riv ]; then
    zip -q -j build/thinker.zip ../../assets/rive/thinker.riv
    echo "wrote build/thinker.zip"
else
    echo "wrote build/thinker.zip without thinker.riv: publish first (README), then run this again"
fi
