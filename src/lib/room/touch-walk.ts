import type { FirstPersonController } from './first-person';

const reach = 44;

/** On-screen stick for walking and one-finger dragging on the view for looking around. */
export class TouchWalk {
  private stickPointer: number | undefined;
  private lookPointer: number | undefined;
  private x = 0;
  private y = 0;

  constructor(view: HTMLElement, private readonly stick: HTMLElement, private readonly walk: FirstPersonController, signal: AbortSignal) {
    const listen = { signal };
    stick.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      this.stickPointer = event.pointerId;
      stick.setPointerCapture(event.pointerId);
      this.push(event);
    }, listen);
    stick.addEventListener('pointermove', (event) => { if (event.pointerId === this.stickPointer) this.push(event); }, listen);
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
      stick.addEventListener(type, (event) => { if (event.pointerId === this.stickPointer) this.recentre(); }, listen);
    }
    view.addEventListener('pointerdown', (event) => {
      if (!walk.touch || this.lookPointer !== undefined) return;
      this.lookPointer = event.pointerId;
      view.setPointerCapture(event.pointerId);
      this.x = event.clientX;
      this.y = event.clientY;
    }, listen);
    view.addEventListener('pointermove', (event) => {
      if (!walk.touch || event.pointerId !== this.lookPointer) return;
      walk.look(event.clientX - this.x, event.clientY - this.y);
      this.x = event.clientX;
      this.y = event.clientY;
    }, listen);
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
      view.addEventListener(type, (event) => { if (event.pointerId === this.lookPointer) this.lookPointer = undefined; }, listen);
    }
  }

  private push(event: PointerEvent): void {
    const { left, top, width, height } = this.stick.getBoundingClientRect();
    let x = (event.clientX - left - width / 2) / reach;
    let y = (event.clientY - top - height / 2) / reach;
    const length = Math.hypot(x, y);
    if (length > 1) { x /= length; y /= length; }
    this.stick.style.setProperty('--x', `${x * reach}px`);
    this.stick.style.setProperty('--y', `${y * reach}px`);
    this.walk.move(-y, x);
  }

  /** Let go of everything, whatever the fingers were doing. */
  release(): void {
    this.lookPointer = undefined;
    this.recentre();
  }

  private recentre(): void {
    this.stickPointer = undefined;
    this.stick.style.setProperty('--x', '0px');
    this.stick.style.setProperty('--y', '0px');
    this.walk.move(0, 0);
  }
}
