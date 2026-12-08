import {
  AdditiveBlending, BufferAttribute, BufferGeometry, Color, DataTexture, DoubleSide, Group,
  Line, LineBasicMaterial, Mesh, MeshBasicMaterial, OrthographicCamera, Points, RGBAFormat,
  RingGeometry, Scene, ShaderMaterial, SphereGeometry, Sprite, SpriteMaterial, Vector3, WebGLRenderer,
} from 'three';
import { disposeObject3D, type SceneFactory } from '@/lib/three';
import { getPlanet, isPlanetId, moonOrbit, planetChangeEvent, type Planet, type PlanetId } from '@/lib/data/spatial-network/themes';
import { memberCount, memberLinks, orbitRadius, orbitTilt, randomFrom, starSeed } from './orbit';
import { planetFragment, planetVertex } from './planet-shader';

/** Touch devices (phones, tablets) render at 30 fps without MSAA: half the GPU work and battery for a slow-moving scene. */
const coarsePointer = typeof window !== 'undefined' && (window.matchMedia?.('(pointer: coarse)').matches ?? false);
const frameInterval = 1000 / (coarsePointer ? 30 : 50);
const planetRadius = 1.68;
const ringInner = 1.25;
const ringOuter = 1.91;
const appearance: Record<PlanetId, { gas: number; rock: number; bands: number }> = {
  earth: { gas: 0, rock: 0, bands: 1.7 },
  mercury: { gas: 0, rock: 1, bands: 1.5 },
  venus: { gas: .83, rock: 0, bands: 1.9 },
  mars: { gas: .12, rock: .74, bands: 1.6 },
  jupiter: { gas: 1, rock: 0, bands: 2.1 },
  saturn: { gas: .93, rock: 0, bands: 1.86 },
  uranus: { gas: .78, rock: 0, bands: 1.7 },
  sun: { gas: 0, rock: 0, bands: 1.6 },
};

function makePoints(positions: number[], sizes: number[], alphas: number[], color: string): Points<BufferGeometry, ShaderMaterial> {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute('aSize', new BufferAttribute(new Float32Array(sizes), 1));
  geometry.setAttribute('aAlpha', new BufferAttribute(new Float32Array(alphas), 1));
  const material = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uDpr: { value: 1 }, uColor: { value: new Color(color) } },
    vertexShader: /* glsl */ `
      attribute float aSize;
      attribute float aAlpha;
      uniform float uDpr;
      varying float vAlpha;
      void main() {
        vAlpha = aAlpha;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = aSize * uDpr;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      varying float vAlpha;
      void main() {
        float radius = distance(gl_PointCoord, vec2(.5));
        float core = 1.0 - smoothstep(.05, .48, radius);
        gl_FragColor = vec4(uColor, core * vAlpha);
        #include <colorspace_fragment>
      }
    `,
  });
  return new Points(geometry, material);
}

function makeStars(): ReturnType<typeof makePoints> {
  const random = randomFrom(starSeed);
  const positions: number[] = [];
  const sizes: number[] = [];
  const alphas: number[] = [];
  for (let i = 0; i < 625; i++) {
    positions.push((random() - .5) * 11, (random() - .5) * 9, -3 - random() * 3);
    const brightness = random() ** 3;
    sizes.push(1.15 + brightness * 2.9);
    alphas.push(.23 + brightness * .75);
  }
  return makePoints(positions, sizes, alphas, '#cad9f0');
}

function makeSocialOrbit() {
  const group = new Group();
  group.rotation.z = orbitTilt;
  group.rotation.x = 1.14;
  const pointAt = (angle: number, radius = orbitRadius) => new Vector3(
    Math.cos(angle) * radius, Math.sin(angle) * radius, 0,
  );
  const turn = Math.PI * 2;
  const trackMaterial = new LineBasicMaterial({ color: '#69aef0', transparent: true, opacity: .28, depthWrite: false });
  const arcMaterial = new LineBasicMaterial({ color: '#69aef0', transparent: true, opacity: .42, depthWrite: false });
  group.add(new Line(new BufferGeometry().setFromPoints(
    Array.from({ length: 121 }, (_, i) => pointAt(i / 120 * turn)),
  ), trackMaterial));

  for (const [from, to] of memberLinks) {
    const arc = Array.from({ length: 22 }, (_, i) => {
      const t = i / 21;
      return pointAt((from + (to - from) * t) / memberCount * turn, orbitRadius + .23 * Math.sin(t * Math.PI));
    });
    group.add(new Line(new BufferGeometry().setFromPoints(arc), arcMaterial));
  }

  const positions: number[] = [];
  const sizes: number[] = [];
  const alphas: number[] = [];
  for (let i = 0; i < memberCount; i++) {
    positions.push(...pointAt(i / memberCount * turn).toArray());
    sizes.push(i % 5 === 0 ? 8 : 5);
    alphas.push(i % 5 === 0 ? .98 : .68);
  }
  const nodes = makePoints(positions, sizes, alphas, '#86c3f7');
  group.add(nodes);
  return { group, nodes, trackMaterial, arcMaterial };
}

function makeRing() {
  const geometry = new RingGeometry(ringInner, ringOuter, 120, 6);
  const positions = geometry.getAttribute('position');
  const uv = geometry.getAttribute('uv');
  for (let i = 0; i < positions.count; i++) {
    const radius = Math.hypot(positions.getX(i), positions.getY(i));
    uv.setXY(i, (radius - ringInner) / (ringOuter - ringInner), .5);
  }
  const pixels = new Uint8Array(256 * 4);
  for (let i = 0; i < 256; i++) {
    const r = i / 255;
    const division = Math.abs(r - .61) < .022 ? .14 : 1;
    const dust = .48 + Math.sin(r * 123) * .12 + Math.sin(r * 48) * .15;
    const edge = Math.min(1, r * 18, (1 - r) * 16);
    pixels.set([255, 244, 225, Math.round(dust * division * edge * 255)], i * 4);
  }
  const map = new DataTexture(pixels, 256, 1, RGBAFormat);
  map.needsUpdate = true;
  const ring = new Mesh(geometry, new MeshBasicMaterial({
    map, color: '#d8c188', side: DoubleSide, transparent: true, opacity: 0, depthWrite: false,
  }));
  ring.rotation.set(1.15, .17, -.28);
  return ring;
}

function makeSunGlow(): Sprite {
  const size = 96;
  const pixels = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const r = Math.hypot(x - (size - 1) / 2, y - (size - 1) / 2) / (size / 2);
      const alpha = Math.max(0, 1 - r) ** 3.4;
      pixels.set([255, 255, 255, Math.round(alpha * 255)], (y * size + x) * 4);
    }
  }
  const map = new DataTexture(pixels, size, size, RGBAFormat);
  map.needsUpdate = true;
  const sprite = new Sprite(new SpriteMaterial({
    map, color: '#e5a13c', blending: AdditiveBlending, transparent: true, opacity: 0, depthWrite: false,
  }));
  sprite.position.z = -2;
  sprite.scale.setScalar(8);
  return sprite;
}

const mount: SceneFactory = ({ host, width, height, dpr, reducedMotion }) => {
  const renderer = new WebGLRenderer({ alpha: true, antialias: !coarsePointer, powerPreference: 'low-power' });
  renderer.domElement.setAttribute('aria-hidden', 'true');
  host.append(renderer.domElement);

  const scene = new Scene();
  const camera = new OrthographicCamera(-3, 3, 3, -3, .1, 30);
  camera.position.z = 10;
  const stars = makeStars();
  const orbit = makeSocialOrbit();
  const glow = makeSunGlow();
  scene.add(stars, glow, orbit.group);

  const numericUniforms = (planet: Planet) => {
    const style = appearance[planet.id];
    return {
      uAmbient: planet.scene.ambient,
      uDirectional: planet.scene.directional,
      uGas: style.gas,
      uEarth: Number(planet.id === 'earth'),
      uSun: Number(planet.id === 'sun'),
      uRock: style.rock,
      uBandCount: style.bands,
      uSeed: (planet.id.charCodeAt(0) + planet.id.charCodeAt(1)) * .018,
    };
  };
  const root = document.documentElement;
  const initialId = root.dataset.snPlanet;
  let target = getPlanet(isPlanetId(initialId) ? initialId : 'earth');
  const numbers = numericUniforms(target);
  const numberKeys = Object.keys(numbers) as (keyof typeof numbers)[];
  const uniforms = {
    ...Object.fromEntries(numberKeys.map((key) => [key, { value: numbers[key] }])) as Record<keyof typeof numbers, { value: number }>,
    uAccent: { value: new Color(target.theme.accent) },
    uHighlight: { value: new Color(target.theme.accentHover) },
    uShade: { value: new Color(target.theme.accentActive) },
    uTime: { value: 0 },
  };
  const planet = new Mesh(new SphereGeometry(1, 72, 48), new ShaderMaterial({
    uniforms, vertexShader: planetVertex, fragmentShader: planetFragment,
  }));
  planet.rotation.set(.11, .62, -.19);
  scene.add(planet);

  const ring = makeRing();
  scene.add(ring);
  const moon = new Mesh(new SphereGeometry(moonOrbit.scale, 24, 16), new ShaderMaterial({
    vertexShader: planetVertex,
    fragmentShader: planetFragment,
    uniforms: {
      uAccent: { value: new Color('#a9b7cb') }, uHighlight: { value: new Color('#eceaf0') },
      uShade: { value: new Color('#465468') }, uTime: { value: 0 }, uAmbient: { value: .11 },
      uDirectional: { value: 2.6 }, uGas: { value: 0 }, uEarth: { value: 0 }, uSun: { value: 0 },
      uRock: { value: 1 }, uBandCount: { value: 1.5 }, uSeed: { value: 2.7 },
    },
  }));
  scene.add(moon);

  const readPose = () => ({
    numbers: { ...numbers },
    accent: uniforms.uAccent.value.clone(),
    highlight: uniforms.uHighlight.value.clone(),
    shade: uniforms.uShade.value.clone(),
    scale: planet.scale.x,
    ring: ring.material.opacity,
    moon: moon.scale.x,
    spin,
  });
  let spin = target.scene.spin;
  let origin = readPose();
  let nextNumbers = numericUniforms(target);
  const palette = { accent: origin.accent.clone(), highlight: origin.highlight.clone(), shade: origin.shade.clone() };
  let blend = 1;
  let time = 0;
  let running = false;
  let frame = 0;
  let lastFrame = 0;
  let lastAnimation = 0;

  function draw() {
    const t = blend * blend * (3 - 2 * blend);
    const lerp = (start: number, end: number) => start + (end - start) * t;
    for (const key of numberKeys) {
      numbers[key] = lerp(origin.numbers[key], nextNumbers[key]);
      uniforms[key].value = numbers[key];
    }
    uniforms.uTime.value = time;
    uniforms.uAccent.value.lerpColors(origin.accent, palette.accent, t);
    uniforms.uHighlight.value.lerpColors(origin.highlight, palette.highlight, t);
    uniforms.uShade.value.lerpColors(origin.shade, palette.shade, t);
    // The app's bodyScale values include source model dimensions. Normalize their range for procedural spheres.
    const scale = lerp(origin.scale, planetRadius * (.84 + target.scene.bodyScale * .073));
    planet.scale.setScalar(scale);
    spin = lerp(origin.spin, target.scene.spin);
    orbit.trackMaterial.color.copy(uniforms.uAccent.value);
    orbit.arcMaterial.color.copy(uniforms.uAccent.value);
    orbit.nodes.material.uniforms['uColor']!.value = uniforms.uHighlight.value;

    ring.scale.setScalar(scale);
    ring.visible = (ring.material.opacity = lerp(origin.ring, Number(target.id === 'saturn'))) > .003;
    ring.material.color.copy(uniforms.uHighlight.value);
    moon.scale.setScalar(lerp(origin.moon, Number(target.id === 'earth')));
    moon.visible = moon.scale.x > .003;
    const angle = .76 + time * moonOrbit.radPerSec;
    moon.position.set(
      Math.cos(angle) * moonOrbit.radius,
      Math.sin(angle) * moonOrbit.radius * Math.sin(moonOrbit.inclination),
      Math.sin(angle) * moonOrbit.radius * Math.cos(moonOrbit.inclination),
    );
    glow.visible = (glow.material.opacity = uniforms.uSun.value * 1.5) > .003;
    glow.material.color.copy(uniforms.uAccent.value);
    renderer.render(scene, camera);
  }

  function tick(now: number) {
    if (!running) return;
    const elapsed = now - lastFrame;
    if (elapsed >= frameInterval) {
      const delta = lastAnimation ? Math.min((now - lastAnimation) / 1000, .05) : 0;
      lastAnimation = now;
      lastFrame = now - elapsed % frameInterval;
      time += delta;
      blend = Math.min(1, blend + delta / .6);
      planet.rotation.y += delta * spin * 1.7;
      orbit.group.rotateZ(delta * .027);
      draw();
    }
    frame = requestAnimationFrame(tick);
  }

  function resize(w: number, h: number, pixelRatio: number) {
    const aspect = w / h;
    const width = Math.max(6.48, aspect * 5.12);
    const height = width / aspect;
    camera.left = -width / 2;
    camera.right = width / 2;
    camera.top = height / 2;
    camera.bottom = -height / 2;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(w, h, false);
    stars.material.uniforms['uDpr']!.value = pixelRatio;
    orbit.nodes.material.uniforms['uDpr']!.value = pixelRatio;
  }

  function onPlanetChange() {
    const id = root.dataset.snPlanet;
    if (!isPlanetId(id) || id === target.id) return;
    origin = readPose();
    target = getPlanet(id);
    nextNumbers = numericUniforms(target);
    palette.accent.set(target.theme.accent);
    palette.highlight.set(target.theme.accentHover);
    palette.shade.set(target.theme.accentActive);
    blend = reducedMotion ? 1 : 0;
    if (reducedMotion) draw();
  }
  function stop() {
    running = false;
    cancelAnimationFrame(frame);
  }

  resize(width, height, dpr);
  root.addEventListener(planetChangeEvent, onPlanetChange);
  return {
    start() {
      if (running) return;
      running = true;
      lastFrame = performance.now();
      lastAnimation = 0;
      frame = requestAnimationFrame(tick);
    },
    stop,
    resize,
    renderStill: draw,
    dispose() {
      stop();
      root.removeEventListener(planetChangeEvent, onPlanetChange);
      disposeObject3D(scene);
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    },
  };
};

export default mount;
