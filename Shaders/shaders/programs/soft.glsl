// Particles, name tags, lines and other small things: lit on the spot.
#include "/lib/common.glsl"
#include "/lib/sky.glsl"
#include "/lib/light.glsl"
#ifdef VSH
out vec2 uv, lm; out vec4 tint; flat out vec3 day;
void main() {
    uv = (gl_TextureMatrix[0] * gl_MultiTexCoord0).xy;
    lm = sat(vec3((gl_TextureMatrix[1] * gl_MultiTexCoord1).xy, 0.0) * 1.0667 - vec3(0.0333)).xy;
    tint = gl_Color; Light l = sceneLight(); day = l.sky + l.direct * 0.35;
    gl_Position = ftransform();
}
#else
uniform sampler2D gtexture; uniform float alphaTestRef;
in vec2 uv, lm; in vec4 tint; flat in vec3 day;
#ifdef COLOR_ONLY
/* RENDERTARGETS: 0 */
layout(location = 0) out vec4 color; vec4 data;
#else
/* RENDERTARGETS: 0,1 */
layout(location = 0) out vec4 color; layout(location = 1) out vec4 data;
#endif
void main() {
#ifdef UNTEXTURED
    vec4 c = tint;
#else
    vec4 c = texture(gtexture, uv) * tint;
#endif
    if (c.a < max(alphaTestRef, 0.004)) discard;
#ifdef CRACK
    color = c; return;
#endif
#ifdef EYES
    if (max(c.r, max(c.g, c.b)) * c.a < 0.08) discard;
#endif
    vec3 a = toLinear(c.rgb);
#ifdef GLOWING
    a *= 0.6 + 1.6 * GLOW;
#elif defined UNLIT
#else
    vec3 light = day * skyCurve(lm.y) + torchLight(lm.x) + baseLight() * 1.5;
    if (lm.x > 0.96) light += 1.3 * GLOW * smoothstep(0.35, 0.9, max(c.r, max(c.g, c.b)));
    a *= light;
#endif
#ifdef RAIN
#ifdef WASTELAND
    float g = luma(c.rgb); a = mix(vec3(g), vec3(0.50, 0.86, 0.09) * (0.25 + g), 0.9) * (luma(day) * 1.1 + 0.05 + luma(torchLight(lm.x)) * 0.5); c.a *= 0.36;
#else
    c.a *= 0.6;
#endif
#endif
    color = vec4(a, c.a); data = packData(vec3(0.0, 1.0, 0.0), lm, M_DONE, 0.0, 0.0);
}
#endif
