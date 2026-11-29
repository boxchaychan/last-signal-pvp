# Job: 10 pixel-art ATTACK sprite sheets (one per character)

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

## Characters and their move
| name | move |
|---|---|
| eagle | raise the ice-crystal staff, cast: an ice shard flies out to the right |
| snowleopard | fast double claw swipe to the right with short icy-blue claw streaks |
| crab | big claw pinch / smash forward to the right |
| bull | heavy overhead axe chop down in front |
| gecko | blow the blowpipe: a small green dart flies out to the right |
| lion | sword slash, golden swoosh |
| whitetiger | big scythe / polearm sweep to the right |
| shark | trident thrust forward to the right |
| bear | roar and heavy punch forward to the right |
| kitsune | cast fox fire: a small blue-white flame flies out to the right |

Also write `<name>_attack.gif` (64 x 64, 90 ms a frame, loop) if it is easy.
When done, write `REPORT_TH.txt` in Thai: which files were made, anything that went wrong.
