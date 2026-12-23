/** Shaders of the About scene. The light sum and `develop` are the same as 3d-source/about/grade.py. */

/** A picture laid back over the shape it was taken of. Seen from its own camera it is the picture, pixel for pixel. */
export const ROOM_VERTEX = `#version 300 es
layout(location = 0) in vec3 corner;
layout(location = 1) in vec2 behind;
uniform mat4 toScreen;
uniform mat3 axes;
uniform vec3 eye;
uniform vec4 lens; // half width, height over width, shift
out vec3 ray;
out vec2 wall;
void main() {
  wall = behind;
  vec3 p = vec3((corner.x - .5 + lens.z) * 2. * lens.x, ((.5 - corner.y) * lens.y + lens.w) * 2. * lens.x, -1.) * corner.z;
  ray = vec3(corner.xy, 1.) * corner.z;
  gl_Position = toScreen * vec4(eye + axes * p, 1.);
}`;

export const ROOM_FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D day, sun, led, glow, lamp;
uniform vec4 levels; // day, sun, screens, lamp
uniform vec3 strips;
uniform float exposure, whole;
uniform bool torn;
uniform float wide; // width over height of the picture
uniform vec4 scaleA; // day, sun, led, glow
uniform float scaleB;
in vec3 ray;
in vec2 wall;
out vec4 color;

vec3 light(sampler2D from, vec2 at, float scale) { vec3 c = texture(from, at).rgb; return c * c * c * scale; }

vec3 develop(vec3 x) {
  const mat3 inset = mat3(.842479062253094, .0423282422610123, .0423756549057051, .0784335999999992, .878468636469772, .0784336, .0792237451477643, .0791661274605434, .879142973793104);
  const mat3 outset = mat3(1.19687900512017, -.0528968517574562, -.0529716355144438, -.0980208811401368, 1.15190312990417, -.0980434501171241, -.0990297440797205, -.0989611768448433, 1.15107367264116);
  x = clamp((log2(max(inset * x, 1e-10)) + 12.47393) / (4.026069 + 12.47393), 0., 1.);
  vec3 x2 = x * x, x4 = x2 * x2;
  x = 15.5 * x4 * x2 - 40.14 * x4 * x + 31.96 * x4 - 6.868 * x2 * x + .4298 * x2 + .1191 * x - .00232;
  x = pow(max(x, 0.), vec3(1.18));
  x = mix(vec3(dot(x, vec3(.2126, .7152, .0722))), x, 1.12);
  return clamp(outset * x, 0., 1.);
}

void main() {
  vec2 at = ray.xy / ray.z;
  if (torn) {
    // Pulled apart, a gap would smear the thing in front. It takes the colour of what is behind instead.
    vec2 dx = dFdx(at) * vec2(wide, 1.), dy = dFdy(at) * vec2(wide, 1.);
    float even = 2. * abs(dx.x * dy.y - dx.y * dy.x) / max(dot(dx, dx) + dot(dy, dy), 1e-14);
    at = mix(wall, at, smoothstep(.35, .8, even));
  }
  vec3 sum = vec3(0.);
  if (levels.x > 0.) sum += light(day, at, scaleA.x) * levels.x;
  if (levels.y > 0.) sum += light(sun, at, scaleA.y) * levels.y;
  if (strips.r + strips.g + strips.b > 0.) sum += light(led, at, scaleA.z) * strips;
  if (levels.z > 0.) sum += light(glow, at, scaleA.w) * levels.z;
  if (levels.w > 0.) sum += light(lamp, at, scaleB) * levels.w;
  // Fine grain, so slow gradients on the wall never show steps.
  float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5;
  color = vec4(develop(sum * exposure) + grain / 200., whole);
}`;

/** The monitor: whatever is playing, and what played before it, swapped by one straight edge. */
export const SCREEN_VERTEX = `#version 300 es
layout(location = 0) in vec3 corner;
layout(location = 1) in vec2 spot;
uniform mat4 toScreen;
out vec2 at;
void main() {
  at = spot;
  gl_Position = toScreen * vec4(corner, 1.);
  gl_Position.z -= .004 * gl_Position.w;
}`;

export const SCREEN_FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D now, before;
uniform vec2 cropNow, cropBefore; // share of the picture that fits the screen
uniform float turned, soft, on;
in vec2 at;
out vec4 color;
vec3 shown(sampler2D from, vec2 crop) { return texture(from, (at - .5) * crop + .5, soft).rgb; }
void main() {
  bool fresh = turned >= 0. ? at.y > 1. - turned : at.y < -turned;
  vec3 c = fresh ? shown(now, cropNow) : shown(before, cropBefore);
  // Out of focus the edge of the screen melts away with the picture on it.
  vec2 edge = min(at, 1. - at) / max(fwidth(at) * (soft > 0. ? exp2(soft) : 1.), 1e-5);
  color = vec4(c * on, soft > 0. ? clamp(min(edge.x, edge.y), 0., 1.) : 1.);
}`;

export const WHOLE_VERTEX = `#version 300 es
void main() { gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1., 0., 1.); }`;

/** Two views of the same moment. Where one of them could not see, the other fills in. */
export const BLEND_FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D from, to;
uniform float share;
uniform vec3 ground;
out vec4 color;
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy);
  vec4 a = texelFetch(from, p, 0), b = texelFetch(to, p, 0);
  float wa = a.a * (1. - share), wb = b.a * share, sum = wa + wb;
  color = vec4(sum > .00002 ? (a.rgb * wa + b.rgb * wb) / sum : ground, 1.);
}`;
