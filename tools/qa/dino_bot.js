// dino.html balance bot: plays our tribe by simple rules (build, train, upgrade, research, attack the rivals in order) for N game minutes
// and prints the state every 2 minutes + page errors. Files served from the repo by Playwright (no web server).
//   node tools/qa/dino_bot.js [minutes=24] [out dir for shots, optional] [attack at soldiers=14]
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..', '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.woff2': 'font/woff2' };
(async () => {
  const mins = +(process.argv[2] || 24), out = process.argv[3] || '', atk = +(process.argv[4] || 14); if (out) fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
  const ctx = await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 });
  await ctx.route('http://dino.local/**', r => { const f = path.join(ROOT, decodeURIComponent(new URL(r.request().url()).pathname));
    if (!f.startsWith(ROOT) || !fs.existsSync(f)) return r.fulfill({ status: 404, body: 'no' }); r.fulfill({ status: 200, body: fs.readFileSync(f), contentType: TYPES[path.extname(f)] || 'application/octet-stream' }); });
  const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', e => errs.push(e.message + '\n' + (e.stack || '').split('\n').slice(1, 3).join('\n')));
  await pg.goto('http://dino.local/dino.html', { waitUntil: 'load' }); await pg.waitForFunction(() => window.DINO && DINO.ready && DINO.frames > 2, null, { timeout: 180000 });
  await pg.evaluate(() => localStorage.clear()); await pg.keyboard.press('Enter');
  await pg.evaluate(atk => {
    const G = DINO.G, S = G.S, D = DATA; let target = 1;
    window.BOT = () => {
      const h = S.tribes[0].hall; if (!h || h.dead) return; const has = k => G.BLDS.filter(b => b.tribe === 0 && !b.dead && b.k === k).length;
      const tryP = (k, dx, dz) => { if (!G.afford(D.BLD[k].cost) || (D.BLD[k].hall || 1) > G.hallLvl()) return false; for (let r = 0; r < 40; r++) { const a = r * 2.4 + Math.random(), d = r * .9; const c = G.CMD.canPlace(k, h.x + dx + Math.cos(a) * d, h.z + dz + Math.sin(a) * d); if (c.ok) return !!G.CMD.place(k, c.A.x, c.A.z); } return false; };
      if (G.popUsed() >= G.popCap() - 1) tryP('hut', -16 + Math.random() * 32, -14 + Math.random() * 28);
      if (!has('woodcamp')) tryP('woodcamp', 26, -6); if (!has('quarry')) tryP('quarry', -26, -6); if (!has('farm')) tryP('farm', -12, 16);
      if (!has('barracks')) tryP('barracks', 4, 20); else if (has('tower') < 4) tryP('tower', [-20, 20, -20, 20][has('tower')], [-14, -14, 14, 14][has('tower')]);
      if (has('barracks') && !has('storage')) tryP('storage', 18, 10); if (G.hallLvl() >= 2 && !has('workshop')) tryP('workshop', -20, 10); if (G.hallLvl() >= 2 && !has('pen')) tryP('pen', 22, 22);
      if (!has('totem') && has('barracks')) tryP('totem', 0, 26); if (!has('bonfire') < 1) { }
      const w = G.UNITS.filter(u => u.tribe === 0 && !u.dead && u.st.worker).length; if (w < 16 && h.queue.length < 2) G.CMD.train(h, w % 2 ? 'worker_f' : 'worker_m');
      S.jobs = { food: Math.ceil(w * .3), wood: Math.ceil(w * .3), stone: Math.ceil(w * .3), bone: Math.floor(w * .1) };
      if (h.lvl === 1 && G.afford(D.BLD.hall.up[1]) && has('barracks')) G.CMD.upgrade(h); else if (h.lvl === 2 && G.afford(D.BLD.hall.up[2])) G.CMD.upgrade(h);
      for (const b of G.BLDS) if (b.tribe === 0 && b.build >= 1 && b.queue.length < 2) { if (b.k === 'barracks') G.CMD.train(b, ['spear', 'spear', 'slinger', G.hallLvl() >= 2 ? 'guard' : 'spear'][Math.floor(Math.random() * 4)]); if (b.k === 'pen') G.CMD.train(b, 'rider_raptor'); }
      const ws = G.BLDS.find(b => b.tribe === 0 && b.k === 'workshop' && b.build >= 1); if (ws && !ws.rq) for (const R of D.RESEARCH) if (!S.research[R.k] && G.CMD.research(ws, R.k)) break;
      const sol = G.soldiers(); while (target <= 3 && !S.tribes[target].alive) target++;
      if (target <= 3 && sol.length >= atk && (!S.raids.length || sol.length >= atk * 1.6)) { const T = WORLD.TRIBES[target]; if (!window.BOTGO || S.t - window.BOTGO > 40) { G.CMD.army(T.x, T.z + 10); window.BOTGO = S.t; } }
      else if (S.raids.length && S.t - (window.BOTDEF || 0) > 20) { G.CMD.recall(); window.BOTDEF = S.t; }
    };
  }, atk);
  const t0 = Date.now();
  for (let m = 0; m < mins; m++) {
    await pg.evaluate(() => { UI.paused = true; for (let k = 0; k < 12; k++) { window.BOT(); for (let i = 0; i < 150; i++) DINO.G.step(1 / 30); } });   /* rules only: drawing in the software GPU is slow */
    if (m % 2 === 1 || m === mins - 1) { const s = await pg.evaluate(() => { const G = DINO.G, S = G.S; return { min: Math.round(S.t / 60), res: Object.fromEntries(Object.entries(S.res).map(([k, v]) => [k, Math.round(v)])),
        pop: G.popUsed() + '/' + G.popCap(), soldiers: G.soldiers().length, workers: G.UNITS.filter(u => u.tribe === 0 && !u.dead && u.st.worker).length, hall: [G.hallLvl(), Math.round(S.tribes[0].hall.hp)],
        tribes: [1, 2, 3].map(i => S.tribes[i].alive ? 'w' + S.tribes[i].wave + ':' + Math.round(S.tribes[i].hall.hp) : 'DOWN'), raids: S.raids.map(g => g.units.length), kills: S.kills, chief: S.chief ? S.chief.lvl : 0, over: S.over, units: G.UNITS.length, quest: S.quest }; });
      console.log(JSON.stringify(s)); if (out) { await pg.evaluate(() => { const h = DINO.G.S.tribes[0].hall; DINO.CAM.tx = DINO.CAM.x = h.x; DINO.CAM.tz = DINO.CAM.z = h.z + 4; }); await pg.waitForTimeout(2500); await pg.screenshot({ path: `${out}/bot_${m + 1}.png` }); } if (s.over === 'lose' || s.over === 'win') break; }
  }
  console.log('real ms', Date.now() - t0);
  if (errs.length) console.log('ERRORS:\n' + [...new Set(errs)].slice(0, 10).join('\n')); else console.log('no errors'); await b.close();
})();
