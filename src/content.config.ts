/**
 * Content collections — the single source of structured facts rendered by the site.
 * Model: .project-memory/ARCHITECTURE.md § Content model. Facts must come from the vault;
 * every claim carries an evidence status. `sources` are internal refs (never rendered verbatim).
 */
import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

/* ───────────── shared ───────────── */

export const EVIDENCE = ['verified', 'user-reported', 'conflict', 'unverified'] as const;
export const evidence = z.enum(EVIDENCE);
export type Evidence = z.infer<typeof evidence>;

const claim = z
  .object({
    text: z.string().min(3),
    status: evidence,
    /** Internal evidence ref, e.g. "repo:fcb4564" or "cv-2026". Not rendered. */
    source: z.string().optional(),
  })
  .strict();

const isoMonth = z.string().regex(/^\d{4}(-\d{2})?$/, 'Use YYYY or YYYY-MM');
const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Use #RRGGBB');
const url = z.url();

/** The project catalog's five technical domains. */
export const DOMAINS = ['systems-backend', 'web-realtime', 'algorithms', 'games-3d', 'research-ai'] as const;

export const STATUSES = ['complete', 'in-development', 'prototype', 'archived'] as const;

/* ───────────── projects ───────────── */

const worldTheme = z
  .object({
    bg: hex,
    surface: hex,
    fg: hex,
    muted: hex,
    accent: hex,
    accent2: hex,
    line: z.string(),
    fontDisplay: z.string(),
    fontMono: z.string(),
  })
  .partial()
  .strict();

const projects = defineCollection({
  loader: glob({ pattern: '**/[^_]*.{md,mdx}', base: './src/content/projects' }),
  schema: ({ image }) =>
    z
      .object({
        name: z.string().min(1),
        tier: z.union([z.literal(1), z.literal(2), z.literal(3)]),
        /** Sort order within the catalog (lower first). */
        order: z.number().int().nonnegative(),
        tagline: z.string().min(3).max(140),
        summary: z.string().min(10).max(600),
        status: z.enum(STATUSES),
        year: z.number().int().min(2015).max(2100),
        dates: z.object({ start: isoMonth, end: isoMonth.optional() }).strict().optional(),
        role: z.string().min(2),
        team: z
          .object({
            kind: z.enum(['solo', 'team']),
            size: z.number().int().positive().optional(),
            status: evidence,
          })
          .strict()
          .refine((t) => t.kind === 'solo' || t.size !== undefined, 'Team projects need a size'),
        contribution: z
          .object({
            personal: z.array(claim).default([]),
            team: z.array(claim).default([]),
            ai: z.array(claim).default([]),
          })
          .strict(),
        domain: z.enum(DOMAINS),
        stack: z.array(z.string().min(1)).min(1),
        languages: z.array(z.string().min(1)).default([]),
        categories: z.array(z.string().min(1)).default([]),
        repo: z
          .object({ url, visibility: z.enum(['public', 'private']), status: evidence })
          .strict()
          .optional(),
        liveDemo: z
          .object({
            url,
            kind: z.enum(['original', 'in-site', 'archived']),
            /** Date the URL last returned HTTP 200 (YYYY-MM-DD). Required to link it. */
            verifiedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
          })
          .strict()
          .optional(),
        recognition: z.array(claim).default([]),
        metrics: z
          .array(
            z
              .object({
                label: z.string(),
                value: z.string(),
                unit: z.string().optional(),
                status: evidence,
                source: z.string().optional(),
              })
              .strict(),
          )
          .default([]),
        world: z
          .object({
            /** Sheet prefix for section numbering, e.g. "SN" → SN-01. */
            prefix: z.string().regex(/^[A-Z]{2,3}$/),
            theme: worldTheme.default({}),
            hasDemo: z.boolean().default(false),
            demoLabel: z.string().optional(),
            demoKind: z.enum(['interactive', 'simulation', 'port', 'live']).optional(),
          })
          .strict(),
        cover: z.object({ src: image(), alt: z.string().min(3) }).strict().optional(),
        gallery: z
          .array(
            z
              .object({ src: image(), alt: z.string().min(3), caption: z.string().optional(), source: z.string().optional() })
              .strict(),
          )
          .default([]),
        /** Evidence refs (vault paths, commits, URLs). Internal; not rendered verbatim. */
        sources: z.array(z.string()).min(1),
        draft: z.boolean().default(false),
      })
      .strict(),
});

/* ───────────── profile ───────────── */

const dated = { start: isoMonth.optional(), end: z.union([isoMonth, z.literal('present')]).optional() };

const identity = z
  .object({
    section: z.literal('identity'),
    name: z.string(),
    shortName: z.string(),
    identity: z.string(),
    headline: z.string(),
    location: z.string(),
    slogan: z.string(),
    values: z.array(z.string()).min(1),
    email: z.email(),
    links: z.object({ github: url, linkedin: url }).strict(),
    languages: z.array(z.object({ name: z.string(), level: z.string(), status: evidence }).strict()).default([]),
  })
  .strict();

const experience = z
  .object({
    section: z.literal('experience'),
    items: z.array(
      z
        .object({
          role: z.string(),
          org: z.string(),
          ...dated,
          location: z.string().optional(),
          summary: z.string().optional(),
          highlights: z.array(claim).default([]),
          status: evidence,
        })
        .strict(),
    ),
  })
  .strict();

const education = z
  .object({
    section: z.literal('education'),
    items: z.array(
      z
        .object({ institution: z.string(), program: z.string(), ...dated, notes: z.string().optional(), status: evidence })
        .strict(),
    ),
  })
  .strict();

export const ACHIEVEMENT_KINDS = [
  'recognition',
  'competition',
  'hackathon',
  'leadership',
  'community',
  'speaking',
  'certification',
] as const;

const achievements = z
  .object({
    section: z.literal('achievements'),
    items: z.array(
      z
        .object({
          title: z.string(),
          kind: z.enum(ACHIEVEMENT_KINDS),
          date: isoMonth.optional(),
          org: z.string().optional(),
          outcome: z.string().optional(),
          summary: z.string().optional(),
          team: z.object({ kind: z.enum(['solo', 'team']), size: z.number().int().positive().optional() }).strict().optional(),
          project: z.string().optional(),
          link: url.optional(),
          status: evidence,
        })
        .strict(),
    ),
  })
  .strict();

const volunteering = z
  .object({
    section: z.literal('volunteering'),
    items: z.array(z.object({ role: z.string(), org: z.string(), ...dated, summary: z.string().optional(), status: evidence }).strict()),
  })
  .strict();

const skills = z
  .object({
    section: z.literal('skills'),
    groups: z.array(
      z
        .object({
          name: z.string(),
          skills: z.array(
            z
              .object({
                name: z.string(),
                /** Project slugs that evidence this skill. */
                projects: z.array(z.string()).default([]),
                status: evidence,
              })
              .strict(),
          ),
        })
        .strict(),
    ),
  })
  .strict();

const journey = z
  .object({
    section: z.literal('journey'),
    milestones: z.array(
      z
        .object({
          date: isoMonth,
          title: z.string(),
          kind: z.enum(['education', 'project', 'competition', 'leadership', 'community', 'work']),
          summary: z.string().optional(),
          project: z.string().optional(),
          status: evidence,
        })
        .strict(),
    ),
  })
  .strict();

const profile = defineCollection({
  loader: glob({ pattern: '**/[^_]*.{json,yaml,yml}', base: './src/content/profile' }),
  schema: z.discriminatedUnion('section', [identity, experience, education, achievements, volunteering, skills, journey]),
});

export const collections = { projects, profile };
