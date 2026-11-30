// luckypx.html "ศึกสัตว์นำโชค": game data (units, skills, recipes, waves, economy). Genre only (random summon + merge
// defence); names, art and UI are our own. Art packed by tools/art/luckypx_pack.py into art/luckypx/.
'use strict';
const TIERS = [
  { k: 'common', th: 'ธรรมดา', col: '#c9d2dc', dk: '#5d6875', glow: '#e9eef3' },
  { k: 'rare', th: 'หายาก', col: '#4fb0ff', dk: '#1f4f8c', glow: '#a9dcff' },
  { k: 'epic', th: 'มหากาพย์', col: '#b96bff', dk: '#56238f', glow: '#e0bcff' },
  { k: 'legendary', th: 'ตำนาน', col: '#ffbe2e', dk: '#8a5208', glow: '#fff0a8' },
  { k: 'mythic', th: 'เทพ', col: '#ff5470', dk: '#8c1730', glow: '#ffc1cc' },
];
const TIDX = { common: 0, rare: 1, epic: 2, legendary: 3, mythic: 4 };
const BASE_DMG = [13, 38, 105, 300, 900];           // damage of one hit by tier (dm multiplies it)

// atk: melee = instant hit on the target; shot = projectile; lob = arcing projectile with splash (r); line = everything
// near the line to the target; cone = everything in front; area = everything round the target (r); self = round itself
// pj = projectile look; rg = range in art pixels; as = attacks a second.
// sk: P passive, M mana skill (fires by itself when the bar is full), U ultimate (mythic, timer in seconds).
const UD = {
  rabbit: { th: 'กระต่ายดาบ', atk: 'melee', dm: 1.0, as: 1.15, rg: 100, slash: '#ffffff',
    sk: [{ t: 'P', n: 'ฟันคู่', d: '20% ฟันซ้ำอีกครั้งทันที' }] },
  fox: { th: 'จิ้งจอกหน้าไม้', atk: 'shot', pj: 'bolt', dm: 0.9, as: 1.0, rg: 150,
    sk: [{ t: 'P', n: 'ศรทะลวง', d: 'ทุกลูกที่ 4 ทะลุทั้งแนว' }] },
  otter: { th: 'นากปืนใหญ่', atk: 'lob', pj: 'ball', r: 18, dm: 0.85, as: 0.75, rg: 128,
    sk: [{ t: 'P', n: 'ตูมใหญ่', d: 'ทุกนัดที่ 5 ระเบิดวงกว้าง แรง x2 และกระเด็น' }] },
  hedgehog: { th: 'เม่นหอก', atk: 'melee', dm: 1.05, as: 1.0, rg: 104, slash: '#ffe2a0',
    sk: [{ t: 'P', n: 'วงหนาม', d: 'ทุก 6 วิ หนามรอบตัว ลดเกราะ 10% 3 วิ' }] },
  raccoon: { th: 'แรคคูนนักปรุงยา', atk: 'lob', pj: 'potion', r: 18, dm: 0.7, as: 0.85, rg: 118,
    sk: [{ t: 'P', n: 'บ่อพิษ', d: 'ขวดยาทิ้งบ่อพิษไว้ 3 วิ' }] },

  deer: { th: 'กวางพฤกษา', atk: 'shot', pj: 'leaf', dm: 1.0, as: 1.0, rg: 132,
    sk: [{ t: 'P', n: 'รากตรึง', d: '10% ตรึงศัตรูไว้ 1 วิ' }, { t: 'M', n: 'ป่าเยียวยา', d: 'เพื่อนรอบตัวตีเร็วขึ้น 15% 4 วิ' }] },
  boar: { th: 'หมูป่าขวาน', atk: 'melee', dm: 1.3, as: 0.85, rg: 100, slash: '#ffd27a',
    sk: [{ t: 'P', n: 'ขวิด', d: '12% ทำให้มึน 0.6 วิ' }, { t: 'M', n: 'พุ่งเขี้ยว', d: 'กระแทกศัตรูถอยหลัง 2 ช่อง' }] },
  owl: { th: 'นกฮูกจอมเวท', atk: 'shot', pj: 'page', dm: 0.9, as: 0.9, rg: 140,
    sk: [{ t: 'P', n: 'หน้ากระดาษเด้ง', d: 'เด้งต่ออีก 3 ตัว (แรงลดทีละ 20%)' }, { t: 'M', n: 'พายุเวท', d: 'ฝนหน้ากระดาษใส่จุดที่ศัตรูแน่นสุด 3 วิ' }] },
  gecko: { th: 'ตุ๊กแกเป่าลูกดอก', atk: 'shot', pj: 'dart', dm: 0.6, as: 1.25, rg: 140,
    sk: [{ t: 'P', n: 'พิษสะสม', d: 'พิษซ้อนได้ 10 ชั้น ตายแล้วแพร่ให้ 2 ตัวข้างๆ' }, { t: 'M', n: 'พ่นพิษ', d: 'พ่นพิษใส่ทั้งกลุ่ม +3 ชั้น' }] },
  crow: { th: 'อีกามีดคู่', atk: 'melee', dm: 0.6, as: 1.8, rg: 98, slash: '#c99bff',
    sk: [{ t: 'P', n: 'ตราเงา', d: 'ทุกครั้งที่ 5 ติดตรา โดนแรงขึ้น 20% 3 วิ' }, { t: 'M', n: 'ฝูงกา', d: 'กา 5 ตัวจิกศัตรูแบบสุ่ม' }] },

  snowleopard: { th: 'เสือดาวหิมะ', atk: 'melee', dm: 0.55, as: 2.0, rg: 98, slash: '#bff0ff',
    sk: [{ t: 'P', n: 'เขี้ยวน้ำแข็ง', d: '30% คริติคอล x2.5' }, { t: 'M', n: 'ตะครุบน้ำแข็ง', d: 'กระโจนใส่ตัวที่แกร่งสุด 6 ครั้ง' }] },
  crab: { th: 'ปูยักษ์', atk: 'melee', dm: 1.1, as: 0.9, rg: 100, slash: '#ff9a7a',
    sk: [{ t: 'P', n: 'กะเทาะเกราะ', d: 'ลดเกราะ 4% ต่อครั้ง สูงสุด 40%' }, { t: 'M', n: 'หนีบน้ำวน', d: 'ตรึงตัวแกร่งสุด 1 วิ ลดเกราะ 40% ทันที' }] },
  eagle: { th: 'อินทรีน้ำแข็ง', atk: 'shot', pj: 'ice', dm: 1.0, as: 1.0, rg: 150,
    sk: [{ t: 'P', n: 'แช่แข็ง', d: 'ทุกลูกที่ 8 แช่แข็ง 1 วิ' }, { t: 'M', n: 'ดิ่งพายุหิมะ', d: 'ดิ่งลงแช่แข็งทั้งจุด 1.5 วิ' }] },
  mantis: { th: 'ตั๊กแตนใบมีด', atk: 'melee', dm: 0.8, as: 1.4, rg: 100, slash: '#d6ff7a',
    sk: [{ t: 'P', n: 'ฟันรัว', d: 'ทุก 7 วิ ฟันตัวหน้าสุด 6 ครั้ง' }, { t: 'M', n: 'ใบมีดลวงตา', d: '10 ครั้งถัดไปโดน 2 ตัว' }] },
  panda: { th: 'แพนด้าน้ำเต้า', atk: 'lob', pj: 'gourd', r: 20, dm: 0.85, as: 0.8, rg: 122,
    sk: [{ t: 'P', n: 'เมฆเมา', d: 'เมฆเมาทำให้ช้าลง 35% บางทีเดินถอย' }, { t: 'M', n: 'ห่าน้ำเต้า', d: 'ขว้าง 3 ลูก ทุกลูกเป็นเมฆ' }] },

  shark: { th: 'ฉลามตรีศูล', atk: 'line', dm: 1.0, as: 1.0, rg: 116,
    sk: [{ t: 'P', n: 'กลิ่นเลือด', d: '+50% ใส่ตัวที่เลือดต่ำกว่าครึ่ง' }, { t: 'M', n: 'คลื่นซัด', d: 'คลื่นดันศัตรูในระยะถอยหลัง' }, { t: 'P', n: 'คลั่ง', d: 'ฆ่าได้ตีเร็วขึ้น 5% (สูงสุด 10 ชั้น ต่อคลื่น)' }] },
  bear: { th: 'หมีหมัดเหล็ก', atk: 'area', r: 24, dm: 1.0, as: 1.0, rg: 104,
    sk: [{ t: 'P', n: 'หนังหนา', d: 'เพื่อนรอบตัวเติมมานาเร็วขึ้น 10%' }, { t: 'M', n: 'แผ่นดินไหว', d: 'ทุบพื้น มึนทั้งวง 1.2 วิ' }, { t: 'P', n: 'โทสะ', d: 'เวลาคลื่นเหลือน้อย แรงขึ้น 40%' }] },
  rhino: { th: 'แรดค้อนโล่', atk: 'melee', dm: 1.25, as: 0.8, rg: 104, slash: '#ffe08a',
    sk: [{ t: 'P', n: 'ตราเหล็ก', d: 'บอสที่เดินผ่านโดนแรงขึ้น 10%' }, { t: 'M', n: 'พุ่งชน', d: 'กระแทกถอย ลดเกราะ 30% 4 วิ' }, { t: 'P', n: 'กำแพงโล่', d: 'ทุก 20 วิ ได้โล่กันนับมอน 1 ตัว (สูงสุด 3)' }] },
  whitetiger: { th: 'เสือขาวง้าว', atk: 'cone', dm: 1.0, as: 0.9, rg: 112,
    sk: [{ t: 'P', n: 'ยมทูต', d: 'ฆ่าทันทีถ้าเลือดต่ำกว่า 10% (ยกเว้นบอส)' }, { t: 'M', n: 'เคียวจันทร์', d: 'ฟันเสี้ยวจันทร์ทั้งระยะ' }, { t: 'P', n: 'นักล่า', d: 'x2 ใส่ตัวหัวหน้า x1.5 ใส่บอส' }] },
  fennec: { th: 'จิ้งจอกระฆัง', atk: 'shot', pj: 'ring', dm: 0.75, as: 1.1, rg: 130,
    sk: [{ t: 'P', n: 'ระบำทะเลทราย', d: 'เพื่อนรอบตัวตีเร็วขึ้น 20% คริ +10%' }, { t: 'M', n: 'ภาพลวง', d: 'ศัตรูในระยะเดินถอย 1 ช่อง' }, { t: 'P', n: 'ระฆังนำโชค', d: '+5% อัญเชิญได้ขั้นสูงขึ้น (สูงสุด 15%)' }] },

  dragon: { th: 'มังกรเพลิง', atk: 'line', dm: 1.0, as: 0.8, rg: 150, ult: 40,
    sk: [{ t: 'P', n: 'พื้นเพลิง', d: 'ลมหายใจทิ้งไฟไว้บนพื้น' }, { t: 'M', n: 'ลมหายใจนรก', d: 'พ่นไฟเป็นแนวยาว 3 วิ' }, { t: 'P', n: 'เกล็ดมังกร', d: 'บอสทำให้มึนไม่ได้' }, { t: 'U', n: 'ฝนอุกกาบาต', d: 'อุกกาบาต 5 ลูกทั่วสนาม' }] },
  phoenix: { th: 'หงส์เพลิง', atk: 'shot', pj: 'fire', dm: 1.0, as: 1.1, rg: 160, ult: 45,
    sk: [{ t: 'P', n: 'วงแหวนไฟ', d: 'ศัตรูทั้งสนามไหม้ทุก 2 วิ' }, { t: 'M', n: 'ปีกเพลิง', d: 'คลื่นไฟทั้งระยะ' }, { t: 'P', n: 'คืนชีพ', d: 'ฆ่าบอส ขีดจำกัดมอน +5' }, { t: 'U', n: 'อาทิตย์คืนชีพ', d: 'ไฟทั้งสนาม 5 วิ ไม่นับมอน 5 ตัว' }] },
  monkey: { th: 'วานรไม้พลอง', atk: 'melee', dm: 1.0, as: 1.0, rg: 150, slash: '#ffd84a', ult: 40,
    sk: [{ t: 'P', n: 'กวาดพลอง', d: 'ทุกครั้งที่ตี กระจายรอบเป้า' }, { t: 'M', n: 'ร่างแยก', d: 'ร่างแยก 2 ตัวช่วยสู้ 6 วิ' }, { t: 'P', n: 'เหยียบเมฆ', d: 'ระยะตี +1 ช่อง' }, { t: 'U', n: 'เจ็ดสิบสองร่าง', d: 'ร่างแยก 8 ตัวรอบสนาม 8 วิ' }] },
  elephant: { th: 'ช้างศึก', atk: 'area', r: 34, dm: 0.9, as: 0.7, rg: 110, ult: 45,
    sk: [{ t: 'P', n: 'ย่างก้าวหนัก', d: 'บอสในระยะช้าลง 25%' }, { t: 'M', n: 'กระทืบ', d: 'มึนทั้งระยะ 1.5 วิ' }, { t: 'P', n: 'งาคุ้มกัน', d: 'เพื่อนช่องติดกันแรงขึ้น 15%' }, { t: 'U', n: 'ทัพช้างตะลุย', d: 'มึนทั้งสนาม 2 วิ บอสเสียเลือด 5%' }] },
  kitsune: { th: 'จิ้งจอกเก้าหาง', atk: 'shot', pj: 'foxfire', dm: 1.0, as: 1.0, rg: 170, ult: 40,
    sk: [{ t: 'P', n: 'ไฟจิ้งจอก', d: 'ติดไฟ 3 วิ' }, { t: 'M', n: 'เพลิงเก้าดวง', d: 'ไฟติดตาม 9 ลูก' }, { t: 'P', n: 'มายา', d: '10% ศัตรูสับสนเดินถอย 1 วิ' }, { t: 'U', n: 'อัคคีเก้าหาง', d: 'ไฟจิ้งจอกถล่มทั้งสนาม สับสน 2 วิ' }] },
  turtle: { th: 'เต่าเฒ่าลูกประคำ', atk: 'shot', pj: 'bead', dm: 0.8, as: 1.0, rg: 140, ult: 60,
    sk: [{ t: 'P', n: 'ลูกประคำทอง', d: 'ฆ่าในระยะ +1 เหรียญ' }, { t: 'M', n: 'แสงศักดิ์สิทธิ์', d: 'ช้าลง 40% 3 วิ ไม่นับมอน 1 ตัว 30 วิ' }, { t: 'P', n: 'กระดองโบราณ', d: '+1 หินนำโชคทุกคลื่น' }, { t: 'U', n: 'กระดองพันปี', d: '10 วิ ไม่นับมอนเลย' }] },
};
// recipe: one named legendary + epic + rare on the board -> the mythic (the three are used up)
const RECIPES = {
  dragon: ['whitetiger', 'crab', 'gecko'],
  phoenix: ['fennec', 'eagle', 'crow'],
  monkey: ['bear', 'mantis', 'boar'],
  elephant: ['rhino', 'panda', 'deer'],
  kitsune: ['fennec', 'snowleopard', 'owl'],
  turtle: ['shark', 'crab', 'deer'],
};
const MYTHICS = Object.keys(RECIPES);

const ECO = {
  startCoins: 120, startStones: 3, sumBase: 20, sumStep: 0.6, popCap: 24,
  kill: w => 2 + Math.floor(w / 4), waveBonus: w => 20 + w * 3,
  sell: [8, 20, 0, 0, 0], sellStones: [0, 0, 1, 2, 0],
  // summon odds (common, rare, epic, legendary) by summon-luck level
  odds: [[75, 21, 4, 0], [69, 24, 6, 1], [63, 27, 8.5, 1.5], [57, 29, 11, 3], [51, 31, 14, 4], [45, 33, 17, 5]],
  gamble: [{ tier: 1, cost: 1, p: 0.6 }, { tier: 2, cost: 1, p: 0.25 }, { tier: 3, cost: 2, p: 0.1 }],
};
// enhance rows: g = tiers it lifts, cur = coins or stones, +10 % damage a level
const ENH = [
  { th: 'ธรรมดา + หายาก', tiers: [0, 1], cur: 'coin', cost: l => 30 + 20 * l, max: 15 },
  { th: 'มหากาพย์', tiers: [2], cur: 'coin', cost: l => 60 + 30 * l, max: 15 },
  { th: 'ตำนาน', tiers: [3], cur: 'stone', cost: l => 1 + Math.floor(l / 2), max: 15 },
  { th: 'เทพ', tiers: [4], cur: 'stone', cost: l => 2 + Math.floor(l / 2), max: 15 },
  { th: 'ดวงอัญเชิญ', tiers: [], cur: 'coin', cost: l => 80 + 70 * l, max: 5 },
];

// reward cards, pick 1 of 3 (2026-11-30, the boss-clear pick of the Lucky Defense comparison; our own cards): after a boss
// (waves 10, 20: big = boss values) and after an elite (waves 5, 15, 25). The game waits while the player picks; the partner
// bot and the auto player pick at once (botBoon in game.js). v(big, B) = the number on the card, st = the card's colour,
// w = how often it is dealt, ok(B) = may be dealt now. Effects stack. They are applied by takeBoon in game.js.
const BOONS = {
  dmg: { th: 'พลังทั้งทัพ', ic: 'sword', st: 'red', w: 10, v: b => b ? 12 : 6, val: v => '+' + v + '%', d: () => 'ยูนิตทุกตัว แรงขึ้นถาวร' },
  as: { th: 'กลองศึก', ic: 'bolt', st: 'gold', w: 10, v: b => b ? 10 : 5, val: v => '+' + v + '%', d: () => 'ยูนิตทุกตัว ตีเร็วขึ้นถาวร' },
  crit: { th: 'ตาเหยี่ยว', ic: 'star', st: 'purple', w: 8, v: b => b ? 10 : 5, val: v => '+' + v + '%', d: () => 'โอกาสคริติคอล ของทุกตัว' },
  mana: { th: 'สายธารมานา', ic: 'drop', st: 'blue', w: 8, v: b => b ? 30 : 15, val: v => '+' + v + '%', d: () => 'มานาเต็มเร็วขึ้น สกิลออกบ่อยขึ้น' },
  coins: { th: 'ถุงทอง', ic: 'coin', st: 'gold', w: 9, v: b => Math.round((b ? 32 : 16) * (G.wave + 4) / 10) * 10, val: v => '+' + v, d: () => 'ได้เหรียญทันที' },
  stones: { th: 'หินนำโชค', ic: 'stone', st: 'green', w: 9, v: b => b ? 6 : 3, val: v => '+' + v, d: () => 'ได้หินนำโชคทันที ไว้เสี่ยงดวง' },
  gift: { th: 'ของขวัญ', ic: 'gift', st: 'purple', w: 7, v: b => b ? 3 : 2, val: v => TIERS[v].th, d: () => 'ได้ยูนิตตัวนี้ทันที',
    ok: B => B.cells.some(c => !c.k) && pop(B) < ECO.popCap },
  limit: { th: 'ปราการไม้', ic: 'shield', st: 'blue', w: 7, v: b => b ? 12 : 6, val: v => '+' + v, d: () => 'มอนบนสนามได้มากขึ้น ก่อนแพ้' },
  cheap: { th: 'ส่วนลดอัญเชิญ', ic: 'tag', st: 'gold', w: 7, v: (b, B) => sumCost(B) - (ECO.sumBase + Math.floor(ECO.sumStep * Math.max(0, B.sumN - (b ? 40 : 20)))), val: v => '-' + v,
    d: () => 'ค่าอัญเชิญ ถูกลงทันที', ok: (B, b) => B.sumN >= (b ? 20 : 12) },
  luck: { th: 'ดวงดี', ic: 'dice', st: 'green', w: 7, v: b => b ? 8 : 4, val: v => '+' + v + '%', d: () => 'อัญเชิญได้ขั้นสูงขึ้น บ่อยขึ้น', ok: B => B.bn.luck < 0.2 },
  enh: { th: 'ตำราลับ', ic: 'up', st: 'blue', w: 8, v: b => b ? 5 : 3, val: v => '+' + v + ' ระดับ', d: (v, B) => 'เสริมพลังขั้น' + ENH[enhRow(B)].th + ' ให้ฟรี',
    ok: B => enhRow(B) >= 0 },
  int: { th: 'ดอกเบี้ยทอง', ic: 'sack', st: 'gold', w: 6, v: b => b ? 15 : 8, val: v => v + '%', d: (v, B, b) => 'ต้นคลื่นได้เพิ่ม จากเหรียญที่เก็บไว้ (สูงสุด ' + (b ? 80 : 40) + ')',
    ok: () => G.wave <= 22 },
  stw: { th: 'เหมืองหิน', ic: 'stone', st: 'green', w: 6, v: b => b ? 1 : 0.5, val: v => v >= 1 ? '+1/คลื่น' : '+1/2 คลื่น', d: v => v >= 1 ? 'ได้หินนำโชค ทุกคลื่น' : 'ได้หินนำโชค ทุก 2 คลื่น',
    ok: () => G.wave <= 22 },
  myth: { th: 'พลังเทพ', ic: 'crown', st: 'red', w: 12, v: b => b ? 25 : 15, val: v => '+' + v + '%', d: () => 'ยูนิตขั้นเทพแรงขึ้น ท่าสุดยอดมาเร็วขึ้น',
    ok: B => B.cells.some(c => c.k && UD[c.k].tier === 4) },
};

const WAVES = 30, WAVE_T = 20, BOSS_T = 60, PREP_T = 6, LIMIT = 100;
// maps: map 1 = the flower meadow (normal), map 2 = the snow valley (harder: monsters +25 % life, winter / yokai monsters, own bosses)
const MAPS = [
  { id: 'meadow', th: 'ทุ่งดอกไม้', sub: 'ปกติ', hp: 1,
    zones: [['shroom', 'scarab', 'kappa', 'paper_doll', 'kasa_obake', 'khamot', 'monkey', 'wisp'],
      ['skeleton', 'wolf', 'goblin_archer', 'mummy', 'jiangshi', 'nekomata', 'ice_wraith', 'dwarf_berserker'],
      ['fox_spirit', 'cobra_priest', 'jackal_warrior', 'draugr', 'frost_wolf', 'krahang', 'tengu', 'terracotta_archer']],
    elites: { 5: 'boar_guard', 15: 'sand_scorpion', 25: 'oni' },
    bosses: { 10: { k: 'boss_treant', th: 'ราชาพฤกษาคลั่ง' }, 20: { k: 'boss_nian', th: 'สิงโตเพลิงเหนียน' }, 30: { k: 'boss_jotun', th: 'ยักษ์น้ำแข็งโยทุน' } },
    d2: { // the 2D look: painted cute monsters of art/horde/mobs
      zones: [['mob_meadow_larva', 'mob_meadow_beetle', 'mob_meadow_hopper', 'mob_meadow_fuzzfly', 'mob_vale_bee', 'mob_vale_frog', 'mob_vale_cap', 'mob_forest_bristleback_hedgehog'],
        ['mob_forest_acorn_squirrel', 'mob_forest_coilfang', 'mob_forest_tusker_boar', 'mob_forest_ringtail', 'mob_forest_gapebloom', 'mob_forest_tusklet', 'mob_forest_mask_goblin', 'mob_forest_mistail_fox'],
        ['mob_forest_spotted_stalker', 'mob_forest_thornpaw_cat', 'mob_forest_greymane_wolf', 'mob_forest_hornshell_beetle', 'mob_graveyard_shadehound', 'mob_ruins_chestmaw', 'mob_ruins_horned_imp', 'mob_ruins_smogwraith']],
      elites: { 5: 'mob_forest_tusk_warrior', 15: 'mob_forest_logbound_giant', 25: 'mob_forest_barkmaiden' },
      bosses: { 10: { k: 'boss_vale_tiger', th: 'พยัคฆ์เพลิงหุบเขา' }, 20: { k: 'boss_forest_tusk_champion', th: 'แม่ทัพหมูป่างาเหล็ก' }, 30: { k: 'boss_forest_blazing_serpent', th: 'อสรพิษเพลิงพงไพร' } } } },
  { id: 'snow', th: 'หุบเขาหิมะ', sub: 'ยาก · มอนเลือด +25%', hp: 1.25,
    zones: [['ice_wraith', 'wolf', 'kasa_obake', 'kappa', 'paper_doll', 'wisp', 'nekomata', 'shroom'],
      ['frost_wolf', 'draugr', 'jiangshi', 'tengu', 'skeleton', 'rokurokubi', 'ice_wraith', 'dwarf_berserker'],
      ['draugr', 'frost_wolf', 'krahang', 'rokurokubi', 'tengu', 'fox_spirit', 'jackal_warrior', 'terracotta_archer']],
    elites: { 5: 'troll', 15: 'ice_golem', 25: 'oni' },
    bosses: { 10: { k: 'ice_golem_boss', th: 'โกเลมน้ำแข็งยักษ์' }, 20: { k: 'boss_orochi', th: 'งูยักษ์แปดเศียร' }, 30: { k: 'boss_jotun', th: 'ยักษ์น้ำแข็งโยทุน' } },
    d2: {
      zones: [['mob_snow_goldbristle_boar', 'mob_snow_icicle_imp', 'mob_snow_puff', 'mob_snow_frost_pup', 'mob_sky_pebble_puff', 'mob_meadow_hopper', 'mob_meadow_fuzzfly', 'mob_snow_snowseal'],
        ['mob_snow_snowseal', 'mob_snow_rime_stalker', 'mob_sky_bigbeak', 'mob_sky_needlewing_lancer', 'mob_sky_puffseed', 'mob_graveyard_sheetghost', 'mob_snow_frost_pup', 'mob_snow_icicle_imp'],
        ['mob_sky_crag_goat', 'mob_graveyard_bone_guard', 'mob_graveyard_rattlebones', 'mob_ruins_lanternhead', 'mob_graveyard_gravegnaw', 'mob_snow_rime_stalker', 'mob_sky_bigbeak', 'mob_graveyard_sheetghost']],
      elites: { 5: 'mob_snow_snowhulk', 15: 'mob_snow_frost_bear', 25: 'mob_snow_glacier_titan' },
      bosses: { 10: { k: 'boss_snow_frostfang_alpha', th: 'จ่าฝูงเขี้ยวน้ำแข็ง' }, 20: { k: 'boss_sky_winged_arbiter', th: 'ตุลาการปีกฟ้า' }, 30: { k: 'boss_snow_tri_crown_wyrm', th: 'มังกรสามมงกุฎหิมะ' } } } },
];
let MAP = MAPS[0];
const BOSSES = new Proxy({}, { get: (o, w) => MAP.bosses[w] });   // the current map's bosses / elites
const ELITES = new Proxy({}, { get: (o, w) => MAP.elites[w] });
const MOB_TH = { shroom: 'เห็ดพิษ', scarab: 'ด้วงทอง', kappa: 'กัปปะ', paper_doll: 'ตุ๊กตากระดาษ', kasa_obake: 'ร่มผี', khamot: 'ผีกระสือ', monkey: 'ลิงป่า', wisp: 'ผีไฟ',
  skeleton: 'โครงกระดูก', wolf: 'หมาป่าดำ', goblin_archer: 'ก็อบลินพลธนู', mummy: 'มัมมี่', jiangshi: 'ผีกระโดด', nekomata: 'แมวสองหาง', ice_wraith: 'วิญญาณน้ำแข็ง', dwarf_berserker: 'คนแคระคลั่ง',
  fox_spirit: 'วิญญาณจิ้งจอก', cobra_priest: 'นักบวชงูเห่า', jackal_warrior: 'นักรบหมาใน', draugr: 'ทหารผีเหนือ', frost_wolf: 'หมาป่าหิมะ', krahang: 'ผีกระหัง', tengu: 'เทงงู', terracotta_archer: 'ทหารดินเผา',
  mob_forest_tusk_warrior: 'นักรบงา', mob_forest_logbound_giant: 'ยักษ์ขอนไม้', mob_forest_barkmaiden: 'นางไม้เปลือกไม้', mob_snow_snowhulk: 'อิกลูยักษ์', mob_snow_frost_bear: 'หมีน้ำแข็ง', mob_snow_glacier_titan: 'ไททันธารน้ำแข็ง',
  rokurokubi: 'ผีคอยาว', boar_guard: 'องครักษ์หมูป่า', sand_scorpion: 'แมงป่องทราย', oni: 'ยักษ์โอนิ', troll: 'โทรลล์ภูเขา', ice_golem: 'โกเลมน้ำแข็ง' };
// monster numbers by wave
function waveSpec(w) {
  const boss = BOSSES[w], elite = ELITES[w];
  const hp = Math.round(48 * Math.pow(1.185, w - 1) * (1 + w * 0.01) * MAP.hp);
  const n = boss ? 0 : 18 + Math.floor(w * 0.9);
  return {
    w, boss, elite, n, hp, spd: 30 + Math.min(10, w * 0.35), armor: Math.min(0.25, w * 0.008),
    zone: MAP.zones[Math.min(2, Math.floor((w - 1) / 10))],
    bossHp: boss ? Math.round(hp * [0, 18, 22, 32][w / 10]) : 0,
    eliteHp: elite ? hp * 14 : 0,
  };
}
