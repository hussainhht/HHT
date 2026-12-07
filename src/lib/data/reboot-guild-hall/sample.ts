/**
 * Synthetic guild profile for the Reboot Guild Hall world. No Reboot01 account, record or
 * learner is represented here: every name, module and number is invented. The shape follows the
 * fixture in `.project-memory/RESEARCH/projects/reboot-guild-hall.md` §8 (XP transactions, skill
 * families, audit aggregate) so the charts exercise the same data contract as the live app.
 */
import type { XpRecord } from '@/worlds/reboot-guild-hall/charts';

export const SAMPLE_ANCHOR = { year: 2026, month: 12 } as const;

export const RANGES = [3, 6, 12] as const;
export type RangeMonths = (typeof RANGES)[number];

export const SAMPLE_ADVENTURER = {
  name: 'Demo Warden',
  login: 'sample_warden',
  title: 'Keeper of the Harbor Index',
  guild: 'Reboot Guild',
  level: 12,
  joined: '2026-01',
  /** Sample audit aggregate (not a real learner). */
  audits: { given: 180_000, received: 120_000, ratio: 1.5 },
} as const;

/** Invented XP transactions over twelve months; February and June are empty on purpose. */
export const SAMPLE_XP: readonly XpRecord[] = [
  { amount: 4_200, path: '/bahrain/bh-module/harbor-index', createdAt: '2026-01-09T09:00:00Z' },
  { amount: 3_100, path: '/bahrain/bh-module/onboarding', createdAt: '2026-01-21T09:00:00Z' },
  { amount: 12_000, path: '/bahrain/bh-module/harbor-index', createdAt: '2026-03-04T09:00:00Z' },
  { amount: 6_400, path: '/bahrain/bh-module/signal-lab', createdAt: '2026-03-27T09:00:00Z' },
  { amount: 7_800, path: '/bahrain/bh-module/signal-lab', createdAt: '2026-04-14T09:00:00Z' },
  { amount: 2_600, path: '/bahrain/bh-module/audit-pier', createdAt: '2026-05-06T09:00:00Z' },
  { amount: 9_500, path: '/bahrain/bh-module/signal-lab', createdAt: '2026-05-25T09:00:00Z' },
  { amount: 5_200, path: '/bahrain/bh-module/ledger-keep', createdAt: '2026-07-02T09:00:00Z' },
  { amount: 11_300, path: '/bahrain/bh-module/ledger-keep', createdAt: '2026-07-19T09:00:00Z' },
  { amount: 3_900, path: '/bahrain/bh-module/guild-ledger', createdAt: '2026-08-11T09:00:00Z' },
  { amount: 6_100, path: '/bahrain/bh-module/guild-ledger', createdAt: '2026-08-28T09:00:00Z' },
  { amount: 14_800, path: '/bahrain/bh-module/tidewatch', createdAt: '2026-09-16T09:00:00Z' },
  { amount: 4_600, path: '/bahrain/bh-module/tidewatch', createdAt: '2026-10-02T09:00:00Z' },
  { amount: 7_200, path: '/bahrain/bh-module/ember-archive', createdAt: '2026-12-01T09:00:00Z' },
];

export interface SkillAxis {
  label: string;
  value: number;
}

/** Skill families, 0–100. Two radars because the original separates tech from discipline. */
export const SKILL_RADARS: ReadonlyArray<{ id: string; title: string; caption: string; axes: readonly SkillAxis[] }> = [
  {
    id: 'technologies',
    title: 'Technologies',
    caption: 'Families weighted by activities',
    axes: [
      { label: 'Go', value: 78 },
      { label: 'JavaScript', value: 71 },
      { label: 'SQL', value: 63 },
      { label: 'React', value: 84 },
      { label: 'GraphQL', value: 57 },
      { label: 'CSS', value: 66 },
    ],
  },
  {
    id: 'disciplines',
    title: 'Disciplines',
    caption: 'Breadth across the guild tracks',
    axes: [
      { label: 'Back-end', value: 75 },
      { label: 'Front-end', value: 68 },
      { label: 'Data', value: 61 },
      { label: 'Systems', value: 55 },
      { label: 'Testing', value: 49 },
    ],
  },
];

export type QuestState = 'cleared' | 'active' | 'sealed';

export interface Quest {
  title: string;
  module: string;
  state: QuestState;
  date: string;
  xp: number;
  note: string;
}

/** A fictional quest road: modules cleared, in progress, and still sealed. */
export const QUESTS: readonly Quest[] = [
  {
    title: 'Harbor Index',
    module: 'harbor-index',
    state: 'cleared',
    date: '2026-03',
    xp: 16_200,
    note: 'First module: signed in, read the record, drew the first XP line.',
  },
  {
    title: 'Signal Lab',
    module: 'signal-lab',
    state: 'cleared',
    date: '2026-05',
    xp: 23_700,
    note: 'Audit events and the six parallel reads behind the profile hook.',
  },
  {
    title: 'Audit Pier',
    module: 'audit-pier',
    state: 'cleared',
    date: '2026-05',
    xp: 2_600,
    note: 'Audit ratio card and the ring geometry.',
  },
  {
    title: 'Ledger Keep',
    module: 'ledger-keep',
    state: 'cleared',
    date: '2026-07',
    xp: 16_500,
    note: 'Skill radars for technologies and disciplines.',
  },
  {
    title: 'Tidewatch',
    module: 'tidewatch',
    state: 'active',
    date: '2026-10',
    xp: 19_400,
    note: 'Quest road view: projects placed on a curve with sine offsets.',
  },
  {
    title: 'Ember Archive',
    module: 'ember-archive',
    state: 'sealed',
    date: '2026-12',
    xp: 7_200,
    note: 'Next module in the sample road; not started at the capture date.',
  },
];

export function formatXp(value: number): string {
  return value.toLocaleString('en-GB');
}
