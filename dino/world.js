'use strict';
/* dino/world.js = the map of ศึกเผ่าไดโน (dino.html, owner 2026-12-02 "สร้างเมืองยุคหินไดโนเสาร์ แมพพิกเซล 3D ... แมพกว้างๆ เผื่อเอาไปใช้เกมเก็บเลเวล").
   512 x 512 m made in code from a fixed seed: heights every metre, 8 biomes, a river with fords, a lake, an ocean corner, a volcano, a snowy plateau.
   Drawn as 3D pixel art: the world is rendered small (1 texel = TW metres on screen) and blown up with hard pixels. Ground pixels come from the
   PixelLab Wang tilesets (art/dino/ground.png, 8 sets x 16 tiles, wang index = SE + 2 SW + 4 NE + 8 NW) chosen per texel in the shader.
   Other games can load this file alone for the same map (WORLD.build(scene) + WORLD.h(x, z)). */
const WORLD = (() => {
  const MW = 512, MD = 512, HN = MW + 1;
  const TW = 0.05;                                   /* metres per texel: a person 36 px = 1.8 m */
  const PITCH = 38 * Math.PI / 180, SINP = Math.sin(PITCH), COSP = Math.cos(PITCH);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
  const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  function hash(x, z) { let h = Math.imul(x | 0, 374761393) ^ Math.imul(z | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
  function vnoise(x, z) { const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi, u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
    return lerp(lerp(hash(xi, zi), hash(xi + 1, zi), u), lerp(hash(xi, zi + 1), hash(xi + 1, zi + 1), u), v); }
  function fbm(x, z) { return vnoise(x, z) * .5 + vnoise(x * 2.03 + 17, z * 2.03 + 5) * .3 + vnoise(x * 4.1 + 3, z * 4.1 + 29) * .2; }
  const D = (x, z, p) => Math.hypot(x - p[0], z - p[1]);

  /* ---------- layout (metres; x east, z south; the camera looks north) */
  const TRIBES = [
    { id: 0, key: 'red', name: 'เผ่าไฟแดง', x: 256, z: 432, hv: 2.2, col: 0xe2553a },
    { id: 1, key: 'fe', name: 'เผ่าขนนก', x: 86, z: 258, hv: 1.1, col: 0x35c49a },
    { id: 2, key: 'sk', name: 'เผ่ากะโหลก', x: 214, z: 132, hv: 0, col: 0xa3a1b4 },
    { id: 3, key: 'fr', name: 'เผ่าน้ำแข็ง', x: 430, z: 196, hv: 0, col: 0x7cc8ff },
  ];
  const VOLC = [300, 62], FROST = [438, 150], SWAMP = [92, 262], SAV = [424, 418], LAKE = [252, 268], OCEAN = [0, 512];
  const RIVER = [[488, 30], [452, 84], [404, 128], [356, 184], [306, 228], [270, 254], [252, 268], [228, 286], [190, 314], [148, 348], [108, 388], [70, 430], [30, 470], [0, 500]];
  const FORDS = [[356, 184], [190, 314], [148, 348], [440, 100], [306, 228]];   /* shallow crossings, wide enough for an army */
  function riverD(x, z) { let best = 1e9; for (let i = 0; i < RIVER.length - 1; i++) { const a = RIVER[i], b = RIVER[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz;
    const t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / l2, 0, 1), d = Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); if (d < best) best = d; } return best; }
  /* the walking corridors between the villages keep cliffs out of the way (a smooth ramp instead of terraces) */
  const ROADS = [[0, 1], [0, 2], [0, 3], [1, 2], [2, 3]].map(([a, b]) => [TRIBES[a], TRIBES[b]]);
  function roadD(x, z) { let best = 1e9; for (const [a, b] of ROADS) { const dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz, t = clamp(((x - a.x) * dx + (z - a.z) * dz) / l2, 0, 1);
    const w = Math.sin(t * Math.PI) * 18 * (vnoise(a.id * 7 + t * 3, b.id) - .5); const d = Math.hypot(x - a.x - dx * t + w * dz / Math.sqrt(l2), z - a.z - dz * t - w * dx / Math.sqrt(l2)); if (d < best) best = d; } return best; }

  /* ---------- heights + biome weights (meadow, jungle, swamp, volcano | snow, savanna, rock, beach) */
  const HM = new Float32Array(HN * HN), BW = new Float32Array(HN * HN * 8), LAVA = new Uint8Array(HN * HN);
  function sample(x, z) {
    const n1 = fbm(x * .011, z * .011), n2 = fbm(x * .03 + 40, z * .03 + 11), n3 = vnoise(x * .09, z * .09);
    let h = 2.2 + (n1 - .5) * 9 + (n2 - .5) * 2.4;
    const w = [0, 0, 0, 0, 0, 0, 0, 0];
    /* border mountains (not on the ocean side) */
    const e = Math.min(x, z, MW - x, MD - z) + (n2 - .5) * 26, oc = D(x, z, OCEAN);
    const mtn = oc < 170 ? 0 : sstep(48, 6, e); h += mtn * (16 + n1 * 18); w[6] += mtn * 2.2;
    /* volcano */
    const dv = D(x, z, VOLC) + (n2 - .5) * 10; if (dv < 110) { const c = Math.pow(1 - dv / 110, 1.55); h += 44 * c; w[3] += sstep(110, 60, dv) * 2.5; }
    let lava = 0; if (dv < 15) { h = Math.min(h, 33 + dv * .1); lava = 1; }
    /* frost plateau */
    const df = D(x, z, FROST) + (n1 - .5) * 30, fp = sstep(125, 72, df); h += fp * 11; w[4] += fp * 2.4 + sstep(16, 26, h) * 2;
    /* swamp lowland with ponds */
    const ds = D(x, z, SWAMP) + (n2 - .5) * 34, sw = sstep(110, 52, ds); h = lerp(h, .45 + (n2 - .5) * .9, sw); w[2] += sw * 2.6; if (sw > .35 && n3 < .3) h = Math.min(h, -.55);
    /* jungle belt round the swamp, the lake and the south-west */
    w[1] += sstep(.42, .62, fbm(x * .008 + 9, z * .008 + 2)) * 1.6 + sstep(170, 90, ds) * 1.3 + sstep(70, 30, D(x, z, LAKE)) * .8;
    /* savanna with buttes */
    const dsv = D(x, z, SAV) + (n1 - .5) * 40, sv = sstep(140, 80, dsv); w[5] += sv * 2.6; if (sv > .5 && n2 > .72) h += 7;
    /* terraces = cliffs + flat ledges, weaker on the roads between villages */
    const rd = roadD(x, z), tStr = clamp((h - 3.5) / 4, 0, 1) * sstep(7, 22, rd);
    if (tStr > 0) { const st = 3.1, k = h / st; h = lerp(h, (Math.floor(k) + sstep(.72, .97, k - Math.floor(k))) * st, tStr); }
    /* river, fords, lake, ocean */
    const dr = riverD(x, z), rw = 4.6 + n3 * 2.4; let ford = 0; for (const f of FORDS) ford = Math.max(ford, sstep(24, 11, D(x, z, f)));
    if (dr < rw + 7) h = lerp(h, lerp(-1.7, -.32, ford), sstep(rw + 7, rw, dr));
    const dl = D(x, z, LAKE) + (n3 - .5) * 6; if (dl < 30) h = lerp(h, -2.6, sstep(30, 20, dl));
    const shore = 150 + (n1 - .5) * 50; if (oc < shore + 20) { h = lerp(h, -4.5, sstep(shore + 20, shore - 30, oc)); }
    w[7] += (oc < shore + 40 ? sstep(1.6, .2, h) * 3 : 0) + (dr < rw + 3 && !sw ? .6 : 0);
    /* villages: flat and dry */
    for (const T of TRIBES) { const d = D(x, z, [T.x, T.z]); if (d < 46) { const t = sstep(46, 30, d); h = lerp(h, T.hv, t); if (T.id === 1) w[2] *= 1 - t * .6; } }
    w[0] += .9 + sstep(120, 40, D(x, z, [TRIBES[0].x, TRIBES[0].z])) * 1.5;
    if (h > 21 && D(x, z, VOLC) > 125) w[4] += (h - 21) * .4;   /* snow caps (not on the volcano) */
    return [h, w, lava];
  }
  for (let j = 0; j < HN; j++) for (let i = 0; i < HN; i++) {
    const [h, w, l] = sample(i, j), k = j * HN + i; HM[k] = h; LAVA[k] = l; for (let c = 0; c < 8; c++) BW[k * 8 + c] = w[c]; }
  /* the hearts of the villages after everything else */
  for (const T of TRIBES) { const k = Math.round(T.z) * HN + Math.round(T.x); if (!T.hv) T.hv = HM[k]; }
  function h(x, z) { x = clamp(x, 0, MW - .001); z = clamp(z, 0, MD - .001); const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, k = j * HN + i;
    return lerp(lerp(HM[k], HM[k + 1], u), lerp(HM[k + HN], HM[k + HN + 1], u), v); }
  function biome(x, z) { const k = (clamp(Math.round(z), 0, MD) * HN + clamp(Math.round(x), 0, MW)) * 8; let b = 0, bv = -1; for (let c = 0; c < 8; c++) if (BW[k + c] > bv) { bv = BW[k + c]; b = c; } return b; }
  const isLava = (x, z) => LAVA[clamp(Math.round(z), 0, MD) * HN + clamp(Math.round(x), 0, MW)] > 0;

  /* ---------- walk grid: cells of 2 m; blocked = steep, deep water, lava, or something built / growing there */
  const GC = 2, GN = MW / GC, BLOCK = new Uint8Array(GN * GN), OCC = new Int32Array(GN * GN).fill(-1);
  for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) {
    const x = i * GC + 1, z = j * GC + 1, c = h(x, z); let s = 0;
    for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) s = Math.max(s, Math.abs(h(x + a, z + b) - c));
    BLOCK[j * GN + i] = (s > .95 || c < -.6 || isLava(x, z) || x < 3 || z < 3 || x > MW - 3 || z > MD - 3) ? 1 : 0; }
  const cell = (x, z) => [clamp(Math.floor(x / GC), 0, GN - 1), clamp(Math.floor(z / GC), 0, GN - 1)];
  const free = (i, j) => i >= 0 && j >= 0 && i < GN && j < GN && !BLOCK[j * GN + i] && OCC[j * GN + i] < 0;
  const walk = (x, z) => { const [i, j] = cell(x, z); return free(i, j); };

  /* A* on the 2 m grid (8 neighbours, no corner cutting); returns world points or null */
  const GS = new Float32Array(GN * GN), FROM = new Int32Array(GN * GN), SEEN = new Uint32Array(GN * GN); let STAMP = 1;
  function path(x0, z0, x1, z1, maxN = 24000) {
    let [si, sj] = cell(x0, z0), [ti, tj] = cell(x1, z1);
    if (!free(ti, tj)) { let best = null, bd = 1e9; for (let r = 1; r < 8 && !best; r++) for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) if (free(ti + a, tj + b)) { const d = a * a + b * b; if (d < bd) { bd = d; best = [ti + a, tj + b]; } } if (!best) return null; [ti, tj] = best; }
    const st = ++STAMP, open = [], push = (k, f) => { open.push([f, k]); let n = open.length - 1; while (n > 0) { const p = (n - 1) >> 1; if (open[p][0] <= open[n][0]) break; [open[p], open[n]] = [open[n], open[p]]; n = p; } },
      pop = () => { const top = open[0], last = open.pop(); if (open.length) { open[0] = last; let n = 0; for (;;) { const l = 2 * n + 1, r = l + 1; let m = n; if (l < open.length && open[l][0] < open[m][0]) m = l; if (r < open.length && open[r][0] < open[m][0]) m = r; if (m === n) break; [open[m], open[n]] = [open[n], open[m]]; n = m; } } return top; };
    const H = (i, j) => { const dx = Math.abs(i - ti), dz = Math.abs(j - tj); return (dx + dz) + (1.414 - 2) * Math.min(dx, dz); };
    const s = sj * GN + si; SEEN[s] = st; GS[s] = 0; FROM[s] = -1; push(s, H(si, sj)); let n = 0, goal = tj * GN + ti, found = -1;
    while (open.length && n++ < maxN) { const [, k] = pop(); if (k === goal) { found = k; break; } const i = k % GN, j = (k / GN) | 0;
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { if (!a && !b) continue; const ni = i + a, nj = j + b; if (!free(ni, nj) && !(ni === ti && nj === tj)) continue;
        if (a && b && (!free(i + a, j) || !free(i, j + b))) continue; const nk = nj * GN + ni, g = GS[k] + (a && b ? 1.414 : 1);
        if (SEEN[nk] === st && GS[nk] <= g) continue; SEEN[nk] = st; GS[nk] = g; FROM[nk] = k; push(nk, g + H(ni, nj)); } }
    if (found < 0) return null;
    const pts = []; for (let k = found; k >= 0; k = FROM[k]) pts.push([(k % GN) * GC + 1, ((k / GN) | 0) * GC + 1]); pts.reverse();
    const out = [pts[0]]; for (let q = 1; q < pts.length - 1; q++) { const a = out[out.length - 1], c = pts[q + 1]; if (!line(a[0], a[1], c[0], c[1])) out.push(pts[q]); } out.push([x1, z1]);   /* string-pull */
    if (!free(ti, tj)) out[out.length - 1] = [ti * GC + 1, tj * GC + 1]; return out; }
  function line(x0, z0, x1, z1) { const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / .9); for (let q = 1; q < n; q++) { const t = q / n; if (!walk(lerp(x0, x1, t), lerp(z0, z1, t))) return false; } return true; }

  /* ---------- textures made from the data */
  let tGround = null; const U = { t: { value: 0 }, ground: { value: null }, bwA: { value: null }, bwB: { value: null }, wdep: { value: null }, upper: { value: [] }, villages: { value: TRIBES.map(T => new THREE.Vector3(T.x, T.z, 0)) }, night: { value: 0 } };
  function dataTextures() {
    const N = 256, a = new Uint8Array(N * N * 4), b = new Uint8Array(N * N * 4), wd = new Uint8Array(HN * HN * 4);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = (j * 2 * HN + i * 2) * 8, o = (j * N + i) * 4; let s = 0; for (let c = 0; c < 8; c++) s = Math.max(s, BW[k + c]);
      for (let c = 0; c < 4; c++) { a[o + c] = clamp(BW[k + c] / s * 255, 0, 255); b[o + c] = clamp(BW[k + 4 + c] / s * 255, 0, 255); } }
    for (let k = 0; k < HN * HN; k++) { wd[k * 4] = clamp(-HM[k] / 4.5 * 255, 0, 255); wd[k * 4 + 1] = LAVA[k] ? 255 : 0; wd[k * 4 + 2] = clamp(HM[k] / 50 * 255, 0, 255); wd[k * 4 + 3] = 255; }
    const mk = (d, n) => { const t = new THREE.DataTexture(d, n, n, THREE.RGBAFormat); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t; };
    U.bwA.value = mk(a, N); U.bwB.value = mk(b, N); U.wdep.value = mk(wd, HN);
  }
  /* each biome: its tileset row in ground.png, and how much of the ground is the 'upper' terrain (the rest is the lower one: dirt, mud, rock ...) */
  const UPPER = [.8, .72, .55, .5, .78, .7, .38, .82];

  const GLSL = `
    uniform sampler2D ground, bwA, bwB, wdep; uniform float upper[8]; uniform vec3 villages[4]; uniform float t, night;
    float hh(vec2 q){ return fract(sin(dot(q, vec2(127.1, 311.7))) * 43758.5453); }
    float vn(vec2 q){ vec2 i = floor(q), f = fract(q); f = f * f * (3. - 2. * f); return mix(mix(hh(i), hh(i + vec2(1, 0)), f.x), mix(hh(i + vec2(0, 1)), hh(i + vec2(1, 1)), f.x), f.y); }
    int biomeAt(vec2 q, vec2 tx){ vec4 a = texture2D(bwA, q / ${MW.toFixed(1)}), b = texture2D(bwB, q / ${MW.toFixed(1)});
      float j = (vn(q * .45) - .5) * .5 + (hh(floor(tx / 3.)) - .5) * .16;
      float w[8]; w[0] = a.r; w[1] = a.g + j; w[2] = a.b - j * .6; w[3] = a.a + j * .4; w[4] = b.r - j * .5; w[5] = b.g + j * .7; w[6] = b.b - j; w[7] = b.a + j * .3;
      int bi = 0; float bv = -9.; for (int c = 0; c < 8; c++) if (w[c] > bv) { bv = w[c]; bi = c; } return bi; }
    float upperOf(int bi){ float u = .7; for (int c = 0; c < 8; c++) if (c == bi) u = upper[c]; return u; }
    vec3 tileTex(int set, int wang, vec2 local){ vec2 p = vec2(float(wang - (wang / 4) * 4), float(wang / 4)) * 32. + floor(local); return texture2D(ground, (p + .5) / vec2(128., 1024.) + vec2(0., float(set) * 128. / 1024.)).rgb; }
    vec3 groundCol(vec3 wp, vec3 nrm, out float lavaGlow){
      vec2 q = wp.xz; vec2 tx = floor(vec2(q.x / ${TW.toFixed(3)}, q.y * ${SINP.toFixed(4)} / ${TW.toFixed(3)}));
      int bi = biomeAt(q, tx); float up = upperOf(bi);
      for (int v = 0; v < 4; v++) { float dv = length(q - villages[v].xy) + (vn(q * .2) - .5) * 10.; up -= .3 * (1. - smoothstep(10., 30., dv)); }
      vec4 wd = texture2D(wdep, q / ${MW.toFixed(1)}); lavaGlow = 0.;
      if (wp.y < .35 && bi != 2) { bi = 7; up = wp.y < .1 ? 0. : .5; }
      vec2 cellI = floor(tx / 32.), loc = tx - cellI * 32.;
      float c00 = vn(cellI * .37) * .72 + hh(cellI) * .28, c10 = vn((cellI + vec2(1, 0)) * .37) * .72 + hh(cellI + vec2(1, 0)) * .28,
            c01 = vn((cellI + vec2(0, 1)) * .37) * .72 + hh(cellI + vec2(0, 1)) * .28, c11 = vn((cellI + vec2(1, 1)) * .37) * .72 + hh(cellI + vec2(1, 1)) * .28;
      int wang = (c11 < up ? 1 : 0) + (c01 < up ? 2 : 0) + (c10 < up ? 4 : 0) + (c00 < up ? 8 : 0);   /* SE + 2 SW + 4 NE + 8 NW, upper = 1 */
      vec3 col = tileTex(bi, wang, loc);
      if (bi == 0) { float l = dot(col, vec3(.3, .55, .15)); col = mix(col, col * vec3(.86, .78, .62), smoothstep(.62, .86, l)); col = mix(vec3(dot(col, vec3(.3, .55, .15))), col, .8) * vec3(.97, 1., .9); }   /* meadow: warmer dirt, softer grass */
      col *= .9 + .16 * vn(q * .045 + 3.) - .05 * vn(q * .21);   /* big soft patches so wide grass is not flat */
      float steep = 1. - nrm.y;
      if (steep > .34) {   /* cliff faces: layered stone, texels laid out on the face */
        vec2 ft = floor(vec2(abs(nrm.x) > abs(nrm.z) ? q.y / ${TW.toFixed(3)} : q.x / ${TW.toFixed(3)}, -wp.y * ${COSP.toFixed(4)} / ${TW.toFixed(3)}));
        vec2 ci = floor(ft / 32.); col = tileTex(6, 0, ft - ci * 32.) * (bi == 3 ? vec3(.55, .5, .55) : bi == 4 ? vec3(1.05, 1.08, 1.15) : vec3(1.));
        if (steep < .42) col *= .9; }
      if (wd.g > .5) { float f = vn(q * .7 + vec2(t * .3, t * .17)) + vn(q * 1.9 - vec2(t * .5, 0.)) * .5;
        col = f > 1.05 ? vec3(1., .93, .45) : f > .8 ? vec3(1., .56, .12) : vec3(.78, .2, .06); lavaGlow = 1.; }
      return col; }`;

  function terrainMat() {
    const m = new THREE.MeshLambertMaterial({ color: 0xffffff });
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = 'varying vec3 vWP; varying vec3 vWN;\n' + sh.vertexShader.replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n vWP = (modelMatrix * vec4(transformed, 1.)).xyz; vWN = normalize(mat3(modelMatrix) * objectNormal);');
      sh.fragmentShader = 'varying vec3 vWP; varying vec3 vWN;\n' + GLSL + '\n' + sh.fragmentShader
        .replace('vec4 diffuseColor = vec4( diffuse, opacity );', 'float lavaG; vec3 gcol = groundCol(vWP, normalize(vWN), lavaG); vec4 diffuseColor = vec4(gcol, opacity);')
        .replace('vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;', 'vec3 outgoingLight = mix(reflectedLight.directDiffuse + reflectedLight.indirectDiffuse, gcol * 1.15, lavaG);');
    };
    return m;
  }
  function waterMat() {
    return new THREE.ShaderMaterial({ uniforms: U, transparent: false,
      vertexShader: 'varying vec3 vWP; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vWP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `uniform sampler2D wdep, bwA; uniform float t, night; varying vec3 vWP;
        float hh(vec2 q){ return fract(sin(dot(q, vec2(127.1, 311.7))) * 43758.5453); }
        void main(){ vec2 q = vWP.xz; vec4 wd = texture2D(wdep, q / ${MW.toFixed(1)}); float dep = wd.r * 4.5; if (dep < .015) discard;
          float sw = texture2D(bwA, q / ${MW.toFixed(1)}).b;
          vec3 deep = mix(vec3(.08, .36, .55), vec3(.13, .32, .22), sw), shal = mix(vec3(.34, .78, .78), vec3(.42, .55, .3), sw);
          vec3 col = mix(shal, deep, smoothstep(.15, 2.6, dep));
          vec2 tx = floor(vec2(q.x / ${TW.toFixed(3)}, q.y * ${SINP.toFixed(4)} / ${TW.toFixed(3)}));
          float band = sin(dep * 5. - t * 1.6 + sin(q.x * .2) * .6); if (band > .9 && dep < 1.4) col += vec3(.09, .12, .1);
          float s = hh(floor(tx / vec2(3., 1.)) + floor(t * 3.)); if (s > .996 && dep > .6) col = vec3(.95, .98, .9);
          float rip = sin(tx.x * .21 + tx.y * .05 + t * 2.) * sin(tx.y * .33 - t * 1.3); if (rip > .86) col += vec3(.06, .08, .08);
          if (dep < .09 + .04 * sin(t * 2.3 + q.x * .3 + q.y * .2)) col = vec3(.88, .96, .93);
          col *= mix(vec3(1.), vec3(.32, .36, .62), night);
          gl_FragColor = vec4(col, 1.); }` });
  }

  /* ---------- meshes: terrain in chunks of 64 m (1 m vertices), one water plane */
  function build(scene) {
    dataTextures();
    const mat = terrainMat(), CH = 64;
    for (let cz = 0; cz < MD; cz += CH) for (let cx = 0; cx < MW; cx += CH) {
      const g = new THREE.PlaneGeometry(CH, CH, CH, CH); g.rotateX(-Math.PI / 2); g.translate(cx + CH / 2, 0, cz + CH / 2);
      const p = g.attributes.position; for (let k = 0; k < p.count; k++) p.setY(k, HM[Math.round(p.getZ(k)) * HN + Math.round(p.getX(k))]);
      g.computeVertexNormals(); g.computeBoundingSphere();
      const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.castShadow = true; scene.add(m); }
    const wg = new THREE.PlaneGeometry(MW, MD); wg.rotateX(-Math.PI / 2); wg.translate(MW / 2, -.05, MD / 2);
    const wm = new THREE.Mesh(wg, waterMat()); scene.add(wm);
    return { mat };
  }
  function setGround(tex) { tex.magFilter = tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false; tex.flipY = false; tex.needsUpdate = true; U.ground.value = tex; U.upper.value = UPPER; }
  U.upper.value = UPPER;

  /* ---------- minimap colours (one pixel = 2 m) */
  const BCOL = [[118, 170, 70], [58, 128, 52], [74, 96, 52], [64, 58, 62], [226, 234, 242], [196, 168, 84], [128, 118, 108], [226, 204, 140]];
  function minimap() {
    const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'), im = x.createImageData(256, 256);
    for (let j = 0; j < 256; j++) for (let i = 0; i < 256; i++) { const wx = i * 2 + 1, wz = j * 2 + 1, hv = h(wx, wz), o = (j * 256 + i) * 4; let col;
      if (isLava(wx, wz)) col = [240, 110, 30]; else if (hv < -.05) { const d = clamp(-hv / 3, 0, 1); col = [lerp(90, 30, d), lerp(190, 100, d), lerp(200, 160, d)]; }
      else { col = BCOL[biome(wx, wz)].slice(); const sh = clamp(.82 + (h(wx - 2, wz - 2) - hv) * -.08 + hv * .006, .6, 1.2); col = col.map(v => v * sh); if (BLOCK[j * GN + i] && hv > .5) col = col.map(v => v * .8); }
      im.data[o] = col[0]; im.data[o + 1] = col[1]; im.data[o + 2] = col[2]; im.data[o + 3] = 255; }
    x.putImageData(im, 0, 0); return c; }

  return { MW, MD, TW, PITCH, SINP, COSP, TRIBES, VOLC, FROST, SWAMP, SAV, LAKE, RIVER, FORDS, HM, HN, h, biome, isLava, GC, GN, BLOCK, OCC, cell, free, walk, path, line, build, setGround, U, minimap, hash, vnoise, fbm, riverD, roadD, clamp, lerp, sstep };
})();
