# "ทำไมสีผิวคนเราไม่เหมือนกัน" remake, 16:9 normal video, host = ปั๊กโบ้ (owner 2026-11-30)
Owner: "เอาคลิปปกติไปเจนใหม่ ละกำหนดคาแรคเตอร์ใหม่เลย", then "เอาเป็นปั๊กโบ้หมาแบบเดิมดิ" + a screenshot of the channel's pug
(`ref_pug_owner.png`, `ref_pug_crop.png` = YouTube badge cut off), "พยายามอย่าให้มี dead air", "ให้มันมีเนื้อหาตลอด 40 [วินาที]
ไม่เอาภาพนิ่ง ยืนเงียบ แบบคลิปแรก". Same facts as `../skin/`; the five kids are gone (made-for-kids risk), the cast = Pug-Bo + four
young ADULTS of different skin tones. `host_sheet.png` (a human host "ภูมิ") was made first and dropped by the owner.

## Rules from this round
- NO dead air: narration fills each shot (lines ~7 s), `tools/story/make_film.py` starts each voice at once and cuts the shot
  0.45 s after the speech ends (36.5 s in all, 0.6 s between lines).
- NO stills, nobody standing silent: every shot must be a Flow clip with real action (the film may not be shown with stills).
- Colours: ChatGPT's first pictures were glaring (bright, oversaturated, oversharpened; not the screenshot's fault: the original is
  soft and dark). Prompts now say "softer, natural colours and gentle cinematic light like the first Pug-Bo picture"; a code soft
  pass (blur 0.6-0.8, saturation 0.78-0.95) is applied: raw `shotN.png`, softened `shotN_soft.png`, used `shotN_16x9.png`.

## Pictures (ChatGPT desktop, one chat)
Sheet: `pug_sheet.png` from the owner's screenshot ("make a character design sheet of EXACTLY this character ... front, 3/4, side,
back + 4 faces"). Shots 1-2 one per message; shots 3-5 came in ONE message (ask for "THREE separate wide 16:9 pictures").

## Flow clips (Veo 3.1 Lite, frames mode, picture = START frame, 720p, 8 s, 10 credits each; never the account myboxser20)
Every prompt ends with: "NO speech, no talking, no lip movement, no text, no subtitles."
1. The pug looks at the globe, then turns to the camera with a curious face and taps his chin; behind him the four young adults pull
   up their sleeves, compare forearms with each other, point and laugh. Gentle push-in camera.
2. Sun rays shine down, the little cells push up brown dots that pop open into tiny umbrellas one after another and block the rays;
   the pug looks up, points at the umbrellas and hops with excitement. Slow camera pan.
3. The cartoon sun beams strong golden rays onto the globe's equator, the globe slowly turns, the pug sweeps his paw from the equator
   up to the pole, then nods while explaining. Slow camera orbit.
4. The pug pulls up his T-shirt sleeve, stares at the lighter skin under it, his eyes go wide, then he laughs and shows the tan line
   to the camera; waves roll on the beach behind him.
5. Everyone laughs, sways together and waves at the camera, the pug jumps a little with joy, leaves move in the breeze. Slow camera
   pull back.
Save as `clip1.mp4` ... `clip5.mp4`, then `python tools/story/make_film.py art/incoming/story/skin2`.

## Narration (lines.txt, th-TH-NiwatNeural as it is; speech lengths 6.4-7.3 s)
1. ทำไมสีผิวคนเราถึงไม่เหมือนกัน? ปั๊กโบ้บอกเลยว่า จริงๆ แล้วทุกคนมีเซลล์สร้างสีผิวจำนวนพอๆ กันนะ
2. ที่ต่างกันคือ เซลล์สร้างเม็ดสีเมลานินได้มากหรือน้อย เมลานินเหมือนร่มกันแดดเล็กๆ คอยบังรังสียูวีให้เรา
3. บรรพบุรุษที่อยู่ใกล้เส้นศูนย์สูตร แดดแรงทั้งปี ผิวเลยเข้มไว้กันแดด ที่แดดน้อย ผิวอ่อนช่วยสร้างวิตามินดีได้ง่าย
4. สีผิวเปลี่ยนได้ไหม? ได้! โดนแดดบ่อย ผิวสร้างเมลานินเพิ่มจนคล้ำ ดูรอยแขนเสื้อสิ หลบแดดนานๆ ก็ค่อยๆ จางลง
5. สรุปง่ายๆ สีผิวคือเรื่องของแสงแดด ไม่ว่าจะผิวสีไหน เราทุกคนก็คือมนุษย์ครอบครัวเดียวกัน แล้วเจอกันตอนหน้านะ!
Voice made with `python -m edge_tts --voice th-TH-NiwatNeural --text "<line>" --write-media voice/lineN.mp3` (edge-tts installed
with `pip install --target <scratch>`; a line sometimes comes back empty (0.12 s): run it again).

## Status 2026-11-30 night: FILM DONE, OWNER APPROVED ("ผ่าน") (`film.mp4`, 36.5 s, local only, git-ignored), NOT uploaded
- All 5 Flow clips made in the owner's own Chrome through Claude in Chrome (installed + signed in that night), account
  boxchaychan100 (50 free credits a day, refill 12:36); the built-in browser pane had lost every Google account but char2555.
- Clip 4 failed once ("สร้างเสียงไม่สำเร็จ" = Flow's audio failed, credits refunded); the retry with "Sound: only soft ocean
  waves." worked. Clip 4 shows the laugh well, the tan line only faintly.
- Upload trick in Flow (no file picker): override `HTMLInputElement.prototype.click` in the page to catch the file input, click
  "อัปโหลดสื่อ" by script, then `file_upload` on the caught input. Download: right-click the video card -> ดาวน์โหลด -> 720p
  (lands in ~/Downloads with a descriptive name).
