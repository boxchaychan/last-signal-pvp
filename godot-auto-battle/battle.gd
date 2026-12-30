extends RefCounted
## Simulation uses (x,z) on the grass. No timers or nodes survive a reset.
enum { WARDEN, BLADE, ARCHER, MAGE, SAGE, SWIFT }
const ROLES = ["warden", "blade", "archer", "mage", "sage", "swift"]
const NAMES = ["โล่", "ดาบ", "ธนู", "เวท", "ฮีล", "พุ่ง"]
const INFO = [
	"อัศวินโล่ • สร้างเกราะให้เพื่อนใกล้ตัว 3 วินาที",
	"นักดาบ • ฟันคลื่นพลังทะลุศัตรูเป็นแนว",
	"นักธนู • ยิงฝนลูกศรใส่ศัตรูเป็นกลุ่ม",
	"จอมเวท • เรียกดาวเพลิงระเบิดเป็นวงกว้าง",
	"ผู้เยียวยา • รักษาเพื่อนที่บาดเจ็บและคนรอบตัว",
	"ดาบคู่ • พุ่งเข้าประชิดและโจมตีแนวหลัง"
]
const HEALTH = [258, 161, 108, 94, 117, 112]
const POWER = [13, 23, 17, 22, 12, 14]
const REACH = [1.34, 1.56, 6.5, 5.8, 5.6, 1.24]
const STRIDE = [1.46, 1.84, 1.37, 1.32, 1.55, 2.42]
const PERIOD = [1.18, 1.0, 1.16, 1.5, 1.26, .72]
const COOLDOWN = [7.6, 5.8, 7.9, 8.6, 5.4, 7.2]
const OPENING = [1.65, 3.44, 2.5, 4.05, 3.21, 2.2]
const CAP = 18
const LIMIT = 75.0
const STEP = 1.0 / 60.0
const DEFAULT = [[2, 3, 2, 2, 1, 2], [3, 2, 3, 1, 2, 1]]

var units: Array[Dictionary] = []
var effects: Array[Dictionary] = []
var impacts: Array[Dictionary] = []
var elapsed = 0.0
var winner = -1 # -1 playing, 0 dawn, 1 dusk, 2 draw
var alive = [0, 0]
var casts = [0, 0, 0, 0, 0, 0]
var health = [0.0, 0.0]
var capacity = [0.0, 0.0]
var dealt = [0.0, 0.0]
var healed = [0.0, 0.0]
var blocked = [0.0, 0.0]

func setup(teams):
	units.clear()
	effects.clear()
	impacts.clear()
	elapsed = 0
	winner = -1
	casts.fill(0)
	for a in [capacity, health, healed, blocked, dealt, alive]:
		a.fill(0)
	for side in 2:
		var order = []
		for role in [WARDEN, BLADE, SWIFT, ARCHER, MAGE, SAGE]:
			for i in teams[side][role]:
				order.append(role)
		var ranks = mini(3, ceili(order.size() / 4.0))
		for index in order.size():
			var rank = index % ranks
			# Keep archers and casters at the back, even in a small squad.
			var row = index / ranks
			var count = ceili((order.size() - rank) / float(ranks))
			var which = rank * (order.size() / ranks) + mini(rank, order.size() % ranks) + row
			var role = order[which]
			var x = (4.38 + 1.95 * rank) * (side * 2 - 1)
			var z = (row - (count - 1) * .5) * minf(2.49, 8.3 / maxf(1, count-1))
			var hp = HEALTH[role] * 1.0
			units.append({
				"id": units.size(), "side": side, "role": role, "pos": Vector2(x,z),
				"face": Vector2(1-2*side, .85).normalized(), "hp": hp, "max_hp": hp,
				"ward": 0.0, "guard_time": 0.0, "stagger": 0.0, "down": 0.0,
				"cool": OPENING[role] + fmod(index * .487 + side*.23, 1.43),
				"attack": .34 + fmod(index*.19,.49), "moving": false, "walk": index*.74,
				"swing": 0.0, "skill": 0.0, "dash": 0.0, "start": Vector2.ZERO,
				"end": Vector2.ZERO, "lock": -1
			})
			capacity[side] += hp
			alive[side] += 1
		health[side] = capacity[side]

func effect(kind, a, b, side, duration, size=1.0):
	effects.append({"kind":kind, "a":a, "b":b, "side":side, "time":0.0, "life":duration, "size":size})

func closest(actor, rear=false):
	var score = INF
	var pick = null
	for other in units:
		if other.side == actor.side or other.hp <= 0: continue
		var d = other.pos.distance_to(actor.pos)
		if rear:
			if other.role in [SAGE, ARCHER, MAGE]: d -= 10.0
			d -= other.pos.x * (1 - actor.side*2) * .46
		if d < score:
			score = d
			pick = other
	return pick

func damage(unit, value):
	if unit.hp <= 0: return
	var taken = value * (.85 if unit.role == WARDEN else 1.0)
	var absorb = minf(taken, unit.ward)
	blocked[unit.side] += absorb
	unit.ward -= absorb
	var loss = minf(unit.hp, taken - absorb)
	unit.hp -= loss
	health[unit.side] -= loss
	dealt[1-unit.side] += loss
	unit.stagger = .148
	effect("hit", unit.pos, unit.pos, 1-unit.side, .24)
	if unit.hp <= 0:
		alive[unit.side] -= 1
		unit.down = .001
		unit.dash = 0
		unit.moving = false
		effect("fall", unit.pos, unit.pos, unit.side, .76)

func queue_impact(kind, actor, target, power, delay, radius=0.0):
	impacts.append({"time":delay, "spot":target.pos, "target":target.id,
		"kind":kind, "power":power, "radius":radius, "side":actor.side})

func resolve_impacts(dt):
	for i in range(impacts.size()-1,-1,-1):
		var impact = impacts[i]
		impact.time -= dt
		if impact.time > 0: continue
		impacts.remove_at(i)
		if impact.radius == 0:
			damage(units[impact.target], impact.power)
		else:
			for enemy in units:
				if enemy.side != impact.side and enemy.pos.distance_to(impact.spot) <= impact.radius:
					damage(enemy, impact.power)
			if impact.kind == "meteor":
				effect("flare", impact.spot, impact.spot, impact.side, .51, impact.radius)

func cast(actor, foe):
	var p = actor.pos
	var side = actor.side
	match actor.role:
		WARDEN:
			if p.distance_to(foe.pos) > 4.5: return false
			for ally in units:
				if ally.hp > 0 and ally.side == side and ally.pos.distance_to(p) < 3.15:
					ally.ward = maxf(ally.ward, 46.0)
					ally.guard_time = 3.0
			effect("bastion", p, p, side, .76, 3.15)
		BLADE:
			if p.distance_to(foe.pos) > 2.6: return false
			var end = p + p.direction_to(foe.pos) * 4.2
			effect("wave", p, end, side, .44)
			for enemy in units:
				if enemy.hp <= 0 or enemy.side == side: continue
				var point = Geometry2D.get_closest_point_to_segment(enemy.pos,p,end)
				if enemy.pos.distance_to(point) < 1.04:
					queue_impact("wave",actor,enemy,36,.05+p.distance_to(point)*.072)
		ARCHER, MAGE:
			if p.distance_to(foe.pos) > REACH[actor.role] + 1.2: return false
			var fire = actor.role == MAGE
			var kind = "meteor" if fire else "rain"
			var delay = .83 if fire else .59
			var radius = 2.19 if fire else 1.86
			effect(kind,p,foe.pos,side,delay,radius)
			queue_impact(kind,actor,foe,51 if fire else 32,delay,radius)
		SAGE:
			var weak = null
			var ratio = .94
			for ally in units:
				if ally.side != side or ally.hp <= 0: continue
				if ally.hp / ally.max_hp < ratio:
					ratio = ally.hp / ally.max_hp
					weak = ally
			if weak == null: return false
			effect("heal", p, weak.pos, side, .79, 2.45)
			for ally in units:
				if ally.hp > 0 and ally.side == side and ally.pos.distance_to(weak.pos) < 2.45:
					var gain = minf(ally.max_hp-ally.hp, 52 if ally == weak else 23)
					healed[side] += gain
					ally.hp += gain
					health[side] += gain
					effect("plus", ally.pos, ally.pos, side, .91)
		SWIFT:
			var rear = closest(actor,true)
			if p.distance_to(rear.pos) > 10.0: return false
			actor.start = p
			actor.end = rear.pos + rear.pos.direction_to(p) * .88
			actor.dash = .23
			actor.lock = rear.id
			actor.face = p.direction_to(rear.pos)
			effect("dash", p, actor.end, side, .36)
			queue_impact("strike",actor,rear,33,.23)
	actor.skill = .57
	actor.swing = .43
	actor.attack = .59
	actor.cool = COOLDOWN[actor.role]
	casts[actor.role] += 1
	return true

func act(actor, dt):
	if actor.hp <= 0:
		actor.down += dt
		return
	actor.stagger = maxf(0, actor.stagger-dt)
	actor.skill = maxf(0, actor.skill-dt)
	actor.swing = maxf(0, actor.swing-dt)
	actor.cool -= dt
	actor.attack -= dt
	actor.guard_time -= dt
	if actor.guard_time <= 0: actor.ward = 0
	actor.moving = false
	if actor.dash > 0:
		actor.dash = maxf(0,actor.dash-dt)
		actor.pos = actor.start.lerp(actor.end,1-actor.dash/.23)
		return
	if actor.skill > .26: return
	var foe = closest(actor)
	if actor.lock >= 0 and units[actor.lock].hp > 0:
		foe = units[actor.lock]
	if foe == null: return
	var d = actor.pos.distance_to(foe.pos)
	var dir = actor.pos.direction_to(foe.pos)
	if d > .05: actor.face = dir
	if actor.cool <= 0 and cast(actor,foe): return
	if d > REACH[actor.role]:
		actor.moving = true
		actor.walk += dt * STRIDE[actor.role] * 6.25
		actor.pos += dir * STRIDE[actor.role] * dt
	elif actor.attack <= 0:
		actor.swing = .37
		actor.attack = PERIOD[actor.role]
		var ranged = actor.role in [ARCHER, MAGE, SAGE]
		var delay = .13 + d*.048 if ranged else .12
		var kind = ["cut","cut","arrow","bolt","orb","cut"][actor.role]
		effect(kind,actor.pos,foe.pos,actor.side,delay if ranged else .23)
		queue_impact(kind,actor,foe,POWER[actor.role],delay)

func separate():
	for a in units:
		if a.hp <= 0 or a.dash > 0: continue
		for i in range(a.id+1,units.size()):
			var b = units[i]
			if b.hp <= 0 or b.dash > 0: continue
			var delta = a.pos - b.pos
			var d2 = delta.length_squared()
			if d2 >= 1.2321: continue
			var direction = delta.normalized() if d2 > .0001 else Vector2.DOWN
			var push = direction * (1.11 - sqrt(d2)) * .31
			a.pos += push
			b.pos -= push
		a.pos = a.pos.clamp(Vector2(-9.38,-4.38),Vector2(9.38,4.47))

func tick(dt):
	for i in range(effects.size()-1,-1,-1):
		var e = effects[i]
		e.time += dt
		if e.time >= e.life: effects.remove_at(i)
	if winner >= 0:
		for unit in units:
			if unit.hp <= 0: unit.down += dt
		return
	elapsed += dt
	if elapsed >= LIMIT - .000001: elapsed = LIMIT
	resolve_impacts(dt)
	for unit in units: act(unit,dt)
	separate()
	if alive[0] == 0 or alive[1] == 0 or elapsed >= LIMIT:
		var diff = health[0]/capacity[0] - health[1]/capacity[1]
		winner = 2 if absf(diff) < .00001 else (0 if diff > 0 else 1)
		impacts.clear()
		for unit in units:
			unit.moving = false
			unit.swing = 0
			unit.skill = 0
			unit.stagger = 0
			unit.ward = 0
			unit.dash = 0
