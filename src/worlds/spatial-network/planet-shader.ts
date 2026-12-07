export const planetVertex = /* glsl */ `
  varying vec3 vSurface;
  varying vec3 vWorld;
  varying vec3 vNormal;

  void main() {
    vSurface = normalize(position);
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    vNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

export const planetFragment = /* glsl */ `
  uniform vec3 uAccent;
  uniform vec3 uHighlight;
  uniform vec3 uShade;
  uniform float uAmbient;
  uniform float uDirectional;
  uniform float uGas;
  uniform float uEarth;
  uniform float uSun;
  uniform float uRock;
  uniform float uBandCount;
  uniform float uSeed;
  uniform float uTime;
  varying vec3 vSurface;
  varying vec3 vWorld;
  varying vec3 vNormal;

  float hash(vec3 p) {
    p = fract(p * 0.3183099 + vec3(.13, .19, .27)) * 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }

  float noise(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x),
          mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
      mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x),
          mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
  }

  float fbm(vec3 p) {
    float sum = 0.0;
    float amplitude = 0.53;
    for (int i = 0; i < 4; i++) {
      sum += amplitude * noise(p);
      p = p.yzx * 2.13 + vec3(1.2, 2.6, 4.1);
      amplitude *= 0.48;
    }
    return sum;
  }

  void main() {
    vec3 surface = normalize(vSurface);
    vec3 p = surface + vec3(uSeed, uSeed * .31, -uSeed * .71);
    float terrain = fbm(p * (3.0 + uRock * 2.0));
    float latitude = surface.y + .02 * terrain;
    float bands = sin((latitude * uBandCount + terrain * (.26 - uGas * .14)) * 6.283);
    float streaks = noise(p * vec3(15.0, 49.0, 15.0));
    float strata = smoothstep(-.62, .86, bands + (streaks - .5) * .65);
    float grain = noise(p * 77.0) - .5;
    vec3 mineral = mix(uShade * .52, uAccent * .9, smoothstep(.19, .78, terrain));
    mineral = mix(mineral, uHighlight, smoothstep(.57, .93, terrain + strata * .12) * .48);
    mineral += grain * (.046 + uRock * .055);
    vec3 gas = mix(uShade * .57, uAccent, strata * .72 + .15);
    gas = mix(gas, uHighlight, smoothstep(.72, .97, strata) * (.20 + streaks * .28));
    gas += (streaks - .5) * .065 + grain * .02;
    vec3 color = mix(mineral, gas, uGas);

    if (uEarth > .001) {
      float continent = smoothstep(.485, .538, terrain + strata * .025);
      vec3 land = mix(vec3(.043, .12, .084), vec3(.32, .34, .17), smoothstep(.44, .74, terrain));
      vec3 ocean = mix(uShade * .45, uAccent * .51, terrain + strata * .11);
      vec3 earth = mix(ocean, land, continent);
      float cloud = fbm(p * vec3(7.1, 12.0, 7.1) + vec3(0.0, 2.4, 7.0));
      float cloudCover = smoothstep(.51, .79, cloud + strata * .036);
      float ice = smoothstep(.84, .99, abs(surface.y) + (terrain - .5) * .18);
      earth = mix(earth, vec3(.76, .88, 1.0), max(cloudCover * .79, ice * .79));
      color = mix(color, earth, uEarth);
    }

    vec3 normal = normalize(vNormal);
    vec3 eye = normalize(cameraPosition - vWorld);
    float light = dot(normal, normalize(vec3(-.73, .57, .79)));
    float day = smoothstep(-.27, .66, light);
    float rim = pow(1.0 - clamp(dot(normal, eye), 0.0, 1.0), 3.7);
    vec3 night = vec3(.003, .006, .018) + color * uAmbient * .32;
    color = mix(night, color * (.58 + uDirectional * .19), day);
    color += rim * uAccent * (.13 + max(0.0, light) * .69);

    if (uSun > .001) {
      float plasma = fbm(p * 9.6 + vec3(uTime * .16, -uTime * .11, uTime * .09));
      float flare = smoothstep(.27, .76, plasma + strata * .06);
      vec3 emission = mix(uShade, uHighlight * 1.28, flare);
      emission += uAccent * (.19 + rim * .64 + grain * .17);
      color = mix(color, emission, uSun);
    }

    gl_FragColor = vec4(max(color, vec3(0)), 1.0);
    #include <colorspace_fragment>
  }
`;
