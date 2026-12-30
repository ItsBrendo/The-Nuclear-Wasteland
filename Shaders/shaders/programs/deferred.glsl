// Lights everything solid and draws the sky.
#include "/lib/common.glsl"
#include "/lib/sky.glsl"
#include "/lib/shadow.glsl"
#include "/lib/light.glsl"
#ifdef VSH
flat out vec3 direct, skyl, ldir, sdir; out vec2 uv;
void main() { uv = gl_MultiTexCoord0.xy; Light l = sceneLight(); direct = l.direct; skyl = l.sky; ldir = l.dir; sdir = sunDir(); gl_Position = vec4(gl_Vertex.xy * 2.0 - 1.0, 0.0, 1.0); }
#else
/*
const int colortex0Format = R11F_G11F_B10F;
const int colortex1Format = RGBA16;
const int colortex3Format = RGBA16F;
const int colortex4Format = R11F_G11F_B10F;
*/
uniform sampler2D colortex0, colortex1, depthtex0;
in vec2 uv; flat in vec3 direct, skyl, ldir, sdir;
/* RENDERTARGETS: 0,1 */
layout(location = 0) out vec4 color; layout(location = 1) out vec4 data;

float corners(vec3 v, vec3 nv, float noise) { // darkens creases and gaps
    float s = 0.0, r = clamp(-v.z * 0.12, 0.35, 1.5), a = noise * 2.0 * PI;
    vec2 k = r * vec2(gbufferProjection[0][0], gbufferProjection[1][1]) * 0.5 / max(-v.z, 0.2);
    for (int i = 0; i < AO_SAMPLES; i++) {
        float t = a + float(i) * 2.399963; vec2 q = uv + vec2(cos(t), sin(t)) * k * (float(i) + noise + 0.3) / float(AO_SAMPLES);
        if (q != clamp(q, 0.0, 1.0)) continue;
        vec3 d = viewFromDepth(q, texture(depthtex0, q).r) - v; float l = dot(d, d);
        s += max(dot(nv, d) / sqrt(l + 1e-4) - 0.12, 0.0) * smoothstep(r * r * 2.2, 0.0, l);
    }
    return sq(sat(1.0 - 1.25 * s / float(AO_SAMPLES)));
}

void main() {
    float z = texture(depthtex0, uv).r; vec4 c = texture(colortex0, uv); data = texture(colortex1, uv); color = c;
    vec3 v = viewFromDepth(uv, z), p = toWorld(v);
    if (z >= 1.0) {
#ifdef WASTELAND
        color.rgb = skyFull(normalize(p), sdir, true) * (isEyeInWater == 1 ? 0.3 : 1.0);
#else
        if (hasCeiling) color.rgb = fogTint(); else if (!hasSkylight) color.rgb *= 0.6;
#endif
        data = vec4(0.0); return;
    }
    vec2 ks = unpack2(data.b); float kind = floor(ks.x * 16.0 + 0.5); if (kind == M_DONE) return;
    vec3 n = unpackNormal(unpack2(data.r)); vec2 lm = unpack2(data.g);
    Light l; l.direct = direct; l.sky = skyl; l.dir = ldir; float noise = dither(gl_FragCoord.xy), ao = 1.0;
#ifdef SSAO
    if (kind != M_HAND && -v.z < 90.0) ao = corners(v, mat3(gbufferModelView) * n, noise);
#endif
    float sh = 1.0, ndl = dot(n, l.dir);
    if ((ndl > 0.0 || kind == M_PLANT) && luma(l.direct) > 0.001 && lm.y > 0.01) sh = shadowSoft(p, kind == M_PLANT ? l.dir : n, sat(ndl), noise, 0.07 + 0.10 * rainStrength);
#ifdef WASTELAND
#ifdef PUDDLES
    // rain leaves the open ground dark, slick and green
    float open = smoothstep(0.90, 0.985, lm.y) * sat(wetness);
    if (open > 0.01 && kind == M_SOLID) {
        vec3 w = p + cameraPosition; float pool = smoothstep(0.50, 0.62, noise2(w.xz * 0.23) * 0.7 + noise2(w.xz * 0.9) * 0.3) * step(0.8, n.y);
        c.rgb *= mix(1.0, 0.62, open); c.rgb = mix(c.rgb, vec3(0.030, 0.052, 0.008), pool * open * 0.65);
        ks.y = max(ks.y, open * (0.25 + 0.75 * pool) * max(n.y, 0.0));
        data.b = pack2(vec2(kind / 16.0, ks.y));
    }
#endif
#endif
    color.rgb = lit(c.rgb, n, lm, sh, ao, kind, data.a, l);
    if (kind == M_MOB || kind == M_HAND) { // a thin rim so mobs stand out from the dust
        vec3 e = normalize(-p); color.rgb += c.rgb * pow(1.0 - sat(dot(e, n)), 3.0) * (l.sky + l.direct * 0.3 * sh) * skyCurve(lm.y) * 0.8;
    }
}
#endif
