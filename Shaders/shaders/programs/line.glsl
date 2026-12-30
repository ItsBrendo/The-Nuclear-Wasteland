// Block outlines and fishing lines: each line is stretched to a readable width.
#ifdef VSH
in vec3 vaPosition, vaNormal; in vec4 vaColor;
uniform mat4 modelViewMatrix, projectionMatrix; uniform float viewWidth, viewHeight;
out vec4 tint;
void main() {
    vec4 a = modelViewMatrix * vec4(vaPosition, 1.0), b = modelViewMatrix * vec4(vaPosition + vaNormal, 1.0);
    a.xyz *= 0.996; b.xyz *= 0.996; a = projectionMatrix * a; b = projectionMatrix * b;
    vec2 size = vec2(viewWidth, viewHeight), d = normalize((b.xy / b.w - a.xy / a.w) * size + 1e-5), s = vec2(-d.y, d.x) * max(2.0, viewWidth / 960.0) / size;
    if (s.x < 0.0) s = -s; if (gl_VertexID % 2 != 0) s = -s;
    gl_Position = vec4(a.xy + s * a.w, a.zw); tint = vaColor;
}
#else
in vec4 tint;
/* RENDERTARGETS: 0,1 */
layout(location = 0) out vec4 color; layout(location = 1) out vec4 data;
void main() { color = vec4(pow(tint.rgb, vec3(2.2)), tint.a); data = vec4(0.0, 0.0, floor(5.0 / 16.0 * 255.0 + 0.5) * 256.0 / 65535.0, 0.0); }
#endif
