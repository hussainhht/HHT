/**
 * Client behaviour for the two-pane forum simulation. Holds the in-memory room from `bus.ts` and
 * redraws the panes, unread badges and frame console. All protocol decisions live in the bus;
 * this file only maps state to the DOM.
 */
import {
  closeConversation,
  createRoom,
  loadOlder,
  openConversation,
  sendMessage,
  togglePresence,
  CLIENT_IDS,
  THROTTLE_MS,
  type ClientId,
  type RoomState,
} from './bus';
import { framesHtml, messagesHtml, windowLabel } from './view';
import { SAMPLE_CONVERSATION } from '@/lib/data/real-time-forum/sample';

function freshRoom(): RoomState {
  // Both panes start open so the demo reads as a conversation; closing one demonstrates unread.
  return openConversation(createRoom(SAMPLE_CONVERSATION), 'tomas');
}

type Pane = {
  article: HTMLElement;
  presence: HTMLButtonElement;
  presenceLabel: HTMLElement;
  toggle: HTMLButtonElement;
  unread: HTMLElement;
  inboxCount: HTMLElement;
  inboxNote: HTMLElement;
  openButton: HTMLButtonElement;
  messages: HTMLOListElement;
  older: HTMLButtonElement;
  olderLabel: HTMLElement;
  window: HTMLElement;
  throttle: HTMLElement;
  form: HTMLFormElement;
  input: HTMLInputElement;
  note: HTMLElement;
};

export function initForum(): void {
  const root = document.querySelector<HTMLElement>('[data-rt-demo]');
  if (!root) return;
  if (root.dataset.ready === '1') return;

  const panes = new Map<ClientId, Pane>();
  for (const id of CLIENT_IDS) {
    const article = root.querySelector<HTMLElement>(`[data-rt-client="${id}"]`);
    if (!article) return;
    const q = <T extends Element>(selector: string): T | null => article.querySelector<T>(selector);
    const presence = q<HTMLButtonElement>('[data-rt-presence]');
    const presenceLabel = q<HTMLElement>('[data-rt-presence-label]');
    const toggle = q<HTMLButtonElement>('[data-rt-toggle]');
    const unread = q<HTMLElement>('[data-rt-unread]');
    const inboxCount = q<HTMLElement>('[data-rt-inbox-count]');
    const inboxNote = q<HTMLElement>('[data-rt-inbox-note]');
    const openButton = q<HTMLButtonElement>('[data-rt-open]');
    const messages = q<HTMLOListElement>('[data-rt-messages]');
    const older = q<HTMLButtonElement>('[data-rt-older]');
    const olderLabel = q<HTMLElement>('[data-rt-older-label]');
    const windowEl = q<HTMLElement>('[data-rt-window]');
    const throttle = q<HTMLElement>('[data-rt-throttle]');
    const form = q<HTMLFormElement>('[data-rt-form]');
    const input = q<HTMLInputElement>('[data-rt-input]');
    const note = q<HTMLElement>('[data-rt-note]');
    if (
      !presence || !presenceLabel || !toggle || !unread || !inboxCount || !inboxNote || !openButton ||
      !messages || !older || !olderLabel || !windowEl || !throttle || !form || !input || !note
    ) {
      return;
    }
    panes.set(id, {
      article, presence, presenceLabel, toggle, unread, inboxCount, inboxNote, openButton,
      messages, older, olderLabel, window: windowEl, throttle, form, input, note,
    });
  }

  const logList = root.querySelector<HTMLOListElement>('[data-rt-frames]');
  const seqEl = root.querySelector<HTMLElement>('[data-rt-seq]');
  const clearButton = root.querySelector<HTMLButtonElement>('[data-rt-clear]');
  if (!logList || !seqEl || !clearButton) return;

  root.dataset.ready = '1';
  const frame = root.closest<HTMLElement>('[data-demo-frame]');
  let room = freshRoom();
  let clearedAt = 0;

  const setThrottle = (pane: Pane, text: string, hot = false): void => {
    pane.throttle.textContent = text;
    pane.throttle.classList.toggle('is-hot', hot);
  };

  const renderPane = (id: ClientId): void => {
    const pane = panes.get(id);
    if (!pane) return;
    const client = room.clients[id];
    const peer = room.clients[client.peer];

    pane.article.dataset.open = client.open ? 'true' : 'false';
    pane.article.dataset.online = client.online ? 'true' : 'false';

    pane.presence.setAttribute('aria-pressed', client.online ? 'true' : 'false');
    pane.presence.setAttribute('aria-label', `Set ${client.name} ${client.online ? 'offline' : 'online'}`);
    pane.presenceLabel.textContent = client.online ? 'Online' : 'Offline';

    pane.toggle.textContent = client.open ? 'Close pane' : 'Open pane';
    pane.toggle.setAttribute('aria-label', `${client.open ? 'Close' : 'Open'} ${client.name}'s conversation pane`);

    pane.unread.textContent = `${client.unread} unread`;
    pane.unread.hidden = client.unread === 0;

    pane.inboxCount.textContent = `${client.unread} unread`;
    pane.inboxNote.textContent = client.unread === 0
      ? 'No new messages. This pane is closed.'
      : 'Messages wait here until you open the conversation.';

    // Replacing innerHTML resets scroll; keep a reader who is following the tail pinned to it.
    const wasAtTail =
      pane.messages.scrollTop + pane.messages.clientHeight >= pane.messages.scrollHeight - 4;
    const previousTop = pane.messages.scrollTop;
    pane.messages.innerHTML = messagesHtml(client);
    if (wasAtTail) {
      pane.messages.scrollTop = pane.messages.scrollHeight;
    } else {
      pane.messages.scrollTop = Math.min(previousTop, pane.messages.scrollHeight - pane.messages.clientHeight);
    }
    pane.older.disabled = client.exhausted;
    pane.olderLabel.textContent = client.exhausted ? 'Start of history' : 'Load older · 10 per page';
    pane.window.textContent = windowLabel(client, room.archive.length);

    pane.note.textContent = peer.online
      ? `${client.messages.length} rows loaded · ${client.exhausted ? 'history start reached' : `cursor before_id=${client.cursor}`}`
      : `${peer.name} is offline · sends are rejected before storage`;
    pane.note.classList.toggle('is-warn', !peer.online);
  };

  const renderLog = (): void => {
    const visible = room.frames.filter((f) => f.seq > clearedAt);
    logList.innerHTML = visible.length > 0
      ? framesHtml(visible)
      : '<li class="rt-frame rt-frame--empty t-mono">Log cleared · the next event appears here.</li>';
    seqEl.textContent = `${room.seq} frames`;
    logList.scrollTop = logList.scrollHeight;
  };

  const render = (): void => {
    for (const id of CLIENT_IDS) renderPane(id);
    renderLog();
  };

  for (const id of CLIENT_IDS) {
    const pane = panes.get(id);
    if (!pane) continue;

    pane.presence.addEventListener('click', () => {
      room = togglePresence(room, id, Date.now());
      render();
    });

    const setOpen = (open: boolean): void => {
      room = open ? openConversation(room, id) : closeConversation(room, id);
      render();
      if (open) pane.messages.scrollTop = pane.messages.scrollHeight;
    };
    pane.toggle.addEventListener('click', () => setOpen(!room.clients[id].open));
    pane.openButton.addEventListener('click', () => setOpen(true));

    pane.older.addEventListener('click', () => {
      const previousHeight = pane.messages.scrollHeight;
      const previousTop = pane.messages.scrollTop;
      const lastSeq = room.seq;
      const result = loadOlder(room, id, Date.now());
      room = result.room;
      const event = room.frames.find((f) => f.seq > lastSeq);
      if (result.dropped) {
        setThrottle(pane, `Dropped · ${event?.detail ?? `${THROTTLE_MS} ms leading edge`}`, true);
      } else if (result.page.length > 0) {
        setThrottle(pane, `Page loaded · ${event?.detail ?? `${result.page.length} rows`}`, false);
      } else {
        setThrottle(pane, `History end · ${event?.detail ?? 'no rows below the cursor'}`, false);
      }
      render();
      // Keep the reader on the row they were looking at: add the new height above the viewport.
      if (result.page.length > 0) {
        pane.messages.scrollTop = previousTop + (pane.messages.scrollHeight - previousHeight);
      }
    });

    pane.form.addEventListener('submit', (event) => {
      event.preventDefault();
      const body = pane.input.value;
      const result = sendMessage(room, id, body, Date.now());
      room = result.room;
      if (result.ok) {
        pane.input.value = '';
        setThrottle(pane, `Saved id ${result.message?.id} · pushed after the write`, false);
      }
      render();
      // `render` rewrites the note from room state, so the rejection reason lands after it.
      if (!result.ok) {
        pane.note.textContent = result.reason ?? 'Message rejected';
        pane.note.classList.add('is-warn');
        setThrottle(pane, result.reason ?? 'Message rejected', true);
      }
      pane.input.focus();
    });
  }

  clearButton.addEventListener('click', () => {
    clearedAt = room.seq;
    renderLog();
  });

  frame?.addEventListener('demo:reset', () => {
    room = freshRoom();
    clearedAt = 0;
    for (const [id, pane] of panes) {
      setThrottle(pane, `Leading edge · ${THROTTLE_MS} ms`);
      if (id === 'tomas') pane.input.value = '';
    }
    render();
    for (const pane of panes.values()) pane.messages.scrollTop = pane.messages.scrollHeight;
  });

  render();
  for (const pane of panes.values()) {
    setThrottle(pane, `Leading edge · ${THROTTLE_MS} ms`);
    pane.messages.scrollTop = pane.messages.scrollHeight;
  }
}
