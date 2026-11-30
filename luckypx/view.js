// luckypx.html view: everything is drawn on ONE canvas. The world and the UI are painted at art-pixel size into a small
// buffer (lo, W x H) and blown up by a whole number N (crisp pixels, one pixel size for every sprite); text is Kanit drawn
// afterwards at full screen resolution so Thai stays sharp. No HTML boxes, no emoji.
'use strict';
const Q = new URLSearchParams(location.search);
const LOOK2D = Q.get('look') !== 'pixel';   // the 2D look (luckypx/view2d.js) is the default; ?look=pixel = the pixel version
let BASE = 1;                                 // lg's base transform: 1 for the pixel buffer, device px per design px in 2D
const cv = document.getElementById('cv'), g = cv.getContext('2d');
let N = 1, W = 390, H = 844, DPR = 1, LY = null, lo = null, lg = null, bgc = null, VT = 0;
const IMG = {}, TQ = [], HIT = [];
let MUTE = Q.get('mute') === '1' || localStorage.getItem('lpx_mute') === '1';
const UI = { map: clamp((+(Q.get('map') || 0) - 1) >= 0 ? +Q.get('map') - 1 : +(localStorage.getItem('lpx_map') || 0), 0, 1), scr: 'load', panel: null, sel: null, selB: 0, drag: null, press: null, feed: null, banners: [], cut: null, gam: null, speed: +(Q.get('speed') || 1), paused: false, overT: 0, help: false, tip: 1, shakeX: 0, shakeY: 0, ptr: null };
const FONT = 'Kanit, "Leelawadee UI", Tahoma, sans-serif';

// ---------- loading ----------
function loadImg(src) { return new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('img ' + src)); i.src = src; }); }
// 2026-11-30 owner "เกมส์เปิดไม่ได้": the page used to wait for ~48 MB (every skill effect) on a black screen, and raising LPX_V
// threw away every picture the phone had kept. Now: a loading bar at once; a picture that fails is tried again and then left
// blank (the game opens anyway); pictures carry LPX_ART (raise it ONLY when art files change, LPX_V is for code); the heavy
// skill-effect sheets load after the title is up (LATE), the game shows the small pixel effects until they are in.
const LOADP = { n: 0, d: 0 }, LATE = []; let LATE_LEFT = 0;
const artV = src => src + (src.includes('?') ? '&' : '?') + 'v=' + (window.LPX_ART || window.LPX_V || 1);
function loadSafe(src, tries = 2) {
  LOADP.n++;
  return new Promise(ok => {
    const go = left => loadImg(left < tries ? src + (src.includes('?') ? '&' : '?') + 'r=' + left : src).then(i => { LOADP.d++; ok(i); },
      () => { if (left > 0) setTimeout(() => go(left - 1), 500); else { console.warn('missing picture ' + src); LOADP.d++; ok(mkCanvas(1, 1)); } });
    go(tries);
  });
}
function lateLoad() { // background loads, 4 at a time, after the title is up
  let busy = 0; LATE_LEFT = LATE.length; const next = () => { while (busy < 4 && LATE.length) { const j = LATE.shift(); busy++; Promise.resolve().then(j).catch(() => { }).then(() => { busy--; LATE_LEFT--; next(); }); } };
  next();
}
function drawLoading() { // the first thing on screen while the pictures come in
  if (UI.scr !== 'load') return;
  const s = cv.width / W, w = cv.width, h = cv.height, k = LOADP.n ? LOADP.d / LOADP.n : 0, cx = w / 2, cy = h * 0.46, bw = Math.min(w * 0.72, 290 * s), bh = 16 * s, r = bh / 2;
  g.setTransform(1, 0, 0, 1, 0, 0);
  const bg = g.createRadialGradient(cx, cy - 30 * s, 20 * s, cx, cy, h * 0.65); bg.addColorStop(0, '#1e2848'); bg.addColorStop(1, '#0b0e18');
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  g.font = '800 ' + Math.round(32 * s) + 'px ' + FONT; g.lineWidth = 7 * s; g.strokeStyle = '#4a1606'; g.strokeText('ศึกสัตว์นำโชค', cx, cy - 48 * s); g.fillStyle = '#ffe052'; g.fillText('ศึกสัตว์นำโชค', cx, cy - 48 * s);
  const pill = (x, y, ww, hh, rr) => { g.beginPath(); g.moveTo(x + rr, y); g.arcTo(x + ww, y, x + ww, y + hh, rr); g.arcTo(x + ww, y + hh, x, y + hh, rr); g.arcTo(x, y + hh, x, y, rr); g.arcTo(x, y, x + ww, y, rr); g.closePath(); g.fill(); };
  g.fillStyle = '#07080f'; pill(cx - bw / 2 - 3 * s, cy - bh / 2 - 3 * s, bw + 6 * s, bh + 6 * s, r + 3 * s);
  g.fillStyle = '#e5b242'; pill(cx - bw / 2 - 1.5 * s, cy - bh / 2 - 1.5 * s, bw + 3 * s, bh + 3 * s, r + 1.5 * s);
  g.fillStyle = '#181e34'; pill(cx - bw / 2, cy - bh / 2, bw, bh, r);
  if (bw * k > 2) {
    const fg = g.createLinearGradient(0, cy - bh / 2, 0, cy + bh / 2); fg.addColorStop(0, '#8bff8a'); fg.addColorStop(1, '#32b855');
    g.fillStyle = fg; pill(cx - bw / 2, cy - bh / 2, Math.max(bh, bw * k), bh, r);
    g.fillStyle = 'rgba(255,255,255,.35)'; pill(cx - bw / 2 + 2 * s, cy - bh / 2 + 1.5 * s, Math.max(4 * s, Math.max(bh, bw * k) - 4 * s), bh * 0.35, r * 0.5);
  }
  g.font = '600 ' + Math.round(13 * s) + 'px ' + FONT; g.fillStyle = '#c9d2ff'; g.fillText('กำลังโหลด ' + Math.round(k * 100) + '%', cx, cy + 28 * s);
  requestAnimationFrame(drawLoading);
}
function mkCanvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function tint(img, col, mode = 'source-in') { const c = mkCanvas(img.width, img.height), x = c.getContext('2d'); x.drawImage(img, 0, 0); x.globalCompositeOperation = mode; x.fillStyle = col; x.fillRect(0, 0, c.width, c.height); return c; }
async function boot() {
  resize(); requestAnimationFrame(drawLoading);
  const pack = await (await fetch('art/luckypx/pack.json?v=' + (window.LPX_V || 1))).json();
  initData(pack);
  const jobs = [];
  if (LOOK2D) jobs.push(boot2d(pack));
  if (!LOOK2D) for (const k in pack.units) jobs.push(loadSafe('art/luckypx/u_' + k + '.png').then(i => { IMG['u_' + k] = i; IMG['uw_' + k] = tint(i, '#ffffff'); IMG['ud_' + k] = tint(i, 'rgba(20,24,60,.55)', 'source-atop'); IMG['ug_' + k] = tint(i, 'rgba(150,215,255,.45)', 'source-atop'); }));
  if (!LOOK2D) for (const k in pack.mobs) jobs.push(loadSafe('art/luckypx/m_' + k + '.png').then(i => { IMG['m_' + k] = i; IMG['mw_' + k] = tint(i, '#ffffff'); IMG['mi_' + k] = tint(i, 'rgba(120,210,255,.62)', 'source-atop'); }));
  const seen = {};
  for (const k in pack.fx) { const f = pack.fx[k]; if (!seen[f.img]) { seen[f.img] = 1; jobs.push(loadSafe(f.img).then(i => { IMG[f.img] = i; })); } }
  const fonts = document.fonts ? Promise.all([document.fonts.load('800 20px Kanit', 'ศึกA1'), document.fonts.load('600 20px Kanit', 'ศึกA1')]).catch(() => {}) : Promise.resolve();
  await Promise.all(jobs.concat([fonts]));
  resize(true);
  toTitle();
  if (Q.get('play') === '1') startGame();
  requestAnimationFrame(frame);
  lateLoad();
}

// ---------- screen ----------
function resize(force) {
  DPR = window.devicePixelRatio || 1;
  const cw = innerWidth, chh = innerHeight, dw = Math.round(cw * DPR), dh = Math.round(chh * DPR);
  N = +(Q.get('n') || 0) || Math.max(1, Math.min(Math.floor(dw / 340), Math.floor(dh / 640)));
  let w = Math.floor(dw / N), h = Math.floor(dh / N);
  w = Math.max(340, Math.min(w, Math.floor(h * 0.66)));
  if (!force && w === W && h === H && lo) return;
  W = w; H = h;
  cv.width = W * N; cv.height = H * N; cv.style.width = (W * N / DPR) + 'px'; cv.style.height = (H * N / DPR) + 'px';
  lo = mkCanvas(W, H); lg = lo.getContext('2d'); lg.imageSmoothingEnabled = false;
  LY = layout(W, H); regeom(LY);
  if (PACK) paintBG();
}
addEventListener('resize', () => resize());

// ---------- pixel helpers (art pixels on lg) ----------
function P(x, y, w, h, c, X = lg) { X.fillStyle = c; X.fillRect(Math.round(x), Math.round(y), w, h); }
function disc(X, cx, cy, r, col, sy = 1) { X.fillStyle = col; for (let y = -r; y <= r; y++) { const hw = Math.floor(Math.sqrt(Math.max(0, r * r - y * y)) + 0.5); X.fillRect(Math.round(cx - hw), Math.round(cy + y * sy), hw * 2 + 1, Math.max(1, Math.round(sy))); } }
function ell(X, cx, cy, rx, ry, col) { X.fillStyle = col; for (let y = -ry; y <= ry; y++) { const hw = Math.round(rx * Math.sqrt(Math.max(0, 1 - (y * y) / (ry * ry)))); X.fillRect(Math.round(cx - hw), Math.round(cy + y), hw * 2 + 1, 1); } }
function ring(X, cx, cy, r, col, step = 1, ry) { X.fillStyle = col; const n = Math.max(12, Math.round(r * 6)); ry = ry || r; let lx = null, ly = null; for (let i = 0; i < n; i++) { if (step > 1 && (i % (step * 2)) >= step) continue; const a = i / n * Math.PI * 2, x = Math.round(cx + Math.cos(a) * r), y = Math.round(cy + Math.sin(a) * ry); if (x !== lx || y !== ly) X.fillRect(x, y, 1, 1); lx = x; ly = y; } }
function pline(X, x0, y0, x1, y1, col, w = 1) { x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1); X.fillStyle = col; const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1; let e = dx + dy, n = 0; for (;;) { X.fillRect(x0, y0, w, w); if ((x0 === x1 && y0 === y1) || n++ > 600) break; const e2 = 2 * e; if (e2 >= dy) { e += dy; x0 += sx; } if (e2 <= dx) { e += dx; y0 += sy; } } }
function rnd(seed) { let s = seed | 0; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function bm(X, rows, pal, x, y) { for (let j = 0; j < rows.length; j++) for (let i = 0; i < rows[j].length; i++) { const ch = rows[j][i]; if (ch !== '.') { X.fillStyle = pal[ch]; X.fillRect(Math.round(x) + i, Math.round(y) + j, 1, 1); } } }

const ICON = {
  coin: [['..ddddd..', '.dyyyyyd.', 'dywwyyyod', 'dywyyyyod', 'dyyyyyyod', 'dyyyyyood', 'dyyyyoood', '.doooood.', '..ddddd..'], { d: '#5a3006', y: '#ffd84a', w: '#fff7c4', o: '#e0951a' }],
  stone: [['....d....', '...dld...', '..dllgd..', '.dlwlggd.', 'dllllgggd', '.dggggod.', '..dgood..', '...dod...', '....d....'], { d: '#0b3a1a', l: '#a6ffa0', g: '#34d25e', w: '#ffffff', o: '#178a3a' }],
  skull: [['..ddddd..', '.dwwwwwd.', 'dwwwwwwwd', 'dwkkwkkwd', 'dwkkwkkwd', 'dwwwkwwwd', '.dwwwwwd.', '..dwdwd..', '...ddd...'], { d: '#1a0f14', w: '#f2ece0', k: '#3a1a2a' }],
  ppl: [['...ddd...', '..dwwwd..', '..dwwwd..', '...ddd...', '.ddwwwdd.', 'dwwwwwwwd', 'dwwwwwwwd', 'ddddddddd'], { d: '#14172a', w: '#cfe3ff' }],
  up: [['....d....', '...dgd...', '..dgggd..', '.dgggggd.', 'dddgggddd', '..dgggd..', '..dgggd..', '..dgggd..', '..ddddd..'], { d: '#0b2e14', g: '#7dff8a' }],
  dice: [['.ddddddddd.', 'dwwwwwwwwwd', 'dwkwwwwwkwd', 'dwwwwwwwwwd', 'dwwwwkwwwwd', 'dwwwwwwwwwd', 'dwkwwwwwkwd', 'dwwwwwwwwwd', 'dsssssssssd', '.ddddddddd.'], { d: '#1a1030', w: '#ffffff', k: '#e8364f', s: '#b8bfd6' }],
  crown: [['.d...d...d.', 'dyd.dyd.dyd', 'dyydyyydyyd', 'dyyyyyyyyyd', 'dyryyryyryd', 'dyyyyyyyyyd', 'doooooooood', 'ddddddddddd'], { d: '#4a1a06', y: '#ffd84a', r: '#ff3d6a', o: '#d27a12' }],
  check: [['.....dd', '....dgd', 'd..dgd.', 'dgdgd..', '.dgd...', '..d....'], { d: '#0b2e14', g: '#6dff7a' }],
  cross: [['dd...dd', 'dwd.dwd', '.dwdwd.', '..dwd..', '.dwdwd.', 'dwd.dwd', 'dd...dd'], { d: '#2a0a10', w: '#ffffff' }],
  ff: [['d....d.....', 'dd...dd....', 'dwd..dwd...', 'dwwd.dwwd..', 'dwd..dwd...', 'dd...dd....', 'd....d.....'], { d: '#101428', w: '#ffffff' }],
  shield: [['ddddddddd', 'dbbbwbbbd', 'dbbbwbbbd', 'dbbbwbbbd', 'dbbbwbbbd', '.dbbwbbd.', '.dbbwbbd.', '..dbwbd..', '...dwd...', '....d....'], { d: '#0d1a3a', b: '#5aa8ff', w: '#dff0ff' }],
  clock: [['..ddddd..', '.dwwwwwd.', 'dwwwdwwwd', 'dwwwdwwwd', 'dwwwddwwd', 'dwwwwwwwd', 'dwwwwwwwd', '.dwwwwwd.', '..ddddd..'], { d: '#14172a', w: '#fff6d8' }],
  sword: [['.......dd', '......dwd', '.....dwd.', '....dwd..', '.d.dwd...', '.ddwd....', '..dd.....', '.dbdd....', 'dbd......'], { d: '#1a1020', w: '#e8f0ff', b: '#c98a3a' }],
  bolt: [['...ddd', '..dyd.', '.dyd..', 'dyyyd.', '.dyd..', 'dyd...', 'dd....'], { d: '#3a2006', y: '#ffe14a' }],
  star: [['....d....', '...dwd...', 'ddddyyddd', 'dyyyyyyyd', '.dyyyyyd.', '..dyyyd..', '.dyyoyyd.', '.dyd.dod.', '.dd...dd.'], { d: '#4a2a06', y: '#ffe14a', w: '#fff7c4', o: '#e0951a' }],
  drop: [['....d....', '...dbd...', '...dbd...', '..dbbbd..', '.dbwbbbd.', '.dbwbbbd.', 'dbbbbbbkd', 'dbbbbbbkd', '.dbbbbkd.', '..ddddd..'], { d: '#0d1a3a', b: '#4fb0ff', w: '#dff4ff', k: '#1f5fb4' }],
  tag: [['...dddddd', '..dyyyyyd', '.dykyyyyd', 'dyyyyyyod', '.dyyyyyod', '..doooood', '...dddddd'], { d: '#5a3006', y: '#ffd84a', o: '#e0951a', k: '#5a3006' }],
  sack: [['..dd.dd..', '...ddd...', '...dbd...', '..dbbbd..', '.dbbcbbd.', 'dbbcccbbd', 'dbbbcbbbd', 'dbbbbbbod', '.dbbbbod.', '..ddddd..'], { d: '#3a2006', b: '#d39a4a', o: '#8a5a20', c: '#ffe14a' }],
  gift: [['..dd.dd..', '.drrdrrd.', 'ddddrdddd', 'dyyyryyyd', 'dyyyryyyd', 'dyyyryyyd', 'dyyyryyyd', 'ddddddddd'], { d: '#1e0b3a', y: '#9b62ff', r: '#ffd84a' }],
};
function icon(n, x, y, s = 1) { const [r, p] = ICON[n]; if (s === 1) return bm(lg, r, p, x, y); for (let j = 0; j < r.length; j++) for (let i = 0; i < r[j].length; i++) { const ch = r[j][i]; if (ch !== '.') { lg.fillStyle = p[ch]; lg.fillRect(Math.round(x) + i * s, Math.round(y) + j * s, s, s); } } }
const BS = {
  gold: { o: '#3a1d05', f: '#ffc63a', l: '#fff0a0', k: '#c27a12', m: '#ffd96a' },
  green: { o: '#0c2e18', f: '#45c766', l: '#b5f7a8', k: '#1f7f43', m: '#6fdc84' },
  red: { o: '#3a0816', f: '#ff5577', l: '#ffc0cc', k: '#b0244a', m: '#ff7a94' },
  blue: { o: '#0a1d3a', f: '#3d9cff', l: '#bfe2ff', k: '#1f5fb4', m: '#68b4ff' },
  purple: { o: '#1e0b3a', f: '#9b62ff', l: '#dcc6ff', k: '#5b2fb4', m: '#b38bff' },
  dark: { o: '#090b14', f: '#343a55', l: '#5c6584', k: '#1e2234', m: '#424a6b' },
  grey: { o: '#1a1c22', f: '#6f7486', l: '#9aa0b0', k: '#4c5060', m: '#7f8496' },
};
function pbox(x, y, w, h, s, lip = 3, down = false) {
  x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
  if (down) { y += lip - 1; h -= lip - 1; lip = 1; }
  P(x + 1, y, w - 2, h, s.o); P(x, y + 1, w, h - 2, s.o);
  P(x + 1, y + 1, w - 2, h - 2, s.k);
  P(x + 1, y + 1, w - 2, h - 2 - lip, s.f);
  P(x + 2, y + 1, w - 4, 1, s.l); P(x + 1, y + 2, 1, Math.max(0, h - 4 - lip), s.m);
  P(x + 2, y + h - 2 - lip, w - 4, 1, s.m);
  return { x, y, w, h: h - lip };
}
function panel(x, y, w, h, title) {
  x = Math.round(x); y = Math.round(y);
  P(x + 2, y + 3, w, h, 'rgba(0,0,0,.35)');
  P(x + 1, y, w - 2, h, '#07080f'); P(x, y + 1, w, h - 2, '#07080f');
  P(x + 1, y + 1, w - 2, h - 2, '#d9a640'); P(x + 2, y + 2, w - 4, h - 4, '#5a3b12');
  P(x + 3, y + 3, w - 6, h - 6, '#1d2234'); P(x + 3, y + 3, w - 6, 1, '#2f3754');
  for (let i = 0; i < 4; i++) { const cx = i % 2 ? x + w - 6 : x + 3, cy = i > 1 ? y + h - 6 : y + 3; P(cx, cy, 3, 3, '#ffd96a'); P(cx + 1, cy + 1, 1, 1, '#fff3c0'); }
  if (title) { const tw2 = Math.min(w - 40, twid(title, 15) + 40), tx = x + (w - tw2) / 2; pbox(tx, y - 10, tw2, 22, BS.gold, 3); T(title, x + w / 2, y + 0, 14, '#fff', 'center', 800, 0.32, '#4a2508'); }
}
// text queue (drawn after the pixel buffer)
function T(s, x, y, sz, col = '#fff', al = 'center', wt = 800, sw = 0.3, sc = '#120a14') { TQ.push([String(s), x, y, sz, col, al, wt, sw, sc]); }
const TWC = {};
function twid(s, sz, wt = 800) { const k = s + '|' + sz + '|' + wt; if (TWC[k] == null) { g.font = wt + ' ' + (sz * N) + 'px ' + FONT; TWC[k] = g.measureText(s).width / N; } return TWC[k]; }
function flushText() {
  g.lineJoin = 'round'; g.textBaseline = 'middle';
  for (const [s, x, y, sz, col, al, wt, sw, sc] of TQ) {
    g.font = wt + ' ' + Math.round(sz * N) + 'px ' + FONT; g.textAlign = al;
    const X = Math.round(x * N), Y = Math.round(y * N);
    if (sw > 0) { g.lineWidth = Math.max(2, sz * N * sw); g.strokeStyle = sc; g.strokeText(s, X, Y); }
    g.fillStyle = col; g.fillText(s, X, Y);
  }
}
function hit(id, x, y, w, h, fn, en = true) { HIT.push({ id, x, y, w, h, fn, en }); return UI.press === id && en; }
function btn(id, x, y, w, h, style, fn, en = true, lip = 3) { const dn = hit(id, x, y, w, h, fn, en); return pbox(x, y, w, h, en ? BS[style] : BS.grey, lip, dn); }
function rbar(x, y, w, h, k, c1, c2 = '#ffffff', bg = '#07080f', track = '#14192a') {
  P(x, y, w, h, bg); P(x + 1, y + 1, w - 2, h - 2, track);
  const fw = Math.round((w - 2) * clamp(k, 0, 1));
  if (fw > 0) { P(x + 1, y + 1, fw, h - 2, c1); if (c2) P(x + 1, y + 1, fw, 1, c2); }
}
function btnSheen(b, col) {}
function btnGlow(x, y, w, h, col) {}

// ---------- background painted in code ----------
const NOISE = (sx, sy, gs, seed) => { const gx = Math.floor(sx / gs), gy = Math.floor(sy / gs), fx = sx / gs - gx, fy = sy / gs - gy; const h = (a, b) => { let n = (a * 374761393 + b * 668265263 + seed * 982451653) | 0; n = (n ^ (n >>> 13)) * 1274126177; return ((n ^ (n >>> 16)) >>> 0) / 4294967296; }; const s = t => t * t * (3 - 2 * t); const a = h(gx, gy), b = h(gx + 1, gy), c = h(gx, gy + 1), d = h(gx + 1, gy + 1); return a + (b - a) * s(fx) + (c - a) * s(fy) + (a - b - c + d) * s(fx) * s(fy); };
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
function noiseGround(X, PAL, w, h) { // dithered two-scale noise in a 5-colour ramp
  const img = X.createImageData(w, h), px = img.data;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const n = NOISE(x, y, 26, 1) * 0.65 + NOISE(x, y, 9, 2) * 0.35;
    const s = clamp(Math.floor(n * 4.6 + (BAYER[(y & 3) * 4 + (x & 3)] / 16 - 0.5) * 0.9 + 0.2), 0, 4);
    const c = PAL[s], o = (y * w + x) * 4; px[o] = c[0]; px[o + 1] = c[1]; px[o + 2] = c[2]; px[o + 3] = 255;
  }
  X.putImageData(img, 0, 0);
}
const SHADOW = () => MAP.id === 'snow' ? 'rgba(40,62,112,.32)' : 'rgba(10,20,30,.38)';
function paintBG() { const c = MAP.id === 'snow' ? paintSnow() : paintMeadow(); bgc = c; return c; }
function riverBand() { const A = G.boards[0], B2 = G.boards[1]; if (!A || !B2) return null; const ry0 = B2.y0 + B2.bh + 7, ry1 = A.y0 - 7; return ry1 - ry0 >= 16 ? [ry0, ry1] : null; }
function paintMeadow() {
  const c = mkCanvas(W, H), X = c.getContext('2d'), r = rnd(7);
  noiseGround(X, [[47, 110, 46], [58, 128, 52], [70, 145, 58], [86, 162, 66], [104, 180, 76]], W, H);
  // tufts, flowers, pebbles
  for (let i = 0; i < W * H / 260; i++) { const x = r() * W | 0, y = r() * H | 0; const c = r() < 0.5 ? '#8fd162' : '#a8e070'; P(x, y, 1, 2, c, X); P(x - 1, y + 1, 1, 1, c, X); P(x + 1, y + 1, 1, 1, c, X); P(x, y + 2, 1, 1, '#3a7e34', X); }
  const FL = [['#ff8fb8', '#ffe066'], ['#ffffff', '#ffd24a'], ['#ffd84a', '#ff8a3a'], ['#9fc8ff', '#ffffff']];
  for (let i = 0; i < W * H / 1400; i++) { const x = r() * W | 0, y = r() * H | 0, f = FL[r() * 4 | 0]; P(x, y - 1, 1, 1, f[0], X); P(x - 1, y, 1, 1, f[0], X); P(x + 1, y, 1, 1, f[0], X); P(x, y + 1, 1, 1, f[0], X); P(x, y, 1, 1, f[1], X); P(x, y + 2, 1, 1, '#2f6e2c', X); }
  for (let i = 0; i < W * H / 3000; i++) { const x = r() * W | 0, y = r() * H | 0; P(x, y, 3, 2, '#9aa39a', X); P(x, y, 2, 1, '#c8cfc6', X); P(x, y + 2, 3, 1, '#2c5e2a', X); }
  // river between the boards
  const rb = riverBand();
  if (rb) {
    const [ry0, ry1] = rb;
    P(0, ry0 - 2, W, ry1 - ry0 + 4, '#e2c78f', X); P(0, ry0 - 3, W, 1, '#2f6b2a', X); P(0, ry1 + 2, W, 1, '#9a7c4c', X);
    for (let y = ry0; y < ry1; y++) { const t = (y - ry0) / (ry1 - ry0); P(0, y, W, 1, t < 0.15 ? '#5cb5ea' : t > 0.8 ? '#2b72b6' : '#3a8fd2', X); }
    P(0, ry0, W, 1, '#dff4ff', X); P(0, ry1 - 1, W, 1, '#24619e', X);
    for (let i = 0; i < W / 9; i++) { const x = r() * W | 0, y = ry0 + 3 + r() * (ry1 - ry0 - 6) | 0; P(x, y, 3 + (r() * 4 | 0), 1, '#7cc8f2', X); }
    for (let i = 0; i < W / 40; i++) { const x = 10 + r() * (W - 20), y = ry0 + 6 + r() * Math.max(1, ry1 - ry0 - 12); const rr = 3 + (r() * 3 | 0); disc(X, x, y + 1, rr, '#1f5a2e', 0.6); disc(X, x, y, rr, '#3fa343', 0.6); disc(X, x - 1, y - 1, Math.max(1, rr - 2), '#66c75a', 0.6); P(x + 1, y - 1, rr, 1, '#2b72b6', X); if (r() < 0.45) { P(x - 1, y - 3, 3, 2, '#ff9ac2', X); P(x, y - 4, 1, 1, '#ffd0e4', X); P(x, y - 2, 1, 1, '#ffe066', X); } }
  }
  const B2 = G.boards[1];
  for (const B of G.boards) { paintBoard(X, B, r, ROAD.meadow); plazaStone(X, B, r); lanterns(X, B, false); if (!B.me) { X.fillStyle = 'rgba(16,24,48,.16)'; X.fillRect(B.x0, B.y0, B.bw, B.bh); } }
  // bushes + trees where there is grass to spare
  if (B2) { const zy = LY.TB, zh = B2.y0 - LY.TB - 2; if (zh >= 8) for (let i = 0; i < W / 38; i++) bush(X, 8 + r() * (W - 16), zy + zh * (0.35 + r() * 0.5), 5 + r() * 4 | 0, r); }
  tree(X, -6, LY.TB + 4, 20, r); tree(X, W + 6, LY.TB + 8, 22, r);
  const sideL = (W - LY.bw) / 2;
  if (sideL >= 14) for (const B of G.boards) { for (let y = B.y0 + 20; y < B.y0 + B.bh - 10; y += 34) { bush(X, sideL / 2, y, Math.min(8, sideL / 2 - 1), r); bush(X, W - sideL / 2, y + 12, Math.min(8, sideL / 2 - 1), r); } }
  return c;
}
function paintSnow() {
  const c = mkCanvas(W, H), X = c.getContext('2d'), r = rnd(23);
  noiseGround(X, [[166, 186, 216], [186, 204, 230], [206, 220, 239], [225, 235, 247], [242, 247, 252]], W, H);
  // drifts with a blue underside, sparkles, dry grass poking through, rocks with snow caps, a trail of paw prints
  for (let i = 0; i < W * H / 2600; i++) { const x = r() * W, y = r() * H, rx = 6 + r() * 12 | 0; ell(X, x, y + 1, rx, 2, '#a9bddc'); ell(X, x, y, rx, 2, '#f6f9fd'); P(x - rx * 0.4, y - 1, rx * 0.6 | 0, 1, '#ffffff', X); }
  for (let i = 0; i < W * H / 420; i++) { const x = r() * W | 0, y = r() * H | 0; P(x, y, 1, 1, '#ffffff', X); if (r() < 0.5) P(x + 1, y, 1, 1, '#cfeeff', X); }
  for (let i = 0; i < W * H / 1500; i++) { const x = r() * W | 0, y = r() * H | 0; P(x, y, 1, 2, '#a88f62', X); P(x + 2, y + 1, 1, 2, '#bea676', X); P(x, y - 1, 1, 1, '#d8c79a', X); P(x - 1, y + 2, 5, 1, '#b4c6e0', X); }
  for (let i = 0; i < W * H / 3200; i++) { const x = r() * W | 0, y = r() * H | 0, w = 4 + (r() * 4 | 0); P(x, y + 1, w, 3, '#5d6678', X); P(x + 1, y + 1, w - 2, 1, '#848ea2', X); P(x, y + 4, w, 1, '#8fa2c2', X); P(x - 1, y, w + 1, 2, '#ffffff', X); P(x, y - 1, w - 1, 1, '#f2f7fd', X); }
  for (let k = 0, x = 8, y = LY.TB + 14; k < 18; k++) { x += 11 + r() * 4; y += Math.sin(k * 0.8) * 2; P(x, y + (k % 2) * 3, 2, 2, '#9fb2d2', X); P(x + 1, y + (k % 2) * 3 - 1, 1, 1, '#b8c8e2', X); }
  // frozen lake between the boards
  const rb = riverBand();
  if (rb) {
    const [ry0, ry1] = rb;
    for (let y = ry0; y < ry1; y++) { const t = (y - ry0) / (ry1 - ry0); P(0, y, W, 1, t < 0.2 ? '#d6f0fb' : t > 0.78 ? '#9ccfe8' : '#b8e1f3', X); }
    for (let i = 0; i < W / 30; i++) { let x = r() * W, y = ry0 + 3 + r() * (ry1 - ry0 - 6); for (let k = 0; k < 4; k++) { const nx = x + 3 + r() * 7, ny = clamp(y + (r() - 0.5) * 6, ry0 + 2, ry1 - 2); pline(X, x, y, nx, ny, '#7fb8d8'); pline(X, x, y - 1, nx, ny - 1, '#effaff'); x = nx; y = ny; } }
    for (let i = 0; i < W / 16; i++) { const x = r() * W | 0, y = ry0 + 4 + r() * (ry1 - ry0 - 8) | 0; pline(X, x, y, x + 4, y - 4, '#f4fcff'); }
    for (let i = 0; i < W / 120; i++) { const x = 20 + r() * (W - 40), y = ry0 + (ry1 - ry0) * (0.35 + r() * 0.3), rx = 7 + r() * 6 | 0; ell(X, x, y, rx + 1, 4, '#eefaff'); ell(X, x, y, rx, 3, '#2f6c9c'); P(x - rx + 2, y - 1, rx, 1, '#4f8cbc', X); }
    for (let x = 0; x < W; x++) { const a = 2 + Math.round(Math.sin(x * 0.17) * 1.2 + NOISE(x, 0, 7, 5) * 2); P(x, ry0 - 3, 1, a + 1, '#ffffff', X); P(x, ry0 - 3 + a + 1, 1, 1, '#a6c0de', X); const b = 2 + Math.round(Math.cos(x * 0.13) * 1.2 + NOISE(x, 9, 7, 6) * 2); P(x, ry1 - b + 2, 1, b + 1, '#f6f9fd', X); P(x, ry1 - b + 1, 1, 1, '#ffffff', X); }
  }
  const B2 = G.boards[1];
  for (const B of G.boards) { paintBoard(X, B, r, ROAD.snow); plazaWood(X, B, r); lanterns(X, B, true); if (!B.me) { X.fillStyle = 'rgba(30,40,80,.12)'; X.fillRect(B.x0, B.y0, B.bw, B.bh); } }
  // snowy pines and bushes where there is room
  if (B2) { const zy = LY.TB, zh = B2.y0 - LY.TB - 2; if (zh >= 8) for (let i = 0; i < W / 34; i++) { const x = 10 + r() * (W - 20), y = zy + zh * (0.3 + r() * 0.55); if (r() < 0.45) pine(X, x, y + 6, 6 + r() * 3 | 0); else snowBush(X, x, y, 4 + r() * 3 | 0, r); } }
  pine(X, 2, LY.TB + 30, 13); pine(X, W - 3, LY.TB + 34, 14); pine(X, 16, LY.TB + 36, 9); pine(X, W - 18, LY.TB + 38, 8);
  const sideL = (W - LY.bw) / 2;
  if (sideL >= 14) for (const B of G.boards) { for (let y = B.y0 + 30; y < B.y0 + B.bh; y += 40) { pine(X, sideL / 2, y, Math.min(9, sideL / 2 - 2)); pine(X, W - sideL / 2, y + 16, Math.min(9, sideL / 2 - 2)); } }
  return c;
}
function pine(X, x, y, s) { // y = ground line under the trunk
  ell(X, x, y + 1, s + 2, 2, '#9fb3d4');
  P(x - 1, y - s * 0.6, 3, s * 0.6 + 1, '#4a2e1c', X); P(x - 1, y - s * 0.6, 1, s * 0.6, '#6e4628', X);
  for (let t = 0; t < 3; t++) {
    const ty = y - s * 0.55 - t * s * 0.62, hw = s * (1 - t * 0.24), hh = s * 0.85;
    for (let j = 0; j <= hh; j++) { const w = Math.round(hw * j / hh); P(x - w - 1, ty - hh + j, w * 2 + 3, 1, '#0e2a22', X); }
    for (let j = 0; j <= hh; j++) { const w = Math.round(hw * j / hh); P(x - w, ty - hh + j, w * 2 + 1, 1, j > hh * 0.6 ? '#1f5640' : '#2c6c50', X); P(x - w, ty - hh + j, Math.max(1, w * 0.6 | 0), 1, '#3e8a63', X); }
    for (let j = 0; j <= hh * 0.45; j++) { const w = Math.round(hw * j / hh); P(x - w, ty - hh + j, w * 2 + 1, 1, '#ffffff', X); }
    P(x - hw * 0.7, ty - 1, hw * 1.4 | 0, 1, '#eef5fc', X);
  }
}
function snowBush(X, x, y, s, r) {
  ell(X, x, y + s * 0.7, s * 1.6, 2, '#9fb3d4');
  disc(X, x, y, s + 1, '#0e2a22'); disc(X, x - s * 0.8, y + 1, s * 0.7 + 1 | 0, '#0e2a22');
  disc(X, x, y, s, '#2a6248'); disc(X, x - s * 0.8, y + 1, s * 0.7 | 0, '#245a42');
  disc(X, x - 1, y - s * 0.45, Math.max(1, s * 0.7 | 0), '#ffffff', 0.55); P(x - s * 0.5, y - s * 0.2, s, 1, '#e2edf8', X);
  if (r() < 0.6) { P(x + s * 0.3, y + 1, 1, 1, '#e8364f', X); P(x - s * 0.2, y + 2, 1, 1, '#e8364f', X); }
}
const ROAD = {
  meadow: { shadow: '#24521f', edge: '#8c6a42', grout: '#a07c4e', st: ['#e3c28c', '#d9b47c', '#cfa86f', '#e8cb98', '#d2ac74'], hi: '#f3dcae', hi2: '#efd3a0', lo: '#b08a58', spot: '#b8925e', b1: '#5c4226', b2: '#4a341c', under: '#3c5a2a' },
  snow: { shadow: '#8fa3c4', edge: '#4e5870', grout: '#5f6a7e', st: ['#9aa7bb', '#a7b3c6', '#8e9bb0', '#b3bed0', '#a0acc0'], hi: '#d2dbe7', hi2: '#c3cede', lo: '#717d92', spot: '#7d889c', b1: '#3c4456', b2: '#2e3546', under: '#8196b8', snow: 1 },
};
function bush(X, x, y, s, r) {
  const parts = [[0, 0, s], [-s * 0.8, s * 0.25, s * 0.7], [s * 0.8, s * 0.3, s * 0.65]];
  ell(X, x, y + s * 0.8, s * 1.7, s * 0.45, '#2a5a28');
  for (const [dx, dy, rr] of parts) disc(X, x + dx, y + dy, Math.round(rr) + 1, '#163a1c');
  for (const [dx, dy, rr] of parts) disc(X, x + dx, y + dy, Math.round(rr), '#2f7d34');
  for (const [dx, dy, rr] of parts) disc(X, x + dx - 1, y + dy - 1, Math.max(1, Math.round(rr * 0.65)), '#46a047');
  for (const [dx, dy, rr] of parts) P(x + dx - rr * 0.3, y + dy - rr * 0.5, 2, 1, '#7fd067', X);
  if (r() < 0.5) for (let i = 0; i < 3; i++) P(x + (r() - 0.5) * s * 2, y + (r() - 0.6) * s, 1, 1, r() < 0.5 ? '#ff5a6a' : '#ffe066', X);
}
function tree(X, x, y, s, r) {
  P(x - 3, y + s * 0.6, 6, s, '#4a2c18', X); P(x - 2, y + s * 0.6, 2, s, '#6e4426', X);
  const parts = [[0, 0, s], [-s * 0.7, s * 0.35, s * 0.7], [s * 0.7, s * 0.3, s * 0.72], [0, -s * 0.55, s * 0.6]];
  for (const [dx, dy, rr] of parts) disc(X, x + dx, y + dy, Math.round(rr) + 1, '#123018');
  for (const [dx, dy, rr] of parts) disc(X, x + dx, y + dy, Math.round(rr), '#2a6e2f');
  for (const [dx, dy, rr] of parts) disc(X, x + dx - 2, y + dy - 2, Math.round(rr * 0.68), '#3f9440');
  for (const [dx, dy, rr] of parts) disc(X, x + dx - 3, y + dy - 3, Math.round(rr * 0.32), '#66bb55');
}
function paintBoard(X, B, r, S) {
  const { x0, y0, bw, bh, gx, gy, gw, gh } = B;
  P(x0 + 2, y0 + 4, bw, bh, S.shadow, X);                                     // drop shadow on the ground
  P(x0, y0, bw, bh, S.edge, X);
  X.save(); X.beginPath(); X.rect(x0 + 1, y0 + 1, bw - 2, bh - 2); X.rect(gx - 4, gy - 4, gw + 8, gh + 8); X.clip('evenodd');
  P(x0 + 1, y0 + 1, bw - 2, bh - 2, S.grout, X);
  for (let y = y0 + 1, row = 0; y < y0 + bh; y += 7, row++) {
    let x = x0 + 1 - (row % 2 ? 5 : 0);
    while (x < x0 + bw) {
      const w = 7 + (r() * 4 | 0), c = S.st[r() * S.st.length | 0];
      P(x + 1, y, w - 2, 6, c, X); P(x, y + 1, w, 4, c, X);
      P(x + 1, y, w - 2, 1, S.hi, X); P(x, y + 1, 1, 3, S.hi2, X);
      P(x + 1, y + 5, w - 2, 1, S.lo, X); if (r() < 0.12) P(x + 2 + (r() * (w - 4) | 0), y + 2, 2, 1, S.spot, X);
      if (S.snow && r() < 0.28) { P(x + 1, y, w - 2, 1, '#ffffff', X); P(x + 2, y + 1, Math.max(1, w - 5), 1, '#eef4fb', X); }
      x += w + 1;
    }
  }
  if (S.snow) { // drifts piled along both edges of the road
    const pile = (x, y, dir) => { const a = 1 + Math.round(NOISE(x * 3 + y, y, 5, 4) * 3); P(x, dir > 0 ? y : y - a + 1, 1, a, '#ffffff', X); P(x, dir > 0 ? y + a : y - a, 1, 1, '#c7d6ea', X); };
    for (let x = x0 + 1; x < x0 + bw - 1; x++) { pile(x, y0 + 1, 1); pile(x, y0 + bh - 2, -1); if (x >= gx - 4 && x < gx + gw + 4) { pile(x, gy - 5, -1); pile(x, gy + gh + 4, 1); } }
    for (let y = y0 + 1; y < y0 + bh - 1; y++) { const a = 1 + Math.round(NOISE(y, 3, 5, 8) * 2); P(x0 + 1, y, a, 1, '#ffffff', X); P(x0 + bw - 1 - a, y, a, 1, '#f2f7fd', X); if (y >= gy - 4 && y < gy + gh + 4) { P(gx - 4 - a, y, a, 1, '#ffffff', X); P(gx + gw + 4, y, a, 1, '#f2f7fd', X); } }
  }
  X.restore();
  P(x0, y0, bw, 1, S.b1, X); P(x0, y0 + bh - 1, bw, 1, S.b2, X); P(x0, y0, 1, bh, S.b1, X); P(x0 + bw - 1, y0, 1, bh, S.b2, X);
  P(x0 + 1, y0 + bh, bw - 1, 2, S.under, X);
}
function plazaStone(X, B, r) { // raised stone plaza with the 18 slabs (map 1)
  const { gx, gy, gw, gh, cw, ch } = B;
  P(gx - 4, gy - 4, gw + 8, gh + 8, '#39434f', X);
  P(gx - 3, gy - 3, gw + 6, gh + 5, '#5d6b78', X);
  P(gx - 3, gy - 3, gw + 6, 1, '#93a2ae', X);
  P(gx - 3, gy + gh + 2, gw + 6, 2, '#2e353f', X);
  for (let i = 0; i < 18; i++) {
    const c = i % 6, rr = (i / 6) | 0, x = gx + c * cw + 1, y = gy + rr * ch + 1, w = cw - 2, h = ch - 2;
    const t = r(), base = t < 0.33 ? '#a4b2bc' : t < 0.66 ? '#9cabb6' : '#a9b6bf';
    P(x, y, w, h, '#4a5662', X); P(x + 1, y + 1, w - 2, h - 2, base, X);
    P(x + 1, y + 1, w - 2, 1, '#cdd8de', X); P(x + 1, y + 1, 1, h - 3, '#bcc8cf', X);
    P(x + 1, y + h - 3, w - 2, 2, '#7a8792', X);
    for (let k = 0; k < 5; k++) P(x + 3 + r() * (w - 7), y + 3 + r() * (h - 8), 1, 1, r() < 0.5 ? '#8f9da8' : '#b6c3ca', X);
    if (r() < 0.45) { const cx = x + 4 + r() * (w - 12), cy = y + 4 + r() * (h - 10); pline(X, cx, cy, cx + 4, cy + 2, '#7f8c96'); pline(X, cx + 4, cy + 2, cx + 6, cy + 5, '#7f8c96'); }
    if (r() < 0.5) { P(x + 1, y + h - 4, 3, 1, '#7d9a63', X); P(x + 1, y + h - 5, 1, 1, '#93b874', X); }
    if (r() < 0.35) { P(x + w - 4, y + 1, 3, 1, '#7d9a63', X); }
  }
}
function plazaWood(X, B, r) { // raised wooden deck with snow in the corners (map 2)
  const { gx, gy, gw, gh, cw, ch } = B;
  P(gx - 4, gy - 4, gw + 8, gh + 8, '#2c1a10', X);
  P(gx - 3, gy - 3, gw + 6, gh + 5, '#5b3a22', X);
  P(gx - 3, gy - 3, gw + 6, 1, '#8a5c38', X);
  P(gx - 3, gy + gh + 2, gw + 6, 2, '#24140c', X);
  for (let i = 0; i < 18; i++) {
    const c = i % 6, rr = (i / 6) | 0, x = gx + c * cw + 1, y = gy + rr * ch + 1, w = cw - 2, h = ch - 2;
    P(x, y, w, h, '#3a2416', X);
    for (let py = y + 1, k = 0; py < y + h - 1; py += 6, k++) {
      const ph = Math.min(5, y + h - 1 - py), base = ['#a06a40', '#9a643c', '#a87248', '#94603a'][(k + i) % 4];
      P(x + 1, py, w - 2, ph, base, X); P(x + 1, py, w - 2, 1, '#c08858', X); if (ph >= 4) P(x + 1, py + ph - 1, w - 2, 1, '#7a4a2a', X);
      if (r() < 0.6) { const kx = x + 3 + r() * (w - 8); P(kx, py + 2, 3, 1, '#83522e', X); }
      P(x + 3, py + 2, 1, 1, '#4a2a18', X); P(x + w - 4, py + 2, 1, 1, '#4a2a18', X);
    }
    P(x + 1, y + h - 3, w - 2, 2, '#6e4428', X);
    // snow dust: a corner drift and a few flakes
    const sc = r() < 0.5 ? x + 1 : x + w - 8; P(sc, y + 1, 7, 1, '#ffffff', X); P(sc + 1, y + 2, 5, 1, '#eef4fb', X); P(sc + 2, y + 3, 3, 1, '#d6e2f0', X);
    for (let k = 0; k < 3; k++) P(x + 3 + r() * (w - 6), y + 3 + r() * (h - 8), 1, 1, '#f4f8fc', X);
  }
}
function lanterns(X, B, snow) {
  const { x0, y0, bw, bh } = B;
  for (const [lx, ly] of [[x0 + 3, y0 + 3], [x0 + bw - 9, y0 + 3], [x0 + 3, y0 + bh - 13], [x0 + bw - 9, y0 + bh - 13]]) {
    P(lx, ly + 2, 6, 9, '#2a2a34', X); P(lx + 1, ly + 3, 4, 7, '#6f7484', X); P(lx + 1, ly + 3, 4, 1, '#a9aebb', X);
    P(lx + 2, ly + 5, 2, 3, snow ? '#ffb84a' : '#ffd96a', X); P(lx - 1, ly + 1, 8, 2, '#2a2a34', X); P(lx, ly + 1, 6, 1, '#8b90a0', X);
    if (snow) { P(lx - 1, ly, 8, 1, '#ffffff', X); P(lx, ly - 1, 6, 1, '#ffffff', X); P(lx + 2, ly + 5, 1, 1, '#fff0b0', X); }
  }
}

// ---------- frame ----------
let lastT = 0, acc = 0, fpsN = 0;
function frame(now) {
  const dt = Math.min(0.1, lastT ? (now - lastT) / 1000 : 0.016); lastT = now; VT += dt;
  if (UI.scr === 'title' && G.demo) { if (G.mode !== 'play' || G.wave > 12) toTitle(); step(Math.min(dt, 1 / 30)); G.ev.length = 0; }
  if (UI.scr === 'game' && G.mode === 'play' && !UI.paused && !UI.turn) {
    acc += dt * UI.speed; let n = 0;
    while (acc >= 1 / 60 && n < 10) { step(1 / 60); acc -= 1 / 60; n++; }
    if (n >= 10) acc = 0;
  }
  if (G.shake > 0) G.shake -= dt;
  events(dt);
  render(dt);
  requestAnimationFrame(frame);
}
function toTitle() { // a demo battle runs behind the title: the bot plays both boards
  UI.scr = 'title'; UI.paused = false; UI.panel = null; UI.sel = null; UI.banners = []; UI.cut = null;
  newGame({ L: LY, seed: 11, auto: true, map: UI.map }); regeom(LY); paintBG();
  for (const B of G.boards) { B.coins = 900; B.stones = 6; for (const k of ['rabbit', 'fox', 'otter', 'owl', 'deer', 'eagle', 'snowleopard', 'bear', 'shark']) addUnit(B, k); }
  addUnit(G.boards[0], 'dragon'); addUnit(G.boards[1], 'phoenix');
  G.waveT = 1; G.demo = true;
}
function startGame(opt = {}) {
  newGame(Object.assign({ L: LY, auto: Q.get('auto') === '1', seed: Q.get('seed') != null ? +Q.get('seed') : undefined, map: UI.map }, opt));
  regeom(LY); paintBG();
  UI.scr = 'game'; UI.panel = null; UI.sel = null; UI.banners = []; UI.cut = null; UI.feed = null; UI.paused = false; UI.overT = 0; UI.tip = 1;
  banner('เตรียมพร้อม!', 'อัญเชิญสัตว์ก่อนมอนสเตอร์มา', '#ffd96a', 2.2);
  sfx('start');
}

// ---------- events from the game ----------
function banner(a, b, col, dur = 1.8, big) { const o = UI.banners[0]; if (o && o.big && !big && o.t < o.dur - 0.3) return; UI.banners = [{ a, b, col, t: 0, dur, big }]; }
function feed(s, col = '#fff') { UI.feed = { s, col, t: 0 }; }
function events(dt) {
  for (const b of UI.banners) b.t += dt; UI.banners = UI.banners.filter(b => b.t < b.dur);
  if (UI.cut) { UI.cut.t += dt; if (UI.cut.t > 1.25) UI.cut = null; }
  if (UI.feed) UI.feed.t += dt;
  if (UI.gam) { UI.gam.t += dt; if (UI.gam.t > 1.4) UI.gam = null; }
  if (G.pick) UI.pickT = (UI.pickT || 0) + dt;
  if (G.mode === 'over' && UI.scr === 'game') { UI.overT += dt; if (UI.overT > 1.3) { UI.scr = 'over'; UI.panel = null; UI.sel = null; sfx(G.result.win ? 'win' : 'lose'); } }
  for (const e of G.ev) {
    const name = e.k ? UD[e.k].th : '', T0 = e.tier != null ? TIERS[e.tier] : null;
    switch (e.t) {
      case 'summon': feed('อัญเชิญ ' + name + ' (' + T0.th + ')', T0.col); sfx(e.tier >= 2 ? 'rare' : 'summon'); if (e.tier >= 2) banner(T0.th + '!', name, T0.col, 1.3); UI.tip = 0; break;
      case 'merge': feed('รวมร่างได้ ' + name + ' (' + T0.th + ')', T0.col); sfx('merge'); if (e.tier >= 3) banner('ตำนาน!', name, T0.col, 1.6); break;
      case 'mythic': feed('ผสมสูตรได้ ' + name + '!', T0.col); sfx('mythic'); banner('เทพ!', name, T0.col, 2.2, true); G.flash = 0.25; break;
      case 'gamble': UI.gam = { ok: e.ok, k: e.k, tier: e.tier, i: e.i, t: 0 }; sfx(e.ok ? 'merge' : 'fail'); if (e.ok) feed('เสี่ยงดวงได้ ' + name + ' (' + T0.th + ')', T0.col); else feed('เสี่ยงดวงพลาด...', '#ff9aa8'); break;
      case 'sell': feed('ขาย ' + name, '#ffe08a'); sfx('coin'); break;
      case 'enh': sfx('merge'); feed('เสริมพลัง ' + ENH[e.r].th + ' ระดับ ' + G.boards[0].enh[e.r], '#8fd8ff'); break;
      case 'wave': if (e.boss) { banner('บอสมาแล้ว!', BOSSES[e.w].th + ' · ปราบให้ได้ใน 60 วิ', '#ff5470', 2.6, true); sfx('boss'); } else { banner('คลื่นที่ ' + e.w, e.elite ? 'หัวหน้ามอนสเตอร์มาด้วย!' : 'มอนสเตอร์ ' + G.spec.n + ' ตัว', e.elite ? '#ffb02e' : '#ffffff', 1.5); sfx('wave'); } break;
      case 'bossDown': if (e.B.me) { banner('ปราบบอสแล้ว!', '+4 หินนำโชค  +60 เหรียญ', '#ffd96a', 2.2, true); sfx('win'); } break;
      case 'eliteDown': if (e.B.me) feed('ล้มหัวหน้าได้ +2 หินนำโชค', '#a6ffa0'); break;
      case 'ult': if (e.B.me) sfx('ult'); break;   // owner 2026-11-29 "ไม่ต้องให้มีบอกตอนใช้ท่า": no name band, the effect speaks for itself
      case 'roar': if (e.B.me) { G.shake = 0.3; sfx('roar'); feed('บอสคำราม! ยูนิตในวงแดงมึน', '#ff9aa8'); } break;
      case 'shield': if (e.B.me) feed('กำแพงโล่ +1 (กันนับมอน)', '#8fc8ff'); break;
      case 'partnerDown': banner('คู่หูล้มแล้ว!', 'สู้ต่อคนเดียว', '#ff9aa8', 2.4); break;
      case 'pick': UI.panel = null; UI.sel = null; UI.drag = null; UI.press = null; UI.pickT = 0; sfx('rare'); break;
      case 'reroll': UI.pickT = 0; sfx('merge'); break;
      case 'boon': { const o = e.o; if (e.B.me) { banner('ได้รับ ' + o.th + ' ' + o.val, o.d, BS[boonSt(o)].m, 2.2, true); sfx('mythic'); G.flash = 0.18; } else feed('คู่หูเลือกรางวัล ' + o.th + ' ' + o.val, '#9fd0ff'); break; }
      case 'interest': if (e.B.me) feed('ดอกเบี้ยทอง +' + e.n + ' เหรียญ', '#ffe27a'); break;
    }
  }
  G.ev.length = 0;
}

// ---------- render ----------
function render(dt) {
  TQ.length = 0; HIT.length = 0;
  lg.setTransform(BASE, 0, 0, BASE, 0, 0);
  const sh = G.shake > 0 && UI.scr === 'game' ? Math.round((Math.random() - 0.5) * 4) : 0;
  lg.save(); lg.translate(sh, G.shake > 0 ? Math.round((Math.random() - 0.5) * 3) : 0);
  if (bgc) lg.drawImage(bgc, 0, 0, W, H);
  ambient();
  if (UI.scr === 'game' || UI.scr === 'over') { for (const B of G.boards) drawBoard(B); dragGhost(); }
  lg.restore();
  g.imageSmoothingEnabled = false; g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = '#0b0e18'; g.fillRect(0, 0, W * N, H * N);
  const game = UI.scr === 'game' || UI.scr === 'over';
  if (UI.scr === 'title') for (const B of G.boards) drawBoard(B);
  if (game) { hud(); bottom(); }
  layer();                                                   // world + HUD
  if (G.flash > 0 && UI.scr === 'game') { g.fillStyle = 'rgba(255,240,200,' + Math.min(0.55, G.flash * 1.6) + ')'; g.fillRect(0, 0, W * N, H * N); }
  if (game) { cutin(); drawBanners(); layer(); }             // call-outs over the boards
  if (game && UI.panel) { drawPanel(); layer(); }            // a panel dims everything under it, text included
  if (UI.scr === 'game' && G.pick) { pickPanel(); layer(); }  // reward cards after a boss / an elite (the game waits)
  if (game && UI.paused) { pauseMenu(); layer(); }
  if (UI.scr === 'over') { overScreen(); layer(); }
  if (UI.scr === 'title') { title(); layer(); }
  UI.turn = !!(window.matchMedia && matchMedia('(pointer: coarse)').matches && innerWidth > innerHeight * 1.15);
  if (UI.turn) { turnCard(); layer(); }
}
function turnCard() { // phones held sideways: this game is played upright
  P(0, 0, W, H, 'rgba(6,8,16,.9)'); hit('turn', 0, 0, W, H, null);
  const k = Math.max(1, Math.round(Math.min(W / 300, H / 300))), cx = W / 2, cy = H / 2 - 30 * k, a = Math.sin(VT * 2) > 0;
  const pw = (a ? 26 : 46) * k, ph = (a ? 46 : 26) * k;
  P(cx - pw / 2 - 2 * k, cy - ph / 2 - 2 * k, pw + 4 * k, ph + 4 * k, '#07080f'); P(cx - pw / 2, cy - ph / 2, pw, ph, '#d9a640'); P(cx - pw / 2 + 2 * k, cy - ph / 2 + 2 * k, pw - 4 * k, ph - 4 * k, '#3d9cff');
  T('หมุนโทรศัพท์เป็นแนวตั้ง', cx, cy + 50 * k, 16 * k, '#ffd84a'); T('เกมนี้เล่นแนวตั้ง เกมหยุดรอไว้ให้แล้ว', cx, cy + 72 * k, 11 * k, '#ffffff', 'center', 600);
}
function layer() { g.drawImage(lo, 0, 0, W * N, H * N); flushText(); TQ.length = 0; lg.setTransform(1, 0, 0, 1, 0, 0); lg.clearRect(0, 0, lo.width, lo.height); lg.setTransform(BASE, 0, 0, BASE, 0, 0); }
function ambient() {
  const r = rnd(3), snow = MAP.id === 'snow', A = G.boards[0], B2 = G.boards[1];
  if (snow) {
    for (let i = 0; i < 70; i++) { // falling snow, two sizes, swaying
      const sp = 10 + r() * 16, ph = r() * 6.3, x = ((r() * W + Math.sin(VT * 0.9 + ph) * 8 + VT * 4) % (W + 10) + W + 10) % (W + 10) - 5, y = (r() * H + VT * sp) % H;
      if (i % 4 === 0) { P(x, y, 2, 2, '#ffffff'); } else P(x, y, 1, 1, i % 3 ? '#ffffff' : '#dbeeff');
    }
    for (const B of G.boards) for (const [lx, ly] of [[B.x0 + 3, B.y0 + 3], [B.x0 + B.bw - 9, B.y0 + 3], [B.x0 + 3, B.y0 + B.bh - 13], [B.x0 + B.bw - 9, B.y0 + B.bh - 13]]) {
      const f = 0.12 + 0.05 * Math.sin(VT * 7 + lx * 0.3); disc(lg, lx + 3, ly + 6, 8, 'rgba(255,190,90,' + f.toFixed(3) + ')', 0.8); if (Math.sin(VT * 11 + ly) > 0.6) P(lx + 2, ly + 5, 2, 1, '#fff0b0');
    }
  } else for (let i = 0; i < 18; i++) { // drifting petals / fireflies
    const sp = 6 + r() * 10, x = ((r() * W + VT * sp) % (W + 20)) - 10, y = ((r() * H + VT * sp * 0.6 + Math.sin(VT * 1.3 + i) * 6) % H);
    if (i % 3 === 0) { if (((VT * 2 + i) | 0) % 3) P(x, y, 1, 1, '#fff8b0'); } else P(x, y, 2, 1, i % 2 ? '#ffc0d8' : '#ffe6f0');
  }
  // river / ice glints
  const rb = riverBand();
  if (rb) { const [ry0, ry1] = rb; for (let i = 0; i < 14; i++) { const x = (r() * W + VT * (snow ? 3 : 12) * (i % 2 ? 1 : 0.6)) % W, y = ry0 + 3 + r() * (ry1 - ry0 - 6); if ((VT * 3 + i) % 2 > 0.6) { if (snow) { P(x, y, 1, 1, '#ffffff'); P(x - 1, y, 3, 1, 'rgba(255,255,255,.6)'); } else P(x, y, 2 + (i % 3), 1, '#c9ecff'); } } }
}
function drawPortal(px, py, t) {
  ell(lg, px, py, 12, 6, '#1a0b26'); ell(lg, px, py, 10, 5, '#3c1660'); ell(lg, px, py, 6, 3, '#7a2fb0'); ell(lg, px, py, 3, 1, '#d08bff');
  for (let i = 0; i < 6; i++) { const a = t * 3 + i * 1.05; P(px + Math.cos(a) * 11, py + Math.sin(a) * 5, 1, 1, i % 2 ? '#e2b8ff' : '#9d5cff'); }
}
function drawCellBase(B, c, i, t) {
  const cx = B.gx + (i % 6) * B.cw, cy = B.gy + ((i / 6) | 0) * B.ch;
  if (c.k) {
    const T0 = TIERS[UD[c.k].tier], [fx, fy] = cellFoot(B, i);
    ell(lg, fx, fy + 2, B.cw / 2 - 5, 5, T0.dk); ell(lg, fx, fy + 1, B.cw / 2 - 7, 3, T0.col);
    if (UD[c.k].tier >= 3) for (let k = 0; k < 3; k++) { const a = t * 2 + k * 2.1; if (Math.sin(t * 5 + k * 3) > 0.2) P(fx + Math.cos(a) * (B.cw / 2 - 8), fy - 4 + Math.sin(a * 1.7) * 14 - 10, 1, 1, T0.glow); }
    P(cx + 2, cy + B.ch - 4, B.cw - 4, 1, T0.col);
  }
  if (B.me && canMerge(B, i)) { const by = Math.round(Math.sin(t * 6) * 1.5); icon('up', cx + B.cw - 12, cy + 2 + by); }
}
function drawCellSel(B, i, sel, t) {
  const cx = B.gx + (i % 6) * B.cw, cy = B.gy + ((i / 6) | 0) * B.ch;
  const col = sel ? (((t * 4) | 0) % 2 ? '#ffffff' : '#ffe14a') : '#7dff8a';
  for (const [ax, ay, dx, dy] of [[cx + 1, cy + 1, 1, 1], [cx + B.cw - 2, cy + 1, -1, 1], [cx + 1, cy + B.ch - 2, 1, -1], [cx + B.cw - 2, cy + B.ch - 2, -1, -1]]) { P(dx > 0 ? ax : ax - 4, ay, 5, 1, col); P(ax, dy > 0 ? ay : ay - 4, 1, 5, col); }
}
function drawPool(p, t) {
  const k = Math.min(1, p.t / 0.15, (p.T - p.t) / 0.4);
  if (p.kind === 'acid') { ell(lg, p.x, p.y, Math.round(p.r * k), Math.round(p.r * 0.45 * k), '#2c7a1c'); ell(lg, p.x, p.y - 1, Math.round(p.r * 0.75 * k), Math.round(p.r * 0.3 * k), '#6fd13a'); if (((t * 6 + p.x) | 0) % 4 === 0) P(p.x + Math.sin(t * 9 + p.y) * p.r * 0.5, p.y - 2, 2, 2, '#c8ff8a'); }
  else if (p.kind === 'cloud') { for (let j = 0; j < 5; j++) { const a = j * 1.26 + t * 0.6; disc(lg, p.x + Math.cos(a) * p.r * 0.5, p.y - 6 + Math.sin(a) * p.r * 0.22, Math.round(6 * k + 1), j % 2 ? 'rgba(230,200,255,.55)' : 'rgba(255,235,210,.55)', 0.7); } }
  else if (p.kind === 'fire') drawFx({ fx: 'pvfx:fire/ground-flames', x: p.x, y: p.y + 4, t: p.t, loopFx: 1 });
}
function drawNums(B) {
  for (const n of B.nums) { const k = n.t / 0.8; const v = n.v >= 1e6 ? (n.v / 1e6).toFixed(1) + 'M' : n.v >= 1e4 ? Math.round(n.v / 1000) + 'K' : Math.round(n.v); T(v, n.x, n.y - k * 14, n.big ? 12 : 9, n.col, 'center', 800, 0.34, '#1a0a10'); }
}
function drawBoard(B) {
  const t = VT;
  drawPortal(Math.round(B.p0x), Math.round(B.p0y), t);
  B.cells.forEach((c, i) => {
    drawCellBase(B, c, i, t);
    const sel = UI.sel === i && UI.selB === (B.me ? 0 : 1);
    if (sel || (UI.drag && UI.drag.on && B.me && UI.drag.over === i)) drawCellSel(B, i, sel, t);
  });
  for (const p of B.pools) drawPool(p, t);
  // warnings (boss roar, meteor)
  for (const w of B.warns) {
    if (w.t < 0) continue; const k = w.t / w.T, on = ((w.t * (6 + k * 10)) | 0) % 2;
    const col = w.kind === 'meteor' ? '#ff8a2a' : '#ff3b4b';
    ell(lg, w.x, w.y, Math.round(w.r * Math.min(1, k * 3)), Math.round(w.r * 0.5 * Math.min(1, k * 3)), on ? 'rgba(255,40,60,.32)' : 'rgba(255,90,40,.22)');
    ring(lg, w.x, w.y, w.r, col, 1, w.r * 0.5); ring(lg, w.x, w.y, Math.max(2, w.r * k), '#ffe0a0', 1, Math.max(1, w.r * 0.5 * k));
  }
  // sprites sorted by feet
  const list = [];
  for (const c of B.cells) for (const u of c.us) list.push(u);
  for (const u of B.clones) list.push(u);
  for (const m of B.mons) list.push(m);
  list.sort((a, b) => (a.dy != null && a.d ? a.dy : a.y) - (b.dy != null && b.d ? b.dy : b.y));
  for (const o of list) if (o.d) drawUnit(B, o); else drawMob(B, o);
  for (const s of B.shots) drawShot(s);
  for (const f of B.fx) drawFx(f);
  for (const p of B.parts) drawPart(p);
  drawNums(B);
  if (B.down) { P(B.x0, B.y0, B.bw, B.bh, 'rgba(10,12,20,.55)'); T('คู่หูล้มแล้ว', B.x0 + B.bw / 2, B.y0 + B.bh / 2, 18, '#ff9aa8'); }
  if (B.shellT > 0) { const a = 0.18 + 0.08 * Math.sin(t * 6); P(B.x0 + 1, B.y0 + 1, B.bw - 2, B.bh - 2, 'rgba(255,215,90,' + a + ')'); ring(lg, B.gx + B.gw / 2, B.gy + B.gh / 2, B.gw / 2 + 14, '#ffe27a', 3, B.gh / 2 + 14); }
}
function drawUnit(B, u) {
  // ease towards the cell spot (swap / summon drop)
  u.dx += (u.x - u.dx) * 0.25; u.dy += (u.y - u.dy) * 0.25;
  if (Math.abs(u.x - u.dx) < 0.5) u.dx = u.x; if (Math.abs(u.y - u.dy) < 0.5) u.dy = u.y;
  if (UI.drag && UI.drag.on && B.me && UI.drag.from === u.cell && !u.ghost) return;
  const U = PACK.units[u.k], x = Math.round(u.dx), y = Math.round(u.dy);
  ell(lg, x, y + 1, 11, 3, SHADOW());
  let f;
  if (u.an >= 0) { const af = U.f.filter(n => n >= 4); f = af[Math.min(af.length - 1, Math.floor(u.an / u.anDur * af.length))]; }
  else { const id = U.f.filter(n => n <= 3); const seq = id.length >= 3 ? [id[0], id[1], id[2], id[1]] : id; f = seq[Math.floor(VT * 5 + u.id * 0.7) % seq.length]; }
  const sx = ((f - 1) % 4) * 112, sy = ((f - 1) >> 2) * 76;
  const img = u.ghost ? IMG['ug_' + u.k] : u.stun > 0 ? IMG['ud_' + u.k] : IMG['u_' + u.k];
  lg.save();
  if (u.ghost) lg.globalAlpha = 0.78 + 0.12 * Math.sin(VT * 8);
  if (u.face < 0) { lg.translate(x, 0); lg.scale(-1, 1); lg.drawImage(img, sx, sy, 112, 76, -U.fx, y - U.fy, 112, 76); if (u.sp > 0) { lg.globalAlpha = Math.min(1, u.sp / 0.3); lg.drawImage(IMG['uw_' + u.k], sx, sy, 112, 76, -U.fx, y - U.fy, 112, 76); } }
  else { lg.drawImage(img, sx, sy, 112, 76, x - U.fx, y - U.fy, 112, 76); if (u.sp > 0) { lg.globalAlpha = Math.min(1, u.sp / 0.3); lg.drawImage(IMG['uw_' + u.k], sx, sy, 112, 76, x - U.fx, y - U.fy, 112, 76); } }
  lg.restore();
  if (u.ghost) return;
  if (u.stun > 0) drawFx({ fx: 'pvfx:status/stun-stars', x, y: y - (U.fy - U.top) - 2, t: VT, loopFx: 1 });
  if (u.k === 'bear' && u.bf.dm > 1.2) drawFx({ fx: 'pvfx:status/burning-aura', x, y: y + 2, t: VT, loopFx: 1, alpha: 0.7 });
  // mana / ultimate bars
  const hasM = u.d.sk.some(s => s.t === 'M');
  if (hasM) { P(x - 8, y + 3, 16, 4, '#0b1226'); P(x - 7, y + 4, 14, 2, '#24365e'); P(x - 7, y + 4, Math.round(14 * u.mana / 100), 2, '#4aa8ff'); P(x - 7, y + 4, Math.round(14 * u.mana / 100), 1, '#bfe2ff'); }
  if (u.d.ult) { const k = 1 - Math.max(0, u.ult) / u.d.ult, full = k > 0.97; P(x - 8, y + 6, 16, 4, '#1e0a06'); P(x - 7, y + 7, 14, 2, '#5a2a14'); P(x - 7, y + 7, Math.round(14 * k), 2, full ? (((VT * 8) | 0) % 2 ? '#ffffff' : '#ffd84a') : '#ff8a2a'); P(x - 7, y + 7, Math.round(14 * k), 1, '#ffd8a0'); }
}
function drawMob(B, m) {
  const S = m.sp, img = IMG['m_' + m.k], x = Math.round(m.x), y = Math.round(m.y);
  let row = 0, f;
  if (m.dead) { row = 1; f = Math.min(S.n - 1, Math.floor(m.dy / 0.6 * S.n)); }
  else f = m.stun > 0 ? 0 : Math.floor(m.at * (m.slowT > 0 ? 5 : 9)) % S.n;
  const sx = f * S.w, sy = row * S.h;
  if (!m.dead) ell(lg, x, y + 1, Math.max(5, Math.round(S.hgt * 0.32)), Math.max(2, Math.round(S.hgt * 0.09)), SHADOW());
  if (m.boss && !m.dead) { const a = 0.5 + 0.5 * Math.sin(VT * 5); ring(lg, x, y + 1, 26, a > 0.5 ? '#ff3b4b' : '#a01830', 2, 9); }
  lg.save();
  if (m.dead) lg.globalAlpha = Math.max(0, 1 - Math.max(0, m.dy - 0.35) / 0.25);
  const dx = m.face < 0 ? -1 : 1;
  const draw = (im) => { if (dx < 0) { lg.save(); lg.translate(x, 0); lg.scale(-1, 1); lg.drawImage(im, sx, sy, S.w, S.h, -S.fx, y - S.fy, S.w, S.h); lg.restore(); } else lg.drawImage(im, sx, sy, S.w, S.h, x - S.fx, y - S.fy, S.w, S.h); };
  draw(img);
  if (!m.dead && m.stun > 0 && m.cck === 'freeze') draw(IMG['mi_' + m.k]);
  if (!m.dead && m.flash > 0) draw(IMG['mw_' + m.k]);
  lg.restore();
  if (m.dead) return;
  const top = y - S.hgt - 3;
  if (m.stun > 0 && m.cck !== 'freeze') drawFx({ fx: 'pvfx:status/stun-stars', x, y: top + 8, t: VT, loopFx: 1 });
  if (m.markT > 0) { P(x - 2, top - 6, 5, 5, '#2a0a3a'); P(x - 1, top - 5, 3, 3, '#c070ff'); P(x, top - 4, 1, 1, '#ffffff'); }
  if (m.poi > 0 && ((VT * 4 + m.id) | 0) % 3 === 0) P(x + Math.sin(VT * 7 + m.id) * 4, y - S.hgt * 0.6 - ((VT * 20 + m.id * 3) % 8), 2, 2, '#9cff5a');
  if (m.burnT > 0 && ((VT * 6 + m.id) | 0) % 2 === 0) P(x + Math.sin(VT * 9 + m.id) * 5, y - S.hgt * 0.5 - ((VT * 30 + m.id * 5) % 10), 1, 2, ((VT * 10) | 0) % 2 ? '#ffb347' : '#ffe14a');
  if (m.confT > 0) { const a = VT * 8; P(x + Math.cos(a) * 4, top - 3 + Math.sin(a) * 2, 1, 1, '#ffffff'); P(x - Math.cos(a) * 4, top - 3 - Math.sin(a) * 2, 1, 1, '#ffe14a'); }
  if (m.hp < m.mhp) {
    const w = m.boss ? 40 : m.elite ? 28 : Math.max(14, Math.min(22, S.hgt * 0.7 | 0)), k = Math.max(0, m.hp / m.mhp);
    P(x - w / 2 - 1, top - 1, w + 2, 4, '#140a10'); P(x - w / 2, top, w, 2, '#4a1a22'); P(x - w / 2, top, Math.max(1, Math.round(w * k)), 2, m.boss ? '#ff3b6b' : m.elite ? '#ffb02e' : '#ff5a4a'); P(x - w / 2, top, Math.max(1, Math.round(w * k)), 1, m.boss ? '#ff9ab4' : m.elite ? '#ffe08a' : '#ffa090');
  }
  if (m.elite) icon('crown', x - 5, top - 11);
}
function drawShot(s) {
  const x = Math.round(s.x), y = Math.round(s.y), a = s.ang || 0, cx = Math.cos(a), cy = Math.sin(a);
  switch (s.pj) {
    case 'bolt': pline(lg, x - cx * 7, y - cy * 7, x, y, '#6a4018'); pline(lg, x - cx * 4, y - cy * 4, x, y, '#fff3b0'); P(x, y, 1, 1, '#ffffff'); break;
    case 'dart': pline(lg, x - cx * 5, y - cy * 5, x, y, '#2a6a12'); P(x, y, 1, 1, '#b6ff5a'); break;
    case 'leaf': P(x - 1, y - 1, 3, 3, '#2a7a1a'); P(x, y - 1, 1, 3, '#9dff7a'); P(x - 1, y, 3, 1, '#9dff7a'); P(x - cx * 4, y - cy * 4, 1, 1, '#c8ff9a'); break;
    case 'page': P(x - 2, y - 2, 5, 4, '#2a3a6a'); P(x - 1, y - 1, 3, 2, '#f2f6ff'); P(x - 1, y, 3, 1, '#9fb8ff'); break;
    case 'ice': P(x - 1, y - 2, 3, 5, '#2a6a9a'); P(x, y - 2, 1, 5, '#e6fbff'); P(x - 1, y, 3, 1, '#bff4ff'); pline(lg, x - cx * 6, y - cy * 6, x - cx * 2, y - cy * 2, '#8fe0ff'); break;
    case 'ring': ring(lg, x, y, 3, '#ffe27a'); P(x, y, 1, 1, '#ffffff'); break;
    case 'bead': P(x - 1, y - 1, 3, 3, '#a86a10'); P(x - 1, y - 1, 2, 2, '#ffe066'); P(x - 1, y - 1, 1, 1, '#ffffff'); break;
    case 'fire': for (let i = 4; i > 0; i--) P(x - cx * i * 2, y - cy * i * 2, 2, 2, i > 2 ? '#c8401a' : '#ff8a2a'); P(x - 2, y - 2, 4, 4, '#ff6a1a'); P(x - 1, y - 1, 2, 2, '#ffe14a'); break;
    case 'foxfire': { const fl = ((VT * 12 + x) | 0) % 2; P(x - 2, y - 1, 4, 4, '#2a5aff'); P(x - 1, y - 3 - fl, 2, 3, '#5ab8ff'); P(x - 1, y, 2, 2, '#bfeaff'); P(x - cx * 4, y - cy * 4, 1, 1, '#8fd8ff'); break; }
    case 'crow': { const fl = ((VT * 14) | 0) % 2; P(x - 1, y - 1, 3, 2, '#120a1e'); P(x - 3, y - 1 - fl, 2, 1, '#2a1a3a'); P(x + 2, y - 1 - fl, 2, 1, '#2a1a3a'); P(x + (cx > 0 ? 2 : -2), y - 1, 1, 1, '#ffd84a'); break; }
    case 'skillorb': P(x - 3, y - 3, 6, 6, '#ffffff'); P(x - 2, y - 4, 4, 8, '#ffe14a'); P(x - 4, y - 2, 8, 4, '#ffe14a'); break;
    case 'ball': P(x - 2, y - 2, 4, 4, '#1a1a22'); P(x - 1, y - 2, 2, 1, '#6a6a7a'); P(x - 2, y - 1, 1, 1, '#4a4a5a'); break;
    case 'potion': P(x - 1, y - 3, 3, 1, '#d8c8a0'); P(x - 2, y - 2, 5, 4, '#1a4a14'); P(x - 1, y - 2, 3, 3, '#7cff4a'); P(x - 1, y - 2, 1, 1, '#ffffff'); break;
    case 'gourd': P(x - 1, y - 3, 3, 2, '#7a3a14'); P(x - 2, y - 1, 5, 4, '#7a3a14'); P(x - 1, y - 3, 2, 1, '#d8803a'); P(x - 1, y - 1, 3, 3, '#e8963a'); P(x - 1, y - 1, 1, 1, '#ffd8a0'); break;
  }
  if (s.lob) { const k = s.k || 0; const gx = s.sx + (s.tx - s.sx) * k, gy = s.sy + (s.ty - s.sy) * k + 6; P(gx - 1, gy, 3, 1, 'rgba(10,20,30,.35)'); }
}
function drawFx(f) {
  if (f.t < 0) return;
  if (f.code) return codeFx(f);
  const F = PACK.fx[f.fx]; if (!F) return; const img = IMG[F.img]; if (!img) return;
  let i = Math.floor(f.t * 1000 / F.ms); if (f.loopFx || F.loop) i %= F.r.length; else if (i >= F.r.length) return;
  const [sx, sy] = F.r[i]; let px = F.px, py = F.py;
  if (px === 0 && py === 0) { px = F.w / 2; py = f.centre ? F.h / 2 : F.h; }
  lg.save(); if (f.alpha) lg.globalAlpha = f.alpha;
  if (f.flip) { lg.translate(Math.round(f.x), 0); lg.scale(-1, 1); lg.drawImage(img, sx, sy, F.w, F.h, -px, Math.round(f.y - py), F.w, F.h); }
  else lg.drawImage(img, sx, sy, F.w, F.h, Math.round(f.x - px), Math.round(f.y - py), F.w, F.h);
  lg.restore();
}
function codeFx(f) {
  const k = f.t / f.dur;
  if (f.code === 'slash') {
    const n = 9, r0 = f.s, cols = [f.col, '#ffffff', f.col];
    for (let i = 0; i < n; i++) {
      const s = i / (n - 1); if (s > k * 1.6 || s < k * 1.6 - 0.9) continue;
      const a = (-0.9 + s * 1.8) * f.dir - Math.PI / 2 + 0.3 * f.dir;
      const x = f.x + Math.cos(a) * r0 * (0.8 + 0.2 * s), y = f.y + Math.sin(a) * r0 * 0.75;
      P(x, y, i % 3 === 1 ? 2 : 1, i % 3 === 1 ? 2 : 1, cols[i % 3]);
    }
    if (k < 0.5) { P(f.x - 1, f.y - 1, 3, 3, '#ffffff'); P(f.x - 3, f.y, 7, 1, '#fff6c0'); P(f.x, f.y - 3, 1, 7, '#fff6c0'); }
  } else if (f.code === 'crescent') {
    const n = 22; for (let i = 0; i < n; i++) { const s = i / (n - 1), a = f.ang - 0.9 + s * 1.8; if (Math.abs(s - k * 1.3) > 0.35) continue; const rr = f.r * (0.75 + 0.25 * Math.sin(s * Math.PI)); P(f.x + Math.cos(a) * rr, f.y + Math.sin(a) * rr * 0.8, 2, 1, i % 4 ? f.col : '#ffffff'); P(f.x + Math.cos(a) * (rr - 3), f.y + Math.sin(a) * (rr - 3) * 0.8, 1, 1, '#8fd8ff'); }
  } else if (f.code === 'streak') { const a = 1 - k; pline(lg, f.x, f.y, f.x + (f.x1 - f.x) * Math.min(1, k * 3), f.y + (f.y1 - f.y) * Math.min(1, k * 3), a > 0.5 ? '#ffffff' : f.col); }
  else if (f.code === 'thrust') { const e = Math.min(1, k * 3); pline(lg, f.x, f.y, f.x + (f.x1 - f.x) * e, f.y + (f.y1 - f.y) * e, f.col, 2); pline(lg, f.x, f.y, f.x + (f.x1 - f.x) * e, f.y + (f.y1 - f.y) * e, '#ffffff'); }
}
function drawPart(p) {
  const k = p.t / p.T;
  switch (p.code) {
    case 'coin': if (k < 0.85) { P(p.x - 2, p.y - 2, 5, 5, '#5a3006'); P(p.x - 1, p.y - 2, 3, 5, '#ffd84a'); P(p.x - 2, p.y - 1, 5, 3, '#ffd84a'); P(p.x - 1, p.y - 1, 1, 2, '#fff7c4'); P(p.x + 1, p.y, 1, 2, '#e0951a'); } break;
    case 'ember': P(p.x, p.y, k < 0.5 ? 2 : 1, k < 0.5 ? 2 : 1, k < 0.3 ? '#ffe14a' : k < 0.7 ? '#ff8a2a' : '#b8401a'); break;
    case 'spark': P(p.x - 2, p.y, 5, 1, p.col); P(p.x, p.y - 2, 1, 5, p.col); P(p.x, p.y, 1, 1, '#ffffff'); break;
    case 'page': P(p.x - 1, p.y, 3, 2, '#f2f6ff'); P(p.x - 1, p.y + 1, 3, 1, '#9fb8ff'); break;
    case 'leafup': P(p.x, p.y, 2, 2, k < 0.5 ? '#9dff7a' : '#4fd03a'); break;
  }
}

// ---------- HUD ----------
function hud() {
  const A = G.boards[0], P2 = G.boards[1], tb = LY.TB;
  if (LOOK2D) {
    const hg = lg.createLinearGradient(0, 0, 0, tb); hg.addColorStop(0, '#222b47'); hg.addColorStop(1, '#121628');
    lg.fillStyle = hg; lg.fillRect(0, 0, W, tb - 2);
    const sh = lg.createLinearGradient(0, tb, 0, tb + 7); sh.addColorStop(0, 'rgba(5,8,18,.38)'); sh.addColorStop(1, 'rgba(5,8,18,0)');
    lg.fillStyle = sh; lg.fillRect(0, tb, W, 7);
    const gl = lg.createLinearGradient(0, 0, W, 0); gl.addColorStop(0, '#8c5d18'); gl.addColorStop(0.5, '#ffd96a'); gl.addColorStop(1, '#8c5d18');
    lg.fillStyle = gl; lg.fillRect(0, tb - 2.5, W, 1.5);
    P(0, tb - 1, W, 1, '#07080f');
  } else {
    P(0, 0, W, tb, '#151a2a'); P(0, tb - 3, W, 1, '#d9a640'); P(0, tb - 2, W, 2, '#07080f');
    for (let x = 0; x < W; x += 4) P(x, 2, 2, 1, '#1d2338');
  }
  // wave + timer
  pbox(4, 4, 108, tb - 9, G.phase === 'boss' ? BS.red : BS.dark, 2);
  T('คลื่น', 11, 13, 9, '#b8c6ff', 'left', 700, 0.25);
  const wtxt = G.phase === 'prep' ? 'เตรียม' : G.wave + '/' + WAVES;
  T(wtxt, 38, 13, 13, G.phase === 'boss' ? '#ffe08a' : '#ffffff', 'left', 800, 0.3);
  const k = clamp(G.waveT / G.waveDur, 0, 1), col = G.phase === 'boss' ? '#ff5470' : G.phase === 'prep' ? '#5ae27a' : '#ffd84a';
  rbar(9, 23, 70, 6, k, col, 'rgba(255,255,255,.55)');
  icon('clock', 83, 20); T(Math.ceil(Math.max(0, G.waveT)), 103, 25, 9, '#ffffff', 'center', 800, 0.3);
  // monster count = the number that loses the game
  const cnt = count(A), lim = limit(A), rate = cnt / lim;
  if (rate > 0.75) btnGlow(W / 2 - 68, 4, 136, tb - 9, '#ff3b5c');
  pbox(W / 2 - 66, 4, 132, tb - 9, rate > 0.8 ? BS.red : BS.dark, 2);
  icon('skull', W / 2 - 58, 9);
  T(cnt + '/' + lim, W / 2 + 4, 13, 15, rate > 0.8 ? '#ffffff' : rate > 0.6 ? '#ffd0a0' : '#ffffff', 'center', 800, 0.3);
  const mc = rate < 0.55 ? '#54d464' : rate < 0.8 ? '#ffc938' : '#ff4655';
  rbar(W / 2 - 59, 23, 118, 6, rate, mc, 'rgba(255,255,255,.55)');
  const rel = relief(A);
  if (rel > 0 || A.shellT > 0) {
    pbox(W / 2 + 34, 6, 30, 14, BS.blue, 1);
    icon('shield', W / 2 + 37, 8, 0.85);
    T(A.shellT > 0 ? '∞' : '-' + rel, W / 2 + 54, 13, 8, '#ffffff', 'center', 800, 0.25);
  }
  // speed + pause
  const sb = btn('speed', W - 70, 5, 36, tb - 11, UI.speed > 1 ? 'gold' : 'dark', () => { UI.speed = UI.speed > 1 ? 1 : 2; sfx('click'); });
  icon('ff', sb.x + 4, sb.y + Math.round(sb.h / 2) - 3); T('x' + UI.speed, sb.x + 25, sb.y + sb.h / 2 + 1, 10, '#fff');
  const pb = btn('pause', W - 31, 5, 27, tb - 11, 'dark', () => { UI.paused = !UI.paused; sfx('click'); });
  P(pb.x + 9, pb.y + 5, 3, pb.h - 9, '#ffffff'); P(pb.x + 15, pb.y + 5, 3, pb.h - 9, '#ffffff');
  // partner tag
  if (P2) {
    const tx = P2.x0 + P2.bw - 104, ty = P2.y0 - 2;
    pbox(tx, ty - 7, 94, 15, P2.down ? BS.red : BS.dark, 1);
    disc(lg, tx + 9, ty, 3, P2.down ? '#ff5a6a' : '#5ae27a');
    T('คู่หู', tx + 26, ty, 9, '#9fd0ff', 'center', 700, 0.25);
    T(P2.down ? 'ล้ม' : count(P2) + '/' + limit(P2), tx + 66, ty, 9, '#ffffff', 'center', 800, 0.25);
  }
  // our boss bar
  const bossM = A.boss && !A.boss.dead ? A.boss : (A.mons.find(m => m.elite && !m.dead));
  if (bossM && G.mode === 'play') {
    const y = tb + 4, x = 10, w = W - 20;
    if (bossM.boss) btnGlow(x, y, w, 26, '#ff3b5c');
    pbox(x, y, w, 26, bossM.boss ? BS.red : BS.dark, 2);
    icon(bossM.boss ? 'skull' : 'crown', x + 7, y + 4);
    T(bossM.boss ? bossM.th : (bossM.th || 'หัวหน้า'), x + 22, y + 8, 10, '#ffffff', 'left', 800, 0.3);
    const kk = Math.max(0, bossM.hp / bossM.mhp);
    rbar(x + 7, y + 15, w - (bossM.boss ? 58 : 20), 6, kk, bossM.boss ? '#ffd23a' : '#ffb02e', '#fff7d0', '#1a0810', '#421220');
    T(Math.ceil(kk * 100) + '%', x + w - (bossM.boss ? 44 : 18), y + 8, 9, '#ffe9a0', 'center');
    if (bossM.boss) { icon('clock', x + w - 34, y + 12); T(Math.ceil(Math.max(0, G.waveT)), x + w - 14, y + 17, 10, G.waveT < 15 ? '#ffe14a' : '#fff'); }
  }
}

// ---------- bottom panel ----------
function bottom() {
  const A = G.boards[0], y0 = LY.bpY, h = LY.BP;
  if (LOOK2D) {
    const bg2 = lg.createLinearGradient(0, y0, 0, H); bg2.addColorStop(0, '#222b47'); bg2.addColorStop(0.3, '#171d32'); bg2.addColorStop(1, '#0e1220');
    lg.fillStyle = bg2; lg.fillRect(0, y0, W, h);
    const sh = lg.createLinearGradient(0, y0 - 7, 0, y0); sh.addColorStop(0, 'rgba(5,8,18,0)'); sh.addColorStop(1, 'rgba(5,8,18,.38)');
    lg.fillStyle = sh; lg.fillRect(0, y0 - 7, W, 7);
    P(0, y0, W, 1.5, '#07080f');
    const gl = lg.createLinearGradient(0, 0, W, 0); gl.addColorStop(0, '#8c5d18'); gl.addColorStop(0.5, '#ffd96a'); gl.addColorStop(1, '#8c5d18');
    lg.fillStyle = gl; lg.fillRect(0, y0 + 1.5, W, 1.5);
  } else {
    P(0, y0, W, h, '#151a2a'); P(0, y0, W, 2, '#07080f'); P(0, y0 + 2, W, 1, '#d9a640'); P(0, y0 + 3, W, 1, '#3a4260');
    for (let y = y0 + 8; y < H; y += 6) for (let x = (y / 6) % 2 ? 0 : 3; x < W; x += 6) P(x, y, 1, 1, '#1b2135');
  }
  if (UI.sel != null) return card();
  // resources
  const ry = y0 + 8;
  const pill = (x, w, ic, txt, col) => { pbox(x, ry, w, 22, BS.dark, 2); icon(ic, x + 6, ry + 5); T(txt, x + w / 2 + 7, ry + 10, 12, col, 'center', 800, 0.3); };
  const pw = Math.floor((W - 24) / 3);
  pill(6, pw, 'coin', A.coins, '#ffe27a'); pill(12 + pw, pw, 'stone', A.stones, '#a6ffa0'); pill(18 + pw * 2, pw, 'ppl', pop(A) + '/' + ECO.popCap, pop(A) >= ECO.popCap ? '#ff9aa8' : '#cfe3ff');
  // feed line
  const feedTxt = UI.feed && UI.feed.t < 4 ? UI.feed.s : (G.phase === 'prep' || UI.tip ? 'แตะ "อัญเชิญ" เรียกสัตว์ · 3 ตัวเหมือนกัน แตะเพื่อรวมร่าง' : '');
  const feedCol = UI.feed && UI.feed.t < 4 ? UI.feed.col : '#c9d2ff';
  if (feedTxt) {
    if (LOOK2D) inset(10, ry + 25, W - 20, 15, 'rgba(8,11,22,.55)');
    T(feedTxt, W / 2, ry + 32.5, UI.feed && UI.feed.t < 4 ? 10 : 9, feedCol, 'center', 700, 0.28);
  }
  // buttons
  const by = ry + 43, bh = Math.max(50, Math.min(98, H - by - 36)), gap = 6, sw = Math.floor((W - 12 - gap * 3) * 0.34), ow = Math.floor((W - 12 - gap * 3 - sw) / 3);
  let x = 6;
  const cost = sumCost(A), canS = A.coins >= cost && pop(A) < ECO.popCap;
  const IS = bh >= 78 ? 2 : 1, ly = by + (IS > 1 ? bh * 0.52 : bh * 0.52);
  // gamble
  let b = btn('gamble', x, by, ow, bh, 'green', () => { UI.panel = 'gamble'; sfx('click'); }, true, 4);
  icon('dice', b.x + b.w / 2 - 5.5 * IS, b.y + 8, IS); T('เสี่ยงดวง', b.x + b.w / 2, ly, 12, '#fff'); icon('stone', b.x + b.w / 2 - 14, b.y + b.h - 16); T('1-2', b.x + b.w / 2 + 5, b.y + b.h - 11, 10, '#d8ffd0');
  x += ow + gap;
  if (canS) btnGlow(x, by, sw, bh, '#ffd84a');
  b = btn('summon', x, by, sw, bh, canS ? 'gold' : 'grey', () => { const r = summon(A); if (r !== 'ok') { sfx('fail'); feed(r === 'coins' ? 'เหรียญไม่พอ' : r === 'full' ? 'ยูนิตเต็ม ' + ECO.popCap + ' ตัวแล้ว (ขายหรือรวมร่าง)' : 'ไม่มีช่องว่าง', '#ff9aa8'); } }, true, 5);
  if (canS) btnSheen(b);
  T('อัญเชิญ', b.x + b.w / 2, b.y + b.h * 0.37, IS > 1 ? 21 : 17, '#ffffff', 'center', 800, 0.34, '#4a2508');
  if (LOOK2D) inset(b.x + 12, b.y + b.h * 0.58, b.w - 24, 22, canS ? 'rgba(74,37,8,.28)' : 'rgba(0,0,0,.22)');
  icon('coin', b.x + b.w / 2 - 21, b.y + b.h * 0.7 - 4.5 * IS, IS); T(cost, b.x + b.w / 2 + 11, b.y + b.h * 0.7 + 1, 14, canS ? '#fff7c4' : '#e0e0e0', 'center', 800, 0.3, '#4a2508');
  if (UI.tip && G.phase === 'prep') { const ay = by - 12 + Math.round(Math.sin(VT * 6) * 2); bm(lg, ['ddddddd', '.dyyyd.', '..dyd..', '...d...'], { d: '#4a2508', y: '#ffd84a' }, b.x + b.w / 2 - 3, ay); }
  x += sw + gap;
  const ready = MYTHICS.filter(k => canMythic(A, k)).length;
  if (ready) btnGlow(x, by, ow, bh, '#ff5470');
  b = btn('mythic', x, by, ow, bh, 'red', () => { UI.panel = 'mythic'; sfx('click'); }, true, 4);
  if (ready) btnSheen(b);
  icon('crown', b.x + b.w / 2 - 5.5 * IS, b.y + 9, IS); T('สูตรเทพ', b.x + b.w / 2, ly, 12, '#fff'); T(ready ? ready + ' พร้อม!' : 'ผสมสูตร', b.x + b.w / 2, b.y + b.h - 11, 10, ready ? '#fff3a0' : '#ffd0da');
  if (ready) { disc(lg, b.x + b.w - 7, b.y + 6, 7, '#3a0816'); disc(lg, b.x + b.w - 7, b.y + 6, 5.5, '#ffe14a'); T(ready, b.x + b.w - 7, b.y + 6, 9, '#3a0816', 'center', 800, 0); }
  x += ow + gap;
  b = btn('enhance', x, by, ow, bh, 'blue', () => { UI.panel = 'enhance'; sfx('click'); }, true, 4);
  icon('up', b.x + b.w / 2 - 4.5 * IS, b.y + 8, IS); T('เสริมพลัง', b.x + b.w / 2, ly, 12, '#fff'); T('อัปพลัง', b.x + b.w / 2, b.y + b.h - 11, 10, '#d6ecff');
  // summon odds under the buttons
  if (H - (by + bh) >= 22) {
    const o = ECO.odds[A.enh[4]], parts = [['ธรรมดา', o[0]], ['หายาก', o[1]], ['มหากาพย์', o[2]], ['ตำนาน', o[3]]].map(([n, v], i) => [n + ' ' + v + '%', TIERS[i].col]);
    const sep = 10, tot = parts.reduce((a, [t]) => a + twid(t, 9, 700), 0) + sep * 3 + twid('โอกาสอัญเชิญ', 9, 600) + 8; let tx = (W - tot) / 2;
    const oy = by + bh + 13;
    if (LOOK2D) inset(Math.max(6, tx - 10), oy - 8, Math.min(W - 12, tot + 20), 16, 'rgba(8,11,22,.6)');
    T('โอกาสอัญเชิญ', tx, oy, 9, '#8f9bc8', 'left', 600, 0.2); tx += twid('โอกาสอัญเชิญ', 9, 600) + 8;
    for (const [t, c] of parts) { T(t, tx, oy, 9, c, 'left', 700, 0.25); tx += twid(t, 9, 700) + sep; }
  }
  // tap on the boards
  hit('boards', 0, LY.TB, W, LY.bpY - LY.TB, null);
}
function unitCard(k, x, y) { // portrait at 1x
  const U = PACK.units[k], img = IMG['u_' + k];
  lg.drawImage(img, U.fx - 26, U.top - 2, 52, U.fy - U.top + 4, x, y, 52, U.fy - U.top + 4);
}
function head(k, x, y, dim) { const U = PACK.units[k]; lg.save(); if (dim) lg.globalAlpha = 0.35; lg.drawImage(IMG['u_' + k], U.fx - 15, U.top, 30, 26, x, y, 30, 26); lg.restore(); }
function card() {
  const B = G.boards[UI.selB], c = B.cells[UI.sel]; if (!c || !c.k) { UI.sel = null; return; }
  const d = UD[c.k], T0 = TIERS[d.tier], y0 = LY.bpY + 8, x0 = 6, w = W - 12, h = LY.BP - 18;
  panel(x0, y0, w, h);
  if (LOOK2D) {
    pbox(x0 + 8, y0 + 8, 58, 58, { o: '#0b0e18', f: T0.dk, l: T0.glow, k: '#090b14', m: T0.col }, 2);
    inset(x0 + 10, y0 + 10, 54, 54, 'rgba(10,13,26,.45)');
  } else {
    P(x0 + 8, y0 + 8, 58, 58, '#0f1220'); P(x0 + 9, y0 + 9, 56, 56, T0.dk); P(x0 + 9, y0 + 9, 56, 1, T0.col);
  }
  unitCard(c.k, x0 + 11, y0 + 10);
  T(d.th, x0 + 74, y0 + 16, 14, '#ffffff', 'left', 800, 0.3);
  const tw2 = twid(T0.th, 9) + 12; pbox(x0 + 74, y0 + 26, tw2, 13, { o: '#07080f', f: T0.col, l: T0.glow, k: T0.dk, m: T0.col }, 1); T(T0.th, x0 + 74 + tw2 / 2, y0 + 32, 9, '#ffffff', 'center', 800, 0.32, T0.dk);
  T('x' + c.us.length, x0 + 82 + tw2, y0 + 32, 11, '#ffe27a', 'left');
  const u = c.us[0], dm = Math.round(BASE_DMG[d.tier] * d.dm * enhMul(B, d.tier) * boonMul(B, d.tier));
  if (LOOK2D) inset(x0 + 72, y0 + 42, Math.min(168, w - 184), 20, 'rgba(10,13,26,.55)');
  icon('sword', x0 + 76, y0 + 47); T(dm, x0 + 88, y0 + 52, 10, '#ffffff', 'left', 700);
  icon('bolt', x0 + 122, y0 + 48); T(d.as.toFixed(2) + '/วิ', x0 + 132, y0 + 52, 10, '#ffe9a0', 'left', 700);
  T('ระยะ ' + Math.round(d.rg / B.cw * 10) / 10, x0 + 174, y0 + 52, 10, '#cfe3ff', 'left', 700);
  // skills (the buttons sit on the right, so the list has the whole bottom)
  const lh = h >= 150 ? 18 : 15; let sy = y0 + 76;
  const KC = { P: ['#4c5578', 'ติดตัว'], M: ['#2a6fd0', 'มานา'], U: ['#d03a5a', 'สุดยอด'] };
  d.sk.forEach((s, idx) => {
    const [bc, bt] = KC[s.t];
    if (LOOK2D) inset(x0 + 8, sy - 8, w - 16, lh - 2, idx % 2 ? 'rgba(255,255,255,.04)' : 'rgba(8,11,22,.35)');
    pbox(x0 + 11, sy - 6.5, 34, 13, { o: '#07080f', f: bc, l: '#ffffff44', k: '#00000055', m: bc }, 1);
    T(bt, x0 + 28, sy, 8, '#fff', 'center', 700, 0.2);
    T(s.n, x0 + 51, sy, 10, '#ffe9a0', 'left', 800, 0.28);
    T(s.d, x0 + 55 + twid(s.n, 10), sy, 9, '#d8deff', 'left', 600, 0.22);
    sy += lh;
  });
  const rk = d.tier === 3 ? MYTHICS.filter(m => RECIPES[m].includes(c.k)).map(m => UD[m].th).join(', ') : '';
  if (rk && sy + 4 < y0 + h - 4) T('ใช้ผสมเป็น: ' + rk, x0 + 12, sy + 1, 9, '#ffc1cc', 'left', 700, 0.25);
  // buttons
  const bw2 = Math.min(92, w - 268), bx = x0 + w - bw2 - 8, mine = B.me;
  const close = btn('cclose', x0 + w - 24, y0 + 6, 18, 17, 'dark', () => { UI.sel = null; }, true, 2); icon('cross', close.x + 5, close.y + 4);
  if (mine) {
    if (d.tier < 3) {
      const mg = canMerge(B, UI.sel);
      if (mg) btnGlow(bx - 22, y0 + 25, bw2 + 4, 24, '#5ae27a');
      const mb = btn('merge', bx - 22, y0 + 25, bw2 + 4, 24, mg ? 'green' : 'grey', () => { const nu = merge(B, UI.sel); if (nu) UI.sel = nu.cell; }, mg);
      if (mg) btnSheen(mb);
      T(mg ? 'รวมร่าง!' : 'รวมร่าง ' + c.us.length + '/3', mb.x + mb.w / 2, mb.y + mb.h / 2, mg ? 12 : 10, '#fff');
    }
    if (d.tier < 4) { const sb2 = btn('sell', bx - 22, y0 + 52, bw2 + 4, 20, 'dark', () => { sell(B, UI.sel); if (!B.cells[UI.sel].k) UI.sel = null; }, true, 2); const sv = '+' + (ECO.sell[d.tier] || ECO.sellStones[d.tier]); T('ขาย', sb2.x + sb2.w / 2 - 16, sb2.y + sb2.h / 2, 10, '#fff'); icon(ECO.sell[d.tier] ? 'coin' : 'stone', sb2.x + sb2.w / 2 + 2, sb2.y + sb2.h / 2 - 4); T(sv, sb2.x + sb2.w / 2 + 22, sb2.y + sb2.h / 2, 9, '#ffe27a'); }
    else T('ขั้นเทพ ขายไม่ได้', bx + bw2 / 2 - 10, y0 + 38, 9, '#ffc1cc', 'center', 700, 0.25);
  } else T('ของคู่หู (บอท)', bx + bw2 / 2 - 10, y0 + 38, 10, '#9fd0ff');
  // range ring on the board
  const [fx, fy] = cellFoot(B, UI.sel);
  lg.save(); lg.beginPath(); lg.rect(0, LY.TB, W, LY.bpY - LY.TB); lg.clip();
  if (LOOK2D) { lg.fillStyle = 'rgba(255,255,255,.08)'; lg.beginPath(); lg.arc(fx, fy - 6, d.rg, 0, Math.PI * 2); lg.fill(); }
  ring(lg, fx, fy - 6, d.rg, '#ffffff', 2);
  lg.restore();
}

// ---------- panels ----------
function backdrop(close) { P(0, LY.TB, W, LY.bpY - LY.TB, 'rgba(6,8,16,.66)'); hit('backdrop', 0, 0, W, H, close); }
function drawPanel() {
  const A = G.boards[0], close = () => { UI.panel = null; };
  backdrop(close);
  let px = 12, py = LY.TB + 20, pw = W - 24;
  if (UI.panel === 'gamble') {
    const w = W - 24, h = 198, x = 12, y = LY.bpY - h - 14; px = x; py = y; pw = w;
    panel(x, y, w, h, 'เสี่ยงดวง'); hit('pgam', x, y, w, h, null);
    T('ใช้หินนำโชค สุ่มได้ยูนิตขั้นสูง', x + w / 2, y + 24, 10, '#c9d2ff', 'center', 600, 0.25);
    const cw2 = Math.floor((w - 32) / 3);
    ECO.gamble.forEach((gm, i) => {
      const T0 = TIERS[gm.tier], cx = x + 10 + i * (cw2 + 6), cy = y + 36, ok = A.stones >= gm.cost;
      const b = btn('g' + i, cx, cy, cw2, 118, ok ? ({ 1: 'blue', 2: 'purple', 3: 'gold' })[gm.tier] : 'grey', () => gamble(A, i), ok, 4);
      if (ok && LOOK2D) inset(b.x + 4, b.y + 4, b.w - 8, b.h - 8, 'rgba(10,13,26,.22)');
      T(T0.th, b.x + b.w / 2, b.y + 15, 13, '#ffffff', 'center', 800, 0.32, T0.dk);
      const ks = KINDS_BY_TIER[gm.tier]; const k = ks[Math.floor(VT * 1.5 + i) % ks.length]; head(k, b.x + b.w / 2 - 15, b.y + 25);
      T('โอกาส ' + Math.round(gm.p * 100) + '%', b.x + b.w / 2, b.y + 62, 11, '#fff');
      inset(b.x + 8, b.y + 74, b.w - 16, 22, 'rgba(0,0,0,.32)'); icon('stone', b.x + b.w / 2 - 14, b.y + 80); T('x' + gm.cost, b.x + b.w / 2 + 6, b.y + 85, 12, '#d8ffd0');
      if (UI.gam && UI.gam.i === i) { const g2 = UI.gam, a = g2.t < 1.2; if (a) { inset(b.x + 3, b.y + 3, b.w - 6, b.h - 6, g2.ok ? 'rgba(255,240,140,.9)' : 'rgba(40,10,20,.88)'); T(g2.ok ? 'สำเร็จ!' : 'พลาด!', b.x + b.w / 2, b.y + 30, 15, g2.ok ? '#ffffff' : '#ff9aa8', 'center', 800, 0.35, g2.ok ? '#8a5208' : '#000'); if (g2.ok) { head(g2.k, b.x + b.w / 2 - 15, b.y + 46); T(UD[g2.k].th, b.x + b.w / 2, b.y + 84, 9, '#3a1d05', 'center', 800, 0); } } }
    });
    T('มีหิน ' + A.stones + ' ก้อน · ได้หินจากหัวหน้า บอส และการขายขั้นมหากาพย์', x + w / 2, y + h - 18, 9, '#a6ffa0', 'center', 600, 0.25);
  } else if (UI.panel === 'mythic') {
    const rh = 46, w = W - 16, h = 44 + rh * MYTHICS.length, x = 8, y = Math.max(LY.TB + 18, LY.bpY - h - 12); px = x; py = y; pw = w;
    panel(x, y, w, h, 'สูตรเทพ'); hit('pmyth', x, y, w, h, null);
    T('มีครบ 3 ตัวบนบอร์ด → ผสมเป็นเทพ (ใช้ 3 ตัวนั้นไป)', x + w / 2, y + 22, 9, '#c9d2ff', 'center', 600, 0.25);
    MYTHICS.forEach((k, i) => {
      const ry = y + 34 + i * rh, st = recipeState(A, k), ok = canMythic(A, k), owned = has(A, k);
      inset(x + 7, ry, w - 14, rh - 4, ok ? 'rgba(255,200,70,.14)' : i % 2 ? 'rgba(38,45,72,.88)' : 'rgba(28,33,54,.88)');
      P(x + 9, ry + 5, 3, rh - 14, TIERS[4].col);
      head(k, x + 14, ry + 8); T(UD[k].th, x + 48, ry + 13, 11, '#ffd0da', 'left', 800, 0.28); T(UD[k].sk.find(s => s.t === 'U').n, x + 48, ry + 28, 9, '#ffe9a0', 'left', 600, 0.22);
      if (owned) T('มีแล้ว', x + 48 + twid(UD[k].th, 11) + 18, ry + 13, 8, '#7dff8a', 'center', 700, 0.2);
      RECIPES[k].forEach((ing, j) => {
        const ix = x + 134 + j * 38;
        inset(ix - 1, ry + 3, 32, 34, st[j] ? TIERS[UD[ing].tier].col : '#141828');
        inset(ix + 1, ry + 5, 28, 30, '#141828');
        head(ing, ix, ry + 6, !st[j]);
        if (st[j]) { disc(lg, ix + 25, ry + 31, 6, '#0b2e14'); icon('check', ix + 22, ry + 28); }
      });
      if (ok) btnGlow(x + w - 64, ry + 7, 54, 28, '#ffd84a');
      const b = btn('my' + k, x + w - 64, ry + 7, 54, 28, ok ? 'gold' : 'grey', () => { makeMythic(A, k); UI.panel = null; }, ok, 3);
      if (ok) btnSheen(b);
      T(ok ? 'ผสม!' : 'ขาด ' + st.filter(s => !s).length, b.x + b.w / 2, b.y + b.h / 2, 11, '#fff', 'center', 800, 0.3, '#3a1d05');
    });
  } else if (UI.panel === 'enhance') {
    const rh = 42, w = W - 16, h = 40 + rh * ENH.length, x = 8, y = LY.bpY - h - 12; px = x; py = y; pw = w;
    panel(x, y, w, h, 'เสริมพลัง'); hit('penh', x, y, w, h, null);
    ENH.forEach((e, i) => {
      const ry = y + 26 + i * rh, lv = A.enh[i], cost = enhCost(A, i), max = lv >= e.max, ok = !max && (e.cur === 'coin' ? A.coins >= cost : A.stones >= cost);
      inset(x + 7, ry, w - 14, rh - 4, i % 2 ? 'rgba(38,45,72,.88)' : 'rgba(28,33,54,.88)');
      const col = i < 4 ? TIERS[Math.max(...e.tiers)].col : '#7dff8a'; P(x + 9, ry + 5, 3, rh - 14, col);
      T(e.th, x + 18, ry + 12, 11, col, 'left', 800, 0.28);
      T('ระดับ ' + lv + (max ? ' (สูงสุด)' : ''), x + 18, ry + 27, 9, '#ffffff', 'left', 600, 0.22);
      if (i < 4) T('พลัง +' + lv * 10 + '%  →  +' + (lv + 1) * 10 + '%', x + 154, ry + 19, 10, '#d8deff', 'center', 700, 0.22);
      else { const o = ECO.odds[Math.min(5, lv)]; T('ธ ' + o[0] + '% · ห ' + o[1] + '% · ม ' + o[2] + '% · ต ' + o[3] + '%', x + 154, ry + 19, 9, '#d8deff', 'center', 600, 0.22); }
      const b = btn('e' + i, x + w - 76, ry + 5, 66, 28, ok ? (e.cur === 'coin' ? 'gold' : 'green') : 'grey', () => enhance(A, i), ok, 3);
      if (max) T('เต็ม', b.x + b.w / 2, b.y + b.h / 2, 11, '#fff'); else { icon(e.cur === 'coin' ? 'coin' : 'stone', b.x + 8, b.y + 7); T(cost, b.x + 42, b.y + b.h / 2, 12, '#fff', 'center', 800, 0.3, '#3a1d05'); }
    });
  }
  const cb = btn('pclose', px + pw - 22, py - 10, 24, 22, 'red', close, true, 2); icon('cross', cb.x + 8, cb.y + 6);
}
function pauseMenu() {
  P(0, 0, W, H, 'rgba(6,8,16,.7)'); hit('pbg', 0, 0, W, H, null);
  const w = 220, h = 210, x = (W - w) / 2, y = (H - h) / 2; panel(x, y, w, h, 'พักเกม');
  const items = [['เล่นต่อ', 'gold', () => { UI.paused = false; }], ['เริ่มใหม่', 'blue', () => { startGame(); }], [MUTE ? 'เสียง: ปิด' : 'เสียง: เปิด', 'dark', () => { MUTE = !MUTE; localStorage.setItem('lpx_mute', MUTE ? '1' : '0'); }], ['หน้าแรก', 'red', () => { toTitle(); }]];
  items.forEach(([s, st, fn], i) => { const b = btn('pm' + i, x + 20, y + 26 + i * 44, w - 40, 36, st, () => { sfx('click'); fn(); }); T(s, b.x + b.w / 2, b.y + b.h / 2, 13, '#fff'); });
  const bs = G.boards[0] ? G.boards[0].boons : []; if (!bs.length) return;   // the reward cards picked so far
  const n = {}; for (const id of bs) n[id] = (n[id] || 0) + 1; const ids = Object.keys(n), rw = Math.min(W - 20, 40 + ids.length * 36), rx = (W - rw) / 2, ry = y + h + 14;
  panel(rx, ry, rw, 58); T('รางวัลที่เลือก', W / 2, ry + 14, 10, '#ffd96a', 'center', 800, 0.28);
  ids.forEach((id, i) => { const ix = rx + 20 + i * 36, r = ICON[BOONS[id].ic][0]; icon(BOONS[id].ic, ix + 14 - r[0].length, ry + 26, 2); if (n[id] > 1) T('x' + n[id], ix + 28, ry + 44, 9, '#ffffff', 'center'); });
}
// ---------- reward cards: pick 1 of 3 after a boss / an elite (game.js offerBoons; the game waits) ----------
function inset(x, y, w, h, col) { P(x, y, w, h, col); }   // a dark window inside a card (rounded in the 2D look)
function wrap(s, maxw, sz, wt = 600) { // Thai has no spaces between words: lines break only at the spaces written in the text
  const out = []; let cur = '';
  for (const wd of String(s).split(' ')) { const t2 = cur ? cur + ' ' + wd : wd; if (cur && twid(t2, sz, wt) > maxw) { out.push(cur); cur = wd; } else cur = t2; }
  if (cur) out.push(cur); return out;
}
const boonSt = o => o.id === 'gift' ? (o.v >= 3 ? 'gold' : 'purple') : o.st;
function pickPanel() {
  const p = G.pick, A = p.B, t = UI.pickT || 0;
  P(0, 0, W, H, 'rgba(6,8,16,.76)'); hit('pkbg', 0, 0, W, H, null);
  const w = Math.min(W - 14, 430), x = Math.round((W - w) / 2), gap = 6, cw = Math.floor((w - 20 - gap * 2) / 3), ch = 180, h = 66 + ch + 50;
  const y = Math.round(clamp((H - h) / 2 - 10, LY.TB + 16, H - h - 8));
  if (p.big && LOOK2D) for (let i = 0; i < 10; i++) { const a = VT * 0.4 + i * Math.PI / 5; pline(lg, W / 2, y + 30, W / 2 + Math.cos(a) * 260, y + 30 + Math.sin(a) * 260, 'rgba(255,216,74,.08)', 20); }
  panel(x, y, w, h, p.big ? 'ปราบบอสแล้ว!' : 'ล้มหัวหน้าได้!');
  T('เลือกรางวัล 1 จาก 3', x + w / 2, y + 28, 14, p.big ? '#ffe14a' : '#ffffff', 'center', 800, 0.3);
  T((p.big ? 'รางวัลบอส · ' : '') + 'เกมหยุดรอไว้ · ได้ถึงจบเกม', x + w / 2, y + 45, 9, '#c9d2ff', 'center', 600, 0.25);
  p.opts.forEach((o, i) => {
    const k = clamp((t - i * 0.09) / 0.3, 0, 1); if (k <= 0) return; const e = 1 - (1 - k) ** 3;
    boonCard(o, i, x + 10 + i * (cw + gap), y + 58 + Math.round((1 - e) * 28), cw, ch, e);
  });
  const can = !p.rr && A.stones >= 1, bw = 156, by = y + 58 + ch + 8;
  const b = btn('pkrr', x + (w - bw) / 2, by, bw, 32, can ? 'green' : 'grey', () => { if (!rerollBoons()) sfx('fail'); }, can, 3);
  if (p.rr) T('สุ่มใหม่ไปแล้ว', b.x + b.w / 2, b.y + b.h / 2, 11, '#e8e8e8');
  else { T('สุ่มใหม่', b.x + b.w / 2 - 16, b.y + b.h / 2, 12, '#ffffff'); icon('stone', b.x + b.w / 2 + 14, b.y + b.h / 2 - 5); T('x1', b.x + b.w / 2 + 35, b.y + b.h / 2, 11, can ? '#e8ffe0' : '#e0e0e0'); }
}
function boonCard(o, i, x, y, w, h, e) {
  const st = boonSt(o), S = BS[st];
  lg.save(); lg.globalAlpha = e;
  const b = btn('pk' + i, x, y, w, h, st, () => { chooseBoon(i); }, true, 4);
  inset(b.x + 5, b.y + 5, b.w - 10, b.h - 10, 'rgba(12,14,28,.84)');
  const cx = b.x + b.w / 2, iy = b.y + 40, pul = 1 + 0.05 * Math.sin(VT * 4 + i);
  disc(lg, cx, iy, Math.round(25 * pul), S.k); disc(lg, cx, iy, Math.round(22 * pul), S.f); disc(lg, cx, iy - 4, 14, S.m);
  if (o.id === 'gift') { unitCard(o.k, cx - 26, iy - 34); }
  else { const r = ICON[o.ic][0], sc = 3; icon(o.ic, cx - (r[0].length * sc) / 2, iy - (r.length * sc) / 2, sc); }
  T(o.th, cx, b.y + 80, o.th.length > 9 ? 11 : 12, '#ffffff', 'center', 800, 0.32, '#07080f');
  T(o.val, cx, b.y + 103, o.val.length > 7 ? 13 : 18, '#ffe14a', 'center', 800, 0.32, '#3a1d05');
  wrap(o.d, b.w - 16, 9).slice(0, 4).forEach((ln, j) => T(ln, cx, b.y + 126 + j * 13, 9, '#dfe4ff', 'center', 600, 0.22));
  const sel = pbox(b.x + 10, b.y + b.h - 26, b.w - 20, 20, S, 2); T('เลือก', cx, sel.y + sel.h / 2 + 1, 10, '#ffffff', 'center', 800, 0.3, '#07080f');
  lg.restore();
}
function cutin() {
  const c = UI.cut; if (!c) return;
  const A = G.boards[0], k = c.t, yc = Math.round(A.y0 + A.bh / 2), h = 46;
  const a = k < 0.15 ? k / 0.15 : k > 1.05 ? Math.max(0, (1.25 - k) / 0.2) : 1;
  const hh = Math.round(h * a); if (hh < 2) return;
  P(0, yc - hh / 2 - 2, W, hh + 4, '#07080f'); P(0, yc - hh / 2, W, hh, '#3a0a1e');
  for (let i = 0; i < hh; i += 2) P(0, yc - hh / 2 + i, W, 1, i % 4 ? '#4a0e26' : '#5a1430');
  P(0, yc - hh / 2, W, 1, '#ffd96a'); P(0, yc + hh / 2 - 1, W, 1, '#ffd96a');
  for (let i = 0; i < 12; i++) { const sx = ((i * 53 + k * 600) % (W + 40)) - 20; P(sx, yc - hh / 2 + 4 + (i * 7) % Math.max(1, hh - 8), 10 + (i % 3) * 6, 1, '#ff8aa8'); }
  if (a > 0.9) { const sx = Math.round(-60 + Math.min(1, k / 0.25) * 80); unitCard(c.u.k, sx, yc - 26); T(c.n, W / 2 + 30, yc - 6, 20, '#ffe14a', 'center', 800, 0.32, '#3a0816'); T(UD[c.u.k].th + ' · สุดยอดวิชา', W / 2 + 30, yc + 14, 10, '#ffd0da', 'center', 700, 0.3); }
}
function drawBannerBox(x, y, w, h, col, a) {
  P(x - 6, y + 2, w + 12, h, 'rgba(0,0,0,.35)');
  P(x - 4, y, w + 8, h, '#07080f'); P(x - 3, y + 1, w + 6, h - 2, col); P(x - 1, y + 3, w + 2, h - 6, '#1a1428');
  P(x + 1, y + 3, w - 2, 1, '#3a3050');
}
function drawBanners() {
  const A = G.boards[0];
  UI.banners.forEach((b, i) => {
    const a = Math.min(1, b.t / 0.12, (b.dur - b.t) / 0.25);
    const P2 = G.boards[1], gap = P2 ? A.y0 - (P2.y0 + P2.bh) : 0, gy = gap >= 40 ? Math.round((A.y0 + P2.y0 + P2.bh) / 2) - 20 : A.y0 + 40;
    const y = Math.round(gy - i * 44 - (1 - Math.min(1, b.t / 0.18)) * 8), w = Math.min(W - 30, Math.max(204, twid(b.b || '', 10) + 64)), h = b.big ? 44 : 38, x = (W - w) / 2;
    if (a <= 0) return;
    drawBannerBox(x, y, w, h, b.col, a);
    T(b.a, W / 2, y + (b.b ? 14 : h / 2), b.big ? 19 : 16, b.col, 'center', 800, 0.32, '#07080f');
    if (b.b) T(b.b, W / 2, y + h - 11, 10, '#ffffff', 'center', 600, 0.28);
  });
}

// ---------- title / end screens ----------
const THUMB = {};
function thumb(i, w, h) { // a 1:1 crop of that map's painted scene (corner of our board + the lake)
  const key = i + ':' + W + 'x' + H + ':' + w + 'x' + h; if (THUMB[key]) return THUMB[key];
  const keep = MAP, keepBg = bgc; MAP = MAPS[i]; const full = paintBG(); MAP = keep; bgc = keepBg;
  const A = G.boards[0], K = full.width / W, c = mkCanvas(Math.round(w * K), Math.round(h * K)); c.getContext('2d').drawImage(full, (A.x0 - 4) * K, (A.y0 - h + 34) * K, w * K, h * K, 0, 0, c.width, c.height);
  return (THUMB[key] = c);
}
function paradeUnit(k, x, y, i) { // a mythic on the title playing its move
  const U = PACK.units[k], cyc = (VT * 1.1 + i * 0.37) % 2.4, af = U.f.filter(n => n >= 4), id = U.f.filter(n => n <= 3);
  const f = cyc < 0.8 ? af[Math.min(af.length - 1, Math.floor(cyc / 0.8 * af.length))] : id[Math.floor(VT * 5 + i) % id.length];
  lg.drawImage(IMG['u_' + k], ((f - 1) % 4) * 112, ((f - 1) >> 2) * 76, 112, 76, x - U.fx, y - U.fy, 112, 76);
}
function drawTitleLogo(y) {
  panel(14, y, W - 28, 104);
  T('ศึกสัตว์นำโชค', W / 2, y + 38, 34, '#ffd84a', 'center', 800, 0.3, '#4a1606');
  T('อัญเชิญ · รวมร่าง · ผสมสูตรเทพ · ป้องกันฝูงมอนสเตอร์', W / 2, y + 72, 10, '#ffe9c0', 'center', 600, 0.28);
  T('LUCKY BEASTS', W / 2, y + 89, 9, '#9fb0ff', 'center', 800, 0.25);
}
function drawMapThumb(i, x, y, w, h) { P(x - 1, y - 1, w + 2, h + 2, '#07080f'); lg.drawImage(thumb(i, w, h), x, y, w, h); }
function title() {
  if (LOOK2D) {
    const vg = lg.createLinearGradient(0, 0, 0, H); vg.addColorStop(0, 'rgba(8,11,24,.48)'); vg.addColorStop(0.5, 'rgba(8,11,24,.58)'); vg.addColorStop(1, 'rgba(6,8,18,.78)');
    lg.fillStyle = vg; lg.fillRect(0, 0, W, H);
  } else P(0, 0, W, H, 'rgba(8,10,22,.5)');
  const C = 108 + 84 + 14 + 114 + 14 + 78 + 18 + 56;
  let y = Math.max(22, Math.round((H - C) * 0.44));
  drawTitleLogo(y);
  y += 108 + 74;
  // the mythics in a row, on a clean frosted showcase stage
  const ks = MYTHICS, sp = Math.min(60, (W - 36) / ks.length);
  if (LOOK2D) {
    inset(10, y - 58, W - 20, 82, 'rgba(13,17,34,.82)');
    const gr = lg.createLinearGradient(10, y - 58, 10, y + 24); gr.addColorStop(0, 'rgba(255,90,120,.14)'); gr.addColorStop(1, 'rgba(255,210,80,.06)');
    lg.fillStyle = gr; lg.fillRect(14, y - 56, W - 28, 78);
  } else P(0, y - 56, W, 76, 'rgba(255,84,112,.1)');
  ks.forEach((k, i) => {
    const x = Math.round(W / 2 + (i - (ks.length - 1) / 2) * sp);
    ell(lg, x, y + 3, 20, 5, TIERS[4].dk); ell(lg, x, y + 2, 16, 3, TIERS[4].col);
    paradeUnit(k, x, y, i);
  });
  T('ยูนิตขั้นเทพ 6 ตัว · ทั้งหมด 26 ตัว 5 ขั้น', W / 2, y + 16, 9, '#ffd0da', 'center', 700, 0.25);
  y += 28 + 10;
  // map cards
  const cw = Math.floor((W - 36) / 2);
  MAPS.forEach((m, i) => {
    const x = 14 + i * (cw + 8), on = UI.map === i;
    if (on) btnGlow(x, y, cw, 114, '#ffd84a');
    const b = btn('map' + i, x, y, cw, 114, on ? 'gold' : 'dark', () => { if (UI.map !== i) { UI.map = i; localStorage.setItem('lpx_map', String(i)); sfx('click'); toTitle(); } }, true, 4);
    const tw = cw - 12, th = 60;
    drawMapThumb(i, b.x + 6, b.y + 6, tw, th);
    T('แมพ ' + (i + 1) + ' · ' + m.th, b.x + b.w / 2, b.y + th + 20, 13, '#ffffff', 'center', 800, 0.3, on ? '#4a2508' : '#07080f');
    T(m.sub, b.x + b.w / 2, b.y + th + 37, 9, on ? '#fff3c0' : '#c9d2ff', 'center', 700, 0.25, on ? '#4a2508' : '#07080f');
    if (on) { disc(lg, b.x + b.w - 9, b.y + 9, 7, '#07080f'); disc(lg, b.x + b.w - 9, b.y + 9, 5.5, '#45c766'); icon('check', b.x + b.w - 12, b.y + 6); }
  });
  y += 114 + 14;
  // compact 3-step visual strip
  const steps = [['coin', '1. อัญเชิญ', 'เรียกสัตว์สุ่มขั้น', '#ffd84a'], ['up', '2. รวมร่าง x3', '3 ตัวเหมือนอัปขั้น', '#6dff7a'], ['crown', '3. ผสมเทพ', 'ครบสูตรปลดท่าใหญ่', '#ff708c']];
  const sw2 = Math.floor((W - 40) / 3);
  steps.forEach(([ic, t1, t2, col], i) => {
    const sx = 14 + i * (sw2 + 6);
    pbox(sx, y, sw2, 54, BS.dark, 2);
    icon(ic, sx + sw2 / 2 - 5, y + 6);
    T(t1, sx + sw2 / 2, y + 28, 11, col, 'center', 800, 0.28);
    T(t2, sx + sw2 / 2, y + 43, 8, '#d6deff', 'center', 600, 0.22);
  });
  inset(14, y + 59, W - 28, 19, 'rgba(13,17,34,.75)');
  T('รอด 30 คลื่น · อย่าให้มอนถึง 100 ตัว · บอสทุก 10 คลื่น', W / 2, y + 68.5, 9, '#ffe9b0', 'center', 700, 0.25);
  y += 78 + 18;
  const py = Math.min(H - 64, y);
  btnGlow(W / 2 - 110, py, 220, 56, '#ffd84a');
  const b = btn('play', W / 2 - 110, py, 220, 56, 'gold', () => { sfx('click'); startGame(); }, true, 5);
  btnSheen(b);
  T('เริ่มเล่น', b.x + b.w / 2, b.y + b.h / 2, 24, '#ffffff', 'center', 800, 0.34, '#4a2508');
  const mb = btn('mute', W - 84, H - 38, 74, 28, 'dark', () => { MUTE = !MUTE; localStorage.setItem('lpx_mute', MUTE ? '1' : '0'); if (!MUTE) audio(); }, true, 2);
  T(MUTE ? 'เสียง: ปิด' : 'เสียง: เปิด', mb.x + mb.w / 2, mb.y + mb.h / 2, 10, '#fff');
}
function overScreen() {
  const r = G.result, A = G.boards[0];
  P(0, 0, W, H, 'rgba(6,8,16,.74)'); hit('obg', 0, 0, W, H, null);
  const w = W - 32, h = 348, x = 16, y = Math.round((H - h) / 2);
  if (r.win && LOOK2D) for (let i = 0; i < 12; i++) { const a = VT * 0.35 + i * Math.PI / 6; pline(lg, W / 2, y + 20, W / 2 + Math.cos(a) * 280, y + 20 + Math.sin(a) * 280, 'rgba(255,216,74,.08)', 18); }
  panel(x, y, w, h, r.win ? 'ชนะแล้ว!' : 'พ่ายแพ้');
  if (r.win && !LOOK2D) for (let i = 0; i < 3; i++) drawFx({ fx: 'pvfx:explosions/firework-burst', x: x + w * (0.2 + 0.3 * i), y: y + 60, t: (VT + i * 0.4) % 1.5 });
  T('แมพ ' + ((MAP.idx | 0) + 1) + ' · ' + MAP.th, x + w / 2, y + 24, 10, '#c9d2ff', 'center', 600, 0.25);
  T(r.win ? 'ปกป้องได้ครบ ' + WAVES + ' คลื่น!' : r.why === 'boss' ? 'ปราบบอสไม่ทันเวลา' : 'มอนสเตอร์ล้นสนาม ' + LIMIT + ' ตัว', x + w / 2, y + 40, 14, r.win ? '#ffe14a' : '#ff9aa8');
  const mm = Math.floor(r.t / 60), ss = Math.floor(r.t % 60);
  const st = [['คลื่น', r.wave + '/' + WAVES], ['เวลา', mm + ':' + String(ss).padStart(2, '0')], ['ล้มมอน', A.kills], ['อัญเชิญ', G.stats.summons], ['เทพ', G.stats.mythics], ['สุดยอดวิชา', G.stats.ults]];
  st.forEach(([a, b], i) => { const cx = x + 14 + (i % 3) * ((w - 28) / 3), cy = y + 58 + Math.floor(i / 3) * 35; pbox(cx, cy, (w - 28) / 3 - 6, 30, BS.dark, 2); T(a, cx + ((w - 28) / 3 - 6) / 2, cy + 9, 8, '#9fb0ff', 'center', 600, 0.2); T(b, cx + ((w - 28) / 3 - 6) / 2, cy + 20, 12, '#fff'); });
  T('ยูนิตที่ทำดาเมจสูงสุด', x + w / 2, y + 138, 10, '#ffd96a');
  const top = Object.entries(A.dmgBy).sort((a, b) => b[1] - a[1]).slice(0, 3), mx = top.length ? top[0][1] : 1;
  if (!top.length) T('ยังไม่มียูนิตทำดาเมจ ลองอัญเชิญให้เร็วขึ้นนะ', x + w / 2, y + 180, 11, '#c9d2ff', 'center', 600);
  top.forEach(([k, v], i) => {
    const ry = y + 150 + i * 35;
    if (LOOK2D) inset(x + 12, ry - 2, w - 24, 31, 'rgba(10,13,26,.45)');
    head(k, x + 16, ry); T(UD[k].th, x + 52, ry + 7, 10, TIERS[UD[k].tier].col, 'left');
    rbar(x + 52, ry + 16, w - 72, 7, v / mx, TIERS[UD[k].tier].col, 'rgba(255,255,255,.45)', '#07080f', '#141828');
    T(v >= 1e6 ? (v / 1e6).toFixed(1) + 'M' : Math.round(v / 1000) + 'K', x + w - 22, ry + 7, 9, '#fff', 'right');
  });
  const b = btn('again', x + 16, y + h - 54, w / 2 - 22, 42, 'gold', () => { sfx('click'); startGame(); }, true, 4); btnSheen(b); T('เล่นอีกครั้ง', b.x + b.w / 2, b.y + b.h / 2, 14, '#fff', 'center', 800, 0.3, '#4a2508');
  const b2 = btn('home', x + w / 2 + 6, y + h - 54, w / 2 - 22, 42, 'dark', () => { sfx('click'); toTitle(); }, true, 4); T('หน้าแรก', b2.x + b2.w / 2, b2.y + b2.h / 2, 14, '#fff');
}

// ---------- input ----------
function toAP(e) { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H]; }
function hitAt(x, y) { for (let i = HIT.length - 1; i >= 0; i--) { const h = HIT[i]; if (x >= h.x && x < h.x + h.w && y >= h.y && y < h.y + h.h) return h; } return null; }
function cellAt(B, x, y) { const c = Math.floor((x - B.gx) / B.cw), r = Math.floor((y - B.gy) / B.ch); if (c < 0 || c > 5 || r < 0 || r > 2) return -1; return r * 6 + c; }
cv.addEventListener('pointerdown', e => {
  audio(); const [x, y] = toAP(e); UI.ptr = [x, y];
  const h = hitAt(x, y);
  if (h && h.id !== 'boards') { UI.press = h.en ? h.id : null; return; }
  if (UI.scr !== 'game' || G.mode !== 'play') return;
  const A = G.boards[0], ci = cellAt(A, x, y);
  if (ci >= 0 && A.cells[ci].k) UI.drag = { from: ci, x, y, x0: x, y0: y, on: false, over: ci };
  else UI.drag = { from: -1, x, y, x0: x, y0: y, on: false };
});
cv.addEventListener('pointermove', e => {
  const [x, y] = toAP(e); UI.ptr = [x, y];
  const d = UI.drag; if (!d) return; d.x = x; d.y = y;
  if (d.from >= 0 && !d.on && Math.hypot(x - d.x0, y - d.y0) > 7) { d.on = true; UI.sel = null; }
  if (d.on) d.over = cellAt(G.boards[0], x, y);
});
function release(e) {
  const [x, y] = toAP(e);
  if (UI.press) { const h = hitAt(x, y), id = UI.press; UI.press = null; if (h && h.id === id && h.fn) h.fn(); UI.drag = null; return; }
  const d = UI.drag; UI.drag = null; if (!d || UI.scr !== 'game') return;
  const A = G.boards[0];
  if (d.on) { if (d.over >= 0 && d.over !== d.from) { swapCells(A, d.from, d.over); sfx('click'); } return; }
  if (UI.panel) return;
  const ci = cellAt(A, x, y);
  if (ci >= 0 && A.cells[ci].k) { if (UI.sel === ci && UI.selB === 0 && canMerge(A, ci)) { const nu = merge(A, ci); UI.sel = nu ? nu.cell : null; } else { UI.sel = ci; UI.selB = 0; sfx('click'); } return; }
  const P2 = G.boards[1], cj = cellAt(P2, x, y);
  if (cj >= 0 && P2.cells[cj].k) { UI.sel = cj; UI.selB = 1; return; }
  UI.sel = null;
}
cv.addEventListener('pointerup', release);
cv.addEventListener('pointercancel', () => { UI.press = null; UI.drag = null; });
addEventListener('keydown', e => { if (UI.scr !== 'game') return; if (G.pick) { if ('123'.includes(e.key) && e.key) chooseBoon(+e.key - 1); return; } if (e.key === ' ') summon(G.boards[0]); if (e.key === 'Escape') { UI.panel = null; UI.sel = null; } });
// dragged units follow the finger (drawn last, over everything on the board)
function dragGhost() {
  const d = UI.drag; if (!d || !d.on) return; const A = G.boards[0], c = A.cells[d.from]; if (!c || !c.k) return;
  const U = PACK.units[c.k];
  lg.save(); lg.globalAlpha = 0.85;
  c.us.forEach((u, j) => { const o = SLOTS[c.us.length - 1][j]; const x = Math.round(d.x + o[0]), y = Math.round(d.y + 16 + o[1]); lg.drawImage(IMG['u_' + c.k], 0, 0, 112, 76, x - U.fx, y - U.fy, 112, 76); });
  lg.restore();
}

// ---------- sound (tiny synth; mute in the pause menu / ?mute=1) ----------
let AC = null; const SFX_T = {};
function audio() { if (AC || MUTE) return; try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { AC = null; } }
function tone(f, t0, dur, type = 'square', vol = 0.06, f2) { const o = AC.createOscillator(), gn = AC.createGain(); o.type = type; o.frequency.setValueAtTime(f, t0); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t0 + dur); gn.gain.setValueAtTime(vol, t0); gn.gain.exponentialRampToValueAtTime(0.0001, t0 + dur); o.connect(gn); gn.connect(AC.destination); o.start(t0); o.stop(t0 + dur + 0.02); }
function sfx(n) {
  if (MUTE || !AC) return; const now = AC.currentTime; if (SFX_T[n] && now - SFX_T[n] < 0.06) return; SFX_T[n] = now;
  const S = {
    click: () => tone(880, now, 0.05, 'square', 0.03),
    summon: () => { tone(523, now, 0.07); tone(784, now + 0.06, 0.1); },
    rare: () => { tone(523, now, 0.07); tone(784, now + 0.06, 0.08); tone(1046, now + 0.12, 0.16); },
    merge: () => { tone(660, now, 0.06, 'triangle', 0.08); tone(990, now + 0.05, 0.08, 'triangle', 0.08); tone(1320, now + 0.1, 0.14, 'triangle', 0.07); },
    mythic: () => { [523, 659, 784, 1046].forEach((f, i) => tone(f, now + i * 0.08, 0.3, 'square', 0.05)); tone(262, now, 0.6, 'sawtooth', 0.04); },
    coin: () => tone(1200, now, 0.06, 'square', 0.03, 1600),
    fail: () => tone(180, now, 0.15, 'sawtooth', 0.05, 120),
    wave: () => { tone(392, now, 0.1); tone(523, now + 0.1, 0.16); },
    boss: () => { tone(110, now, 0.6, 'sawtooth', 0.08, 70); tone(165, now + 0.2, 0.5, 'sawtooth', 0.05, 90); },
    roar: () => tone(90, now, 0.4, 'sawtooth', 0.07, 50),
    ult: () => { tone(200, now, 0.5, 'sawtooth', 0.05, 1200); tone(1200, now + 0.25, 0.35, 'triangle', 0.06, 300); },
    start: () => { tone(392, now, 0.08); tone(523, now + 0.08, 0.08); tone(659, now + 0.16, 0.16); },
    win: () => { [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, now + i * 0.1, 0.25, 'square', 0.05)); },
    lose: () => { [392, 330, 262, 196].forEach((f, i) => tone(f, now + i * 0.14, 0.3, 'triangle', 0.07)); },
  };
  if (S[n]) S[n]();
}

// ---------- hooks for the checks in tools/qa/luckypx_check.js ----------
window.LPX = {
  G, UI, UD, get N() { return N; }, get W() { return W; }, get H() { return H; }, LY: () => LY,
  start: o => startGame(o || {}),
  fast(sec, auto) { const was = G.auto; if (auto != null) G.auto = auto; for (let i = 0; i < sec * 60 && G.mode === 'play'; i++) { if (G.pick) chooseBoon(botBoon(G.pick.B, G.pick.opts)); step(1 / 60); if (i % 30 === 0) events(0.5); } G.auto = was; },
  offer(kind) { offerBoons(G.boards[0], kind || 'boss'); return G.pick && G.pick.opts.map(o => o.id); },
  give(k, n = 1, bi = 0) { const B = G.boards[bi]; let u = null; for (let i = 0; i < n; i++) u = addUnit(B, k); return u && u.cell; },
  money(c, s) { const A = G.boards[0]; A.coins += c || 0; A.stones += s || 0; },
  ui: () => HIT.map(h => ({ id: h.id, x: h.x, y: h.y, w: h.w, h: h.h, en: h.en })),
  cellXY(i, bi = 0) { const B = G.boards[bi]; return [B.gx + (i % 6) * B.cw + B.cw / 2, B.gy + ((i / 6) | 0) * B.ch + B.ch / 2]; },
  toCss(x, y) { const r = cv.getBoundingClientRect(); return [r.left + x / W * r.width, r.top + y / H * r.height]; },
  ultNow() { for (const c of G.boards[0].cells) for (const u of c.us) if (u.d.ult) u.ult = 0.01; },
  wave(w) { G.wave = w - 1; G.waveT = 0.01; if (G.phase === 'prep') G.phase = 'wave'; },
  summary() { const A = G.boards[0]; return { map: MAP.id, mode: G.mode, scr: UI.scr, wave: G.wave, phase: G.phase, count: count(A), coins: A.coins, stones: A.stones, pop: pop(A), cells: A.cells.map(c => c.k ? c.k + 'x' + c.us.length : ''), result: G.result, mons: A.mons.length, partner: count(G.boards[1]), boss: A.boss ? { k: A.boss.k, hp: Math.round(A.boss.hp), mhp: A.boss.mhp, dead: A.boss.dead } : null }; },
  sim: simRun,
  get late() { return LATE_LEFT; },   // background pictures not in yet (0 = all in)
};
