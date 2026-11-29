# Job: 3 pixel-art ATTACK sprite sheets (one per character)

Work only inside this folder. Do not use git.

## Inputs in this folder
- `ref_<name>.png` = the character, drawn by the owner. Keep it EXACTLY: same face, colours, outfit, weapon, proportions. Do not redesign.
- `FORMAT_fox_shot_sheet.png` = an accepted sheet of another character from the same set. Copy its FORMAT, SCALE and PIXEL STYLE exactly.

## Output per character: `<name>_attack.png`
- 256 x 256 px PNG = 4 x 4 grid of 64 x 64 px cells, 16 frames, read left to right, top to bottom.
- True pixel art at 1 pixel = 1 pixel (no blur, no anti-aliased soft edges), dark outline, same chunky chibi pixel style as the fox sheet.
- Same body size as the fox: top of the head about y 12, FEET ON y 59 IN EVERY CELL, body about 40-50 px wide.
- Facing RIGHT (3/4 side-front view like the fox), whole body and weapon inside each cell, nothing cropped.
- Background flat solid pure green #00FF00 in every cell. No checkerboard, no text, no numbers, no grid lines, no borders.
- Timing: frames 1-3 ready idle (slight breathing), 4-8 wind up / anticipation, 9-10 the HIT (strongest pose, small bright effect), 11-13 follow-through, 14-16 back to the ready pose (frame 16 = frame 1).

## Lesson from your first batch (owner looked at it)
Your first 10 sheets were clean and steady (good!) but the moves were SMALL and stiff. These 3 are the top-tier (mythic) units: make the moves BIG and clear: strong wind-up, a strong hit pose that reads at 64 px, follow-through. The character still faces RIGHT in all 16 frames, the head never turns, the weapon keeps the same shape and size in every frame.

## Characters and their move
| name | move |
|---|---|
| elephant | STAMPEDE STOMP: rear up on the back legs (frames 4-8), crash both front feet down (9-10) with a wide dust shock ring on the ground |
| turtle | PRAYER BEADS SPELL: raise the staff, the prayer beads glow gold (4-8), thrust the staff forward (9-10) and a golden bead-light flies out to the right |
| monkey | STAFF SPIN STRIKE: twirl the long fighting staff (4-8), big overhead smash in front (9-10) with a short orange arc |

Also write `<name>_attack.gif` (64 x 64, 90 ms a frame, loop).
When done, write `REPORT_TH.txt` in Thai: which files were made, anything that went wrong.
