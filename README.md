# Game development workspace

Fresh start: previous playable games and game-specific logic were removed from `main` on 2026-12-30. All original files, including the old games, are recoverable from the [backup branch](https://github.com/boxchaychan/last-signal-pvp/tree/backup/before-game-reset-2026-12-30).

## Preserved resources

- `art/`: models, textures, sprites, animations, references, asset metadata, and original credit/licence information.
- `fx/`: effect sheets and manifests.
- `tools/`: Blender, art, rigging, asset generation, video, and QA scripts. Older game-specific QA tools may require the backup branch.
- `vendor/`: third-party dependencies and licences; retain attribution and respect each asset's licence. In particular, `art/thirdparty/ozzbit_hero/` is a free template for personal non-commercial use, credited to Ozzbit Games.
- `aiarena/studio.js`, `rig2d/`, and selected rendering, map, and VFX source modules (not complete playable games).
- `docs/` and historical development notes: reference for previous work; references to deleted games point to the backup branch.

## Tool and asset preview pages

- `cardtest.html`
- `chibistudio.html`
- `combo.html`
- `dragonmesh.html`
- `dragonrig.html`
- `map3d.html`
- `modelview.html`
- `posecopy.html`
- `rig.html`
- `rigforge.html`
- `rigview.html`
- `side2d.html`
- `turnrig.html`
- `vfxcut.html`
- `vfxlab.html`

Open the HTML tools with a local web server from this directory, e.g. `python -m http.server 8000`, using their original paths. Tool and asset files were retained without edits. Start the new game separately; no engine has been chosen yet.
