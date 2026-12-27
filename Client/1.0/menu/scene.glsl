// The Nuclear Wasteland animated menu scene.
// iChannel0: rendered scene, iChannel1: depth (R), glow (G), open sky (B), iChannel2: tileable noise.
// CALM = 1 on every screen except the title: darker, softer and cheaper.
#ifndef CALM
#define CALM 0
#endif

const float ASPECT = 1.6;
const vec2 CORE = vec2(.722, .600);
const vec2 SUN = vec2(.579, .489);

vec4 fetchAt(sampler2D s, ivec2 p, ivec2 z) { return texelFetch(s, ivec2(p.x, z.y - 1 - p.y), 0); }

// The game uploads menu images without smoothing, so blend the four nearest pixels here.
vec4 smooth2(sampler2D s, vec2 uv) {
    ivec2 z = textureSize(s, 0);
    vec2 p = clamp(uv, 0., 1.) * vec2(z) - .5;
    ivec2 i = ivec2(floor(p));
    vec2 f = fract(p);
    ivec2 a = clamp(i, ivec2(0), z - 1), b = clamp(i + 1, ivec2(0), z - 1);
    return mix(mix(fetchAt(s, a, z), fetchAt(s, ivec2(b.x, a.y), z), f.x),
               mix(fetchAt(s, ivec2(a.x, b.y), z), fetchAt(s, b, z), f.x), f.y);
}

vec4 noise(vec2 p) {
    ivec2 z = textureSize(iChannel2, 0);
    p = fract(p) * vec2(z);
    ivec2 i = ivec2(floor(p));
    vec2 f = fract(p);
    f = f * f * (3. - 2. * f);
    ivec2 a = i % z, b = (i + 1) % z;
    return mix(mix(texelFetch(iChannel2, a, 0), texelFetch(iChannel2, ivec2(b.x, a.y), 0), f.x),
               mix(texelFetch(iChannel2, ivec2(a.x, b.y), 0), texelFetch(iChannel2, b, 0), f.x), f.y);
}

float hash(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * .1031);
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
}

float blob(vec2 uv, vec2 c, float r) {
    vec2 d = (uv - c) * vec2(ASPECT, 1.);
    return exp(-dot(d, d) / (r * r));
}

// Ash and embers, one drifting speck per grid cell.
float specks(vec2 p, float scale, float seed, float t, float size) {
    p *= scale;
    p += vec2(t * (.35 + .1 * seed), t * (.22 + .12 * seed));
    vec2 c = floor(p);
    float h = hash(c + seed * 17.3);
    vec2 o = .5 + .32 * vec2(sin(t * 1.1 + h * 40.), cos(t * .8 + h * 70.));
    float on = step(.62, hash(c * 1.7 + seed));
    return on * smoothstep(size * (.5 + h), 0., length(fract(p) - o)) * (.35 + .65 * h);
}

// Smoke column rising from a point and bending with the wind.
float plume(vec2 uv, vec2 from, float width, float t, float seed) {
    float h = (uv.y - from.y);
    if (h < -.01) return 0.;
    float bend = h * h * 1.1 + h * .12;
    float x = (uv.x - from.x + bend) * ASPECT;
    vec2 q = vec2(x * 1.1 + seed, h * .8 - t * .022);
    float n = noise(q).r * .6 + noise(q * 2.3 + vec2(.3, -t * .013)).g * .4;
    float w = width * (1. + h * 3.2);
    float body = smoothstep(w, w * .15, abs(x) + (n - .5) * w * 1.5);
    return clamp(body * smoothstep(-.01, .035, h) * smoothstep(.62, .05, h) * (.35 + .9 * n), 0., 1.);
}

void mainImage(out vec4 color, in vec2 frag) {
    // Images still loading: draw nothing, the still picture behind stays visible.
    if (min(iChannelResolution[0].x, min(iChannelResolution[1].x, iChannelResolution[2].x)) < 1.) {
        color = vec4(0.);
        return;
    }
    vec2 res = iResolution.xy;
    float t = iTime, screen = res.x / res.y;
    vec2 q = frag / res;

    // Fill the window, cropping sky and sides so the survivor always stays in view.
    vec2 fit = screen > ASPECT ? vec2(1., ASPECT / screen) : vec2(screen / ASPECT, 1.);
    vec2 focus = vec2(.585, .475);
    vec2 uv = (q - .5) * fit * .955 + clamp(focus, fit * .5, 1. - fit * .5);
    uv = clamp(uv, .0, 1.);

    // Depth parallax: a slow drift plus the mouse.
    vec2 m = clamp(iMouse.xy / res - .5, -.5, .5);
    if (iMouse.x <= 0. && iMouse.y <= 0.) m = vec2(0.);
    vec2 sway = vec2(m.x, m.y * .6) * .020 + vec2(sin(t * .11), sin(t * .083 + 1.)) * .0035;
    float d = smooth2(iChannel1, uv).r;
    d = max(d, smooth2(iChannel1, uv + sway * (d - .25)).r);
    vec2 suv = uv + sway * (d - .25);
    vec3 data = smooth2(iChannel1, suv).rgb;
    vec3 c = smooth2(iChannel0, suv).rgb;
    d = data.r;
    float far = 1. - d, sky = data.b;

    float toSun = length((suv - SUN) * vec2(ASPECT, 1.));
    float glowSun = exp(-toSun * 2.6);
    vec3 haze = mix(vec3(.50, .33, .10), vec3(1., .76, .30), glowSun);

    // Smoke from the cracked reactor tower and the far cooling tower.
    float distant = smoothstep(.10, .045, d);
    float s1 = plume(suv, vec2(.870, .790), .060, t, .1) * distant;
    float s2 = plume(suv, vec2(.735, .770), .045, t * 1.25, .6) * distant;
    c = mix(c, haze * vec3(1.05, 1.03, .98), s1 * .85);
    c = mix(c, mix(haze * vec3(.60, .60, .50), vec3(.48, .66, .12), clamp(.35 * exp(-(suv.y - .77) * 7.), 0., 1.)), s2 * .8);

    // Two sheets of drifting fog, thicker near the ground and far away.
    vec2 fp = vec2(suv.x * ASPECT, suv.y);
    float f1 = noise(fp * vec2(.55, 1.15) + vec2(t * .0075, t * .001)).r;
    float f2 = noise(fp * vec2(1.25, 2.6) + vec2(t * .017, -t * .002)).g;
    float bank = smoothstep(.42, .86, f1 * .62 + f2 * .46);
    float low = exp(-pow((suv.y - .30) / .16, 2.));
    c = mix(c, haze, bank * low * smoothstep(.02, .55, far) * .46);
    c = mix(c, haze * .82, bank * .13 * far);

#if CALM == 0
    // Light shafts from the low sun.
    vec2 sd = (suv - SUN) * vec2(ASPECT, 1.);
    float ang = atan(sd.y, sd.x);
    float shaft = noise(vec2(ang * .28, t * .006)).r * .55 + noise(vec2(ang * .62 + 2., -t * .009)).g * .45;
    c += vec3(1., .70, .26) * smoothstep(.44, .80, shaft) * smoothstep(.0, .22, toSun) * exp(-toSun * 2.7) * .34 * (.35 + .65 * far);
#endif

    // Reactor core: unsteady green light.
    float flick = .80 + .14 * sin(t * 2.1) * sin(t * 3.7 + 1.) + .10 * noise(vec2(t * .19, .3)).b;
    c += vec3(.42, 1., .10) * data.g * (flick - .62) * .75;
    c += vec3(.36, .95, .08) * (blob(suv, CORE, .085) * .17 + blob(suv, CORE, .26) * .09) * flick * smoothstep(.5, .1, d);
    // Spilled waste on the right.
    c += vec3(.35, 1., .08) * blob(suv, vec2(.955, .150), .10) * .10 * (.7 + .3 * sin(t * 1.3));

    // Warning lights on the chimneys.
    float b1 = pow(.5 + .5 * sin(t * 1.9), 6.), b2 = pow(.5 + .5 * sin(t * 1.9 + 2.4), 6.);
    c += vec3(1., .12, .05) * (blob(suv, vec2(.6545, .816), .017) * 1.0 + blob(suv, vec2(.6545, .816), .06) * .30) * b1;
    c += vec3(1., .12, .05) * (blob(suv, vec2(.5040, .717), .015) * 1.0 + blob(suv, vec2(.5040, .717), .05) * .30) * b2;

    // The survivor's lantern.
    float lamp = .75 + .25 * noise(vec2(t * .31, .7)).r + .08 * sin(t * 9.);
    c += vec3(1., .55, .16) * (blob(suv, vec2(.646, .138), .035) * .20 + blob(suv, vec2(.646, .115), .13) * .12) * lamp;

#if CALM == 0
    // A far storm: a short double flash high in the clouds every 17 seconds.
    float cycle = floor(t / 17.), ph = fract(t / 17.) * 17.;
    float flash = (exp(-abs(ph - 9.) * 9.) + .7 * exp(-abs(ph - 9.35) * 14.)) * step(.5, cycle + .5);
    vec2 bolt = vec2(.18 + .30 * hash(vec2(cycle, 3.)), .93);
    c += vec3(.95, .92, .62) * flash * blob(suv, bolt, .30) * (.25 + .75 * noise(fp * 1.7).r) * smoothstep(.12, .0, d) * .34;
#endif

    // Ash close to the camera, moving more than the scene.
    vec2 ap = vec2(q.x * screen, q.y);
    float ash = specks(ap + sway * 1.5, 7., 1., t * .55, .055) * .55
              + specks(ap + sway * 3., 4., 2., t * .60, .050) * .75;
#if CALM == 0
    ash += specks(ap + sway * .7, 13., 3., t * .5, .075) * .40;
    float ember = specks(ap * vec2(1., -1.) + 3., 6., 4., t * .75, .030);
    c += vec3(1., .62, .16) * ember * (.35 + glowSun) * .9;
#endif
    c = mix(c, mix(vec3(.62, .53, .36), vec3(1., .86, .52), glowSun), clamp(ash, 0., 1.) * .50);

    // Vignette, and a darker left side so the buttons stay easy to read.
    vec2 v = q - .5;
    c *= 1. - dot(v, v) * .62;
#if CALM == 0
    c *= mix(1., .40, smoothstep(.46, .02, q.x) * .95);
#else
    c = mix(vec3(dot(c, vec3(.3, .55, .15))), c, .80) * vec3(.46, .43, .36);
#endif

#if CALM == 0
    // Fade in. Not on the loading screens, which can freeze on their first frame.
    c *= smoothstep(-.05, .9, t) * .75 + .25;
#endif
    // Fine grain hides colour banding in the fog.
    c += (hash(frag + fract(t) * 61.) - .5) * .014;
    color = vec4(clamp(c, 0., 1.), 1.);
    // Sit behind everything the game draws, or its own buttons and text fail the depth test.
    gl_FragDepth = 1.;
}
