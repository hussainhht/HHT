import { describe, expect, it } from 'vitest';
import {
  MAX_CLIENTS,
  adminKickSelected,
  adminSelectRoom,
  adminSelectUser,
  adminStepRoom,
  adminStepUser,
  createInitialState,
  getRoomMembers,
  openConnection,
  spawnAnonymousClient,
  submitInput,
} from './server';

describe('net-cat server simulation', () => {
  it('seeds two synthetic peers in default room with history replay and /who output', () => {
    const state = createInitialState();
    expect(state.registeredIds).toEqual(['conn-1', 'conn-2']);
    expect(state.rooms.map((r) => r.name)).toEqual(['default']);

    const peerA = state.clients['conn-1']!;
    const peerB = state.clients['conn-2']!;
    expect(peerA.name).toBe('peer_a');
    expect(peerB.name).toBe('peer_b');

    // peer_b received peer_a's prior message via DisplayRoomHistory
    const historyLines = peerB.transcript.filter((l) => l.kind === 'history');
    expect(historyLines.some((l) => l.text.includes('[peer_a]:Socket listener active on :8989.'))).toBe(true);

    // peer_b ran /who and got both room members
    const whoOut = peerB.transcript.filter((l) => l.kind === 'command').at(-1);
    expect(whoOut?.text).toBe('peer_a\npeer_b');
  });

  it('broadcasts chat messages only to members of the same room and appends to room history', () => {
    let s = createInitialState();
    // Move conn-2 into a separate room "ops"
    s = submitInput(s, 'conn-2', '/exit');
    s = openConnection(s, 'conn-2');
    s = submitInput(s, 'conn-2', 'peer_b');
    s = submitInput(s, 'conn-2', 'ops');

    expect(s.rooms.map((r) => r.name)).toEqual(['default', 'ops']);

    s = submitInput(s, 'conn-1', 'Message isolated to default');
    const inDefault = s.clients['conn-1']!.transcript.some((l) => l.text.includes('Message isolated to default'));
    const leakedToOps = s.clients['conn-2']!.transcript.some((l) => l.text.includes('Message isolated to default'));
    expect(inDefault).toBe(true);
    expect(leakedToOps).toBe(false);
  });

  it('validates usernames (charset, truncation to 15 chars, duplicate rejection)', () => {
    let s = createInitialState();
    s = submitInput(s, 'conn-2', '/exit');

    // Invalid characters close connection
    s = openConnection(s, 'conn-2');
    s = submitInput(s, 'conn-2', 'bad name!');
    expect(s.clients['conn-2']!.phase).toBe('closed');
    expect(s.clients['conn-2']!.transcript.at(-1)?.text).toContain('Invalid username');

    // Duplicate custom name closes connection
    s = openConnection(s, 'conn-2');
    s = submitInput(s, 'conn-2', 'peer_a');
    s = submitInput(s, 'conn-2', 'default');
    expect(s.clients['conn-2']!.phase).toBe('closed');
    expect(s.clients['conn-2']!.transcript.at(-1)?.text).toContain('already taken');

    // Over-long username truncates to 15 chars
    s = openConnection(s, 'conn-2');
    s = submitInput(s, 'conn-2', 'abcdefghijklmnopqrst');
    s = submitInput(s, 'conn-2', 'default');
    expect(s.clients['conn-2']!.phase).toBe('active');
    expect(s.clients['conn-2']!.name).toBe('abcdefghijklmno');
  });

  it('implements /help, /rename, /list, /quit and unknown command responses', () => {
    let s = createInitialState();

    s = submitInput(s, 'conn-1', '/help');
    expect(s.clients['conn-1']!.transcript.at(-1)?.text).toContain('/rename <newName>');

    s = submitInput(s, 'conn-1', '/rename peer_b');
    expect(s.clients['conn-1']!.transcript.at(-1)?.text).toContain("username 'peer_b' is already taken");

    s = submitInput(s, 'conn-1', '/rename node_alpha');
    expect(s.clients['conn-1']!.name).toBe('node_alpha');
    expect(s.clients['conn-2']!.transcript.at(-1)?.text).toContain('peer_a has been changed to node_alpha');

    s = submitInput(s, 'conn-1', '/list');
    expect(s.clients['conn-1']!.transcript.at(-1)?.text).toBe('node_alpha\npeer_b');

    s = submitInput(s, 'conn-1', '/ping');
    expect(s.clients['conn-1']!.transcript.at(-1)?.text).toBe('unknown command: /ping');

    s = submitInput(s, 'conn-1', '/quit');
    expect(s.clients['conn-1']!.phase).toBe('closed');
    expect(s.clients['conn-2']!.transcript.at(-1)?.text).toContain('node_alpha has left the chat.');
  });

  it('assigns Anonymous numeric suffixes and enforces the 10-client capacity cap', () => {
    let s = createInitialState(); // 2 clients active
    while (s.registeredIds.length < MAX_CLIENTS) {
      s = spawnAnonymousClient(s, 'default');
    }
    expect(s.registeredIds).toHaveLength(MAX_CLIENTS);

    const names = getRoomMembers(s, s.rooms[0]).map((c) => c.name);
    expect(names).toContain('Anonymous');
    expect(names).toContain('Anonymous_1');
    expect(names).toContain('Anonymous_7');

    // 11th client is rejected
    const beforeCount = s.registeredIds.length;
    s = spawnAnonymousClient(s, 'default');
    expect(s.registeredIds).toHaveLength(beforeCount);
    expect(s.lastNotice).toContain('Server is full');
  });

  it('supports Admin TUI room/user navigation and Ctrl+D kick', () => {
    let s = createInitialState();
    s = spawnAnonymousClient(s, 'ops');
    expect(s.rooms.map((r) => r.name)).toEqual(['default', 'ops']);

    // Switch room wrap-around
    s = adminStepRoom(s, 1);
    expect(s.admin.selectedRoomIndex).toBe(1);
    s = adminStepRoom(s, 1);
    expect(s.admin.selectedRoomIndex).toBe(0);

    // Select second user in default (peer_b) and kick
    s = adminSelectRoom(s, 0);
    s = adminStepUser(s, 1);
    expect(s.admin.selectedUserIndex).toBe(1);
    s = adminSelectUser(s, 1);
    s = adminKickSelected(s);

    expect(s.clients['conn-2']!.phase).toBe('closed');
    expect(s.clients['conn-2']!.closeReason).toBe('kicked');
    expect(s.registeredIds).not.toContain('conn-2');
    expect(s.admin.logs.at(-1)).toBe('Kicked user: peer_b from room: default');
    expect(s.clients['conn-1']!.transcript.at(-1)?.text).toContain('peer_b has left the chat.');
  });
});
