// luckypx/map3d.js: Live Three.js 3D Fantasy Diorama Arena for ศึกสัตว์นำโชค.
// OrthographicCamera tilted at 55° maps ground plane Y=0 1:1 to design pixels (0..W, 0..H), keeping all taps,
// drags, unit feet, and monster paths 100% pixel-exact while rendering:
// - Sculpted 3D 6x3 battle terraces with carved golden-rune stone borders, mossy/frosted turf cushions & hanging cliff vines/icicles
// - Cobblestone loop road with continuous 3D carved stone parapets, 3D arcane spawn gates, corner obelisks & warm PointLight streetlamps
// - Sinuous 3D river gorge with left-cliff cascading waterfall, floating 3D lotus pads / ice crystals, GLSL caustic/sparkle water & lantern bridge
// - Textured CC0 Quaternius 3D trees, sakura blossoms, bushes & flowers with leaf-cutout shadows & wind sway.
'use strict';
(function () {
  const PITCH = 55 * Math.PI / 180, SINP = Math.sin(PITCH), COSP = Math.cos(PITCH);
  let ren = null, natReady = false, natLoading = false;
  const NAT_MODELS = {}, NAT_TEX = {}, NAT_MAT = {};
  const CACHE = {}; // key -> { sc, cam, waterUniforms, fallUniforms, lamps, gems, swayList }
  let liveKey = '', lastDrawVT = -99;

  const col3 = hex => new THREE.Color(hex).convertSRGBToLinear();

  function ensureRenderer(pw, ph) {
    if (typeof THREE === 'undefined') return null;
    if (!ren) {
      try {
        ren = new THREE.WebGLRenderer({ antialias: true, alpha: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
        ren.outputEncoding = THREE.sRGBEncoding;
        ren.toneMapping = THREE.ACESFilmicToneMapping;
        ren.toneMappingExposure = 1.06;
        ren.shadowMap.enabled = true;
        ren.shadowMap.type = THREE.PCFSoftShadowMap;
        ren.shadowMap.autoUpdate = false;
      } catch (e) { ren = null; return null; }
    }
    if (ren.domElement.width !== pw || ren.domElement.height !== ph) ren.setSize(pw, ph, false);
    return ren;
  }

  function loadImgProm(src) {
    return new Promise(res => {
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = () => res(null);
      i.src = src;
    });
  }

  function natMat(mn, tintHex) {
    const key = mn + ':' + (tintHex || '');
    if (NAT_MAT[key]) return NAT_MAT[key];
    const card = !/Bark/.test(mn);
    const img = NAT_TEX[mn];
    let map = null;
    if (img) {
      map = new THREE.Texture(img);
      map.encoding = THREE.sRGBEncoding;
      map.needsUpdate = true;
    }
    const baseHex = tintHex || ({
      NormalTree_Leaves: 0x62c83a,
      MapleTree_Leaves: 0xff8ab8,
      BirchTree_Leaves: 0x9cd846,
      PineTree_Leaves: 0x2f885e,
      Bush_Leaves: 0x58c23a,
      Flowers: 0xffffff,
      NormalTree_Bark: 0x7c5538,
      MapleTree_Bark: 0x6e4832,
      BirchTree_Bark: 0xd8d0c5,
      PineTree_Bark: 0x5c3c24,
    })[mn] || 0xffffff;

    const m = new THREE.MeshLambertMaterial({
      map,
      color: col3(baseHex),
      alphaTest: card && map ? 0.34 : 0,
      side: card ? THREE.DoubleSide : THREE.FrontSide,
    });
    if (card && map && tintHex) {
      m.onBeforeCompile = sh => {
        sh.fragmentShader = sh.fragmentShader.replace(
          '#include <map_fragment>',
          'vec4 tx = texture2D(map, vUv); diffuseColor.a *= tx.a; float lum = dot(tx.rgb, vec3(0.3, 0.59, 0.11)) / max(0.22, max(tx.r, max(tx.g, tx.b))); diffuseColor.rgb *= 0.84 + 0.34 * lum;'
        );
      };
    }
    if (card && map) {
      m.customDepthMaterial = new THREE.MeshDepthMaterial({
        depthPacking: THREE.RGBADepthPacking,
        map,
        alphaTest: 0.34,
        side: THREE.DoubleSide,
      });
    }
    return (NAT_MAT[key] = m);
  }

  function loadNatureGLBs(onDone) {
    if (natReady || natLoading || typeof THREE === 'undefined' || !THREE.GLTFLoader) return;
    natLoading = true;
    const texNames = ['NormalTree_Leaves', 'NormalTree_Bark', 'MapleTree_Leaves', 'MapleTree_Bark', 'PineTree_Leaves', 'PineTree_Bark', 'Bush_Leaves', 'Flowers'];
    const glbList = [
      ['oak', 'art/tribe3d/nature/NormalTree_2.glb'],
      ['oak2', 'art/tribe3d/nature/NormalTree_4.glb'],
      ['sakura', 'art/tribe3d/nature/MapleTree_1.glb'],
      ['pine1', 'art/tribe3d/nature/PineTree_1.glb'],
      ['pine2', 'art/tribe3d/nature/PineTree_4.glb'],
      ['bush', 'art/tribe3d/nature/Bush_Flowers.glb'],
      ['bush2', 'art/tribe3d/nature/Bush_Large_Flowers.glb'],
      ['flower', 'art/tribe3d/nature/Flower_1_Clump.glb'],
      ['flower2', 'art/tribe3d/nature/Flower_3_Clump.glb'],
    ];
    Promise.all(texNames.map(n => loadImgProm('art/tribe3d/nature/tex/' + n + '.png').then(im => { if (im) NAT_TEX[n] = im; }))).then(() => {
      const loader = new THREE.GLTFLoader();
      let left = glbList.length;
      const doneOne = () => {
        if (--left === 0) {
          natReady = true; natLoading = false;
          for (const k in CACHE) delete CACHE[k];
          if (onDone) onDone();
        }
      };
      glbList.forEach(([k, url]) => {
        loader.load(url, g => {
          g.scene.updateMatrixWorld(true);
          g.scene.traverse(o => {
            if (o.isMesh) {
              const mn = (o.material && o.material.name || '').replace(/\.\d+$/, '');
              o.userData.mn = mn;
              if (/Tree_Leaves/.test(mn) && o.geometry) {
                o.geometry = o.geometry.clone();
                o.geometry.computeBoundingBox();
                const c = o.geometry.boundingBox.getCenter(new THREE.Vector3());
                const P = o.geometry.attributes.position, N = o.geometry.attributes.normal, v = new THREE.Vector3();
                for (let i = 0; i < P.count; i++) {
                  v.fromBufferAttribute(P, i).sub(c); v.y = v.y * 0.65 + 0.35; v.normalize();
                  N.setXYZ(i, v.x, v.y, v.z);
                }
                N.needsUpdate = true;
              }
            }
          });
          NAT_MODELS[k] = g.scene;
          doneOne();
        }, undefined, doneOne);
      });
    });
  }

  function makeRepeatTex(img, rx, ry) {
    if (!img || !img.width) return null;
    const t = new THREE.Texture(img);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(rx, ry);
    t.encoding = THREE.sRGBEncoding;
    t.anisotropy = 4;
    t.needsUpdate = true;
    return t;
  }

  function rrect(x, ox, oy, w, h, r) {
    x.beginPath();
    x.moveTo(ox + r, oy);
    x.arcTo(ox + w, oy, ox + w, oy + h, r);
    x.arcTo(ox + w, oy + h, ox, oy + h, r);
    x.arcTo(ox, oy + h, ox, oy, r);
    x.arcTo(ox, oy, ox + w, oy, r);
    x.closePath();
  }

  // Paint a rich 4x4 sculpted temple-slab + lush meadow / frost-rune atlas preserving the sculpted Gemini stone borders!
  function buildTileAtlas(IMG, snow) {
    const src = IMG[snow ? 'tiles16_snow' : 'tiles16_stone'];
    const S = 512, cs = S / 4;
    const cv = document.createElement('canvas'); cv.width = S; cv.height = S;
    const x = cv.getContext('2d');
    if (src && src.width > 16) x.drawImage(src, 0, 0, S, S);
    else { x.fillStyle = snow ? '#a6c4e2' : '#c6b89e'; x.fillRect(0, 0, S, S); }

    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        const ox = c * cs, oy = r * cs, dk = (r + c) % 2, idx = r * 4 + c;
        if (!snow) {
          // Keep outer 16% as sculpted warm sandstone rim, blend a lush sunlit turf cushion in the center with golden corner runes!
          const pad = cs * 0.15, iw = cs - pad * 2, rr = cs * 0.14;
          x.save();
          x.globalCompositeOperation = 'soft-light';
          x.fillStyle = dk ? '#ffe4b5' : '#fff3d6';
          x.fillRect(ox, oy, cs, cs);
          x.globalCompositeOperation = 'source-over';
          // bevel highlight & shadow on outer stone slab
          x.strokeStyle = 'rgba(255,250,225,.42)'; x.lineWidth = 2.5;
          rrect(x, ox + 3, oy + 3, cs - 6, cs - 6, 10); x.stroke();
          // recessed turf cushion
          rrect(x, ox + pad, oy + pad, iw, iw, rr);
          x.save(); x.clip();
          const gg = x.createLinearGradient(ox + pad, oy + pad, ox + pad + iw, oy + pad + iw);
          gg.addColorStop(0, dk ? '#82d64c' : '#9be862');
          gg.addColorStop(0.55, dk ? '#6ec43e' : '#85d64e');
          gg.addColorStop(1, dk ? '#59aa2f' : '#6ebe3b');
          x.fillStyle = gg; x.fillRect(ox + pad, oy + pad, iw, iw);
          if (IMG.tx_grass && IMG.tx_grass.width > 4) {
            x.globalAlpha = 0.22; x.globalCompositeOperation = 'multiply';
            x.drawImage(IMG.tx_grass, ox + pad, oy + pad, iw, iw);
            x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';
          }
          // inner radial sunlit glow
          const rg = x.createRadialGradient(ox + cs * 0.45, oy + cs * 0.42, 4, ox + cs * 0.5, oy + cs * 0.5, iw * 0.62);
          rg.addColorStop(0, 'rgba(255,252,190,.28)'); rg.addColorStop(1, 'rgba(255,252,190,0)');
          x.fillStyle = rg; x.fillRect(ox + pad, oy + pad, iw, iw);
          // hand-painted clover blades & tiny blossom specks near corners
          for (let k = 0; k < 5; k++) {
            const bx = ox + pad + 10 + ((idx * 29 + k * 37) % Math.floor(iw - 20));
            const by = oy + pad + 10 + ((idx * 19 + k * 43) % Math.floor(iw - 20));
            x.fillStyle = k % 2 ? 'rgba(195,255,130,.55)' : 'rgba(42,115,24,.38)';
            x.beginPath(); x.arc(bx, by, 2.2, 0, Math.PI * 2); x.fill();
          }
          if (idx % 3 === 0) {
            const fx = ox + pad + 14 + (idx * 17) % (iw - 28), fy = oy + pad + 14 + (idx * 23) % (iw - 28);
            x.fillStyle = idx % 2 ? '#fff280' : '#ffb5d8';
            for (let p = 0; p < 5; p++) { const a = p * 1.256; x.beginPath(); x.arc(fx + Math.cos(a) * 3.2, fy + Math.sin(a) * 3.2, 2.0, 0, Math.PI * 2); x.fill(); }
            x.fillStyle = '#f09818'; x.beginPath(); x.arc(fx, fy, 1.5, 0, Math.PI * 2); x.fill();
          }
          x.restore();
          // carved golden-stone lip around turf
          rrect(x, ox + pad, oy + pad, iw, iw, rr);
          x.strokeStyle = 'rgba(30,72,16,.45)'; x.lineWidth = 3.5; x.stroke();
          rrect(x, ox + pad - 2, oy + pad - 2, iw + 4, iw + 4, rr + 2);
          x.strokeStyle = 'rgba(255,225,135,.55)'; x.lineWidth = 1.8; x.stroke();
          // tiny golden corner rune dots on the stone border
          for (const [cx2, cy2] of [[ox + 10, oy + 10], [ox + cs - 10, oy + 10], [ox + 10, oy + cs - 10], [ox + cs - 10, oy + cs - 10]]) {
            x.fillStyle = 'rgba(255,215,95,.65)'; x.beginPath(); x.arc(cx2, cy2, 2.4, 0, Math.PI * 2); x.fill();
          }
          x.restore();
        } else {
          // Snow map: sculpted glacial marble border + shimmering sapphire-frost inner rune slab!
          const pad = cs * 0.14, iw = cs - pad * 2, rr = cs * 0.13;
          x.save();
          x.globalCompositeOperation = 'soft-light';
          x.fillStyle = dk ? '#8ec8ff' : '#eaf7ff';
          x.fillRect(ox, oy, cs, cs);
          x.globalCompositeOperation = 'source-over';
          rrect(x, ox + pad, oy + pad, iw, iw, rr);
          x.save(); x.clip();
          const ig = x.createLinearGradient(ox + pad, oy + pad, ox + pad + iw, oy + pad + iw);
          ig.addColorStop(0, dk ? 'rgba(175,220,252,.62)' : 'rgba(218,242,255,.68)');
          ig.addColorStop(1, dk ? 'rgba(135,190,238,.62)' : 'rgba(182,222,250,.68)');
          x.fillStyle = ig; x.fillRect(ox + pad, oy + pad, iw, iw);
          // faint glowing frost rune diamond in center
          x.strokeStyle = 'rgba(230,250,255,.48)'; x.lineWidth = 2;
          x.beginPath();
          x.moveTo(ox + cs * 0.5, oy + pad + 14);
          x.lineTo(ox + cs - pad - 14, oy + cs * 0.5);
          x.lineTo(ox + cs * 0.5, oy + cs - pad - 14);
          x.lineTo(ox + pad + 14, oy + cs * 0.5);
          x.closePath(); x.stroke();
          x.restore();
          rrect(x, ox + pad, oy + pad, iw, iw, rr);
          x.strokeStyle = 'rgba(70,125,185,.42)'; x.lineWidth = 3; x.stroke();
          rrect(x, ox + 4, oy + 4, cs - 8, cs - 8, 9);
          x.strokeStyle = 'rgba(255,255,255,.55)'; x.lineWidth = 2; x.stroke();
          // corner snow cushions
          if (idx % 2 === 0) {
            x.fillStyle = 'rgba(255,255,255,.88)';
            x.beginPath(); x.ellipse(ox + 18, oy + 12, 13, 6, -0.3, 0, Math.PI * 2); x.fill();
          }
          x.restore();
        }
      }
    }
    const tex = new THREE.CanvasTexture(cv);
    tex.encoding = THREE.sRGBEncoding;
    tex.anisotropy = 4;
    return tex;
  }

  function makeCellGeo(w, h, d, cellIdx, sideMat, topMat) {
    const g = new THREE.BoxGeometry(w, h, d);
    const uv = g.attributes.uv;
    const u0 = (cellIdx % 4) * 0.25 + 0.004, v0 = 0.75 - Math.floor(cellIdx / 4) * 0.25 + 0.004, sp = 0.242;
    uv.setXY(8, u0, v0 + sp);
    uv.setXY(9, u0 + sp, v0 + sp);
    uv.setXY(10, u0, v0);
    uv.setXY(11, u0 + sp, v0);
    uv.needsUpdate = true;
    return new THREE.Mesh(g, [sideMat, sideMat, topMat, sideMat, sideMat, sideMat]);
  }

  function addBox(sc, w, h, d, x, y, z, mat, cast = true, recv = true) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = recv;
    sc.add(m); return m;
  }

  function addBoulderCluster(sc, x, y, z, s, rockMat, capMat, r) {
    const g = new THREE.Group(); g.position.set(x, y, z);
    for (let i = 0; i < 3; i++) {
      const rad = s * (i === 0 ? 1 : 0.62 + r() * 0.25);
      const m = new THREE.Mesh(new THREE.DodecahedronGeometry(rad, 0), rockMat);
      const ox = i === 0 ? 0 : (i === 1 ? -s * 0.75 : s * 0.7), oz = i === 0 ? 0 : (r() - 0.5) * s * 0.7;
      m.position.set(ox, rad * 0.35, oz);
      m.scale.set(1.25, 0.78, 1.05);
      m.rotation.set(r() * 2, r() * 3, r() * 0.5);
      m.castShadow = true; m.receiveShadow = true;
      g.add(m);
      if (capMat) {
        const cap = new THREE.Mesh(new THREE.DodecahedronGeometry(rad * 0.82, 0), capMat);
        cap.position.set(ox, rad * 0.68, oz);
        cap.scale.set(1.22, 0.34, 1.0);
        cap.rotation.copy(m.rotation);
        cap.receiveShadow = true;
        g.add(cap);
      }
    }
    sc.add(g);
  }

  function addCrystalCluster(sc, x, y, z, s, hexCol, glowCol) {
    const g = new THREE.Group(); g.position.set(x, y, z);
    const mat = new THREE.MeshStandardMaterial({
      color: col3(hexCol), emissive: col3(glowCol), emissiveIntensity: 0.48,
      roughness: 0.18, metalness: 0.15, flatShading: true
    });
    for (const [ox, oz, h, rad, rx, rz] of [[0, 0, s * 2.3, s * 0.48, 0.08, -0.06], [-s * 0.45, s * 0.25, s * 1.6, s * 0.36, -0.22, 0.28], [s * 0.42, -s * 0.2, s * 1.45, s * 0.32, 0.18, -0.26]]) {
      const m = new THREE.Mesh(new THREE.ConeGeometry(rad, h, 5), mat);
      m.position.set(ox, h * 0.42, oz);
      m.rotation.set(rx, ox * 2, rz);
      m.castShadow = true;
      g.add(m);
    }
    sc.add(g);
  }

  function addLotusPad(sc, x, y, z, s, hasFlower, swayList) {
    const g = new THREE.Group(); g.position.set(x, y, z);
    const padMat = new THREE.MeshLambertMaterial({ color: col3(0x3cb84a) });
    const rimMat = new THREE.MeshLambertMaterial({ color: col3(0x74e068) });
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(s, s * 0.95, 0.6, 10, 1, false, 0.25, Math.PI * 1.85), padMat);
    pad.scale.set(1.15, 1, 0.92); g.add(pad);
    const inner = new THREE.Mesh(new THREE.CylinderGeometry(s * 0.72, s * 0.7, 0.66, 9, 1, false, 0.3, Math.PI * 1.8), rimMat);
    inner.scale.set(1.15, 1, 0.92); g.add(inner);
    if (hasFlower) {
      const petalMat = new THREE.MeshBasicMaterial({ color: 0xff9ec8 });
      const coreMat = new THREE.MeshBasicMaterial({ color: 0xffe46b });
      for (let i = 0; i < 6; i++) {
        const a = i * Math.PI / 3;
        const p = new THREE.Mesh(new THREE.ConeGeometry(s * 0.26, s * 0.65, 4), petalMat);
        p.position.set(Math.cos(a) * s * 0.26, 1.1, Math.sin(a) * s * 0.24);
        p.rotation.z = -Math.cos(a) * 0.55; p.rotation.x = Math.sin(a) * 0.55;
        g.add(p);
      }
      const c = new THREE.Mesh(new THREE.SphereGeometry(s * 0.22, 6, 5), coreMat);
      c.position.y = 1.3; g.add(c);
    }
    g.userData.phase = x * 0.11 + z * 0.07;
    g.userData.floatBaseY = y;
    swayList.push(g);
    sc.add(g);
  }

  function addObelisk(sc, x, y, z, stoneMat, goldMat, gemColor) {
    const g = new THREE.Group(); g.position.set(x, y, z);
    const base = new THREE.Mesh(new THREE.BoxGeometry(7.6, 5.2, 7.6), stoneMat);
    base.position.y = 1.5; base.castShadow = true; base.receiveShadow = true; g.add(base);
    const trim = new THREE.Mesh(new THREE.BoxGeometry(8.2, 1.1, 8.2), goldMat);
    trim.position.y = 4.1; g.add(trim);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 3.3, 8.6, 6), stoneMat);
    shaft.position.y = 8.0; shaft.castShadow = true; shaft.receiveShadow = true; g.add(shaft);
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.2, 1.4, 6), goldMat);
    ring.position.y = 12.0; ring.castShadow = true; g.add(ring);
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(3.0, 0), new THREE.MeshBasicMaterial({ color: gemColor }));
    gem.position.y = 15.8; gem.scale.set(0.86, 1.38, 0.86); g.add(gem);
    sc.add(g); return gem;
  }

  // Ornate 3D Arcane Spawn Portal Archway right over the monster spawn corner
  function addPortalArch(sc, x, y, z, snow, goldMat, gems) {
    const g = new THREE.Group(); g.position.set(x, y, z);
    const darkStone = new THREE.MeshStandardMaterial({ color: col3(snow ? 0x3b4d70 : 0x3f324d), roughness: 0.78, flatShading: true });
    const runeMat = new THREE.MeshBasicMaterial({ color: snow ? 0x8be8ff : 0xd97aff });
    for (const sx of [-9.5, 9.5]) {
      const pBase = new THREE.Mesh(new THREE.BoxGeometry(4.6, 3.4, 4.6), darkStone);
      pBase.position.set(sx, 1.7, 0); pBase.castShadow = true; g.add(pBase);
      const col = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 2.2, 12.5, 6), darkStone);
      col.position.set(sx, 8.0, 0); col.castShadow = true; g.add(col);
      const band = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 1.2, 6), goldMat);
      band.position.set(sx, 12.2, 0); g.add(band);
      const orb = new THREE.Mesh(new THREE.OctahedronGeometry(1.9, 0), runeMat);
      orb.position.set(sx, 15.6, 0); orb.userData.baseY = 15.6;
      gems.push(orb); g.add(orb);
    }
    // Curved lintel crown connecting the twin portal pillars
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(22, 2.2, 3.6), darkStone);
    lintel.position.set(0, 14.2, -1.5); lintel.castShadow = true; g.add(lintel);
    const crest = new THREE.Mesh(new THREE.OctahedronGeometry(2.6, 0), runeMat);
    crest.position.set(0, 17.2, -1.5); crest.userData.baseY = 17.2;
    gems.push(crest); g.add(crest);
    sc.add(g);
  }

  function addStreetLamp(sc, x, y, z, snow, lamps, withPointLight) {
    const g = new THREE.Group(); g.position.set(x, y, z);
    const iron = new THREE.MeshStandardMaterial({ color: col3(0x2d2936), roughness: 0.55, metalness: 0.35 });
    const brass = new THREE.MeshStandardMaterial({ color: col3(0xf0b840), roughness: 0.32, metalness: 0.58 });
    const glass = new THREE.MeshBasicMaterial({ color: 0xffec9e });
    const post = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 2.0, 16, 6), iron);
    post.position.y = 8; post.castShadow = true; g.add(post);
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 1.8, 1.6, 6), brass);
    collar.position.y = 15.5; g.add(collar);
    const lantern = new THREE.Mesh(new THREE.CylinderGeometry(2.9, 2.2, 5.6, 6), glass);
    lantern.position.y = 18.8; g.add(lantern);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(4.6, 3.9, 6), snow ? new THREE.MeshStandardMaterial({ color: col3(0xeef7ff), roughness: 0.68 }) : iron);
    cap.position.y = 22.9; cap.castShadow = true; g.add(cap);
    if (withPointLight) {
      const pl = new THREE.PointLight(snow ? 0xffb44c : 0xffca62, snow ? 0.85 : 0.72, 92, 1.8);
      pl.position.set(x, y + 19, z);
      sc.add(pl);
      lamps.push(pl);
    }
    sc.add(g);
  }

  function placeNature(sc, key, x, y, z, scale, rotY, snow, swayList) {
    const src = NAT_MODELS[key];
    if (src) {
      const g = src.clone(true);
      const tint = snow
        ? ({ PineTree_Leaves: 0x7bc8dc, Bush_Leaves: 0x90d4e8, NormalTree_Leaves: 0x88ccdf })
        : (key === 'sakura' ? { MapleTree_Leaves: 0xff9ec8 } : {});
      g.traverse(o => {
        if (o.isMesh) {
          const mn = o.userData.mn || (o.material && o.material.name || '').replace(/\.\d+$/, '');
          const m = natMat(mn, tint[mn]);
          o.material = m;
          if (m.customDepthMaterial) o.customDepthMaterial = m.customDepthMaterial;
          o.castShadow = true; o.receiveShadow = true;
        }
      });
      g.position.set(x, y, z);
      g.scale.setScalar(scale);
      g.rotation.y = rotY;
      g.userData.phase = x * 0.07 + z * 0.05;
      swayList.push(g);
      sc.add(g);
      return;
    }
    const g = new THREE.Group(); g.position.set(x, y, z);
    const bark = new THREE.MeshLambertMaterial({ color: col3(0x6b4426) });
    const tr = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 3.0, 14, 6), bark);
    tr.position.y = 7; tr.castShadow = true; g.add(tr);
    const leafHex = snow ? 0x4b8e98 : (key === 'sakura' ? 0xff85b2 : key === 'bush' || key === 'bush2' ? 0x58bd3a : 0x5ec438);
    const leafMat = new THREE.MeshLambertMaterial({ color: col3(leafHex) });
    if (snow && /pine/.test(key)) {
      const snowMat = new THREE.MeshLambertMaterial({ color: col3(0xf0f8ff) });
      for (let t = 0; t < 3; t++) {
        const cone = new THREE.Mesh(new THREE.ConeGeometry(11 - t * 2.4, 13 - t * 1.5, 7), leafMat);
        cone.position.y = 13 + t * 7.5; cone.castShadow = true; g.add(cone);
        const cap = new THREE.Mesh(new THREE.ConeGeometry(9.2 - t * 2.0, 5.5, 7), snowMat);
        cap.position.y = 16.5 + t * 7.5; g.add(cap);
      }
    } else if (/bush|flower/.test(key)) {
      for (const [ox, oy, oz, rr] of [[0, 4.5, 0, 6], [-4, 3.5, 2, 4.5], [4, 3.5, -1, 4.5]]) {
        const b = new THREE.Mesh(new THREE.DodecahedronGeometry(rr, 1), leafMat);
        b.position.set(ox, oy, oz); b.castShadow = true; g.add(b);
      }
    } else {
      for (const [ox, oy, oz, rr] of [[0, 21, 0, 10], [-6, 17, 3, 7.5], [6, 17, -2, 7.5], [0, 26, -2, 7]]) {
        const b = new THREE.Mesh(new THREE.DodecahedronGeometry(rr, 1), leafMat);
        b.position.set(ox, oy, oz); b.castShadow = true; g.add(b);
      }
    }
    g.scale.setScalar(scale / 6.5);
    g.userData.phase = x * 0.07 + z * 0.05;
    swayList.push(g);
    sc.add(g);
  }

  function makeWaterMaterial(snow) {
    const uniforms = {
      uTime: { value: 0 },
      uSnow: { value: snow ? 1.0 : 0.0 },
      uDeep: { value: col3(snow ? 0x1d68a8 : 0x0b5e9e) },
      uMid: { value: col3(snow ? 0x4db8eb : 0x1aa6db) },
      uShallow: { value: col3(snow ? 0x9eeaff : 0x45e2ef) },
      uFoam: { value: col3(snow ? 0xf6fcff : 0xeeffff) },
      uGold: { value: col3(snow ? 0xcff6ff : 0xfff0b5) },
    };
    const mat = new THREE.ShaderMaterial({
      uniforms,
      transparent: true,
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vWp;
        void main() {
          vUv = uv;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWp = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uSnow;
        uniform vec3 uDeep;
        uniform vec3 uMid;
        uniform vec3 uShallow;
        uniform vec3 uFoam;
        uniform vec3 uGold;
        varying vec2 vUv;
        varying vec3 vWp;
        float wave(vec2 p) {
          return sin(p.x * 0.10 + uTime * 2.0) * cos(p.y * 0.15 - uTime * 1.4)
               + 0.55 * sin(p.x * 0.22 - uTime * 2.6 + sin(p.y * 0.18));
        }
        void main() {
          float edge = min(vUv.y, 1.0 - vUv.y) * 2.0;
          float w = wave(vWp.xz);
          float w2 = wave(vWp.xz * 1.85 + vec2(17.0, -9.0));
          vec3 col = mix(uShallow, uMid, smoothstep(0.04, 0.42, edge));
          col = mix(col, uDeep, smoothstep(0.38, 0.88, edge));
          // dual-layer luminous caustic web
          float caust = smoothstep(0.48, 0.92, w * 0.5 + w2 * 0.38 + 0.26);
          col = mix(col, uFoam, caust * (uSnow > 0.5 ? 0.40 : 0.30));
          // warm sun / bridge-lantern shimmer in center stream
          float spec = smoothstep(0.84, 0.99, sin(vWp.x * 0.31 - uTime * 3.4) * cos(vWp.z * 0.27 + uTime * 2.3));
          col += uGold * spec * 0.45;
          // sinuous shoreline foam on both banks
          float bankWave = 0.14 + 0.045 * sin(vWp.x * 0.13 + uTime * 2.8);
          float foam = 1.0 - smoothstep(bankWave * 0.50, bankWave, edge);
          col = mix(col, uFoam, foam * 0.92);
          // waterfall splash pool at left bank (x < 46)
          float splash = 1.0 - smoothstep(14.0, 48.0, vWp.x);
          float ring = 0.5 + 0.5 * sin(length(vWp.xz - vec2(22.0, vWp.z)) * 0.55 - uTime * 6.5);
          col = mix(col, uFoam, splash * (0.45 + 0.4 * ring));
          if (uSnow > 0.5) {
            float sheen = smoothstep(0.72, 0.98, sin(vWp.x * 0.055 + vWp.z * 0.095));
            col = mix(col, vec3(1.0), sheen * 0.30);
          }
          gl_FragColor = vec4(col, 0.95);
        }
      `,
    });
    return { mat, uniforms };
  }

  function makeWaterfallMaterial(snow) {
    const uniforms = {
      uTime: { value: 0 },
      uCol: { value: col3(snow ? 0xa8ecff : 0x52dcff) },
      uFoam: { value: col3(0xffffff) },
    };
    const mat = new THREE.ShaderMaterial({
      uniforms,
      transparent: true,
      side: THREE.DoubleSide,
      vertexShader: `
        varying vec2 vUv;
        void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uCol;
        uniform vec3 uFoam;
        varying vec2 vUv;
        void main() {
          float streak = sin(vUv.x * 26.0 + sin(vUv.y * 8.0 - uTime * 7.0)) * 0.5 + 0.5;
          float rush = fract(vUv.y * 2.5 + uTime * 2.2);
          float foam = smoothstep(0.35, 0.95, streak * 0.65 + (1.0 - vUv.y) * 0.55 + sin(rush * 6.283) * 0.2);
          vec3 c = mix(uCol, uFoam, foam);
          float edgeX = smoothstep(0.0, 0.16, vUv.x) * smoothstep(1.0, 0.84, vUv.x);
          gl_FragColor = vec4(c, 0.92 * edgeX);
        }
      `,
    });
    return { mat, uniforms };
  }

  function buildScene(W, H, N, MAP, G, LY, IMG, riverBand, rnd) {
    const snow = MAP.id === 'snow', r = rnd(snow ? 37 : 19);
    const toZ = y => y / SINP;
    const sc = new THREE.Scene();
    sc.background = col3(snow ? 0x8bb4de : 0x3b8e2c);

    const cam = new THREE.OrthographicCamera(-W / 2, W / 2, H / 2, -H / 2, 1, 3200);
    const D = 950, tz = toZ(H / 2);
    cam.position.set(W / 2, D * SINP, tz + D * COSP);
    cam.lookAt(W / 2, 0, tz);

    // Rich Golden-Hour / Crisp Alpine Lighting
    sc.add(new THREE.HemisphereLight(snow ? 0xdff2ff : 0xfff6d2, snow ? 0x35588c : 0x1b4d22, snow ? 0.68 : 0.62));
    const sun = new THREE.DirectionalLight(snow ? 0xfff8f0 : 0xffefd2, snow ? 0.98 : 1.12);
    sun.position.set(W * -0.36, 315, tz - 265);
    sun.target.position.set(W / 2, 0, tz);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1536, 1536);
    const span = Math.max(W, toZ(H)) * 0.72;
    sun.shadow.camera.left = -span; sun.shadow.camera.right = span;
    sun.shadow.camera.top = span; sun.shadow.camera.bottom = -span;
    sun.shadow.camera.near = 40; sun.shadow.camera.far = 1500;
    sun.shadow.bias = -0.0005;
    sc.add(sun); sc.add(sun.target);

    const lamps = [], gems = [], swayList = [];

    // 1. Lush Rolling Outer Meadow / Snowfield Floor (Y = -12)
    const gTex = makeRepeatTex(snow ? IMG.tx_snow : IMG.tx_grass, 5, 11);
    const groundMat = new THREE.MeshStandardMaterial({ color: col3(snow ? 0xb8d2ee : 0x56b638), map: gTex, roughness: 0.9 });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(W * 1.7, toZ(H) * 1.7), groundMat);
    ground.rotation.x = -Math.PI / 2; ground.position.set(W / 2, -12, tz); ground.receiveShadow = true;
    sc.add(ground);

    // Subtle sunlit / snow-mound hills along outer edges for depth
    const moundMat = new THREE.MeshStandardMaterial({ color: col3(snow ? 0xd8ebff : 0x67c744), roughness: 0.92, flatShading: true });
    for (const [mx, my, sx2, sz2] of [[18, LY.TB + 10, 44, 24], [W - 18, LY.TB + 12, 46, 24], [10, H * 0.48, 28, 36], [W - 10, H * 0.5, 28, 36]]) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(1, 7, 5), moundMat);
      m.position.set(mx, -13.2, toZ(my)); m.scale.set(sx2, 4.5, sz2); m.receiveShadow = true; sc.add(m);
    }

    const rockMat = new THREE.MeshStandardMaterial({ color: col3(snow ? 0x7690b0 : 0x767f88), roughness: 0.86, flatShading: true });
    const mossMat = new THREE.MeshStandardMaterial({ color: col3(snow ? 0xf2f9ff : 0x5cc23c), roughness: 0.82, flatShading: true });
    const snowCapMat = snow ? mossMat : null;
    const goldMat = new THREE.MeshStandardMaterial({ color: col3(0xffc93c), roughness: 0.28, metalness: 0.58 });

    // 2. Sinuous 3D River Gorge + Waterfall + Lotus Pads / Crystals + Lantern Bridge
    let waterUniforms = null, fallUniforms = null;
    const rb = riverBand();
    if (rb) {
      const [y0, y1] = rb, mid = (y0 + y1) / 2, rh = Math.max(26, y1 - y0);
      const zMid = toZ(mid), zH = rh / SINP;
      const bankMat = new THREE.MeshStandardMaterial({ color: col3(snow ? 0xdceafa : 0xd6ad6c), roughness: 0.88, flatShading: true });

      // Organic segmented mossy/snowy stone riverbanks instead of flat straight bars!
      const segs = 11;
      for (let i = 0; i <= segs; i++) {
        const bx = (i / segs) * W, wob = Math.sin(i * 1.4) * 2.4, sw = W / segs + 8;
        addBox(sc, sw, 5.8, 8.5, bx, -11.4, toZ(y0) - 3.6 + wob, bankMat, false, true);
        addBox(sc, sw, 5.8, 8.5, bx, -11.4, toZ(y1) + 3.6 - wob, bankMat, false, true);
      }

      const { mat: watMat, uniforms } = makeWaterMaterial(snow);
      waterUniforms = uniforms;
      const water = new THREE.Mesh(new THREE.PlaneGeometry(W * 1.3, zH + 8, 1, 1), watMat);
      water.rotation.x = -Math.PI / 2; water.position.set(W / 2, -9.5, zMid);
      sc.add(water);

      // Left-bank 3D Cascading Rock Waterfall pouring into the river!
      addBoulderCluster(sc, 14, -6.5, zMid - 3, 9.5, rockMat, mossMat, r);
      addBoulderCluster(sc, 26, -8.5, zMid - zH * 0.35, 6.5, rockMat, mossMat, r);
      const wf = makeWaterfallMaterial(snow);
      fallUniforms = wf.uniforms;
      const fallMesh = new THREE.Mesh(new THREE.PlaneGeometry(14, 15), wf.mat);
      fallMesh.position.set(19, -3.5, zMid - 1);
      fallMesh.rotation.set(-0.32, 0.38, 0.08);
      sc.add(fallMesh);

      // Natural boulders & glowing crystals along the riverbanks
      for (const bx of [W * 0.22, W * 0.36, W * 0.64, W * 0.78, W - 16]) {
        addBoulderCluster(sc, bx, -11.0, toZ(y0) - 2.2, 5.0 + r() * 2.4, rockMat, snow ? snowCapMat : (r() < 0.6 ? mossMat : null), r);
        addBoulderCluster(sc, bx + (r() - 0.5) * 16, -11.0, toZ(y1) + 2.2, 4.8 + r() * 2.4, rockMat, snow ? snowCapMat : (r() < 0.6 ? mossMat : null), r);
      }
      if (snow) {
        addCrystalCluster(sc, 34, -10.2, toZ(y0) - 3, 3.6, 0x7be8ff, 0x2ca8ff);
        addCrystalCluster(sc, W - 30, -10.2, toZ(y1) + 3, 3.8, 0x9ef0ff, 0x38b6ff);
      } else {
        // Floating 3D Lotus Pads & Glowing Blossoms on the Meadow river
        for (const [lx, lz, fl] of [[W * 0.18, zMid + 3, true], [W * 0.29, zMid - 4, false], [W * 0.37, zMid + 2, true], [W * 0.65, zMid - 3, true], [W * 0.74, zMid + 4, false], [W * 0.85, zMid - 2, true]]) {
          addLotusPad(sc, lx, -9.15, lz, 4.2 + r() * 1.4, fl, swayList);
        }
      }

      // 3D Stone-Abutment & Arched Timber Bridge with Hanging Warm Lanterns
      const bridgeStone = new THREE.MeshStandardMaterial({ color: col3(snow ? 0x92aac8 : 0xa49b8e), roughness: 0.82 });
      const bridgeWood = new THREE.MeshStandardMaterial({ color: col3(snow ? 0x7e5a40 : 0xad6b35), roughness: 0.8 });
      const darkTimber = new THREE.MeshStandardMaterial({ color: col3(0x4a2c16), roughness: 0.86 });
      const bx = W * 0.5, bwB = 48;
      addBox(sc, bwB + 9, 8.5, 9.5, bx, -8.5, zMid - zH * 0.5 - 2, bridgeStone, true, true);
      addBox(sc, bwB + 9, 8.5, 9.5, bx, -8.5, zMid + zH * 0.5 + 2, bridgeStone, true, true);
      for (let i = -4; i <= 4; i++) {
        const pz = zMid + i * (zH / 8.2);
        const arch = Math.cos((i / 4.4) * Math.PI * 0.5) * 6.0;
        addBox(sc, bwB, 2.5, zH / 9.2, bx, -7.0 + arch, pz, bridgeWood, true, true);
      }
      const lanternGlass = new THREE.MeshBasicMaterial({ color: 0xffec9c });
      for (const sx of [-bwB / 2 + 2.2, bwB / 2 - 2.2]) {
        for (let i = -3; i <= 3; i++) {
          const pz = zMid + i * (zH / 6.5);
          const arch = Math.cos((i / 3.8) * Math.PI * 0.5) * 5.4;
          addBox(sc, 2.6, 2.2, zH / 5.8, bx + sx, -0.3 + arch * 0.75, pz, darkTimber, true, true);
        }
        for (const ez of [-zH * 0.48, 0, zH * 0.48]) {
          const hPost = ez === 0 ? 13.5 : 10.5;
          addBox(sc, 4.0, hPost, 4.0, bx + sx, -3.2 + (ez === 0 ? 4.5 : 0), zMid + ez, ez === 0 ? darkTimber : bridgeStone, true, true);
          if (ez === 0) {
            const lg2 = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 1.5, 3.6, 6), lanternGlass);
            lg2.position.set(bx + sx, 9.2, zMid); sc.add(lg2);
          }
        }
      }
      const bridgeLight = new THREE.PointLight(0xffc966, 0.75, 85, 1.8);
      bridgeLight.position.set(bx, 11, zMid); sc.add(bridgeLight); lamps.push(bridgeLight);
    }

    // 3. Two Sculpted 3D Fantasy Arena Boards
    const tileAtlas = buildTileAtlas(IMG, snow);
    const tileTopMat = new THREE.MeshStandardMaterial({ map: tileAtlas, roughness: 0.82, metalness: 0.03 });
    const cliffTex = makeRepeatTex(IMG.tx_cobble, 5, 1);
    const cliffMat = new THREE.MeshStandardMaterial({ color: col3(snow ? 0x5c7aa4 : 0x7c5d3c), map: cliffTex, roughness: 0.88 });
    const trimMat = new THREE.MeshStandardMaterial({ color: col3(snow ? 0xb4d4f2 : 0xd6b274), roughness: 0.74 });
    const cobTex = makeRepeatTex(snow ? IMG.tx_icecob : IMG.tx_cobble, 6, 5);
    const roadMat = new THREE.MeshStandardMaterial({ color: col3(snow ? 0xd6e8fa : 0xf4d498), map: cobTex, roughness: 0.86 });
    const trackMat = new THREE.MeshStandardMaterial({ color: col3(snow ? 0xeaf4ff : 0xfce9bc), roughness: 0.88 });
    const parapetMat = new THREE.MeshStandardMaterial({ color: col3(snow ? 0xc4daf2 : 0xd2ae72), roughness: 0.80 });
    const parapetCap = new THREE.MeshStandardMaterial({ color: col3(snow ? 0xf4faff : 0xf4dcab), roughness: 0.72 });
    const vineMat = new THREE.MeshLambertMaterial({ color: col3(snow ? 0xd8f4ff : 0x48b234) });

    for (const B of G.boards) {
      const { x0, y0, bw, bh, gx, gy, gw, gh, cw, ch, rw } = B;
      const cx = x0 + bw / 2, cz = toZ(y0 + bh / 2), bd = bh / SINP;

      // 3D Cobblestone Road Deck (top at Y = -6.0)
      addBox(sc, bw + 2, 7.0, bd + 2, cx, -9.5, cz, roadMat, true, true);

      // Smooth inset lighter track band along the center of the monsters' loop
      const tx0 = x0 + rw * 0.5, tx1 = x0 + bw - rw * 0.5, ty0 = y0 + rw * 0.5, ty1 = y0 + bh - rw * 0.5;
      addBox(sc, tx1 - tx0 + 10, 0.5, 11 / SINP, cx, -5.85, toZ(ty0), trackMat, false, true);
      addBox(sc, tx1 - tx0 + 10, 0.5, 11 / SINP, cx, -5.85, toZ(ty1), trackMat, false, true);
      addBox(sc, 11, 0.5, (ty1 - ty0) / SINP, tx0, -5.85, cz, trackMat, false, true);
      addBox(sc, 11, 0.5, (ty1 - ty0) / SINP, tx1, -5.85, cz, trackMat, false, true);

      // Continuous beveled 3D carved stone parapet wall framing the outer road + crenelated stone blocks!
      addBox(sc, bw + 4, 3.6, 4.5, cx, -4.6, toZ(y0 + 1), parapetMat, true, true);
      addBox(sc, bw + 4, 1.1, 5.5, cx, -2.45, toZ(y0 + 1), parapetCap, true, true);
      addBox(sc, bw + 4, 3.6, 4.5, cx, -4.6, toZ(y0 + bh - 1), parapetMat, true, true);
      addBox(sc, bw + 4, 1.1, 5.5, cx, -2.45, toZ(y0 + bh - 1), parapetCap, true, true);
      addBox(sc, 4.2, 3.6, bd + 4, x0 + 1, -4.6, cz, parapetMat, true, true);
      addBox(sc, 5.2, 1.1, bd + 4, x0 + 1, -2.45, cz, parapetCap, true, true);
      addBox(sc, 4.2, 3.6, bd + 4, x0 + bw - 1, -4.6, cz, parapetMat, true, true);
      addBox(sc, 5.2, 1.1, bd + 4, x0 + bw - 1, -2.45, cz, parapetCap, true, true);

      // Decorative stone battlement studs along top & bottom parapets
      for (let sx = x0 + 28; sx < x0 + bw - 24; sx += 34) {
        addBox(sc, 7.5, 1.3, 6.2, sx, -1.5, toZ(y0 + 1), parapetCap, true, true);
        addBox(sc, 7.5, 1.3, 6.2, sx, -1.5, toZ(y0 + bh - 1), parapetCap, true, true);
      }

      // Elevated 3D Battle Terrace Cliff (rises 6.0 units above the road! Top surface at exact Y = 0)
      const pcx = gx + gw / 2, pcz = toZ(gy + gh / 2), pd = gh / SINP;
      addBox(sc, gw + 10, 7.6, pd + 10, pcx, -4.8, pcz, cliffMat, true, true);
      addBox(sc, gw + 7.2, 1.8, pd + 7.2, pcx, -1.1, pcz, trimMat, true, true);
      // Golden royal trim band inlaid around our terrace!
      addBox(sc, gw + 8.4, 0.7, pd + 8.4, pcx, -2.2, pcz, goldMat, false, true);

      // Hanging cliff ivy vines (Meadow) or hanging translucent icicles (Snow) along the visible front cliff!
      const frontZ = toZ(gy + gh) + 5.2;
      for (let vx = gx + 12; vx < gx + gw - 8; vx += 19) {
        if ((vx * 7) % 3 === 0) continue;
        const hV = 2.6 + (vx % 3) * 1.1;
        const vMesh = new THREE.Mesh(snow ? new THREE.ConeGeometry(1.3, hV * 1.4, 5) : new THREE.DodecahedronGeometry(2.1, 0), vineMat);
        vMesh.position.set(vx, -1.6 - hV * 0.4, frontZ);
        if (snow) vMesh.rotation.x = Math.PI;
        else vMesh.scale.set(1.3, hV * 0.45, 0.7);
        sc.add(vMesh);
      }

      // 18 Sculpted Hand-Painted 3D Terrace Slabs (top sits cleanly at exact Y = 0)
      const tileD = ch / SINP;
      for (let i = 0; i < 18; i++) {
        const c2 = i % 6, rr = (i / 6) | 0;
        const tx = gx + c2 * cw + cw / 2, tz2 = toZ(gy + rr * ch + ch / 2);
        const variant = (i * 5 + (B.me ? 3 : 9)) % 16;
        const cellMesh = makeCellGeo(cw - 1.1, 2.0, tileD - 1.1, variant, cliffMat, tileTopMat);
        cellMesh.position.set(tx, -1.0, tz2);
        cellMesh.castShadow = false;
        cellMesh.receiveShadow = true;
        sc.add(cellMesh);
      }

      // 3D Arcane Spawn Portal Archway right over the spawn corner (B.p0x, B.p0y)
      addPortalArch(sc, B.p0x, -6.0, toZ(B.p0y), snow, goldMat, gems);

      // 4 Ornate 3D Corner Obelisk Pillars with Floating Spinning Gems
      const gemHex = snow ? 0x6ce8ff : (B.me ? 0xffe25a : 0x8fd8ff);
      for (const [px, py] of [[gx - 3.8, gy - 3.8], [gx + gw + 3.8, gy - 3.8], [gx - 3.8, gy + gh + 3.8], [gx + gw + 3.8, gy + gh + 3.8]]) {
        gems.push(addObelisk(sc, px, -3.5, toZ(py), parapetCap, goldMat, gemHex));
      }

      // 4 Corner Wrought-Iron Streetlamps with real warm PointLights on our board's front/back corners
      const lampSpots = [[x0 + 6, y0 + 10], [x0 + bw - 6, y0 + 10], [x0 + 6, y0 + bh - 3], [x0 + bw - 6, y0 + bh - 3]];
      lampSpots.forEach(([lx, ly], idx) => {
        // Skip the top-left streetlamp if it overlaps the new 3D spawn portal arch
        if (Math.hypot(lx - B.p0x, ly - B.p0y) < 18) return;
        addStreetLamp(sc, lx, -6.0, toZ(ly), snow, lamps, B.me || idx === 1);
      });
    }

    // 4. Lush Textured Quaternius 3D Forest, Sakura Trees, Flowering Bushes, Crystals & Boulders
    const B2 = G.boards[1], A0 = G.boards[0];
    if (B2) {
      const topZ = toZ(Math.max(LY.TB + 14, B2.y0 - 2));
      placeNature(sc, snow ? 'pine1' : 'oak', 22, -12, topZ + 10, snow ? 9.8 : 8.8, 0.5, snow, swayList);
      placeNature(sc, snow ? 'pine2' : 'sakura', W - 22, -12, topZ + 10, snow ? 9.8 : 8.8, 2.3, snow, swayList);
      for (let i = 0; i < 7; i++) {
        const tx = 52 + i * ((W - 104) / 6) + (r() - 0.5) * 10;
        const ty = LY.TB + 8 + r() * Math.max(4, B2.y0 - LY.TB - 14);
        if (i % 3 === 0) placeNature(sc, snow ? 'pine1' : (i === 3 ? 'sakura' : 'bush'), tx, -12, toZ(ty), snow ? 6.8 : (i === 3 ? 6.2 : 7.8), r() * 6, snow, swayList);
        else if (i % 3 === 1) addBoulderCluster(sc, tx, -11.5, toZ(ty), 4.4 + r() * 2, rockMat, snow ? snowCapMat : mossMat, r);
        else placeNature(sc, snow ? 'bush' : 'flower', tx, -12, toZ(ty), 8.2, r() * 6, snow, swayList);
      }
    }
    if (rb && A0 && B2) {
      const [y0, y1] = rb;
      placeNature(sc, snow ? 'pine2' : 'sakura', 12, -11, toZ(y0 - 3), snow ? 7.8 : 7.2, 1.1, snow, swayList);
      placeNature(sc, snow ? 'pine1' : 'sakura', W - 12, -11, toZ(y1 + 4), snow ? 7.8 : 7.2, 3.8, snow, swayList);
      placeNature(sc, 'bush2', 40, -11, toZ(y1 + 2), 6.5, 0.8, snow, swayList);
      placeNature(sc, 'bush', W - 38, -11, toZ(y0 - 2), 6.5, 2.4, snow, swayList);
      if (!snow) {
        placeNature(sc, 'flower2', W * 0.34, -11, toZ(y0 - 3), 7.5, 1.5, snow, swayList);
        placeNature(sc, 'flower', W * 0.68, -11, toZ(y1 + 3), 7.5, 2.7, snow, swayList);
      }
    }
    const side = (W - LY.bw) / 2;
    if (side >= 8) {
      for (const B of G.boards) {
        for (let y = B.y0 + 40; y < B.y0 + B.bh - 16; y += 54) {
          placeNature(sc, snow ? 'pine1' : 'bush', Math.max(4, side * 0.45), -12, toZ(y), snow ? 7.2 : 6.8, r() * 6, snow, swayList);
          placeNature(sc, snow ? 'pine2' : 'bush2', Math.min(W - 4, W - side * 0.45), -12, toZ(y + 22), snow ? 7.2 : 6.8, r() * 6, snow, swayList);
        }
      }
    }

    // 5. Hybrid 3D Skill Ground FX Pool (real 3D colored PointLights, ground magic rings, and 3D sky pillars synced to 2D GIF skills!)
    const fxLights = [];
    for (let i = 0; i < 4; i++) {
      const pl = new THREE.PointLight(0xffffff, 0, 125, 1.5);
      pl.position.set(W * 0.5, 22, toZ(H * 0.5));
      sc.add(pl); fxLights.push(pl);
    }
    // Procedural glowing rune-ring texture for 3D ground circles (zero external downloads)
    const rc = document.createElement('canvas'); rc.width = rc.height = 128;
    const rg = rc.getContext('2d');
    rg.translate(64, 64);
    const gr = rg.createRadialGradient(0, 0, 8, 0, 0, 62);
    gr.addColorStop(0, 'rgba(255,255,255,0.55)'); gr.addColorStop(0.55, 'rgba(255,255,255,0.18)');
    gr.addColorStop(0.84, 'rgba(255,255,255,0.85)'); gr.addColorStop(0.95, 'rgba(255,255,255,0.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    rg.fillStyle = gr; rg.beginPath(); rg.arc(0, 0, 62, 0, Math.PI * 2); rg.fill();
    rg.strokeStyle = '#ffffff'; rg.lineWidth = 3.2; rg.beginPath(); rg.arc(0, 0, 52, 0, Math.PI * 2); rg.stroke();
    rg.lineWidth = 1.6; rg.setLineDash([8, 6]); rg.beginPath(); rg.arc(0, 0, 38, 0, Math.PI * 2); rg.stroke();
    rg.setLineDash([]);
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3;
      rg.beginPath(); rg.moveTo(Math.cos(a) * 38, Math.sin(a) * 38); rg.lineTo(Math.cos(a + Math.PI * 2 / 3) * 38, Math.sin(a + Math.PI * 2 / 3) * 38); rg.stroke();
    }
    const ringTex = new THREE.CanvasTexture(rc);
    const fxRings = [];
    const ringGeo = new THREE.PlaneGeometry(1, 1);
    for (let i = 0; i < 8; i++) {
      const mat = new THREE.MeshBasicMaterial({ map: ringTex, color: 0xffffff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
      const m = new THREE.Mesh(ringGeo, mat);
      m.rotation.x = -Math.PI / 2; m.visible = false;
      sc.add(m); fxRings.push(m);
    }
    // 3D Vertical Sky Beams / Light Pillars for summons, mythic ascensions & ultimates
    const fxBeams = [];
    const beamGeo = new THREE.CylinderGeometry(0.42, 0.72, 110, 14, 1, true);
    for (let i = 0; i < 4; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
      const m = new THREE.Mesh(beamGeo, mat);
      m.visible = false;
      sc.add(m); fxBeams.push(m);
    }

    return { sc, cam, waterUniforms, fallUniforms, lamps, gems, swayList, fxLights, fxRings, fxBeams };
  }

  function skColorHex(sk) {
    if (!sk) return 0xffd866;
    if (/fire|meteor|sunrebirth|phoenix|dragon|otter|bear|boar/.test(sk)) return 0xff6b2b;
    if (/ice|blizzard|snowleopard|eagle/.test(sk)) return 0x4ce8ff;
    if (/water|shark|crab/.test(sk)) return 0x26c6ff;
    if (/nature|deer|gecko|raccoon|mantis/.test(sk)) return 0x52ff6e;
    if (/arcane|owl|crow|kitsune|ninefox|panda/.test(sk)) return 0xc05cff;
    if (/blade|rabbit|whitetiger/.test(sk)) return 0xff5a8a;
    if (/summon/.test(sk)) return 0x48d8ff;
    if (/earth|hedgehog|rhino|elephant|stampede/.test(sk)) return 0xffb338;
    return 0xffe055; // holy, ascend, turtle, clones, fox, fennec
  }

  function syncHybridFx(entry, G, vt) {
    if (!entry.fxLights || !G || !G.boards) return false;
    let li = 0, ri = 0, bi = 0;
    const active = [];
    for (const B of G.boards) {
      for (const f of B.fx) {
        if (!f.sk || f.sk.startsWith('hit_')) continue;
        const dur = f.dur || 1.0, k = Math.max(0, Math.min(1, f.t / dur));
        if (k >= 1) continue;
        const isUlt = f.sk.startsWith('ult_');
        const isBeam = isUlt || f.sk === 'vfx_summon' || f.sk === 'vfx_ascend' || f.sk === 'turtle_light';
        const onTerrace = f.x >= B.gx - 4 && f.x <= B.gx + B.gw + 4 && f.y >= B.gy - 4 && f.y <= B.gy + B.gh + 4;
        active.push({ x: f.x, y: f.y, k, col: skColorHex(f.sk), rad: isUlt ? 115 : (f.sks || 1) * 58, pow: isUlt ? 3.2 : 1.7, beam: isBeam, groundY: onTerrace ? 0.35 : -5.35, prio: isUlt ? 3 : (isBeam ? 2 : 1) });
      }
      for (const c of B.cells) if (c.k) for (const u of c.us) {
        if (u.castT > 0 && !u.ghost) {
          const k = Math.max(0, Math.min(1, 1 - u.castT / (u.castD || 0.5)));
          active.push({ x: u.dx, y: u.dy, k, col: skColorHex(u.k), rad: 44, pow: 1.35, beam: u.tier >= 4, groundY: 0.35, prio: u.tier >= 4 ? 2 : 0 });
        }
      }
    }
    active.sort((a, b) => b.prio - a.prio);
    for (const a of active) {
      const env = Math.sin(Math.min(1, a.k) * Math.PI);
      const z = a.y / SINP;
      if (li < entry.fxLights.length) {
        const pl = entry.fxLights[li++];
        pl.color.setHex(a.col);
        pl.intensity = a.pow * env;
        pl.position.set(a.x, a.groundY + 18, z);
      }
      if (ri < entry.fxRings.length) {
        const m = entry.fxRings[ri++];
        const sc = a.rad * (0.45 + 0.72 * Math.pow(a.k, 0.65));
        m.visible = true;
        m.position.set(a.x, a.groundY, z);
        m.scale.set(sc, sc / SINP, 1);
        m.rotation.z = vt * 2.4 * (ri % 2 ? 1 : -1);
        m.material.color.setHex(a.col);
        m.material.opacity = 0.72 * env;
      }
      if (a.beam && bi < entry.fxBeams.length) {
        const bm = entry.fxBeams[bi++];
        const br = (a.prio >= 3 ? 28 : 16) * (0.55 + 0.65 * Math.sin(a.k * Math.PI));
        bm.visible = true;
        bm.position.set(a.x, a.groundY + 55, z);
        bm.scale.set(br, 1, br);
        bm.rotation.y = vt * 3.5;
        bm.material.color.setHex(a.col);
        bm.material.opacity = (a.prio >= 3 ? 0.36 : 0.24) * env;
      }
    }
    for (; li < entry.fxLights.length; li++) entry.fxLights[li].intensity = 0;
    for (; ri < entry.fxRings.length; ri++) entry.fxRings[ri].visible = false;
    for (; bi < entry.fxBeams.length; bi++) entry.fxBeams[bi].visible = false;
    return active.length > 0;
  }

  function stepScene(entry, vt, G) {
    if (entry.waterUniforms) entry.waterUniforms.uTime.value = vt;
    if (entry.fallUniforms) entry.fallUniforms.uTime.value = vt;
    for (let i = 0; i < entry.lamps.length; i++) {
      entry.lamps[i].intensity = 0.68 + 0.18 * Math.sin(vt * 6.5 + i * 1.7);
    }
    for (let i = 0; i < entry.gems.length; i++) {
      const g = entry.gems[i], baseY = g.userData.baseY || 15.8;
      g.rotation.y = vt * 1.9 + i;
      g.position.y = baseY + Math.sin(vt * 3.1 + i) * 0.7;
    }
    for (let i = 0; i < entry.swayList.length; i++) {
      const t = entry.swayList[i];
      if (t.userData.floatBaseY != null) {
        t.position.y = t.userData.floatBaseY + Math.sin(vt * 2.2 + t.userData.phase) * 0.35;
        t.rotation.y = Math.sin(vt * 0.8 + t.userData.phase) * 0.08;
      } else {
        t.rotation.z = Math.sin(vt * 1.6 + t.userData.phase) * 0.026;
      }
    }
    return syncHybridFx(entry, G, vt);
  }

  function getEntry(W, H, N, MAP, G, LY, IMG, riverBand, rnd) {
    const key = MAP.id + ':' + W + 'x' + H + ':' + N + ':' + (natReady ? 1 : 0);
    if (!CACHE[key]) CACHE[key] = buildScene(W, H, N, MAP, G, LY, IMG, riverBand, rnd);
    return { key, entry: CACHE[key] };
  }

  function renderMap3D(W, H, N, MAP, G, LY, IMG, riverBand, rnd, vt = 0) {
    const pw = Math.round(W * N), ph = Math.round(H * N);
    const r3 = ensureRenderer(pw, ph);
    if (!r3) return null;
    const { key, entry } = getEntry(W, H, N, MAP, G, LY, IMG, riverBand, rnd);
    stepScene(entry, vt, G);
    if (r3.shadowKey !== key) { r3.shadowMap.needsUpdate = true; r3.shadowKey = key; }
    r3.render(entry.sc, entry.cam);
    liveKey = key; lastDrawVT = vt;
    const out = document.createElement('canvas');
    out.width = pw; out.height = ph;
    out.getContext('2d').drawImage(r3.domElement, 0, 0);
    return out;
  }

  // Live 15fps WebGL water/waterfall/crystal/wind + 20fps 3D hybrid skill light/ring/beam update onto bgc (auto-throttles on slow GPUs/SwiftShader!)
  let lastRenderMs = 0;
  function tickLive3D(W, H, N, MAP, G, LY, IMG, riverBand, rnd, vt, bgc) {
    if (!bgc) return bgc;
    const hasFx = G && G.boards && G.boards.some(B => B.fx.some(f => f.sk && !f.sk.startsWith('hit_')));
    const baseStep = hasFx ? (1 / 18) : (1 / 12);
    const minStep = Math.max(baseStep, (lastRenderMs * 4) / 1000);
    if (Math.abs(vt - lastDrawVT) < minStep) return bgc;
    const pw = Math.round(W * N), ph = Math.round(H * N);
    if (bgc.width !== pw || bgc.height !== ph) return bgc;
    const r3 = ensureRenderer(pw, ph);
    if (!r3) return bgc;
    const t0 = performance.now();
    const { key, entry } = getEntry(W, H, N, MAP, G, LY, IMG, riverBand, rnd);
    stepScene(entry, vt, G);
    if (r3.shadowKey !== key) { r3.shadowMap.needsUpdate = true; r3.shadowKey = key; }
    r3.render(entry.sc, entry.cam);
    liveKey = key; lastDrawVT = vt;
    const ctx = bgc.getContext('2d');
    ctx.clearRect(0, 0, pw, ph);
    ctx.drawImage(r3.domElement, 0, 0);
    lastRenderMs = performance.now() - t0;
    return bgc;
  }

  window.LPX3D = { renderMap3D, tickLive3D, loadNatureGLBs, get ready() { return natReady; } };
})();
