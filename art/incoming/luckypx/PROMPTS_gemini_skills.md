# Gemini skill GIFs for ศึกสัตว์นำโชค (owner 2026-11-29)

Owner rules: landscape 16:9 only ("สั่งแนวนอน"); cartoon, sharp, clear ("การ์ตูนคมๆ ชัดๆ"); match our line art ("ให้มันเข้ากับลายเส้นเรา").
Attach `art/incoming/luckypx/REF_lineart_for_gemini.png` (our six mythics from the owner's own sheet) to EVERY request, as the line-art and colour reference only.
Gemini's download button saves nothing (the app cancels it). After making some, say "ดึงสกิล Gemini" and Claude runs
`python tools/art/gemini_pull.py art/incoming/luckypx/vfx/gemini_pull` (copies the GIFs out of the app cache), then cuts them with
`python tools/art/luckypx_vfx.py <gif> <dir> 96 70`.

## The template (paste it, then add ONE SKILL + COLOURS pair from the list below)

```
Create an animated GIF, 16:9 landscape, about 3 seconds, plays once.
A skill effect for a cute 2D mobile tower defense game, seen from slightly above.
STYLE: match the attached picture's line art exactly: bold dark outlines (dark navy or dark brown, never a blurry glow), flat cel-shaded colours with 2-3 tones, crisp sharp edges, clean cartoon shapes, saturated colours. No blur, no soft haze, no fog, no bloom, no lens flare, no smoke that fades into the background.
Do NOT draw the characters from the picture; use it only for the line style and colours.
Background: flat pure black #000000 everywhere, no vignette, no dark fog. No ground, no characters, no text, no UI, no watermark.
The effect stays centred and at its biggest fills at most the middle 60% of the frame; nothing touches the frame edges.
Fixed camera: no zoom, no pan, no shake.
Timing: small build-up for 0.5 s, the big impact at about 1 s, then it shrinks and breaks into small sharp pieces until the frame is empty black.
SKILL: <what happens>
COLOURS: <main colours>
```

## Skills (write only the two lines after the template)

Already made (soft-glow look, before the line-art rule): kitsune nine fox fires, turtle golden shell, an arcane orb burst (`vfx/gemini_pull/`), dragon meteor (in the game).

### Common (signature passive)
1. กระต่ายดาบ ฟันคู่: `SKILL: two fast crossing white sword slashes form an X, with small star sparks at the crossing point` / `COLOURS: white, pale pink, light blue edges`
2. จิ้งจอกหน้าไม้ ศรทะลวง: `SKILL: a golden crossbow bolt streaks left to right through the frame leaving a sharp trail, three small impact bursts along the line` / `COLOURS: gold, orange, white`
3. นากปืนใหญ่ ตูมใหญ่: `SKILL: a black cannonball lands and blows up into a round cartoon explosion with chunky smoke puffs and flying rubble` / `COLOURS: orange, yellow, dark grey smoke with outlines`
4. เม่นหอก วงหนาม: `SKILL: a ring of sharp brown spikes bursts up from the ground in a circle, then sinks back` / `COLOURS: brown, tan, dark red tips`
5. แรคคูนนักปรุงยา บ่อพิษ: `SKILL: a green potion bottle smashes, splashes and leaves a bubbling poison puddle with popping bubbles` / `COLOURS: lime green, dark green, purple glass shards`

### Rare (mana skill)
6. กวางพฤกษา ป่าเยียวยา: `SKILL: a circle of leaves spins up from the ground, flowers bloom in a ring and release floating petals` / `COLOURS: leaf green, pink, warm yellow`
7. หมูป่าขวาน พุ่งเขี้ยว: `SKILL: a dust charge streak rushes left to right and ends in a heavy impact burst with flying pebbles` / `COLOURS: sandy brown, white dust, orange impact`
8. นกฮูกจอมเวท พายุเวท: `SKILL: a glowing magic circle opens on the ground and a rain of blue paper pages falls into it, then the circle flashes` / `COLOURS: royal blue, white pages, gold runes`
9. ตุ๊กแกเป่าลูกดอก พ่นพิษ: `SKILL: a cone of green poison spray blasts left to right, leaving small toxic clouds with outlines` / `COLOURS: toxic green, yellow-green, dark purple`
10. อีกามีดคู่ ฝูงกา: `SKILL: five black crows with purple wing tips swoop in from different sides and dive into the centre, each hit a sharp purple burst` / `COLOURS: black, violet, white eye glints`

### Epic (mana skill)
11. อินทรีน้ำแข็ง ดิ่งพายุหิมะ: `SKILL: an icy whirlwind slams down, ice crystals shoot up in a star shape, frost spreads in a ring` / `COLOURS: ice blue, white, deep blue outlines`
12. เสือดาวหิมะ ตะครุบน้ำแข็ง: `SKILL: six fast claw slashes in a row, each leaving three icy claw marks, ending with ice shards` / `COLOURS: pale blue, white, silver`
13. ปูยักษ์ หนีบน้ำวน: `SKILL: a spiral water whirlpool forms and two big red pincer shapes clamp shut in the middle, water splashes out` / `COLOURS: aqua, white foam, red`
14. ตั๊กแตนใบมีด ใบมีดลวงตา: `SKILL: green afterimage blades flash in a fan of five quick slashes, mirrored left and right` / `COLOURS: neon green, lime, white`
15. แพนด้าน้ำเต้า ห่าน้ำเต้า: `SKILL: three brown wine gourds fall and burst into swirly pink-purple drunk clouds with little stars` / `COLOURS: brown gourds, pink, lavender`

### Legendary (mana skill)
16. ฉลามตรีศูล คลื่นซัด: `SKILL: a big curling cartoon wave rises and crashes left to right, foam and droplets fly` / `COLOURS: deep blue, cyan, white foam`
17. หมีหมัดเหล็ก แผ่นดินไหว: `SKILL: a giant fist slams the ground, cracks spread in a star, rocks jump up, a dust ring expands` / `COLOURS: brown rock, orange cracks, beige dust`
18. แรดค้อนโล่ พุ่งชน: `SKILL: a steel shield shape bashes forward and sends out a thick shockwave ring with metal sparks` / `COLOURS: steel grey, gold rim, white sparks`
19. เสือขาวง้าว เคียวจันทร์: `SKILL: one huge crescent-moon slash sweeps in a half circle, leaving a sharp silver arc and small moon shards` / `COLOURS: silver, pale violet, white`
20. จิ้งจอกระฆัง ภาพลวง: `SKILL: golden desert sand spins into a whirlwind with tiny golden bells and shimmering mirage rings` / `COLOURS: sand gold, orange, turquoise`

### Mythic (mana skill)
21. มังกรเพลิง ลมหายใจนรก: `SKILL: a long cone of dragon fire breath blasts from the left edge area to the right, with flame tongues and embers (keep it inside the frame)` / `COLOURS: red, orange, yellow core`
22. หงส์เพลิง ปีกเพลิง: `SKILL: two giant flaming wings unfold from the centre and flap once, sending a ring of fire feathers outward` / `COLOURS: orange, gold, crimson`
23. วานรไม้พลอง ร่างแยก: `SKILL: a golden cloud puff pops twice, leaving two magic swirl marks where clones appear, with golden staff sparkles` / `COLOURS: gold, cream cloud, red accents`
24. ช้างศึก กระทืบ: `SKILL: a heavy foot stomp makes the ground ring with a thick shockwave, stones and dust jump in a circle` / `COLOURS: grey-blue stone, gold, beige dust`
25. เต่าเฒ่าลูกประคำ แสงศักดิ์สิทธิ์: `SKILL: a pillar of holy light falls from above, prayer beads circle around it, then it bursts into golden sparkles` / `COLOURS: warm gold, white, jade green beads`

### Mythic ultimate (biggest, most impressive)
26. หงส์เพลิง อาทิตย์คืนชีพ: `SKILL: a tiny sun appears, grows into a blazing sun, a phoenix silhouette made of fire rises out of it and spreads its wings, then everything bursts into fire feathers` / `COLOURS: gold, orange, red, white core`
27. วานรไม้พลอง เจ็ดสิบสองร่าง: `SKILL: eight golden cloud puffs pop in a ring one after another, each leaves a spinning golden staff, then all staffs flash at once` / `COLOURS: gold, cream, red`
28. ช้างศึก ทัพช้างตะลุย: `SKILL: a stampede of stylised elephant silhouettes made of dust charges across from left to right, the ground cracks under them` / `COLOURS: grey-blue, beige dust, gold armour glints`
29. จิ้งจอกเก้าหาง อัคคีเก้าหาง (new look): `SKILL: nine fox tails made of blue fire fan out from the centre, sway once, then fire nine fox-fire balls outward` / `COLOURS: cyan, blue, white core, small pink accents`
30. เต่าเฒ่าลูกประคำ กระดองพันปี (new look): `SKILL: a giant golden turtle shell dome rises with a glowing hexagon pattern, pulses twice, then cracks into golden shards` / `COLOURS: gold, jade green, white`
31. มังกรเพลิง ฝนอุกกาบาต (new look, optional): `SKILL: a flaming meteor falls diagonally from the top right and hits the centre, a round cartoon explosion with a fire ring on the ground and flying rocks` / `COLOURS: red, orange, yellow, dark rock`

## BRUTAL version (owner 2026-11-29: "สกิลที่ทำมามันเหมือนเด็ก ... การ์ตูนแต่ดูโหดๆ"): use THIS template from now on

```
Create an animated GIF, 16:9 landscape, about 3 seconds, plays once.
A powerful skill effect for a 2D action mobile game.
STYLE: brutal, violent, high-impact anime fighting-game VFX in a cartoon cel-shaded style: sharp jagged aggressive shapes, bold black ink outlines, hard cel shading with 2-3 tones, white-hot cores, deep saturated colours, speed lines, cracks, shards, flying debris and sparks, a heavy hit-stop feeling. NOT cute: no stars, no hearts, no bubbles, no smiley shapes, no pastel colours, no soft round cotton clouds.
Background: flat pure black #000000 everywhere, no vignette, no fog. No characters, no text, no ground plane, no watermark.
The effect stays centred and at its biggest fills at most the middle 60% of the frame; nothing touches the frame edges.
Fixed camera: no zoom, no pan.
Timing: a fast sharp wind-up for 0.4 s, a violent impact at about 0.8 s with one bright white flash, then shards and sparks fly out and fade until the frame is empty black.
SKILL: <what happens>
COLOURS: <main colours>
```
First test: `SKILL: a huge crescent-moon scythe slash tears across the centre, leaving a jagged white-hot cut with blood-red edges and black speed lines, then the cut shatters into razor-sharp silver shards` / `COLOURS: silver-white, blood red, black ink`

## 3D version (owner 2026-11-29 "เอาสกิล 3D ... มันเหมือนภาพไม่เหมือนสกิลเลย")

```
Create an animated GIF, 16:9 landscape, about 3 seconds, plays once.
A skill effect for a 3D action RPG / MOBA game, rendered like high-end real-time 3D game VFX: volumetric glowing energy, bright additive light, glowing particles and embers, light trails, sharp energy slashes with motion blur, shockwave distortion, real depth and perspective, seen from a high 3/4 top-down game camera. Powerful, intense and dangerous looking. Not cute, not a flat 2D drawing, not a sticker.
Background: flat pure black #000000 everywhere (the effect will be blended additively over the game), no ground, no characters, no text, no watermark.
The effect stays centred and at its biggest fills at most the middle 60% of the frame; nothing touches the frame edges. Fixed camera, no zoom, no pan.
Timing: a 0.4 s charge-up, a violent burst at about 0.8 s, then it dissipates into sparks and embers until the frame is completely black.
SKILL: <what happens>
COLOURS: <main colours>
```
First test: `SKILL: a huge glowing crescent-moon scythe slash of energy rips across the centre with a blinding white-hot core, leaving a burning blood-red energy cut and silver sparks, then the energy cut explodes into glowing shards` / `COLOURS: white-hot core, crimson red energy, silver sparks`
Use the Gemini account at https://gemini.google.com/u/1/app (the first account has no GIF plan).

## FRAME LOCK (owner 2026-11-29 "หาทางทำให้ไม่ทะลุกรอบ", "ต้องมีวิธีล็อค", and the safe-area advice the owner pasted): put this in place of the "at its biggest fills at most the middle 60%" line

```
STRICT FRAME BOUNDARY RULES:
- Fixed 16:9 canvas, the same size and the same camera in every frame.
- Reserve an empty safety margin of 15% of the width on the left and right and 15% of the height at the top and bottom of every frame.
- Every part of the effect (flashes, shards, sparks, smoke, speed lines, trails, debris) stays completely inside the central safe area.
- Scale the whole effect uniformly so its biggest moment (the impact) fits inside the safe area: plan the biggest frame first.
- Do not crop any part of the effect; no automatic cropping, zooming or resizing of single frames.
- Pure solid black background #000000 in every frame.
- Check every frame before assembling the GIF.
```
Black, not magenta, for effects: the cutter turns black into transparent light (glow stays soft); a magenta key leaves a pink fringe on soft glow. Our own lock on top: `tools/art/luckypx_glowfx.py` fades whatever reaches the source frame edge and softens the rim of the square, so nothing ends in a straight cut.
