extends Node2D
## Orthographic effects use the same projection as the camera. Long arcs land
## at the simulated impact point and remain readable at any window size.
var game
var clock = 0.0
var focus = Vector2.ZERO
var orbit = 0.0
var pixels = 1.0
var center = Vector2.ZERO
var film = false
const SLOPE = .68199836
const RISE = .73135370
const TEAM = [Color("50eaff"),Color("ff5981")]
const WHITE = Color("fffcce")
const MINT = Color("54ffd3")
const GOLD = Color("ffe476")
const FIRE = Color("ff774d")
var records = []
var recording = false

func screen(point, h=0.0):
	return center + ((point-focus).rotated(orbit)*Vector2(1,SLOPE) - Vector2(0,RISE*h))*pixels

func stroke(points,color,width):
	if recording:
		var coords = []
		for p in points: coords.append([p.x,p.y])
		records.append([coords,color.to_html(),width])
	else:
		draw_polyline(PackedVector2Array(points),color,width,true)

func line(a,b,color,width):
	stroke([a,b],color,width)

func disc(p,r,color):
	if recording:
		records.append([[p.x,p.y],color.to_html(),-r])
	else: draw_circle(p,r,color,true,-1,true)

func spark(p,r,color):
	line(p-Vector2(r,0),p+Vector2(r,0),color,1.4)
	line(p-Vector2(0,1.46*r),p+Vector2(0,1.46*r),color,1.7)
	disc(p,r*.34,WHITE)

func arc(p,r,from,to,color,width,aspect=SLOPE,count=31):
	var pts = []
	for i in count+1:
		var a = lerpf(from,to,i/float(count))
		pts.append(p + Vector2(cos(a),sin(a)*aspect)*r)
	stroke(pts,color,width)

func circle(p,r,color,width):
	arc(p,r,0,TAU,color,width)

func flash(p,r,color):
	for i in range(4,0,-1):
		disc(p,r*i*.33,Color(color,.085))
	disc(p,r*.36,color)
	disc(p,r*.21,WHITE)

func do_effect(e):
	var f = e.time/e.life
	var a = screen(e.a,.68)
	var b = screen(e.b,.57)
	var d = (b-a).normalized()
	var team = TEAM[e.side]
	var c = Color(team,1-f)
	var r = pixels*e.size
	var w = maxf(1.0,pixels*.049)
	var tail = d.orthogonal()
	var g = screen(e.b)
	match e.kind:
		"arrow","orb","bolt":
			var q = a.lerp(b,f) - Vector2(0,sin(f*PI)*r*.48)
			var col = [GOLD,MINT,team][["arrow","orb","bolt"].find(e.kind)]
			line(q-d*r*.59,q,Color(col,.5),w*2)
			line(q-d*r*.47,q,WHITE,w*.75)
			if e.kind != "arrow": flash(q,r*.28,col)
			else: disc(q,r*.056,WHITE)
		"cut":
			var ang = d.angle() - 1.09+f*1.62
			arc(a,r*.86,ang-.63,ang+.67,c,w*2.8,.87,11)
			arc(a,r*.88,ang-.17,ang+.69,Color(WHITE,1-f),w,.87,9)
		"hit","fall","flare":
			var fire = e.kind=="flare"
			var col = FIRE if fire else (WHITE if e.kind=="hit" else team)
			if fire:
				circle(g,r*(.46+f*.65),Color(GOLD,1-f),w*2.2)
				flash(g,r*(1.0-f)*.63,FIRE)
			for i in (14 if fire else 6):
				var ray = Vector2.from_angle(i*2.4+e.a.x)
				var q = b + ray*r*(.13+(.69+(i%3)*.17)*f) - Vector2(0,f*r*.36)
				line(q,q-ray*r*.17,Color(col,1-f),w*1.4)
		"wave":
			var p = a.lerp(b,f)
			for i in 3:
				var angle = d.angle()
				var q = p - d * i*r*.18
				arc(q,r*1.02,angle-1.26,angle+1.26,Color(team,(1-f)*(.9-i*.24)),w*3,.93,18)
			arc(p,r*1.055,d.angle()-1.22,d.angle()+1.22,WHITE,w,.93,16)
		"dash":
			for i in range(-1,2):
				var q = a + tail * (r*i*.19)
				line(q.lerp(b,f),q.lerp(b,minf(1,f*1.63+.14)),c,w*2)
				line(q.lerp(b,f),q.lerp(b,minf(1,f*1.63+.14)),Color(WHITE,1-f),w*.6)
		"rain":
			circle(g,r,Color(team,.77),w)
			for i in 12:
				var t = clampf((f-i*.023)*1.49,0,1)
				var q = g + Vector2.from_angle(i*2.4)*Vector2(1,SLOPE)*sqrt((i+1)/12.0)*r*.89
				var v = Vector2(-.31 if e.side==0 else .31,-1)
				q += v*(1-t)*r*2.24
				line(q,q+v*r*.36,team,w*1.25)
				var wing = v.orthogonal()*r*.039
				stroke([q+v*r*.081+wing,q,q+v*r*.081-wing],GOLD,w*.89)
				line(q,q+v*r*.25,WHITE,w*.75)
				if t >= 1: disc(q,w*1.32,GOLD)
		"meteor","heal","bastion":
			var fire = e.kind=="meteor"
			var heal = e.kind=="heal"
			var col = FIRE if fire else (MINT if heal else team)
			var opacity = .88 if fire else (1-f)*.78
			var radius = r if fire else r*(.4+.6*sin(f*PI*.55))
			circle(g,radius,Color(col,.84*opacity),w*1.65)
			circle(g,radius*.87,Color(WHITE,opacity*.63),w*.68)
			if fire:
				arc(g,radius*.86,f*2,f*2+TAU,Color(col,.75*opacity),w,SLOPE,6)
			for i in 6:
				var point = g+Vector2.from_angle(i*TAU/6+f*2)*radius*Vector2(1,SLOPE)
				disc(point,w*1.56,Color(WHITE,opacity))
			if fire:
				var q = g - Vector2(-.17,1)*r*2.36*(1-f*f)
				for i in 5:
					var dir = Vector2(.17+sin(i*2.4)*.12,-.86+i*.09)
					line(q+dir*r*.09,q+dir*r*.65,Color(FIRE,.36),w*(1.7+i*.44))
				line(q,q+Vector2(.06,-.35)*r,Color(GOLD,.82),w*2)
				flash(q,r*.29,GOLD)
				for i in 8:
					var spark_pos = q+Vector2(sin(i*7.72+f*5)*.16,-fposmod(i*.17+f,.61))*r
					disc(spark_pos,w*(.57+i%3*.24),GOLD if i%2 else FIRE)
			if e.kind == "bastion":
				for i in 6:
					var edge = g+Vector2.from_angle(i*TAU/6)*Vector2(1,SLOPE)*radius
					var p = edge-Vector2(0,r*.14*f)
					var unit = pixels*.187
					var points = [Vector2(-.8,-.73),Vector2(0,-1),Vector2(.8,-.73),Vector2(.78,.3),Vector2(0,1),Vector2(-.78,.3),Vector2(-.8,-.73)]
					for j in points.size(): points[j] = p+points[j]*unit
					stroke(points,Color(team,opacity),w*1.3)
			if heal:
				line(a,b,Color(MINT,opacity*.67),w)
				flash(a.lerp(b,sqrt(f)),r*.13,MINT)
		"plus":
			var p = b - Vector2(0,r*(.64+f))
			line(p-Vector2(.105*r,0),p+Vector2(.105*r,0),Color(MINT,1-f),w*1.76)
			line(p-Vector2(0,.105*r),p+Vector2(0,.105*r),Color(MINT,1-f),w*1.76)

func ambient():
	for i in 84:
		var seed_x = sin(i*27.31)*15.5
		var z = sin(i*107.47)*12.9
		if absf(seed_x)<8 and absf(z)<5 and i%4!=0: continue
		var t = i*1.923+clock*.84
		var point = screen(Vector2(seed_x+sin(t*.81)*.59,z+cos(t*.63)*.31),.52+sin(t)*.49)
		var bright = .5+.5*sin(t*2.27)
		var radius = (.02+bright*.032)*pixels
		if i%3 == 0:
			line(point,point+Vector2.from_angle(t)*radius*1.65,Color("ffb4c2"),radius*1.44)
		elif bright > .81:
			spark(point,radius*1.81,Color(GOLD,bright))
		else: disc(point,radius,Color(WHITE,bright))
	for sign_x in [-1,1]:
		for i in 17:
			var t = fposmod(i*.341+clock*.99,1.)
			var x = sign_x*(4.69+sin(i*96.2)*1.33)
			var p = screen(Vector2(x,-7.66+t*.34),-.53+sin(PI*t)*(.37+.043*(i%7)))
			disc(p,(.034+.052*(1.-t))*pixels,Color(.8,1.,1.,1.-t))

func paint():
	ambient()
	for u in game.units:
		if u.hp <= 0: continue
		if u.ward > 0:
			var pt = screen(u.pos,.56)
			arc(pt,pixels*.63,PI*.075,PI*.925,Color(TEAM[u.side],.66),pixels*.041,1.,18)
			arc(pt,pixels*.64,PI*1.24,PI*1.76,Color(WHITE,.65),pixels*.024,1.,14)
		if not film and u.hp < u.max_hp and game.winner < 0:
			var p = screen(u.pos,1.75)
			var half = pixels*.42
			line(p-Vector2(half+1,0),p+Vector2(half+1,0),Color("162443"),5)
			line(p-Vector2(half,0),p+Vector2((2*u.hp/u.max_hp-1)*half,0),TEAM[u.side],2.75)
	for effect in game.effects: do_effect(effect)

func _draw():
	if game != null: paint()

func snapshot():
	records.clear()
	recording = true
	paint()
	recording = false
	return records.duplicate(true)
