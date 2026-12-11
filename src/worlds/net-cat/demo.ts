/**
 * Client-side controller for the net-cat in-browser TCP chat & Admin TUI simulation.
 * Strictly local in-memory state — opens zero network or WebSocket connections.
 */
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
  type PaneId,
  type ServerState,
} from './server';
import {
  inputPlaceholder,
  phaseLabel,
  promptPrefix,
  renderAdminLogsHtml,
  renderAdminRoomsHtml,
  renderAdminUsersHtml,
  renderTranscriptHtml,
} from './view';

export function mountNetCatDemo(root: HTMLElement): void {
  if (root.dataset.ncBound === '1') return;
  root.dataset.ncBound = '1';

  let state: ServerState = createInitialState();

  const countEl = root.querySelector<HTMLElement>('[data-nc-client-count]');
  const roomsCountEl = root.querySelector<HTMLElement>('[data-nc-room-count]');
  const noticeEl = root.querySelector<HTMLElement>('[data-nc-notice]');
  const spawnBtn = root.querySelector<HTMLButtonElement>('[data-nc-spawn]');
  const tuiEl = root.querySelector<HTMLElement>('[data-nc-tui]');
  const roomsListEl = root.querySelector<HTMLElement>('[data-nc-tui-rooms]');
  const usersListEl = root.querySelector<HTMLElement>('[data-nc-tui-users]');
  const logsListEl = root.querySelector<HTMLElement>('[data-nc-tui-logs]');
  const kickBtn = root.querySelector<HTMLButtonElement>('[data-nc-kick]');
  const prevRoomBtn = root.querySelector<HTMLButtonElement>('[data-nc-prev-room]');
  const nextRoomBtn = root.querySelector<HTMLButtonElement>('[data-nc-next-room]');
  const prevUserBtn = root.querySelector<HTMLButtonElement>('[data-nc-prev-user]');
  const nextUserBtn = root.querySelector<HTMLButtonElement>('[data-nc-next-user]');

  const paneIds: PaneId[] = ['conn-1', 'conn-2'];

  const render = () => {
    if (countEl) {
      countEl.textContent = `${state.registeredIds.length} / ${MAX_CLIENTS}`;
      countEl.dataset.full = state.registeredIds.length >= MAX_CLIENTS ? 'true' : 'false';
    }
    if (roomsCountEl) {
      roomsCountEl.textContent = String(state.rooms.length);
    }
    if (noticeEl) {
      noticeEl.textContent =
        state.lastNotice ?? 'In-memory port of handlers/*.go · no network sockets opened';
      noticeEl.classList.toggle('is-warn', Boolean(state.lastNotice?.includes('full') || state.lastNotice?.includes('Rejected')));
    }

    for (const id of paneIds) {
      const client = state.clients[id];
      const pane = root.querySelector<HTMLElement>(`[data-nc-pane="${id}"]`);
      if (!client || !pane) continue;

      pane.dataset.phase = client.phase;
      const statusEl = pane.querySelector<HTMLElement>('[data-nc-status]');
      const handleEl = pane.querySelector<HTMLElement>('[data-nc-handle]');
      const logEl = pane.querySelector<HTMLElement>('[data-nc-transcript]');
      const prefixEl = pane.querySelector<HTMLElement>('[data-nc-prompt]');
      const inputEl = pane.querySelector<HTMLInputElement>('[data-nc-input]');
      const sendBtn = pane.querySelector<HTMLButtonElement>('[data-nc-send]');
      const reconnectBtn = pane.querySelector<HTMLButtonElement>('[data-nc-reconnect]');
      const cmdBtns = pane.querySelectorAll<HTMLButtonElement>('[data-nc-cmd]');

      if (statusEl) statusEl.textContent = phaseLabel(client);
      if (handleEl) {
        handleEl.textContent = client.name || client.pendingName || 'unregistered';
      }
      if (logEl) {
        logEl.innerHTML = renderTranscriptHtml(client);
        logEl.scrollTop = logEl.scrollHeight;
      }
      if (prefixEl) prefixEl.textContent = promptPrefix(client);
      if (inputEl) {
        inputEl.disabled = client.phase === 'closed';
        inputEl.placeholder = inputPlaceholder(client);
      }
      if (sendBtn) sendBtn.disabled = client.phase === 'closed';
      if (reconnectBtn) {
        reconnectBtn.textContent = client.phase === 'closed' ? 'Reconnect' : 'Reconnect fresh';
      }
      for (const btn of cmdBtns) {
        btn.disabled = client.phase !== 'active';
      }
    }

    if (roomsListEl) roomsListEl.innerHTML = renderAdminRoomsHtml(state);
    if (usersListEl) usersListEl.innerHTML = renderAdminUsersHtml(state);
    if (logsListEl) {
      logsListEl.innerHTML = renderAdminLogsHtml(state);
      logsListEl.scrollTop = logsListEl.scrollHeight;
    }

    const activeRoom = state.rooms[state.admin.selectedRoomIndex];
    const members = getRoomMembers(state, activeRoom);
    const target = members[state.admin.selectedUserIndex];
    if (kickBtn) {
      kickBtn.disabled = !target;
      kickBtn.textContent = target ? `Kick ${target.name} (Ctrl+D)` : 'Kick selected (Ctrl+D)';
    }
  };

  // Wire client panes
  for (const id of paneIds) {
    const pane = root.querySelector<HTMLElement>(`[data-nc-pane="${id}"]`);
    if (!pane) continue;

    const form = pane.querySelector<HTMLFormElement>('[data-nc-form]');
    const input = pane.querySelector<HTMLInputElement>('[data-nc-input]');
    const reconnectBtn = pane.querySelector<HTMLButtonElement>('[data-nc-reconnect]');

    form?.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!input) return;
      const value = input.value;
      input.value = '';
      state = submitInput(state, id, value);
      render();
      if (!input.disabled) input.focus();
    });

    reconnectBtn?.addEventListener('click', () => {
      state = openConnection(state, id);
      render();
      if (input && !input.disabled) input.focus();
    });

    for (const cmdBtn of pane.querySelectorAll<HTMLButtonElement>('[data-nc-cmd]')) {
      cmdBtn.addEventListener('click', () => {
        const cmd = cmdBtn.dataset.ncCmd;
        if (!cmd) return;
        if (cmd === '/rename ') {
          if (input && !input.disabled) {
            input.value = '/rename ';
            input.focus();
          }
          return;
        }
        state = submitInput(state, id, cmd);
        render();
      });
    }
  }

  // Spawn Anonymous client (tests Anonymous_N suffixing and 10-client cap)
  spawnBtn?.addEventListener('click', () => {
    state = spawnAnonymousClient(state);
    render();
  });

  // Admin TUI delegation & keyboard support
  roomsListEl?.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-nc-room-idx]');
    if (!btn) return;
    const idx = Number(btn.dataset.ncRoomIdx);
    if (!Number.isNaN(idx)) {
      state = adminSelectRoom(state, idx);
      render();
    }
  });

  usersListEl?.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-nc-user-idx]');
    if (!btn) return;
    const idx = Number(btn.dataset.ncUserIdx);
    if (!Number.isNaN(idx)) {
      state = adminSelectUser(state, idx);
      render();
    }
  });

  prevRoomBtn?.addEventListener('click', () => {
    state = adminStepRoom(state, -1);
    render();
  });
  nextRoomBtn?.addEventListener('click', () => {
    state = adminStepRoom(state, 1);
    render();
  });
  prevUserBtn?.addEventListener('click', () => {
    state = adminStepUser(state, -1);
    render();
  });
  nextUserBtn?.addEventListener('click', () => {
    state = adminStepUser(state, 1);
    render();
  });
  kickBtn?.addEventListener('click', () => {
    state = adminKickSelected(state);
    render();
  });

  tuiEl?.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      state = adminStepRoom(state, -1);
      render();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      state = adminStepRoom(state, 1);
      render();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      state = adminStepUser(state, -1);
      render();
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      state = adminStepUser(state, 1);
      render();
    } else if (e.ctrlKey && e.key.toLowerCase() === 'd') {
      e.preventDefault();
      state = adminKickSelected(state);
      render();
    }
  });

  // Listen to DemoFrame's reset event
  root.closest('[data-demo-frame]')?.addEventListener('demo:reset', () => {
    state = createInitialState();
    render();
  });

  render();
}
