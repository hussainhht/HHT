/**
 * Public site constants. Identity facts mirror .project-memory/MISSION.md.
 * NO phone numbers, NO private email — only the public address below.
 */
export const SITE = {
  name: 'Hussain Ali Hassan',
  shortName: 'HHT',
  identity: 'The Crimson Architect',
  jobTitle: 'Full-Stack Developer',
  location: 'Bahrain',
  coordinates: '26.07°N 50.55°E',
  slogan: 'Always building. Always evolving.',
  values: ['Engineering', 'Leadership', 'Innovation'] as const,
  email: 'h.anwdry@gmail.com',
  github: 'https://github.com/hussainhht',
  linkedin: 'https://www.linkedin.com/in/hussainhht/',
  cvPath: '/cv/Hussain-Ali-Hassan-CV.pdf',
  defaultOg: '/og/default.png',
  themeColor: '#0B0B0D',
  defaultDescription:
    'Hussain Ali Hassan — Full-Stack Developer in Bahrain. A drawing set of software: systems, real-time web, algorithms and 3D, each project built as its own world.',
} as const;

export interface NavItem {
  label: string;
  href: string;
  sheet: string;
}

/** Primary navigation (hrefs are base-less; components wrap them in withBase). */
export const NAV: readonly NavItem[] = [
  { label: 'Home', href: '/', sheet: 'A-00' },
  { label: 'Projects', href: '/work/', sheet: 'A-01' },
  { label: 'About', href: '/about/', sheet: 'A-02' },
  { label: 'Achievements', href: '/achievements/', sheet: 'A-03' },
  { label: 'Playground', href: '/playground/', sheet: 'A-04' },
  { label: 'Contact', href: '/contact/', sheet: 'A-05' },
];
