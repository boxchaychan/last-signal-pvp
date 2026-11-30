// luckypx/fx2d.js: Crisp Cel-Shaded + Additive-Glow Anime Skill, Ultimate & Hit VFX Engine for ศึกสัตว์นำโชค.
// Replaces muddy/cropped video-sheet cutouts and low-res 32px pvfx pixel fallbacks in 2D/3D mode with
// razor-sharp vector + gradient cel-shaded effects (zero square borders, zero chroma-key fringes, zero grey end-frames).
// Pass ?fx=sheet in the URL to view the old sprite sheets; no art files are removed.
'use strict';
(function () {
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

  // Element palettes per unit / skill: [primary, brightCore, darkInk]
  const PAL = {
    rabbit: ['#62c8ff', '#ffffff', '#102848'],
    fox: ['#ffbe2e', '#fff6c0', '#4a2406'],
    otter: ['#ff7a22', '#fff09a', '#3d1406'],
    hedgehog: ['#f0a838', '#fff2b8', '#3d2208'],
    raccoon: ['#9b52ff', '#a8ff68', '#220a3d'],
    deer: ['#56e068', '#e6ffc8', '#0e3d18'],
    boar: ['#ff9428', '#ffe89c', '#421c06'],
    owl: ['#58b4ff', '#e4f6ff', '#142458'],
    gecko: ['#78f032', '#e8ff9e', '#143b08'],
    crow: ['#a84cff', '#f0ceff', '#1e0836'],
    snowleopard: ['#7ce8ff', '#ffffff', '#103452'],
    crab: ['#38c4ff', '#ff7a68', '#0c2e4a'],
    eagle: ['#5cd8ff', '#f0fcff', '#0e2e54'],
    mantis: ['#78f242', '#efffb8', '#143d0a'],
    panda: ['#ff88c8', '#ffe8a0', '#3d122c'],
    shark: ['#28b4ff', '#dff8ff', '#08284c'],
    bear: ['#ff8424', '#ffe898', '#3e1806'],
    rhino: ['#ffca38', '#fff8cc', '#422806'],
    whitetiger: ['#ff4468', '#eef6ff', '#380818'],
    fennec: ['#ffca3a', '#fff6c4', '#422606'],
    dragon: ['#ff4818', '#ffe868', '#3c0c04'],
    phoenix: ['#ff8a18', '#fff498', '#421404'],
    monkey: ['#ffc828', '#fff8c8', '#422206'],
    elephant: ['#d8c498', '#fff4d4', '#382a18'],
    kitsune: ['#48a8ff', '#d8f4ff', '#101e52'],
    turtle: ['#ffd848', '#fffbe0', '#422c06'],
    crit: ['#ff3858', '#ffe848', '#3d0612'],
    kill: ['#ffd848', '#ffffff', '#422406'],
    gold: ['#ffca28', '#fffbe0', '#4a2806'],
    bosshit: ['#ff5038', '#fff098', '#3e0c06'],
  };

  function starPath(X, cx, cy, pts, rOuter, rInner, rot = 0, sy = 1) {
    X.beginPath();
    for (let i = 0; i < pts * 2; i++) {
      const a = rot + (i * Math.PI) / pts;
      const r = i % 2 ? rInner : rOuter;
      const px = cx + Math.cos(a) * r, py = cy + Math.sin(a) * r * sy;
      i ? X.lineTo(px, py) : X.moveTo(px, py);
    }
    X.closePath();
  }

  function celStar(X, cx, cy, pts, rOuter, rInner, col, core, ink, rot = 0, sy = 1) {
    if (rOuter <= 0.5) return;
    if (ink) {
      starPath(X, cx, cy, pts, rOuter + 2.2, rInner + 1.4, rot, sy);
      X.fillStyle = ink; X.fill();
    }
    starPath(X, cx, cy, pts, rOuter, rInner, rot, sy);
    X.fillStyle = col; X.fill();
    starPath(X, cx, cy, pts, rOuter * 0.58, rInner * 0.55, rot, sy);
    X.fillStyle = core; X.fill();
  }

  function glowOrb(X, cx, cy, r, col, alpha = 0.7, sy = 1) {
    if (r <= 1 || alpha <= 0.01) return;
    X.save();
    X.globalCompositeOperation = 'lighter';
    X.globalAlpha = alpha;
    X.translate(cx, cy);
    X.scale(1, sy);
    const gr = X.createRadialGradient(0, 0, 0, 0, 0, r);
    gr.addColorStop(0, '#ffffff');
    gr.addColorStop(0.35, col);
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    X.fillStyle = gr;
    X.beginPath(); X.arc(0, 0, r, 0, TAU); X.fill();
    X.restore();
  }

  function shockRing(X, cx, cy, rx, lw, col, core = '#ffffff', alpha = 1, sy = 0.48) {
    if (rx <= 1 || alpha <= 0.01) return;
    X.save();
    X.globalAlpha = alpha;
    X.strokeStyle = col; X.lineWidth = lw + 2;
    X.beginPath(); X.ellipse(cx, cy, rx, rx * sy, 0, 0, TAU); X.stroke();
    X.strokeStyle = core; X.lineWidth = Math.max(1, lw * 0.45);
    X.beginPath(); X.ellipse(cx, cy, rx, rx * sy, 0, 0, TAU); X.stroke();
    X.restore();
  }

  function runeCircle(X, cx, cy, rx, rot, col, alpha = 1, pts = 6) {
    if (rx <= 2 || alpha <= 0.01) return;
    const ry = rx * 0.48;
    X.save();
    X.globalAlpha = alpha;
    X.globalCompositeOperation = 'lighter';
    X.strokeStyle = col; X.lineWidth = 2.2;
    X.beginPath(); X.ellipse(cx, cy, rx, ry, 0, 0, TAU); X.stroke();
    X.lineWidth = 1.2;
    X.beginPath(); X.ellipse(cx, cy, rx * 0.76, ry * 0.76, 0, 0, TAU); X.stroke();
    // inscribed rotating polygon
    X.beginPath();
    for (let i = 0; i <= pts; i++) {
      const a = rot + (i / pts) * TAU;
      const px = cx + Math.cos(a) * rx * 0.76, py = cy + Math.sin(a) * ry * 0.76;
      i ? X.lineTo(px, py) : X.moveTo(px, py);
    }
    X.stroke();
    X.beginPath();
    for (let i = 0; i <= pts; i++) {
      const a = -rot + Math.PI / pts + (i / pts) * TAU;
      const px = cx + Math.cos(a) * rx * 0.76, py = cy + Math.sin(a) * ry * 0.76;
      i ? X.lineTo(px, py) : X.moveTo(px, py);
    }
    X.stroke();
    X.restore();
  }

  function crescentBlade(X, cx, cy, r, ang, span, thick, col, core, ink, sy = 0.78) {
    X.save();
    X.translate(cx, cy);
    X.scale(1, sy);
    X.rotate(ang);
    const drawArc = (rad, th, c) => {
      X.beginPath();
      const steps = 18;
      for (let i = 0; i <= steps; i++) {
        const u = (i / steps) * 2 - 1;
        const a = u * span;
        X.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      for (let i = steps; i >= 0; i--) {
        const u = (i / steps) * 2 - 1;
        const a = u * span;
        const w = th * (1 - u * u);
        X.lineTo(Math.cos(a) * (rad - w), Math.sin(a) * (rad - w));
      }
      X.closePath();
      X.fillStyle = c; X.fill();
    };
    if (ink) drawArc(r + 2, thick + 4, ink);
    drawArc(r, thick, col);
    drawArc(r - 0.5, thick * 0.45, core);
    X.restore();
  }

  function crystalSpike(X, x, y, w, h, tilt, col, core, ink) {
    if (h <= 1) return;
    X.save();
    X.translate(x, y);
    X.rotate(tilt);
    if (ink) {
      X.fillStyle = ink;
      X.beginPath(); X.moveTo(0, -h - 2.5); X.lineTo(w + 2, -h * 0.25); X.lineTo(w * 0.7 + 1.5, 2); X.lineTo(-w * 0.7 - 1.5, 2); X.lineTo(-w - 2, -h * 0.25); X.closePath(); X.fill();
    }
    X.fillStyle = col;
    X.beginPath(); X.moveTo(0, -h); X.lineTo(w, -h * 0.25); X.lineTo(w * 0.65, 0); X.lineTo(-w * 0.65, 0); X.lineTo(-w, -h * 0.25); X.closePath(); X.fill();
    // bright left facet
    X.fillStyle = core;
    X.beginPath(); X.moveTo(0, -h); X.lineTo(-w * 0.1, -h * 0.2); X.lineTo(-w * 0.65, 0); X.lineTo(-w, -h * 0.25); X.closePath(); X.fill();
    X.restore();
  }

  function lightPillar(X, x, y, w, h, col, core, alpha) {
    if (w <= 0.5 || alpha <= 0.01) return;
    X.save();
    X.globalCompositeOperation = 'lighter';
    X.globalAlpha = alpha;
    const gr = X.createLinearGradient(0, y - h, 0, y + 6);
    gr.addColorStop(0, 'rgba(255,255,255,0)');
    gr.addColorStop(0.35, col);
    gr.addColorStop(0.85, core);
    gr.addColorStop(1, '#ffffff');
    X.fillStyle = gr;
    X.fillRect(x - w / 2, y - h, w, h + 4);
    X.fillStyle = '#ffffff';
    X.globalAlpha = alpha * 0.75;
    X.fillRect(x - w * 0.22, y - h * 0.85, w * 0.44, h * 0.85);
    X.restore();
  }

  // ---------- 1. Crisp Hit Bursts (replaces muddy glow_hit_* sheets) ----------
  function drawHitFx(X, f) {
    const k = clamp(f.t / (f.dur || 0.36), 0, 1);
    if (k >= 1) return;
    const id = f.sk.replace(/^glow_hit_|^hit_/, '');
    const [col, core, ink] = PAL[id] || ['#68c8ff', '#ffffff', '#142038'];
    const sc = (f.sks || 0.32) * 86;
    const al = 1 - Math.pow(k, 1.5);
    const pop = Math.sin(Math.min(1, k * 2.4) * Math.PI * 0.5);
    const cx = f.x, cy = f.y;

    X.save();
    X.globalAlpha = al;
    glowOrb(X, cx, cy, sc * (0.65 + 0.35 * pop), col, 0.65 * al);

    if (id === 'crit') {
      shockRing(X, cx, cy, sc * (0.3 + 0.95 * k), 3.5 * al, '#ff3858', '#ffe848', al, 0.85);
      celStar(X, cx, cy, 8, sc * (0.85 - 0.3 * k), sc * 0.22, '#ff3858', '#fff275', ink, k * 1.2);
      // lightning sparks
      X.strokeStyle = '#fff8b0'; X.lineWidth = 2;
      for (let i = 0; i < 6; i++) {
        const a = i * (TAU / 6) + 0.4, r0 = sc * 0.25, r1 = sc * (0.55 + 0.55 * k);
        X.beginPath(); X.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
        X.lineTo(cx + Math.cos(a + 0.14) * ((r0 + r1) * 0.5), cy + Math.sin(a + 0.14) * ((r0 + r1) * 0.5));
        X.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1); X.stroke();
      }
    } else if (id === 'kill' || id === 'gold') {
      shockRing(X, cx, cy, sc * (0.25 + 0.9 * k), 3 * al, col, core, al, 0.75);
      celStar(X, cx, cy, 6, sc * 0.7 * (1 - k * 0.4), sc * 0.18, col, core, ink, -k * 1.5);
      for (let i = 0; i < 6; i++) {
        const a = i * (TAU / 6) + f.x, rr = sc * (0.2 + 0.85 * k);
        celStar(X, cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * 0.8, 4, 5.5 * al, 1.8 * al, col, '#ffffff', null, k * 4);
      }
    } else {
      // Crisp anime slash-star + flying sparks
      const dir = f.flip ? -1 : 1;
      crescentBlade(X, cx, cy, sc * (0.42 + 0.22 * pop), dir * (-0.6 + k * 0.5), 1.15, sc * 0.26 * al, col, core, ink, 0.9);
      if (k < 0.65) {
        const q = 1 - k / 0.65;
        celStar(X, cx, cy, 4, sc * 0.52 * q, sc * 0.12 * q, col, '#ffffff', ink, 0.35);
      }
      for (let i = 0; i < 5; i++) {
        const a = i * 1.25 + (f.x % 5), rr = sc * (0.18 + 0.75 * k);
        X.fillStyle = i % 2 ? '#ffffff' : col;
        X.beginPath(); X.arc(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * 0.8, 2.4 * al, 0, TAU); X.fill();
      }
    }
    X.restore();
  }

  // ---------- 2. 6 Screen-Wide Mythic Ultimates ----------
  function drawUltFx(X, f, VT) {
    const T = f.dur || 1.4, k = clamp(f.t / T, 0, 1);
    if (k >= 1) return;
    const id = f.sk.replace(/^glow_/, '');
    const cx = f.x, cy = f.y, s = (f.sks || 1.2) * 72;
    const al = k < 0.72 ? 1 : (1 - k) / 0.28;

    if (!f.shook) { f.shook = 1; G.shake = Math.max(G.shake || 0, 0.22); }

    X.save();
    if (id === 'ult_meteor') {
      // Phase 1 (0..0.28): giant blazing cel-shaded meteor streaking diagonally down from the heavens!
      if (k < 0.28) {
        const p = k / 0.28, mx = cx - (1 - p) * 95, my = cy - (1 - p) * 210;
        // fiery comet tail
        X.save(); X.globalCompositeOperation = 'lighter';
        const tg = X.createLinearGradient(mx, my, mx - 70, my - 150);
        tg.addColorStop(0, '#fff498'); tg.addColorStop(0.4, '#ff5418'); tg.addColorStop(1, 'rgba(255,40,0,0)');
        X.strokeStyle = tg; X.lineWidth = 32; X.lineCap = 'round';
        X.beginPath(); X.moveTo(mx, my); X.lineTo(mx - 65, my - 140); X.stroke();
        X.restore();
        // cel-shaded meteor boulder
        X.fillStyle = '#2a0c04'; X.beginPath(); X.arc(mx, my, 20, 0, TAU); X.fill();
        X.fillStyle = '#ff5a18'; X.beginPath(); X.arc(mx, my, 17, 0, TAU); X.fill();
        celStar(X, mx + 2, my + 2, 7, 19, 11, '#ff9e22', '#fff8b8', null, VT * 8);
      } else {
        // Phase 2 (0.28..1): colossal volcanic crater + pillar of fire + flying magma boulders!
        const p = (k - 0.28) / 0.72, fade = 1 - Math.pow(p, 1.4);
        runeCircle(X, cx, cy, 46 * (0.7 + 0.45 * p), p * 2, '#ff6a18', fade, 8);
        shockRing(X, cx, cy, 18 + 68 * p, 6 * fade, '#ff4818', '#fff4a0', fade, 0.46);
        lightPillar(X, cx, cy, 48 * fade, 150 * Math.sin(Math.min(1, p * 2.2) * Math.PI * 0.5), '#ff4818', '#ffe868', fade * 0.9);
        // cel-shaded flame crown puffs
        for (let i = 0; i < 7; i++) {
          const a = (i / 7) * TAU + p * 1.4, rx = (12 + 44 * p) * Math.cos(a), ry = (6 + 20 * p) * Math.sin(a) - p * 26 * (i % 2 ? 1.3 : 0.7);
          const pr = (16 - i) * fade;
          if (pr > 1) {
            X.fillStyle = '#380a04'; X.beginPath(); X.arc(cx + rx, cy + ry, pr + 2, 0, TAU); X.fill();
            X.fillStyle = i % 2 ? '#ff5818' : '#ffaa28'; X.beginPath(); X.arc(cx + rx, cy + ry, pr, 0, TAU); X.fill();
            X.fillStyle = '#fff6b0'; X.beginPath(); X.arc(cx + rx - pr * 0.2, cy + ry - pr * 0.2, pr * 0.45, 0, TAU); X.fill();
          }
        }
        if (p < 0.35) celStar(X, cx, cy - 12, 8, 46 * (1 - p / 0.35), 14, '#ff7a18', '#ffffff', '#3d0c04', p * 3);
      }
    } else if (id === 'ult_sunrebirth') {
      // Giant solar phoenix crest + twin sweeping wings of fire across the whole board!
      const p = Math.sin(Math.min(1, k * 1.8) * Math.PI * 0.5);
      runeCircle(X, cx, cy, 135 * p, k * 1.8, '#ffaa22', al * 0.85, 8);
      shockRing(X, cx, cy, 30 + 155 * k, 7 * al, '#ff6818', '#fff8b8', al, 0.48);
      glowOrb(X, cx, cy - 24, 130 * p, '#ff8818', 0.65 * al);
      // Twin blazing Phoenix Wings
      for (const dir of [-1, 1]) {
        for (let w = 0; w < 4; w++) {
          const ang = dir * (-0.35 - w * 0.22 - p * 0.25);
          crescentBlade(X, cx + dir * (18 + w * 14 * p), cy - 24 - w * 8 * p, (68 - w * 9) * p, ang, 0.95, 18 * al, w % 2 ? '#ff5818' : '#ffb422', '#fff8c0', '#421004', 0.72);
        }
      }
      celStar(X, cx, cy - 28, 12, 48 * al * p, 18 * al * p, '#ff9818', '#ffffff', '#4a1404', k * 2.5);
      // Rising solar feathers
      for (let i = 0; i < 14; i++) {
        const sx = cx + Math.sin(i * 2.1 + f.x) * 130 * p, sy = cy + 20 - ((k * 140 + i * 19) % 130);
        celStar(X, sx, sy, 4, 8 * al, 2.5 * al, '#ffbe28', '#ffffff', null, i + k * 5);
      }
    } else if (id === 'ult_turtleshield') {
      // Giant sacred golden tortoise-shell barrier dome covering the entire board!
      const p = Math.sin(Math.min(1, k * 2.4) * Math.PI * 0.5);
      const rx = 148 * p, ry = 82 * p;
      runeCircle(X, cx, cy, rx, -k * 1.4, '#ffd848', al * 0.9, 6);
      X.save();
      X.globalAlpha = al * 0.42;
      X.globalCompositeOperation = 'lighter';
      const dg = X.createRadialGradient(cx, cy - 28, 8, cx, cy, rx);
      dg.addColorStop(0, 'rgba(255,252,200,.25)');
      dg.addColorStop(0.72, 'rgba(255,210,65,.55)');
      dg.addColorStop(1, 'rgba(255,170,20,0)');
      X.fillStyle = dg;
      X.beginPath(); X.ellipse(cx, cy - 10, rx, ry, 0, Math.PI, TAU); X.ellipse(cx, cy - 10, rx, ry * 0.45, 0, 0, Math.PI); X.fill();
      // Sacred hexagonal tortoise-shell facets
      X.globalAlpha = al * 0.85;
      X.strokeStyle = '#ffe878'; X.lineWidth = 2.2;
      for (let ring = 1; ring <= 2; ring++) {
        const rr = rx * (ring * 0.36);
        X.beginPath();
        for (let i = 0; i <= 6; i++) {
          const a = k * 0.8 + (i / 6) * TAU;
          const px = cx + Math.cos(a) * rr, py = cy - 22 + Math.sin(a) * rr * 0.52;
          i ? X.lineTo(px, py) : X.moveTo(px, py);
        }
        X.stroke();
      }
      X.restore();
      shockRing(X, cx, cy - 4, rx, 4.5 * al, '#ffca28', '#ffffff', al, 0.46);
    } else if (id === 'ult_ninefox') {
      // Giant celestial 9-tail azure-violet Kitsune Mandala + 9 spiralling spirit-flame pillars!
      const p = Math.sin(Math.min(1, k * 2.2) * Math.PI * 0.5);
      runeCircle(X, cx, cy, 96 * p, k * 2.2, '#48b4ff', al * 0.95, 9);
      glowOrb(X, cx, cy - 16, 88 * p, '#6858ff', 0.6 * al);
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * TAU + k * 3.2;
        const fx = cx + Math.cos(a) * 68 * p, fy = cy + Math.sin(a) * 32 * p;
        lightPillar(X, fx, fy, 14 * al, (45 + (i % 3) * 18) * p, i % 2 ? '#3da8ff' : '#9c58ff', '#e8faff', al * 0.85);
        celStar(X, fx, fy - 14 * k, 4, 11 * al, 3.5 * al, '#58c8ff', '#ffffff', '#101e4a', a);
      }
    } else if (id === 'ult_clones') {
      // Golden Somersault Cloud + spinning Ruyi Jingu Bang staff shockwave!
      const p = Math.sin(Math.min(1, k * 2.5) * Math.PI * 0.5);
      shockRing(X, cx, cy, 14 + 44 * k, 4.5 * al, '#ffc828', '#fffbe0', al, 0.48);
      lightPillar(X, cx, cy, 28 * al, 84 * p, '#ffc828', '#ffffff', al * 0.85);
      // Spinning golden staff
      X.save(); X.translate(cx, cy - 22); X.rotate(k * 16);
      X.strokeStyle = '#3d1c04'; X.lineWidth = 7 * al; X.beginPath(); X.moveTo(-26 * p, 0); X.lineTo(26 * p, 0); X.stroke();
      X.strokeStyle = '#ff3828'; X.lineWidth = 4 * al; X.beginPath(); X.moveTo(-18 * p, 0); X.lineTo(18 * p, 0); X.stroke();
      X.strokeStyle = '#ffe048'; X.lineWidth = 5 * al;
      X.beginPath(); X.moveTo(-26 * p, 0); X.lineTo(-16 * p, 0); X.moveTo(16 * p, 0); X.lineTo(26 * p, 0); X.stroke();
      X.restore();
      for (let i = 0; i < 6; i++) {
        const a = i * (TAU / 6) + k * 3, rr = 16 * p, cr = 6.2 * al;
        const px = cx + Math.cos(a) * rr, py = cy - 4 + Math.sin(a) * rr * 0.45;
        X.fillStyle = '#4a2806'; X.beginPath(); X.arc(px, py, cr + 1.4, 0, TAU); X.fill();
        X.fillStyle = '#ffd858'; X.beginPath(); X.arc(px, py, cr, 0, TAU); X.fill();
        X.fillStyle = '#fffbe0'; X.beginPath(); X.arc(px - cr * 0.25, py - cr * 0.25, cr * 0.5, 0, TAU); X.fill();
      }
    } else if (id === 'ult_stampede') {
      // Earth-shattering war-elephant crater + erupting stone spires + ivory shockwaves!
      const p = Math.sin(Math.min(1, k * 2.6) * Math.PI * 0.5);
      shockRing(X, cx, cy, 16 + 58 * k, 5.5 * al, '#ffb838', '#fff8dc', al, 0.48);
      shockRing(X, cx, cy, 8 + 36 * k, 3.5 * al, '#d8c298', '#ffffff', al * 0.8, 0.48);
      // radial ground fissure cracks
      X.strokeStyle = '#2e1e10'; X.lineWidth = 2.6 * al;
      for (let i = 0; i < 7; i++) {
        const a = i * 0.9 + f.x, r1 = 42 * p;
        X.beginPath(); X.moveTo(cx, cy); X.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1 * 0.48); X.stroke();
      }
      for (let i = -2; i <= 2; i++) {
        crystalSpike(X, cx + i * 11, cy + Math.abs(i) * 2, 6.5, (28 - Math.abs(i) * 4) * p * al, i * 0.14, '#9c8b78', '#e8dcc8', '#2a2018');
      }
      if (k < 0.4) celStar(X, cx, cy - 8, 8, 36 * (1 - k / 0.4), 12, '#ffca48', '#ffffff', '#3d2408', k * 2);
    }
    X.restore();
  }

  // ---------- 3. Bespoke Mana & Passive Skills ----------
  function drawSkillFx2D(X, f, VT) {
    const id = (f.sk || '').replace(/^glow_/, '').replace(/_v2$|_brutal$|_3d$/, '');
    if (id.startsWith('hit_')) return drawHitFx(X, f);
    if (id.startsWith('ult_')) return drawUltFx(X, f, VT);

    const T = f.dur || 0.9, k = clamp(f.t / T, 0, 1);
    if (k >= 1 && !f.loopFx) return;
    const lk = f.loopFx ? (f.t % 1.0) : k;
    const al = f.loopFx ? Math.min(1, f.t / 0.15, (T - f.t) / 0.25) : (k < 0.68 ? 1 : (1 - k) / 0.32);
    if (al <= 0.01) return;

    if (!f.shook) { f.shook = 1; if (VT - (UI.lastShake || 0) > 0.45) { G.shake = Math.max(G.shake || 0, 0.12); UI.lastShake = VT; } }

    const cx = f.x, cy = f.y, sc = (f.sks || 1) * 54;
    const p = Math.sin(Math.min(1, k * 2.4) * Math.PI * 0.5);
    const dir = f.flip ? -1 : 1;

    X.save();
    switch (id) {
      case 'whitetiger_moon':
      case 'moon': {
        // Giant sweeping Lunar Scythe twin crescents + crimson-silver starlight!
        glowOrb(X, cx + dir * 18, cy - 12, sc * 1.5, '#ff4870', 0.55 * al);
        crescentBlade(X, cx + dir * (12 + 26 * p), cy - 12, sc * (1.1 + 0.35 * p), dir > 0 ? 0 : Math.PI, 1.25, 22 * al, '#ff3864', '#ffffff', '#2e0614', 0.85);
        crescentBlade(X, cx + dir * (4 + 18 * p), cy - 12, sc * (0.82 + 0.25 * p), dir > 0 ? 0.15 : Math.PI - 0.15, 1.1, 13 * al, '#8ce8ff', '#ffffff', null, 0.85);
        for (let i = 0; i < 7; i++) {
          const a = -0.9 + (i / 6) * 1.8 + (dir > 0 ? 0 : Math.PI), rr = sc * (0.85 + 0.35 * p);
          celStar(X, cx + dir * 14 + Math.cos(a) * rr, cy - 12 + Math.sin(a) * rr * 0.8, 4, 8 * al, 2.2 * al, '#ffe878', '#ffffff', null, VT * 6 + i);
        }
        break;
      }
      case 'eagle_blizzard': {
        runeCircle(X, cx, cy, sc * 0.82, VT * 1.6, '#6ce0ff', al * 0.9, 6);
        glowOrb(X, cx, cy - 12, sc * 1.1, '#4cc8ff', 0.5 * al);
        for (let i = -2; i <= 2; i++) {
          const h = (38 - Math.abs(i) * 6) * Math.sin(Math.min(1, lk * 2.5) * Math.PI * 0.5 + 0.2) * al;
          crystalSpike(X, cx + i * 11, cy + (i % 2) * 3, 7, h, i * 0.16, '#4cc4ff', '#f0fcff', '#0e2c52');
        }
        shockRing(X, cx, cy, sc * (0.3 + 0.65 * lk), 3.2 * al, '#7ce8ff', '#ffffff', al);
        break;
      }
      case 'snowleopard_pounce': {
        // Ferocious ice-claw X-slashes + shattering frost diamonds!
        glowOrb(X, cx, cy - 14, sc * 1.1, '#6ce8ff', 0.6 * al);
        for (let i = -1; i <= 1; i++) {
          crescentBlade(X, cx + i * 8, cy - 14, sc * 0.85, 0.65, 0.95, 8 * al, '#48d4ff', '#ffffff', '#0c2c4e', 0.95);
          crescentBlade(X, cx + i * 8, cy - 14, sc * 0.85, 2.45, 0.95, 8 * al, '#a8f4ff', '#ffffff', '#0c2c4e', 0.95);
        }
        shockRing(X, cx, cy, sc * (0.25 + 0.75 * k), 3.5 * al, '#68e4ff', '#ffffff', al);
        break;
      }
      case 'bear_quake':
      case 'elephant_stomp': {
        const gold = id === 'elephant_stomp';
        const c1 = gold ? '#ffca48' : '#ff8424', c2 = gold ? '#b89e78' : '#8c5430';
        shockRing(X, cx, cy, sc * (0.25 + 1.05 * k), 5.5 * al, c1, '#fff8d0', al);
        shockRing(X, cx, cy, sc * (0.15 + 0.68 * k), 3.2 * al, c1, '#ffffff', al * 0.8);
        X.strokeStyle = '#2c1808'; X.lineWidth = 2.5 * al;
        for (let i = 0; i < 6; i++) {
          const a = i * (TAU / 6) + 0.3, r1 = sc * 0.9 * p;
          X.beginPath(); X.moveTo(cx, cy); X.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1 * 0.48); X.stroke();
        }
        for (let i = -2; i <= 2; i++) {
          crystalSpike(X, cx + i * 10, cy + Math.abs(i) * 2, 6, (30 - Math.abs(i) * 4) * p * al, i * 0.15, c2, '#ffe8b8', '#261408');
        }
        break;
      }
      case 'shark_wave': {
        // Towering cel-shaded Tsunami Wave Crest!
        glowOrb(X, cx, cy - 12, sc * 0.95, '#28b4ff', 0.55 * al);
        shockRing(X, cx, cy, sc * (0.2 + 0.85 * k), 4 * al, '#28b4ff', '#e8fcff', al);
        crescentBlade(X, cx + dir * 10 * k, cy - 14 - 8 * p, sc * 0.82, dir > 0 ? -0.4 : Math.PI + 0.4, 1.15, 18 * al, '#1894e8', '#e8fcff', '#08284e', 0.95);
        for (let i = 0; i < 6; i++) {
          const a = -2.2 + i * 0.35, rr = sc * (0.35 + 0.55 * k);
          X.fillStyle = '#ffffff'; X.beginPath(); X.arc(cx + Math.cos(a) * rr * dir, cy - 10 + Math.sin(a) * rr * 0.7, 3.2 * al, 0, TAU); X.fill();
        }
        break;
      }
      case 'crab_pinch': {
        // Swirling whirlpool + giant snapping spectral pincers!
        runeCircle(X, cx, cy, sc * 0.75, VT * 5, '#38c8ff', al * 0.85, 5);
        crescentBlade(X, cx, cy - 14, sc * 0.68, -0.5 + p * 0.45, 1.05, 14 * al, '#ff5448', '#ffe4d8', '#3c0c0c', 0.85);
        crescentBlade(X, cx, cy - 14, sc * 0.68, Math.PI + 0.5 - p * 0.45, 1.05, 14 * al, '#ff5448', '#ffe4d8', '#3c0c0c', 0.85);
        lightPillar(X, cx, cy, 22 * al, 58 * p, '#38c8ff', '#ffffff', al * 0.8);
        break;
      }
      case 'owl_storm': {
        // Celestial magic circle + raining arcane star-bolts!
        runeCircle(X, cx, cy, 36, VT * 2.2, '#58b8ff', al * 0.92, 6);
        for (let i = 0; i < 4; i++) {
          const ph = (VT * 2.6 + i * 0.25) % 1;
          const bx = cx + Math.sin(i * 2.3 + VT) * 20, by = cy - (1 - ph) * 68;
          lightPillar(X, bx, by, 7 * (1 - ph * 0.3), 24, '#7c68ff', '#e8f8ff', al * 0.85);
          if (ph > 0.75) shockRing(X, bx, cy, (ph - 0.75) * 64, 2 * al, '#68c4ff', '#ffffff', al * (1 - ph) * 4);
        }
        break;
      }
      case 'deer_grove': {
        runeCircle(X, cx, cy, sc * 0.95, -VT * 1.4, '#58e268', al * 0.9, 6);
        lightPillar(X, cx, cy, 34 * al, 76 * p, '#58e268', '#ecffd0', al * 0.75);
        for (let i = 0; i < 8; i++) {
          const a = i * (TAU / 8) + k * 2.6, rr = sc * (0.25 + 0.65 * p);
          celStar(X, cx + Math.cos(a) * rr, cy - 6 - k * 34 + Math.sin(a) * 10, 4, 6.5 * al, 2.2 * al, i % 2 ? '#78f468' : '#ffa6cc', '#ffffff', null, a);
        }
        break;
      }
      case 'dragon_fire':
      case 'phoenix_wings': {
        const big = id === 'phoenix_wings';
        runeCircle(X, cx, cy, sc * (big ? 1.15 : 0.85), k * 2.4, '#ff6818', al * 0.9, 6);
        shockRing(X, cx, cy, sc * (0.25 + (big ? 1.2 : 0.85) * k), 5 * al, '#ff5418', '#fff4a0', al);
        lightPillar(X, cx, cy, (big ? 42 : 30) * al, (big ? 105 : 78) * p, '#ff4818', '#ffe868', al * 0.85);
        if (big) {
          crescentBlade(X, cx - 22 * p, cy - 20, 46 * p, -0.5, 0.95, 14 * al, '#ff6818', '#fff8b8', '#3e0c04', 0.75);
          crescentBlade(X, cx + 22 * p, cy - 20, 46 * p, Math.PI + 0.5, 0.95, 14 * al, '#ff6818', '#fff8b8', '#3e0c04', 0.75);
        }
        break;
      }
      case 'otter_bang': {
        // Crisp cel-shaded cartoon mega-bomb explosion (ZERO green pixels!)
        shockRing(X, cx, cy, sc * (0.25 + 0.95 * k), 5 * al, '#ff6a18', '#fff8c0', al);
        for (let i = 0; i < 6; i++) {
          const a = i * (TAU / 6) + k * 1.2, rr = sc * 0.45 * p;
          const r0 = 13 * al;
          X.fillStyle = '#2e1008'; X.beginPath(); X.arc(cx + Math.cos(a) * rr, cy - 10 + Math.sin(a) * rr * 0.6, r0 + 2, 0, TAU); X.fill();
          X.fillStyle = i % 2 ? '#ff6418' : '#ffaa28'; X.beginPath(); X.arc(cx + Math.cos(a) * rr, cy - 10 + Math.sin(a) * rr * 0.6, r0, 0, TAU); X.fill();
        }
        celStar(X, cx, cy - 10, 9, sc * 0.75 * al, sc * 0.28 * al, '#ff9818', '#ffffff', '#3d1004', k * 2);
        break;
      }
      case 'hedgehog_spikes': {
        shockRing(X, cx, cy, sc * (0.25 + 0.85 * k), 3.5 * al, '#ffbe38', '#ffffff', al);
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * TAU, rr = sc * (0.2 + 0.72 * p);
          crystalSpike(X, cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * 0.48, 4.5, 18 * al, a + Math.PI / 2, '#f0a030', '#fff4c0', '#3d2006');
        }
        break;
      }
      case 'gecko_spray':
      case 'raccoon_puddle': {
        shockRing(X, cx, cy, sc * (0.2 + 0.78 * k), 4 * al, '#78f032', '#e8ff9e', al);
        glowOrb(X, cx, cy - 8, sc * 0.85, '#78f032', 0.55 * al);
        for (let i = 0; i < 7; i++) {
          const a = i * 0.95 + f.x, rr = sc * 0.6 * p, br = (8 - (i % 3) * 1.5) * al;
          X.fillStyle = '#143808'; X.beginPath(); X.arc(cx + Math.cos(a) * rr, cy - 6 - k * 18 + Math.sin(a) * rr * 0.4, br + 1.5, 0, TAU); X.fill();
          X.fillStyle = i % 2 ? '#7cf238' : '#b468ff'; X.beginPath(); X.arc(cx + Math.cos(a) * rr, cy - 6 - k * 18 + Math.sin(a) * rr * 0.4, br, 0, TAU); X.fill();
        }
        break;
      }
      case 'crow_murder': {
        runeCircle(X, cx, cy, sc * 0.8, -k * 3, '#a84cff', al * 0.85, 5);
        glowOrb(X, cx, cy - 14, sc * 0.95, '#9838ff', 0.6 * al);
        for (let i = 0; i < 5; i++) {
          crescentBlade(X, cx, cy - 14, sc * (0.45 + 0.35 * p), i * (TAU / 5) + k * 4, 0.85, 9 * al, '#9c42ff', '#f4d8ff', '#1a062e', 0.75);
        }
        break;
      }
      case 'mantis_mirage': {
        glowOrb(X, cx, cy - 14, sc * 0.95, '#78f242', 0.55 * al);
        for (let i = 0; i < 4; i++) {
          crescentBlade(X, cx, cy - 14, sc * (0.55 + 0.35 * p), i * (Math.PI / 2) + k * 5, 1.0, 10 * al, '#6ef038', '#ffffff', '#123808', 0.88);
        }
        break;
      }
      case 'boar_charge':
      case 'rhino_charge': {
        const col = id === 'rhino_charge' ? '#ffca38' : '#ff9428';
        shockRing(X, cx, cy, sc * (0.25 + 0.92 * k), 5 * al, col, '#ffffff', al);
        crescentBlade(X, cx + dir * 12 * p, cy - 10, sc * 0.75, dir > 0 ? 0 : Math.PI, 1.15, 16 * al, col, '#fff8d0', '#3d1c06', 0.8);
        celStar(X, cx, cy - 8, 6, sc * 0.55 * al, sc * 0.18 * al, col, '#ffffff', '#3d1c06', k * 3);
        break;
      }
      case 'panda_cloud':
      case 'fennec_mirage': {
        const col = id === 'panda_cloud' ? '#ff88c8' : '#ffca3a';
        shockRing(X, cx, cy, sc * (0.2 + 0.8 * k), 3.8 * al, col, '#fff8dc', al);
        for (let i = 0; i < 6; i++) {
          const a = i * (TAU / 6) + k * 3.5, rr = sc * 0.48 * p, br = 9 * al;
          X.fillStyle = '#2e1624'; X.beginPath(); X.arc(cx + Math.cos(a) * rr, cy - 10 + Math.sin(a) * rr * 0.45, br + 1.4, 0, TAU); X.fill();
          X.fillStyle = i % 2 ? col : '#fff2c8'; X.beginPath(); X.arc(cx + Math.cos(a) * rr, cy - 10 + Math.sin(a) * rr * 0.45, br, 0, TAU); X.fill();
        }
        break;
      }
      case 'kitsune_flames': {
        runeCircle(X, cx, cy, sc * 0.82, k * 2.5, '#48b4ff', al * 0.9, 9);
        for (let i = 0; i < 9; i++) {
          const a = (i / 9) * TAU + k * 4, rr = sc * 0.68 * p;
          const fx = cx + Math.cos(a) * rr, fy = cy - 14 + Math.sin(a) * rr * 0.48;
          glowOrb(X, fx, fy, 12 * al, '#3898ff', 0.8 * al);
          celStar(X, fx, fy, 4, 7 * al, 2.5 * al, '#68d4ff', '#ffffff', '#0e1e4c', a);
        }
        break;
      }
      case 'monkey_clone':
      case 'turtle_light': {
        runeCircle(X, cx, cy, sc * 0.82, -k * 2, '#ffd848', al * 0.9, 6);
        lightPillar(X, cx, cy, 28 * al, 74 * p, '#ffd848', '#ffffff', al * 0.85);
        shockRing(X, cx, cy, sc * (0.2 + 0.8 * k), 3.8 * al, '#ffd848', '#ffffff', al);
        break;
      }
      default: {
        shockRing(X, cx, cy, sc * (0.25 + 0.8 * k), 4 * al, '#ffd848', '#ffffff', al);
        celStar(X, cx, cy - 10, 6, sc * 0.6 * al, sc * 0.2 * al, '#ffd848', '#ffffff', '#3d2006', k * 3);
      }
    }
    X.restore();
  }

  // ---------- 4. Smooth 2D Replacements for ALL pvfx:* sprite fallbacks ----------
  function drawPvfx2D(X, f, VT) {
    const nm = f.fx || '';
    const cx = f.x, cy = f.y;
    if (nm === 'pvfx:status/stun-stars') {
      X.save();
      for (let i = 0; i < 3; i++) {
        const a = VT * 5.5 + i * (TAU / 3);
        const sx = cx + Math.cos(a) * 11, sy = cy - 4 + Math.sin(a) * 4.2;
        celStar(X, sx, sy, 5, 4.8, 2.0, '#ffe048', '#ffffff', '#4a2806', a);
      }
      X.restore();
      return true;
    }
    if (nm === 'pvfx:status/burning-aura') {
      X.save();
      glowOrb(X, cx, cy - 16, 24, '#ff6818', 0.35 + 0.12 * Math.sin(VT * 8));
      for (let i = 0; i < 4; i++) {
        const ph = (VT * 2.2 + i * 0.25) % 1;
        const fx = cx + Math.sin(i * 2.4 + VT * 4) * 11, fy = cy - 4 - ph * 28;
        celStar(X, fx, fy, 4, 5 * (1 - ph), 2 * (1 - ph), '#ff9422', '#fff4a0', null, VT * 5);
      }
      X.restore();
      return true;
    }
    if (nm === 'pvfx:fire/fire-tornado' || nm === 'pvfx:fire/flamethrower') {
      const dur = f.dur || 0.8, k = clamp(f.t / dur, 0, 1);
      if (k >= 1) return true;
      const al = 1 - Math.pow(k, 1.5);
      lightPillar(X, cx, cy, 20 * al, 46 * (0.5 + 0.5 * Math.sin(VT * 14)), '#ff5418', '#ffe868', al * 0.8);
      shockRing(X, cx, cy, 14 + 12 * Math.sin(VT * 10), 2.5 * al, '#ff7818', '#fff4a0', al);
      return true;
    }
    const dur = f.dur || 0.45, k = clamp(f.t / dur, 0, 1);
    if (k >= 1) return true;
    const al = 1 - Math.pow(k, 1.4), p = Math.sin(Math.min(1, k * 2.4) * Math.PI * 0.5);

    if (nm === 'pvfx:arcane/teleport-in' || nm === 'pvfx:ui/level-up' || nm === 'pvfx:holy/holy-smite' || nm === 'pvfx:explosions/arcane-burst') {
      const gold = nm.includes('level-up') || nm.includes('holy');
      const col = gold ? '#ffd848' : nm.includes('arcane-burst') ? '#b458ff' : '#68c8ff';
      lightPillar(X, cx, cy, (gold ? 26 : 18) * al, (gold ? 78 : 58) * p, col, '#ffffff', al * 0.85);
      shockRing(X, cx, cy, 8 + (gold ? 28 : 20) * k, 3 * al, col, '#ffffff', al);
      for (let i = 0; i < 5; i++) {
        const a = i * 1.25 + cx, rr = (8 + 18 * k);
        celStar(X, cx + Math.cos(a) * rr, cy - 6 - k * 34, 4, 5 * al, 1.8 * al, col, '#ffffff', null, k * 5);
      }
      return true;
    }
    if (nm === 'pvfx:holy/barrier-block' || nm === 'pvfx:holy/shield-bubble' || nm === 'pvfx:impacts/parry') {
      shockRing(X, cx, cy - 12, 22 * p, 3.5 * al, '#58beff', '#ffffff', al, 0.92);
      celStar(X, cx, cy - 12, 4, 14 * al, 4 * al, '#ffe868', '#ffffff', '#142c54', k * 3);
      return true;
    }
    if (nm === 'pvfx:nature/vine-snare') {
      shockRing(X, cx, cy, 16 * p, 3 * al, '#4cd858', '#d8ffc0', al);
      for (let i = -1; i <= 1; i++) crystalSpike(X, cx + i * 6, cy + 2, 3.5, 14 * p * al, i * 0.25, '#38a844', '#a8ff88', '#0e3614');
      return true;
    }
    if (nm === 'pvfx:ice/freeze-encase') {
      crystalSpike(X, cx, cy + 2, 10 * p, 26 * p * al, 0, '#58d4ff', '#f0fcff', '#0e2e54');
      shockRing(X, cx, cy, 18 * p, 2.8 * al, '#78e8ff', '#ffffff', al);
      return true;
    }
    if (nm === 'pvfx:wind/wind-blade') {
      crescentBlade(X, cx, cy, 26 * (0.6 + 0.5 * p), f.flip ? Math.PI : 0, 1.15, 9 * al, '#78f242', '#ffffff', '#143808', 0.85);
      return true;
    }
    if (nm.includes('explosion') || nm.includes('firework') || nm.includes('ground-slam')) {
      const big = nm.includes('big') || nm.includes('firework') || nm.includes('ground-slam');
      const r0 = big ? 36 : 20;
      shockRing(X, cx, cy, r0 * (0.3 + 0.9 * k), (big ? 4.5 : 3) * al, '#ff7820', '#fff8b8', al, nm.includes('firework') ? 0.9 : 0.5);
      celStar(X, cx, cy - 8, big ? 8 : 6, r0 * 0.75 * al, r0 * 0.25 * al, '#ff9820', '#ffffff', '#3d1204', k * 3);
      return true;
    }
    // Generic clean spark / puff (dust-puff, smoke-bomb, punch-hit, arrow-impact, hit-spark)
    if (nm.includes('dust') || nm.includes('smoke')) {
      for (let i = 0; i < 5; i++) {
        const a = i * (TAU / 5) + cx, rr = 14 * p, br = 6.5 * al;
        X.fillStyle = 'rgba(255,248,232,' + (0.75 * al).toFixed(3) + ')';
        X.beginPath(); X.arc(cx + Math.cos(a) * rr, cy - 4 + Math.sin(a) * rr * 0.5, br, 0, TAU); X.fill();
      }
      return true;
    }
    celStar(X, cx, cy, 5, 13 * al, 4 * al, '#ffd858', '#ffffff', '#3d1c06', k * 4);
    return true;
  }

  window.LPXFX2D = {
    draw(X, f, VT) {
      if (f.t < 0) return true;
      if (f.sk) { drawSkillFx2D(X, f, VT); return true; }
      if (f.fx && f.fx.startsWith('pvfx:')) return drawPvfx2D(X, f, VT);
      if (f.fx && f.fx.startsWith('new:')) {
        f.sk = 'ult_' + f.fx.replace(/^new:|_gemini$/g, '');
        drawUltFx(X, f, VT);
        return true;
      }
      return false;
    },
  };
})();
