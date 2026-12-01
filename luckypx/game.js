// luckypx.html game logic: two boards (ours below, the bot partner's above), monsters loop the road round each board,
// units in 6 x 3 cells (up to 3 of one kind share a cell), waves on a clock, a boss every 10th wave, lost at 100 on the field.
// No drawing here: the view (luckypx/view.js) reads G and the boards. Positions are in art pixels (ap).
'use strict';
let SEED = 1;
function R() { SEED = (SEED + 0x6D2B79F5) | 0; let t = Math.imul(SEED ^ (SEED >>> 15), 1 | SEED); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const pick = a => a[Math.floor(R() * a.length)];
const KINDS_BY_TIER = [[], [], [], [], []];
for (const k in UD) { UD[k].k = k; }

let PACK = null;   // art/luckypx/pack.json (set by the view before newGame)
const G = { mode: 'title', t: 0, wave: 0, waveT: 0, waveDur: 1, phase: 'prep', boards: [], ev: [], q: [], auto: false, result: null, uid: 1, stats: {} };

function initData(pack) {
  PACK = pack;
  for (const k in UD) { const t = TIDX[pack.units[k].tier]; UD[k].tier = t; KINDS_BY_TIER[t].push(k); }
}

// ---------- layout shared by the view and the headless sim ----------
function layout(W, H) {
  const rw = 30, cw = clamp(Math.floor((W - 2 * rw - 6) / 6), 44, 58), TB = 40, BPmin = 132;
  const ch = clamp(Math.floor((H - TB - BPmin - 30 - 4 * rw) / 6), 40, 64);
  const bw = 6 * cw + 2 * rw, bh = 3 * ch + 2 * rw;
  const extra = Math.max(0, H - (TB + BPmin + 30 + 2 * bh));
  const eTop = Math.floor(extra * 0.2), eMid = Math.floor(extra * 0.3);
  const yB = TB + 6 + eTop, mid = 18 + eMid, yA = yB + bh + mid;
  const BP = H - (yA + bh + 6);
  return { W, H, rw, cw, ch, bw, bh, bx: Math.floor((W - bw) / 2), yA, yB, TB, BP, bpY: H - BP, mid };
}
function setGeom(B, x0, y0, L) {
  const { rw, cw, ch } = L;
  Object.assign(B, { x0, y0, rw, cw, ch, gx: x0 + rw, gy: y0 + rw, gw: 6 * cw, gh: 3 * ch, bw: L.bw, bh: L.bh });
  B.p0x = x0 + rw / 2; B.p0y = y0 + rw / 2 + 3; B.p1x = x0 + rw + B.gw + rw / 2; B.p1y = y0 + rw + B.gh + rw / 2 + 3;
  B.pa = B.p1x - B.p0x; B.pb = B.p1y - B.p0y; B.L = 2 * (B.pa + B.pb);
  for (let i = 0; i < 18; i++) placeCell(B, i);
}
function cellFoot(B, i) { const c = i % 6, r = (i / 6) | 0; return [B.gx + c * B.cw + B.cw / 2, B.gy + r * B.ch + B.ch - 9]; }
const SLOTS = [[[0, 0]], [[-8, -3], [8, 2]], [[-10, -6], [10, -6], [0, 3]]];
function placeCell(B, i) {
  const cell = B.cells[i]; if (!cell) return; const [fx, fy] = cellFoot(B, i), n = cell.us.length;
  cell.us.forEach((u, j) => { const o = SLOTS[n - 1][j]; u.cell = i; u.x = fx + o[0]; u.y = fy + o[1]; if (u.dx == null) { u.dx = u.x; u.dy = u.y; } });
}
function pathPos(B, d) {
  let p = ((d % B.L) + B.L) % B.L;
  if (p < B.pa) return [B.p0x + p, B.p0y, 1];
  p -= B.pa; if (p < B.pb) return [B.p1x, B.p0y + p, 0];
  p -= B.pb; if (p < B.pa) return [B.p1x - p, B.p1y, -1];
  p -= B.pa; return [B.p0x, B.p1y - p, 0];
}

// ---------- boards ----------
function mkBoard(me) {
  return { me, bot: !me, cells: Array.from({ length: 18 }, () => ({ k: null, us: [] })), mons: [], shots: [], fx: [], pools: [], warns: [], clones: [], nums: [], parts: [],
    coins: ECO.startCoins, stones: ECO.startStones, sumN: 0, enh: [0, 0, 0, 0, 0], limitBonus: 0, shields: 0, relief: [], shellT: 0, kills: 0, dmgBy: {},
    down: false, spawnLeft: 0, spawnCD: 0, spawnInt: 0.5, eliteQ: null, boss: null, botT: 0, made: { mythic: 0, legend: 0 },
    bn: { dm: 0, as: 0, crit: 0, mana: 0, luck: 0, int: 0, intMax: 0, stw: 0, stAcc: 0, myth: 0, ultSp: 0 }, boons: [] };
}
function newGame(opt = {}) {
  SEED = opt.seed != null ? opt.seed : (Date.now() & 0xffffff); MAP = MAPS[opt.map | 0] || MAPS[0]; if (typeof LOOK2D !== 'undefined' && LOOK2D && MAP.d2) MAP = Object.assign({}, MAP, MAP.d2); MAP.idx = MAPS.findIndex(m => m.id === MAP.id);
  Object.assign(G, { mode: 'play', t: 0, wave: 0, waveT: PREP_T, waveDur: PREP_T, phase: 'prep', ev: [], q: [], result: null, uid: 1, auto: !!opt.auto, cut: null, flash: 0, pick: null,
    stats: { summons: 0, merges: 0, mythics: 0, ults: 0, bossKills: 0, boons: 0 } });
  const A = mkBoard(true), B = mkBoard(false);
  G.boards = [A, B];
  const L = opt.L || layout(390, 844); G.L = L;
  setGeom(A, L.bx, L.yA, L); setGeom(B, L.bx, L.yB, L);
  if (opt.hard) for (const b of G.boards) b.hard = 1;
}
function regeom(L) { G.L = L; if (G.boards.length) { setGeom(G.boards[0], L.bx, L.yA, L); setGeom(G.boards[1], L.bx, L.yB, L); } }
const units = B => { const a = []; for (const c of B.cells) for (const u of c.us) a.push(u); return a; };
const pop = B => { let n = 0; for (const c of B.cells) n += c.us.length; return n; };
const alive = B => { let n = 0; for (const m of B.mons) if (!m.dead) n++; return n; };
function relief(B) { let r = B.shields; for (const x of B.relief) r += x.n; return r; }
function count(B) { return B.shellT > 0 ? 0 : Math.max(0, alive(B) - relief(B)); }
const limit = B => LIMIT + B.limitBonus;
const sumCost = B => ECO.sumBase + Math.floor(ECO.sumStep * B.sumN);
const has = (B, k) => B.cells.some(c => c.k === k);
const ev = (t, B, o = {}) => { if (B.me || o.both) G.ev.push(Object.assign({ t, B }, o)); };

function mkUnit(k) {
  const d = UD[k];
  return { id: G.uid++, k, d, tier: d.tier, cd: R() * 0.4, an: -1, tgt: null, hitDone: false, mana: 0, ult: d.ult ? d.ult * 0.55 : 0, cnt: 0, stun: 0, vAn: -1,
    haste: 0, mir: 0, frenzy: 0, chan: 0, chanT: 0, t1: R() * 2, face: 1, sp: 0.35, skAn: -1, bf: { as: 1, dm: 1, crit: 0, mana: 1 }, dx: null, dy: null };
}
function addUnit(B, k, prefer) {
  const t = UD[k].tier;
  let ci = -1;
  if (t < 4) ci = B.cells.findIndex(c => c.k === k && c.us.length < 3);
  if (ci < 0 && prefer != null && !B.cells[prefer].k) ci = prefer;
  if (ci < 0) { const order = placeOrder(UD[k]); ci = order.find(i => !B.cells[i].k); if (ci == null) ci = -1; }
  if (ci < 0) return null;
  const c = B.cells[ci], u = mkUnit(k); c.k = k; c.us.push(u);
  placeCell(B, ci);
  const [fx, fy] = cellFoot(B, ci); u.dx = fx; u.dy = fy - 16;
  B.fx.push({ fx: t >= 3 ? 'pvfx:ui/level-up' : 'pvfx:arcane/teleport-in', x: fx, y: fy + 2, t: 0, sk: t >= 3 ? 'vfx_ascend' : 'vfx_summon', sks: t >= 3 ? 0.92 : 0.68, dur: t >= 3 ? 0.9 : 0.68, noShake: 1 });
  if (t >= 3) B.made.legend++;
  return u;
}
// new units sit where they work: melee next to the road (top / bottom rows), shooters in the middle row
const COLS = [2, 3, 1, 4, 0, 5], ORD = {};
function placeOrder(d) {
  const near = d.atk === 'shot' || d.atk === 'lob' ? [1, 0, 2] : [2, 0, 1];
  const key = near.join(''); if (!ORD[key]) { ORD[key] = []; for (const r of near) for (const c of COLS) ORD[key].push(r * 6 + c); }
  return ORD[key];
}
function removeUnit(B, ci) {
  const c = B.cells[ci]; const u = c.us.pop(); if (!c.us.length) c.k = null; placeCell(B, ci); return u;
}
function rollTier(B) {
  const o = ECO.odds[B.enh[4]]; let r = R() * 100, t = 0;
  for (; t < 3; t++) { if (r < o[t]) break; r -= o[t]; }
  let fen = 0; for (const c of B.cells) if (c.k === 'fennec') fen += c.us.length;
  if (t < 3 && R() < Math.min(0.15, fen * 0.05) + B.bn.luck) t++;
  return t;
}
function summon(B) {
  if (B.down) return 'down';
  if (pop(B) >= ECO.popCap) return 'full';
  const cost = sumCost(B); if (B.coins < cost) return 'coins';
  const t = rollTier(B), k = pick(KINDS_BY_TIER[t]);
  if (!B.cells.some(c => !c.k) && !B.cells.some(c => c.k === k && c.us.length < 3)) return 'cells';
  B.coins -= cost; B.sumN++; if (B.me) G.stats.summons++;
  const u = addUnit(B, k);
  ev('summon', B, { k, tier: t, cell: u.cell });
  return 'ok';
}
function canMerge(B, ci) { const c = B.cells[ci]; return c.k && c.us.length === 3 && UD[c.k].tier < 3; }
function merge(B, ci) {
  if (!canMerge(B, ci)) return null;
  const c = B.cells[ci], t = UD[c.k].tier + 1; c.us.length = 0; c.k = null;
  const k = pick(KINDS_BY_TIER[t]); const u = addUnit(B, k, ci);
  const [fx, fy] = cellFoot(B, u.cell); B.fx.push({ fx: 'pvfx:explosions/arcane-burst', x: fx, y: fy + 2, t: 0, sk: t >= 3 ? 'vfx_ascend' : 'vfx_summon', sks: 0.88, dur: 0.85, noShake: 1 });
  if (B.me) G.stats.merges++;
  ev('merge', B, { k, tier: t, cell: u.cell });
  return u;
}
function recipeState(B, k) { return RECIPES[k].map(x => has(B, x)); }
function canMythic(B, k) { return RECIPES[k].every(x => has(B, x)) && (B.cells.some(c => !c.k) || RECIPES[k].some(x => B.cells.find(c => c.k === x).us.length === 1)); }
function makeMythic(B, k) {
  if (!canMythic(B, k)) return null;
  let prefer = null;
  for (const x of RECIPES[k]) { const ci = B.cells.findIndex(c => c.k === x); removeUnit(B, ci); if (prefer == null && !B.cells[ci].k) prefer = ci; }
  const u = addUnit(B, k, prefer);
  const [fx, fy] = cellFoot(B, u.cell); B.fx.push({ fx: 'pvfx:holy/holy-smite', x: fx, y: fy + 4, t: 0, sk: 'vfx_ascend', sks: 1.35, dur: 1.2 });
  if (B.me) G.stats.mythics++;
  B.made.mythic++;
  ev('mythic', B, { k, tier: 4, cell: u.cell });
  return u;
}
function gamble(B, i) {
  const g = ECO.gamble[i]; if (B.stones < g.cost) return 'stones';
  if (!B.cells.some(c => !c.k)) return 'cells';
  if (pop(B) >= ECO.popCap) return 'full';
  B.stones -= g.cost;
  if (R() < g.p) { const k = pick(KINDS_BY_TIER[g.tier]); const u = addUnit(B, k); ev('gamble', B, { ok: true, k, tier: g.tier, i, cell: u.cell }); return 'ok'; }
  ev('gamble', B, { ok: false, i }); return 'miss';
}
function sell(B, ci) {
  const c = B.cells[ci]; if (!c.k) return null; const t = UD[c.k].tier; if (t >= 4) return 'mythic';
  const k = c.k; removeUnit(B, ci); B.coins += ECO.sell[t]; B.stones += ECO.sellStones[t];
  ev('sell', B, { k, tier: t }); return 'ok';
}
function enhCost(B, r) { return ENH[r].cost(B.enh[r]); }
function enhance(B, r) {
  const e = ENH[r]; if (B.enh[r] >= e.max) return 'max';
  const cost = enhCost(B, r);
  if (e.cur === 'coin') { if (B.coins < cost) return 'coins'; B.coins -= cost; } else { if (B.stones < cost) return 'stones'; B.stones -= cost; }
  B.enh[r]++; ev('enh', B, { r }); return 'ok';
}
function swapCells(B, i, j) {
  if (i === j) return; const a = B.cells[i], b = B.cells[j];
  B.cells[i] = b; B.cells[j] = a; placeCell(B, i); placeCell(B, j);
}
const enhMul = (B, t) => 1 + 0.1 * B.enh[t <= 1 ? 0 : t - 1];

// ---------- waves ----------
function startWave(w) {
  G.wave = w; const s = waveSpec(w); G.spec = s;
  G.phase = s.boss ? 'boss' : 'wave'; G.waveT = G.waveDur = s.boss ? BOSS_T : WAVE_T;
  for (const B of G.boards) {
    if (B.down) continue;
    if (w > 1) { // reward cards: interest on the coins kept, the stone mine
      if (B.bn.int > 0) { const n = Math.min(B.bn.intMax, Math.floor(B.coins * B.bn.int)); if (n > 0) { B.coins += n; ev('interest', B, { n }); } }
      if (B.bn.stw > 0) { B.bn.stAcc += B.bn.stw; const n = Math.floor(B.bn.stAcc + 1e-6); if (n > 0) { B.bn.stAcc -= n; B.stones += n; } }
      B.coins += ECO.waveBonus(w);
    }
    for (const c of B.cells) for (const u of c.us) { u.frenzy = 0; if (u.k === 'turtle') B.stones += 1; }
    B.spawnLeft = s.n; B.spawnCD = 0.3; B.spawnInt = Math.min(0.6, 11 / Math.max(1, s.n));
    B.eliteQ = s.elite ? 2.5 : null; B.boss = null;
    if (s.boss) { B.boss = spawnMob(B, s.boss.k, s.bossHp, { boss: true, spd: 17, armor: 0.3, val: 80 }); B.boss.th = s.boss.th; }
  }
  ev('wave', G.boards[0], { w, boss: !!s.boss, elite: !!s.elite });
}
function spawnMob(B, k, hp, o = {}) {
  const sp = PACK.mobs[k], s = G.spec;
  const m = { id: G.uid++, k, sp, hp, mhp: hp, dist: 0, x: B.p0x, y: B.p0y, face: 1, spd: o.spd || s.spd * (0.92 + R() * 0.16), armor: o.armor != null ? o.armor : s.armor,
    boss: !!o.boss, elite: !!o.elite, val: o.val || ECO.kill(G.wave), at: R(), dead: false, dy: 0, stun: 0, cck: '', slowT: 0, slowV: 0, poi: 0, poiT: 0, poiD: 0,
    burnT: 0, burnD: 0, burnSrc: null, poiSrc: null, shredT: 0, shredV: 0, crack: 0, markT: 0, iron: false, confT: 0, flash: 0, heavy: false, dotT: R() * 0.5, roarT: 8 };
  B.mons.push(m); return m;
}
function step(dt) {
  if (G.mode !== 'play' || G.pick) return;   // the game waits while the player picks a reward card
  G.t += dt; G.waveT -= dt; if (G.flash > 0) G.flash -= dt;
  if (G.phase === 'prep') { if (G.waveT <= 0) startWave(1); }
  else {
    const A = G.boards[0], s = G.spec;
    if (s.boss) {
      const done = G.boards.every(B => B.down || (B.boss && B.boss.dead));
      if (done && G.waveT > 2.5) G.waveT = 2.5;
    }
    if (G.waveT <= 0) {
      if (s.boss && A.boss && !A.boss.dead) return lose('boss');
      for (const B of G.boards) if (!B.me && s.boss && B.boss && !B.boss.dead) { B.boss.dead = true; B.boss.dy = 0; B.coins = Math.floor(B.coins * 0.6); }
      if (G.wave >= WAVES) return win();
      startWave(G.wave + 1);
    }
  }
  for (let i = G.q.length - 1; i >= 0; i--) { const e = G.q[i]; e.t -= dt; if (e.t <= 0) { G.q.splice(i, 1); if (!e.B.down || e.any) e.fn(); } }
  for (const B of G.boards) boardStep(B, dt);
  const A = G.boards[0];
  if (count(A) >= limit(A)) return lose('count');
  const P = G.boards[1]; if (!P.down && count(P) >= limit(P)) { P.down = true; ev('partnerDown', A, {}); }
}
function lose(why) { G.mode = 'over'; G.result = { win: false, why, wave: G.wave, t: G.t }; ev('over', G.boards[0], G.result); }
function win() { G.mode = 'over'; G.result = { win: true, wave: G.wave, t: G.t }; ev('over', G.boards[0], G.result); }
function later(B, t, fn, any) { G.q.push({ B, t, fn, any }); }

// ---------- per board ----------
function boardStep(B, dt) {
  if (B.down) { for (const m of B.mons) m.at += dt; return; }
  if (G.phase !== 'prep') {
    if (B.spawnLeft > 0) { B.spawnCD -= dt; if (B.spawnCD <= 0) { B.spawnCD += B.spawnInt; B.spawnLeft--; spawnMob(B, pick(G.spec.zone), G.spec.hp); } }
    if (B.eliteQ != null) { B.eliteQ -= dt; if (B.eliteQ <= 0) { B.eliteQ = null; const e = spawnMob(B, G.spec.elite, G.spec.eliteHp, { elite: true, spd: 24, armor: 0.25, val: 25 }); e.th = MOB_TH[G.spec.elite]; ev('elite', B, {}); } }
  }
  for (let i = B.relief.length - 1; i >= 0; i--) { B.relief[i].t -= dt; if (B.relief[i].t <= 0) B.relief.splice(i, 1); }
  if (B.shellT > 0) B.shellT -= dt;
  monStep(B, dt);
  auras(B);
  for (const c of B.cells) for (const u of c.us) unitStep(B, u, dt);
  for (let i = B.clones.length - 1; i >= 0; i--) { const u = B.clones[i]; u.life -= dt; if (u.life <= 0) { B.clones.splice(i, 1); B.fx.push({ fx: 'pvfx:smoke/dust-puff', x: u.x, y: u.y, t: 0 }); continue; } unitStep(B, u, dt); }
  shotStep(B, dt); poolStep(B, dt); warnStep(B, dt);
  for (let i = B.fx.length - 1; i >= 0; i--) { const f = B.fx[i]; f.t += dt; const F = PACK.fx[f.fx]; const T = f.dur || (F ? F.r.length * F.ms / 1000 : 0.3); if (f.t >= T) B.fx.splice(i, 1); }
  for (let i = B.parts.length - 1; i >= 0; i--) { const p = B.parts[i]; p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += (p.g || 0) * dt; if (p.t >= p.T) B.parts.splice(i, 1); }
  for (let i = B.nums.length - 1; i >= 0; i--) { const n = B.nums[i]; n.t += dt; if (n.t > 0.8) B.nums.splice(i, 1); }
  if (B.bot || (B.me && G.auto)) { B.botT -= dt; if (B.botT <= 0) { B.botT = 0.35 + R() * 0.3; botThink(B); } }
}
function monStep(B, dt) {
  let hasEle = null;
  for (const c of B.cells) if (c.k === 'elephant') hasEle = c.us;
  for (let i = B.mons.length - 1; i >= 0; i--) {
    const m = B.mons[i]; m.at += dt;
    if (m.dead) { m.dy += dt; if (m.dy > 0.6) B.mons.splice(i, 1); continue; }
    if (m.flash > 0) m.flash -= dt;
    if (m.markT > 0) m.markT -= dt; if (m.shredT > 0) m.shredT -= dt; if (m.slowT > 0) m.slowT -= dt;
    // damage over time every 0.5 s
    m.dotT -= dt;
    if (m.dotT <= 0) {
      m.dotT += 0.5;
      if (m.poiT > 0 && m.poi > 0) { m.poiT -= 0.5; hurt(B, m, m.poi * m.poiD * 0.5, m.poiSrc, { dot: 1 }); if (m.poiT <= 0) m.poi = 0; }
      if (!m.dead && m.burnT > 0) { m.burnT -= 0.5; hurt(B, m, m.burnD * 0.5, m.burnSrc, { dot: 1 }); }
      if (m.dead) continue;
    }
    if (m.stun > 0) { m.stun -= dt; continue; }
    let v = m.spd * (m.slowT > 0 ? 1 - m.slowV : 1);
    m.heavy = false;
    if (m.boss && hasEle) for (const u of hasEle) if (d2(u, m) < u.d.rg * u.d.rg) { v *= 0.75; m.heavy = true; break; }
    if (m.confT > 0) { m.confT -= dt; v = -v * 0.8; }
    m.dist = Math.max(0, m.dist + v * dt);
    const p = pathPos(B, m.dist); m.x = p[0]; m.y = p[1]; if (p[2]) m.face = m.confT > 0 ? -p[2] : p[2];
    if (m.boss) { m.roarT -= dt; if (m.roarT <= 0) { m.roarT = 11; bossRoar(B, m); } }
  }
}
function bossRoar(B, m) {
  const cells = []; B.cells.forEach((c, i) => { if (c.k) { const [x, y] = cellFoot(B, i); if ((x - m.x) ** 2 + (y - m.y) ** 2 < 170 * 170) cells.push([x, y]); } });
  if (!cells.length) return; const [x, y] = pick(cells);
  B.warns.push({ x, y: y - 6, r: 38, t: 0, T: 1.3, kind: 'roar', fn: () => {
    for (const u of units(B)) if ((u.x - x) ** 2 + (u.y - y) ** 2 < 42 * 42) { if (u.k === 'dragon') { B.fx.push({ fx: 'pvfx:holy/shield-bubble', x: u.x, y: u.y + 4, t: 0, dur: 0.8 }); continue; } u.stun = 2.5; u.an = -1; }
    B.fx.push({ fx: 'pvfx:impacts/ground-slam', x, y, t: 0 }); ev('roar', B, {});
  } });
}
const d2 = (a, b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
function auras(B) {
  const us = units(B);
  for (const u of us) { u.bf.as = (u.haste > 0 ? 1.15 : 1) * (1 + 0.05 * u.frenzy) * (1 + B.bn.as); u.bf.dm = 1; u.bf.crit = 0; u.bf.mana = 1; }
  for (const a of us) {
    if (a.k === 'fennec') for (const u of us) if (d2(a, u) < a.d.rg * a.d.rg) { u.bf.as *= 1.2; u.bf.crit += 0.1; }
    if (a.k === 'bear') for (const u of us) if (u !== a && d2(a, u) < a.d.rg * a.d.rg) u.bf.mana *= 1.1;
    if (a.k === 'bear' && G.phase !== 'prep' && G.waveT < G.waveDur * 0.3) a.bf.dm *= 1.4;
    if (a.k === 'elephant') { const c0 = a.cell % 6, r0 = (a.cell / 6) | 0; for (const u of us) { const c = u.cell % 6, r = (u.cell / 6) | 0; if (u.cell !== a.cell && Math.abs(c - c0) <= 1 && Math.abs(r - r0) <= 1) u.bf.dm *= 1.15; } }
  }
}
function inRange(B, u, rg) {
  const r2 = rg * rg, out = [];
  for (const m of B.mons) if (!m.dead && d2(u, m) <= r2) out.push(m);
  return out;
}
function pickTarget(B, u, rg) {
  rg = rg || u.d.rg; const r2 = rg * rg; let best = null;
  for (const m of B.mons) if (!m.dead && d2(u, m) <= r2 && (!best || m.dist > best.dist)) best = m;
  return best;
}
function strongest(B, u, rg) { let best = null; for (const m of inRange(B, u, rg || u.d.rg)) if (!best || (m.boss && !best.boss) || (m.boss === best.boss && m.hp > best.hp)) best = m; return best; }
function densest(list) { let best = null, bn = -1; for (const m of list) { let n = 0; for (const o of list) if (d2(m, o) < 36 * 36) n++; if (n > bn) { bn = n; best = m; } } return best; }
function near(B, x, y, r) { const out = []; for (const m of B.mons) if (!m.dead && (m.x - x) ** 2 + (m.y - y) ** 2 <= r * r) out.push(m); return out; }

const boonMul = (B, t) => (1 + B.bn.dm) * (t === 4 ? 1 + B.bn.myth : 1);   // reward cards: whole army / mythics
function unitDmg(B, u) { return BASE_DMG[u.tier] * u.d.dm * enhMul(B, u.tier) * boonMul(B, u.tier) * u.bf.dm * (u.ghost ? u.gm : 1); }
function unitStep(B, u, dt) {
  if (u.sp > 0) u.sp -= dt;
  if (u.castT > 0) u.castT -= dt;
  if (u.skAn >= 0) { u.skAn += dt; if (u.skAn > SKA) u.skAn = -1; }
  if (u.vAn >= 0) { u.vAn += dt; if (u.vAn > 0.5 || u.an >= 0) u.vAn = -1; }
  if (u.haste > 0) u.haste -= dt;
  if (u.stun > 0) { u.stun -= dt; return; }
  const d = u.d; u.cd -= dt;
  if (!u.ghost) timers(B, u, dt);
  if (u.chan > 0) { channel(B, u, dt); }
  if (u.an >= 0) {
    u.an += dt;
    if (!u.hitDone && u.an >= u.hitAt) { u.hitDone = true; doHit(B, u); }
    if (u.an >= u.anDur) u.an = -1;
  } else if (u.cd <= 0) {
    const t = pickTarget(B, u);
    if (t) {
      const per = 1 / (d.as * u.bf.as); u.tgt = t; u.an = 0; u.hitDone = false; u.anDur = Math.min(0.66, per * 0.92); u.hitAt = u.anDur * hitFrac(u.k); u.cd = per;
      if (Math.abs(t.x - u.x) > 3) u.face = t.x < u.x ? -1 : 1;
    } else u.cd = 0.12;
  }
}
const HITF = {};
function hitFrac(k) {
  if (HITF[k] == null) { const f = PACK.units[k].f.filter(n => n >= 4); const i = f.findIndex(n => n >= 9); HITF[k] = (Math.max(0, i) + 0.5) / f.length; }
  return HITF[k];
}
function roll(B, u, m) {
  let d = unitDmg(B, u), crit = false;
  let cc = 0.05 + u.bf.crit + B.bn.crit, cm = 1.8;
  if (u.k === 'snowleopard') { cc += 0.3; cm = 2.5; }
  if (R() < cc) { d *= cm; crit = true; }
  if (u.k === 'shark' && m.hp < m.mhp * 0.5) d *= 1.5;
  if (u.k === 'whitetiger') { if (m.elite) d *= 2; else if (m.boss) d *= 1.5; }
  return { d, crit };
}
function doHit(B, u) {
  let t = u.tgt; const d = u.d;
  if (!t || t.dead || d2(u, t) > (d.rg * 1.2) ** 2) t = pickTarget(B, u);
  if (!t) return;
  u.cnt++;
  if (Math.abs(t.x - u.x) > 3) u.face = t.x < u.x ? -1 : 1;
  const sx = u.x + u.face * 12, sy = u.y - 24;
  if (d.atk === 'melee') {
    const r = hitOne(B, u, t, true); slashFx(B, u, t); hitFx(B, u, t.x, t.y - t.sp.hgt * 0.45, r.crit, t.boss);
    if (u.k === 'monkey') { const dm = unitDmg(B, u) * 0.6; for (const m of near(B, t.x, t.y, 28)) if (m !== t) hurt(B, m, dm, u); }
    if (u.k === 'mantis' && u.mir > 0) { u.mir--; const o = inRange(B, u, d.rg).find(m => m !== t); if (o) { hitOne(B, u, o, false); slashFx(B, u, o); } }
  } else if (d.atk === 'shot') {
    if (u.k === 'fox' && u.cnt % 4 === 0) { pierce(B, u, t); powerUp(u, 0.35); }
    else B.shots.push({ x: sx, y: sy, m: t, tx: t.x, ty: t.y - 10, pj: d.pj, u, spd: d.pj === 'foxfire' ? 170 : 240, bounce: u.k === 'owl' ? 3 : 0, hit: [], mul: 1, t: 0 });
  } else if (d.atk === 'lob') {
    const big = u.k === 'otter' && u.cnt % 5 === 0; if (big) powerUp(u, 0.4);
    B.shots.push({ x: sx, y: sy, sx, sy, m: t, tx: t.x, ty: t.y - 4, pj: d.pj, u, lob: true, T: 0.42, t: 0, big, mul: 1 });
  } else if (d.atk === 'line') {
    lineHit(B, u, t, 1, u.k === 'dragon' ? 'fire' : 'water'); hitFx(B, u, t.x, t.y - t.sp.hgt * 0.45, false, t.boss);
    if (u.k === 'dragon') pool(B, { kind: 'fire', x: t.x, y: t.y, r: 16, T: 3, dps: unitDmg(B, u) * 0.25, u });
  } else if (d.atk === 'cone') {
    const ang = Math.atan2(t.y - u.y, t.x - u.x);
    for (const m of inRange(B, u, d.rg)) { let a = Math.atan2(m.y - u.y, m.x - u.x) - ang; a = Math.atan2(Math.sin(a), Math.cos(a)); if (Math.abs(a) < 0.9) hitOne(B, u, m, m === t); }
    hitFx(B, u, t.x, t.y - t.sp.hgt * 0.45, false, t.boss);
    B.fx.push({ code: 'crescent', x: u.x, y: u.y - 14, ang, r: Math.min(d.rg, Math.sqrt(d2(u, t)) + 8), t: 0, dur: 0.22, col: '#e8f6ff' });
  } else if (d.atk === 'area') {
    for (const m of near(B, t.x, t.y, d.r)) hitOne(B, u, m, m === t);
    hitFx(B, u, t.x, t.y - t.sp.hgt * 0.3, false, t.boss);
    B.fx.push(u.k === 'elephant' ? { fx: 'pvfx:smoke/dust-puff', x: t.x, y: t.y + 2, t: 0 } : { fx: 'pvfx:impacts/punch-hit', x: t.x, y: t.y - 12, t: 0, flip: u.face < 0 });
  }
  addMana(B, u);
}
function addMana(B, u) {
  if (u.ghost || !u.d.sk.some(s => s.t === 'M')) return;
  u.mana += 10 * u.bf.mana * (1 + B.bn.mana);
  if (u.mana >= 100) { u.mana = 0; if (u.tier >= 2) startSkill(B, u); else castM(B, u); }
}
// owner 2026-11-29 "อยากให้เห็นมันออกจากตัวละคร": epic and up charge on the character first; skills aimed at a monster fly out of
// the character as an orb and go off where it lands, skills round the character go off after the charge
const LAUNCH = new Set(['eagle', 'snowleopard', 'crab', 'shark', 'bear', 'rhino', 'fennec', 'whitetiger']);
function skillTarget(B, u) {
  if (u.k === 'eagle') return densest(inRange(B, u, u.d.rg)) || pickTarget(B, u);
  if (u.k === 'snowleopard' || u.k === 'crab') return strongest(B, u) || pickTarget(B, u);
  return pickTarget(B, u);
}
function startSkill(B, u) {
  const t = skillTarget(B, u);
  if (!t && !['deer', 'mantis', 'monkey'].includes(u.k)) { u.mana = 90; return; }
  powerUp(u, 0.75); u.skHint = t || null; u.skAn = 0;   // the cast move (2D look: the unit's skill sheet, frame 9 = SKREL s)
  if (LAUNCH.has(u.k) && t) {
    const ok = d2(u, t) > 18 * 18;
    if (ok) { B.shots.push({ x: u.x + u.face * 8, y: u.y - 26, m: t, tx: t.x, ty: t.y - 12, pj: 'skillorb', u, spd: 230, skill: 1, t: -SKREL, sx0: u.x, sy0: u.y - 26 }); return; }
  }
  later(B, SKREL, () => castM(B, u));
}
function hitOne(B, u, m, primary) {
  const r = roll(B, u, m);
  hurt(B, m, r.d, u, { crit: r.crit, num: u.tier >= 3 || r.crit });
  onHitKind(B, u, m, primary, r.d);
  return r;
}
// a normal hit shows the unit's own hit effect (Google Flow, 2D look: art/luckypx/2d/fx_glow_hit_<unit>; owner 2026-11-29
// "เจนวิดีโอไปทำสกิลหรืออะไรที่ค้าง"): a crit = the crit burst, half the hits on a boss = the boss hit; at most 20 a board
function hitFx(B, u, x, y, crit, boss) {
  if (!u || u.ghost) return; let n = 0; for (const f of B.fx) if (f.hit && ++n >= 20) return;
  const k = crit ? 'crit' : boss && (u.cnt & 1) ? 'bosshit' : u.k;   // no R(): looks never change the game's dice
  B.fx.push({ sk: 'hit_' + k, hit: 1, x, y, t: 0, dur: crit ? 0.42 : 0.36, sks: crit ? 0.42 : 0.3, flip: u.face < 0 });
}
function onHitKind(B, u, m, primary, dmg) {
  switch (u.k) {
    case 'rabbit': if (primary && R() < 0.2) { powerUp(u, 0.35); B.fx.push({ code: 'none', x: m.x, y: m.y + 2, t: 0, sk: 'rabbit_twincut', sks: 0.68, dur: 0.72, flip: u.face < 0, noShake: 1 }); later(B, 0.12, () => { if (!m.dead) { hurt(B, m, dmg, u, { num: 1, col: '#ffd7f0' }); slashFx(B, u, m, true); } }); } break;
    case 'boar': if (primary && R() < 0.12) { cc(B, m, 0.6, 'stun'); powerUp(u, 0.35); B.fx.push({ code: 'none', x: m.x, y: m.y + 2, t: 0, sk: 'boar_charge', sks: 0.52, dur: 0.65, flip: u.face < 0, noShake: 1 }); } break;
    case 'crow': if (primary && u.cnt % 5 === 0) { m.markT = 3; powerUp(u, 0.35); B.fx.push({ code: 'none', x: m.x, y: m.y + 2, t: 0, sk: 'crow_murder', sks: 0.54, dur: 0.68, noShake: 1 }); } break;
    case 'crab': m.crack = Math.min(0.4, m.crack + 0.04); break;
    case 'whitetiger': if (!m.dead && !m.boss && m.hp < m.mhp * 0.1) { B.fx.push({ code: 'none', x: m.x, y: m.y + 2, t: 0, sk: 'whitetiger_moon', sks: 0.62, dur: 0.68, flip: u.face < 0, noShake: 1 }); hurt(B, m, m.hp + 1, u, { num: 1, col: '#ff6a6a' }); } break;
    case 'deer': if (primary && R() < 0.1) { powerUp(u, 0.35); cc(B, m, m.boss ? 0.3 : 1, 'root', true); B.fx.push({ fx: 'pvfx:nature/vine-snare', x: m.x, y: m.y + 2, t: 0, sk: 'deer_grove', sks: 0.54, dur: 0.7, noShake: 1 }); } break;
    case 'gecko': poison(B, m, 1, u); break;
    case 'eagle': if (primary && u.cnt % 8 === 0) { powerUp(u, 0.35); cc(B, m, m.boss ? 0.3 : 1, 'freeze', true); B.fx.push({ fx: 'pvfx:ice/freeze-encase', x: m.x, y: m.y + 2, t: 0, sk: 'eagle_blizzard', sks: 0.56, dur: 0.72, noShake: 1 }); } break;
    case 'kitsune': burn(m, unitDmg(B, u) * 0.3, 3, u); if (R() < 0.1) m.confT = Math.max(m.confT, m.boss ? 0.3 : 1); break;
  }
}
function hurt(B, m, dmg, u, o = {}) {
  if (m.dead || !(dmg > 0)) return 0;
  const armor = Math.max(0, m.armor - (m.shredT > 0 ? m.shredV : 0) - m.crack);
  let d = dmg * (1 - armor) * (m.markT > 0 ? 1.2 : 1) * (m.iron ? 1.1 : 1);
  m.hp -= d; if (!o.dot) m.flash = 0.07;
  if (u) B.dmgBy[u.k] = (B.dmgBy[u.k] || 0) + d;
  if ((o.num || o.crit) && B.nums.length < 50) B.nums.push({ x: m.x + (R() - 0.5) * 8, y: m.y - m.sp.hgt - 2, v: d, t: 0, col: o.col || (o.crit ? '#ffe14a' : '#ffffff'), big: o.crit || o.big });
  if (m.hp <= 0) kill(B, m, u);
  return d;
}
function kill(B, m, u) {
  m.dead = true; m.dy = 0; m.hp = 0; B.kills++;
  { let n = 0; for (const f of B.fx) if (f.hit) n++; if (n < 24) B.fx.push({ sk: m.boss || m.elite ? 'hit_gold' : 'hit_kill', hit: 1, x: m.x, y: m.y - m.sp.hgt * 0.4, t: 0, dur: 0.45, sks: m.boss ? 0.6 : m.elite ? 0.42 : 0.32 }); }
  let coins = m.val;
  for (const c of B.cells) if (c.k === 'turtle') for (const t of c.us) if (d2(t, m) < t.d.rg * t.d.rg) { coins++; break; }
  B.coins += coins;
  B.parts.push({ code: 'coin', x: m.x, y: m.y - 10, vx: 0, vy: -26, t: 0, T: 0.55 });
  if (m.boss) {
    B.stones += 4; B.coins += 60; if (B.me) G.stats.bossKills++;
    if (has(B, 'phoenix')) B.limitBonus += 5;
    B.fx.push({ fx: 'pvfx:explosions/firework-burst', x: m.x, y: m.y - 30, t: 0 }, { fx: 'pvfx:explosions/big-explosion', x: m.x, y: m.y + 6, t: 0 });
    ev('bossDown', B, {}); if (B.me && G.wave >= WAVES) later(B, 1.2, () => { if (G.mode === 'play') win(); });
    if (G.wave < WAVES) later(B, 1.0, () => offerBoons(B, 'boss'));   // the explosion plays first, then the cards
  } else if (m.elite) { B.stones += 2; ev('eliteDown', B, {}); B.fx.push({ fx: 'pvfx:explosions/small-explosion', x: m.x, y: m.y + 4, t: 0 }); later(B, 0.6, () => offerBoons(B, 'elite')); }
  if (m.poi > 0) { // gecko venom spreads
    const n = near(B, m.x, m.y, 50).filter(o => o !== m).slice(0, 2); for (const o of n) poison(B, o, Math.ceil(m.poi / 2), m.poiSrc);
  }
  if (u && u.k === 'shark') u.frenzy = Math.min(10, u.frenzy + 1);
}
function cc(B, m, t, kind, full) { if (m.boss && !full) t *= 0.3; if (t > m.stun) { m.stun = t; m.cck = kind; } }
function slow(m, v, t) { if (m.boss) v *= 0.5; if (v >= m.slowV || m.slowT <= 0) { m.slowV = v; m.slowT = t; } else m.slowT = Math.max(m.slowT, t); }
function knock(m, d) { if (m.boss) d *= 0.25; else if (m.elite) d *= 0.5; m.dist = Math.max(0, m.dist - d); }
function poison(B, m, n, u) { if (!u) return; m.poi = Math.min(10, m.poi + n); m.poiT = 4; m.poiD = Math.max(m.poiD, unitDmg(B, u) * 0.14); m.poiSrc = u; }
function burn(m, dps, t, u) { if (dps >= m.burnD || m.burnT <= 0) { m.burnD = dps; m.burnSrc = u; } m.burnT = Math.max(m.burnT, t); }
function pool(B, p) { p.t = 0; p.tick = 0; B.pools.push(p); if (B.pools.length > 40) B.pools.shift(); }
function pierce(B, u, t) {
  const ang = Math.atan2(t.y - 10 - (u.y - 24), t.x - u.x), len = u.d.rg * 1.6, x0 = u.x + u.face * 10, y0 = u.y - 22;
  const x1 = x0 + Math.cos(ang) * len, y1 = y0 + Math.sin(ang) * len;
  for (const m of B.mons) if (!m.dead && segD(m.x, m.y - 10, x0, y0, x1, y1) < 10) { hitOne(B, u, m, m === t); B.fx.push({ fx: 'pvfx:projectiles/arrow-impact', x: m.x, y: m.y - 10, t: 0, flip: u.face < 0 }); }
  B.fx.push({ code: 'streak', x: x0, y: y0, x1, y1, t: 0, dur: 0.18, col: '#fff3b0' }, { code: 'none', x: t.x, y: t.y + 2, t: 0, sk: 'fox_pierce', sks: 0.78, dur: 0.8, flip: u.face < 0, noShake: 1 });
}
function segD(px, py, x0, y0, x1, y1) { const dx = x1 - x0, dy = y1 - y0, l = dx * dx + dy * dy; let s = l ? ((px - x0) * dx + (py - y0) * dy) / l : 0; s = clamp(s, 0, 1); return Math.hypot(px - x0 - s * dx, py - y0 - s * dy); }
function lineHit(B, u, t, mul, kind) {
  const x0 = u.x + u.face * 12, y0 = u.y - 20, ang = Math.atan2(t.y - 12 - y0, t.x - x0), len = u.d.rg;
  const x1 = x0 + Math.cos(ang) * len, y1 = y0 + Math.sin(ang) * len;
  for (const m of B.mons) if (!m.dead && segD(m.x, m.y - 10, x0, y0, x1, y1) < 11) { const r = roll(B, u, m); hurt(B, m, r.d * mul, u, { crit: r.crit, num: r.crit || u.tier >= 3 }); }
  if (kind === 'fire') { for (let i = 0; i < 10; i++) { const s = (i + R()) / 10; B.parts.push({ code: 'ember', x: x0 + (x1 - x0) * s * 0.9, y: y0 + (y1 - y0) * s * 0.9, vx: (R() - 0.5) * 20, vy: -10 - R() * 18, t: 0, T: 0.3 + R() * 0.25 }); } }
  else B.fx.push({ code: 'thrust', x: x0, y: y0, x1, y1, t: 0, dur: 0.16, col: '#9fe8ff' });
}
function slashFx(B, u, m, alt) { B.fx.push({ code: 'slash', x: m.x, y: m.y - m.sp.hgt * 0.45, t: 0, dur: 0.16, col: u.d.slash || '#fff', dir: (u.face < 0) !== !!alt ? -1 : 1, s: 8 + Math.min(6, m.sp.hgt / 8) }); }

function shotStep(B, dt) {
  for (let i = B.shots.length - 1; i >= 0; i--) {
    const s = B.shots[i]; s.t += dt;
    if (s.m && !s.m.dead) { s.tx = s.m.x; s.ty = s.m.y - (s.lob ? 4 : 10); }
    if (s.lob) {
      const k = Math.min(1, s.t / s.T); s.x = s.sx + (s.tx - s.sx) * k; s.y = s.sy + (s.ty - s.sy) * k - 26 * 4 * k * (1 - k); s.k = k;
      if (k >= 1) { B.shots.splice(i, 1); lobLand(B, s); }
      continue;
    }
    if (s.t < 0) continue;                                     // a skill orb charging in the hand
    const dx = s.tx - s.x, dy = s.ty - s.y, l = Math.hypot(dx, dy), mv = s.spd * dt;
    s.ang = Math.atan2(dy, dx);
    if (l <= mv + 2) { B.shots.splice(i, 1); shotLand(B, s); continue; }
    s.x += dx / l * mv; s.y += dy / l * mv;
    if (s.t > 2) B.shots.splice(i, 1);
  }
}
function shotLand(B, s) {
  const u = s.u, m = s.m;
  if (s.skill) { u.skHint = m && !m.dead ? m : u.skHint; castM(B, u); return; }
  if (s.crow) { if (m && !m.dead) { hurt(B, m, s.dmg, u, { num: 1, col: '#d9b3ff' }); B.fx.push({ fx: 'pvfx:impacts/hit-spark', x: m.x, y: m.y - 10, t: 0 }); } return; }
  if (s.flame) { if (m && !m.dead) { hurt(B, m, s.dmg, u, { num: 1, col: '#9fdcff' }); burn(m, unitDmg(B, u) * 0.4, 3, u); if (s.conf) m.confT = Math.max(m.confT, m.boss ? 0.5 : 2); } return; }
  if (!m || m.dead) return;
  const r = roll(B, u, m);
  hurt(B, m, r.d * s.mul, u, { crit: r.crit, num: u.tier >= 3 || r.crit });
  onHitKind(B, u, m, true, r.d); hitFx(B, u, m.x, m.y - m.sp.hgt * 0.45, r.crit, m.boss);
  if (s.pj === 'ring') { for (const o of near(B, m.x, m.y, 16)) if (o !== m) hurt(B, o, r.d * 0.5, u); }
  B.parts.push({ code: 'spark', x: m.x, y: m.y - 10, vx: 0, vy: 0, t: 0, T: 0.14, col: PJCOL[s.pj] || '#fff' });
  if (s.bounce > 0) {
    s.hit.push(m);
    let best = null; for (const o of near(B, m.x, m.y, 62)) if (!s.hit.includes(o) && (!best || d2(o, m) < d2(best, m))) best = o;
    if (best) B.shots.push({ x: m.x, y: m.y - 10, m: best, tx: best.x, ty: best.y - 10, pj: s.pj, u, spd: 220, bounce: s.bounce - 1, hit: s.hit, mul: s.mul * 0.8, t: 0 });
  }
}
const SKA = 0.8, SKREL = 0.4;   // skill move length and the moment it goes off (owner 2026-11-29 "อยากให้มีสกิลออกจากตัวละคร")
const SKD = 1.2;   // a skill effect drawn by Google Flow (2D look) plays 24 frames of 50 ms
const PJCOL = { bolt: '#fff3b0', leaf: '#9dff7a', page: '#e9f2ff', dart: '#b6ff5a', ice: '#bff4ff', ring: '#ffe27a', fire: '#ffb347', foxfire: '#8fd8ff', bead: '#ffe066', crow: '#b88cff' };
function lobLand(B, s) {
  const u = s.u, x = s.tx, y = s.ty + 4, dm = unitDmg(B, u);
  if (u.k === 'otter') {
    const r = s.big ? 36 : u.d.r;
    for (const m of near(B, x, y, r)) { const q = roll(B, u, m); hurt(B, m, q.d * (s.big ? 2 : 1), u, { crit: q.crit, num: s.big || q.crit }); if (s.big) knock(m, 25); }
    B.fx.push(s.big ? { fx: 'pvfx:explosions/big-explosion', x, y: y + 2, t: 0, sk: 'otter_bang', dur: SKD } : { fx: 'pvfx:explosions/small-explosion', x, y: y + 2, t: 0 });
    if (!s.big) hitFx(B, u, x, y - 8, false, false);
  } else if (u.k === 'raccoon') {
    for (const m of near(B, x, y, u.d.r)) { const q = roll(B, u, m); hurt(B, m, q.d, u, { crit: q.crit }); }
    pool(B, { kind: 'acid', x, y, r: 20, T: 3, dps: dm * 0.4, u }); B.fx.push({ fx: 'pvfx:nature/acid-splash', x, y: y + 2, t: 0, sk: 'raccoon_puddle', sks: 0.7, dur: SKD });
  } else if (u.k === 'panda') {
    for (const m of near(B, x, y, u.d.r)) { const q = roll(B, u, m); hurt(B, m, q.d * s.mul, u, { crit: q.crit, num: s.mul > 1 }); }
    pool(B, { kind: 'cloud', x, y, r: 26, T: 3, dps: 0, u }); B.fx.push(s.mul > 1 ? { fx: 'pvfx:water/bubble-burst', x, y: y + 2, t: 0, sk: 'panda_cloud', dur: SKD } : { fx: 'pvfx:smoke/smoke-bomb', x, y: y + 2, t: 0 });
  }
}
function poolStep(B, dt) {
  for (let i = B.pools.length - 1; i >= 0; i--) {
    const p = B.pools[i]; p.t += dt; p.tick -= dt;
    if (p.tick <= 0) {
      p.tick += p.kind === 'storm' ? 0.25 : 0.5;
      const ms = near(B, p.x, p.y, p.r);
      if (p.kind === 'cloud') for (const m of ms) { slow(m, 0.35, 0.8); if (R() < 0.12) m.confT = Math.max(m.confT, m.boss ? 0.2 : 0.5); }
      else if (p.kind === 'storm') { for (const m of ms) hurt(B, m, p.dps, p.u, { num: 0 }); for (let k = 0; k < 3; k++) B.parts.push({ code: 'page', x: p.x + (R() - 0.5) * p.r * 1.6, y: p.y - 40 - R() * 10, vx: (R() - 0.5) * 10, vy: 120, t: 0, T: 0.32 }); }
      else for (const m of ms) hurt(B, m, p.dps * 0.5, p.u, { dot: 1 });
    }
    if (p.t >= p.T) B.pools.splice(i, 1);
  }
}
function warnStep(B, dt) {
  for (let i = B.warns.length - 1; i >= 0; i--) { const w = B.warns[i]; w.t += dt; if (w.t >= w.T) { B.warns.splice(i, 1); w.fn(); } }
}

// ---------- skills on a timer, mana skills, ultimates ----------
function timers(B, u, dt) {
  const d = u.d;
  u.t1 -= dt;
  if (u.k === 'hedgehog' && u.t1 <= 0) { u.t1 = 6; const ms = inRange(B, u, 56); if (ms.length) { powerUp(u, 0.45); for (const m of ms) { hurt(B, m, unitDmg(B, u) * 1.5, u, { num: 1, col: '#ffe2a0' }); m.shredT = 3; m.shredV = Math.max(m.shredV, 0.1); } B.fx.push({ fx: 'pvfx:nature/earth-spike', x: u.x, y: u.y + 4, t: 0, sk: 'hedgehog_spikes', dur: SKD }); } else u.t1 = 0.5; }
  if (u.k === 'mantis' && u.t1 <= 0) { const t = pickTarget(B, u); if (t) { u.t1 = 7; powerUp(u, 0.5); for (let i = 0; i < 6; i++) later(B, i * 0.09, () => { if (!t.dead) { hurt(B, t, unitDmg(B, u) * 0.8, u, { num: 1, col: '#e6ff9a' }); slashFx(B, u, t, i % 2); } }); B.fx.push({ fx: 'pvfx:wind/wind-blade', x: t.x, y: t.y + 2, t: 0, flip: u.face < 0, sk: 'mantis_mirage', sks: 0.65, dur: 0.78, noShake: 1 }); } else u.t1 = 0.4; }
  if (u.k === 'rhino' && u.t1 <= 0) { u.t1 = 20; const mx = 3 * B.cells.reduce((n, c) => n + (c.k === 'rhino' ? c.us.length : 0), 0); if (B.shields < mx) { B.shields++; B.fx.push({ fx: 'pvfx:holy/barrier-block', x: u.x, y: u.y + 2, t: 0, centre: 1, sk: 'turtle_light', sks: 0.65, dur: 0.8, noShake: 1 }); ev('shield', B, {}); } }
  if (u.k === 'rhino') for (const m of B.mons) if (m.boss && !m.dead && !m.iron && d2(u, m) < d.rg * d.rg) { m.iron = true; B.fx.push({ fx: 'pvfx:impacts/parry', x: m.x, y: m.y - 20, t: 0 }); }
  if (u.k === 'phoenix' && u.t1 <= 0) { u.t1 = 2; const dm = unitDmg(B, u) * 0.3; for (const m of B.mons) if (!m.dead) { hurt(B, m, dm, u, { dot: 1 }); if (R() < 0.3) B.parts.push({ code: 'ember', x: m.x + (R() - 0.5) * 8, y: m.y - 8, vx: 0, vy: -20, t: 0, T: 0.4 }); } }
  if (d.ult && G.phase !== 'prep') { u.ult -= dt * (1 + B.bn.ultSp); if (u.ult <= 0) { const any = B.mons.some(m => !m.dead); if (any) { u.ult = d.ult; powerUp(u, 1.1); u.skAn = 0; later(B, 0.45, () => castU(B, u)); } else u.ult = 0.5; } }
}
function powerUp(u, T) { if (T >= (u.castT || 0)) { u.castT = T; u.castD = T; } if (u.an < 0) u.vAn = 0; }   // a shorter power-up never cuts a longer one short   // visual only: the view plays the attack frames, the unit's attacks are not held up   // a skill: the character powers up (drawn by the view)
function castM(B, u) {
  const d = u.d, dm = unitDmg(B, u), hint = u.skHint && !u.skHint.dead ? u.skHint : null, t = hint || pickTarget(B, u); u.skHint = null;
  if (!t && !['deer', 'mantis'].includes(u.k)) { u.mana = 90; return; }
  const big = { num: 1, big: 1 };
  ev('skill', B, { u, n: d.sk.find(s => s.t === 'M').n }); if (B.me) G.stats.skills = (G.stats.skills || 0) + 1; powerUp(u, 0.7);
  switch (u.k) {
    case 'deer': for (const a of units(B)) if (d2(a, u) < d.rg * d.rg) { a.haste = 4; B.parts.push({ code: 'leafup', x: a.x, y: a.y - 8, vx: 0, vy: -18, t: 0, T: 0.6 }); } B.fx.push({ fx: 'pvfx:nature/bloom-heal', x: u.x, y: u.y + 2, t: 0, sk: 'deer_grove', dur: SKD }); break;
    case 'boar': for (const m of near(B, t.x, t.y, 40)) { hurt(B, m, dm * 2, u, big); knock(m, 100); } B.fx.push({ fx: 'pvfx:smoke/dash-dust', x: t.x, y: t.y + 2, t: 0, flip: t.face > 0, sk: 'boar_charge', dur: SKD }); break;
    case 'owl': { const s = densest(inRange(B, u, d.rg)) || t; pool(B, { kind: 'storm', x: s.x, y: s.y, r: 34, T: 3, dps: dm * 0.5, u }); B.fx.push({ fx: 'pvfx:arcane/magic-circle', x: s.x, y: s.y + 6, t: 0, dur: 3, loopFx: 1, sk: 'owl_storm' }); break; }
    case 'gecko': for (const m of near(B, t.x, t.y, 50)) { hurt(B, m, dm, u, big); poison(B, m, 3, u); } B.fx.push({ fx: 'pvfx:nature/acid-splash', x: t.x, y: t.y + 2, t: 0, sk: 'gecko_spray', dur: SKD }); break;
    case 'crow': { const ms = inRange(B, u, d.rg * 1.5); B.fx.push({ code: 'none', x: t.x, y: t.y + 2, t: 0, sk: 'crow_murder', dur: SKD }); for (let i = 0; i < 5 && ms.length; i++) { const m = pick(ms); B.shots.push({ x: u.x + (R() - 0.5) * 20, y: u.y - 30 - R() * 10, m, tx: m.x, ty: m.y - 10, pj: 'crow', u, spd: 200 + R() * 60, crow: 1, dmg: dm * 1.5, t: 0 }); } break; }
    case 'eagle': { const s = hint || densest(inRange(B, u, d.rg)) || t; for (const m of near(B, s.x, s.y, 36)) { hurt(B, m, dm * 2, u, big); cc(B, m, m.boss ? 0.5 : 1.5, 'freeze', true); } B.fx.push({ fx: 'pvfx:ice/blizzard', x: s.x, y: s.y + 4, t: 0, dur: 1.4, loopFx: 1, sk: 'eagle_blizzard' }); break; }
    case 'snowleopard': { const s = hint || strongest(B, u) || t; for (let i = 0; i < 6; i++) later(B, i * 0.1, () => { if (!s.dead) { const r = roll(B, u, s); hurt(B, s, r.d * 1.5, u, { num: 1, crit: r.crit, col: '#bff0ff' }); slashFx(B, u, s, i % 2); } }); B.fx.push({ fx: 'pvfx:ice/ice-spike', x: s.x, y: s.y + 4, t: 0, sk: 'snowleopard_pounce', dur: SKD }); break; }
    case 'crab': { const s = hint || strongest(B, u) || t; cc(B, s, 1, 'root', true); s.crack = 0.4; hurt(B, s, dm * 3, u, big); B.fx.push({ fx: 'pvfx:water/water-splash', x: s.x, y: s.y + 4, t: 0, sk: 'crab_pinch', dur: SKD }); break; }
    case 'mantis': u.mir = 10; B.fx.push({ fx: 'pvfx:melee/sword-combo', x: u.x + u.face * 10, y: u.y - 18, t: 0, flip: u.face < 0, sk: 'mantis_mirage', sky: 14, dur: SKD }); break;
    case 'panda': { const ms = inRange(B, u, d.rg); for (let i = 0; i < 3 && ms.length; i++) { const m = pick(ms); B.shots.push({ x: u.x, y: u.y - 24, sx: u.x, sy: u.y - 24, m, tx: m.x, ty: m.y - 4, pj: 'gourd', u, lob: true, T: 0.4 + i * 0.08, t: 0, mul: 1.5 }); } break; }
    case 'shark': { const ms = inRange(B, u, d.rg); for (const m of ms) { hurt(B, m, dm * 2, u, big); knock(m, 60); } for (const m of ms.slice(0, 3)) B.fx.push({ fx: 'pvfx:water/tidal-wave', x: m.x, y: m.y + 4, t: 0, flip: m.face > 0, sk: 'shark_wave', sks: 0.8, dur: SKD }); break; }
    case 'bear': for (const m of near(B, t.x, t.y, 60)) { hurt(B, m, dm * 2.5, u, big); cc(B, m, 1.2, 'stun'); } B.fx.push({ fx: 'pvfx:impacts/ground-slam', x: t.x, y: t.y + 4, t: 0, sk: 'bear_quake', dur: SKD }); G.shake = 0.2; break;
    case 'rhino': for (const m of near(B, t.x, t.y, 50)) { hurt(B, m, dm * 2, u, big); knock(m, 50); m.shredT = 4; m.shredV = Math.max(m.shredV, 0.3); } B.fx.push({ fx: 'pvfx:impacts/shockwave-ring', x: t.x, y: t.y, t: 0, sk: 'rhino_charge', dur: SKD }); break;
    case 'whitetiger': for (const m of inRange(B, u, d.rg)) hitOne(B, u, m, false), hurt(B, m, dm * 2, u, big); B.fx.push({ fx: 'pvfx:melee/axe-smear', x: u.x + u.face * 16, y: u.y - 16, t: 0, flip: u.face < 0, sk: 'whitetiger_moon', sky: 12, dur: SKD }); break;
    case 'fennec': { const ms = inRange(B, u, d.rg); for (const m of ms) { knock(m, 50); m.confT = Math.max(m.confT, m.boss ? 0.3 : 0.8); } for (const m of ms.slice(0, 3)) B.fx.push({ fx: 'pvfx:wind/whirlwind', x: m.x, y: m.y + 2, t: 0, sk: 'fennec_mirage', sks: 0.8, dur: SKD }); break; }
    case 'dragon': u.chan = 3; u.chanT = 0; B.fx.push({ code: 'none', x: t.x, y: t.y + 2, t: 0, sk: 'dragon_fire', dur: SKD }); break;
    case 'phoenix': { const ms = inRange(B, u, d.rg); for (const m of ms) { hurt(B, m, dm * 3, u, big); burn(m, dm * 0.5, 3, u); } B.fx.push({ fx: 'pvfx:explosions/fire-nova', x: u.x, y: u.y, t: 0, sk: 'phoenix_wings', sks: 1.2, dur: SKD }); for (const m of ms.slice(0, 3)) B.fx.push({ fx: 'pvfx:fire/fire-tornado', x: m.x, y: m.y + 2, t: 0, dur: 1.1, loopFx: 1 }); break; }
    case 'monkey': for (const dx of [-1, 1]) { cloneAt(B, u, u.x + dx * B.cw * 0.9, u.y + 2, 6, 0.6); B.fx.push({ code: 'none', x: u.x + dx * B.cw * 0.9, y: u.y + 2, t: 0, sk: 'monkey_clone', sks: 0.8, dur: SKD }); } break;
    case 'elephant': for (const m of inRange(B, u, d.rg)) { hurt(B, m, dm * 2, u, big); cc(B, m, 1.5, 'stun'); } B.fx.push({ fx: 'pvfx:impacts/ground-slam', x: u.x, y: u.y + 4, t: 0, sk: 'elephant_stomp', sks: 1.2, dur: SKD }); G.shake = 0.25; break;
    case 'kitsune': { const ms = inRange(B, u, d.rg * 1.4); B.fx.push({ code: 'none', x: u.x, y: u.y + 2, t: 0, sk: 'kitsune_flames', dur: SKD }); for (let i = 0; i < 9 && ms.length; i++) { const m = ms[i % ms.length]; B.shots.push({ x: u.x + Math.cos(i * 0.7) * 16, y: u.y - 26 + Math.sin(i * 0.7) * 10, m, tx: m.x, ty: m.y - 10, pj: 'foxfire', u, spd: 150 + i * 8, flame: 1, dmg: dm * 1.2, t: 0 }); } break; }
    case 'turtle': for (const m of inRange(B, u, d.rg)) slow(m, 0.4, 3); B.relief.push({ n: 1, t: 30 }); B.fx.push({ fx: 'pvfx:holy/holy-heal', x: u.x, y: u.y + 2, t: 0, sk: 'turtle_light', dur: SKD }); break;
  }
}
function channel(B, u, dt) {
  u.chan -= dt; u.chanT -= dt;
  if (u.chanT <= 0) {
    u.chanT = 0.2; const t = pickTarget(B, u); if (!t) return;
    if (Math.abs(t.x - u.x) > 3) u.face = t.x < u.x ? -1 : 1;
    lineHit(B, u, t, 0.7, 'fire'); pool(B, { kind: 'fire', x: t.x, y: t.y, r: 16, T: 2, dps: unitDmg(B, u) * 0.25, u });
    if (Math.abs(t.y - u.y) < 40) B.fx.push({ fx: 'pvfx:fire/flamethrower', x: u.x + u.face * 14, y: u.y - 20, t: 0, dur: 0.22, flip: u.face < 0, loopFx: 1 });
  }
}
function cloneAt(B, u, x, y, life, gm) {
  const c = mkUnit(u.k); Object.assign(c, { ghost: true, gm, life, x, y, dx: x, dy: y, cell: u.cell, face: u.face, sp: 0 });
  B.clones.push(c); B.fx.push({ fx: 'pvfx:arcane/teleport-in', x, y: y + 2, t: 0 });
}
function castU(B, u) {
  const d = u.d, dm = unitDmg(B, u), s = d.sk.find(x => x.t === 'U');
  if (B.me) G.stats.ults++; powerUp(u, 1.1);
  ev('ult', B, { u, n: s.n, both: true });
  const live = B.mons.filter(m => !m.dead);
  switch (u.k) {
    case 'dragon': {
      // five spots at least 44 px apart: the toughest monsters first, then the busiest stretches of road
      const spots = [], far = (x, y) => spots.every(([a, b]) => (a - x) ** 2 + (b - y) ** 2 >= 44 * 44);
      for (const m of live.slice().sort((a, b) => b.hp - a.hp)) { if (spots.length >= 5) break; if (far(m.x, m.y)) spots.push([m.x, m.y]); }
      for (let k = 0; spots.length < 5 && k < 40; k++) { const m = live.length ? pick(live) : null, p = m ? pathPos(B, m.dist + (R() - 0.5) * 120) : pathPos(B, R() * B.L); if (far(p[0], p[1])) spots.push([p[0], p[1]]); }
      spots.forEach(([x, y], i) => B.warns.push({ x, y, r: 34, t: -i * 0.18, T: 1.0, kind: 'meteor', fn: () => {
        const MF = PACK.fx['new:meteor_gemini'] || PACK.fx['new:meteor'];
        B.fx.push({ fx: PACK.fx['new:meteor_gemini'] ? 'new:meteor_gemini' : 'new:meteor', x, y: y + 2, t: 0, sk: 'ult_meteor', sks: 1.25, dur: 1.3 });
        later(B, MF.hit * MF.ms / 1000, () => { for (const m of near(B, x, y, 34)) { hurt(B, m, dm * 8, u, { num: 1, big: 1, col: '#ffb347' }); burn(m, dm * 0.6, 3, u); } pool(B, { kind: 'fire', x, y, r: 22, T: 4, dps: dm * 0.4, u }); G.shake = 0.3; });
      } }));
      break;
    }
    case 'phoenix': {
      B.fx.push({ fx: 'new:sunrebirth', x: B.gx + B.gw / 2, y: B.gy + B.gh / 2 + 18, t: 0, sk: 'ult_sunrebirth', sks: 2.4, dur: 1.7 }); G.flash = 0.35;
      later(B, 0.35, () => { for (const m of B.mons) if (!m.dead) { hurt(B, m, dm * 4, u, { num: 1, col: '#ffcf5a' }); burn(m, dm * 1.2, 5, u); } });
      B.relief.push({ n: 5, t: 15 }); break;
    }
    case 'monkey': {
      for (let i = 0; i < 8; i++) { const p = pathPos(B, B.L * (i + 0.5) / 8); const x = p[0], y = p[1] + 2; cloneAt(B, u, x, y, 8, 1); if (i % 2 === 0) B.fx.push({ fx: 'new:clones', x, y: y + 2, t: -i * 0.04, sk: 'ult_clones', sks: 0.9, dur: 1.1 }); }
      break;
    }
    case 'elephant': {
      for (let i = 0; i < 6; i++) { const p = pathPos(B, B.L * i / 6 + B.L / 12); B.fx.push({ fx: 'new:stampede', x: p[0], y: p[1] + 4, t: -i * 0.06, sk: 'ult_stampede', sks: 1.1, dur: 1.3 }); }
      later(B, 0.25, () => { for (const m of B.mons) if (!m.dead) { cc(B, m, 2, 'stun', true); hurt(B, m, (m.boss ? m.mhp * 0.05 : 0) + dm * 3, u, { num: 1, big: m.boss, col: '#ffe08a' }); } G.shake = 0.45; });
      break;
    }
    case 'kitsune': {
      B.fx.push({ fx: 'new:ninefox', x: u.x, y: u.y + 6, t: 0, sk: 'ult_ninefox', sks: 1.7, dur: 1.5 });
      const ms = live.slice(0, 18); ms.forEach((m, i) => later(B, 0.3 + i * 0.03, () => B.shots.push({ x: u.x + Math.cos(i) * 22, y: u.y - 24 + Math.sin(i) * 14, m, tx: m.x, ty: m.y - 10, pj: 'foxfire', u, spd: 190, flame: 1, conf: 1, dmg: dm * 4, t: 0 })));
      break;
    }
    case 'turtle': B.fx.push({ fx: 'new:turtleshield', x: B.gx + B.gw / 2, y: B.gy + B.gh / 2 + 20, t: 0, sk: 'ult_turtleshield', sks: 2.4, dur: 1.8 }); B.shellT = 10; break;
  }
}

// ---------- reward cards (pick 1 of 3 after a boss / an elite; table BOONS in data.js) ----------
function enhRow(B) { // the enhance row of the tier the board has the most units of (mythics count x3), -1 = none can rise
  const n = [0, 0, 0, 0]; for (const c of B.cells) if (c.k) { const t = UD[c.k].tier, r = t <= 1 ? 0 : t - 1; n[r] += c.us.length * (t >= 3 ? 3 : 1); }
  let best = -1; for (let r = 0; r < 4; r++) if (n[r] && B.enh[r] < ENH[r].max && (best < 0 || n[r] > n[best])) best = r; return best;
}
function dealBoons(B, big, avoid = []) {
  const pool = []; let tot = 0;
  for (const id in BOONS) { const b = BOONS[id]; if (avoid.includes(id) || (b.ok && !b.ok(B, big))) continue; pool.push(id); tot += b.w; }
  const out = [];
  while (out.length < 3 && pool.length) {
    let r = R() * tot, i = 0; for (; i < pool.length - 1; i++) { r -= BOONS[pool[i]].w; if (r < 0) break; }
    const id = pool.splice(i, 1)[0], b = BOONS[id]; tot -= b.w;
    const v = b.v(big, B), o = { id, v, big, th: b.th, val: b.val(v), d: b.d(v, B, big), ic: b.ic, st: b.st };
    if (id === 'gift') { o.k = pick(KINDS_BY_TIER[v]); o.th = UD[o.k].th; }
    if (id === 'enh') o.r = enhRow(B);
    if (id === 'cheap' && v < 4) continue;
    out.push(o);
  }
  return out;
}
function offerBoons(B, kind) {
  if (G.mode !== 'play' || B.down) return;
  const big = kind === 'boss', opts = dealBoons(B, big); if (!opts.length) return;
  if (!B.me || G.auto) return takeBoon(B, opts[botBoon(B, opts)]);
  G.pick = { B, kind, big, opts, rr: 0 }; ev('pick', B, { kind });
}
function chooseBoon(i) { const p = G.pick; if (!p || !p.opts[i]) return null; G.pick = null; return takeBoon(p.B, p.opts[i]); }
function rerollBoons() { // once a pick, 1 stone: three new cards, none of the three shown
  const p = G.pick; if (!p || p.rr || p.B.stones < 1) return false;
  const opts = dealBoons(p.B, p.big, p.opts.map(o => o.id)); if (!opts.length) return false;
  p.B.stones--; p.rr = 1; p.opts = opts; ev('reroll', p.B, {}); return true;
}
function takeBoon(B, o) {
  const bn = B.bn, v = o.v;
  switch (o.id) {
    case 'dmg': bn.dm += v / 100; break;
    case 'as': bn.as += v / 100; break;
    case 'crit': bn.crit += v / 100; break;
    case 'mana': bn.mana += v / 100; break;
    case 'coins': B.coins += v; break;
    case 'stones': B.stones += v; break;
    case 'gift': { if (!addUnit(B, o.k)) B.stones += 2 * v; break; }   // no room after all: stones instead
    case 'limit': B.limitBonus += v; break;
    case 'cheap': B.sumN = Math.max(0, B.sumN - (o.big ? 40 : 20)); break;
    case 'luck': bn.luck += v / 100; break;
    case 'enh': { const r = o.r != null ? o.r : enhRow(B); if (r >= 0) B.enh[r] = Math.min(ENH[r].max, B.enh[r] + v); break; }
    case 'int': bn.int += v / 100; bn.intMax += o.big ? 80 : 40; break;
    case 'stw': bn.stw += v; break;
    case 'myth': bn.myth += v / 100; bn.ultSp += o.big ? 0.2 : 0.1; break;
  }
  B.boons.push(o.id); if (B.me) G.stats.boons++;
  ev('boon', B, { o, both: true });
  return o;
}
// the bot's pick: units it can hold first, then what lifts the whole army; room when the field is filling up
function botBoon(B, opts) {
  const pref = ['gift', 'myth', 'dmg', 'as', 'luck', 'enh', 'stw', 'mana', 'crit', 'int', 'stones', 'coins', 'limit', 'cheap'];
  const full = count(B) > limit(B) * 0.7;
  let best = 0, bs = -1e9;
  opts.forEach((o, i) => { const s = (full && o.id === 'limit' ? 100 : 0) + (o.id === 'gift' && o.v >= 3 ? 50 : 0) - pref.indexOf(o.id); if (s > bs) { bs = s; best = i; } });
  return best;
}

// ---------- bot (partner, and our board in auto / sim) ----------
function botThink(B) {
  if (B.down || G.mode !== 'play') return;
  for (const k of MYTHICS) if (canMythic(B, k)) { makeMythic(B, k); return; }
  for (let t = 0; t < 3; t++) { const ci = B.cells.findIndex(c => c.k && UD[c.k].tier === t && c.us.length === 3); if (ci >= 0) { merge(B, ci); return; } }
  const p = pop(B), cost = sumCost(B), free = B.cells.some(c => !c.k);
  const nT = ts => B.cells.reduce((a, c) => a + (c.k && ts.includes(UD[c.k].tier) ? c.us.length : 0), 0);
  // stones: lift mythics / legendaries once there are some, else gamble
  if (nT([4]) && B.enh[3] < 15 && B.stones >= enhCost(B, 3) && enhance(B, 3) === 'ok') return;
  if (nT([3]) >= 2 && G.wave > 12 && B.enh[2] < 15 && B.stones >= enhCost(B, 2) + 1 && enhance(B, 2) === 'ok') return;
  if (B.stones >= 1 && p < ECO.popCap && free && (B.stones >= 3 || G.wave < 20) && gamble(B, B.stones >= 4 ? 2 : 1) !== 'stones') return;
  // coins: summon first, enhance when the summon is cheap compared with the purse
  if (nT([0, 1]) >= 4 && B.enh[0] < Math.min(15, 1 + G.wave / 2) && B.coins >= enhCost(B, 0) + cost && enhance(B, 0) === 'ok') return;
  if (nT([2]) >= 2 && B.enh[1] < Math.min(15, G.wave / 2) && B.coins >= enhCost(B, 1) + cost && enhance(B, 1) === 'ok') return;
  if (B.enh[4] < 5 && B.sumN > 10 + B.enh[4] * 12 && B.coins >= enhCost(B, 4) + cost && enhance(B, 4) === 'ok') return;
  if (p < ECO.popCap && B.coins >= cost && summon(B) === 'ok') return;
  if (p >= ECO.popCap - 1 || !B.cells.some(c => !c.k)) { // full: sell a lone low unit no recipe needs
    const need = new Set(); for (const k of MYTHICS) for (const x of RECIPES[k]) need.add(x);
    let ci = B.cells.findIndex(c => c.k && UD[c.k].tier === 0 && c.us.length === 1);
    if (ci < 0) ci = B.cells.findIndex(c => c.k && UD[c.k].tier === 1 && c.us.length === 1 && !need.has(c.k));
    if (ci >= 0 && B.coins < cost) sell(B, ci);
  }
}

// ---------- headless run (balance) ----------
function simRun(opt = {}) {
  newGame({ seed: opt.seed || 1, auto: true, map: opt.map | 0 });
  const dt = 1 / 30; let n = 0;
  let maxC = 0, maxW = 0; while (G.mode === 'play' && n < 30 * 60 * 25) { step(dt); n++; G.ev.length = 0; const c = count(G.boards[0]); if (c > maxC) { maxC = c; maxW = G.wave; } }
  const A = G.boards[0];
  return { maxC, maxW, win: G.result && G.result.win, why: G.result && G.result.why, wave: G.wave, t: Math.round(G.t), summons: A.sumN, mythic: A.made.mythic, legend: A.made.legend, enh: A.enh.slice(), coins: A.coins, stones: A.stones,
    units: units(A).map(u => u.k).join(','), partnerDown: G.boards[1].down, top: Object.entries(A.dmgBy).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k, v]) => k + ':' + Math.round(v / 1000) + 'k') };
}
