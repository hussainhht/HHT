/**
 * Verified language category themes from Internal/api/categoryhand.go:17-137
 * and the 8 seeded boards in database/db.sql:76-86.
 */

export type CategorySlug =
  | 'golang'
  | 'python'
  | 'javascript'
  | 'rust'
  | 'ruby'
  | 'java'
  | 'matlab'
  | 'brainfuck';

export interface CategoryThemeSpec {
  slug: CategorySlug;
  label: string;
  displayName: string;
  route: string;
  /** Exact CategoryTheme.Accent from Internal/api/categoryhand.go */
  accent: string;
  /** Exact literal in Go source when 8-digit hex was used (e.g. #d34949ff) */
  sourceAccent: string;
  accentDark: string;
  accentLight: string;
  secondary: string;
  /** AA-safe text accent (>= 5.5:1 on #15001f and #0a0e1a) for foreground code/labels */
  textAccent: string;
  bgPrimary: string;
  bgSecondary: string;
  bgCard: string;
  docsUrl: string;
  tokens: readonly [string, string, string, string];
  samplePost: {
    id: number;
    title: string;
    author: string;
    createdAgo: string;
    likes: number;
    comments: number;
    featuredScore: string;
    preview: string;
    codeFile: string;
    codeLine: string;
  };
}

const SHARED_SURFACES = {
  bgPrimary: '#0a0e1a',
  bgSecondary: '#1a1f2e',
  bgCard: '#15001f',
} as const;

export const NP_CATEGORY_THEMES: readonly CategoryThemeSpec[] = [
  {
    slug: 'golang',
    label: 'Go',
    displayName: 'Golang',
    route: '/category/golang',
    accent: '#00d4ff',
    sourceAccent: '#00d4ff',
    accentDark: '#0099cc',
    accentLight: '#33ddff',
    secondary: '#7c3aed',
    textAccent: '#33ddff',
    ...SHARED_SURFACES,
    docsUrl: 'https://go.dev/doc/',
    tokens: ['func', 'go', 'chan', 'defer'],
    samplePost: {
      id: 14,
      title: 'Method-aware net/http routing without third-party routers',
      author: 'hussainhht',
      createdAgo: '2h ago',
      likes: 14,
      comments: 5,
      featuredScore: '11.42',
      preview:
        'Go 1.22 patterns let ServeMux match GET /category/{slug} and POST /post-reaction directly while keeping middleware explicit.',
      codeFile: 'Internal/api/server.go',
      codeLine: 'router.HandleFunc("GET /category/{slug}", server.Get_CategoryHandler)',
    },
  },
  {
    slug: 'python',
    label: 'Python',
    displayName: 'Python',
    route: '/category/python',
    accent: '#3776ab',
    sourceAccent: '#3776ab',
    accentDark: '#27567e',
    accentLight: '#4d8ec4',
    secondary: '#ffdf5a',
    textAccent: '#7cc4fa',
    ...SHARED_SURFACES,
    docsUrl: 'https://docs.python.org/',
    tokens: ['def', 'python', 'import', 'async'],
    samplePost: {
      id: 19,
      title: 'Inspecting SQLite query plans with EXPLAIN QUERY PLAN',
      author: 'basayed',
      createdAgo: '5h ago',
      likes: 11,
      comments: 3,
      featuredScore: '6.80',
      preview:
        'Checking composite primary keys on post_categories and post_reactions keeps category feeds fast without extra index bloat.',
      codeFile: 'main.py',
      codeLine: 'cur.execute("EXPLAIN QUERY PLAN SELECT * FROM post_reactions WHERE post_id = ?", (42,))',
    },
  },
  {
    slug: 'javascript',
    label: 'JavaScript',
    displayName: 'JavaScript',
    route: '/category/javascript',
    accent: '#f7df1e',
    sourceAccent: '#f7df1e',
    accentDark: '#d4b400',
    accentLight: '#ffe955',
    secondary: '#323330',
    textAccent: '#ffe955',
    ...SHARED_SURFACES,
    docsUrl: 'https://developer.mozilla.org/docs/Web/JavaScript',
    tokens: ['function', 'js', 'const', 'await'],
    samplePost: {
      id: 23,
      title: 'Interpreting Go html/template directives in the browser without eval',
      author: 'hussainhht',
      createdAgo: '3h ago',
      likes: 19,
      comments: 7,
      featuredScore: '17.33',
      preview:
        'A small token walker for if, range, eq and contains renders the unmodified server templates against localStorage seed data.',
      codeFile: 'demo/src/original/template.js',
      codeLine: 'const escaped = escapeHtml(lookupContext(scope, token.path));',
    },
  },
  {
    slug: 'rust',
    label: 'Rust',
    displayName: 'Rust',
    route: '/category/rust',
    accent: '#dea584',
    sourceAccent: '#dea584',
    accentDark: '#b06a44',
    accentLight: '#efbfa8',
    secondary: '#ce422b',
    textAccent: '#efbfa8',
    ...SHARED_SURFACES,
    docsUrl: 'https://www.rust-lang.org/learn',
    tokens: ['fn', 'rust', 'match', 'impl'],
    samplePost: {
      id: 27,
      title: 'Zero-allocation line tokenisers for strict protocol parsers',
      author: 'Bader Alafoo',
      createdAgo: '6h ago',
      likes: 12,
      comments: 4,
      featuredScore: '6.67',
      preview:
        'Borrowing slices over a reusable buffer avoids per-line heap churn when reading grid frames over standard input.',
      codeFile: 'main.rs',
      codeLine: 'fn next_token<\'a>(line: &\'a str) -> Option<(&\'a str, &\'a str)>',
    },
  },
  {
    slug: 'ruby',
    label: 'Ruby',
    displayName: 'Ruby',
    route: '/category/ruby',
    accent: '#d70037',
    sourceAccent: '#d70037',
    accentDark: '#a40026',
    accentLight: '#ff5f7f',
    secondary: '#701c3f',
    textAccent: '#ff8da3',
    ...SHARED_SURFACES,
    docsUrl: 'https://www.ruby-lang.org/en/documentation/',
    tokens: ['def', 'ruby', 'yield', 'module'],
    samplePost: {
      id: 31,
      title: 'Composable Enumerable chains for feed pagination',
      author: 'shalkaabi',
      createdAgo: '8h ago',
      likes: 8,
      comments: 2,
      featuredScore: '4.13',
      preview:
        'Lazy enumerators let filter and batch stages compose cleanly before materialising a 12-card discovery page.',
      codeFile: 'feed.rb',
      codeLine: 'posts.lazy.select(&:visible?).first(12)',
    },
  },
  {
    slug: 'java',
    label: 'Java',
    displayName: 'Java',
    route: '/category/java',
    accent: '#d34949',
    sourceAccent: '#d34949ff',
    accentDark: '#ed5555',
    accentLight: '#ff7777',
    secondary: '#007396',
    textAccent: '#ff9696',
    ...SHARED_SURFACES,
    docsUrl: 'https://docs.oracle.com/javase/',
    tokens: ['class', 'java', 'public', 'static'],
    samplePost: {
      id: 34,
      title: 'Structured concurrency patterns for blocking JDBC calls',
      author: 'Bader Alafoo',
      createdAgo: '9h ago',
      likes: 9,
      comments: 4,
      featuredScore: '5.19',
      preview:
        'Bounding concurrent SQLite writers matters more than thread count when WAL locks serialize write transactions.',
      codeFile: 'Main.java',
      codeLine: 'try (var pool = Executors.newVirtualThreadPerTaskExecutor()) {',
    },
  },
  {
    slug: 'matlab',
    label: 'MATLAB',
    displayName: 'Matlab',
    route: '/category/matlab',
    accent: '#c042ff',
    sourceAccent: '#c042ff',
    accentDark: '#e76b00',
    accentLight: '#ff9f40',
    secondary: '#1f77b4',
    textAccent: '#e09eff',
    ...SHARED_SURFACES,
    docsUrl: 'https://www.mathworks.com/help/matlab/',
    tokens: ['matrix', 'matlab', 'rref', 'vec'],
    samplePost: {
      id: 38,
      title: 'Pivot selection stability in reduced row-echelon scripts',
      author: 'basayed',
      createdAgo: '11h ago',
      likes: 6,
      comments: 2,
      featuredScore: '3.27',
      preview:
        'Floating-point tolerances can misclassify near-singular rows unless exact rational arithmetic tracks each elimination.',
      codeFile: 'rref_check.m',
      codeLine: '[R, pivots] = rref(augmentedMatrix, 1e-12);',
    },
  },
  {
    slug: 'brainfuck',
    label: 'Brainfuck',
    displayName: 'Brainfuck',
    route: '/category/brainfuck',
    accent: '#ff6ad5',
    sourceAccent: '#ff6ad5',
    accentDark: '#7c3aed',
    accentLight: '#0d0b14',
    secondary: '#171227',
    textAccent: '#ff9be3',
    ...SHARED_SURFACES,
    docsUrl: 'https://esolangs.org/wiki/Brainfuck',
    tokens: ['tape', 'ptr', 'loop', 'byte'],
    samplePost: {
      id: 41,
      title: 'Precomputing jump-table brackets before interpreting tape ops',
      author: 'hussainhht',
      createdAgo: '4h ago',
      likes: 15,
      comments: 6,
      featuredScore: '11.38',
      preview:
        'Matching [ and ] indices in a single pass turns O(n) bracket scans into O(1) array lookups during execution.',
      codeFile: 'hello.bf',
      codeLine: '++++++++[>++++[>++>+++>+++>+<<<<-]>+>+>->>+[<]<-]',
    },
  },
] as const;

export const DEFAULT_CATEGORY_SLUG: CategorySlug = 'golang';

export function getCategoryTheme(slug: string): CategoryThemeSpec {
  return NP_CATEGORY_THEMES.find((t) => t.slug === slug) ?? NP_CATEGORY_THEMES[0]!;
}
