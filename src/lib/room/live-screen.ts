import { MeshBasicMaterial, NoBlending, Vector3, type Mesh, type PerspectiveCamera } from 'three';
import { withBase } from '@/lib/url';

const uvCorners = [[0, 0], [1, 0], [1, 1], [0, 1]] as const;

export function screenCorners(mesh: Mesh): Vector3[] | undefined {
  const uv = mesh.geometry.getAttribute('uv');
  const positions = mesh.geometry.getAttribute('position');
  if (!uv || !positions) return;
  const result = [];
  for (const [u, v] of uvCorners) {
    let index = -1;
    let nearest = 0.05;
    for (let i = 0; i < uv.count; i += 1) {
      const distance = (uv.getX(i) - u) ** 2 + (uv.getY(i) - v) ** 2;
      if (distance < nearest) {
        index = i;
        nearest = distance;
      }
    }
    if (index < 0) return;
    result.push(new Vector3().fromBufferAttribute(positions, index).applyMatrix4(mesh.matrixWorld));
  }
  return result;
}

// A planar homography maps the iframe's rectangle onto the four projected screen corners.
function transform(points: Vector3[], width: number, height: number): string {
  const [a, b, c, d] = points as [Vector3, Vector3, Vector3, Vector3];
  const aX = b.x - c.x;
  const aY = b.y - c.y;
  const bX = d.x - c.x;
  const bY = d.y - c.y;
  const x = a.x - b.x + c.x - d.x;
  const y = a.y - b.y + c.y - d.y;
  const determinant = aX * bY - aY * bX;
  const g = Math.abs(determinant) > 1e-6 ? (x * bY - y * bX) / determinant : 0;
  const h = Math.abs(determinant) > 1e-6 ? (aX * y - aY * x) / determinant : 0;
  return `matrix3d(${[
    (b.x - a.x + g * b.x) / width, (b.y - a.y + g * b.y) / width, 0, g / width,
    (d.x - a.x + h * d.x) / height, (d.y - a.y + h * d.y) / height, 0, h / height,
    0, 0, 1, 0,
    a.x, a.y, 0, 1,
  ].join(',')})`;
}

/** A live page on one of the room's displays: the mesh becomes a hole and an iframe is projected behind it. */
export class LiveScreen {
  private readonly hole = new MeshBasicMaterial({
    color: 0x000000, opacity: 0, transparent: true, blending: NoBlending, depthWrite: true, toneMapped: false, fog: false,
  });
  private previous: Mesh['material'] | undefined;
  private iframe: HTMLIFrameElement | undefined;
  private mesh: Mesh | undefined;
  private corners: Vector3[] | undefined;
  private aspect = 16 / 9;
  private readonly projected = Array.from({ length: 4 }, () => new Vector3());

  constructor(readonly host: HTMLElement, private readonly stage: HTMLElement) {}

  get open(): boolean { return this.iframe !== undefined; }
  get full(): boolean { return this.host.hasAttribute('data-fullscreen'); }

  show(mesh: Mesh | undefined, corners: Vector3[] | undefined, { title, path, aspect }: { title: string; path: string; aspect: number }): void {
    this.close();
    this.mesh = mesh;
    this.corners = corners;
    this.aspect = aspect;
    if (mesh && corners) {
      this.previous = mesh.material;
      this.hole.side = Array.isArray(mesh.material) ? mesh.material[0]?.side ?? 0 : mesh.material.side;
      mesh.material = this.hole;
    }
    const iframe = document.createElement('iframe');
    iframe.title = title;
    iframe.src = withBase(path);
    this.iframe = iframe;
    this.host.replaceChildren(iframe);
    this.host.hidden = false;
    if (!corners) this.fullscreen(true);
  }

  fullscreen(full: boolean): void {
    if (!this.corners && !full) return;
    this.host.toggleAttribute('data-fullscreen', full);
    this.stage.toggleAttribute('data-fullscreen', full);
  }

  update(camera: PerspectiveCamera, width: number, height: number): void {
    if (!this.iframe || !this.corners || this.full) return;
    camera.updateMatrixWorld();
    let index = 0;
    for (const corner of this.corners) {
      const point = this.projected[index++]!.copy(corner).project(camera);
      point.set((point.x + 1) * width / 2, (1 - point.y) * height / 2, 0);
    }
    const [topLeft, topRight] = this.projected;
    const screenWidth = Math.abs(topRight!.x - topLeft!.x);
    const iframeWidth = Math.max(320, Math.min(1280, Math.round(screenWidth)));
    const iframeHeight = Math.round(iframeWidth / this.aspect);
    this.iframe.style.width = `${iframeWidth}px`;
    this.iframe.style.height = `${iframeHeight}px`;
    this.iframe.style.transform = transform(this.projected, iframeWidth, iframeHeight);
  }

  receives(event: MessageEvent): boolean {
    return event.origin === location.origin && event.source === this.iframe?.contentWindow && event.data === 'hht:room-escape';
  }

  close(): void {
    if (this.mesh && this.previous) this.mesh.material = this.previous;
    this.mesh = undefined;
    this.previous = undefined;
    this.corners = undefined;
    this.iframe?.remove();
    this.iframe = undefined;
    this.host.hidden = true;
    this.fullscreen(false);
    this.host.removeAttribute('data-fullscreen');
    this.stage.removeAttribute('data-fullscreen');
  }

  dispose(): void {
    this.close();
    this.hole.dispose();
  }
}
