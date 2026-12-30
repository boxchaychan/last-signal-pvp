extends Control

const Battle = preload("res://battle.gd")
const INK = Color("0d1b30f5")
const IVORY = Color("ffefc9")
const GOLD = Color("ffc36b")
const BRASS = Color("ac8462")
const BLUE = Color("52dfff")
const RED = Color("ff779c")
const BLUE_DARK = Color("14407e")
const RED_DARK = Color("77234c")
const THAI = preload("res://ui/NotoSansThai-Bold.ttf")
var arena
var score = []
var counts = [[],[]]
var minus = [[],[]]
var plus = [[],[]]
var editor
var timer
var start
var reset
var speed
var clip
var portrait
var status
var commands
var help_text
const SKILLS = {"bastion":"โล่พิทักษ์", "wave":"คลื่นดาบ", "rain":"ฝนลูกศร",
	"meteor":"ดาวเพลิง", "heal":"พรเยียวยา", "dash":"พุ่งทะลวง"}
var recent = ["",""]
var cast_time = [-10.,-10.]
var feed
var rows = []
var mode
var left_turn
var right_turn
var header
var finished

func skin(bg,edge=Color.TRANSPARENT,radius=11):
	var style = StyleBoxFlat.new()
	style.bg_color = bg
	style.set_corner_radius_all(radius)
	style.set_border_width_all(1)
	style.border_color = edge
	return style

func panel(parent,p,sz,bg=INK,border=BRASS):
	var node = Panel.new()
	parent.add_child(node)
	node.position = p
	node.size = sz
	node.add_theme_stylebox_override("panel",skin(bg,border,16))
	return node

func label(parent,txt,x,y,w,h,font_size,col=IVORY):
	var node = Label.new()
	parent.add_child(node)
	node.text = txt
	node.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	node.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	node.position = Vector2(x,y)
	node.size = Vector2(w,h)
	node.add_theme_font_size_override("font_size",font_size)
	node.add_theme_color_override("font_color",col)
	node.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return node

func button(parent,txt,x,y,w,h,action,bg=Color("273952"),col=IVORY,font_size=18):
	var node = Button.new()
	parent.add_child(node)
	node.position = Vector2(x,y)
	node.size = Vector2(w,h)
	node.text = txt
	node.focus_mode = Control.FOCUS_NONE
	node.add_theme_font_size_override("font_size",font_size)
	for state in ["normal","hover","pressed","disabled","focus"]:
		var color = bg
		if state=="hover": color = bg.lightened(.19)
		if state=="pressed": color = bg.darkened(.17)
		if state=="disabled": color = bg.darkened(.37)
		node.add_theme_stylebox_override(state,skin(color,Color("ffffff1b"),8))
		node.add_theme_color_override("font_"+state+"_color",col if state!="disabled" else Color("6e7d8f"))
	node.add_theme_color_override("font_color",col)
	node.pressed.connect(action)
	return node

func show_help(role):
	help_text.text = Battle.INFO[role] + "    /    " + str(Battle.COOLDOWN[role]) + " วิ"

func build(main):
	arena = main
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	theme = Theme.new()
	var font = FontVariation.new()
	font.base_font = THAI
	font.fallbacks = [preload("res://ui/NotoSans-Bold.ttf")]
	theme.default_font = font
	header = panel(self,Vector2.ZERO,Vector2(536,58))
	score.append(label(header,"",8,2,188,54,21,BLUE))
	score.append(label(header,"",340,2,188,54,21,RED))
	timer = label(header,"",196,3,144,52,20)
	status = label(self,"",0,0,275,54,20)
	status.horizontal_alignment = HORIZONTAL_ALIGNMENT_LEFT
	status.add_theme_constant_override("outline_size",6)
	status.add_theme_color_override("font_outline_color",INK)
	feed = panel(self,Vector2.ZERO,Vector2(278,92),Color("0d1b30e6"),Color("e2c58480"))
	for side in 2:
		var row = label(feed,"",10,7+side*39,258,38,17,RED if side else BLUE)
		rows.append(row)
	editor = panel(self,Vector2.ZERO,Vector2(944,154))
	label(editor,"จัดทัพ",15,8,107,32,18,GOLD)
	for s in 2:
		var team_color = RED if s else BLUE
		var y = 42+s*38
		label(editor,"สนธยา" if s else "รุ่งอรุณ",8,y,115,34,18,team_color)
		for role in 6:
			var x = 134+role*134
			if s == 0:
				label(editor,Battle.NAMES[role],x,6,120,33,18)
			var bg = RED_DARK if s else BLUE_DARK
			var sub = button(editor,"-",x,y,38,33,main.change.bind(s,role,-1),bg,IVORY,22)
			var add = button(editor,"+",x+82,y,38,33,main.change.bind(s,role,1),bg,IVORY,22)
			var number = label(editor,"",x+38,y,44,33,20,team_color)
			minus[s].append(sub)
			plus[s].append(add)
			counts[s].append(number)
			for target in [sub,add,number]:
				target.mouse_filter = Control.MOUSE_FILTER_STOP
				target.mouse_entered.connect(show_help.bind(role))
	help_text = label(editor,"ชี้ที่จำนวนเพื่อดูสกิลอัตโนมัติ     /     ฝ่ายละ 1 ถึง 18 ตัว",8,117,928,32,16,Color("c2cedc"))
	commands = panel(self,Vector2.ZERO,Vector2(278,154))
	start = button(commands,"เริ่มศึก",12,11,254,51,main.toggle,GOLD,INK,23)
	reset = button(commands,"จัดใหม่",12,69,122,35,main.reset)
	speed = button(commands,"1x",143,69,123,35,main.cycle_speed)
	clip = button(commands,"ซ่อน UI  [C]",12,111,122,33,main.toggle_film,Color("24334a"),IVORY,16)
	portrait = button(commands,"9:16  [V]",143,111,123,33,main.toggle_portrait,Color("24334a"),IVORY,16)
	mode = button(self,"",0,0,172,42,main.toggle_detail,INK,GOLD,17)
	left_turn = button(self,"Q",0,0,41,42,main.rotate_stage.bind(-1),INK,IVORY,17)
	right_turn = button(self,"E",0,0,41,42,main.rotate_stage.bind(1),INK,IVORY,17)
	left_turn.tooltip_text = "หมุนสวนไปทางซ้าย"
	right_turn.tooltip_text = "หมุนสวนไปทางขวา"
	mode.tooltip_text = "สลับสวน 3D กับฉากประหยัดเครื่อง"
	finished = panel(self,Vector2.ZERO,Vector2(448,102))
	label(finished,"",0,4,448,56,30,GOLD)
	label(finished,"",0,56,448,36,16)
	refresh()

func refresh():
	var g = arena.game
	for s in 2:
		var amount = arena.total(s)
		for role in 6:
			var value = arena.teams[s][role]
			counts[s][role].text = str(value)
			minus[s][role].disabled = amount <= 1 or value <= 0
			plus[s][role].disabled = value >= 6 or amount >= Battle.CAP
		score[s].text = ("สนธยา    " if s else "รุ่งอรุณ    ") + "%02d / %02d"%[g.alive[s],amount]
	timer.text = "VS" if not arena.started else "%02d:%02d"%[int(g.elapsed)/60,int(g.elapsed)%60]
	start.text = "เริ่มศึก   [Space]" if not arena.started else ("เล่นต่อ" if arena.hold else "พักศึก")
	if g.winner >= 0: start.text = "สู้ซ้ำ"
	reset.text = "ค่าเริ่มต้น" if not arena.started else "จัดทัพใหม่"
	speed.text = str(arena.rate) + "x"
	status.text = "M O S S F A L L" if not arena.hold else "พักศึก   /   Space"
	finished.visible = g.winner>=0
	if finished.visible:
		finished.get_child(0).text = ["รุ่งอรุณชนะ","สนธยาชนะ","เสมอ"][g.winner]
		finished.get_child(1).text = "เวลา %.1f วินาที    /    ใช้สกิลรวม %d ครั้ง" % [g.elapsed,g.casts.reduce(func(a,b):return a+b,0)]
	mode.text = "สวน 3D    [G]" if arena.detailed else "โหมดเบา    [G]"
	left_turn.disabled = not arena.detailed
	right_turn.disabled = not arena.detailed
	# Only present the latest skill per house. Never label the battlefield.
	if not arena.started:
		recent.fill("")
		cast_time.fill(-10.)
	for e in g.effects:
		if SKILLS.has(e.kind) and g.elapsed-e.time > cast_time[e.side]+.001:
			cast_time[e.side] = g.elapsed-e.time
			recent[e.side] = SKILLS[e.kind]
	for side in 2:
		rows[side].text = ("สนธยา" if side else "รุ่งอรุณ") + "   ·   " + (recent[side] if recent[side] != "" else "เตรียมสกิล")
		rows[side].modulate.a = clampf(1.6-(g.elapsed-cast_time[side])*.55,.65,1.0)
	feed.visible = arena.started and g.winner < 0 and cast_time.max() > -1
	visible = not arena.film
	editor.visible = not arena.started
	layout()

func layout():
	var view = get_viewport_rect().size
	var portrait_view = view.y > view.x
	var mid = view.x*.5
	portrait.text = "16:9  [V]" if portrait_view else "9:16  [V]"
	header.position = Vector2(mid-268,24 if portrait_view else 15)
	status.position = Vector2(36,header.position.y)
	mode.position = Vector2(view.x-244,header.position.y+8)
	left_turn.position = mode.position-Vector2(47,0)
	right_turn.position = mode.position+Vector2(178,0)
	finished.position = Vector2(mid-224,100 if not portrait_view else 248)
	editor.position = Vector2(mid-619,view.y-170)
	commands.position = Vector2(mid+341,view.y-170)
	feed.position = Vector2(21,view.y-108)
	if arena.started:
		commands.position.x = view.x-299
	if portrait_view:
		editor.position = Vector2(mid-472,view.y-407)
		commands.position = Vector2(mid-139,view.y-203)
		if arena.started: commands.position.y = view.y-182
		feed.position = Vector2(mid-139,view.y-294)
