# Joins a short story film: one shot per line (a video clip if it exists, else the still start picture with a slow zoom),
# Thai narration per shot, burned-in Thai subtitles and a quiet background tune -> one 1280 x 720 MP4. Free (ffmpeg).
#   python tools/story/make_film.py <story folder> [--vertical]   (e.g. art/incoming/story/skin; --vertical = 720 x 1280 Shorts,
#   pictures shot<N>_9x16.png, subtitles higher up so the Shorts buttons do not cover them)
# The folder holds shot<N>_16x9.png (start pictures), optional clip<N>.mp4 (Google Flow, its own sound is dropped),
# voice/line<N>.mp3 (narration), voice/music.wav, lines.txt (one subtitle line per shot). Writes <folder>/film.mp4.
# NO DEAD AIR (owner 2026-11-30 "พยายามอย่าให้มี dead air"): each shot starts its voice at once and is cut 0.45 s after the
# speech really ends (found with silencedetect), so there is no silent gap between lines; a shot is at most 8 s (a Flow clip).
# A missing clip falls back to a still with a slow zoom and is reported: the owner wants NO stills in a finished film.
import sys, os, subprocess, re
D = sys.argv[1].rstrip('/\\'); MAXSHOT = 8.0; LEAD = 0.15; TAIL = 0.45; FPS = 30
VERT = '--vertical' in sys.argv[2:]; W, H = (720, 1280) if VERT else (1280, 720); PIC = 'shot%d_9x16.png' if VERT else 'shot%d_16x9.png'
LINES = [l.strip() for l in open(os.path.join(D, 'lines.txt'), encoding='utf-8') if l.strip()]
N = len(LINES); tmp = os.path.join(D, '_tmp'); os.makedirs(tmp, exist_ok=True)
def run(a): subprocess.run(['ffmpeg', '-v', 'error', '-y'] + a, check=True)
def dur(p): return float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', p], capture_output=True, text=True).stdout.strip() or 0)
def speech_end(p):   # time the last word ends (start of the trailing silence), else the file length
    err = subprocess.run(['ffmpeg', '-i', p, '-af', 'silencedetect=n=-40dB:d=0.15', '-f', 'null', '-'], capture_output=True, text=True).stderr
    st = [float(x) for x in re.findall(r'silence_start: ([0-9.]+)', err)]; ln = dur(p)
    return st[-1] if st and st[-1] > ln - 1.5 else ln
# --clip-audio (owner 2026-11-30 "ใช้เสียง Flow"): keep each Flow clip's own sound (Pug-Bo speaks the Thai line himself, lips in
# sync) instead of the narration files; a shot is cut 0.45 s after the clip's speech ends (or runs the whole clip).
CLIPAUDIO = '--clip-audio' in sys.argv[2:]
voice, shots = [], []
for i in range(1, N + 1):
    v, c = os.path.join(D, 'voice', 'line%d.mp3' % i), os.path.join(D, 'clip%d.mp4' % i)
    if CLIPAUDIO and os.path.exists(c):
        shots.append(min(dur(c), max(3.0, speech_end(c) + TAIL))); voice.append(None); continue
    talk = speech_end(v) if os.path.exists(v) else 4.0
    shots.append(min(MAXSHOT, max(3.0, LEAD + talk + TAIL))); voice.append((v, talk) if os.path.exists(v) else None)
starts = [sum(shots[:k]) for k in range(N)]; TOTAL = sum(shots)
parts, stills = [], []
for i in range(1, N + 1):
    clip, pic, out, S = os.path.join(D, 'clip%d.mp4' % i), os.path.join(D, PIC % i), os.path.join(tmp, 'p%d.mp4' % i), shots[i - 1]
    if os.path.exists(clip):
        aud = ['-af', 'aresample=44100,apad', '-c:a', 'aac', '-ac', '2', '-b:a', '192k'] if CLIPAUDIO else ['-an']
        run(['-i', clip, '-t', str(S), '-vf', 'scale=%d:%d:force_original_aspect_ratio=increase,crop=%d:%d,fps=%d,tpad=stop_mode=clone:stop_duration=%g' % (W, H, W, H, FPS, S), '-t', str(S)] + aud + ['-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '18', out])
        print('shot', i, 'video clip %.2f s' % S)
    else:   # still picture, slow push-in so it is not frozen
        frames = int(S * FPS); stills.append(i)
        sil = ['-f', 'lavfi', '-t', str(S), '-i', 'anullsrc=r=44100:cl=stereo'] if CLIPAUDIO else []
        aud = ['-map', '0:v', '-map', '1:a', '-c:a', 'aac', '-b:a', '192k', '-shortest'] if CLIPAUDIO else ['-an']
        run(['-loop', '1', '-i', pic] + sil + ['-vf', "scale=%d:%d,zoompan=z='1+0.08*on/%d':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=%d:s=%dx%d:fps=%d" % (W * 2, H * 2, frames, frames, W, H, FPS), '-frames:v', str(frames)] + aud + ['-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '18', out])
        print('shot', i, 'STILL picture (no clip yet) %.2f s' % S)
    parts.append(out)
lst = os.path.join(tmp, 'list.txt'); open(lst, 'w').write(''.join("file '%s'\n" % os.path.abspath(p).replace('\\', '/') for p in parts))
video = os.path.join(tmp, 'video.mp4'); run(['-f', 'concat', '-safe', '0', '-i', lst, '-c', 'copy', video])
# subtitles (libass, Thai font from Windows): each line for its whole shot
def ts(s): h = int(s // 3600); m = int(s % 3600 // 60); return '%d:%02d:%05.2f' % (h, m, s % 60)
ass = ['[Script Info]', 'ScriptType: v4.00+', 'PlayResX: %d' % W, 'PlayResY: %d' % H, '', '[V4+ Styles]',
       'Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding',
       ('Style: Sub,Leelawadee UI,46,&H00FFFFFF,&H00FFFFFF,&H00301A08,&H64000000,-1,0,0,0,100,100,0,0,1,5,2,2,50,50,330,222' if VERT else
        'Style: Sub,Leelawadee UI,40,&H00FFFFFF,&H00FFFFFF,&H00301A08,&H64000000,-1,0,0,0,100,100,0,0,1,4,2,2,60,60,34,222'),
       '', '[Events]', 'Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text']
for i, line in enumerate(LINES):
    ass.append('Dialogue: 0,%s,%s,Sub,,0,0,0,,%s' % (ts(starts[i] + 0.05), ts(starts[i] + shots[i] - 0.05), line))
open(os.path.join(tmp, 'subs.ass'), 'w', encoding='utf-8').write('\n'.join(ass) + '\n')
# sound: narration lines at their shot starts + the tune under them
ins, flt, k = [], [], 0
if CLIPAUDIO: flt.append('[0:a]aresample=44100,volume=1.0[v0]'); k = 1   # the clips' own voices, already in place
for i, vt in enumerate(voice):
    if not vt: continue
    s0 = int((starts[i] + LEAD) * 1000); ins += ['-i', vt[0]]; flt.append('[%d:a]aresample=44100,adelay=%d|%d,volume=1.6[v%d]' % (k + 1, s0, s0, k)); k += 1
music = os.path.join(D, 'voice', 'music.wav'); mi = len(ins) // 2 + 1; hasm = os.path.exists(music)
if hasm: ins += ['-i', music]; flt.append('[%d:a]aresample=44100,volume=0.16,afade=t=out:st=%g:d=1[m]' % (mi, max(0, TOTAL - 1)))
names = ''.join('[v%d]' % j for j in range(k)) + ('[m]' if hasm else '')
flt.append('%samix=inputs=%d:normalize=0:duration=longest,atrim=0:%g[a]' % (names, k + (1 if hasm else 0), TOTAL))
subs = os.path.abspath(os.path.join(tmp, 'subs.ass')).replace('\\', '/').replace(':', '\\:')
out = os.path.join(D, 'film.mp4')
run(['-i', video] + ins + ['-filter_complex', ';'.join(flt), '-vf', "subtitles='%s'" % subs, '-map', '0:v', '-map', '[a]', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '19', '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', out])
print('film ->', out, '%.1f s' % dur(out))
if stills: print('WARNING: shots %s are still pictures, make their Flow clips before showing the film' % stills)
