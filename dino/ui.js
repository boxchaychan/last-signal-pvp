'use strict';
/* dino/ui.js = everything on top of the 3D view of ศึกเผ่าไดโน: HUD, build menu + placing, building panels (train / upgrade / research),
   worker jobs, army orders, chief (hero) mode with joystick + 3 skills, minimap, quests, title / win / lose. ONE 2D canvas, text in Kanit.
   Input: touch (drag = pan, pinch = zoom, tap = pick) and PC (mouse, wheel, WASD, 1 2 3 skills, B build, H chief, Esc). */
const UI = (() => {
  const G = GAME, S = G.S, D = DATA, W = WORLD;
  let cv = null, c = null, SW = 800, SH = 450, DPR = 1, U = 1, MM = 120, mmBase = null; const IMG = [];
  const st = { btns: [], press: null, panel: null, sel: null, selU: null, place: null, army: false, bscroll: 0, stick: null, keys: {}, help: false, mmRect: null, lastPop: 0, t: 0, hover: null };
  const pub = { mode: 'title', paused: false, mute: false, init, resize, draw, preCam, st };
  const clamp = W.clamp, lerp = W.lerp;
  const F = (sz, w = 600) => `${w} ${Math.round(sz * U)}px Kanit, "Noto Sans Thai", sans-serif`;
  const fmt = n => n >= 10000 ? (n / 1000).toFixed(1) + 'k' : String(Math.floor(n));
  const mmss = s => { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

  /* ---------- quests: a path through the game (rewards keep the start moving) */
  const cntB = k => G.BLDS.filter(b => b.tribe === 0 && !b.dead && b.k === k && b.build >= 1).length;
  const workers = () => G.UNITS.filter(u => u.tribe === 0 && !u.dead && u.st.worker).length;
  const QUESTS = [
    { th: 'สร้างบ้านเพิ่ม 1 หลัง', p: () => [cntB('hut') - 2, 1], r: { wood: 60 } },
    { th: 'สร้างค่ายตัดไม้ใกล้ป่า', p: () => [cntB('woodcamp'), 1], r: { food: 60 } },
    { th: 'มีชาวบ้าน 8 คน (ฝึกที่หอหัวหน้า)', p: () => [workers(), 8], r: { food: 80, wood: 40 } },
    { th: 'สร้างเหมืองหินใกล้ก้อนหิน', p: () => [cntB('quarry'), 1], r: { wood: 80 } },
    { th: 'สร้างค่ายนักรบ', p: () => [cntB('barracks'), 1], r: { wood: 80, stone: 40 } },
    { th: 'มีนักรบ 6 ตัว', p: () => [G.soldiers().length, 6], r: { food: 120 } },
    { th: 'ล่าไดโนหรือศัตรู 6 ตัว (ปุ่มทัพ)', p: () => [S.kills, 6], r: { bone: 50 } },
    { th: 'สร้างหอเหวี่ยงหิน 2 หอ', p: () => [cntB('tower'), 2], r: { stone: 80 } },
    { th: 'อัปหอหัวหน้าเป็นขั้น 2', p: () => [G.hallLvl(), 2], r: { food: 150, wood: 120 } },
    { th: 'สร้างรังฟักไข่', p: () => [cntB('hatchery'), 1], r: { bone: 60 } },
    { th: 'เก็บไข่ไดโน: โหมดหัวหน้า เดินไปที่รังไข่', p: () => [S.eggsGot || 0, 1], r: { food: 100, bone: 40 } },
    { th: 'ล้มเผ่าขนนก (ตะวันตก)', p: () => [S.tribes[1] && !S.tribes[1].alive ? 1 : 0, 1], r: { wood: 200, stone: 200 } },
    { th: 'อัปหอหัวหน้าเป็นขั้น 3', p: () => [G.hallLvl(), 3], r: { bone: 150 } },
    { th: 'ล้มเผ่าน้ำแข็ง (ตะวันออก)', p: () => [S.tribes[3] && !S.tribes[3].alive ? 1 : 0, 1], r: { food: 300, bone: 150 } },
    { th: 'ล้มเผ่ากะโหลก (เหนือ ใกล้ภูเขาไฟ)', p: () => [S.tribes[2] && !S.tribes[2].alive ? 1 : 0, 1], r: { stone: 300 } },
    { th: 'สร้างอนุสาวรีย์ทีเร็กซ์', p: () => [cntB('monument'), 1], r: { food: 500 } },
  ];
  function questStep() {
    const q = QUESTS[S.quest || 0]; if (!q || pub.mode !== 'play') return; const [a, b] = q.p();
    if (a >= b) { for (const r in q.r) S.res[r] += q.r[r]; G.S.msgs.push({ text: 'ภารกิจสำเร็จ! ' + q.th, col: '#9affc0', t: S.t, dur: 5 }); S.quest = (S.quest || 0) + 1; if (window.DINO) DINO.done(); }
  }

  /* ---------- drawing helpers */
  function rr(x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  function panel(x, y, w, h, o = {}) {
    rr(x, y, w, h, 9 * U); c.fillStyle = o.bg || 'rgba(36,22,16,.92)'; c.fill(); c.lineWidth = 2 * U; c.strokeStyle = o.bd || '#b98a4e'; c.stroke();
    rr(x + 3 * U, y + 3 * U, w - 6 * U, h - 6 * U, 7 * U); c.lineWidth = U; c.strokeStyle = 'rgba(255,220,160,.13)'; c.stroke();
    if (o.block !== false) st.btns.push({ x, y, w, h, on: null, id: 'blk' });
  }
  function T(s, x, y, sz, col = '#fff3dc', al = 'left', wt = 600, max) {
    c.font = F(sz, wt); c.textAlign = al; c.textBaseline = 'middle'; c.lineJoin = 'round';
    c.lineWidth = Math.max(2, 3.2 * U * sz / 14); c.strokeStyle = 'rgba(22,10,6,.9)'; if (max) { c.strokeText(s, x, y, max); c.fillStyle = col; c.fillText(s, x, y, max); } else { c.strokeText(s, x, y); c.fillStyle = col; c.fillText(s, x, y); }
  }
  const tw = (s, sz, wt = 600) => { c.font = F(sz, wt); return c.measureText(s).width; };
  function wrap(s, x, y, w, sz, col, lh = 1.35) { c.font = F(sz); const words = s.split(' '); let line = '', yy = y;
    for (const wd of words) { const t = line ? line + ' ' + wd : wd; if (c.measureText(t).width > w && line) { T(line, x, yy, sz, col); line = wd; yy += sz * U * lh; } else line = t; } if (line) T(line, x, yy, sz, col); return yy + sz * U * lh; }
  const COLS = { wood: ['#8a5a32', '#6a3e20', '#2a140a'], green: ['#4f8a3a', '#356a26', '#142a0c'], red: ['#a8402e', '#7c2a1c', '#2a0c06'], gold: ['#c8902e', '#9a6a1c', '#3a2208'], grey: ['#5a524c', '#46403a', '#1a1614'], blue: ['#3a6a9a', '#284e76', '#0c1a2a'] };
  function button(x, y, w, h, label, on, o = {}) {
    const id = o.id || label, b = { x, y, w, h, on: o.disabled ? (o.why ? () => say(o.why) : null) : on, id, down: o.down }; st.btns.push(b);
    const [a, bb, e] = COLS[o.disabled ? 'grey' : (o.col || 'wood')], pr = st.press && st.press.id === id;
    rr(x, y + (pr ? 2 * U : 0), w, h, 8 * U); const g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, pr ? bb : a); g.addColorStop(1, bb); c.fillStyle = g; c.fill();
    c.lineWidth = 2 * U; c.strokeStyle = e; c.stroke(); if (!pr) { c.beginPath(); c.moveTo(x + 8 * U, y + 3 * U); c.lineTo(x + w - 8 * U, y + 3 * U); c.strokeStyle = 'rgba(255,240,200,.28)'; c.lineWidth = 2 * U; c.stroke(); }
    if (o.icon) { const s = Math.min(w, h) * (label ? .62 : .8); thumb(o.icon, x + w / 2 - s / 2, y + (label ? 4 * U : (h - s) / 2) + (pr ? 2 * U : 0), s, s, o.anim, o.dir, o.fi || 0); }
    if (label) T(label, x + w / 2, o.icon ? y + h - 11 * U + (pr ? 2 * U : 0) : y + h / 2 + (pr ? 2 * U : 0), o.sz || 13, o.disabled ? '#b8aca0' : '#fff3dc', 'center', 600, w - 6 * U);
    return b;
  }
  /* a picture from the atlas (the same frame the 3D card shows), scaled to fit, feet at the bottom */
  function thumb(spr, x, y, w, h, anim = 'stand', dir = 'se', fi = 0, alpha = 1) {
    const A = CARDS.ATL; if (!A || !A.sprites[spr]) return false; const Fr = CARDS.frames(spr, anim, dir) || CARDS.frames(spr, 'stand', dir); if (!Fr) return false;
    const f = A.frames[Fr.f[Math.min(Fr.f.length - 1, fi)]], im = IMG[f[0]]; if (!im || !im.complete) return false;
    const s = Math.min(w / f[3], h / f[4]), k = s >= 1 ? Math.floor(s) : s, dw = f[3] * k, dh = f[4] * k;
    c.save(); c.globalAlpha = alpha; c.imageSmoothingEnabled = false; if (Fr.flip < 0) { c.translate(x + w / 2, 0); c.scale(-1, 1); c.translate(-(x + w / 2), 0); }
    c.drawImage(im, f[1], f[2], f[3], f[4], x + (w - dw) / 2, y + h - dh, dw, dh); c.restore(); return true;
  }
  function icon(r, x, y, s) {
    if (thumb('i_' + r, x, y, s, s)) return;
    c.save(); c.translate(x + s / 2, y + s / 2); const k = s / 20; c.scale(k, k); c.lineWidth = 2; c.strokeStyle = '#1a0e08';
    if (r === 'food') { for (const [a, b] of [[-4, 2], [3, 3], [0, -3]]) { c.beginPath(); c.arc(a, b, 4.2, 0, 7); c.fillStyle = '#d0384a'; c.fill(); c.stroke(); c.fillStyle = '#ff9aa6'; c.fillRect(a - 2, b - 2, 2, 2); } c.fillStyle = '#4a9a3a'; c.fillRect(-1, -9, 3, 4); }
    else if (r === 'wood') { rr(-8, -4, 16, 9, 3); c.fillStyle = '#8a5a30'; c.fill(); c.stroke(); c.beginPath(); c.ellipse(7, .5, 3, 4.5, 0, 0, 7); c.fillStyle = '#e0b878'; c.fill(); c.stroke(); }
    else if (r === 'stone') { c.beginPath(); c.moveTo(-8, 5); c.lineTo(-6, -4); c.lineTo(1, -7); c.lineTo(8, -2); c.lineTo(7, 6); c.closePath(); c.fillStyle = '#9a9aa2'; c.fill(); c.stroke(); c.fillStyle = '#c8c8d0'; c.fillRect(-4, -4, 4, 3); }
    else if (r === 'bone') { c.fillStyle = '#efe6d2'; c.beginPath(); c.rect(-6, -2, 12, 4); for (const a of [-7, 7]) for (const b of [-3, 3]) c.moveTo(a + 3, b), c.arc(a, b, 3, 0, 7); c.fill(); c.stroke(); }
    else if (r === 'pop') { c.fillStyle = '#f0c890'; c.beginPath(); c.arc(0, -4, 4.5, 0, 7); c.fill(); c.stroke(); rr(-7, 1, 14, 8, 4); c.fillStyle = '#c86a3a'; c.fill(); c.stroke(); }
    else if (r === 'sun') { c.fillStyle = '#ffd04a'; c.beginPath(); c.arc(0, 0, 6, 0, 7); c.fill(); c.stroke(); }
    else if (r === 'moon') { c.fillStyle = '#e8eaff'; c.beginPath(); c.arc(0, 0, 6, 0, 7); c.fill(); c.stroke(); c.fillStyle = '#3a3a6a'; c.beginPath(); c.arc(3, -2, 5, 0, 7); c.fill(); }
    c.restore();
  }
  function costRow(cst, x, y, sz = 12, max) { let xx = x; if (!cst) return 0; for (const r in cst) { const ok = S.res[r] >= cst[r]; icon(r, xx, y - sz * U * .6, sz * U * 1.2); xx += sz * U * 1.3; const s = String(cst[r]); T(s, xx, y, sz, ok ? '#fff3dc' : '#ff8a7a'); xx += tw(s, sz) + 6 * U; } return xx - x; }
  function bar(x, y, w, h, f, col, bg = 'rgba(0,0,0,.6)') { c.fillStyle = bg; c.fillRect(x - 1, y - 1, w + 2, h + 2); c.fillStyle = col; c.fillRect(x, y, w * clamp(f, 0, 1), h); }
  function say(t, col = '#ffcf9a') { S.msgs.push({ text: t, col, t: S.t, dur: 2.5 }); if (S.msgs.length > 6) S.msgs.shift(); }

  /* ---------- setup */
  function init(canvas) {
    cv = canvas; c = cv.getContext('2d'); mmBase = W.minimap();
    for (let i = 0; i < CARDS.ATL.pages; i++) { const im = new Image(); im.src = `art/dino/atlas_${i}.png?v=${window.DINO_V || 1}`; IMG[i] = im; }
    cv.addEventListener('pointerdown', down); cv.addEventListener('pointermove', move); cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    cv.addEventListener('wheel', e => { e.preventDefault(); if (pub.mode === 'play') DINO.zoom(e.deltaY > 0 ? -1 : 1); }, { passive: false });
    cv.addEventListener('contextmenu', e => e.preventDefault());
    addEventListener('keydown', e => { st.keys[e.code] = true; key(e); }); addEventListener('keyup', e => { st.keys[e.code] = false; });
    resize(innerWidth, innerHeight); pub.mode = 'title'; S.quest = S.quest || 0;
  }
  function resize(w, h) { if (!cv) return; SW = w; SH = h; DPR = Math.min(2, devicePixelRatio || 1); cv.width = SW * DPR; cv.height = SH * DPR; U = clamp(Math.min(SW, SH) / 400, .82, 1.7); MM = Math.round(Math.min(130 * U, SH * .34)); }
  function start(cont) {
    if (cont && G.load()) say('เล่นต่อจากที่บันทึกไว้', '#c8ffb0'); else { G.wipe(); }
    S.started = true; pub.mode = 'play'; const h = S.tribes[0].hall; DINO.CAM.tx = h.x; DINO.CAM.tz = h.z + 6; DINO.click();
  }

  /* ---------- input */
  const P = new Map(); let pinch = null;
  function hit(x, y) { for (let i = st.btns.length - 1; i >= 0; i--) { const b = st.btns[i]; if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return b; } return null; }
  function down(e) {
    try { cv.setPointerCapture(e.pointerId); } catch (er) { } if (typeof ac === 'function') { const a = ac(); if (a && a.state === 'suspended') a.resume(); }
    const p = { id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, moved: 0, kind: 'map', mouse: e.pointerType === 'mouse', t: performance.now() };
    const b = hit(p.x, p.y);
    if (b) { p.kind = 'btn'; p.btn = b; if (b.on) { st.press = b; if (b.down) { b.on(); p.fired = true; } } if (b.id === 'bstrip') { p.kind = 'scroll'; p.s0 = st.bscroll; } }
    else if (pub.mode === 'play' && S.hero && p.x < SW * .5 && !p.mouse) { p.kind = 'stick'; st.stick = { id: p.id, ox: p.x, oy: p.y, x: p.x, y: p.y }; }
    P.set(e.pointerId, p);
    const maps = [...P.values()].filter(q => q.kind === 'map'); if (maps.length === 2) { pinch = { d: Math.hypot(maps[0].x - maps[1].x, maps[0].y - maps[1].y), k: DINO.PX.k }; }
  }
  function move(e) {
    const p = P.get(e.pointerId);
    if (!p) { if (e.pointerType === 'mouse' && st.place && pub.mode === 'play') { const w = DINO.toWorld(e.clientX, e.clientY); st.place.x = w.x; st.place.z = w.z; } st.hover = [e.clientX, e.clientY]; return; }
    const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; p.moved = Math.max(p.moved, Math.hypot(p.x - p.sx, p.y - p.sy));
    if (p.kind === 'stick') { st.stick.x = p.x; st.stick.y = p.y; return; }
    if (p.kind === 'scroll') { if (p.moved > 8) { st.press = null; st.bscroll = p.s0 - (p.x - p.sx); } return; }
    if (p.kind === 'btn') { if (p.moved > 14) st.press = null; return; }
    if (p.kind === 'map' && pub.mode === 'play') {
      const maps = [...P.values()].filter(q => q.kind === 'map');
      if (maps.length >= 2 && pinch) { const d = Math.hypot(maps[0].x - maps[1].x, maps[0].y - maps[1].y), r = d / pinch.d; const want = clamp(Math.round(pinch.k * r), 1, DINO.PX.kmax); if (want !== DINO.PX.k) DINO.zoom(want - DINO.PX.k); return; }
      if (p.mouse && st.place) { const w = DINO.toWorld(p.x, p.y); st.place.x = w.x; st.place.z = w.z; }
      if (p.moved > 8 && !(st.place && p.mouse)) { const m = W.TW / DINO.PX.T; DINO.CAM.tx -= dx * m; DINO.CAM.tz -= dy * m / W.SINP; DINO.CAM.x -= dx * m; DINO.CAM.z -= dy * m / W.SINP; if (!S.hero) DINO.CAM.follow = null; }
    }
  }
  function up(e) {
    const p = P.get(e.pointerId); P.delete(e.pointerId); if (!p) return; if (P.size < 2) pinch = null;
    if (p.kind === 'stick') { st.stick = null; return; }
    if (p.kind === 'btn' || p.kind === 'scroll') { const b = hit(p.x, p.y); if (st.press && b && b.id === st.press.id && b.on && !p.fired && p.moved < 14) { b.on(p.x, p.y); DINO.click(); } else if (p.kind === 'scroll' && p.moved <= 8) { const bb = cardAt(p.x, p.y); if (bb) { bb.on(); DINO.click(); } } st.press = null; return; }
    if (p.kind === 'map' && p.moved < 10 && pub.mode === 'play') tap(p.x, p.y, p.mouse);
  }
  function cardAt(x, y) { for (let i = st.btns.length - 1; i >= 0; i--) { const b = st.btns[i]; if (b.card && x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return b; } return null; }
  function key(e) {
    if (pub.mode !== 'play') { if (e.code === 'Enter' || e.code === 'Space') start(G.hasSave()); return; }
    const k = e.code;
    if (k === 'Escape') { if (st.place) st.place = null; else if (st.panel) closePanel(); else if (st.army) st.army = false; else if (S.hero) heroMode(false); }
    if (k === 'KeyB') togglePanel('build'); if (k === 'KeyJ') togglePanel('jobs'); if (k === 'KeyH') heroMode(!S.hero); if (k === 'KeyG') armyMode(!st.army);
    if (S.hero && (k === 'Digit1' || k === 'KeyU')) skillBtn(0); if (S.hero && (k === 'Digit2' || k === 'KeyI')) skillBtn(1); if (S.hero && (k === 'Digit3' || k === 'KeyO')) skillBtn(2);
    if (k === 'Equal' || k === 'NumpadAdd') DINO.zoom(1); if (k === 'Minus' || k === 'NumpadSubtract') DINO.zoom(-1);
    if (k === 'KeyP') pub.paused = !pub.paused; if (k === 'Home') { const h = S.tribes[0].hall; DINO.CAM.tx = h.x; DINO.CAM.tz = h.z + 6; }
  }
  /* screen pick of a card: the picture's box on screen (front-most wins) */
  function pickCard(x, y) {
    const A = CARDS.ATL, Tt = DINO.PX.T; let best = null, bz = -1e9;
    const test = (e, spr, anim, dir) => { const Fr = CARDS.frames(spr, anim, dir); if (!Fr) return; const f = A.frames[Fr.f[0]]; const [sx, sy] = DINO.toScreen(e.x, e.y, e.z);
      const l = sx - (Fr.flip < 0 ? f[3] - f[5] : f[5]) * Tt, t = sy - f[6] * Tt; if (x >= l && x <= l + f[3] * Tt && y >= t && y <= t + f[4] * Tt && e.z > bz) { bz = e.z; best = e; } };
    for (const b of G.BLDS) if (!b.dead && !b.deco && Math.abs(b.x - DINO.CAM.x) < 80) test(b, b.spr, 'stand', 'se');
    for (const u of G.UNITS) if (!u.dead && Math.abs(u.x - DINO.CAM.x) < 80 && (u.tribe !== 0 || u.k === 'chief')) test(u, u.spr, 'stand', u.beast ? 'se' : 's');
    return best;
  }
  function tap(x, y, mouse) {
    const w = DINO.toWorld(x, y);
    if (st.place) { const pl = st.place; if (pl.k === 'wall') { if (!pl.a) { pl.a = { x: w.x, z: w.z }; pl.x = w.x; pl.z = w.z; return; } pl.x = w.x; pl.z = w.z; if (mouse) confirmPlace(); return; }
      pl.x = w.x; pl.z = w.z; if (mouse) confirmPlace(); return; }
    const e = pickCard(x, y);
    if (st.army) { if (e) { G.CMD.army(e.x, e.z); } else G.CMD.army(w.x, w.z); return; }
    if (S.hero) return;
    if (e && e.t === 'b') { st.sel = e; st.selU = null; st.panel = 'bld'; return; }
    if (e && e.t === 'u') { st.selU = e; st.sel = null; st.panel = 'unit'; return; }
    closePanel();
  }
  function confirmPlace() { const pl = st.place; if (!pl) return;
    if (pl.k === 'wall') { if (!pl.a) return; const n = G.CMD.wallLine(pl.a.x, pl.a.z, pl.x, pl.z); if (n) { DINO.done(); pl.a = { x: pl.x, z: pl.z }; } return; }
    const b = G.CMD.place(pl.k, pl.x, pl.z); if (b) { DINO.done(); if (!(st.keys.ShiftLeft || st.keys.ShiftRight)) st.place = null; } }
  function closePanel() { st.panel = null; st.sel = null; st.selU = null; }
  function togglePanel(p) { if (S.hero) heroMode(false); st.army = false; st.place = null; if (st.panel === p) closePanel(); else { closePanel(); st.panel = p; } }
  function armyMode(on) { if (on && S.hero) heroMode(false); st.army = on; st.place = null; closePanel(); if (on && !G.soldiers().length) say('ยังไม่มีนักรบ: สร้างค่ายนักรบแล้วฝึก'); }
  function heroMode(on) { if (on && (!S.chief || S.chief.dead)) { say('หัวหน้ายังไม่ฟื้น'); return; } st.army = false; st.place = null; closePanel(); G.CMD.hero(on); DINO.CAM.follow = on ? S.chief : null; if (on) DINO.CAM.follow = S.chief; }
  function skillBtn(n) { if (G.CMD.skill(n)) DINO.click(); }

  /* ---------- per frame, before the camera: keys pan / move the chief */
  function preCam(dt) {
    if (pub.mode === 'title') { const a = performance.now() / 9000; DINO.CAM.follow = null; DINO.CAM.tx = W.TRIBES[0].x + Math.sin(a) * 24; DINO.CAM.tz = W.TRIBES[0].z + 2 + Math.cos(a * .7) * 8; return; }
    const K = st.keys; let ix = (K.KeyD || K.ArrowRight ? 1 : 0) - (K.KeyA || K.ArrowLeft ? 1 : 0), iz = (K.KeyS || K.ArrowDown ? 1 : 0) - (K.KeyW || K.ArrowUp ? 1 : 0);
    if (S.hero) { if (st.stick) { const dx = st.stick.x - st.stick.ox, dy = st.stick.y - st.stick.oy, l = Math.hypot(dx, dy), m = Math.min(1, l / (46 * U)); if (l > 6) { ix = dx / l * m; iz = dy / l * m; } }
      G.CMD.heroIn(ix, iz); if (S.chief && !S.chief.dead) DINO.CAM.follow = S.chief; }
    else if (ix || iz) { const sp = 40 * dt / DINO.PX.k * 2; DINO.CAM.tx += ix * sp; DINO.CAM.tz += iz * sp; DINO.CAM.follow = null; }
    if (S.hero && (!S.chief || S.chief.dead)) { G.CMD.hero(false); DINO.CAM.follow = null; }
  }

  /* ---------- the HUD */
  function draw(now, dt) {
    st.t = now; st.btns = []; c.setTransform(DPR, 0, 0, DPR, 0, 0); c.clearRect(0, 0, SW, SH);
    if (pub.mode === 'title') return drawTitle(now);
    questStep();
    worldMarks(now);
    if (st.place) placeGhost(now);
    topBar(now); messages(now); raidArrows(now);
    if (S.hero) heroHUD(now); else { minimap(now); mainButtons(); }
    if (st.panel === 'build') buildPanel(); else if (st.panel === 'bld' && st.sel) bldPanel(st.sel); else if (st.panel === 'unit' && st.selU) unitPanel(st.selU); else if (st.panel === 'jobs') jobsPanel();
    if (st.place) placeBar(); if (st.army) armyBar();
    if (st.help) helpPanel();
    if (S.over === 'win' || S.over === 'lose') overPanel();
    if (pub.paused) { T('หยุดชั่วคราว', SW / 2, SH / 2, 26, '#fff3dc', 'center', 800); }
  }
  function topBar(now) {
    const h = 30 * U, y = 6 * U; let x = 8 * U + (window.visualViewport ? 0 : 0);
    for (const r of D.RES) { const w = 74 * U; panel(x, y, w, h, { block: true }); icon(r, x + 4 * U, y + 4 * U, h - 8 * U); T(fmt(S.res[r]), x + h + 2 * U, y + h / 2, 14, '#fff3dc'); x += w + 4 * U; }
    { const w = 70 * U, used = G.popUsed(), cap = G.popCap(); panel(x, y, w, h); icon('pop', x + 4 * U, y + 4 * U, h - 8 * U); T(used + '/' + cap, x + h + 2 * U, y + h / 2, 14, used >= cap ? '#ff9a7a' : '#fff3dc'); x += w + 4 * U; }
    /* right: day, speed, pause, help */
    let rx = SW - 8 * U; const bw = 36 * U;
    rx -= bw; button(rx, y, bw, h, '?', () => { st.help = !st.help; }, { id: 'help' }); rx -= bw + 4 * U;
    button(rx, y, bw, h, pub.paused ? '>' : 'II', () => { pub.paused = !pub.paused; }, { id: 'pause' }); rx -= bw + 4 * U;
    button(rx, y, bw, h, 'x' + DINO.speed, () => { DINO.speed = DINO.speed >= 3 ? 1 : DINO.speed + 1; }, { id: 'spd', col: DINO.speed > 1 ? 'gold' : 'wood' }); rx -= 88 * U + 4 * U;
    panel(rx, y, 88 * U, h); icon(S.night > .5 ? 'moon' : 'sun', rx + 4 * U, y + 4 * U, h - 8 * U); T('วันที่ ' + S.day, rx + h + 2 * U, y + h / 2, 13);
    /* quest + next raid (left, under the resources) */
    let qy = y + h + 6 * U; const q = QUESTS[S.quest || 0];
    if (q) { const [a, b] = q.p(), s = 'ภารกิจ: ' + q.th, w = Math.min(SW * .52, tw(s, 12) + 70 * U); panel(8 * U, qy, w, 24 * U, { bg: 'rgba(40,30,12,.88)', bd: '#d8b060' }); T(s, 14 * U, qy + 12 * U, 12, '#ffe8a8', 'left', 600, w - 64 * U); T(Math.min(a, b) + '/' + b, 8 * U + w - 8 * U, qy + 12 * U, 12, '#c8ffb0', 'right'); qy += 28 * U; }
    let nid = 0, nt = 1e9; for (const id of [1, 2, 3]) { const tr = S.tribes[id]; if (tr && tr.alive && tr.next - S.t < nt) { nt = tr.next - S.t; nid = id; } }
    if (nid) { const s = D.RIVAL[nid].th + ' จะบุกใน ' + mmss(nt), w = tw(s, 12) + 26 * U, warn = nt < 30; panel(8 * U, qy, w, 22 * U, { bg: warn ? 'rgba(90,20,14,.9)' : 'rgba(36,22,16,.85)', bd: warn ? '#ff7a5a' : '#8a6a4a' });
      c.fillStyle = '#' + W.TRIBES[nid].col.toString(16).padStart(6, '0'); c.fillRect(14 * U, qy + 7 * U, 8 * U, 8 * U); T(s, 26 * U, qy + 11 * U, 12, warn && Math.floor(now * 3) % 2 ? '#ffd0a0' : '#fff3dc'); }
    /* chief card (right, under the day) */
    const ch = S.chief; const cw = 150 * U, cy = y + h + 6 * U, cx0 = SW - 8 * U - cw;
    panel(cx0, cy, cw, 34 * U, { block: false }); thumb('chief', cx0 + 3 * U, cy + 2 * U, 30 * U, 30 * U, 'stand', 's');
    if (ch && !ch.dead) { T('หัวหน้า Lv ' + ch.lvl, cx0 + 36 * U, cy + 10 * U, 11); bar(cx0 + 36 * U, cy + 19 * U, cw - 44 * U, 5 * U, ch.hp / ch.max, '#5ad04a'); bar(cx0 + 36 * U, cy + 27 * U, cw - 44 * U, 3 * U, ch.xp / (100 * Math.pow(ch.lvl, 1.35)), '#ffd04a'); }
    else T('ฟื้นใน ' + mmss((S.chiefBack || S.t) - S.t), cx0 + 36 * U, cy + 17 * U, 12, '#ff9a8a');
  }
  function messages(now) {
    let y = 46 * U + (QUESTS[S.quest || 0] ? 30 * U : 0) + 26 * U; const list = S.msgs.filter(m => S.t - m.t < m.dur);
    for (const m of list.slice(-4)) { const a = clamp((m.dur - (S.t - m.t)) * 2, 0, 1); c.globalAlpha = a; T(m.text, SW / 2, y, 15, m.col, 'center', 800, SW * .7); c.globalAlpha = 1; y += 22 * U; }
  }
  function mainButtons() {
    const s = 60 * U, g = 6 * U, y = SH - s - 8 * U; let x = SW - 8 * U - s;
    const B = (label, icon0, on, o = {}) => { button(x, y, s, s, label, on, Object.assign({ icon: icon0, sz: 12 }, o)); x -= s + g; };
    B('สร้าง', 'hut_a', () => togglePanel('build'), { col: st.panel === 'build' ? 'gold' : 'wood', id: 'm_build' });
    B('ทัพ', 'spear', () => armyMode(!st.army), { col: st.army ? 'gold' : 'wood', id: 'm_army', dir: 'se' });
    B('หัวหน้า', 'chief', () => heroMode(true), { id: 'm_hero', dir: 's' });
    B('งาน', 'worker_m', () => togglePanel('jobs'), { col: st.panel === 'jobs' ? 'gold' : 'wood', id: 'm_jobs', dir: 's' });
    /* zoom */
    const zs = 34 * U; button(SW - 8 * U - zs, y - zs - 6 * U, zs, zs, '+', () => DINO.zoom(1), { id: 'zin' }); button(SW - 8 * U - zs * 2 - 4 * U, y - zs - 6 * U, zs, zs, '-', () => DINO.zoom(-1), { id: 'zout' });
  }
  function minimap(now) {
    const x = 8 * U, y = SH - MM - 8 * U; st.mmRect = [x, y, MM, MM];
    panel(x - 3 * U, y - 3 * U, MM + 6 * U, MM + 6 * U, { block: false });
    c.imageSmoothingEnabled = false; c.drawImage(mmBase, x, y, MM, MM); const k = MM / W.MW;
    for (const T0 of W.TRIBES) { const tr = S.tribes[T0.id]; if (!tr) continue; c.fillStyle = tr.alive || T0.id === 0 ? '#' + T0.col.toString(16).padStart(6, '0') : '#606060'; c.fillRect(x + T0.x * k - 4, y + T0.z * k - 4, 8, 8); c.strokeStyle = '#000'; c.lineWidth = 1; c.strokeRect(x + T0.x * k - 4, y + T0.z * k - 4, 8, 8); }
    for (const b of G.BLDS) if (b.tribe === 0 && !b.dead) { c.fillStyle = '#ffb060'; c.fillRect(x + b.x * k - 1.5, y + b.z * k - 1.5, 3, 3); }
    for (const u of G.UNITS) { if (u.dead) continue; if (u.tribe === 0) c.fillStyle = u === S.chief ? '#ffff60' : '#ffffff'; else if (u.tribe > 0) c.fillStyle = '#ff4030'; else if (u.st.kind === 'boss') c.fillStyle = '#ff60ff'; else continue; c.fillRect(x + u.x * k - 1, y + u.z * k - 1, u === S.chief ? 3 : 2, u === S.chief ? 3 : 2); }
    for (const g of S.raids) { const m = mid(g.units); if (!m) continue; c.strokeStyle = Math.floor(now * 4) % 2 ? '#ff3020' : '#ffd0a0'; c.lineWidth = 2; c.beginPath(); c.arc(x + m[0] * k, y + m[1] * k, 6, 0, 7); c.stroke(); }
    const vw = DINO.PX.bw * W.TW, vd = DINO.PX.bh * W.TW / W.SINP; c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = 1.5; c.strokeRect(x + (DINO.CAM.x - vw / 2) * k, y + (DINO.CAM.z - vd / 2) * k, vw * k, vd * k);
    st.btns.push({ x, y, w: MM, h: MM, id: 'mm', on: (px, py) => { const wx = (px - x) / k, wz = (py - y) / k; if (st.army) G.CMD.army(wx, wz); else { DINO.CAM.tx = wx; DINO.CAM.tz = wz; DINO.CAM.follow = null; } } });
  }
  const mid = us => { let n = 0, x = 0, z = 0; for (const u of us) if (!u.dead) { x += u.x; z += u.z; n++; } return n ? [x / n, z / n] : null; };
  function raidArrows(now) {
    for (const g of S.raids) { const m = mid(g.units); if (!m) continue; const [sx, sy] = DINO.toScreen(m[0], W.h(m[0], m[1]), m[1]); const M = 40 * U;
      if (sx > M && sx < SW - M && sy > M * 2 && sy < SH - M) { T('!', sx, sy - 70 * DINO.PX.T, 22, Math.floor(now * 4) % 2 ? '#ff4030' : '#ffd0a0', 'center', 800); continue; }
      const cx = SW / 2, cy = SH / 2 + 10 * U, dx = sx - cx, dy = sy - cy, k = Math.min((SW / 2 - M * 1.4) / Math.abs(dx || 1), (SH / 2 - 96 * U) / Math.abs(dy || 1)), ax = cx + dx * k, ay = cy + dy * k, a = Math.atan2(dy, dx);
      c.save(); c.translate(ax, ay); c.rotate(a); c.beginPath(); c.moveTo(18 * U, 0); c.lineTo(-8 * U, -12 * U); c.lineTo(-8 * U, 12 * U); c.closePath(); c.fillStyle = Math.floor(now * 3) % 2 ? '#ff3a20' : '#ffb080'; c.fill(); c.lineWidth = 2 * U; c.strokeStyle = '#2a0800'; c.stroke(); c.restore();
      T(D.RIVAL[g.id].th + ' ' + g.units.length, ax - Math.cos(a) * 30 * U, ay - Math.sin(a) * 22 * U, 11, '#ffd0b0', 'center');
      st.btns.push({ x: ax - 22 * U, y: ay - 22 * U, w: 44 * U, h: 44 * U, id: 'raid' + g.id, on: () => { DINO.CAM.tx = m[0]; DINO.CAM.tz = m[1]; DINO.CAM.follow = null; if (S.hero) heroMode(false); } }); }
  }
  /* HP bars, build progress, floating numbers, the army flag */
  function worldMarks(now) {
    const Tt = DINO.PX.T, v = CARDS.view;
    for (const u of G.UNITS) { if (u.dead || u.x < v.x0 || u.x > v.x1 || u.z < v.z0 || u.z > v.z1) continue; if (u.hp >= u.max && !u.st.boss && u !== st.selU) continue;
      const S0 = CARDS.sprite(u.spr); if (!S0) continue; const [sx, sy] = DINO.toScreen(u.x, u.y, u.z), hh = (S0.tall || S0.h) * Tt * (u.beast ? .78 : .74), w = Math.max(16, Math.min(60, u.max / 12)) * U;
      bar(sx - w / 2, sy - hh - 6 * U, w, 3 * U, u.hp / u.max, u.tribe === 0 ? '#5ad04a' : u.tribe > 0 ? '#ff4a3a' : '#ffa040'); if (u.st.boss) T(u.st.th || '', sx, sy - hh - 14 * U, 10, '#ffb0a0', 'center'); }
    for (const b of G.BLDS) { if (b.dead || b.deco || b.x < v.x0 || b.x > v.x1 || b.z < v.z0 || b.z > v.z1) continue; const S0 = CARDS.sprite(b.spr); if (!S0) continue;
      const [sx, sy] = DINO.toScreen(b.x, b.y, b.z), hh = (S0.tall || S0.h) * Tt * .9, w = 44 * U;
      if (b.build < 1) { bar(sx - w / 2, sy - hh - 8 * U, w, 5 * U, b.build, '#ffd04a'); T(Math.floor(b.build * 100) + '%', sx, sy - hh - 16 * U, 10, '#ffe8a0', 'center'); }
      else if (b.hp < b.max) bar(sx - w / 2, sy - hh - 6 * U, w, 4 * U, b.hp / b.max, b.tribe === 0 ? '#5ad04a' : '#ff4a3a');
      if (b.queue && b.queue.length && b.tribe === 0) { const q = b.queue[0]; bar(sx - w / 2, sy - hh + 2 * U, w, 3 * U, q.t / q.need, '#60c0ff'); }
      if (st.sel === b) { c.strokeStyle = Math.floor(now * 3) % 2 ? '#ffe080' : '#fff'; c.lineWidth = 2 * U; const pw = b.w * W.GC / 2, pd = b.d * W.GC / 2; poly([[b.x - pw, b.z - pd], [b.x + pw, b.z - pd], [b.x + pw, b.z + pd], [b.x - pw, b.z + pd]], null, c.strokeStyle); } }
    for (const f of G.FLOAT) { const [sx, sy] = DINO.toScreen(f.x, f.y, f.z), a = clamp(2 - f.t * (f.big ? 1.1 : 2), 0, 1); c.globalAlpha = a; T(String(f.v), sx, sy - f.t * 26 * U, f.big ? 13 : 11, f.col, 'center', 800); c.globalAlpha = 1; }
    if (S.armyMark && S.t - S.armyMark.t < 2.5) { const [sx, sy] = DINO.toScreen(S.armyMark.x, W.h(S.armyMark.x, S.armyMark.z), S.armyMark.z), k = 1 - (S.t - S.armyMark.t) / 2.5; c.strokeStyle = 'rgba(255,220,120,' + k + ')'; c.lineWidth = 3 * U; c.beginPath(); c.ellipse(sx, sy, 22 * U * (1.4 - k * .4), 10 * U * (1.4 - k * .4), 0, 0, 7); c.stroke(); }
    if (st.selU && !st.selU.dead) { const u = st.selU, [sx, sy] = DINO.toScreen(u.x, u.y, u.z); c.strokeStyle = '#ffe080'; c.lineWidth = 2 * U; c.beginPath(); c.ellipse(sx, sy, u.rad * 1.6 / W.TW * Tt, u.rad * .9 / W.TW * Tt, 0, 0, 7); c.stroke(); }
    /* eggs: a small marker so the chief can find them */
    if (S.hero) for (const n of G.NESTS) if (n.egg) { const [sx, sy] = DINO.toScreen(n.x, n.y, n.z); if (sx > 0 && sx < SW && sy > 0 && sy < SH) T('ไข่', sx, sy - 26 * U, 10, '#ffe48a', 'center', 800); }
  }
  function poly(pts, fill, stroke) { c.beginPath(); pts.forEach(([x, z], i) => { const [sx, sy] = DINO.toScreen(x, W.h(x, z), z); i ? c.lineTo(sx, sy) : c.moveTo(sx, sy); }); c.closePath(); if (fill) { c.fillStyle = fill; c.fill(); } if (stroke) { c.strokeStyle = stroke; c.stroke(); } }

  /* ---------- build menu */
  function buildPanel() {
    const h = 112 * U, y = SH - h - 8 * U, x0 = 8 * U, w = SW - 16 * U; panel(x0, y, w, h);
    const cw = 92 * U, g = 6 * U, list = D.BUILD_ORDER, inner = w - 50 * U, total = list.length * (cw + g); st.bscroll = clamp(st.bscroll, 0, Math.max(0, total - inner));
    st.btns.push({ x: x0, y, w: inner, h, id: 'bstrip', on: null });
    c.save(); c.beginPath(); c.rect(x0 + 4 * U, y, inner, h); c.clip();
    list.forEach((k, i) => { const B = D.BLD[k], bx = x0 + 8 * U + i * (cw + g) - st.bscroll, by = y + 6 * U; if (bx > SW || bx + cw < 0) return;
      const lock = (B.hall || 1) > G.hallLvl(), ok = G.afford(B.cost) && !lock;
      rr(bx, by, cw, h - 12 * U, 7 * U); c.fillStyle = lock ? 'rgba(40,36,34,.95)' : ok ? 'rgba(92,60,34,.95)' : 'rgba(64,44,30,.95)'; c.fill(); c.lineWidth = 2 * U; c.strokeStyle = ok ? '#e0b060' : '#5a4434'; c.stroke();
      thumb(B.spr[0], bx + 6 * U, by + 4 * U, cw - 12 * U, 46 * U, 'stand', 'se', 0, lock ? .4 : 1);
      T(B.th, bx + cw / 2, by + 58 * U, 11.5, lock ? '#9a8a7a' : '#fff3dc', 'center', 600, cw - 6 * U);
      if (lock) T('หอขั้น ' + B.hall, bx + cw / 2, by + 78 * U, 11, '#ff9a7a', 'center'); else { const cs = B.cost || {}; let n = Object.keys(cs).length; const sz = n > 2 ? 9.5 : 11; c.font = F(sz); const wd = costW(cs, sz); costRow(cs, bx + cw / 2 - wd / 2, by + 80 * U, sz); }
      st.btns.push({ x: bx, y: by, w: cw, h: h - 12 * U, id: 'b_' + k, card: true, on: () => { if (lock) return say('ต้องอัปหอหัวหน้าเป็นขั้น ' + B.hall); st.place = { k, x: DINO.CAM.x, z: DINO.CAM.z + 2 }; st.panel = null; say(B.desc, '#ffe8c0'); } }); });
    c.restore();
    button(x0 + w - 44 * U, y + 8 * U, 38 * U, h - 16 * U, 'ปิด', () => closePanel(), { col: 'red', id: 'bclose', sz: 12 });
  }
  function costW(cs, sz) { let w = 0; for (const r in cs) w += sz * U * 1.3 + tw(String(cs[r]), sz) + 6 * U; return w - 6 * U; }
  function placeGhost(now) {
    const pl = st.place, B = D.BLD[pl.k]; const lineCells = [];
    if (pl.k === 'wall' && pl.a) { const n = Math.max(1, Math.round(Math.hypot(pl.x - pl.a.x, pl.z - pl.a.z) / W.GC)); for (let q = 0; q <= n; q++) lineCells.push([lerp(pl.a.x, pl.x, q / n), lerp(pl.a.z, pl.z, q / n)]); }
    else lineCells.push([pl.x, pl.z]);
    let allOk = true;
    for (const [x, z] of lineCells) { const r = G.CMD.canPlace(pl.k, x, z), A = r.A, x0 = A.i0 * W.GC, z0 = A.j0 * W.GC, x1 = x0 + A.w * W.GC, z1 = z0 + A.d * W.GC; if (!r.ok) allOk = false;
      c.lineWidth = 2 * U; poly([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], r.ok ? 'rgba(90,255,120,.32)' : 'rgba(255,70,50,.38)', r.ok ? '#9aff9a' : '#ff7a6a');
      const Fr = CARDS.frames(B.spr[0], 'stand', 'se'), f = Fr && CARDS.ATL.frames[Fr.f[0]], im = f && IMG[f[0]];
      if (im && im.complete && lineCells.length < 40) { const [sx, sy] = DINO.toScreen(A.x, W.h(A.x, A.z), A.z), Tt = DINO.PX.T; c.globalAlpha = .7; c.imageSmoothingEnabled = false; c.drawImage(im, f[1], f[2], f[3], f[4], sx - f[5] * Tt, sy - f[6] * Tt, f[3] * Tt, f[4] * Tt); c.globalAlpha = 1; }
      if (!r.ok && lineCells.length === 1) { const [sx, sy] = DINO.toScreen(A.x, W.h(A.x, A.z), A.z); T(r.why, sx, sy + 16 * U, 12, '#ff9a8a', 'center', 800); } }
    pl.ok = allOk;
    /* range rings for towers / auras */
    const rg = (B.shoot && B.shoot.rng) || (B.aura && B.aura.r); if (rg && !pl.a) { const pts = []; for (let a = 0; a < 6.3; a += .2) pts.push([pl.x + Math.cos(a) * rg, pl.z + Math.sin(a) * rg]); c.lineWidth = 1.5 * U; poly(pts, null, 'rgba(255,240,180,.7)'); }
  }
  function placeBar() {
    const pl = st.place, B = D.BLD[pl.k], s = pl.k === 'wall' ? (pl.a ? 'แตะจุดถัดไป แล้วกด วาง (สร้างทั้งแนว)' : 'แตะจุดเริ่มรั้ว') : 'แตะพื้นเพื่อย้าย แล้วกด วาง';
    const w = Math.min(SW - 16 * U, tw(B.th + ' · ' + s, 13) + 30 * U), y = SH - 116 * U; panel(SW / 2 - w / 2, y, w, 30 * U); T(B.th + ' · ' + s, SW / 2, y + 15 * U, 13, '#ffe8c0', 'center', 600, w - 12 * U);
    const bw = 96 * U, bh = 50 * U, by = SH - bh - 10 * U;
    button(SW / 2 + 6 * U, by, bw, bh, 'วาง', () => confirmPlace(), { col: pl.ok ? 'green' : 'grey', id: 'pl_ok', sz: 15 });
    button(SW / 2 - bw - 6 * U, by, bw, bh, 'ยกเลิก', () => { st.place = null; }, { col: 'red', id: 'pl_no', sz: 15 });
    const cs = B.cost; if (cs) { const wd = costW(cs, 12); panel(SW / 2 - wd / 2 - 10 * U, by - 30 * U, wd + 20 * U, 24 * U, { block: false }); costRow(cs, SW / 2 - wd / 2, by - 18 * U, 12); }
  }
  function armyBar() {
    const n = G.soldiers().length, s = 'แตะแผนที่ / มินิแมพ = ส่งทัพ ' + n + ' ตัว ไปตีตรงนั้น', w = Math.min(SW - 16 * U, tw(s, 13) + 30 * U), y = 74 * U + 30 * U;
    panel(SW / 2 - w / 2, y, w, 30 * U, { bg: 'rgba(60,40,10,.92)', bd: '#e0b060' }); T(s, SW / 2, y + 15 * U, 13, '#ffe8a8', 'center', 600, w - 12 * U);
    const bw = 92 * U, bh = 40 * U, x = SW - 8 * U - 4 * (60 * U + 6 * U) - bw - 4 * U, by = SH - bh - 18 * U;
    button(x, by, bw, bh, 'เรียกกลับ', () => G.CMD.recall(), { col: 'blue', id: 'recall', sz: 13 });
  }

  /* ---------- a building's panel */
  function sidePanel(h0) { const w = Math.min(272 * U, SW * .42), x = SW - w - 8 * U, y = 84 * U, h = Math.min(h0, SH - y - 78 * U); panel(x, y, w, h); button(x + w - 34 * U, y + 6 * U, 28 * U, 26 * U, 'X', () => closePanel(), { col: 'red', id: 'pclose', sz: 12 }); return { x, y, w, h }; }
  function bldPanel(b) {
    if (b.dead) return closePanel(); const B = b.B || {}, mine = b.tribe === 0, P0 = sidePanel(mine ? 300 * U : 150 * U), x = P0.x + 12 * U, w = P0.w - 24 * U; let y = P0.y + 18 * U;
    const name = mine ? (B.th || b.k) + (b.k === 'hall' ? ' ขั้น ' + b.lvl : '') : (b.tribe > 0 ? D.RIVAL[b.tribe].th + ' · ' : '') + (B.th || b.k);
    T(name, x, y, 15, mine ? '#ffe8a8' : '#ffb0a0', 'left', 800, w - 36 * U); y += 18 * U;
    bar(x, y, w, 6 * U, b.hp / b.max, mine ? '#5ad04a' : '#ff4a3a'); T(Math.ceil(b.hp) + ' / ' + Math.ceil(b.max), x + w, y + 14 * U, 10, '#d8c8b0', 'right'); y += 22 * U;
    if (!mine) { if (b.tribe > 0) button(x, y, w, 40 * U, 'ส่งทัพไปตี', () => { G.CMD.army(b.x, b.z + b.d * W.GC / 2 + 2); closePanel(); }, { col: 'red', id: 'atkb' }); return; }
    if (B.desc) y = wrap(B.desc, x, y + 4 * U, w, 11, '#e8d8c0') + 2 * U;
    if (b.build < 1) { T('กำลังสร้าง ' + Math.floor(b.build * 100) + '%', x, y + 8 * U, 13, '#ffe08a'); bar(x, y + 18 * U, w, 6 * U, b.build, '#ffd04a'); y += 34 * U;
      button(x, y, w, 36 * U, 'เรียกชาวบ้านมาช่วย', () => { const ws = G.UNITS.filter(u => u.st.worker && u.tribe === 0 && !u.dead && u.site !== b).sort((a, c2) => Math.hypot(a.x - b.x, a.z - b.z) - Math.hypot(c2.x - b.x, c2.z - b.z)).slice(0, 3); for (const u of ws) { u.site = b; u.path = null; u.node = null; } }, { id: 'help_b' });
      y += 42 * U; button(x, y, w, 30 * U, 'ยกเลิก (คืนของ)', () => { G.CMD.demolish(b); closePanel(); }, { col: 'red', id: 'cancel_b', sz: 12 }); return; }
    if (B.pop) T('ที่อยู่ +' + (Array.isArray(B.pop) ? B.pop[b.lvl - 1] : B.pop) + ' คน', x, y + 6 * U, 12, '#c8ffb0'), y += 18 * U;
    let train = (B.train || []).slice(); if (b.k === 'hall') train = ['worker_m']; if (b.k === 'barracks') for (const id of [1, 2, 3]) { const uk = D.RIVAL[id].unlock; if (S.unlocked[uk]) train.push(uk); }
    for (const k of train) { const U0 = D.UNIT[k], lock = (U0.hall || 1) > G.hallLvl(), bh = 42 * U;
      const bt = button(x, y, w, bh, '', () => { const kk = k === 'worker_m' && Math.random() < .5 ? 'worker_f' : k; G.CMD.train(b, kk); }, { id: 't_' + k, disabled: lock, why: 'ต้องอัปหอหัวหน้าเป็นขั้น ' + U0.hall });
      thumb(U0.spr, x + 4 * U, y + 3 * U, 36 * U, 36 * U, 'stand', 's'); T((k === 'worker_m' ? 'ชาวบ้าน' : U0.th) + (lock ? ' (หอขั้น ' + U0.hall + ')' : ''), x + 44 * U, y + 13 * U, 12, '#fff3dc', 'left', 600, w - 50 * U);
      costRow(U0.cost, x + 44 * U, y + 30 * U, 10.5); T(U0.time + ' วิ', x + w - 6 * U, y + 30 * U, 10, '#d8c8b0', 'right'); y += bh + 5 * U; }
    if (b.queue.length) { T('กำลังฝึก', x, y + 8 * U, 11, '#d8c8b0'); b.queue.forEach((q, i) => { const qx = x + 56 * U + i * 34 * U; thumb(D.UNIT[q.k].spr, qx, y - 4 * U, 28 * U, 26 * U, 'stand', 's'); if (i === 0) bar(qx, y + 22 * U, 28 * U, 3 * U, q.t / q.need, '#60c0ff'); }); y += 32 * U; }
    if (b.k === 'hall' && b.lvl < 3) { const cs = D.BLD.hall.up[b.lvl]; button(x, y, w, 44 * U, '', () => G.CMD.upgrade(b), { col: G.afford(cs) ? 'gold' : 'grey', id: 'upg' }); T('อัปเป็นขั้น ' + (b.lvl + 1), x + 10 * U, y + 13 * U, 13, '#fff3dc'); costRow(cs, x + 10 * U, y + 31 * U, 10.5); y += 50 * U; }
    if (b.k === 'workshop') for (const R of D.RESEARCH) { const done = S.research[R.k], need = R.need && !S.research[R.need], busy = b.rq && b.rq.k === R.k;
      button(x, y, w, 40 * U, '', () => G.CMD.research(b, R.k), { id: 'r_' + R.k, disabled: done || need || (b.rq && !busy), col: busy ? 'blue' : 'wood' });
      T(R.th + (done ? ' (เสร็จแล้ว)' : busy ? ' ' + Math.floor(b.rq.t / b.rq.need * 100) + '%' : ''), x + 8 * U, y + 12 * U, 12, done ? '#9affc0' : '#fff3dc', 'left', 600, w - 16 * U);
      if (!done) costRow(R.cost, x + 8 * U, y + 29 * U, 10); else T(R.desc, x + 8 * U, y + 29 * U, 10, '#d8c8b0'); y += 45 * U; }
    if (b.k === 'hatchery') { T('ไข่ในคลัง ' + S.eggs.length + ' ฟอง', x, y + 8 * U, 12, '#ffe48a'); y += 20 * U; if (b.hatch) { T('กำลังฟัก: ' + (D.TAME[D.EGG[b.hatch.bi]] || {}).th, x, y + 6 * U, 11); bar(x, y + 16 * U, w, 5 * U, b.hatch.t / 40, '#ffd04a'); y += 26 * U; } else { y = wrap('หัวหน้า (โหมดหัวหน้า) เดินไปเก็บไข่ที่รังไข่ในป่า แล้วรังฟักจะฟักเอง', x, y + 4 * U, w, 10.5, '#d8c8b0'); } }
    if (b.k !== 'hall' && y < P0.y + P0.h - 34 * U) button(x, P0.y + P0.h - 34 * U, 90 * U, 26 * U, 'รื้อ', () => { G.CMD.demolish(b); closePanel(); }, { col: 'red', id: 'demo', sz: 11 });
  }
  function unitPanel(u) {
    if (u.dead) return closePanel(); const P0 = sidePanel(150 * U), x = P0.x + 12 * U, w = P0.w - 24 * U; let y = P0.y + 18 * U;
    const name = (u.tribe > 0 ? D.RIVAL[u.tribe].th + ' · ' : u.tribe < 0 ? 'สัตว์ป่า · ' : '') + (u.st.th || u.k); T(name, x, y, 14, u.tribe === 0 ? '#ffe8a8' : '#ffb0a0', 'left', 800, w - 36 * U); y += 18 * U;
    bar(x, y, w, 6 * U, u.hp / u.max, '#ff7a4a'); T(Math.ceil(u.hp) + ' / ' + Math.ceil(u.max) + ' · ตี ' + Math.round(u.st.atk), x, y + 16 * U, 10.5, '#d8c8b0'); y += 28 * U;
    if (u.st.loot) { T('ล่าได้', x, y + 4 * U, 11, '#d8c8b0'); costRow(u.st.loot, x + 40 * U, y + 4 * U, 10.5); y += 16 * U; }
    if (u.tribe !== 0) button(x, y + 4 * U, w, 38 * U, u.tribe < 0 ? 'ส่งทัพไปล่า' : 'ส่งทัพไปตี', () => { G.CMD.army(u.x, u.z); closePanel(); }, { col: 'red', id: 'atku' });
  }
  function jobsPanel() {
    const w = Math.min(330 * U, SW - 16 * U), h = 236 * U, x = SW / 2 - w / 2, y = Math.max(80 * U, SH / 2 - h / 2 - 20 * U); panel(x, y, w, h); button(x + w - 34 * U, y + 6 * U, 28 * U, 26 * U, 'X', () => closePanel(), { col: 'red', id: 'jclose', sz: 12 });
    const all = G.UNITS.filter(u => u.tribe === 0 && !u.dead && u.st.worker), cnt = { food: 0, wood: 0, stone: 0, bone: 0 }; let building = 0; for (const u of all) { if (u.site) building++; else if (u.job) cnt[u.job]++; }
    T('งานชาวบ้าน · ' + all.length + ' คน' + (building ? ' (สร้างของ ' + building + ')' : ''), x + 14 * U, y + 20 * U, 14, '#ffe8a8', 'left', 800);
    let yy = y + 42 * U; for (const r of D.RES) { icon(r, x + 14 * U, yy, 26 * U); T(D.RES_TH[r], x + 46 * U, yy + 13 * U, 13); T('ทำอยู่ ' + cnt[r] + ' · ต้องการ ' + S.jobs[r], x + 108 * U, yy + 13 * U, 11.5, '#d8c8b0');
      button(x + w - 92 * U, yy - 2 * U, 38 * U, 30 * U, '-', () => G.CMD.job(r, -1), { id: 'j-' + r, sz: 16 }); button(x + w - 50 * U, yy - 2 * U, 38 * U, 30 * U, '+', () => G.CMD.job(r, 1), { id: 'j+' + r, sz: 16, col: 'green' }); yy += 36 * U; }
    const hall = S.tribes[0].hall, U0 = D.UNIT.worker_m; button(x + 14 * U, yy + 2 * U, w - 28 * U, 36 * U, '', () => G.CMD.train(hall, Math.random() < .5 ? 'worker_m' : 'worker_f'), { id: 'jtrain', col: 'green' });
    T('ฝึกชาวบ้านเพิ่ม' + (hall.queue.length ? ' (' + hall.queue.length + ')' : ''), x + 24 * U, yy + 20 * U, 13); costRow(U0.cost, x + w - 90 * U, yy + 20 * U, 11);
  }
  function heroHUD(now) {
    const s = 66 * U, g = 10 * U, by = SH - s - 14 * U, names = ['ทุบพื้น', 'หมุนกระบอง', 'โห่ศึก'], cds = [7, 10, 24], fxs = ['fx_ground-slam', 'fx_whirlwind', 'fx_level-up'];
    for (let n = 0; n < 3; n++) { const x = SW - 10 * U - (3 - n) * (s + g) + g, left = S.skills[n] - S.t, ready = left <= 0;
      button(x, by, s, s, names[n], () => skillBtn(n), { id: 'sk' + n, col: ready ? (n === 2 ? 'gold' : 'red') : 'grey', icon: fxs[n], anim: 'play', fi: 4, sz: 11, down: true });
      if (!ready) { c.fillStyle = 'rgba(0,0,0,.45)'; c.beginPath(); c.moveTo(x + s / 2, by + s / 2); c.arc(x + s / 2, by + s / 2, s * .48, -Math.PI / 2, -Math.PI / 2 + TAU0 * left / cds[n]); c.fill(); T(Math.ceil(left) + '', x + s / 2, by + s / 2 - 6 * U, 18, '#fff', 'center', 800); } }
    const bw = 84 * U, bh = 32 * U, tx = SW - 10 * U - bw, ty = by - bh - 10 * U;
    button(tx, ty, bw, bh, 'ออก', () => heroMode(false), { col: 'red', id: 'hexit', sz: 12 });
    button(tx - bw - 6 * U, ty, bw, bh, S.follow ? 'ทัพตาม: เปิด' : 'ทัพตาม: ปิด', () => { S.follow = !S.follow; G.CMD.hero(true); }, { col: S.follow ? 'green' : 'grey', id: 'hfol', sz: 11 });
    if (st.stick) { c.strokeStyle = 'rgba(255,245,225,.75)'; c.lineWidth = 3 * U; c.beginPath(); c.arc(st.stick.ox, st.stick.oy, 46 * U, 0, 7); c.stroke(); const dx = st.stick.x - st.stick.ox, dy = st.stick.y - st.stick.oy, l = Math.hypot(dx, dy), k = l > 46 * U ? 46 * U / l : 1; c.fillStyle = 'rgba(255,245,225,.85)'; c.beginPath(); c.arc(st.stick.ox + dx * k, st.stick.oy + dy * k, 18 * U, 0, 7); c.fill(); }
    else { c.globalAlpha = .55; T('ลากนิ้วซ้าย = เดิน · เข้าใกล้ศัตรู = ตีเอง', 14 * U, SH - 22 * U, 12, '#fff3dc'); c.globalAlpha = 1; }
  }
  const TAU0 = Math.PI * 2;
  function helpPanel() {
    const w = Math.min(520 * U, SW - 20 * U), h = Math.min(300 * U, SH - 100 * U), x = SW / 2 - w / 2, y = SH / 2 - h / 2; panel(x, y, w, h); button(x + w - 34 * U, y + 6 * U, 28 * U, 26 * U, 'X', () => { st.help = false; }, { col: 'red', id: 'hclose', sz: 12 });
    T('วิธีเล่น', x + 16 * U, y + 22 * U, 16, '#ffe8a8', 'left', 800); let yy = y + 46 * U;
    for (const s of ['ชาวบ้านเก็บอาหาร ไม้ หิน กระดูกเอง ปรับจำนวนได้ที่ปุ่ม งาน', 'ปุ่ม สร้าง = เลือกสิ่งก่อสร้าง แตะพื้นแล้วกด วาง ชาวบ้านจะไปสร้างให้', 'แตะสิ่งก่อสร้าง = ฝึกนักรบ อัปขั้น วิจัย', 'ปุ่ม ทัพ แล้วแตะแผนที่ = ส่งนักรบไปตี / ล่าไดโน', 'ปุ่ม หัวหน้า = บังคับหัวหน้าเอง 3 สกิล เก็บไข่ไดโนไปฟัก', 'เผ่าอื่นจะยกทัพมาบุกเรื่อยๆ ล้มหอของทั้ง 3 เผ่าเพื่อชนะ', 'คอม: ลากเมาส์ = เลื่อน ล้อ = ซูม WASD B G H J 1 2 3 Esc'])
      yy = wrap('• ' + s, x + 18 * U, yy, w - 36 * U, 12, '#f0e0c8') + 2 * U;
  }
  function overPanel() {
    const w = Math.min(420 * U, SW - 20 * U), h = 170 * U, x = SW / 2 - w / 2, y = SH / 2 - h / 2; c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(0, 0, SW, SH); panel(x, y, w, h);
    const win = S.over === 'win'; T(win ? 'ชนะแล้ว!' : 'เผ่าล่มสลาย...', SW / 2, y + 40 * U, 26, win ? '#ffe48a' : '#ff8a7a', 'center', 800);
    T('วันที่ ' + S.day + ' · ล่าได้ ' + S.kills + ' ตัว', SW / 2, y + 76 * U, 13, '#e8d8c0', 'center');
    button(SW / 2 - 150 * U, y + h - 58 * U, 140 * U, 44 * U, 'เล่นใหม่', () => { G.wipe(); location.reload(); }, { col: 'green', id: 'again' });
    if (win) button(SW / 2 + 10 * U, y + h - 58 * U, 140 * U, 44 * U, 'เล่นต่อ', () => { S.over = 'free'; }, { id: 'goon' });
  }
  function drawTitle(now) {
    const g = c.createLinearGradient(0, 0, 0, SH); g.addColorStop(0, 'rgba(20,10,6,.62)'); g.addColorStop(.5, 'rgba(20,10,6,.25)'); g.addColorStop(1, 'rgba(20,10,6,.7)'); c.fillStyle = g; c.fillRect(0, 0, SW, SH);
    const y0 = SH * .24; T('ศึกเผ่าไดโน', SW / 2, y0, 46, '#ffd26a', 'center', 800); T('สร้างเผ่ายุคหิน · เลี้ยงไดโนเสาร์ · ล้มอีก 3 เผ่า', SW / 2, y0 + 44 * U, 15, '#fff0d8', 'center');
    thumb('trex', SW / 2 - 300 * U, y0 - 40 * U, 120 * U, 110 * U, 'stand', 'se', 0, .95); thumb('chief', SW / 2 + 190 * U, y0 - 30 * U, 100 * U, 100 * U, 'stand', 'sw');
    const bw = 200 * U, bh = 52 * U; let by = SH * .56;
    if (G.hasSave()) { button(SW / 2 - bw / 2, by, bw, bh, 'เล่นต่อ', () => start(true), { col: 'green', id: 'cont', sz: 18 }); by += bh + 10 * U; }
    button(SW / 2 - bw / 2, by, bw, bh, G.hasSave() ? 'เริ่มใหม่' : 'เริ่มเล่น', () => start(false), { col: G.hasSave() ? 'wood' : 'green', id: 'new', sz: 18 });
    c.globalAlpha = .7; T('ภาพทั้งหมด PixelLab · แมพ 3D พิกเซล 512 x 512 เมตร', SW / 2, SH - 18 * U, 11, '#e8d8c0', 'center'); c.globalAlpha = 1;
  }
  return pub;
})();
