// Exposure, glow and the wasteland's colours.
#include "/lib/common.glsl"
#ifdef VSH
#include "/programs/quad.glsl"
#else
uniform sampler2D colortex0, colortex4; uniform float currentPlayerHealth;
in vec2 uv;
/* RENDERTARGETS: 0 */
layout(location = 0) out vec4 color;
vec3 tile(int i) { float s = exp2(-float(i + 2)); return vec3(i == 0 ? 0.0 : (1.0 - exp2(-float(i))) * 0.5 + float(i) * 0.012, 0.0, s); }
vec3 film(vec3 x) { x *= 1.02; vec3 a = x * x * 1.35 + x * 0.42; return a / (x * x * 1.42 + x * 0.72 + 0.215); } // soft in the dark, slow to burn out
void main() {
    vec3 c = texture(colortex0, uv).rgb;
#ifdef BLOOM
    vec3 b = vec3(0.0); vec2 px = 1.0 / vec2(viewWidth, viewHeight);
    for (int i = 0; i < 4; i++) { vec3 t = tile(i); b += texture(colortex4, clamp(t.xy + uv * t.z, t.xy + px, t.xy + t.z - px)).rgb * (0.34 - 0.06 * float(i)); }
    c += b * 0.55 * BLOOM_POWER;
#endif
    float eye = float(eyeBrightnessSmooth.y) / 240.0;
#ifdef WASTELAND
    c *= EXPOSURE * mix(1.55, 1.0, smoothstep(0.0, 0.7, eye)); // the eye gets used to the dark
#else
    c *= EXPOSURE * 0.82;
#endif
    c = film(c);
    // warm lights, green shadows
    float l = luma(c); vec3 g = mix(vec3(l), c, 0.98 - 0.14 * rainStrength);
#ifdef WASTELAND
    g *= mix(vec3(0.90, 1.03, 0.88), vec3(1.05, 1.0, 0.90), smoothstep(0.05, 0.6, l));
    c = mix(c, g, WASTELAND_GRADE);
#else
    c = max(mix(vec3(l), c, 1.14), 0.0);
#endif
    c = toScreen(sat(c));
    c = mix(c, c * c * (3.0 - 2.0 * c), 0.62);
    vec2 q = uv - 0.5; float v = dot(q, q);
#ifdef DYING_VISION
    if (currentPlayerHealth > 0.0) { float h = smoothstep(0.32, 0.08, currentPlayerHealth), beat = 0.75 + 0.25 * pow(abs(sin(frameTimeCounter * 3.2)), 6.0); c = mix(c, vec3(luma(c)), h * 0.55); c = mix(c, vec3(0.22, 0.01, 0.0), h * beat * smoothstep(0.10, 0.55, v) * 0.75); }
#endif
    c *= 1.0 - v * 0.62 * VIGNETTE;
    color = vec4(sat(c), 1.0);
}
#endif
