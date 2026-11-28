// Contact sheet of a character .glb on the KayKit skeleton (turnaround + KayKit move poses): python3 -m http.server 8000 ;
// node tools/art/glb_look.js <file.glb> <out.png> [cell px 320] [hide=MeshA,MeshB] [tex=path.png] [views='[["Idle",0,0.5,"full"]]'] [bg=#5a5f6e]
const { chromium } = require('playwright'), fs = require('fs');
(async () => {
  const [file, out] = process.argv.slice(2), rest = process.argv.slice(4), px = +(rest.find(a => /^\d+$/.test(a)) || 320);
  const hide = (rest.find(a => a.startsWith('hide=')) || 'hide=').slice(5).split(',').filter(Boolean), tex = (rest.find(a => a.startsWith('tex=')) || '').slice(4) || null;
  const b = await chromium.launch(), pg = await b.newPage(), errs = []; pg.on('pageerror', e => errs.push(e.message)); pg.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await pg.goto('http://localhost:8000/tools/art/glb_look.html?t=' + Date.now()); await pg.waitForFunction(() => typeof window.look === 'function');
  const views = (rest.find(a => a.startsWith('views=')) || '').slice(6) || null, bg = (rest.find(a => a.startsWith('bg=')) || '').slice(3) || undefined;   /* views='[["Idle",0,0.5,"full"],...]' (clip, time share, turn, full | face | top) */
  const r = await pg.evaluate(([f, px, hide, tex, views, bg]) => window.look('../../' + f, px, hide, tex ? '../../' + tex : null, views ? JSON.parse(views) : null, bg), [file, px, hide, tex, views, bg]);
  fs.writeFileSync(out, Buffer.from(r.png.split(',')[1], 'base64')); console.log(out, '| meshes:', r.names.join(', ')); console.log(errs.length ? 'ERRORS ' + errs.join(' | ') : 'no errors'); await b.close();
})();
