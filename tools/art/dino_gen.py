# Batch PixelLab runner for the dino tribe game (owner 2026-12-02 "ใช้เครดิตให้หมดไปเลย ... เจนมาให้หมด").
# Reads art/incoming/dino/jobs.json (a list of assets), keeps every id in art/incoming/dino/state.json so a rerun resumes,
# respects the account's 8 job slots (a refused submit just waits), downloads everything into art/incoming/dino/raw/.
#   PL_KEY=proxy-injected python3 tools/art/dino_gen.py [only-these-keys ...]
# Asset types:
#   char: create_character (args) -> animate_character per anim (template or v3) on `dirs` -> mirror SE/E/NE -> ZIP
#   img : create_image_pixen (args) -> animate_image_pixminimax per anim (first frame = the picture) -> frames
#   obj : create_map_object (args) -> optional animate_object v3 -> ZIP
#   tile: create_topdown_tileset (args) -> sheet + metadata
import json, os, re, sys, time, urllib.request, zipfile, io, traceback
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from pl_rpc import call, upload, KEY

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'art', 'incoming', 'dino')
SPEC, STATE, RAW = os.path.join(ROOT, 'jobs.json'), os.path.join(ROOT, 'state.json'), os.path.join(ROOT, 'raw')
os.makedirs(RAW, exist_ok=True)
spec = json.load(open(SPEC, encoding='utf-8'))
only = set(sys.argv[1:])
state = json.load(open(STATE, encoding='utf-8')) if os.path.exists(STATE) else {}
DEF_DIRS = ['south', 'south-east', 'east', 'north-east', 'north']
MIRROR = {'south-east': 'south-west', 'east': 'west', 'north-east': 'north-west'}
blocked_until = 0
LOG = open(os.path.join(ROOT, 'gen_log.txt'), 'a', encoding='utf-8')

def log(*a):
    s = time.strftime('%H:%M:%S ') + ' '.join(str(x) for x in a); print(s, flush=True); LOG.write(s + '\n'); LOG.flush()

def save(): json.dump(state, open(STATE + '.tmp', 'w', encoding='utf-8'), indent=1); os.replace(STATE + '.tmp', STATE)

def get(url, auth=True):
    h = {'Authorization': 'Bearer ' + KEY} if auth else {}
    return urllib.request.urlopen(urllib.request.Request(url, headers=h), timeout=180).read()

def field(txt, name):
    m = re.search(r'^' + name + r':\s*(\S+)', txt, re.M); return m.group(1) if m else None

def submit(tool, args):
    """None = no free slot (try later); raises on a real error."""
    global blocked_until
    if time.time() < blocked_until: return None
    r = call(tool, args)
    if re.search(r'job slots|rate limit|concurren', r, re.I):
        blocked_until = time.time() + 8; return None
    if r.startswith('error') or r.startswith('ERROR') or 'validation error' in r:
        raise RuntimeError(r[:400])
    return r

def advance(a, st):
    k, t = a['key'], a['type']
    if st.get('status') in ('done', 'failed'): return
    try:
        if t == 'char': return adv_char(a, st)
        if t == 'img': return adv_img(a, st)
        if t == 'obj': return adv_obj(a, st)
        if t == 'tile': return adv_tile(a, st)
    except Exception as e:
        st['errors'] = st.get('errors', 0) + 1; log('!!', k, str(e)[:300])
        if st['errors'] > 6: st['status'] = 'failed'; st['why'] = str(e)[:300]

# ---------- characters
def adv_char(a, st):
    k = a['key']
    if not st.get('id'):
        r = submit('create_character', a['args'])
        if r: st['id'] = field(r, 'id'); st['status'] = 'making'; log('char', k, st['id'])
        return
    if st['status'] == 'making':
        r = call('get_character', {'character_id': st['id'], 'include_preview': False})
        if re.search(r'^status: completed', r, re.M): st['status'] = 'anim'; log('char made', k)
        elif re.search(r'^status: failed', r, re.M): st['status'] = 'failed'; st['why'] = r[:300]; log('char FAILED', k)
        return
    if st['status'] == 'anim':
        an = st.setdefault('anims', {}); waiting = False
        for sp in a.get('anims', []):
            dirs = sp.get('dirs', a.get('dirs', DEF_DIRS)); info = an.get(sp['name'])
            if info and 'sent' not in info: info['sent'] = list(info['dirs'])   # made by the older all-at-once version
            if info and len(info['sent']) == len(dirs): continue
            for d in dirs:
                if info and d in info['sent']: continue
                args = {'character_id': st['id'], 'directions': [d], 'animation_name': sp['name']}
                if sp.get('template'): args['template_animation_id'] = sp['template']
                else: args.update({'mode': 'v3', 'action_description': sp['v3'], 'frame_count': sp.get('frames', 8)})
                if info: args['animation_group_id'] = info['group']
                r = submit('animate_character', args)
                if not r: waiting = True; break
                if not info: info = an[sp['name']] = {'group': field(r, 'group'), 'dirs': dirs, 'sent': []}
                info['sent'].append(d); log('anim', k, sp['name'], d); save()
            if waiting: return
        r = call('get_character', {'character_id': st['id'], 'include_preview': False})
        if 'pending jobs' in r: return
        # all finished: mirror the right-hand directions to the left
        for name, info in an.items():
            if info.get('mirrored'): continue
            for src in info['dirs']:
                if src in MIRROR and MIRROR[src] not in info['dirs']:
                    try: call('mirror_animation', {'asset_id': st['id'], 'animation_group_id': info['group'], 'source_direction': src})
                    except Exception as e: log('mirror fail', k, name, src, e)
            info['mirrored'] = True
        st['status'] = 'download'
    if st['status'] == 'download':
        z = get(f"https://api.pixellab.ai/mcp/characters/{st['id']}/download")
        d = os.path.join(RAW, k); os.makedirs(d, exist_ok=True); zipfile.ZipFile(io.BytesIO(z)).extractall(d)
        st['status'] = 'done'; log('DONE char', k)

# ---------- pixen pictures + pixminimax clips
def adv_img(a, st):
    k = a['key']
    if not st.get('id'):
        r = submit('create_image_pixen', a['args'])
        if r: st['id'] = field(r, 'job_id'); st['status'] = 'making'; log('img', k, st['id'])
        return
    if st['status'] == 'making':
        r = call('get_image', {'job_id': st['id']})
        if re.search(r'^status: completed', r, re.M):
            open(os.path.join(RAW, k + '.png'), 'wb').write(get(f"https://api.pixellab.ai/mcp/images/{st['id']}/download"))
            st['status'] = 'anim' if a.get('anims') else 'done'; log('img made', k)
        elif re.search(r'^status: failed', r, re.M): st['status'] = 'failed'; st['why'] = r[:300]; log('img FAILED', k)
        return
    if st['status'] == 'anim':
        if not st.get('up'): st['up'] = upload(os.path.join(RAW, k + '.png'))
        an = st.setdefault('anims', {})
        for sp in a['anims']:
            if sp['name'] in an: continue
            args = {'first_frame_url': st['up'], 'description': sp['desc'], 'frame_count': sp.get('frames', 8),
                    'direction': a.get('dir', 'south-east'), 'view': a.get('view', 'high top-down'), 'subject_description': a['subject']}
            r = submit('animate_image_pixminimax', args)
            if not r: return
            an[sp['name']] = {'id': field(r, 'job_id') or field(r, 'id')}; log('clip', k, sp['name'], an[sp['name']]['id']); save()
        alldone = True
        for name, info in an.items():
            if info.get('done'): continue
            r = call('get_image', {'job_id': info['id']})
            if re.search(r'^status: completed', r, re.M):
                n = int(field(r, 'frames') or 1); d = os.path.join(RAW, k); os.makedirs(d, exist_ok=True)
                for i in range(n): open(os.path.join(d, f'{name}_{i:02d}.png'), 'wb').write(get(f"https://api.pixellab.ai/mcp/images/{info['id']}/download?index={i}"))
                info['done'] = n; log('clip done', k, name, n)
            elif re.search(r'^status: failed', r, re.M): info['done'] = -1; log('clip FAILED', k, name, r[:200])
            else: alldone = False
        if alldone and len(an) == len(a['anims']): st['status'] = 'done'; log('DONE img', k)

# ---------- map objects
def adv_obj(a, st):
    k = a['key']
    if not st.get('id'):
        r = submit('create_map_object', a['args'])
        if r: st['id'] = field(r, 'id'); st['status'] = 'making'; log('obj', k, st['id'])
        return
    if st['status'] == 'making':
        r = call('get_map_object', {'object_id': st['id']})
        if re.search(r'^status: completed', r, re.M):
            open(os.path.join(RAW, k + '.png'), 'wb').write(get(f"https://api.pixellab.ai/mcp/map-objects/{st['id']}/download"))
            st['status'] = 'anim' if a.get('anims') else 'done'; log('obj made', k)
        elif re.search(r'^status: failed', r, re.M): st['status'] = 'failed'; st['why'] = r[:300]; log('obj FAILED', k)
        return
    if st['status'] == 'anim':
        an = st.setdefault('anims', {})
        for sp in a['anims']:
            if sp['name'] in an: continue
            r = submit('animate_object', {'object_id': st['id'], 'mode': 'v3', 'animation_description': sp['desc'], 'frame_count': sp.get('frames', 8), 'display_name': sp['name']})
            if not r: return
            an[sp['name']] = {'r': r[:200]}; log('obj anim', k, sp['name']); save()
        r = call('get_object', {'object_id': st['id']})
        if re.search(r'processing|pending', r, re.I) and not re.search(r'^status: completed', r, re.M): return
        if re.search(r'pending|processing', r.split('animations')[-1] if 'animations' in r else '', re.I): return
        e = call('export_asset', {'asset_id': st['id'], 'format': 'zip'})
        url = re.search(r'https://\S+', e)
        if not url: raise RuntimeError('no export url ' + e[:200])
        d = os.path.join(RAW, k); os.makedirs(d, exist_ok=True)
        try: zipfile.ZipFile(io.BytesIO(get(url.group(0), auth=False))).extractall(d)
        except urllib.error.HTTPError as he:
            if he.code == 423: return
            raise
        st['status'] = 'done'; log('DONE obj', k)

# ---------- tilesets
def adv_tile(a, st):
    k = a['key']
    if not st.get('id'):
        r = submit('create_topdown_tileset', a['args'])
        if r: st['id'] = field(r, 'id'); st['status'] = 'making'; log('tile', k, st['id'])
        return
    r = call('get_topdown_tileset', {'tileset_id': st['id']})
    if re.search(r'^status: completed', r, re.M):
        b = f"https://api.pixellab.ai/mcp/tilesets/{st['id']}"
        open(os.path.join(RAW, k + '.png'), 'wb').write(get(b + '/image?inline=true'))
        open(os.path.join(RAW, k + '.json'), 'wb').write(get(b + '/metadata'))
        st['status'] = 'done'; log('DONE tile', k)
    elif re.search(r'^status: failed', r, re.M): st['status'] = 'failed'; st['why'] = r[:300]; log('tile FAILED', k)

if __name__ == '__main__':
    todo = [a for a in spec if not only or a['key'] in only]
    log('start', len(todo), 'assets')
    while True:
        for a in todo:
            advance(a, state.setdefault(a['key'], {})); save()
        left = [a['key'] for a in todo if state[a['key']].get('status') not in ('done', 'failed')]
        if not left: break
        log('left', len(left), ' '.join(left[:12]))
        time.sleep(12)
    fails = [a['key'] for a in todo if state[a['key']].get('status') == 'failed']
    log('ALL FINISHED', 'failed:', fails)
