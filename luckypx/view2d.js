// luckypx.html 2D LOOK (owner 2026-11-29: "เปลี่ยนเป็น 2D ... เหมือน lucky defense", rules stay ours). The default look; ?look=pixel
// = the pixel version (luckypx/view.js alone). Same game, same layout in design px (1 design px = 1 CSS px); this file only
// replaces drawing: a full-resolution canvas with smooth images, rounded gradient buttons and panels, 2D icons, a scene
// painted from the painted textures / props of art/action, the owner's own 26 chibi pictures moved by code (breathing, wind-up,
// lunge, pop) and the painted cute monsters of art/horde/mobs. Art list: art/luckypx/pack2d.json (tools/art/luckypx_pack2d.py).
'use strict';
const FX_SHEET = new URLSearchParams(location.search).get('fx') === 'sheet';
let P2D = null;
async function boot2d(pack) {
  P2D = await (await fetch('art/luckypx/pack2d.json?v=' + (window.LPX_V || 1))).json();
  const jobs = [];
  for (const k in P2D.units) jobs.push(loadSafe('art/luckypx/2d/u_' + k + '.png').then(i => { IMG['u2_' + k] = i; IMG['uw2_' + k] = tint(i, '#ffffff'); IMG['ud2_' + k] = tint(i, 'rgba(20,24,60,.5)', 'source-atop'); IMG['ug2_' + k] = tint(i, 'rgba(140,210,255,.5)', 'source-atop'); }));
  const mapMobs = new Set(); { const d = (MAPS[UI.map] || MAPS[0]).d2 || {}; for (const z of d.zones || []) for (const k of z) mapMobs.add(k); for (const o of [d.elites, d.bosses]) for (const w in o || {}) mapMobs.add(o[w].k || o[w]); }
  for (const k in P2D.mobs) { const m = P2D.mobs[k]; pack.mobs[k] = m; const job = () => loadSafe(m.img).then(i => { IMG['m2_' + k] = i; IMG['mw2_' + k] = tint(i, '#ffffff'); IMG['mi2_' + k] = tint(i, 'rgba(120,205,255,.6)', 'source-atop'); }); if (mapMobs.has(k)) jobs.push(job()); else LATE.push(job); }   // the chosen map's monsters first, the rest later
  for (const t of ['grass', 'flowergrass', 'cobble', 'planks', 'water', 'sand']) jobs.push(loadSafe('art/action/ground_hr/' + t + '.png').then(i => { IMG['tx_' + t] = i; }));
  for (const p of ['bush', 'oak', 'pine', 'flowers', 'mossy_rock', 'lantern', 'lotus', 'fern', 'mushrooms', 'rocks', 'stump', 'grass', 'boulder', 'blossom', 'log']) jobs.push(loadSafe('art/action/props_hr/' + p + '.png').then(i => { IMG['pr_' + p] = i; }));
  const activeFx = new Set(Object.values(P2D.fxswap || {}));
  for (const k of activeFx) if (P2D.fx && P2D.fx[k] && k.startsWith('glow_')) LATE.push(() => Promise.all([loadImg(artV(P2D.fx[k].img)), P2D.fx[k].add ? loadImg(artV(P2D.fx[k].add)) : null]).then(([a, b]) => { if (b) IMG['fxa_' + k] = b; IMG['fx2_' + k] = a; }));   // only load active mapped sheets so phones never download superseded versions
  for (const n of (P2D.tiles || ['tile_stone', 'tile_snowwood'])) jobs.push(loadImg(artV('art/luckypx/2d/' + n + '.png')).then(i => { IMG[n] = i; }).catch(() => { }));   // painted cell tiles (Gemini)
  for (const n of ['coin', 'clover', 'skull', 'clock', 'swords', 'gem']) jobs.push(loadSafe('art/lucky2d/ic_' + n + '.png').then(i => { IMG['ic_' + n] = i; }));
  await Promise.all(jobs);
  // snow versions of the textures for map 2 (recoloured by brightness, free)
  IMG['tx_snow'] = recolor(IMG.tx_sand, [204, 220, 244], [255, 255, 255], 1.4);
  IMG['tx_icecob'] = recolor(IMG.tx_cobble, [70, 82, 104], [214, 224, 238], 1.0);
  IMG['tx_ice'] = recolor(IMG.tx_water, [150, 200, 228], [236, 248, 255], 1.3);
  if (window.LPX3D) LPX3D.loadNatureGLBs(() => { for (const k in THUMB) delete THUMB[k]; if (PACK && P2D && G.boards.length) paintBG(); });
}
function recolor(img, lo, hi, contrast) {
  const c = mkCanvas(img.width, img.height), x = c.getContext('2d'); x.drawImage(img, 0, 0);
  const d = x.getImageData(0, 0, c.width, c.height), p = d.data;
  for (let i = 0; i < p.length; i += 4) { let v = (p[i] * 0.3 + p[i + 1] * 0.55 + p[i + 2] * 0.15) / 255; v = clamp(0.5 + (v - 0.5) * contrast, 0, 1); for (let j = 0; j < 3; j++) p[i + j] = lo[j] + (hi[j] - lo[j]) * v; }
  x.putImageData(d, 0, 0); return c;
}

if (LOOK2D) {
  const TAU = Math.PI * 2;
  const RR = (X, x, y, w, h, r) => { r = Math.max(0, Math.min(r, w / 2, h / 2)); X.beginPath(); X.moveTo(x + r, y); X.arcTo(x + w, y, x + w, y + h, r); X.arcTo(x + w, y + h, x, y + h, r); X.arcTo(x, y + h, x, y, r); X.arcTo(x, y, x + w, y, r); X.closePath(); };

  resize = function (force) {
    DPR = window.devicePixelRatio || 1;
    let w = Math.round(innerWidth), h = Math.round(innerHeight);
    w = Math.max(340, Math.min(w, Math.floor(h * 0.66)));
    N = +(Q.get('n') || 0) || DPR;
    if (!force && w === W && h === H && lo) return;
    W = w; H = h;
    cv.width = Math.round(W * N); cv.height = Math.round(H * N); cv.style.width = W + 'px'; cv.style.height = H + 'px'; cv.style.imageRendering = 'auto';
    lo = mkCanvas(cv.width, cv.height); lg = lo.getContext('2d'); lg.imageSmoothingEnabled = true; lg.imageSmoothingQuality = 'high';
    BASE = N; lg.setTransform(N, 0, 0, N, 0, 0);
    for (const k in THUMB) delete THUMB[k];
    LY = layout(W, H); regeom(LY);
    if (PACK && P2D) paintBG();
  };

  // ---------- smooth primitives (same calls as the pixel ones) ----------
  disc = function (X, cx, cy, r, col, sy = 1) { X.fillStyle = col; X.beginPath(); X.ellipse(cx, cy, Math.max(0.1, r), Math.max(0.1, r * sy), 0, 0, TAU); X.fill(); };
  ell = function (X, cx, cy, rx, ry, col) { X.fillStyle = col; X.beginPath(); X.ellipse(cx, cy, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, TAU); X.fill(); };
  ring = function (X, cx, cy, r, col, step = 1, ry) { X.save(); X.strokeStyle = col; X.lineWidth = 1.2; if (step > 1) X.setLineDash([step * 1.6, step * 1.8]); X.beginPath(); X.ellipse(cx, cy, Math.max(0.1, r), Math.max(0.1, ry || r), 0, 0, TAU); X.stroke(); X.restore(); };
  pline = function (X, x0, y0, x1, y1, col, w = 1) { X.save(); X.strokeStyle = col; X.lineWidth = w; X.lineCap = 'round'; X.beginPath(); X.moveTo(x0, y0); X.lineTo(x1, y1); X.stroke(); X.restore(); };
  pbox = function (x, y, w, h, s, lip = 3, down = false) {
    if (down) { y += lip - 1; h -= lip - 1; lip = 1; }
    const r = Math.min(10, h / 3, w / 3);
    lg.fillStyle = 'rgba(4,6,14,.36)'; RR(lg, x, y + 2.5, w, h, r); lg.fill();
    lg.fillStyle = s.o; RR(lg, x, y, w, h, r); lg.fill();
    lg.fillStyle = s.k; RR(lg, x + 1.4, y + 1.4, w - 2.8, h - 2.8, Math.max(1, r - 1)); lg.fill();
    const gr = lg.createLinearGradient(0, y, 0, y + h - lip); gr.addColorStop(0, s.l); gr.addColorStop(0.24, s.m); gr.addColorStop(1, s.f);
    lg.fillStyle = gr; RR(lg, x + 1.4, y + 1.4, w - 2.8, Math.max(2, h - 2.8 - lip), Math.max(1, r - 1)); lg.fill();
    const gloss = lg.createLinearGradient(0, y + 2, 0, y + (h - lip) * 0.45);
    gloss.addColorStop(0, 'rgba(255,255,255,.32)'); gloss.addColorStop(1, 'rgba(255,255,255,.03)');
    lg.fillStyle = gloss; RR(lg, x + 3, y + 2.4, w - 6, Math.max(2, (h - lip) * 0.36), Math.max(1, r - 2.5)); lg.fill();
    return { x, y, w, h: h - lip };
  };
  rbar = function (x, y, w, h, k, c1, c2 = 'rgba(255,255,255,.55)', bg = '#07080f', track = '#161c32') {
    const r = h / 2;
    lg.fillStyle = bg; RR(lg, x, y, w, h, r); lg.fill();
    lg.fillStyle = track; RR(lg, x + 1, y + 1, w - 2, h - 2, Math.max(0.5, r - 0.8)); lg.fill();
    const fw = (w - 2) * clamp(k, 0, 1);
    if (fw > 0.6) {
      lg.fillStyle = c1; RR(lg, x + 1, y + 1, Math.max(h - 2, fw), h - 2, Math.max(0.5, r - 0.8)); lg.fill();
      if (c2) { lg.fillStyle = c2; RR(lg, x + 1.5, y + 1.4, Math.max(2, Math.max(h - 2, fw) - 1), Math.max(1, (h - 2) * 0.38), Math.max(0.5, r - 1)); lg.fill(); }
    }
  };
  btnSheen = function (b) {
    const cyc = (VT * 0.55) % 1;
    if (cyc > 0.52) return;
    const p = cyc / 0.52, r = Math.min(10, b.h / 3, b.w / 3);
    lg.save(); RR(lg, b.x + 2, b.y + 2, b.w - 4, b.h - 4, Math.max(1, r - 1.5)); lg.clip();
    lg.globalCompositeOperation = 'lighter';
    const sx = b.x - 36 + (b.w + 72) * p;
    const sg = lg.createLinearGradient(sx - 18, b.y, sx + 18, b.y + b.h);
    sg.addColorStop(0, 'rgba(255,255,255,0)'); sg.addColorStop(0.5, 'rgba(255,255,255,.32)'); sg.addColorStop(1, 'rgba(255,255,255,0)');
    lg.fillStyle = sg; lg.beginPath(); lg.moveTo(sx - 14, b.y); lg.lineTo(sx + 10, b.y); lg.lineTo(sx - 8, b.y + b.h); lg.lineTo(sx - 32, b.y + b.h); lg.closePath(); lg.fill();
    lg.restore();
  };
  btnGlow = function (x, y, w, h, col) {
    const p = 0.45 + 0.35 * Math.sin(VT * 4.5);
    lg.save(); lg.globalAlpha = p; lg.shadowColor = col; lg.shadowBlur = 14;
    lg.strokeStyle = col; lg.lineWidth = 2.2;
    RR(lg, x - 0.5, y - 0.5, w + 1, h + 1, Math.min(11, h / 3, w / 3)); lg.stroke();
    lg.restore();
  };
  panel = function (x, y, w, h, title) {
    lg.fillStyle = 'rgba(0,0,0,.42)'; RR(lg, x + 1, y + 5, w, h, 14); lg.fill();
    const gd = lg.createLinearGradient(0, y, 0, y + h); gd.addColorStop(0, '#ffe89c'); gd.addColorStop(0.45, '#d99a2e'); gd.addColorStop(1, '#7a460b');
    lg.fillStyle = '#180d04'; RR(lg, x, y, w, h, 14); lg.fill();
    lg.fillStyle = gd; RR(lg, x + 1.5, y + 1.5, w - 3, h - 3, 12.5); lg.fill();
    const gi = lg.createLinearGradient(0, y, 0, y + h); gi.addColorStop(0, '#2c3658'); gi.addColorStop(0.4, '#1e2540'); gi.addColorStop(1, '#14192c');
    lg.fillStyle = gi; RR(lg, x + 4, y + 4, w - 8, h - 8, 10); lg.fill();
    const topGlow = lg.createRadialGradient(x + w / 2, y + 6, 4, x + w / 2, y + 6, w * 0.65);
    topGlow.addColorStop(0, 'rgba(130,170,255,.14)'); topGlow.addColorStop(1, 'rgba(130,170,255,0)');
    lg.fillStyle = topGlow; RR(lg, x + 4, y + 4, w - 8, Math.min(h - 8, 90), 10); lg.fill();
    lg.strokeStyle = 'rgba(255,255,255,.1)'; lg.lineWidth = 1; RR(lg, x + 5, y + 5, w - 10, h - 10, 9); lg.stroke();
    for (const [rx, ry] of [[x + 7, y + 7], [x + w - 7, y + 7], [x + 7, y + h - 7], [x + w - 7, y + h - 7]]) {
      disc(lg, rx, ry, 2.2, '#8a5210'); disc(lg, rx, ry - 0.3, 1.5, '#ffe590');
    }
    if (title) { const tw2 = Math.min(w - 52, twid(title, 15) + 48), tx = x + (w - tw2) / 2; pbox(tx, y - 12, tw2, 26, BS.gold, 3); T(title, x + w / 2, y + 0, 15, '#fff', 'center', 800, 0.32, '#4a2508'); }
  };
  drawBannerBox = function (x, y, w, h, col, a) {
    lg.save(); lg.globalAlpha = a;
    lg.fillStyle = 'rgba(0,0,0,.42)'; RR(lg, x - 4, y + 4, w + 8, h, h / 2); lg.fill();
    const bg = lg.createLinearGradient(x, y, x + w, y);
    bg.addColorStop(0, 'rgba(20,16,38,.92)'); bg.addColorStop(0.5, 'rgba(34,26,62,.96)'); bg.addColorStop(1, 'rgba(20,16,38,.92)');
    lg.fillStyle = bg; RR(lg, x - 4, y, w + 8, h, h / 2); lg.fill();
    lg.strokeStyle = col; lg.lineWidth = 2; RR(lg, x - 3, y + 1, w + 6, h - 2, h / 2 - 1); lg.stroke();
    lg.strokeStyle = 'rgba(255,255,255,.2)'; lg.lineWidth = 1; RR(lg, x - 1, y + 3, w + 2, h - 6, h / 2 - 3); lg.stroke();
    lg.restore();
  };
  drawTitleLogo = function (y) {
    const cx = W / 2, cy = y + 52;
    lg.save(); lg.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 12; i++) {
      const a = VT * 0.25 + i * Math.PI / 6;
      const gr = lg.createLinearGradient(cx, cy, cx + Math.cos(a) * 160, cy + Math.sin(a) * 90);
      gr.addColorStop(0, 'rgba(255,216,80,.18)'); gr.addColorStop(1, 'rgba(255,216,80,0)');
      lg.strokeStyle = gr; lg.lineWidth = 14; lg.beginPath(); lg.moveTo(cx, cy); lg.lineTo(cx + Math.cos(a) * 160, cy + Math.sin(a) * 90); lg.stroke();
    }
    lg.restore();
    panel(16, y, W - 32, 106);
    // top crown crest
    pbox(cx - 22, y - 13, 44, 22, BS.gold, 2);
    icon('crown', cx - 6, y - 8, 1.3);
    // golden title text with subtle sparkle dots
    for (let i = 0; i < 6; i++) {
      const ph = (VT * 1.4 + i * 0.67) % 1, al = Math.sin(ph * Math.PI);
      const sx = 36 + ((i * 63) % (W - 72)), sy = y + 20 + ((i * 29) % 52);
      lg.save(); lg.globalAlpha = al * 0.85;
      lg.fillStyle = '#fff5b8'; lg.beginPath();
      for (let j = 0; j < 8; j++) { const a = j * Math.PI / 4, rr = j % 2 ? 1.2 : 4.2; j ? lg.lineTo(sx + Math.cos(a) * rr, sy + Math.sin(a) * rr) : lg.moveTo(sx + Math.cos(a) * rr, sy + Math.sin(a) * rr); }
      lg.closePath(); lg.fill(); lg.restore();
    }
    T('ศึกสัตว์นำโชค', cx, y + 40, 35, '#ffe052', 'center', 800, 0.34, '#4a1606');
    T('อัญเชิญ · รวมร่าง · ผสมสูตรเทพ · ป้องกันฝูงมอนสเตอร์', cx, y + 72, 10, '#ffeec8', 'center', 600, 0.28);
    inset(cx - 56, y + 83, 112, 16, 'rgba(8,11,24,.65)');
    T('LUCKY BEASTS', cx, y + 91, 9, '#9fc2ff', 'center', 800, 0.22);
  };
  drawMapThumb = function (i, x, y, w, h) {
    lg.save(); RR(lg, x, y, w, h, 7); lg.clip();
    lg.drawImage(thumb(i, w, h), x, y, w, h);
    const vg = lg.createLinearGradient(0, y, 0, y + h); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.25)');
    lg.fillStyle = vg; lg.fillRect(x, y, w, h);
    lg.restore();
    lg.strokeStyle = 'rgba(8,10,20,.65)'; lg.lineWidth = 1.4; RR(lg, x, y, w, h, 7); lg.stroke();
  };
  drawPortal = function (px, py, t) {
    const snow = MAP.id === 'snow';
    lg.save();
    lg.globalCompositeOperation = 'lighter';
    const g0 = lg.createRadialGradient(px, py, 1, px, py, 20);
    g0.addColorStop(0, snow ? 'rgba(170,245,255,.92)' : 'rgba(232,145,255,.92)');
    g0.addColorStop(0.5, snow ? 'rgba(65,165,245,.55)' : 'rgba(138,48,225,.55)');
    g0.addColorStop(1, 'rgba(0,0,0,0)');
    lg.fillStyle = g0; lg.beginPath(); lg.ellipse(px, py, 20, 9.5, 0, 0, TAU); lg.fill();
    lg.globalCompositeOperation = 'source-over';
    ell(lg, px, py, 11.8, 5.5, snow ? '#0d223b' : '#220b38');
    ell(lg, px, py, 8.2, 3.8, snow ? '#2272ba' : '#7428c8');
    ell(lg, px, py, 4.2, 1.9, snow ? '#dffaff' : '#f4d0ff');
    lg.strokeStyle = snow ? 'rgba(175,242,255,.85)' : 'rgba(235,185,255,.85)';
    lg.lineWidth = 1.3; lg.setLineDash([4, 3.5]); lg.lineDashOffset = -t * 16;
    lg.beginPath(); lg.ellipse(px, py, 13.5, 6.2, 0, 0, TAU); lg.stroke();
    lg.setLineDash([2, 5]); lg.lineDashOffset = t * 12;
    lg.beginPath(); lg.ellipse(px, py, 9.6, 4.4, 0, 0, TAU); lg.stroke();
    lg.setLineDash([]);
    lg.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 6; i++) {
      const a = t * 3.1 + i * 1.05, lift = (t * 14 + i * 3.5) % 9;
      disc(lg, px + Math.cos(a) * (11 - lift * 0.35), py + Math.sin(a) * 4.6 - lift, 1.5 - lift * 0.1, snow ? (i % 2 ? '#ffffff' : '#7be8ff') : (i % 2 ? '#fae0ff' : '#c06eff'));
    }
    lg.restore();
  };
  drawCellBase = function (B, c, i, t) {
    const cx = B.gx + (i % 6) * B.cw, cy = B.gy + ((i / 6) | 0) * B.ch;
    if (c.k) {
      const tier = UD[c.k].tier, T0 = TIERS[tier], [fx, fy] = cellFoot(B, i), rx = B.cw / 2 - 6;
      lg.save();
      if (tier >= 2) {
        const p = 0.5 + 0.5 * Math.sin(t * 3.5 + i);
        const gr = lg.createRadialGradient(fx, fy + 1, 2, fx, fy + 1, rx + 5);
        gr.addColorStop(0, T0.col + (tier >= 4 ? '66' : '44')); gr.addColorStop(1, T0.col + '00');
        lg.fillStyle = gr; lg.beginPath(); lg.ellipse(fx, fy + 1, rx + 5, 8 + p * 1.5, 0, 0, TAU); lg.fill();
      }
      ell(lg, fx, fy + 2.2, rx, 5.2, T0.dk);
      ell(lg, fx, fy + 1.2, rx - 1.5, 3.8, T0.col);
      ell(lg, fx, fy + 0.6, rx - 5, 1.8, T0.glow);
      if (tier >= 3) {
        for (let k = 0; k < 4; k++) {
          const ph = (t * 0.9 + k * 0.25 + i * 0.13) % 1;
          lg.globalAlpha = Math.sin(ph * Math.PI) * 0.9;
          disc(lg, fx + Math.cos(k * 1.7 + t * 2) * (rx - 4), fy - 2 - ph * 22, tier === 4 ? 1.6 : 1.2, T0.glow);
        }
      }
      lg.restore();
    }
    if (B.me && c.k && c.us.length >= 2) {
      const bx = cx + 3, by = cy + B.ch - 14, col = c.us.length >= 3 ? '#45c766' : '#2a3354';
      lg.fillStyle = '#090b14'; RR(lg, bx - 0.8, by - 0.8, 17.6, 12.6, 5); lg.fill();
      lg.fillStyle = col; RR(lg, bx, by, 16, 11, 4.2); lg.fill();
      T('x' + c.us.length, bx + 8, by + 5.6, 8, '#ffffff', 'center', 800, 0.25);
    }
    if (B.me && canMerge(B, i)) {
      const p = 0.5 + 0.5 * Math.sin(t * 6), by = Math.sin(t * 6) * 1.8;
      lg.save();
      lg.strokeStyle = 'rgba(110,255,130,' + (0.45 + 0.45 * p).toFixed(3) + ')'; lg.lineWidth = 2;
      RR(lg, cx + 2, cy + 2, B.cw - 4, B.ch - 4, 6); lg.stroke();
      lg.restore();
      const bx = cx + B.cw - 16, by0 = cy + 3 + by;
      disc(lg, bx + 6, by0 + 6, 7.5, '#0b2e14'); disc(lg, bx + 6, by0 + 6, 6.2, '#45c766');
      icon('up', bx + 2, by0 + 2, 0.9);
    }
  };
  drawCellSel = function (B, i, sel, t) {
    const cx = B.gx + (i % 6) * B.cw, cy = B.gy + ((i / 6) | 0) * B.ch;
    const col = sel ? '#ffe86a' : '#7dff8a', p = 0.65 + 0.35 * Math.sin(t * 6);
    lg.save();
    lg.fillStyle = sel ? 'rgba(255,232,106,.14)' : 'rgba(125,255,138,.18)';
    RR(lg, cx + 1.5, cy + 1.5, B.cw - 3, B.ch - 3, 6); lg.fill();
    lg.strokeStyle = col; lg.globalAlpha = p; lg.lineWidth = 2;
    RR(lg, cx + 1.5, cy + 1.5, B.cw - 3, B.ch - 3, 6); lg.stroke();
    lg.restore();
  };
  drawPool = function (p, t) {
    const k = Math.min(1, p.t / 0.15, (p.T - p.t) / 0.4);
    if (k <= 0) return;
    lg.save();
    if (p.kind === 'acid') {
      const rx = p.r * k, ry = p.r * 0.44 * k;
      const gr = lg.createRadialGradient(p.x, p.y, 2, p.x, p.y, rx);
      gr.addColorStop(0, 'rgba(140,255,70,.72)'); gr.addColorStop(0.7, 'rgba(55,165,30,.58)'); gr.addColorStop(1, 'rgba(30,90,15,0)');
      lg.fillStyle = gr; lg.beginPath(); lg.ellipse(p.x, p.y, rx, ry, 0, 0, TAU); lg.fill();
      for (let j = 0; j < 3; j++) { const ph = (t * 1.8 + j * 0.33 + p.x) % 1; disc(lg, p.x + Math.sin(j * 2.5 + p.y) * rx * 0.45, p.y - ph * 6, (1 - ph) * 2.2, 'rgba(210,255,150,.85)'); }
    } else if (p.kind === 'cloud') {
      for (let j = 0; j < 6; j++) { const a = j * 1.05 + t * 0.65; disc(lg, p.x + Math.cos(a) * p.r * 0.45, p.y - 6 + Math.sin(a) * p.r * 0.22, 6.5 * k + 1, j % 2 ? 'rgba(235,205,255,.52)' : 'rgba(255,240,220,.52)', 0.72); }
    } else if (p.kind === 'fire') {
      const rx = p.r * k;
      lg.globalCompositeOperation = 'lighter';
      const gr = lg.createRadialGradient(p.x, p.y, 1, p.x, p.y, rx);
      gr.addColorStop(0, 'rgba(255,220,90,.65)'); gr.addColorStop(0.55, 'rgba(255,100,25,.45)'); gr.addColorStop(1, 'rgba(255,60,10,0)');
      lg.fillStyle = gr; lg.beginPath(); lg.ellipse(p.x, p.y, rx, rx * 0.45, 0, 0, TAU); lg.fill();
      for (let j = 0; j < 4; j++) {
        const ph = (t * 2.6 + j * 0.25 + p.x) % 1, fx = p.x + Math.sin(j * 3 + t * 5) * rx * 0.4, fy = p.y - ph * 14;
        disc(lg, fx, fy, (1 - ph) * 4.2, ph < 0.4 ? 'rgba(255,240,140,.8)' : 'rgba(255,110,30,.65)');
      }
    }
    lg.restore();
  };
  drawNums = function (B) {
    for (const n of B.nums) {
      const k = n.t / 0.8;
      const pop = k < 0.16 ? 0.75 + 0.5 * Math.sin((k / 0.16) * Math.PI * 0.5) : 1.25 - 0.25 * Math.min(1, (k - 0.16) / 0.2);
      const sz = (n.big ? 12.5 : 9.5) * pop;
      const v = n.v >= 1e6 ? (n.v / 1e6).toFixed(1) + 'M' : n.v >= 1e4 ? Math.round(n.v / 1000) + 'K' : Math.round(n.v);
      T(v, n.x, n.y - Math.pow(k, 0.75) * 18, sz, n.col, 'center', 800, 0.36, '#1a0a10');
    }
  };
  const ICPNG = { coin: 'coin', stone: 'clover', skull: 'skull', clock: 'clock', sword: 'swords' };
  icon = function (n, x, y, s = 1) {
    const [rows] = ICON[n], bw = rows[0].length * s, bh = rows.length * s, cx = x + bw / 2, cy = y + bh / 2;
    if (ICPNG[n] && IMG['ic_' + ICPNG[n]]) { const im = IMG['ic_' + ICPNG[n]], k = Math.max(bw, bh) * 1.35 / Math.max(im.width, im.height); lg.drawImage(im, cx - im.width * k / 2, cy - im.height * k / 2, im.width * k, im.height * k); return; }
    const u = Math.max(bw, bh) / 10; lg.save(); lg.translate(cx, cy); lg.scale(u, u); lg.lineJoin = 'round'; lg.lineCap = 'round';
    const fill = (c, o = '#141020', lw = 1.2) => { lg.fillStyle = c; lg.fill(); lg.strokeStyle = o; lg.lineWidth = lw; lg.stroke(); };
    lg.beginPath();
    switch (n) {
      case 'up': lg.moveTo(0, -5); lg.lineTo(5, 0); lg.lineTo(2, 0); lg.lineTo(2, 5); lg.lineTo(-2, 5); lg.lineTo(-2, 0); lg.lineTo(-5, 0); lg.closePath(); fill('#6dff7a', '#0b2e14'); break;
      case 'dice': RR(lg, -5, -5, 10, 10, 2.2); fill('#ffffff', '#1a1030'); lg.fillStyle = '#e8364f'; for (const [a, b] of [[-2.6, -2.6], [2.6, 2.6], [0, 0], [2.6, -2.6], [-2.6, 2.6]]) { lg.beginPath(); lg.arc(a, b, 1, 0, TAU); lg.fill(); } break;
      case 'crown': lg.moveTo(-5, 4); lg.lineTo(-5, -3); lg.lineTo(-2.5, 0); lg.lineTo(0, -4.5); lg.lineTo(2.5, 0); lg.lineTo(5, -3); lg.lineTo(5, 4); lg.closePath(); fill('#ffd84a', '#4a1a06'); lg.fillStyle = '#ff3d6a'; lg.beginPath(); lg.arc(0, 1.6, 1.1, 0, TAU); lg.fill(); break;
      case 'check': lg.moveTo(-4, 0); lg.lineTo(-1, 3); lg.lineTo(4.5, -3.5); lg.strokeStyle = '#0b2e14'; lg.lineWidth = 3.4; lg.stroke(); lg.strokeStyle = '#6dff7a'; lg.lineWidth = 1.8; lg.stroke(); break;
      case 'cross': lg.moveTo(-3.5, -3.5); lg.lineTo(3.5, 3.5); lg.moveTo(3.5, -3.5); lg.lineTo(-3.5, 3.5); lg.strokeStyle = '#ffffff'; lg.lineWidth = 2; lg.stroke(); break;
      case 'ff': lg.moveTo(-5, -3.5); lg.lineTo(0, 0); lg.lineTo(-5, 3.5); lg.closePath(); lg.moveTo(0, -3.5); lg.lineTo(5, 0); lg.lineTo(0, 3.5); lg.closePath(); fill('#ffffff', '#101428', 0.8); break;
      case 'shield': lg.moveTo(-4.5, -4.5); lg.lineTo(4.5, -4.5); lg.lineTo(4.5, 0); lg.quadraticCurveTo(4, 4, 0, 5.5); lg.quadraticCurveTo(-4, 4, -4.5, 0); lg.closePath(); fill('#5aa8ff', '#0d1a3a'); break;
      case 'ppl': lg.arc(0, -2.6, 2.3, 0, TAU); fill('#cfe3ff', '#14172a'); lg.beginPath(); lg.moveTo(-4.5, 5); lg.quadraticCurveTo(-4.5, 0.5, 0, 0.5); lg.quadraticCurveTo(4.5, 0.5, 4.5, 5); lg.closePath(); fill('#cfe3ff', '#14172a'); break;
      case 'bolt': lg.moveTo(1.5, -5); lg.lineTo(-3, 1); lg.lineTo(0, 1); lg.lineTo(-1.5, 5); lg.lineTo(3, -1); lg.lineTo(0, -1); lg.closePath(); fill('#ffe14a', '#3a2006'); break;
      case 'star': for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 2.3 : 5.2; i ? lg.lineTo(Math.cos(a) * r, Math.sin(a) * r + 0.4) : lg.moveTo(Math.cos(a) * r, Math.sin(a) * r + 0.4); } lg.closePath(); fill('#ffe14a', '#4a2a06'); lg.fillStyle = 'rgba(255,255,255,.55)'; lg.beginPath(); lg.arc(-0.9, -1.2, 1, 0, TAU); lg.fill(); break;
      case 'drop': lg.moveTo(0, -5.4); lg.bezierCurveTo(2, -2.4, 4.4, 0, 4.4, 1.8); lg.arc(0, 1.8, 4.4, 0, Math.PI); lg.bezierCurveTo(-4.4, 0, -2, -2.4, 0, -5.4); lg.closePath(); fill('#4fb0ff', '#0d1a3a'); lg.fillStyle = 'rgba(255,255,255,.7)'; lg.beginPath(); lg.ellipse(-1.6, 1.2, 0.9, 1.7, -0.3, 0, TAU); lg.fill(); break;
      case 'tag': lg.moveTo(-5, -1); lg.lineTo(-1.6, -4.4); lg.lineTo(5, -4.4); lg.lineTo(5, 2.4); lg.lineTo(-1.6, 2.4); lg.closePath(); lg.rotate(0.35); fill('#ffd84a', '#5a3006'); lg.fillStyle = '#5a3006'; lg.beginPath(); lg.arc(-1.4, -1, 0.9, 0, TAU); lg.fill(); break;
      case 'sack': lg.moveTo(-1.6, -3.2); lg.quadraticCurveTo(-5.2, 0, -4.6, 3.2); lg.quadraticCurveTo(-4, 5.2, 0, 5.2); lg.quadraticCurveTo(4, 5.2, 4.6, 3.2); lg.quadraticCurveTo(5.2, 0, 1.6, -3.2); lg.lineTo(3, -5); lg.lineTo(-3, -5); lg.closePath(); fill('#d39a4a', '#3a2006'); lg.fillStyle = '#ffe14a'; lg.beginPath(); lg.arc(0, 1.6, 1.8, 0, TAU); lg.fill(); lg.strokeStyle = '#8a5a20'; lg.lineWidth = 0.7; lg.stroke(); break;
      case 'gift': RR(lg, -4.6, -2, 9.2, 7, 1.2); fill('#9b62ff', '#1e0b3a'); lg.fillStyle = '#ffd84a'; lg.fillRect(-0.8, -2, 1.6, 7); lg.fillRect(-4.6, -0.2, 9.2, 1.4); lg.beginPath(); lg.ellipse(-1.8, -3.2, 1.8, 1.1, 0.5, 0, TAU); lg.ellipse(1.8, -3.2, 1.8, 1.1, -0.5, 0, TAU); lg.fill(); break;
      default: lg.arc(0, 0, 4, 0, TAU); fill('#ffffff');
    }
    lg.restore();
  };
  inset = function (x, y, w, h, col) { lg.fillStyle = col; RR(lg, x, y, w, h, 7); lg.fill(); lg.strokeStyle = 'rgba(255,255,255,.1)'; lg.lineWidth = 1; RR(lg, x + 0.5, y + 0.5, w - 1, h - 1, 7); lg.stroke(); };
  function summonBeam(f, gold) {
    const k = clamp(f.t / 0.55, 0, 1); if (k >= 1) return;
    const al = 1 - k, col = gold ? '#ffd84a' : '#8fd4ff', col2 = gold ? '#fff4b8' : '#e6f6ff';
    lg.save(); lg.globalCompositeOperation = 'lighter';
    const bw = (gold ? 22 : 16) * (1 - k * 0.55);
    const bg = lg.createLinearGradient(0, f.y - 68, 0, f.y + 4);
    bg.addColorStop(0, col + '00'); bg.addColorStop(0.55, col + Math.round(140 * al).toString(16).padStart(2, '0')); bg.addColorStop(1, col2 + Math.round(210 * al).toString(16).padStart(2, '0'));
    lg.fillStyle = bg; lg.fillRect(f.x - bw / 2, f.y - 68, bw, 72);
    lg.globalAlpha = al; lg.strokeStyle = col2; lg.lineWidth = 2.4 * al + 0.5;
    lg.beginPath(); lg.ellipse(f.x, f.y, 6 + (gold ? 28 : 20) * k, (6 + (gold ? 28 : 20) * k) * 0.4, 0, 0, TAU); lg.stroke();
    for (let i = 0; i < (gold ? 8 : 5); i++) {
      const a = i * 1.1 + f.x, r = 6 + k * (gold ? 20 : 14);
      disc(lg, f.x + Math.cos(a) * r, f.y - 4 - k * 34 - (i % 3) * 7, 2.2 * al, i % 2 ? '#ffffff' : col);
    }
    lg.restore();
  }
  const _drawFx = drawFx; // pvfx sheets stay crisp until the Gemini cartoon effects replace them
  drawFx = function (f) {
    if (f.t < 0) return;
    if (f.sk && P2D.fxswap && P2D.fxswap[f.sk] && IMG['fx2_' + P2D.fxswap[f.sk]]) { f.col0 = f.col0 || FXCOL[f.sk]; f.sk = P2D.fxswap[f.sk]; }
    if (f.sk && IMG['fx2_' + f.sk]) return flowFx(f);   // owner 2026-11-30: the original drawn skills stay
    if (!FX_SHEET && window.LPXFX2D && (f.sk || f.fx) && LPXFX2D.draw(lg, f, VT)) return;   // code-drawn only while a sheet loads / for old pixel fx
    if (f.sk && f.sk.startsWith('ult_')) f.sk = null;   // no 2D ultimate art yet: the pixel one                 // cartoon skill effect (Google Flow)
    if (!f.sk && (f.fx === 'pvfx:arcane/teleport-in' || f.fx === 'pvfx:ui/level-up')) return summonBeam(f, f.fx === 'pvfx:ui/level-up');
    if (f.code) return codeFx(f); lg.imageSmoothingEnabled = false; _drawFx(f); lg.imageSmoothingEnabled = true;
  };
  const FXCOL = { rabbit_twincut: '#ffb5d8', fox_pierce: '#ffd84a', vfx_summon: '#8fd8ff', vfx_ascend: '#ffd84a',
    deer_grove: '#9dff6a', owl_storm: '#6fd8ff', gecko_spray: '#7dff3a', crow_murder: '#c46bff', boar_charge: '#ffb04a', raccoon_puddle: '#d070ff',
    eagle_blizzard: '#8fe8ff', snowleopard_pounce: '#a8f0ff', crab_pinch: '#5fd0ff', mantis_mirage: '#7dff4a', panda_cloud: '#ff9ad8', hedgehog_spikes: '#ffb860',
    shark_wave: '#4fc8ff', bear_quake: '#ff9a3a', rhino_charge: '#ffe08a', whitetiger_moon: '#e8eaff', fennec_mirage: '#ffd04a', otter_bang: '#ff8a2a',
    phoenix_wings: '#ffb02a', monkey_clone: '#ffd84a', elephant_stomp: '#c8d8ff', turtle_light: '#ffe86a', kitsune_flames: '#5ab8ff', dragon_fire: '#ff5a2a' };
  function flowFx(f) {   // a skill effect: the drawn frames + a hard impact (white-hot flash, shockwave, speed lines, additive glow) in code
    if (f.t < 0) return; const F = P2D.fx[f.sk], im = IMG['fx2_' + f.sk], T = f.hit ? f.dur : (f.dur || SKD);
    const glow = !!F.add, k = f.loopFx ? (f.t % 1.2) / 1.2 : Math.min(0.999, f.t / T), i = Math.min(F.n - 1, Math.floor(k * F.n)), s = (glow ? 168 : 90) * (f.sks || 1), cx = f.x, cy = f.y - (f.hit ? 0 : s * (glow ? 0.22 : 0.3)) - (f.sky || 0), col = FXCOL[f.sk] || f.col0 || '#ffffff';
    if (!f.shook && !f.hit && !f.noShake) { f.shook = 1; if (VT - (UI.lastShake || 0) > 0.45) { G.shake = Math.max(G.shake || 0, 0.14); UI.lastShake = VT; } }
    const hit = 0.3, e = (k - hit + 0.12) / 0.3;                                   // the impact window
    if (e > 0 && e < 1 && !f.hit) {                                                   // shockwave ring under the effect (not for normal hits)
      lg.save(); lg.globalAlpha = 1 - e; lg.strokeStyle = col; lg.lineWidth = 4 * (1 - e) + 0.6;
      lg.beginPath(); lg.ellipse(f.x, f.y - 2, 10 + 48 * e * (f.sks || 1), (10 + 48 * e * (f.sks || 1)) * 0.42, 0, 0, TAU); lg.stroke();
      lg.strokeStyle = '#ffffff'; lg.lineWidth = 1.2 * (1 - e); lg.stroke(); lg.restore();
    }
    lg.save(); if (f.flip) { lg.translate(f.x, 0); lg.scale(-1, 1); lg.translate(-f.x, 0); }
    lg.drawImage(im, i * F.sz, 0, F.sz, F.sz, cx - s / 2, cy - s / 2, s, s);
    lg.globalCompositeOperation = 'lighter';
    if (glow) { lg.globalAlpha = 0.45; lg.drawImage(IMG['fxa_' + f.sk], i * F.sz, 0, F.sz, F.sz, cx - s / 2, cy - s / 2, s, s); }   // 3D glow: added light
    else { lg.globalAlpha = 0.3 * (1 - k); lg.drawImage(im, i * F.sz, 0, F.sz, F.sz, cx - s * 0.55, cy - s * 0.55, s * 1.1, s * 1.1); }   // additive glow
    lg.restore();
    if (e > 0 && e < 0.7 && !glow) {                                                  // white-hot flash + speed lines at the hit (the Gemini art has its own)
      const q = e / 0.7; lg.save(); lg.globalCompositeOperation = 'lighter';
      const r = 8 + 34 * q, gr = lg.createRadialGradient(cx, cy, 0, cx, cy, r);
      gr.addColorStop(0, 'rgba(255,255,255,' + (0.95 * (1 - q)).toFixed(3) + ')'); gr.addColorStop(0.4, col + Math.round(160 * (1 - q)).toString(16).padStart(2, '0')); gr.addColorStop(1, 'rgba(0,0,0,0)');
      lg.fillStyle = gr; lg.beginPath(); lg.arc(cx, cy, r, 0, TAU); lg.fill();
      lg.globalCompositeOperation = 'source-over'; lg.strokeStyle = 'rgba(255,255,255,' + (1 - q).toFixed(3) + ')'; lg.lineWidth = 1.4; lg.lineCap = 'round';
      for (let j = 0; j < 12; j++) { const a = j / 12 * TAU + (f.x % 7), r0 = s * (0.22 + 0.3 * q), r1 = r0 + s * (0.18 + 0.12 * (j % 3)) * (1 - q * 0.5); lg.beginPath(); lg.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0 * 0.8); lg.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1 * 0.8); lg.stroke(); }
      lg.restore();
    }
  }

  // ---------- scene ----------
  const pat = (X, img, sc, ox = 0, oy = 0) => { const p = X.createPattern(img, 'repeat'); p.setTransform(new DOMMatrix([sc, 0, 0, sc, ox, oy])); return p; };
  const prop = (X, n, x, y, h, flip) => { const im = IMG['pr_' + n]; if (!im) return; const k = h / im.height; X.save(); X.translate(x, y); if (flip) X.scale(-1, 1); X.drawImage(im, -im.width * k / 2, -im.height * k, im.width * k, im.height * k); X.restore(); };
  const shadowEll = (X, x, y, rx, ry, a = 0.25) => { X.fillStyle = 'rgba(20,30,20,' + a + ')'; X.beginPath(); X.ellipse(x, y, rx, ry, 0, 0, TAU); X.fill(); };
  const USE3D = new URLSearchParams(location.search).get('map3d') !== '0';
  paintBG = function () {
    if (USE3D && window.LPX3D && FIELD !== 'stone') {
      const c3 = LPX3D.renderMap3D(W, H, N, MAP, G, LY, IMG, riverBand, rnd);
      if (c3) { bgc = c3; return c3; }
    }
    const snow = MAP.id === 'snow', c = mkCanvas(Math.round(W * N), Math.round(H * N)), X = c.getContext('2d'), r = rnd(snow ? 31 : 13);
    X.setTransform(N, 0, 0, N, 0, 0); X.imageSmoothingQuality = 'high';
    // lush ground base
    X.fillStyle = pat(X, snow ? IMG.tx_snow : IMG.tx_grass, 0.32); X.fillRect(0, 0, W, H);
    if (snow) {
      const sg = X.createLinearGradient(0, 0, 0, H); sg.addColorStop(0, 'rgba(130,175,230,.24)'); sg.addColorStop(0.5, 'rgba(220,240,255,.08)'); sg.addColorStop(1, 'rgba(90,130,195,.28)');
      X.fillStyle = sg; X.fillRect(0, 0, W, H);
    } else {
      for (let i = 0; i < 12; i++) { X.save(); X.globalAlpha = 0.85; X.beginPath(); X.ellipse(r() * W, r() * H, 36 + r() * 54, 20 + r() * 30, 0, 0, TAU); X.clip(); X.fillStyle = pat(X, IMG.tx_flowergrass, 0.34); X.fillRect(0, 0, W, H); X.restore(); }
      const mg = X.createLinearGradient(0, 0, 0, H); mg.addColorStop(0, 'rgba(20,75,20,.16)'); mg.addColorStop(0.5, 'rgba(255,245,180,.06)'); mg.addColorStop(1, 'rgba(15,50,18,.24)');
      X.fillStyle = mg; X.fillRect(0, 0, W, H);
    }
    // warm sunlit diagonal rays from top-left
    const sun = X.createRadialGradient(W * 0.16, H * 0.06, 8, W * 0.16, H * 0.06, H * 0.78);
    sun.addColorStop(0, snow ? 'rgba(240,250,255,.32)' : 'rgba(255,246,196,.30)'); sun.addColorStop(0.5, snow ? 'rgba(190,225,255,.10)' : 'rgba(255,236,160,.08)'); sun.addColorStop(1, 'rgba(255,240,180,0)');
    X.fillStyle = sun; X.fillRect(0, 0, W, H);
    const vg = X.createRadialGradient(W / 2, H * 0.45, H * 0.22, W / 2, H * 0.45, H * 0.74); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, snow ? 'rgba(25,48,96,.24)' : 'rgba(8,28,12,.26)'); X.fillStyle = vg; X.fillRect(0, 0, W, H);
    // lush river / crystal frozen lake between the boards
    const rb = riverBand();
    if (rb) {
      const [y0, y1] = rb, mid = (y0 + y1) / 2;
      // outer bank shadow + grassy/snowy lip
      X.fillStyle = snow ? '#a6c0de' : '#3a6e28';
      X.beginPath(); X.moveTo(0, y0 - 7); for (let x = 0; x <= W; x += 8) X.lineTo(x, y0 - 7 + Math.sin(x * 0.09) * 1.8); X.lineTo(W, y1 + 7); for (let x = W; x >= 0; x -= 8) X.lineTo(x, y1 + 7 + Math.sin(x * 0.07 + 1) * 1.8); X.closePath(); X.fill();
      X.fillStyle = snow ? '#f4f9ff' : '#ebd39e';
      X.beginPath(); X.moveTo(0, y0 - 4.5); for (let x = 0; x <= W; x += 8) X.lineTo(x, y0 - 4.5 + Math.sin(x * 0.09) * 1.6); X.lineTo(W, y1 + 4.5); for (let x = W; x >= 0; x -= 8) X.lineTo(x, y1 + 4.5 + Math.sin(x * 0.07 + 1) * 1.6); X.closePath(); X.fill();
      X.save(); X.beginPath(); X.moveTo(0, y0); for (let x = 0; x <= W; x += 8) X.lineTo(x, y0 + Math.sin(x * 0.11) * 1.4); X.lineTo(W, y1); for (let x = W; x >= 0; x -= 8) X.lineTo(x, y1 + Math.sin(x * 0.08 + 2) * 1.4); X.closePath(); X.clip();
      const waterBase = X.createLinearGradient(0, y0, 0, y1);
      if (snow) { waterBase.addColorStop(0, '#9ee2ff'); waterBase.addColorStop(0.5, '#6fc2eb'); waterBase.addColorStop(1, '#4b98cc'); }
      else { waterBase.addColorStop(0, '#38b6ec'); waterBase.addColorStop(0.5, '#1d8fd0'); waterBase.addColorStop(1, '#1264a6'); }
      X.fillStyle = waterBase; X.fillRect(0, y0 - 4, W, y1 - y0 + 8);
      X.globalAlpha = snow ? 0.55 : 0.45; X.fillStyle = pat(X, snow ? IMG.tx_ice : IMG.tx_water, 0.28); X.fillRect(0, y0 - 4, W, y1 - y0 + 8); X.globalAlpha = 1;
      // diagonal specular ice/water sheen bands
      X.fillStyle = snow ? 'rgba(255,255,255,.28)' : 'rgba(180,245,255,.16)';
      for (let i = 0; i < 6; i++) { const sx = i * (W / 5) - 10; X.beginPath(); X.moveTo(sx, y0 - 4); X.lineTo(sx + 24, y0 - 4); X.lineTo(sx + 4, y1 + 4); X.lineTo(sx - 20, y1 + 4); X.closePath(); X.fill(); }
      if (snow) {
        X.strokeStyle = 'rgba(255,255,255,.75)'; X.lineWidth = 1;
        for (let i = 0; i < W / 24; i++) { let x = r() * W, y = y0 + 3 + r() * (y1 - y0 - 6); X.beginPath(); X.moveTo(x, y); for (let k = 0; k < 4; k++) { x += 4 + r() * 8; y = clamp(y + (r() - 0.5) * 7, y0 + 2, y1 - 2); X.lineTo(x, y); } X.stroke(); }
      }
      // top bank cast shadow into water
      const wsh = X.createLinearGradient(0, y0, 0, y0 + 7); wsh.addColorStop(0, 'rgba(8,30,60,.36)'); wsh.addColorStop(1, 'rgba(8,30,60,0)');
      X.fillStyle = wsh; X.fillRect(0, y0, W, 7);
      X.restore();
      // white foam shoreline
      X.strokeStyle = snow ? 'rgba(255,255,255,.95)' : 'rgba(235,252,255,.85)'; X.lineWidth = 1.6;
      X.beginPath(); for (let x = 0; x <= W; x += 8) X.lineTo(x, y0 + 0.8 + Math.sin(x * 0.11) * 1.4); X.stroke();
      X.strokeStyle = snow ? 'rgba(220,240,255,.7)' : 'rgba(210,245,255,.45)'; X.lineWidth = 1.1;
      X.beginPath(); for (let x = 0; x <= W; x += 8) X.lineTo(x, y1 - 0.8 + Math.sin(x * 0.08 + 2) * 1.4); X.stroke();
      // stepping stones / lotus pads across river
      if (!snow) {
        for (let i = 0; i < W / 42; i++) prop(X, 'lotus', 16 + r() * (W - 32), mid + 2 + (r() - 0.5) * (y1 - y0 - 14), 12 + r() * 5, r() < 0.5);
        for (const bx of [W * 0.28, W * 0.72]) { shadowEll(X, bx, mid + 2, 10, 4.5, 0.25); X.fillStyle = '#c8b89a'; X.beginPath(); X.ellipse(bx, mid, 9, 4, 0, 0, TAU); X.fill(); X.fillStyle = '#e8dcc0'; X.beginPath(); X.ellipse(bx - 1, mid - 1, 7, 2.8, 0, 0, TAU); X.fill(); }
      } else {
        for (const bx of [W * 0.24, W * 0.76]) { X.fillStyle = '#e8f6ff'; X.beginPath(); X.ellipse(bx, mid, 10, 4.2, 0, 0, TAU); X.fill(); X.fillStyle = '#ffffff'; X.beginPath(); X.ellipse(bx - 1, mid - 1, 7, 2.6, 0, 0, TAU); X.fill(); }
      }
    }
    for (const B of G.boards) (FIELD === 'stone' ? board2d : board2dBright)(X, B, r, snow);
    // lush diorama trees, rocks, wildflowers around the edges
    const B2 = G.boards[1];
    if (B2) {
      const zy = LY.TB, zh = B2.y0 - LY.TB;
      if (zh >= 10) {
        const items = snow ? ['pine', 'rocks', 'pine', 'bush', 'boulder'] : ['bush', 'flowers', 'mushrooms', 'fern', 'mossy_rock', 'bush', 'flowers'];
        for (let i = 0; i < W / 22; i++) {
          const n = items[r() * items.length | 0], x = 12 + r() * (W - 24), y = zy + zh * (0.48 + r() * 0.52), hh = n === 'pine' ? zh * 1.15 : 12 + r() * 7;
          shadowEll(X, x, y + 1, hh * 0.45, 3, 0.22);
          prop(X, n, x, y, Math.min(hh, n === 'pine' ? 50 : 19), r() < 0.5);
          if (snow) snowCap(X, x, y - Math.min(hh, n === 'pine' ? 50 : 19), n === 'pine' ? 6 : 7);
        }
      }
      if (!snow) {
        shadowEll(X, 8, zy + zh + 10, 22, 7, 0.28); prop(X, 'oak', 6, zy + zh + 10, Math.max(48, zh + 24));
        shadowEll(X, W - 8, zy + zh + 10, 22, 7, 0.28); prop(X, 'blossom', W - 8, zy + zh + 10, Math.max(48, zh + 22), true);
      } else {
        shadowEll(X, 8, zy + zh + 8, 18, 6, 0.22); prop(X, 'pine', 6, zy + zh + 8, Math.max(50, zh + 24)); snowCap(X, 6, zy + zh + 8 - Math.max(50, zh + 24), 8);
        shadowEll(X, W - 8, zy + zh + 8, 18, 6, 0.22); prop(X, 'pine', W - 6, zy + zh + 8, Math.max(50, zh + 22), true); snowCap(X, W - 6, zy + zh + 8 - Math.max(50, zh + 22), 8);
      }
    }
    const side = (W - LY.bw) / 2;
    if (side >= 10) for (const B of G.boards) for (let y = B.y0 + 26; y < B.y0 + B.bh; y += 40) {
      const n = snow ? 'pine' : (r() < 0.45 ? 'bush' : r() < 0.75 ? 'fern' : 'flowers');
      prop(X, n, Math.max(4, side / 2), y, Math.min(snow ? 42 : 22, Math.max(14, side * (snow ? 1.5 : 1.05))), r() < 0.5);
      prop(X, n, Math.min(W - 4, W - side / 2), y + 18, Math.min(snow ? 42 : 22, Math.max(14, side * (snow ? 1.5 : 1.05))), r() < 0.5);
    }
    bgc = c; return c;
  };
  function snowCap(X, x, y, w) { X.fillStyle = '#ffffff'; X.beginPath(); X.ellipse(x, y + w * 0.4, w * 0.7, w * 0.32, 0, 0, TAU); X.fill(); X.fillStyle = 'rgba(160,190,230,.6)'; X.beginPath(); X.ellipse(x + 1, y + w * 0.62, w * 0.6, w * 0.12, 0, 0, TAU); X.fill(); }
  const FIELD = new URLSearchParams(location.search).get('field') === 'stone' ? 'stone' : 'bright';
  function board2dBright(X, B, r, snow) {
    const { x0, y0, bw, bh, gx, gy, gw, gh, cw, ch } = B;
    // 3D base drop shadow + outer rim wall
    X.save(); X.shadowColor = snow ? 'rgba(20,40,80,.35)' : 'rgba(24,42,12,.42)'; X.shadowBlur = 14; X.shadowOffsetY = 6;
    X.fillStyle = snow ? '#8aa2c6' : '#a67b42'; RR(X, x0, y0 + 2.5, bw, bh, 14); X.fill(); X.restore();
    // warm sandstone / frosted ice road
    X.save(); RR(X, x0, y0, bw, bh, 13); X.clip();
    const roadG = X.createLinearGradient(0, y0, 0, y0 + bh);
    if (snow) { roadG.addColorStop(0, '#e8f1fb'); roadG.addColorStop(1, '#c8d9ee'); }
    else { roadG.addColorStop(0, '#faebc4'); roadG.addColorStop(1, '#e6c588'); }
    X.fillStyle = roadG; X.fillRect(x0, y0, bw, bh);
    X.globalAlpha = snow ? 0.42 : 0.28; X.fillStyle = pat(X, snow ? IMG.tx_snow : IMG.tx_sand, 0.28); X.fillRect(x0, y0, bw, bh); X.globalAlpha = 1;
    // worn lighter track lane down the middle of the road
    const rw = B.rw;
    X.strokeStyle = snow ? 'rgba(255,255,255,.42)' : 'rgba(255,248,224,.38)'; X.lineWidth = rw * 0.48; X.lineJoin = 'round';
    RR(X, x0 + rw / 2, y0 + rw / 2, bw - rw, bh - rw, 8); X.stroke();
    // subtle flagstone slabs along the track
    X.fillStyle = snow ? 'rgba(180,205,235,.38)' : 'rgba(202,162,102,.30)';
    for (let x = x0 + 22; x < x0 + bw - 22; x += 22) {
      RR(X, x - 5, y0 + rw * 0.3, 11, 6, 2.5); X.fill();
      RR(X, x - 5, y0 + bh - rw * 0.3 - 6, 11, 6, 2.5); X.fill();
    }
    for (let y = y0 + 28; y < y0 + bh - 28; y += 22) {
      RR(X, x0 + rw * 0.3, y - 4, 6, 10, 2.5); X.fill();
      RR(X, x0 + bw - rw * 0.3 - 6, y - 4, 6, 10, 2.5); X.fill();
    }
    // outer rounded curb stones
    const cb = (x, y, w, h) => {
      X.fillStyle = snow ? '#8ca2c2' : '#9c723c'; RR(X, x, y + 1, w, h, 2); X.fill();
      X.fillStyle = snow ? '#f5faff' : '#fff1ce'; RR(X, x, y, w, h - 1, 2); X.fill();
    };
    for (let x = x0 + 14; x < x0 + bw - 18; x += 12) { cb(x, y0 + 1.5, 9.5, 4.2); cb(x, y0 + bh - 5.8, 9.5, 4.2); }
    for (let y = y0 + 14; y < y0 + bh - 18; y += 12) { cb(x0 + 1.5, y, 4.2, 9.5); cb(x0 + bw - 5.8, y, 4.2, 9.5); }
    for (let i = 0; i < 24; i++) { const x = x0 + 8 + r() * (bw - 16), y = r() < 0.5 ? y0 + 6 + r() * 12 : y0 + bh - 6 - r() * 12; X.fillStyle = snow ? 'rgba(130,165,205,.55)' : 'rgba(166,125,68,.5)'; X.beginPath(); X.ellipse(x, y, 1.8 + r(), 1.1, 0, 0, TAU); X.fill(); }
    X.restore();
    X.strokeStyle = snow ? '#7f98bc' : '#966b32'; X.lineWidth = 1.8; RR(X, x0 + 0.9, y0 + 0.9, bw - 1.8, bh - 1.8, 12.5); X.stroke();
    // raised 3D island plaza with cliff thickness + drop shadow
    X.save(); X.shadowColor = snow ? 'rgba(20,40,85,.35)' : 'rgba(40,30,5,.42)'; X.shadowBlur = 10; X.shadowOffsetY = 5;
    X.fillStyle = snow ? '#6f89b2' : '#3a6e22'; RR(X, gx - 4, gy - 2, gw + 8, gh + 9, 9); X.fill(); X.restore();
    // carved border lip around plaza
    const lipG = X.createLinearGradient(0, gy - 4, 0, gy + gh + 6);
    if (snow) { lipG.addColorStop(0, '#eef6ff'); lipG.addColorStop(0.7, '#9db7db'); lipG.addColorStop(1, '#6883ad'); }
    else { lipG.addColorStop(0, '#88d64c'); lipG.addColorStop(0.65, '#4c942c'); lipG.addColorStop(1, '#2e5e1a'); }
    X.fillStyle = lipG; RR(X, gx - 4, gy - 4, gw + 8, gh + 10, 9); X.fill();
    X.strokeStyle = snow ? '#567098' : '#264d14'; X.lineWidth = 1.2; RR(X, gx - 4, gy - 4, gw + 8, gh + 10, 9); X.stroke();
    // 6x3 beveled bright checker tiles
    X.save(); RR(X, gx - 1, gy - 1, gw + 2, gh + 2, 7); X.clip();
    for (let i = 0; i < 18; i++) {
      const c2 = i % 6, rr = (i / 6) | 0, x = gx + c2 * cw, y = gy + rr * ch, dk = (c2 + rr) % 2;
      const tg = X.createLinearGradient(x, y, x, y + ch);
      if (snow) { tg.addColorStop(0, dk ? '#cde1f7' : '#e1effc'); tg.addColorStop(1, dk ? '#b5d0ef' : '#cce0f6'); }
      else { tg.addColorStop(0, dk ? '#89ce4d' : '#9ee05c'); tg.addColorStop(1, dk ? '#72ba3b' : '#86cc49'); }
      X.fillStyle = tg; X.fillRect(x, y, cw + 0.5, ch + 0.5);
      // subtle tile highlight bevel
      X.fillStyle = 'rgba(255,255,255,.16)'; X.fillRect(x + 1, y + 1, cw - 2, 1.5);
    }
    X.globalAlpha = snow ? 0.14 : 0.16; X.globalCompositeOperation = snow ? 'source-over' : 'multiply'; X.fillStyle = pat(X, snow ? IMG.tx_snow : IMG.tx_grass, 0.32); X.fillRect(gx - 1, gy - 1, gw + 2, gh + 2);
    X.globalAlpha = 1; X.globalCompositeOperation = 'source-over';
    // warm center sunlight pool on the plaza
    const pl = X.createRadialGradient(gx + gw * 0.45, gy + gh * 0.4, 8, gx + gw * 0.5, gy + gh * 0.5, gw * 0.65);
    pl.addColorStop(0, snow ? 'rgba(255,255,255,.16)' : 'rgba(255,250,185,.18)'); pl.addColorStop(1, 'rgba(0,0,0,0)');
    X.fillStyle = pl; X.fillRect(gx, gy, gw, gh);
    for (let i = 0; i < 55; i++) {
      const x = gx + 3 + r() * (gw - 6), y = gy + 3 + r() * (gh - 6);
      if (snow) { X.fillStyle = 'rgba(255,255,255,.92)'; X.beginPath(); X.arc(x, y, 0.9, 0, TAU); X.fill(); continue; }
      X.strokeStyle = r() < 0.5 ? 'rgba(56,126,28,.55)' : 'rgba(205,250,140,.65)'; X.lineWidth = 1.1;
      X.beginPath(); X.moveTo(x - 1.5, y + 1.5); X.lineTo(x - 0.5, y - 1.8); X.moveTo(x, y + 1.5); X.lineTo(x + 0.4, y - 2.4); X.moveTo(x + 1.5, y + 1.5); X.lineTo(x + 1.6, y - 1.4); X.stroke();
    }
    if (!snow) for (let i = 0; i < 9; i++) { const x = gx + 6 + r() * (gw - 12), y = gy + 6 + r() * (gh - 12), fc = ['#ffffff', '#ffe45e', '#ffa0cc'][i % 3]; for (let k = 0; k < 5; k++) { const a = k / 5 * TAU; X.fillStyle = fc; X.beginPath(); X.arc(x + Math.cos(a) * 1.4, y + Math.sin(a) * 1.4, 1, 0, TAU); X.fill(); } X.fillStyle = '#e0a020'; X.beginPath(); X.arc(x, y, 0.7, 0, TAU); X.fill(); }
    X.strokeStyle = snow ? 'rgba(110,145,195,.24)' : 'rgba(255,255,255,.2)'; X.lineWidth = 1;
    for (let c2 = 1; c2 < 6; c2++) { X.beginPath(); X.moveTo(gx + c2 * cw, gy); X.lineTo(gx + c2 * cw, gy + gh); X.stroke(); }
    for (let rr = 1; rr < 3; rr++) { X.beginPath(); X.moveTo(gx, gy + rr * ch); X.lineTo(gx + gw, gy + rr * ch); X.stroke(); }
    const topSh = X.createLinearGradient(0, gy, 0, gy + 7); topSh.addColorStop(0, 'rgba(25,55,10,.22)'); topSh.addColorStop(1, 'rgba(25,55,10,0)'); X.fillStyle = topSh; X.fillRect(gx, gy, gw, 7);
    X.restore();
    // decorative corner gold/stone studs on plaza frame
    for (const [sx, sy] of [[gx - 2, gy - 2], [gx + gw + 2, gy - 2], [gx - 2, gy + gh + 2], [gx + gw + 2, gy + gh + 2]]) {
      X.fillStyle = snow ? '#567098' : '#5a3a0a'; X.beginPath(); X.arc(sx, sy, 3.2, 0, TAU); X.fill();
      X.fillStyle = snow ? '#dff4ff' : '#ffd85a'; X.beginPath(); X.arc(sx, sy - 0.3, 2.2, 0, TAU); X.fill();
    }
    for (const [lx, ly] of [[x0 + 7, y0 + 16], [x0 + bw - 7, y0 + 16], [x0 + 7, y0 + bh - 2], [x0 + bw - 7, y0 + bh - 2]]) { prop(X, 'lantern', lx, ly, 23, lx > x0 + bw / 2); if (snow) snowCap(X, lx + (lx > x0 + bw / 2 ? -3 : 3), ly - 23, 5); }
    if (!B.me) { X.fillStyle = 'rgba(16,24,48,.07)'; RR(X, x0, y0, bw, bh, 13); X.fill(); }
  }
  function board2d(X, B, r, snow) {
    const { x0, y0, bw, bh, gx, gy, gw, gh, cw, ch } = B;
    X.save(); X.shadowColor = 'rgba(0,0,0,.4)'; X.shadowBlur = 14; X.shadowOffsetY = 6; X.fillStyle = snow ? '#5a6478' : '#6b5232'; RR(X, x0, y0, bw, bh, 12); X.fill(); X.restore();
    // road ring of cobbles, darker towards both edges (it sits lower than the grass and the plaza)
    X.save(); RR(X, x0 + 1.5, y0 + 1.5, bw - 3, bh - 3, 11); X.rect(gx + gw + 6, gy - 6, -(gw + 12), gh + 12); X.clip('evenodd');
    X.fillStyle = pat(X, snow ? IMG.tx_icecob : IMG.tx_cobble, 0.26); X.fillRect(x0, y0, bw, bh);
    // owner 2026-11-29 "ปรับสนามให้สวยๆ หน่อย": the grey road becomes warm sandstone (meadow) / pale ice (snow)
    X.globalCompositeOperation = 'multiply'; X.fillStyle = snow ? '#dde9f7' : '#e8c48e'; X.fillRect(x0, y0, bw, bh);
    X.globalCompositeOperation = 'soft-light'; X.fillStyle = snow ? 'rgba(255,255,255,.45)' : 'rgba(255,214,150,.55)'; X.fillRect(x0, y0, bw, bh);
    X.globalCompositeOperation = 'source-over';
    { // the worn track in the middle of the ring (the monsters' path): smoother, lighter, with two faint ruts
      const ix0 = gx - 6, iy0 = gy - 6, ix1 = gx + gw + 6, iy1 = gy + gh + 6, rw = Math.min(ix0 - x0, iy0 - y0), px0 = (x0 + ix0) / 2, py0 = (y0 + iy0) / 2, px1 = (x0 + bw + ix1) / 2, py1 = (y0 + bh + iy1) / 2;
      X.lineJoin = 'round'; X.strokeStyle = snow ? 'rgba(255,255,255,.22)' : 'rgba(255,236,196,.20)'; X.lineWidth = rw * 0.55; RR(X, px0, py0, px1 - px0, py1 - py0, 8); X.stroke();
      X.strokeStyle = snow ? 'rgba(70,100,140,.14)' : 'rgba(90,55,20,.16)'; X.lineWidth = 1.1;
      for (const o of [-rw * 0.17, rw * 0.17]) { RR(X, px0 + o, py0 + o, px1 - px0 - 2 * o, py1 - py0 - 2 * o, 8); X.stroke(); }
    }
    const rg = X.createLinearGradient(0, y0, 0, y0 + bh); rg.addColorStop(0, 'rgba(255,240,210,.14)'); rg.addColorStop(1, 'rgba(40,20,0,.14)'); X.fillStyle = rg; X.fillRect(x0, y0, bw, bh);
    for (let k = 0; k < 6; k++) { const a = 0.07 * (6 - k) / 6; X.strokeStyle = 'rgba(20,10,0,' + a.toFixed(3) + ')'; X.lineWidth = 2; RR(X, x0 + 2 + k * 1.6, y0 + 2 + k * 1.6, bw - 4 - k * 3.2, bh - 4 - k * 3.2, 10); X.stroke(); X.strokeRect(gx - 6 - k * 1.6, gy - 6 - k * 1.6, gw + 12 + k * 3.2, gh + 12 + k * 3.2); }
    { // curb stones along the outer edge: a row of rounded blocks with a lit top and a dark foot
      const cb = (x, y, w, h) => { X.fillStyle = snow ? '#6c7a92' : '#6a4c2a'; RR(X, x, y + 0.8, w, h, 1.6); X.fill(); const g2 = X.createLinearGradient(0, y, 0, y + h); g2.addColorStop(0, snow ? '#f4f8ff' : '#f3dcb2'); g2.addColorStop(1, snow ? '#b9c8dc' : '#c79d68'); X.fillStyle = g2; RR(X, x, y, w, h - 0.8, 1.6); X.fill(); };
      for (let x = x0 + 13; x < x0 + bw - 16; x += 9.5) { cb(x, y0 + 1.6, 8, 4.6); cb(x, y0 + bh - 6.2, 8, 4.6); }
      for (let y = y0 + 13; y < y0 + bh - 16; y += 9.5) { cb(x0 + 1.6, y, 4.6, 8); cb(x0 + bw - 6.2, y, 4.6, 8); }
      if (!snow) for (let i = 0; i < 34; i++) {
        const t = r(), side = r() * 4 | 0, x = side < 2 ? x0 + 14 + t * (bw - 28) : side === 2 ? x0 + 4 : x0 + bw - 4, y = side === 0 ? y0 + 6.5 : side === 1 ? y0 + bh - 7 : y0 + 14 + t * (bh - 28);
        X.fillStyle = r() < 0.5 ? '#4f9a3c' : '#6fbf4a'; X.beginPath(); X.ellipse(x, y, 2.4, 1.3, 0, 0, TAU); X.fill();
        if (r() < 0.45) { const fc = ['#ffffff', '#ffe066', '#ff9ac8', '#b8a0ff'][r() * 4 | 0]; for (let k = 0; k < 5; k++) { const a = k / 5 * TAU; X.fillStyle = fc; X.beginPath(); X.arc(x + Math.cos(a) * 1.1, y - 1 + Math.sin(a) * 1.1, 0.8, 0, TAU); X.fill(); } X.fillStyle = '#e0a020'; X.beginPath(); X.arc(x, y - 1, 0.55, 0, TAU); X.fill(); }
      }
    }
    if (snow) { // drifts along both edges
      X.fillStyle = '#ffffff';
      for (let x = x0 + 6; x < x0 + bw - 6; x += 5) { X.beginPath(); X.ellipse(x, y0 + 3, 4, 2 + Math.sin(x * 0.7) * 1.2, 0, 0, TAU); X.fill(); X.beginPath(); X.ellipse(x, y0 + bh - 3, 4, 2 + Math.cos(x * 0.6) * 1.2, 0, 0, TAU); X.fill(); }
      for (let y = y0 + 6; y < y0 + bh - 6; y += 5) { X.beginPath(); X.ellipse(x0 + 3, y, 2 + Math.sin(y) * 1, 4, 0, 0, TAU); X.fill(); X.beginPath(); X.ellipse(x0 + bw - 3, y, 2 + Math.cos(y) * 1, 4, 0, 0, TAU); X.fill(); }
      for (let i = 0; i < 26; i++) { X.globalAlpha = 0.85; X.beginPath(); X.ellipse(x0 + r() * bw, y0 + r() * bh, 2 + r() * 4, 1 + r() * 2, 0, 0, TAU); X.fill(); } X.globalAlpha = 1;
    } else for (let i = 0; i < 18; i++) { const x = x0 + 8 + r() * (bw - 16), y = r() < 0.5 ? y0 + 6 + r() * 14 : y0 + bh - 6 - r() * 14; X.fillStyle = 'rgba(30,24,16,.35)'; X.beginPath(); X.ellipse(x, y + 1, 2.2, 1.2, 0, 0, TAU); X.fill(); X.fillStyle = '#b9ab92'; X.beginPath(); X.ellipse(x, y, 2, 1.2, 0, 0, TAU); X.fill(); }   // loose pebbles
    X.restore();
    // grass (or snow) hanging over the outer edge of the road
    if (!snow) { X.save(); RR(X, x0 - 4, y0 - 4, bw + 8, bh + 8, 14); X.clip();
      for (let k = 0; k < (bw + bh) * 2 / 4; k++) { const d = k * 4 + r() * 2, side = d < bw ? 0 : d < bw + bh ? 1 : d < 2 * bw + bh ? 2 : 3, t = side === 0 ? d : side === 1 ? d - bw : side === 2 ? d - bw - bh : d - 2 * bw - bh;
        const x = side === 0 ? x0 + t : side === 1 ? x0 + bw : side === 2 ? x0 + bw - t : x0, y = side === 0 ? y0 : side === 1 ? y0 + t : side === 2 ? y0 + bh : y0 + bh - t;
        const nx = side === 1 ? -1 : side === 3 ? 1 : 0, ny = side === 0 ? 1 : side === 2 ? -1 : 0, L = 2 + r() * 3.5;
        X.strokeStyle = r() < 0.5 ? '#4f9a3c' : '#69b84a'; X.lineWidth = 1.3; X.beginPath(); X.moveTo(x - nx, y - ny); X.lineTo(x + nx * L + (r() - 0.5) * 2, y + ny * L + (r() - 0.5) * 2); X.stroke(); }
      X.restore(); }
    X.strokeStyle = snow ? '#3c4456' : '#4a3418'; X.lineWidth = 1.6; RR(X, x0 + 0.8, y0 + 0.8, bw - 1.6, bh - 1.6, 11.5); X.stroke();
    // raised plaza: carved frame with a gold trim and corner studs
    X.save(); X.shadowColor = 'rgba(0,0,0,.45)'; X.shadowBlur = 8; X.shadowOffsetY = 4;
    const fg = X.createLinearGradient(0, gy - 6, 0, gy + gh + 6); fg.addColorStop(0, snow ? '#5a3a22' : '#8a6a46'); fg.addColorStop(1, snow ? '#2c1a10' : '#3e2c1a');   // meadow: warm carved wood-stone like the snow map's frame
    X.fillStyle = fg; RR(X, gx - 6, gy - 6, gw + 12, gh + 12, 8); X.fill(); X.restore();
    X.strokeStyle = '#1a1208'; X.lineWidth = 1.2; RR(X, gx - 6, gy - 6, gw + 12, gh + 12, 8); X.stroke();
    X.strokeStyle = '#e8b84a'; X.lineWidth = 1.4; RR(X, gx - 3.5, gy - 3.5, gw + 7, gh + 7, 6); X.stroke();
    X.strokeStyle = 'rgba(255,240,190,.6)'; X.lineWidth = 0.6; RR(X, gx - 4.2, gy - 4.2, gw + 8.4, gh + 8.4, 6.5); X.stroke();
    for (const [sx, sy] of [[gx - 3.5, gy - 3.5], [gx + gw + 3.5, gy - 3.5], [gx - 3.5, gy + gh + 3.5], [gx + gw + 3.5, gy + gh + 3.5]]) { X.fillStyle = '#5a3a08'; X.beginPath(); X.arc(sx, sy, 3.6, 0, TAU); X.fill(); X.fillStyle = '#ffd25a'; X.beginPath(); X.arc(sx, sy, 2.6, 0, TAU); X.fill(); X.fillStyle = '#fff4c0'; X.beginPath(); X.arc(sx - 0.8, sy - 0.8, 0.9, 0, TAU); X.fill(); }
    X.fillStyle = '#1e1a16'; X.fillRect(gx, gy, gw, gh);   // grout between the tiles
    const t16 = IMG[snow ? 'tiles16_snow' : 'tiles16_stone'], tile = IMG[snow ? 'tile_snowwood' : 'tile_stone'];   // 16 different sculpted slabs (owner's reference look) win over the single tile
    for (let i = 0; i < 18; i++) {
      const c2 = i % 6, rr = (i / 6) | 0, x = gx + c2 * cw + 1, y = gy + rr * ch + 1, w = cw - 2, h = ch - 2;
      if (t16) { const v = (i * 7 + (B.me ? 3 : 11)) % 16, tw = t16.width / 4; X.drawImage(t16, (v % 4) * tw, ((v / 4) | 0) * tw, tw, tw, x, y, w, h);
        const sh = X.createLinearGradient(0, y, 0, y + h); sh.addColorStop(0, 'rgba(255,250,235,.06)'); sh.addColorStop(1, 'rgba(20,10,0,.16)'); X.fillStyle = sh; X.fillRect(x, y, w, h);
        const lv = ((i * 37 + (B.me ? 5 : 9)) % 7) / 6;
        X.fillStyle = lv > 0.5 ? 'rgba(255,244,220,' + (0.09 * (lv - 0.5) * 2).toFixed(3) + ')' : 'rgba(30,20,10,' + (0.09 * (0.5 - lv) * 2).toFixed(3) + ')'; X.fillRect(x, y, w, h);
        if ((i * 5 + (B.me ? 1 : 2)) % 3 === 0) {
          if (!snow) { const cx2 = (i & 1) ? x + 2 : x + w - 2, cy2 = (i & 2) ? y + h - 2 : y + 2;
            for (let k = 0; k < 6; k++) { X.fillStyle = k % 2 ? 'rgba(92,150,60,.55)' : 'rgba(120,176,74,.5)'; X.beginPath(); X.ellipse(cx2 + (r() - 0.5) * 9, cy2 + (r() - 0.5) * 7, 1.6 + r() * 2.2, 1 + r() * 1.4, 0, 0, TAU); X.fill(); } }
          else { X.fillStyle = 'rgba(255,255,255,.9)'; X.beginPath(); X.ellipse((i & 1) ? x + 6 : x + w - 6, y + 2, 6, 2.2, 0, 0, TAU); X.fill(); }
        }
        continue; }
      if (tile) {   // the painted Gemini tile, turned 0 / 180 degrees (and mirrored) so the moss and cracks do not repeat
        const turn = (i * 7 + rr) % 4; X.save(); X.translate(x + w / 2, y + h / 2); if (turn & 1) X.rotate(Math.PI); if (turn & 2) X.scale(-1, 1);
        X.drawImage(tile, -w / 2, -h / 2, w, h); X.restore();
        const sh = X.createLinearGradient(0, y, 0, y + h); sh.addColorStop(0, 'rgba(255,250,235,.10)'); sh.addColorStop(0.6, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(20,10,0,.18)'); X.fillStyle = sh; X.fillRect(x, y, w, h);
        continue;
      }
      if (snow) {
        X.save(); RR(X, x, y, w, h, 5); X.clip(); X.fillStyle = pat(X, IMG.tx_planks, 0.18, i * 23, i * 7); X.fillRect(x, y, w, h);
        const sg = X.createLinearGradient(0, y, 0, y + h); sg.addColorStop(0, 'rgba(255,230,190,.18)'); sg.addColorStop(1, 'rgba(40,20,0,.25)'); X.fillStyle = sg; X.fillRect(x, y, w, h);
        X.fillStyle = 'rgba(255,255,255,.95)'; const sx = r() < 0.5 ? x : x + w - 12; X.beginPath(); X.ellipse(sx + 6, y + 1, 7, 2.6, 0, 0, TAU); X.fill(); X.restore();
      } else {
        const t = r(), sg = X.createLinearGradient(0, y, 0, y + h); sg.addColorStop(0, t < 0.5 ? '#d5dee5' : '#cfd9e1'); sg.addColorStop(1, t < 0.5 ? '#a9b6c1' : '#a3b1bc');
        X.fillStyle = sg; RR(X, x, y, w, h, 5); X.fill();
      }
    }
    // warm light across the plaza from the top-left, a soft shade at the bottom-right
    X.globalCompositeOperation = 'multiply'; X.fillStyle = snow ? '#eef4ff' : '#f6e8cf'; X.fillRect(gx, gy, gw, gh); X.globalCompositeOperation = 'source-over';   // warmer stone (meadow) / cool stone (snow)
    const lgt = X.createLinearGradient(gx, gy, gx + gw, gy + gh); lgt.addColorStop(0, 'rgba(255,236,190,.14)'); lgt.addColorStop(1, 'rgba(10,10,30,.14)'); X.fillStyle = lgt; X.fillRect(gx, gy, gw, gh);
    const pool = X.createRadialGradient(gx + gw / 2, gy + gh / 2, 4, gx + gw / 2, gy + gh / 2, gw * 0.6); pool.addColorStop(0, snow ? 'rgba(255,255,255,.10)' : 'rgba(255,230,170,.12)'); pool.addColorStop(1, 'rgba(0,0,0,0)'); X.fillStyle = pool; X.fillRect(gx, gy, gw, gh);   // a soft light pool in the middle
    // corner lanterns
    for (const [lx, ly] of [[x0 + 7, y0 + 16], [x0 + bw - 7, y0 + 16], [x0 + 7, y0 + bh - 2], [x0 + bw - 7, y0 + bh - 2]]) { prop(X, 'lantern', lx, ly, 22, lx > x0 + bw / 2); if (snow) snowCap(X, lx + (lx > x0 + bw / 2 ? -3 : 3), ly - 22, 5); }
    if (!B.me) { X.fillStyle = 'rgba(16,24,48,.12)'; RR(X, x0, y0, bw, bh, 12); X.fill(); }
  }
  ambient = function () {
    if (USE3D && window.LPX3D && FIELD !== 'stone' && bgc) {
      bgc = LPX3D.tickLive3D(W, H, N, MAP, G, LY, IMG, riverBand, rnd, VT, bgc);
    }
    const r = rnd(3), snow = MAP.id === 'snow';
    // Gentle diagonal golden-hour sunbeams (meadow) or glacial aurora rays (snow)
    lg.save(); lg.globalCompositeOperation = 'lighter';
    for (let b = 0; b < 3; b++) {
      const pulse = 0.55 + 0.45 * Math.sin(VT * 0.7 + b * 2.1);
      const bx0 = -20 + b * (W * 0.36), bw0 = 42 + b * 10;
      const rg = lg.createLinearGradient(bx0, LY.TB, bx0 + 110, H * 0.68);
      rg.addColorStop(0, snow ? 'rgba(170,235,255,' + (0.075 * pulse).toFixed(3) + ')' : 'rgba(255,242,175,' + (0.085 * pulse).toFixed(3) + ')');
      rg.addColorStop(1, 'rgba(255,255,255,0)');
      lg.fillStyle = rg;
      lg.beginPath();
      lg.moveTo(bx0, LY.TB); lg.lineTo(bx0 + bw0, LY.TB);
      lg.lineTo(bx0 + bw0 + 125, H * 0.72); lg.lineTo(bx0 + 105, H * 0.72);
      lg.closePath(); lg.fill();
    }
    lg.restore();

    const rb = riverBand();
    if (rb) {
      const [y0, y1] = rb, mid = (y0 + y1) / 2;
      // Rising waterfall mist puffs at left river cliff (x ~ 22) + warm bridge lantern halos at x = W/2
      lg.save();
      for (let m = 0; m < 5; m++) {
        const ph = (VT * 0.85 + m * 0.2) % 1, al = Math.sin(ph * Math.PI) * 0.42;
        disc(lg, 18 + Math.sin(VT * 2 + m) * 7 + ph * 10, mid + 2 - ph * 12, 4.5 + ph * 5.5, 'rgba(240,252,255,' + al.toFixed(3) + ')', 0.65);
      }
      lg.globalCompositeOperation = 'lighter';
      for (const lx of [W * 0.5 - 21.5, W * 0.5 + 21.5]) {
        const fl = 0.75 + 0.25 * Math.sin(VT * 6.2 + lx);
        const bg2 = lg.createRadialGradient(lx, mid - 5, 1, lx, mid - 5, 16);
        bg2.addColorStop(0, 'rgba(255,228,140,' + (0.52 * fl).toFixed(3) + ')');
        bg2.addColorStop(1, 'rgba(255,160,50,0)');
        lg.fillStyle = bg2; lg.beginPath(); lg.arc(lx, mid - 5, 16, 0, TAU); lg.fill();
      }
      lg.restore();
      for (let i = 0; i < 16; i++) {
        const x = (r() * W + VT * (snow ? 4 : 15) * (i % 2 ? 1 : 0.65)) % W, y = y0 + 4 + r() * (y1 - y0 - 8);
        if ((VT * 3 + i) % 2 > 0.65) { lg.fillStyle = 'rgba(255,255,255,.85)'; RR(lg, x, y, 5 + (i % 3) * 3, 1.3, 0.6); lg.fill(); }
      }
    }

    for (const B of G.boards) {
      const { x0, y0, bw, bh, gx, gy, gw, gh } = B; lg.save(); lg.globalCompositeOperation = 'lighter';
      // Subtle arcane rune seal breathing in the center of our battle terrace
      if (B.me) {
        const rp = 0.06 + 0.04 * Math.sin(VT * 2.2), rcx = gx + gw / 2, rcy = gy + gh / 2;
        lg.strokeStyle = snow ? 'rgba(150,230,255,' + rp.toFixed(3) + ')' : 'rgba(255,235,150,' + rp.toFixed(3) + ')';
        lg.lineWidth = 1.2;
        lg.beginPath(); lg.ellipse(rcx, rcy, 34, 17, 0, 0, TAU); lg.stroke();
        lg.setLineDash([5, 5]); lg.lineDashOffset = VT * 6;
        lg.beginPath(); lg.ellipse(rcx, rcy, 26, 13, 0, 0, TAU); lg.stroke();
        lg.setLineDash([]);
      }
      const pts = USE3D ? [[x0 + bw - 6, y0 + 2], [x0 + 6, y0 + bh - 11], [x0 + bw - 6, y0 + bh - 11]] : [[x0 + 7, y0 + 3], [x0 + bw - 7, y0 + 3], [x0 + 7, y0 + bh - 15], [x0 + bw - 7, y0 + bh - 15]];
      pts.forEach(([lx, gy2], j) => {
        const f = 0.75 + 0.25 * Math.sin(VT * 7.3 + j * 1.9) * Math.sin(VT * 3.1 + j), gr2 = lg.createRadialGradient(lx, gy2, 1, lx, gy2, 22 + 3 * f);
        gr2.addColorStop(0, 'rgba(255,224,136,' + (0.62 * f).toFixed(3) + ')'); gr2.addColorStop(0.38, 'rgba(255,168,62,' + (0.22 * f).toFixed(3) + ')'); gr2.addColorStop(1, 'rgba(255,140,40,0)');
        lg.fillStyle = gr2; lg.beginPath(); lg.arc(lx, gy2, 24, 0, TAU); lg.fill();
      });
      if (USE3D) {
        [[gx - 3.8, gy - 10], [gx + gw + 3.8, gy - 10], [gx - 3.8, gy + gh - 3], [gx + gw + 3.8, gy + gh - 3]].forEach(([ox, oy], j) => {
          const p = 0.5 + 0.5 * Math.sin(VT * 4 + j * 1.6);
          disc(lg, ox, oy + Math.sin(VT * 3 + j) * 0.6, 4.8 * p + 1.6, snow ? 'rgba(130,238,255,.42)' : 'rgba(255,232,115,.42)');
        });
      }
      lg.restore();
    }

    // Foreground weather & magical particles: twinkling frost/snowflakes (snow) or glowing fireflies + sakura petals (meadow)
    if (snow) {
      for (let i = 0; i < 72; i++) {
        const sp = 10 + r() * 16, ph = r() * 6.3;
        const x = ((r() * W + Math.sin(VT * 0.9 + ph) * 9 + VT * 4) % (W + 10) + W + 10) % (W + 10) - 5;
        const y = (r() * H + VT * sp) % H;
        if (i % 9 === 0) {
          const tw = 0.4 + 0.6 * Math.abs(Math.sin(VT * 3.5 + i));
          lg.save(); lg.globalAlpha = tw * 0.9; lg.strokeStyle = '#e8fbff'; lg.lineWidth = 1;
          lg.beginPath(); lg.moveTo(x - 2.4, y); lg.lineTo(x + 2.4, y); lg.moveTo(x, y - 2.4); lg.lineTo(x, y + 2.4); lg.stroke();
          lg.restore();
        } else {
          disc(lg, x, y, i % 4 === 0 ? 1.55 : 0.9, 'rgba(255,255,255,.94)');
        }
      }
    } else {
      for (let i = 0; i < 28; i++) {
        const sp = 6 + r() * 10, x = ((r() * W + VT * sp) % (W + 20)) - 10, y = ((r() * H + VT * sp * 0.58 + Math.sin(VT * 1.3 + i) * 7) % H);
        if (i % 3 === 0) {
          const pulse = 0.5 + 0.5 * Math.sin(VT * 4.2 + i * 1.7);
          lg.save(); lg.globalCompositeOperation = 'lighter';
          disc(lg, x, y, 4.2 * pulse + 1, 'rgba(255,238,120,' + (0.28 * pulse).toFixed(3) + ')');
          disc(lg, x, y, 1.3, 'rgba(255,252,190,' + (0.55 + 0.45 * pulse).toFixed(3) + ')');
          lg.restore();
        } else {
          lg.save(); lg.translate(x, y); lg.rotate(VT * 2.1 + i);
          ell(lg, 0, 0, 2.5, 1.15, i % 2 ? '#ff9ec8' : '#ffe6f2');
          lg.restore();
        }
      }
    }

    // Dramatic pulsing red vignette when our boss is alive
    const A0 = G.boards[0];
    if (A0 && A0.boss && !A0.boss.dead && UI.scr === 'game') {
      const p = 0.12 + 0.08 * Math.sin(VT * 4.5);
      const bv = lg.createRadialGradient(W / 2, H * 0.45, W * 0.25, W / 2, H * 0.45, H * 0.65);
      bv.addColorStop(0, 'rgba(255,30,60,0)'); bv.addColorStop(1, 'rgba(220,20,55,' + p.toFixed(3) + ')');
      lg.fillStyle = bv; lg.fillRect(0, LY.TB, W, LY.bpY - LY.TB);
    }
  };

  // ---------- a skill: the character powers up with elemental GIF VFX + aura ----------
  const UCOL = { rabbit: '#ffffff', fox: '#ffd84a', otter: '#ff8a2a', hedgehog: '#ffb860', raccoon: '#d070ff', deer: '#7dff6a', boar: '#ffb04a', owl: '#6fb8ff',
    gecko: '#9dff3a', crow: '#c46bff', snowleopard: '#a8f0ff', crab: '#ff6a5a', eagle: '#8fe8ff', mantis: '#7dff4a', panda: '#ff7ad8', shark: '#4fc8ff', bear: '#ff9a3a',
    rhino: '#ffe08a', whitetiger: '#ff4a6a', fennec: '#ffd04a', dragon: '#ff5a2a', phoenix: '#ffb02a', monkey: '#ffd84a', elephant: '#c8d8ff', kitsune: '#5ab8ff', turtle: '#ffe86a' };
  const UCAST = {
    rabbit: 'cast_blade', mantis: 'cast_blade', whitetiger: 'cast_blade',
    dragon: 'cast_fire', phoenix: 'cast_fire', otter: 'cast_fire',
    eagle: 'cast_ice', snowleopard: 'cast_ice',
    shark: 'cast_water', crab: 'cast_water',
    deer: 'cast_nature', gecko: 'cast_nature', raccoon: 'cast_nature', panda: 'cast_nature',
    boar: 'cast_earth', hedgehog: 'cast_earth', bear: 'cast_earth', rhino: 'cast_earth', elephant: 'cast_earth',
    owl: 'cast_arcane', crow: 'cast_arcane', kitsune: 'cast_arcane',
    fox: 'cast_holy', fennec: 'cast_holy', monkey: 'cast_holy', turtle: 'cast_holy',
  };
  function drawCharGif(key, x, y, k, s, al = 1) {
    const sk = P2D.fxswap && P2D.fxswap[key];
    if (!sk || !IMG['fx2_' + sk] || !P2D.fx[sk]) return false;
    const F = P2D.fx[sk], im = IMG['fx2_' + sk], add = IMG['fxa_' + sk], fi = Math.min(F.n - 1, Math.floor(clamp(k, 0, 0.999) * F.n));
    lg.save(); lg.globalAlpha = al;
    lg.drawImage(im, fi * F.sz, 0, F.sz, F.sz, x - s / 2, y - s / 2, s, s);
    if (add) { lg.globalCompositeOperation = 'lighter'; lg.globalAlpha = 0.52 * al; lg.drawImage(add, fi * F.sz, 0, F.sz, F.sz, x - s / 2, y - s / 2, s, s); }
    lg.restore();
    return true;
  }
  function powerBack(u, x, y) {   // behind the body: elemental GIF cast aura + ring opening from the feet
    const T = u.castD || 0.5, k = Math.min(1, Math.max(0, 1 - u.castT / T)), col = UCOL[u.k] || '#ffffff', big = T >= 0.6, a = Math.sin(Math.min(1, k * 1.4) * Math.PI);
    const hasGif = drawCharGif(UCAST[u.k], x, y - 19, k, (big ? 94 : 72), 0.92);
    lg.save(); lg.globalCompositeOperation = 'lighter';
    if (!hasGif) {
      const r = (big ? 34 : 24) * (0.7 + 0.5 * k), gr = lg.createRadialGradient(x, y - 20, 2, x, y - 20, r);
      gr.addColorStop(0, col + 'cc'); gr.addColorStop(0.45, col + Math.round(110 * a).toString(16).padStart(2, '0')); gr.addColorStop(1, col + '00');
      lg.globalAlpha = a; lg.fillStyle = gr; lg.beginPath(); lg.ellipse(x, y - 20, r * 0.8, r, 0, 0, TAU); lg.fill();
    }
    lg.globalAlpha = 1 - k; lg.strokeStyle = col; lg.lineWidth = 2.4 * (1 - k) + 0.6;
    lg.beginPath(); lg.ellipse(x, y + 1, 6 + (big ? 26 : 18) * k, (6 + (big ? 26 : 18) * k) * 0.38, 0, 0, TAU); lg.stroke();
    lg.restore();
  }
  function powerFront(u, x, y) {  // over the body: rising sparks + speed streaks, subtle additive rim of the cast GIF
    const T = u.castD || 0.5, k = Math.min(1, Math.max(0, 1 - u.castT / T)), col = UCOL[u.k] || '#ffffff';
    const sk = P2D.fxswap && P2D.fxswap[UCAST[u.k]];
    if (sk && IMG['fxa_' + sk] && P2D.fx[sk]) {
      const F = P2D.fx[sk], fi = Math.min(F.n - 1, Math.floor(clamp(k, 0, 0.999) * F.n)), s = T >= 0.6 ? 90 : 68;
      lg.save(); lg.globalCompositeOperation = 'lighter'; lg.globalAlpha = 0.28 * (1 - k * 0.5);
      lg.drawImage(IMG['fxa_' + sk], fi * F.sz, 0, F.sz, F.sz, x - s / 2, y - 19 - s / 2, s, s);
      lg.restore();
    }
    lg.save(); lg.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 9; i++) { const ph = (i * 0.137 + k * 1.3) % 1, sx = x + Math.sin(i * 2.4 + u.id) * 11, sy = y - 4 - ph * 46; lg.globalAlpha = (1 - ph) * (1 - k * 0.6); lg.strokeStyle = i % 3 ? col : '#ffffff'; lg.lineWidth = 1.3; lg.beginPath(); lg.moveTo(sx, sy); lg.lineTo(sx, sy + 5 + 4 * (1 - ph)); lg.stroke(); }
    lg.restore();
  }

  // ---------- units: the owner's pictures moved by code ----------
  function unitPose(u) {
    const t = VT * 2.3 + u.id * 0.9; let sx = 1 - 0.012 * Math.sin(t), sy = 1 + 0.026 * Math.sin(t), ox = 0, oy = 0;
    if (u.an >= 0 && u.anDur) {
      const k = u.an / u.anDur, hk = u.hitAt / u.anDur, dir = u.face;
      if (k < hk) { const p = k / hk; sx = 1 + 0.07 * p; sy = 1 - 0.07 * p; ox = -dir * 2.5 * p; }
      else { const p = (k - hk) / Math.max(0.01, 1 - hk), e = Math.sin(Math.min(1, p) * Math.PI); sx = 1 - 0.04 * (1 - p); sy = 1 + 0.07 * (1 - p); ox = dir * (u.d.atk === 'melee' || u.d.atk === 'area' || u.d.atk === 'cone' ? 7 : 3) * e; oy = -2 * e; }
    }
    if (u.sp > 0) { const p = u.sp / 0.35, b = 1 + Math.sin((1 - p) * Math.PI) * 0.25 - p * 0.6; sx *= Math.max(0.2, b); sy *= Math.max(0.2, b); }
    return { sx, sy, ox, oy };
  }
  function drawPic(img, U, x, y, flip, sx, sy, alpha) { const sc = U.sc; lg.save(); if (alpha != null) lg.globalAlpha = alpha; lg.translate(x, y); lg.scale((flip ? -1 : 1) * sx * sc, sy * sc); lg.drawImage(img, -U.fx, -U.fy); lg.restore(); }
  drawUnit = function (B, u) {
    u.dx += (u.x - u.dx) * 0.25; u.dy += (u.y - u.dy) * 0.25;
    if (Math.abs(u.x - u.dx) < 0.3) u.dx = u.x; if (Math.abs(u.y - u.dy) < 0.3) u.dy = u.y;
    if (UI.drag && UI.drag.on && B.me && UI.drag.from === u.cell && !u.ghost) return;
    const U = P2D.units[u.k], x = u.dx, y = u.dy, ps = unitPose(u), flip = (U.face === 'L') === (u.face > 0);
    shadowEll(lg, x, y + 1, 12, 3.5, 0.3);
    const casting = u.castT > 0 && !u.ghost; if (casting) powerBack(u, x, y);
    if (u.tier === 4 && !u.ghost) {
      const cyc = ((VT * 0.75 + u.id * 0.23) % 1);
      if (!drawCharGif('vfx_mythic_aura', x, y - 19, cyc, 74, 0.55)) {
        const a = 0.35 + 0.15 * Math.sin(VT * 3 + u.id), gr = lg.createRadialGradient(x, y - 19, 4, x, y - 19, 26);
        gr.addColorStop(0, 'rgba(255,120,150,' + a + ')'); gr.addColorStop(1, 'rgba(255,80,120,0)'); lg.fillStyle = gr; lg.beginPath(); lg.arc(x, y - 19, 26, 0, TAU); lg.fill();
      }
    }
    const A = atkSheet(u.k), pop = casting ? 1 + 0.12 * Math.sin(Math.min(1, (1 - u.castT / (u.castD || 0.5)) * 2) * Math.PI) : 1;
    const SKL = u.skAn >= 0 && !u.ghost && u.stun <= 0 && !(u.sp > 0) ? sklSheet(u.k) : null;
    if (SKL) { drawSkill(SKL, u, x, y, flip); if (u.skAn < 0.1) { lg.save(); lg.globalCompositeOperation = 'lighter'; lg.globalAlpha = 0.5 * (1 - u.skAn / 0.1); drawSkill(SKL, u, x, y, flip); lg.restore(); } }   // GPT skill move: the cast comes out of the character
    else if (A && !u.ghost && u.stun <= 0 && !(u.sp > 0)) { drawFrame(A, u, x, y, flip, pop); if (casting && u.castT > (u.castD || 0.5) - 0.12) { lg.save(); lg.globalCompositeOperation = 'lighter'; lg.globalAlpha = 0.6; drawFrame(A, u, x, y, flip, pop); lg.restore(); } }   // drawn frames (Codex sheet); a skill = pop + a bright flash
    else { const img = u.ghost ? IMG['ug2_' + u.k] : u.stun > 0 ? IMG['ud2_' + u.k] : IMG['u2_' + u.k];
      drawPic(img, U, x + ps.ox, y + ps.oy, flip, ps.sx, ps.sy, u.ghost ? 0.78 + 0.12 * Math.sin(VT * 8) : null); }
    if (u.sp > 0) drawPic(IMG['uw2_' + u.k], U, x + ps.ox, y + ps.oy, flip, ps.sx, ps.sy, Math.min(1, u.sp / 0.3));
    if (u.ghost) return;
    if (casting) powerFront(u, x, y);
    if (u.stun > 0) drawFx({ fx: 'pvfx:status/stun-stars', x, y: y - U.h * U.sc - 2, t: VT, loopFx: 1 });
    if (u.k === 'bear' && u.bf.dm > 1.2) drawFx({ fx: 'pvfx:status/burning-aura', x, y: y + 2, t: VT, loopFx: 1, alpha: 0.7 });
    const bar = (yy, k, c1, c2) => { lg.fillStyle = 'rgba(8,10,22,.85)'; RR(lg, x - 9, yy, 18, 4, 2); lg.fill(); if (k > 0) { lg.fillStyle = c1; RR(lg, x - 8, yy + 1, 16 * k, 2, 1); lg.fill(); lg.fillStyle = c2; RR(lg, x - 8, yy + 1, 16 * k, 1, 0.5); lg.fill(); } };
    if (u.d.sk.some(s => s.t === 'M')) bar(y + 3, u.mana / 100, '#3d9cff', '#cfe8ff');
    if (u.d.ult) { const k = 1 - Math.max(0, u.ult) / u.d.ult; bar(y + 7.5, k, k > 0.97 && ((VT * 8) | 0) % 2 ? '#ffffff' : '#ff8a2a', '#ffe0a0'); }
  };
  // drawn attack frames: loaded the first time the unit shows up
  const ATK = {};
  function atkSheet(k) {
    const A = P2D.units[k].atk; if (!A) return null;
    if (ATK[k] === undefined) { ATK[k] = null; loadImg(artV(A.img)).then(i => { ATK[k] = i; }).catch(() => { }); }
    return ATK[k] ? A : null;
  }
  // drawn SKILL moves (GPT sheets, owner 2026-11-29 "อยากให้มีสกิลออกจากตัวละคร"): loaded the first time, 16 frames over SKA s
  const SKS = {};
  function sklSheet(k) {
    const A = P2D.units[k] && P2D.units[k].skl; if (!A) return null;
    if (SKS[k] === undefined) { SKS[k] = null; loadImg(artV(A.img)).then(i => { SKS[k] = i; }).catch(() => { }); }
    return SKS[k] ? A : null;
  }
  function drawSkill(A, u, x, y, flip) {
    const f = A.f[Math.min(A.f.length - 1, Math.floor(u.skAn / SKA * A.f.length))], c = A.cell, sc = A.sc, im = SKS[u.k];
    lg.save(); lg.translate(x, y); lg.scale((flip ? -1 : 1) * sc, sc); lg.drawImage(im, ((f - 1) % 4) * c, ((f - 1) >> 2) * c, c, c, -A.fx, -A.fy, c, c); lg.restore();
  }
  function frameOf(A, an, anDur, id) {
    if (an >= 0 && anDur) { const af = A.f.filter(n => n >= 4); return af[Math.min(af.length - 1, Math.floor(an / anDur * af.length))]; }
    const idl = A.f.filter(n => n <= 3), seq = idl.length >= 3 ? [idl[0], idl[1], idl[2], idl[1]] : idl; return seq[Math.floor(VT * 5 + id * 0.7) % seq.length];
  }
  function drawFrame(A, u, x, y, flip, scl = 1) {
    const va = u.an < 0 && u.vAn >= 0, f = frameOf(A, va ? u.vAn : u.an, va ? 0.5 : u.anDur, u.id), c = A.cell, sc = A.sc * scl, im = ATK[u.k];
    lg.save(); lg.translate(x, y); lg.scale((flip ? -1 : 1) * sc, sc); lg.drawImage(im, ((f - 1) % 4) * c, ((f - 1) >> 2) * c, c, c, -A.fx, -A.fy, c, c); lg.restore();
  }
  dragGhost = function () {
    const d = UI.drag; if (!d || !d.on) return; const A = G.boards[0], c = A.cells[d.from]; if (!c || !c.k) return; const U = P2D.units[c.k];
    c.us.forEach((u, j) => { const o = SLOTS[c.us.length - 1][j]; drawPic(IMG['u2_' + c.k], U, d.x + o[0], d.y + 18 + o[1], U.face !== 'L', 1.08, 1.08, 0.88); });
  };
  unitCard = function (k, x, y) { const U = P2D.units[k], im = IMG['u2_' + k], s = Math.min(52 / U.w, 54 / U.h); lg.drawImage(im, x + 26 - U.fx * s, y + 54 - U.fy * s, U.w * s, U.h * s); };
  head = function (k, x, y, dim) { const U = P2D.units[k], im = IMG['u2_' + k], cut = U.h * 0.56, s = 26 / cut; lg.save(); if (dim) lg.globalAlpha = 0.35; RR(lg, x, y, 30, 26, 4); lg.clip(); lg.drawImage(im, 0, 0, U.w, cut, x + 15 - U.fx * s, y, U.w * s, 26); lg.restore(); };
  paradeUnit = function (k, x, y, i) {
    const U = P2D.units[k], cyc = (VT * 1.1 + i * 0.37) % 2.4, fake = { id: i, face: -1, d: UD[k], sp: 0, an: cyc < 0.7 ? cyc : -1, anDur: 0.7, hitAt: 0.32 };
    shadowEll(lg, x, y + 1, 14, 4, 0.3);
    const A = atkSheet(k); if (A) { fake.k = k; fake.an = cyc < 0.8 ? cyc : -1; fake.anDur = 0.8; drawFrame(A, fake, x, y, false, 1.12); return; }
    const ps = unitPose(fake); drawPic(IMG['u2_' + k], U, x + ps.ox, y + ps.oy, false, ps.sx * 1.12, ps.sy * 1.12);
  };

  // ---------- monsters ----------
  drawMob = function (B, m) {
    const S = m.sp, img = IMG['m2_' + m.k]; if (!img) return;
    const x = m.x, y = m.y, f = m.stun > 0 ? 0 : Math.floor(m.at * (m.slowT > 0 ? 4.5 : 7.5)) % S.n, flip = m.face > 0;
    let sc = S.sc, a = 1, rot = 0, by = S.fly ? -6 + Math.sin(m.at * 5) * 2 : -Math.abs(Math.sin(m.at * 7.5)) * 1.2;
    if (m.dead) { const k = m.dy / 0.6; a = 1 - k; sc *= 1 - 0.35 * k; rot = (flip ? 1 : -1) * k * 0.9; by -= k * 6; }
    if (!m.dead) shadowEll(lg, x, y + 1, Math.max(6, S.hgt * 0.34), Math.max(2, S.hgt * 0.1), 0.28);
    if (m.boss && !m.dead) {
      const p = 0.5 + 0.5 * Math.sin(VT * 5);
      lg.save();
      const bg = lg.createRadialGradient(x, y + 1, 4, x, y + 1, 34);
      bg.addColorStop(0, 'rgba(255,40,75,' + (0.38 + 0.2 * p).toFixed(3) + ')'); bg.addColorStop(1, 'rgba(255,40,75,0)');
      lg.fillStyle = bg; lg.beginPath(); lg.ellipse(x, y + 1, 34, 12, 0, 0, TAU); lg.fill();
      lg.strokeStyle = 'rgba(255,80,105,' + (0.65 + 0.3 * p).toFixed(3) + ')'; lg.lineWidth = 2.2;
      lg.beginPath(); lg.ellipse(x, y + 1, 30, 10, 0, 0, TAU); lg.stroke();
      lg.setLineDash([6, 5]); lg.lineDashOffset = -VT * 18; lg.strokeStyle = 'rgba(255,215,120,.8)'; lg.lineWidth = 1.4;
      lg.beginPath(); lg.ellipse(x, y + 1, 24, 8, 0, 0, TAU); lg.stroke();
      lg.restore();
    }
    const draw = (im, al) => { lg.save(); lg.globalAlpha = al; lg.translate(x, y + by); lg.rotate(rot); lg.scale((flip ? -1 : 1) * sc, sc); lg.drawImage(im, f * S.w, 0, S.w, S.h, -S.fx, -S.fy, S.w, S.h); lg.restore(); };
    draw(img, a);
    if (!m.dead && m.stun > 0 && m.cck === 'freeze') draw(IMG['mi2_' + m.k], 1);
    if (!m.dead && m.flash > 0) draw(IMG['mw2_' + m.k], 0.85);
    if (m.dead) {
      if (m.dy < 0.4) {
        const dk = m.dy / 0.4;
        lg.save(); lg.globalAlpha = 1 - dk;
        for (let i = 0; i < 6; i++) {
          const ang = i * 1.05 + m.id, rr = 4 + dk * 18;
          disc(lg, x + Math.cos(ang) * rr, y - S.hgt * 0.4 + Math.sin(ang) * rr * 0.55, 5.5 * (1 - dk * 0.55), i % 2 ? '#ffffff' : '#fff0c8');
        }
        if (dk < 0.45) {
          lg.fillStyle = '#fff9d6'; lg.beginPath();
          for (let i = 0; i < 8; i++) { const ang = i * Math.PI / 4, rr = i % 2 ? 3 : 12 * (1 - dk / 0.45); i ? lg.lineTo(x + Math.cos(ang) * rr, y - S.hgt * 0.4 + Math.sin(ang) * rr) : lg.moveTo(x + Math.cos(ang) * rr, y - S.hgt * 0.4 + Math.sin(ang) * rr); }
          lg.closePath(); lg.fill();
        }
        lg.restore();
      }
      return;
    }
    const top = y - S.hgt - 4 + by;
    if (m.stun > 0 && m.cck !== 'freeze') drawFx({ fx: 'pvfx:status/stun-stars', x, y: top + 8, t: VT, loopFx: 1 });
    if (m.markT > 0) { disc(lg, x, top - 4, 3.2, '#2a0a3a'); disc(lg, x, top - 4, 2.2, '#c070ff'); }
    if (m.poi > 0 && ((VT * 4 + m.id) | 0) % 3 === 0) disc(lg, x + Math.sin(VT * 7 + m.id) * 4, y - S.hgt * 0.6 - ((VT * 20 + m.id * 3) % 8), 1.3, '#9cff5a');
    if (m.burnT > 0 && ((VT * 6 + m.id) | 0) % 2 === 0) disc(lg, x + Math.sin(VT * 9 + m.id) * 5, y - S.hgt * 0.5 - ((VT * 30 + m.id * 5) % 10), 1.2, ((VT * 10) | 0) % 2 ? '#ffb347' : '#ffe14a');
    if (m.hp < m.mhp) {
      const w = m.boss ? 46 : m.elite ? 32 : Math.max(18, Math.min(26, S.hgt * 0.72)), k = Math.max(0, m.hp / m.mhp);
      rbar(x - w / 2 - 1, top - 1, w + 2, m.boss ? 6 : 5, k, m.boss ? '#ff2a5a' : m.elite ? '#ff9a1a' : '#ef3b2d', m.boss ? '#ffb3c6' : m.elite ? '#ffe08a' : '#ffaca0', 'rgba(10,6,14,.9)', '#3a141c');
    }
    if (m.elite) icon('crown', x - 5, top - 11);
  };

  // ---------- shots, swooshes, particles ----------
  function skillOrb(s) {   // a high-tier skill leaving the character: charges in the hand, then flies with a trail
    const ch = s.t < 0 ? 1 + s.t / 0.22 : 1; if (ch <= 0) return;   // the character is still in its cast move: the orb shows only in the last 0.22 s
    const col = UCOL[s.u.k] || '#ffffff', x = s.x, y = s.y, r = 3 + 4 * ch;
    lg.save(); lg.globalCompositeOperation = 'lighter';
    if (s.t >= 0) { const dx = x - s.sx0, dy = y - s.sy0, l = Math.hypot(dx, dy) || 1, n = Math.min(10, l / 6);
      for (let i = 1; i <= n; i++) { const k = i / n; lg.globalAlpha = 0.55 * (1 - k); lg.fillStyle = col; lg.beginPath(); lg.arc(x - dx / l * i * 6, y - dy / l * i * 6, r * (1 - k * 0.6), 0, TAU); lg.fill(); } }
    const gr = lg.createRadialGradient(x, y, 0, x, y, r * 2.6); gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.3, col); gr.addColorStop(1, col + '00');
    lg.globalAlpha = 1; lg.fillStyle = gr; lg.beginPath(); lg.arc(x, y, r * 2.6, 0, TAU); lg.fill();
    for (let i = 0; i < 4; i++) { const a = VT * 9 + i * 1.57; lg.strokeStyle = '#ffffff'; lg.lineWidth = 1; lg.beginPath(); lg.moveTo(x + Math.cos(a) * r * 1.3, y + Math.sin(a) * r * 1.3); lg.lineTo(x + Math.cos(a) * r * 2.4, y + Math.sin(a) * r * 2.4); lg.stroke(); }
    lg.restore();
  }
  drawShot = function (s) {
    if (s.pj === 'skillorb') return skillOrb(s);
    const x = s.x, y = s.y, a = s.ang || 0, cx = Math.cos(a), cy = Math.sin(a), col = PJCOL[s.pj] || '#ffffff';
    const trail = (len, w0, c1, c2 = '#ffffff') => {
      const gr = lg.createLinearGradient(x, y, x - cx * len, y - cy * len);
      gr.addColorStop(0, c1); gr.addColorStop(1, c1.length === 7 ? c1 + '00' : 'rgba(255,255,255,0)');
      lg.save(); lg.lineCap = 'round';
      lg.strokeStyle = gr; lg.lineWidth = w0; lg.beginPath(); lg.moveTo(x, y); lg.lineTo(x - cx * len, y - cy * len); lg.stroke();
      lg.strokeStyle = c2; lg.globalAlpha = 0.7; lg.lineWidth = w0 * 0.4; lg.beginPath(); lg.moveTo(x, y); lg.lineTo(x - cx * len * 0.55, y - cy * len * 0.55); lg.stroke();
      lg.restore();
    };
    const glow = (r, c) => {
      lg.save(); lg.globalCompositeOperation = 'lighter';
      const gr = lg.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, c); gr.addColorStop(1, 'rgba(255,255,255,0)');
      lg.fillStyle = gr; lg.beginPath(); lg.arc(x, y, r, 0, TAU); lg.fill();
      lg.restore();
    };
    switch (s.pj) {
      case 'bolt':
        trail(22, 4.2, '#ffd84a', '#ffffff');
        lg.save(); lg.translate(x, y); lg.rotate(a);
        lg.fillStyle = '#5a2d08'; lg.fillRect(-11, -1.6, 13, 3.2);
        lg.fillStyle = '#ffe98a'; lg.beginPath(); lg.moveTo(5, 0); lg.lineTo(-2, -3.5); lg.lineTo(-1, 0); lg.lineTo(-2, 3.5); lg.closePath(); lg.fill();
        lg.fillStyle = '#ffffff'; lg.beginPath(); lg.moveTo(5, 0); lg.lineTo(0, -1.5); lg.lineTo(0, 1.5); lg.closePath(); lg.fill();
        lg.restore(); break;
      case 'dart':
        trail(18, 3.6, '#7dff3a', '#e6ffaa');
        glow(8, 'rgba(130,255,60,.55)');
        lg.save(); lg.translate(x, y); lg.rotate(a);
        lg.fillStyle = '#144a0c'; lg.beginPath(); lg.moveTo(6, 0); lg.lineTo(-6, -2.6); lg.lineTo(-4, 0); lg.lineTo(-6, 2.6); lg.closePath(); lg.fill();
        lg.fillStyle = '#b8ff5a'; lg.beginPath(); lg.moveTo(5, 0); lg.lineTo(-4, -1.5); lg.lineTo(-4, 1.5); lg.closePath(); lg.fill();
        lg.restore(); break;
      case 'ice':
        trail(24, 5.2, '#5ad6ff', '#ffffff');
        glow(11, 'rgba(120,230,255,.65)');
        lg.save(); lg.translate(x, y); lg.rotate(a);
        lg.fillStyle = '#1a70b8'; lg.beginPath(); lg.moveTo(8, 0); lg.lineTo(-2, -4); lg.lineTo(-8, 0); lg.lineTo(-2, 4); lg.closePath(); lg.fill();
        lg.fillStyle = '#d8fbff'; lg.beginPath(); lg.moveTo(7, 0); lg.lineTo(-1, -2.2); lg.lineTo(-5, 0); lg.lineTo(-1, 2.2); lg.closePath(); lg.fill();
        lg.restore(); break;
      case 'fire':
        trail(26, 7.5, '#ff6a1a', '#fff08a');
        glow(13, 'rgba(255,130,30,.75)');
        disc(lg, x, y, 4.6, '#ff4d1a'); disc(lg, x, y, 3.0, '#ffd23a'); disc(lg, x + cx, y + cy, 1.8, '#ffffff'); break;
      case 'foxfire':
        trail(26, 6.8, '#3d9cff', '#dff4ff');
        glow(13, 'rgba(80,180,255,.78)');
        disc(lg, x, y, 4.4, '#2f7aff'); disc(lg, x, y, 2.8, '#8be6ff'); disc(lg, x, y, 1.5, '#ffffff'); break;
      case 'leaf':
        trail(18, 4.4, '#6dff6a', '#e8ffce');
        lg.save(); lg.translate(x, y); lg.rotate(VT * 16 + s.t * 10);
        lg.fillStyle = '#1e7a28'; lg.beginPath(); lg.ellipse(0, 0, 5.5, 2.8, 0, 0, TAU); lg.fill();
        lg.fillStyle = '#a8ff7a'; lg.beginPath(); lg.ellipse(0, -0.5, 4.2, 1.6, 0, 0, TAU); lg.fill();
        lg.restore(); break;
      case 'page':
        trail(18, 4.2, '#88b8ff', '#ffffff');
        glow(9, 'rgba(130,190,255,.55)');
        lg.save(); lg.translate(x, y); lg.rotate(VT * 14 + s.t * 8);
        lg.fillStyle = '#243a7a'; RR(lg, -4.5, -3.5, 9, 7, 1.5); lg.fill();
        lg.fillStyle = '#f5f8ff'; RR(lg, -3.6, -2.6, 7.2, 5.2, 1); lg.fill();
        lg.fillStyle = '#6da6ff'; lg.fillRect(-2.2, -1, 4.4, 1); lg.fillRect(-2.2, 0.8, 3.2, 0.8);
        lg.restore(); break;
      case 'ring':
        trail(18, 4.5, '#ffd84a', '#fff8cc');
        glow(11, 'rgba(255,216,74,.65)');
        lg.save(); lg.strokeStyle = '#ffbf2e'; lg.lineWidth = 2.6; lg.beginPath(); lg.arc(x, y, 5, 0, TAU); lg.stroke();
        lg.strokeStyle = '#ffffff'; lg.lineWidth = 1.2; lg.beginPath(); lg.arc(x, y, 5, 0, TAU); lg.stroke(); lg.restore(); break;
      case 'bead':
        trail(20, 4.8, '#ffcf3a', '#ffffff');
        glow(11, 'rgba(255,215,70,.72)');
        disc(lg, x, y, 4.2, '#9a5a08'); disc(lg, x, y, 3.2, '#ffe052'); disc(lg, x - 1, y - 1, 1.4, '#ffffff'); break;
      case 'ball':
        trail(16, 5.5, '#ff9a3a', '#fff0b0');
        glow(10, 'rgba(255,150,50,.6)');
        disc(lg, x, y, 4.8, '#14161e'); disc(lg, x, y, 3.8, '#2f3444'); disc(lg, x - 1.3, y - 1.3, 1.4, '#9ca4ba'); break;
      case 'potion':
        trail(16, 4.8, '#7cff4a', '#e4ffc0');
        glow(10, 'rgba(110,255,70,.55)');
        disc(lg, x, y, 4.6, '#143d10'); disc(lg, x, y, 3.6, '#6dff4a'); disc(lg, x - 1.2, y - 1.2, 1.3, '#ffffff'); break;
      case 'gourd':
        trail(16, 4.8, '#f09a42', '#ffe6b8');
        glow(9, 'rgba(255,170,80,.48)');
        disc(lg, x, y + 1.5, 4.2, '#6e3210'); disc(lg, x, y - 2.5, 2.8, '#6e3210'); disc(lg, x, y + 1.5, 3.2, '#f29e3d'); disc(lg, x - 1, y + 0.5, 1.1, '#fff0c8'); break;
      case 'crow': {
        trail(20, 4.4, '#9d4dff', '#e6c8ff');
        const fl = Math.sin(VT * 32) * 3.5;
        disc(lg, x, y, 3.2, '#140822');
        pline(lg, x - 6, y - fl, x, y, '#2e164a', 2.4); pline(lg, x + 6, y - fl, x, y, '#2e164a', 2.4);
        disc(lg, x + cx * 2, y - 0.8, 1, '#ffd84a'); break;
      }
      default:
        trail(20, 4.6, col, '#ffffff'); glow(9, col + 'aa'); disc(lg, x, y, 3.2, col); disc(lg, x, y, 1.5, '#ffffff');
    }
    if (s.lob) { const k = s.k || 0; ell(lg, s.sx + (s.tx - s.sx) * k, s.sy + (s.ty - s.sy) * k + 6, 4.2, 1.8, 'rgba(10,20,30,.32)'); }
  };
  codeFx = function (f) {
    const k = clamp(f.t / f.dur, 0, 1);
    lg.save(); lg.lineCap = 'round';
    if (f.code === 'slash') {
      // anime-style filled tapered crescent smear + impact star
      const r0 = f.s * 1.45, a0 = -Math.PI / 2 - 1.1 * f.dir, a1 = a0 + 2.2 * f.dir * Math.min(1, k * 1.9);
      const al = 1 - Math.max(0, k - 0.38) / 0.62;
      lg.globalAlpha = al;
      lg.save(); lg.globalCompositeOperation = 'lighter';
      lg.strokeStyle = f.col; lg.lineWidth = 8.5 * (1 - k * 0.45);
      lg.beginPath(); lg.ellipse(f.x, f.y, r0, r0 * 0.76, 0, Math.min(a0, a1), Math.max(a0, a1)); lg.stroke();
      lg.restore();
      lg.strokeStyle = f.col; lg.lineWidth = 5.2 * (1 - k * 0.35);
      lg.beginPath(); lg.ellipse(f.x, f.y, r0, r0 * 0.76, 0, Math.min(a0, a1), Math.max(a0, a1)); lg.stroke();
      lg.strokeStyle = '#ffffff'; lg.lineWidth = 2.4 * (1 - k * 0.4);
      lg.beginPath(); lg.ellipse(f.x, f.y, r0 * 1.03, r0 * 0.78, 0, Math.min(a0, a1), Math.max(a0, a1)); lg.stroke();
      if (k < 0.48) {
        const q = 1 - k / 0.48;
        lg.fillStyle = '#ffffff'; lg.beginPath();
        for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, rr = i % 2 ? 2.5 * q : 12 * q; i ? lg.lineTo(f.x + Math.cos(a) * rr, f.y + Math.sin(a) * rr) : lg.moveTo(f.x + Math.cos(a) * rr, f.y + Math.sin(a) * rr); }
        lg.closePath(); lg.fill();
      }
    } else if (f.code === 'crescent') {
      const r = f.r * (0.72 + 0.36 * k), al = 1 - k;
      lg.globalAlpha = al;
      lg.save(); lg.globalCompositeOperation = 'lighter';
      lg.strokeStyle = f.col; lg.lineWidth = 10 * (1 - k * 0.4);
      lg.beginPath(); lg.ellipse(f.x, f.y, r, r * 0.62, 0, f.ang - 1.05, f.ang + 1.05); lg.stroke();
      lg.restore();
      lg.strokeStyle = '#ffffff'; lg.lineWidth = 3 * (1 - k * 0.5);
      lg.beginPath(); lg.ellipse(f.x, f.y, r * 1.02, r * 0.64, 0, f.ang - 1.0, f.ang + 1.0); lg.stroke();
    } else if (f.code === 'streak' || f.code === 'thrust') {
      const e = Math.min(1, k * 3.2), al = 1 - Math.max(0, k - 0.38) / 0.62;
      const tx = f.x + (f.x1 - f.x) * e, ty = f.y + (f.y1 - f.y) * e;
      lg.globalAlpha = al;
      lg.save(); lg.globalCompositeOperation = 'lighter';
      lg.strokeStyle = f.col; lg.lineWidth = (f.code === 'thrust' ? 8 : 5.5) * (1 - k * 0.4);
      lg.beginPath(); lg.moveTo(f.x, f.y); lg.lineTo(tx, ty); lg.stroke();
      lg.restore();
      lg.strokeStyle = '#ffffff'; lg.lineWidth = f.code === 'thrust' ? 2.6 : 1.8;
      lg.beginPath(); lg.moveTo(f.x, f.y); lg.lineTo(tx, ty); lg.stroke();
      disc(lg, tx, ty, (f.code === 'thrust' ? 5 : 3.5) * al, '#ffffff');
    }
    lg.restore();
  };
  drawPart = function (p) {
    const k = p.t / p.T;
    switch (p.code) {
      case 'coin': if (k < 0.85) { lg.globalAlpha = 1 - Math.max(0, k - 0.6) / 0.25; const im = IMG.ic_coin; if (im) lg.drawImage(im, p.x - 4, p.y - 4, 8, 8 * im.height / im.width); lg.globalAlpha = 1; } break;
      case 'ember': disc(lg, p.x, p.y, 1.6 * (1 - k * 0.6), k < 0.3 ? '#ffe14a' : k < 0.7 ? '#ff8a2a' : '#c8401a'); break;
      case 'spark': { lg.fillStyle = p.col; lg.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, rr = i % 2 ? 1.2 : 4.5 * (1 - k * 0.5); lg.lineTo(p.x + Math.cos(a) * rr, p.y + Math.sin(a) * rr); } lg.closePath(); lg.fill(); disc(lg, p.x, p.y, 1, '#ffffff'); break; }
      case 'page': lg.save(); lg.translate(p.x, p.y); lg.rotate(p.t * 9); lg.fillStyle = '#f2f6ff'; lg.fillRect(-2, -1.4, 4, 2.8); lg.fillStyle = '#9fb8ff'; lg.fillRect(-2, 0.4, 4, 0.6); lg.restore(); break;
      case 'leafup': ell(lg, p.x, p.y, 1.8, 1, k < 0.5 ? '#9dff7a' : '#4fd03a'); break;
    }
  };
}
