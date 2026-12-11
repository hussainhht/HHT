/**
 * Deterministic in-memory port of github.com/hussainhht/net-cat (commit f43e0c3).
 * Models handlers/serverhandler.go, handlers/clientHandler.go, handlers/models.go,
 * handlers/HandleCommand.go, and handlers/guiHandler.go without opening any real sockets.
 */

export const DEFAULT_PORT = 8989;
export const MAX_CLIENTS = 10;
export const MAX_USERNAME_LEN = 15;
export const ALLOWED_USERNAME_RE = /^[A-Za-z0-9_-]+$/;

/** Exact welcome banner from handlers/clientHandler.go:13-30. */
export const CONNECTION_BANNER = [
  'Welcome to TCP-Chat!',
  '         _nnnn_',
  '        dGGGGMMb',
  '       @p~qp~~qMb',
  '       M|@||@) M|',
  '       @,----.JM|',
  '      JS^\\__/  qKL',
  '     dZP        qKRb',
  '    dZP          qKKb',
  '   fZP            SMMb',
  '   HZM            MMMM',
  '   FqM            MMMM',
  ' __| ".        |\\dS"qML',
  ' |    `.       | `\' \\Zq',
  '_)      \\.___.,|     .\'',
  '\\____   )MMMMMP|   .\'',
  '     `-\'       `--\'',
  '',
  '/help to see available commands',
].join('\n');

export type PaneId = 'conn-1' | 'conn-2';
export type ClientPhase = 'awaiting-name' | 'awaiting-room' | 'active' | 'closed';
export type LineKind = 'banner' | 'prompt' | 'server' | 'chat' | 'command' | 'error' | 'history' | 'input';

export interface TranscriptLine {
  id: number;
  kind: LineKind;
  text: string;
  timestamp?: string;
  sender?: string;
}

export interface SimMessage {
  timestamp: string;
  sender: string;
  content: string;
}

export interface SimClient {
  id: string;
  slot: PaneId | 'background';
  phase: ClientPhase;
  name: string;
  pendingName: string | null;
  roomName: string | null;
  lastActive: string;
  transcript: TranscriptLine[];
  closeReason?: string;
}

export interface SimRoom {
  name: string;
  memberIds: string[];
  history: SimMessage[];
  timeCreated: string;
}

export interface AdminState {
  selectedRoomIndex: number;
  selectedUserIndex: number;
  logs: string[];
}

export interface ServerState {
  port: number;
  clients: Record<string, SimClient>;
  /** Global active client registry mirroring handlers.Clients (guarded by ClientsMutex). */
  registeredIds: string[];
  /** Global room registry mirroring handlers.Rooms (guarded by RoomsMutex). */
  rooms: SimRoom[];
  admin: AdminState;
  /** Deterministic synthetic clock (seconds since 2025-08-15 14:20:00 UTC). */
  clockSec: number;
  nextLineId: number;
  nextBgId: number;
  /** Last capacity or admission notice for the top status strip. */
  lastNotice: string | null;
}

const BASE_EPOCH_MS = Date.UTC(2025, 7, 15, 14, 20, 0);

/** Matches Go time.Format("2006-01-02 15:04:05") deterministically. */
export function formatTimestamp(clockSec: number): string {
  const d = new Date(BASE_EPOCH_MS + clockSec * 1000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}`;
}

/** Exact Message.String() from handlers/models.go:33-38. */
export function formatMessage(msg: SimMessage): string {
  return `[${msg.timestamp}][${msg.sender}]:${msg.content}`;
}

function cloneState(state: ServerState): ServerState {
  const clients: Record<string, SimClient> = {};
  for (const [id, c] of Object.entries(state.clients)) {
    clients[id] = {
      ...c,
      transcript: c.transcript.map((l) => ({ ...l })),
    };
  }
  return {
    ...state,
    clients,
    registeredIds: [...state.registeredIds],
    rooms: state.rooms.map((r) => ({
      ...r,
      memberIds: [...r.memberIds],
      history: r.history.map((m) => ({ ...m })),
    })),
    admin: {
      ...state.admin,
      logs: [...state.admin.logs],
    },
  };
}

function tick(state: ServerState, step = 4): string {
  state.clockSec += step;
  return formatTimestamp(state.clockSec);
}

function pushLine(
  state: ServerState,
  client: SimClient,
  kind: LineKind,
  text: string,
  extra?: { timestamp?: string; sender?: string },
): void {
  const line: TranscriptLine = {
    id: state.nextLineId++,
    kind,
    text,
    ...(extra?.timestamp !== undefined ? { timestamp: extra.timestamp } : {}),
    ...(extra?.sender !== undefined ? { sender: extra.sender } : {}),
  };
  client.transcript.push(line);
  // Cap transcript length so long sessions stay crisp in the browser DOM.
  if (client.transcript.length > 80) {
    client.transcript = client.transcript.slice(-80);
  }
}

function findRoom(state: ServerState, name: string): SimRoom | undefined {
  return state.rooms.find((r) => r.name === name);
}

function getOrCreateRoom(state: ServerState, name: string, ts: string): SimRoom {
  const existing = findRoom(state, name);
  if (existing) return existing;
  const created: SimRoom = {
    name,
    memberIds: [],
    history: [],
    timeCreated: ts,
  };
  state.rooms.push(created);
  return created;
}

/** Mirrors handlers/guiHandler.go:286-303 (scans global Clients for matching room). */
export function getRoomMembers(state: ServerState, room: SimRoom | undefined): SimClient[] {
  if (!room) return [];
  const members: SimClient[] = [];
  for (const id of state.registeredIds) {
    const c = state.clients[id];
    if (c && c.roomName === room.name && c.phase === 'active') {
      members.push(c);
    }
  }
  return members;
}

/** Mirrors handlers/guiHandler.go:76-101. */
function clampAdminSelection(state: ServerState): void {
  if (state.rooms.length === 0) {
    state.admin.selectedRoomIndex = 0;
    state.admin.selectedUserIndex = 0;
    return;
  }
  if (state.admin.selectedRoomIndex < 0) state.admin.selectedRoomIndex = 0;
  if (state.admin.selectedRoomIndex >= state.rooms.length) {
    state.admin.selectedRoomIndex = state.rooms.length - 1;
  }
  const members = getRoomMembers(state, state.rooms[state.admin.selectedRoomIndex]);
  if (members.length === 0) {
    state.admin.selectedUserIndex = 0;
    return;
  }
  if (state.admin.selectedUserIndex < 0) state.admin.selectedUserIndex = 0;
  if (state.admin.selectedUserIndex >= members.length) {
    state.admin.selectedUserIndex = members.length - 1;
  }
}

function broadcastToRoom(state: ServerState, room: SimRoom, msg: SimMessage, kind: 'chat' | 'server'): void {
  // Mirrors models.go:83-98 — stores message in room.History under RoomsMutex, then sends to room.Members.
  room.history.push(msg);
  const formatted = formatMessage(msg);
  for (const memberId of room.memberIds) {
    const member = state.clients[memberId];
    if (!member || member.phase !== 'active') continue;
    pushLine(state, member, kind, formatted, { timestamp: msg.timestamp, sender: msg.sender });
  }
}

function removeFromGlobalAndRoom(state: ServerState, client: SimClient): SimRoom | undefined {
  const room = client.roomName ? findRoom(state, client.roomName) : undefined;
  if (room) {
    room.memberIds = room.memberIds.filter((id) => id !== client.id);
  }
  state.registeredIds = state.registeredIds.filter((id) => id !== client.id);
  return room;
}

function emptyServer(): ServerState {
  const ts = formatTimestamp(0);
  return {
    port: DEFAULT_PORT,
    clients: {
      'conn-1': {
        id: 'conn-1',
        slot: 'conn-1',
        phase: 'closed',
        name: '',
        pendingName: null,
        roomName: null,
        lastActive: ts,
        transcript: [],
      },
      'conn-2': {
        id: 'conn-2',
        slot: 'conn-2',
        phase: 'closed',
        name: '',
        pendingName: null,
        roomName: null,
        lastActive: ts,
        transcript: [],
      },
    },
    registeredIds: [],
    rooms: [],
    admin: {
      selectedRoomIndex: 0,
      selectedUserIndex: 0,
      logs: ['Log messages will appear here...'],
    },
    clockSec: 0,
    nextLineId: 1,
    nextBgId: 1,
    lastNotice: null,
  };
}

/**
 * Starts a TCP client connection lifecycle (handlers/clientHandler.go:36-43).
 * Checks maxClients fast-path, then sends CONNECTION_BANNER and [ENTER YOUR NAME]:.
 */
export function openConnection(prev: ServerState, connId: PaneId): ServerState {
  const state = cloneState(prev);
  const client = state.clients[connId];
  if (!client) return state;

  // If already active, close cleanly first before reopening.
  if (client.phase === 'active') {
    const closed = submitInput(state, connId, '/exit');
    return openConnection(closed, connId);
  }

  client.transcript = [];
  client.name = '';
  client.pendingName = null;
  client.roomName = null;
  delete client.closeReason;

  // Mirrors clientHandler.go:39-43
  if (state.registeredIds.length >= MAX_CLIENTS) {
    client.phase = 'closed';
    client.closeReason = 'server-full';
    pushLine(state, client, 'error', 'Server is full. Maximum 10 clients allowed.');
    state.lastNotice = 'Admission rejected: len(Clients) >= 10 (maxClients).';
    return state;
  }

  client.phase = 'awaiting-name';
  client.lastActive = tick(state, 2);
  pushLine(state, client, 'banner', CONNECTION_BANNER);
  pushLine(state, client, 'prompt', '[ENTER YOUR NAME]:');
  state.lastNotice = null;
  return state;
}

/**
 * Submits one newline-terminated input line from a client pane.
 * Executes PromptForUsername → PromptForRoom → RegisterClient + DisplayRoomHistory → read/command loop.
 */
export function submitInput(prev: ServerState, connId: string, rawLine: string): ServerState {
  const state = cloneState(prev);
  const client = state.clients[connId];
  if (!client || client.phase === 'closed') return state;

  state.lastNotice = null;

  // --- Phase 1: PromptForUsername (clientHandler.go:157-199) ---
  if (client.phase === 'awaiting-name') {
    let username = rawLine.trim();
    pushLine(state, client, 'input', `> ${username || '(enter — Anonymous)'}`);

    if (username !== '' && !ALLOWED_USERNAME_RE.test(username)) {
      pushLine(state, client, 'error', 'Invalid username. Please use letters, numbers, underscores or dashes.');
      client.phase = 'closed';
      client.closeReason = 'invalid-username';
      return state;
    }

    if (username === '') {
      username = 'Anonymous';
    }
    if (username.length > MAX_USERNAME_LEN) {
      username = username.slice(0, MAX_USERNAME_LEN);
    }

    client.pendingName = username;
    client.phase = 'awaiting-room';
    client.lastActive = tick(state, 2);
    pushLine(state, client, 'prompt', 'Enter Room:');
    return state;
  }

  // --- Phase 2: PromptForRoom + RegisterClient + DisplayRoomHistory (clientHandler.go:203-290) ---
  if (client.phase === 'awaiting-room') {
    const requestedRoomName = rawLine.trim() || 'default';
    pushLine(state, client, 'input', `> ${rawLine.trim() || '(enter — default)'}`);

    const ts = tick(state, 3);
    const room = getOrCreateRoom(state, requestedRoomName, ts);

    // RegisterClient authoritative check under ClientsMutex (clientHandler.go:245-249)
    if (state.registeredIds.length >= MAX_CLIENTS) {
      pushLine(state, client, 'error', 'Server is full. Maximum 10 clients allowed.');
      client.phase = 'closed';
      client.closeReason = 'server-full';
      state.lastNotice = 'RegisterClient rejected connection: server full (10/10).';
      return state;
    }

    // Duplicate-name policy (clientHandler.go:251-266)
    const orig = client.pendingName ?? 'Anonymous';
    let finalName = orig;
    let countName = 0;

    if (orig === 'Anonymous') {
      const taken = new Set(state.registeredIds.map((id) => state.clients[id]?.name));
      while (taken.has(finalName)) {
        countName += 1;
        finalName = `${orig}_${countName}`;
      }
    } else {
      const duplicate = state.registeredIds.some((id) => state.clients[id]?.name === finalName);
      if (duplicate) {
        pushLine(state, client, 'error', 'Username is already taken. Please choose a different name.');
        client.phase = 'closed';
        client.closeReason = 'duplicate-name';
        state.lastNotice = `Rejected duplicate custom username "${finalName}".`;
        return state;
      }
    }

    client.name = finalName;
    client.pendingName = null;
    client.roomName = room.name;
    client.phase = 'active';
    client.lastActive = ts;
    state.registeredIds.push(client.id);

    // Broadcast join to existing room members before adding newcomer, mirroring clientHandler.go:279-287.
    const joinMsg: SimMessage = {
      timestamp: ts,
      sender: 'SERVER',
      content: `${client.name} has joined the chat.`,
    };
    broadcastToRoom(state, room, joinMsg, 'server');
    room.memberIds.push(client.id);

    // DisplayRoomHistory replays stored room.History to the joining client (clientHandler.go:225-234).
    for (const hist of room.history) {
      pushLine(state, client, 'history', formatMessage(hist), {
        timestamp: hist.timestamp,
        sender: hist.sender,
      });
    }

    clampAdminSelection(state);
    return state;
  }

  // --- Phase 3: Active read/broadcast loop (clientHandler.go:86-152) ---
  const trimmed = rawLine.trim();
  if (trimmed === '') {
    return state; // Whitespace-only lines ignored (clientHandler.go:124)
  }

  const ts = tick(state, 5);
  client.lastActive = ts;

  // Slash command handling (HandleCommand.go:14-43)
  if (trimmed.startsWith('/') && trimmed !== '/') {
    const spaceIdx = trimmed.indexOf(' ');
    const cmd = (spaceIdx === -1 ? trimmed : trimmed.slice(0, spaceIdx)).toLowerCase();
    const arg = spaceIdx === -1 ? '' : trimmed.slice(spaceIdx + 1).trim();

    pushLine(state, client, 'input', trimmed);

    switch (cmd) {
      case '/help': {
        pushLine(
          state,
          client,
          'command',
          [
            'Commands:',
            '/rename <newName>     Change your username',
            '/who | /list          Show members in this room',
            '/exit                 Leave the chat',
          ].join('\n'),
        );
        return state;
      }

      case '/who':
      case '/list': {
        const room = client.roomName ? findRoom(state, client.roomName) : undefined;
        if (!room) {
          pushLine(state, client, 'command', 'You are not in a room.');
          return state;
        }
        const names = room.memberIds
          .map((id) => state.clients[id]?.name)
          .filter((n): n is string => Boolean(n));
        pushLine(state, client, 'command', names.length ? names.join('\n') : 'No members in this room.');
        return state;
      }

      case '/rename': {
        // Mirrors HandleCommand.go:84-108
        if (!arg) {
          pushLine(state, client, 'error', 'usage: /rename <newName>');
          return state;
        }
        if (client.name === arg) {
          pushLine(state, client, 'command', 'you already have that name');
          return state;
        }
        const taken = state.registeredIds.some((id) => state.clients[id]?.name === arg);
        if (taken) {
          pushLine(state, client, 'error', `username '${arg}' is already taken`);
          return state;
        }
        const oldName = client.name;
        client.name = arg;
        const room = client.roomName ? findRoom(state, client.roomName) : undefined;
        if (room) {
          broadcastToRoom(
            state,
            room,
            {
              timestamp: ts,
              sender: 'SERVER',
              content: ` ${oldName} has been changed to ${arg} and the old name was ${oldName}`,
            },
            'server',
          );
        }
        return state;
      }

      case '/exit':
      case '/quit': {
        // Mirrors HandleCommand.go:111-133
        const room = removeFromGlobalAndRoom(state, client);
        client.phase = 'closed';
        client.closeReason = 'client-exit';
        pushLine(state, client, 'server', 'Connection closed (/exit).');
        if (room) {
          broadcastToRoom(
            state,
            room,
            {
              timestamp: ts,
              sender: 'SERVER',
              content: `${client.name} has left the chat.`,
            },
            'server',
          );
        }
        clampAdminSelection(state);
        return state;
      }

      default: {
        pushLine(state, client, 'error', `unknown command: ${cmd}`);
        return state;
      }
    }
  }

  // Regular chat message broadcast to current room
  const room = client.roomName ? findRoom(state, client.roomName) : undefined;
  if (room) {
    broadcastToRoom(
      state,
      room,
      {
        timestamp: ts,
        sender: client.name,
        content: trimmed,
      },
      'chat',
    );
  }
  return state;
}

/**
 * Spawns a background Anonymous TCP client (equivalent to opening another `nc localhost 8989`
 * and pressing Enter on username) so visitors can observe Anonymous_N suffixing and the 10-client cap.
 */
export function spawnAnonymousClient(prev: ServerState, targetRoom?: string): ServerState {
  const state = cloneState(prev);

  if (state.registeredIds.length >= MAX_CLIENTS) {
    state.lastNotice = 'Server is full. Maximum 10 clients allowed. (10/10 active)';
    state.admin.logs.push('Rejected incoming connection: Server is full (10/10).');
    return state;
  }

  const bgId = `bg-${state.nextBgId++}`;
  const roomName = targetRoom ?? state.rooms[state.admin.selectedRoomIndex]?.name ?? 'default';
  const ts = tick(state, 3);
  const room = getOrCreateRoom(state, roomName, ts);

  let finalName = 'Anonymous';
  let suffix = 0;
  const taken = new Set(state.registeredIds.map((id) => state.clients[id]?.name));
  while (taken.has(finalName)) {
    suffix += 1;
    finalName = `Anonymous_${suffix}`;
  }

  const client: SimClient = {
    id: bgId,
    slot: 'background',
    phase: 'active',
    name: finalName,
    pendingName: null,
    roomName: room.name,
    lastActive: ts,
    transcript: [],
  };

  state.clients[bgId] = client;
  state.registeredIds.push(bgId);

  broadcastToRoom(
    state,
    room,
    {
      timestamp: ts,
      sender: 'SERVER',
      content: `${finalName} has joined the chat.`,
    },
    'server',
  );
  room.memberIds.push(bgId);

  state.lastNotice = `Connected ${finalName} to #${room.name} (${state.registeredIds.length}/${MAX_CLIENTS}).`;
  clampAdminSelection(state);
  return state;
}

/** Admin TUI navigation: Up / Down arrow keys (handlers/guiHandler.go:209-239). */
export function adminStepRoom(prev: ServerState, delta: -1 | 1): ServerState {
  const state = cloneState(prev);
  if (state.rooms.length === 0) {
    state.admin.logs.push('No rooms available');
    return state;
  }
  const n = state.rooms.length;
  state.admin.selectedRoomIndex = (state.admin.selectedRoomIndex + delta + n) % n;
  state.admin.selectedUserIndex = 0;
  clampAdminSelection(state);
  return state;
}

export function adminSelectRoom(prev: ServerState, index: number): ServerState {
  const state = cloneState(prev);
  if (index < 0 || index >= state.rooms.length) return state;
  state.admin.selectedRoomIndex = index;
  state.admin.selectedUserIndex = 0;
  clampAdminSelection(state);
  return state;
}

/** Admin TUI navigation: Left / Right arrow keys (handlers/guiHandler.go:241-277). */
export function adminStepUser(prev: ServerState, delta: -1 | 1): ServerState {
  const state = cloneState(prev);
  if (state.rooms.length === 0) {
    state.admin.logs.push('No rooms available');
    return state;
  }
  const members = getRoomMembers(state, state.rooms[state.admin.selectedRoomIndex]);
  if (members.length === 0) {
    state.admin.logs.push('No users in this room');
    return state;
  }
  const n = members.length;
  state.admin.selectedUserIndex = (state.admin.selectedUserIndex + delta + n) % n;
  return state;
}

export function adminSelectUser(prev: ServerState, index: number): ServerState {
  const state = cloneState(prev);
  const members = getRoomMembers(state, state.rooms[state.admin.selectedRoomIndex]);
  if (index < 0 || index >= members.length) return state;
  state.admin.selectedUserIndex = index;
  return state;
}

/**
 * Admin TUI Ctrl+D kick (handlers/guiHandler.go:307-324 + clientHandler.go:293-305).
 * Removes selected client from room & Clients, closes their connection, broadcasts leave
 * (as triggered by EOF in HandleClientConnection's read loop), and appends to the TUI log.
 */
export function adminKickSelected(prev: ServerState): ServerState {
  const state = cloneState(prev);
  if (state.rooms.length === 0) {
    state.admin.logs.push('No rooms available');
    return state;
  }
  const room = state.rooms[state.admin.selectedRoomIndex];
  const members = getRoomMembers(state, room);
  if (!room || members.length === 0 || state.admin.selectedUserIndex >= members.length) {
    state.admin.logs.push('No users to kick in this room');
    return state;
  }

  const target = members[state.admin.selectedUserIndex]!;
  const kickedName = target.name;
  const ts = tick(state, 3);

  removeFromGlobalAndRoom(state, target);
  target.phase = 'closed';
  target.closeReason = 'kicked';
  if (target.slot !== 'background') {
    pushLine(state, target, 'error', 'Connection closed by server (removed from admin TUI).');
  } else {
    delete state.clients[target.id];
  }

  // Closing conn causes reader.ReadString('\n') in HandleClientConnection to fail and announce departure.
  broadcastToRoom(
    state,
    room,
    {
      timestamp: ts,
      sender: 'SERVER',
      content: `${kickedName} has left the chat.`,
    },
    'server',
  );

  const logEntry = `Kicked user: ${kickedName} from room: ${room.name}`;
  state.admin.logs.push(logEntry);
  if (state.admin.logs.length > 40) {
    state.admin.logs = state.admin.logs.slice(-40);
  }
  state.lastNotice = logEntry;
  clampAdminSelection(state);
  return state;
}

/**
 * Deterministic initial transcript:
 *  - peer_a connects to room `default` and sends an initial message.
 *  - peer_b connects to room `default`, receives prior history via DisplayRoomHistory, and runs /who.
 */
export function createInitialState(): ServerState {
  let s = emptyServer();
  s = openConnection(s, 'conn-1');
  s = submitInput(s, 'conn-1', 'peer_a');
  s = submitInput(s, 'conn-1', ''); // defaults to "default"
  s = submitInput(s, 'conn-1', 'Socket listener active on :8989.');

  s = openConnection(s, 'conn-2');
  s = submitInput(s, 'conn-2', 'peer_b');
  s = submitInput(s, 'conn-2', 'default');
  s = submitInput(s, 'conn-2', '/who');
  return s;
}
