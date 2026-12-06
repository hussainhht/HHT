# Reboot Guild Hall

## 1. Identity

- VERIFIED — [hussainhht/Reboot-Guild-Hall](https://github.com/hussainhht/Reboot-Guild-Hall), public and unarchived, created 2026-09-29, last pushed 2026-09-30. Default `main` at `d5ee4a1`. One attributable human in visible history. No configured homepage, and the candidate GitHub Pages URL returned HTTP 404 on 2026-12-07.

## 2. Purpose

VERIFIED — Reboot Guild Hall reads a user's Reboot01 learning records and shows experience, skills, audits and project groups in a themed dashboard. It presents those records as character progression, quests and an XP chronicle (`README.md:43–56`).

## 3. Architecture

VERIFIED — React/Vite SPA. Login posts Basic authentication to Reboot01 and stores the returned JWT. The data hook requests the current user, then starts six bearer-authenticated GraphQL reads in parallel with that user's ID where needed. Pure helpers transform results for charts, cards and the journey.

```architectureGraph
{"nodes":[{"id":"app","label":"React login and pages","layer":"interface"},{"id":"api","label":"Reboot01 sign-in and GraphQL","layer":"external"},{"id":"data","label":"Profile hook and transforms","layer":"domain"},{"id":"charts","label":"Cards and inline SVG","layer":"presentation"}],"edges":[{"from":"app","to":"api","label":"Basic auth then bearer JWT"},{"from":"api","to":"data","label":"current user then six parallel reads"},{"from":"data","to":"charts","label":"normalized series and card values"}]}
```

## 4. Tech stack

VERIFIED — `package.json` declares React/React DOM ^19.2.8, Vite ^8.2.0, Motion ^13.1.1, Lucide React ^1.33.0 and inline SVG with plain CSS. The app uses browser Fetch and local/session storage.

## 5. Verified features

- JWT sign-in `src/services/auth.js:1–26`, `src/pages/Login.jsx:140`, `src/App.jsx:16,73`. Sign-in returns a JSON string or object with `token`. GraphQL POST body is `{query,variables}` with bearer authorization (`src/services/graphql.js:1–19`).
- Authenticated data, loading/retry and cancellation guard `src/hooks/useProfileData.js:13–99`. User, XP, skills, level, audits, both group roles and audit aggregate data are held separately.
- Overview, project journey, skills charts, personal records and chronicle in `src/pages`; tiered character art and audio controls in `src/components/cards/CharacterCard.jsx`, `src/components/audio` and `src/audio`.

## 6. Contribution analysis

- VERIFIED — `git shortlog -sne --all` gives 47 under `hussainali7` and 3 under the matching public name. Author-filtered history ties Hussain to login/user query `8d50c50`, module split `f9b6cec`, audit ratio `bfbb180`, progression `6e2d1a3`, audiovisual integration `6c51095` and documentation `d5ee4a1`. No teammate handle or merged PR found.
- VERIFIED — Reboot01 GraphQL, JWT login and custom SVG charts at `d5ee4a1`, with `8d50c50` and `bfbb180` grounding specific work. AI involvement in code is UNVERIFIED. No AI co-author trailers or agent files found. The suggestive asset filename `Background_Video_Prompt_Use_my.mp4` does not establish the generator or authorship.

## 7. Engineering challenges solved

VERIFIED — User-dependent reads start only after identifying the user and otherwise execute concurrently. The hook invalidates stale state updates across token/retry changes. Charts use their own scales, hit areas and labels without a charting dependency (`useProfileData.js:38–90`, `README.md:271–286`).

## 8. Algorithms / logic to port

VERIFIED — The following are compressed selection sets preserving the operation filters and return shapes in `src/services/graphql.js`:

| Lines | GraphQL selection and resulting shape |
|---|---|
| 22–38 | `GetCurrentUser: user { id login firstName lastName attrs auditRatio }` → first row. |
| 41–57 | `transaction(where:type="xp", order_by:createdAt asc) { amount path createdAt }` → array. |
| 60–106 | `GetAudits($userId:Int!)`: `auditsGiven:audit` by `auditorId`, `auditsReceived:audit` by `group.members.userId`; both sorted `createdAt desc`, both select `id grade createdAt group{path}`; received also selects `auditor{login}`. |
| 109–171 | `GetProjectGroups($userId:Int!)`: `captainGroups:group` by `captainId` and `path _like "%bh-module%"`, plus `memberGroups:group_user` by `userId` and same nested path filter. Group shape: `{id path captain{id login} members{user{id login firstName lastName}}}`. Membership wraps it in `group`. |
| 174–196 | `transaction(where:type _like "skill_%", order_by:amount desc) {id type amount path createdAt}` → array. |
| 199–222 | `transaction(type="level", path _like "/bahrain/bh-module/%", order_by:[createdAt desc,amount desc],limit:1) {amount path createdAt}` → first amount or zero. |
| 226–284 | `GetAuditRatio($userId:Int!)`: `user(id=$userId){id auditRatio}` and `auditUp/auditDown:transaction_aggregate` on user and `up`/`down`, selecting `aggregate{sum{amount}}`. Adapter gives `{ratio,up,down}`; ratio prefers API value, then up/down if down >0, else zero. |

VERIFIED — Visualization steps and source references:

- XP (`src/helpers/xpHelpers.js:1–35,47–90`): identify exact module project paths and checkpoint paths, filter according to the view, sort by date, then accumulate XP. The Overview and chronicle plot time linearly on x and cumulative XP on y, using Bézier control x at each adjacent midpoint and closing the fill to the baseline (`OverviewXPChart.jsx:5,55–90`, `XPProgressionChart.jsx:6,69–99`).
- Activity groups transactions into UTC month buckets, fills gaps with zero, keeps the latest 15, and scales each monthly rect by the rounded maximum. Rankings sort and take eight; each horizontal bar scales to the highest amount (`src/helpers/statsHelpers.js:42–87`, `XPActivityChart.jsx:10–39,83–98`, `XPBarChart.jsx:12–38,87–125`).
- Radar draws five SVG grid polygons and a data polygon for each skill family: `angle=-π/2+2π*i/n`, `radius=value/100*145`, point = center + radius×(cos,sin). Ring: `C=2πr`, occupied arc `C*up/(up+down)`; displayed ratio is separate. Journey positions project nodes along sine offsets and joins them with cubic paths (`RadarChart.jsx:4–48,89–143`, `AuditRatioCard.jsx:53–167`, `ProjectJourney.jsx:6–144`). `SkillsGraph.jsx` uses HTML meters.

Synthetic hook-shaped fixture (invented labels and values, no personal records):

```js
const root = "/bahrain/bh-module";
const user = {id: 1001, login: "sample_warden", firstName: "Demo", lastName: "Warden", attrs: {}, auditRatio: 1.5};
const xp = [
  {amount: 12000, path: root+"/harbor-index", createdAt:"2026-01-08T09:00:00Z"},
  {amount: 8000, path: root+"/harbor-index", createdAt:"2026-01-12T09:00:00Z"},
  {amount: 28000, path: root+"/signal-lab", createdAt:"2026-03-03T09:00:00Z"}
];
const skills = [["go",78],["js",63],["css",57],["algo",72],["front-end",62],["back-end",75]]
  .map(([kind,amount],i) => ({id:i+1,type:"skill_"+kind,amount,path:xp[2].path,createdAt:xp[2].createdAt}));
const {id,login,firstName,lastName} = user;
const captain = {id,login};
const members = [{user:{id,login,firstName,lastName}}];
const groups = {captainGroups:[{id:1,path:xp[0].path,captain,members}],memberGroups:[]};
const audit = {id:1,grade:1,createdAt:xp[2].createdAt,group:{path:xp[2].path}};
const audits = {auditsGiven:[audit],auditsReceived:[{...audit,id:2,auditor:{login:"sample_scribe"}}]};
const example = {user,xp,skills,groups,audits,level:12,auditRatio:{ratio:1.5,up:180000,down:120000}};
```

Expected: 48,000 XP, February zero, 60% ring fill.

## 9. Visual identity

VERIFIED — `src/styles/variables.css` defines `#090806` near-black, `#c6a35d` gold, `#e2c984` light gold, `#80643a` dark gold, `#eee7d8` text and violet `#9b6cff`. Cinzel and Cinzel Decorative are loaded in `src/index.css:1`. Corner brackets, diamond dividers, flame-lit media, portrait tier changes and animated chart wipes/rings establish the original look.

## 10. Assets

VERIFIED — Repository login capture `docs/screenshots/login-page.webp` is 58,030 bytes and staged as research reference. `docs/screenshots/graph-xp-progression.webp` is 50,032 bytes and shows platform records, so recreate with the fixture. `public/favicon.svg` and the 2 hero image collections have unverified provenance. Elden Ring main theme is third-party and credited to its rights holders (`README.md:506–516`). Reuse terms for portraits, videos and other audio remain unverified.

## 11. Screenshots

VERIFIED — Public deployment candidate returned 404. Staged references and local capture status are in the handoff and manifest. No authenticated production screenshot was taken.

## 12. Portfolio demo opportunities

Build a local fictional guild profile with linked XP time views, two skill radars and a clickable quest journey. Use controlled synthetic JSON, cleared artwork and the same no-library SVG geometry. Preselect example projects and allow toggling module XP and audit views without sign-in.

## 13. Lessons learned / open questions

VERIFIED — `f9b6cec` splits a 4,248-line file into modules, enabling a clean fixture boundary at the data hook. Confirm rights or recreate the backgrounds, portraits and sound. The original login service logs its sign-in response (`src/services/auth.js`); a static fixture can omit auth and that log entirely.
