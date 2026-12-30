extends Node3D
## The detailed mode has no background image. All geometry uses a shared
## vertex-paint shader, with a separate tessellated water surface at y=-0.68.
const COUNT = 10
const LAYER = 2
const SHADER = preload("res://shaders/grove.gdshader")
var surface = ShaderMaterial.new()
var triangles = 0
var vertices = 0

func build():
	surface.shader = SHADER
	for i in COUNT:
		var tile = load("res://models/grove/grove_%02d.res" % i) as ArrayMesh
		if tile == null or tile.get_surface_count() != 1: return false
		triangles += tile.surface_get_array_index_len(0) / 3
		vertices += tile.surface_get_array_len(0)
		var patch = MeshInstance3D.new()
		patch.name = "Grove%02d" % i
		patch.mesh = tile
		patch.layers = LAYER
		patch.material_override = surface
		patch.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_DOUBLE_SIDED
		patch.extra_cull_margin = .12
		add_child(patch)
	var river = MeshInstance3D.new()
	var plane = PlaneMesh.new()
	plane.size = Vector2(58,58)
	plane.subdivide_width = 80
	plane.subdivide_depth = 80
	var arrays = plane.get_mesh_arrays()
	var pigments = PackedColorArray()
	pigments.resize(arrays[Mesh.ARRAY_VERTEX].size())
	pigments.fill(Color8(18,187,204,5))
	arrays[Mesh.ARRAY_COLOR] = pigments
	var water_mesh = ArrayMesh.new()
	water_mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES,arrays)
	river.mesh = water_mesh
	river.name = "Brook"
	river.position.y = -.68
	river.layers = LAYER
	river.material_override = surface
	river.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	river.extra_cull_margin = .08
	triangles += water_mesh.surface_get_array_index_len(0) / 3
	vertices += water_mesh.surface_get_array_len(0)
	add_child(river)
	return true

func update_water(seconds):
	surface.set_shader_parameter("clock",seconds)
