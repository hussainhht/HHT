import {
  Color, DoubleSide, MeshBasicMaterial, MeshStandardMaterial, Vector3, type Material, type Texture,
  type WebGLProgramParametersWithUniforms,
} from 'three';
import type { LayerScale, Triple } from './manifest';

export const lightingModes = {
  purple: { label: 'Purple RGB', led: 'purple', level: 1, day: 0.16, lamp: 0 },
  day: { label: 'Neutral daylight', led: 'off', level: 0, day: 1, lamp: 0 },
  study: { label: 'Warm study', led: 'off', level: 0, day: 0.18, lamp: 1 },
  night: { label: 'Night', led: 'purple', level: 0.7, day: 0.03, lamp: 0 },
  off: { label: 'RGB off', led: 'off', level: 0, day: 0.4, lamp: 0 },
} as const;
export type LightingMode = keyof typeof lightingModes;
export interface LightLevels { led: string; level: number; day: number; lamp: number }

/** The owner's LEDs: deep violet that clips towards magenta where it is bright, as in the photographs. */
const purple = new Color().setRGB(0.28, 0.008, 1);
// Light power per layer at slider position 1, relative to the powers in 3d-source/real-room/lights.py.
const gain = { day: 1.2, led: 1.15, lamp: 1.2 };
const dayColor = new Color().setRGB(0.93, 0.96, 1);
const lampColor = new Color().setRGB(1, 0.68, 0.38);

/** A light-emitting surface whose colour follows the remote. */
export type EmitterKind = 'led' | 'lamp' | 'fixed';
export interface Emitter { material: MeshBasicMaterial; kind: EmitterKind; color: Color; strength: number }

export class Lighting {
  readonly uniforms = {
    roomDay: { value: new Color() },
    roomLed: { value: new Color() },
    roomLamp: { value: new Color() },
    roomShade: { value: 0 },
    roomProbe: { value: new Vector3() },
    roomMin: { value: new Vector3() },
    roomMax: { value: new Vector3() },
    /** 1 while a composer tone-maps the frame, so screens can cancel it. */
    roomPost: { value: 0 },
  };
  private readonly color = purple.clone();
  private levels: LightLevels = { ...lightingModes.purple };

  constructor(probe: { position: Triple; min: Triple; max: Triple }) {
    this.uniforms.roomProbe.value.set(...probe.position);
    this.uniforms.roomMin.value.set(...probe.min);
    this.uniforms.roomMax.value.set(...probe.max);
    this.update(this.levels);
  }

  update(levels: LightLevels): void {
    this.levels = { ...levels };
    const { led, level, day, lamp } = levels;
    if (led === 'purple' || led === 'off') this.color.copy(purple);
    else this.color.set(led);
    this.uniforms.roomLed.value.copy(this.color).multiplyScalar(gain.led * (led === 'off' ? 0 : level));
    this.uniforms.roomDay.value.copy(dayColor).multiplyScalar(gain.day * day);
    this.uniforms.roomLamp.value.copy(lampColor).multiplyScalar(gain.lamp * lamp);
    this.uniforms.roomShade.value = lamp;
  }

  get current(): Readonly<LightLevels> { return this.levels; }

  apply(emitters: readonly Emitter[]): void {
    const led = this.levels.led === 'off' ? 0 : this.levels.level;
    for (const { material, kind, color, strength } of emitters) {
      if (kind === 'fixed') material.color.copy(color).multiplyScalar(strength);
      else if (kind === 'lamp') material.color.copy(lampColor).multiplyScalar(0.12 + strength * this.levels.lamp);
      // Diodes read as white-hot in the middle; unlit ones keep the look of a pale plastic diffuser.
      else material.color.copy(this.color).lerp(new Color(1, 1, 1), 0.14).multiplyScalar(strength * led).addScalar(0.02 + 0.34 * this.levels.day);
    }
  }
}

export interface Lightmaps { day: Texture; led: Texture; lamp: Texture; scale: LayerScale; size: number }
export interface Surface { map?: Texture | undefined; normalMap?: Texture | undefined }

const lightHead = (onVertices: boolean) => `
uniform vec3 roomScale;
uniform vec3 roomDay;
uniform vec3 roomLed;
uniform vec3 roomLamp;
${onVertices ? 'varying vec3 vRoomLight;' : 'uniform sampler2D roomLedMap;\nuniform sampler2D roomLampMap;'}
// Three greyscale light layers (stored as square roots) become one coloured light.
vec3 roomLight() {
  vec3 v = ${onVertices ? 'vRoomLight' : 'vec3(texture2D(lightMap, vLightMapUv).r, texture2D(roomLedMap, vLightMapUv).r, texture2D(roomLampMap, vLightMapUv).r)'};
  v *= v * roomScale;
  // The hot spot beside a light bar rolls off and its glow reaches further, as a phone camera records it.
  v.y *= 1.35 / (1.0 + 0.22 * v.y);
  return roomDay * v.x + roomLed * v.y + roomLamp * v.z;
}
// Sub-step grain: the wall glow is a long smooth gradient that 8 bits would show as bands.
float roomGrain(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))) - 0.5; }
`;
const reflectionHead = `
uniform vec3 roomProbe;
uniform vec3 roomMin;
uniform vec3 roomMax;
varying vec3 vRoomPosition;
#if defined( USE_ENVMAP ) && defined( ENVMAP_TYPE_PMREM )
// The captured room is projected onto its own walls, so floor and gloss reflections line up with it.
vec3 roomReflection(vec3 viewDir, vec3 normal, float roughness) {
  vec3 r = normalize(mix(reflect(-viewDir, normal), normal, pow4(roughness)));
  r = transformDirectionByInverseViewMatrix(r, viewMatrix);
  vec3 far = max((roomMin - vRoomPosition) / r, (roomMax - vRoomPosition) / r);
  vec3 hit = vRoomPosition + r * min(far.x, min(far.y, far.z));
  return textureLod(envMap, envMapRotation * (hit - roomProbe), roughnessToMip(roughness)).rgb * envMapIntensity;
}
#endif
`;

function replace(source: string, find: string, replacement: string): string {
  if (!source.includes(find)) throw new Error(`Room shader hook is missing: ${find}`);
  return source.replace(find, replacement);
}

type Shader = Pick<WebGLProgramParametersWithUniforms, 'fragmentShader' | 'vertexShader'>;
const basicLight = 'reflectedLight.indirectDiffuse += lightMapTexel.rgb * lightMapIntensity * RECIPROCAL_PI;';
const basicPlain = 'reflectedLight.indirectDiffuse += vec3( 1.0 );';
/** Even black plastic and lacquer return a little light; the source colours were picked by eye and sit lower. */
const albedoFloor = '#include <map_fragment>\ndiffuseColor.rgb = diffuseColor.rgb * 0.99 + 0.008;';
const grain = '#include <opaque_fragment>\ngl_FragColor.rgb *= 1.0 + 0.022 * roomGrain(gl_FragCoord.xy);';

interface LitVariant { unlit: boolean; shade: boolean; pile: boolean; onVertices: boolean }

export function patchLitShader(shader: Shader, { unlit, shade, pile, onVertices }: LitVariant): void {
  let fragment = replace(shader.fragmentShader, '#include <opaque_fragment>', grain);
  fragment = replace(fragment, '#include <map_fragment>', albedoFloor);
  const head = `${lightHead(onVertices)}${unlit ? '' : reflectionHead}${shade ? 'uniform float roomShade;\n' : ''}void main() {`;
  const light = `roomLight()${shade ? ' + vec3(1.5, 0.92, 0.5) * roomShade' : ''}`;
  if (onVertices) {
    // GLTFLoader names the baked light color; it is light here, not surface colour.
    shader.vertexShader = replace(shader.vertexShader, 'void main() {', 'attribute vec3 color;\nvarying vec3 vRoomLight;\nvoid main() {\nvRoomLight = color;');
  }
  if (unlit) {
    fragment = replace(fragment, 'void main() {', head);
    fragment = replace(fragment, onVertices ? basicPlain : basicLight, `reflectedLight.indirectDiffuse += ${light};`);
  } else {
    fragment = replace(fragment, 'void main() {', head);
    fragment = replace(fragment, '#include <lights_fragment_maps>', `
vec3 roomE = ${light};
irradiance += roomE * PI;
#if defined( USE_ENVMAP ) && defined( ENVMAP_TYPE_PMREM )
  // Dark, enclosed places must not mirror the bright room: baked light doubles as specular occlusion.
  vec3 roomMirror = roomReflection(geometryViewDir, geometryNormal, material.roughness);
  float roomOpen = clamp(dot(roomE, vec3(0.34)) / (dot(roomMirror, vec3(0.34)) + 0.003), 0.0, 1.0);
  radiance += roomMirror * mix(0.12, 1.0, sqrt(roomOpen));
#else
  radiance += roomE;
#endif${pile ? `
// Velour fibres scatter some light before it is dyed, most of all at grazing angles.
reflectedLight.indirectDiffuse += roomE * (0.012 + 0.09 * pow(1.0 - saturate(dot(geometryNormal, geometryViewDir)), 2.5));
// In a dim room the chair still reads as burgundy (p02), so its pile returns more of the little light there is.
reflectedLight.indirectDiffuse += roomE * diffuseColor.rgb * 0.7 * saturate(1.0 - roomDay.g);` : ''}`);
    shader.vertexShader = replace(replace(shader.vertexShader, 'void main() {', 'varying vec3 vRoomPosition;\nvoid main() {'),
      '#include <project_vertex>', '#include <project_vertex>\nvRoomPosition = (modelMatrix * vec4(transformed, 1.0)).xyz;');
  }
  shader.fragmentShader = fragment;
}

/** Real surface colour and relief, lit by the three baked layers. */
export function litMaterial(source: MeshStandardMaterial, lights: Lightmaps | LayerScale, { map, normalMap }: Surface, unlit: boolean, lighting: Lighting): Material {
  const { cutout, ns } = source.userData as { cutout?: string; ns?: number };
  const maps = 'scale' in lights ? lights : undefined;
  const scale = 'scale' in lights ? lights.scale : lights;
  const common = { color: source.color.clone(), map: map ?? null, lightMap: maps?.day ?? null, side: source.side } as const;
  const material = unlit ? new MeshBasicMaterial(common) : new MeshStandardMaterial({
    ...common, roughness: source.roughness, metalness: source.metalness, normalMap: normalMap ?? null,
  });
  if (material instanceof MeshStandardMaterial && normalMap) material.normalScale.setScalar(ns ?? 1);
  if (cutout === 'mask') {
    material.alphaTest = 0.5;
    material.side = DoubleSide;
  } else if (cutout) {
    material.transparent = true;
    material.depthWrite = false;
    material.polygonOffset = true;
    material.polygonOffsetFactor = -1;
  }
  const shade = source.name.endsWith('lamp_shade');
  const pile = /chair_velour|scarf_plush/.test(source.name);
  material.name = `lit:${source.name}`;
  material.customProgramCacheKey = () => `room-lit-${unlit}-${shade}-${pile}-${!maps}`;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, lighting.uniforms, {
      ...(maps ? { roomLedMap: { value: maps.led }, roomLampMap: { value: maps.lamp } } : {}),
      roomScale: { value: new Vector3(scale.day, scale.led, scale.lamp) },
    });
    patchLitShader(shader, { unlit, shade, pile, onVertices: !maps });
  };
  return material;
}

/** Display contents keep their exact colours: the frame's filmic curve is inverted when a composer applies one. */
export function screenMaterial(map: Texture, lighting: Lighting, exposure: number): MeshBasicMaterial {
  const material = new MeshBasicMaterial({ map, toneMapped: false });
  material.customProgramCacheKey = () => 'room-screen';
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { roomPost: lighting.uniforms.roomPost, roomExposure: { value: exposure } });
    shader.fragmentShader = replace(replace(shader.fragmentShader, 'void main() {', `
uniform float roomPost;
uniform float roomExposure;
vec3 roomUntone(vec3 c) {
  vec3 y = pow(min(c, vec3(0.82)), vec3(0.45454545));
  vec3 b = 0.5 - 1.7 * y, a = 6.2 * (1.0 - y);
  return ((sqrt(b * b + 0.24 * a * y) - b) / (2.0 * a) + 0.004) / roomExposure;
}
void main() {`), '#include <opaque_fragment>', '#include <opaque_fragment>\nif (roomPost > 0.5) gl_FragColor.rgb = roomUntone(gl_FragColor.rgb);');
  };
  return material;
}

/** Thin clear plastic; the captured room supplies its reflections. */
export function glassMaterial(source: MeshStandardMaterial): MeshStandardMaterial {
  return new MeshStandardMaterial({
    name: `glass:${source.name}`, color: source.color.clone(), roughness: 0.08, metalness: 0,
    transparent: true, opacity: 0.14, depthWrite: false, side: source.side,
  });
}

export function emitterFor(source: MeshStandardMaterial): Emitter {
  const name = source.name.replace(/^x_/, '');
  const kind: EmitterKind = name === 'lamp_bulb' ? 'lamp' : name === 'led_bar' || name === 'led_dot' ? 'led' : 'fixed';
  const strength = kind === 'lamp' ? 9 : name === 'led_bar' ? 9 : name === 'led_dot' ? 4.5 : name === 'ps5_light' ? 0.45 : 1.4;
  return { material: new MeshBasicMaterial({ name: `emit:${name}` }), kind, color: source.emissive.clone(), strength };
}
