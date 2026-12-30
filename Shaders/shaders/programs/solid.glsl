// Blocks, machines, mobs, dropped things and the hand: stored first, lit afterwards in deferred.
#include "/lib/common.glsl"
#ifdef VSH
in vec4 mc_Entity; in vec2 mc_midTexCoord; in vec3 at_midBlock;
out vec2 uv, lm; out vec4 tint; flat out vec3 nrm; flat out float id;
void main() {
    uv = (gl_TextureMatrix[0] * gl_MultiTexCoord0).xy;
    lm = sat(vec3((gl_TextureMatrix[1] * gl_MultiTexCoord1).xy, 0.0) * 1.0667 - vec3(0.0333)).xy;
    tint = gl_Color; nrm = normalize(mat3(gbufferModelViewInverse) * (gl_NormalMatrix * gl_Normal)); id = mc_Entity.x;
    vec4 v = gl_ModelViewMatrix * gl_Vertex;
#if defined SWAY && defined TERRAIN
    if (id > 10000.5 && id < 10003.5) {
        vec3 w = (gbufferModelViewInverse * v).xyz + cameraPosition;
        bool top = uv.y < mc_midTexCoord.y; float a = id < 10001.5 ? (top ? 1.0 : 0.0) : 0.35;
        if (id > 10002.5) a = 1.0;
        a *= smoothstep(0.2, 0.9, lm.y) * (0.045 + 0.075 * rainStrength);
        float t = frameTimeCounter * (1.4 + rainStrength * 0.7), g = noise2(w.xz * 0.06 + frameTimeCounter * vec2(0.5, 0.2)) * 1.6;
        w.xz += a * vec2(sin(t * 1.3 + w.x * 0.7 + w.z * 0.4) + g, sin(t + w.z * 0.8 + w.x * 0.3 + 1.7) + g * 0.4);
        v = gbufferModelView * vec4(w - cameraPosition, 1.0);
    }
#endif
    gl_Position = gl_ProjectionMatrix * v;
}
#else
uniform sampler2D gtexture; uniform float alphaTestRef; uniform vec4 entityColor; uniform int entityId, blockEntityId;
in vec2 uv, lm; in vec4 tint; flat in vec3 nrm; flat in float id;
/* RENDERTARGETS: 0,1 */
layout(location = 0) out vec4 color; layout(location = 1) out vec4 data;
void main() {
    vec4 c = texture(gtexture, uv) * tint; if (c.a < alphaTestRef) discard;
    float kind = M_SOLID, shine = 0.0, glow = 0.0;
#if defined TERRAIN || defined BLOCK
    float m = id;
#ifdef BLOCK
    m = float(blockEntityId);
#endif
    float hi = max(c.r, max(c.g, c.b));
    if (m > 10000.5 && m < 10003.5) kind = M_PLANT;
    else if (m > 10009.5 && m < 10010.5) glow = smoothstep(0.25, 0.95, hi) * 0.85 + 0.12; // lamps, lava, fire
    else if (m > 10010.5 && m < 10011.5) glow = smoothstep(0.42, 0.85, hi) * smoothstep(0.10, 0.40, hi - min(c.r, min(c.g, c.b))); // only the coloured parts shine
    else if (m > 10011.5 && m < 10012.5) glow = smoothstep(0.55, 0.95, hi) * 0.7;
    else if (m > 10019.5 && m < 10020.5) shine = 0.55; // metal
#endif
#ifdef MOB
    c.rgb = mix(c.rgb, entityColor.rgb, entityColor.a); kind = M_MOB;
    if (entityId == 10101) { kind = M_DONE; c.rgb = vec3(0.75, 1.0, 0.62) * 3.0; } // lightning
#endif
#ifdef HAND
    kind = M_HAND;
#endif
    color = vec4(kind == M_DONE ? c.rgb : toLinear(c.rgb), c.a);
    vec3 n = gl_FrontFacing ? nrm : -nrm;
#ifdef TERRAIN
    n = nrm;
#endif
    data = packData(n, lm, kind, shine, glow);
}
#endif
