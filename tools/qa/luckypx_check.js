// Plays luckypx.html (ศึกสัตว์นำโชค) on a 390 x 844 phone view: real taps / drags on the canvas for the controls, then the
// bot plays our board to the end of a whole run (fast-forwarded). The page lists its buttons in LPX.ui() (art pixels).
//   python -m http.server 8000         (repo root, in another shell; on the PC: preview config "game")
//   node tools/qa/luckypx_check.js [folder for screenshots] [seed] [pixel]   (default = the 2D look; 'pixel' = ?look=pixel)
// Checks: no console / page errors, title -> game, summon by tap, unit card, merge 3 -> next tier by tap, drag swap, gamble,
// enhance, mythic recipe by tap, a mana skill and an ultimate fire, the wave-10 boss comes, the run ends (win or lose),
// the result screen, play again. Prints LUCKYPX OK or LUCKYPX FAIL with the reasons.
const { chromium } = require('playwright');
const out = process.argv[2] || '', seed = +(process.argv[3] || 7), look = process.argv[4] === 'pixel' ? '&look=pixel' : '';
(async () => {
  const b = await chromium.launch(); const errs = [], log = [], fails = [];
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: false }); const pg = await ctx.newPage();
  pg.on('pageerror', e => errs.push('PAGEERR ' + e.message + '\n' + (e.stack || '').split('\n').slice(0, 4).join('\n')));
  pg.on('console', m => { if (m.type() === 'error') errs.push('console ' + m.text()); });
  pg.on('requestfailed', r => errs.push('fail ' + r.url())); pg.on('response', r => { if (r.status() >= 400) errs.push(r.status() + ' ' + r.url()); });
  const shot = async n => { if (out) await pg.screenshot({ path: `${out}/${n}.png` }); };
  const ok = (c, s) => { log.push((c ? 'ok   ' : 'FAIL ') + s); if (!c) fails.push(s); };
  const S = () => pg.evaluate(() => LPX.summary());
  const btn = async id => { await pg.waitForFunction(i => LPX.ui().some(h => h.id === i), id, { timeout: 8000 }); return pg.evaluate(i => { const L = LPX.ui(); for (let k = L.length - 1; k >= 0; k--) if (L[k].id === i) { const h = L[k]; return LPX.toCss(h.x + h.w / 2, h.y + h.h / 2); } }, id); };
  const click = async (id, wait = 120) => { const [x, y] = await btn(id); await pg.mouse.click(x, y); await pg.waitForTimeout(wait); };
  const cellCss = (i, bi = 0) => pg.evaluate(([i, bi]) => { const [x, y] = LPX.cellXY(i, bi); return LPX.toCss(x, y); }, [i, bi]);
  try {
    await pg.goto(`http://localhost:8000/luckypx.html?mute=1&seed=${seed}${look}`);
    await pg.waitForFunction(() => window.LPX && LPX.UI.scr === 'title', null, { timeout: 20000 }); await pg.waitForTimeout(600);
    const dims = await pg.evaluate(() => ({ N: LPX.N, W: LPX.W, H: LPX.H, L: LPX.LY() }));
    log.push(`screen ${dims.W} x ${dims.H} art px, ${dims.N} device px each; cells ${dims.L.cw} x ${dims.L.ch}`);
    await shot('01_title');
    const tl = Date.now(); await pg.waitForFunction(() => LPX.late === 0, null, { timeout: 60000 }); log.push('background effect pictures all in ' + (Date.now() - tl) + ' ms after the title');
    await click('play', 400); let s = await S(); ok(s.scr === 'game' && s.mode === 'play', 'title -> game (' + s.scr + ')');
    for (let i = 0; i < 5; i++) await click('summon', 90);
    s = await S(); ok(s.pop === 5, 'five summon taps -> ' + s.pop + ' units, coins left ' + s.coins); await pg.waitForTimeout(500); await shot('02_summoned');
    // unit card
    let ci = s.cells.findIndex(c => c); let [cx, cy] = await cellCss(ci); await pg.mouse.click(cx, cy); await pg.waitForTimeout(250);
    ok(await pg.evaluate(() => LPX.UI.sel != null), 'tap a unit -> card opens'); await shot('03_card');
    await click('cclose'); ok(await pg.evaluate(() => LPX.UI.sel == null), 'card closes');
    // merge three of a kind by tapping
    const mc = await pg.evaluate(() => { const A = LPX.G.boards[0]; let ci = null; for (let i = 0; i < 4 && ci == null; i++) { ci = LPX.give('rabbit', 1); if (A.cells[ci].us.length < 3) ci = null; } return ci; });
    const before = await S(); [cx, cy] = await cellCss(mc); await pg.mouse.click(cx, cy); await pg.waitForTimeout(200); await shot('04_merge_ready');
    await click('merge', 300); s = await S();
    const mergedTo = await pg.evaluate(() => { const A = LPX.G.boards[0]; const c = A.cells[LPX.UI.sel]; return c && c.k ? c.k + ':' + c.us[0].tier : null; });
    ok(s.pop === before.pop - 2 && mergedTo && mergedTo.endsWith(':1'), 'merge 3 rabbits -> ' + mergedTo + ', units ' + before.pop + ' -> ' + s.pop);
    await shot('05_merged'); await click('cclose');
    // drag a unit onto an empty cell
    s = await S(); const from = s.cells.findIndex(c => c), to = s.cells.findIndex((c, i) => !c && i >= 12);
    const [fx, fy] = await cellCss(from), [tx, ty] = await cellCss(to);
    await pg.mouse.move(fx, fy); await pg.mouse.down(); await pg.mouse.move((fx + tx) / 2, (fy + ty) / 2, { steps: 4 }); await shot('06_drag'); await pg.mouse.move(tx, ty, { steps: 4 }); await pg.mouse.up(); await pg.waitForTimeout(200);
    const s2 = await S(); ok(s2.cells[to] === s.cells[from] && !s2.cells[from], 'drag cell ' + from + ' -> ' + to + ' (' + s.cells[from] + ')');
    // gamble + enhance with tapped panels
    await pg.evaluate(() => LPX.money(400, 6));
    await click('gamble', 200); await shot('07_gamble_panel'); const st0 = (await S()).stones; await click('g0', 300); await shot('08_gamble_roll');
    ok((await S()).stones === st0 - 1, 'gamble rare costs 1 stone'); await click('pclose');
    await click('enhance', 200); const c0 = (await S()).coins; await click('e0', 200); await shot('09_enhance');
    ok(await pg.evaluate(() => LPX.G.boards[0].enh[0]) === 1 && (await S()).coins < c0, 'enhance common + rare -> level 1'); await click('pclose');
    // mythic recipe by tapping
    await pg.evaluate(() => { LPX.give('whitetiger'); LPX.give('crab'); LPX.give('gecko'); });
    await click('mythic', 200); await shot('10_mythic_panel'); await click('mydragon', 400);
    ok((await S()).cells.some(c => c && c.startsWith('dragon')), 'recipe tiger + crab + gecko -> dragon');
    await pg.evaluate(() => { LPX.give('turtle'); LPX.give('monkey'); });
    // reward cards (pick 1 of 3 after a boss / an elite): the game waits, reroll for a stone, tap a card
    const deal = await pg.evaluate(() => { LPX.G.auto = false; LPX.money(0, 2); return LPX.offer('boss'); });
    await pg.waitForTimeout(700); await shot('10b_boss_cards');
    const tw = await pg.evaluate(() => LPX.G.t); await pg.waitForTimeout(400);
    ok(deal && deal.length === 3 && await pg.evaluate(t => LPX.G.pick && LPX.G.t === t, tw), 'boss cards dealt ' + JSON.stringify(deal) + ', game waits');
    const stR = (await S()).stones; await click('pkrr', 700);
    const deal2 = await pg.evaluate(() => LPX.G.pick.opts.map(o => o.id)); await shot('10c_rerolled');
    ok((await S()).stones === stR - 1 && deal2.every(id => !deal.includes(id)), 'reroll costs 1 stone, 3 new cards ' + JSON.stringify(deal2));
    await click('pk1', 300); let bo = await pg.evaluate(() => ({ open: !!LPX.G.pick, boons: LPX.G.boards[0].boons.slice() }));
    ok(!bo.open && bo.boons.length === 1 && bo.boons[0] === deal2[1], 'tap card 2 -> taken ' + bo.boons[0]); await pg.waitForTimeout(500); await shot('10d_card_taken');
    await pg.evaluate(() => LPX.offer('elite')); await pg.waitForTimeout(700); await shot('10e_elite_cards'); await click('pk0', 300);
    ok(await pg.evaluate(() => !LPX.G.pick && LPX.G.boards[0].boons.length === 2), 'elite cards -> second card taken');
    // play: the bot runs our board from here, real time for a while to look at the fight
    await pg.evaluate(() => { LPX.G.auto = true; LPX.UI.speed = 2; });
    await pg.waitForFunction(() => LPX.G.wave >= 2, null, { timeout: 30000 }); await pg.waitForTimeout(2500); await shot('11_fight_w2');
    await pg.evaluate(() => LPX.fast(70)); await pg.waitForTimeout(1500); await shot('12_fight_w6');
    await pg.evaluate(() => LPX.ultNow()); await pg.waitForTimeout(250); await shot('13_ult_charge'); await pg.waitForTimeout(700); await shot('14_ult_fx');
    let st = await pg.evaluate(() => LPX.G.stats); ok(st.ults >= 1, 'ultimates fired: ' + st.ults); ok((st.skills || 0) >= 1, 'mana skills fired: ' + st.skills);
    await pg.evaluate(() => { while (LPX.G.mode === 'play' && LPX.G.wave < 10) LPX.fast(1); });
    await pg.waitForTimeout(500); s = await S(); await shot('15_boss10');
    ok(s.wave === 10 && s.boss && s.boss.mhp > 0, 'wave 10 boss is on the field (' + JSON.stringify(s.boss) + ')');
    await pg.evaluate(() => { while (LPX.G.mode === 'play' && LPX.G.wave === 10 && LPX.G.boards[0].boss && !LPX.G.boards[0].boss.dead) LPX.fast(2); });
    s = await S(); log.push('after boss 10: mode ' + s.mode + ', wave ' + s.wave + ', boss ' + JSON.stringify(s.boss));
    await pg.evaluate(() => { while (LPX.G.mode === 'play' && LPX.G.wave < 20) LPX.fast(5); }); await pg.waitForTimeout(1500); await shot('16_wave20');
    await pg.evaluate(() => { let n = 0; while (LPX.G.mode === 'play' && n++ < 400) LPX.fast(5); });
    s = await S(); ok(s.mode === 'over' && s.result, 'run ended: ' + JSON.stringify(s.result) + ' kills ' + await pg.evaluate(() => LPX.G.boards[0].kills));
    await pg.waitForTimeout(1800); ok((await S()).scr === 'over', 'result screen shows'); await shot('17_result');
    st = await pg.evaluate(() => LPX.G.stats); log.push('stats ' + JSON.stringify(st));
    await click('again', 400); s = await S(); ok(s.scr === 'game' && s.mode === 'play' && s.wave === 0, 'play again -> fresh game');
    await click('pause', 200); await shot('18_pause'); await click('pm0', 200); ok(!(await pg.evaluate(() => LPX.UI.paused)), 'pause -> resume');
    // a fresh board played by the bot up to the wave-10 boss: the boss alive on screen, its roar warning
    await pg.evaluate(() => { LPX.G.auto = true; LPX.UI.speed = 1; while (LPX.G.mode === 'play' && LPX.G.wave < 10) LPX.fast(1); LPX.fast(4); });
    s = await S(); ok(s.wave === 10 && s.boss && !s.boss.dead, 'bot board meets boss 10 alive (' + JSON.stringify(s.boss) + ')');
    await pg.evaluate(() => { const b = LPX.G.boards[0].boss; if (b) b.roarT = 0.01; }); await pg.waitForTimeout(600); const nw = await pg.evaluate(() => LPX.G.boards[0].warns.length); await shot('19_boss_roar');
    log.push('boss roar warnings on screen: ' + nw);
    await pg.evaluate(() => { while (LPX.G.mode === 'play' && LPX.G.wave === 10) LPX.fast(1); });
    s = await S(); log.push('boss 10 on a bot board: ' + (s.mode === 'play' ? 'beaten, wave ' + s.wave : 'lost (' + JSON.stringify(s.result) + ')'));
    // a lazy player loses: no summons, the field fills to 100
    await click('pause', 150); await click('pm1', 400); await pg.evaluate(() => { LPX.G.auto = false; let n = 0; while (LPX.G.mode === 'play' && n++ < 200) LPX.fast(3); });
    s = await S(); ok(s.mode === 'over' && s.result && !s.result.win && s.result.why === 'count', 'no units -> lost at 100 (' + JSON.stringify(s.result) + ')');
    await pg.waitForTimeout(1800); await shot('20_lost');
    // map 2 picked by tapping its card on the title
    await click('home', 600); ok((await S()).scr === 'title', 'result -> home');
    await click('map1', 900); await shot('24_title_map2'); ok(await pg.evaluate(() => LPX.UI.map === 1 && MAP.id === 'snow'), 'tap map 2 card -> snow valley chosen');
    await click('play', 400); s = await S(); ok(s.scr === 'game' && await pg.evaluate(() => MAP.id === 'snow'), 'map 2 game starts');
    await pg.evaluate(() => { LPX.G.auto = true; LPX.UI.speed = 1; LPX.fast(70); }); await pg.waitForTimeout(1200); await shot('25_map2_fight');
    await pg.evaluate(() => { while (LPX.G.mode === 'play' && LPX.G.wave < 10) LPX.fast(1); LPX.fast(3); }); await pg.waitForTimeout(600); await shot('26_map2_boss');
    s = await S(); const bk = await pg.evaluate(() => LPX.G.boards[0].boss && LPX.G.boards[0].boss.k);
    const want = await pg.evaluate(() => MAP.bosses[10].k); ok(s.wave === 10 && bk === want && /snow|ice/.test(bk), 'map 2 boss 10 = ' + bk);
    await pg.evaluate(() => { LPX.UI.map = 0; localStorage.setItem('lpx_map', '0'); });
    // other screens: small Android phone, a PC window, a phone held sideways
    for (const [name, vp] of [['21_small_phone', { viewport: { width: 360, height: 740 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true }],
      ['22_pc', { viewport: { width: 1366, height: 768 }, deviceScaleFactor: 1 }], ['23_sideways', { viewport: { width: 844, height: 390 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true }]]) {
      const c2 = await b.newContext(vp), p2 = await c2.newPage();
      p2.on('pageerror', e => errs.push(name + ' PAGEERR ' + e.message)); p2.on('console', m => { if (m.type() === 'error') errs.push(name + ' console ' + m.text()); });
      await p2.goto(`http://localhost:8000/luckypx.html?mute=1&seed=${seed}&play=1${look}`); await p2.waitForFunction(() => window.LPX && LPX.UI.scr === 'game', null, { timeout: 20000 });
      await p2.evaluate(() => { LPX.G.auto = true; LPX.fast(40); const c = LPX.give('whitetiger'); LPX.give('dragon'); LPX.UI.sel = c; LPX.UI.selB = 0; }); await p2.waitForTimeout(700);
      const d2 = await p2.evaluate(() => ({ N: LPX.N, W: LPX.W, H: LPX.H, turn: LPX.UI.turn, L: LPX.LY() }));
      log.push(name + ': ' + d2.W + ' x ' + d2.H + ' art px, N ' + d2.N + ', cells ' + d2.L.cw + ' x ' + d2.L.ch + ', bottom panel ' + d2.L.BP + (d2.turn ? ', shows the turn-upright card' : ''));
      if (out) await p2.screenshot({ path: `${out}/${name}.png` }); await c2.close();
    }
  } catch (e) { fails.push('EXC ' + e.message); }
  ok(!errs.length, 'no console / page errors' + (errs.length ? ': ' + errs.slice(0, 6).join(' | ') : ''));
  console.log(log.join('\n'));
  console.log(fails.length ? 'LUCKYPX FAIL\n' + fails.join('\n') : 'LUCKYPX OK');
  await b.close(); process.exit(fails.length ? 1 : 0);
})();
