shader_type spatial;
render_mode cull_disabled, ambient_light_disabled, specular_disabled;

// RGB stores sRGB vertex paint with baked skylight occlusion.
// Alpha is a material ID shared with source/terrain.py, never transparency.
uniform float clock = 0.0;
varying vec3 garden_pos;
varying vec4 paint;

float hash21(vec2 p) {
	vec3 p3 = fract(vec3(p.xyx) * 0.1031);
	p3 += dot(p3,p3.yzx + 33.33);
	return fract((p3.x + p3.y) * p3.z);
}

float clouds(vec2 p) {
	vec2 cell = floor(p);
	vec2 f = fract(p);
	f = f*f*(3.0-2.0*f);
	float a = mix(hash21(cell), hash21(cell+vec2(1.0,0.0)), f.x);
	float b = mix(hash21(cell+vec2(0.0,1.0)), hash21(cell+vec2(1.0,1.0)), f.x);
	return mix(a,b,f.y);
}

vec3 sway(vec3 p, float id, float t) {
	if (id == 10.0) {
		float breeze = sin(1.36*t + p.z*0.97 + 1.7*sin(p.x*0.76+t*0.65));
		p.x += breeze * clamp(0.011 + p.y*0.007, 0.006, 0.066);
		p.z += 0.016*cos(t*1.71 + p.x*1.83);
	} else if (id == 5.0) {
		p.y += 0.015*sin(2.8*p.x + t*1.8) + 0.012*cos(3.1*p.z - t*2.1);
	} else if (id == 7.0) {
		p.y += 0.033*sin(t*3.62 + p.x*11.0 + p.z*1.2);
	}
	return p;
}

vec3 palette(vec3 albedo, vec3 p, float id, float t) {
	vec2 uv = p.xz;
	if (id == 1.0 || id == 2.0) {
		float large = clouds(uv*0.37) * 0.6 + clouds(uv*0.95)*0.4;
		vec3 grass = mix(vec3(0.35,0.61,0.31),vec3(0.76,0.83,0.37),large);
		float dots = clouds(uv*16.0);
		albedo = (id == 1.0 ? grass : albedo * (large*0.5 + 0.76)) * (0.94 + dots*0.12);
	} else if (id == 3.0 || id == 4.0) {
		float stain = clouds((uv+p.yy)*1.49)*0.7 + clouds(uv*12.0)*0.3;
		albedo = mix(albedo*vec3(0.72,0.82,0.76), albedo*1.16, stain);
	} else if (id == 5.0) {
		vec2 flow = uv*vec2(0.95,1.72);
		float ripples = clouds(flow+vec2(t*0.17,-t*0.34));
		float surface = 0.62*clouds(uv*0.52) + 0.38*ripples;
		albedo = mix(vec3(0.024,0.35,0.58),vec3(0.17,0.95,0.86),surface);
		float crest = sin(uv.y*28.0 + 3.5*t + 13.0*ripples);
		albedo += vec3(0.40,0.46,0.35)*smoothstep(0.92,1.0,crest)*smoothstep(0.56,0.87,ripples);
	} else if (id == 6.0) {
		float stream = sin(p.y*10.0 + t*8.65 + 6.28*clouds(vec2(p.x*5.0,p.y*0.8+t*1.27)));
		albedo = mix(albedo,vec3(0.86,1.0,1.0),0.57*smoothstep(0.60,1.0,stream));
	}
	// Restrain saturation at the top of sunlit canopies.
	if (id == 10.0) albedo = mix(albedo, vec3(1.0,0.96,0.80), smoothstep(1.5,5.1,p.y)*0.09);
	// Frame the diorama while leaving the combat surface unobscured.
	vec2 edges = vec2(uv.x/18.0,(uv.y*0.682-p.y*0.731)/12.0);
	return albedo*(1.0-smoothstep(0.43,1.21,dot(edges,edges))*0.17);
}

vec3 sky_fill(float id, float upness) {
	vec3 fill = vec3(0.49,0.55,0.68) + upness*0.058;
	if (id == 10.0) fill += vec3(0.12,0.10,0.09);
	if (id == 5.0 || id == 6.0) fill += vec3(0.12,0.15,0.15);
	if (id == 7.0 || id == 9.0) fill += vec3(0.39,0.35,0.26);
	if (id == 8.0) fill += vec3(1.5,1.22,0.81);
	return fill;
}

vec3 sun_key(float incidence, float visibility) {
	return vec3(0.725,0.66,0.51)*max(incidence,0.0)*visibility;
}

void vertex() {
	paint = COLOR;
	VERTEX = sway(VERTEX, round(COLOR.a*255.0), clock);
	garden_pos = (MODEL_MATRIX * vec4(VERTEX,1.0)).xyz;
}

void fragment() {
	float id = round(paint.a*255.0);
	vec3 c = palette(paint.rgb, garden_pos, id, clock);
	vec3 facet = normalize(cross(dFdx(VERTEX),dFdy(VERTEX)));
	NORMAL = facet.z < 0.0 ? -facet : facet;
	float upness = max(0.0, (mat3(INV_VIEW_MATRIX)*NORMAL).y);
	ALBEDO = OUTPUT_IS_SRGB ? c : pow(c,vec3(2.2));
	EMISSION = ALBEDO * sky_fill(id,upness);
}

void light() {
	DIFFUSE_LIGHT += sun_key(dot(NORMAL,LIGHT),ATTENUATION);
}
