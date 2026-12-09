import {
  Box3, Box3Helper, Color, Raycaster, Scene, Vector2, type LineBasicMaterial, type Mesh,
} from 'three';
import { loadAssets, readManifest, type Progress, type RoomAssets } from './assets';
import { RoomAudio } from './audio';
import { RoomCamera } from './camera';
import { FirstPersonController } from './first-person';
import { roomElement, SettingsForm } from './interface';
import { interactionLabels, type InteractionId, type RoomManifest } from './manifest';
import { Lighting } from './materials';
import { Monitor, screenCorners } from './monitor';
import { meta, visibleInRoom } from './nodes';
import { Pipeline } from './pipeline';
import { AdaptiveResolution, fields, FrameLimiter, isUnlit, loadSettings, presetSettings, saveSettings, tiers, type Settings, type Tier } from './settings';
import { SITE } from '../site';
import { withBase } from '../url';

const coreObjects: InteractionId[] = ['monitor', 'laptop', 'bookshelf', 'notebook', 'resume', 'posters', 'remote', 'headphones'];
/** `contact` has no object in the room; it is listed so its panel is reachable from inside. */
type Target = InteractionId | 'contact';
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
  private readonly monitor: Monitor;
  private readonly walkButton: HTMLButtonElement;
  private readonly walkNotice: HTMLElement;
  private readonly ray = new Raycaster();
  private readonly pointer = new Vector2();
  private readonly highlight = new Box3Helper(new Box3(), new Color('#ff8390'));
  private readonly hits = new Map<Mesh, InteractionId>();
  private readonly pickable: Mesh[] = [];
  private readonly labels = new Map<InteractionId, string>();
  private manifest!: RoomManifest;
  private camera?: RoomCamera;
  private walk?: FirstPersonController;
  private walking = false;
  private walkRestore = true;
  private walkFrame = 0;
  private lastAimCheck = -Infinity;
  private lastAimPose: FirstPersonController['pose'] = null;
  private aimed: InteractionId | undefined;
  private monitorFromWalk = false;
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
    this.monitor = new Monitor(roomElement(root, 'screen'), this.stage);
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
    this.pipeline = new Pipeline(this.scene, this.camera.camera, this.renderHost, this.manifest.tone);
    this.tier = this.pipeline.detected;
    this.settings = loadSettings(this.tier);
    this.audio = new RoomAudio(this.settings.volume);
    this.lighting = new Lighting(this.manifest.leds.color);
    for (const [id, label] of Object.entries(interactionLabels)) this.labels.set(id as InteractionId, label);
    for (const { id, label } of this.manifest.interactions) this.labels.set(id, label);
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
    this.stage.scrollIntoView({ block: 'nearest' });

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
        newAssets = await loadAssets(this.manifest, {
          settings, unlit, maxTextureSize: capabilities.maxTextureSize,
          anisotropy: Math.min(capabilities.getMaxAnisotropy(), settings.texture >= 2048 ? 8 : settings.texture >= 1024 ? 4 : 1),
        }, this.lighting, signal, progress);
      }
      signal.throwIfAborted();
      if (newAssets) {
        if (this.monitor.open) this.closeMonitor();
        oldAssets?.model.removeFromParent();
        this.scene.add(newAssets.model);
      }
      const assets = newAssets ?? oldAssets!;
      const hidden = assets.detail(settings.detail);
      if (newAssets) camera.setModel(newAssets.model);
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
      if (assets.degraded) notices.push('Some textures could not load. The room uses real-time lighting instead.');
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
    this.scene.environmentIntensity = 0.5 * this.lighting.energy;
  }

  /** What the pipeline is actually doing, for tests and support. */
  private report(assets: RoomAssets, hidden: number): void {
    const { settings } = this;
    const pipeline = this.pipeline!;
    for (const [name] of fields) this.attribute(name, settings[name]);
    this.attribute('tier', settings.preset === 'auto' ? this.tier : settings.preset);
    this.attribute('tex', assets.textureSize);
    this.attribute('screen-tex', assets.screenSize);
    this.attribute('atlases', assets.atlases);
    this.attribute('model', this.manifest.lods[settings.lod].file);
    this.attribute('triangles', assets.triangles);
    this.attribute('glass', assets.glass);
    this.attribute('lighting-mode', assets.baked ? 'baked' : 'unbaked');
    this.attribute('material', !assets.baked ? 'realtime' : this.unlit ? 'baked-unlit' : 'baked-standard');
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
    const ids = new Set<Target>([...coreObjects, ...assets.interactions.keys(), 'contact']);
    list.replaceChildren(...[...ids].map((id) => {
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
    return id === 'contact' ? 'Contact and résumé' : this.labels.get(id) ?? interactionLabels[id];
  }

  private point(event?: PointerEvent): InteractionId | undefined {
    if (!this.assets || !this.camera) return;
    if (event) {
      const bounds = this.stage.getBoundingClientRect();
      this.pointer.set((event.clientX - bounds.left) / bounds.width * 2 - 1, 1 - (event.clientY - bounds.top) / bounds.height * 2);
    } else {
      this.pointer.set(0, 0);
    }
    this.camera.camera.updateMatrixWorld();
    this.ray.far = event ? Infinity : 2.1;
    this.ray.setFromCamera(this.pointer, this.camera.camera);
    this.pickable.length = 0;
    // Plain glass is see-through to the pointer as well as to the eye.
    for (const mesh of this.assets.raycast) {
      if (visibleInRoom(mesh) && (this.hits.has(mesh) || meta(mesh, 'glass') !== true)) this.pickable.push(mesh);
    }
    const first = this.ray.intersectObjects(this.pickable, false)[0];
    return first ? this.hits.get(first.object as Mesh) : undefined;
  }

  private hover(id?: InteractionId): void {
    this.stage.toggleAttribute('data-hit', !!id);
    this.hint.hidden = !id;
    this.highlight.visible = false;
    if (!id || !this.assets) return;
    this.hint.textContent = this.walking ? `E · ${this.label(id)}` : this.label(id);
    this.highlight.box.makeEmpty();
    for (const mesh of this.assets.interactions.get(id) ?? []) {
      if (visibleInRoom(mesh)) this.highlight.box.expandByObject(mesh);
    }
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
      this.announce('Walking controls active. Use WASD to move, the mouse to look, E to interact, and Escape to release the mouse.');
    } else if (wasWalking) {
      this.aim();
      if (this.walkRestore && this.root.dataset.roomState === 'ready') {
        this.camera?.to(this.camera.pose('cam_hero'), 0);
        this.walkButton.focus({ preventScroll: true });
        this.announce('Mouse released. Choose Walk around to resume.');
      }
    }
    this.walkRestore = true;
  }

  private leaveWalk(restore = true): void {
    if (!this.walk || !this.walking && this.walk.state !== 'requesting') return;
    this.walkRestore = restore;
    this.walk.stop();
  }

  private choose(id: Target): void {
    const camera = this.camera!;
    const wasWalking = this.walking;
    if (wasWalking && id !== 'resume') {
      camera.camera.getWorldDirection(camera.controls.target).add(camera.camera.position);
    }
    this.leaveWalk(id === 'resume');
    this.hover();
    this.announce(this.label(id));
    if (id === 'monitor') {
      this.monitorFromWalk = wasWalking;
      const mesh = this.assets?.monitor;
      const corners = mesh ? screenCorners(mesh) : undefined;
      const [a, b, c, d] = corners ?? [];
      const frame = a && b && d ? { width: a.distanceTo(b), height: a.distanceTo(d) } : undefined;
      const pose = camera.pose('cam_monitor');
      const target = a && c ? a.clone().lerp(c, 0.5).toArray() : pose.target;
      this.state('focus');
      camera.to({ ...pose, target }, 0.74, () => {
        this.monitor.show(mesh, corners);
        this.monitorActions.hidden = false;
        roomElement(this.root, 'fullscreen').textContent = this.monitor.full ? 'Fit to monitor' : 'Open full screen';
        this.state('monitor');
        this.monitor.update(camera.camera, this.width, this.height);
        roomElement(this.root, 'back').focus({ preventScroll: true });
        this.announce('Portfolio monitor open. Escape returns to the room.');
      }, frame);
      return;
    }
    if (id === 'resume') {
      const download = document.createElement('a');
      download.href = withBase(SITE.cvPath);
      download.download = '';
      download.click();
      return;
    }

    if (id !== 'contact') {
      const meshes = (this.assets?.interactions.get(id) ?? []).filter(visibleInRoom);
      const authored = id === 'bookshelf' ? 'cam_shelf' : id === 'laptop' ? 'cam_desk' : undefined;
      const pose = authored ? camera.pose(authored) : camera.target(meshes);
      if (pose) camera.to(pose, 0.48);
    }
    if (id === 'remote' || id === 'headphones') {
      roomElement<HTMLDialogElement>(this.root, id === 'remote' ? 'lighting' : 'audio').showModal();
      return;
    }
    const template = this.root.querySelector<HTMLTemplateElement>(`template[data-room-panel-content="${id}"]`);
    const title = roomElement(this.root, 'panel-title');
    const body = roomElement(this.root, 'panel-body');
    title.textContent = template?.dataset.roomPanelHeading ?? this.label(id);
    body.replaceChildren();
    if (template) body.append(template.content.cloneNode(true));
    else body.textContent = id === 'neon' ? 'The Crimson Architect' : 'HHT';
    this.panel.showModal();
  }

  private closeMonitor(): void {
    if (!this.monitor.open && this.root.dataset.roomState !== 'focus') return;
    this.monitor.close();
    this.monitorActions.hidden = true;
    roomElement(this.root, 'fullscreen').textContent = 'Open full screen';
    this.state('ready');
    this.camera?.to(this.camera.pose('cam_hero'), 0.55);
    (this.monitorFromWalk ? this.walkButton : roomElement(this.root, 'open-objects')).focus({ preventScroll: true });
    this.monitorFromWalk = false;
    this.announce('Returned to the room.');
  }

  private wireInterface(): void {
    const { signal } = this.abort;
    const listen = { signal };
    const state = () => this.root.dataset.roomState;
    const button = (part: string, action: () => void) => roomElement(this.root, part).addEventListener('click', action, listen);
    const noteInteraction = () => { this.lastInteraction = performance.now(); };
    this.camera?.controls.addEventListener('change', noteInteraction);
    const finePointer = matchMedia('(any-pointer: fine)');
    const canWalk = () => { this.walkButton.hidden = !this.walk?.supported || !finePointer.matches; };
    canWalk();
    finePointer.addEventListener('change', canWalk, listen);
    button('walk-button', () => {
      if (state() !== 'ready' || this.root.querySelector('dialog[open]')) return;
      this.camera?.finish();
      this.walk?.start();
    });
    button('skip', () => this.camera?.finish());
    button('exit', () => this.exit());
    button('overview', () => {
      this.leaveWalk();
      this.closeMonitor();
      this.walk?.resetView();
      this.camera?.to(this.camera.pose('cam_hero'), 0.6);
      this.announce('View reset to the room entrance.');
    });
    button('back', () => this.closeMonitor());
    button('fullscreen', () => {
      this.monitor.fullscreen(!this.monitor.full);
      roomElement(this.root, 'fullscreen').textContent = this.monitor.full ? 'Fit to monitor' : 'Open full screen';
      if (!this.monitor.full) this.resize();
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
      this.closeMonitor();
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
      this.pointerStart.set(event.clientX, event.clientY);
      if (state() === 'intro') this.camera?.finish();
    }, listen);
    this.renderHost.addEventListener('pointerup', (event) => {
      if (this.walking || state() !== 'ready' || event.button !== 0 || this.pointerStart.distanceToSquared(this.pointer.set(event.clientX, event.clientY)) > 36) return;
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
      if (this.monitor.receives(event)) this.closeMonitor();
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
        else this.closeMonitor();
      }
    }, listen);
    this.reduced.addEventListener('change', () => {
      this.camera?.configure(this.isReduced, this.settings.motion, this.settings.sensitivity);
      if (this.isReduced) this.camera?.finish();
      this.attribute('reduced-active', this.isReduced);
    }, listen);

    const color = roomElement<HTMLSelectElement>(this.root, 'led');
    const level = roomElement<HTMLInputElement>(this.root, 'led-level');
    const ambient = roomElement<HTMLInputElement>(this.root, 'ambient');
    const light = () => {
      this.lighting.update(color.value, Number(level.value), Number(ambient.value));
      if (this.assets) this.lighting.apply(this.assets);
      this.scene.environmentIntensity = 0.5 * this.lighting.energy;
      this.attribute('led', color.value);
      this.attribute('led-level', level.value);
      this.attribute('ambient', ambient.value);
    };
    // Reflections are a static capture, so they are re-shot once a lighting choice settles.
    for (const element of [color, level, ambient]) {
      element.addEventListener('input', light, listen);
      element.addEventListener('change', () => { light(); this.capture(); }, listen);
    }
    button('lights-off', () => {
      color.value = 'off';
      level.value = ambient.value = '0';
      light();
      this.capture();
    });
    light();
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
    if (!this.pipeline || !this.camera || this.monitor.full) return;
    this.width = Math.max(1, this.stage.clientWidth);
    this.height = Math.max(1, this.stage.clientHeight);
    this.camera.size(this.width, this.height);
    const { adaptive, preset, resolution } = this.settings;
    const scale = adaptive ? this.adaptive.scale : 1;
    const ratio = this.pipeline.ratio(resolution, scale, preset === 'auto' ? this.tier : preset);
    this.pipeline.resize(this.width, this.height, ratio);
    this.attribute('pr', ratio.toFixed(2));
    this.attribute('adaptive-scale', scale.toFixed(2));
    this.monitor.update(this.camera.camera, this.width, this.height);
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
    if (dialog?.hasAttribute('data-room-settings') || this.monitor.full) {
      this.adaptive.pause();
      this.windowStart = 0;
      return;
    }
    this.pipeline?.render(this.monitor.open);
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
      this.closeMonitor();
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
    this.monitor.dispose();
    this.audio?.dispose();
    this.camera?.dispose();
    this.assets?.dispose();
    this.pipeline?.dispose();
    this.highlight.dispose();
    for (const dialog of this.root.querySelectorAll('dialog[open]')) (dialog as HTMLDialogElement).close();
    for (const part of ['controls', 'instructions', 'monitor-actions', 'hint', 'skip', 'performance', 'loading', 'walk-notice']) {
      roomElement(this.root, part).hidden = true;
    }
    roomElement(this.root, 'fullscreen').textContent = 'Open full screen';
    this.stage.removeAttribute('data-hit');
    this.root.removeAttribute('data-room-walk');
    this.root.removeAttribute('data-room-aim');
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
