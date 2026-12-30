// The game's own sky: hidden over the wasteland, kept everywhere else.
#include "/lib/common.glsl"
#ifdef VSH
out vec2 uv; out vec4 tint;
void main() { uv = (gl_TextureMatrix[0] * gl_MultiTexCoord0).xy; tint = gl_Color; gl_Position = ftransform(); }
#else
uniform sampler2D gtexture;
in vec2 uv; in vec4 tint;
/* RENDERTARGETS: 0 */
layout(location = 0) out vec4 color;
void main() {
#ifdef WASTELAND
    discard; color = vec4(0.0);
#else
#ifdef TEXTURED
    vec4 c = texture(gtexture, uv) * tint; if (c.a < 0.004) discard; c.rgb = toLinear(c.rgb) * 0.95;
#else
    vec4 c = tint; c.rgb = toLinear(c.rgb); c.rgb *= smoothstep(0.004, 0.014, max(c.r, max(c.g, c.b))); // space is black
#endif
    color = c;
#endif
}
#endif
