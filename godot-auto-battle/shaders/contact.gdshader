shader_type spatial;
render_mode unshaded, cull_disabled, depth_draw_never;
void fragment() {
	vec2 p = (UV-.5) * vec2(2.44, 2.06);
	float contact = 1.0 - smoothstep(.05, .49, length(p + vec2(.39,.21)));
	float body_shadow = 1.0 - smoothstep(.48, .92, length(vec2(p.x, (p.y-p.x*.53)*1.56)));
	ALBEDO = vec3(.022,.053,.096);
	ALPHA = max(contact*.65,body_shadow*.39);
}
