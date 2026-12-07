/**
 * Pure palette, time-seam blending, and verified causality data for The Other Me.
 * Palette tokens and puzzle facts come strictly from .project-memory/RESEARCH/projects/the-other-me.md
 * and src/content/projects/the-other-me.mdx.
 */
import type { DiagramGraph } from '@/lib/diagram/layout';

export interface TimelinePalette {
  readonly body: string;
  readonly top: string;
  readonly frame: string;
  readonly drawer: string;
  readonly handle: string;
  readonly paper: string;
  readonly screen: string;
  readonly signal: string;
  readonly ambient: string;
  readonly bg: string;
  readonly keyLight: string;
  readonly accent: string;
}

/** Verified Past ("The Student") palette from scripts/world/lab_prop.gd & signal_lab.gd */
export const OM_PAST_PALETTE: TimelinePalette = {
  body: '#889181',
  top: '#BBB693',
  frame: '#4B5B55',
  drawer: '#748475',
  handle: '#D6CFAA',
  paper: '#E3DBB6',
  screen: '#192F36',
  signal: '#C0DDBB',
  ambient: '#F3E3C4',
  bg: '#1A1712',
  keyLight: '#FFE7C2',
  accent: '#E4BF7F',
};

/** Verified Future ("The Professor", 31 years later) palette */
export const OM_FUTURE_PALETTE: TimelinePalette = {
  body: '#557C86',
  top: '#90B7BD',
  frame: '#304C59',
  drawer: '#496D7B',
  handle: '#ADCDD3',
  paper: '#BECFD0',
  screen: '#102A36',
  signal: '#80D9E4',
  ambient: '#4A6D7C',
  bg: '#0A1418',
  keyLight: '#9FB8D0',
  accent: '#86C9D1',
};

export const OM_DEFAULT_SEAM_PERCENT = 60;
export const OM_TIMELINE_GAP_YEARS = 31;

export interface SeamBlendResult {
  readonly pastPercent: number;
  readonly futurePercent: number;
  readonly pastRatio: number;
  readonly ariaValueText: string;
  readonly dominant: 'past' | 'future' | 'balanced';
  readonly colors: {
    readonly bg: string;
    readonly surface: string;
    readonly fg: string;
    readonly muted: string;
    readonly accent: string;
    readonly accent2: string;
    readonly signal: string;
    readonly frame: string;
    readonly top: string;
    readonly body: string;
    readonly paper: string;
  };
}

export function clampPercent(value: number): number {
  if (!Number.isFinite(value)) return OM_DEFAULT_SEAM_PERCENT;
  return Math.max(0, Math.min(100, Math.round(value)));
}

export function parseHexColor(hex: string): readonly [number, number, number] {
  const clean = hex.trim().replace(/^#/, '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) {
    throw new Error(`Expected 6-digit hex color, got "${hex}"`);
  }
  const r = Number.parseInt(clean.slice(0, 2), 16);
  const g = Number.parseInt(clean.slice(2, 4), 16);
  const b = Number.parseInt(clean.slice(4, 6), 16);
  return [r, g, b] as const;
}

function toHexByte(n: number): string {
  return Math.max(0, Math.min(255, Math.round(n)))
    .toString(16)
    .padStart(2, '0')
    .toUpperCase();
}

/**
 * Linearly blends two #RRGGBB colors where `pastPercent` = 100 yields `pastHex`
 * and `pastPercent` = 0 yields `futureHex`.
 */
export function blendHex(pastHex: string, futureHex: string, pastPercent: number): string {
  const p = clampPercent(pastPercent) / 100;
  const f = 1 - p;
  const [pr, pg, pb] = parseHexColor(pastHex);
  const [fr, fg, fb] = parseHexColor(futureHex);
  return `#${toHexByte(pr * p + fr * f)}${toHexByte(pg * p + fg * f)}${toHexByte(pb * p + fb * f)}`;
}

export function formatSeamAriaText(pastPercent: number): string {
  const past = clampPercent(pastPercent);
  const future = 100 - past;
  return `Past ${past}% · Future ${future}%`;
}

/**
 * Computes blended theme colors and accessible readouts for a given vertical seam position.
 */
export function computeSeamBlend(pastPercent: number): SeamBlendResult {
  const past = clampPercent(pastPercent);
  const future = 100 - past;
  const dominant = past > 55 ? 'past' : past < 45 ? 'future' : 'balanced';

  const accent = blendHex(OM_PAST_PALETTE.accent, OM_FUTURE_PALETTE.accent, past);
  const signal = blendHex(OM_PAST_PALETTE.signal, OM_FUTURE_PALETTE.signal, past);

  return {
    pastPercent: past,
    futurePercent: future,
    pastRatio: past / 100,
    ariaValueText: formatSeamAriaText(past),
    dominant,
    colors: {
      bg: blendHex(OM_PAST_PALETTE.bg, OM_FUTURE_PALETTE.bg, past),
      surface: blendHex(OM_PAST_PALETTE.screen, OM_FUTURE_PALETTE.screen, past),
      fg: blendHex(OM_PAST_PALETTE.paper, OM_FUTURE_PALETTE.paper, past),
      muted: blendHex(OM_PAST_PALETTE.top, OM_FUTURE_PALETTE.top, past),
      accent,
      accent2: blendHex(OM_PAST_PALETTE.accent, OM_FUTURE_PALETTE.signal, past),
      signal,
      frame: blendHex(OM_PAST_PALETTE.frame, OM_FUTURE_PALETTE.frame, past),
      top: blendHex(OM_PAST_PALETTE.top, OM_FUTURE_PALETTE.top, past),
      body: blendHex(OM_PAST_PALETTE.body, OM_FUTURE_PALETTE.body, past),
      paper: blendHex(OM_PAST_PALETTE.paper, OM_FUTURE_PALETTE.paper, past),
    },
  };
}

export interface CausalityLink {
  readonly id: string;
  readonly code: string;
  readonly level: string;
  readonly title: string;
  readonly pastRole: string;
  readonly pastAction: string;
  readonly stateRule: string;
  readonly futureEffect: string;
  readonly detail: string;
  readonly source: string;
}

/**
 * Verified Past -> Future puzzle links from .project-memory/RESEARCH/projects/the-other-me.md.
 */
export const OM_CAUSALITY_LINKS: readonly CausalityLink[] = [
  {
    id: 'radio-pickup',
    code: 'L1-A',
    level: 'Signal Laboratory',
    title: 'Role-scoped radio acquisition',
    pastRole: 'Student collects Past radio',
    pastAction: 'Sends {"radio_role": "past"} to host',
    stateRule: 'pastOwns && futureOwns',
    futureEffect: 'Unlocks shared frequency tuning once both radios are held',
    detail:
      'PuzzleManager accepts each pickup payload only from its matching role. Neither player can tune the transmitter until both the Student and the Professor hold their radios.',
    source: 'frequency_puzzle.gd:4-76',
  },
  {
    id: 'frequency-lock',
    code: 'L1-B',
    level: 'Signal Laboratory',
    title: '67 MHz / 70% waveform lock',
    pastRole: 'Student turns physical dials',
    pastAction: 'Tunes 67 MHz frequency & 70% amplitude',
    stateRule: 'freq == 67 && amp == 70',
    futureEffect: 'Receiver and rift switch to linked presentation',
    detail:
      'The Past sees and turns two dials without knowing the target curve. The Professor sees live vs. target waveforms in the Future and guides the Student until the receiver locks.',
    source: 'laboratory_devices.gd:36-86',
  },
  {
    id: 'corridor-lift',
    code: 'L2',
    level: 'Maintenance Corridor',
    title: 'Equipment lift & preservation',
    pastRole: 'Student routes power & lift',
    pastAction: 'Operates lift, power & preservation choices',
    stateRule: 'confirmed revision broadcast',
    futureEffect: 'Changes corridor reachability 31 years later',
    detail:
      'Co-developed by Bader Alafoo: what the Student preserves or positions in the intact Maintenance Corridor alters what physical paths and powered gear survive for the Professor.',
    source: 'LEVEL_02.md · 1154675, 9234df1',
  },
  {
    id: 'reactor-sync',
    code: 'L3',
    level: 'Reactor Finale',
    title: '150 s synchronized coil sequence',
    pastRole: 'Past station coordination',
    pastAction: 'Engages role stations in coil order [2, 0, 1]',
    stateRule: '150 s timer · 5 s sync window',
    futureEffect: 'Resolves one of four ending states',
    detail:
      'Integrated by Hussain Ali Hassan: each player operates role-specific reactor stations against a 150-second countdown and a 5-second synchronization window across coil order [2, 0, 1].',
    source: 'level3/core_rules.gd:5-18',
  },
];

export const OM_ARCHITECTURE_GRAPH: DiagramGraph = {
  nodes: [
    {
      id: 'past',
      label: 'Student and Past scene',
      layer: 'presentation',
      detail: 'Warm intact facility view with physical dials and Past clues.',
    },
    {
      id: 'future',
      label: 'Professor and Future scene',
      layer: 'presentation',
      detail: 'Damaged facility 31 years later with waveform targets and Future state.',
    },
    {
      id: 'enet',
      label: 'ENet host and client',
      layer: 'transport',
      detail: 'UDP port 7000, protocol version 3; assigns peer roles and relays intents.',
    },
    {
      id: 'state',
      label: 'PuzzleManager session & revisions',
      layer: 'domain',
      detail: 'Canonical host authority; stamps session IDs so replays do not leak across rooms.',
    },
    {
      id: 'rules',
      label: 'Frequency, corridor & reactor rules',
      layer: 'domain',
      detail: 'Validates typed action payloads and computes confirmed state transitions.',
    },
    {
      id: 'flow',
      label: 'Game flow, journals & objectives',
      layer: 'presentation',
      detail: 'Drives scene responses, DataPad journal entries, and role objectives.',
    },
  ],
  edges: [
    { from: 'past', to: 'state', label: 'host or local interactions' },
    { from: 'future', to: 'enet', label: 'guest interaction intent' },
    { from: 'enet', to: 'state', label: 'authoritative sender & action' },
    { from: 'state', to: 'rules', label: 'validate & apply transitions' },
    { from: 'state', to: 'enet', label: 'snapshots & confirmed revisions' },
    { from: 'state', to: 'flow', label: 'progress, devices & scene responses' },
    { from: 'flow', to: 'past', label: 'Past view' },
    { from: 'flow', to: 'future', label: 'Future view' },
  ],
};
