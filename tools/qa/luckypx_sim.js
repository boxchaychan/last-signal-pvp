// Headless balance runs of luckypx.html (no browser): the bot plays our board and the partner's.
//   node tools/qa/luckypx_sim.js [games 8] [seed0 1] [map 0 | 1]
//   node tools/qa/luckypx_sim.js skills      (every unit's mana skill and ultimate fire without errors and do damage)
// Prints one line a run (win, wave reached, summons, mythics made, top damage units) and the win rate.
const fs = require('fs'), vm = require('vm'), path = require('path');
const root = path.join(__dirname, '..', '..');
const ctx = { console, Math, Date, JSON, Object, Array, Set, Number, String };
vm.createContext(ctx);
for (const f of ['luckypx/data.js', 'luckypx/game.js']) vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), ctx, { filename: f });
vm.runInContext('initData(' + fs.readFileSync(path.join(root, 'art/luckypx/pack.json'), 'utf8') + ')', ctx);
if (process.argv[2] === 'skills') { // every unit: three copies (one mythic) at wave 8 with full mana / ultimate, 25 s of fight
  const out = vm.runInContext(`(() => { const res = [];
    for (const k in UD) {
      newGame({ seed: 3 }); const A = G.boards[0]; G.boards[1].down = true;
      startWave(8); for (let i = 0; i < 24; i++) { const m = spawnMob(A, pick(G.spec.zone), 1e7); m.dist = A.L * i / 24; } const n = UD[k].tier === 4 ? 1 : 3; for (let i = 0; i < n; i++) addUnit(A, k); addUnit(A, 'rabbit');
      let err = null, ults = 0, skills = 0, dmg = 0;
      try { for (let i = 0; i < 25 * 30; i++) { if (i % 150 === 0) for (const c of A.cells) for (const u of c.us) { if (u.d.sk.some(s => s.t === 'M')) u.mana = 95; if (u.d.ult) u.ult = 0.01; }
        step(1 / 30); for (const e of G.ev) { if (e.t === 'ult') ults++; if (e.t === 'skill') skills++; } G.ev.length = 0; if (G.mode !== 'play') { G.mode = 'play'; A.mons.length = 0; } } } catch (e) { err = e.message + ' ' + (e.stack || '').split(String.fromCharCode(10))[1]; }
      dmg = Math.round(A.dmgBy[k] || 0);
      res.push({ k, tier: UD[k].tier, err, ults, skills, dmg, needM: UD[k].sk.some(s => s.t === 'M'), needU: !!UD[k].ult });
    } return res; })()`, ctx);
  let bad = 0;
  for (const r of out) { const okk = !r.err && r.dmg > 0 && (!r.needM || r.skills > 0) && (!r.needU || r.ults > 0); if (!okk) bad++; console.log((okk ? 'ok   ' : 'FAIL ') + r.k.padEnd(12) + ' tier ' + r.tier + ' dmg ' + r.dmg + ' skills ' + r.skills + ' ults ' + r.ults + (r.err ? ' ERR ' + r.err : '')); }
  console.log(bad ? 'SKILLS FAIL ' + bad : 'SKILLS OK'); process.exit(bad ? 1 : 0);
}
const n = +(process.argv[2] || 8), s0 = +(process.argv[3] || 1), map = +(process.argv[4] || 0);
let wins = 0, waves = 0;
for (let i = 0; i < n; i++) {
  const t0 = Date.now();
  const r = vm.runInContext('simRun({ seed: ' + (s0 + i) + ', map: ' + map + ' })', ctx);
  wins += r.win ? 1 : 0; waves += r.wave;
  console.log((r.win ? 'WIN ' : 'LOSE') + ' wave ' + r.wave + (r.why ? ' (' + r.why + ')' : '') + ' t ' + r.t + 's summons ' + r.summons + ' legend ' + r.legend + ' mythic ' + r.mythic + ' enh ' + r.enh.join('/') + ' maxCount ' + r.maxC + '@w' + r.maxW + ' partnerDown ' + r.partnerDown + ' | ' + r.top.join(' ') + ' | ' + ((Date.now() - t0) / 1000).toFixed(1) + 's');
}
console.log('win rate ' + wins + '/' + n + ', mean wave ' + (waves / n).toFixed(1));
