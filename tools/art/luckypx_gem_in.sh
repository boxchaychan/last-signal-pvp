#!/bin/bash
# Take the Gemini skill GIFs saved as ~/Downloads/lpx_gem_<name>.gif (the page saves them with fetch + <a download>, see the
# GEMINI notes in docs/action-game.md) into art/incoming/luckypx/vfx/gemini_in/gem_<name>.gif and cut each one with
# tools/art/luckypx_glowfx.py into vfx/glow_<name>/ (the 2D game plays glow_<skill> instead of the Flow effect). Free.
#   bash tools/art/luckypx_gem_in.sh
cd "$(dirname "$0")/../.."
D=art/incoming/luckypx/vfx/gemini_in; mkdir -p "$D"
for f in "$HOME"/Downloads/lpx_gem_*.gif; do
  [ -f "$f" ] || continue
  n=$(basename "$f" .gif); n=${n#lpx_gem_}
  mv -f "$f" "$D/gem_$n.gif"
  python -E tools/art/luckypx_glowfx.py "$D/gem_$n.gif" "$n" 24 192
done
