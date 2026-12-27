/**
 * One lighting model for everything in the monument. Light arrives in four parts that are mixed live:
 * baked sky, baked sun bounce, baked lamps (all from Blender) and the sun itself with a real shadow map.
 */

export const COMMON = /* glsl */ `
  precision highp float;
  precision highp sampler2DShadow;

  uniform vec3 uSun, uSunColor, uSkyLight, uBounce, uLamp;
  uniform vec3 uZenith, uMid, uHorizon, uGlow;
  uniform float uStars, uFog, uExposure, uScreen, uTime, uMirror;
  uniform sampler2DShadow uShadow;
  uniform mat4 uShadowMatrix;
  uniform float uShadowSpan, uShadowTexel;
  uniform sampler2D uNoise;
  uniform vec4 uPoint;       // the one moving light: position and reach
  uniform vec3 uPointColor;
  uniform vec3 uEye;

  float hash12(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * .1031);
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
  }

  vec3 skyColor(vec3 d) {
    float h = max(d.y, 0.0);
    vec3 c = mix(uHorizon, uMid, smoothstep(0.0, .24, h));
    c = mix(c, uZenith, smoothstep(.14, .78, h));
    float s = max(dot(d, uSun), 0.0);
    c += uGlow * (pow(s, 5.0) * .35 + pow(s, 60.0) * .9);
    return c;
  }

  // No early returns in the next two: D3D compiles them into loops and then warns about the derivatives inside.
  vec3 stars(vec3 d) {
    vec2 p = vec2(atan(d.x, -d.z) * 90.0, asin(clamp(d.y, -1.0, 1.0)) * 110.0);
    float px = length(fwidth(p)) * .8;
    vec2 cell = floor(p);
    float r = hash12(cell);
    vec2 at = vec2(hash12(cell + 7.1), hash12(cell + 3.7)) * .7 + .15;
    float spark = 1.0 - smoothstep(0.0, max(min(px, .6), .05), length(fract(p) - at));
    return vec3(1.0, .93, .88) * spark * max(r - .955, 0.0) * 24.0 * uStars * smoothstep(.02, .3, d.y) * step(0.0, uMirror);
  }

  float sunlight(vec3 P, vec3 N) {
    float slope = sqrt(max(1.0 - pow(dot(N, uSun), 2.0), 0.0));
    vec4 q = uShadowMatrix * vec4(P + N * (uShadowTexel * (.6 + 2.4 * slope)) + uSun * .04, 1.0);
    vec3 c = q.xyz * .5 + .5;
    vec2 edge = abs(c.xy - .5);
    float s = uShadowSpan;
    float lit = textureLod(uShadow, vec3(c.xy + vec2(-.6, -.9) * s, c.z), 0.0)
              + textureLod(uShadow, vec3(c.xy + vec2(.9, -.6) * s, c.z), 0.0)
              + textureLod(uShadow, vec3(c.xy + vec2(.6, .9) * s, c.z), 0.0)
              + textureLod(uShadow, vec3(c.xy + vec2(-.9, .6) * s, c.z), 0.0);
    float outside = max(step(.495, max(edge.x, edge.y)), step(1.0, c.z));
    return mix(lit * .25, 1.0, outside);
  }

  vec3 lightPoint(vec3 P, vec3 N) {
    vec3 l = uPoint.xyz - P;
    float d2 = dot(l, l), r2 = uPoint.w * uPoint.w;
    float wrap = max((dot(N, l * inversesqrt(d2 + .0001)) + .25) / 1.25, 0.0);
    return uPointColor * wrap / (1.0 + d2 * 9.0 / r2) * (1.0 - smoothstep(0.0, r2 * 2.2, d2));
  }

  vec3 haze(vec3 c, vec3 P) {
    vec3 v = P - uEye;
    float d = length(v);
    vec3 dir = v / max(d, .001);
    float f = 1.0 - exp(-pow(d * uFog, 1.4));
    return mix(c, skyColor(normalize(vec3(dir.x, max(dir.y, .015), dir.z))), f);
  }

  // Khronos neutral without its toe: the toe eats the little green and blue that separate crimson from neon.
  vec3 tone(vec3 c) {
    c *= uExposure;
    float p = max(c.r, max(c.g, c.b));
    const float s = .7;
    float d = 1.0 - s;
    float n = p < s ? p : 1.0 - d * d / (p + d - s);
    c *= n / max(p, .0001);
    return mix(c, vec3(n), 1.0 - 1.0 / (.12 * (max(p, s) - max(n, s)) + 1.0));
  }

  vec4 finish(vec3 c) {
    if (uScreen < .5) return vec4(c, 1.0);
    c = tone(max(c, vec3(0.0)));
    c = mix(c * 12.92, 1.055 * pow(max(c, vec3(.0001)), vec3(1.0 / 2.4)) - .055, step(.0031308, c));
    return vec4(c + (hash12(gl_FragCoord.xy + fract(uTime) * 61.0) - .5) / 170.0, 1.0);
  }
`;

const PLASTER = /* glsl */ `
  // Trowelled plaster: slow colour drift, fine tooth and the day joints every 2.6 m that give the walls their scale.
  void plaster(vec3 P, inout vec3 N, inout vec3 albedo) {
    vec3 a = abs(N);
    vec2 uv = a.y > .6 ? P.xz : a.x > a.z ? P.zy : P.xy;
    vec4 big = texture2D(uNoise, uv * .021);
    vec4 mid = texture2D(uNoise, uv * .13 + .37);
    vec4 fine = texture2D(uNoise, uv * .9);
    float dist = length(P - uEye);
    float near = 1.0 - smoothstep(8.0, 60.0, dist);
    albedo *= 1.0 + (big.r - .5) * .26 + (mid.r - .5) * .16 + (fine.r - .5) * .16 * near;
    vec2 g = (mid.gb - .5) * .16 + (fine.gb - .5) * .2 * near;
    N = normalize(N + (a.y > .6 ? vec3(g.x, 0.0, g.y) : a.x > a.z ? vec3(0.0, g.y, g.x) : vec3(g.x, g.y, 0.0)));
    if (a.y < .5) {
      float y = P.y / 2.6;
      float w = fwidth(y);
      float line = 1.0 - smoothstep(.006, .006 + max(w * 1.3, .003), abs(fract(y + .5) - .5));
      albedo *= 1.0 - line * .34 * (1.0 - smoothstep(.02, .11, w));
    }
  }
`;

const PROJECT = /* glsl */ `
    vP = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * vec4(world.x, world.y * uMirror, world.z, 1.0);
`;

export const buildingVertex = /* glsl */ `
  uniform float uMirror;
  uniform vec3 uMin, uSpan;
  uniform vec3 uPalette[15];
  attribute vec4 aNormal;
  varying vec3 vP, vN, vAlbedo;
  varying float vLampFace, vSign;
  #ifdef LIGHTMAP
    attribute vec2 aUv;
    varying vec2 vUv;
  #else
    attribute vec3 aSky, aBounce, aLamp;
    varying vec3 vSky, vBounce, vLamp;
  #endif
  void main() {
    vec4 world = vec4(uMin + position * uSpan, 1.0);
    int id = int(aNormal.w * 127.0 + .5);
    vN = aNormal.xyz;
    vAlbedo = uPalette[id];
    vLampFace = id == 14 ? 1.0 : 0.0;
    vSign = id == 3 ? 1.0 : 0.0;
    #ifdef LIGHTMAP
      vUv = aUv;
    #else
      vSky = aSky; vBounce = aBounce; vLamp = aLamp;
    #endif
    ${PROJECT}
  }
`;

export const buildingFragment = /* glsl */ `
  ${COMMON}
  ${PLASTER}
  uniform vec3 uScale;       // sky, sun, lamp: what a full texel stands for
  varying vec3 vP, vN, vAlbedo;
  varying float vLampFace, vSign;
  #ifdef LIGHTMAP
    uniform sampler2D uLight;
    varying vec2 vUv;
    vec3 layer(float i) {
      float x = clamp(vUv.x, .001, .999);
      return texture2D(uLight, vec2((x + i) / 3.0, vUv.y)).rgb;
    }
  #else
    varying vec3 vSky, vBounce, vLamp;
  #endif
  void main() {
    if (uMirror < 0.0 && vP.y < 0.0) discard;
    vec3 N = normalize(vN), albedo = vAlbedo;
    #ifdef LIGHTMAP
      vec3 a = layer(0.0), b = layer(1.0), c = layer(2.0);
      plaster(vP, N, albedo);
    #else
      vec3 a = vSky, b = vBounce, c = vLamp;
      vec3 sign = vec3(1.0, .68, .48) * uLamp * vSign * .5;
    #endif
    vec3 e = a * a * uScale.x * uSkyLight + b * b * uScale.y * uBounce + c * c * uScale.z * uLamp;
    float ndl = dot(N, uSun);
    if (ndl > 0.0) e += uSunColor * ndl * sunlight(vP, normalize(vN));
    e += lightPoint(vP, N);
    #ifndef LIGHTMAP
      e += sign;
    #endif
    vec3 color = albedo * e;
    color = mix(color, vec3(1.0, .6, .33) * (uLamp.r * 2.6) + albedo * e, vLampFace);
    gl_FragColor = finish(haze(color, vP));
  }
`;

export const depthVertex = /* glsl */ `
  uniform vec3 uMin, uSpan;
  void main() { gl_Position = projectionMatrix * viewMatrix * vec4(uMin + position * uSpan, 1.0); }
`;
export const depthFragment = /* glsl */ `void main() { gl_FragColor = vec4(1.0); }`;

export const skyVertex = /* glsl */ `
  varying vec3 vDir;
  uniform mat4 uUnproject;
  void main() {
    vec4 f = uUnproject * vec4(position.xy, 1.0, 1.0);
    vDir = f.xyz / f.w - cameraPosition;
    gl_Position = vec4(position.xy, .99999, 1.0);
  }
`;
export const skyFragment = /* glsl */ `
  ${COMMON}
  varying vec3 vDir;
  void main() {
    vec3 d = normalize(vDir);
    d.y *= uMirror;
    gl_FragColor = finish(skyColor(d) + stars(d));
  }
`;

export const waterVertex = /* glsl */ `
  varying vec3 vP;
  varying vec4 vClip;
  uniform vec2 uCenter;
  void main() {
    vP = vec3(position.x + uCenter.x, 0.0, position.z + uCenter.y);
    gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0);
    vClip = gl_Position;
  }
`;
export const waterFragment = /* glsl */ `
  ${COMMON}
  varying vec3 vP;
  varying vec4 vClip;
  uniform sampler2D uReflection;
  uniform vec3 uDeep, uPool;
  uniform vec4 uPoolRect;
  uniform vec4 uRipple;      // pointer: x, z, age, strength
  void main() {
    vec3 v = uEye - vP;
    float dist = length(v);
    v /= dist;
    float calm = 1.0 - smoothstep(20.0, 260.0, dist);
    vec2 p = vP.xz;
    // Only the slow octaves of the noise: the fine ones break a reflection into confetti.
    vec2 n = (texture2D(uNoise, p * vec2(.021, .05) + uTime * vec2(.004, .006), 3.2).gb - .5) * 1.5
           + (texture2D(uNoise, p * vec2(.007, .018) - uTime * vec2(.001, .003), 3.2).gb - .5) * 1.8
           + (texture2D(uNoise, p * vec2(.09, .16) + uTime * vec2(-.01, .018), 2.4).gb - .5) * .7 * calm;
    float rd = length(p - uRipple.xy);
    float ring = sin(rd * 3.2 - uRipple.z * 7.0) * exp(-rd * .28) * exp(-uRipple.z * 1.1) * uRipple.w;
    n += (p - uRipple.xy) / max(rd, .2) * ring * .8;
    float inPool = step(uPoolRect.x, p.x) * step(p.x, uPoolRect.y) * step(uPoolRect.z, p.y) * step(p.y, uPoolRect.w);
    n *= mix(1.0, .6, inPool);
    vec3 N = normalize(vec3(n.x * .16, 1.0, n.y * .16));
    vec2 uv = vClip.xy / vClip.w * .5 + .5;
    uv += n * vec2(.022, .075) * mix(.3, 1.0, calm);
    vec3 refl = texture2D(uReflection, clamp(uv, .002, .998)).rgb;
    float F = .03 + .97 * pow(1.0 - max(dot(v, N), 0.0), 4.2);
    F = mix(F, max(F, .22), inPool);
    float sh = sunlight(vP, vec3(0.0, 1.0, 0.0));
    vec3 light = uSkyLight + uSunColor * max(uSun.y, 0.0) * sh;
    float net = texture2D(uNoise, p * .16 + n * .12 + uTime * .013).r * texture2D(uNoise, p * .23 - n * .1 - uTime * .011).r;
    vec3 body = mix(uDeep * light, uPool * (light * .85 + .02) * (.72 + net * 1.5), inPool);
    body += uPool * inPool * uLamp.r * .42 * (.5 + net * 1.6);
    body += (mix(uDeep, uPool, inPool) * .6 + .02) * lightPoint(vP, vec3(0.0, 1.0, 0.0));
    vec3 h = normalize(v + uSun);
    float glint = (pow(max(dot(N, h), 0.0), 420.0) * 5.0 + pow(max(dot(N, h), 0.0), 40.0) * .16 * (1.0 - calm)) * sh;
    vec3 c = mix(body, refl, clamp(F, 0.0, 1.0)) + uSunColor * glint;
    gl_FragColor = finish(haze(c, vP));
  }
`;

/** Instanced props: board tiles, documents, crates, the figure. A part may carry a colour of its own in aTint. */
export const propVertex = /* glsl */ `
  uniform float uMirror;
  attribute vec3 aAlbedo;
  attribute vec4 aTint;      // colour, and how far it replaces the instance's
  attribute vec2 aGlow;      // emission, share of sky light; a negative share is a flame, lit by nothing else
  varying vec3 vP, vN, vAlbedo;
  varying vec2 vGlow;
  void main() {
    vec4 world = modelMatrix * instanceMatrix * vec4(position, 1.0);
    vN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * (normal / vec3(dot(instanceMatrix[0].xyz, instanceMatrix[0].xyz), dot(instanceMatrix[1].xyz, instanceMatrix[1].xyz), dot(instanceMatrix[2].xyz, instanceMatrix[2].xyz))));
    vAlbedo = mix(aAlbedo, aTint.rgb, aTint.a);
    vGlow = aGlow;
    ${PROJECT}
  }
`;
export const propFragment = /* glsl */ `
  ${COMMON}
  uniform vec3 uAmbient;     // what the room around it adds after dark
  varying vec3 vP, vN, vAlbedo;
  varying vec2 vGlow;
  void main() {
    if (uMirror < 0.0 && vP.y < 0.0) discard;
    vec3 N = normalize(vN);
    vec3 e = (uSkyLight * (.62 + .38 * N.y) + uAmbient * uLamp * (.7 - .3 * N.y)) * vGlow.y + uBounce * .1;
    float ndl = dot(N, uSun);
    if (ndl > 0.0) e += uSunColor * ndl * sunlight(vP, N);
    e = (e + lightPoint(vP, N)) * step(-.001, vGlow.y);
    gl_FragColor = finish(haze(vAlbedo * (e + vGlow.x), vP));
  }
`;
export const propDepthVertex = /* glsl */ `
  void main() { gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.0); }
`;

export const planetVertex = /* glsl */ `
  uniform float uMirror;
  varying vec3 vP, vN, vS;
  void main() {
    vS = position;
    vN = normalize(mat3(modelMatrix) * normal);
    vec4 world = modelMatrix * vec4(position, 1.0);
    ${PROJECT}
  }
`;
export const planetFragment = /* glsl */ `
  ${COMMON}
  uniform vec3 uA, uB, uC;
  uniform float uKind, uSeed, uSelf;   // kind: 0 rock, 1 gas, 2 earth
  varying vec3 vP, vN, vS;
  float h3(vec3 p) { p = fract(p * .3183099 + vec3(.13, .19, .27)) * 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float n3(vec3 p) {
    vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z);
  }
  float fbm(vec3 p) { float s = 0.0, a = .54; for (int i = 0; i < 5; i++) { s += a * n3(p); p = p.yzx * 2.13 + vec3(1.2, 2.6, 4.1); a *= .48; } return s; }
  void main() {
    if (uMirror < 0.0 && vP.y < 0.0) discard;
    vec3 s = normalize(vS), p = s + vec3(uSeed, uSeed * .31, -uSeed * .71), N = normalize(vN);
    float t = fbm(p * 3.4);
    vec3 c;
    if (uKind > 1.5) {
      float land = smoothstep(.52, .56, t + .05 * fbm(p * 11.0));
      c = mix(mix(uB, uA, smoothstep(.3, .52, t)), mix(vec3(.05, .13, .07), vec3(.36, .3, .16), smoothstep(.56, .72, t)), land);
      float cloud = smoothstep(.5, .74, fbm(p * vec3(4.2, 8.0, 4.2) + vec3(uTime * .012, 2.4, 7.0)));
      c = mix(c, vec3(.86, .9, .95), cloud * .85);
      c = mix(c, vec3(.9), smoothstep(.86, .95, abs(s.y) + (t - .5) * .2));
    } else if (uKind > .5) {
      float b = .5 + .5 * sin((s.y * 6.0 + t * .5) * 3.2);
      c = mix(uB, uA, b); c = mix(c, uC, smoothstep(.6, .95, b * n3(p * vec3(6.0, 30.0, 6.0)) * 1.5));
    } else {
      c = mix(uB, uA, smoothstep(.3, .66, t)); c = mix(c, uC, smoothstep(.6, .8, fbm(p * 8.0)) * .6);
    }
    vec3 key = normalize(vec3(-.5, .62, .62));
    float d = max(dot(N, key), 0.0), rim = pow(1.0 - max(dot(N, normalize(uEye - vP)), 0.0), 3.2);
    vec3 e = uSkyLight * (.5 + .4 * N.y) + uSunColor * max(dot(N, uSun), 0.0) * sunlight(vP, N) + vec3(1.0, .88, .78) * (d * .95 + .04) * uSelf;
    gl_FragColor = finish(haze(c * e + uA * rim * (.5 * uSelf + .1), vP));
  }
`;

export const beamVertex = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vP;
  void main() { vUv = uv; vP = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0); }
`;
export const beamFragment = /* glsl */ `
  ${COMMON}
  varying vec2 vUv;
  varying vec3 vP;
  uniform float uBeam;
  void main() {
    float across = abs(vUv.y - .5) * 2.0;
    float a = pow(1.0 - across, 2.2) * pow(1.0 - vUv.x, 1.6) * uBeam;
    gl_FragColor = vec4(vec3(1.0, .82, .56) * a, a);
  }
`;

export const paneVertex = /* glsl */ `
  uniform float uMirror;
  varying vec2 vUv;
  varying vec3 vP;
  void main() {
    vUv = uv;
    vec4 world = modelMatrix * vec4(position, 1.0);
    ${PROJECT}
  }
`;
export const paneFragment = /* glsl */ `
  ${COMMON}
  uniform vec3 uColor;
  uniform float uLevel, uPicture;
  uniform sampler2D uMap;
  varying vec2 vUv;
  varying vec3 vP;
  void main() {
    if (uMirror < 0.0 && vP.y < 0.0) discard;
    if (uPicture > .5) {
      vec3 c = texture2D(uMap, vUv).rgb;
      if (uScreen > .5) { gl_FragColor = vec4(mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - .055, step(.0031308, c)), 1.0); return; }
      gl_FragColor = vec4(c, 1.0);
      return;
    }
    vec2 b = abs(vUv - .5) * 2.0;
    float soft = 1.0 - .35 * pow(max(b.x, b.y), 3.0);
    gl_FragColor = finish(haze(uColor * uLevel * soft, vP));
  }
`;

/** PureCut's strip of film: three laps round four rollers. A vertex knows its frame and its place on it; the path does the rest. */
const STRIP = /* glsl */ `
  uniform vec4 uLoop;        // half the distance across, near end, far end (plan metres), radius of the turns
  uniform vec4 uLap;         // height of the first lap, rise per lap, laps, height of the strip
  uniform float uRun, uFrames;
  attribute vec3 aFrame;     // number, and where on it: along and up, 0 to 1
  // Where the strip is after s metres: x and y in plan, and the direction it runs in.
  vec4 along(float s) {
    float a = uLoop.x, b = uLoop.z - uLoop.y, r = uLoop.w, q = 1.5707963 * r;
    s = mod(s + a, 4.0 * a + 2.0 * b + 4.0 * q);   // starts in the middle of the near side
    float side = 2.0 * a + q, end = b + q;
    vec2 at, go, turn;
    float d;
    if (s < side) { d = s; at = vec2(a, uLoop.y - r); go = vec2(-1.0, 0.0); turn = vec2(0.0, 1.0); at.x -= min(d, 2.0 * a); d -= 2.0 * a; }
    else if (s < side + end) { d = s - side; at = vec2(-a - r, uLoop.y); go = vec2(0.0, 1.0); turn = vec2(1.0, 0.0); at.y += min(d, b); d -= b; }
    else if (s < 2.0 * side + end) { d = s - side - end; at = vec2(-a, uLoop.z + r); go = vec2(1.0, 0.0); turn = vec2(0.0, -1.0); at.x += min(d, 2.0 * a); d -= 2.0 * a; }
    else { d = s - 2.0 * side - end; at = vec2(a + r, uLoop.z); go = vec2(0.0, -1.0); turn = vec2(-1.0, 0.0); at.y -= min(d, b); d -= b; }
    float w = max(d, 0.0) / r;
    return vec4(at + r * (go * sin(w) + turn * (1.0 - cos(w))), go * cos(w) + turn * sin(w));
  }
  vec3 strip(out vec3 inward, out float frame) {
    float lap = 4.0 * uLoop.x + 2.0 * (uLoop.z - uLoop.y) + 6.2831853 * uLoop.w;
    float whole = lap * uLap.z, pitch = whole / uFrames;
    float start = mod(aFrame.x * pitch + uRun, whole);
    float s = start + aFrame.y * pitch;
    vec4 p = along(s);
    float open = smoothstep(0.0, pitch, start) * (1.0 - smoothstep(whole - 2.0 * pitch, whole - pitch, start));
    inward = vec3(p.w, 0.0, p.z);
    frame = aFrame.x;
    return vec3(p.x, uLap.x + uLap.y * s / lap + (aFrame.z - .5) * uLap.w * open, -p.y);
  }
`;
export const stripVertex = /* glsl */ `
  uniform float uMirror;
  ${STRIP}
  varying vec3 vP, vN;
  varying vec2 vUv;
  varying float vFrame;
  void main() {
    vUv = aFrame.yz;
    vec4 world = vec4(strip(vN, vFrame), 1.0);
    ${PROJECT}
  }
`;
export const stripDepthVertex = /* glsl */ `
  ${STRIP}
  void main() { vec3 n; float f; gl_Position = projectionMatrix * viewMatrix * vec4(strip(n, f), 1.0); }
`;
export const stripFragment = /* glsl */ `
  ${COMMON}
  uniform sampler2D uShots;
  uniform vec4 uSheet;       // columns, rows, and the share of a cell that is picture
  uniform float uHead;       // the frame the light is passing
  uniform float uFrames;
  uniform vec4 uCuts;        // the shots with a silenced word (-1: none)
  varying vec3 vP, vN;
  varying vec2 vUv;
  varying float vFrame;
  void main() {
    if (uMirror < 0.0 && vP.y < 0.0) discard;
    float n = floor(vFrame + .5);
    // Four holes a frame along both edges, with round corners.
    vec2 hole = vec2((fract(vUv.x * 8.0) - .5) / 8.0 * 2.79, (min(vUv.y, 1.0 - vUv.y) - .066) * 1.55);
    vec2 h = abs(hole) - vec2(.075, .05) + .03;
    if (length(max(h, 0.0)) + min(max(h.x, h.y), 0.0) < .03) discard;
    vec2 pic = vec2((vUv.x - .5) / .955 + .5, (vUv.y - .125) / .75);
    vec2 soft = max(fwidth(pic), vec2(.0005));
    vec2 inside = 1.0 - smoothstep(vec2(.5) - soft, vec2(.5) + soft * .2, abs(pic - .5));
    float row = floor((n + .5) / uSheet.x);
    vec2 cell = vec2(n - row * uSheet.x, row);
    vec2 at = (vec2(cell.x, uSheet.y - 1.0 - cell.y) + .5 + (clamp(pic, 0.0, 1.0) - .5) * uSheet.zw) / uSheet.xy;
    vec3 c = texture2D(uShots, at).rgb;
    c *= c;
    float d = abs(n - uHead);
    d = min(d, uFrames - d);
    float pass = exp(-d * d * .16);
    bool cut = any(lessThan(abs(uCuts - n), vec4(.5)));
    vec3 e = uSkyLight * .55 + uSunColor * .3 * abs(dot(normalize(vN), uSun)) + vec3(.3, .28, .26) + vec3(.62, .58, .54) * uLamp + vec3(1.0, .8, .66) * pass * 1.1;
    vec3 film = vec3(.018, .012, .013) * (uSkyLight + uSunColor * .4 + .5);
    vec3 col = mix(film, c * e, inside.x * inside.y);
    // The sound runs beside the picture. Where a word was silenced, the edge is red.
    if (cut && inside.y < .5) col = vec3(.9, .055, .05) * (.55 + pass);
    gl_FragColor = finish(haze(col, vP));
  }
`;

/** The screen: both versions of the film lie one above the other in one picture; the original is left of the line. */
export const screenFragment = /* glsl */ `
  ${COMMON}
  uniform sampler2D uMap;
  uniform float uSplit, uShape;
  varying vec2 vUv;
  varying vec3 vP;
  void main() {
    if (uMirror < 0.0 && vP.y < 0.0) discard;
    float right = step(uSplit, vUv.x);
    vec3 c = texture2D(uMap, vec2(vUv.x, clamp(vUv.y, .004, .996) * .5 + .5 * (1.0 - right))).rgb;
    float d = abs(vUv.x - uSplit), w = max(fwidth(vUv.x), .0035);
    float line = 1.0 - smoothstep(w * .5, w * 1.2, d);
    // A pointed handle at both ends, like the playhead in the Review Studio.
    float y = min(vUv.y, 1.0 - vUv.y) / uShape;
    line = max(line, step(d + y * .7, .024));
    c = mix(c * vec3(1.0, .97, .92), vec3(.94, .16, .16), line);
    if (uScreen < .5) c = pow(c, vec3(2.2));
    gl_FragColor = vec4(c, 1.0);
  }
`;
/** Light on its way from the lens to the screen, seen in the dust. */
export const throwFragment = /* glsl */ `
  ${COMMON}
  varying vec2 vUv;
  varying vec3 vP;
  uniform float uBeam;
  void main() {
    float dust = texture2D(uNoise, vec2(vUv.x * 2.2 - uTime * .012, vUv.y * .8 + uTime * .006)).r;
    float a = uBeam * (.35 + dust) * pow(1.0 - vUv.x, .8) * smoothstep(0.0, .02, vUv.x);
    gl_FragColor = vec4(vec3(1.0, .93, .82) * a, a);
  }
`;
