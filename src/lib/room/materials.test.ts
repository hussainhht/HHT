import { MeshStandardMaterial, ShaderLib } from 'three';
import { describe, expect, it } from 'vitest';
import { emitterFor, Lighting, lightingModes, patchLitShader } from './materials';

const probe = { position: [1.75, 1.25, -1.75], min: [0, 0, -3.6], max: [3.3, 2.8, 0] } as const;
const lighting = () => new Lighting(probe as unknown as ConstructorParameters<typeof Lighting>[0]);

describe('baked light shader', () => {
  const flags = [true, false];
  const variants = flags.flatMap((unlit) => flags.flatMap((onVertices) => flags.flatMap((shade) => flags.map((pile) => ({ unlit, onVertices, shade, pile })))));

  it.each(variants)('finds every Three.js hook: %o', (variant) => {
    const { vertexShader, fragmentShader } = variant.unlit ? ShaderLib.basic : ShaderLib.standard;
    const shader = { vertexShader, fragmentShader };
    expect(() => patchLitShader(shader, variant)).not.toThrow();
    expect(shader.fragmentShader).toContain('roomLight()');
    expect(shader.fragmentShader.includes('uniform sampler2D roomLedMap')).toBe(!variant.onVertices);
    expect(shader.vertexShader.includes('vRoomLight = color')).toBe(variant.onVertices);
    // Fibre sheen needs a view direction, which the cheap unlit path does not have.
    expect(shader.fragmentShader.includes('Velour')).toBe(variant.pile && !variant.unlit);
  });

  it('reports a missing hook instead of rendering a black room', () => {
    expect(() => patchLitShader({ vertexShader: 'void main() {}', fragmentShader: 'void main() {}' }, { unlit: false, onVertices: false, shade: false, pile: false }))
      .toThrow(/shader hook is missing/);
  });
});

describe('lighting modes', () => {
  it('mixes the three layers for each mode', () => {
    const light = lighting();
    for (const mode of Object.values(lightingModes)) {
      light.update(mode);
      const { roomDay, roomLed, roomLamp } = light.uniforms;
      expect(roomLed.value.b > 0).toBe(mode.level > 0);
      expect(roomLamp.value.r > 0).toBe(mode.lamp > 0);
      expect(roomDay.value.g).toBeGreaterThan(0);
    }
  });

  it('keeps unlit diodes pale in daylight and dark at night', () => {
    const source = new MeshStandardMaterial({ name: 'x_led_dot', emissive: 0xffffff });
    const diode = emitterFor(source);
    const light = lighting();
    light.update(lightingModes.day);
    light.apply([diode]);
    const day = diode.material.color.g;
    light.update({ led: 'off', level: 0, day: 0, lamp: 0 });
    light.apply([diode]);
    expect(day).toBeGreaterThan(0.3);
    expect(diode.material.color.g).toBeLessThan(0.05);
  });
});
