# Job: 2D ATTACK sprite sheets (smooth cartoon, NOT pixel art) for the owner's chibi animal fighters

Work only inside this folder. Do not use git.
This run: make ONLY the characters listed under "THIS RUN" at the bottom.

## Inputs in this folder
- `ref_<name>.png` = the character, drawn by the owner (transparent background). Keep it EXACTLY: same face, colours, outfit,
  weapon, proportions, the same bold dark outline and cel shading. Do not redesign anything.

## Output per character: `<name>_attack.png`
- 1024 x 1024 px PNG = a 4 x 4 grid of 256 x 256 px cells, 16 frames, read left to right, top to bottom.
- STYLE: smooth 2D cartoon EXACTLY like the reference picture: same bold dark outlines, same flat cel shading, same colours.
  NOT pixel art. No blur, no soft glow haze.
- SIZE (owner: "ให้มันเต็ม" = big and complete): the character is BIG in every cell: head top about y 30, FEET ON y 236 IN EVERY
  CELL (the same ground line in all 16 frames), body about 150 px wide. Same body size in every frame.
- COMPLETE: the WHOLE character, the whole weapon and the whole small effect stay inside each cell with at least 10 px of clear
  background to every cell edge. Nothing is cut by the cell edge, nothing crosses into the next cell.
- VIEW: the same 3/4 view as the reference picture, FACING the same way as the reference (most face LEFT; the shark faces RIGHT),
  attacking in the direction it faces. Frame 1 looks like the reference picture.
- Background: flat solid pure magenta #FF00FF in every cell (not green: some characters are green). No checkerboard, no text,
  no numbers, no grid lines, no borders, no shadows on the background.
- RULES: the head NEVER turns to the viewer or to the other side; the weapon is a rigid object that keeps its exact shape and size;
  only this character's own weapon (no extra weapons); the hit effect is small and bright with a dark outline, kept inside the cell.
- Timing: frames 1-3 ready idle (slight breathing), 4-8 wind up / anticipation, 9-10 the HIT (strongest pose + the small effect),
  11-13 follow-through, 14-16 back to the ready pose (frame 16 = frame 1).
- MOTION MUST BE BIG AND CLEAR (the first test was too small): in the wind-up the body leans clearly BACK and the weapon is pulled
  far back; on the hit the whole body lunges FORWARD (a step), the arm and weapon reach far forward, the effect is clearly visible
  (about a quarter of the cell, still inside it); in the follow-through the body keeps a little momentum, then settles back.
  Every frame must be visibly different from the one before (except the idle and the last return).

## Moves
| name | move |
|---|---|
| rabbit | sword slash forward, a short white swoosh |
| fox | aim the crossbow and shoot, a small golden bolt flies out forward |
| otter | fire the shoulder cannon, a small puff of smoke and a cannonball |
| hedgehog | spear thrust forward |
| raccoon | throw the purple potion forward, small purple splash |
| deer | raise the nature staff, a green leaf bolt flies out |
| boar | heavy axe chop down in front |
| owl | open the magic book, a glowing blue page flies out |
| gecko | blow the blowpipe, a small green dart flies out |
| crow | fast double slash with the twin daggers, purple streaks |
| snowleopard | fast double claw swipe, icy-blue claw streaks |
| crab | big pincer smash forward |
| eagle | raise the ice staff and cast, an ice shard flies out |
| mantis | double slash with the blade arms, green streaks |
| panda | swing and throw the wine gourd, a small pink splash |
| shark | trident thrust forward, small water splash |
| bear | roar and heavy punch forward |
| rhino | hammer smash forward behind the shield |
| whitetiger | big sweep with the hook polearm |
| fennec | dance step and ring the golden bells, golden sound rings |
| dragon | breathe a SHORT burst of fire forward (the fire stays inside the cell) |
| phoenix | flap the flame wings, a burst of fire feathers forward |
| monkey | spin the fighting staff and strike forward |
| elephant | rear up and stomp, a small dust ring on the ground |
| kitsune | cast fox fire, a small blue-white flame flies out |
| turtle | raise the prayer-bead staff, a small golden light flies out |

Also write `<name>_attack.gif` (256 x 256, 80 ms a frame, loop) if it is easy.
When done, write `REPORT_TH.txt` in Thai: which files were made, anything that went wrong.

## THIS RUN
fox, otter, hedgehog, raccoon, deer, boar, owl, gecko, crow, snowleopard, crab, eagle, mantis, panda, shark, bear, rhino, whitetiger, fennec, phoenix, monkey, elephant, kitsune, turtle
(rabbit and dragon are already done: keep their files.)
