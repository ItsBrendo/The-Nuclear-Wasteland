// Reflections, then the air on top.
#include "/lib/common.glsl"
#include "/lib/sky.glsl"
#ifdef VSH
flat out vec3 direct, skyl, ldir, sdir; out vec2 uv;
void main() { uv = gl_MultiTexCoord0.xy; Light l = sceneLight(); direct = l.direct; skyl = l.sky; ldir = l.dir; sdir = sunDir(); gl_Position = vec4(gl_Vertex.xy * 2.0 - 1.0, 0.0, 1.0); }
#else
uniform sampler2D colortex0, colortex1, colortex3, depthtex0, depthtex1;
in vec2 uv; flat in vec3 direct, skyl, ldir, sdir;
/* RENDERTARGETS: 0 */
layout(location = 0) out vec4 color;

float ripple(vec2 p) { // rings where drops land
    vec2 i = floor(p), f = fract(p) - 0.5; float h = hash21(i), t = fract(frameTimeCounter * 1.3 + h * 7.0), r = length(f + (vec2(hash21(i + 3.0), hash21(i + 9.0)) - 0.5) * 0.4);
    return sin((r - t * 0.45) * 42.0) * smoothstep(0.09, 0.0, abs(r - t * 0.45)) * (1.0 - t);
}
vec4 trace(vec3 v, vec3 r, float noise) {
#ifdef REFLECTIONS
    float len = 0.35, t = len * noise;
    for (int i = 0; i < REFLECTION_STEPS; i++) {
        t += len; len *= 1.38; vec3 q = v + r * t; if (q.z > -0.1) break;
        vec4 c = gbufferProjection * vec4(q, 1.0); vec2 s = c.xy / c.w * 0.5 + 0.5; if (s != clamp(s, 0.0, 1.0)) break;
        float d = texture(depthtex1, s).r; if (d < 0.56) continue; float hz = viewFromDepth(s, d).z;
        if (q.z < hz && hz - q.z < len * 1.4 + 0.3) {
            float a = t - len / 1.38, b = t;
            for (int j = 0; j < 4; j++) { float m = (a + b) * 0.5; vec3 g = v + r * m; vec4 e = gbufferProjection * vec4(g, 1.0); vec2 u = e.xy / e.w * 0.5 + 0.5; if (g.z < viewFromDepth(u, texture(depthtex1, u).r).z) b = m; else a = m; s = u; }
            if (texture(depthtex1, s).r >= 1.0) return vec4(0.0);
            vec2 e = smoothstep(0.0, 0.12, s) * smoothstep(1.0, 0.88, s); float air = 1.0 - blackFog() * sat(length(viewFromDepth(s, texture(depthtex1, s).r)) / max(fogEnd, 1.0)); return vec4(texture(colortex0, s).rgb * air, e.x * e.y); // the black fog hides lights in reflections too
        }
    }
#endif
    return vec4(0.0);
}
vec4 airAt(float z) { // half-size air without leaking over edges
    vec2 px = 2.0 / vec2(viewWidth, viewHeight); float dz = viewFromDepth(uv, z).z; vec4 s = vec4(0.0); float w = 0.0;
    for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) {
        vec2 q = uv + vec2(x, y) * px; float e = viewFromDepth(q, texture(depthtex0, q).r).z;
        float k = 1.0 / (0.02 + abs(dz - e) / max(-dz, 0.5)) * (x == 0 && y == 0 ? 1.6 : 1.0); s += texture(colortex3, q) * k; w += k;
    }
    return s / w;
}
void main() {
    float z = texture(depthtex0, uv).r; color = texture(colortex0, uv); vec3 v = viewFromDepth(uv, z);
    if (z < 1.0) {
        vec4 data = texture(colortex1, uv); vec2 ks = unpack2(data.b), lm = unpack2(data.g); float kind = floor(ks.x * 16.0 + 0.5), shine = ks.y;
        if (kind == M_GLASS && isEyeInWater == 0) { // the air is measured to the glass, so add what lies behind it
            float z1 = texture(depthtex1, uv).r, a = length(v), b = length(viewFromDepth(uv, z1)), f = 0.0; vec3 far1 = vec3(0.0020, 0.0023, 0.0027);
            if (z1 > z) {
#ifdef WASTELAND
                float e = max(fogEnd, 1.0), k = blackFog(); f = 1.0 - (1.0 - k * (z1 >= 1.0 ? 1.0 : sat(b / e))) / max(1.0 - k * sat(a / e), 0.02);
#else
                if (z1 < 1.0) { f = 1.0 - (1.0 - fogAmount(b)) / max(1.0 - fogAmount(a), 0.02); far1 = fogTint(); }
#endif
                #ifdef WASTELAND
                color.rgb = mix(color.rgb, far1, sat(f) * (1.0 - smoothstep(0.75, 0.98, data.a))); // tinted glass too, or a lamp behind it gives the way
#else
                color.rgb = mix(color.rgb, far1, sat(f) * (1.0 - data.a));
#endif
            }
        }
        if (shine > 0.02 && kind != M_DONE && kind != M_HAND) {
            vec3 n = unpackNormal(unpack2(data.r)), p = toWorld(v), d = normalize(p);
            if (rainStrength > 0.05 && n.y > 0.8 && lm.y > 0.9) { vec2 w = (p.xz + cameraPosition.xz) * 2.2; float a = ripple(w) + ripple(w * 1.7 + 5.3), fade = smoothstep(34.0, 6.0, length(p)) * rainStrength; n = normalize(n + vec3(a, 0.0, ripple(w + 0.13) - a) * 0.10 * fade); }
            vec3 r = reflect(d, n); if (r.y < 0.0 && n.y > 0.5) r.y = -r.y * 0.3;
            float f = 0.03 + 0.97 * pow(1.0 - sat(dot(-d, n)), 5.0); if (kind == M_SOLID) f = mix(0.05 + 0.13 * sat(rainStrength + wetness * 0.5) * step(0.6, shine), 1.0, f) * shine; else if (kind == M_GLASS) f *= 0.55;
            if (isEyeInWater == 1) f *= 0.3;
            vec3 env = skyFull(r, sdir, false) * (lm.y * lm.y * lm.y);
            vec4 hit = trace(v, mat3(gbufferModelView) * r, dither(gl_FragCoord.xy));
            env = mix(env, min(hit.rgb, vec3(6.0)), hit.a);
            env += direct * (kind == M_WATER || kind == M_SOLID ? 1.0 : 0.6) * pow(sat(dot(r, ldir)), 260.0) * 5.0 * smoothstep(0.85, 1.0, lm.y);
            color.rgb = mix(color.rgb, env, sat(f));
        }
    }
    float len = length(v);
    if (isEyeInWater == 1) {
        vec3 w = mix(toLinear(fogColor), vec3(0.030, 0.045, 0.014), 0.6) * (0.10 + luma(skyl) * 4.0) * (float(eyeBrightnessSmooth.y) / 240.0 * 0.9 + 0.1);
#ifndef WASTELAND
        w = toLinear(fogColor) * 0.6;
#endif
        float f = max(1.0 - exp(-len * 0.075), sq(fogAmount(len))); color.rgb = mix(color.rgb, w, z >= 1.0 ? 1.0 : f);
    } else if (isEyeInWater > 1) color.rgb = mix(color.rgb, toLinear(fogColor) * (isEyeInWater == 2 ? 2.0 : 1.0), fogAmount(len));
    else { vec4 a = airAt(z); color.rgb = color.rgb * a.a + a.rgb; }
#ifdef ASH
#ifdef WASTELAND
    // ash drifting past, three layers deep
    if (isEyeInWater == 0 && eyeBrightnessSmooth.y > 60) {
        vec3 d = normalize(toWorld(v)); float open = smoothstep(60.0, 200.0, float(eyeBrightnessSmooth.y)); 
        for (int i = 0; i < 3; i++) {
            float dist = 2.6 + float(i) * 2.7; if (dist > len) break;
            vec3 a = (d * dist + cameraPosition) * 1.15 + vec3(0.55, -0.22 + 0.06 * float(i), 0.3) * -frameTimeCounter * (0.8 + rainStrength) + sin(frameTimeCounter * 0.6 + float(i) * 2.0) * 0.15;
            vec3 id = floor(a), g = fract(a) - 0.5; vec3 o = vec3(hash31(id), hash31(id + 11.0), hash31(id + 23.0)) - 0.5;
            float q = length(cross(g - o * 0.6, d)) / 1.15, s = smoothstep(0.012, 0.004, q) * step(0.80, hash31(id + 41.0)) * step(abs(dot(g - o * 0.6, d)), 0.5);
            color.rgb = mix(color.rgb, (skyl * 0.9 + direct * 0.25) * 0.9, s * 0.65 * open * (1.0 - blackFog()) * (1.0 - 0.8 * rainStrength));
        }
    }
#endif
#endif
    color.rgb *= 1.0 - 0.92 * max(blindness, darknessFactor) * (1.0 - blackFog()) * smoothstep(2.0, 9.0, len);
    color = vec4(max(color.rgb, 0.0), 1.0);
}
#endif
