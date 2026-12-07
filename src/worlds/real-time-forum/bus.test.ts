import { describe, expect, it } from 'vitest';
import {
  closeConversation,
  createRoom,
  frameJson,
  loadOlder,
  openConversation,
  PAGE_SIZE,
  sendMessage,
  togglePresence,
  type ForumMessage,
} from './bus';

function seed(count: number): ForumMessage[] {
  return Array.from({ length: count }, (_, i) => ({
    id: i + 1,
    from: i % 2 === 0 ? 'mira' : 'tomas',
    to: i % 2 === 0 ? 'tomas' : 'mira',
    body: `message ${i + 1}`,
    at: new Date(Date.UTC(2026, 11, 1, 9, i)).toISOString(),
  }));
}

const NOW = Date.UTC(2026, 11, 7, 10, 0, 0);

describe('room start', () => {
  it('loads the newest page and leaves Tomas with unread rows', () => {
    const room = createRoom(seed(24));
    expect(room.clients.mira.messages).toHaveLength(PAGE_SIZE);
    expect(room.clients.mira.messages[0]?.id).toBe(15);
    expect(room.clients.mira.open).toBe(true);
    expect(room.clients.mira.unread).toBe(0);
    expect(room.clients.tomas.open).toBe(false);
    expect(room.clients.tomas.unread).toBe(2);
    expect(room.clients.tomas.cursor).toBe(15);
    expect(room.clients.mira.exhausted).toBe(false);
    expect(room.frames[0]?.type).toBe('connected');
  });

  it('marks short histories exhausted', () => {
    const room = createRoom(seed(3));
    expect(room.clients.mira.exhausted).toBe(true);
  });
});

describe('delivery', () => {
  it('persists the message then pushes it to both clients', () => {
    const room = createRoom(seed(24));
    const result = sendMessage(room, 'mira', '  the preview is ready  ', NOW);
    expect(result.ok).toBe(true);
    const message = result.message;
    expect(message?.id).toBe(25);
    expect(message?.body).toBe('the preview is ready');
    expect(result.room.archive.at(-1)?.id).toBe(25);
    expect(result.room.clients.mira.messages.at(-1)?.id).toBe(25);
    expect(result.room.clients.tomas.messages.at(-1)?.id).toBe(25);
    expect(result.room.frames.at(-1)?.type).toBe('new_message');
    expect(frameJson(result.room.frames.at(-1)!)).toContain('"from":"mira"');
  });

  it('increments the recipient unread badge while the pane is closed', () => {
    const room = createRoom(seed(24));
    const sent = sendMessage(room, 'mira', 'one more', NOW).room;
    expect(sent.clients.tomas.unread).toBe(3);
    const opened = openConversation(sent, 'tomas');
    expect(opened.clients.tomas.unread).toBe(0);
    expect(opened.clients.tomas.open).toBe(true);
  });

  it('closes a pane without touching its badge, then counts unread until it reopens', () => {
    const room = closeConversation(createRoom(seed(24)), 'mira');
    expect(room.clients.mira.open).toBe(false);
    expect(room.clients.mira.unread).toBe(0);
    const sent = sendMessage(room, 'tomas', 'while you were out', NOW).room;
    expect(sent.clients.mira.unread).toBe(1);
    const reopened = openConversation(sent, 'mira');
    expect(reopened.clients.mira.open).toBe(true);
    expect(reopened.clients.mira.unread).toBe(0);
  });

  it('rejects blank, oversized and offline-recipient sends without storing anything', () => {
    const room = createRoom(seed(24));
    const blank = sendMessage(room, 'mira', '   ', NOW);
    expect(blank.ok).toBe(false);
    expect(blank.room.archive).toHaveLength(24);
    expect(blank.room.frames.at(-1)?.type).toBe('rejected');

    const huge = sendMessage(room, 'mira', 'x'.repeat(501), NOW);
    expect(huge.ok).toBe(false);

    const offline = togglePresence(room, 'tomas', NOW);
    const rejected = sendMessage(offline, 'mira', 'hello?', NOW);
    expect(rejected.ok).toBe(false);
    expect(rejected.reason).toContain('offline');
    expect(rejected.room.archive).toHaveLength(24);
  });

  it('emits presence frames in both directions', () => {
    const room = createRoom(seed(24));
    const offline = togglePresence(room, 'tomas', NOW);
    expect(offline.clients.tomas.online).toBe(false);
    expect(offline.frames.at(-1)?.type).toBe('user_offline');
    const online = togglePresence(offline, 'tomas', NOW + 1);
    expect(online.frames.at(-1)?.type).toBe('user_online');
  });
});

describe('history paging', () => {
  it('returns the ten rows below the cursor and rewinds it', () => {
    const room = createRoom(seed(24));
    const first = loadOlder(room, 'mira', NOW);
    expect(first.dropped).toBe(false);
    expect(first.page).toHaveLength(PAGE_SIZE);
    expect(first.page[0]?.id).toBe(5);
    expect(first.room.clients.mira.messages[0]?.id).toBe(5);
    expect(first.room.clients.mira.cursor).toBe(5);
    expect(first.room.clients.mira.exhausted).toBe(false);
    expect(first.room.frames.at(-1)?.type).toBe('history_page');
  });

  it('reports the end once no older rows remain', () => {
    const room = createRoom(seed(24));
    const once = loadOlder(room, 'mira', NOW).room;
    const twice = loadOlder(once, 'mira', NOW + 300);
    expect(twice.page).toHaveLength(4);
    expect(twice.room.clients.mira.exhausted).toBe(true);
    const thrice = loadOlder(twice.room, 'mira', NOW + 600);
    expect(thrice.page).toHaveLength(0);
    expect(thrice.room.frames.at(-1)?.type).toBe('history_end');
  });

  it('drops a second request inside the 200 ms leading edge', () => {
    const room = createRoom(seed(24));
    const first = loadOlder(room, 'mira', NOW);
    const second = loadOlder(first.room, 'mira', NOW + 120);
    expect(second.dropped).toBe(true);
    expect(second.room.clients.mira.messages[0]?.id).toBe(5);
    expect(second.room.frames.at(-1)?.type).toBe('throttled');
    const third = loadOlder(second.room, 'mira', NOW + 200);
    expect(third.dropped).toBe(false);
  });

  it('keeps throttles per client so one pane cannot block the other', () => {
    const room = createRoom(seed(24));
    const first = loadOlder(room, 'mira', NOW);
    const other = loadOlder(first.room, 'tomas', NOW + 50);
    expect(other.dropped).toBe(false);
  });
});
