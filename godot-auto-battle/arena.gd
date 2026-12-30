extends Node3D
const Battle = preload("res://battle.gd")
const Knight = preload("res://knight.gd")
const Console = preload("res://ui/console.gd")
const Spells = preload("res://spells.gd")
const Grove = preload("res://grove.gd")
const ANGLE = 43.0
const RATES = [1.0, 2.0, 0.5]

var teams = Battle.DEFAULT.duplicate(true)
var game = Battle.new()
var started = false
var hold = false
var film = false
var rate = 1.0
var clock = 0.0
var zoom = 1.0
var focus = Vector2.ZERO
var accumulator = 0.0
var cam = Camera3D.new()
var garden = ShaderMaterial.new()
var grove = null
var backdrop = null
var sun = DirectionalLight3D.new()
var detailed = true
var orbit = 0.0
var aim = 0.0
var figures = []
var models = []
var shadow_mesh = Knight.contact_mesh()
var fx = Spells.new()
var hud = Console.new()
var ui_update = 0.0
var elapsed_end = 0.0
var frame_width = 32.0
var manual = Vector2.ZERO
var dragging = false
var roll_in = -1.0
var landscape_size = Vector2i(1280,720)
var landscape_pos = Vector2i.ZERO

func _ready():
	build_set()
	for house in ["dawn","dusk"]:
		var roster = []
		for role in Battle.ROLES:
			roster.append(load("res://models/%s_%s.glb" % [house,role]))
		models.append(roster)
	fx.game = game
	add_child(fx)
	var overlay = CanvasLayer.new()
	add_child(overlay)
	overlay.add_child(hud)
	var options = OS.get_cmdline_user_args()
	var device = RenderingServer.get_video_adapter_name().to_lower()
	var software = "llvmpipe" in device or "swiftshader" in device or "softpipe" in device
	var use_3d = "--3d" in options or (not software and "--lite" not in options)
	set_detail(use_3d)
	game.setup(teams)
	hud.build(self)
	deploy()
	get_viewport().size_changed.connect(resize)
	if "--film" in OS.get_cmdline_user_args():
		toggle_film()
		frame_camera(1)
		roll_in = .9
	elif "--smoke" in OS.get_cmdline_user_args():
		var smoke = load("res://tests/play.gd").new()
		add_child(smoke)
		smoke.call_deferred("run",self)

func build_set():
	cam.projection = Camera3D.PROJECTION_ORTHOGONAL
	cam.keep_aspect = Camera3D.KEEP_WIDTH
	cam.rotation_degrees.x = -ANGLE
	cam.near = .1
	cam.far = 120
	add_child(cam)
	cam.current = true
	var env = Environment.new()
	env.background_mode = Environment.BG_COLOR
	env.background_color = Color("0b1828")
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = Color("cedbff")
	env.ambient_light_energy = .86
	cam.environment = env
	add_child(sun)
	sun.look_at(Vector3(.78,-1,.42))
	sun.light_color = Color("fff0d6")
	sun.light_energy = 1.65
	sun.directional_shadow_mode = DirectionalLight3D.SHADOW_ORTHOGONAL
	sun.directional_shadow_max_distance = 62.0
	sun.shadow_bias = .045
	sun.shadow_normal_bias = .48
	sun.shadow_opacity = .81
	sun.shadow_blur = 1.5
	var rim = DirectionalLight3D.new()
	add_child(rim)
	rim.look_at(Vector3(-.44,-.47,-1))
	rim.light_color = Color("c4eaff")
	rim.light_energy = .57
	rim.light_cull_mask = 1

func set_detail(enabled):
	# Free the other mode's assets so a low-memory PC can stay on lite.
	if enabled and grove == null:
		grove = Grove.new()
		if not grove.build():
			grove.free()
			grove = null
			push_warning("Garden meshes unavailable, switching to the light set")
			enabled = false
		else:
			add_child(grove)
	detailed = enabled
	if detailed:
		if is_instance_valid(backdrop):
			backdrop.free()
			backdrop = null
		garden.set_shader_parameter("garden",null)
		grove.update_water(clock)
	else:
		if is_instance_valid(grove):
			grove.free()
			grove = null
		aim = 0.0
		orbit = 0.0
		if not is_instance_valid(backdrop):
			backdrop = MeshInstance3D.new()
			backdrop.mesh = QuadMesh.new()
			backdrop.mesh.size = Vector2(36,24)
			backdrop.rotation_degrees.x = -ANGLE
			backdrop.position = -backdrop.basis.z*16
			garden.shader = preload("res://shaders/garden.gdshader")
			garden.set_shader_parameter("garden",load("res://models/garden.webp"))
			garden.set_shader_parameter("water_clock",clock)
			backdrop.material_override = garden
			backdrop.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
			add_child(backdrop)
	sun.shadow_enabled = detailed
	for knight in figures: knight.set_shadows(detailed)
	frame_camera(1.0)
	if hud.arena != null: hud.refresh()

func toggle_detail():
	set_detail(not detailed)

func rotate_stage(direction):
	if detailed:
		aim = clampf(aim + direction*deg_to_rad(6.0), -deg_to_rad(12.0), deg_to_rad(12.0))

func total(s):
	return teams[s].reduce(func(a,b): return a+b,0)

func change(side,role,delta):
	if started: return
	var count = teams[side][role]+delta
	if count < 0 or count > 6 or total(side)+delta > Battle.CAP or total(side)+delta < 1: return
	teams[side][role] = count
	deploy()

func deploy():
	started = false
	hold = false
	accumulator = 0
	elapsed_end = 0
	game.setup(teams)
	for f in figures:
		remove_child(f)
		f.queue_free()
	figures.clear()
	for u in game.units:
		var knight = Knight.new()
		add_child(knight)
		knight.build(models[u.side][u.role],u,shadow_mesh)
		knight.set_shadows(detailed)
		figures.append(knight)
	hud.refresh()
	frame_camera(1)
	fx.queue_redraw()

func toggle():
	roll_in = -1.0
	if game.winner >= 0: deploy()
	if started: hold = not hold
	else: started = true
	hud.refresh()

func reset():
	roll_in = -1.0
	if not started: teams = Battle.DEFAULT.duplicate(true)
	film = false
	zoom = 1
	aim = 0.0
	manual = Vector2.ZERO
	deploy()

func cycle_speed():
	rate = RATES[(RATES.find(rate)+1)%RATES.size()]
	hud.refresh()

func toggle_film():
	film = not film
	hud.refresh()
	frame_camera(0)
	fx.queue_redraw()

func toggle_portrait():
	var window = get_window()
	if window.mode != Window.MODE_WINDOWED:
		window.mode = Window.MODE_WINDOWED
	if window.size.x >= window.size.y:
		landscape_pos = window.position
		landscape_size = window.size
		var area = DisplayServer.screen_get_usable_rect(window.current_screen)
		var h = clampi((area.size.y-84)/16,32,80)
		window.size = Vector2i(9*h,16*h)
		window.position = area.get_center() - window.size/2
	else:
		window.size = landscape_size
		window.position = landscape_pos

func resize():
	hud.layout()
	frame_camera(1)

func frame_camera(dt):
	var view = get_viewport().get_visible_rect().size
	if view.y <= 0: return
	var aspect = view.x/view.y
	var portrait = aspect < .95
	var target = Vector2(0,-1.32)
	var size_x = 32.0
	if film and not started: size_x = 33.9
	if started and film:
		var bounds = Rect2()
		var found = false
		for u in game.units:
			if u.hp <= 0: continue
			if not found: bounds = Rect2(u.pos,Vector2.ZERO)
			found = true
			bounds = bounds.expand(u.pos)
		if found:
			target = bounds.get_center() - Vector2(0,.58)
			size_x = clampf(maxf(bounds.size.x + 8.4,(bounds.size.y*.68+5.9)*aspect),17.,30.)
		size_x = lerpf(33.9,size_x,smoothstep(.12,3.9,game.elapsed))
	elif started:
		size_x = 29.4
	if portrait:
		size_x = lerpf(21.4,13.38,smoothstep(.62,4.82,game.elapsed)) if film else 21.4
		target.y = 0
	else:
		size_x = minf(35.92,size_x)
	size_x = clampf(size_x/zoom,10.0,35.92)
	frame_width = lerpf(frame_width,size_x,minf(1,dt*3.5))
	target += manual
	var limit = Vector2(maxf(0,17.99-frame_width*.5),maxf(0,11.99-frame_width*.5/aspect)/Spells.SLOPE)
	focus = focus.lerp(target,minf(1,dt*4)).clamp(-limit,limit)
	orbit = lerpf(orbit,aim,minf(1,dt*6.5))
	cam.rotation.y = orbit
	fx.orbit = orbit
	cam.size = frame_width
	cam.position = Vector3(focus.x,0,focus.y)+cam.basis.z*38
	fx.focus = focus
	fx.pixels = view.x/frame_width
	fx.center = view/2
	fx.clock = clock
	fx.film = film

func advance(delta):
	var dt = minf(delta,.13333) * (rate if started else 1.0)
	if not hold:
		clock += dt
		if detailed: grove.update_water(clock)
		else: garden.set_shader_parameter("water_clock",clock)
		if started and elapsed_end <= 1.18:
			accumulator += dt
			while accumulator >= Battle.STEP:
				game.tick(Battle.STEP)
				accumulator -= Battle.STEP
			if game.winner >= 0:
				elapsed_end += dt
		for u in game.units: figures[u.id].pose(u,clock,dt)
	frame_camera(delta)
	fx.queue_redraw()
	ui_update -= delta
	if ui_update <= 0:
		hud.refresh()
		ui_update = .12

func _process(delta):
	if roll_in >= 0:
		roll_in -= delta
		if roll_in <= 0: toggle()
	advance(delta)

func _unhandled_input(event):
	if event is InputEventKey and event.pressed and not event.echo:
		match event.keycode:
			KEY_SPACE: toggle()
			KEY_R: reset()
			KEY_TAB: cycle_speed()
			KEY_C: toggle_film()
			KEY_V: toggle_portrait()
			KEY_G: toggle_detail()
			KEY_Q: rotate_stage(-1)
			KEY_E: rotate_stage(1)
			KEY_ESCAPE:
				if film: toggle_film()
				elif started and game.winner < 0: toggle()
			KEY_0:
				aim = 0.0
				manual = Vector2.ZERO
				zoom = 1.0
			KEY_EQUAL,KEY_KP_ADD: zoom = minf(zoom*1.12,3.2)
			KEY_MINUS,KEY_KP_SUBTRACT: zoom = maxf(zoom/1.12,.86)
	elif event is InputEventMouseButton:
		if event.button_index == MOUSE_BUTTON_RIGHT: dragging = event.pressed
		if event.pressed:
			if event.button_index == MOUSE_BUTTON_WHEEL_UP: zoom = minf(zoom*1.12,3.2)
			if event.button_index == MOUSE_BUTTON_WHEEL_DOWN: zoom = maxf(zoom/1.12,.86)
	elif event is InputEventMouseMotion and dragging:
		if not event.button_mask & MOUSE_BUTTON_MASK_RIGHT:
			dragging = false
		else:
			manual -= (event.relative / (fx.pixels*Vector2(1,Spells.SLOPE))).rotated(-orbit)
			manual = manual.clamp(Vector2(-10,-5),Vector2(10,5))
