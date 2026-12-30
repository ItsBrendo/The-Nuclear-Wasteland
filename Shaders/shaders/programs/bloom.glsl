// Glow around bright things. STAGE 0 shrinks the picture into four tiles, 1 and 2 blur them.
#include "/lib/common.glsl"
#ifdef VSH
#include "/programs/quad.glsl"
#else
in vec2 uv;
#if STAGE == 0
uniform sampler2D colortex0;
const bool colortex0MipmapEnabled = true;
#else
uniform sampler2D colortex4;
#endif
/* RENDERTARGETS: 4 */
layout(location = 0) out vec4 color;
// tile i covers 1/2^(i+2) of the screen
vec3 tile(int i) { float s = exp2(-float(i + 2)); return vec3(i == 0 ? 0.0 : (1.0 - exp2(-float(i))) * 0.5 + float(i) * 0.012, 0.0, s); }
void main() {
    color = vec4(0.0, 0.0, 0.0, 1.0);
#ifdef BLOOM
    for (int i = 0; i < 4; i++) {
        vec3 t = tile(i); vec2 q = (uv - t.xy) / t.z; if (q != clamp(q, -0.02, 1.02)) continue;
#if STAGE == 0
        vec3 c = textureLod(colortex0, clamp(q, 0.0, 1.0), float(i) + 2.0).rgb; float b = max(c.r, max(c.g, c.b));
        color.rgb = min(c * smoothstep(0.55, 2.4, b) + c * 0.05, vec3(24.0));
#else
        vec2 px = (STAGE == 1 ? vec2(1.0, 0.0) : vec2(0.0, 1.0)) / vec2(viewWidth, viewHeight); vec3 s = vec3(0.0); float w = 0.0;
        for (int k = -5; k <= 5; k++) { float g = exp(-float(k * k) / 9.0); vec2 u = clamp(uv + px * float(k), t.xy + px, t.xy + t.z - px); s += textureLod(colortex4, u, 0.0).rgb * g; w += g; }
        color.rgb = s / w;
#endif
    }
#endif
}
#endif
