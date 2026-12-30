// Smooths jagged edges, sharpens a little, adds film grain.
#include "/lib/common.glsl"
#ifdef VSH
#include "/programs/quad.glsl"
#else
uniform sampler2D colortex0; in vec2 uv;
layout(location = 0) out vec4 color;
vec3 at(vec2 o) { return texture(colortex0, uv + o / vec2(viewWidth, viewHeight)).rgb; }
void main() {
    vec3 c = at(vec2(0.0));
#ifdef SMOOTH_EDGES
    vec3 n = at(vec2(0, 1)), s = at(vec2(0, -1)), e = at(vec2(1, 0)), w = at(vec2(-1, 0));
    float lc = luma(c), ln = luma(n), ls = luma(s), le = luma(e), lw = luma(w);
    float hi = max(lc, max(max(ln, ls), max(le, lw))), lo = min(lc, min(min(ln, ls), min(le, lw)));
    if (hi - lo > max(0.045, hi * 0.13)) { // blend along the edge
        vec2 g = vec2(le - lw, ln - ls); float d1 = luma(at(vec2(1, 1))), d2 = luma(at(vec2(-1, -1))), d3 = luma(at(vec2(1, -1))), d4 = luma(at(vec2(-1, 1)));
        g = g * 2.0 + vec2(d1 + d3 - d2 - d4, d1 + d4 - d2 - d3); vec2 t = vec2(-g.y, g.x); float m = length(t);
        if (m > 0.02) { t /= m; vec3 a = (at(t * 0.6) + at(-t * 0.6)) * 0.5, b = a * 0.5 + (at(t * 1.7) + at(-t * 1.7)) * 0.25; float lb = luma(b); c = lb < lo || lb > hi ? a : b; }
    } else c += (c * 4.0 - n - s - e - w) * 0.05;
#endif
    float g = hash21(gl_FragCoord.xy + fract(frameTimeCounter) * 517.0) - 0.5; c += g * 0.030 * GRAIN * (1.2 - luma(c));
    color = vec4(sat(c), 1.0);
}
#endif
