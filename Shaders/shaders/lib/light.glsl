// Turns a surface colour and the game's light levels into light.
float skyCurve(float l) { return l * l * (0.35 + 0.65 * l); }
vec3 torchLight(float l) {
    float a = l * l * l * 0.85 + l * l * 0.10 + 0.75 * pow(l, 14.0);
    return mix(vec3(1.0, 0.36, 0.10), vec3(1.0, 0.62, 0.30), l) * a * 1.35 * TORCH_POWER;
}
vec3 baseLight() {
    vec3 c = vec3(0.0060, 0.0064, 0.0056) * CAVE_LIGHT * (0.5 + screenBrightness);
    c += ambientLight * 0.55 * mix(vec3(1.0), toLinear(fogColor) / (luma(toLinear(fogColor)) + 0.05), 0.45);
#ifndef WASTELAND
    c += hasSkylight ? vec3(0.0) : vec3(0.050) + fogTint() * 1.6;
#endif
    c += nightVision * vec3(0.30, 0.36, 0.28);
    return c * (1.0 - 0.7 * max(darknessFactor, blindness));
}
vec3 lit(vec3 albedo, vec3 n, vec2 lm, float shadow, float ao, float kind, float glow, Light l) {
    if (kind == M_MOB) lm.x = min(lm.x, 0.84); // a torch in the hand must not burn out the one who holds it
    float ndl = dot(n, l.dir), sk = skyCurve(lm.y);
    float direct = max(ndl, 0.0);
    if (kind == M_PLANT) direct = 0.35 + 0.45 * abs(ndl);
    vec3 c = l.direct * direct * shadow * smoothstep(0.0, 0.35, lm.y);
    float hemi = 0.72 + 0.28 * n.y; // the ground gives a little light back
    c += (l.sky * hemi + l.direct * 0.055 * (1.0 - 0.6 * n.y)) * sk * ao;
    c += torchLight(lm.x) * mix(ao, 1.0, 0.35 + 0.65 * lm.x * lm.x) * (0.86 + 0.14 * n.y) * mix(1.0, 0.55, sk * dayAmount(sunDir().y));
    c += baseLight() * ao * (0.8 + 0.2 * n.y);
    // a lamp keeps its own colour instead of burning out to white
    float g = sat(glow * 1.4) * min(GLOW, 1.0); vec3 own = albedo * albedo / (luma(albedo) + 0.02) * 0.65 + albedo * 0.35;
    return albedo * c * (1.0 - 0.72 * g) + own * glow * 2.1 * GLOW;
}
