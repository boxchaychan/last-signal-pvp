# AI cartoon explainer channel: plan (start here on "ช่อง YouTube" / "ทำคลิป")

Owner 2026-11-30: wants a YouTube channel that earns money, Claude plans the concept, AI tools make the videos.
Status: TALK ONLY. Nothing built, nothing uploaded. Build / generate only on the owner's "ทำเลย"; every upload or publish needs the owner's
explicit OK first. Recipe test that worked: `art/incoming/story/skin/` (40 s skin-colour clip, see the STORY VIDEO TEST line in
`docs/action-game.md`).

## Owner's choices so far
- Look: cute glossy 3D cartoon, bright colours (ChatGPT desktop pictures). Voice: Microsoft th-TH-NiwatNeural as it is.
- YouTube settings: "No, not made for kids" (knowledge for everyone), Public, Category Education, one playlist per series name,
  the title starts with the series name, the description says AI helped make it.
- Existing channel "ปั๊กโบ้" (about 1,229 subscribers, pug-themed knowledge cartoon Shorts) is signed in in the built-in browser.

## YouTube rules (checked on YouTube's own pages 2026-11-30)
- Ad money (full YPP): 1,000 subscribers + 4,000 public watch hours in 12 months, or 1,000 + 10M Shorts views in 90 days
  (support.google.com/youtube/answer/72851).
- FROM 2027-02-01 new channels need 1,000 subscribers + 8,000 watch hours in 365 days, or 20M Shorts views in 90 days
  (answer/12843009). Channels already in YPP keep their status. Plan with the NEW numbers: we cannot reach 4,000 hours by Jan 31.
- Fan funding tier (Super Thanks, memberships, Shopping; no ad money): 500 subscribers + 3,000 hours or 3M Shorts views in 90 days, unchanged.
- Always: 2-Step Verification on, one AdSense account linked, no active Community Guidelines strike, a YPP country (check Thailand
  in the list when applying). Meeting the numbers = may apply; YouTube reviews the channel by hand.
- Shorts money: a monthly Creator Pool, creator keeps 45 % (answer/12504220). Shorts feed views do NOT count as watch hours.
- "Inauthentic content" (renamed from "repetitious", 2025-07-15, answer/1311392): NOT paid = templated / mass-produced videos,
  "image slideshows ... with minimal or no narrative", "AI-generated content made with generic or unoriginal templates",
  characters put in the same situation again and again. ALLOWED = same intro / outro, a series where each video has its own story,
  "using AI to visualize a unique character and narrative you invented". The whole channel is judged, not one video.
- AI label (answer/14328491, YouTube blog 2026-05-27): disclosure is required only for REALISTIC altered / synthetic content;
  YouTube may add a label itself (its own detection, C2PA, Veo); "a disclosure label alone does not change how a video is
  recommended" nor whether it earns money.
- Made for kids (COPPA): if children are the main audience it MUST be set "made for kids" (fines otherwise); YouTube also decides
  by itself. Made for kids = no personalised ads (much less money), no comments, no notifications, no end screens. Animated /
  cartoon characters that appeal to children are one of the factors.
- Money to expect: Thai viewers are low-paying, roughly 0.37 USD (~12 baht) per 1,000 views blended (Dynamoi data, connected
  channels, not official); Shorts pay roughly 3-14 % of long videos (AIR Media-Tech, 274 channels). Real money also comes from
  sponsors / affiliate links once the channel is big.

## Three concepts (proposed 2026-11-30, owner has not picked)
A. "รู้ไว้ใกล้ตัว กับ ปั๊กโบ้": the pug host answers one everyday "why" question per clip (ทำไมหาวแล้วติดกัน, ทำไมหัวหอมทำให้
   น้ำตาไหล, ทำไมเห็นฟ้าแลบก่อนได้ยินฟ้าร้อง). Shorts 9:16, 45-60 s, 4 a week. Grows: question titles match what Thais search,
   a host people recognise = our own character (allowed by YouTube's own example), "next time" hook at the end, fits ปั๊กโบ้.
B. "ปั๊กโบ้พาไขความลับร่างกาย" (body / science, long): 16:9, 6-8 min, 1 a week, each cut into 2-3 Shorts. Organs and cells as
   our own cute characters (our designs, nothing from existing anime). Grows: long videos are the realistic road to the 8,000
   watch hours, evergreen search, teachers share them.
C. "ย้อนที่มา" (origin stories of everyday things: ทำไมสัปดาห์มี 7 วัน, ใครคิดส้วม, ทำไมรถชิดซ้าย): 16:9, 8-10 min, every
   2 weeks + Shorts. Grows: a real story with a beginning and an end per video (clearly not templated), wide audience. Animals
   ("สัตว์โลกสุดพิลึก") are the spare topic.
Claude's recommendation: ONE channel, ONE host: A (Shorts, growth + subscribers) + B (long, watch hours) on the existing ปั๊กโบ้
channel, which already passes the 1,000-subscriber bar. C later as a second series / playlist.
Rough target for 8,000 hours: a 6-min video watched ~2.5 min on average needs ~190,000 long views a year (~3,700 per weekly video).
20M Shorts views in 90 days = ~220,000 a day: only a viral run gets there.

## Staying clear of "inauthentic content"
- A real script every time: one question, 2+ trusted sources (WHO, NASA, universities, textbooks, Thai ministries), listed in
  the description. Change the shape between episodes (Q&A, myth vs fact, little story, quiz), not one fixed template.
- The host has a personality (jokes, catchphrase, opinions), the narration voice stays the same; the owner's own voice is the
  strongest "authentic" signal if they ever want to record.
- Quality over count: a few good clips a week, the owner watches every clip before upload, no mass uploads.
- Description line: "ภาพและวิดีโอสร้างด้วย AI ... เสียงบรรยายเป็นเสียง AI". Answer the AI question honestly in the upload flow.

## Production recipe per episode
Shorts (A), 45-60 s:
1. Claude: topic list once a month; script 110-140 Thai words, 5-6 beats, hook in the first 2 s, sources (`SHOTS.md` like the test).
2. ChatGPT desktop: the host's character sheet ONCE (reused for every episode), then 5-6 start pictures 9:16.
3. Google Flow (Veo 3.1 Lite, 720p, 8 s, 10 credits a clip, frames mode, "NO speech, no text"): 5 clips = 50 credits = one
   free account's day. NEVER the account myboxser20 in Flow.
4. Voice: edge-tts Niwat for tests; for the paid channel move to Azure AI Speech free tier F0 (same Niwat voice, 0.5M neural
   characters a month free, real licence; a Short is ~400 characters). edge-tts uses Edge's read-aloud service: licence unclear.
5. Subtitles + code-made tune + `tools/story/make_film.py` (needs a 9:16 mode first: small code job) + cover picture.
6. Owner watches and OKs, Claude fills YouTube Studio, owner OKs the publish.
Cost: 50 Flow credits + ~6 ChatGPT pictures + 0 baht for voice, music, joining. The biggest real cost is Claude's tokens driving
ChatGPT / Flow by computer use: make a week's clips in one batch.
Long (B / C), 6-10 min: script 1,000-1,500 Thai words; 30-45 pictures (ChatGPT, Gemini as backup); Flow only for 5-10 key
moments (50-100 credits = 1-2 account-days); the rest = stills moved by code (slow zoom / pan, labels, maps, diagrams). The
narration carries the video, so it is not an "image slideshow with minimal narrative".

## Risks
- Copyright: no clips, pictures or music from others; no look-alikes of famous characters; music made by code or the YouTube
  Audio Library; facts in our own words.
- Made for kids: our cartoons are cute, so write for teens / adults on purpose (everyday-life topics, adult humour, adult or
  animal cast, never "for kids" in titles). If a series is really for children it must be set "made for kids" (less money).
- Facts: every claim checked on the web with a source before pictures are made; health topics must match health authorities
  (YouTube medical-misinformation policy), no medical advice. A wrong fact = fix the description / re-upload.
- Monetisation rules: thresholds rise 2027-02-01; inauthentic-content reviews; Thai ad rates are low, so this is a slow build,
  not quick money.
- Account: 2-Step Verification on, never share the password; uploads only after the owner's OK.

## Owner's rules for every video (2026-11-30 night, first remake `art/incoming/story/skin2/`)
- Host = ปั๊กโบ้, the channel's own pug (black hoodie, yellow paw logo + drawstrings, jeans): sheet `art/incoming/story/skin2/pug_sheet.png`
  made by ChatGPT from the owner's screenshot. Other cast = adults, no child characters.
- Normal videos are 16:9 ("คลิปปกติ").
- NO dead air: narration runs the whole time (`tools/story/make_film.py` cuts each shot 0.45 s after the speech ends).
- NO still pictures and nobody standing silent: every shot is a Flow clip with real action.
- First film that PASSED (owner "ผ่าน", 2026-11-30): `art/incoming/story/skin2/` = the recipe to copy: pug sheet once, 5 start
  pictures in one ChatGPT chat, ~7 s narration per shot, 5 Flow clips with real action (50 credits), `make_film.py`. Flow runs
  best in the owner's own Chrome through Claude in Chrome (the built-in pane loses Google sign-ins).
- EPISODE STYLE (owner 2026-11-30, sending his own Short https://www.youtube.com/shorts/pdjzNHFEoLg "ดูคลิปตัวอย่าง อันนี้สวย ...
  รอบต่อไปทำแบบนี้แต่เราใช้ภาษาไทย"; frames `art/incoming/story/ref/owner_coffee_short_frames.jpg`): VERTICAL 9:16 Shorts about
  30 s; ONE cosy setting that fits the topic (a café for coffee) in warm soft cinematic light; Pug-Bo is the only character and
  ACTS the topic out in close-ups (sleepy, wide awake, explaining, dizzy); the science appears as glowing hologram graphics next to
  him (a brain, a molecule, a label); props carry the yellow paw logo. PERSONALITY (owner "คาแรคเตอร์ตลกกวน"): Pug-Bo is funny and cheeky: big
  exaggerated faces, playful teasing lines and small jokes in the narration, a cheeky ending. Make it in Thai (labels, narration, subtitles). TALKING (owner 2026-11-30 "คลิปที่แล้วปากแทบไม่ขยับเลย"): Pug-Bo
  must TALK with his mouth moving; EP.1 used "no lip movement" in the Flow prompts and the owner did not like it. Options to test
  on the next episode (one 10-credit clip each): (a) Flow prompt "the pug talks to the camera, mouth moving as if speaking" with
  our Niwat narration laid over (same voice every time, lips only roughly in time); (b) Flow makes the pug say the Thai line itself
  (real lip sync, but Veo's voice may change between clips and Thai quality is unknown).
  RESULT EP.2 (owner 2026-11-30 "คลิปทดสอบพูดชัดดี"): Veo speaking the Thai line itself (`ep2_dream/clip1_thaivoice.mp4`)
  sounds clear. DECIDED (owner "ใช้เสียง Flow"): from EP.3 Pug-Bo speaks every line himself in Flow (prompt: 'says in Thai, in a
  cheeky funny cartoon voice: "<line>"', the same voice words in every clip, lines that fit about 7 s); join with
  `python tools/story/make_film.py <folder> --vertical --clip-audio` (keeps the clips' sound, Thai subtitles + quiet tune on top;
  no `voice/line*.mp3` needed). Check every clip for the same voice before showing the owner.
  `make_film.py` still needs its 9:16 mode for this.
- ONE LOOK PER VIDEO (owner 2026-11-30 about EP.1: "ปั๊กโบ้ดูไม่กลืนกับฉาก โดยเฉพาะตอนอยู่กับคน เหมือนภาพคนละชนิด"): in EP.1
  ChatGPT drew the pug with soft realistic fur but the people as smooth toy-like cartoon figures, so they looked pasted
  together. From now on: Pug-Bo alone in the scene (like the coffee Short) whenever possible; if other characters are needed,
  ask for them "in exactly the same rendering style, fur / skin detail and lighting as Pug-Bo" and check one test picture
  before making the rest; the background gets the same light and depth of field as the pug.
- COVER STYLE (owner 2026-11-30 "รอบหน้าเห็นตัวหนังดูปกไว้เป็นตัวอย่าง แต่ภาษาไทยนะ"): copy the look of
  `art/incoming/story/ref/cover_style_owner.png` (the channel's own pug cover) in THAI: huge bold title on top (white +
  yellow, thick dark outline), the pug big in the middle holding / showing the topic's object, many small sticker labels and
  callouts with arrows around him, small icon panels for the key facts, the channel badge, bright busy colours. Ask ChatGPT for
  the whole cover with the Thai text and check the spelling (it drew Thai correctly for EP.1).
- Soft natural colours: ChatGPT's pictures come out glaring; ask for soft natural colours + gentle cinematic light and soften in code.

- EP.1 stays online as it is (owner "ไม่เป็นไร เริ่มแก้ที่ EP 2"): every rule above starts with EP.2.

## Upload log
- EP.1 "ทำไมสีผิวคนเราไม่เหมือนกัน? | รู้ไว้ใกล้ตัว กับ ปั๊กโบ้ EP.1": public 2026-11-30, https://youtu.be/j8hhirCithk,
  playlist "รู้ไว้ใกล้ตัว กับ ปั๊กโบ้". Files `art/incoming/story/skin2/`.
- EP.2 "ทำไมเราถึงฝัน? แล้วผีอำมีจริงไหม? | รู้ไว้ใกล้ตัว กับ ปั๊กโบ้ EP.2": public Short 2026-11-30, 0:28,
  https://youtube.com/shorts/nqYyCAGV7RQ, same playlist, sticker cover. Files `art/incoming/story/ep2_dream/`. Uploaded fully
  by Claude in Chrome (char2555 in the Default profile): `file_upload` takes at most ~10 MB per call, so the film is
  re-encoded to `film_upload.mp4` (crf 23, maxrate 2.6 Mbit/s, 7 MB for 27 s) before upload.

## Everything runs in Chrome now (2026-11-30 night)
- Chrome profile "Default" ("Person 1") is the one Claude in Chrome controls. It holds ChatGPT (signed in, same account as the
  desktop app), Google accounts myboxser20 (never in Flow), boxchaychan100, myboxser19, myboxser18, myboxser17 (Flow 50 credits a
  day each) and char2555 (YouTube Studio opens the ปั๊กโบ้ channel). Other Chrome profiles exist (Profile 1 char2555, Profile 2
  boxchaychan100, Profile 3 myboxser19, made by mistake): Claude cannot see them. When the owner adds an account, Chrome asks
  "Switch to existing Chrome profile?": press Cancel. Open pages in the right profile with
  `Start-Process chrome.exe -ArgumentList '--profile-directory="Default"','<url>'`.
- So pictures (chatgpt.com), clips (Flow), the cover and the upload (Studio, `file_upload` on its file inputs) all run in background
  tabs: the owner can play games or be at work. The ChatGPT DESKTOP app needs mouse control and is blocked while a Riot game runs.

## How uploading works (owner 2026-11-30: "ทำเองดิ ต่อไปฉันไปทำงานใครจะทำ", "ต่อไปไม่มีใครกดอนุญาตให้นะ")
- The ปั๊กโบ้ channel is on the Google account char2555, signed in to the BUILT-IN browser pane only. The owner's Chrome has
  myboxser20 (channel "bsjshhd shhdhdh") and boxchaychan100 (channel "มือเป้า"): wrong channels for this series.
- The pane has no file-upload tool. What worked with no clicks from the owner: push the file to `main`, then in the Studio page
  `fetch('https://raw.githubusercontent.com/boxchaychan/last-signal-pvp/main/<path>')` -> `File` -> `DataTransfer` -> set
  `input.files` + dispatch `change` (used for the cover). The video itself was picked by the owner this time.
- To make it fully automatic: sign char2555 in to Chrome once (then Flow + YouTube both run in Chrome with `file_upload`), or
  push each film to the repo and use the same raw-fetch trick for the video (about 15 MB per episode in git).
- Studio steps that worked: Create -> อัปโหลดวิดีโอ; title / description are contenteditable `#textbox`; made-for-kids radio
  `VIDEO_MADE_FOR_KIDS_NOT_MFK`; playlist dropdown -> เพลย์ลิสต์ใหม่ -> เพลย์ลิสต์ใหม่; "แสดงเพิ่มเติม" -> paid promotion NO,
  `VIDEO_HAS_ALTERED_CONTENT_NO`, tags input `#text-input[aria-label=แท็ก]` (type then Enter), category -> การศึกษา (was เกม);
  Next x3; radio `PUBLIC`; `#done-button` "เผยแพร่". Check `https://www.youtube.com/oembed?url=<watch url>` afterwards.
- Publishing a video is outward-facing: each upload still needs the owner's word in chat ("อัปโหลด"), which can be one short
  message sent from the phone; everything before that (pictures, clips, film, cover, filling Studio) runs on its own.

## Open questions for the owner
1. Which concept (A / B / C, or A + B as recommended)?
2. Use the existing ปั๊กโบ้ channel or open a new one?
3. Voice: Niwat through Azure free tier, or the owner's own voice?
4. How many clips a week (limited by Flow's 50 free credits a day per account)?
