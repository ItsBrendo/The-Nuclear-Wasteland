// Dust, storm haze, black fog and light shafts, at half size.
#include "/lib/common.glsl"
#include "/lib/sky.glsl"
#include "/lib/shadow.glsl"
#ifdef VSH
flat out vec3 direct, skyl, ldir, sdir; out vec2 uv;
void main() { uv = gl_MultiTexCoord0.xy; Light l = sceneLight(); direct = l.direct; skyl = l.sky; ldir = l.dir; sdir = sunDir(); gl_Position = vec4(gl_Vertex.xy * 2.0 - 1.0, 0.0, 1.0); }
#else
uniform sampler2D depthtex0;
in vec2 uv; flat in vec3 direct, skyl, ldir, sdir;
/* RENDERTARGETS: 3 */
layout(location = 0) out vec4 air;
void main() {
    air = vec4(0.0, 0.0, 0.0, 1.0);
    float z = texture(depthtex0, uv).r; vec3 p = toWorld(viewFromDepth(uv, z)); float len = length(p); vec3 d = p / len;
    if (isEyeInWater > 0) return;
#ifdef WASTELAND
    float black = blackFog(), reach = min(z >= 1.0 ? 200.0 : len, 200.0), noise = dither(gl_FragCoord.xy);
    float eye = float(eyeBrightnessSmooth.y) / 240.0;
    float mu = dot(d, ldir);
    float phase = 0.10 + 0.55 * pow(sat(mu * 0.5 + 0.5), 5.0) + 0.9 * pow(sat(mu), 18.0);
    vec3 amb = (1.0 - 0.15 * rainStrength) * mix(skyBase(max(d.y, 0.0) * 0.6, sdir.y), skyl, 0.35) * 0.9, sum = vec3(0.0); float T = 1.0;
    float base = (0.0050 + 0.0042 * rainStrength) * DUST * (1.0 - black);
#ifdef LIGHT_SHAFTS
    const int N = SHAFT_STEPS;
#else
    const int N = 4;
#endif
    float prev = 0.0;
    for (int i = 0; i < N; i++) {
        float f = (float(i) + 1.0) / float(N), t1 = reach * f * f, dt = t1 - prev, t = prev + dt * noise; prev = t1;
        vec3 w = d * t, a = w + cameraPosition;
        float low = exp(-max(a.y - 62.0, 0.0) / 26.0);
        float puff = noise3(a * vec3(0.055, 0.09, 0.055) + frameTimeCounter * vec3(0.16, 0.02, 0.07) * (1.0 + rainStrength));
        float dens = base * (0.30 + 1.15 * low) * (0.45 + 1.1 * puff);
        float open = mix(eye, 1.0, smoothstep(6.0, 40.0, t)) ; open = max(open * open, 0.02); // no daylight haze in a mine
        float s = 0.0;
#ifdef LIGHT_SHAFTS
        if (luma(direct) > 0.002) s = shadowOne(w);
#else
        s = open * 0.6;
#endif
        float dT = exp(-dens * dt); sum += T * (1.0 - dT) * (direct * s * phase + amb * open); T *= dT;
    }
    // the edge of the world melts into the sky
    if (z < 1.0) {
        float end = min(fogEnd > 20.0 ? fogEnd * 1.35 : fogEnd, far), edge = smoothstep(end * 0.55, end * 0.98, len) * (1.0 - black);
        edge *= max(eye, smoothstep(24.0, 60.0, len)); sum += T * edge * skyFull(normalize(vec3(d.x, max(d.y, 0.012), d.z)), sdir, false); T *= 1.0 - edge;
    }
    if (black > 0.0) { // never see farther than the game allows; it moves, that is all
        float k = len / max(fogEnd, 1.0); vec3 a = d * min(len, fogEnd * 0.7) + cameraPosition;
        float roll = noise3(a * 0.22 + frameTimeCounter * vec3(0.35, -0.05, 0.22)) * 0.6 + noise3(a * 0.6 - frameTimeCounter * vec3(0.2, 0.1, 0.3)) * 0.4;
        float f = z >= 1.0 ? 1.0 : sat(max(k * 0.92, k * (0.70 + 0.65 * roll)));
        vec3 smoke = vec3(0.0020, 0.0023, 0.0027) * (0.35 + 1.4 * roll) * (1.0 - black * 0.2);
        sum = mix(sum, smoke, f * black); T *= 1.0 - f * black;
    }
    air = vec4(sum, T);
#else
    if (z < 1.0) {
        float f = fogAmount(len); air = vec4(fogTint() * f * (hasSkylight || hasCeiling ? 1.0 : 0.6), 1.0 - f);
    }
#endif
}
#endif
