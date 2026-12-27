/**
 * The monument, rendered. One canvas behind the page; index.ts tells it where on the walk to stand and what hour it is.
 * Per frame: a sun shadow map, a half-size mirrored pass for the water (only where water is in view), then the picture.
 */
import {
  BufferGeometry, Color, DataTexture, DepthTexture, DoubleSide, Group, HalfFloatType, LessEqualCompare, LinearFilter, LinearMipmapLinearFilter, LinearSRGBColorSpace, Matrix4, Mesh, NoToneMapping,
  InstancedMesh, OrthographicCamera, PerspectiveCamera, PlaneGeometry, RepeatWrapping, RGBAFormat, Scene, ShaderMaterial, SRGBColorSpace, Texture, UnsignedByteType, UnsignedIntType, Vector2, Vector3,
  Vector4, WebGLRenderer, WebGLRenderTarget,
} from 'three';
import { closeContext } from './context';
import * as glsl from './glsl';
import { clamp, smooth, window4 } from './curve';
import { lightAt, linear, type RGB } from './hours';
import { loadModel } from './model';
import { createArena } from './arena';
import { createCinema } from './cinema';
import { createPath, CUT, STOP, type Pose } from './path';
import { createBeacon, createBoard, createDocuments, createPeople, createPlanets, createWindows, type Match, type Uniforms } from './props';

export interface MonumentOptions {
  gl: WebGL2RenderingContext;
  base: string;
  picture: string;
  match: Match;
  day: number;
  dpr: number;
  coarse: boolean;
}

export interface Monument {
  /** Move along the walk. */
  seek(t: number): void;
  setDay(day: number): void;
  /** 0 = the sun is still below the sea, 1 = its place for this hour. */
  setDawn(v: number): void;
  pointer(x: number, y: number, inside: boolean): void;
  tap(x: number, y: number): void;
  focusWindow(id: string | null): void;
  /** Draw one frame, advancing ambient motion by dt seconds. */
  frame(dt: number): void;
  resize(width: number, height: number, dpr: number): void;
  readonly canvas: HTMLCanvasElement;
  readonly rest: Promise<void>;
  dispose(): void;
}

/** Camera layer for the mirror pass between walls, where the only water in view is the far sea. */
const SKY_ONLY = 1;
const yieldMain = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

/** A tiling noise tile: value in r, its slope in g and b. Made here so nothing has to be downloaded. */
function noiseTexture(size = 256): DataTexture {
  const h = new Float32Array(size * size);
  let amp = 1;
  let total = 0;
  for (let cells = 8; cells <= 128; cells *= 2) {
    const grid = Float32Array.from({ length: cells * cells }, (_, i) => {
      const x = Math.sin(i * 12.9898 + cells * 78.233) * 43758.5453;
      return x - Math.floor(x);
    });
    const at = (x: number, y: number) => grid[(y % cells) * cells + (x % cells)]!;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const u = (x / size) * cells;
        const v = (y / size) * cells;
        const i = Math.floor(u);
        const j = Math.floor(v);
        const fx = (u - i) ** 2 * (3 - 2 * (u - i));
        const fy = (v - j) ** 2 * (3 - 2 * (v - j));
        h[y * size + x]! += amp * ((at(i, j) * (1 - fx) + at(i + 1, j) * fx) * (1 - fy) + (at(i, j + 1) * (1 - fx) + at(i + 1, j + 1) * fx) * fy);
      }
    }
    total += amp;
    amp *= 0.56;
  }
  const data = new Uint8Array(size * size * 4);
  const get = (x: number, y: number) => h[((y + size) % size) * size + ((x + size) % size)]! / total;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const o = (y * size + x) * 4;
      data[o] = clamp((get(x, y) - 0.5) * 1.7 + 0.5) * 255;
      data[o + 1] = clamp((get(x + 1, y) - get(x - 1, y)) * 9 + 0.5) * 255;
      data[o + 2] = clamp((get(x, y + 1) - get(x, y - 1)) * 9 + 0.5) * 255;
      data[o + 3] = 255;
    }
  }
  const tex = new DataTexture(data, size, size, RGBAFormat, UnsignedByteType);
  tex.wrapS = tex.wrapT = RepeatWrapping;
  tex.magFilter = LinearFilter;
  tex.minFilter = LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

async function loadImage(url: string, signal: AbortSignal, srgb = false): Promise<Texture> {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(`monument: HTTP ${response.status} for ${url}`);
  const bitmap = await createImageBitmap(await response.blob(), { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
  if (signal.aborted) { bitmap.close(); signal.throwIfAborted(); }
  const texture = new Texture(bitmap);
  texture.addEventListener('dispose', () => bitmap.close());
  texture.flipY = false;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.anisotropy = 4;
  if (srgb) texture.colorSpace = SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

export async function createMonument(options: MonumentOptions, signal: AbortSignal): Promise<Monument> {
  const { gl, base, coarse } = options;
  const early = ['gate', 'drum', 'tower'];
  const [model, first] = await Promise.all([
    loadModel(`${base}monument.bin`, signal),
    Promise.all(early.map((g) => loadImage(`${base}light-${g}.webp`, signal))),
  ]);
  signal.throwIfAborted();
  const { facts, scale } = model;
  const canvas = gl.canvas as HTMLCanvasElement;
  const renderer = new WebGLRenderer({ canvas, context: gl });
  renderer.toneMapping = NoToneMapping;
  // The shaders finish their own colour (`finish` in glsl.ts). Naming sRGB here would change no pixel, but three keys
  // programs on it, so every material would compile twice and swap programs between the mirror pass and the picture.
  renderer.outputColorSpace = LinearSRGBColorSpace;
  renderer.autoClear = false;
  renderer.debug.checkShaderErrors = import.meta.env.DEV; // reading the logs back blocks on the GPU
  renderer.setClearColor(new Color(0, 0, 0), 1);

  /* ── uniforms shared by every material ── */
  const shadowSize = coarse ? 1024 : 2048;
  const shadowTarget = new WebGLRenderTarget(shadowSize, shadowSize, { depthBuffer: true, generateMipmaps: false });
  shadowTarget.depthTexture = new DepthTexture(shadowSize, shadowSize, UnsignedIntType);
  shadowTarget.depthTexture.compareFunction = LessEqualCompare;
  shadowTarget.depthTexture.magFilter = shadowTarget.depthTexture.minFilter = LinearFilter;
  const reflection = new WebGLRenderTarget(4, 4, {
    type: renderer.extensions.has('EXT_color_buffer_float') ? HalfFloatType : UnsignedByteType,
    depthBuffer: true, generateMipmaps: false, samples: 0,
  });

  const vec3 = () => ({ value: new Vector3() });
  const num = (value = 0) => ({ value });
  const u = {
    uSun: vec3(), uSunColor: vec3(), uSkyLight: vec3(), uBounce: vec3(), uLamp: vec3(),
    uZenith: vec3(), uMid: vec3(), uHorizon: vec3(), uGlow: vec3(),
    uStars: num(), uFog: num(0.002), uExposure: num(1), uScreen: num(1), uTime: num(), uMirror: num(1),
    uShadow: { value: shadowTarget.depthTexture }, uShadowMatrix: { value: new Matrix4() }, uShadowSpan: num(1 / shadowSize), uShadowTexel: num(0.04),
    uNoise: { value: noiseTexture(coarse ? 128 : 256) }, uPoint: { value: new Vector4(0, -100, 0, 1) }, uPointColor: vec3(), uEye: vec3(),
  };
  const shared = u as unknown as Uniforms;

  const scene = new Scene();
  const shadows = new Scene();
  scene.matrixWorldAutoUpdate = true;

  await yieldMain(); // set up in short turns, so the page never stops answering
  /* ── the building ── */
  const palette = model.palette.map((hex) => new Vector3(...linear(hex)));
  const blank = new DataTexture(new Uint8Array([120, 110, 108, 255]), 1, 1, RGBAFormat, UnsignedByteType);
  blank.needsUpdate = true;
  const lightmaps = new Map<string, { value: Texture }>();
  const order = new Map<Mesh, number>();
  let firstLit: Mesh | null = null;
  let firstSoft: Mesh | null = null;
  let firstCaster: Mesh | null = null;
  for (const part of model.parts) {
    const own = { uMin: { value: part.min }, uSpan: { value: part.span } };
    let light = lightmaps.get(part.group);
    if (!light) lightmaps.set(part.group, (light = { value: blank }));
    const material = new ShaderMaterial({
      vertexShader: glsl.buildingVertex, fragmentShader: glsl.buildingFragment, side: DoubleSide,
      defines: part.lit ? { LIGHTMAP: '' } : {},
      uniforms: { ...shared, ...own, uPalette: { value: palette }, uLight: light, uScale: { value: new Vector3(scale.sky, scale.sun, scale.lamp) } },
    });
    const mesh = new Mesh(part.geometry, material);
    order.set(mesh, part.min.z + part.span.z / 2);
    if (part.lit && !firstLit) firstLit = mesh;
    if (!part.lit && !firstSoft) firstSoft = mesh;
    scene.add(mesh);
    const depth = new ShaderMaterial({ vertexShader: glsl.depthVertex, fragmentShader: glsl.depthFragment, uniforms: own, side: DoubleSide });
    const caster = new Mesh(part.geometry, depth);
    if (!firstCaster) firstCaster = caster;
    shadows.add(caster);
  }
  early.forEach((g, i) => { lightmaps.get(g)!.value = first[i]!; });

  await yieldMain();
  /* ── what stands in it ── */
  const propDepth = new ShaderMaterial({ vertexShader: glsl.propDepthVertex, fragmentShader: glsl.depthFragment, side: DoubleSide });
  const people = createPeople(shared, propDepth);
  const planets = createPlanets(facts, shared);
  const board = createBoard(facts, options.match, shared, propDepth);
  const documents = createDocuments(facts, shared, propDepth);
  const beacon = createBeacon(facts, shared);
  const arena = createArena(facts, shared, propDepth);
  const cinema = createCinema(facts, shared, base);
  const picture: { value: Texture | null } = { value: blank };
  const windows = createWindows(facts, shared, picture);
  scene.add(people.mesh, planets.group, board.props.mesh, documents.props.mesh, beacon.group, windows.group, arena.group, cinema.group);
  shadows.add(people.shadow, board.props.shadow, documents.props.shadow, arena.shadows, cinema.shadows);

  await yieldMain();
  /* ── sea and sky ── */
  const uDeep = vec3();
  const uPool = vec3();
  const uRipple = { value: new Vector4(0, 0, 9, 0) };
  const uCenter = { value: new Vector2() };
  const water = new Mesh(
    new PlaneGeometry(2400, 2400).rotateX(-Math.PI / 2),
    new ShaderMaterial({
      vertexShader: glsl.waterVertex, fragmentShader: glsl.waterFragment,
      uniforms: { ...shared, uReflection: { value: reflection.texture }, uDeep, uPool, uRipple, uCenter, uPoolRect: { value: new Vector4(-9, 10.7, -83, -56) } },
    }),
  );
  water.frustumCulled = false;
  water.renderOrder = 700;
  const uUnproject = { value: new Matrix4() };
  const sky = new Mesh(
    new PlaneGeometry(2, 2),
    new ShaderMaterial({ vertexShader: glsl.skyVertex, fragmentShader: glsl.skyFragment, depthWrite: false, uniforms: { ...shared, uUnproject } }),
  );
  sky.frustumCulled = false;
  sky.renderOrder = 800;
  sky.layers.enable(SKY_ONLY);
  scene.add(water, sky);

  /* ── cameras ── */
  const camera = new PerspectiveCamera(40, 1, 0.25, 1600);
  camera.rotation.order = 'YXZ';
  const lamp = new OrthographicCamera(-1, 1, 1, -1, 1, 420);
  let width = 1;
  let height = 1;
  let path = createPath(1.6);
  let t = 0;
  let day = options.day;
  let dawn = 1;
  let time = 0;
  let pose: Pose = path(0);
  const sway = { x: 0, y: 0, tx: 0, ty: 0 };
  const cursor = { x: 0, y: 0, inside: false, moved: 0 };

  const ray = new Vector3();
  /** Where the pointer's ray meets a plane; axis 1 is a floor at y, axis 2 a wall at z. */
  function hit(axis: 1 | 2, at: number): Vector3 | null {
    ray.set(cursor.x, cursor.y, 0.5).applyMatrix4(camera.projectionMatrixInverse).applyMatrix4(camera.matrixWorld).sub(camera.position).normalize();
    const along = axis === 1 ? ray.y : ray.z;
    const from = axis === 1 ? camera.position.y : camera.position.z;
    const d = (at - from) / along;
    if (!Number.isFinite(d) || d <= 0 || d > 300) return null;
    return ray.multiplyScalar(d).add(camera.position);
  }

  function aim(): void {
    pose = path(t);
    const aspect = width / height;
    const free = t < CUT && t > STOP.room - 0.1 ? 0 : 1; // the push into the window must land exactly
    camera.position.set(pose.x + sway.x * 0.55 * free, pose.z + sway.y * 0.22 * free, -pose.y);
    camera.rotation.set((pose.pitch * Math.PI) / 180, (-pose.yaw * Math.PI) / 180 - sway.x * 0.012 * free, 0);
    camera.fov = pose.fov;
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    camera.projectionMatrix.elements[8] = -2 * pose.sx;
    camera.projectionMatrix.elements[9] = -2 * pose.sy;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    camera.updateMatrixWorld(true);
    uUnproject.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse);
    u.uEye.value.copy(camera.position);
    uCenter.value.set(camera.position.x, camera.position.z);
  }

  const setColor = (target: Vector3, c: RGB, k = 1) => target.set(c[0] * k, c[1] * k, c[2] * k);
  const right = new Vector3();
  const up = new Vector3();
  const focus = new Vector3();
  const biasless = new Matrix4();

  function light(): void {
    const L = lightAt(t, day);
    const el = ((L.el * dawn - 7 * (1 - dawn)) * Math.PI) / 180;
    const az = ((L.az + 26 * (1 - dawn)) * Math.PI) / 180;
    u.uSun.value.set(-Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
    const up01 = smooth(-0.02, 0.1, Math.sin(el));
    const wake = 0.28 + 0.72 * dawn;
    setColor(u.uSunColor.value, L.sunC, L.sun * up01 * (t > 3.4 || dawn >= 1 ? 1 : dawn));
    setColor(u.uSkyLight.value, L.skyC, L.sky * wake);
    setColor(u.uBounce.value, L.sunC, L.bounce * up01 * Math.min(1, L.sun));
    u.uLamp.value.setScalar(L.lamp);
    setColor(u.uZenith.value, L.zenith, wake);
    setColor(u.uMid.value, L.mid, wake);
    setColor(u.uHorizon.value, L.horizon, wake);
    setColor(u.uGlow.value, L.glowC, L.glowK * dawn);
    setColor(uDeep.value, L.deep);
    setColor(uPool.value, L.pool);
    u.uStars.value = L.stars;
    u.uFog.value = L.fog;
    u.uExposure.value = L.exposure;

    // One light that belongs to the room you are in.
    const lamps = clamp(L.lamp);
    const P = u.uPoint.value;
    const C = u.uPointColor.value;
    C.set(0, 0, 0);
    const near = (n: number) => window4(n - 0.5, n - 0.12, n + 0.6, n + 0.95, t);
    if (near(STOP.spatial) > 0) {
      P.set(facts.planet[0], facts.planet[1], facts.planet[2], 15);
      C.set(0.32, 0.62, 1).multiplyScalar((0.25 + 1.5 * lamps) * near(STOP.spatial));
    } else if (near(STOP.patrick) > 0) {
      P.set(facts.beacon[0], facts.beacon[1] - 0.4, facts.beacon[2], 20);
      C.set(1, 0.72, 0.42).multiplyScalar(1.5 * lamps * near(STOP.patrick));
    } else if (near(STOP.guidely) > 0) {
      P.set(documents.center.x, documents.center.y, documents.center.z, 9);
      C.set(1, 0.42, 0.3).multiplyScalar((0.35 + 1.3 * lamps) * near(STOP.guidely) * retrieved);
    } else if (t > 5.6 && t <= 6.76) {
      const { x, y, z } = cinema.light;
      P.set(x, y, z, 17);
      C.set(0.86, 0.84, 0.8).multiplyScalar((0.3 + 1.7 * lamps) * window4(5.6, 5.95, 6.58, 6.76, t));
    } else if (t > 6.76 && t < 7.9) {
      const { at, level, color } = arena.light;
      P.set(at.x, at.y, at.z, at.w);
      C.copy(color).multiplyScalar(level * (0.6 + 0.9 * lamps) * window4(6.76, 6.96, 7.6, 7.9, t));
    } else if (t > 7.9 && t < CUT) {
      const w = facts.windows[0]!;
      P.set(w.x, w.z, -w.y + 4.5, 13);
      C.set(0.42, 0.2, 0.9).multiplyScalar(0.8 * lamps * smooth(7.9, 8.05, t));
    }

    // Sun camera: a square of light that follows the walk, moved in whole texels so edges do not crawl.
    const reach = t >= CUT ? 205 : t < 1.6 ? 62 : t < 1.9 ? 46 : 38;
    const ahead = t >= CUT ? 0 : t < 1.2 ? Math.max(14, -4 - pose.y) : 20;
    if (t >= CUT) focus.set(0, 0, -130);
    else focus.set(pose.x * 0.5, 6, -(pose.y + ahead));
    lamp.left = lamp.bottom = -reach;
    lamp.right = lamp.top = reach;
    lamp.position.copy(focus).addScaledVector(u.uSun.value, 210);
    lamp.up.set(0, 1, 0);
    lamp.lookAt(focus);
    lamp.updateMatrixWorld(true);
    right.setFromMatrixColumn(lamp.matrixWorld, 0);
    up.setFromMatrixColumn(lamp.matrixWorld, 1);
    const texel = (reach * 2) / shadowSize;
    u.uShadowTexel.value = texel;
    const dx = lamp.position.dot(right);
    const dy = lamp.position.dot(up);
    lamp.position.addScaledVector(right, Math.round(dx / texel) * texel - dx).addScaledVector(up, Math.round(dy / texel) * texel - dy);
    lamp.updateMatrixWorld(true);
    lamp.updateProjectionMatrix();
    u.uShadowMatrix.value.copy(biasless.multiplyMatrices(lamp.projectionMatrix, lamp.matrixWorldInverse));
  }

  let retrieved = 0;

  function play(dt: number): void {
    const L = u.uLamp.value.x;
    const lamps = clamp(L);
    uRipple.value.z += dt;
    const over = cursor.inside && !coarse;
    people.mesh.visible = people.shadow.visible = true;
    planets.group.visible = t > 1.2 && t < 3.1;
    if (planets.group.visible) planets.update(dt, 0.4 + 0.6 * lamps);
    board.props.mesh.visible = board.props.shadow.visible = (t > 3.4 && t < 5) || t >= CUT;
    if (board.props.mesh.visible) {
      if (over && t < CUT) { const p = hit(1, 0.8); if (p) board.hover(p.x, p.z); }
      board.update(dt, lamps);
    }
    documents.props.mesh.visible = documents.props.shadow.visible = t > 4.3 && t < 6.05;
    if (documents.props.mesh.visible) {
      if (over) { const p = hit(2, -facts.library.y); if (p) documents.hover(p.x, p.y); }
      retrieved = documents.update(dt, lamps);
    }
    beacon.group.visible = t > 2.4 && t < 4;
    if (beacon.group.visible) beacon.update(time, L * smooth(2.4, 2.9, t));
    const court = (t > 5.6 && t < STOP.builds - 0.05) || t >= CUT;
    arena.group.visible = court;
    arena.shadows.visible = court && t > 6.6; // from the hall it is only a view between the columns
    if (court) {
      arena.aim(over && t > 6.8 && t < 7.8 ? hit(1, facts.arena.z) : null);
      arena.update(dt, lamps, t);
    }
    windows.group.visible = t > 5.8 || t < 2;
    windows.update(dt, L);

    // PureCut: the film runs round the hall, and the pointer draws the line between the original and the copy.
    const hall = (t > 4.9 && t < 7.04) || t >= CUT;
    cinema.group.visible = hall;
    cinema.shadows.visible = hall && t > 5.6;
    if (hall) {
      if (over && cursor.moved > 0 && t > 5.9 && t < 6.8) { const p = hit(2, -facts.hall.screen.y); if (p) cinema.wipe(p.x, p.y); }
      cinema.update(dt, lamps, window4(5.55, 5.85, 6.76, 6.9, t));
    }
    cursor.moved = 0;
  }

  let drops = 0;
  function touchWater(p: Vector3 | null, strength: number): void {
    if (!p) return;
    uRipple.value.set(p.x, p.z, 0, strength);
  }

  const lastShadow = new Matrix4();
  let mirrorDirty = true;
  let lastSlowPass = -1;
  function draw(): void {
    // Only the board, the shelves, the film and the arena move in the depth pass. Water ripples do not cast shadows.
    const relight = !lastShadow.equals(u.uShadowMatrix.value);
    const sunriseOnly = coarse && dawn < 1 && t < 0.6;
    const throttlePass = sunriseOnly && lastSlowPass >= 0 && time - lastSlowPass < 0.05;
    if (!throttlePass && (relight || board.props.shadow.visible || documents.props.shadow.visible || cinema.shadows.visible || arena.shadows.visible)) {
      renderer.setRenderTarget(shadowTarget);
      renderer.clear();
      renderer.render(shadows, lamp);
      lastShadow.copy(u.uShadowMatrix.value);
    }

    const walled = t > 3.9 && t < 7.7;
    water.visible = false;
    for (const [mesh, z] of order) mesh.renderOrder = Math.min(690, Math.abs(z - camera.position.z));
    // At the gate the ripples distort a static reflection. Keep it until the camera or light moves.
    // Between the walls the sea mirrors the sky alone, so it still follows the hour.
    if (!(t > 2.12 && t < 2.62) && !throttlePass && (mirrorDirty || (!walled && (t > 1.2 || relight)))) {
      mirrorDirty = false;
      lastSlowPass = time;
      u.uMirror.value = -1;
      u.uScreen.value = 0;
      u.uEye.value.y = -camera.position.y;
      const lit = beacon.group.visible;
      beacon.group.visible = false;
      camera.layers.set(walled ? SKY_ONLY : 0);
      renderer.setRenderTarget(reflection);
      renderer.clear();
      renderer.render(scene, camera);
      camera.layers.set(0);
      u.uMirror.value = 1;
      u.uScreen.value = 1;
      u.uEye.value.y = camera.position.y;
      beacon.group.visible = lit;
    }
    water.visible = true;
    renderer.setRenderTarget(null);
    renderer.clear();
    renderer.render(scene, camera);
  }

  // The remaining bakes are independent. A missing one must not strand the other rooms.
  let disposed = false;
  let uploads: Promise<void> = Promise.resolve();
  /** Hand one light map to the GPU per turn; several in one task is a visible hitch on a phone. */
  const upload = (texture: Texture): Promise<void> => (uploads = uploads.then(async () => {
    await yieldMain();
    if (!disposed && !signal.aborted) renderer.initTexture(texture);
  }));
  const rest = Promise.allSettled(['pool', 'board', 'library', 'hall', 'strip', 'kiss', 'arena', 'picture'].map(async (g) => {
    const poster = g === 'picture';
    const film = g === 'strip' || g === 'kiss';
    const texture = await loadImage(poster ? options.picture : `${base}${film ? '' : 'light-'}${g}.webp`, signal, poster);
    await upload(texture);
    if (disposed || signal.aborted) return texture.dispose();
    if (poster) picture.value = texture;
    else if (film) cinema.show(g, texture);
    else lightmaps.get(g)!.value = texture;
    mirrorDirty = true;
  })).then(() => {});

  const api: Monument = {
    canvas,
    rest,
    seek(v) { mirrorDirty ||= t !== v; t = v; },
    setDay(v) { mirrorDirty ||= day !== v; day = v; },
    setDawn(v) { mirrorDirty ||= dawn !== v; dawn = v; },
    pointer(x, y, inside) {
      const dx = x - cursor.x;
      cursor.x = x; cursor.y = y; cursor.inside = inside; cursor.moved = 1;
      sway.tx = inside && !coarse ? x : 0;
      sway.ty = inside && !coarse ? y : 0;
      if (t > 1.9 && t < 2.8) planets.nudge(dx * 1.6);
      const now = performance.now();
      if (inside && (t < 1.8 || (t > 2.8 && t < 3.6)) && now - drops > 420) {
        const p = hit(1, 0);
        if (p) { drops = now; touchWater(p, 0.5); }
      }
    },
    tap(x, y) {
      cursor.x = x; cursor.y = y;
      touchWater(hit(1, 0), 1);
      if (t > 1.9 && t < 2.8) planets.nudge(1.6);
      const p = t > 4 && t < 5 ? hit(1, 0.8) : null;
      if (p) board.hover(p.x, p.z);
      const w = t > 5 && t < 5.8 ? hit(2, -facts.library.y) : null;
      if (w) documents.hover(w.x, w.y);
      const screen = t > 5.9 && t < 6.8 ? hit(2, -facts.hall.screen.y) : null;
      if (screen) cinema.wipe(screen.x, screen.y);
      const sand = t > 6.8 && t < 7.8 ? hit(1, facts.arena.z) : null;
      if (sand) arena.drop(sand.x, sand.z);
    },
    focusWindow(id) { windows.focus(id); },
    frame(dt) {
      time += dt;
      u.uTime.value = time;
      const k = 1 - Math.exp(-dt * 2.4);
      sway.x += (sway.tx - sway.x) * k;
      sway.y += (sway.ty - sway.y) * k;
      mirrorDirty ||= Math.abs(sway.tx - sway.x) + Math.abs(sway.ty - sway.y) > 0.0005;
      aim();
      light();
      play(dt);
      draw();
    },
    resize(w, h, dpr) {
      mirrorDirty = true;
      width = Math.max(1, w);
      height = Math.max(1, h);
      renderer.setPixelRatio(dpr);
      renderer.setSize(width, height, false);
      const k = coarse ? 0.4 : 0.5;
      reflection.setSize(Math.max(2, Math.round(width * dpr * k)), Math.max(2, Math.round(height * dpr * k)));
      path = createPath(width / height);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      const geometries = new Set<BufferGeometry>();
      const materials = new Set<ShaderMaterial>();
      for (const s of [scene, shadows]) {
        s.traverse((node) => {
          const mesh = node as Mesh;
          if (mesh instanceof InstancedMesh) mesh.dispose();
          if (mesh.geometry) geometries.add(mesh.geometry as BufferGeometry);
          if (mesh.material) materials.add(mesh.material as ShaderMaterial);
        });
      }
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      const textures = new Set([blank, picture.value, ...Array.from(lightmaps.values(), (light) => light.value)]);
      textures.forEach((texture) => texture?.dispose());
      cinema.dispose();
      u.uNoise.value.dispose();
      shadowTarget.dispose();
      reflection.dispose();
      renderer.dispose();
      closeContext(gl);
      canvas.remove();
    },
  };
  api.resize(innerWidth, innerHeight, options.dpr);
  aim();
  light();
  const entryPrograms: [Mesh | Group, PerspectiveCamera | OrthographicCamera, Scene][] = [
    ...(firstLit ? [[firstLit, camera, scene] as [Mesh, PerspectiveCamera, Scene]] : []),
    ...(firstSoft ? [[firstSoft, camera, scene] as [Mesh, PerspectiveCamera, Scene]] : []),
    [people.mesh, camera, scene],
    [windows.group, camera, scene],
    [water, camera, scene],
    [sky, camera, scene],
    ...(firstCaster ? [[firstCaster, lamp, shadows] as [Mesh, OrthographicCamera, Scene]] : []),
    [people.shadow, lamp, shadows],
  ];
  try {
    for (const texture of first) await upload(texture);
    // Compile one unique shader program per turn so ANGLE/D3D11 does not stall the main thread in one block.
    for (const [obj, cam, target] of entryPrograms) {
      await yieldMain();
      signal.throwIfAborted();
      await renderer.compileAsync(obj, cam, target);
      signal.throwIfAborted();
    }
  } catch (error) {
    api.dispose();
    throw error;
  }
  // Warm up offscreen room shaders in the background after the first frame is ready.
  void (async () => {
    for (const obj of [planets.bodies[0]!, beacon.group, cinema.group, arena.group]) {
      await yieldMain();
      if (disposed || signal.aborted) return;
      await renderer.compileAsync(obj, camera, scene).catch(() => {});
    }
  })();
  return api;
}
