// Sky, sun and light colours. All colours are linear.
float dayAmount(float h) { return smoothstep(-0.10, 0.22, h); }
float duskAmount(float h) { return exp(-sq((h - 0.03) / 0.17)); }

#ifdef WASTELAND
vec3 sunColor(float h) {
    vec3 c = mix(vec3(1.9, 0.62, 0.16), vec3(2.75, 1.82, 0.88), smoothstep(0.0, 0.45, h)) * smoothstep(-0.03, 0.09, h) * SUN_POWER;
    c = mix(c, vec3(luma(c)) * vec3(0.42, 0.55, 0.12) * 0.25, rainStrength);
    return c;
}
vec3 moonColor(float h) { return vec3(0.150, 0.195, 0.175) * NIGHT_LIGHT * smoothstep(-0.03, 0.12, h) * (1.0 - 0.75 * rainStrength); }

vec3 skyBase(float up, float h) { // without sun glow
    float day = dayAmount(h), dusk = duskAmount(h) * (1.0 - rainStrength * 0.8);
    float k = exp(-max(up, 0.0) * 4.2);
    vec3 hor = mix(vec3(0.0115, 0.0165, 0.0120) * NIGHT_LIGHT, vec3(0.545, 0.385, 0.082), day);
    vec3 zen = mix(vec3(0.0030, 0.0050, 0.0055) * NIGHT_LIGHT, vec3(0.135, 0.118, 0.048), day);
    hor = mix(hor, vec3(0.78, 0.235, 0.050) * (0.15 + 0.85 * day), dusk * 0.85);
    zen = mix(zen, vec3(0.115, 0.080, 0.074) * (0.2 + 0.8 * day), dusk * 0.7);
    // acid storm
    float s = rainStrength; vec3 lit = vec3(0.035 + 0.965 * day);
    hor = mix(hor, vec3(0.118, 0.158, 0.017) * lit, s * 0.92); zen = mix(zen, vec3(0.017, 0.024, 0.006) * lit, s * 0.95);
    return mix(zen, hor, k);
}
vec3 skyAmbient(float h) { return mix(skyBase(0.55, h), skyBase(0.05, h), 0.35) * (1.0 + 1.6 * rainStrength) + vec3(0.0190, 0.0245, 0.0240) * NIGHT_LIGHT * (1.0 - dayAmount(h)); }

float smogShape(vec2 p) { return fbm(p + frameTimeCounter * vec2(0.011, 0.004), 5); }

vec3 skyFull(vec3 d, vec3 s, bool detail) {
    float h = s.y, up = d.y, mu = dot(d, s);
    vec3 c = skyBase(up, h);
    vec3 sc = mix(vec3(1.0, 0.36, 0.075), vec3(1.0, 0.74, 0.36), smoothstep(0.0, 0.4, h)) * smoothstep(-0.16, 0.06, h) * (1.0 - 0.8 * rainStrength);
    c *= mix(vec3(1.0), vec3(0.62, 0.74, 1.18), duskAmount(h) * smoothstep(0.55, -0.7, mu) * 0.75 * (1.0 - rainStrength)); // cooler away from a low sun
    float haze = exp(-max(up, 0.0) * 3.0);
    c += sc * (0.30 * pow(sat(mu * 0.5 + 0.5), 7.0) * haze + 0.65 * pow(sat(mu), 34.0) + 0.8 * pow(sat(mu), 320.0));
    if (!detail) return c;
    float veil = 1.0;
#ifdef SMOG
    if (up > 0.015) {
        vec2 p = d.xz / (up + 0.14) * 1.35 + cameraPosition.xz * 0.0006;
        float n = smogShape(p), cover = mix(0.50, 0.33, rainStrength);
        float a = smoothstep(cover, cover + 0.26, n);
        float toSun = smogShape(p + normalize(s.xz + 1e-4) * 0.22);
        float edge = sat(0.5 + (n - toSun) * 3.2);
        vec3 dark = skyBase(0.9, h) * mix(0.42, 0.40, rainStrength);
        vec3 lit = skyBase(0.12, h) * mix(1.15, 0.8, rainStrength) + sc * (0.26 + 0.9 * pow(sat(mu), 5.0));
        float bolt = lightningBoltPosition.w * (0.5 + n);
        vec3 cl = mix(dark, lit, edge * (1.0 - 0.45 * rainStrength)) + vec3(0.55, 0.85, 0.42) * bolt;
        a *= smoothstep(0.015, 0.16, up) * 0.86; veil = 1.0 - a;
        c = mix(c, cl, a);
    }
#endif
    // a square sun, softened by dust
    vec3 e = normalize(cross(s, vec3(0.0, 0.47, 0.88))), f = cross(e, s);
    if (mu > 0.0) {
        float q = max(abs(dot(d, e)), abs(dot(d, f)));
        c += sc * 9.0 * smoothstep(0.062, 0.055, q) * smoothstep(-0.02, 0.02, up) * (0.25 + 0.75 * veil) * SUN_POWER * (1.0 - rainStrength);
    } else {
        float q = max(abs(dot(d, e)), abs(dot(d, f))), night = 1.0 - dayAmount(h);
        float crater = 0.72 + 0.28 * hash21(floor(vec2(dot(d, e), dot(d, f)) / 0.0085) + 40.0);
        float phase = 0.35 + 0.65 * abs(float(moonPhase) - 4.0) / 4.0;
        c += vec3(0.42, 0.52, 0.40) * crater * phase * smoothstep(0.038, 0.035, q) * 1.5 * night * veil * (1.0 - rainStrength) + vec3(0.030, 0.045, 0.032) * pow(sat(-mu), 60.0) * night * (1.0 - rainStrength);
    }
    float night = sq(1.0 - dayAmount(h)) * (1.0 - rainStrength);
    if (night > 0.01 && up > 0.0) {
        vec2 g = d.xz / (up + 0.55) * 95.0, id = floor(g); float r = hash21(id);
        c += vec3(0.75, 0.85, 0.7) * step(0.985, r) * smoothstep(0.20, 0.05, length(fract(g) - 0.5)) * (0.35 + 0.65 * hash21(id + 7.0)) * night * veil * smoothstep(0.05, 0.4, up) * 0.55;
        // the air itself still glows
        if (AURORA > 0.0) {
            float t = frameTimeCounter * 0.02; vec3 g3 = vec3(0.0);
            for (int i = 0; i < 6; i++) {
                float hh = 0.9 + float(i) * 0.13; vec2 p = d.xz / (up + 0.10) * hh * 0.75;
                float w = noise2(p * 1.1 + vec2(t, -t * 0.6)) + 0.35 * noise2(p * 3.1 - t * 1.7);
                float band = exp(-sq((w - 0.70) * 9.0)) * (0.45 + 0.55 * noise2(p * 7.0 + t * 2.0));
                g3 += band * mix(vec3(0.10, 0.62, 0.10), vec3(0.34, 0.50, 0.06), float(i) / 5.0);
            }
            c += g3 / 6.0 * 0.30 * AURORA * night * veil * smoothstep(0.06, 0.35, up);
        }
    }
    return c;
}
#else
// Every other world keeps its own sky; these only colour the light.
vec3 sunColor(float h) { return hasSkylight ? mix(vec3(1.7, 0.95, 0.5), vec3(1.60, 1.50, 1.36), smoothstep(0.0, 0.4, h)) * smoothstep(-0.03, 0.09, h) * SUN_POWER : vec3(0.0); }
vec3 moonColor(float h) { return hasSkylight ? vec3(0.10, 0.13, 0.19) * NIGHT_LIGHT * smoothstep(-0.03, 0.12, h) : vec3(0.0); }
vec3 skyAmbient(float h) {
    float day = dayAmount(h); vec3 c = mix(toLinear(skyColor), vec3(luma(toLinear(skyColor))), 0.5) + 0.10;
    return hasSkylight ? c * (0.10 + 0.75 * day) : vec3(0.0);
}
vec3 skyFull(vec3 d, vec3 s, bool detail) { return toLinear(mix(skyColor, fogColor, exp(-max(d.y, 0.0) * 4.0))); }
#endif

struct Light { vec3 direct, sky, dir; };
Light sceneLight() {
    Light l; vec3 s = sunDir(); l.dir = lightDir();
    l.direct = s.y > -0.02 ? sunColor(s.y) : moonColor(-s.y);
    l.sky = skyAmbient(s.y);
    float b = blackFog(); l.direct *= 1.0 - 0.8 * b; l.sky *= 1.0 - 0.5 * b;
    l.sky += vec3(0.25, 0.38, 0.20) * lightningBoltPosition.w * 2.0;
    return l;
}
