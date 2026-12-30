#include "/lib/settings.glsl"
uniform mat4 shadowModelViewInverse, gbufferModelView, gbufferModelViewInverse, gbufferProjection, gbufferProjectionInverse, shadowModelView, shadowProjection;
uniform vec3 cameraPosition, sunPosition, shadowLightPosition, fogColor, skyColor;
uniform float viewWidth, viewHeight, frameTimeCounter, rainStrength, wetness, thunderStrength, near, far, fogStart, fogEnd, blindness, darknessFactor, nightVision, screenBrightness, ambientLight, sunAngle;
uniform int isEyeInWater, moonPhase, worldTime, frameCounter;
uniform ivec2 eyeBrightnessSmooth;
uniform bool hasSkylight, hasCeiling;
uniform vec4 lightningBoltPosition;
uniform sampler2D noisetex;

const float PI = 3.14159265;
float sat(float x) { return clamp(x, 0.0, 1.0); }
vec3 sat(vec3 x) { return clamp(x, 0.0, 1.0); }
float sq(float x) { return x * x; }
float luma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
vec3 toLinear(vec3 c) { return pow(max(c, 0.0), vec3(2.2)); }
vec3 toScreen(vec3 c) { return pow(max(c, 0.0), vec3(1.0 / 2.2)); }

float pack2(vec2 v) { v = floor(clamp(v, 0.0, 1.0) * 255.0 + 0.5); return (v.x * 256.0 + v.y) / 65535.0; }
vec2 unpack2(float p) { float v = floor(p * 65535.0 + 0.5); float a = floor(v / 256.0); return vec2(a, v - a * 256.0) / 255.0; }
vec2 packNormal(vec3 n) {
    n /= abs(n.x) + abs(n.y) + abs(n.z);
    vec2 p = n.z >= 0.0 ? n.xy : (1.0 - abs(n.yx)) * vec2(n.x >= 0.0 ? 1.0 : -1.0, n.y >= 0.0 ? 1.0 : -1.0);
    return p * 0.5 + 0.5;
}
vec3 unpackNormal(vec2 p) {
    p = p * 2.0 - 1.0;
    vec3 n = vec3(p, 1.0 - abs(p.x) - abs(p.y));
    float t = max(-n.z, 0.0);
    n.x += n.x >= 0.0 ? -t : t; n.y += n.y >= 0.0 ? -t : t;
    return normalize(n);
}
// Kinds of surface, kept in the third data channel
#define M_SOLID 0.0
#define M_PLANT 1.0
#define M_HAND 2.0
#define M_WATER 3.0
#define M_GLASS 4.0
#define M_DONE 5.0
#define M_MOB 6.0
vec4 packData(vec3 n, vec2 lm, float kind, float shine, float glow) {
    return vec4(pack2(packNormal(n)), pack2(lm), pack2(vec2(kind / 16.0, shine)), glow);
}

// An even spread of values from one pixel to its neighbours
float dither(vec2 p) { return fract(52.9829189 * fract(dot(floor(p), vec2(0.06711056, 0.00583715)))); }
float hash21(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float hash31(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }

float noise2(vec2 p) { // one cell per unit, smooth
    vec2 i = floor(p), f = p - i; f = f * f * (3.0 - 2.0 * f);
    return texture(noisetex, (i + f + 0.5) / 256.0).r;
}
float noise3(vec3 p) {
    float i = floor(p.y), f = p.y - i; f = f * f * (3.0 - 2.0 * f);
    return mix(noise2(p.xz + i * vec2(37.0, 17.0)), noise2(p.xz + (i + 1.0) * vec2(37.0, 17.0)), f);
}
float fbm(vec2 p, int n) { float s = 0.0, a = 0.5, t = 0.0; for (int i = 0; i < n; i++) { s += a * noise2(p); t += a; a *= 0.5; p = mat2(1.6, 1.2, -1.2, 1.6) * p + 11.3; } return s / t; }

vec3 viewFromDepth(vec2 uv, float d) {
    if (d < 0.56) d = ((d * 2.0 - 1.0) / 0.125) * 0.5 + 0.5; // the hand is drawn squashed
    vec4 v = gbufferProjectionInverse * vec4(vec3(uv, d) * 2.0 - 1.0, 1.0); return v.xyz / v.w;
}
vec3 toWorld(vec3 v) { return mat3(gbufferModelViewInverse) * v + gbufferModelViewInverse[3].xyz; } // relative to the camera

vec3 sunDir() { return normalize(mat3(gbufferModelViewInverse) * sunPosition); }
vec3 lightDir() { return normalize(mat3(gbufferModelViewInverse) * shadowLightPosition); }

// Embers light the air under a roof of rock
vec3 fogTint() { vec3 c = toLinear(fogColor); return hasCeiling ? max(c, vec3(0.018, 0.0050, 0.0026)) : c; }

// Where the game's fog starts and ends. The start is lost by the time the picture is put together.
float fogAmount(float d) {
    float e = max(fogEnd, 0.5), s = fogStart < e ? fogStart : isEyeInWater == 1 ? -8.0 : isEyeInWater > 1 ? 0.0 : hasSkylight ? e * 0.82 : e * 0.05;
    return smoothstep(s, e, d);
}

// How far the black fog has come, from what the game's own fog says
float blackFog() {
#ifdef WASTELAND
    if (isEyeInWater != 0) return 0.0;
    return sat((min(120.0, far * 0.95) - fogEnd) / 28.0);
#else
    return 0.0;
#endif
}
