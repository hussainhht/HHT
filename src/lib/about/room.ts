/**
 * Draws the room. Every shot is a set of path-traced pictures, one per light, laid over the shape they were taken of,
 * so the camera can move and the lights can change while the picture stays a photograph. No scene, no materials: the
 * light was worked out in Blender (3d-source/about/), here it is only added up.
 */
import book from './shots.json';
import { clamp, toScreen, type View } from './camera';
import { BLEND_FRAGMENT, ROOM_FRAGMENT, ROOM_VERTEX, SCREEN_FRAGMENT, SCREEN_VERTEX, WHOLE_VERTEX } from './glsl';
import { unpackMesh, type MeshInfo } from './mesh';
import type { ShotName } from './shots';

export const LIGHTS = ['day', 'sun', 'led', 'glow', 'lamp'] as const;
export type Light = (typeof LIGHTS)[number];

/** Soft lights are kept in a smaller picture. */
const SMALLER: ReadonlySet<Light> = new Set(['sun', 'lamp']);

/** How much of each light is on. `strips` is the colour of the LED strips, as linear light. */
export interface Levels { day: number; sun: number; glow: number; lamp: number; strips: readonly number[]; exposure: number }

/** A shot from a place, in a part of the window: [x, y, width, height] in pixels from the bottom left. */
export interface Take { shot: ShotName; view: View; region: readonly number[]; levels: Levels }
/** What is on the monitor, and how far it has replaced what was there before (negative: from above). */
export interface Playing { now: Screen; before: Screen; turned: number }

/** Shots with a blurred background show the monitor just as blurred. */
const SOFT: Partial<Record<ShotName, number>> = { reboot: 4.2, tablet: 3, name: 4 };
const MONITOR_ASPECT = 0.5995 / 0.3405;

export class Screen {
  readonly texture: WebGLTexture;
  aspect = MONITOR_ASPECT;
  ready = false;
  constructor(private readonly gl: WebGL2RenderingContext) {
    this.texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([8, 8, 10, 255]));
    smooth(gl);
  }
  show(source: HTMLVideoElement | HTMLCanvasElement | ImageBitmap): void {
    const { gl } = this;
    gl.bindTexture(gl.TEXTURE_2D, this.texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    gl.generateMipmap(gl.TEXTURE_2D);
    const [w, h] = source instanceof HTMLVideoElement ? [source.videoWidth, source.videoHeight] : [source.width, source.height];
    this.aspect = w / h;
    this.ready = true;
  }
  /** Share of the picture that fits the monitor, cut like `object-fit: cover`. */
  get crop(): [number, number] {
    return [Math.min(1, MONITOR_ASPECT / this.aspect), Math.min(1, this.aspect / MONITOR_ASPECT)];
  }
}

function smooth(gl: WebGL2RenderingContext): void {
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
}

interface Program { use: WebGLProgram; at: (name: string) => WebGLUniformLocation | null }

function program(gl: WebGL2RenderingContext, vertex: string, fragment: string): Program {
  const use = gl.createProgram();
  for (const [kind, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const shader = gl.createShader(kind)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(use, shader);
  }
  gl.linkProgram(use);
  const known = new Map<string, WebGLUniformLocation | null>();
  return {
    use,
    at(name) {
      if (!known.has(name)) known.set(name, gl.getUniformLocation(use, name));
      return known.get(name)!;
    },
  };
}

interface Body { shape: WebGLVertexArrayObject; gaps: WebGLVertexArrayObject; buffers: WebGLBuffer[]; count: number; torn: number; lights: Partial<Record<Light, WebGLTexture>>
  /** What is on its way or here. A failed one is taken out, so it can be asked for again. */
  asked: Map<Light | 'shape', Promise<void>>;
  /** Lights that could not be fetched. */
  missing: Set<Light>;
}

/** Without these there is no picture. The sun and the bedside lamp may stay off. */
const NEEDED: ReadonlySet<Light> = new Set(['day', 'led', 'glow']);

export interface RoomOptions { gl: WebGL2RenderingContext; base: string; /** Widest picture worth keeping in memory. */ detail: number; onReady: () => void }

export class Room {
  private readonly bodies = new Map<ShotName, Body>();
  private readonly room: Program;
  private readonly screen: Program;
  private readonly blend: Program;
  private readonly monitor: WebGLVertexArrayObject;
  private targets: { frame: WebGLFramebuffer; color: WebGLTexture; depth: WebGLRenderbuffer }[] = [];
  private meshes: Promise<Uint8Array> | undefined;
  private readonly quit = new AbortController();
  private readonly gl: WebGL2RenderingContext;

  constructor(private readonly options: RoomOptions) {
    const { gl } = options;
    this.gl = gl;
    this.room = program(gl, ROOM_VERTEX, ROOM_FRAGMENT);
    this.screen = program(gl, SCREEN_VERTEX, SCREEN_FRAGMENT);
    this.blend = program(gl, WHOLE_VERTEX, BLEND_FRAGMENT);
    for (const { use } of [this.room, this.screen, this.blend]) {
      if (!gl.getProgramParameter(use, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(use) ?? 'The room could not be drawn');
    }
    this.monitor = gl.createVertexArray();
    gl.bindVertexArray(this.monitor);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    const spots = [[0, 0], [1, 0], [0, 1], [1, 1]];
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(book.monitor.flatMap((corner, i) => [...corner, ...spots[i]!])), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 20, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 20, 12);
    gl.enable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
  }

  /** Fetch what a shot needs. Resolves when these lights can be drawn; asking again after a failure tries again. */
  async load(shot: ShotName, lights: readonly Light[]): Promise<void> {
    const { gl, options: { base, detail, onReady }, quit: { signal } } = this;
    let body = this.bodies.get(shot);
    if (!body) {
      body = { shape: gl.createVertexArray(), gaps: gl.createVertexArray(), buffers: [], count: 0, torn: 0, lights: {}, asked: new Map(), missing: new Set() };
      this.bodies.set(shot, body);
    }
    const mine = body;
    const ask = (what: Light | 'shape', get: () => Promise<void>): Promise<void> => {
      let work = mine.asked.get(what);
      if (!work) {
        work = get().catch((error: unknown) => {
          mine.asked.delete(what);
          if (what !== 'shape') mine.missing.add(what);
          throw error;
        });
        mine.asked.set(what, work);
      }
      return work;
    };
    const work = [ask('shape', () => this.shape(shot, mine))];
    for (const light of lights) {
      if (light === 'lamp' && shot !== 'wide') continue;
      work.push(ask(light, async () => {
        const answer = await fetch(`${base}${shot}-${light}.avif`, { signal });
        if (!answer.ok) throw new Error(`${shot}-${light}: ${answer.status}`);
        const picture = await createImageBitmap(await answer.blob(), { resizeWidth: SMALLER.has(light) ? Math.min(detail, 1440) : detail, resizeQuality: 'high', colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
        if (signal.aborted || this.bodies.get(shot) !== mine) return picture.close();
        const texture = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture);
        smooth(gl);
        gl.generateMipmap(gl.TEXTURE_2D);
        picture.close();
        mine.lights[light] = texture;
        mine.missing.delete(light);
        onReady();
      }));
    }
    const failed = (await Promise.allSettled(work)).find((one) => one.status === 'rejected');
    if (failed) throw failed.reason;
  }

  private async shape(shot: ShotName, body: Body): Promise<void> {
    const { gl, options: { base }, quit: { signal } } = this;
    this.meshes ??= (async (): Promise<Uint8Array> => {
      const answer = await fetch(`${base}rooms.bin`, { signal });
      if (!answer.ok || !answer.body) throw new Error(`rooms: ${answer.status}`);
      return new Uint8Array(await new Response(answer.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
    })().catch((error: unknown) => {
      this.meshes = undefined;
      throw error;
    });
    const { corners, indices, torn } = unpackMesh(await this.meshes, book.shots[shot].mesh as MeshInfo, book.grid);
    if (signal.aborted || this.bodies.get(shot) !== body) return;
    gl.bindVertexArray(body.shape);
    body.buffers = [gl.createBuffer(), gl.createBuffer(), gl.createBuffer()];
    gl.bindBuffer(gl.ARRAY_BUFFER, body.buffers[0]!);
    gl.bufferData(gl.ARRAY_BUFFER, corners, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, body.buffers[1]!);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
    gl.bindVertexArray(body.gaps);
    gl.bindBuffer(gl.ARRAY_BUFFER, body.buffers[2]!);
    gl.bufferData(gl.ARRAY_BUFFER, torn, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 20, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 20, 12);
    gl.bindVertexArray(null);
    Object.assign(body, { count: indices.length, torn: torn.length / 5 });
    this.options.onReady();
  }

  /** Can this shot be drawn with these lights right now? A light that failed counts as switched off, if the picture can do without. */
  has(shot: ShotName, lights: readonly Light[]): boolean {
    const body = this.bodies.get(shot);
    return !!body?.count && lights.every((light) => body.lights[light] || (light === 'lamp' && shot !== 'wide') || (body.missing.has(light) && !NEEDED.has(light)));
  }

  /** Give back the memory of shots that are far away. */
  keep(near: ReadonlySet<ShotName>): void {
    for (const [shot, body] of this.bodies) {
      if (near.has(shot)) continue;
      for (const texture of Object.values(body.lights)) this.gl.deleteTexture(texture);
      for (const buffer of body.buffers) this.gl.deleteBuffer(buffer);
      this.gl.deleteVertexArray(body.shape);
      this.gl.deleteVertexArray(body.gaps);
      this.bodies.delete(shot);
    }
  }

  resize(width: number, height: number): void {
    const { gl } = this;
    if (gl.canvas.width === width && gl.canvas.height === height) return;
    gl.canvas.width = width;
    gl.canvas.height = height;
    for (const { frame, color, depth } of this.targets) {
      gl.deleteFramebuffer(frame);
      gl.deleteTexture(color);
      gl.deleteRenderbuffer(depth);
    }
    this.targets = [];
  }

  private target(i: number): WebGLFramebuffer {
    const { gl } = this;
    if (!this.targets[i]) {
      const { width, height } = gl.canvas;
      const [frame, color, depth] = [gl.createFramebuffer(), gl.createTexture(), gl.createRenderbuffer()];
      gl.bindTexture(gl.TEXTURE_2D, color);
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, width, height);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.bindRenderbuffer(gl.RENDERBUFFER, depth);
      gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, width, height);
      gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, color, 0);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
      this.targets[i] = { frame, color, depth };
    }
    return this.targets[i].frame;
  }

  private take({ shot, view, levels }: Take, playing: Playing, torn: number): void {
    const { gl, room, screen } = this;
    const body = this.bodies.get(shot);
    if (!body?.count) return;
    const { pos, right, up, back, tan, shift } = book.shots[shot];
    const matrix = toScreen(view);
    gl.useProgram(room.use);
    gl.uniformMatrix4fv(room.at('toScreen'), false, matrix);
    gl.uniformMatrix3fv(room.at('axes'), false, [...right, ...up, ...back]);
    gl.uniform3fv(room.at('eye'), pos);
    gl.uniform4f(room.at('lens'), tan, 1 / book.aspect, shift[0]!, shift[1]!);
    const { scale } = book;
    gl.uniform4f(room.at('scaleA'), scale.day, scale.sun, scale.led, scale.glow);
    gl.uniform1f(room.at('scaleB'), scale.lamp);
    gl.uniform1f(room.at('exposure'), levels.exposure);
    const on = (light: Light, level: number): number => (body.lights[light] ? level : 0);
    gl.uniform4f(room.at('levels'), on('day', levels.day), on('sun', levels.sun), on('glow', levels.glow), on('lamp', levels.lamp));
    gl.uniform3fv(room.at('strips'), body.lights.led ? levels.strips : [0, 0, 0]);
    LIGHTS.forEach((light, i) => {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, body.lights[light] ?? null);
      gl.uniform1i(room.at(light), i);
    });
    gl.bindVertexArray(body.shape);
    gl.uniform1f(room.at('wide'), book.aspect);
    gl.uniform1f(room.at('whole'), 1);
    gl.uniform1i(room.at('torn'), 0);
    gl.drawElements(gl.TRIANGLES, body.count, gl.UNSIGNED_SHORT, 0);
    gl.bindVertexArray(body.gaps);
    gl.uniform1f(room.at('whole'), torn);
    gl.uniform1i(room.at('torn'), 1);
    gl.drawArrays(gl.TRIANGLES, 0, body.torn);

    gl.useProgram(screen.use);
    gl.uniformMatrix4fv(screen.at('toScreen'), false, matrix);
    [playing.now, playing.before].forEach((side, i) => {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, side.texture);
      gl.uniform1i(screen.at(i ? 'before' : 'now'), i);
      gl.uniform2fv(screen.at(i ? 'cropBefore' : 'cropNow'), side.crop);
    });
    const soft = SOFT[shot] ?? 0;
    gl.uniform1f(screen.at('turned'), playing.turned);
    gl.uniform1f(screen.at('soft'), soft);
    gl.uniform1f(screen.at('on'), 1);
    gl.bindVertexArray(this.monitor);
    if (soft) {
      // Its melting edge lets the room through but keeps the picture whole.
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
    }
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    if (soft) gl.disable(gl.BLEND);
  }

  private shoot(take: Take, playing: Playing, torn = 1, from = 0, to = Infinity): void {
    const { gl } = this;
    const [x, y, w, h] = take.region.map(Math.round) as [number, number, number, number];
    const [low, high] = [Math.max(y, from), Math.min(y + h, to)];
    if (high <= low) return;
    gl.viewport(x, y, w, h);
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(x, low, w, high - low);
    this.take(take, playing, torn);
    gl.disable(gl.SCISSOR_TEST);
  }

  private clear(ground: readonly number[]): void {
    const { gl } = this;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.clearColor(ground[0]!, ground[1]!, ground[2]!, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  }

  /** One shot, or two with a straight edge between them: `next` below `edge`, a share of the height from the bottom. */
  draw(shot: Take, next: Take | undefined, edge: number, playing: Playing, ground: readonly number[]): void {
    const at = next ? Math.round(this.gl.canvas.height * edge) : 0;
    this.clear(ground);
    this.shoot(shot, playing, 1, at);
    if (next) this.shoot(next, playing, 1, 0, at);
  }

  /** Two shots seen from one place, blended by `share`. */
  blendOf(from: Take, to: Take, share: number, playing: Playing, ground: readonly number[]): void {
    const { gl } = this;
    // Surfaces a camera never saw count for almost nothing once the view leaves its place.
    const loose = (x: number): number => Math.max(0.012, 1 - x * 12);
    for (const [i, take] of [from, to].entries()) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.target(i));
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      this.shoot(take, playing, loose(i ? 1 - share : share));
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, gl.canvas.width, gl.canvas.height);
    gl.disable(gl.DEPTH_TEST);
    gl.useProgram(this.blend.use);
    this.targets.forEach(({ color }, i) => {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, color);
      gl.uniform1i(this.blend.at(i ? 'to' : 'from'), i);
    });
    // Never quite 0 or 1: either picture may be the only one that reaches a corner of the window.
    gl.uniform1f(this.blend.at('share'), clamp(share, 0.004, 0.996));
    gl.uniform3fv(this.blend.at('ground'), ground as number[]);
    gl.bindVertexArray(null);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.DEPTH_TEST);
  }

  dispose(): void {
    this.quit.abort();
    this.keep(new Set());
  }
}
