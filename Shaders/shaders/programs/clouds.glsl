// The wasteland has its own smog. Other worlds keep their clouds.
#include "/lib/common.glsl"
#include "/lib/sky.glsl"
#ifdef VSH
out vec2 uv; out vec4 tint; flat out vec3 l;
void main() { uv = (gl_TextureMatrix[0] * gl_MultiTexCoord0).xy; tint = gl_Color; Light a = sceneLight(); l = a.sky + a.direct * 0.3; gl_Position = ftransform(); }
#else
uniform sampler2D gtexture; in vec2 uv; in vec4 tint; flat in vec3 l;
/* RENDERTARGETS: 0,1 */
layout(location = 0) out vec4 color; layout(location = 1) out vec4 data;
void main() {
#if defined WASTELAND && defined SMOG
    discard;
#endif
    vec4 c = texture(gtexture, uv) * tint; if (c.a < 0.1) discard;
    color = vec4(toLinear(c.rgb) * l * 1.2, c.a * 0.8); data = packData(vec3(0.0, 1.0, 0.0), vec2(0.0, 1.0), M_DONE, 0.0, 0.0);
}
#endif
