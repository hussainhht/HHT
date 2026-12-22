/** The moving pictures. A still is always there first; a film is fetched when it is wanted and fades in over it. */
const AV1 = 'video/mp4; codecs="av01.0.08M.08"';

/** Narrow for the overview, wide for an open film, tall for phones. Each is its own cut. */
export type Shape = 'slit' | 'wide' | 'tall';

export class Footage {
  private video: HTMLVideoElement | undefined;
  /** Turn back to the start here instead of at the end. */
  private until = Infinity;

  constructor(
    private readonly lens: HTMLElement,
    private readonly file: string,
    private readonly from: number,
  ) {}

  /** Fetch it now, to be ready when its turn comes. */
  load(): void {
    if (this.video) return;
    const video = document.createElement('video');
    video.muted = true;
    video.loop = true;
    video.playsInline = true;
    video.preload = 'auto';
    video.tabIndex = -1;
    video.disableRemotePlayback = true;
    video.setAttribute('aria-hidden', 'true');
    video.addEventListener('loadedmetadata', () => (video.currentTime = this.from), { once: true });
    // Shown once it moves, never the black before the first frame.
    video.addEventListener('timeupdate', () => video.classList.add('is-rolling'), { once: true });
    video.addEventListener('timeupdate', () => {
      const { currentTime: at } = video;
      if (at >= this.until || (this.until < Infinity && at < this.from - 0.1)) video.currentTime = this.from;
    });
    video.src = video.canPlayType(AV1) ? `${this.file}.av1.mp4` : `${this.file}.mp4`;
    this.lens.append(video);
    this.video = video;
  }

  play(until = Infinity): void {
    this.until = until;
    this.load();
    void this.video!.play().catch(() => undefined);
  }

  pause(): void {
    this.video?.pause();
  }

  rewind(to = this.from): void {
    if (this.video?.readyState) this.video.currentTime = to;
  }

  drop(): void {
    this.video?.remove();
    this.video = undefined;
  }
}
