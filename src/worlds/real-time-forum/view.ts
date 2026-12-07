/**
 * Markup helpers shared by the server render and the browser demo, so the synthetic conversation
 * looks identical before and after hydration. Strings only: no DOM, no network.
 */
import {
  frameJson,
  PERSONAS,
  type ClientId,
  type ClientState,
  type ForumMessage,
  type Frame,
} from './bus';

const ESC: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (ch) => ESC[ch] ?? ch);
}

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .map((part) => part.charAt(0))
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

export function clock(iso: string): string {
  return iso.slice(11, 16);
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const;
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

/** `Wed 2 Dec` for a stored ISO timestamp; parsed as UTC so server and browser agree. */
export function dayLabel(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return `${DAYS[date.getUTCDay()]} ${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]}`;
}

/** One stored message. `viewer` decides which side of the pane it sits on. */
export function messageHtml(message: ForumMessage, viewer: ClientId): string {
  const own = message.from === viewer;
  return `<li class="rt-msg ${own ? 'rt-msg--own' : 'rt-msg--peer'}" data-message-id="${message.id}">
    <p class="rt-msg__meta t-label">
      <span>${escapeHtml(PERSONAS[message.from].name)}</span>
      <span class="rt-msg__id">#${message.id} · ${clock(message.at)}</span>
    </p>
    <p class="rt-msg__body">${escapeHtml(message.body)}</p>
  </li>`;
}

/** All loaded rows for a client, oldest first, with a day marker whenever the date changes. */
export function messagesHtml(client: ClientState): string {
  let day = '';
  return client.messages
    .map((message) => {
      const key = message.at.slice(0, 10);
      const divider =
        key === day ? '' : `<li class="rt-day t-mono"><span>${dayLabel(message.at)}</span></li>`;
      day = key;
      return divider + messageHtml(message, client.id);
    })
    .join('');
}

export function windowLabel(client: ClientState, total: number): string {
  const first = client.messages[0];
  const last = client.messages[client.messages.length - 1];
  if (!first || !last) return 'no rows in the window';
  return `ids ${first.id}–${last.id} of ${total}`;
}

/** One line of the frame console: the event name plus the compact JSON envelope. */
export function frameItemHtml(frame: Frame): string {
  return `<li class="rt-frame rt-frame--${frame.type}">
    <span class="rt-frame__seq t-mono">${String(frame.seq).padStart(2, '0')}</span>
    <span class="rt-frame__type">${escapeHtml(frame.type)}</span>
    <code class="rt-frame__json">${escapeHtml(frameJson(frame))}</code>
  </li>`;
}

export function framesHtml(frames: readonly Frame[]): string {
  return frames.map(frameItemHtml).join('');
}

export function inboxHtml(client: ClientState): string {
  const count = client.unread;
  return `<p class="rt-inbox__count t-mono">${count} unread</p>
    <p class="rt-inbox__note">${count === 0 ? 'No new messages. This pane is closed.' : `Messages wait here until you open the conversation.`}</p>`;
}
