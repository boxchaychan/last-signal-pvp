# Writes art/incoming/dino/jobs.json: every PixelLab picture of the dino tribe game (owner 2026-12-02). Edit here, rerun, then dino_gen.py.
import json, os
J = []
STY = 'pixel art game sprite'
def char(key, desc, attack, size=48, extra=(), death=True):
    an = [{'name': 'walk', 'template': 'walking-8-frames'}, {'name': 'attack', 'v3': attack, 'frames': 8}]
    if death: an.append({'name': 'death', 'template': 'falling-back-death', 'dirs': ['south-east']})
    an += list(extra)
    J.append({'key': key, 'type': 'char', 'args': {'description': desc, 'name': 'Dino ' + key, 'mode': 'v3', 'size': size, 'view': 'high top-down'}, 'anims': an})
def dino(key, desc, size, subject, walk='walking forward in a steady walk cycle, legs stepping, tail swaying', attack='lunging forward and biting hard, then pulling back',
         death='collapsing and falling over onto its side, then lying still', extra=()):
    w, h = (size, size) if isinstance(size, int) else size
    an = [{'name': 'walk', 'desc': walk}, {'name': 'attack', 'desc': attack}]
    if death: an.append({'name': 'death', 'desc': death})
    an += list(extra)
    J.append({'key': key, 'type': 'img', 'subject': subject, 'dir': 'south-east',
              'args': {'description': desc + ', full body, ' + STY, 'width': w, 'height': h, 'no_background': True, 'view': 'high top-down', 'direction': 'south-east',
                       'outline': 'single color black outline', 'detail': 'medium detail'}, 'anims': an})
def obj(key, desc, w, h, anims=(), detail='high detail'):
    J.append({'key': key, 'type': 'obj', 'args': {'description': desc, 'width': w, 'height': h, 'view': 'high top-down', 'outline': 'single color outline',
              'shading': 'medium shading', 'detail': detail}, 'anims': list(anims)})
def icon(key, desc):
    J.append({'key': key, 'type': 'img', 'args': {'description': desc + ', game ui icon, centered, ' + STY, 'width': 32, 'height': 32, 'no_background': True,
              'outline': 'single color black outline', 'detail': 'medium detail'}})
def tile(key, lower, upper):
    J.append({'key': key, 'type': 'tile', 'args': {'lower_description': lower, 'upper_description': upper, 'tile_size': 32}})

# ---------- people: our tribe (Red Ochre / fire)
WORK_AXE = {'name': 'work', 'v3': 'swinging the stone axe down hard in a chopping blow, then lifting it up again', 'frames': 8}
char('spear', 'stone age tribal spear warrior, tanned skin with red ochre war paint stripes, wild black hair with a feather, tiger-stripe fur loincloth and shoulder pelt, bone necklace, holding a long wooden spear with a flint tip, bare feet, strong build',
     'thrusting the spear forward hard in a quick stab, then pulling it back to a ready stance')
char('worker_m', 'stone age villager man, tanned skin, messy black hair tied with a cord, simple brown leather loincloth and short fur vest, holding a stone axe with a wooden handle, bare feet',
     'swinging the stone axe forward in a fighting blow', extra=[WORK_AXE])
char('worker_f', 'stone age villager woman, tanned skin, long black braided hair with a red bead band, simple fur dress, woven basket on her back, holding a small flint knife, bare feet',
     'slashing forward with the small knife', extra=[{'name': 'work', 'v3': 'bending down and picking berries with both hands, then standing up and putting them over the shoulder into the basket', 'frames': 8}])
char('slinger', 'stone age tribal hunter with a leather sling, red ochre face paint, leopard fur loincloth, bone necklace, pouch of stones at the belt, red feather in the hair, bare feet',
     'whirling the sling over the head and releasing a stone forward with a strong throw')
char('shaman', 'stone age tribal shaman elder, red and white body paint, raptor skull headdress with long red feathers, fur cloak, holding a gnarled wooden staff topped with a glowing orange fire crystal',
     'raising the staff high and thrusting it forward to cast a fire spell')
char('guard', 'stone age tribal guard, big round shield made from a turtle shell, short flint axe, thick hide armour, red ochre paint, bone helmet, stocky build',
     'bashing forward with the turtle shell shield, then chopping with the axe')
char('chief', 'stone age tribal chief hero, muscular, red ochre war paint, tiger pelt cloak over the shoulders, headdress of red feathers and dinosaur teeth, wielding a big stone war club with spikes',
     'swinging the big stone club in a heavy overhead smash onto the ground', size=64,
     extra=[{'name': 'idle', 'template': 'fight-stance-idle-8-frames'}, {'name': 'skill', 'v3': 'spinning around once swinging the club in a wide circle', 'frames': 8}])
# ---------- feather tribe (jungle / swamp, west)
char('fe_warrior', 'jungle tribal warrior, green and teal body paint, tall headdress of bright blue and green feathers, leaf skirt, holding a wooden club edged with black obsidian blades',
     'swinging the obsidian club in a fast diagonal slash')
char('fe_blowgun', 'jungle tribal hunter with a long bamboo blowgun, green face paint, small feather crown, leaf and vine clothing, quiver of darts',
     'raising the blowgun to the mouth and blowing a dart forward')
char('fe_shaman', 'jungle tribal witch doctor, big mask of green leaves and feathers, teal body paint, staff with a snake skull, poison green glow on the hands',
     'waving the staff and throwing poison magic forward', size=64)
# ---------- skull tribe (volcano, north)
char('sk_brute', 'savage stone age warrior covered in grey ash paint, wearing a raptor skull as a helmet, bone shoulder armour, huge bone club, black stripes on the body',
     'swinging the bone club overhead in a heavy smash')
char('sk_thrower', 'savage stone age hunter, grey ash body paint with black stripes, bone mask, quiver of spears on the back, holding one spear ready to throw',
     'throwing a spear forward overhand')
char('sk_chief', 'savage tribal warlord boss, full tyrannosaurus skull helmet, black and red volcanic war paint, cloak of dark scales, wielding a giant black obsidian axe',
     'cleaving the giant axe down in a heavy blow', size=64)
# ---------- frost tribe (snow mountains, north-east)
char('fr_warrior', 'ice age tribal warrior in a thick white mammoth fur coat with a hood, blue face paint, spear with an ivory tusk blade',
     'thrusting the ivory spear forward in a strong stab')
char('fr_axe', 'ice age hunter in grey wolf fur with the wolf head as a hood, blue tattoos, stone throwing axes at the belt, holding one axe',
     'throwing a stone axe forward overhand')
char('fr_chief', 'ice age tribal chieftain, huge white mammoth fur cloak with mammoth tusks on the shoulders, braided beard, holding a big ivory warhammer',
     'smashing the warhammer down in a heavy blow', size=64)

# ---------- dinosaurs and beasts (one 3/4 view facing south-east; the game mirrors it)
dino('trike', 'triceratops dinosaur, green-olive scaly skin with darker stripes, orange frill, three horns, sturdy legs, standing', 96, 'a triceratops dinosaur',
     walk='walking forward slowly with heavy steps, legs moving, tail swaying', attack='lowering the head and charging forward with the horns, then stepping back')
dino('raptor', 'velociraptor dinosaur, slim and fast, sandy orange skin with dark brown stripes, small feathers on the arms and head, big sickle claws, standing', 64, 'a velociraptor dinosaur',
     walk='running forward fast, legs striding, tail held out straight', attack='leaping forward and slashing with the claws, then landing')
dino('trex', 'tyrannosaurus rex dinosaur, huge head with big teeth, dark green and brown scales, tiny arms, powerful legs, standing', 160, 'a tyrannosaurus rex dinosaur',
     walk='stomping forward with heavy steps, head bobbing, tail swaying', attack='roaring and snapping the huge jaws forward in a bite, then pulling back',
     extra=[{'name': 'roar', 'desc': 'raising the head and roaring loudly with the jaws wide open'}])
dino('brachio', 'brachiosaurus dinosaur, giant long neck held high, grey-blue skin with lighter belly, small head, thick pillar legs, standing', (192, 224), 'a brachiosaurus dinosaur',
     walk='walking forward slowly, legs stepping, long neck swaying gently', attack='rearing up a little and stomping the front legs down hard')
dino('stego', 'stegosaurus dinosaur, row of big orange-red back plates, tail with four spikes, olive green skin, standing', 112, 'a stegosaurus dinosaur',
     attack='swinging the spiked tail sideways in a strong hit, then back')
dino('ankylo', 'ankylosaurus dinosaur, armoured back with bony plates and spikes, club tail, brown and ochre skin, low wide body, standing', 96, 'an ankylosaurus dinosaur',
     attack='swinging the club tail in a heavy hit, then back')
dino('parasaur', 'parasaurolophus dinosaur, long curved crest on the head, green skin with yellow stripes, standing on hind legs', 96, 'a parasaurolophus dinosaur',
     attack='rearing up and kicking forward', extra=[{'name': 'call', 'desc': 'raising the head and calling loudly through the crest'}])
dino('ptero', 'pterodactyl flying reptile, wide leathery wings spread open, long head crest, reddish brown skin, flying', 80, 'a pterodactyl',
     walk='flying in place, flapping the wings up and down', attack='diving forward with the beak, then flapping back up', death='falling out of the sky and crashing onto the ground, lying still')
dino('dilo', 'dilophosaurus dinosaur, two red crests on the head, frill folded at the neck, yellow-green skin with dark spots, standing', 80, 'a dilophosaurus dinosaur',
     attack='opening the neck frill and spitting green venom forward')
dino('pachy', 'pachycephalosaurus dinosaur, thick dome skull with small spikes, brown skin with blue stripes, standing on hind legs', 64, 'a pachycephalosaurus dinosaur',
     attack='lowering the dome head and ramming forward in a headbutt, then stepping back')
dino('spino', 'spinosaurus dinosaur, tall red sail on the back, long crocodile snout, dark teal skin, standing', 160, 'a spinosaurus dinosaur',
     attack='snapping the long jaws forward and swiping a claw')
dino('compy', 'compsognathus tiny dinosaur, small and quick, green skin with a yellow belly, standing', 32, 'a tiny compsognathus dinosaur',
     walk='scurrying forward quickly on small legs', attack='hopping forward and nipping')
dino('mammoth', 'woolly mammoth, thick shaggy brown fur, huge curved white tusks, long trunk, standing', 112, 'a woolly mammoth',
     walk='walking forward with heavy steps, trunk swinging', attack='lowering the head and swinging the tusks forward, then raising the trunk')
dino('sabertooth', 'sabertooth tiger, long saber fangs, tawny fur with faint stripes, muscular, standing', 72, 'a sabertooth tiger',
     walk='prowling forward, legs stepping smoothly', attack='pouncing forward with the claws and fangs, then landing')
dino('galli', 'gallimimus dinosaur, ostrich-like with a long neck, beige skin with brown stripes, long running legs, standing', 72, 'a gallimimus dinosaur',
     walk='running forward fast, long legs striding', attack='kicking forward with one leg')
dino('carno', 'carnotaurus dinosaur, two short bull horns above the eyes, red and black skin, tiny arms, standing', 112, 'a carnotaurus dinosaur',
     attack='charging forward and goring with the horns, then biting')
# riders (one picture with rider and mount)
dino('rider_raptor', 'stone age tribal warrior with red ochre paint and a spear riding on the back of an orange striped velociraptor, saddle of fur, standing', 80, 'a tribal warrior riding a velociraptor',
     walk='the raptor running forward fast with the rider holding the spear', attack='the rider thrusting the spear forward while the raptor leaps', death=False)
dino('rider_mammoth', 'ice age warrior in white fur riding on top of a woolly mammoth with a fur saddle and tusks, holding a spear, standing', 128, 'a warrior riding a woolly mammoth',
     walk='the mammoth walking forward with heavy steps, rider swaying', attack='the mammoth swinging the tusks forward while the rider stabs with the spear', death=False)
dino('rider_trex', 'savage tribal warlord wearing a skull helmet and holding a black obsidian axe, riding on the back of a huge dark green tyrannosaurus rex with bone armour, standing', 192, 'a warlord riding a tyrannosaurus rex',
     walk='the tyrannosaurus stomping forward with heavy steps, rider swaying', attack='the tyrannosaurus biting forward while the rider swings the axe', death='the tyrannosaurus collapsing onto its side with the rider falling off')

# ---------- our buildings
FIRE = [{'name': 'fire', 'desc': 'flames flickering and dancing, sparks rising'}]
obj('hut_a', 'stone age tribal hut, round wall of wooden poles and mud, thick straw thatched cone roof, animal hide door flap, small dinosaur skull above the door, a few stones at the base', 96, 96)
obj('hut_b', 'stone age family tent hut made of large animal hides stretched over curved mammoth bones, red ochre hand prints painted on the hides, firewood stack beside it', 96, 96)
obj('hall_1', 'stone age chief longhouse, long wooden hall with a thick thatched roof, carved posts painted red, big dinosaur skull over the entrance, red banners of hide', 128, 128)
obj('hall_2', 'big stone age chief great hall, wooden walls on a stone base, two-level thatched roof, mammoth tusks forming an arch over the door, red ochre painted posts, torches', 160, 160)
obj('hall_3', 'grand stone age tribal palace, huge thatched roof on big wooden pillars, stone walls, giant tyrannosaurus skull mounted above the gate, red banners, braziers burning, tall totem poles at the corners', 192, 192)
obj('bonfire', 'big tribal bonfire, ring of stones, stacked logs, bright orange fire, a few logs to sit on around it', 64, 64, FIRE)
obj('storage', 'stone age storage hut on wooden stilts with a thatched roof, baskets and clay pots stacked under it, a ladder', 96, 96)
obj('woodcamp', 'stone age woodcutter camp, big pile of chopped logs, a tree stump with a stone axe stuck in it, a small lean-to shelter of branches', 96, 96)
obj('quarry', 'stone age stone quarry camp, piles of cut grey stones and flint, stone hammers, a small hide shelter, rock chips on the ground', 96, 96)
obj('farm', 'stone age berry garden, rows of bushes with red and blue berries, small wooden fence of sticks, woven baskets of berries', 128, 96)
obj('hunter', 'stone age hunter lodge, hide tent with drying racks of meat, a big dinosaur leg bone, spears leaning on a rack, animal pelts', 96, 96)
obj('barracks', 'stone age war camp, wooden palisade enclosure with sharpened stakes, racks of spears and stone clubs, training dummy made of straw, red war banners', 128, 128)
obj('shamanhut', 'stone age shaman hut, round hut covered in bones and feathers, glowing orange crystals at the door, smoke rising from the roof hole, skull totems', 96, 96,
    [{'name': 'smoke', 'desc': 'smoke rising and swirling from the roof, crystals glowing and pulsing'}])
obj('tower', 'stone age wooden watchtower, tall tower of lashed logs with a small thatched platform on top, ladder, red banner, sharpened stakes at the base', 64, 128)
obj('wall', 'stone age palisade wall section, row of sharpened wooden logs tied with rope, straight segment', 64, 64)
obj('gate', 'stone age palisade gate, two tall log towers with a wooden gate between them, dinosaur skull above the gate, torches', 96, 96)
obj('totem', 'tall carved tribal totem pole painted red, orange and black, dinosaur face carvings, feathers on top', 48, 112)
obj('pen', 'stone age dinosaur pen, round corral of thick wooden logs, hay pile, water trough carved from stone, a big gate', 128, 128)
obj('hatchery', 'stone age dinosaur egg hatchery, big nest of straw and warm stones with three large speckled dinosaur eggs, a small fire beside it, hide roof on poles', 96, 96)
obj('workshop', 'stone age bone workshop, wooden work table with bones, flint tools and spears in progress, hide awning, pile of dinosaur bones', 96, 96)
obj('drum', 'big tribal war drum made of a hollow log and dinosaur hide, painted red, standing on wooden legs, drumsticks', 64, 64)
obj('fishhut', 'stone age fishing hut on wooden stilts by the water, fishing nets drying, fish hanging on a rack, a dugout canoe', 96, 96)
obj('monument', 'huge stone age monument, giant carved stone statue of a tyrannosaurus head on a stone platform, offerings and torches around it', 128, 128)
# ---------- rival buildings
obj('fe_hall', 'jungle tribe great treehouse hall on stilts among vines, roof of big green leaves, feather banners in blue and green, rope ladder', 160, 160)
obj('fe_hut', 'jungle tribe hut on short stilts with a roof of big palm leaves, walls of bamboo, blue feathers hanging', 96, 96)
obj('fe_tower', 'jungle tribe bamboo watchtower with a leaf roof, vines, blowgun racks, green banner', 64, 128)
obj('fe_totem', 'jungle tribe totem pole with a carved feathered serpent, painted teal and green, feathers on top', 48, 112)
obj('sk_hall', 'savage skull tribe fortress hall built of black volcanic rock and giant dinosaur bones, huge tyrannosaurus skull as the gate, red glowing braziers, spikes', 160, 160)
obj('sk_hut', 'savage skull tribe tent of dark hides on a frame of dinosaur ribs, skulls on poles beside it, ash grey', 96, 96)
obj('sk_tower', 'savage skull tribe watchtower made of stacked bones and black rock, spikes, a glowing red brazier on top', 64, 128)
obj('sk_totem', 'savage skull tribe totem pole of stacked dinosaur skulls, red paint, black feathers', 48, 112)
obj('fr_hall', 'ice age tribe great lodge built from mammoth bones and tusks covered in thick furs, snow on the roof, blue banners, icicles', 160, 160)
obj('fr_hut', 'ice age tribe round hut of mammoth bones and hides with snow on top, smoke hole', 96, 96)
obj('fr_tower', 'ice age tribe watchtower of logs and mammoth tusks with snow on the platform, blue banner', 64, 128)
obj('fr_totem', 'ice age tribe totem pole carved with a mammoth and a wolf, painted blue and white, snow on top', 48, 112)
# ---------- landmarks
obj('stonecircle', 'ancient ring of tall standing stones with carved spirals, moss, a flat altar stone in the middle', 192, 160)
obj('skeleton', 'giant dinosaur skeleton lying on the ground, huge ribcage and long neck bones, half buried in the earth', 192, 128)
obj('cave', 'big cave entrance in a rocky cliff face, dark opening, moss and hanging vines, bones near the entrance', 128, 128)
obj('nest', 'big dinosaur nest of twigs and leaves with four large speckled eggs', 64, 64)
obj('shrine', 'small stone age shrine, stacked flat stones with a carved idol, offerings of fruit and bones, candles of fat', 64, 64)
obj('ruins', 'ruined ancient stone archway overgrown with vines and moss, broken pillars', 128, 128)

# ---------- nature
obj('treefern_a', 'prehistoric giant tree fern, tall thin trunk with a big crown of bright green fern fronds', 96, 128)
obj('treefern_b', 'prehistoric tree fern, short thick trunk with a wide crown of green fern fronds', 96, 96)
obj('cycad', 'prehistoric cycad plant, short stout pineapple-like trunk with a crown of stiff dark green fronds', 64, 64)
obj('conifer_a', 'tall prehistoric araucaria conifer tree, straight trunk, layered flat branches of dark green needles', 96, 160)
obj('conifer_b', 'prehistoric conifer tree, cone shaped, dark green needles, brown trunk', 80, 128)
obj('palm_a', 'prehistoric palm tree, curved trunk, big crown of green palm leaves, coconuts', 96, 128)
obj('ginkgo', 'big ginkgo tree, thick trunk, round crown of fan shaped leaves in fresh green', 128, 128)
obj('jungletree', 'big jungle tree, thick trunk with roots, dense round crown of dark green leaves, hanging vines', 128, 144)
obj('deadtree', 'dead burnt tree on volcanic ground, black twisted branches, no leaves', 80, 112)
obj('snowpine', 'snowy pine tree, dark green needles covered in white snow', 80, 128)
obj('baobab', 'savanna baobab tree, very thick trunk, small flat crown of branches with few leaves', 112, 128)
obj('mangrove', 'swamp mangrove tree, tangled arching roots in the water, dense crown of leaves, hanging moss', 128, 128)
obj('mushroom', 'cluster of giant prehistoric mushrooms with red and orange caps and white spots', 64, 64)
obj('horsetail', 'clump of tall prehistoric horsetail reeds, segmented green stems', 48, 64)
obj('bush_a', 'round green jungle bush with big leaves', 48, 48)
obj('bush_b', 'low fern bush, bright green fronds spreading out', 48, 48)
obj('berrybush', 'bush full of red berries, round, green leaves', 48, 48)
obj('flowers', 'patch of prehistoric flowers, orange and yellow petals, small leaves', 32, 32)
obj('tallgrass', 'clump of tall wild grass, light green and yellow blades', 32, 32)
obj('rock_a', 'grey boulder with cracks and a little moss', 48, 48)
obj('rock_b', 'pile of three grey rocks, small', 48, 48)
obj('rock_big', 'big grey rock formation, tall boulder with layers and moss on top', 96, 96)
obj('flint', 'grey rock with black shiny flint veins and broken flint pieces around it, a resource rock', 64, 64)
obj('volcrock', 'black volcanic rock with glowing orange cracks of lava', 64, 64)
obj('snowrock', 'grey rock covered in snow and ice', 64, 64)
obj('sandrock', 'red sandstone rock, layered and eroded, desert', 64, 64)
obj('bones', 'pile of dinosaur bones and a skull on the ground', 48, 48)
obj('ribcage', 'big dinosaur ribcage bones arching out of the ground', 96, 80)
obj('log', 'fallen mossy tree log with small mushrooms', 64, 48)
obj('stump', 'old tree stump with roots', 32, 32)
obj('lily', 'water lily pads with a pink flower', 32, 32)
obj('reeds', 'clump of water reeds and cattails', 48, 64)
obj('crystal', 'cluster of glowing blue crystals growing from a rock', 48, 48)
obj('geyser', 'hot spring geyser hole in orange mineral rock, steam rising', 64, 64,
    [{'name': 'steam', 'desc': 'steam puffing and rising, water bubbling'}])

# ---------- icons
for k, d in [('i_food', 'roasted meat on a bone'), ('i_berry', 'bunch of red berries with a leaf'), ('i_wood', 'two crossed wooden logs'), ('i_stone', 'grey stone block'),
             ('i_bone', 'white dinosaur bone'), ('i_pop', 'small tribal person head with a feather'), ('i_atk', 'stone spear tip'), ('i_def', 'round turtle shell shield'),
             ('i_build', 'stone hammer'), ('i_egg', 'speckled dinosaur egg'), ('i_skull', 'dinosaur skull'), ('i_star', 'golden amber star gem')]:
    icon(k, d)

# ---------- ground textures (each tileset gives two seamless base tiles)
tile('t_jungle', 'bare brown dirt ground with small pebbles', 'lush prehistoric jungle grass with tiny ferns')
tile('t_meadow', 'light sandy soil', 'bright green meadow grass with small flowers')
tile('t_swamp', 'dark wet swamp mud with puddles', 'mossy swamp ground with dark green moss')
tile('t_volcano', 'black volcanic rock ground with cracks', 'grey volcanic ash ground')
tile('t_snow', 'grey tundra rock ground with gravel', 'fresh white snow ground')
tile('t_savanna', 'cracked dry orange earth', 'dry yellow savanna grass')
tile('t_cliff', 'grey cliff stone with layers and cracks', 'brown rocky gravel ground')
tile('t_beach', 'wet dark sand', 'light golden beach sand')

# ---------- phase 2 (same night, the last credits): more life for the emptier lands + small ground details
P2 = []
def obj2(*a, **k): obj(*a, **k); P2.append(J[-1]['key'])
obj2('acacia', 'flat-topped savanna acacia tree, thin dark twisted trunk, wide umbrella crown of small green leaves', 112, 112)
obj2('termite', 'tall orange clay termite mound with small holes', 48, 64)
obj2('drybush', 'dry yellow-brown savanna thorn bush', 48, 48)
obj2('driftwood', 'bleached driftwood log lying on sand with seashells and a starfish', 64, 48)
obj2('palm_b', 'two small beach palm trees leaning apart, green fronds, coconuts', 96, 128)
obj2('icecrystal', 'cluster of pale blue ice crystals sticking out of snow', 48, 64)
obj2('frostbush', 'snow-covered bush with frozen blue berries', 48, 48)
obj2('frozenmammoth', 'woolly mammoth frozen inside a big block of clear blue ice, landmark', 112, 96)
obj2('vent', 'volcanic vent crack in black rock glowing with orange lava, smoke rising', 64, 64, [{'name': 'smoke', 'desc': 'smoke puffing up and lava glowing brighter and dimmer'}])
obj2('obsidian', 'sharp black obsidian glass spikes with a purple shine', 48, 64)
obj2('willow', 'swamp willow tree with drooping vines and hanging moss, twisted dark trunk', 112, 128)
obj2('hibiscus', 'big tropical bush with red hibiscus flowers', 48, 48)
obj2('giantmush', 'cluster of giant prehistoric mushrooms with orange spotted caps', 64, 80)
obj2('tarpit', 'black bubbling tar pit with dinosaur bones and a skull sticking out', 96, 64)
obj2('flowers_b', 'small patch of blue and white wild flowers in grass', 32, 32)
obj2('fernpatch', 'small patch of low green ferns', 32, 32)
obj2('pebbles', 'a few small grey pebbles on the ground', 32, 32)
obj2('tracks', 'dinosaur footprints pressed into mud, three-toed', 48, 48)

# order = what arrives first: ground, nature, buildings, then people and beasts mixed (every job is one slot of the 8)
NAT = {'treefern_a','treefern_b','cycad','conifer_a','conifer_b','palm_a','ginkgo','jungletree','deadtree','snowpine','baobab','mangrove','mushroom','horsetail','bush_a','bush_b','berrybush','flowers','tallgrass','rock_a','rock_b','rock_big','flint','volcrock','snowrock','sandrock','bones','ribcage','log','stump','lily','reeds','crystal','geyser'}
_c = [a for a in J if a['type'] == 'char']; _i = [a for a in J if a['type'] == 'img']; _mix = []
for _n in range(max(len(_c), len(_i))): _mix += _c[_n:_n + 1] + _i[_n:_n + 1]
J = [a for a in J if a['type'] == 'tile'] + [a for a in J if a['key'] in NAT and a['key'] not in P2] + [a for a in J if a['type'] == 'obj' and a['key'] not in NAT and a['key'] not in P2] + _mix + [a for a in J if a['key'] in P2]
os.makedirs('art/incoming/dino', exist_ok=True)
json.dump(J, open('art/incoming/dino/jobs.json', 'w', encoding='utf-8'), indent=1, ensure_ascii=False)
from collections import Counter
cost = 0
for a in J:
    if a['type'] == 'char':
        cost += 2
        for an in a['anims']: cost += len(an.get('dirs', ['s', 'se', 'e', 'ne', 'n']))
    elif a['type'] == 'img': cost += 1 + len(a.get('anims', []))
    elif a['type'] == 'obj': cost += 1 + len(a['anims'])
    else: cost += 1
print(len(J), 'assets', Counter(a['type'] for a in J), 'about', cost, 'generations')
