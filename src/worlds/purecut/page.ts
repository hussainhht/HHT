/** Plays the reel: one file holds both films, one above the other, and a canvas puts them back together at the red line. */
import reel from './reel.json';

const AV1 = 'video/mp4; codecs="av01.0.08M.08"';
const clock = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

/** What the words under the picture say at a moment: the copy's own subtitle. */
export const lineAt = (t: number): string => reel.lines.find(([a, b]) => t >= (a as number) && t < (b as number))?.[2]?.toString() ?? '';

/** A chosen edit starts a little early, so you see what comes before it, and stops a little after. */
export const passage = (start: number, end: number, duration: number): [from: number, to: number] => [Math.max(0, start - 1.6), Math.min(duration, end + 1.4)];

export function initPureCut(): void {
  const root = document.querySelector<HTMLElement>('[data-studio]');
  const line = document.querySelector<HTMLElement>('[data-timeline]');
  if (!root || !line) return;
  const get = <T extends HTMLElement>(name: string) => (root.querySelector<T>(`[data-${name}]`) ?? line.querySelector<T>(`[data-${name}]`))!;
  const stage = get('stage');
  const canvas = get<HTMLCanvasElement>('canvas');
  const wipe = get<HTMLInputElement>('wipe');
  const seek = get<HTMLInputElement>('seek');
  const play = get<HTMLButtonElement>('play');
  const track = get('track');
  const says = get('says');
  const time = get('clock');
  const edits = [...line.querySelectorAll<HTMLButtonElement>('[data-edit]')];
  const duration = Number(root.dataset.duration);
  const pen = canvas.getContext('2d');
  if (!pen) return;

  let video: HTMLVideoElement | undefined;
  let now = Number(root.dataset.start);
  let stop = Infinity;
  let queued = 0;

  function draw() {
    queued = 0;
    if (!video || video.readyState < 2) return;
    const { width, height } = canvas;
    const x = Math.round((Number(wipe.value) / 100) * width);
    const half = video.videoHeight / 2;
    const k = video.videoWidth / width;
    if (x > 0) pen!.drawImage(video, 0, 0, x * k, half, 0, 0, x, height);
    if (x < width) pen!.drawImage(video, x * k, half, (width - x) * k, half, x, 0, width - x, height);
    root!.classList.add('is-live');
  }
  const redraw = () => { queued ||= requestAnimationFrame(draw); };

  function tell(t: number) {
    now = t;
    track.style.setProperty('--at', `${((t / duration) * 100).toFixed(3)}%`);
    time.textContent = clock(t);
    seek.value = String(t);
    seek.setAttribute('aria-valuetext', clock(t));
    says.textContent = lineAt(t);
    for (const edit of edits) edit.classList.toggle('is-now', t >= Number(edit.dataset.edit) - 0.1 && t <= Number(edit.dataset.end) + 0.1);
  }

  function tick() {
    if (!video || video.paused) return;
    draw();
    tell(video.currentTime);
    if (now >= stop) { stop = Infinity; video.pause(); }
    else requestAnimationFrame(tick);
  }

  /** The reel is only fetched once someone asks for it. */
  function film(): HTMLVideoElement {
    if (video) return video;
    const el = document.createElement('video');
    el.muted = el.playsInline = true;
    el.preload = 'auto';
    el.disableRemotePlayback = true;
    el.src = `${root!.dataset.reel}${el.canPlayType(AV1) ? '.av1.mp4' : '.mp4'}`;
    el.currentTime = now;
    for (const name of ['loadeddata', 'seeked']) el.addEventListener(name, redraw);
    for (const name of ['play', 'pause', 'ended']) {
      el.addEventListener(name, () => {
        play.classList.toggle('is-playing', !el.paused);
        play.setAttribute('aria-label', el.paused ? 'Play the reel' : 'Pause the reel');
        if (!el.paused) requestAnimationFrame(tick);
      });
    }
    return (video = el);
  }
  function go(t: number) {
    film().currentTime = t;
    tell(t);
  }
  const start = () => void film().play().catch(() => {});

  play.addEventListener('click', () => {
    const el = film();
    stop = Infinity;
    if (!el.paused) return el.pause();
    if (now >= duration - 0.2) go(0);
    start();
  });
  wipe.addEventListener('input', () => {
    stage.style.setProperty('--cut', `${wipe.value}%`);
    wipe.setAttribute('aria-valuetext', `${wipe.value}% original`);
    redraw();
  });
  seek.addEventListener('input', () => { stop = Infinity; go(Number(seek.value)); });
  for (const edit of edits) {
    edit.disabled = false;
    edit.addEventListener('click', () => {
      const [from, to] = passage(Number(edit.dataset.edit), Number(edit.dataset.end), duration);
      go(from);
      stop = to;
      start();
    });
  }
  new IntersectionObserver(([entry]) => { if (!entry!.isIntersecting) video?.pause(); }).observe(stage);
  wipe.hidden = seek.hidden = play.hidden = false;
}
