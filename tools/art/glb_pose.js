// The pose of a KayKit / Quaternius move on a character .glb, as JSON for tools/blender/beauty.py (world-space skinning matrix per bone).
// python3 -m http.server 8000 ; node tools/art/glb_pose.js <file.glb> <clip name> <time share 0-1> <out.json>
const { chromium } = require('playwright'), fs = require('fs');
(async () => {
  const [file, clip, t, out] = process.argv.slice(2); const b = await chromium.launch(), pg = await b.newPage();
  await pg.goto('http://localhost:8000/tools/art/glb_look.html?t=' + Date.now()); await pg.waitForFunction(() => typeof window.pose === 'function');
  const r = await pg.evaluate(([f, c, t]) => window.pose('../../' + f, c, +t), [file, clip, t]); if (r.error) { console.log(r.error, r.clips.join(' ')); process.exit(1); }
  fs.writeFileSync(out, JSON.stringify(r)); console.log(out, Object.keys(r).length, 'bones'); await b.close();
})();
