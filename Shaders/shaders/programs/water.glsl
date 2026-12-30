// Water, glass, ice and other see-through blocks.
#include "/lib/common.glsl"
#include "/lib/sky.glsl"
#include "/lib/shadow.glsl"
#include "/lib/light.glsl"
#ifdef VSH
in vec4 mc_Entity;
out vec2 uv, lm; out vec4 tint; flat out vec3 nrm; flat out float id; out vec3 pos; flat out vec3 direct, skyl, ldir;
void main() {
    uv = (gl_TextureMatrix[0] * gl_MultiTexCoord0).xy;
    lm = sat(vec3((gl_TextureMatrix[1] * gl_MultiTexCoord1).xy, 0.0) * 1.0667 - vec3(0.0333)).xy;
    tint = gl_Color; nrm = normalize(mat3(gbufferModelViewInverse) * (gl_NormalMatrix * gl_Normal)); id = mc_Entity.x;
    vec4 v = gl_ModelViewMatrix * gl_Vertex; pos = toWorld(v.xyz);
    Light l = sceneLight(); direct = l.direct; skyl = l.sky; ldir = l.dir;
    gl_Position = gl_ProjectionMatrix * v;
}
#else
uniform sampler2D gtexture, depthtex1; uniform float alphaTestRef; uniform vec4 entityColor;
in vec2 uv, lm; in vec4 tint; flat in vec3 nrm; flat in float id; in vec3 pos; flat in vec3 direct, skyl, ldir;
/* RENDERTARGETS: 0,1 */
layout(location = 0) out vec4 color; layout(location = 1) out vec4 data;
float wave(vec2 p) {
    float t = frameTimeCounter; return noise2(p * 0.55 + t * vec2(0.22, 0.13)) * 0.6 + noise2(p * 1.4 - t * vec2(0.31, 0.2)) * 0.28 + noise2(p * 3.3 + t * vec2(0.5, -0.4)) * 0.12;
}
void main() {
    vec4 c = texture(gtexture, uv) * tint; vec3 n = nrm;
    Light l; l.direct = direct; l.sky = skyl; l.dir = ldir;
    float sh = shadowSoft(pos, n, abs(dot(n, l.dir)), dither(gl_FragCoord.xy), 0.10);
    if (id > 10029.5 && id < 10030.5) {
        vec3 w = pos + cameraPosition;
        if (abs(n.y) > 0.5) { float e = 0.12, a = wave(w.xz); n = normalize(vec3((a - wave(w.xz + vec2(e, 0.0))) * 1.1, n.y, (a - wave(w.xz + vec2(0.0, e))) * 1.1)); }
        vec2 s = gl_FragCoord.xy / vec2(viewWidth, viewHeight); float d1 = texture(depthtex1, s).r;
        float thick = max(length(viewFromDepth(s, d1)) - length(pos), 0.0); if (isEyeInWater == 1) thick = 0.6;
        // foul and hard to see into, clear at the very edge
        vec3 body = mix(toLinear(tint.rgb), vec3(0.040, 0.052, 0.018), 0.62) * 0.85;
#ifndef WASTELAND
        body = toLinear(tint.rgb) * 0.35;
#endif
        color.rgb = body * (l.direct * 0.45 * sh * smoothstep(0.0, 0.3, lm.y) + l.sky * 1.3 * skyCurve(lm.y) + torchLight(lm.x) * 0.8 + baseLight());
        float foam = smoothstep(0.35, 0.0, thick) * step(0.5, abs(nrm.y)) * step(0.0, 0.5 - float(isEyeInWater));
        color.rgb += foam * vec3(0.16, 0.15, 0.07) * (l.sky + l.direct * 0.3 * sh) * skyCurve(lm.y) * 0.6;
        color.a = clamp(1.0 - exp(-thick * 0.55), 0.22, 0.97);
        data = packData(n, lm, M_WATER, 1.0, 0.0); return;
    }
    if (c.a < 0.004) discard;
#ifdef MOB
    c.rgb = mix(c.rgb, entityColor.rgb, entityColor.a);
#endif
    float glow = id > 10009.5 && id < 10012.5 ? 0.5 * smoothstep(0.4, 0.9, max(c.r, max(c.g, c.b))) : 0.0;
    color = vec4(lit(toLinear(c.rgb), n, lm, sh, 1.0, M_SOLID, glow, l), c.a);
    data = packData(n, lm, M_GLASS, c.a < 0.98 ? 0.8 : 0.0, c.a); // how much it hides, for the fog behind it
}
#endif
