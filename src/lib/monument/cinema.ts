/**
 * PureCut's cinema. The strip carries one picture of every shot PureCut found in Tears of Steel (strip.json), wound three
 * times round the hall. The screen shows The Kiss (1896) twice in one film: as it was and as PureCut made it.
 */
import {
  AdditiveBlending, BufferAttribute, BufferGeometry, DoubleSide, Float32BufferAttribute, Group, LinearFilter, Mesh, PlaneGeometry, ShaderMaterial, Texture, Vector4, VideoTexture,
} from 'three';
import { clamp } from './curve';
import * as glsl from './glsl';
import type { Facts } from './model';
import type { Uniforms } from './props';
import strip from './strip.json';

const AV1 = 'video/mp4; codecs="av01.0.04M.08"';
/** Pieces per frame, enough for the turns round the rollers. */
const BEND = 8;
/** Metres the film runs in a second, and frames the light passes. */
const SPEED = 0.55;
const SCAN = 7;

function stripGeometry(shots: number): BufferGeometry {
  const at: number[] = [];
  const index: number[] = [];
  for (let n = 0; n < shots; n++) {
    const first = at.length / 3;
    for (let i = 0; i <= BEND; i++) at.push(n, i / BEND, 0, n, i / BEND, 1);
    for (let i = 0; i < BEND; i++) {
      const a = first + i * 2;
      index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('aFrame', new Float32BufferAttribute(at, 3));
  geometry.setIndex(new BufferAttribute(new Uint16Array(index), 1));
  return geometry;
}

/** Four faces of light from the lens to the edges of the screen; u runs along the light, v across it. */
function throwGeometry([lx, ly, lz]: readonly [number, number, number], s: Facts['hall']['screen']): BufferGeometry {
  const corner = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, z]) => [s.x + (x! * s.w) / 2, s.z + (z! * s.h) / 2, -s.y] as const);
  const position: number[] = [];
  const uv: number[] = [];
  corner.forEach((a, i) => {
    const b = corner[(i + 1) % 4]!;
    position.push(lx, lz, -ly, ...a, ...b);
    uv.push(0, 0.5, 1, 0, 1, 1);
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(position, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  return geometry;
}

export function createCinema(facts: Facts, shared: Uniforms, base: string) {
  const { shots, rollers, strip: lap, screen, lens } = facts.hall;
  const group = new Group();
  const shadows = new Group();
  const black = new Texture();
  const [across, near, far, turn] = rollers;
  const run = { value: 0 };
  const head = { value: 0 };
  const picture = { value: black as Texture };
  const sheet = { value: black as Texture };
  const split = { value: 0.5 };
  const beam = { value: 0 };
  const path = {
    uLoop: { value: new Vector4(across, near, far, turn) }, uLap: { value: new Vector4(lap.z, lap.rise, lap.laps, lap.high) }, uRun: run, uFrames: { value: shots },
  };
  const cuts = new Vector4(-1, -1, -1, -1).fromArray([...strip.silenced, -1, -1, -1, -1].slice(0, 4));

  const film = stripGeometry(shots);
  const ribbon = new Mesh(film, new ShaderMaterial({
    vertexShader: glsl.stripVertex, fragmentShader: glsl.stripFragment, side: DoubleSide,
    uniforms: { ...shared, ...path, uShots: sheet, uSheet: { value: new Vector4(strip.columns, strip.rows, strip.across, strip.up) }, uHead: head, uCuts: { value: cuts } },
  }));
  const caster = new Mesh(film, new ShaderMaterial({ vertexShader: glsl.stripDepthVertex, fragmentShader: glsl.depthFragment, side: DoubleSide, uniforms: path }));
  const canvas = new Mesh(new PlaneGeometry(screen.w, screen.h), new ShaderMaterial({
    vertexShader: glsl.paneVertex, fragmentShader: glsl.screenFragment, uniforms: { ...shared, uMap: picture, uSplit: split, uShape: { value: screen.w / screen.h } },
  }));
  canvas.position.set(screen.x, screen.z, -screen.y);
  const light = new Mesh(throwGeometry(lens, screen), new ShaderMaterial({
    vertexShader: glsl.beamVertex, fragmentShader: glsl.throwFragment, transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending, uniforms: { ...shared, uBeam: beam },
  }));
  light.renderOrder = 900;
  for (const mesh of [ribbon, caster, canvas, light]) mesh.frustumCulled = false;
  group.add(ribbon, canvas, light);
  shadows.add(caster);

  let video: HTMLVideoElement | undefined;
  let moving: VideoTexture | undefined;
  let rolling = false;
  let clock = 0;
  let held = 0;
  let wanted = 0.5;

  /** The film is asked for when the visitor comes near, and stands still while the hall is out of sight. */
  function roll(on: boolean): void {
    if (on === rolling) return;
    rolling = on;
    if (!on) return video?.pause();
    if (!video) {
      const made = document.createElement('video');
      Object.assign(made, { muted: true, loop: true, playsInline: true, preload: 'auto', disableRemotePlayback: true });
      made.src = `${base}kiss${made.canPlayType(AV1) ? '.av1' : ''}.mp4`;
      made.addEventListener('playing', () => {
        if (moving || !video) return;
        moving = new VideoTexture(made);
        moving.minFilter = moving.magFilter = LinearFilter;
        moving.generateMipmaps = false;
        // Not before a frame has arrived, so the still never gives way to black.
        const swap = (): void => { if (moving) picture.value = moving; };
        if ('requestVideoFrameCallback' in made) made.requestVideoFrameCallback(swap);
        else setTimeout(swap, 120);
      });
      video = made;
    }
    void video.play().catch(() => undefined); // the still stays
  }

  return {
    group, shadows, light: { x: screen.x, y: screen.z, z: -screen.y + 3.4 },
    /** Hand over the pictures once they are on the GPU. */
    show(kind: 'strip' | 'kiss', texture: Texture) {
      if (kind === 'strip') sheet.value = texture;
      else if (!moving) picture.value = texture;
    },
    /** Put the line between the two versions under the pointer; it stays there for a while. */
    wipe(x: number, y: number) {
      if (Math.abs(y - screen.z) > screen.h / 2 + 3 || Math.abs(x - screen.x) > screen.w / 2 + 4) return;
      wanted = clamp((x - screen.x) / screen.w + 0.5, 0.03, 0.97);
      held = 5;
    },
    update(dt: number, lamps: number, near01: number) {
      clock += dt;
      held = Math.max(0, held - dt);
      roll(near01 > 0 && dt > 0);
      run.value = clock * SPEED;
      head.value = (clock * SCAN) % shots;
      if (held === 0) wanted = 0.52 + 0.15 * Math.sin(clock * 0.42);
      split.value += (wanted - split.value) * (1 - Math.exp(-dt * (held > 0 ? 11 : 1.6)));
      beam.value = (0.03 + 0.21 * lamps) * near01;
      light.visible = beam.value > 0.002;
    },
    dispose() {
      roll(false);
      for (const texture of [black, sheet.value, picture.value, moving]) texture?.dispose();
      if (video) {
        video.removeAttribute('src');
        video.load();
        video = undefined;
      }
    },
  };
}
