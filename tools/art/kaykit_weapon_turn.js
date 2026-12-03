// Turns the KayKit bow and crossbow inside a weapons .glb so they are held the right way round in the hand slots (owner 2026-12-03 "ธนูถือกลับด้าน").
// As KayKit ships them, with the Rig_Medium moves: the bow's string (its -x side) lands on the FAR side of the bow hand, and the crossbow (pointing
// along +z) points out to the character's right. This bakes the turn into the vertices (positions + normals), so every game that hangs the weapon
// straight on `handslot.l` / `handslot.r` gets it right without code: bow = half a turn round its long axis (z), crossbow = a quarter turn round y
// so it points along the slot's +x (where the hand aims in 1H_Ranged_Shoot; straight down the arm when idle). Marks the mesh (`extras.turned`), so a
// second run changes nothing. Run it again after tools/art/kaykit2_build.mjs rebuilds the file:
//   node tools/art/kaykit_weapon_turn.js art/tribe3d/people/weapons.glb
const fs = require('fs'), file = process.argv[2];
const TURN = { bow_withString: v => [-v[0], -v[1], v[2]], bow: v => [-v[0], -v[1], v[2]], crossbow_1handed: v => [v[2], v[1], -v[0]], crossbow_2handed: v => [v[2], v[1], -v[0]] };
const b = fs.readFileSync(file), jl = b.readUInt32LE(12), j = JSON.parse(b.slice(20, 20 + jl).toString()), bin = Buffer.from(b.slice(20 + jl + 8));
const used = {}; j.meshes.forEach((m, mi) => m.primitives.forEach(p => Object.values(p.attributes).forEach(a => (used[a] = used[a] || new Set()).add(mi))));
let n = 0;
j.meshes.forEach((m, mi) => { const f = TURN[m.name]; if (!f) return; if (m.extras && m.extras.turned) { console.log(m.name, 'already turned'); return; }
  const done = new Set();
  for (const p of m.primitives) for (const key of ['POSITION', 'NORMAL', 'TANGENT']) { const ai = p.attributes[key]; if (ai == null || done.has(ai)) continue; done.add(ai);
    const a = j.accessors[ai], bv = j.bufferViews[a.bufferView]; if (a.componentType !== 5126 || used[ai].size > 1) throw new Error(m.name + ' ' + key + ': not plain floats of its own');
    const off = (bv.byteOffset || 0) + (a.byteOffset || 0), st = bv.byteStride || (key === 'TANGENT' ? 16 : 12), mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
    for (let i = 0; i < a.count; i++) { const o = off + i * st, v = f([bin.readFloatLE(o), bin.readFloatLE(o + 4), bin.readFloatLE(o + 8)]);
      for (let k = 0; k < 3; k++) { bin.writeFloatLE(v[k], o + k * 4); mn[k] = Math.min(mn[k], v[k]); mx[k] = Math.max(mx[k], v[k]); } }
    if (key === 'POSITION') { a.min = mn; a.max = mx; } }
  m.extras = Object.assign({}, m.extras, { turned: 1 }); n++; console.log(m.name, 'turned'); });
if (n) { let js = Buffer.from(JSON.stringify(j)); if (js.length % 4) js = Buffer.concat([js, Buffer.alloc(4 - js.length % 4, 32)]);
  const out = Buffer.alloc(12 + 8 + js.length + 8 + bin.length); out.write('glTF', 0); out.writeUInt32LE(2, 4); out.writeUInt32LE(out.length, 8);
  out.writeUInt32LE(js.length, 12); out.write('JSON', 16); js.copy(out, 20); out.writeUInt32LE(bin.length, 20 + js.length); out.write('BIN\0', 24 + js.length); bin.copy(out, 28 + js.length);
  fs.writeFileSync(file, out); console.log('wrote', file, out.length); }
