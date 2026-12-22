import {
  Box3, Box3Helper, Color, Raycaster, Scene, Vector2, type LineBasicMaterial, type Mesh,
} from 'three';
import gsap from 'gsap';
import { boundsOf, loadAssets, readManifest, type Progress, type RoomAssets } from './assets';
import { RoomAudio } from './audio';
import { RoomCamera } from './camera';
import { captions, tour, type Caption } from './captions';
import { FirstPersonController } from './first-person';
import { roomElement, SettingsForm } from './interface';
import { interactionLabels, type CameraPose, type InteractionId, type RoomManifest } from './manifest';
import { LiveScreen, screenCorners } from './live-screen';
import { Lighting, lightingModes, type LightingMode, type LightLevels } from './materials';
import { meta } from './nodes';
import { Pipeline } from './pipeline';
import { AdaptiveResolution, fields, FrameLimiter, isUnlit, loadSettings, presetSettings, saveSettings, tiers, type Settings, type Tier } from './settings';
import { TouchWalk } from './touch-walk';
import { SITE } from '../site';
import { withBase } from '../url';

/** Résumé and contact have no single object in the room; they are listed so both stay reachable from inside. */
const extraLabels = { resume: 'Download résumé', contact: 'Contact' } as const;
type Target = InteractionId | keyof typeof extraLabels;
const livePages = {
  laptop: { title: 'Portfolio on the room laptop', path: '/?embed=1', distance: 0.5, label: 'Laptop' },
  monitor: { title: 'Projects on the room monitor', path: '/work/?embed=1', distance: 0.72, label: 'Monitor' },
} as const;
type LiveId = keyof typeof livePages;
const isLive = (id: Target): id is LiveId => Object.hasOwn(livePages, id);
/** Objects that share one panel. */
const panelOf: Partial<Record<Target, string>> = { controllers: 'ps5', microphone: 'contact' };
const orbitKeys: Record<string, [number, number, number]> = {
  ArrowLeft: [-1, 0, 0], ArrowRight: [1, 0, 0], ArrowUp: [0, -1, 0], ArrowDown: [0, 1, 0],
  '+': [0, 0, -1], '=': [0, 0, -1], '-': [0, 0, 1],
};

class RoomSession {
  private readonly abort = new AbortController();
  private readonly reduced = matchMedia('(prefers-reduced-motion: reduce)');
  private readonly scene = new Scene();
  private readonly stage: HTMLElement;
  private readonly renderHost: HTMLElement;
  private readonly enter: HTMLButtonElement;
  private readonly hint: HTMLElement;
  private readonly message: HTMLElement;
  private readonly performance: HTMLElement;
  private readonly controls: HTMLElement;
  private readonly monitorActions: HTMLElement;
  private readonly skip: HTMLButtonElement;
  private readonly objects: HTMLDialogElement;
  private readonly panel: HTMLDialogElement;
  private readonly screen: LiveScreen;
  private readonly caption: HTMLElement;
  private readonly walkButton: HTMLButtonElement;
  private readonly walkNotice: HTMLElement;
  private readonly ray = new Raycaster();
  private readonly pointer = new Vector2();
  private readonly highlight = new Box3Helper(new Box3(), new Color('#ff8390'));
  private readonly hits = new Map<Mesh, InteractionId>();
  private readonly pickable: Mesh[] = [];
  private manifest!: RoomManifest;
  private camera?: RoomCamera;
  private walk?: FirstPersonController;
  private walking = false;
  private walkRestore = true;
  private walkFrame = 0;
  private lastAimCheck = -Infinity;
  private lastAimPose: FirstPersonController['pose'] = null;
  private aimed: InteractionId | undefined;
  private screenFromWalk = false;
  /** What the caption bar describes: one object, or a tour stop. */
  private inspecting: InteractionId | number | undefined;
  private deskUp = false;
  private chairTurn = 0;
  private levels: LightLevels = { ...lightingModes.purple };
  private touchWalk?: TouchWalk;
  private lightTween: gsap.core.Tween | undefined;
  private pipeline?: Pipeline;
  private assets?: RoomAssets;
  private lighting!: Lighting;
  private audio?: RoomAudio;
  private settings!: Settings;
  private tier: Tier = 'low';
  private readonly adaptive = new AdaptiveResolution();
  private lastInteraction = -Infinity;
  private width = 1;
  private height = 1;
  private raf = 0;
  private readonly limiter = new FrameLimiter();
  private queue: Promise<void> = Promise.resolve();
  private unlit = true;
  private hoverEvent: PointerEvent | undefined;
  private windowStart = 0;
  private frames = 0;
  private visible = true;
  private contextLost = false;
  private changing = false;
  private pointerStart = new Vector2();
  private readonly fingers = new Set<number>();
  /** False once a second finger joins: that is a pinch, not a tap. */
  private tapping = false;
  private resizeObserver?: ResizeObserver;
  private intersection?: IntersectionObserver;

  constructor(private readonly root: HTMLElement) {
    this.stage = roomElement(root, 'stage');
    this.renderHost = roomElement(root, 'render');
    this.enter = roomElement(root, 'enter');
    this.hint = roomElement(root, 'hint');
    this.message = roomElement(root, 'message');
    this.performance = roomElement(root, 'performance');
    this.controls = roomElement(root, 'controls');
    this.monitorActions = roomElement(root, 'monitor-actions');
    this.skip = roomElement(root, 'skip');
    this.objects = roomElement(root, 'objects');
    this.panel = roomElement(root, 'panel');
    this.screen = new LiveScreen(roomElement(root, 'screen'), this.stage);
    this.caption = roomElement(root, 'caption');
    this.walkButton = roomElement(root, 'walk-button');
    this.walkNotice = roomElement(root, 'walk-notice');
  }

  private state(value: string): void {
    this.root.dataset.roomState = value;
    this.stage.toggleAttribute('data-camera-active', value === 'ready');
    this.renderHost.tabIndex = value === 'ready' ? 0 : -1;
  }

  private announce(text: string): void { roomElement(this.root, 'announcement').textContent = text; }

  private progress: Progress = (label, value) => {
    if (this.abort.signal.aborted) return;
    const bar = roomElement<HTMLProgressElement>(this.root, 'progress');
    roomElement(this.root, 'progress-label').textContent = label;
    if (value === undefined) bar.removeAttribute('value');
    else bar.value = value;
  };

  async start(): Promise<void> {
    const { signal } = this.abort;
    window.addEventListener('pagehide', () => this.exit(false), { signal });
    this.progress('Loading the room index', 0.03);
    this.manifest = await readManifest(signal);
    signal.throwIfAborted();
    this.camera = new RoomCamera(this.manifest, this.renderHost);
    this.walk = new FirstPersonController(this.renderHost, this.camera.camera, {
      onStateChange: (state) => this.walkState(state),
    });
    this.lighting = new Lighting(this.manifest.probe);
    this.pipeline = new Pipeline(
      this.scene, this.camera.camera, this.renderHost, this.lighting, this.manifest.exposure, this.manifest.probe.position,
    );
    this.tier = this.pipeline.detected;
    this.settings = loadSettings(this.tier);
    this.audio = new RoomAudio(this.settings.volume);
    const line = this.highlight.material as LineBasicMaterial;
    line.transparent = true;
    line.opacity = 0.37;
    this.highlight.visible = false;
    this.scene.add(this.highlight);
    this.wireContext();
    await this.apply(this.settings, false, this.progress);
    signal.throwIfAborted();
    this.wireInterface();
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(this.stage);
    this.intersection = new IntersectionObserver(([entry]) => {
      this.visible = !!entry?.isIntersecting;
      this.visibility();
    });
    this.intersection.observe(this.stage);
    document.addEventListener('visibilitychange', () => this.visibility(), { signal });
    roomElement(this.root, 'loading').hidden = true;
    this.controls.hidden = false;
    roomElement(this.root, 'instructions').hidden = false;
    this.enter.hidden = true;
    const intro = this.settings.motion && !this.isReduced;
    const ready = () => {
      this.skip.hidden = true;
      this.state('ready');
      this.announce(this.walkButton.hidden ? 'Room ready. Use Objects to explore.' : 'Room ready. Choose Walk around for first-person controls, or use Objects.');
      if (document.activeElement === document.body || document.activeElement === this.skip) {
        roomElement(this.root, 'open-objects').focus({ preventScroll: true });
      }
    };
    if (intro) {
      this.state('intro');
      this.skip.hidden = false;
      this.camera.to(this.camera.pose('cam_overview'), 0);
      this.camera.to(this.camera.pose('cam_hero'), 1.75, ready);
      this.skip.focus({ preventScroll: true });
    } else {
      this.camera.to(this.camera.pose('cam_hero'), 0, ready);
    }
    this.resize();
    this.pipeline.render(false);
    this.visibility();
    // Development only: lets the comparison scripts in 3d-source/real-room frame any view.
    if (import.meta.env.DEV) {
      Object.assign(window, { __room: { view: (pose: string | CameraPose) => this.camera?.to(typeof pose === 'string' ? this.camera.pose(pose) : pose, 0), light: (levels: Partial<LightLevels>) => this.setLight(levels, undefined, 0) } });
    }
  }

  private get isReduced(): boolean { return this.reduced.matches || this.settings.reduced === 'on'; }

  /** Settings changes run one at a time, so an automatic step cannot race the visitor's Apply. */
  private apply(settings: Settings, persist: boolean, progress: Progress = () => {}): Promise<void> {
    const run = () => this.reconfigure(settings, persist, progress);
    this.queue = this.queue.then(run, run);
    return this.queue;
  }

  private async reconfigure(settings: Settings, persist: boolean, progress: Progress): Promise<void> {
    const pipeline = this.pipeline!;
    const camera = this.camera!;
    const { signal } = this.abort;
    signal.throwIfAborted();
    const previous = this.settings;
    const oldAssets = this.assets;
    const unlit = isUnlit(settings, this.tier);
    const needsAssets = !oldAssets || previous.lod !== settings.lod || previous.texture !== settings.texture || this.unlit !== unlit;
    let newAssets: RoomAssets | undefined;
    this.changing = true;
    try {
      if (needsAssets) {
        const { capabilities } = pipeline.renderer;
        const loading = loadAssets(this.manifest, {
          settings, unlit, maxTextureSize: capabilities.maxTextureSize,
          anisotropy: Math.min(capabilities.getMaxAnisotropy(), settings.texture >= 2048 ? 8 : settings.texture >= 1024 ? 4 : 1),
          upload: (texture) => { if (!signal.aborted) pipeline.renderer.initTexture(texture); },
        }, this.lighting, signal, progress);
        if (!oldAssets) pipeline.prime(settings);
        newAssets = await loading;
        progress('Preparing materials', 0.97);
        await pipeline.warm(newAssets.model, settings, signal);
      }
      signal.throwIfAborted();
      if (newAssets) {
        if (this.screen.open) this.closeScreen();
        this.settleRigs(oldAssets);
        oldAssets?.model.removeFromParent();
        this.scene.add(newAssets.model);
      }
      const assets = newAssets ?? oldAssets!;
      const hidden = assets.detail(settings.detail);
      if (newAssets) this.poseRigs(newAssets);
      this.highlight.visible = false;
      this.lastAimPose = null;
      this.aim();
      this.assets = assets;
      this.settings = settings;
      this.unlit = unlit;
      if (newAssets || previous.reflections !== settings.reflections || previous.detail !== settings.detail) this.capture();
      pipeline.configure(settings);
      if (newAssets) {
        oldAssets?.dispose();
        this.updateObjects(assets);
      }
      this.audio?.volume(settings.volume);
      roomElement<HTMLInputElement>(this.root, 'audio-volume').value = String(settings.volume);
      camera.configure(this.isReduced, settings.motion, settings.sensitivity);
      this.walk?.configure(settings.sensitivity);
      this.performance.hidden = !settings.overlay;
      this.adaptive.reset();
      this.resize();
      this.report(assets, hidden);
      const notices = [];
      if (assets.degraded) notices.push('Some textures could not load, so parts of the room look plainer.');
      this.message.textContent = notices.join(' ');
      if (persist) saveSettings(settings);
    } catch (error) {
      if (newAssets && newAssets !== this.assets) newAssets.dispose();
      throw error;
    } finally {
      this.changing = false;
      this.windowStart = 0;
    }
  }

  private capture(): void {
    this.pipeline!.capture(this.settings.reflections);
  }

  /** What the pipeline is actually doing, for tests and support. */
  private report(assets: RoomAssets, hidden: number): void {
    const { settings } = this;
    const pipeline = this.pipeline!;
    for (const [name] of fields) this.attribute(name, settings[name]);
    this.attribute('tier', settings.preset === 'auto' ? this.tier : settings.preset);
    this.attribute('tex', assets.textureSize);
    this.attribute('screen-tex', assets.screenSize);
    this.attribute('lightmaps', assets.lightmaps);
    this.attribute('surfaces', assets.surfaces);
    this.attribute('model', this.manifest.lods[settings.lod].file);
    this.attribute('triangles', assets.triangles);
    this.attribute('glass', assets.glass);
    this.attribute('material', this.unlit ? 'baked-unlit' : 'baked-standard');
    this.attribute('hidden-detail', hidden);
    this.attribute('env', pipeline.environmentSize);
    this.attribute('passes', pipeline.passes.join(' '));
    this.attribute('post-active', pipeline.passes[0] !== 'direct');
    this.attribute('aa-active', settings.post === 'off' ? 'off' : settings.aa);
    this.attribute('samples', pipeline.samples);
    this.attribute('ao-active', settings.post === 'off' ? 'off' : settings.ao);
    this.attribute('bloom-active', settings.post === 'off' ? 0 : settings.bloom);
    this.attribute('damping', this.camera!.controls.enableDamping);
    this.attribute('rotate-speed', this.camera!.controls.rotateSpeed.toFixed(3));
    this.attribute('reduced-active', this.isReduced);
  }

  private attribute(key: string, value: string | number | boolean): void {
    this.root.setAttribute(`data-room-${key}`, String(value));
  }

  private updateObjects(assets: RoomAssets): void {
    this.hits.clear();
    for (const [id, meshes] of assets.interactions) for (const mesh of meshes) this.hits.set(mesh, id);
    const list = roomElement(this.root, 'object-list');
    const present = (Object.keys(interactionLabels) as InteractionId[]).filter((id) => assets.interactions.has(id));
    const ids: Target[] = [...present, 'resume', 'contact'];
    list.replaceChildren(...ids.map((id) => {
      const item = document.createElement('li');
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = this.label(id);
      button.dataset.object = id;
      item.append(button);
      return item;
    }));
  }

  private label(id: Target): string {
    return id === 'resume' || id === 'contact' ? extraLabels[id] : interactionLabels[id];
  }

  /** The separate parts that receive clicks sit on layer 1, because only their merged copies are drawn. */
  private point(event?: PointerEvent): InteractionId | undefined {
    if (!this.assets || !this.camera) return;
    if (event) {
      const bounds = this.stage.getBoundingClientRect();
      this.pointer.set((event.clientX - bounds.left) / bounds.width * 2 - 1, 1 - (event.clientY - bounds.top) / bounds.height * 2);
    } else {
      this.pointer.set(0, 0);
    }
    this.camera.camera.updateMatrixWorld();
    this.ray.layers.enable(1);
    this.ray.far = event ? Infinity : 2.1;
    this.ray.setFromCamera(this.pointer, this.camera.camera);
    this.pickable.length = 0;
    const { detail } = this.settings;
    for (const mesh of this.assets.raycast) if (Number(meta(mesh, 'detail') ?? 0) <= detail) this.pickable.push(mesh);
    const first = this.ray.intersectObjects(this.pickable, false)[0];
    return first ? this.hits.get(first.object as Mesh) : undefined;
  }

  private hover(id?: InteractionId): void {
    this.stage.toggleAttribute('data-hit', !!id);
    this.hint.hidden = !id;
    this.highlight.visible = false;
    if (!id || !this.assets) return;
    this.hint.textContent = this.walking ? `E · ${this.label(id)}` : this.label(id);
    boundsOf(this.assets.interactions.get(id) ?? [], this.highlight.box);
    this.highlight.visible = !this.highlight.box.isEmpty();
  }

  private aim(id?: InteractionId): void {
    if (this.aimed === id) return;
    this.aimed = id;
    if (id) this.attribute('aim', id);
    else this.root.removeAttribute('data-room-aim');
    this.hover(id);
  }

  private walkState(state: FirstPersonController['state']): void {
    if (this.abort.signal.aborted) return;
    if (state === 'active' && (this.root.dataset.roomState !== 'ready' || this.root.querySelector('dialog[open]') || document.hidden)) {
      this.walk?.stop();
      return;
    }
    const wasWalking = this.walking;
    this.walking = state === 'active';
    this.attribute('walk', state);
    this.root.toggleAttribute('data-room-touch', !!this.walk?.touch);
    this.walkButton.disabled = state === 'requesting';
    this.walkNotice.hidden = state !== 'unavailable';
    this.walkNotice.textContent = state === 'unavailable' ? 'Mouse capture is unavailable. Try Walk around again, or use Objects.' : '';
    if (this.walking) {
      this.walkFrame = 0;
      this.lastAimCheck = -Infinity;
      this.lastAimPose = null;
      this.hoverEvent = undefined;
      this.hover();
      this.camera!.controls.enabled = false;
      this.renderHost.focus({ preventScroll: true });
      this.announce(this.walk?.touch
        ? 'Walking. Use the stick to move, drag to look, tap an object to use it.'
        : 'Walking controls active. Use WASD to move, the mouse to look, E to interact, and Escape to release the mouse.');
    } else if (wasWalking) {
      this.touchWalk?.release();
      this.aim();
      if (this.walkRestore && this.root.dataset.roomState === 'ready') {
        this.camera?.to(this.camera.pose('cam_hero'), 0);
        this.walkButton.focus({ preventScroll: true });
        this.announce('Walking stopped. Choose Walk around to resume.');
      }
    }
    this.walkRestore = true;
  }

  private leaveWalk(restore = true): void {
    if (!this.walk || !this.walking && this.walk.state !== 'requesting') return;
    this.walkRestore = restore;
    this.walk.stop();
  }

  /** Where the desk is, or is heading. */
  private get deskOffset(): number { return this.deskUp ? this.manifest.rigs.desk.max : 0; }

  /** Camera height for things that travel with the desk. */
  private raise(id: InteractionId): number {
    return this.assets?.interactions.get(id)?.some((mesh) => meta(mesh, 'rig') === 'desk') ? this.deskOffset : 0;
  }

  private choose(id: Target): void {
    const camera = this.camera!;
    const wasWalking = this.walking;
    if (wasWalking && id !== 'resume') {
      camera.camera.getWorldDirection(camera.controls.target).add(camera.camera.position);
    }
    this.leaveWalk(id === 'resume');
    this.hover();
    this.closeCaption(false);
    this.announce(this.label(id));
    if (isLive(id)) {
      this.openScreen(id, wasWalking);
      return;
    }
    if (id === 'resume') {
      const download = document.createElement('a');
      download.href = withBase(SITE.cvPath);
      download.download = '';
      download.click();
      return;
    }
    if (id === 'desk') this.moveDesk();
    if (id !== 'contact') camera.to(camera.pose(`cam_${id}`, this.raise(id)), 0.7);
    const caption = id === 'contact' ? undefined : captions[id];
    if (caption && id !== 'contact') {
      if (id === 'lamp') this.toggleLamp();
      if (id === 'chair') this.turnChair();
      this.showCaption(id, caption);
      return;
    }
    if (id === 'remote' || id === 'headphones') {
      this.openDialog(roomElement<HTMLDialogElement>(this.root, id === 'remote' ? 'lighting' : 'audio'));
      return;
    }
    const template = this.root.querySelector<HTMLTemplateElement>(`template[data-room-panel-content="${panelOf[id] ?? id}"]`);
    if (!template) return;
    roomElement(this.root, 'panel-title').textContent = template.dataset.roomPanelHeading ?? this.label(id);
    roomElement(this.root, 'panel-body').replaceChildren(template.content.cloneNode(true));
    this.openDialog(this.panel);
  }

  /** Panels sit at the side, and the view moves over so the object stays visible beside them. */
  private openDialog(dialog: HTMLDialogElement): void {
    dialog.showModal();
    this.camera?.makeRoom(this.width > 760 ? 'right' : 'bottom');
    dialog.addEventListener('close', () => this.camera?.makeRoom(), { once: true, signal: this.abort.signal });
  }

  private openScreen(id: LiveId, fromWalk: boolean): void {
    const camera = this.camera!;
    this.screenFromWalk = fromWalk;
    const page = livePages[id];
    // The page is projected onto fixed corners, so the desk has to be where it is going first.
    this.settleRigs();
    const corners = this.corners(id);
    const [a, b, , d] = corners ?? [];
    const frame = a && b && d ? { width: a.distanceTo(b), height: a.distanceTo(d) } : undefined;
    const pose = corners ? camera.facing(corners, page.distance) : camera.pose(`cam_${id}`);
    this.state('focus');
    camera.to(pose, 0.74, () => {
      // Looked up again here: an automatic quality step may have replaced the model on the way.
      this.screen.show(this.assets?.screens[id], this.corners(id), { ...page, aspect: this.manifest.screens[id]?.aspect ?? 16 / 9 });
      this.monitorActions.hidden = false;
      roomElement(this.root, 'fullscreen').textContent = this.screen.full ? 'Fit to screen' : 'Open full screen';
      this.attribute('screen-open', id);
      this.state('monitor');
      this.screen.update(camera.camera, this.width, this.height);
      roomElement(this.root, 'back').focus({ preventScroll: true });
      this.announce(`${page.label} open. Escape returns to the room.`);
    }, frame);
  }

  private corners(id: LiveId): ReturnType<typeof screenCorners> {
    const mesh = this.assets?.screens[id];
    mesh?.updateWorldMatrix(true, false);
    return mesh && screenCorners(mesh);
  }

  private closeScreen(): void {
    if (!this.screen.open && this.root.dataset.roomState !== 'focus') return;
    this.screen.close();
    this.monitorActions.hidden = true;
    this.root.removeAttribute('data-room-screen-open');
    roomElement(this.root, 'fullscreen').textContent = 'Open full screen';
    this.state('ready');
    this.camera?.to(this.camera.pose('cam_hero'), 0.55);
    (this.screenFromWalk ? this.walkButton : roomElement(this.root, 'open-objects')).focus({ preventScroll: true });
    this.screenFromWalk = false;
    this.announce('Returned to the room.');
  }

  private showCaption(subject: InteractionId | number, { title, text }: Caption): void {
    this.inspecting = subject;
    this.attribute('inspect', typeof subject === 'number' ? 'tour' : subject);
    roomElement(this.root, 'caption-title').textContent = title;
    roomElement(this.root, 'caption-text').textContent = text;
    const touring = typeof subject === 'number';
    const previous = roomElement<HTMLButtonElement>(this.root, 'tour-previous');
    const next = roomElement<HTMLButtonElement>(this.root, 'tour-next');
    previous.hidden = next.hidden = !touring;
    previous.disabled = subject === 0;
    next.disabled = subject === tour.length - 1;
    roomElement(this.root, 'caption-count').textContent = touring ? `${subject + 1} of ${tour.length}` : '';
    this.captionAction();
    this.caption.hidden = false;
    const focus = touring && !next.disabled ? next : roomElement(this.root, 'caption-close');
    if (!this.caption.contains(document.activeElement) || (document.activeElement as HTMLButtonElement).disabled) focus.focus({ preventScroll: true });
    this.announce(`${title}. ${text}`);
  }

  private captionAction(): void {
    const button = roomElement<HTMLButtonElement>(this.root, 'caption-action');
    const label = typeof this.inspecting === 'number' ? tour[this.inspecting]?.open?.label
      : this.inspecting === 'lamp' ? (this.levels.lamp > 0 ? 'Turn lamp off' : 'Turn lamp on')
        : this.inspecting === 'desk' ? (this.deskUp ? 'Lower desk' : 'Raise desk')
          : this.inspecting === 'chair' ? 'Turn chair' : undefined;
    button.hidden = !label;
    button.textContent = label ?? '';
  }

  private closeCaption(home = true): void {
    if (this.inspecting === undefined) return;
    this.inspecting = undefined;
    this.caption.hidden = true;
    this.root.removeAttribute('data-room-inspect');
    if (!home) return;
    this.camera?.to(this.camera.pose('cam_hero'), 0.7);
    roomElement(this.root, 'open-objects').focus({ preventScroll: true });
    this.announce('Returned to the room.');
  }

  private tourStop(index: number): void {
    const stop = tour[index];
    if (!stop) return;
    const raise = stop.open && !isLive(stop.open.id) ? this.raise(stop.open.id) : stop.camera === 'cam_desk' ? this.deskOffset : 0;
    this.camera?.to(this.camera.pose(stop.camera, raise), 1.1);
    this.showCaption(index, stop);
  }

  /** Put freshly loaded furniture where the visitor last left it. */
  private poseRigs({ rigs }: RoomAssets): void {
    rigs.desk.position.y = this.deskOffset;
    rigs.chair.rotation.y = this.chairTurn;
    this.camera?.setDeskHeight(rigs.desk.position.y);
  }

  /** Finish desk and chair movement at once. */
  private settleRigs(assets = this.assets): void {
    if (!assets) return;
    gsap.killTweensOf([assets.rigs.desk.position, assets.rigs.chair.rotation]);
    this.poseRigs(assets);
  }

  private animate(target: object, vars: gsap.TweenVars, duration: number): void {
    gsap.to(target, { ...vars, duration: this.isReduced || !this.settings.motion ? 0 : duration, ease: 'power1.inOut', overwrite: true });
  }

  private moveDesk(): void {
    this.deskUp = !this.deskUp;
    this.attribute('desk', this.deskUp ? 'raised' : 'lowered');
    const height = this.deskOffset;
    this.camera?.setDeskHeight(height);
    if (this.assets) this.animate(this.assets.rigs.desk.position, { y: height }, 2.4);
  }

  private turnChair(): void {
    this.chairTurn += Math.PI / 2;
    this.attribute('chair-turns', Math.round(this.chairTurn / (Math.PI / 2)));
    if (this.assets) this.animate(this.assets.rigs.chair.rotation, { y: this.chairTurn }, 1.3);
  }

  private toggleLamp(): void { this.setLight({ lamp: this.levels.lamp > 0 ? 0 : 0.8 }); }

  /** Change the lighting, fade to it, and keep the remote's dialog in step. */
  private setLight(change: Partial<LightLevels>, mode?: LightingMode, fade = 0.6): void {
    const next = { ...this.levels, ...change };
    const from = { ...this.lighting.current };
    this.levels = next;
    const active = mode ?? (Object.keys(lightingModes) as LightingMode[]).find((key) => {
      const { led, level, day, lamp } = lightingModes[key];
      return led === next.led && level === next.level && day === next.day && lamp === next.lamp;
    });
    this.attribute('mode', active ?? 'custom');
    this.attribute('led', next.led);
    this.attribute('led-level', next.level);
    this.attribute('ambient', next.day);
    this.attribute('lamp', next.lamp);
    for (const button of this.root.querySelectorAll<HTMLButtonElement>('[data-room-mode-button]')) {
      button.setAttribute('aria-pressed', String(button.dataset.roomModeButton === active));
    }
    roomElement<HTMLSelectElement>(this.root, 'led').value = next.led;
    roomElement<HTMLInputElement>(this.root, 'led-level').value = String(next.level);
    roomElement<HTMLInputElement>(this.root, 'ambient').value = String(next.day);
    roomElement<HTMLInputElement>(this.root, 'lamp').value = String(next.lamp);
    this.captionAction();
    // Switching the LEDs off fades their old colour out rather than jumping to the default.
    const fading = next.led === 'off' && from.led !== 'off' ? from.led : next.led;
    const start = { level: from.led === 'off' ? 0 : from.level, day: from.day, lamp: from.lamp };
    const end = { level: next.led === 'off' ? 0 : next.level, day: next.day, lamp: next.lamp };
    const progress = { t: 0 };
    this.lightTween?.kill();
    const step = () => {
      const mix = (key: 'level' | 'day' | 'lamp') => start[key] + (end[key] - start[key]) * progress.t;
      this.lighting.update({ led: fading, level: mix('level'), day: mix('day'), lamp: mix('lamp') });
      if (this.assets) this.lighting.apply(this.assets.emitters);
    };
    this.lightTween = gsap.to(progress, {
      t: 1, duration: this.isReduced || !this.settings.motion ? 0 : fade, ease: 'power1.inOut', onUpdate: step,
      onComplete: () => {
        this.lighting.update(next);
        if (this.assets) this.lighting.apply(this.assets.emitters);
        // Reflections are a static capture, so they are re-shot once a lighting choice settles.
        if (!this.abort.signal.aborted) this.capture();
      },
    });
  }

  private wireInterface(): void {
    const { signal } = this.abort;
    const listen = { signal };
    const state = () => this.root.dataset.roomState;
    const button = (part: string, action: () => void) => roomElement(this.root, part).addEventListener('click', action, listen);
    const noteInteraction = () => { this.lastInteraction = performance.now(); };
    this.camera?.controls.addEventListener('change', noteInteraction);
    const finePointer = matchMedia('(any-pointer: fine)');
    const coarsePointer = matchMedia('(any-pointer: coarse)');
    const lockable = () => !!this.walk?.supported && finePointer.matches;
    const canWalk = () => { this.walkButton.hidden = !lockable() && !coarsePointer.matches; };
    canWalk();
    finePointer.addEventListener('change', canWalk, listen);
    button('walk-button', () => {
      if (state() !== 'ready' || this.root.querySelector('dialog[open]')) return;
      this.camera?.finish();
      this.closeCaption(false);
      this.walk?.start(lockable() ? 'lock' : 'touch');
    });
    this.touchWalk = new TouchWalk(this.renderHost, roomElement(this.root, 'stick'), this.walk!, signal);
    button('walk-exit', () => this.leaveWalk());
    button('tour', () => {
      if (state() !== 'ready') return;
      this.leaveWalk(false);
      this.tourStop(0);
    });
    button('tour-previous', () => { if (typeof this.inspecting === 'number') this.tourStop(this.inspecting - 1); });
    button('tour-next', () => { if (typeof this.inspecting === 'number') this.tourStop(this.inspecting + 1); });
    button('caption-close', () => this.closeCaption());
    button('caption-action', () => {
      if (typeof this.inspecting === 'number') {
        const open = tour[this.inspecting]?.open;
        if (open) this.choose(open.id);
      } else if (this.inspecting === 'lamp') this.toggleLamp();
      else if (this.inspecting === 'desk') this.moveDesk();
      else if (this.inspecting === 'chair') this.turnChair();
      this.captionAction();
    });
    const clean = (on: boolean) => {
      this.root.toggleAttribute('data-room-clean', on);
      roomElement(this.root, 'show-interface').hidden = !on;
      roomElement(this.root, on ? 'show-interface' : 'hide-interface').focus({ preventScroll: true });
      this.announce(on ? 'Interface hidden. Escape or Show controls brings it back.' : 'Interface shown.');
    };
    const more = roomElement<HTMLButtonElement>(this.root, 'more');
    more.addEventListener('click', () => {
      const open = more.getAttribute('aria-expanded') !== 'true';
      more.setAttribute('aria-expanded', String(open));
      more.textContent = open ? 'Fewer controls' : 'More controls';
    }, listen);
    button('hide-interface', () => clean(true));
    button('show-interface', () => clean(false));
    button('skip', () => this.camera?.finish());
    button('exit', () => this.exit());
    button('overview', () => {
      this.leaveWalk();
      this.closeScreen();
      this.closeCaption(false);
      this.walk?.resetView();
      this.camera?.to(this.camera.pose('cam_hero'), 0.6);
      this.announce('View reset to the room entrance.');
    });
    button('back', () => this.closeScreen());
    button('fullscreen', () => {
      this.screen.fullscreen(!this.screen.full);
      roomElement(this.root, 'fullscreen').textContent = this.screen.full ? 'Fit to screen' : 'Open full screen';
      if (!this.screen.full) this.resize();
    });
    const fullscreenRoom = roomElement<HTMLButtonElement>(this.root, 'fullscreen-room');
    fullscreenRoom.hidden = !document.fullscreenEnabled || !this.root.requestFullscreen;
    button('fullscreen-room', () => {
      this.leaveWalk();
      const request = document.fullscreenElement === this.root ? document.exitFullscreen() : this.root.requestFullscreen();
      void request.catch(() => this.announce('Fullscreen is unavailable in this browser.'));
    });
    document.addEventListener('fullscreenchange', () => {
      fullscreenRoom.textContent = document.fullscreenElement === this.root ? 'Exit room fullscreen' : 'Fullscreen room';
      this.resize();
    }, listen);
    button('open-objects', () => {
      this.leaveWalk();
      this.closeScreen();
      this.closeCaption(false);
      this.objects.showModal();
    });
    button('open-settings', () => this.leaveWalk());
    roomElement(this.root, 'object-list').addEventListener('click', (event) => {
      const target = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-object]');
      if (!target) return;
      this.objects.close();
      this.choose(target.dataset.object as InteractionId);
    }, listen);
    this.renderHost.addEventListener('pointerdown', (event) => {
      noteInteraction();
      if (event.isPrimary) this.fingers.clear();
      this.fingers.add(event.pointerId);
      this.tapping = this.fingers.size === 1;
      if (this.tapping) this.pointerStart.set(event.clientX, event.clientY);
      if (state() === 'intro') this.camera?.finish();
    }, listen);
    this.renderHost.addEventListener('pointercancel', (event) => {
      this.fingers.delete(event.pointerId);
      this.tapping = false;
    }, listen);
    this.renderHost.addEventListener('pointerup', (event) => {
      const tapped = this.tapping && this.fingers.delete(event.pointerId);
      this.fingers.delete(event.pointerId);
      if (!tapped || this.walking && !this.walk?.touch || state() !== 'ready' || event.button !== 0 || this.pointerStart.distanceToSquared(this.pointer.set(event.clientX, event.clientY)) > 36) return;
      const id = this.point(event);
      if (id) this.choose(id);
    }, listen);
    // Raycasts run at most once per drawn frame.
    this.renderHost.addEventListener('pointermove', (event) => {
      if (!this.walking && state() === 'ready' && event.pointerType !== 'touch') this.hoverEvent = event;
    }, listen);
    this.renderHost.addEventListener('pointerleave', () => {
      this.hoverEvent = undefined;
      if (!this.walking) this.hover();
    }, listen);
    this.renderHost.setAttribute('role', 'group');
    this.renderHost.setAttribute('aria-label', '3D view. Arrow keys look around, plus and minus zoom.');
    this.renderHost.addEventListener('keydown', (event) => {
      const step = orbitKeys[event.key];
      if (this.walking || !step || state() !== 'ready' || event.ctrlKey || event.metaKey || event.altKey) return;
      event.preventDefault();
      noteInteraction();
      this.camera?.nudge(...step);
    }, listen);
    window.addEventListener('message', (event) => {
      if (this.screen.receives(event)) this.closeScreen();
    }, listen);
    window.addEventListener('keydown', (event) => {
      if (this.root.querySelector('dialog[open]')) return;
      if (this.walk?.active && event.code === 'KeyE' && !event.repeat && !event.ctrlKey && !event.metaKey && !event.altKey) {
        const id = this.point();
        if (id) {
          event.preventDefault();
          this.choose(id);
        }
      } else if (state() === 'intro' && (event.code === 'Space' || event.key === 'Escape')) {
        event.preventDefault();
        if (event.code === 'Space') {
          window.addEventListener('keyup', (up) => {
            if (up.code === 'Space') up.preventDefault();
          }, { once: true, capture: true });
        }
        this.camera?.finish();
      } else if (event.key === 'Escape') {
        if (this.walking || this.walk?.state === 'requesting') this.leaveWalk();
        else if (this.root.hasAttribute('data-room-clean')) clean(false);
        else if (this.inspecting !== undefined) this.closeCaption();
        else this.closeScreen();
      }
    }, listen);
    this.reduced.addEventListener('change', () => {
      this.camera?.configure(this.isReduced, this.settings.motion, this.settings.sensitivity);
      if (this.isReduced) {
        this.camera?.finish();
        this.settleRigs();
        this.lightTween?.progress(1);
      }
      this.attribute('reduced-active', this.isReduced);
    }, listen);

    const color = roomElement<HTMLSelectElement>(this.root, 'led');
    const level = roomElement<HTMLInputElement>(this.root, 'led-level');
    const ambient = roomElement<HTMLInputElement>(this.root, 'ambient');
    const lamp = roomElement<HTMLInputElement>(this.root, 'lamp');
    for (const element of [color, level, ambient, lamp]) {
      element.addEventListener('input', () => this.setLight({
        led: color.value, level: Number(level.value), day: Number(ambient.value), lamp: Number(lamp.value),
      }, undefined, 0.12), listen);
    }
    for (const element of this.root.querySelectorAll<HTMLButtonElement>('[data-room-mode-button]')) {
      element.addEventListener('click', () => {
        const mode = element.dataset.roomModeButton as LightingMode;
        const { led, level: power, day, lamp: warm } = lightingModes[mode];
        this.setLight({ led, level: power, day, lamp: warm }, mode);
      }, listen);
    }
    button('lights-off', () => this.setLight({ led: 'off', level: 0, day: 0, lamp: 0 }));
    this.setLight({}, undefined, 0);
    const volume = roomElement<HTMLInputElement>(this.root, 'audio-volume');
    volume.addEventListener('input', () => {
      this.settings = { ...this.settings, volume: Number(volume.value) as Settings['volume'] };
      this.audio?.volume(this.settings.volume);
      this.attribute('volume', this.settings.volume);
      saveSettings(this.settings);
    }, listen);
    const audioButton = roomElement(this.root, 'audio-toggle');
    const audioStatus = roomElement(this.root, 'audio-status');
    audioButton.addEventListener('click', () => {
      void this.audio?.toggle().then(() => {
        const playing = this.audio?.playing ?? false;
        audioButton.setAttribute('aria-pressed', String(playing));
        audioStatus.textContent = playing ? 'Playing' : 'Off';
        this.attribute('audio-playing', playing);
      }).catch(() => { audioStatus.textContent = 'Audio is unavailable in this browser.'; });
    }, listen);
    this.attribute('audio-playing', false);
    new SettingsForm(this.root, signal, () => this.settings, () => this.tier, async (settings, detect) => {
      if (detect) {
        this.tier = this.pipeline!.detected;
        settings = presetSettings('auto', this.tier, settings);
      }
      await this.apply(settings, true);
    });
  }

  private resize(): void {
    if (!this.pipeline || !this.camera || this.screen.full) return;
    this.width = Math.max(1, this.stage.clientWidth);
    this.height = Math.max(1, this.stage.clientHeight);
    this.camera.size(this.width, this.height);
    const { adaptive, preset, resolution } = this.settings;
    const scale = adaptive ? this.adaptive.scale : 1;
    const ratio = this.pipeline.ratio(resolution, scale, preset === 'auto' ? this.tier : preset);
    this.pipeline.resize(this.width, this.height, ratio);
    this.attribute('pr', ratio.toFixed(2));
    this.attribute('adaptive-scale', scale.toFixed(2));
    this.screen.update(this.camera.camera, this.width, this.height);
  }

  private visibility(): void {
    const paused = !this.visible || document.hidden || this.contextLost || this.abort.signal.aborted;
    this.camera?.pause(paused);
    if (paused) {
      this.leaveWalk();
      this.adaptive.pause();
      cancelAnimationFrame(this.raf);
      this.raf = this.windowStart = 0;
      this.limiter.reset();
      return;
    }
    if (!this.raf) this.raf = requestAnimationFrame(this.frame);
  }

  private frame = (now: number): void => {
    this.raf = requestAnimationFrame(this.frame);
    const { fps, overlay, adaptive, preset } = this.settings;
    if (!this.limiter.accept(now, fps)) return;
    if (this.walking && this.walk?.active) {
      this.walk.update(this.walkFrame ? (now - this.walkFrame) / 1000 : 0);
      this.walkFrame = now;
      const pose = this.walk.pose;
      if (pose !== this.lastAimPose) {
        this.lastInteraction = now;
        // Keep the preview ray off the critical path of most frames. E always raycasts immediately.
        if (now - this.lastAimCheck >= 65) {
          this.lastAimCheck = now;
          this.lastAimPose = pose;
          this.aim(this.point());
        }
      }
    }
    if (!this.windowStart) {
      this.windowStart = now;
      this.frames = 0;
    } else {
      this.frames += 1;
    }
    if (this.hoverEvent) {
      this.hover(this.hoverEvent.buttons || this.root.dataset.roomState !== 'ready' ? undefined : this.point(this.hoverEvent));
      this.hoverEvent = undefined;
    }
    this.camera?.update();
    const dialog = this.root.querySelector('dialog[open]');
    if (dialog?.hasAttribute('data-room-settings') || this.screen.full) {
      this.adaptive.pause();
      this.windowStart = 0;
      return;
    }
    this.pipeline?.render(this.screen.open);
    const elapsed = now - this.windowStart;
    if (elapsed < 1200 || !this.frames || !this.pipeline) return;
    const ms = elapsed / this.frames;
    const info = this.pipeline.renderer.info;
    this.attribute('measured-fps', (1000 / ms).toFixed(0));
    this.attribute('draw-calls', info.render.calls);
    if (overlay) {
      this.performance.textContent = `${(1000 / ms).toFixed(0)} fps · ${ms.toFixed(1)} ms\n${info.render.calls} draws · ${info.render.triangles.toLocaleString()} tris\n${info.memory.textures} textures · ${info.memory.geometries} geometries\nDPR ${this.root.dataset.roomPr} · ${(preset === 'auto' ? `AUTO / ${this.tier}` : preset).toUpperCase()}`;
    }
    this.windowStart = 0;
    if (!adaptive || this.changing || this.root.dataset.roomState !== 'ready' || dialog) {
      this.adaptive.pause();
      return;
    }
    const scale = this.adaptive.scale;
    const interacting = now - this.lastInteraction < 250;
    const decision = this.adaptive.sample(ms, fps, { interacting, idle: this.walking && !interacting });
    if (scale !== this.adaptive.scale) {
      this.resize();
      return;
    }
    if (decision !== 'down' || preset !== 'auto' || this.tier === 'low') return;
    const lower = tiers[tiers.indexOf(this.tier) - 1];
    if (lower) {
      const previous = this.tier;
      this.tier = lower;
      void this.apply(presetSettings('auto', lower, this.settings), false).catch(() => {
        if (this.tier === lower) this.tier = previous;
        if (!this.abort.signal.aborted) this.announce('Automatic quality adjustment could not load.');
      });
    }
  };

  private wireContext(): void {
    const { signal } = this.abort;
    const canvas = this.pipeline!.renderer.domElement;
    canvas.addEventListener('webglcontextlost', (event) => {
      event.preventDefault();
      this.contextLost = true;
      this.leaveWalk(false);
      this.closeScreen();
      this.state('context-lost');
      this.visibility();
      this.message.textContent = 'The graphics context was interrupted. Exit 3D to retry, or use the classic portfolio.';
    }, { signal });
    canvas.addEventListener('webglcontextrestored', () => {
      this.contextLost = false;
      this.exit(false);
      this.enter.click();
    }, { signal, once: true });
  }

  exit(focus = true): void {
    if (this.abort.signal.aborted) return;
    this.abort.abort();
    this.walk?.dispose();
    if (document.fullscreenElement === this.root) void document.exitFullscreen().catch(() => {});
    cancelAnimationFrame(this.raf);
    this.resizeObserver?.disconnect();
    this.intersection?.disconnect();
    this.screen.dispose();
    this.audio?.dispose();
    this.camera?.dispose();
    this.lightTween?.kill();
    if (this.assets) gsap.killTweensOf([this.assets.rigs.desk.position, this.assets.rigs.chair.rotation]);
    this.touchWalk?.release();
    this.assets?.dispose();
    this.pipeline?.dispose();
    this.highlight.dispose();
    for (const dialog of this.root.querySelectorAll('dialog[open]')) (dialog as HTMLDialogElement).close();
    for (const part of ['controls', 'instructions', 'monitor-actions', 'hint', 'skip', 'performance', 'loading', 'walk-notice', 'caption', 'show-interface']) {
      roomElement(this.root, part).hidden = true;
    }
    roomElement(this.root, 'fullscreen').textContent = 'Open full screen';
    this.stage.removeAttribute('data-hit');
    this.root.removeAttribute('data-room-walk');
    for (const name of ['aim', 'clean', 'inspect', 'touch', 'screen-open', 'desk', 'chair-turns']) this.root.removeAttribute(`data-room-${name}`);
    this.state('idle');
    this.message.textContent = '';
    this.enter.hidden = false;
    this.enter.disabled = false;
    if (focus) this.enter.focus();
  }
}

export async function startRoom(root: HTMLElement): Promise<void> {
  const session = new RoomSession(root);
  try {
    await session.start();
  } catch (error) {
    session.exit(false);
    if (error instanceof DOMException && error.name === 'AbortError') return;
    if (error instanceof Error && /\b(WebGL|Try again)\b/.test(error.message)) throw error;
    throw new Error('The room could not start. Try again or use the classic portfolio.', { cause: error });
  }
}
