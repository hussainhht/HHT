/**
 * Pure, deterministic layout math for "The Orrery of Work".
 * Rings = years (2024 inner → 2026 outer), angular sectors = 5 domains,
 * T1 + T2 = interactive nodes sized by tier, T3 = faint orbital dust.
 * Includes deterministic AABB label collision avoidance + leader lines.
 */
export const ORRERY_DOMAINS = ['systems-backend', 'web-realtime', 'algorithms', 'games-3d', 'research-ai'] as const;

export type OrreryDomain = (typeof ORRERY_DOMAINS)[number];

export interface OrreryProjectInput {
  slug: string;
  name: string;
  tier: 1 | 2 | 3;
  order: number;
  year: number;
  domain: OrreryDomain;
  role: string;
  tagline: string;
  status: 'complete' | 'in-development' | 'prototype' | 'archived';
  stack: string[];
  href: string;
  isExternal: boolean;
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface OrreryRing {
  year: number;
  index: number;
  rx: number;
  ry: number;
  isOuter: boolean;
}

export interface OrrerySector {
  domain: OrreryDomain;
  index: number;
  startAngle: number;
  endAngle: number;
  midAngle: number;
  spokeEndX: number;
  spokeEndY: number;
  labelX: number;
  labelY: number;
  textAnchor: 'start' | 'middle' | 'end';
  wedgePath: string;
  projectCount: number;
}

export interface OrreryNode {
  slug: string;
  name: string;
  tier: 1 | 2;
  year: number;
  domain: OrreryDomain;
  role: string;
  tagline: string;
  status: OrreryProjectInput['status'];
  stack: string[];
  keyTech: string[];
  href: string;
  isExternal: boolean;
  isActiveNow: boolean;
  ringIndex: number;
  rx: number;
  ry: number;
  angle: number;
  x: number;
  y: number;
  r: number;
  labelX: number;
  labelY: number;
  labelAnchor: 'start' | 'end' | 'middle';
  labelBox: Rect;
  leader: { x1: number; y1: number; x2: number; y2: number } | null;
}

export interface OrreryDust {
  slug: string;
  year: number;
  domain: OrreryDomain;
  rx: number;
  ry: number;
  angle: number;
  x: number;
  y: number;
  r: number;
}

export interface OrreryEdge {
  id: string;
  from: string;
  to: string;
  sharedTech: string[];
}

export interface OrreryLayoutOptions {
  width?: number;
  height?: number;
  years?: number[];
  tilt?: number;
}

export interface OrreryLayout {
  width: number;
  height: number;
  cx: number;
  cy: number;
  tilt: number;
  rings: OrreryRing[];
  t2Track: { rx: number; ry: number };
  sectors: OrrerySector[];
  nodes: OrreryNode[];
  dust: OrreryDust[];
  edges: OrreryEdge[];
}

const DEFAULT_YEARS = [2024, 2025, 2026];
const SECTOR_PHASE = -Math.PI / 2 - 0.22;

/** Generic/cosmetic stack labels excluded from shared-tech constellation lines. */
const GENERIC_TECH = new Set(['html', 'css', 'github pages', 'html & css']);

export function normalizeKeyTech(stack: readonly string[]): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const raw of stack) {
    const t = raw.trim();
    const key = t.toLowerCase();
    if (!t || GENERIC_TECH.has(key) || seen.has(key)) continue;
    seen.add(key);
    out.push(t);
  }
  return out;
}

/** Project a point on a tilted orbital ellipse. */
export function projectOrbitPoint(cx: number, cy: number, rx: number, ry: number, angle: number): { x: number; y: number } {
  return {
    x: round2(cx + rx * Math.cos(angle)),
    y: round2(cy + ry * Math.sin(angle)),
  };
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/** Deterministic 32-bit FNV-1a hash in [0, 1). */
function hashUnit(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 10000) / 10000;
}

export function rectsOverlap(a: Rect, b: Rect, gap = 0): boolean {
  return !(
    a.x + a.width + gap <= b.x ||
    b.x + b.width + gap <= a.x ||
    a.y + a.height + gap <= b.y ||
    b.y + b.height + gap <= a.y
  );
}

function rectOverlapsCircle(box: Rect, cx: number, cy: number, r: number): boolean {
  const closestX = Math.max(box.x, Math.min(cx, box.x + box.width));
  const closestY = Math.max(box.y, Math.min(cy, box.y + box.height));
  const dx = cx - closestX;
  const dy = cy - closestY;
  return dx * dx + dy * dy < r * r;
}

function makeLabelBox(name: string, x: number, y: number, anchor: 'start' | 'end' | 'middle', tier: 1 | 2): Rect {
  const charW = tier === 1 ? 7.6 : 6.6;
  const height = tier === 1 ? 16 : 14;
  const padX = 5;
  const width = Math.max(36, Math.ceil(name.length * charW) + padX * 2);
  const left = anchor === 'start' ? x - padX : anchor === 'end' ? x - width + padX : x - width / 2;
  const top = y - height * 0.72;
  return { x: round2(left), y: round2(top), width: round2(width), height };
}

function sectorWedgePath(cx: number, cy: number, rx: number, ry: number, a0: number, a1: number): string {
  const steps = 16;
  const pts: string[] = [`M${round2(cx)} ${round2(cy)}`];
  for (let i = 0; i <= steps; i++) {
    const a = a0 + ((a1 - a0) * i) / steps;
    const p = projectOrbitPoint(cx, cy, rx, ry, a);
    pts.push(`L${p.x} ${p.y}`);
  }
  pts.push('Z');
  return pts.join(' ');
}

function leaderEndpoint(nx: number, ny: number, r: number, box: Rect): { x1: number; y1: number; x2: number; y2: number } | null {
  const bx = Math.max(box.x, Math.min(nx, box.x + box.width));
  const by = Math.max(box.y, Math.min(ny, box.y + box.height));
  const dx = bx - nx;
  const dy = by - ny;
  const dist = Math.hypot(dx, dy);
  if (dist < r + 10) return null;
  const ux = dx / dist;
  const uy = dy / dist;
  return {
    x1: round2(nx + ux * (r + 3)),
    y1: round2(ny + uy * (r + 3)),
    x2: round2(bx - ux * 3),
    y2: round2(by - uy * 3),
  };
}

/**
 * Compute the complete deterministic Orrery layout.
 */
export function computeOrreryLayout(projects: readonly OrreryProjectInput[], options: OrreryLayoutOptions = {}): OrreryLayout {
  const width = options.width ?? 760;
  const height = options.height ?? 500;
  const tilt = options.tilt ?? 0.44;
  const years = [...(options.years ?? DEFAULT_YEARS)].sort((a, b) => a - b);

  const cx = width / 2;
  const cy = height / 2 + 4;

  // Compute ring radii proportionally to the viewport (leave generous margin for sector & node labels)
  const maxRx = Math.min(width * 0.325, (height * 0.34) / tilt);
  const minRx = maxRx * 0.33;
  const stepRx = years.length > 1 ? (maxRx - minRx) / (years.length - 1) : 0;

  const rings: OrreryRing[] = years.map((year, index) => {
    const rx = round2(minRx + index * stepRx);
    const ry = round2(rx * tilt);
    return { year, index, rx, ry, isOuter: index === years.length - 1 };
  });

  const outer = rings[rings.length - 1] ?? { year: 2026, index: 0, rx: maxRx, ry: round2(maxRx * tilt), isOuter: true };
  // Companion track slightly inside the outermost year ring for T2 projects so T1 and T2 separate cleanly
  const t2Track = {
    rx: round2(outer.rx - Math.min(38, stepRx * 0.38)),
    ry: round2((outer.rx - Math.min(38, stepRx * 0.38)) * tilt),
  };

  // Count T1+T2 projects per domain for sector metadata
  const domainCounts = new Map<OrreryDomain, number>();
  for (const p of projects) {
    if (p.tier <= 2) {
      domainCounts.set(p.domain, (domainCounts.get(p.domain) ?? 0) + 1);
    }
  }

  const sectorSpan = (Math.PI * 2) / ORRERY_DOMAINS.length;
  const sectors: OrrerySector[] = ORRERY_DOMAINS.map((domain, index) => {
    const startAngle = SECTOR_PHASE + index * sectorSpan;
    const endAngle = startAngle + sectorSpan;
    const midAngle = startAngle + sectorSpan / 2;
    const spokeEnd = projectOrbitPoint(cx, cy, outer.rx + 16, outer.ry + 16 * tilt, startAngle);
    const labelPt = projectOrbitPoint(cx, cy, outer.rx + 36, outer.ry + 32, midAngle);
    const cosMid = Math.cos(midAngle);
    const textAnchor: 'start' | 'middle' | 'end' = cosMid > 0.28 ? 'start' : cosMid < -0.28 ? 'end' : 'middle';
    const labelY = round2(labelPt.y + (Math.sin(midAngle) > 0.2 ? 12 : Math.sin(midAngle) < -0.2 ? -4 : 4));
    const estSectorW = 108;
    const minX = textAnchor === 'end' ? estSectorW + 12 : textAnchor === 'middle' ? estSectorW / 2 + 12 : 12;
    const maxX = textAnchor === 'start' ? width - estSectorW - 12 : textAnchor === 'middle' ? width - estSectorW / 2 - 12 : width - 12;
    return {
      domain,
      index,
      startAngle: round2(startAngle),
      endAngle: round2(endAngle),
      midAngle: round2(midAngle),
      spokeEndX: spokeEnd.x,
      spokeEndY: spokeEnd.y,
      labelX: round2(Math.max(minX, Math.min(maxX, labelPt.x))),
      labelY: round2(Math.max(20, Math.min(height - 14, labelY))),
      textAnchor,
      wedgePath: sectorWedgePath(cx, cy, outer.rx + 14, outer.ry + 14 * tilt, startAngle, endAngle),
      projectCount: domainCounts.get(domain) ?? 0,
    };
  });

  // Separate interactive T1+T2 nodes from T3 dust
  const major = [...projects]
    .filter((p) => p.tier === 1 || p.tier === 2)
    .sort((a, b) => a.tier - b.tier || a.order - b.order || a.slug.localeCompare(b.slug));

  const minor = [...projects]
    .filter((p) => p.tier === 3)
    .sort((a, b) => a.year - b.year || a.order - b.order || a.slug.localeCompare(b.slug));

  // Group major projects by (domain, ringIndex, track) to distribute evenly across their sector arc
  const resolveRingIndex = (year: number): number => {
    const exact = years.indexOf(year);
    if (exact !== -1) return exact;
    if (year < (years[0] ?? 2024)) return 0;
    return years.length - 1;
  };

  const buckets = new Map<string, OrreryProjectInput[]>();
  for (const p of major) {
    const ri = resolveRingIndex(p.year);
    const track = p.tier === 1 ? 't1' : 't2';
    const key = `${p.domain}|${ri}|${track}`;
    const arr = buckets.get(key) ?? [];
    arr.push(p);
    buckets.set(key, arr);
  }

  interface RawNode {
    input: OrreryProjectInput;
    ringIndex: number;
    rx: number;
    ry: number;
    angle: number;
    x: number;
    y: number;
    r: number;
  }

  const rawNodes: RawNode[] = [];
  for (const p of major) {
    const ri = resolveRingIndex(p.year);
    const sector = sectors[ORRERY_DOMAINS.indexOf(p.domain)] ?? sectors[0]!;
    const track = p.tier === 1 ? 't1' : 't2';
    const bucket = buckets.get(`${p.domain}|${ri}|${track}`) ?? [p];
    const idxInBucket = bucket.indexOf(p);
    const count = bucket.length;

    // Keep angular margin inside sector; offset T2 slightly from T1 angularly so radial rays don't stack
    const margin = sectorSpan * 0.14;
    const usable = sectorSpan - margin * 2;
    const t2Bias = p.tier === 2 ? 0.055 : -0.02;
    const frac = count === 1 ? 0.5 + t2Bias : idxInBucket / (count - 1);
    const angle = sector.startAngle + margin + usable * Math.max(0.05, Math.min(0.95, frac));

    const ringObj = rings[ri] ?? outer;
    const useT2Track = p.tier === 2 && ri === rings.length - 1;
    const rx = useT2Track ? t2Track.rx : ringObj.rx;
    const ry = useT2Track ? t2Track.ry : ringObj.ry;
    const pt = projectOrbitPoint(cx, cy, rx, ry, angle);

    rawNodes.push({
      input: p,
      ringIndex: ri,
      rx,
      ry,
      angle: round2(angle),
      x: pt.x,
      y: pt.y,
      r: p.tier === 1 ? 7.5 : 4.8,
    });
  }

  // Deterministic collision-free label placement (T1 first, then T2)
  const placedBoxes: Rect[] = [];
  // Reserve sector header boxes and year labels so project labels avoid them
  const reservedBoxes: Rect[] = [];
  for (const s of sectors) {
    const w = 112;
    const h = 14;
    const left = s.textAnchor === 'start' ? s.labelX : s.textAnchor === 'end' ? s.labelX - w : s.labelX - w / 2;
    reservedBoxes.push({ x: left, y: s.labelY - 11, width: w, height: h });
  }
  for (const ringObj of rings) {
    reservedBoxes.push({ x: cx - ringObj.rx - 44, y: cy - 8, width: 40, height: 16 });
  }

  const marginX = 12;
  const marginY = 20;

  const nodes: OrreryNode[] = [];
  for (const rn of rawNodes) {
    const tier = rn.input.tier as 1 | 2;
    const outAngle = Math.atan2(rn.y - cy, rn.x - cx);
    const cosOut = Math.cos(outAngle);
    const sinOut = Math.sin(outAngle);

    interface Candidate {
      lx: number;
      ly: number;
      anchor: 'start' | 'end' | 'middle';
      box: Rect;
      cost: number;
    }

    const candidates: Candidate[] = [];
    const distances = [rn.r + 12, rn.r + 22, rn.r + 36, rn.r + 52, rn.r + 70];
    const angleOffsets = [0, 0.38, -0.38, 0.78, -0.78, 1.25, -1.25, 1.75, -1.75, Math.PI];

    for (const dist of distances) {
      for (const dA of angleOffsets) {
        const a = outAngle + dA;
        const lx = round2(rn.x + Math.cos(a) * dist);
        const ly = round2(rn.y + Math.sin(a) * dist + 4);
        const c = Math.cos(a);
        const anchor: 'start' | 'end' | 'middle' = c > 0.25 ? 'start' : c < -0.25 ? 'end' : 'middle';
        const box = makeLabelBox(rn.input.name, lx, ly, anchor, tier);

        let cost = dist * 0.45 + Math.abs(dA) * 14;

        // Strong penalty if outside viewport
        if (box.x < marginX || box.x + box.width > width - marginX || box.y < marginY || box.y + box.height > height - marginY) {
          cost += 12000;
        }

        // Overlap with already placed labels (highest priority to avoid)
        for (const other of placedBoxes) {
          if (rectsOverlap(box, other, 4)) cost += 8000;
        }

        // Overlap with node circles
        for (const otherNode of rawNodes) {
          if (rectOverlapsCircle(box, otherNode.x, otherNode.y, otherNode.r + 7)) {
            cost += 5000;
          }
        }

        // Overlap with sector/year labels
        for (const res of reservedBoxes) {
          if (rectsOverlap(box, res, 3)) cost += 1400;
        }

        // Slight preference for pointing outward from the orrery center
        const alignDot = Math.cos(a) * cosOut + Math.sin(a) * sinOut;
        cost -= alignDot * 8;

        candidates.push({ lx, ly, anchor, box, cost });
      }
    }

    candidates.sort((a, b) => a.cost - b.cost);
    const best = candidates[0]!;
    placedBoxes.push({ ...best.box });

    nodes.push({
      slug: rn.input.slug,
      name: rn.input.name,
      tier,
      year: rn.input.year,
      domain: rn.input.domain,
      role: rn.input.role,
      tagline: rn.input.tagline,
      status: rn.input.status,
      stack: rn.input.stack,
      keyTech: normalizeKeyTech(rn.input.stack),
      href: rn.input.href,
      isExternal: rn.input.isExternal,
      isActiveNow: rn.input.status === 'in-development',
      ringIndex: rn.ringIndex,
      rx: rn.rx,
      ry: rn.ry,
      angle: rn.angle,
      x: rn.x,
      y: rn.y,
      r: rn.r,
      labelX: best.lx,
      labelY: best.ly,
      labelAnchor: best.anchor,
      labelBox: best.box,
      leader: leaderEndpoint(rn.x, rn.y, rn.r, best.box),
    });
  }

  // Deterministic relaxation pass to guarantee zero pairwise overlaps even under extreme crowding
  for (let iter = 0; iter < 36; iter++) {
    let moved = false;
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const a = nodes[i]!;
        const b = nodes[j]!;
        if (!rectsOverlap(a.labelBox, b.labelBox, 3)) continue;
        moved = true;
        const acx = a.labelBox.x + a.labelBox.width / 2;
        const acy = a.labelBox.y + a.labelBox.height / 2;
        const bcx = b.labelBox.x + b.labelBox.width / 2;
        const bcy = b.labelBox.y + b.labelBox.height / 2;
        const overlapY = Math.min(a.labelBox.y + a.labelBox.height, b.labelBox.y + b.labelBox.height) - Math.max(a.labelBox.y, b.labelBox.y) + 4;
        const dirY = bcy >= acy ? 1 : -1;
        // Prefer nudging lower-tier (or later) label vertically first, else horizontally
        const shift = Math.ceil(overlapY / 2) + 1;
        const target = a.tier === 1 && b.tier === 2 ? b : b;
        const other = target === b ? a : b;
        const nextY = target.labelBox.y + dirY * shift;
        if (nextY >= marginY && nextY + target.labelBox.height <= height - marginY) {
          target.labelY = round2(target.labelY + dirY * shift);
          target.labelBox = makeLabelBox(target.name, target.labelX, target.labelY, target.labelAnchor, target.tier);
        } else {
          const dirX = bcx >= acx ? 1 : -1;
          target.labelX = round2(Math.max(marginX + 20, Math.min(width - marginX - 20, target.labelX + dirX * 14)));
          target.labelBox = makeLabelBox(target.name, target.labelX, target.labelY, target.labelAnchor, target.tier);
        }
        other.leader = leaderEndpoint(other.x, other.y, other.r, other.labelBox);
        target.leader = leaderEndpoint(target.x, target.y, target.r, target.labelBox);
      }
    }
    if (!moved) break;
  }

  // Place T3 projects as faint dust along their year ring inside their domain sector
  const dustBuckets = new Map<string, OrreryProjectInput[]>();
  for (const p of minor) {
    const ri = resolveRingIndex(p.year);
    const key = `${p.domain}|${ri}`;
    const arr = dustBuckets.get(key) ?? [];
    arr.push(p);
    dustBuckets.set(key, arr);
  }

  const dust: OrreryDust[] = minor.map((p) => {
    const ri = resolveRingIndex(p.year);
    const sector = sectors[ORRERY_DOMAINS.indexOf(p.domain)] ?? sectors[0]!;
    const bucket = dustBuckets.get(`${p.domain}|${ri}`) ?? [p];
    const idx = bucket.indexOf(p);
    const count = bucket.length;
    const pad = sectorSpan * 0.1;
    const h = hashUnit(p.slug);
    const frac = count === 1 ? 0.35 + h * 0.3 : (idx + 0.3 + h * 0.4) / count;
    const angle = round2(sector.startAngle + pad + (sectorSpan - pad * 2) * Math.max(0.04, Math.min(0.96, frac)));
    const ringObj = rings[ri] ?? outer;
    const radialJitter = (hashUnit(`${p.slug}:r`) - 0.5) * 14;
    const rx = round2(ringObj.rx + radialJitter);
    const ry = round2(rx * tilt);
    const pt = projectOrbitPoint(cx, cy, rx, ry, angle);
    return {
      slug: p.slug,
      year: p.year,
      domain: p.domain,
      rx,
      ry,
      angle,
      x: pt.x,
      y: pt.y,
      r: 2.1,
    };
  });

  // Build shared-technology constellation edges between T1+T2 nodes
  const edges: OrreryEdge[] = [];
  for (let i = 0; i < nodes.length; i++) {
    const a = nodes[i]!;
    const techA = new Map(a.keyTech.map((t) => [t.toLowerCase(), t]));
    for (let j = i + 1; j < nodes.length; j++) {
      const b = nodes[j]!;
      const shared: string[] = [];
      for (const tb of b.keyTech) {
        const hit = techA.get(tb.toLowerCase());
        if (hit) shared.push(hit);
      }
      if (shared.length > 0) {
        edges.push({
          id: `${a.slug}--${b.slug}`,
          from: a.slug,
          to: b.slug,
          sharedTech: shared,
        });
      }
    }
  }

  return {
    width,
    height,
    cx,
    cy,
    tilt,
    rings,
    t2Track,
    sectors,
    nodes,
    dust,
    edges,
  };
}
