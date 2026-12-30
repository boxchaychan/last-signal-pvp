shader_type spatial;
render_mode unshaded, cull_disabled, fog_disabled;
uniform sampler2D garden : source_color, filter_linear_mipmap, repeat_disable;
uniform float water_clock = 0.0;

void fragment() {
	vec2 uv = UV;
	vec3 base = texture(garden, uv).rgb;
	float aqua = smoothstep(.12, .41, min(base.g,base.b)-base.r);
	float x = abs(uv.x - .5);
	float falls = step(.081, x) * step(x, .176) * step(.115, uv.y) * step(uv.y,.319);
	float river = smoothstep(.66,.71,uv.y) + smoothstep(.30,.36,x);
	float wave = sin(uv.y*396.0+water_clock*2.4+uv.x*29.0);
	uv.x += .0016 * aqua * wave * clamp(river,0.,1.);
	uv.y += .0010 * aqua * sin(uv.x*184.+water_clock*2.0);
	uv.y += .0028 * falls * aqua * sin(uv.y*143. - water_clock*8. + uv.x*52.);
	vec3 tint = texture(garden,uv).rgb;
	tint += vec3(.14,.19,.19)*aqua*falls*pow(max(0.,sin(uv.y*87.-water_clock*6.+uv.x*235.)),6.);
	vec2 v = (UV-.5) * vec2(1.95,2.04);
	tint *= 1.0 - smoothstep(.40,1.17,dot(v,v)) * .28;
	ALBEDO = tint;
}
