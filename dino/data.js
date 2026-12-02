'use strict';
/* dino/data.js = every number of ศึกเผ่าไดโน in one place (owner 2026-12-02 "ให้เกมเพลย์สนุก"). Units, buildings, wild beasts, tribes, raids.
   Costs are { food, wood, stone, bone }. Distances in metres, times in seconds. */
const DATA = (() => {
  const RES = ['food', 'wood', 'stone', 'bone'], RES_TH = { food: 'อาหาร', wood: 'ไม้', stone: 'หิน', bone: 'กระดูก' };
  /* people + tamed beasts. spr = sprite key; rng > 3 = shoots `proj`; heal = per second to friends within 6 m; aoe = splash radius */
  const UNIT = {
    worker_m: { th: 'ชาวบ้าน', spr: 'worker_m', hp: 55, atk: 5, cd: 1.1, rng: 1.3, spd: 3.3, cost: { food: 45 }, time: 7, worker: 1 },
    worker_f: { th: 'ชาวบ้าน', spr: 'worker_f', hp: 50, atk: 4, cd: 1.1, rng: 1.3, spd: 3.4, cost: { food: 45 }, time: 7, worker: 1 },
    spear: { th: 'นักรบหอก', spr: 'spear', hp: 120, atk: 13, cd: 1.0, rng: 1.6, spd: 3.6, cost: { food: 50, wood: 15, stone: 10 }, time: 9 },
    slinger: { th: 'นักเหวี่ยงหิน', spr: 'slinger', hp: 75, atk: 10, cd: 1.35, rng: 10, spd: 3.5, proj: 'p_stone', cost: { food: 45, wood: 20, stone: 10 }, time: 9 },
    guard: { th: 'ผู้พิทักษ์โล่เต่า', spr: 'guard', hp: 290, atk: 10, cd: 1.15, rng: 1.5, spd: 3.0, armor: .35, cost: { food: 70, stone: 45 }, time: 12, hall: 2 },
    shaman: { th: 'หมอผีไฟ', spr: 'shaman', hp: 95, atk: 17, cd: 1.9, rng: 9, spd: 3.3, proj: 'p_fire', aoe: 2.4, heal: 5, cost: { food: 70, bone: 25 }, time: 13 },
    rider_raptor: { th: 'อัศวินแร็ปเตอร์', spr: 'rider_raptor', hp: 190, atk: 18, cd: .95, rng: 1.8, spd: 7.2, cost: { food: 90, bone: 40 }, time: 14, beast: 1 },
    fe_blowgun: { th: 'นักเป่าลูกดอก', spr: 'fe_blowgun', hp: 70, atk: 8, cd: 1.1, rng: 11, spd: 3.6, proj: 'p_dart', poison: 4, cost: { food: 45, wood: 30 }, time: 9 },
    sk_thrower: { th: 'นักพุ่งหอก', spr: 'sk_thrower', hp: 90, atk: 15, cd: 1.6, rng: 10, spd: 3.4, proj: 'p_spear', cost: { food: 55, wood: 30, bone: 10 }, time: 10 },
    fr_axe: { th: 'นักขว้างขวาน', spr: 'fr_axe', hp: 95, atk: 13, cd: 1.4, rng: 9, spd: 3.4, proj: 'p_axe', cost: { food: 55, stone: 25 }, time: 10 },
    chief: { th: 'หัวหน้าเผ่า', spr: 'chief', hp: 650, atk: 34, cd: .9, rng: 1.9, spd: 4.8, hero: 1 },
    /* rival tribes */
    fe_warrior: { th: 'นักรบขนนก', spr: 'fe_warrior', hp: 115, atk: 13, cd: 1.0, rng: 1.6, spd: 3.7 },
    fe_shaman: { th: 'หมอผีพิษ', spr: 'fe_shaman', hp: 380, atk: 18, cd: 1.8, rng: 9, spd: 3.3, proj: 'p_poison', aoe: 2.6, poison: 6, heal: 6, boss: 1 },
    sk_brute: { th: 'นักรบกะโหลก', spr: 'sk_brute', hp: 210, atk: 20, cd: 1.3, rng: 1.7, spd: 3.3 },
    sk_chief: { th: 'จอมทัพกะโหลก', spr: 'sk_chief', hp: 1500, atk: 46, cd: 1.2, rng: 2.1, spd: 3.8, boss: 1, armor: .2 },
    fr_warrior: { th: 'นักรบน้ำแข็ง', spr: 'fr_warrior', hp: 150, atk: 14, cd: 1.0, rng: 1.7, spd: 3.5, armor: .15 },
    fr_chief: { th: 'หัวหน้าน้ำแข็ง', spr: 'fr_chief', hp: 1300, atk: 40, cd: 1.15, rng: 2.0, spd: 3.6, boss: 1, armor: .25 },
    rider_mammoth: { th: 'ทัพแมมมอธ', spr: 'rider_mammoth', hp: 750, atk: 30, cd: 1.5, rng: 2.6, spd: 3.4, armor: .25, beast: 1 },
    rider_trex: { th: 'จอมทัพทีเร็กซ์', spr: 'rider_trex', hp: 2600, atk: 70, cd: 1.6, rng: 3.2, spd: 4.2, armor: .3, boss: 1, beast: 1 },
  };
  /* wild beasts: kind herd (fights back when hit if brave, else runs), pred (attacks what comes near), boss (big predator with a home)
     loot = what the killer's tribe gets; tame = the egg of this land hatches into it */
  const BEAST = {
    trike: { th: 'ไทรเซราท็อปส์', hp: 520, atk: 26, cd: 1.5, rng: 2.6, spd: 3.0, kind: 'herd', brave: 1, loot: { food: 90, bone: 30 }, armor: .2 },
    parasaur: { th: 'พาราซอโรโลฟัส', hp: 220, atk: 10, cd: 1.3, rng: 2.0, spd: 4.6, kind: 'herd', loot: { food: 60, bone: 12 } },
    galli: { th: 'แกลลิไมมัส', hp: 110, atk: 7, cd: 1.0, rng: 1.6, spd: 7.0, kind: 'herd', loot: { food: 35, bone: 6 } },
    stego: { th: 'สเตโกซอรัส', hp: 620, atk: 28, cd: 1.6, rng: 2.8, spd: 2.7, kind: 'herd', brave: 1, loot: { food: 100, bone: 35 }, armor: .2 },
    ankylo: { th: 'แองคิโลซอรัส', hp: 700, atk: 24, cd: 1.6, rng: 2.4, spd: 2.5, kind: 'herd', brave: 1, loot: { food: 80, bone: 40 }, armor: .45 },
    brachio: { th: 'แบรคิโอซอรัส', hp: 2400, atk: 45, cd: 2.2, rng: 4.0, spd: 2.2, kind: 'herd', brave: 1, loot: { food: 400, bone: 160 }, armor: .2, big: 1 },
    mammoth: { th: 'แมมมอธ', hp: 680, atk: 28, cd: 1.6, rng: 2.6, spd: 3.1, kind: 'herd', brave: 1, loot: { food: 110, bone: 40 }, armor: .2 },
    pachy: { th: 'แพคีเซฟาโลซอรัส', hp: 160, atk: 14, cd: 1.2, rng: 1.6, spd: 4.4, kind: 'pred', aggro: 7, loot: { food: 40, bone: 15 } },
    raptor: { th: 'แร็ปเตอร์', hp: 130, atk: 13, cd: .85, rng: 1.7, spd: 6.8, kind: 'pred', aggro: 13, loot: { food: 40, bone: 15 } },
    dilo: { th: 'ไดโลโฟซอรัส', hp: 210, atk: 16, cd: 1.6, rng: 7, spd: 4.2, kind: 'pred', aggro: 12, proj: 'p_poison', poison: 5, loot: { food: 50, bone: 20 } },
    carno: { th: 'คาร์โนทอรัส', hp: 520, atk: 30, cd: 1.3, rng: 2.4, spd: 5.4, kind: 'pred', aggro: 15, loot: { food: 90, bone: 45 } },
    sabertooth: { th: 'เสือเขี้ยวดาบ', hp: 300, atk: 24, cd: 1.0, rng: 1.9, spd: 6.2, kind: 'pred', aggro: 13, loot: { food: 60, bone: 25 } },
    ptero: { th: 'เทอโรแด็กทิล', hp: 120, atk: 11, cd: 1.3, rng: 1.8, spd: 6.0, kind: 'pred', aggro: 12, fly: 1, loot: { food: 25, bone: 12 } },
    compy: { th: 'คอมซอกนาทัส', hp: 30, atk: 3, cd: .8, rng: 1.2, spd: 6.0, kind: 'herd', loot: { food: 8, bone: 2 } },
    trex: { th: 'ทีเร็กซ์', hp: 3200, atk: 80, cd: 1.7, rng: 3.4, spd: 5.0, kind: 'boss', aggro: 18, loot: { food: 500, bone: 300 }, armor: .25, big: 1 },
    spino: { th: 'สไปโนซอรัส', hp: 2800, atk: 70, cd: 1.6, rng: 3.2, spd: 4.6, kind: 'boss', aggro: 16, loot: { food: 450, bone: 260 }, armor: .2, big: 1 },
  };
  /* tamed beasts fight for us (hatched from eggs) */
  const TAME = { trike: { th: 'ไทรเซราท็อปส์เชื่อง' }, raptor: { th: 'แร็ปเตอร์เชื่อง' }, ankylo: { th: 'แองคิโลซอรัสเชื่อง' }, carno: { th: 'คาร์โนทอรัสเชื่อง' }, mammoth: { th: 'แมมมอธเชื่อง' }, stego: { th: 'สเตโกซอรัสเชื่อง' } };
  /* buildings: fp = cells of 2 m (w, d); pop = room for people; drop = what can be brought here; train = units made here; aura */
  const BLD = {
    hall: { th: 'หอหัวหน้า', spr: ['hall_1', 'hall_2', 'hall_3'], fp: [4, 3], hp: [2200, 3200, 4600], pop: [8, 12, 16], drop: RES, train: ['worker_m', 'worker_f'],
      up: [null, { wood: 220, stone: 260, bone: 60 }, { wood: 450, stone: 600, bone: 220 }], shoot: { rng: 12, atk: 12, cd: 1.2 }, desc: 'ใจกลางเผ่า ถ้าถูกทำลายคือแพ้' },
    hut: { th: 'บ้าน', spr: ['hut_a', 'hut_b'], fp: [2, 2], hp: 320, pop: 5, cost: { wood: 50, stone: 15 }, time: 12, desc: 'ที่อยู่ +5 คน' },
    storage: { th: 'ยุ้งฉาง', spr: ['storage'], fp: [2, 2], hp: 420, drop: RES, cost: { wood: 80 }, time: 12, desc: 'จุดส่งของทุกชนิด ใกล้ที่ทำงานยิ่งดี' },
    woodcamp: { th: 'ค่ายตัดไม้', spr: ['woodcamp'], fp: [2, 2], hp: 320, drop: ['wood'], cost: { wood: 50 }, time: 10, boost: 'wood', desc: 'ส่งไม้ + ตัดไม้เร็วขึ้นแถวนี้' },
    quarry: { th: 'เหมืองหิน', spr: ['quarry'], fp: [2, 2], hp: 360, drop: ['stone', 'bone'], cost: { wood: 70 }, time: 10, boost: 'stone', desc: 'ส่งหิน / กระดูก + ขุดเร็วขึ้นแถวนี้' },
    farm: { th: 'สวนเบอร์รี่', spr: ['farm'], fp: [3, 2], hp: 220, cost: { wood: 70 }, time: 12, source: 'food', desc: 'แหล่งอาหารไม่มีวันหมด (คนเก็บ 4 คน)' },
    hunter: { th: 'กระท่อมนักล่า', spr: ['hunter'], fp: [2, 2], hp: 320, drop: ['food', 'bone'], cost: { wood: 80, stone: 20 }, time: 12, desc: 'ส่งอาหาร / กระดูก ล่าไดโนได้กระดูกเพิ่ม 30%' },
    fishhut: { th: 'กระท่อมจับปลา', spr: ['fishhut'], fp: [2, 2], hp: 260, cost: { wood: 70 }, time: 10, source: 'food', water: 1, desc: 'ต้องอยู่ริมน้ำ อาหารไม่มีวันหมด (2 คน)' },
    barracks: { th: 'ค่ายนักรบ', spr: ['barracks'], fp: [3, 3], hp: 950, cost: { wood: 120, stone: 80 }, time: 18, train: ['spear', 'slinger', 'guard'], desc: 'ฝึกนักรบหอก นักเหวี่ยงหิน ผู้พิทักษ์' },
    shamanhut: { th: 'กระท่อมหมอผี', spr: ['shamanhut'], fp: [2, 2], hp: 520, cost: { wood: 120, stone: 80, bone: 30 }, time: 18, train: ['shaman'], hall: 2, desc: 'ฝึกหมอผีไฟ ยิงไฟวงกว้าง + รักษาพวกเรา' },
    pen: { th: 'คอกไดโน', spr: ['pen'], fp: [3, 3], hp: 900, cost: { wood: 200, stone: 100, bone: 60 }, time: 20, train: ['rider_raptor'], hall: 2, desc: 'ฝึกอัศวินขี่แร็ปเตอร์ (เร็วมาก)' },
    hatchery: { th: 'รังฟักไข่', spr: ['hatchery'], fp: [2, 2], hp: 420, cost: { wood: 100, stone: 60 }, time: 14, hall: 2, desc: 'ฟักไข่ไดโนที่หัวหน้าเก็บมา ได้ไดโนเชื่องมาสู้' },
    workshop: { th: 'โรงช่างกระดูก', spr: ['workshop'], fp: [2, 2], hp: 520, cost: { wood: 120, stone: 80 }, time: 16, hall: 2, desc: 'วิจัยอาวุธ / เกราะให้ทั้งเผ่า' },
    tower: { th: 'หอเหวี่ยงหิน', spr: ['tower'], fp: [1, 1], hp: 520, cost: { wood: 60, stone: 60 }, time: 12, shoot: { rng: 13, atk: 11, cd: 1.1 }, desc: 'ยิงหินใส่ศัตรูเอง ระยะ 13 ม.' },
    wall: { th: 'รั้วไม้แหลม', spr: ['wall'], fp: [1, 1], hp: 450, cost: { wood: 12 }, time: 3, line: 1, desc: 'แตะจุดเริ่ม แล้วแตะจุดจบ = สร้างทั้งแนว' },
    totem: { th: 'โทเทมนักรบ', spr: ['totem'], fp: [1, 1], hp: 320, cost: { wood: 60, stone: 40, bone: 20 }, time: 10, aura: { atk: .2, r: 15 }, desc: 'พวกเราในระยะ 15 ม. ตีแรง +20%' },
    drum: { th: 'กลองศึก', spr: ['drum'], fp: [1, 1], hp: 320, cost: { wood: 80, bone: 20 }, time: 10, aura: { spd: .25, r: 16 }, desc: 'พวกเราในระยะ 16 ม. วิ่งเร็ว +25%' },
    bonfire: { th: 'กองไฟ', spr: ['bonfire'], fp: [1, 1], hp: 250, cost: { wood: 40 }, time: 6, aura: { heal: 4, r: 8 }, desc: 'พวกเราใกล้ไฟฟื้นเลือด' },
    monument: { th: 'อนุสาวรีย์ทีเร็กซ์', spr: ['monument'], fp: [3, 3], hp: 3200, cost: { stone: 800, bone: 300 }, time: 40, hall: 3, aura: { atk: .25, hpr: 2, r: 60 }, desc: 'สิ่งมหัศจรรย์: ทั้งเผ่าตีแรง +25% ฟื้นเลือดตลอด' },
  };
  const BUILD_ORDER = ['hut', 'storage', 'woodcamp', 'quarry', 'farm', 'hunter', 'fishhut', 'barracks', 'tower', 'wall', 'bonfire', 'totem', 'drum', 'workshop', 'shamanhut', 'pen', 'hatchery', 'monument'];
  const RESEARCH = [
    { k: 'atk1', th: 'หอกหินคม', cost: { wood: 120, stone: 120 }, time: 30, atk: .15, desc: 'ทุกคนตีแรง +15%' },
    { k: 'hp1', th: 'เกราะหนังไดโน', cost: { food: 150, bone: 80 }, time: 30, hp: .2, desc: 'ทุกคนเลือด +20%' },
    { k: 'gather', th: 'ตะกร้าใหญ่', cost: { wood: 150, food: 100 }, time: 25, carry: 3, desc: 'ชาวบ้านขนได้ครั้งละ +3' },
    { k: 'atk2', th: 'ขวานออบซิเดียน', cost: { stone: 250, bone: 150 }, time: 45, atk: .2, need: 'atk1', desc: 'ทุกคนตีแรงอีก +20%' },
    { k: 'hp2', th: 'เกราะกระดูก', cost: { stone: 200, bone: 200 }, time: 45, hp: .25, need: 'hp1', desc: 'ทุกคนเลือดอีก +25%' },
  ];
  /* rival tribes: village layout, defenders, raid makeup (grows with each raid), what we win when their hall falls */
  const RIVAL = {
    1: { hall: 'fe_hall', hut: 'fe_hut', tower: 'fe_tower', totem: 'fe_totem', mel: 'fe_warrior', rng: 'fe_blowgun', boss: 'fe_shaman', pet: 'raptor', first: 260, every: 220,
      win: { food: 400, wood: 300, bone: 150 }, unlock: 'fe_blowgun', th: 'เผ่าขนนก' },
    2: { hall: 'sk_hall', hut: 'sk_hut', tower: 'sk_tower', totem: 'sk_totem', mel: 'sk_brute', rng: 'sk_thrower', boss: 'sk_chief', pet: 'carno', big: 'rider_trex', first: 480, every: 260,
      win: { food: 500, stone: 400, bone: 300 }, unlock: 'sk_thrower', th: 'เผ่ากะโหลก' },
    3: { hall: 'fr_hall', hut: 'fr_hut', tower: 'fr_tower', totem: 'fr_totem', mel: 'fr_warrior', rng: 'fr_axe', boss: 'fr_chief', pet: 'rider_mammoth', first: 380, every: 240,
      win: { food: 450, wood: 400, stone: 300 }, unlock: 'fr_axe', th: 'เผ่าน้ำแข็ง' },
  };
  /* what grows where: [sprite, weight, what it gives (wood / stone / food / bone) or 0 = only to look at] */
  const FLORA = {
    0: [['ginkgo', 2, 'wood'], ['treefern_b', 2, 'wood'], ['conifer_b', 1.4, 'wood'], ['berrybush', 2.2, 'food'], ['bush_a', 2, 0], ['bush_b', 2, 0], ['flowers', 5, 0], ['tallgrass', 6, 0], ['rock_a', 1, 'stone'], ['rock_b', 1.2, 0], ['flint', .5, 'stone'], ['stump', .4, 0], ['log', .5, 0], ['flowers_b', 3, 0], ['fernpatch', 2.5, 0], ['pebbles', 1.4, 0], ['tracks', .25, 0]],
    1: [['jungletree', 4, 'wood'], ['treefern_a', 3, 'wood'], ['treefern_b', 2, 'wood'], ['palm_a', 1.5, 'wood'], ['cycad', 2.5, 0], ['bush_a', 3, 0], ['bush_b', 3, 0], ['horsetail', 2, 0], ['mushroom', 1, 0], ['berrybush', 1.2, 'food'], ['log', .7, 0], ['rock_big', .3, 'stone'], ['hibiscus', 2, 0], ['giantmush', .8, 0], ['fernpatch', 3, 0]],
    2: [['mangrove', 3, 'wood'], ['horsetail', 4, 0], ['reeds', 3, 0], ['mushroom', 2, 0], ['log', 1.2, 0], ['cycad', 1.5, 0], ['bush_b', 2, 0], ['bones', .6, 'bone'], ['willow', 2.4, 'wood'], ['giantmush', .6, 0], ['tracks', .4, 0]],
    3: [['deadtree', 2, 'wood'], ['volcrock', 3, 'stone'], ['bones', 1.4, 'bone'], ['ribcage', .5, 'bone'], ['crystal', .5, 0], ['geyser', .25, 0], ['rock_b', 1, 0], ['vent', .5, 0], ['obsidian', 1, 'stone'], ['pebbles', 1, 0]],
    4: [['snowpine', 4, 'wood'], ['snowrock', 2, 'stone'], ['rock_b', .5, 0], ['bones', .4, 'bone'], ['icecrystal', 1, 0], ['frostbush', 1.3, 'food']],
    5: [['baobab', 1.4, 'wood'], ['tallgrass', 7, 0], ['sandrock', 1.6, 'stone'], ['bush_a', 1, 0], ['bones', .8, 'bone'], ['ribcage', .3, 'bone'], ['berrybush', .6, 'food'], ['acacia', 2.2, 'wood'], ['termite', .8, 0], ['drybush', 2.4, 0], ['tracks', .3, 0]],
    6: [['conifer_a', 3, 'wood'], ['rock_big', 2, 'stone'], ['rock_a', 2, 'stone'], ['rock_b', 2, 0], ['conifer_b', 1.5, 'wood'], ['flint', .8, 'stone']],
    7: [['palm_a', 2, 'wood'], ['rock_b', 1, 0], ['reeds', 1, 0], ['tallgrass', 1, 0], ['palm_b', 1.6, 'wood'], ['driftwood', 1.2, 'wood'], ['pebbles', 1, 0]],
  };
  const DENS = [.16, .5, .34, .14, .26, .12, .22, .1];   /* how full each land is */
  const AMOUNT = { wood: 160, stone: 220, food: 80, bone: 90 };
  const HERDS = {   /* biome: [beast, group size min, max, how many groups] */
    0: [['parasaur', 3, 5, 5], ['galli', 4, 6, 4], ['trike', 2, 3, 3], ['compy', 4, 7, 4], ['pachy', 1, 2, 3]],
    1: [['raptor', 3, 4, 6], ['stego', 2, 3, 4], ['brachio', 1, 2, 3], ['dilo', 1, 2, 4], ['parasaur', 3, 4, 3], ['compy', 4, 6, 3]],
    2: [['spino', 1, 1, 1], ['dilo', 1, 2, 4], ['ankylo', 1, 2, 3], ['ptero', 2, 3, 4], ['compy', 5, 8, 3]],
    3: [['trex', 1, 1, 1], ['carno', 1, 2, 4], ['raptor', 3, 4, 3], ['ptero', 2, 3, 3]],
    4: [['mammoth', 3, 4, 5], ['sabertooth', 1, 2, 4]],
    5: [['trike', 3, 4, 4], ['galli', 5, 7, 4], ['ankylo', 1, 2, 3], ['brachio', 2, 3, 2], ['sabertooth', 1, 2, 2], ['stego', 2, 3, 2]],
    6: [['ptero', 2, 3, 3], ['pachy', 1, 2, 3]],
    7: [['compy', 4, 6, 2]],
  };
  const EGG = { 0: 'trike', 1: 'raptor', 2: 'ankylo', 3: 'carno', 4: 'mammoth', 5: 'stego', 6: 'raptor', 7: 'trike' };
  return { RES, RES_TH, UNIT, BEAST, TAME, BLD, BUILD_ORDER, RESEARCH, RIVAL, FLORA, DENS, AMOUNT, HERDS, EGG };
})();
