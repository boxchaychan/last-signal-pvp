# GPT prompt: a chibi cartoon character as a RigForge parts sheet (owner 2026-11-28)

Attach `tools/rigforge/samples/zeus_16parts_greenscreen.jpg` as the LAYOUT reference (not the style of the character).
Then in RigForge: นำเข้าภาพใหม่ (Chroma Key) -> อัปโหลดภาพแยกชิ้นส่วน (tick ลบเส้นขอบข้อต่ออัตโนมัติ), and the same picture again as อัปโหลดภาพดราฟต้นแบบ (the full body on the left = the guide to line the pieces up).
Replace [CHARACTER] with the character.

```
Make a 2D character parts sheet for a skeletal-animation tool, laid out exactly like the attached sheet (full body on the left, separated body parts on the right). Copy only the LAYOUT of the attached picture, not its character.

CHARACTER: [CHARACTER], cute chibi cartoon style, head about 1/3 of the body height, thick dark outline, flat cel shading, bright clean colours.

BACKGROUND: one flat pure green #00FF00 everywhere. No shadows, no gradient, no ground, no floor shadow, no glow on the background.

LEFT: the full character, front view, standing straight, arms hanging down a little away from the body, legs slightly apart, feet flat, holding nothing (the weapon is drawn separately).

RIGHT: every body part drawn SEPARATELY at exactly the same size and colours as the full body on the left, each part standing upright (arms and legs pointing straight down):
head (with hair and hat / helmet, no neck), torso (with a short neck stub), hips / belt / skirt, left upper arm, right upper arm, left forearm, right forearm, left hand, right hand, left thigh, right thigh, left shin, right shin, left foot, right foot, the weapon, and any cape / scarf / tail as its own piece.

RULES FOR THE PARTS:
- leave a wide green gap around every part: no part touches another part or the picture edge, nothing overlaps;
- the ends of the arm and leg parts are rounded and a little longer than needed (they hide under the next part when the joint bends);
- shoulder pads, cuffs, knee pads and a belt cover the joints;
- no text, no labels, no numbers, no arrows, no extra characters.

Picture size 1536 x 1024, landscape.
```
