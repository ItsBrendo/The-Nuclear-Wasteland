uniform sampler2DShadow shadowtex0;
const bool shadowHardwareFiltering0 = true;

vec3 bendShadow(vec3 p) { // more detail close to the player
    float f = 0.12 + 0.88 * length(p.xy); return vec3(p.xy / f, p.z * 0.25);
}
vec3 shadowCoord(vec3 world) {
    vec3 p = (shadowProjection * (shadowModelView * vec4(world, 1.0))).xyz; return p;
}
float shadowOne(vec3 world) {
#ifdef SHADOWS
    vec3 p = shadowCoord(world); float r = length(p.xy); if (r > 0.97) return 1.0;
    vec3 b = bendShadow(p) * 0.5 + 0.5; return texture(shadowtex0, vec3(b.xy, b.z - 0.0004));
#else
    return 1.0;
#endif
}
float shadowSoft(vec3 world, vec3 n, float ndl, float noise, float soft) {
#ifdef SHADOWS
    vec3 q = shadowCoord(world); float r = length(q.xy); if (r > 0.98) return 1.0;
    float texel = (0.12 + 0.88 * r) * 2.0 * shadowDistance / float(shadowMapResolution);
    vec3 p = shadowCoord(world + n * texel * (1.2 + 1.8 * (1.0 - ndl)));
    float s = 0.0, a = noise * 2.0 * PI, w = soft / shadowDistance;
    for (int i = 0; i < SHADOW_SAMPLES; i++) {
        float k = sqrt((float(i) + 0.5) / float(SHADOW_SAMPLES)), t = a + float(i) * 2.399963;
        vec3 b = bendShadow(p + vec3(cos(t), sin(t), 0.0) * k * max(w, texel * 0.9 / shadowDistance)) * 0.5 + 0.5;
        s += texture(shadowtex0, vec3(b.xy, b.z - 0.00025));
    }
    return mix(s / float(SHADOW_SAMPLES), 1.0, smoothstep(0.88, 0.98, r));
#else
    return 1.0;
#endif
}
