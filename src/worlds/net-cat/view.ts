/**
 * Pure HTML render helpers shared between SSR (World.astro) and client updates (demo.ts)
 * so the static no-JS view and the hydrated simulation render identical semantics.
 */
import type { ServerState, SimClient, TranscriptLine } from './server';
import { getRoomMembers } from './server';

export function escapeHtml(s: string): string {
  return s
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function renderLineHtml(line: TranscriptLine): string {
  const escaped = escapeHtml(line.text);
  if (line.kind === 'banner') {
    return `<div class="nc-line nc-line--banner"><pre class="nc-banner">${escaped}</pre></div>`;
  }
  if (line.kind === 'command') {
    return `<div class="nc-line nc-line--command"><pre class="nc-pre">${escaped}</pre></div>`;
  }
  if (line.kind === 'history') {
    return `<div class="nc-line nc-line--history"><span class="nc-line__tag" aria-label="Replayed history">HIST</span><span>${escaped}</span></div>`;
  }
  return `<div class="nc-line nc-line--${line.kind}">${escaped}</div>`;
}

export function renderTranscriptHtml(client: SimClient): string {
  if (client.transcript.length === 0) {
    return '<div class="nc-line nc-line--prompt">Socket closed. Choose Reconnect to open a new simulated TCP session.</div>';
  }
  return client.transcript.map(renderLineHtml).join('');
}

export function phaseLabel(client: SimClient): string {
  switch (client.phase) {
    case 'awaiting-name':
      return 'Handshake · name';
    case 'awaiting-room':
      return 'Handshake · room';
    case 'active':
      return `Active · #${client.roomName ?? 'default'}`;
    case 'closed':
      return client.closeReason === 'kicked'
        ? 'Closed · kicked'
        : client.closeReason === 'server-full'
          ? 'Rejected · full'
          : 'Disconnected';
  }
}

export function inputPlaceholder(client: SimClient): string {
  switch (client.phase) {
    case 'awaiting-name':
      return 'Enter username (blank = Anonymous)…';
    case 'awaiting-room':
      return 'Enter room name (blank = default)…';
    case 'active':
      return 'Message room or run /help, /who, /rename, /exit…';
    case 'closed':
      return 'Connection closed — click Reconnect';
  }
}

export function promptPrefix(client: SimClient): string {
  switch (client.phase) {
    case 'awaiting-name':
      return '[ENTER YOUR NAME]:';
    case 'awaiting-room':
      return 'Enter Room:';
    case 'active':
      return `[${client.name}]:`;
    case 'closed':
      return '[CLOSED]';
  }
}

export function renderAdminRoomsHtml(state: ServerState): string {
  if (state.rooms.length === 0) {
    return '<li class="nc-tui__empty">(no rooms)</li>';
  }
  return state.rooms
    .map((room, i) => {
      const selected = i === state.admin.selectedRoomIndex;
      const count = getRoomMembers(state, room).length;
      return `<li class="nc-tui__item"><button type="button" class="nc-tui__row${selected ? ' is-selected' : ''}" data-nc-room-idx="${i}" aria-pressed="${selected ? 'true' : 'false'}"><span class="nc-tui__cursor" aria-hidden="true">${selected ? '▸' : ' '}</span><span class="nc-tui__name">${escapeHtml(room.name)}</span><span class="nc-tui__meta">${count} · ${room.history.length} msg</span></button></li>`;
    })
    .join('');
}

export function renderAdminUsersHtml(state: ServerState): string {
  const room = state.rooms[state.admin.selectedRoomIndex];
  const members = getRoomMembers(state, room);
  if (!room || members.length === 0) {
    return '<li class="nc-tui__empty">(no users)</li>';
  }
  return members
    .map((member, i) => {
      const selected = i === state.admin.selectedUserIndex;
      const tag = member.slot === 'conn-1' ? 'C1' : member.slot === 'conn-2' ? 'C2' : 'BG';
      return `<li class="nc-tui__item"><button type="button" class="nc-tui__row${selected ? ' is-selected' : ''}" data-nc-user-idx="${i}" aria-pressed="${selected ? 'true' : 'false'}"><span class="nc-tui__cursor" aria-hidden="true">${selected ? '▸' : ' '}</span><span class="nc-tui__name">${escapeHtml(member.name)}</span><span class="nc-tui__meta">${tag}</span></button></li>`;
    })
    .join('');
}

export function renderAdminLogsHtml(state: ServerState): string {
  return state.admin.logs
    .map((entry, idx) => `<div class="nc-tui__log-line${idx === 0 ? ' is-muted' : ''}">${escapeHtml(entry)}</div>`)
    .join('');
}
