'use strict';
/* dino/game.js = the rules of ศึกเผ่าไดโน: our tribe gathers + builds, trains warriors and tames dinosaurs; three rival tribes raid us
   and can be destroyed (their hall falls = their land and their ranged warrior are ours); wild dinosaurs live in every land.
   Numbers: dino/data.js. Drawing: dino/cards.js. Hooks for checks: window.DINO.G */
const GAME = (() => {
  const W = WORLD, D = DATA, clamp = W.clamp, lerp = W.lerp, TAU = Math.PI * 2;
  let SEED = 12345; const rnd = () => (SEED = (SEED * 16807) % 2147483647) / 2147483647;
  const rr = (a, b) => a + rnd() * (b - a), pick = a => a[Math.floor(rnd() * a.length)];
  const S = { t: 0, res: { food: 260, wood: 300, stone: 140, bone: 20 }, jobs: { food: 2, wood: 2, stone: 1, bone: 0 }, research: {}, eggs: [], mods: { atk: 0, hp: 0, carry: 0 },
    tribes: {}, msgs: [], over: null, hero: false, follow: true, kills: 0, raids: [], skills: [0, 0, 0], unlocked: {}, night: 0, day: 1, saveT: 0, started: false };
  const ALARM = [], UNITS = [], BLDS = [], RESN = [], DECO = [], PROJ = [], FXS = [], FLOAT = [], NESTS = []; let NEXT = 1;
  const has = k => !!(CARDS.sprite(k));
  /* while some art is not made yet, a unit borrows the look of one that is (never needed once every sprite exists) */
  const FALLBACK = { chief: 'spear', guard: 'spear', slinger: 'spear', shaman: 'worker_f', fe_warrior: 'spear', fe_blowgun: 'spear', fe_shaman: 'worker_f', sk_brute: 'spear', sk_thrower: 'spear', sk_chief: 'spear', fr_warrior: 'spear', fr_axe: 'spear', fr_chief: 'spear', rider_raptor: 'raptor', rider_mammoth: 'trike', rider_trex: 'trex' };
  const sprOr = (...ks) => { for (const k of ks) if (has(k)) return k; return null; };
  const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const msg = (text, col = '#fff3d6', dur = 5) => { S.msgs.push({ text, col, t: S.t, dur }); if (S.msgs.length > 6) S.msgs.shift(); };

  /* ---------- unit grid (rebuilt every step), 8 m cells */
  const UGC = 8, UGN = W.MW / UGC; let UG = [];
  function rebuildGrid() { UG = new Array(UGN * UGN); for (const u of UNITS) { if (u.dead) continue; const k = clamp(Math.floor(u.z / UGC), 0, UGN - 1) * UGN + clamp(Math.floor(u.x / UGC), 0, UGN - 1); (UG[k] || (UG[k] = [])).push(u); } }
  function near(x, z, r, fn) { const i0 = clamp(Math.floor((x - r) / UGC), 0, UGN - 1), i1 = clamp(Math.floor((x + r) / UGC), 0, UGN - 1), j0 = clamp(Math.floor((z - r) / UGC), 0, UGN - 1), j1 = clamp(Math.floor((z + r) / UGC), 0, UGN - 1);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const c = UG[j * UGN + i]; if (c) for (const u of c) if (!u.dead && Math.hypot(u.x - x, u.z - z) <= r + u.rad) fn(u); } }
  const hostile = (a, b) => a !== b && (a < 0 || b < 0 || a === 0 || b === 0);   /* wild fights everyone; rivals fight us, not each other */

  /* ---------- stats */
  function statsOf(k) { return D.UNIT[k] || D.BEAST[k]; }
  function spawn(k, tribe, x, z, o = {}) {
    const st = statsOf(k); if (!st) return null; let spr = o.spr || st.spr || k; if (!has(spr)) { spr = D.UNIT[k] && !st.beast ? sprOr(FALLBACK[k], 'spear') : D.UNIT[k] ? sprOr(FALLBACK[k], 'raptor') : null; if (!spr) return null; }
    const S0 = CARDS.sprite(spr), beast = S0.kind !== 'char', rad = beast ? clamp((S0.long || S0.w) * W.TW * .28, .5, 3) : .42;
    const p = freeSpot(x, z, rad); const hpM = tribe === 0 ? 1 + S.mods.hp : 1, bossM = o.mult || 1;
    const u = { id: NEXT++, t: 'u', k, spr, tribe, x: p[0], z: p[1], y: W.h(p[0], p[1]), hp: st.hp * hpM * bossM, max: st.hp * hpM * bossM, st, beast, rad, face: 's', fx: 1, act: 'idle', at: rnd(), cdT: 0,
      tgt: null, ord: o.ord || { type: 'hold', x: p[0], z: p[1] }, path: null, pi: 0, home: { x: o.hx != null ? o.hx : p[0], z: o.hz != null ? o.hz : p[1] }, job: null, carry: null, flash: 0, dead: false, lvl: 1, xp: 0,
      thinkT: rnd() * .4, stuck: 0, wanderT: rr(1, 6), tame: !!o.tame, mult: bossM, raid: o.raid || null, fly: !!st.fly };
    UNITS.push(u); return u;
  }
  function freeSpot(x, z, r) { if (W.walk(x, z)) return [x, z]; for (let k = 1; k < 40; k++) { const a = k * 2.4, d = .8 * Math.sqrt(k); const px = x + Math.cos(a) * d * 2, pz = z + Math.sin(a) * d * 2; if (W.walk(px, pz)) return [px, pz]; } return [x, z]; }
  function unitAtk(u) { let a = u.st.atk * (u.mult > 1 ? 1 + (u.mult - 1) * .5 : 1); if (u.tribe === 0) a *= 1 + S.mods.atk + (u.buffAtk || 0) + (S.cry > S.t ? .3 : 0); if (u.k === 'chief') a *= 1 + (u.lvl - 1) * .08; return a; }
  function unitSpd(u) { return u.st.spd * (1 + (u.buffSpd || 0)) * (u.poison && u.poison.t > 0 ? .8 : 1); }

  /* ---------- buildings */
  function bldSpr(k, lvl) { const B = D.BLD[k]; if (!B) return k; const l = B.spr.length > 1 && k === 'hall' ? B.spr[Math.min(lvl, 3) - 1] : B.spr[0]; return sprOr(l, ...B.spr, 'hut_a'); }
  function cellsOf(i0, j0, w, d) { const c = []; for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) c.push([i0 + i, j0 + j]); return c; }
  function fpOf(k) { return (D.BLD[k] && D.BLD[k].fp) || (/hall/.test(k) ? [4, 3] : /tower|totem/.test(k) ? [1, 1] : [2, 2]); }
  function anchorCells(k, x, z) { const [w, d] = fpOf(k), i0 = Math.round(x / W.GC - w / 2), j0 = Math.round(z / W.GC - d / 2); return { i0, j0, w, d, x: (i0 + w / 2) * W.GC, z: (j0 + d / 2) * W.GC }; }
  function canPlace(k, x, z, tribe = 0) {
    const A = anchorCells(k, x, z), cells = cellsOf(A.i0, A.j0, A.w, A.d); let hmin = 1e9, hmax = -1e9;
    for (const [i, j] of cells) { if (!W.free(i, j) || W.OCC[j * W.GN + i] !== -1) return { ok: false, A, why: 'ที่ไม่ว่าง' }; const hv = W.h(i * W.GC + 1, j * W.GC + 1); hmin = Math.min(hmin, hv); hmax = Math.max(hmax, hv); }
    if (hmax - hmin > 1.4) return { ok: false, A, why: 'พื้นเอียงเกินไป' };
    if (tribe === 0) {
      const hall = S.tribes[0] && S.tribes[0].hall; let inside = hall && Math.hypot(A.x - hall.x, A.z - hall.z) < 62;
      if (!inside) for (const b of BLDS) if (b.tribe === 0 && !b.dead && b.build >= 1 && Math.hypot(A.x - b.x, A.z - b.z) < 24) { inside = true; break; }
      if (!inside) return { ok: false, A, why: 'ไกลเผ่าเกินไป' };
      for (const u of UNITS) if (!u.dead && Math.abs(u.x - A.x) < A.w + .4 && Math.abs(u.z - A.z) < A.d + .4 && u.tribe !== 0) return { ok: false, A, why: 'มีศัตรูอยู่' };
      if (D.BLD[k] && D.BLD[k].water) { let wet = false; for (let a = -5; a <= 5 && !wet; a += 1) for (let b = -5; b <= 5; b += 1) if (W.h(A.x + a, A.z + b) < -.2) { wet = true; break; } if (!wet) return { ok: false, A, why: 'ต้องอยู่ริมน้ำ' }; }
    }
    return { ok: true, A, cells };
  }
  function placeBld(k, tribe, x, z, o = {}) {
    const A = anchorCells(k, x, z), cells = cellsOf(A.i0, A.j0, A.w, A.d), B = D.BLD[k], lvl = o.lvl || 1;
    const hp = B ? (Array.isArray(B.hp) ? B.hp[lvl - 1] : B.hp) : (o.hp || 800);
    const b = { id: NEXT++, t: 'b', k, tribe, x: A.x, z: A.z, y: 0, w: A.w, d: A.d, cells, hp: hp * (o.built === false ? .15 : 1), max: hp, lvl, build: o.built === false ? 0 : 1, btime: (B && B.time) || 10,
      queue: [], rq: null, shootT: 1 + rnd(), spr: o.spr || bldSpr(k, lvl), dead: false, flash: 0, hatch: null, B };
    let hs = 0; for (const [i, j] of cells) { W.OCC[j * W.GN + i] = b.id; hs += W.h(i * W.GC + 1, j * W.GC + 1); } b.y = hs / cells.length;
    BLDS.push(b); return b;
  }
  function freeCells(b) { for (const [i, j] of b.cells) if (W.OCC[j * W.GN + i] === b.id) W.OCC[j * W.GN + i] = -1; }
  const bRad = b => Math.max(b.w, b.d) * W.GC * .5;
  function edgeDist(u, b) { const hx = b.w * W.GC / 2, hz = b.d * W.GC / 2, dx = Math.max(0, Math.abs(u.x - b.x) - hx), dz = Math.max(0, Math.abs(u.z - b.z) - hz); return Math.hypot(dx, dz); }

  /* ---------- the world's things: flora (resources + looks), landmarks, nests, villages, herds */
  function populate() {
    SEED = 777;
    const ST = (k, x, z) => { const s = CARDS.sprite(k); return s ? s : null; };
    const villages = W.TRIBES.map(T => [T.x, T.z]);
    for (let z = 6; z < W.MD - 6; z += 3) for (let x = 6; x < W.MW - 6; x += 3) {
      const px = x + rr(-1.4, 1.4), pz = z + rr(-1.4, 1.4), hv = W.h(px, pz); if (hv < -.15 || W.isLava(px, pz)) continue;
      const bi = W.biome(px, pz); let dens = D.DENS[bi]; const forest = W.fbm(px * .02 + 3, pz * .02 + 8);
      dens *= bi === 1 || bi === 6 || bi === 4 ? lerp(.15, 1.9, W.sstep(.38, .66, forest)) : lerp(.5, 1.5, forest);
      let vd = 1e9; for (const v of villages) vd = Math.min(vd, Math.hypot(px - v[0], pz - v[1])); if (vd < 26) dens *= .08; else if (vd < 44) dens *= .55; else if (vd < 70) dens *= 1.25;   /* a forest ring round each village */
      if (W.roadD(px, pz) < 3) dens *= .15;
      if (rnd() > dens) continue;
      const list = D.FLORA[bi].filter(f => has(f[0])); if (!list.length) continue;
      let tot = 0; for (const f of list) tot += f[1]; let r = rnd() * tot, f = list[0]; for (const g of list) { r -= g[1]; if (r <= 0) { f = g; break; } }
      const [spr, , give] = f, [ci, cj] = W.cell(px, pz);
      if (give) { if (!W.free(ci, cj)) continue; const n = { id: NEXT++, t: 'r', spr, rt: give, amt: D.AMOUNT[give] * (spr === 'ribcage' || spr === 'rock_big' ? 2.2 : 1), x: px, z: pz, y: hv, ci, cj, flip: rnd() < .5 ? -1 : 1, regrow: 0 };
        n.max = n.amt; RESN.push(n); W.OCC[cj * W.GN + ci] = -1 - RESN.length; }
      else DECO.push({ spr, x: px, z: pz, y: hv, flip: rnd() < .5 ? -1 : 1 });
    }
    /* water life */
    for (let k = 0; k < 2600; k++) { const x = rr(10, W.MW - 10), z = rr(10, W.MD - 10), hv = W.h(x, z); if (hv < -.1 && hv > -.7 && has('lily') && rnd() < .5) DECO.push({ spr: 'lily', x, z, y: -.02, flip: 1 }); else if (hv > -.05 && hv < .3 && has('reeds') && W.biome(x, z) !== 4) DECO.push({ spr: 'reeds', x, z, y: hv, flip: rnd() < .5 ? -1 : 1 }); }
    /* landmarks */
    const LM = [['frozenmammoth', 452, 168], ['tarpit', 330, 96], ['tarpit', 436, 448], ['stonecircle', 300, 330], ['skeleton', 410, 330], ['cave', 150, 160], ['ruins', 330, 300], ['shrine', 228, 392], ['skeleton', 180, 70], ['shrine', 120, 330], ['ruins', 470, 280], ['cave', 470, 120]];
    for (const [k, x, z] of LM) if (has(k)) { const p = freeSpot(x, z, 3); const b = placeBld(k, -2, p[0], p[1], { spr: k, hp: 99999 }); b.deco = true; }
    /* nests (eggs for the hatchery) guarded by the land's beasts */
    const NP = [[200, 400], [330, 410], [150, 230], [60, 330], [120, 200], [270, 150], [330, 110], [460, 160], [400, 230], [430, 380], [470, 450], [300, 200], [200, 280]];
    for (const [x, z] of NP) { const p = freeSpot(x, z, 1); NESTS.push({ x: p[0], z: p[1], y: W.h(p[0], p[1]), bi: W.biome(p[0], p[1]), egg: true, regrow: 0 }); }
    /* herds and hunters */
    const count = {}; for (let k = 0; k < 9000; k++) { const x = rr(14, W.MW - 14), z = rr(14, W.MD - 14); const bi = W.biome(x, z); count[bi] = count[bi] || []; if (count[bi].length < 60 && W.walk(x, z)) count[bi].push([x, z]); }
    for (const bi in D.HERDS) for (const [k, n0, n1, groups] of D.HERDS[bi]) for (let g = 0; g < groups; g++) {
      const spots = (count[bi] || []).filter(p => W.TRIBES.every(T => Math.hypot(p[0] - T.x, p[1] - T.z) > 60)); if (!spots.length || !has(k)) continue;
      const [x, z] = pick(spots), n = Math.round(rr(n0, n1 + .99) - .49); for (let q = 0; q < n; q++) spawn(k, -1, x + rr(-4, 4), z + rr(-4, 4), { hx: x, hz: z });
    }
    if (has('trex')) spawn('trex', -1, W.VOLC[0] - 30, W.VOLC[1] + 34, {});
    if (has('spino')) spawn('spino', -1, W.SWAMP[0] - 45, W.SWAMP[1] + 20, {});
  }
  function village(T) {
    const R = D.RIVAL[T.id], tr = S.tribes[T.id] = { alive: true, hall: null, wave: 0, next: R ? R.first : 0, defenders: [], spawnT: 0 };
    if (T.id === 0) {
      tr.hall = placeBld('hall', 0, T.x, T.z, {}); placeBld('bonfire', 0, T.x + 1, T.z + 10, {}); placeBld('hut', 0, T.x - 11, T.z + 3, { spr: sprOr('hut_a') }); placeBld('hut', 0, T.x + 12, T.z + 2, { spr: sprOr('hut_b', 'hut_a') });
      for (let q = 0; q < 6; q++) { const u = spawn(q < 3 ? 'worker_m' : 'worker_f', 0, T.x + rr(-6, 6), T.z + 7 + rr(0, 3)); if (u) u.job = null; }
      S.chief = spawn('chief', 0, T.x, T.z + 8); for (let q = 0; q < 2; q++) spawn('spear', 0, T.x + 4 + q * 2, T.z + 8);
      return;
    }
    const hk = sprOr(R.hall, 'hall_2', 'hall_1'); tr.hall = placeBld('hall', T.id, T.x, T.z, { spr: hk, hp: 3200 }); tr.hall.max = tr.hall.hp = 3000 + T.id * 400;
    for (let q = 0; q < 7; q++) { const a = q / 7 * TAU + .3, d = 13 + rnd() * 4; placeBld('hut', T.id, T.x + Math.cos(a) * d, T.z + Math.sin(a) * d, { spr: sprOr(R.hut, 'hut_b', 'hut_a') }); }
    for (let q = 0; q < 3; q++) { const a = q / 3 * TAU + 1, b = placeBld('tower', T.id, T.x + Math.cos(a) * 21, T.z + Math.sin(a) * 21, { spr: sprOr(R.tower, 'tower') }); b.B = D.BLD.tower; }
    for (let q = 0; q < 2; q++) placeBld('totem', T.id, T.x + (q ? 7 : -7), T.z + 8, { spr: sprOr(R.totem, 'totem') });
    defenders(T.id, true);
  }
  function defenders(id, first) {
    const T = W.TRIBES[id], R = D.RIVAL[id], tr = S.tribes[id]; tr.defenders = tr.defenders.filter(u => !u.dead);
    const want = [R.mel, R.mel, R.mel, R.rng, R.rng, R.pet, R.mel, R.rng];
    if (first) { for (const k of want) { const u = spawn(k, id, T.x + rr(-10, 10), T.z + rr(4, 14), { hx: T.x, hz: T.z + 6 }); if (u) { u.ord = { type: 'guard', x: u.x, z: u.z }; tr.defenders.push(u); } }
      const b = spawn(R.boss, id, T.x, T.z + 7, { hx: T.x, hz: T.z + 7 }); if (b) { b.ord = { type: 'guard', x: b.x, z: b.z }; tr.defenders.push(b); tr.boss = b; } return; }
    if (tr.defenders.length < want.length) { const u = spawn(pick(want), id, T.x + rr(-6, 6), T.z + rr(2, 8), { hx: T.x, hz: T.z + 6 }); if (u) { u.ord = { type: 'guard', x: u.x, z: u.z }; tr.defenders.push(u); } }
  }

  /* ---------- damage, death, loot */
  function hurt(e, amt, from) {
    if (e.dead) return; const arm = (e.st && e.st.armor) || (e.t === 'b' ? .1 : 0); amt *= (1 - arm) * rr(.9, 1.1);
    if (e.t === 'b' && e.deco) return; e.hp -= amt; e.flash = .12;
    if (e.tribe === 0 && from && from.t === 'u' && from.tribe !== 0 && !from.dead && (!ALARM.length || ALARM[ALARM.length - 1].src !== from)) { ALARM.push({ src: from, t: S.t }); if (ALARM.length > 12) ALARM.shift(); }
    if (CARDS.view && e.x > CARDS.view.x0 && e.x < CARDS.view.x1) FLOAT.push({ x: e.x, y: (e.y || 0) + (e.t === 'b' ? 3 : 2.2), z: e.z, v: Math.round(amt), t: 0, col: e.tribe === 0 ? '#ff7a6a' : '#fff4c8' });
    if (e.t === 'u') { if (from && from.t === 'u' && !from.dead) { if (e.tgt == null || e.tgt.dead || (e.tribe < 0 && !e.st.brave && e.st.kind === 'herd')) e.tgt = from; if (e.tribe < 0 && e.st.kind === 'herd' && !e.st.brave) { e.flee = 4; e.fleeFrom = from; } e.angry = 8; } }
    if (e.hp <= 0) kill(e, from);
  }
  function kill(e, from) {
    e.dead = true; e.hp = 0; e.deadT = 0;
    if (e.t === 'b') { freeCells(e); fx('fx_small-explosion', e.x, e.y + 1, e.z, 2); fx('fx_dust-puff', e.x, e.y, e.z, 2); DECO.push({ spr: 'rubble', x: e.x, z: e.z, y: e.y, flip: 1 });
      if (e.tribe > 0 && S.tribes[e.tribe] && S.tribes[e.tribe].hall === e) tribeFalls(e.tribe);
      if (e.tribe === 0 && S.tribes[0].hall === e) { S.over = 'lose'; msg('หอหัวหน้าถูกทำลาย...', '#ff8a7a', 30); }
      return; }
    fx('fx_blood-splat', e.x, e.y, e.z, e.beast ? 1.4 : 1);
    if (from && from.tribe === 0) {
      const loot = (e.st && e.st.loot) || (e.tribe > 0 ? { food: 10, bone: 6 } : null);
      if (loot) { const hunt = BLDS.some(b => b.k === 'hunter' && b.tribe === 0 && !b.dead && b.build >= 1); for (const r in loot) S.res[r] += Math.round(loot[r] * (r === 'bone' && hunt ? 1.3 : 1));
        FLOAT.push({ x: e.x, y: e.y + 3, z: e.z, v: '+' + Object.entries(loot).map(([r, n]) => n + ' ' + D.RES_TH[r]).join(' '), t: 0, col: '#ffe48a', big: 1 }); }
      S.kills++;
      if (S.chief && !S.chief.dead) { S.chief.xp += Math.round((e.max || 50) / 8); let need = 100 * Math.pow(S.chief.lvl, 1.35); while (S.chief.xp >= need) { S.chief.xp -= need; S.chief.lvl++; S.chief.max *= 1.08; S.chief.hp = S.chief.max; fx('fx_level-up', S.chief.x, S.chief.y, S.chief.z, 1.2); msg('หัวหน้าเลเวล ' + S.chief.lvl + '!', '#ffe48a'); need = 100 * Math.pow(S.chief.lvl, 1.35); } }
    }
    if (e === S.chief) { msg('หัวหน้าบาดเจ็บ จะฟื้นที่หอใน 25 วินาที', '#ff9a8a', 6); S.chiefBack = S.t + 25; }
  }
  function tribeFalls(id) {
    const tr = S.tribes[id], R = D.RIVAL[id]; tr.alive = false; for (const r in R.win) S.res[r] += R.win[r]; S.unlocked[R.unlock] = true;
    for (const u of UNITS) if (u.tribe === id && !u.dead) { u.hp = Math.min(u.hp, u.max * .3); u.ord = { type: 'flee' }; u.tribe = -3; }
    for (const b of BLDS) if (b.tribe === id && !b.dead && b !== tr.hall) { b.hp = b.max * .25; b.tribe = -3; }
    msg(R.th + ' ล่มสลาย! ได้ของรางวัล + ฝึก ' + D.UNIT[R.unlock].th + ' ได้แล้ว', '#9affc0', 10);
    if ([1, 2, 3].every(i => !S.tribes[i].alive)) { S.over = 'win'; msg('ชนะ! ทุกเผ่ายอมรับเผ่าไฟแดง', '#ffe48a', 60); }
  }
  function fx(spr, x, y, z, sc = 1, o = {}) { if (!has(spr)) return; const S0 = CARDS.sprite(spr); FXS.push({ spr, x, y, z, t: 0, dur: (S0.dur || .6) * (o.slow || 1), sc, n: Object.values(S0.anims.play || S0.anims.stand)[0].length }); }

  /* ---------- moving */
  /* walking: straight when nothing is in the way, else A* with a small budget; a failed search walks straight (sliding along walls) and
     does not search again for 2 s. Long trips (raids, army orders) share one big search per group: sharePath */
  function goTo(u, x, z, maxN = 5000) { u.gx = x; u.gz = z; if (W.line(u.x, u.z, x, z)) { u.path = [[x, z]]; u.pi = 0; return true; }
    if (u.pfail && S.t - u.pfail < 2) { u.path = [[x, z]]; u.pi = 0; return false; }
    const p = W.path(u.x, u.z, x, z, maxN); if (p) { u.path = p; u.pi = 1; return true; } u.pfail = S.t; u.path = [[x, z]]; u.pi = 0; return false; }
  function sharePath(units, x, z) {
    const live = units.filter(u => !u.dead); if (!live.length) return; let cx = 0, cz = 0; for (const u of live) { cx += u.x; cz += u.z; } cx /= live.length; cz /= live.length;
    const p = W.line(cx, cz, x, z) ? [[cx, cz], [x, z]] : W.path(cx, cz, x, z, 70000);
    for (const u of live) { if (!p) { goTo(u, x + (u.ox || 0), z + (u.oz || 0)); continue; } const q = p.slice(1).map(([a, b]) => [a + (u.ox || 0) * .6, b + (u.oz || 0) * .6]); q[q.length - 1] = [x + (u.ox || 0), z + (u.oz || 0)];
      u.path = q; u.lpath = q; u.pi = 0; u.gx = x; u.gz = z; } }
  function moveStep(u, dt, spdMul = 1) {
    if (!u.path || u.pi >= u.path.length) { u.path = null; return true; }
    const [px, pz] = u.path[u.pi], dx = px - u.x, dz = pz - u.z, l = Math.hypot(dx, dz);
    if (l < .35 + (u.pi === u.path.length - 1 ? .2 : .6)) { u.pi++; if (u.pi >= u.path.length) { u.path = null; return true; } return false; }
    const s = Math.min(l, unitSpd(u) * spdMul * dt), nx = u.x + dx / l * s, nz = u.z + dz / l * s;
    if (u.fly || W.walk(nx, nz) || !W.walk(u.x, u.z)) { u.x = nx; u.z = nz; u.stuck = 0; } else if (Math.abs(nx - u.x) > s * .3 && W.walk(nx, u.z)) u.x = nx; else if (Math.abs(nz - u.z) > s * .3 && W.walk(u.x, nz)) u.z = nz; else { u.stuck += dt; if (u.stuck > .6) { u.stuck = 0; u.stuckN = (u.stuckN || 0) + 1;   /* blocked: a short search round the corner, then a small hop */
      const p = W.path(u.x, u.z, px, pz, 3000); if (p && p.length > 1 && u.stuckN < 4) u.path.splice(u.pi, 0, ...p.slice(1)); else { const f = freeSpot(u.x + rr(-2.5, 2.5), u.z + rr(-2.5, 2.5), u.rad); u.x = f[0]; u.z = f[1]; u.stuckN = 0; } } }
    face(u, dx, dz); u.act = 'walk'; return false;
  }
  const DIR8 = ['e', 'se', 's', 'sw', 'w', 'nw', 'n', 'ne'];
  function face(u, dx, dz) { if (Math.abs(dx) + Math.abs(dz) < 1e-4) return; u.face = DIR8[(Math.round(Math.atan2(dz, dx) / (Math.PI / 4)) + 8) % 8]; if (Math.abs(dx) > .05) u.fx = dx > 0 ? 1 : -1; }
  function separate(u, dt) {
    if (u.fly) return; let px = 0, pz = 0;
    near(u.x, u.z, u.rad + .6, o => { if (o === u || o.fly) return; const dx = u.x - o.x, dz = u.z - o.z, d = Math.hypot(dx, dz) || .01, m = u.rad + o.rad; if (d < m) { const k = (m - d) / m; px += dx / d * k; pz += dz / d * k; } });
    if (px || pz) { const nx = u.x + px * dt * 3.2, nz = u.z + pz * dt * 3.2; if (W.walk(nx, nz)) { u.x = nx; u.z = nz; } }
  }

  /* ---------- fighting */
  function inRange(u, t) { const d = t.t === 'b' ? edgeDist(u, t) : dist(u, t) - t.rad - u.rad * .5; return d <= u.st.rng + (t.t === 'b' ? .6 : .2); }
  function findEnemy(u, r, hunt = true) {
    let best = null, bd = 1e9; near(u.x, u.z, r, o => { if (!hostile(u.tribe, o.tribe)) return; if (u.tribe < 0 && o.tribe < 0) return; if (!hunt && o.tribe < 0 && o.st.kind === 'herd' && !(o.angry > 0)) return; const d = dist(u, o) * (o.k === 'worker_m' || o.k === 'worker_f' ? 1.2 : 1); if (d < bd) { bd = d; best = o; } });
    if (!best && u.tribe >= 0) for (const b of BLDS) if (!b.dead && !b.deco && b.build > 0 && hostile(u.tribe, b.tribe) && b.tribe >= 0) { const d = edgeDist(u, b); if (d < r && d < bd) { bd = d; best = b; } }
    return best;
  }
  function attack(u, t, dt) {
    face(u, t.x - u.x, t.z - u.z);
    if (u.act !== 'attack' && u.cdT <= 0) { u.act = 'attack'; u.at = 0; u.hitDone = false; u.atkT = Math.min(.72, u.st.cd * .82); u.cdT = u.st.cd; u.atkTgt = t; }
    if (u.act !== 'attack') u.act = 'ready';
  }
  function attackTick(u, dt) {
    if (u.act !== 'attack') return; u.at += dt; const t = u.atkTgt;
    if (!u.hitDone && u.at >= u.atkT * .55) { u.hitDone = true;
      if (t && !t.dead) { if (u.st.proj && u.st.rng > 3) shoot(u, t); else { hurt(t, unitAtk(u), u); if (u.st.poison && t.t === 'u') t.poison = { dps: u.st.poison, t: 4 }; fx(u.beast || u.boss ? 'fx_ground-slam' : 'fx_hit-spark', t.x, t.y || 0, t.z + .05, u.beast ? 1 : .6); } } }
    if (u.at >= u.atkT) { u.act = 'idle'; }
  }
  function shoot(u, t, o = {}) {
    const sy = (u.y || 0) + 1.1, ty = (t.y || 0) + (t.t === 'b' ? 1.5 : .9), d = Math.hypot(t.x - u.x, t.z - u.z), spd = o.spd || (u.st.proj === 'p_fire' || u.st.proj === 'p_poison' ? 13 : 18);
    PROJ.push({ x: u.x, y: sy, z: u.z, sx: u.x, sy, sz: u.z, tx: t.x, ty, tz: t.z, tgt: t, t: 0, dur: Math.max(.12, d / spd), arc: Math.min(2.4, d * .12), spr: o.spr || u.st.proj, dmg: o.dmg || unitAtk(u), from: u, aoe: u.st.aoe || 0, poison: u.st.poison || 0, tribe: u.tribe });
  }
  function projStep(dt) {
    for (let i = PROJ.length - 1; i >= 0; i--) { const p = PROJ[i]; p.t += dt; if (p.tgt && !p.tgt.dead) { p.tx = p.tgt.x; p.tz = p.tgt.z; }
      const k = Math.min(1, p.t / p.dur); p.x = lerp(p.sx, p.tx, k); p.z = lerp(p.sz, p.tz, k); p.y = lerp(p.sy, p.ty, k) + Math.sin(k * Math.PI) * p.arc; p.dx = p.tx - p.sx;
      if (k < 1) continue; PROJ.splice(i, 1);
      if (p.aoe) { near(p.tx, p.tz, p.aoe, o => { if (hostile(p.tribe, o.tribe)) { hurt(o, p.dmg, p.from); if (p.poison) o.poison = { dps: p.poison, t: 4 }; } }); if (p.tgt && p.tgt.t === 'b' && !p.tgt.dead) hurt(p.tgt, p.dmg, p.from);
        fx(p.spr === 'p_poison' ? 'fx_poison-cloud' : 'fx_fire-nova', p.tx, p.ty - .9, p.tz, p.aoe / 2.4); }
      else if (p.tgt && !p.tgt.dead) { hurt(p.tgt, p.dmg, p.from); if (p.poison && p.tgt.t === 'u') p.tgt.poison = { dps: p.poison, t: 4 }; fx('fx_hit-spark', p.tx, p.ty - .6, p.tz + .05, .5); } }
  }

  /* ---------- brains */
  function isWorker(u) { return u.st.worker && u.tribe === 0; }
  function soldierThink(u, dt) {
    /* order + nearby enemies */
    const o = u.ord; u.thinkT -= dt;
    if (u.tgt && (u.tgt.dead || (u.tgt.t === 'u' && dist(u, u.tgt) > (o.type === 'raid' ? 13 : 26)) || (u.tgt.tribe != null && !hostile(u.tribe, u.tgt.tribe)))) u.tgt = null;
    if (u.thinkT <= 0) { u.thinkT = .35 + rnd() * .2;
      const ag = o.type === 'move' ? 0 : o.type === 'follow' ? 9 : o.type === 'raid' ? 11 : o.type === 'guard' ? (u.angry > 0 ? 18 : 12) : 10;
      if (ag && (!u.tgt || u.tgt.t === 'b')) { const e = findEnemy(u, ag, o.type === 'amove'); if (e && (!u.tgt || e.t === 'u')) u.tgt = e; }
      if (!u.tgt && u.tribe === 0 && (o.type === 'hold' || o.type === 'guard')) for (const a of ALARM) if (!a.src.dead && S.t - a.t < 4 && dist(u, a.src) < 45) { u.tgt = a.src; break; }   /* the village is attacked: go and help */
      if (o.type === 'follow' && S.chief && S.chief.tgt && !S.chief.tgt.dead && (!u.tgt || u.tgt.dead)) u.tgt = S.chief.tgt; }
    if (u.tgt) {
      if (o.type === 'guard' && Math.hypot(u.x - u.home.x, u.z - u.home.z) > 34) { u.tgt = null; goTo(u, o.x, o.z); }
      else if (inRange(u, u.tgt)) { u.path = null; attack(u, u.tgt, dt); return; }
      else { if (!u.path || u.repath <= 0 || (u.gx != null && Math.hypot(u.gx - u.tgt.x, u.gz - u.tgt.z) > 3)) { goTo(u, u.tgt.x, u.tgt.z); u.repath = .8; } u.repath -= dt; moveStep(u, dt); return; } }
    if (o.type === 'follow' && S.chief && !S.chief.dead) {
      const c = S.chief, slot = u.slot || (u.slot = { a: rnd() * TAU, d: 2.5 + rnd() * 4 }), tx = c.x + Math.cos(slot.a) * slot.d, tz = c.z + Math.sin(slot.a) * slot.d * .7 + 1.5;
      if (Math.hypot(u.x - tx, u.z - tz) > 2.2) { if (!u.path || u.repath <= 0) { goTo(u, tx, tz); u.repath = .6; } u.repath -= dt; moveStep(u, dt, Math.hypot(u.x - c.x, u.z - c.z) > 10 ? 1.25 : 1); } else { u.path = null; u.act = 'idle'; }
      return; }
    if (o.type === 'raid' || o.type === 'amove' || o.type === 'move' || o.type === 'guard' || o.type === 'hold') {
      if (Math.hypot(u.x - o.x, u.z - o.z) > (o.type === 'hold' || o.type === 'guard' ? 1.6 : 2.5)) { if (!u.path) { if (u.lpath && (o.type === 'raid' || o.type === 'amove')) { let bi = 0, bd = 1e9; u.lpath.forEach(([a, b], i) => { const d = Math.hypot(a - u.x, b - u.z); if (d < bd) { bd = d; bi = i; } }); u.path = u.lpath.slice(Math.min(bi + (bd < 6 ? 1 : 0), u.lpath.length - 1)); u.pi = 0; } else goTo(u, o.x + (u.ox || 0), o.z + (u.oz || 0)); } if (moveStep(u, dt)) { if (o.type === 'move' || o.type === 'amove') u.lpath = null, u.ord = { type: 'hold', x: u.x, z: u.z }; } }
      else { u.path = null; u.act = 'idle'; if (o.type === 'raid') { const h = S.tribes[0].hall; if (h && !h.dead) u.tgt = h; } } }
    if (o.type === 'flee') { u.act = 'idle'; u.dead = true; u.deadT = 2; }
  }
  function workerThink(u, dt) {
    const T = W.TRIBES[0];
    /* run from danger near the worker, back to the hall */
    u.thinkT -= dt; if (u.thinkT <= 0) { u.thinkT = .5; let danger = null; near(u.x, u.z, 7, o => { if (hostile(0, o.tribe) && (o.tribe > 0 || (o.st.kind !== 'herd' || o.tgt === u))) danger = o; }); u.danger = danger; }
    if (u.danger && !u.danger.dead) { const h = S.tribes[0].hall; if (u.tgt && u.tgt === u.danger && inRange(u, u.tgt)) { attack(u, u.tgt, dt); return; }
      if (!u.fleeing || !u.path) { u.fleeing = true; goTo(u, h.x + rr(-3, 3), h.z + 7); } moveStep(u, dt, 1.15); return; }
    u.fleeing = false;
    if (u.carry && u.carry.n >= carryMax()) { return deliver(u, dt); }
    if (u.site && (u.site.dead || u.site.build >= 1)) u.site = null;
    if (u.site) { const b = u.site; if (edgeDist(u, b) > 1.2) { if (!u.path) goTo(u, b.x, b.z + b.d); moveStep(u, dt); if (!u.path && edgeDist(u, b) > 1.2) { u.site = null; } return; }
      u.path = null; face(u, b.x - u.x, b.z - u.z); u.act = 'work'; b.build += dt / b.btime; b.hp = Math.min(b.max, b.hp + b.max * .85 * dt / b.btime); if (rnd() < dt * 1.5) fx('fx_dust-puff', b.x + rr(-1, 1), b.y, b.z + b.d * .6, .6);
      if (b.build >= 1) { b.build = 1; msg(b.B.th + ' สร้างเสร็จ', '#c8ffb0'); } return; }
    if (!u.node || u.node.amt <= 0 || u.node.gone) { u.node = null; if (u.carry && u.carry.n > 0) return deliver(u, dt); u.job = chooseJob(u); u.node = findNode(u.job, u.x, u.z, u); if (!u.node) { u.act = 'idle'; return; } goTo(u, u.node.x, u.node.z + .8); }
    const n = u.node, d = Math.hypot(u.x - n.x, u.z - n.z);
    if (d > (n.t === 'b' ? bRad(n) + 1.2 : 1.5)) { if (!u.path) goTo(u, n.x, n.z + .8); if (moveStep(u, dt) && d > 4) { u.node = null; } return; }
    u.path = null; face(u, n.x - u.x, n.z - u.z); u.act = 'work'; u.workT = (u.workT || 0) + dt;
    const rate = 1.2 * (boostNear(n.rt || 'food', n.x, n.z) ? 1.3 : 1);
    if (u.workT > 1.8 / rate) { u.workT = 0; const g = Math.min(n.t === 'b' ? 99 : n.amt, 3); if (n.t !== 'b') { n.amt -= g; if (n.amt <= 0) depleted(n); }
      const rt = n.t === 'b' ? n.B.source : n.rt; if (!u.carry || u.carry.r !== rt) u.carry = { r: rt, n: 0 }; u.carry.n += g; if (u.carry.n >= carryMax()) deliver(u, 0); }
  }
  const carryMax = () => 8 + S.mods.carry;
  function deliver(u, dt) {
    const b = nearestDrop(u.carry.r, u.x, u.z); if (!b) { u.act = 'idle'; return; }
    if (edgeDist(u, b) > 1.3) { if (!u.path || u.dropB !== b) { goTo(u, b.x, b.z + b.d * W.GC / 2 + .6); u.dropB = b; } moveStep(u, dt || .016); if (!u.path && edgeDist(u, b) > 1.3) { u.path = null; goTo(u, b.x, b.z + b.d * W.GC / 2 + .6); } return; }
    S.res[u.carry.r] += u.carry.n; FLOAT.push({ x: u.x, y: u.y + 2.2, z: u.z, v: '+' + u.carry.n, t: 0, col: '#d8ffb0', res: u.carry.r }); u.carry = null; u.path = null; u.dropB = null;
  }
  function nearestDrop(r, x, z) { let best = null, bd = 1e9; for (const b of BLDS) if (b.tribe === 0 && !b.dead && b.build >= 1 && b.B && b.B.drop && b.B.drop.includes(r)) { const d = Math.hypot(b.x - x, b.z - z); if (d < bd) { bd = d; best = b; } } return best; }
  function boostNear(r, x, z) { for (const b of BLDS) if (b.tribe === 0 && !b.dead && b.build >= 1 && b.B && b.B.boost === r && Math.hypot(b.x - x, b.z - z) < 30) return true; return false; }
  function chooseJob(u) {
    const cnt = { food: 0, wood: 0, stone: 0, bone: 0 }; for (const o of UNITS) if (!o.dead && isWorker(o) && o !== u && o.job) cnt[o.job]++;
    let best = 'wood', bd = -1e9; for (const r of D.RES) { const want = S.jobs[r]; const d = want - cnt[r]; if (d > bd && want > 0) { bd = d; best = r; } } return best; }
  function findNode(r, x, z, u) {
    let best = null, bd = 1e9;
    if (r === 'food') for (const b of BLDS) if (b.tribe === 0 && !b.dead && b.build >= 1 && b.B && b.B.source === 'food') { const used = UNITS.filter(o => o.node === b && o !== u).length; if (used < (b.k === 'farm' ? 4 : 2)) { const d = Math.hypot(b.x - x, b.z - z) * .6; if (d < bd) { bd = d; best = b; } } }
    for (const n of RESN) if (n.rt === r && n.amt > 0 && !n.gone) { const d = Math.hypot(n.x - x, n.z - z) + (S.t - (n.busyT || -99) < 25 ? 7 : 0); if (d < bd && d < 140) { bd = d; best = n; } }
    if (best && best.t === 'r') best.busyT = S.t; return best; }
  function depleted(n) { n.gone = true; W.OCC[n.cj * W.GN + n.ci] = -1; n.regrow = S.t + 240 + rnd() * 120; if (n.rt === 'wood' && has('stump')) n.stump = true; }
  function beastThink(u, dt) {
    const st = u.st; u.thinkT -= dt; if (u.angry > 0) u.angry -= dt; if (u.flee > 0) u.flee -= dt;
    if (u.tgt && (u.tgt.dead || dist(u, u.tgt) > 30 || Math.hypot(u.x - u.home.x, u.z - u.home.z) > 44)) { u.tgt = null; goTo(u, u.home.x, u.home.z); }
    if (u.flee > 0 && u.fleeFrom) { const dx = u.x - u.fleeFrom.x, dz = u.z - u.fleeFrom.z, l = Math.hypot(dx, dz) || 1; if (!u.path || u.repath <= 0) { goTo(u, u.x + dx / l * 12, u.z + dz / l * 12); u.repath = 1; } u.repath -= dt; moveStep(u, dt, 1.15); return; }
    if (u.thinkT <= 0) { u.thinkT = .4 + rnd() * .3; if ((st.kind === 'pred' || st.kind === 'boss') && !u.tgt) { const e = findEnemy(u, st.aggro || 10); if (e && e.t === 'u' && Math.hypot(e.x - u.home.x, e.z - u.home.z) < 40) u.tgt = e; } }
    if (u.tgt) { if (inRange(u, u.tgt)) { u.path = null; attack(u, u.tgt, dt); } else { if (!u.path || u.repath <= 0) { goTo(u, u.tgt.x, u.tgt.z); u.repath = .9; } u.repath -= dt; moveStep(u, dt, 1.1); } return; }
    u.wanderT -= dt; if (u.path) { moveStep(u, dt, .45); return; }
    u.act = 'idle'; if (u.wanderT <= 0) { u.wanderT = rr(3, 9); const a = rnd() * TAU, d = rr(2, 11); const tx = u.home.x + Math.cos(a) * d, tz = u.home.z + Math.sin(a) * d; if (W.walk(tx, tz) || u.fly) goTo(u, tx, tz); }
  }
  /* the chief: in hero mode the player walks him (joystick / WASD) and he hits what is near by himself */
  const HERO_IN = { x: 0, z: 0 };
  function heroThink(u, dt) {
    const ix = HERO_IN.x, iz = HERO_IN.z, il = Math.hypot(ix, iz);
    if (il > .15) { const s = unitSpd(u) * dt * Math.min(1, il), nx = u.x + ix / il * s, nz = u.z + iz / il * s; u.path = null; u.tgt = null;
      if (W.walk(nx, nz)) { u.x = nx; u.z = nz; } else if (W.walk(nx, u.z)) u.x = nx; else if (W.walk(u.x, nz)) u.z = nz; face(u, ix, iz); if (u.act !== 'attack' && u.act !== 'skill') u.act = 'walk'; return; }
    if (u.act === 'skill') return;
    u.thinkT -= dt; if (u.thinkT <= 0) { u.thinkT = .25; if (!u.tgt || u.tgt.dead || dist(u, u.tgt) > 4) u.tgt = findEnemy(u, 4.5); }
    if (u.tgt && !u.tgt.dead) { if (inRange(u, u.tgt)) attack(u, u.tgt, dt); else { if (!u.path || u.repath <= 0) { goTo(u, u.tgt.x, u.tgt.z); u.repath = .4; } u.repath -= dt; moveStep(u, dt); } }
    else if (u.act !== 'attack') u.act = 'idle';
    /* pick up eggs */
    for (const n of NESTS) if (n.egg && Math.hypot(n.x - u.x, n.z - u.z) < 2.6) { n.egg = false; n.regrow = S.t + 300; S.eggs.push(n.bi); S.eggsGot = (S.eggsGot || 0) + 1; fx('fx_level-up', n.x, n.y, n.z, .8); msg('ได้ไข่' + (D.BEAST[D.EGG[n.bi]] || {}).th + '! เอาไปฟักที่รังฟักไข่', '#ffe48a', 6); }
  }
  /* skills of the chief: 0 ทุบพื้น (leap to the nearest enemy group, big splash), 1 หมุนกระบอง (spin around), 2 โห่ศึก (everyone near +30% for 10 s) */
  const SK_CD = [7, 10, 24], LATER = []; const later = (sec, fn) => LATER.push({ t: S.t + sec, fn });
  function skill(n) {
    const c = S.chief; if (!c || c.dead || S.skills[n] > S.t) return false; S.skills[n] = S.t + SK_CD[n];
    if (n === 0) { const e = findEnemy(c, 9); if (e) { const d = dist(c, e), k = Math.max(0, (d - 1.6) / d); const nx = c.x + (e.x - c.x) * k, nz = c.z + (e.z - c.z) * k; if (W.walk(nx, nz)) { c.x = nx; c.z = nz; } face(c, e.x - c.x, e.z - c.z); }
      c.act = 'attack'; c.at = 0; c.atkT = .6; c.hitDone = true; c.atkTgt = null; const fx0 = c.x + (c.fx || 1) * .8, fz0 = c.z + .4;
      later(.33, () => { fx('fx_ground-slam', fx0, c.y, fz0, 2.2); fx('fx_rock-shatter', fx0, c.y, fz0, 1.4); S.shake = .35; near(fx0, fz0, 4.2, o => { if (hostile(0, o.tribe)) { hurt(o, unitAtk(c) * 2.4, c); o.stun = 1.2; } }); }); }
    if (n === 1) { c.act = 'skill'; c.at = 0; c.atkT = .8; let k = 0; const tick = () => { if (c.dead) return; fx('fx_whirlwind', c.x, c.y, c.z, 1.3); near(c.x, c.z, 3.4, o => { if (hostile(0, o.tribe)) hurt(o, unitAtk(c) * .9, c); }); if (++k < 3) later(.26, tick); }; tick(); }
    if (n === 2) { S.cry = S.t + 10; fx('fx_level-up', c.x, c.y, c.z, 1.6); fx('fx_shockwave-ring', c.x, c.y, c.z, 2.6); msg('โห่ศึก! ทั้งทัพตีแรง +30%', '#ffcf7a', 3); }
    return true;
  }

  /* ---------- tribes: raids from the rivals, defenders refill */
  function tribesStep(dt) {
    for (const id of [1, 2, 3]) { const tr = S.tribes[id]; if (!tr || !tr.alive) continue; const T = W.TRIBES[id], R = D.RIVAL[id];
      tr.spawnT -= dt; if (tr.spawnT <= 0) { tr.spawnT = 45; defenders(id, false); }
      if (S.t >= tr.next) { tr.wave++; tr.next = S.t + R.every * rr(.85, 1.15) * (S.night > .5 ? .85 : 1); raid(id, tr.wave); } }
  }
  function raid(id, w) {
    const T = W.TRIBES[id], R = D.RIVAL[id], H = S.tribes[0].hall; if (!H) return;
    const list = []; for (let q = 0; q < 2 + Math.floor(w * .75); q++) list.push(R.mel); for (let q = 0; q < Math.floor((w + 1) / 2); q++) list.push(R.rng); if (w >= 3) for (let q = 0; q < Math.floor((w - 1) / 2); q++) list.push(R.pet);
    if (w % 4 === 0) list.push(R.boss); if (R.big && w >= 6) list.push(R.big); while (list.length > 18) list.splice(1, 1);
    const grp = { id, units: [], t: S.t }; let q = 0;
    for (const k of list) { const u = spawn(k, id, T.x + rr(-6, 6), T.z + 12 + rr(0, 6), { hx: T.x, hz: T.z, raid: grp, mult: k === R.boss ? .7 : 1 }); if (!u) continue; u.ord = { type: 'raid', x: H.x + rr(-4, 4), z: H.z + 8 }; u.ox = (q % 4 - 1.5) * 1.6; u.oz = Math.floor(q / 4) * 1.6; q++; grp.units.push(u); }
    if (grp.units.length) { sharePath(grp.units, H.x, H.z + 8); S.raids.push(grp); msg(R.th + ' ยกทัพมาบุก! (' + grp.units.length + ' ตัว)', '#ff8a6a', 8); if (window.DINO && DINO.horn) DINO.horn(); }
  }

  /* ---------- player commands */
  const CMD = {
    canPlace, place(k, x, z) {
      const B = D.BLD[k]; if (!B) return false; if (!afford(B.cost)) { msg('ของไม่พอ', '#ff9a8a', 2); return false; } if ((B.hall || 1) > hallLvl()) { msg('ต้องอัปหอหัวหน้าเป็นขั้น ' + B.hall, '#ff9a8a', 3); return false; }
      const c = canPlace(k, x, z); if (!c.ok) { msg(c.why, '#ff9a8a', 2); return false; } pay(B.cost);
      const spr = k === 'hut' ? pick(B.spr.filter(has).length ? B.spr.filter(has) : ['hut_a']) : null;
      const b = placeBld(k, 0, c.A.x, c.A.z, { built: false, spr: spr || undefined }); fx('fx_dust-puff', b.x, b.y, b.z, 1.4); assignBuilders(b); return b; },
    wallLine(x0, z0, x1, z1) { const n = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / W.GC)); let made = 0;
      for (let q = 0; q <= n; q++) { const x = lerp(x0, x1, q / n), z = lerp(z0, z1, q / n); if (!afford(D.BLD.wall.cost)) break; const c = canPlace('wall', x, z); if (!c.ok) continue; pay(D.BLD.wall.cost); const b = placeBld('wall', 0, c.A.x, c.A.z, { built: false }); made++; if (made % 3 === 1) assignBuilders(b, 1); }
      if (!made) msg('สร้างรั้วตรงนั้นไม่ได้', '#ff9a8a', 2); return made; },
    train(b, k) { const U = D.UNIT[k]; if (!U || b.build < 1) return false; if ((U.hall || 1) > hallLvl()) { msg('ต้องอัปหอหัวหน้าเป็นขั้น ' + U.hall, '#ff9a8a', 3); return false; }
      if (popUsed() + b.queue.length >= popCap()) { msg('ที่อยู่ไม่พอ สร้างบ้านเพิ่ม', '#ff9a8a', 3); return false; } if (!afford(U.cost)) { msg('ของไม่พอ', '#ff9a8a', 2); return false; }
      if (b.queue.length >= 5) return false; pay(U.cost); b.queue.push({ k, t: 0, need: U.time }); return true; },
    upgrade(b) { if (b.k !== 'hall' || b.lvl >= 3) return false; const c = D.BLD.hall.up[b.lvl]; if (!afford(c)) { msg('ของไม่พอ', '#ff9a8a', 2); return false; } pay(c); b.lvl++; b.max = D.BLD.hall.hp[b.lvl - 1]; b.hp = b.max; b.spr = bldSpr('hall', b.lvl); fx('fx_level-up', b.x, b.y, b.z, 2.4); msg('หอหัวหน้าขั้น ' + b.lvl + '! ปลดล็อกสิ่งก่อสร้างใหม่', '#ffe48a'); return true; },
    research(b, key) { const R = D.RESEARCH.find(r => r.k === key); if (!R || S.research[key] || b.rq || (R.need && !S.research[R.need])) return false; if (!afford(R.cost)) { msg('ของไม่พอ', '#ff9a8a', 2); return false; } pay(R.cost); b.rq = { k: key, t: 0, need: R.time }; return true; },
    army(x, z) { const list = soldiers(); if (!list.length) { msg('ยังไม่มีนักรบ', '#ff9a8a', 2); return; } list.forEach((u, q) => { u.ord = { type: 'amove', x, z }; u.ox = (q % 5 - 2) * 1.5; u.oz = Math.floor(q / 5) * 1.5; u.path = null; u.tgt = null; }); sharePath(list, x, z); S.armyMark = { x, z, t: S.t }; msg('ทัพ ' + list.length + ' ตัว ออกเดินทาง', '#ffe0a0', 2); },
    recall() { const h = S.tribes[0].hall; CMD.army(h.x, h.z + 12); },
    hero(on) { S.hero = on; if (S.chief && !S.chief.dead) { S.chief.path = null; S.chief.tgt = null; } for (const u of soldiers()) { if (on && S.follow) { u.ord = { type: 'follow' }; u.path = null; } else if (!on && u.ord.type === 'follow') u.ord = { type: 'hold', x: u.x, z: u.z }; } },
    heroIn(x, z) { HERO_IN.x = x; HERO_IN.z = z; }, skill,
    job(r, d) { S.jobs[r] = clamp(S.jobs[r] + d, 0, 40); for (const u of UNITS) if (isWorker(u) && !u.dead && u.job && S.jobs[u.job] < jobCount(u.job)) { u.job = null; u.node = null; } },
    pick(x, z) { let best = null, bd = 1e9; for (const b of BLDS) if (!b.dead && !b.deco) { const d = Math.max(Math.abs(b.x - x) - b.w, Math.abs(b.z - z) - b.d); if (d < .6 && d < bd) { bd = d; best = b; } } return best; },
    demolish(b) { if (b.tribe !== 0 || b === S.tribes[0].hall) return; const c = b.B && b.B.cost; if (c) for (const r in c) S.res[r] += Math.round(c[r] * .5 * (b.build >= 1 ? 1 : 1.6)); b.dead = true; freeCells(b); fx('fx_dust-puff', b.x, b.y, b.z, 2); },
  };
  const jobCount = r => UNITS.filter(u => isWorker(u) && !u.dead && u.job === r).length;
  function assignBuilders(b, n = 3) { const ws = UNITS.filter(u => isWorker(u) && !u.dead && !u.site).sort((a, c) => dist(a, b) - dist(c, b)).slice(0, n); for (const u of ws) { u.site = b; u.path = null; } }
  const afford = c => !c || Object.entries(c).every(([r, n]) => S.res[r] >= n);
  const pay = c => { if (c) for (const r in c) S.res[r] -= c[r]; };
  const hallLvl = () => (S.tribes[0] && S.tribes[0].hall ? S.tribes[0].hall.lvl : 1);
  function popCap() { let p = 0; for (const b of BLDS) if (b.tribe === 0 && !b.dead && b.build >= 1 && b.B) p += Array.isArray(b.B.pop) ? b.B.pop[b.lvl - 1] : (b.B.pop || 0); return p; }
  function popUsed() { let n = 0; for (const u of UNITS) if (!u.dead && u.tribe === 0 && u.k !== 'chief') n += u.st.big ? 3 : 1; return n; }
  const soldiers = () => UNITS.filter(u => !u.dead && u.tribe === 0 && !u.st.worker && u.k !== 'chief');

  /* ---------- buildings working */
  function bldStep(b, dt) {
    if (b.flash > 0) b.flash -= dt;
    if (b.dead || b.deco) return;
    if (b.build < 1) { if (b.tribe === 0 && !UNITS.some(u => u.site === b && !u.dead)) { b.helpT = (b.helpT || 0) + dt; if (b.helpT > 3) { b.helpT = 0; assignBuilders(b, 2); } } return; }
    if (b.queue.length) { const q = b.queue[0]; q.t += dt; if (q.t >= q.need) { b.queue.shift(); const u = spawn(q.k, b.tribe, b.x + rr(-1, 1), b.z + b.d * W.GC / 2 + 1.5); if (u) { fx('fx_level-up', u.x, u.y, u.z, .8);
      if (!u.st.worker) { if (S.hero && S.follow) u.ord = { type: 'follow' }; else { const rp = S.rally || { x: b.x + rr(-3, 3), z: b.z + b.d * W.GC / 2 + 5 }; u.ord = { type: 'hold', x: rp.x + rr(-2, 2), z: rp.z + rr(-2, 2) }; } } } } }
    if (b.rq) { b.rq.t += dt; if (b.rq.t >= b.rq.need) { const R = D.RESEARCH.find(r => r.k === b.rq.k); S.research[R.k] = true; if (R.atk) S.mods.atk += R.atk; if (R.hp) { S.mods.hp += R.hp; for (const u of UNITS) if (u.tribe === 0 && !u.dead) { u.max *= 1 + R.hp; u.hp *= 1 + R.hp; } } if (R.carry) S.mods.carry += R.carry; msg('วิจัยเสร็จ: ' + R.th, '#c8ffb0'); b.rq = null; } }
    if (b.k === 'hatchery' && b.tribe === 0) { if (!b.hatch && S.eggs.length) b.hatch = { bi: S.eggs.shift(), t: 0 }; if (b.hatch) { b.hatch.t += dt; if (b.hatch.t >= 40) { const k = D.EGG[b.hatch.bi]; const u = spawn(k, 0, b.x, b.z + 4, { tame: true }); if (u) { u.ord = { type: 'hold', x: u.x, z: u.z }; fx('fx_level-up', u.x, u.y, u.z, 1.4); msg('ไข่ฟักแล้ว! ได้' + D.TAME[k].th, '#ffe48a', 6); } b.hatch = null; } } }
    const sh = (b.B && b.B.shoot) || (b.k === 'tower' ? D.BLD.tower.shoot : null);
    if (sh && b.tribe >= 0) { b.shootT -= dt; if (b.shootT <= 0) { b.shootT = sh.cd; let best = null, bd = sh.rng; near(b.x, b.z, sh.rng, o => { if (hostile(b.tribe, o.tribe) && !(o.tribe < 0 && o.st.kind === 'herd' && !o.angry)) { const d = dist(b, o); if (d < bd) { bd = d; best = o; } } });
      if (best) { const fake = { x: b.x, z: b.z, y: b.y + (b.k === 'hall' ? 3.5 : 4.6), st: { proj: 'p_stone', rng: sh.rng }, tribe: b.tribe, t: 'b' }; PROJ.push({ x: b.x, y: fake.y, z: b.z, sx: b.x, sy: fake.y, sz: b.z, tx: best.x, ty: best.y + .9, tz: best.z, tgt: best, t: 0, dur: Math.max(.15, bd / 17), arc: bd * .1, spr: 'p_stone', dmg: sh.atk * (b.tribe === 0 ? 1 + S.mods.atk : 1 + .1 * (S.tribes[b.tribe] ? S.tribes[b.tribe].wave : 0)), from: null, aoe: 0, tribe: b.tribe }); } } }
    const au = b.B && b.B.aura; if (au && b.tribe === 0) { if (au.heal || au.hpr) near(b.x, b.z, au.r, o => { if (o.tribe === 0 && o.hp < o.max) o.hp = Math.min(o.max, o.hp + (au.heal || au.hpr) * dt); }); }
  }
  function auras() { const A = BLDS.filter(b => b.tribe === 0 && !b.dead && b.build >= 1 && b.B && b.B.aura); for (const u of UNITS) { if (u.tribe !== 0 || u.dead) continue; u.buffAtk = 0; u.buffSpd = 0; for (const b of A) { const au = b.B.aura; if (Math.hypot(u.x - b.x, u.z - b.z) < au.r) { u.buffAtk += au.atk || 0; u.buffSpd += au.spd || 0; } } } }

  /* ---------- one step */
  let auraT = 0;
  function step(dt) {
    if (!S.started || S.over === 'lose') return; S.t += dt; S.night = nightAt(S.t); S.day = 1 + Math.floor(S.t / DAY);
    rebuildGrid(); tribesStep(dt); for (let i = LATER.length - 1; i >= 0; i--) if (S.t >= LATER[i].t) { const f = LATER[i].fn; LATER.splice(i, 1); f(); } auraT -= dt; if (auraT <= 0) { auraT = .5; auras(); }
    for (const b of BLDS) bldStep(b, dt);
    for (let i = BLDS.length - 1; i >= 0; i--) if (BLDS[i].dead) BLDS.splice(i, 1);
    for (const u of UNITS) {
      if (u.dead) { u.deadT += dt; continue; }
      if (u.flash > 0) u.flash -= dt; u.cdT -= dt; u.at += dt;
      if (u.poison && u.poison.t > 0) { u.poison.t -= dt; u.hp -= u.poison.dps * dt; if (u.hp <= 0) { kill(u, null); continue; } }
      if (u.stun > 0) { u.stun -= dt; u.act = 'idle'; continue; }
      if (u.act === 'attack' || u.act === 'skill') { attackTick(u, dt); if (u.act === 'skill' && u.at >= u.atkT) u.act = 'idle'; const hero = u === S.chief && S.hero, mv = Math.hypot(HERO_IN.x, HERO_IN.z) > .15;
        if (hero && u.act === 'attack' && u.hitDone && mv) u.act = 'walk'; else if (u.act === 'attack' || u.act === 'skill') { if (hero && u.act === 'skill') heroThink(u, dt); u.y = W.h(u.x, u.z); continue; } }
      if (u === S.chief && S.hero) heroThink(u, dt);
      else if (u.tribe < 0 && u.tribe !== -3) beastThink(u, dt);
      else if (isWorker(u)) workerThink(u, dt);
      else soldierThink(u, dt);
      if (u.act === 'walk' && !u.path && !(u === S.chief && S.hero)) u.act = 'idle';
      separate(u, dt); u.y = u.fly ? W.h(u.x, u.z) + 2.4 + Math.sin(S.t * 2 + u.id) * .3 : W.h(u.x, u.z);
    }
    for (let i = UNITS.length - 1; i >= 0; i--) { const u = UNITS[i]; if (u.dead && u.deadT > 4) UNITS.splice(i, 1); }
    if (S.chief && S.chief.dead && S.chiefBack && S.t >= S.chiefBack) { const h = S.tribes[0].hall; const lv = S.chief.lvl, xp = S.chief.xp; S.chief = spawn('chief', 0, h.x, h.z + 8); S.chief.lvl = lv; S.chief.xp = xp; S.chief.max *= Math.pow(1.08, lv - 1); S.chief.hp = S.chief.max; S.chiefBack = 0; msg('หัวหน้ากลับมาแล้ว', '#c8ffb0'); }
    projStep(dt);
    for (let i = FXS.length - 1; i >= 0; i--) { FXS[i].t += dt; if (FXS[i].t >= FXS[i].dur) FXS.splice(i, 1); }
    for (let i = FLOAT.length - 1; i >= 0; i--) { FLOAT[i].t += dt; if (FLOAT[i].t > (FLOAT[i].big ? 1.8 : 1)) FLOAT.splice(i, 1); }
    for (const n of RESN) if (n.gone && S.t > n.regrow && W.OCC[n.cj * W.GN + n.ci] === -1 && !UNITS.some(u => !u.dead && Math.hypot(u.x - n.x, u.z - n.z) < 1.5)) { n.gone = false; n.stump = false; n.amt = n.max; n.busy = 0; W.OCC[n.cj * W.GN + n.ci] = -5; }
    for (const n of NESTS) if (!n.egg && S.t > n.regrow) n.egg = true;
    for (const g of S.raids) g.units = g.units.filter(u => !u.dead); S.raids = S.raids.filter(g => g.units.length);
    S.saveT += dt; if (S.saveT > 30) { S.saveT = 0; save(); }
  }
  const DAY = 360; function nightAt(t) { const p = (t % DAY) / DAY; return W.sstep(.62, .72, p) * (1 - W.sstep(.9, .98, p)); }

  /* ---------- drawing */
  function draw(now) {
    const ALPHA = { tint: null };
    for (const d of DECO) { if (d.loop == null) { const S0 = CARDS.sprite(d.spr); d.loop = S0 && S0.anims.loop ? CARDS.len(d.spr, 'loop') : 0; }
      if (d.loop) CARDS.put(d.spr, 'loop', 'se', Math.floor(now * 7 + d.x) % d.loop, d.x, d.y, d.z, d.flip < 0 ? { flip: -1 } : null); else CARDS.put(d.spr, 'stand', 'se', 0, d.x, d.y, d.z, d.flip < 0 ? { flip: -1 } : null);
      if (d.spr === 'vent' || d.spr === 'geyser') CARDS.glow(d.x, d.y + .4, d.z, d.spr === 'vent' ? 2.2 : 1.4, d.spr === 'vent' ? 0xff6a20 : 0xa0e0ff, .22 + .08 * Math.sin(now * 3 + d.x)); }
    for (const n of RESN) { if (n.gone) { if (n.stump) CARDS.put('stump', 'stand', 'se', 0, n.x, n.y, n.z, null); continue; } if (CARDS.put(n.spr, 'stand', 'se', 0, n.x, n.y, n.z, n.flip < 0 ? { flip: -1 } : null)) { const S0 = CARDS.sprite(n.spr); if (S0.long > 40) CARDS.blob(n.x + .3, n.y, n.z + .1, S0.long * W.TW * .28); } }
    for (const n of NESTS) { CARDS.put('nest', 'stand', 'se', 0, n.x, n.y, n.z, null); if (n.egg) { CARDS.put('egg', 'stand', 'se', 0, n.x, n.y + .2, n.z + .02, { flash: .25 + .25 * Math.sin(now * 4) }); CARDS.glow(n.x, n.y + .5, n.z, .9, 0xffe08a, .25 + .1 * Math.sin(now * 4)); } }
    for (const b of BLDS) {
      const S0 = CARDS.sprite(b.spr); if (!S0) continue; const loop = S0.anims.loop ? 'loop' : 'stand', fr = loop === 'loop' ? Math.floor(now * 8 + b.id) % CARDS.len(b.spr, 'loop') : 0;
      const o = { rise: b.build < 1 ? .12 + b.build * .88 : null, flash: b.flash > 0 ? .6 : 0, grey: b.tribe === -3 ? .7 : 0 };
      if (CARDS.put(b.spr, loop, 'se', fr, b.x, b.y, b.z, o)) CARDS.blob(b.x + .4, b.y, b.z + .2, Math.max(b.w, b.d) * W.GC * .52);
      if (/bonfire|shamanhut|hatchery|sk_hall|sk_tower|hall/.test(b.spr) && b.build >= 1) { const fl = .7 + .3 * Math.sin(now * 9 + b.id) * Math.sin(now * 5.3); const big = b.k === 'bonfire'; CARDS.glow(b.x, b.y + (big ? .6 : 2.5), b.z + .3, big ? 3.6 : 2.4, 0xff9a3a, (big ? .45 : .22) * fl * (.45 + S.night)); }
    }
    for (const u of UNITS) {
      let anim = u.act === 'walk' ? 'walk' : u.act === 'attack' ? 'attack' : u.act === 'work' ? 'work' : u.act === 'skill' ? 'skill' : 'stand', at = u.at;
      if (u.dead) { anim = 'death'; at = u.deadT; }
      let n = CARDS.len(u.spr, anim); if (!n) { anim = anim === 'work' || anim === 'skill' ? 'attack' : anim === 'death' ? 'stand' : 'stand'; n = CARDS.len(u.spr, anim) || 1; }
      if (anim === 'stand' && u.st.hero && CARDS.len(u.spr, 'idle')) { anim = 'idle'; n = CARDS.len(u.spr, 'idle'); }
      let fi; if (anim === 'walk') fi = Math.floor(now * 10 * Math.min(1.6, unitSpd(u) / 3.4) + u.id) % n; else if (anim === 'attack' || anim === 'skill') fi = Math.min(n - 1, Math.floor(at / (u.atkT || .6) * n)); else if (anim === 'death') fi = Math.min(n - 1, Math.floor(at * 9)); else if (anim === 'work') fi = Math.floor(now * 8 + u.id) % n; else if (anim === 'idle') fi = Math.floor(now * 7 + u.id) % n; else fi = 0;
      const dir = u.beast ? (u.fx < 0 ? 'sw' : 'se') : u.face;
      const o = { flash: u.flash > 0 ? .75 : 0, tint: u.dead && u.deadT > 2.5 ? [1, 1, 1] : null, grey: u.tribe === -3 ? .5 : 0 };
      if (u.dead && u.deadT > 3 && Math.floor(now * 12) % 2) continue;
      if (CARDS.put(u.spr, anim, dir, fi, u.x, u.y, u.z, o)) { CARDS.blob(u.x + .1, u.fly ? W.h(u.x, u.z) : u.y, u.z + .05, u.rad * (u.fly ? .8 : 1.15));
        if (u.carry && !u.dead) CARDS.put('l_' + u.carry.r, 'stand', 'se', 0, u.x, u.y + 1.55, u.z + .01, null);
        if (u.st.boss && !u.dead) CARDS.glow(u.x, u.y + .3, u.z, u.rad * 2.4, 0xff4030, .18); }
    }
    for (const p of PROJ) { const fl = p.dx < 0 ? -1 : 1; CARDS.put(p.spr, 'stand', 'se', 0, p.x, p.y, p.z, { flip: fl }); if (p.spr === 'p_fire') CARDS.glow(p.x, p.y, p.z, 1.1, 0xff8a2a, .5); if (p.spr === 'p_poison') CARDS.glow(p.x, p.y, p.z, .9, 0x60ff70, .4); }
    for (const f of FXS) { const fi = Math.min(f.n - 1, Math.floor(f.t / f.dur * f.n)); CARDS.put(f.spr, 'play', 'se', fi, f.x, f.y, f.z + .3, { scale: f.sc }); }
    /* lava + crater glow */
    const V = W.VOLC; CARDS.glow(V[0], W.h(V[0], V[1]) + 1, V[1], 30, 0xff5a1a, .18 + .05 * Math.sin(now * 1.3));
  }

  /* ---------- save / load (browser only; the world itself is made again from its seed) */
  const KEY = 'dino_save1';
  function save() { try { const o = { v: 1, t: S.t, res: S.res, jobs: S.jobs, research: S.research, eggs: S.eggs, mods: S.mods, unlocked: S.unlocked, kills: S.kills, quest: S.quest || 0, eggsGot: S.eggsGot || 0, day: S.day,
      tribes: Object.fromEntries(Object.entries(S.tribes).map(([k, v]) => [k, { alive: v.alive, wave: v.wave, next: v.next, hp: v.hall ? v.hall.hp : 0 }])),
      blds: BLDS.filter(b => b.tribe === 0 && !b.dead).map(b => [b.k, b.x, b.z, b.lvl, Math.round(b.hp), +b.build.toFixed(3), b.spr]),
      units: UNITS.filter(u => u.tribe === 0 && !u.dead).map(u => [u.k, +u.x.toFixed(1), +u.z.toFixed(1), Math.round(u.hp), u.lvl, u.xp, u.tame ? 1 : 0]),
      gone: RESN.map((n, i) => n.amt < n.max || n.gone ? [i, Math.round(n.amt), n.gone ? 1 : 0] : null).filter(Boolean), over: S.over };
    localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) { } }
  function hasSave() { try { return !!localStorage.getItem(KEY); } catch (e) { return false; } }
  function load() {
    let o; try { o = JSON.parse(localStorage.getItem(KEY)); } catch (e) { return false; } if (!o) return false;
    Object.assign(S, { t: o.t, res: o.res, jobs: o.jobs, research: o.research || {}, eggs: o.eggs || [], mods: o.mods || S.mods, unlocked: o.unlocked || {}, kills: o.kills || 0, quest: o.quest || 0, eggsGot: o.eggsGot || 0 });
    for (const b of BLDS.filter(b => b.tribe === 0)) { b.dead = true; freeCells(b); } for (let i = BLDS.length - 1; i >= 0; i--) if (BLDS[i].dead) BLDS.splice(i, 1);
    for (let i = UNITS.length - 1; i >= 0; i--) if (UNITS[i].tribe === 0) UNITS.splice(i, 1);
    for (const [k, x, z, lvl, hp, build, spr] of o.blds) { const b = placeBld(k, 0, x, z, { lvl, spr, built: build >= 1 }); b.hp = hp; b.build = build; if (k === 'hall') { S.tribes[0].hall = b; b.max = D.BLD.hall.hp[lvl - 1]; b.spr = bldSpr('hall', lvl); } }
    for (const [k, x, z, hp, lvl, xp, tame] of o.units) { const u = spawn(k, 0, x, z, { tame: !!tame }); if (!u) continue; u.hp = hp; u.lvl = lvl || 1; u.xp = xp || 0; if (k === 'chief') { S.chief = u; u.max *= Math.pow(1.08, u.lvl - 1); } }
    for (const [i, amt, gone] of o.gone) { const n = RESN[i]; if (!n) continue; n.amt = amt; if (gone) depleted(n); }
    for (const id of [1, 2, 3]) { const s = o.tribes[id], tr = S.tribes[id]; if (!s || !tr) continue; tr.wave = s.wave; tr.next = s.next; if (!s.alive) { tr.hall.hp = 1; kill(tr.hall, null); tr.alive = false; } else tr.hall.hp = s.hp || tr.hall.hp; }
    if (!S.chief) { const h = S.tribes[0].hall; S.chief = spawn('chief', 0, h.x, h.z + 8); }
    return true;
  }
  function wipe() { try { localStorage.removeItem(KEY); } catch (e) { } }

  function init() { populate(); for (const T of W.TRIBES) village(T); msg('สร้างเผ่าให้แข็งแกร่ง แล้วล้มอีก 3 เผ่า!', '#ffe48a', 8); }
  return { S, UNITS, BLDS, RESN, DECO, PROJ, FXS, FLOAT, NESTS, init, step, draw, CMD, save, load, hasSave, wipe, popCap, popUsed, soldiers, hallLvl, afford, spawn, raid, nightAt, statsOf };
})();
