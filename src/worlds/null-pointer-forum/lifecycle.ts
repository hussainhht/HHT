/**
 * Pure request-lifecycle model for Null Pointer Forum.
 * Traces real HTTP requests across the Go + SQLite architecture:
 *   net/http ServeMux (:7777) → session_id cookie check → Internal/api handler →
 *   Internal/service → parameterized SQLite query → html/template render → HTTP response.
 *
 * Grounded in Internal/api/{server,root,login,createPost,postInteractions}.go,
 * Internal/service/{user,session,post,playground}.go, Internal/query/{post,session,user}.go,
 * database/db.sql, and web/templates/{root,home,create-post,view-post,login}.html.
 */

import type { ArchEdgeId, ArchNodeId } from '@/lib/data/null-pointer-forum/architecture';

export type RequestId = 'home' | 'login' | 'create-post' | 'react';

export type LifecycleStage =
  | 'route'
  | 'session'
  | 'handler'
  | 'service'
  | 'query'
  | 'template'
  | 'response';

export type SqliteTable =
  | 'users'
  | 'sessions'
  | 'categories'
  | 'posts'
  | 'post_categories'
  | 'comments'
  | 'post_reactions'
  | 'comments_reactions';

export interface RowTouch {
  table: SqliteTable;
  op: 'SELECT' | 'INSERT' | 'UPDATE' | 'DELETE';
  rows: number;
  detail: string;
}

export interface SqlTrace {
  statement: string;
  params: readonly string[];
  source: string;
}

export interface LifecycleStep {
  index: number;
  total: number;
  stage: LifecycleStage;
  stageTitle: string;
  sourceRef: string;
  primaryNode: ArchNodeId;
  activeNodes: readonly ArchNodeId[];
  activeEdges: readonly ArchEdgeId[];
  narration: string;
  codeSnippet: string;
  sql: SqlTrace | null;
  rowsTouched: readonly RowTouch[];
  responseReady: boolean;
}

export interface TraceOptions {
  /** Whether the incoming request carries a valid 24h session_id cookie (default: true except login). */
  hasSession?: boolean;
  /** For POST /login: whether submitted password matches stored bcrypt hash (default: true). */
  validCredentials?: boolean;
}

export interface RequestPreset {
  id: RequestId;
  method: 'GET' | 'POST';
  path: string;
  shortLabel: string;
  summary: string;
  defaultHasSession: boolean;
  supportsSessionGuard: boolean;
  supportsCredentialToggle: boolean;
}

export interface LifecycleTrace {
  request: RequestPreset;
  hasSession: boolean;
  validCredentials: boolean;
  guardTriggered: boolean;
  guardSummary: string | null;
  statusCode: number;
  statusText: string;
  requestHeaders: readonly string[];
  responseHeaders: readonly string[];
  featuredSql: SqlTrace;
  totalRowsTouched: readonly RowTouch[];
  steps: readonly LifecycleStep[];
}

export const REQUEST_PRESETS: readonly RequestPreset[] = [
  {
    id: 'home',
    method: 'GET',
    path: '/',
    shortLabel: 'GET / · Home feed',
    summary: 'Ranks top 4 featured posts by engagement decay and renders retro window cards.',
    defaultHasSession: true,
    supportsSessionGuard: true,
    supportsCredentialToggle: false,
  },
  {
    id: 'login',
    method: 'POST',
    path: '/login',
    shortLabel: 'POST /login · Bcrypt auth',
    summary: 'Verifies bcrypt password hash, rotates user session in SQLite, and sets a 24h cookie.',
    defaultHasSession: false,
    supportsSessionGuard: false,
    supportsCredentialToggle: true,
  },
  {
    id: 'create-post',
    method: 'POST',
    path: '/create-post',
    shortLabel: 'POST /create-post · Code blocks',
    summary: 'Marshals staged text + code TempBlocks into JSON inside a SQLite transaction.',
    defaultHasSession: true,
    supportsSessionGuard: true,
    supportsCredentialToggle: false,
  },
  {
    id: 'react',
    method: 'POST',
    path: '/post-reaction',
    shortLabel: 'POST /react · Like toggle',
    summary: 'Checks composite (user_id, post_id) reaction state and toggles like/dislike row.',
    defaultHasSession: true,
    supportsSessionGuard: true,
    supportsCredentialToggle: false,
  },
] as const;

const SESSION_COOKIE = 'session_id=7c9e6679-7425-40de-944b-e07fc1f90ae7';
const NEW_SESSION_COOKIE =
  'Set-Cookie: session_id=9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d; Path=/; Expires=+24h; HttpOnly; SameSite=Lax';

const HOME_SQL: SqlTrace = {
  source: 'Internal/query/post.go:241-272',
  params: [],
  statement: `WITH engagement AS (
  SELECT p.id AS post_id,
    COUNT(DISTINCT CASE WHEN pr.reaction_type = 'like' THEN pr.user_id END) AS likes,
    COUNT(DISTINCT c.id) AS comments
  FROM posts p
  LEFT JOIN post_reactions pr ON p.id = pr.post_id
  LEFT JOIN comments c ON p.id = c.post_id
  GROUP BY p.id
)
SELECT p.id, p.title, p.content, p.created_at, u.username, p.user_id,
  e.likes, e.comments,
  COALESCE(((e.likes * 3 + e.comments * 5) * 1.0 /
    (strftime('%s','now') - strftime('%s', p.created_at)) / 3600.0 + 2), 0) AS featured_score
FROM posts p
JOIN users u ON p.user_id = u.id
JOIN engagement e ON p.id = e.post_id
ORDER BY featured_score DESC LIMIT 4;`,
};

const LOGIN_SQL: SqlTrace = {
  source: 'Internal/query/user.go:10 & session.go:11-12',
  params: ['"hussainhht"', '"hussainhht"', '1', '1', '"9b1deb4d-3b7d-..."', '"+24h UTC"'],
  statement: `SELECT id, username, email, password, photo
FROM users WHERE email = ? OR username = ? LIMIT 1;

DELETE FROM sessions WHERE user_id = ?;

INSERT INTO sessions (user_id, session_id, expires_at)
VALUES (?, ?, ?);`,
};

const LOGIN_FAIL_SQL: SqlTrace = {
  source: 'Internal/query/user.go:10',
  params: ['"hussainhht"', '"hussainhht"'],
  statement: `SELECT id, username, email, password, photo
FROM users WHERE email = ? OR username = ? LIMIT 1;
-- bcrypt.CompareHashAndPassword fails: sessions table untouched`,
};

const CREATE_POST_SQL: SqlTrace = {
  source: 'Internal/query/post.go:12-13, 30-59',
  params: [
    '"Chroma code blocks in Go templates"',
    '\'[{"type":"text","content":"Server-side lexer setup:"},{"type":"code","content":"lx := lexers.Get(\\"go\\")"}]\'',
    '1',
    '43',
    '1 (golang)',
  ],
  statement: `BEGIN TRANSACTION;
INSERT INTO posts (title, content, user_id, created_at)
VALUES (?, ?, ?, datetime('now'));

INSERT INTO post_categories (post_id, category_id)
VALUES (?, ?);
COMMIT;`,
};

const REACT_SQL: SqlTrace = {
  source: 'Internal/query/post.go:26, 196-198',
  params: ['42', '1', '42', '1', '"like"'],
  statement: `SELECT reaction_type FROM post_reactions
WHERE post_id = ? AND user_id = ?;

INSERT INTO post_reactions (post_id, user_id, reaction_type)
VALUES (?, ?, ?);`,
};

const SESSION_CHECK_SQL: SqlTrace = {
  source: 'Internal/query/session.go:13, 32-48',
  params: ['"7c9e6679-7425-40de-944b-e07fc1f90ae7"', '1'],
  statement: `SELECT user_id FROM sessions WHERE session_id = ?;
SELECT id, username, email, password, photo FROM users WHERE id = ?;`,
};

function finalizeSteps(drafts: Omit<LifecycleStep, 'index' | 'total'>[]): LifecycleStep[] {
  const total = drafts.length;
  return drafts.map((step, index) => ({
    ...step,
    index,
    total,
  }));
}

export function getRequestPreset(id: RequestId): RequestPreset {
  const found = REQUEST_PRESETS.find((r) => r.id === id);
  if (!found) {
    throw new Error(`Unknown request preset: ${id}`);
  }
  return found;
}

export function buildLifecycleTrace(id: RequestId, options: TraceOptions = {}): LifecycleTrace {
  const preset = getRequestPreset(id);
  const hasSession = options.hasSession ?? preset.defaultHasSession;
  const validCredentials = options.validCredentials ?? true;

  if (id === 'home') {
    const sessionRows: RowTouch[] = hasSession
      ? [
          { table: 'sessions', op: 'SELECT', rows: 1, detail: 'Matched active session_id → user_id = 1' },
          { table: 'users', op: 'SELECT', rows: 1, detail: 'Loaded @hussainhht profile & avatar filename' },
        ]
      : [];
    const feedRows: RowTouch[] = [
      { table: 'categories', op: 'SELECT', rows: 8, detail: 'Loaded 8 seeded language boards for sidebar filter' },
      { table: 'posts', op: 'SELECT', rows: 8, detail: '4 featured posts (engagement decay) + 4 latest posts' },
      { table: 'post_reactions', op: 'SELECT', rows: 19, detail: 'Counted distinct like user_ids per post in CTE' },
      { table: 'comments', op: 'SELECT', rows: 7, detail: 'Counted distinct comment ids per post in CTE' },
    ];

    const steps = finalizeSteps([
      {
        stage: 'route',
        stageTitle: '01 · ServeMux route',
        sourceRef: 'Internal/api/server.go:46 & root.go:12',
        primaryNode: 'http',
        activeNodes: ['http'],
        activeEdges: [],
        narration:
          'Go net/http ServeMux on :7777 matches GET / and dispatches Server.Get_HomeHandler after rejecting non-root fallback paths.',
        codeSnippet: 'router.HandleFunc("/", server.Get_HomeHandler)\nif r.URL.Path != "/" { server.Service.HandleError(w, r, 404); return }',
        sql: null,
        rowsTouched: [],
        responseReady: false,
      },
      {
        stage: 'session',
        stageTitle: '02 · session_id cookie check',
        sourceRef: 'Internal/api/root.go:18, 57-70',
        primaryNode: 'api',
        activeNodes: hasSession ? ['http', 'api', 'query', 'db'] : ['http', 'api'],
        activeEdges: hasSession ? ['http->api', 'svc->query', 'query->db'] : ['http->api'],
        narration: hasSession
          ? 'Reads HttpOnly SameSite=Lax session_id cookie and resolves @hussainhht from SQLite sessions → users so PageData.IsLoggedIn is true.'
          : 'No session_id cookie present. Home is public, so Get_HomeHandler continues in guest mode with IsLoggedIn: false instead of redirecting.',
        codeSnippet: hasSession
          ? 'isLoggedIn = server.Service.IsValidSession(sessionIDCookie.Value)\nuser, _ = server.Service.GetUserFromSessionID(sessionIDCookie.Value)'
          : 'sessionIDCookie, _ := r.Cookie("session_id") // http.ErrNoCookie\nisLoggedIn := false // guest view allowed on GET /',
        sql: hasSession ? SESSION_CHECK_SQL : null,
        rowsTouched: sessionRows,
        responseReady: false,
      },
      {
        stage: 'handler',
        stageTitle: '03 · Internal/api handler',
        sourceRef: 'Internal/api/root.go:21-54',
        primaryNode: 'api',
        activeNodes: ['api'],
        activeEdges: ['http->api'],
        narration:
          'Get_HomeHandler parses root.html + home.html and requests categories, featured posts, and latest posts from Internal/service.',
        codeSnippet:
          'tmpl, _ := template.ParseFiles("./web/templates/root.html", "./web/templates/home.html")\nfeaturedPosts, _ := server.Service.GetFeaturedPosts()',
        sql: null,
        rowsTouched: [],
        responseReady: false,
      },
      {
        stage: 'service',
        stageTitle: '04 · Internal/service',
        sourceRef: 'Internal/service/post.go:132-137 & query/post.go:86-88',
        primaryNode: 'svc',
        activeNodes: ['svc'],
        activeEdges: ['api->svc'],
        narration:
          'Service orchestrates feed queries and unmarshals each post’s JSON block array to extract the first text block as Card.Preview.',
        codeSnippet:
          '_ = json.Unmarshal([]byte(contentJSON), &post.Content)\npost.Preview = getPostPreview(post.Content)',
        sql: null,
        rowsTouched: [],
        responseReady: false,
      },
      {
        stage: 'query',
        stageTitle: '05 · Parameterized SQLite',
        sourceRef: 'Internal/query/post.go:241-272',
        primaryNode: 'query',
        activeNodes: ['query', 'db'],
        activeEdges: ['svc->query', 'query->db'],
        narration:
          'Executes the engagement-decay CTE against forum.db, weighting likes × 3 and comments × 5 divided by post age in hours, returning the top 4.',
        codeSnippet: 'rows, err := db.Query(FeaturedPostsCTE) // LIMIT 4 + GetLatestPosts()',
        sql: HOME_SQL,
        rowsTouched: feedRows,
        responseReady: false,
      },
      {
        stage: 'template',
        stageTitle: '06 · html/template render',
        sourceRef: 'web/templates/root.html + web/templates/home.html:12-39',
        primaryNode: 'tmpl',
        activeNodes: ['tmpl'],
        activeEdges: ['api->tmpl'],
        narration: hasSession
          ? 'Executes root.html + home.html with PageData, escaping dynamic fields into retro .card window frames and rendering the authenticated sidebar.'
          : 'Executes root.html + home.html with IsLoggedIn: false, rendering retro .card window frames and Login / Register actions in the sidebar.',
        codeSnippet: '{{range .FeaturedPosts}}\n  <div class="card"><div class="titlebar">{{.Title}}</div>...</div>\n{{end}}',
        sql: null,
        rowsTouched: [],
        responseReady: false,
      },
      {
        stage: 'response',
        stageTitle: '07 · HTTP response',
        sourceRef: 'Internal/api/root.go:84',
        primaryNode: 'http',
        activeNodes: ['http'],
        activeEdges: [],
        narration:
          'Streams rendered HTML (200 OK, text/html; charset=utf-8) back through net/http with obsidian-violet root.css and home.css.',
        codeSnippet: 'HTTP/1.1 200 OK\nContent-Type: text/html; charset=utf-8',
        sql: null,
        rowsTouched: [],
        responseReady: true,
      },
    ]);

    return {
      request: preset,
      hasSession,
      validCredentials: true,
      guardTriggered: false,
      guardSummary: hasSession ? null : 'Guest mode: GET / stays public when session_id is absent (IsLoggedIn = false).',
      statusCode: 200,
      statusText: '200 OK',
      requestHeaders: [
        'GET / HTTP/1.1',
        'Host: localhost:7777',
        'Accept: text/html,application/xhtml+xml',
        hasSession ? `Cookie: ${SESSION_COOKIE}` : 'Cookie: (none — anonymous visitor)',
      ],
      responseHeaders: [
        'HTTP/1.1 200 OK',
        'Content-Type: text/html; charset=utf-8',
        'Vary: Cookie',
      ],
      featuredSql: HOME_SQL,
      totalRowsTouched: [...sessionRows, ...feedRows],
      steps,
    };
  }

  if (id === 'login') {
    if (!validCredentials) {
      const failRows: RowTouch[] = [
        { table: 'users', op: 'SELECT', rows: 1, detail: 'Fetched bcrypt hash for identifier "hussainhht"' },
      ];
      const steps = finalizeSteps([
        {
          stage: 'route',
          stageTitle: '01 · ServeMux route',
          sourceRef: 'Internal/api/server.go:105-114',
          primaryNode: 'http',
          activeNodes: ['http'],
          activeEdges: [],
          narration: 'ServeMux routes POST /login to Server.Post_LoginHandler via method switch.',
          codeSnippet: 'case http.MethodPost:\n  server.Post_LoginHandler(w, r)',
          sql: null,
          rowsTouched: [],
          responseReady: false,
        },
        {
          stage: 'session',
          stageTitle: '02 · session_id cookie check',
          sourceRef: 'Internal/api/login.go:31-36',
          primaryNode: 'api',
          activeNodes: ['http', 'api'],
          activeEdges: ['http->api'],
          narration: 'POST /login accepts unauthenticated requests; no session_id cookie is issued until bcrypt succeeds.',
          codeSnippet: '// No session cookie required on POST /login; form credentials inspected next',
          sql: null,
          rowsTouched: [],
          responseReady: false,
        },
        {
          stage: 'handler',
          stageTitle: '03 · Internal/api handler',
          sourceRef: 'Internal/api/login.go:33-41',
          primaryNode: 'api',
          activeNodes: ['api'],
          activeEdges: ['http->api'],
          narration: 'Parses URL-encoded form body for emailORUsername and password, trimming whitespace on the identifier.',
          codeSnippet: 'emailOrUsername := strings.TrimSpace(r.FormValue("emailORUsername"))\npassword := r.FormValue("password")',
          sql: null,
          rowsTouched: [],
          responseReady: false,
        },
        {
          stage: 'query',
          stageTitle: '04 · Parameterized SQLite',
          sourceRef: 'Internal/query/user.go:10, 45-64',
          primaryNode: 'query',
          activeNodes: ['query', 'db'],
          activeEdges: ['svc->query', 'query->db'],
          narration: 'Queries users by email = ? OR username = ? LIMIT 1 to load the stored bcrypt cost-10 password hash.',
          codeSnippet: 'db.QueryRow(GetUserByEmailOrUsernameQuery, id, id)',
          sql: LOGIN_FAIL_SQL,
          rowsTouched: failRows,
          responseReady: false,
        },
        {
          stage: 'service',
          stageTitle: '05 · Bcrypt guard rejects',
          sourceRef: 'Internal/service/user.go:20-23',
          primaryNode: 'svc',
          activeNodes: ['svc'],
          activeEdges: ['api->svc'],
          narration:
            'bcrypt.CompareHashAndPassword returns ErrMismatchedHashAndPassword. Guard aborts before RemoveSession or CreateSession.',
          codeSnippet: 'err = bcrypt.CompareHashAndPassword([]byte(storedPassword), []byte(password))\n// err != nil → return "", fmt.Errorf("invalid credentials")',
          sql: null,
          rowsTouched: [],
          responseReady: false,
        },
        {
          stage: 'template',
          stageTitle: '06 · html/template error view',
          sourceRef: 'Internal/api/login.go:42-46, 60-67',
          primaryNode: 'tmpl',
          activeNodes: ['tmpl'],
          activeEdges: ['api->tmpl'],
          narration:
            'Writes 401 Unauthorized and re-renders web/templates/login.html with sticky EmailOrUsername and error banner.',
          codeSnippet: 'w.WriteHeader(http.StatusUnauthorized)\nrenderLogin(w, r, "Invalid email/username or password")',
          sql: null,
          rowsTouched: [],
          responseReady: false,
        },
        {
          stage: 'response',
          stageTitle: '07 · HTTP 401 response',
          sourceRef: 'Internal/api/login.go:43-45',
          primaryNode: 'http',
          activeNodes: ['http'],
          activeEdges: [],
          narration: 'Returns 401 Unauthorized without Set-Cookie; sessions table remains untouched.',
          codeSnippet: 'HTTP/1.1 401 Unauthorized\nContent-Type: text/html; charset=utf-8',
          sql: null,
          rowsTouched: [],
          responseReady: true,
        },
      ]);

      return {
        request: preset,
        hasSession: false,
        validCredentials: false,
        guardTriggered: true,
        guardSummary: 'Guard branch: bcrypt hash mismatch returns 401 Unauthorized and skips Set-Cookie.',
        statusCode: 401,
        statusText: '401 Unauthorized',
        requestHeaders: [
          'POST /login HTTP/1.1',
          'Host: localhost:7777',
          'Content-Type: application/x-www-form-urlencoded',
          'Body: emailORUsername=hussainhht&password=wrong-password',
        ],
        responseHeaders: [
          'HTTP/1.1 401 Unauthorized',
          'Content-Type: text/html; charset=utf-8',
          '(no Set-Cookie header issued)',
        ],
        featuredSql: LOGIN_FAIL_SQL,
        totalRowsTouched: failRows,
        steps,
      };
    }

    const loginRows: RowTouch[] = [
      { table: 'users', op: 'SELECT', rows: 1, detail: 'Loaded user id = 1 and stored bcrypt hash ($2a$10$...)' },
      { table: 'sessions', op: 'DELETE', rows: 1, detail: 'Removed prior sessions for user_id = 1 (single active session)' },
      { table: 'sessions', op: 'INSERT', rows: 1, detail: 'Inserted UUID v4 session_id expiring in 24 hours' },
    ];

    const steps = finalizeSteps([
      {
        stage: 'route',
        stageTitle: '01 · ServeMux route',
        sourceRef: 'Internal/api/server.go:105-114',
        primaryNode: 'http',
        activeNodes: ['http'],
        activeEdges: [],
        narration: 'ServeMux matches /login and dispatches POST requests to Server.Post_LoginHandler.',
        codeSnippet: 'router.HandleFunc("/login", func(w, r) { /* MethodPost -> Post_LoginHandler */ })',
        sql: null,
        rowsTouched: [],
        responseReady: false,
      },
      {
        stage: 'session',
        stageTitle: '02 · session_id cookie check',
        sourceRef: 'Internal/api/login.go:14-20, 48-55',
        primaryNode: 'api',
        activeNodes: ['http', 'api'],
        activeEdges: ['http->api'],
        narration:
          'Incoming request has no active session cookie (or rotates an existing one); a fresh 24h HttpOnly cookie will be minted on authentication.',
        codeSnippet: '// Cookie policy: Path="/", HttpOnly: true, Expires: +24h, SameSite: Lax',
        sql: null,
        rowsTouched: [],
        responseReady: false,
      },
      {
        stage: 'handler',
        stageTitle: '03 · Internal/api handler',
        sourceRef: 'Internal/api/login.go:33-41',
        primaryNode: 'api',
        activeNodes: ['api'],
        activeEdges: ['http->api'],
        narration: 'Post_LoginHandler parses form values emailORUsername="hussainhht" and password, passing them to Service.LoginUser.',
        codeSnippet: 'if err := r.ParseForm(); err != nil { ... }\nnewSessionID, err := server.Service.LoginUser(emailOrUsername, password)',
        sql: null,
        rowsTouched: [],
        responseReady: false,
      },
      {
        stage: 'service',
        stageTitle: '04 · Internal/service (bcrypt + UUID)',
        sourceRef: 'Internal/service/user.go:12-36',
        primaryNode: 'svc',
        activeNodes: ['svc'],
        activeEdges: ['api->svc'],
        narration:
          'Verifies password against stored bcrypt.DefaultCost hash, invalidates prior user sessions, and generates a UUID v4 session token.',
        codeSnippet:
          'bcrypt.CompareHashAndPassword([]byte(storedPassword), []byte(password))\nnewSessionID := uuid.New().String()',
        sql: null,
        rowsTouched: [],
        responseReady: false,
      },
      {
        stage: 'query',
        stageTitle: '05 · Parameterized SQLite',
        sourceRef: 'Internal/query/user.go:10 & session.go:11-12',
        primaryNode: 'query',
        activeNodes: ['query', 'db'],
        activeEdges: ['svc->query', 'query->db'],
        narration:
          'Looks up user row via ? placeholders, deletes stale sessions for user_id = 1, and inserts the new 24-hour session record.',
        codeSnippet: 'query.RemoveSession(db, user.ID)\nquery.CreateSession(db, user.ID, newSessionID, time.Now().Add(24*time.Hour))',
        sql: LOGIN_SQL,
        rowsTouched: loginRows,
        responseReady: false,
      },
      {
        stage: 'template',
        stageTitle: '06 · Cookie & PRG redirect prep',
        sourceRef: 'Internal/api/login.go:48-56',
        primaryNode: 'tmpl',
        activeNodes: ['api', 'tmpl'],
        activeEdges: ['api->tmpl'],
        narration:
          'Skips login.html re-render and attaches Set-Cookie (HttpOnly, SameSite=Lax, 24h) before redirecting to GET / for home.html render.',
        codeSnippet: 'http.SetCookie(w, &http.Cookie{ Name: "session_id", HttpOnly: true, SameSite: http.SameSiteLaxMode, ... })',
        sql: null,
        rowsTouched: [],
        responseReady: false,
      },
      {
        stage: 'response',
        stageTitle: '07 · HTTP 303 response',
        sourceRef: 'Internal/api/login.go:56',
        primaryNode: 'http',
        activeNodes: ['http'],
        activeEdges: [],
        narration: 'Responds 303 See Other → Location: / with the new session_id cookie locked to HttpOnly and SameSite=Lax.',
        codeSnippet: 'http.Redirect(w, r, "/", http.StatusSeeOther)',
        sql: null,
        rowsTouched: [],
        responseReady: true,
      },
    ]);

    return {
      request: preset,
      hasSession,
      validCredentials: true,
      guardTriggered: false,
      guardSummary: null,
      statusCode: 303,
      statusText: '303 See Other',
      requestHeaders: [
        'POST /login HTTP/1.1',
        'Host: localhost:7777',
        'Content-Type: application/x-www-form-urlencoded',
        'Body: emailORUsername=hussainhht&password=••••••••••••',
      ],
      responseHeaders: ['HTTP/1.1 303 See Other', NEW_SESSION_COOKIE, 'Location: /'],
      featuredSql: LOGIN_SQL,
      totalRowsTouched: loginRows,
      steps,
    };
  }

  if (id === 'create-post') {
    if (!hasSession) {
      const steps = finalizeSteps([
        {
          stage: 'route',
          stageTitle: '01 · ServeMux route',
          sourceRef: 'Internal/api/server.go:120-129',
          primaryNode: 'http',
          activeNodes: ['http'],
          activeEdges: [],
          narration: 'ServeMux matches POST /create-post and enters Server.Post_CreatePostHandler.',
          codeSnippet: 'case http.MethodPost:\n  server.Post_CreatePostHandler(w, r)',
          sql: null,
          rowsTouched: [],
          responseReady: false,
        },
        {
          stage: 'session',
          stageTitle: '02 · session_id guard rejects',
          sourceRef: 'Internal/api/createPost.go:74-78',
          primaryNode: 'api',
          activeNodes: ['http', 'api'],
          activeEdges: ['http->api'],
          narration:
            'r.Cookie("session_id") is missing or expired. Guard short-circuits immediately before form parsing, TempBlocks, or SQLite.',
          codeSnippet:
            'cookie, err := r.Cookie("session_id")\nif err != nil || !server.Service.IsValidSession(cookie.Value) {\n  http.Redirect(w, r, "/login", http.StatusSeeOther); return\n}',
          sql: null,
          rowsTouched: [],
          responseReady: false,
        },
        {
          stage: 'response',
          stageTitle: '03 · Guard redirect → /login',
          sourceRef: 'Internal/api/createPost.go:76',
          primaryNode: 'http',
          activeNodes: ['http'],
          activeEdges: [],
          narration: 'Returns 303 See Other → Location: /login. Zero rows written to posts or post_categories.',
          codeSnippet: 'HTTP/1.1 303 See Other\nLocation: /login',
          sql: null,
          rowsTouched: [],
          responseReady: true,
        },
      ]);

      return {
        request: preset,
        hasSession: false,
        validCredentials: true,
        guardTriggered: true,
        guardSummary: 'Guard branch: missing/invalid session_id short-circuits POST /create-post with 303 See Other → /login.',
        statusCode: 303,
        statusText: '303 See Other → /login',
        requestHeaders: [
          'POST /create-post HTTP/1.1',
          'Host: localhost:7777',
          'Content-Type: application/x-www-form-urlencoded',
          'Cookie: (none — unauthenticated)',
          'Body: action=submit-post&title=Chroma+code+blocks&category=1',
        ],
        responseHeaders: ['HTTP/1.1 303 See Other', 'Location: /login'],
        featuredSql: CREATE_POST_SQL,
        totalRowsTouched: [],
        steps,
      };
    }

    const sessionRows: RowTouch[] = [
      { table: 'sessions', op: 'SELECT', rows: 1, detail: 'Verified active session_id → user_id = 1' },
    ];
    const postRows: RowTouch[] = [
      { table: 'categories', op: 'SELECT', rows: 1, detail: 'Validated category id = 1 (golang) exists' },
      { table: 'posts', op: 'INSERT', rows: 1, detail: 'Inserted post #43 with JSON array of text + code blocks' },
      { table: 'post_categories', op: 'INSERT', rows: 1, detail: 'Linked post_id = 43 to category_id = 1 (golang)' },
    ];

    const steps = finalizeSteps([
      {
        stage: 'route',
        stageTitle: '01 · ServeMux route',
        sourceRef: 'Internal/api/server.go:120-129',
        primaryNode: 'http',
        activeNodes: ['http'],
        activeEdges: [],
        narration: 'ServeMux routes POST /create-post to Server.Post_CreatePostHandler.',
        codeSnippet: 'router.HandleFunc("/create-post", /* POST -> server.Post_CreatePostHandler */)',
        sql: null,
        rowsTouched: [],
        responseReady: false,
      },
      {
        stage: 'session',
        stageTitle: '02 · session_id cookie check',
        sourceRef: 'Internal/api/createPost.go:74-80',
        primaryNode: 'api',
        activeNodes: ['http', 'api', 'query', 'db'],
        activeEdges: ['http->api', 'svc->query', 'query->db'],
        narration: 'Validates HttpOnly session_id cookie against SQLite sessions table and keys Server.TempBlocks[sessionID].',
        codeSnippet: 'cookie, err := r.Cookie("session_id")\nsessionID := cookie.Value // valid 24h session',
        sql: SESSION_CHECK_SQL,
        rowsTouched: sessionRows,
        responseReady: false,
      },
      {
        stage: 'handler',
        stageTitle: '03 · Internal/api handler & TempBlocks',
        sourceRef: 'Internal/api/createPost.go:152-186',
        primaryNode: 'api',
        activeNodes: ['api'],
        activeEdges: ['http->api'],
        narration:
          'Reads staged text + code blocks from Server.TempBlocks[sessionID], validates title & category IDs, and marshals blocks to JSON.',
        codeSnippet:
          'tempBlocks := server.TempBlocks[sessionID] // [{Type:"text",...}, {Type:"code",...}]\nblocksJSON, _ := json.Marshal(tempBlocks)',
        sql: null,
        rowsTouched: [],
        responseReady: false,
      },
      {
        stage: 'service',
        stageTitle: '04 · Internal/service transaction & code blocks',
        sourceRef: 'Internal/service/post.go:10-42 & playground.go:81-111',
        primaryNode: 'svc',
        activeNodes: ['svc'],
        activeEdges: ['api->svc'],
        narration:
          'Service.CreatePost validates categories, opens a SQLite transaction (DB.Begin / defer tx.Rollback), and preserves raw code formatting for view-post & Chroma.',
        codeSnippet: 'tx, err := DB.Begin()\ndefer tx.Rollback()\n_, err = query.InsertPost(tx, title, blocksJSON, categories, userID)',
        sql: null,
        rowsTouched: [],
        responseReady: false,
      },
      {
        stage: 'query',
        stageTitle: '05 · Parameterized SQLite',
        sourceRef: 'Internal/query/post.go:12-13, 30-59',
        primaryNode: 'query',
        activeNodes: ['query', 'db'],
        activeEdges: ['svc->query', 'query->db'],
        narration:
          'Inserts the JSON block payload into posts via ? placeholders, reads LastInsertId(), links post_categories, and commits.',
        codeSnippet: 'res, _ := tx.Exec(InsertPostQuery, title, content, userID)\npostID, _ := res.LastInsertId()',
        sql: CREATE_POST_SQL,
        rowsTouched: postRows,
        responseReady: false,
      },
      {
        stage: 'template',
        stageTitle: '06 · Clear TempBlocks & template target',
        sourceRef: 'Internal/api/createPost.go:194-198 & web/templates/view-post.html:29-31',
        primaryNode: 'tmpl',
        activeNodes: ['api', 'tmpl'],
        activeEdges: ['api->tmpl'],
        narration:
          'Clears Server.TempBlocks[sessionID] and redirects to / where html/template escapes text blocks and renders code blocks inside <pre class="code-string">.',
        codeSnippet: '{{range .Post.Content}}{{if eq .Type "code"}}<pre class="code-string">{{.Content}}</pre>{{end}}{{end}}',
        sql: null,
        rowsTouched: [],
        responseReady: false,
      },
      {
        stage: 'response',
        stageTitle: '07 · HTTP 303 response',
        sourceRef: 'Internal/api/createPost.go:197',
        primaryNode: 'http',
        activeNodes: ['http'],
        activeEdges: [],
        narration: 'Commits post #43 and responds 303 See Other → Location: / so refreshing never duplicates the post.',
        codeSnippet: 'http.Redirect(w, r, "/", http.StatusSeeOther)',
        sql: null,
        rowsTouched: [],
        responseReady: true,
      },
    ]);

    return {
      request: preset,
      hasSession: true,
      validCredentials: true,
      guardTriggered: false,
      guardSummary: null,
      statusCode: 303,
      statusText: '303 See Other',
      requestHeaders: [
        'POST /create-post HTTP/1.1',
        'Host: localhost:7777',
        'Content-Type: application/x-www-form-urlencoded',
        `Cookie: ${SESSION_COOKIE}`,
        'Body: action=submit-post&title=Chroma+code+blocks+in+Go+templates&category=1',
      ],
      responseHeaders: ['HTTP/1.1 303 See Other', 'Location: /'],
      featuredSql: CREATE_POST_SQL,
      totalRowsTouched: [...sessionRows, ...postRows],
      steps,
    };
  }

  // id === 'react' (POST /post-reaction)
  if (!hasSession) {
    const steps = finalizeSteps([
      {
        stage: 'route',
        stageTitle: '01 · ServeMux route',
        sourceRef: 'Internal/api/server.go:138',
        primaryNode: 'http',
        activeNodes: ['http'],
        activeEdges: [],
        narration: 'Go 1.22 method pattern "POST /post-reaction" matches and calls Server.Post_ReactionHandler.',
        codeSnippet: 'router.HandleFunc("POST /post-reaction", server.Post_ReactionHandler)',
        sql: null,
        rowsTouched: [],
        responseReady: false,
      },
      {
        stage: 'session',
        stageTitle: '02 · session_id guard rejects',
        sourceRef: 'Internal/api/postInteractions.go:18-22',
        primaryNode: 'api',
        activeNodes: ['http', 'api'],
        activeEdges: ['http->api'],
        narration:
          'GetSessionIDFromCookie fails when session_id is missing. Handler aborts before Service.PostReaction and redirects with an error query banner.',
        codeSnippet:
          'sessionID, err := server.Service.GetSessionIDFromCookie(r)\nif err != nil {\n  http.Redirect(w, r, "/post/42?error=Please+log+in+to+react", 303); return\n}',
        sql: null,
        rowsTouched: [],
        responseReady: false,
      },
      {
        stage: 'response',
        stageTitle: '03 · Guard redirect → /post/42?error=…',
        sourceRef: 'Internal/api/postInteractions.go:20',
        primaryNode: 'http',
        activeNodes: ['http'],
        activeEdges: [],
        narration:
          'Returns 303 See Other → /post/42?error=Please+log+in+to+react, rendered by view-post.html notification banner. Zero rows touched.',
        codeSnippet: 'HTTP/1.1 303 See Other\nLocation: /post/42?error=Please+log+in+to+react',
        sql: null,
        rowsTouched: [],
        responseReady: true,
      },
    ]);

    return {
      request: preset,
      hasSession: false,
      validCredentials: true,
      guardTriggered: true,
      guardSummary:
        'Guard branch: missing session_id aborts POST /post-reaction with 303 See Other → /post/42?error=Please+log+in+to+react.',
      statusCode: 303,
      statusText: '303 See Other (auth error)',
      requestHeaders: [
        'POST /post-reaction HTTP/1.1',
        'Host: localhost:7777',
        'Content-Type: application/x-www-form-urlencoded',
        'Cookie: (none — unauthenticated)',
        'Body: post_id=42&reaction_type=like',
      ],
      responseHeaders: ['HTTP/1.1 303 See Other', 'Location: /post/42?error=Please+log+in+to+react'],
      featuredSql: REACT_SQL,
      totalRowsTouched: [],
      steps,
    };
  }

  const reactSessionRows: RowTouch[] = [
    { table: 'sessions', op: 'SELECT', rows: 1, detail: 'Resolved session_id cookie → user_id = 1' },
    { table: 'users', op: 'SELECT', rows: 1, detail: 'Loaded User{ID: 1, Username: "hussainhht"}' },
  ];
  const reactQueryRows: RowTouch[] = [
    { table: 'post_reactions', op: 'SELECT', rows: 0, detail: 'Checked PRIMARY KEY (user_id=1, post_id=42): no prior reaction' },
    { table: 'post_reactions', op: 'INSERT', rows: 1, detail: "Inserted reaction_type = 'like' (CHECK IN ('like','dislike'))" },
  ];

  const steps = finalizeSteps([
    {
      stage: 'route',
      stageTitle: '01 · ServeMux route',
      sourceRef: 'Internal/api/server.go:138',
      primaryNode: 'http',
      activeNodes: ['http'],
      activeEdges: [],
      narration: 'Go 1.22 method-qualified pattern "POST /post-reaction" dispatches Server.Post_ReactionHandler.',
      codeSnippet: 'router.HandleFunc("POST /post-reaction", server.Post_ReactionHandler)',
      sql: null,
      rowsTouched: [],
      responseReady: false,
    },
    {
      stage: 'session',
      stageTitle: '02 · session_id cookie check',
      sourceRef: 'Internal/api/postInteractions.go:18-27',
      primaryNode: 'api',
      activeNodes: ['http', 'api', 'query', 'db'],
      activeEdges: ['http->api', 'svc->query', 'query->db'],
      narration: 'Extracts HttpOnly session_id cookie and resolves user.ID = 1 via SelectUserFromSession.',
      codeSnippet: 'sessionID, _ := server.Service.GetSessionIDFromCookie(r)\nuser, _ := server.Service.GetUserFromSessionID(sessionID)',
      sql: SESSION_CHECK_SQL,
      rowsTouched: reactSessionRows,
      responseReady: false,
    },
    {
      stage: 'handler',
      stageTitle: '03 · Internal/api handler',
      sourceRef: 'Internal/api/postInteractions.go:10-32',
      primaryNode: 'api',
      activeNodes: ['api'],
      activeEdges: ['http->api'],
      narration: 'Parses post_id=42 as integer and reaction_type="like", forwarding (postID, user.ID, reactionType) to Service.',
      codeSnippet: 'postID, _ := strconv.Atoi(r.FormValue("post_id"))\nreactionType := r.FormValue("reaction_type")',
      sql: null,
      rowsTouched: [],
      responseReady: false,
    },
    {
      stage: 'service',
      stageTitle: '04 · Internal/service toggle rule',
      sourceRef: 'Internal/service/post.go:109-130',
      primaryNode: 'svc',
      activeNodes: ['svc'],
      activeEdges: ['api->svc'],
      narration:
        'Validates reactionType ∈ {like, dislike}, checks existing row: same reaction deletes (toggle off), opposite updates, none inserts.',
      codeSnippet:
        'if existing != nil {\n  if existing.ReactionType == reactionType { return query.DeletePostReaction(...) }\n  return query.UpdatePostReaction(...)\n}',
      sql: null,
      rowsTouched: [],
      responseReady: false,
    },
    {
      stage: 'query',
      stageTitle: '05 · Parameterized SQLite',
      sourceRef: 'Internal/query/post.go:26, 191-210',
      primaryNode: 'query',
      activeNodes: ['query', 'db'],
      activeEdges: ['svc->query', 'query->db'],
      narration:
        'Probes post_reactions by (post_id, user_id) and inserts a new like row enforced by SQLite CHECK and composite PRIMARY KEY.',
      codeSnippet: 'db.Exec("INSERT INTO post_reactions (post_id, user_id, reaction_type) VALUES (?, ?, ?)", 42, 1, "like")',
      sql: REACT_SQL,
      rowsTouched: reactQueryRows,
      responseReady: false,
    },
    {
      stage: 'template',
      stageTitle: '06 · html/template target (view-post.html)',
      sourceRef: 'Internal/api/postInteractions.go:39 & web/templates/view-post.html:55-69',
      primaryNode: 'tmpl',
      activeNodes: ['api', 'tmpl'],
      activeEdges: ['api->tmpl'],
      narration:
        'Redirects to GET /post/42 where view-post.html marks .vp-like.active ("Unlike") and increments the rendered like count.',
      codeSnippet: '<button class="vp-btn vp-like {{if .Post.UserLiked}}active{{end}}" name="reaction_type" value="like">',
      sql: null,
      rowsTouched: [],
      responseReady: false,
    },
    {
      stage: 'response',
      stageTitle: '07 · HTTP 303 response',
      sourceRef: 'Internal/api/postInteractions.go:39',
      primaryNode: 'http',
      activeNodes: ['http'],
      activeEdges: [],
      narration: 'Responds 303 See Other → Location: /post/42 to reload the updated post card cleanly.',
      codeSnippet: 'http.Redirect(w, r, fmt.Sprintf("/post/%d", postID), http.StatusSeeOther)',
      sql: null,
      rowsTouched: [],
      responseReady: true,
    },
  ]);

  return {
    request: preset,
    hasSession: true,
    validCredentials: true,
    guardTriggered: false,
    guardSummary: null,
    statusCode: 303,
    statusText: '303 See Other',
    requestHeaders: [
      'POST /post-reaction HTTP/1.1',
      'Host: localhost:7777',
      'Content-Type: application/x-www-form-urlencoded',
      `Cookie: ${SESSION_COOKIE}`,
      'Body: post_id=42&reaction_type=like',
    ],
    responseHeaders: ['HTTP/1.1 303 See Other', 'Location: /post/42'],
    featuredSql: REACT_SQL,
    totalRowsTouched: [...reactSessionRows, ...reactQueryRows],
    steps,
  };
}

/** Clamps or steps an index cleanly within a trace's step bounds. */
export function stepIndex(trace: LifecycleTrace, current: number, delta: -1 | 1): number {
  const next = current + delta;
  if (next < 0) return 0;
  if (next >= trace.steps.length) return trace.steps.length - 1;
  return next;
}

/** Cumulative rows touched up to and including `uptoStep`. */
export function rowsTouchedThrough(trace: LifecycleTrace, uptoStep: number): RowTouch[] {
  const clamped = Math.max(0, Math.min(uptoStep, trace.steps.length - 1));
  const out: RowTouch[] = [];
  for (let i = 0; i <= clamped; i++) {
    const step = trace.steps[i];
    if (step) out.push(...step.rowsTouched);
  }
  return out;
}
