/** What plays on the monitor. A still comes first, a film takes over once it moves; dates without a picture get a card. */
import type { ScreenData } from './screens';
import { Screen, type Playing } from './room';

const AV1 = 'video/mp4; codecs="av01.0.08M.08"';
const TURN = 620;
/** Pictures kept ready. They are large in memory, and only the ones just before and after matter. */
const KEPT = 8;

interface Reel { video: HTMLVideoElement; moving: boolean }

export class Monitor {
  private readonly sides: [Screen, Screen];
  private readonly pictures = new Map<string, Promise<ImageBitmap | HTMLCanvasElement>>();
  private readonly reels = new Map<string, Reel>();
  private current: ScreenData | undefined;
  private began = -Infinity;
  private way = 1;
  private paused = false;
  private seen = true;
  private readonly quit = new AbortController();
  /** Called when the strips should take a new colour. */
  onTint: (tint: string) => void = () => undefined;

  constructor(gl: WebGL2RenderingContext, private readonly wake: () => void) {
    this.sides = [new Screen(gl), new Screen(gl)];
  }

  /** Swap to another picture. `down` is the direction the reader moves in, so the new one comes in from there. False if it could not be fetched. */
  async show(next: ScreenData, down = true): Promise<boolean> {
    if (next === this.current) return true;
    if (next.picture && next.picture === this.current?.picture) {
      this.onTint(next.tint);
      return true;
    }
    this.reel()?.video.pause();
    this.current = next;
    const picture = await this.picture(next).catch(() => undefined);
    if (this.current !== next || this.quit.signal.aborted) return true;
    if (!picture?.width) { // it failed, or was let go while others were asked for: what was on stays on
      this.current = undefined;
      return false;
    }
    this.sides.reverse();
    this.sides[0].show(picture);
    this.way = down ? 1 : -1;
    this.began = this.sides[1].ready ? performance.now() : -Infinity;
    this.onTint(next.tint);
    this.roll();
    this.wake();
    return true;
  }

  /** Fetch ahead, so a swap never waits. */
  ready(next: ScreenData): void {
    void this.picture(next).catch(() => undefined);
  }

  private picture(data: ScreenData): Promise<ImageBitmap | HTMLCanvasElement> {
    const key = data.picture ?? data.card ?? '';
    let made = this.pictures.get(key);
    if (!made) {
      made = data.picture
        ? fetch(data.picture, { signal: this.quit.signal }).then((r) => r.blob()).then((blob) => createImageBitmap(blob))
        : document.fonts.load('800 160px "Archivo Variable"').then(() => card(data.card ?? ''));
      made.catch(() => { if (this.pictures.get(key) === made) this.pictures.delete(key); });
    }
    // The latest go last, the oldest are let go.
    this.pictures.delete(key);
    this.pictures.set(key, made);
    for (const old of this.pictures.keys()) {
      if (this.pictures.size <= KEPT) break;
      this.drop(old);
    }
    return made;
  }

  private drop(key: string): void {
    void this.pictures.get(key)?.then((picture) => { if (picture instanceof ImageBitmap) picture.close(); }, () => undefined);
    this.pictures.delete(key);
  }

  private reel(): Reel | undefined {
    return this.current?.film ? this.reels.get(this.current.film) : undefined;
  }

  private roll(): void {
    const film = this.current?.film;
    if (!film) return;
    let reel = this.reels.get(film);
    if (!reel) {
      const video = document.createElement('video');
      Object.assign(video, { muted: true, loop: true, playsInline: true, preload: 'auto', disableRemotePlayback: true });
      video.src = video.canPlayType(AV1) ? `${film}.av1.mp4` : `${film}.mp4`;
      reel = { video, moving: false };
      this.reels.set(film, reel);
      const mine = reel;
      // Only frames that are really there reach the screen, never the black before the first one.
      if ('requestVideoFrameCallback' in video) {
        const next = (): void => {
          mine.moving = true;
          this.wake();
          video.requestVideoFrameCallback(next);
        };
        video.requestVideoFrameCallback(next);
      } else (video as HTMLVideoElement).addEventListener('timeupdate', () => { mine.moving = true; this.wake(); });
    }
    if (!this.paused && this.seen) void reel.video.play().catch(() => undefined);
  }

  pause(paused: boolean): void {
    this.paused = paused;
    if (paused) this.reel()?.video.pause();
    else this.roll();
  }

  /** Films stand still while the monitor is out of the picture. */
  look(seen: boolean): void {
    if (seen === this.seen) return;
    this.seen = seen;
    if (seen) this.roll();
    else this.reel()?.video.pause();
  }

  get turning(): boolean {
    return performance.now() - this.began < TURN;
  }

  get playing(): Playing {
    const reel = this.reel();
    if (reel?.moving) {
      this.sides[0].show(reel.video);
      reel.moving = false;
    }
    const t = Math.min(1, (performance.now() - this.began) / TURN);
    return { now: this.sides[0], before: this.sides[1], turned: this.way * Math.max(0.0001, 1 - (1 - t) ** 4) };
  }

  dispose(): void {
    this.quit.abort();
    for (const key of [...this.pictures.keys()]) this.drop(key);
    for (const { video } of this.reels.values()) {
      video.pause();
      video.removeAttribute('src');
      video.load();
    }
  }
}

/** A calm screen with a date on it. */
function card(text: string): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [1280, 727];
  const pen = canvas.getContext('2d')!;
  pen.fillStyle = '#0b0b0d';
  pen.fillRect(0, 0, canvas.width, canvas.height);
  pen.fillStyle = '#f5f5f5';
  pen.textBaseline = 'alphabetic';
  const lines = text.split(' ').reverse();
  lines.forEach((line, i) => {
    pen.font = `${i ? 650 : 800} ${i ? 92 : 250}px "Archivo Variable", sans-serif`;
    pen.letterSpacing = i ? '-2px' : '-11px';
    pen.fillText(line, i ? 78 : 66, i ? 372 : 640);
  });
  return canvas;
}
