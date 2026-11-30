// luckypx/map3d.js: real Three.js 3D diorama map renderer for ศึกสัตว์นำโชค (2D default mode).
// Uses an OrthographicCamera tilted at 56° so ground plane Y=0 projects 1:1 onto design pixels (0..W, 0..H),
// keeping every tap, drag, unit, and monster path 100% pixel-aligned while adding real 3D depth, bevels,
// directional sun shadows, a 3D recessed river with arched wooden bridge, lanterns, and CC0 Quaternius 3D trees.
'use strict';
(function () {
  const PITCH = 56 * Math.PI / 180, SINP = Math.sin(PITCH), COSP = Math.cos(PITCH);
  let ren = null, glbCache = {}, glbLoading = false, glbReady = false;

  const col3 = hex => new THREE.Color(hex).convertSRGBToLinear();

  function ensureRenderer(pw, ph) {
    if (typeof THREE === 'undefined') return null;
    if (!ren) {
      try {
        ren = new THREE.WebGLRenderer({ antialias: true, alpha: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
        ren.outputEncoding = THREE.sRGBEncoding;
        ren.toneMapping = THREE.ACESFilmicToneMapping;
        ren.toneMappingExposure = 0.96;
        ren.shadowMap.enabled = true;
        ren.shadowMap.type = THREE.PCFSoftShadowMap;
      } catch (e) { ren = null; return null; }
    }
    if (ren.domElement.width !== pw || ren.domElement.height !== ph) ren.setSize(pw, ph, false);
    return ren;
  }

  function loadNatureGLBs(onDone) {
    if (glbReady || glbLoading || typeof THREE === 'undefined' || !THREE.GLTFLoader) return;
    glbLoading = true;
    const loader = new THREE.GLTFLoader();
    const list = [
      ['oak', 'art/tribe3d/nature/NormalTree_2.glb'],
      ['maple', 'art/tribe3d/nature/MapleTree_1.glb'],
      ['pine1', 'art/tribe3d/nature/PineTree_1.glb'],
      ['pine2', 'art/tribe3d/nature/PineTree_2.glb'],
      ['bush', 'art/tribe3d/nature/Bush_Flowers.glb'],
      ['flower', 'art/tribe3d/nature/Flower_1_Clump.glb'],
    ];
    let left = list.length;
    list.forEach(([k, url]) => {
      loader.load(url, g => {
        const root = g.scene;
        root.traverse(o => {
          if (o.isMesh) {
            o.castShadow = true; o.receiveShadow = true;
            if (o.material) {
              o.material = o.material.clone();
              o.material.roughness = 0.88; o.material.metalness = 0.0;
              if (o.material.map) o.material.map.encoding = THREE.sRGBEncoding;
            }
          }
        });
        glbCache[k] = root;
        if (--left === 0) { glbReady = true; glbLoading = false; if (onDone) onDone(); }
      }, undefined, () => {
        if (--left === 0) { glbReady = true; glbLoading = false; if (onDone) onDone(); }
      });
    });
  }

  function makeTex(img, rx, ry) {
    if (!img) return null;
    const t = new THREE.Texture(img);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(rx, ry);
    t.encoding = THREE.sRGBEncoding;
    t.needsUpdate = true;
    return t;
  }

  function addBox(sc, w, h, d, x, y, z, mat, cast = true, recv = true) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = recv;
    sc.add(m); return m;
  }

  function addRock(sc, x, y, z, rad, mat) {
    const m = new THREE.Mesh(new THREE.DodecahedronGeometry(rad, 0), mat);
    m.position.set(x, y, z); m.scale.set(1.25, 0.72, 1.0); m.rotation.set(x * 0.3, z * 0.5, 0.2);
    m.castShadow = true; m.receiveShadow = true; sc.add(m);
  }

  function addLantern(sc, x, yBase, z, snow) {
    const g = new THREE.Group(); g.position.set(x, yBase, z);
    const postMat = new THREE.MeshStandardMaterial({ color: col3(0x3a2618), roughness: 0.78 });
    const glowMat = new THREE.MeshBasicMaterial({ color: 0xffdf7a });
    const capMat = new THREE.MeshStandardMaterial({ color: col3(snow ? 0xd8ecff : 0x262936), roughness: 0.65 });
    const post = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 2.1, 15, 6), postMat);
    post.position.y = 7.5; post.castShadow = true; g.add(post);
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(4.6, 5.4, 4.6), glowMat);
    lamp.position.y = 15.5; g.add(lamp);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(4.8, 3.8, 4), capMat);
    roof.position.y = 19.8; roof.rotation.y = Math.PI / 4; roof.castShadow = true; g.add(roof);
    sc.add(g);
  }

  function placeTree(sc, key, x, y, z, scale, rotY, snowTint) {
    const src = glbCache[key];
    if (src) {
      const m = src.clone(true);
      m.traverse(o => {
        if (o.isMesh) {
          o.userData.sharedGeo = true;
          if (o.material) {
            o.material = o.material.clone();
            if (snowTint) {
              const c = o.material.color;
              if (c && c.g >= c.r * 0.85) o.material.color.lerp(col3(0xa8d8ff), 0.45);
            } else if (key === 'maple') {
              const c = o.material.color;
              if (c && c.r >= c.b) o.material.color.multiply(col3(0xffa6c4));
            }
          }
        }
      });
      m.position.set(x, y, z); m.scale.setScalar(scale); m.rotation.y = rotY;
      sc.add(m); return;
    }
    const g = new THREE.Group(); g.position.set(x, y, z);
    const tr = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 3.4, 13, 6), new THREE.MeshStandardMaterial({ color: col3(0x5c381e), roughness: 0.9 }));
    tr.position.y = 6.5; tr.castShadow = true; g.add(tr);
    const col = snowTint ? 0x265e54 : (key === 'maple' ? 0xe66a98 : 0x348f2e);
    const fol = new THREE.Mesh(snowTint ? new THREE.ConeGeometry(12, 24, 7) : new THREE.DodecahedronGeometry(11, 1), new THREE.MeshStandardMaterial({ color: col3(col), roughness: 0.85 }));
    fol.position.y = snowTint ? 20 : 18; fol.castShadow = true; fol.receiveShadow = true; g.add(fol);
    g.scale.setScalar(scale / 9); sc.add(g);
  }

  function renderMap3D(W, H, N, MAP, G, LY, IMG, riverBand, rnd) {
    const pw = Math.round(W * N), ph = Math.round(H * N);
    const r3 = ensureRenderer(pw, ph);
    if (!r3) return null;

    const snow = MAP.id === 'snow', r = rnd(snow ? 31 : 13);
    const toZ = y => y / SINP;
    const sc = new THREE.Scene();
    sc.background = col3(snow ? 0x8bb2db : 0x3b8528);

    // Orthographic camera mapped 1:1 to screen (0..W, 0..H) on ground plane Y=0
    const cam = new THREE.OrthographicCamera(-W / 2, W / 2, H / 2, -H / 2, 1, 3000);
    const D = 900, tz = toZ(H / 2);
    cam.position.set(W / 2, D * SINP, tz + D * COSP);
    cam.lookAt(W / 2, 0, tz);

    // Balanced, high-contrast sunlit diorama lighting (rich shadows, zero washout)
    sc.add(new THREE.HemisphereLight(snow ? 0xd8eeff : 0xfff5d4, snow ? 0x3e5d8c : 0x224a26, snow ? 0.62 : 0.56));
    const sun = new THREE.DirectionalLight(snow ? 0xfff4e6 : 0xffecc0, snow ? 0.92 : 1.05);
    sun.position.set(W * -0.35, 290, tz - 260);
    sun.target.position.set(W / 2, 0, tz);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    const span = Math.max(W, toZ(H)) * 0.72;
    sun.shadow.camera.left = -span; sun.shadow.camera.right = span;
    sun.shadow.camera.top = span; sun.shadow.camera.bottom = -span;
    sun.shadow.camera.near = 40; sun.shadow.camera.far = 1400;
    sun.shadow.bias = -0.0006;
    sc.add(sun); sc.add(sun.target);

    // 1. Lush 3D terrain floor (Y = -10)
    const gTex = makeTex(snow ? IMG.tx_snow : IMG.tx_grass, 5, 11);
    const groundMat = new THREE.MeshStandardMaterial({ color: col3(snow ? 0xaec8e8 : 0x52a634), map: gTex, roughness: 0.92 });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(W * 1.6, toZ(H) * 1.6), groundMat);
    ground.rotation.x = -Math.PI / 2; ground.position.set(W / 2, -10, tz); ground.receiveShadow = true;
    sc.add(ground);

    // 2. Recessed 3D River & Arched Wooden Bridge between the two boards
    const rb = riverBand();
    if (rb) {
      const [y0, y1] = rb, mid = (y0 + y1) / 2, rh = Math.max(24, y1 - y0);
      const zMid = toZ(mid), zH = rh / SINP;
      const bankMat = new THREE.MeshStandardMaterial({ color: col3(snow ? 0xdbe9fa : 0xd4ad6a), roughness: 0.9 });
      addBox(sc, W * 1.2, 6, 9, W / 2, -9.5, toZ(y0) - 4, bankMat, false, true);
      addBox(sc, W * 1.2, 6, 9, W / 2, -9.5, toZ(y1) + 4, bankMat, false, true);
      const bedMat = new THREE.MeshStandardMaterial({ color: col3(snow ? 0x265b8c : 0x093f6b), roughness: 0.9 });
      addBox(sc, W * 1.2, 2, zH + 4, W / 2, -14, zMid, bedMat, false, true);
      const wTex = makeTex(snow ? IMG.tx_ice : IMG.tx_water, 6, 1.5);
      const watMat = new THREE.MeshStandardMaterial({
        color: col3(snow ? 0x6ac4f0 : 0x1896db), map: wTex, roughness: snow ? 0.2 : 0.24, metalness: 0.1,
        transparent: true, opacity: snow ? 0.92 : 0.88,
      });
      const water = new THREE.Mesh(new THREE.PlaneGeometry(W * 1.2, zH + 2), watMat);
      water.rotation.x = -Math.PI / 2; water.position.set(W / 2, -8.5, zMid); water.receiveShadow = true;
      sc.add(water);

      // 3D arched wooden bridge with railings & corner posts
      const woodMat = new THREE.MeshStandardMaterial({ color: col3(snow ? 0x7b563c : 0x9c6030), roughness: 0.85 });
      const darkWood = new THREE.MeshStandardMaterial({ color: col3(0x4c2e16), roughness: 0.9 });
      const bx = W * 0.5, bwB = 42;
      for (let i = -3; i <= 3; i++) {
        const pz = zMid + i * (zH / 7.2);
        const arch = Math.cos(i / 3.5 * Math.PI * 0.5) * 5.0;
        addBox(sc, bwB, 2.4, zH / 8.5, bx, -6.2 + arch, pz, woodMat, true, true);
      }
      for (const sx of [-bwB / 2 + 2, bwB / 2 - 2]) {
        addBox(sc, 2.6, 2.4, zH + 5, bx + sx, 0.2, zMid, darkWood, true, true);
        for (const ez of [-zH / 2, 0, zH / 2]) addBox(sc, 3.6, 10, 3.6, bx + sx, -2.5, zMid + ez, darkWood, true, true);
      }
      const rockMat = new THREE.MeshStandardMaterial({ color: col3(snow ? 0xa9c3de : 0x727d87), roughness: 0.88 });
      for (const rx of [W * 0.14, W * 0.30, W * 0.72, W * 0.88]) {
        addRock(sc, rx, -8.2, zMid + (r() - 0.5) * zH * 0.4, 5.5 + r() * 4, rockMat);
      }
    }

    // 3. Two 3D Diorama Boards (Road + Curb Wall + Elevated 6x3 Terrace + Corner Pillars + Lanterns)
    const sandTex = makeTex(snow ? IMG.tx_snow : IMG.tx_sand, 4, 4);
    const tileTex = makeTex(snow ? IMG.tx_snow : IMG.tx_grass, 1.5, 1.5);
    const roadMat = new THREE.MeshStandardMaterial({ color: col3(snow ? 0xc2d7ee : 0xe4c283), map: sandTex, roughness: 0.9 });
    const curbMat = new THREE.MeshStandardMaterial({ color: col3(snow ? 0xd2e4f8 : 0xd0a868), roughness: 0.82 });
    const wallMat = new THREE.MeshStandardMaterial({ color: col3(snow ? 0x526e96 : 0x6b4b2b), roughness: 0.92 });
    const trimMat = new THREE.MeshStandardMaterial({ color: col3(snow ? 0x89acd4 : 0x3b7d22), roughness: 0.85 });
    const goldMat = new THREE.MeshStandardMaterial({ color: col3(0xffc938), roughness: 0.32, metalness: 0.45 });
    const tileMatA = new THREE.MeshStandardMaterial({ color: col3(snow ? 0x9ec0e6 : 0x6ebd3e), map: tileTex, roughness: 0.86 });
    const tileMatB = new THREE.MeshStandardMaterial({ color: col3(snow ? 0xb5d3f2 : 0x82cf4c), map: tileTex, roughness: 0.86 });
    const flagMat = new THREE.MeshStandardMaterial({ color: col3(snow ? 0xaac4e2 : 0xcba160), roughness: 0.92 });

    for (const B of G.boards) {
      const { x0, y0, bw, bh, gx, gy, gw, gh, cw, ch } = B;
      const cx = x0 + bw / 2, cz = toZ(y0 + bh / 2), bd = bh / SINP;
      // 3D Road terrace (top at Y = -5.5, drops to ground at Y = -10)
      addBox(sc, bw, 5.5, bd, cx, -8.25, cz, roadMat, true, true);
      // 3D Curb stones lining the outer road edge
      for (let x = x0 + 10; x <= x0 + bw - 10; x += 16) {
        addBox(sc, 12.5, 3.6, 5.4, x, -4.0, toZ(y0 + 2.2), curbMat, true, true);
        addBox(sc, 12.5, 3.6, 5.4, x, -4.0, toZ(y0 + bh - 2.2), curbMat, true, true);
      }
      for (let y = y0 + 14; y <= y0 + bh - 14; y += 16) {
        addBox(sc, 4.8, 3.6, 12 / SINP, x0 + 2.4, -4.0, toZ(y), curbMat, true, true);
        addBox(sc, 4.8, 3.6, 12 / SINP, x0 + bw - 2.4, -4.0, toZ(y), curbMat, true, true);
      }
      // Subtle 3D stepping flagstones along the monsters' road
      const rw = B.rw;
      for (let x = x0 + rw; x <= x0 + bw - rw; x += 24) {
        addBox(sc, 12, 0.8, 7, x, -5.2, toZ(y0 + rw * 0.5), flagMat, false, true);
        addBox(sc, 12, 0.8, 7, x, -5.2, toZ(y0 + bh - rw * 0.5), flagMat, false, true);
      }

      // Elevated 3D Battle Plaza cliff (rises 5.5 units above the road! Top surface at exact Y = 0)
      const pcx = gx + gw / 2, pcz = toZ(gy + gh / 2), pd = gh / SINP;
      addBox(sc, gw + 9, 7.2, pd + 9, pcx, -4.6, pcz, wallMat, true, true);
      addBox(sc, gw + 6, 1.8, pd + 6, pcx, -1.1, pcz, trimMat, true, true);

      // 18 individual 3D beveled grass/snow tiles (top at exact Y = 0)
      const tileD = ch / SINP;
      for (let i = 0; i < 18; i++) {
        const c2 = i % 6, rr = (i / 6) | 0;
        const tx = gx + c2 * cw + cw / 2, tz2 = toZ(gy + rr * ch + ch / 2);
        const dk = (c2 + rr) % 2;
        addBox(sc, cw - 1.5, 1.8, tileD - 1.5, tx, -0.9, tz2, dk ? tileMatA : tileMatB, false, true);
      }

      // 4 decorative corner stone-and-gold pillars around the plaza
      for (const [px, py] of [[gx - 3.5, gy - 3.5], [gx + gw + 3.5, gy - 3.5], [gx - 3.5, gy + gh + 3.5], [gx + gw + 3.5, gy + gh + 3.5]]) {
        addBox(sc, 6.2, 8.5, 6.2, px, 0.6, toZ(py), curbMat, true, true);
        const orb = new THREE.Mesh(new THREE.SphereGeometry(2.5, 8, 8), goldMat);
        orb.position.set(px, 5.8, toZ(py)); orb.castShadow = true; sc.add(orb);
      }

      // 4 corner 3D lanterns on the road corners
      for (const [lx, ly] of [[x0 + 8, y0 + 14], [x0 + bw - 8, y0 + 14], [x0 + 8, y0 + bh - 4], [x0 + bw - 8, y0 + bh - 4]]) {
        addLantern(sc, lx, -5.5, toZ(ly), snow);
      }
    }

    // 4. 3D Stylized Quaternius Trees, Bushes & Boulders framing the diorama
    const rockMat2 = new THREE.MeshStandardMaterial({ color: col3(snow ? 0x9ab4d4 : 0x6f7880), roughness: 0.9 });
    const B2 = G.boards[1];
    if (B2) {
      const topY = Math.max(LY.TB + 8, B2.y0 - 6);
      placeTree(sc, snow ? 'pine1' : 'oak', 10, -10, toZ(topY + 4), snow ? 13 : 12, 0.4, snow);
      placeTree(sc, snow ? 'pine2' : 'maple', W - 10, -10, toZ(topY + 4), snow ? 13 : 12, 2.1, snow);
      for (let i = 0; i < 6; i++) {
        const tx = 36 + i * ((W - 72) / 5) + (r() - 0.5) * 12;
        const ty = LY.TB + 6 + r() * Math.max(4, B2.y0 - LY.TB - 14);
        if (r() < 0.45) placeTree(sc, snow ? 'pine1' : 'bush', tx, -10, toZ(ty), snow ? 9 : 10, r() * 6, snow);
        else if (r() < 0.78) addRock(sc, tx, -9.2, toZ(ty), 4.5 + r() * 3.5, rockMat2);
        else placeTree(sc, snow ? 'pine2' : 'flower', tx, -10, toZ(ty), snow ? 8 : 11, r() * 6, snow);
      }
    }
    const side = (W - LY.bw) / 2;
    if (side >= 10) {
      for (const B of G.boards) {
        for (let y = B.y0 + 36; y < B.y0 + B.bh - 10; y += 56) {
          placeTree(sc, snow ? 'pine1' : 'bush', Math.max(4, side * 0.45), -10, toZ(y), snow ? 10 : 9, r() * 6, snow);
          placeTree(sc, snow ? 'pine2' : 'bush', Math.min(W - 4, W - side * 0.45), -10, toZ(y + 20), snow ? 10 : 9, r() * 6, snow);
        }
      }
    }

    r3.render(sc, cam);
    const out = document.createElement('canvas');
    out.width = pw; out.height = ph;
    out.getContext('2d').drawImage(r3.domElement, 0, 0);

    // Dispose temporary geometries/materials cleanly (never dispose shared GLB cache assets)
    sc.traverse(o => {
      if (o.isMesh) {
        if (o.geometry && !o.userData.sharedGeo) o.geometry.dispose();
        if (o.material && !o.userData.sharedMat) {
          const ms = Array.isArray(o.material) ? o.material : [o.material];
          ms.forEach(m => { if (m.map && !o.userData.sharedGeo) m.map.dispose(); m.dispose(); });
        }
      }
    });
    return out;
  }

  window.LPX3D = { renderMap3D, loadNatureGLBs, get ready() { return glbReady; } };
})();
