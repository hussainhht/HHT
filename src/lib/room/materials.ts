import {
  Color, MeshBasicMaterial, MeshStandardMaterial, type AmbientLight, type HemisphereLight, type Material,
  type PointLight, type Texture, type WebGLProgramParametersWithUniforms,
} from 'three';

export interface RoomLight {
  light: PointLight | AmbientLight | HemisphereLight;
  intensity: number;
  led: boolean;
}

/** An emissive material the lighting remote drives; the authored colour and strength are kept. */
export interface Emitter {
  material: MeshStandardMaterial;
  color: Color;
  intensity: number;
  group: 'led' | 'ambient';
}

export interface Lit {
  lights: RoomLight[];
  emitters: Emitter[];
}

export interface Atlas {
  full: Texture;
  base: Texture;
  size: number;
}

/** Same name rule the bake uses to split the `led` light group from everything else. */
export const ledNames = /(^led_|^neon_|cove_strip|desk_strip|mouse_led|lightcube_glow|shelf_sign|led_string)/i;
export const lampNames = /(lamp|bulb|orb)/i;

export class Lighting {
  private readonly authored: Color;
  private readonly chosen: Color;
  readonly uniforms = {
    roomLedColor: { value: new Color(1, 1, 1) },
    roomLedTint: { value: 0 },
    roomLedLevel: { value: 1 },
    roomAmbient: { value: 1 },
  };
  private tinted = false;
  private led = 1;
  private ambient = 1;

  constructor(color: string) {
    this.authored = new Color(color);
    this.chosen = this.authored.clone();
  }

  /** `crimson` is the baked colour; any other hex re-tints the LED share of the bake. */
  update(color: string, level: number, ambient: number): void {
    this.tinted = color !== 'crimson' && color !== 'off';
    if (this.tinted) this.chosen.set(color);
    else this.chosen.copy(this.authored);
    this.led = color === 'off' ? 0 : level;
    this.ambient = ambient;
    this.uniforms.roomLedColor.value.copy(this.tinted ? this.chosen : new Color(1, 1, 1));
    this.uniforms.roomLedTint.value = this.tinted ? 1 : 0;
    this.uniforms.roomLedLevel.value = this.led;
    this.uniforms.roomAmbient.value = ambient;
  }

  /** Overall energy of the room, used to scale the screen-independent environment light. */
  get energy(): number {
    return Math.max(this.led, this.ambient);
  }

  apply({ lights, emitters }: Lit): void {
    for (const { light, intensity, led } of lights) {
      light.intensity = intensity * (led ? this.led : this.ambient);
      if (led) light.color.copy(this.chosen);
    }
    for (const { material, color, intensity, group } of emitters) {
      const isLed = group === 'led';
      material.emissive.copy(isLed && this.tinted ? this.chosen : color);
      material.emissiveIntensity = intensity * (isLed ? this.led : this.ambient);
    }
  }
}

const shaderHead = `
uniform sampler2D roomBase;
uniform vec3 roomLedColor;
uniform float roomLedTint;
uniform float roomLedLevel;
uniform float roomAmbient;
uniform float roomScale;
uniform vec3 roomMetalColor;
// base + (full - base) * ledColor * ledLevel. A non-crimson choice takes the LED share's
// strongest channel as its intensity, because a crimson bake holds almost no green or blue.
vec3 roomLighting(vec3 full, vec3 base) {
  vec3 led = max(vec3(0.0), full - base);
  led = mix(led, max(led.r, max(led.g, led.b)) * roomLedColor, roomLedTint);
  return base * roomAmbient + led * roomLedLevel;
}
`;

function replace(source: string, find: string, replacement: string): string {
  if (!source.includes(find)) throw new Error(`Room shader hook is missing: ${find}`);
  return source.replace(find, replacement);
}

export function patchBakeShader(shader: Pick<WebGLProgramParametersWithUniforms, 'fragmentShader'>, unlit: boolean): void {
  let fragment = shaderHead + shader.fragmentShader;
  if (unlit) {
    fragment = replace(fragment, '#include <map_fragment>',
      'diffuseColor.rgb *= roomScale * roomLighting(texture2D(map, vMapUv).rgb, texture2D(roomBase, vMapUv).rgb);');
  } else {
    fragment = replace(fragment, '#include <emissivemap_fragment>',
      'totalEmissiveRadiance *= roomLighting(texture2D(emissiveMap, vEmissiveMapUv).rgb, texture2D(roomBase, vEmissiveMapUv).rgb);');
    // The coloured F0 keeps metal reflections tinted; zero diffuse stops the bake being lit twice.
    fragment = replace(fragment, 'vec4 diffuseColor = vec4( diffuse, opacity );', 'vec4 diffuseColor = vec4( roomMetalColor, opacity );');
    fragment = replace(fragment, '#include <lights_physical_fragment>',
      '#include <lights_physical_fragment>\nmaterial.diffuseContribution = vec3(0.0);');
  }
  shader.fragmentShader = fragment;
}

export function bakedMaterial(source: MeshStandardMaterial, atlas: Atlas, scale: number, unlit: boolean, lighting: Lighting): Material {
  const material = unlit
    ? new MeshBasicMaterial({ map: atlas.full, side: source.side })
    : new MeshStandardMaterial({
        color: 0, emissive: 0xffffff, emissiveMap: atlas.full, emissiveIntensity: scale,
        roughness: source.roughness, metalness: source.metalness, side: source.side,
      });
  const metalColor = source.color.clone();
  material.name = `baked:${source.name}`;
  material.customProgramCacheKey = () => `room-bake-v2-${unlit}`;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, lighting.uniforms, {
      roomBase: { value: atlas.base },
      roomScale: { value: scale },
      roomMetalColor: { value: metalColor },
    });
    patchBakeShader(shader, unlit);
  };
  return material;
}

/** Thin transparent surface; the environment map supplies its reflections. */
export function glassMaterial(source: MeshStandardMaterial): MeshStandardMaterial {
  const isClear = !source.transparent || source.opacity <= 0.25;
  const isWindow = source.name.endsWith('room_window_glass');
  const isAcrylic = source.name.endsWith('tech_acrylic_frost');
  return new MeshStandardMaterial({
    name: `glass:${source.name}`,
    color: source.color.clone(),
    roughness: isAcrylic ? 0.29 : Math.min(source.roughness, 0.1),
    metalness: 0,
    transparent: true,
    opacity: isWindow ? 0.045 : isAcrylic ? 0.42 : isClear ? 0.16 : source.opacity,
    depthWrite: false,
    envMapIntensity: isWindow ? 0.45 : isClear ? 1.35 : 0.85,
    side: source.side,
  });
}
