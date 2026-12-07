/**
 * Interactive vanilla TS controller for "The Orrery of Work".
 * - Slow orbital rotation (~1 rev / 4 min), paused offscreen, hidden, or under reduced motion.
 * - Pointer parallax tilt (±4°) on pointer:fine only + subtle crosshair coordinate tracking.
 * - Hover / keyboard focus / mobile tap → telemetry card + shared-tech constellation lines.
 * - 5-domain legend filter highlighting sectors + aria-live readout.
 */
import { projectOrbitPoint } from './layout';

interface RuntimeNode {
  slug: string;
  name: string;
  tier: 1 | 2;
  year: number;
  domain: string;
  domainLabel: string;
  role: string;
  tagline: string;
  statusLabel: string;
  keyTech: string[];
  href: string;
  isExternal: boolean;
  rx: number;
  ry: number;
  angle: number;
  x0: number;
  y0: number;
  lx0: number;
  ly0: number;
  r: number;
}

interface RuntimeDust {
  slug: string;
  rx: number;
  ry: number;
  angle: number;
}

interface RuntimeEdge {
  id: string;
  from: string;
  to: string;
  sharedTech: string[];
}

interface RuntimePayload {
  cx: number;
  cy: number;
  width: number;
  height: number;
  nodes: RuntimeNode[];
  dust: RuntimeDust[];
  edges: RuntimeEdge[];
}

/** 1 revolution per 4 minutes (240,000 ms). */
const OMEGA = (Math.PI * 2) / 240_000;

export function mountOrrery(root: HTMLElement): () => void {
  if (root.dataset.orreryBound === '1') return () => {};
  root.dataset.orreryBound = '1';

  const dataEl = root.querySelector<HTMLScriptElement>('[data-orrery-data]');
  if (!dataEl?.textContent) return () => {};

  const payload = JSON.parse(dataEl.textContent) as RuntimePayload;
  const stage = root.querySelector<HTMLElement>('[data-orrery-stage]');
  const card = root.querySelector<HTMLElement>('[data-orrery-card]');
  const statusEl = root.querySelector<HTMLElement>('[data-orrery-status]');
  const motionBtn = root.querySelector<HTMLButtonElement>('[data-orrery-toggle]');
  const domainBtns = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-orrery-domain]'));
  const wedges = new Map<string, SVGPathElement>();
  root.querySelectorAll<SVGPathElement>('[data-wedge-domain]').forEach((el) => {
    const d = el.dataset.wedgeDomain;
    if (d) wedges.set(d, el);
  });

  const nodeBySlug = new Map(payload.nodes.map((n) => [n.slug, n]));
  const nodeEls = new Map<string, SVGAElement>();
  const dotEls = new Map<string, SVGCircleElement[]>();
  const labelEls = new Map<string, SVGTextElement>();
  const leaderEls = new Map<string, SVGLineElement>();

  for (const n of payload.nodes) {
    const a = root.querySelector<SVGAElement>(`[data-node-slug="${n.slug}"]`);
    if (!a) continue;
    nodeEls.set(n.slug, a);
    dotEls.set(n.slug, Array.from(a.querySelectorAll<SVGCircleElement>('circle')));
    const txt = a.querySelector<SVGTextElement>('text');
    if (txt) labelEls.set(n.slug, txt);
    const ln = a.querySelector<SVGLineElement>('line');
    if (ln) leaderEls.set(n.slug, ln);
  }

  const dustEls = new Map<string, SVGCircleElement>();
  root.querySelectorAll<SVGCircleElement>('[data-dust-slug]').forEach((el) => {
    const slug = el.dataset.dustSlug;
    if (slug) dustEls.set(slug, el);
  });

  const edgeEls = new Map<string, SVGLineElement>();
  root.querySelectorAll<SVGLineElement>('[data-edge-id]').forEach((el) => {
    const id = el.dataset.edgeId;
    if (id) edgeEls.set(id, el);
  });

  // Current projected coordinates per node
  const pos = new Map<string, { x: number; y: number }>(payload.nodes.map((n) => [n.slug, { x: n.x0, y: n.y0 }]));

  const mqReduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const mqFine = window.matchMedia('(pointer: fine)');

  let reducedMotion = mqReduce.matches;
  let userPaused = false;
  let visible = true;
  let activeSlug: string | null = null;
  let pinnedSlug: string | null = null;
  let activeDomain: string | null = null;
  let rot = 0;
  let lastTs = 0;
  let rafId = 0;

  // Parallax state (lerped smoothly on pointer:fine)
  let targetTx = 0;
  let targetTy = 0;
  let currTx = 0;
  let currTy = 0;
  let pointerInside = false;

  const announce = (msg: string) => {
    if (statusEl) statusEl.textContent = msg;
  };

  const idleHint = root.querySelector<HTMLElement>('[data-orrery-hint]');

  const renderCard = (slug: string | null) => {
    if (!card) return;
    if (!slug) {
      card.hidden = true;
      card.removeAttribute('data-open');
      if (idleHint) idleHint.hidden = false;
      return;
    }
    const n = nodeBySlug.get(slug);
    if (!n) return;
    if (idleHint) idleHint.hidden = true;

    const connectedEdges = payload.edges.filter((e) => e.from === slug || e.to === slug);
    const sharedSet = new Set<string>();
    for (const e of connectedEdges) {
      for (const t of e.sharedTech) sharedSet.add(t);
    }
    const sharedList = [...sharedSet].slice(0, 4);

    const titleEl = card.querySelector<HTMLElement>('[data-card-title]');
    const metaEl = card.querySelector<HTMLElement>('[data-card-meta]');
    const roleEl = card.querySelector<HTMLElement>('[data-card-role]');
    const tagEl = card.querySelector<HTMLElement>('[data-card-tagline]');
    const linksEl = card.querySelector<HTMLElement>('[data-card-constellation]');
    const ctaEl = card.querySelector<HTMLAnchorElement>('[data-card-cta]');

    if (titleEl) titleEl.textContent = n.name;
    if (metaEl) metaEl.textContent = `${n.year} · ${n.domainLabel} · ${n.statusLabel}`;
    if (roleEl) roleEl.textContent = n.role;
    if (tagEl) tagEl.textContent = n.tagline;
    if (linksEl) {
      if (connectedEdges.length > 0) {
        linksEl.hidden = false;
        linksEl.textContent = `Constellation (${connectedEdges.length}): ${sharedList.join(' · ')}`;
      } else {
        linksEl.hidden = true;
      }
    }
    if (ctaEl) {
      ctaEl.href = n.href;
      ctaEl.textContent = n.isExternal ? 'View repository ↗' : 'Enter world →';
      if (n.isExternal) {
        ctaEl.target = '_blank';
        ctaEl.rel = 'noopener noreferrer';
      } else {
        ctaEl.removeAttribute('target');
        ctaEl.removeAttribute('rel');
      }
    }

    card.hidden = false;
    card.setAttribute('data-open', 'true');
  };

  const syncEdgesPosition = () => {
    for (const e of payload.edges) {
      const line = edgeEls.get(e.id);
      if (!line) continue;
      const a = pos.get(e.from);
      const b = pos.get(e.to);
      if (!a || !b) continue;
      line.setAttribute('x1', String(a.x));
      line.setAttribute('y1', String(a.y));
      line.setAttribute('x2', String(b.x));
      line.setAttribute('y2', String(b.y));
    }
  };

  const applyHighlight = () => {
    const focusSlug = activeSlug ?? pinnedSlug;
    root.toggleAttribute('data-has-active', !!focusSlug);
    root.toggleAttribute('data-has-domain', !!activeDomain);

    const connected = new Set<string>();
    for (const e of payload.edges) {
      const line = edgeEls.get(e.id);
      const isLit = !!focusSlug && (e.from === focusSlug || e.to === focusSlug);
      if (line) line.classList.toggle('is-lit', isLit);
      if (isLit) {
        connected.add(e.from);
        connected.add(e.to);
      }
    }

    for (const n of payload.nodes) {
      const el = nodeEls.get(n.slug);
      if (!el) continue;
      const isActive = focusSlug === n.slug;
      const isConn = !isActive && connected.has(n.slug);
      const inDomain = !activeDomain || n.domain === activeDomain;
      el.classList.toggle('is-active', isActive);
      el.classList.toggle('is-connected', isConn);
      el.classList.toggle('is-dim', (!!focusSlug && !isActive && !isConn) || (!!activeDomain && !inDomain));
    }

    for (const [domain, wedge] of wedges) {
      wedge.classList.toggle('is-active', activeDomain === domain);
    }

    for (const btn of domainBtns) {
      const d = btn.dataset.orreryDomain ?? '';
      btn.setAttribute('aria-pressed', String(activeDomain === d));
    }

    renderCard(focusSlug);
  };

  const updatePositions = (angleDelta: number) => {
    for (const n of payload.nodes) {
      const a = n.angle + angleDelta;
      const pt = projectOrbitPoint(payload.cx, payload.cy, n.rx, n.ry, a);
      pos.set(n.slug, pt);

      const circles = dotEls.get(n.slug);
      if (circles) {
        for (const c of circles) {
          c.setAttribute('cx', String(pt.x));
          c.setAttribute('cy', String(pt.y));
        }
      }

      const dx = pt.x - n.x0;
      const dy = pt.y - n.y0;
      const el = nodeEls.get(n.slug);
      if (el) {
        // Depth cue: front half of ellipse slightly fuller than back half
        const depth = 0.78 + 0.22 * ((Math.sin(a) + 1) / 2);
        el.style.setProperty('--node-depth', depth.toFixed(3));
      }

      const txt = labelEls.get(n.slug);
      if (txt) {
        const lx = Math.max(16, Math.min(payload.width - 16, Math.round((n.lx0 + dx) * 10) / 10));
        const ly = Math.max(22, Math.min(payload.height - 14, Math.round((n.ly0 + dy) * 10) / 10));
        txt.setAttribute('x', String(lx));
        txt.setAttribute('y', String(ly));
        const ln = leaderEls.get(n.slug);
        if (ln) {
          ln.setAttribute('x1', String(pt.x));
          ln.setAttribute('y1', String(pt.y));
          ln.setAttribute('x2', String(lx));
          ln.setAttribute('y2', String(ly - 4));
        }
      }
    }

    for (const d of payload.dust) {
      const el = dustEls.get(d.slug);
      if (!el) continue;
      const pt = projectOrbitPoint(payload.cx, payload.cy, d.rx, d.ry, d.angle + angleDelta * 0.72);
      el.setAttribute('cx', String(pt.x));
      el.setAttribute('cy', String(pt.y));
    }

    syncEdgesPosition();
  };

  const shouldRotate = () =>
    !reducedMotion && !userPaused && visible && !document.hidden && !pointerInside && !activeSlug && !pinnedSlug && !activeDomain;

  const tick = (ts: number) => {
    rafId = 0;
    const dt = lastTs ? Math.min(64, ts - lastTs) : 0;
    lastTs = ts;

    let keepGoing = false;

    if (shouldRotate()) {
      rot = (rot + dt * OMEGA) % (Math.PI * 2);
      updatePositions(rot);
      keepGoing = true;
    }

    // Smooth parallax tilt interpolation (freezes while hovering a node so clicks are rock-steady)
    if (stage && !reducedMotion && mqFine.matches && !activeSlug) {
      currTx += (targetTx - currTx) * 0.12;
      currTy += (targetTy - currTy) * 0.12;
      if (Math.abs(targetTx - currTx) > 0.02 || Math.abs(targetTy - currTy) > 0.02) {
        stage.style.setProperty('--tilt-x', `${currTx.toFixed(2)}deg`);
        stage.style.setProperty('--tilt-y', `${currTy.toFixed(2)}deg`);
        keepGoing = true;
      } else if (!pointerInside && (currTx !== 0 || currTy !== 0)) {
        currTx = 0;
        currTy = 0;
        stage.style.setProperty('--tilt-x', '0deg');
        stage.style.setProperty('--tilt-y', '0deg');
      }
    }

    if (keepGoing) {
      rafId = requestAnimationFrame(tick);
    }
  };

  const ensureLoop = () => {
    if (!rafId && (shouldRotate() || (pointerInside && !reducedMotion && mqFine.matches))) {
      lastTs = 0;
      rafId = requestAnimationFrame(tick);
    }
  };

  // Node interactions (hover, focus, mobile tap)
  const isTouchMode = () => !mqFine.matches || window.innerWidth < 640;

  for (const [slug, a] of nodeEls) {
    a.addEventListener('mouseenter', () => {
      if (isTouchMode()) return;
      activeSlug = slug;
      applyHighlight();
    });
    a.addEventListener('mouseleave', () => {
      if (isTouchMode()) return;
      if (activeSlug === slug) activeSlug = null;
      applyHighlight();
      ensureLoop();
    });
    a.addEventListener('focus', () => {
      activeSlug = slug;
      applyHighlight();
    });
    a.addEventListener('blur', (ev) => {
      if (card && ev.relatedTarget instanceof Node && card.contains(ev.relatedTarget)) return;
      if (activeSlug === slug) activeSlug = null;
      applyHighlight();
      ensureLoop();
    });
    a.addEventListener('click', (ev) => {
      if (!isTouchMode()) return;
      // On touch/mobile: first tap reveals the telemetry card; second tap navigates.
      if (pinnedSlug !== slug) {
        ev.preventDefault();
        pinnedSlug = slug;
        activeSlug = slug;
        applyHighlight();
        const n = nodeBySlug.get(slug);
        if (n) announce(`${n.name} selected. Tap again or use the card link to open.`);
      }
    });
  }

  // Close pinned card on Escape or outside tap
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape' && (pinnedSlug || activeDomain)) {
      pinnedSlug = null;
      activeSlug = null;
      activeDomain = null;
      applyHighlight();
      ensureLoop();
      announce('Selection cleared.');
    }
  };
  document.addEventListener('keydown', onKeyDown);

  const cardCloseBtn = root.querySelector<HTMLButtonElement>('[data-card-close]');
  cardCloseBtn?.addEventListener('click', () => {
    pinnedSlug = null;
    activeSlug = null;
    applyHighlight();
    ensureLoop();
  });

  // 5-domain legend filter
  for (const btn of domainBtns) {
    btn.addEventListener('click', () => {
      const domain = btn.dataset.orreryDomain ?? '';
      const label = btn.dataset.orreryDomainLabel ?? domain;
      const count = btn.dataset.orreryDomainCount ?? '0';
      activeDomain = activeDomain === domain ? null : domain;
      applyHighlight();
      if (activeDomain) {
        announce(`${label}: ${count} project${count === '1' ? '' : 's'} highlighted.`);
      } else {
        announce('Showing all domains.');
        ensureLoop();
      }
    });
  }

  // Orbit pause/resume button
  if (motionBtn) {
    motionBtn.hidden = reducedMotion;
    motionBtn.addEventListener('click', () => {
      userPaused = !userPaused;
      motionBtn.setAttribute('aria-pressed', String(userPaused));
      motionBtn.textContent = userPaused ? 'Resume orbit' : 'Pause orbit';
      announce(userPaused ? 'Orbit paused.' : 'Orbit resumed.');
      ensureLoop();
    });
  }

  // Pointer parallax (±4°) + crosshair cursor tracking (pointer:fine only)
  const onPointerMove = (e: PointerEvent) => {
    if (!stage || reducedMotion || !mqFine.matches || e.pointerType !== 'mouse') return;
    const rect = stage.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
    targetTy = Math.max(-4, Math.min(4, nx * 4));
    targetTx = Math.max(-4, Math.min(4, -ny * 4));
    stage.style.setProperty('--mx', `${(e.clientX - rect.left).toFixed(1)}px`);
    stage.style.setProperty('--my', `${(e.clientY - rect.top).toFixed(1)}px`);
    pointerInside = true;
    stage.setAttribute('data-pointer', '1');
    ensureLoop();
  };

  const onPointerLeave = () => {
    pointerInside = false;
    targetTx = 0;
    targetTy = 0;
    stage?.removeAttribute('data-pointer');
    ensureLoop();
  };

  stage?.addEventListener('pointermove', onPointerMove, { passive: true });
  stage?.addEventListener('pointerleave', onPointerLeave, { passive: true });

  // Pause when offscreen or tab hidden
  const io = new IntersectionObserver(
    (entries) => {
      visible = entries.some((en) => en.isIntersecting);
      ensureLoop();
    },
    { threshold: 0.05 },
  );
  io.observe(root);

  const onVisibility = () => ensureLoop();
  document.addEventListener('visibilitychange', onVisibility);

  const onReduceChange = (ev: MediaQueryListEvent) => {
    reducedMotion = ev.matches;
    if (motionBtn) motionBtn.hidden = reducedMotion;
    if (reducedMotion && stage) {
      stage.style.setProperty('--tilt-x', '0deg');
      stage.style.setProperty('--tilt-y', '0deg');
    }
    ensureLoop();
  };
  mqReduce.addEventListener('change', onReduceChange);

  // Enable interactive toolbar once hydrated
  const toolbar = root.querySelector<HTMLElement>('[data-orrery-controls]');
  if (toolbar) toolbar.hidden = false;

  ensureLoop();

  const dispose = () => {
    if (rafId) cancelAnimationFrame(rafId);
    io.disconnect();
    document.removeEventListener('keydown', onKeyDown);
    document.removeEventListener('visibilitychange', onVisibility);
    mqReduce.removeEventListener('change', onReduceChange);
    stage?.removeEventListener('pointermove', onPointerMove);
    stage?.removeEventListener('pointerleave', onPointerLeave);
  };

  window.addEventListener('pagehide', dispose, { once: true });
  return dispose;
}
