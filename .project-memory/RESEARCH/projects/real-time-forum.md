# Real-Time Forum

## 1. Identity

- VERIFIED — [hussainhht/real-time-forum](https://github.com/hussainhht/real-time-forum), public, unarchived, created and last pushed 2026-10-01. Default `main` at `1a5bb27`. Two contributors in visible history. Earliest author date 2026-06-28; current screenshot commit is dated 2026-10-01. README gives 2026-06-28–08-17 for team development.
- VERIFIED — No configured homepage. The GitHub Pages candidate returned HTTP 404 on 2026-12-07. The application requires a local or deployed Go and SQLite server.

## 2. Purpose

VERIFIED — A minimal forum lets registered users post and comment, and exchange private messages with online users. The same browser app tracks online presence and unread chat indicators as server events arrive (`README.md:23–30,66–90`).

## 3. Architecture

VERIFIED — One Go process serves the vanilla-JS hash-routed SPA, JSON API and WebSocket endpoint. SQLite stores users, sessions, posts, comments and messages. The hub tracks socket presence, sends events, serializes writes per client and protects its connection map with a mutex.

```architectureGraph
{"nodes":[{"id":"spa","label":"Vanilla JS SPA","layer":"interface"},{"id":"http","label":"Go JSON API and session cookie","layer":"application"},{"id":"db","label":"SQLite queries and migrations","layer":"storage"},{"id":"ws","label":"Authenticated WebSocket hub","layer":"transport"}],"edges":[{"from":"spa","to":"http","label":"session validation, send and page"},{"from":"http","to":"db","label":"persist and query"},{"from":"http","to":"ws","label":"push saved message or registration"},{"from":"ws","to":"spa","label":"message and presence events"}]}
```

## 4. Tech stack

VERIFIED — `go.mod` pins Go 1.25.0, Gorilla WebSocket 1.5.3, mattn/go-sqlite3 1.14.47 and x/crypto 0.53.0. SQLite driver uses cgo. Backbone is Go `net/http` and browser ES modules, CSS and DOM, without npm dependencies.

## 5. Verified features

- `backend/handlers/auth_handlers.go:20–89,90–217`: bcrypt password verification and default-cost registration hashing; random session ID, old sessions invalidated, 24-hour server expiry, `session_id` HttpOnly/SameSite=Lax cookie and logout clearing. `backend/db/queries/user_queries.go:48–116` manages durable sessions.
- `backend/ws/websocket.go:17–66` validates the same session before upgrade. `backend/ws/hub.go:20–104` registers one socket per user, closes the superseded socket, compares socket identity during unregister and serializes writes.
- `frontend/js/websocket.js:10–150`, `frontend/js/pages/home/sidepar.js:111–149`: presence snapshot from the users endpoint, events updating the DOM, unread set and reconnect after 2 s while authorized. Server offers no typing-indicator event or UI.

## 6. Contribution analysis

- VERIFIED — `git shortlog -sne --all`: 51 `hussainali7`, 19 `NawraaSayed`, 16 `nawraasayed`, 1 `nsayed`. Repo credits associate the latter aliases with public handle [@NawraaSayed](https://github.com/NawraaSayed). Author-filtered history was cross-checked against file history and blame. Merged PRs `[]`. Human co-author trailers credit both developers.
- VERIFIED — Hussain wrote the conversation query and initial messaging flow (`35395fd`, `1647b00`, `46d5147`); `git blame --line-porcelain` gives him all 114 lines of `message_queries.go`. He added the chat view in `4cf5258` and owns 241 of 285 current lines in `message.js`. His initial WebSocket endpoint and client landed in `d41b03f`.
- PARTIAL — “Wrote the messaging backend” matches queries and initial handlers. In the current handler, Hussain owns 57 lines and his teammate 85. The teammate owns all 104 lines of the current hub, and authored request limits/registration events (`a9b1b57`, `93b0be1`). Present this as a shared backend with Hussain leading chat history and the initial chat path.
- VERIFIED — Go/WebSockets SPA, two-person team, most chat UI, cursor paging, throttle and online presence at `1a5bb27`. CONFLICT — typing indicators as a shipped feature: the README lists them as future work and the current WebSocket reader just drains incoming frames.
- UNVERIFIED — AI use. No AI co-author trailers or tracked agent instruction files observed.

## 7. Engineering challenges solved

VERIFIED — The backend persists a message before pushing it and returns the saved record to its sender. Cursor pagination keeps new messages from shifting older pages. Prepending preserves scroll anchor by adding the scroll-height delta. The hub unregisters by matching the connection instance to avoid deleting a replacement (`message_handlers.go:60–85`, `message_queries.go:35–54`, `message.js:250–284`, `hub.go:39–56`).

## 8. Algorithms / logic to port

VERIFIED — `backend/handlers/zrouter.go`, `message_handlers.go:15–85,88–145`, `backend/global/structures/message.go:12–24`, `backend/ws/websocket.go:17–65`, `frontend/js/pages/home/message.js:43–109,148–173,250–284`.

- HTTP send payload `{receiver_id,content}`. Trim text, reject invalid/self/offline recipient and blank or over-500-byte content, persist, push to recipient, return HTTP 201 with `{id,sender_id,receiver_id,username,content,created_at}`.
- Push JSON envelope `{type,content}`: `user_online` and `user_offline` carry `{user_id,username}`, `new_message` carries the saved message, and `new_user_registered` carries the new user ID and username. The browser appends an active conversation event and otherwise marks the sender unread. Session cookie precedes socket registration.
- History `GET /api/messages/{otherId}?before_id=N` reads both directions, optionally `id<N`, `ORDER BY id DESC LIMIT 10`. The UI reverses the page into chronological order and tracks the oldest ID. Its scroll handler is leading-edge throttled to 200 ms and fetches when `scrollTop <= 50`.

```text
history(peer, before=0):
  page = messages for (me,peer) either way, with id<before when before != 0
  take 10 highest IDs; reverse for display; next = smallest returned ID
onScroll (leading edge, 200ms):
  if near top, no old request in flight and potentially more rows:
    fetch history(peer,oldest)
    if empty stop; else prepend and add change in scroll height to scrollTop
onNewMessage(msg):
  if active peer == sender: append msg
  else: mark sender unread
```

Synthetic event `{"type":"new_message","content":{"id":42,"sender_id":2,"receiver_id":1,"username":"sample_builder","content":"The preview is ready.","created_at":"2026-12-01T10:00:00Z"}}`. Fetch older using `before_id=42`.

## 9. Visual identity

VERIFIED — `frontend/css/variables.css:1–36`: parchment `#fbf4e4`, champagne `#feecc0`, rose `#f4b9b8`, slate blue `#556890`, muted violet `#7a6c9d`, ink `#1f2020`. Segoe UI/system sans and monospace fallback. Sidebar presence rings, pastel chat bubbles and unread badges (`frontend/css/layout.css`, `frontend/css/views/chat.css`).

## 10. Assets

VERIFIED — Reviewed repository login PNG (701,079 bytes), error screen PNG (35,556 bytes), and logo candidate `frontend/icon.svg`. The repository has no detected license. Staged images are research references. Chat and forum screenshots may depict user content and were not staged.

## 11. Screenshots

VERIFIED — Public candidate returned 404. The handoff and manifest record local capture scope. Repo screenshots depict the sign-in and documented views.

## 12. Portfolio demo opportunities

Use an in-memory conversation and event playback with synthetic users. Demonstrate arrival, an unread marker, presence and older-page loading in a two-pane UI. Simulate push events with timers and add a deterministic replay control.

## 13. Lessons learned / open questions

VERIFIED — `README.md:470–494` documents transport separation, same-user tabs replacing sockets, online-only sending, and the original client's fixed `ws://` URL. Use independent presence events for the portfolio model and describe typing as a possible extension. Confirm the asset reuse terms with the contributors.
