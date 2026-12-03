/* STUDIO LOOK for our three.js (r147) games: the soft "render studio" look of the KayKit promo pictures, in real time (owner 2026-12-03
   "อยากให้โมเดลดูสวยกว่านี้ แบบตอนอยู่ในสตูดิโอตอนโหลด"). Three parts, each usable alone:
     STUDIO.matte(root)          matte materials (no plastic shine), glowing parts (KayKit "Glow" material, *_Eyes meshes) pushed past white so they bloom
     STUDIO.lights(scene, opt)   warm key light with soft shadows + cool fill + rim from behind + sky / ground ambient
                                 (opt: target, span = half the size of the lit area, dir = toward the key light, ambient / key / fill / rim strengths)
     STUDIO.post(renderer, opt)  .render(scene, camera): the scene goes to a float target with a depth texture, then
                                 soft ambient occlusion from the depth (dark creases under chins, between parts, where things touch the ground),
                                 a small bloom for the glowing parts, a gentle film curve, vignette, and FXAA. `.set({...})` changes numbers live.
   Every number to tune is in DEF below. Works with perspective and orthographic cameras. Needs WebGL2 (every phone since ~2018). */
const STUDIO = (() => {
  const DEF = {
    ao: 1.3, aoRadius: .55, aoBias: .04, aoTint: 0x2a2140,      // strength, reach in world units (about a hand of a 2.4 unit tall character), colour of the dark
    bloom: .9, bloomAt: 1.2,                                    // glow strength, how bright a pixel must be (1 = white) before it glows
    exposure: .95, contrast: 1.0, saturation: 1.04, vignette: .28,
    backdrop: null,                                              // [centre, edge] colours = a studio backdrop wherever nothing was drawn; null = keep what the scene drew
    fxaa: true, scale: 1,                                        // scale < 1 renders smaller (slow phones)
  };
  const V = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
  const VIEW = `uniform sampler2D tDepth; uniform mat4 projInv;
    vec3 viewPos(vec2 uv) { vec4 v = projInv * vec4(uv * 2. - 1., texture2D(tDepth, uv).x * 2. - 1., 1.); return v.xyz / v.w; }`;
  const F_AO = `precision highp float; varying vec2 vUv; ${VIEW} uniform mat4 proj; uniform vec2 res; uniform float radius, bias; uniform vec3 kernel[16];
    void main() { if (texture2D(tDepth, vUv).x >= 1.) { gl_FragColor = vec4(1.); return; }
      vec3 p = viewPos(vUv), e = vec3(1. / res, 0.);
      vec3 px = viewPos(vUv + e.xz) - p, nx = p - viewPos(vUv - e.xz), py = viewPos(vUv + e.zy) - p, ny = p - viewPos(vUv - e.zy);
      vec3 n = normalize(cross(abs(px.z) < abs(nx.z) ? px : nx, abs(py.z) < abs(ny.z) ? py : ny));   /* the facet's normal from the depth: no extra pass */
      float a = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) * 6.2831853;
      vec3 r = vec3(cos(a), sin(a), 0.), t = normalize(r - n * dot(r, n)), b = cross(n, t); float occ = 0.;
      for (int i = 0; i < 16; i++) { vec3 s = p + (t * kernel[i].x + b * kernel[i].y + n * kernel[i].z) * radius; vec4 c = proj * vec4(s, 1.); vec2 uv = c.xy / c.w * .5 + .5;
        float z = viewPos(uv).z; occ += step(s.z + bias, z) * smoothstep(0., 1., radius / max(abs(p.z - z), 1e-4)); }
      gl_FragColor = vec4(vec3(1. - occ / 16.), 1.); }`;
  const F_BRIGHT = 'precision highp float; varying vec2 vUv; uniform sampler2D tColor; uniform float at; void main() { vec3 c = texture2D(tColor, vUv).rgb; float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * max(l - at, 0.) / max(l, 1e-4), 1.); }';
  const F_BLUR = `precision highp float; varying vec2 vUv; uniform sampler2D tColor; uniform vec2 dir;
    void main() { vec3 c = texture2D(tColor, vUv).rgb * .227; c += (texture2D(tColor, vUv + dir * 1.385).rgb + texture2D(tColor, vUv - dir * 1.385).rgb) * .316; c += (texture2D(tColor, vUv + dir * 3.231).rgb + texture2D(tColor, vUv - dir * 3.231).rgb) * .0703; gl_FragColor = vec4(c, 1.); }`;
  const F_MIX = `precision highp float; varying vec2 vUv; ${VIEW} uniform sampler2D tColor, tAO, tBloom; uniform vec2 res; uniform vec3 aoTint, bgIn, bgOut; uniform float ao, bloom, exposure, contrast, saturation, vignette, useBg;
    void main() { vec3 c = texture2D(tColor, vUv).rgb; float d = texture2D(tDepth, vUv).x, z0 = viewPos(vUv).z, o = 0., ws = 0.;
      for (int x = -2; x <= 2; x++) for (int y = -2; y <= 2; y++) { vec2 uv = vUv + vec2(float(x), float(y)) * 1.5 / res; float w = 1. / (.03 + abs(viewPos(uv).z - z0) * 6.); o += texture2D(tAO, uv).r * w; ws += w; }   /* blur the grainy AO, not across edges */
      o = pow(clamp(o / ws, 0., 1.), ao); c *= mix(aoTint, vec3(1.), o);
      float bg = step(1., d) * useBg; c *= 1. - bg; c += texture2D(tBloom, vUv).rgb * bloom; c *= exposure;
      float m = max(c.r, max(c.g, c.b)); vec3 f = c * (2.51 * c + .03) / (c * (2.43 * c + .59) + .14);          /* film curve: bright parts roll off instead of clipping, */
      c = clamp(mix(f, c * ((m * (2.51 * m + .03)) / (m * (2.43 * m + .59) + .14)) / max(m, 1e-4), .65), 0., 1.);   /* mostly on the brightest channel so painted colours keep their hue */
      c = pow(c, vec3(1. / 2.2)); c = mix(c, mix(vec3(.5), c, contrast), 1. - bg); c = clamp(mix(vec3(dot(c, vec3(.2126, .7152, .0722))), c, saturation), 0., 1.);
      float rr = length((vUv - vec2(.5, .47)) * vec2(1.15, 1.)); vec3 back = mix(bgIn, bgOut, smoothstep(.05, .78, rr));
      c = mix(c, 1. - (1. - back) * (1. - c), bg);                                                   /* the backdrop, with the glow of bright parts over it */
      c *= 1. - vignette * smoothstep(.4, .95, rr);
      gl_FragColor = vec4(c, 1.); }`;
  const F_FXAA = `precision highp float; varying vec2 vUv; uniform sampler2D tColor; uniform vec2 res;
    void main() { vec2 inv = 1. / res; vec3 L = vec3(.299, .587, .114), m = texture2D(tColor, vUv).rgb;
      float nw = dot(texture2D(tColor, vUv + vec2(-1., -1.) * inv).rgb, L), ne = dot(texture2D(tColor, vUv + vec2(1., -1.) * inv).rgb, L), sw = dot(texture2D(tColor, vUv + vec2(-1., 1.) * inv).rgb, L), se = dot(texture2D(tColor, vUv + vec2(1., 1.) * inv).rgb, L), lm = dot(m, L);
      float lo = min(lm, min(min(nw, ne), min(sw, se))), hi = max(lm, max(max(nw, ne), max(sw, se)));
      vec2 dir = vec2(-((nw + ne) - (sw + se)), (nw + sw) - (ne + se)); float red = max((nw + ne + sw + se) * .03125, .0078125);
      dir = clamp(dir / (min(abs(dir.x), abs(dir.y)) + red), -8., 8.) * inv;
      vec3 A = .5 * (texture2D(tColor, vUv + dir * (1. / 3. - .5)).rgb + texture2D(tColor, vUv + dir * (2. / 3. - .5)).rgb), B = A * .5 + .25 * (texture2D(tColor, vUv - dir * .5).rgb + texture2D(tColor, vUv + dir * .5).rgb);
      float lb = dot(B, L); gl_FragColor = vec4(lb < lo || lb > hi ? A : B, 1.); }`;

  function matte(root, glow = 2.6) {
    root.traverse(m => { if (!m.isMesh) return; const one = q => { if (q.userData.studio) return q; const isGlow = q.name === 'Glow' || /_Eyes$/.test(m.name) || (q.emissive && (q.emissive.r + q.emissive.g + q.emissive.b) > .5 && !q.emissiveMap);
        if ('roughness' in q) { q.roughness = 1; q.metalness = 0; } if (isGlow && q.emissive) { if (q.emissive.r + q.emissive.g + q.emissive.b < .1) q.emissive.set(0xffd640); q.emissiveIntensity = glow; }
        q.userData.studio = 1; return q; };
      if (Array.isArray(m.material)) m.material.forEach(one); else if (m.material) one(m.material); });
    return root;
  }
  function lights(scene, o = {}) {
    const c = o.target || new THREE.Vector3(), span = o.span || 12, L = {}, kd = (o.dir || new THREE.Vector3(-.45, .95, .7)).clone().normalize().multiplyScalar(span * 1.3);   /* dir = toward the key light */
    L.hemi = new THREE.HemisphereLight(0xfff3e2, 0x3a3550, o.ambient ?? .58); scene.add(L.hemi);
    L.key = new THREE.DirectionalLight(0xfff0dc, o.key ?? .85); L.key.position.copy(c).add(kd); L.key.target.position.copy(c); scene.add(L.key, L.key.target);
    L.key.castShadow = true; L.key.shadow.mapSize.set(o.shadowMap || 2048, o.shadowMap || 2048); L.key.shadow.bias = -.0004; L.key.shadow.normalBias = .02; L.key.shadow.radius = 3;
    Object.assign(L.key.shadow.camera, { left: -span, right: span, top: span, bottom: -span, near: .5, far: span * 4 });
    L.fill = new THREE.DirectionalLight(0xbcd2ff, o.fill ?? .2); L.fill.position.set(c.x + span * .8, c.y + span * .3, c.z + span * .6); L.fill.target.position.copy(c); scene.add(L.fill, L.fill.target);
    L.rim = new THREE.DirectionalLight(0xd4e4ff, o.rim ?? .5); L.rim.position.set(c.x + span * .5, c.y + span * .8, c.z - span); L.rim.target.position.copy(c); scene.add(L.rim, L.rim.target);
    return L;
  }
  function post(R, opt = {}) {
    const P = Object.assign({}, DEF, opt), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), qs = new THREE.Scene(), qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); qs.add(quad); quad.frustumCulled = false;
    const mat = (f, u) => new THREE.ShaderMaterial({ vertexShader: V, fragmentShader: f, uniforms: u, depthTest: false, depthWrite: false });
    const kernel = []; for (let i = 0; i < 16; i++) { const a = i * 2.39996, r = Math.sqrt((i + .5) / 16), z = .15 + .85 * (1 - (i + .5) / 16), s = .25 + .75 * ((i + 1) / 16) ** 2, v = new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, z).normalize().multiplyScalar(s); kernel.push(v); }
    const U = { res: { value: new THREE.Vector2() }, projInv: { value: new THREE.Matrix4() }, proj: { value: new THREE.Matrix4() }, tDepth: { value: null } };
    const mAO = mat(F_AO, { tDepth: U.tDepth, projInv: U.projInv, proj: U.proj, res: U.res, radius: { value: P.aoRadius }, bias: { value: P.aoBias }, kernel: { value: kernel } });
    const mBright = mat(F_BRIGHT, { tColor: { value: null }, at: { value: P.bloomAt } }), mBlur = mat(F_BLUR, { tColor: { value: null }, dir: { value: new THREE.Vector2() } });
    const mMix = mat(F_MIX, { tDepth: U.tDepth, projInv: U.projInv, res: U.res, tColor: { value: null }, tAO: { value: null }, tBloom: { value: null }, aoTint: { value: new THREE.Color() }, bgIn: { value: new THREE.Color() }, bgOut: { value: new THREE.Color() },
      ao: { value: 1 }, bloom: { value: 1 }, exposure: { value: 1 }, contrast: { value: 1 }, saturation: { value: 1 }, vignette: { value: 0 }, useBg: { value: 0 } });
    const mFxaa = mat(F_FXAA, { tColor: { value: null }, res: U.res });
    let rtScene, rtAO, rtA, rtB, rtOut, w = 0, h = 0;
    const size = () => { const s = R.getDrawingBufferSize(new THREE.Vector2()), nw = Math.max(2, Math.round(s.x * P.scale)), nh = Math.max(2, Math.round(s.y * P.scale)); if (nw === w && nh === h) return; w = nw; h = nh;
      for (const t of [rtScene, rtAO, rtA, rtB, rtOut]) if (t) t.dispose();
      const depth = new THREE.DepthTexture(w, h); depth.type = THREE.UnsignedIntType; depth.minFilter = depth.magFilter = THREE.NearestFilter;
      rtScene = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthTexture: depth, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
      rtAO = new THREE.WebGLRenderTarget(w, h, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
      const q = () => new THREE.WebGLRenderTarget(Math.max(2, w >> 2), Math.max(2, h >> 2), { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); rtA = q(); rtB = q();
      rtOut = new THREE.WebGLRenderTarget(w, h, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); U.res.value.set(w, h); U.tDepth.value = depth; };
    const pass = (m, target) => { quad.material = m; R.setRenderTarget(target); R.render(qs, qc); };
    const lin = (c, hex) => c.set(hex).convertSRGBToLinear();
    function render(scene, cam) { size(); const tm = R.toneMapping, ac = R.autoClear; R.toneMapping = THREE.NoToneMapping; R.autoClear = true;
      R.setRenderTarget(rtScene); R.render(scene, cam);
      U.proj.value.copy(cam.projectionMatrix); U.projInv.value.copy(cam.projectionMatrixInverse);
      mAO.uniforms.radius.value = P.aoRadius; mAO.uniforms.bias.value = P.aoBias; pass(mAO, rtAO);
      mBright.uniforms.tColor.value = rtScene.texture; mBright.uniforms.at.value = P.bloomAt; pass(mBright, rtA);
      for (let i = 0; i < 2; i++) { mBlur.uniforms.tColor.value = rtA.texture; mBlur.uniforms.dir.value.set((1 + i) / rtA.width, 0); pass(mBlur, rtB); mBlur.uniforms.tColor.value = rtB.texture; mBlur.uniforms.dir.value.set(0, (1 + i) / rtA.height); pass(mBlur, rtA); }
      const u = mMix.uniforms; u.tColor.value = rtScene.texture; u.tAO.value = rtAO.texture; u.tBloom.value = rtA.texture; u.ao.value = P.ao; u.bloom.value = P.bloom; u.exposure.value = P.exposure; u.contrast.value = P.contrast; u.saturation.value = P.saturation; u.vignette.value = P.vignette;
      lin(u.aoTint.value, P.aoTint); u.useBg.value = P.backdrop ? 1 : 0; if (P.backdrop) { u.bgIn.value.set(P.backdrop[0]); u.bgOut.value.set(P.backdrop[1]); }
      if (P.fxaa) { pass(mMix, rtOut); mFxaa.uniforms.tColor.value = rtOut.texture; pass(mFxaa, null); } else pass(mMix, null);
      R.toneMapping = tm; R.autoClear = ac; }
    return { render, set: o => Object.assign(P, o), params: P };
  }
  return { DEF, matte, lights, post };
})();
if (typeof module !== 'undefined') module.exports = STUDIO;
