// The Nuclear Wasteland Shaders. Written from scratch for The Nuclear Wasteland modpack.
#ifndef SETTINGS_GLSL
#define SETTINGS_GLSL

// Light
#define SHADOWS
const int shadowMapResolution = 2048; // [1024 1536 2048 3072 4096]
const float shadowDistance = 112.0; // [64.0 80.0 96.0 112.0 144.0 192.0]
#define SHADOW_SAMPLES 8 // [4 8 12 16]
#define SSAO
#define AO_SAMPLES 8 // [4 6 8 12]
#define SUN_POWER 1.0 // [0.6 0.8 1.0 1.2 1.4]
#define NIGHT_LIGHT 1.0 // [0.5 0.75 1.0 1.5 2.0 3.0]
#define CAVE_LIGHT 1.0 // [0.0 0.5 1.0 1.5 2.0 3.0]
#define TORCH_POWER 1.0 // [0.6 0.8 1.0 1.2 1.5]
#define GLOW 1.0 // [0.0 0.5 0.75 1.0 1.25 1.5 2.0]

// Air
#define DUST 1.0 // [0.0 0.4 0.7 1.0 1.3 1.7]
#define LIGHT_SHAFTS
#define SHAFT_STEPS 12 // [6 8 12 16 24]
#define SMOG
#define AURORA 1.0 // [0.0 0.5 1.0 1.5 2.0]
#define ASH

// Water and rain
#define REFLECTIONS
#define REFLECTION_STEPS 16 // [8 12 16 24]
#define PUDDLES
#define SWAY

// Picture
#define BLOOM
#define BLOOM_POWER 1.0 // [0.4 0.7 1.0 1.4 1.8]
#define EXPOSURE 1.0 // [0.6 0.7 0.8 0.9 1.0 1.1 1.2 1.4 1.6]
#define WASTELAND_GRADE 1.0 // [0.0 0.25 0.5 0.75 1.0]
#define SMOOTH_EDGES
#define GRAIN 0.5 // [0.0 0.5 1.0 1.5]
#define VIGNETTE 1.0 // [0.0 0.5 1.0 1.5]
#define DYING_VISION

const float sunPathRotation = -28.0; // [-40.0 -28.0 -15.0 0.0 15.0 28.0 40.0]
const float ambientOcclusionLevel = 1.0;
const float shadowIntervalSize = 2.0;
const float shadowDistanceRenderMul = 1.0;
const int noiseTextureResolution = 256;
const float wetnessHalflife = 200.0;
const float drynessHalflife = 100.0;
const float eyeBrightnessHalflife = 4.0;

// Iris only shows a switch that the code tests somewhere it can see
#ifdef SHADOWS
#endif
#ifdef SSAO
#endif
#ifdef LIGHT_SHAFTS
#endif
#ifdef SMOG
#endif
#ifdef ASH
#endif
#ifdef REFLECTIONS
#endif
#ifdef PUDDLES
#endif
#ifdef SWAY
#endif
#ifdef BLOOM
#endif
#ifdef SMOOTH_EDGES
#endif
#ifdef DYING_VISION
#endif
#endif
