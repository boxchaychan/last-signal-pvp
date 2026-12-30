extends Node
## Test the actual application scene and connected button signals, not a demo scene.
var app
var failed = false
var dest = ""
var seen = {}
var sequence = false

func check(condition,what):
	if not condition:
		push_error("FAIL " + what)
		failed = true

# Optional geometry dump for offscreen validation, never needed for play.
func dump_mesh(file,part):
	var arrays = part.mesh.surface_get_arrays(0)
	var v = arrays[Mesh.ARRAY_VERTEX]
	var c = arrays[Mesh.ARRAY_COLOR]
	var idx = arrays[Mesh.ARRAY_INDEX]
	check(c != null and v.size()==c.size(), "vertex paint")
	check(idx.size()%3==0,"indexed triangles")
	file.store_32(v.size())
	file.store_32(idx.size())
	file.store_buffer(v.to_byte_array())
	file.store_buffer(c.to_byte_array())
	file.store_buffer(idx.to_byte_array())

func dump_scene():
	if dest == "" or not app.detailed: return
	var file = FileAccess.open(dest.path_join("geometry.bin"),FileAccess.WRITE)
	file.store_32(app.grove.get_child_count())
	for tile in app.grove.get_children(): dump_mesh(file,tile)
	for roster in app.models:
		for scene in roster:
			var body = scene.instantiate()
			for key in ["BootL","BootR","Helm","Cuirass","Cape","SwordArm","OffArm"]:
				dump_mesh(file,body.find_child(key,true,false))
			body.free()

func record(name):
	if dest == "": return
	var data = {"actors":[], "strokes":app.fx.snapshot(), "width":app.frame_width,
		"center":[app.focus.x,app.focus.y],"time":app.game.elapsed,"orbit":app.orbit, "clock":app.clock,
		"view":[app.fx.center.x*2,app.fx.center.y*2]}
	for u in app.game.units:
		var figure = app.figures[u.id]
		if not figure.visible: continue
		var pose = {}
		for key in figure.parts:
			var t = figure.parts[key].global_transform
			var rows = []
			for i in 3:
				rows.append([t.basis.x[i],t.basis.y[i],t.basis.z[i],t.origin[i]])
			pose[key] = rows
		data.actors.append({"team":u.side, "role":u.role, "pose":pose})
	var file = FileAccess.open(dest.path_join(name+".json"),FileAccess.WRITE)
	file.store_string(JSON.stringify(data))
	print("Frame ",name," at ",data.time," s • ",data.view," • width ",data.width," • ",data.strokes.size()," strokes")

func check_layout(group):
	var bounds = Rect2(Vector2.ZERO,group.size)
	for child in group.get_children():
		if child is Control:
			check(bounds.grow(2).encloses(child.get_rect()), "UI overflow "+child.text+" "+str(child.get_rect())+" in "+str(bounds))

func push(button):
	check(not button.disabled,button.text+" enabled")
	button.pressed.emit()

func click_at(button):
	var mouse = InputEventMouseButton.new()
	mouse.button_index = MOUSE_BUTTON_LEFT
	mouse.position = button.get_global_rect().get_center()
	mouse.pressed = true
	app.get_viewport().push_input(mouse,true)
	mouse.pressed = false
	app.get_viewport().push_input(mouse,true)

func run(main):
	app = main
	app.set_process(false)
	app.get_window().size = Vector2i(1280,720)
	await get_tree().process_frame
	print("View ",app.get_window().size," ",app.get_viewport().get_visible_rect())
	for arg in OS.get_cmdline_user_args():
		if arg == "--sequence": sequence = true
		if arg.begins_with("--preview-dir="): dest=arg.trim_prefix("--preview-dir=")
	var h = app.hud
	var g = app.game
	for panel in [h.editor,h.commands,h.header,h.finished,h.feed]: check_layout(panel)
	check(not h.editor.get_rect().intersects(h.commands.get_rect()), "landscape controls")
	for screen in [Vector2i(540,960), Vector2i(1600,900), Vector2i(1024,768), Vector2i(1280,720)]:
		app.get_window().size = screen
		await get_tree().process_frame
		app.frame_camera(1)
		check(not h.editor.get_rect().intersects(h.commands.get_rect()),"UI for "+str(screen))
		for panel in [h.header,h.editor,h.commands]:
			check(app.get_viewport().get_visible_rect().encloses(panel.get_rect()),"visible panels in "+str(screen))
		for u in g.units:
			var point = app.fx.screen(u.pos,.51)
			check(app.get_viewport().get_visible_rect().has_point(point),"troops in frame")
			check(not h.editor.get_rect().has_point(point),"troop covered by roster")
			check(not h.commands.get_rect().has_point(point),"troop covered by commands")
		print("Layout ",screen," editor ",h.editor.get_rect()," controls ",h.commands.get_rect())
	check(g.units.size()==24 and h.editor.visible, "deployment")
	for roster in app.models:
		for scene in roster:
			var model = scene.instantiate()
			var pieces = model.find_children("*","MeshInstance3D",true,false)
			check(pieces.size()==7,"GLB rig")
			for piece in pieces:
				var mat = piece.mesh.surface_get_material(0)
				check(mat.vertex_color_use_as_albedo, "paint "+str(mat))
			model.free()
	click_at(h.plus[0][3])
	check(app.teams[0][3]==3 and g.units.size()==25 and g.alive[0]==13,"increase dawn mages")
	push(h.minus[1][5])
	check(app.teams[1][5]==0 and h.minus[1][5].disabled and g.units.size()==24,"remove dusk rogue")
	click_at(h.start)
	check(app.started and not h.editor.visible,"start")
	for i in 15: app.advance(.05)
	push(h.start)
	var stopped = g.elapsed
	var initial = app.detailed
	click_at(h.mode)
	check(initial != app.detailed, "mode button")
	push(h.mode)
	check(initial == app.detailed and g.elapsed == stopped and app.hold, "mode changes preserve simulation")
	app.advance(.12)
	check(app.hold and is_equal_approx(stopped,g.elapsed),"pause")
	push(h.start)
	push(h.speed)
	app.advance(.1)
	check(g.elapsed>=stopped+.18 and app.rate==2.0,"resume at 2x")
	push(h.reset)
	check(not app.started and g.impacts.is_empty() and g.effects.is_empty() and app.total(0)==13,"reset keeps custom squad")
	push(h.reset)
	check(app.teams==app.Battle.DEFAULT,"restore defaults")
	push(h.speed)
	push(h.speed)
	check(app.rate==1.0,"speed")
	push(h.clip)
	check(not h.visible and app.fx.film,"cinema")
	app.frame_camera(1)
	var sample = Vector3(3.2,.6,1.8)
	var model_coord = app.cam.unproject_position(sample)
	var drawn = app.fx.screen(Vector2(3.2,1.8),.6)
	print("Projection: ",model_coord," / ",drawn)
	check(model_coord.distance_to(drawn)<.12,"projection agreement")
	var was_detailed = app.detailed
	if was_detailed:
		check(app.grove.get_child_count()==11 and app.backdrop==null,"real geometry")
		check(app.sun.shadow_enabled and app.grove.triangles > 500000,"shadows and set")
		print("Stage ",app.grove.vertices," vertices ",app.grove.triangles," triangles")
		dump_scene()
		app.rotate_stage(2)
		app.frame_camera(1)
		check(absf(rad_to_deg(app.orbit)-12.0)<.01,"right orbit stop")
		check(app.cam.unproject_position(sample).distance_to(app.fx.screen(Vector2(3.2,1.8),.6))<.12,"turned projection")
		record("orbit")
		app.rotate_stage(-4)
		app.zoom=1.42
		app.frame_camera(1)
		check(absf(rad_to_deg(app.orbit)+12.0)<.01,"left orbit stop")
		check(app.cam.unproject_position(sample).distance_to(app.fx.screen(Vector2(3.2,1.8),.6))<.12,"zoomed projection")
		record("close")
		app.zoom = 1
		app.aim = 0
		app.frame_camera(1)
	else:
		check(app.grove==null and is_instance_valid(app.backdrop) and not app.sun.shadow_enabled,"lightweight scene")
	record("deploy")
	app.toggle()
	var start = Time.get_ticks_usec()
	for i in 4800:
		app.advance(1./60.)
		for effect in g.effects:
			seen[effect.kind] = true
		if sequence and i < 420 and i % 2 == 0:
			record("scene_%04d" % (i / 2))
		if dest != "" and i in [162,245,291,321,446,486,578]:
			record("fight"+str(i))
		if g.winner >= 0: break
	print("Battle ",g.elapsed," s, headless CPU ",(Time.get_ticks_usec()-start)/1000.0," ms, winner ",g.winner," alive ",g.alive," casts ",g.casts)
	for kind in ["bastion","wave","rain","meteor","heal","dash","fall","hit","flare"]:
		check(seen.has(kind),"effect "+kind)
	check(h.recent[0] != "" and h.recent[1] != "","skill labels")
	check(g.winner>=0 and g.casts.min()>0 and g.healed.min()>0 and g.blocked.min()>0,"combat")
	for i in 16: app.advance(.1)
	app.toggle_film()
	check(h.visible and h.finished.visible,"winner")
	push(h.start)
	check(app.started and g.elapsed==0 and g.winner<0,"rematch")
	push(h.reset)
	check(not app.started and not app.hold and h.editor.visible and g.elapsed==0 and g.effects.is_empty(),"fresh setup")
	var event = InputEventKey.new()
	event.pressed = true
	event.keycode = KEY_SPACE
	app.get_viewport().push_input(event,true)
	check(app.started, "Space input")
	event.keycode = KEY_C
	app.get_viewport().push_input(event,true)
	check(app.film,"C input")
	event.keycode = KEY_R
	app.get_viewport().push_input(event,true)
	check(not app.film and not app.started,"R input")
	if "--stress" in OS.get_cmdline_user_args():
		app.teams = [[3,3,3,3,3,3],[3,3,3,3,3,3]]
		app.deploy()
		app.toggle()
		var t0 = Time.get_ticks_usec()
		for frame in 4600:
			app.advance(1./60.)
			if g.winner >= 0: break
		print("STRESS 18v18 ",g.elapsed,"s CPU ", (Time.get_ticks_usec()-t0)/1000., "ms, casts ",g.casts," winner ",g.winner)
		check(g.units.size()==36 and g.winner >= 0 and g.casts.min()>0,"18v18")
		app.reset()
	print("SMOKE ", "FAILED" if failed else "PASSED")
	get_tree().quit(1 if failed else 0)
