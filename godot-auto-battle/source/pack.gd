extends SceneTree
## Offline conversion: Godot ArrayMesh is the only runtime representation.
func _initialize():
	var folder = OS.get_cmdline_user_args()[0]
	var dest = "res://models/grove"
	DirAccess.make_dir_recursive_absolute(dest)
	for i in 10:
		var key = "grove_%02d" % i
		var source = FileAccess.open(folder.path_join(key+".bin"),FileAccess.READ)
		if source == null:
			push_error("Missing tile "+key)
			quit(1)
			return
		var count = source.get_32()
		var triangles = source.get_32()
		var vertices = source.get_buffer(count*12).to_float32_array()
		var normals = source.get_buffer(count*12).to_float32_array()
		var colors = source.get_buffer(count*4)
		var indices = source.get_buffer(triangles*12).to_int32_array()
		var p = PackedVector3Array()
		var n = PackedVector3Array()
		var c = PackedColorArray()
		p.resize(count)
		n.resize(count)
		c.resize(count)
		for j in count:
			var k = j*3
			var l = j*4
			p[j] = Vector3(vertices[k],vertices[k+1],vertices[k+2])
			n[j] = Vector3(normals[k],normals[k+1],normals[k+2]).normalized()
			if n[j].length_squared()<.01: n[j]=Vector3.UP
			c[j] = Color8(colors[l],colors[l+1],colors[l+2],colors[l+3])
		var mesh = ArrayMesh.new()
		var arrays = []
		arrays.resize(Mesh.ARRAY_MAX)
		arrays[Mesh.ARRAY_VERTEX] = p
		arrays[Mesh.ARRAY_NORMAL] = n
		arrays[Mesh.ARRAY_COLOR] = c
		arrays[Mesh.ARRAY_INDEX] = indices
		mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES,arrays)
		var result = ResourceSaver.save(mesh,dest.path_join(key+".res"),ResourceSaver.FLAG_COMPRESS)
		if result != OK:
			push_error("Packing "+key+" failed")
			quit(1)
			return
		print("Packed ",key," (",triangles," triangles)")
	quit()
