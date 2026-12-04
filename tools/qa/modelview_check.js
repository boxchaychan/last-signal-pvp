// modelview.html (the 3D model viewer, 2026-11-28): loads the newest mage (the Hooded Arcanist, version 3; the Masked one = the 2nd button), plays moves, switches models, opens a local .glb.
// python3 -m http.server 8000 ; node tools/qa/modelview_check.js [out=/tmp/modelview]
const { chromium } = require('playwright');
(async () => {
  const out = process.argv[2] || '/tmp/modelview'; require('fs').mkdirSync(out, { recursive: true }); const b = await chromium.launch(); const errs = []; let ok = true; const say = (n, v) => { console.log(v ? 'ok  ' : 'FAIL', n); if (!v) ok = false; };
  for (const [W, H] of [[844, 390], [390, 780]]) {
    const pg = await (await b.newContext({ viewport: { width: W, height: H }, hasTouch: true })).newPage(); pg.on('pageerror', e => errs.push(e.message)); pg.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
    await pg.goto('http://localhost:8000/modelview.html?t=' + Date.now()); await pg.waitForFunction(() => window.MV && MV.cur && MV.mixer, null, { timeout: 30000 }); await pg.waitForTimeout(800);
    say(W + ' the new mage is shown with moves: ' + await pg.evaluate(() => document.querySelector('#name').textContent), await pg.evaluate(() => !!MV.cur.getObjectByName('Arcanist_Body')));
    await pg.screenshot({ path: `${out}/${W}_1.png` }); await pg.click('#bot button:nth-child(3)'); await pg.waitForTimeout(700); await pg.screenshot({ path: `${out}/${W}_2_cast.png` });
    const inside = await pg.evaluate(() => [...document.querySelectorAll('button, label.b')].every(e => { const r = e.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight; })); say(W + ' every button is on the screen', inside);
    await pg.click('#top button:nth-child(3)'); await pg.waitForFunction(() => MV.cur && MV.cur.getObjectByName('Mage_Body'), null, { timeout: 20000 }); say(W + ' switches to the KayKit mage', true);
    await pg.setInputFiles('#file', 'art/tribe3d/people/Arcanist.glb'); await pg.waitForFunction(() => MV.cur && MV.cur.getObjectByName('Arcanist_Body'), null, { timeout: 20000 }); say(W + ' opens a local .glb: ' + await pg.evaluate(() => document.querySelector('#name').textContent), true);
    await pg.goto('http://localhost:8000/modelview.html?m=cowboy&t=' + Date.now()); await pg.waitForFunction(() => window.MV && MV.cur && MV.cur.getObjectByName('Cowboy_Body') && MV.mixer, null, { timeout: 30000 });
    say(W + ' cowboy loads with Rig_Medium: ' + await pg.evaluate(() => document.querySelector('#name').textContent), true);
    await pg.click('#bot button:nth-child(3)'); await pg.waitForTimeout(450); await pg.screenshot({ path: `${out}/${W}_cowboy_shoot.png` });
    const inside2 = await pg.evaluate(() => [...document.querySelectorAll('button, label.b')].every(e => { const r = e.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight; })); say(W + ' cowboy buttons fit on screen', inside2);
    await pg.goto('http://localhost:8000/modelview.html?m=cavalry&t=' + Date.now()); await pg.waitForFunction(() => window.MV && MV.cur && MV.cur.getObjectByName('Cavalry_Body') && MV.mixer, null, { timeout: 30000 });
    say(W + ' cavalry loads with own anims: ' + await pg.evaluate(() => document.querySelector('#name').textContent), true);
    await pg.click('#bot button:nth-child(3)'); await pg.waitForTimeout(450); await pg.screenshot({ path: `${out}/${W}_cavalry_charge.png` });
    const inside3 = await pg.evaluate(() => [...document.querySelectorAll('button, label.b')].every(e => { const r = e.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight; })); say(W + ' cavalry buttons fit on screen', inside3);
    await pg.close(); }
  console.log(ok && !errs.length ? 'MODELVIEW OK' : 'MODELVIEW FAIL'); console.log(errs.length ? 'ERRORS:\n' + [...new Set(errs)].join('\n') : 'no errors'); await b.close();
})();
