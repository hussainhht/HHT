/** World theming helpers: map a project's `world.theme` to the --w-* token contract. */
export interface WorldTheme {
  bg?: string | undefined;
  surface?: string | undefined;
  fg?: string | undefined;
  muted?: string | undefined;
  accent?: string | undefined;
  accent2?: string | undefined;
  line?: string | undefined;
  fontDisplay?: string | undefined;
  fontMono?: string | undefined;
}

const MAP: Record<keyof WorldTheme, string> = {
  bg: '--w-bg',
  surface: '--w-surface',
  fg: '--w-fg',
  muted: '--w-muted',
  accent: '--w-accent',
  accent2: '--w-accent-2',
  line: '--w-line',
  fontDisplay: '--w-font-display',
  fontMono: '--w-font-mono',
};

const SAFE = /^[#\w\s,.'"()%/-]+$/;

/** CSS declarations for the given theme (unknown/unsafe values are dropped). */
export function themeDeclarations(theme: WorldTheme = {}): string {
  return (Object.keys(MAP) as (keyof WorldTheme)[])
    .flatMap((k) => {
      const v = theme[k];
      return v && SAFE.test(v) ? [`${MAP[k]}:${v};`] : [];
    })
    .join('');
}

export function worldCss(slug: string, theme: WorldTheme = {}): string {
  const safeSlug = slug.replace(/[^a-z0-9-]/gi, '');
  const decl = themeDeclarations(theme);
  // (0,1,0): beats the zero-specificity defaults in tokens.css; a world's own world.css (later) still wins.
  return decl ? `[data-world="${safeSlug}"]{${decl}}` : '';
}

/** Title-block "Team" value. An unverified team record says so instead of stating it as fact. */
export function teamLabel(team: { kind: 'solo' | 'team'; size?: number | undefined; status: string }): string {
  const base = team.kind === 'solo' ? 'Solo' : `Team of ${team.size ?? '?'}`;
  return team.status === 'unverified' ? `${base} (unverified)` : base;
}
