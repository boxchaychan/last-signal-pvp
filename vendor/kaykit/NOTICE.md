# KayKit : Adventurers Character Pack 1.0 (CC0)

By Kay Lousberg (www.kaylousberg.com), Creative Commons Zero: free for any use, credit not required (given here anyway).
Source: github.com/KayKit-Game-Assets/KayKit-Character-Pack-Adventures-1.0

Used in `tribe3d.html` as the villagers and the chief: `art/tribe3d/people/Barbarian.glb` (13 of the 76 moves kept,
shared by both bodies), `Rogue.glb` (no moves of its own), recoloured cloth textures `tex_*.png`.
Made with `tools/art/kaykit_trim.mjs` and `tools/art/kaykit_recolor.py`. Full licence: `License_adventurers.txt`.

# KayKit : Character Animations 1.1 (CC0) — given by the owner 2026-11-16 ("เอานี้ไปด้วยเผื่ออนาคตใช้ท่า")

Kept in `art/incoming/kaykit/character_animations/` (glTF only; the FBX copies of the zip are the same moves): `Rig_Medium/*.glb`
(CombatMelee, CombatRanged incl. bow + magic, General, MovementBasic / Advanced, Simulation, Special, Tools = chop, dig,
pickaxe, hammer, saw, fishing, work) for normal-size characters, `Rig_Large/*.glb` for big ones, the grey mannequins.
Rig_Medium uses the same bone names as our Adventurers 1.0 characters (no IK helper bones), so its moves can play on them.
Full licence: `License_character_animations.txt`.

# KayKit : Adventurers Character Pack 2.0 FREE (CC0) — owner's download 2026-11-17
Kept in `art/incoming/kaykit/adventurers_2.0/`: `characters/` (Knight, Barbarian, Mage, Rogue, Rogue_Hooded, Ranger .glb +
textures; Rig_Medium, no moves inside: the moves come from the Character Animations pack in
`art/incoming/kaykit/character_animations/Rig_Medium`), `assets/` (31 weapons / shields / books / bow / quiver as glTF, attached to the
`handslot.l` / `handslot.r` bones), `contents.png`. Licence `License_adventurers_2.0.txt`.

# KayKit : RPG Tools Bits 1.0 FREE + Fantasy Weapons Bits 1.0 FREE (CC0) — owner's downloads 2026-11-17
glTF kept in `art/incoming/kaykit/rpg_tools_bits/gltf/` and `art/incoming/kaykit/fantasy_weapons_bits/gltf/` (+ `contents.png`); each pack uses
its own texture atlas. tribe3d uses `art/tribe3d/people/tools.glb` (axe, pickaxe, hammer, shovel: villagers' tools) and `fweapons.glb`
(ornate bow / staff for ★★★ units), built by `tools/art/kaykit2_build.mjs`. Licences `License_rpg_tools_bits.txt`, `License_fantasy_weapons_bits.txt`.

# KayKit : City Builder Bits 1.0 (CC0) — from github.com/KayKit-Game-Assets/KayKit-City-Builder-Bits-1.0 (2026-11-21)
`art/zcity/city/`: the pack's glTF folder unchanged (buildings A-H, roads, cars, props, `citybits_texture.png`), for the zombie
city builder `zcity.html` (not built yet). Licence `License_city_builder_bits.txt`.

# KayKit : Character Pack Skeletons 1.0 (CC0) — from github.com/KayKit-Game-Assets/KayKit-Character-Pack-Skeletons-1.0 (commit 15b62b9, 2026-12-03, owner "โหลดเลย")
`art/incoming/kaykit/skeletons_1.0/`: `characters/` (Skeleton_Warrior, Skeleton_Minion, Skeleton_Rogue, Skeleton_Mage .glb, each with its own 95 moves
inside; same bone names as the adventurers plus IK helper bones, so the Rig_Medium moves play on them too), `assets/` (blade, axe, staff, crossbow,
quiver, 4 shields, arrows as glTF), `contents.png`. glTF only, the FBX copies were left out. Licence `License_skeletons.txt`.

# KayKit : Medieval Hexagon Pack 1.0 (CC0) — from github.com/KayKit-Game-Assets/KayKit-Medieval-Hexagon-Pack-1.0 (commit 84fa4e9, 2026-12-03)
`art/incoming/kaykit/medieval_hexagon/gltf/` unchanged (221 models: `tiles/` base, coast, rivers, roads; `buildings/` blue, green, red, yellow teams + neutral
walls / bridges; `decoration/` nature + props), `contents_*.jpg`. Tiles are pointy-top hexes 2 wide (x) and 2.31 long (z), top at y = 0, water at -0.2.
Licence `License_medieval_hexagon.txt`.
