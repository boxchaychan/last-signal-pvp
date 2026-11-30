// luckypx/map3d.js: Live Three.js 3D Fantasy Diorama Arena for ศึกสัตว์นำโชค.
// OrthographicCamera tilted at 55° maps ground plane Y=0 1:1 to design pixels (0..W, 0..H), keeping all taps,
// drags, unit feet, and monster paths 100% pixel-exact while rendering:
// - Sculpted 3D 6x3 battle terraces textured with the 16 hand-painted slabs (tiles16_stone / tiles16_snow)
// - Cobblestone loop road with continuous 3D carved stone parapets, corner obelisks & PointLight streetlamps
// - Sinuous 3D river gorge with custom GLSL animated caustic/foam water shader & arched stone-timber bridge
// - Textured CC0 Quaternius 3D trees, sakura blossoms, bushes & flowers with leaf-cutout shadows & wind sway.
'use strict';
(function () {
  const PITCH = 55 * Math.PI / 180, SINP = Math.sin(PITCH), COSP = Math.cos(PITCH);
  let ren = null, natReady = false, natLoading = false;
  const NAT_MODELS = {}, NAT_TEX = {}, NAT_MAT = {};
  const CACHE = {}; // key -> { sc, cam, uniforms, lamps, pw, ph }
  let liveKey = '', lastDrawVT = -99;

  const col3 = hex => new THREE.Color(hex).convertSRGBToLinear();

  function ensureRenderer(pw, ph) {
    if (typeof THREE === 'undefined') return null;
    if (!ren) {
      try {
        ren = new THREE.WebGLRenderer({ antialias: true, alpha: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
        ren.outputEncoding = THREE.sRGBEncoding;
        ren.toneMapping = THREE.ACESFilmicToneMapping;
        ren.toneMappingExposure = 1.0;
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
      NormalTree_Leaves: 0x62c43a,
      MapleTree_Leaves: 0xff8ab5,
      BirchTree_Leaves: 0x9cd846,
      PineTree_Leaves: 0x2f855c,
      Bush_Leaves: 0x58bd3a,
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
      // Use texture luminance + alpha so tinted foliage (sakura pink / frosted pine) stays bright and vivid!
      m.onBeforeCompile = sh => {
        sh.fragmentShader = sh.fragmentShader.replace(
          '#include <map_fragment>',
          'vec4 tx = texture2D(map, vUv); diffuseColor.a *= tx.a; float lum = dot(tx.rgb, vec3(0.3, 0.59, 0.11)) / max(0.22, max(tx.r, max(tx.g, tx.b))); diffuseColor.rgb *= 0.84 + 0.32 * lum;'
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
          // Smooth outward normals on tree leaf crowns so they catch sunlight volumetrically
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

  // Paint a rich 4x4 sculpted terrace tile atlas combining hand-painted stone slabs + lush meadow turf / frost
  function buildTileAtlas(IMG, snow) {
    const src = IMG[snow ? 'tiles16_snow' : 'tiles16_stone'];
    const S = 512, cs = S / 4;
    const cv = document.createElement('canvas'); cv.width = S; cv.height = S;
    const x = cv.getContext('2d');
    if (src && src.width > 16) x.drawImage(src, 0, 0, S, S);
    else { x.fillStyle = snow ? '#9dbad8' : '#b8b09c'; x.fillRect(0, 0, S, S); }

    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        const ox = c * cs, oy = r * cs, dk = (r + c) % 2;
        if (!snow) {
          // Carved stone rim around the outer 12% of each cell, lush sunlit meadow turf inset in the center!
          const pad = cs * 0.09, iw = cs - pad * 2;
          x.save();
          // tint outer stone rim warm golden-moss
          x.globalCompositeOperation = 'multiply';
          x.fillStyle = '#e5d6b8'; x.fillRect(ox, oy, cs, cs);
          x.globalCompositeOperation = 'source-over';
          // recessed lush turf square with rounded corners
          const rr = cs * 0.12;
          x.beginPath();
          x.moveTo(ox + pad + rr, oy + pad);
          x.arcTo(ox + pad + iw, oy + pad, ox + pad + iw, oy + pad + iw, rr);
          x.arcTo(ox + pad + iw, oy + pad + iw, ox + pad, oy + pad + iw, rr);
          x.arcTo(ox + pad, oy + pad + iw, ox + pad, oy + pad, rr);
          x.arcTo(ox + pad, oy + pad, ox + pad + iw, oy + pad, rr);
          x.closePath();
          x.clip();
          const gg = x.createLinearGradient(ox, oy, ox + cs, oy + cs);
          gg.addColorStop(0, dk ? '#7bd148' : '#92e258');
          gg.addColorStop(1, dk ? '#5eb334' : '#72c640');
          x.fillStyle = gg; x.fillRect(ox, oy, cs, cs);
          if (IMG.tx_grass && IMG.tx_grass.width > 4) {
            x.globalAlpha = 0.24; x.globalCompositeOperation = 'multiply';
            x.drawImage(IMG.tx_grass, ox, oy, cs, cs);
            x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';
          }
          // subtle inner stone-lip shadow at top-left, sunlit rim at bottom-right
          x.strokeStyle = 'rgba(25,65,12,.38)'; x.lineWidth = 5; x.stroke();
          x.restore();
        } else {
          // Snow map: boost icy crystal contrast & alternating frost checker tint on the sculpted slabs
          x.save();
          x.globalCompositeOperation = 'soft-light';
          x.fillStyle = dk ? '#8ec5ff' : '#e8f6ff';
          x.fillRect(ox, oy, cs, cs);
          x.globalCompositeOperation = 'source-over';
          x.strokeStyle = 'rgba(255,255,255,.35)'; x.lineWidth = 3;
          x.strokeRect(ox + 5, oy + 5, cs - 10, cs - 10);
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
    // BoxGeometry face 2 (+Y top) vertices are indices 8..11 in uv attribute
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

  function addObelisk(sc, x, y, z, stoneMat, goldMat, gemColor) {
    const g = new THREE.Group(); g.position.set(x, y, z);
    const base = new THREE.Mesh(new THREE.BoxGeometry(7.2, 5, 7.2), stoneMat);
    base.position.y = 1.5; base.castShadow = true; base.receiveShadow = true; g.add(base);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 3.2, 8.5, 6), stoneMat);
    shaft.position.y = 7.5; shaft.castShadow = true; shaft.receiveShadow = true; g.add(shaft);
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(3.1, 3.1, 1.4, 6), goldMat);
    ring.position.y = 11.6; ring.castShadow = true; g.add(ring);
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(2.8, 0), new THREE.MeshBasicMaterial({ color: gemColor }));
    gem.position.y = 15.2; gem.scale.set(0.85, 1.35, 0.85); gem.userData.spin = true; g.add(gem);
    sc.add(g); return gem;
  }

  function addStreetLamp(sc, x, y, z, snow, lamps) {
    const g = new THREE.Group(); g.position.set(x, y, z);
    const iron = new THREE.MeshStandardMaterial({ color: col3(0x2d2936), roughness: 0.55, metalness: 0.35 });
    const brass = new THREE.MeshStandardMaterial({ color: col3(0xe8b242), roughness: 0.35, metalness: 0.55 });
    const glass = new THREE.MeshBasicMaterial({ color: 0xffe896 });
    const post = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.9, 16, 6), iron);
    post.position.y = 8; post.castShadow = true; g.add(post);
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 1.8, 1.6, 6), brass);
    collar.position.y = 15.5; g.add(collar);
    const lantern = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 2.1, 5.4, 6), glass);
    lantern.position.y = 18.8; g.add(lantern);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(4.4, 3.8, 6), snow ? new THREE.MeshStandardMaterial({ color: col3(0xeaf5ff), roughness: 0.7 }) : iron);
    cap.position.y = 22.8; cap.castShadow = true; g.add(cap);
    sc.add(g);
  }

  function placeNature(sc, key, x, y, z, scale, rotY, snow, swayList) {
    const src = NAT_MODELS[key];
    if (src) {
      const g = src.clone(true);
      const tint = snow
        ? ({ PineTree_Leaves: 0x7ac4d8, Bush_Leaves: 0x8cd0e4, NormalTree_Leaves: 0x88c8dc })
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
      g.userData.baseRotZ = 0;
      g.userData.phase = x * 0.07 + z * 0.05;
      swayList.push(g);
      sc.add(g);
      return;
    }
    // Rich multi-clump fallback tree while GLBs load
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
      uDeep: { value: col3(snow ? 0x2b7cb3 : 0x0d68a8) },
      uShallow: { value: col3(snow ? 0x8be0ff : 0x28c4ec) },
      uFoam: { value: col3(snow ? 0xf5fbff : 0xeafcff) },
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
        uniform vec3 uShallow;
        uniform vec3 uFoam;
        varying vec2 vUv;
        varying vec3 vWp;
        float wave(vec2 p) {
          return sin(p.x * 0.11 + uTime * 1.8) * cos(p.y * 0.16 - uTime * 1.3)
               + 0.5 * sin(p.x * 0.23 - uTime * 2.4 + sin(p.y * 0.19));
        }
        void main() {
          float edge = min(vUv.y, 1.0 - vUv.y) * 2.0;
          float w = wave(vWp.xz);
          float w2 = wave(vWp.xz * 1.7 + vec2(13.0, -7.0));
          vec3 col = mix(uShallow, uDeep, smoothstep(0.05, 0.75, edge));
          // bright caustic ribbons
          float caust = smoothstep(0.55, 0.95, w * 0.5 + w2 * 0.35 + 0.25);
          col = mix(col, uFoam, caust * (uSnow > 0.5 ? 0.38 : 0.28));
          // animated shoreline foam on both banks
          float bankWave = 0.13 + 0.04 * sin(vWp.x * 0.14 + uTime * 2.6);
          float foam = 1.0 - smoothstep(bankWave * 0.55, bankWave, edge);
          col = mix(col, uFoam, foam * 0.9);
          // diagonal ice sheen on snow map
          if (uSnow > 0.5) {
            float sheen = smoothstep(0.75, 0.98, sin(vWp.x * 0.05 + vWp.z * 0.09));
            col = mix(col, vec3(1.0), sheen * 0.28);
          }
          gl_FragColor = vec4(col, 0.94);
        }
      `,
    });
    return { mat, uniforms };
  }

  function buildScene(W, H, N, MAP, G, LY, IMG, riverBand, rnd) {
    const snow = MAP.id === 'snow', r = rnd(snow ? 37 : 19);
    const toZ = y => y / SINP;
    const sc = new THREE.Scene();
    sc.background = col3(snow ? 0x8fb6de : 0x3b8c2a);

    const cam = new THREE.OrthographicCamera(-W / 2, W / 2, H / 2, -H / 2, 1, 3200);
    const D = 950, tz = toZ(H / 2);
    cam.position.set(W / 2, D * SINP, tz + D * COSP);
    cam.lookAt(W / 2, 0, tz);

    // Rich Golden-Hour / Crisp Alpine Lighting
    sc.add(new THREE.HemisphereLight(snow ? 0xdff0ff : 0xfff6d6, snow ? 0x3d5f90 : 0x1e4d24, snow ? 0.66 : 0.60));
    const sun = new THREE.DirectionalLight(snow ? 0xfff6eb : 0xffefc2, snow ? 0.96 : 1.08);
    sun.position.set(W * -0.38, 310, tz - 270);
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
    const groundMat = new THREE.MeshStandardMaterial({ color: col3(snow ? 0xb4cde9 : 0x52ad35), map: gTex, roughness: 0.92 });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(W * 1.7, toZ(H) * 1.7), groundMat);
    ground.rotation.x = -Math.PI / 2; ground.position.set(W / 2, -12, tz); ground.receiveShadow = true;
    sc.add(ground);

    const rockMat = new THREE.MeshStandardMaterial({ color: col3(snow ? 0x7c93b0 : 0x767f88), roughness: 0.86, flatShading: true });
    const snowCapMat = snow ? new THREE.MeshStandardMaterial({ color: col3(0xf4f9ff), roughness: 0.75, flatShading: true }) : null;

    // 2. Sinuous 3D River Gorge + Custom GLSL Water + Fantasy Stone-Arch Bridge
    let waterUniforms = null;
    const rb = riverBand();
    if (rb) {
      const [y0, y1] = rb, mid = (y0 + y1) / 2, rh = Math.max(26, y1 - y0);
      const zMid = toZ(mid), zH = rh / SINP;
      const bankMat = new THREE.MeshStandardMaterial({ color: col3(snow ? 0xdceafa : 0xcfa464), roughness: 0.9 });
      // sculpted stepped banks
      addBox(sc, W * 1.3, 6, 10, W / 2, -11.5, toZ(y0) - 4, bankMat, false, true);
      addBox(sc, W * 1.3, 6, 10, W / 2, -11.5, toZ(y1) + 4, bankMat, false, true);

      const { mat: watMat, uniforms } = makeWaterMaterial(snow);
      waterUniforms = uniforms;
      const water = new THREE.Mesh(new THREE.PlaneGeometry(W * 1.3, zH + 4, 1, 1), watMat);
      water.rotation.x = -Math.PI / 2; water.position.set(W / 2, -9.5, zMid);
      sc.add(water);

      // Natural boulders & bushes along the riverbanks to break straight lines
      for (const bx of [18, W * 0.24, W * 0.76, W - 18]) {
        addBoulderCluster(sc, bx, -11.2, toZ(y0) - 2, 5.5 + r() * 2.5, rockMat, snowCapMat, r);
        addBoulderCluster(sc, bx + (r() - 0.5) * 18, -11.2, toZ(y1) + 2, 5.0 + r() * 2.5, rockMat, snowCapMat, r);
      }
      // Stepping river rocks poking out of the water
      for (const rx of [W * 0.14, W * 0.33, W * 0.67, W * 0.86]) {
        addBoulderCluster(sc, rx, -11.5, zMid + (r() - 0.5) * zH * 0.35, 4.5 + r() * 2, rockMat, snowCapMat, r);
      }

      // 3D Stone-Abutment & Arched Timber Bridge
      const bridgeStone = new THREE.MeshStandardMaterial({ color: col3(snow ? 0x8ea6c4 : 0x9b9488), roughness: 0.85 });
      const bridgeWood = new THREE.MeshStandardMaterial({ color: col3(snow ? 0x7e5a40 : 0xa46532), roughness: 0.82 });
      const darkTimber = new THREE.MeshStandardMaterial({ color: col3(0x4a2c16), roughness: 0.88 });
      const bx = W * 0.5, bwB = 46;
      // stone abutments at both ends
      addBox(sc, bwB + 8, 8, 9, bx, -8.5, zMid - zH * 0.5 - 2, bridgeStone, true, true);
      addBox(sc, bwB + 8, 8, 9, bx, -8.5, zMid + zH * 0.5 + 2, bridgeStone, true, true);
      // arched planks
      for (let i = -4; i <= 4; i++) {
        const pz = zMid + i * (zH / 8.2);
        const arch = Math.cos((i / 4.4) * Math.PI * 0.5) * 5.8;
        addBox(sc, bwB, 2.4, zH / 9.4, bx, -7.2 + arch, pz, bridgeWood, true, true);
      }
      // arched side rails & corner stone bollards
      for (const sx of [-bwB / 2 + 2.2, bwB / 2 - 2.2]) {
        for (let i = -3; i <= 3; i++) {
          const pz = zMid + i * (zH / 6.5);
          const arch = Math.cos((i / 3.8) * Math.PI * 0.5) * 5.2;
          addBox(sc, 2.6, 2.2, zH / 5.8, bx + sx, -0.5 + arch * 0.75, pz, darkTimber, true, true);
        }
        for (const ez of [-zH * 0.48, 0, zH * 0.48]) {
          addBox(sc, 4.0, 10.5, 4.0, bx + sx, -3.5 + (ez === 0 ? 3.5 : 0), zMid + ez, ez === 0 ? darkTimber : bridgeStone, true, true);
        }
      }
    }

    // 3. Two Sculpted 3D Fantasy Arena Boards
    const tileAtlas = buildTileAtlas(IMG, snow);
    const tileTopMat = new THREE.MeshStandardMaterial({ map: tileAtlas, roughness: 0.84, metalness: 0.02 });
    const cliffTex = makeRepeatTex(IMG.tx_cobble, 5, 1);
    const cliffMat = new THREE.MeshStandardMaterial({ color: col3(snow ? 0x5c78a0 : 0x7a5c3c), map: cliffTex, roughness: 0.9 });
    const trimMat = new THREE.MeshStandardMaterial({ color: col3(snow ? 0xa8c8ea : 0xc8a468), roughness: 0.78 });
    const cobTex = makeRepeatTex(snow ? IMG.tx_icecob : IMG.tx_cobble, 6, 5);
    const roadMat = new THREE.MeshStandardMaterial({ color: col3(snow ? 0xd2e4f6 : 0xf0cf92), map: cobTex, roughness: 0.88 });
    const trackMat = new THREE.MeshStandardMaterial({ color: col3(snow ? 0xe6f2ff : 0xfae4b4), roughness: 0.9 });
    const parapetMat = new THREE.MeshStandardMaterial({ color: col3(snow ? 0xc0d6ee : 0xcba66b), roughness: 0.82 });
    const parapetCap = new THREE.MeshStandardMaterial({ color: col3(snow ? 0xf0f8ff : 0xeed49e), roughness: 0.75 });
    const goldMat = new THREE.MeshStandardMaterial({ color: col3(0xffc83b), roughness: 0.3, metalness: 0.55 });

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

      // Continuous beveled 3D carved stone parapet wall framing the outer road!
      addBox(sc, bw + 4, 3.6, 4.5, cx, -4.6, toZ(y0 + 1), parapetMat, true, true);
      addBox(sc, bw + 4, 1.0, 5.4, cx, -2.5, toZ(y0 + 1), parapetCap, true, true);
      addBox(sc, bw + 4, 3.6, 4.5, cx, -4.6, toZ(y0 + bh - 1), parapetMat, true, true);
      addBox(sc, bw + 4, 1.0, 5.4, cx, -2.5, toZ(y0 + bh - 1), parapetCap, true, true);
      addBox(sc, 4.2, 3.6, bd + 4, x0 + 1, -4.6, cz, parapetMat, true, true);
      addBox(sc, 5.0, 1.0, bd + 4, x0 + 1, -2.5, cz, parapetCap, true, true);
      addBox(sc, 4.2, 3.6, bd + 4, x0 + bw - 1, -4.6, cz, parapetMat, true, true);
      addBox(sc, 5.0, 1.0, bd + 4, x0 + bw - 1, -2.5, cz, parapetCap, true, true);

      // Elevated 3D Battle Terrace Cliff (rises 6.0 units above the road! Top surface at exact Y = 0)
      const pcx = gx + gw / 2, pcz = toZ(gy + gh / 2), pd = gh / SINP;
      addBox(sc, gw + 10, 7.6, pd + 10, pcx, -4.8, pcz, cliffMat, true, true);
      addBox(sc, gw + 6, 1.8, pd + 6, pcx, -1.1, pcz, trimMat, true, true);

      // 18 Sculpted Hand-Painted 3D Terrace Slabs (top sits cleanly at exact Y = 0)
      const tileD = ch / SINP;
      for (let i = 0; i < 18; i++) {
        const c2 = i % 6, rr = (i / 6) | 0;
        const tx = gx + c2 * cw + cw / 2, tz2 = toZ(gy + rr * ch + ch / 2);
        const variant = (i * 5 + (B.me ? 3 : 9)) % 16;
        const cellMesh = makeCellGeo(cw - 1.2, 2.0, tileD - 1.2, variant, cliffMat, tileTopMat);
        cellMesh.position.set(tx, -1.0, tz2);
        cellMesh.castShadow = false;
        cellMesh.receiveShadow = true;
        sc.add(cellMesh);
      }

      // 4 Ornate 3D Corner Obelisk Pillars with Floating Spinning Gems
      const gemHex = snow ? 0x6ce5ff : (B.me ? 0xffdf5e : 0x8fd4ff);
      for (const [px, py] of [[gx - 3.5, gy - 3.5], [gx + gw + 3.5, gy - 3.5], [gx - 3.5, gy + gh + 3.5], [gx + gw + 3.5, gy + gh + 3.5]]) {
        gems.push(addObelisk(sc, px, -3.5, toZ(py), parapetCap, goldMat, gemHex));
      }

      // 4 Corner Wrought-Iron Streetlamps with real PointLights
      for (const [lx, ly] of [[x0 + 6, y0 + 10], [x0 + bw - 6, y0 + 10], [x0 + 6, y0 + bh - 3], [x0 + bw - 6, y0 + bh - 3]]) {
        addStreetLamp(sc, lx, -6.0, toZ(ly), snow, lamps);
      }
    }

    // 4. Lush Textured Quaternius 3D Forest, Sakura Trees, Flowering Bushes & Boulders
    const B2 = G.boards[1], A0 = G.boards[0];
    if (B2) {
      const topZ = toZ(Math.max(LY.TB + 14, B2.y0 - 2));
      // Prominent corner trees whose lush crowns frame the top of the screen cleanly
      placeNature(sc, snow ? 'pine1' : 'oak', 22, -12, topZ + 10, snow ? 9.5 : 8.5, 0.5, snow, swayList);
      placeNature(sc, snow ? 'pine2' : 'sakura', W - 22, -12, topZ + 10, snow ? 9.5 : 8.5, 2.3, snow, swayList);
      // Top forest ridge bushes, flowers & boulders
      for (let i = 0; i < 7; i++) {
        const tx = 54 + i * ((W - 108) / 6) + (r() - 0.5) * 10;
        const ty = LY.TB + 8 + r() * Math.max(4, B2.y0 - LY.TB - 14);
        if (i % 3 === 0) placeNature(sc, snow ? 'pine1' : 'bush', tx, -12, toZ(ty), snow ? 6.5 : 7.5, r() * 6, snow, swayList);
        else if (i % 3 === 1) addBoulderCluster(sc, tx, -11.5, toZ(ty), 4.2 + r() * 2, rockMat, snowCapMat, r);
        else placeNature(sc, snow ? 'bush' : 'flower', tx, -12, toZ(ty), 8.0, r() * 6, snow, swayList);
      }
    }
    if (rb && A0 && B2) {
      // Riverbank sakura/pine trees & flowering bushes framing left and right of the river!
      const [y0, y1] = rb;
      placeNature(sc, snow ? 'pine2' : 'sakura', 14, -11, toZ(y0 - 2), snow ? 7.5 : 6.8, 1.1, snow, swayList);
      placeNature(sc, snow ? 'pine1' : 'oak2', W - 14, -11, toZ(y1 + 4), snow ? 7.5 : 6.8, 3.8, snow, swayList);
      placeNature(sc, 'bush2', 36, -11, toZ(y1 + 2), 6.2, 0.8, snow, swayList);
      placeNature(sc, 'bush', W - 36, -11, toZ(y0 - 2), 6.2, 2.4, snow, swayList);
    }
    const side = (W - LY.bw) / 2;
    if (side >= 8) {
      for (const B of G.boards) {
        for (let y = B.y0 + 42; y < B.y0 + B.bh - 16; y += 58) {
          placeNature(sc, snow ? 'pine1' : 'bush', Math.max(4, side * 0.45), -12, toZ(y), snow ? 7.0 : 6.5, r() * 6, snow, swayList);
          placeNature(sc, snow ? 'pine2' : 'bush2', Math.min(W - 4, W - side * 0.45), -12, toZ(y + 22), snow ? 7.0 : 6.5, r() * 6, snow, swayList);
        }
      }
    }

    return { sc, cam, waterUniforms, lamps, gems, swayList };
  }

  function stepScene(entry, vt) {
    if (entry.waterUniforms) entry.waterUniforms.uTime.value = vt;
    for (let i = 0; i < entry.lamps.length; i++) {
      entry.lamps[i].intensity = 0.58 + 0.16 * Math.sin(vt * 6.5 + i * 1.7);
    }
    for (let i = 0; i < entry.gems.length; i++) {
      const g = entry.gems[i];
      g.rotation.y = vt * 1.8 + i;
      g.position.y = 15.2 + Math.sin(vt * 3 + i) * 0.7;
    }
    for (let i = 0; i < entry.swayList.length; i++) {
      const t = entry.swayList[i];
      t.rotation.z = Math.sin(vt * 1.6 + t.userData.phase) * 0.025;
    }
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
    stepScene(entry, vt);
    if (r3.shadowKey !== key) { r3.shadowMap.needsUpdate = true; r3.shadowKey = key; }
    r3.render(entry.sc, entry.cam);
    liveKey = key; lastDrawVT = vt;
    const out = document.createElement('canvas');
    out.width = pw; out.height = ph;
    out.getContext('2d').drawImage(r3.domElement, 0, 0);
    return out;
  }

  // Live 15fps WebGL water/crystal/wind update onto bgc (shadow map cached, zero lag on mobile & headless QA!)
  function tickLive3D(W, H, N, MAP, G, LY, IMG, riverBand, rnd, vt, bgc) {
    if (!bgc || Math.abs(vt - lastDrawVT) < 1 / 15) return bgc;
    const pw = Math.round(W * N), ph = Math.round(H * N);
    if (bgc.width !== pw || bgc.height !== ph) return bgc;
    const r3 = ensureRenderer(pw, ph);
    if (!r3) return bgc;
    const { key, entry } = getEntry(W, H, N, MAP, G, LY, IMG, riverBand, rnd);
    stepScene(entry, vt);
    if (r3.shadowKey !== key) { r3.shadowMap.needsUpdate = true; r3.shadowKey = key; }
    r3.render(entry.sc, entry.cam);
    liveKey = key; lastDrawVT = vt;
    const ctx = bgc.getContext('2d');
    ctx.clearRect(0, 0, pw, ph);
    ctx.drawImage(r3.domElement, 0, 0);
    return bgc;
  }

  window.LPX3D = { renderMap3D, tickLive3D, loadNatureGLBs, get ready() { return natReady; } };
})();
