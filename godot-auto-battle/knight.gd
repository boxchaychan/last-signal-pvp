extends Node3D
## Rigid animation of the seven pivots authored in Blender.
const Battle = preload("res://battle.gd")
const CONTACT = preload("res://shaders/contact.gdshader")
var body: Node3D
var shade: MeshInstance3D
var parts = {}
var scale_factor = .628
var tint: StandardMaterial3D

func build(scene, soldier, shadow_mesh):
	shade = MeshInstance3D.new()
	shade.mesh = shadow_mesh
	shade.position = Vector3(.29,.006,.16)
	shade.rotation.x = -PI/2
	shade.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(shade)
	body = scene.instantiate()
	add_child(body)
	for part in body.find_children("*","MeshInstance3D",true,false):
		parts[String(part.name)] = part
	assert(parts.size() == 7)
	tint = StandardMaterial3D.new()
	tint.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	tint.blend_mode = BaseMaterial3D.BLEND_MODE_ADD
	tint.albedo_color = Color(1.0,.79,.58,.0)
	for part in parts.values():
		part.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	scale_factor *= [1.06,1.0,.95,1.0,.96,.94][soldier.role]
	pose(soldier,0.0,1.0)

func set_shadows(enabled):
	for part in parts.values():
		part.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON if enabled else GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	# A smaller grounding shadow keeps the boots readable on grass and stones.
	shade.mesh.size = Vector2(1.17,.97) if enabled else Vector2(1.93,1.53)
	shade.position = Vector3(.15,.067,.09) if enabled else Vector3(.29,.006,.16)

static func contact_mesh():
	var mesh = QuadMesh.new()
	mesh.size = Vector2(1.93,1.53)
	var material = ShaderMaterial.new()
	material.shader = CONTACT
	mesh.material = material
	return mesh

func pose(s, clock, dt):
	visible = s.down < 1.07
	if not visible: return
	position = Vector3(s.pos.x,.03,s.pos.y)
	var facing = atan2(s.face.x,s.face.y + absf(s.face.x)*.26)
	var step = sin(s.walk) if s.moving else 0.0
	var idle = sin(clock*3.88 + 1.37*s.id)
	var swing = sin(PI*clampf(s.swing/.43,0,1))
	var power = sin(PI*clampf(s.skill/.57,0,1))
	var wince = s.stagger/.148
	var fall = smoothstep(.0,.49,s.down)
	var shrink = 1.0 - smoothstep(.58,1.07,s.down)
	var side = 1.0 if s.side == 0 else -1.0
	var lean = .095 if s.moving else 0.0
	body.scale = Vector3.ONE * scale_factor * maxf(.001, shrink)
	shade.scale = Vector3.ONE * maxf(.001,shrink)
	body.position.y = .018 * idle + absf(step)*.094 + fall*.23
	body.position.y += power * (.31 if s.role == Battle.MAGE else .095)
	body.rotation.y = lerp_angle(body.rotation.y,facing,minf(1,dt*16))
	body.rotation.x = lean + .18*swing - .25*wince - 1.51*fall
	body.rotation.z = step*.063 + side*(swing*.12 + fall*.17)
	parts.BootL.rotation.x = step*.74
	parts.BootR.rotation.x = -step*.74
	parts.Cape.rotation.x = -.085*idle - lean*3.2 - absf(step)*.19 - power*.28
	parts.Helm.rotation.x = -.21 + idle*.033 - wince*.14 + swing*.091
	parts.Helm.rotation.y = side*swing*.13
	parts.SwordArm.rotation.x = -step*.32 + swing*.95 - power*1.12
	parts.OffArm.rotation.x = step*.32 - swing*.45
	parts.SwordArm.rotation.y = side*.24
	parts.OffArm.rotation.y = 0
	match s.role:
		Battle.WARDEN:
			parts.OffArm.rotation.x = step*.4 + swing*1.03
			parts.SwordArm.rotation.x = -power*.89 - .14
		Battle.BLADE:
			parts.SwordArm.rotation.y += side*(swing*1.15 - power*1.63)
		Battle.ARCHER:
			parts.SwordArm.rotation.x = -.31 - power*.78
			parts.OffArm.rotation.y = side*.9*swing
		Battle.MAGE, Battle.SAGE:
			parts.SwordArm.rotation.x = -.25 + swing*.52 - power*.83
			parts.OffArm.rotation.x -= power*.85
		Battle.SWIFT:
			parts.OffArm.rotation.x = .41*step - .89*swing
			body.rotation.z += .27*power*side
			body.rotation.x += .6 if s.dash > 0 else 0.0
	# Keep overlays completely absent between hits.
	if wince > 0 or parts.Helm.material_overlay != null:
		tint.albedo_color.a = wince*.65
		for piece in parts.values():
			piece.material_overlay = tint if wince > .02 else null
