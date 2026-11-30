# Joins a short story film: one 8 s shot per line (a video clip if it exists, else the still start picture with a slow zoom),
# Thai narration per shot, burned-in Thai subtitles and a quiet background tune -> one 1280 x 720 MP4. Free (ffmpeg).
#   python tools/story/make_film.py <story folder>        (e.g. art/incoming/story/skin)
# The folder holds shot<N>_16x9.png (start pictures), optional clip<N>.mp4 (Google Flow, its own sound is dropped),
# voice/line<N>.mp3 (narration), voice/music.wav, lines.txt (one subtitle line per shot). Writes <folder>/film.mp4.
import sys, os, subprocess, json
D = sys.argv[1].rstrip('/\\'); SHOT = 8.0; FPS = 30; W, H = 1280, 720
LINES = [l.strip() for l in open(os.path.join(D, 'lines.txt'), encoding='utf-8') if l.strip()]
N = len(LINES); tmp = os.path.join(D, '_tmp'); os.makedirs(tmp, exist_ok=True)
def run(a): subprocess.run(['ffmpeg', '-v', 'error', '-y'] + a, check=True)
def dur(p): return float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', p], capture_output=True, text=True).stdout.strip() or 0)
parts = []
for i in range(1, N + 1):
    clip, pic, out = os.path.join(D, 'clip%d.mp4' % i), os.path.join(D, 'shot%d_16x9.png' % i), os.path.join(tmp, 'p%d.mp4' % i)
    if os.path.exists(clip):
        run(['-i', clip, '-t', str(SHOT), '-vf', 'scale=%d:%d:force_original_aspect_ratio=increase,crop=%d:%d,fps=%d,tpad=stop_mode=clone:stop_duration=%g' % (W, H, W, H, FPS, SHOT), '-t', str(SHOT), '-an', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '18', out])
        print('shot', i, 'video clip')
    else:   # still picture, slow push-in so it is not frozen
        frames = int(SHOT * FPS)
        run(['-loop', '1', '-i', pic, '-vf', "scale=%d:%d,zoompan=z='1+0.08*on/%d':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=%d:s=%dx%d:fps=%d" % (W * 2, H * 2, frames, frames, W, H, FPS), '-frames:v', str(frames), '-an', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '18', out])
        print('shot', i, 'still picture (no clip yet)')
    parts.append(out)
lst = os.path.join(tmp, 'list.txt'); open(lst, 'w').write(''.join("file '%s'\n" % os.path.abspath(p).replace('\\', '/') for p in parts))
video = os.path.join(tmp, 'video.mp4'); run(['-f', 'concat', '-safe', '0', '-i', lst, '-c', 'copy', video])
# subtitles (libass, Thai font from Windows), each line from 0.4 s into its shot until 0.5 s after the voice ends
def ts(s): h = int(s // 3600); m = int(s % 3600 // 60); return '%d:%02d:%05.2f' % (h, m, s % 60)
ass = ['[Script Info]', 'ScriptType: v4.00+', 'PlayResX: %d' % W, 'PlayResY: %d' % H, '', '[V4+ Styles]',
       'Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding',
       'Style: Sub,Leelawadee UI,44,&H00FFFFFF,&H00FFFFFF,&H00301A08,&H64000000,-1,0,0,0,100,100,0,0,1,4,2,2,60,60,34,222',
       '', '[Events]', 'Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text']
voice = []
for i, line in enumerate(LINES, 1):
    v = os.path.join(D, 'voice', 'line%d.mp3' % i); s0 = (i - 1) * SHOT + 0.4; d = dur(v) if os.path.exists(v) else 4
    ass.append('Dialogue: 0,%s,%s,Sub,,0,0,0,,%s' % (ts(s0), ts(min(i * SHOT - 0.1, s0 + d + 0.6)), line))
    if os.path.exists(v): voice.append((v, s0))
open(os.path.join(tmp, 'subs.ass'), 'w', encoding='utf-8').write('\n'.join(ass) + '\n')
# sound: narration lines at their times + the tune under them
ins, flt = [], []
for k, (v, s0) in enumerate(voice): ins += ['-i', v]; flt.append('[%d:a]aresample=44100,adelay=%d|%d,volume=1.6[v%d]' % (k + 1, int(s0 * 1000), int(s0 * 1000), k))
music = os.path.join(D, 'voice', 'music.wav'); mi = len(voice) + 1
if os.path.exists(music): ins += ['-i', music]; flt.append('[%d:a]aresample=44100,volume=0.16[m]' % mi)
names = ''.join('[v%d]' % k for k in range(len(voice))) + ('[m]' if os.path.exists(music) else '')
flt.append('%samix=inputs=%d:normalize=0:duration=longest,atrim=0:%g[a]' % (names, len(voice) + (1 if os.path.exists(music) else 0), N * SHOT))
subs = os.path.abspath(os.path.join(tmp, 'subs.ass')).replace('\\', '/').replace(':', '\\:')
out = os.path.join(D, 'film.mp4')
run(['-i', video] + ins + ['-filter_complex', ';'.join(flt), '-vf', "subtitles='%s'" % subs, '-map', '0:v', '-map', '[a]', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '19', '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', out])
print('film ->', out, '%.1f s' % dur(out))
