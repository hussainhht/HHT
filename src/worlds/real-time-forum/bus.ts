/**
 * A pure, in-memory stand-in for the forum's Go WebSocket hub. The portfolio demo runs two
 * synthetic clients against this module; nothing here touches a network. Behaviour follows the
 * verified server contract in `.project-memory/RESEARCH/projects/real-time-forum.md`:
 * persist then push, cursor pages of ten, presence events, and a 200 ms leading-edge scroll
 * throttle. Typing indicators are deliberately absent (the original never shipped them).
 */

export const PAGE_SIZE = 10;
export const THROTTLE_MS = 200;
export const MAX_BODY_BYTES = 500;

export type ClientId = 'mira' | 'tomas';
export const CLIENT_IDS: readonly ClientId[] = ['mira', 'tomas'];

export interface ForumMessage {
  id: number;
  from: ClientId;
  to: ClientId;
  body: string;
  /** ISO timestamp. */
  at: string;
}

export type FrameType =
  | 'connected'
  | 'new_message'
  | 'user_online'
  | 'user_offline'
  | 'history_page'
  | 'history_end'
  | 'throttled'
  | 'rejected';

export interface Frame {
  seq: number;
  type: FrameType;
  from: string;
  to: string;
  ts: string;
  detail: string;
}

export interface ClientState {
  id: ClientId;
  name: string;
  handle: string;
  role: string;
  online: boolean;
  peer: ClientId;
  /** Whether the conversation pane (not the inbox preview) is open. */
  open: boolean;
  /** Loaded window, ascending by id. */
  messages: ForumMessage[];
  unread: number;
  /** Smallest loaded id, or null when the window is empty. */
  cursor: number | null;
  exhausted: boolean;
  lastLoadAt: number | null;
}

export interface RoomState {
  clients: Record<ClientId, ClientState>;
  archive: ForumMessage[];
  frames: Frame[];
  seq: number;
  nextId: number;
}

export interface Persona {
  name: string;
  handle: string;
  role: string;
}

export const PERSONAS: Record<ClientId, Persona> = {
  mira: { name: 'Mira Vale', handle: 'mira', role: 'Builds the chat view' },
  tomas: { name: 'Tomas Reed', handle: 'tomas', role: 'Keeps the hub honest' },
};

const iso = (now: number): string => new Date(now).toISOString();
const peerOf = (id: ClientId): ClientId => (id === 'mira' ? 'tomas' : 'mira');

function cloneClient(client: ClientState): ClientState {
  return { ...client, messages: [...client.messages] };
}

function withClients(room: RoomState, clients: Record<ClientId, ClientState>, frames: Frame[] = room.frames): RoomState {
  return { ...room, clients, frames };
}

function pushFrame(
  room: RoomState,
  type: FrameType,
  from: string,
  to: string,
  ts: string,
  detail: string,
): { room: RoomState; frame: Frame } {
  const frame: Frame = { seq: room.seq + 1, type, from, to, ts, detail };
  const frames = [...room.frames, frame].slice(-24);
  return { room: { ...room, seq: room.seq + 1, frames }, frame };
}

function windowFor(archive: readonly ForumMessage[], pair: readonly ClientId[]): ForumMessage[] {
  const inPair = archive.filter((m) => pair.includes(m.from) && pair.includes(m.to));
  return inPair.slice(-PAGE_SIZE);
}

function exhaustedFor(archive: readonly ForumMessage[], cursor: number | null): boolean {
  if (cursor === null) return true;
  return !archive.some((m) => m.id < cursor);
}

/** New room with both clients connected, Mira's pane open and Tomas holding two unread rows. */
export function createRoom(seed: readonly ForumMessage[]): RoomState {
  const archive = [...seed].sort((a, b) => a.id - b.id);
  const nextId = (archive[archive.length - 1]?.id ?? 0) + 1;
  const clients = {} as Record<ClientId, ClientState>;
  for (const id of CLIENT_IDS) {
    const messages = windowFor(archive, [id, peerOf(id)]);
    clients[id] = {
      id,
      ...PERSONAS[id],
      online: true,
      peer: peerOf(id),
      open: id === 'mira',
      messages,
      unread: id === 'mira' ? 0 : Math.min(2, Math.max(0, messages.length - 1)),
      cursor: messages[0]?.id ?? null,
      exhausted: exhaustedFor(archive, messages[0]?.id ?? null),
      lastLoadAt: null,
    };
  }
  const room: RoomState = { clients, archive, frames: [], seq: 0, nextId };
  return pushFrame(room, 'connected', 'server', 'mira', iso(Date.UTC(2026, 11, 7, 9, 0, 0)), 'socket open · one session').room;
}

/** Open or close a conversation pane. Opening clears the unread badge; closing keeps it at zero. */
export function setConversationOpen(room: RoomState, id: ClientId, open: boolean): RoomState {
  const client = room.clients[id];
  if (client.open === open && (!open || client.unread === 0)) return room;
  return withClients(room, {
    ...room.clients,
    [id]: { ...cloneClient(client), open, unread: open ? 0 : client.unread },
  });
}

/** Open (or re-focus) the peer conversation; clears its unread badge. */
export function openConversation(room: RoomState, id: ClientId): RoomState {
  return setConversationOpen(room, id, true);
}

/** Collapse the pane to its inbox preview; incoming messages then accumulate unread. */
export function closeConversation(room: RoomState, id: ClientId): RoomState {
  return setConversationOpen(room, id, false);
}

/** Toggle a client's presence and broadcast the independent event to its peer. */
export function togglePresence(room: RoomState, id: ClientId, now: number): RoomState {
  const client = room.clients[id];
  const online = !client.online;
  const updated = { ...room.clients, [id]: { ...cloneClient(client), online } };
  const type: FrameType = online ? 'user_online' : 'user_offline';
  const { room: next } = pushFrame(
    { ...room, clients: updated },
    type,
    PERSONAS[id].handle,
    PERSONAS[client.peer].handle,
    iso(now),
    online ? 'presence event · peer can send again' : 'presence event · sends are rejected while offline',
  );
  return next;
}

export type SendResult = { room: RoomState; ok: boolean; message?: ForumMessage; reason?: string };

/** Validate, persist, then push the saved record to both clients. */
export function sendMessage(room: RoomState, from: ClientId, rawBody: string, now: number): SendResult {
  const sender = room.clients[from];
  const recipient = room.clients[sender.peer];
  const body = rawBody.trim();
  const bytes = new TextEncoder().encode(body).length;

  let reason: string | null = null;
  if (body.length === 0) reason = 'blank message rejected';
  else if (bytes > MAX_BODY_BYTES) reason = `content is ${bytes} B; the limit is ${MAX_BODY_BYTES} B`;
  else if (!recipient.online) reason = `${recipient.name} is offline; the handler rejects offline recipients`;

  if (reason) {
    const { room: next } = pushFrame(
      room,
      'rejected',
      PERSONAS[from].handle,
      PERSONAS[sender.peer].handle,
      iso(now),
      reason,
    );
    return { room: next, ok: false, reason };
  }

  const message: ForumMessage = { id: room.nextId, from, to: sender.peer, body, at: iso(now) };
  const archive = [...room.archive, message];
  const clients = {} as Record<ClientId, ClientState>;
  for (const id of CLIENT_IDS) {
    const client = room.clients[id];
    const messages = [...client.messages, message];
    const unread = id === sender.peer && !client.open ? client.unread + 1 : client.unread;
    clients[id] = { ...client, messages, unread };
  }
  const { room: next } = pushFrame(
    { ...room, clients, archive, nextId: room.nextId + 1 },
    'new_message',
    PERSONAS[from].handle,
    PERSONAS[sender.peer].handle,
    iso(now),
    `persisted id ${message.id} · pushed after save`,
  );
  return { room: next, ok: true, message };
}

export type LoadResult = { room: RoomState; page: ForumMessage[]; dropped: boolean };

/**
 * Cursor page of ten below the loaded window. A fetch inside 200 ms of the previous one is dropped
 * (leading edge), exactly like the scroll handler in the original chat script.
 */
export function loadOlder(room: RoomState, id: ClientId, now: number): LoadResult {
  const client = room.clients[id];
  if (client.lastLoadAt !== null && now - client.lastLoadAt < THROTTLE_MS) {
    const { room: next } = pushFrame(
      room,
      'throttled',
      PERSONAS[id].handle,
      'server',
      iso(now),
      `dropped ${now - client.lastLoadAt} ms after the last request (leading edge ${THROTTLE_MS} ms)`,
    );
    return { room: next, page: [], dropped: true };
  }

  if (client.cursor === null || client.exhausted) {
    const { room: next } = pushFrame(room, 'history_end', PERSONAS[id].handle, 'server', iso(now), 'no rows below the cursor');
    return { room: next, page: [], dropped: false };
  }

  const before = client.cursor;
  const page = room.archive.filter((m) => m.id < before).slice(-PAGE_SIZE);
  if (page.length === 0) {
    const { room: next } = pushFrame(room, 'history_end', PERSONAS[id].handle, 'server', iso(now), 'no rows below the cursor');
    return { room: next, page: [], dropped: false };
  }

  const cursor = page[0]?.id ?? null;
  const messages = [...page, ...client.messages];
  const clients = {
    ...room.clients,
    [id]: {
      ...client,
      messages,
      cursor,
      exhausted: exhaustedFor(room.archive, cursor),
      lastLoadAt: now,
    },
  };
  const { room: next } = pushFrame(
    { ...room, clients },
    'history_page',
    PERSONAS[id].handle,
    'server',
    iso(now),
    `before_id=${before} · ${page.length} rows · next cursor ${cursor ?? 'null'}`,
  );
  return { room: next, page, dropped: false };
}

/** Compact JSON line for the frame console: type, from, to, ts. */
export function frameJson(frame: Frame): string {
  return JSON.stringify({ type: frame.type, from: frame.from, to: frame.to, ts: frame.ts });
}

export function countUnread(room: RoomState): number {
  return room.clients.mira.unread + room.clients.tomas.unread;
}
