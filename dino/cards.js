'use strict';
/* dino/cards.js = every 2D pixel picture in the 3D world of ศึกเผ่าไดโน (people, dinosaurs, buildings, trees, effects).
   A card faces the camera, 1 sprite pixel = 1 texel, its foot point snapped to the texel grid; its depth is the foot point's
   depth plus the ground below it, so cards sort like 2D sprites and never cut into the hill behind them. One instanced draw per
   atlas page (art/dino/atlas_<n>.png + sprites.json from tools/art/dino_pack.py). */
const CARDS = (() => {
  const MAXC = 9000;
  let ATL = null; const pages = [], layers = [];
  const camV = { value: new THREE.Matrix4() };
  const LIGHT = { value: new THREE.Vector3(1, 1, 1) };
  const TANP = Math.tan(WORLD.PITCH);
  function layer(tex, w, h) {
    const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1); q.translate(.5, -.5, 0);
    const pos = q.attributes.position; for (let k = 0; k < pos.count; k++) pos.setY(k, -pos.getY(k));   /* x right, y DOWN in [0, 1] */
    g.index = q.index; g.setAttribute('position', pos);
    const A = (n, s) => { const b = new THREE.InstancedBufferAttribute(new Float32Array(MAXC * s), s); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, b); return b; };
    const L = { g, n: 0, aPos: A('aPos', 3), aFr: A('aFr', 4), aPv: A('aPv', 4), aCol: A('aCol', 4) };
    const mat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { map: { value: tex }, page: { value: new THREE.Vector2(w, h) }, tw: { value: WORLD.TW }, light: LIGHT },
      vertexShader: `attribute vec3 aPos; attribute vec4 aFr, aPv, aCol; uniform vec2 page; uniform float tw; varying vec2 vUv; varying vec4 vCol; varying float vCut;
        void main(){ vec4 va = viewMatrix * vec4(aPos, 1.); va.xy = floor(va.xy / tw + .5) * tw;
          vec2 p = position.xy * aFr.zw; vec2 d = vec2((p.x - aPv.x) * aPv.z, -(p.y - aPv.y)) * tw * aPv.w;
          float bias = max(0., p.y - aPv.y) * tw * aPv.w / ${TANP.toFixed(4)} + .06;
          gl_Position = projectionMatrix * vec4(va.xy + d, va.z + bias, 1.);
          vUv = (aFr.xy + p) / page; vCol = aCol; vCut = position.y; }`,
      fragmentShader: `uniform sampler2D map; uniform vec3 light; varying vec2 vUv; varying vec4 vCol; varying float vCut;
        void main(){ vec4 c = texture2D(map, vUv); if (c.a < .5) discard;
          float a = vCol.a; if (a < -1.5) { if (vCut < -a - 2.) discard; a = 0.; }   /* building going up: only the part below the line */
          vec3 col = c.rgb * vCol.rgb * light; if (a > 0.) col = mix(col, vec3(1., .97, .9), a); if (a < 0.) col = mix(col, vec3(dot(col, vec3(.3, .55, .15))) * vec3(.7, .85, 1.1), -a);
          gl_FragColor = vec4(col, 0.); }` });
    const m = new THREE.Mesh(g, mat); m.frustumCulled = false; L.m = m; return L;
  }
  /* blob shadows: soft dark ellipses on the ground under everything that stands */
  const BL = (() => { const N = 6000, g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(2, 2); q.rotateX(-Math.PI / 2); g.index = q.index; g.setAttribute('position', q.attributes.position);
    const a = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aB', a);
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { tw: { value: WORLD.TW } },
      vertexShader: 'attribute vec4 aB; varying vec2 vP; void main(){ vP = position.xz; vec3 p = aB.xyz + vec3(position.x * aB.w, .04, position.z * aB.w * .55); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }',
      fragmentShader: 'varying vec2 vP; void main(){ float r = length(vP); if (r > 1.) discard; gl_FragColor = vec4(.16, .1, .2, r < .72 ? .34 : .18); }' }));
    m.frustumCulled = false; m.renderOrder = 1; return { m, a, n: 0, N }; })();
  /* additive glows: fire, lava, magic, sparks */
  const GL = (() => { const N = 3000, g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1); g.index = q.index; g.setAttribute('position', q.attributes.position);
    const aP = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4), aC = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4); aP.setUsage(THREE.DynamicDrawUsage); aC.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aP', aP); g.setAttribute('aC', aC);
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: true, blending: THREE.AdditiveBlending, uniforms: { tw: { value: WORLD.TW } },
      vertexShader: 'attribute vec4 aP, aC; uniform float tw; varying vec2 vP; varying vec4 vC; void main(){ vP = position.xy; vC = aC; vec4 v = viewMatrix * vec4(aP.xyz, 1.); v.xy += position.xy * aP.w; v.z += aP.w; gl_Position = projectionMatrix * v; }',
      fragmentShader: 'uniform float tw; varying vec2 vP; varying vec4 vC; void main(){ float r = length(vP) * 2.; if (r > 1.) discard; float k = r < .45 ? 1. : r < .75 ? .55 : .22; gl_FragColor = vec4(vC.rgb * vC.a * k, 0.); }' }));
    m.frustumCulled = false; m.renderOrder = 6; return { m, aP, aC, n: 0, N }; })();

  async function load(scene) {
    ATL = await (await fetch('art/dino/sprites.json?v=' + (window.DINO_V || 1))).json();
    const tl = new THREE.TextureLoader();
    await Promise.all(Array.from({ length: ATL.pages }, (_, i) => new Promise(res => tl.load(`art/dino/atlas_${i}.png?v=${window.DINO_V || 1}`, t => {
      t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.flipY = false; t.needsUpdate = true; pages[i] = t; res(); }, undefined, () => res()))));
    codeSprites();
    for (let i = 0; i < pages.length; i++) { const L = layer(pages[i], pages[i].image.width, pages[i].image.height); layers.push(L); scene.add(L.m); }
    scene.add(BL.m, GL.m);
    return ATL;
  }
  /* small pictures made in code (free): sling stone, dart, spear, axe, fire bolt, poison blob, egg glow, carried loads, rubble */
  function codeSprites() {
    const c = document.createElement('canvas'); c.width = 64; c.height = 32; const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
    const px = (col, pts) => { x.fillStyle = col; for (const [a, b, w = 1, h = 1] of pts) x.fillRect(a, b, w, h); };
    px('#2a2230', [[1, 0, 3, 1], [0, 1, 5, 3], [1, 4, 3, 1]]); px('#9a9288', [[1, 1, 3, 3]]); px('#d8d0c0', [[1, 1, 1, 1]]);                  /* stone 0,0 5x5 */
    px('#3a2a1e', [[6, 1, 9, 1]]); px('#c8b050', [[15, 1, 2, 1]]); px('#3ad070', [[5, 1, 1, 1]]);                                        /* dart 5,0 12x3 */
    px('#2a1a10', [[18, 1, 14, 2]]); px('#8a5a30', [[19, 1, 12, 1]]); px('#cfd4dc', [[32, 0, 3, 4], [35, 1, 1, 2]]);                          /* spear 18,0 18x4 */
    px('#2a1a10', [[38, 0, 2, 7]]); px('#7a5030', [[38, 1, 1, 5]]); px('#8c8c96', [[40, 0, 4, 3]]);                                       /* axe 38,0 6x7 */
    px('#ffec9a', [[2, 10, 3, 3]]); px('#ff9a2a', [[1, 9, 5, 1], [1, 13, 5, 1], [0, 10, 1, 3], [6, 10, 1, 3]]); px('#ffcf50', [[1, 10, 1, 1]]);  /* firebolt 0,9 7x5 */
    px('#4ae070', [[10, 10, 4, 3], [11, 9, 2, 5]]); px('#b8ff9a', [[11, 10, 1, 1]]);                                                       /* poison 9,9 6x6 */
    px('#6b4a2a', [[18, 10, 7, 4]]); px('#8a6236', [[18, 10, 7, 1]]); px('#2a1a10', [[17, 10, 1, 4], [25, 10, 1, 4]]);                        /* wood load 17,9 */
    px('#8a8a90', [[28, 10, 5, 4]]); px('#b0b0b8', [[28, 10, 3, 1]]); px('#3a3a40', [[27, 10, 1, 4], [33, 10, 1, 4]]);                        /* stone load 27,9 */
    px('#c03040', [[37, 11, 2, 2], [40, 10, 2, 2], [39, 13, 2, 2]]); px('#3a8030', [[38, 9, 2, 1]]);                                          /* berry load 36,9 */
    px('#ece6d6', [[45, 11, 7, 2], [44, 10, 2, 2], [44, 13, 2, 2], [51, 10, 2, 2], [51, 13, 2, 2]]);                                           /* bone load 44,9 */
    px('#7a6a58', [[0, 20, 22, 6], [3, 18, 15, 3]]); px('#5a4c3e', [[2, 24, 6, 3], [12, 23, 8, 3]]); px('#9a8a74', [[6, 19, 6, 2], [16, 21, 4, 2]]); /* rubble 0,17 22x10 */
    px('#f2ead8', [[30, 18, 6, 8], [31, 17, 4, 1], [31, 26, 4, 1]]); px('#c89a5a', [[31, 20, 1, 1], [33, 22, 1, 1], [32, 24, 1, 1]]);             /* egg 29,16 */
    const t = new THREE.CanvasTexture(c); t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.flipY = false;
    const pi = pages.length; pages.push(t); t.image = c;
    const S = (name, x0, y0, w, h, ox, oy) => { const f = ATL.frames.length; ATL.frames.push([pi, x0, y0, w, h, ox, oy]); ATL.sprites[name] = { kind: 'code', w, h, tall: h, anims: { stand: { se: [f] } } }; };
    S('p_stone', 0, 0, 5, 5, 2, 2); S('p_dart', 5, 0, 12, 3, 6, 1); S('p_spear', 18, 0, 18, 4, 9, 2); S('p_axe', 38, 0, 6, 7, 3, 3); S('p_fire', 0, 9, 7, 5, 3, 2); S('p_poison', 9, 9, 6, 6, 3, 3);
    S('l_wood', 17, 9, 9, 6, 4, 8); S('l_stone', 27, 9, 7, 6, 3, 8); S('l_food', 36, 9, 7, 6, 3, 8); S('l_bone', 44, 9, 9, 6, 4, 8); S('rubble', 0, 17, 22, 10, 11, 8); S('egg', 29, 16, 8, 11, 4, 10);
  }
  const DIRS = ['e', 'se', 's', 'sw', 'w', 'nw', 'n', 'ne'];
  const MIR = { w: 'e', sw: 'se', nw: 'ne', e: 'w', se: 'sw', ne: 'nw' };
  /* pick the frames of an animation for a facing; beasts / objects have one facing (se) and are mirrored for the west half */
  function frames(spr, anim, dir) {
    const S = ATL.sprites[spr]; if (!S) return null; let A = S.anims[anim] || S.anims.stand; if (!A) return null;
    if (A[dir]) return { f: A[dir], flip: 1 };
    if (S.kind !== 'char') { const west = dir === 'w' || dir === 'sw' || dir === 'nw' || dir === 's'; return { f: A.se || Object.values(A)[0], flip: (west && dir !== 's') ? -1 : 1 }; }
    if (MIR[dir] && A[MIR[dir]]) return { f: A[MIR[dir]], flip: -1 };
    const i = DIRS.indexOf(dir); for (let k = 1; k < 4; k++) for (const s of [1, -1]) { const d = DIRS[(i + s * k + 8) % 8]; if (A[d]) return { f: A[d], flip: 1 }; }
    const any = Object.values(A)[0]; return { f: any, flip: 1 };
  }
  function len(spr, anim) { const S = ATL.sprites[spr]; if (!S || !S.anims[anim]) return 0; const v = Object.values(S.anims[anim])[0]; return v.length; }
  /* draw one card: o = { flip, tint [r,g,b], flash, grey, rise (0-1 building going up), scale } */
  const view = { x0: 0, x1: 0, z0: 0, z1: 0 };
  function put(spr, anim, dir, fi, x, y, z, o) {
    if (x < view.x0 || x > view.x1 || z < view.z0 || z > view.z1) return false;
    const F = frames(spr, anim, dir); if (!F) return false; const f = ATL.frames[F.f[Math.min(F.f.length - 1, Math.max(0, fi | 0))]]; if (!f || f[0] < 0) return false;
    const L = layers[f[0]]; if (!L || L.n >= MAXC) return false; const n = L.n++, sc = (o && o.scale) || 1;
    L.aPos.array.set([x, y, z], n * 3); L.aFr.array.set([f[1], f[2], f[3], f[4]], n * 4);
    L.aPv.array.set([f[5], f[6], F.flip * ((o && o.flip) || 1), sc], n * 4);
    const t = (o && o.tint) || null;
    let a = o ? (o.flash || 0) - (o.grey || 0) : 0; if (o && o.rise != null && o.rise < 1) a = -(2 + (1 - o.rise));
    L.aCol.array.set([t ? t[0] : 1, t ? t[1] : 1, t ? t[2] : 1, a], n * 4); return true;
  }
  function blob(x, y, z, r) { if (x < view.x0 - 4 || x > view.x1 + 4 || z < view.z0 - 4 || z > view.z1 + 4 || BL.n >= BL.N) return; BL.a.array.set([x, y, z, r], BL.n++ * 4); }
  function glow(x, y, z, s, c, a = 1) { if (GL.n >= GL.N || x < view.x0 - 6 || x > view.x1 + 6 || z < view.z0 - 6 || z > view.z1 + 6) return; const i = GL.n++ * 4; GL.aP.array.set([x, y, z, s], i); GL.aC.array.set([(c >> 16 & 255) / 255, (c >> 8 & 255) / 255, (c & 255) / 255, a], i); }
  function begin(camera, pad) {
    for (const L of layers) L.n = 0; BL.n = 0; GL.n = 0;
    const w = (camera.right - camera.left) / 2, hgt = (camera.top - camera.bottom) / 2 / WORLD.SINP;
    view.x0 = camera.userData.lx - w - pad; view.x1 = camera.userData.lx + w + pad; view.z0 = camera.userData.lz - hgt - pad - 6; view.z1 = camera.userData.lz + hgt + pad + 4;
  }
  function end() {
    for (const L of layers) { L.g.instanceCount = L.n; for (const a of [L.aPos, L.aFr, L.aPv, L.aCol]) a.needsUpdate = true; }
    BL.m.geometry.instanceCount = BL.n; BL.a.needsUpdate = true; GL.m.geometry.instanceCount = GL.n; GL.aP.needsUpdate = GL.aC.needsUpdate = true;
  }
  return { load, put, blob, glow, begin, end, frames, len, view, LIGHT, get ATL() { return ATL; }, sprite: k => ATL && ATL.sprites[k] };
})();
