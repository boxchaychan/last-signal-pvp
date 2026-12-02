// dino.html (ศึกเผ่าไดโน): loads the page (files served straight from the repo by Playwright, no web server needed),
// title shot, starts a new game, runs the simulation and takes shots of the village / a forest / a rival village / chief mode.
//   node tools/qa/dino_check.js [out=/tmp/dino] [width=844] [height=390] [device scale 2] [sim seconds=240]
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..', '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.woff2': 'font/woff2', '.jpg': 'image/jpeg' };
(async () => {
  const out = process.argv[2] || '/tmp/dino', W = +(process.argv[3] || 844), H = +(process.argv[4] || 390), dsf = +(process.argv[5] || 2), simS = +(process.argv[6] || 240);
  fs.mkdirSync(out, { recursive: true }); const errs = [];
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
  const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: dsf });
  await ctx.route('http://dino.local/**', r => { const u = new URL(r.request().url()), f = path.join(ROOT, decodeURIComponent(u.pathname));
    if (!f.startsWith(ROOT) || !fs.existsSync(f)) return r.fulfill({ status: 404, body: 'no' }); r.fulfill({ status: 200, body: fs.readFileSync(f), contentType: TYPES[path.extname(f)] || 'application/octet-stream' }); });
  const pg = await ctx.newPage();
  pg.on('pageerror', e => errs.push(e.message)); pg.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  const t0 = Date.now(); await pg.goto('http://dino.local/dino.html', { waitUntil: 'load', timeout: 180000 });
  await pg.waitForFunction(() => window.DINO && DINO.ready && DINO.frames > 3, null, { timeout: 180000 }); console.log('ready ms', Date.now() - t0);
  await pg.evaluate(() => localStorage.clear());
  await pg.waitForTimeout(600); await pg.screenshot({ path: `${out}/0_title.png` });
  await pg.keyboard.press('Enter'); await pg.waitForTimeout(500);
  const info = () => pg.evaluate(() => { const G = DINO.G, S = G.S; return { t: Math.round(S.t), res: Object.fromEntries(Object.entries(S.res).map(([k, v]) => [k, Math.round(v)])), units: G.UNITS.length,
    ours: G.UNITS.filter(u => u.tribe === 0 && !u.dead).length, blds: G.BLDS.filter(b => b.tribe === 0).length, res_nodes: G.RESN.length, deco: G.DECO.length, raids: S.raids.length, over: S.over,
    tris: DINO.renderer.info.render.triangles, calls: DINO.renderer.info.render.calls, px: [DINO.PX.bw, DINO.PX.bh, DINO.PX.k] }; });
  console.log(JSON.stringify(await info()));
  await pg.screenshot({ path: `${out}/1_start.png` });
  /* a small scripted opening: a hut, a wood camp, a barracks, a few workers */
  await pg.evaluate(() => { const G = DINO.G, S = G.S, h = S.tribes[0].hall; S.res.wood += 600; S.res.stone += 300; S.res.food += 400;
    const tryP = (k, dx, dz) => { for (let r = 0; r < 30; r++) { const a = r * 2.4, d = r * .8; if (G.CMD.place(k, h.x + dx + Math.cos(a) * d, h.z + dz + Math.sin(a) * d)) return true; } return false; };
    tryP('hut', -14, 10); tryP('woodcamp', 20, -4); tryP('barracks', 0, 18); tryP('tower', -18, -8); tryP('storage', 16, 12);
    for (let i = 0; i < 3; i++) G.CMD.train(h, i % 2 ? 'worker_f' : 'worker_m'); });
  const t1 = Date.now(); await pg.evaluate(s => DINO.sim(s), simS / 4); console.log('sim', simS / 4, 's in', Date.now() - t1, 'ms');
  await pg.waitForTimeout(300); await pg.screenshot({ path: `${out}/2_village.png` }); console.log(JSON.stringify(await info()));
  const t2 = Date.now(); await pg.evaluate(s => DINO.sim(s), simS * .75); console.log('sim', simS * .75, 's in', Date.now() - t2, 'ms'); console.log(JSON.stringify(await info()));
  await pg.screenshot({ path: `${out}/3_later.png` });
  for (const [name, x, z] of [['4_jungle', 160, 330], ['5_feather', 86, 262], ['6_volcano', 300, 110], ['7_frost', 430, 200], ['8_skull', 214, 138], ['9_savanna', 420, 420]]) {
    await pg.evaluate(([x, z]) => { DINO.CAM.tx = DINO.CAM.x = x; DINO.CAM.tz = DINO.CAM.z = z; DINO.CAM.follow = null; }, [x, z]); await pg.waitForTimeout(350); await pg.screenshot({ path: `${out}/${name}.png` }); }
  await pg.evaluate(() => { const h = DINO.G.S.tribes[0].hall; DINO.CAM.tx = DINO.CAM.x = h.x; DINO.CAM.tz = DINO.CAM.z = h.z; }); await pg.keyboard.press('KeyH'); await pg.waitForTimeout(300);
  await pg.keyboard.down('KeyD'); await pg.waitForTimeout(900); await pg.keyboard.up('KeyD'); await pg.keyboard.press('Digit1'); await pg.waitForTimeout(400); await pg.screenshot({ path: `${out}/10_chief.png` });
  await pg.keyboard.press('Escape'); await pg.keyboard.press('KeyB'); await pg.waitForTimeout(300); await pg.screenshot({ path: `${out}/11_build.png` });
  await pg.keyboard.press('Escape'); await pg.evaluate(() => { const S = DINO.G.S; S.t = 360 * 1 + 360 * .8; }); await pg.evaluate(() => DINO.G.step(1 / 30)); await pg.waitForTimeout(400); await pg.screenshot({ path: `${out}/12_night.png` });
  await pg.evaluate(() => { const S = DINO.G.S; S.t = 360 * 2 + 60; DINO.zoom(-1); }); await pg.evaluate(() => DINO.G.step(1 / 30)); await pg.waitForTimeout(500); await pg.screenshot({ path: `${out}/13_zoomout.png` });
  await pg.evaluate(() => { DINO.CAM.tx = DINO.CAM.x = 300; DINO.CAM.tz = DINO.CAM.z = 70; }); await pg.waitForTimeout(400); await pg.screenshot({ path: `${out}/14_volcano_far.png` });
  if (errs.length) console.log('ERRORS:\n' + [...new Set(errs)].slice(0, 20).join('\n')); else console.log('no errors'); await b.close();
})();
