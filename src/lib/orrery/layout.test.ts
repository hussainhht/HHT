import { describe, expect, it } from 'vitest';
import { computeOrreryLayout, normalizeKeyTech, projectOrbitPoint, rectsOverlap, type OrreryProjectInput } from './layout';

/** Realistic fixture mirroring the 27-project portfolio distribution (4 T1, 8 T2, 15 T3). */
const REALISTIC_PROJECTS: OrreryProjectInput[] = [
  { slug: 'spatial-network', name: 'Spatial Network', tier: 1, order: 1, year: 2026, domain: 'web-realtime', role: 'Team Lead & Full-Stack Developer', tagline: 'Social network under a live solar system.', status: 'complete', stack: ['Go', 'Next.js', 'React', 'TypeScript', 'SQLite', 'WebSockets', 'Three.js', 'Docker'], href: '/work/spatial-network/', isExternal: false },
  { slug: 'devil-patrick', name: 'Devil Patrick', tier: 1, order: 2, year: 2026, domain: 'research-ai', role: 'Experiment designer', tagline: '3D browser game written by AI agents.', status: 'complete', stack: ['JavaScript', 'Three.js', 'Vite', 'Playwright'], href: '/work/devil-patrick/', isExternal: false },
  { slug: 'grid-dominion', name: 'GridDominion', tier: 1, order: 3, year: 2026, domain: 'algorithms', role: 'Developer', tagline: 'Rust Filler bot scoring territory by BFS.', status: 'complete', stack: ['Rust', 'SDL2', 'Python', 'Docker'], href: '/work/grid-dominion/', isExternal: false },
  { slug: 'guidely', name: 'Guidely', tier: 1, order: 4, year: 2026, domain: 'research-ai', role: 'Developer', tagline: 'Retrieval-augmented assistant in development.', status: 'in-development', stack: ['Python', 'FastAPI', 'React', 'Vite'], href: '/work/guidely/', isExternal: false },
  { slug: 'the-other-me', name: 'The Other Me', tier: 2, order: 10, year: 2026, domain: 'games-3d', role: 'Co-developer', tagline: 'Two-player co-op puzzle game.', status: 'prototype', stack: ['Godot 4', 'GDScript'], href: '/work/the-other-me/', isExternal: false },
  { slug: 'linearlab', name: 'LinearLab', tier: 2, order: 11, year: 2026, domain: 'algorithms', role: 'Developer', tagline: 'Exact-fraction RREF solver.', status: 'complete', stack: ['TypeScript', 'React', 'Next.js'], href: '/work/linearlab/', isExternal: false },
  { slug: 'lem-in-3d', name: 'Lem-in 3D', tier: 2, order: 12, year: 2026, domain: 'algorithms', role: 'Developer', tagline: 'Ant colony flow solver in Go and WASM.', status: 'complete', stack: ['Go', 'React', 'Three.js', 'Vite'], href: '/work/lem-in-3d/', isExternal: false },
  { slug: 'null-pointer-forum', name: 'Null Pointer', tier: 2, order: 13, year: 2026, domain: 'systems-backend', role: 'Developer', tagline: 'Programming forum in Go and SQLite.', status: 'complete', stack: ['Go', 'SQLite', 'Docker'], href: '/work/null-pointer-forum/', isExternal: false },
  { slug: 'real-time-forum', name: 'Real-Time Forum', tier: 2, order: 14, year: 2026, domain: 'web-realtime', role: 'Developer', tagline: 'WebSocket chat and presence.', status: 'complete', stack: ['Go', 'JavaScript', 'SQLite', 'WebSockets'], href: '/work/real-time-forum/', isExternal: false },
  { slug: 'tetris-optimizer', name: 'Tetris Optimizer', tier: 2, order: 15, year: 2026, domain: 'algorithms', role: 'Developer', tagline: 'Backtracking tetromino packer in Go.', status: 'complete', stack: ['Go'], href: '/work/tetris-optimizer/', isExternal: false },
  { slug: 'hht-js', name: 'HHT.js', tier: 2, order: 16, year: 2026, domain: 'web-realtime', role: 'Developer', tagline: 'Zero-dependency virtual DOM framework.', status: 'complete', stack: ['JavaScript', 'Vite'], href: '/work/hht-js/', isExternal: false },
  { slug: 'reboot-guild-hall', name: 'Reboot Guild Hall', tier: 2, order: 17, year: 2026, domain: 'web-realtime', role: 'Developer', tagline: 'SVG GraphQL profile dashboard.', status: 'complete', stack: ['JavaScript', 'React', 'Vite'], href: '/work/reboot-guild-hall/', isExternal: false },
  // T3 archive projects (dust)
  { slug: 'ascii-art-web', name: 'ascii-art-web', tier: 3, order: 20, year: 2025, domain: 'systems-backend', role: 'Developer', tagline: 'ASCII art web app.', status: 'complete', stack: ['Go'], href: 'https://github.com/hussainhht/ascii-art-web', isExternal: true },
  { slug: 'net-cat', name: 'net-cat', tier: 3, order: 21, year: 2025, domain: 'systems-backend', role: 'Developer', tagline: 'TCP chat server.', status: 'complete', stack: ['Go'], href: 'https://github.com/hussainhht/net-cat', isExternal: true },
  { slug: 'finding-exoplanets', name: 'Finding Exoplanets', tier: 3, order: 26, year: 2025, domain: 'research-ai', role: 'Developer', tagline: 'Kepler classifier.', status: 'archived', stack: ['Python'], href: 'https://github.com/hussainhht/finding-exoplanets', isExternal: true },
  { slug: 'ai-gaming', name: 'AI-Gaming', tier: 3, order: 34, year: 2025, domain: 'games-3d', role: 'Product direction', tagline: 'Game maker UI.', status: 'archived', stack: ['React', 'Go'], href: 'https://github.com/hussainhht/AI-Gaming', isExternal: true },
  { slug: 'fils-pay', name: 'FilsPay', tier: 3, order: 30, year: 2026, domain: 'systems-backend', role: 'Developer', tagline: 'Payments hackathon.', status: 'archived', stack: ['Go'], href: 'https://github.com/hussainhht/fils-pay', isExternal: true },
];

describe('computeOrreryLayout', () => {
  it('is strictly deterministic across repeated runs', () => {
    const first = computeOrreryLayout(REALISTIC_PROJECTS);
    const second = computeOrreryLayout([...REALISTIC_PROJECTS].reverse());
    expect(first).toEqual(second);
  });

  it('places T1+T2 as interactive nodes and T3 as orbital dust', () => {
    const layout = computeOrreryLayout(REALISTIC_PROJECTS);
    expect(layout.nodes).toHaveLength(12);
    expect(layout.dust).toHaveLength(5);
    expect(layout.rings.map((r) => r.year)).toEqual([2024, 2025, 2026]);
    expect(layout.sectors).toHaveLength(5);

    const t1 = layout.nodes.filter((n) => n.tier === 1);
    const t2 = layout.nodes.filter((n) => n.tier === 2);
    expect(t1).toHaveLength(4);
    expect(t2).toHaveLength(8);
    expect(t1.every((n) => n.r > t2[0]!.r)).toBe(true);
    expect(layout.nodes.find((n) => n.slug === 'guidely')?.isActiveNow).toBe(true);
  });

  it('eliminates pairwise label bounding-box collisions including GridDominion and Tetris Optimizer', () => {
    const layout = computeOrreryLayout(REALISTIC_PROJECTS);
    for (let i = 0; i < layout.nodes.length; i++) {
      for (let j = i + 1; j < layout.nodes.length; j++) {
        const a = layout.nodes[i]!;
        const b = layout.nodes[j]!;
        const overlaps = rectsOverlap(a.labelBox, b.labelBox, 1);
        expect(overlaps, `Labels "${a.name}" and "${b.name}" should not overlap`).toBe(false);
      }
    }
  });

  it('keeps all nodes and label boxes inside the SVG viewport', () => {
    const layout = computeOrreryLayout(REALISTIC_PROJECTS);
    for (const n of layout.nodes) {
      expect(n.x).toBeGreaterThan(0);
      expect(n.x).toBeLessThan(layout.width);
      expect(n.y).toBeGreaterThan(0);
      expect(n.y).toBeLessThan(layout.height);
      expect(n.labelBox.x).toBeGreaterThanOrEqual(0);
      expect(n.labelBox.x + n.labelBox.width).toBeLessThanOrEqual(layout.width);
      expect(n.labelBox.y).toBeGreaterThanOrEqual(0);
      expect(n.labelBox.y + n.labelBox.height).toBeLessThanOrEqual(layout.height);
    }
    for (const s of layout.sectors) {
      const estW = 108;
      const left = s.textAnchor === 'start' ? s.labelX : s.textAnchor === 'end' ? s.labelX - estW : s.labelX - estW / 2;
      expect(left).toBeGreaterThanOrEqual(0);
      expect(left + estW).toBeLessThanOrEqual(layout.width);
    }
  });

  it('handles dense single-sector crowding without overlapping labels', () => {
    const crowded: OrreryProjectInput[] = Array.from({ length: 6 }, (_, i) => ({
      slug: `algo-${i}`,
      name: `Algorithm Project ${i + 1}`,
      tier: i < 2 ? 1 : 2,
      order: i + 1,
      year: 2026,
      domain: 'algorithms',
      role: 'Developer',
      tagline: 'Dense sector test.',
      status: 'complete',
      stack: ['Go'],
      href: `/work/algo-${i}/`,
      isExternal: false,
    }));
    const layout = computeOrreryLayout(crowded);
    for (let i = 0; i < layout.nodes.length; i++) {
      for (let j = i + 1; j < layout.nodes.length; j++) {
        expect(rectsOverlap(layout.nodes[i]!.labelBox, layout.nodes[j]!.labelBox, 1)).toBe(false);
      }
    }
  });

  it('connects projects sharing a key technology via constellation edges', () => {
    const layout = computeOrreryLayout(REALISTIC_PROJECTS);
    const goEdge = layout.edges.find(
      (e) =>
        (e.from === 'spatial-network' && e.to === 'tetris-optimizer') ||
        (e.to === 'spatial-network' && e.from === 'tetris-optimizer'),
    );
    expect(goEdge?.sharedTech).toContain('Go');

    const threeEdge = layout.edges.find(
      (e) =>
        (e.from === 'spatial-network' && e.to === 'devil-patrick') ||
        (e.to === 'spatial-network' && e.from === 'devil-patrick'),
    );
    expect(threeEdge?.sharedTech).toContain('Three.js');

    // The Other Me (Godot 4 / GDScript) shares no key tech with others
    expect(layout.edges.some((e) => e.from === 'the-other-me' || e.to === 'the-other-me')).toBe(false);
  });

  it('normalizes key tech and projects ellipse points accurately', () => {
    expect(normalizeKeyTech(['Go', 'HTML', 'CSS', 'go', 'Three.js'])).toEqual(['Go', 'Three.js']);
    const pt = projectOrbitPoint(100, 50, 40, 20, 0);
    expect(pt).toEqual({ x: 140, y: 50 });
  });
});
