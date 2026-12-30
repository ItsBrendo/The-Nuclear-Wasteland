#include "/lib/common.glsl"
#ifdef VSH
in vec4 mc_Entity; in vec2 mc_midTexCoord;
out vec2 uv; out float a;
void main() {
    uv = (gl_TextureMatrix[0] * gl_MultiTexCoord0).xy; a = gl_Color.a;
    vec4 v = gl_ModelViewMatrix * gl_Vertex;
#ifdef SWAY
    if (mc_Entity.x > 10000.5 && mc_Entity.x < 10003.5) {
        vec3 w = (shadowModelViewInverse * v).xyz + cameraPosition; float k = mc_Entity.x < 10001.5 ? (uv.y < mc_midTexCoord.y ? 1.0 : 0.0) : (mc_Entity.x > 10002.5 ? 1.0 : 0.35);
        k *= 0.045 + 0.075 * rainStrength;
        float t = frameTimeCounter * (1.4 + rainStrength * 0.7), g = noise2(w.xz * 0.06 + frameTimeCounter * vec2(0.5, 0.2)) * 1.6;
        w.xz += k * vec2(sin(t * 1.3 + w.x * 0.7 + w.z * 0.4) + g, sin(t + w.z * 0.8 + w.x * 0.3 + 1.7) + g * 0.4);
        v = shadowModelView * vec4(w - cameraPosition, 1.0);
    }
#endif
    vec4 p = gl_ProjectionMatrix * v; float f = 0.12 + 0.88 * length(p.xy); p = vec4(p.xy / f, p.z * 0.25, 1.0);
    if (mc_Entity.x > 10029.5 && mc_Entity.x < 10030.5) p = vec4(9.0, 9.0, 9.0, 1.0); // water lets light through
    gl_Position = p;
}
#else
uniform sampler2D gtexture; in vec2 uv; in float a;
void main() { if (texture(gtexture, uv).a * a < 0.35) discard; }
#endif
