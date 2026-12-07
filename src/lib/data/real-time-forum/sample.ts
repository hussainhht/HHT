/**
 * Synthetic conversation for the Real-Time Forum simulation. The two people are invented; the
 * messages demonstrate cursor paging, presence and the persist-then-push order without claiming
 * any real conversation or user.
 */
import type { ForumMessage } from '@/worlds/real-time-forum/bus';

const at = (day: number, hour: number, minute: number): string =>
  new Date(Date.UTC(2026, 11, day, hour, minute, 0)).toISOString();

/** Twenty-four messages, ids 1–24, oldest first. */
export const SAMPLE_CONVERSATION: readonly ForumMessage[] = [
  { id: 1, from: 'tomas', to: 'mira', body: 'The hub keeps one socket per user now. A second tab replaces the first.', at: at(1, 9, 2) },
  { id: 2, from: 'mira', to: 'tomas', body: 'Good. The chat view can assume one live connection, then.', at: at(1, 9, 4) },
  { id: 3, from: 'tomas', to: 'mira', body: 'Unregister compares the connection instance first. An old socket cannot delete its replacement.', at: at(1, 9, 7) },
  { id: 4, from: 'mira', to: 'tomas', body: 'I will write the message query in both directions, then page it with before_id.', at: at(2, 10, 15) },
  { id: 5, from: 'tomas', to: 'mira', body: 'Page size ten? The API can return the smallest id it sent.', at: at(2, 10, 18) },
  { id: 6, from: 'mira', to: 'tomas', body: 'Ten. New messages cannot shift an older page if the cursor comes from that page.', at: at(2, 10, 21) },
  { id: 7, from: 'tomas', to: 'mira', body: 'Presence is a separate event, by the way. Do not infer it from a failed send.', at: at(3, 8, 40) },
  { id: 8, from: 'mira', to: 'tomas', body: 'Understood. The sidebar listens for user_online and user_offline.', at: at(3, 8, 43) },
  { id: 9, from: 'tomas', to: 'mira', body: 'Saved before pushed. The sender receives the stored record, not its own draft.', at: at(3, 8, 47) },
  { id: 10, from: 'mira', to: 'tomas', body: 'That makes the frame log readable: id, sender, receiver, content, created_at.', at: at(3, 8, 50) },
  { id: 11, from: 'mira', to: 'tomas', body: 'First pass at the chat view is in. Bubbles, unread dots, older-message button.', at: at(4, 11, 5) },
  { id: 12, from: 'tomas', to: 'mira', body: 'Check the scroll position when you prepend. Add the height delta to scrollTop.', at: at(4, 11, 9) },
  { id: 13, from: 'mira', to: 'tomas', body: 'Already there: scrollTop += nextHeight - previousHeight.', at: at(4, 11, 12) },
  { id: 14, from: 'tomas', to: 'mira', body: 'And throttle the scroll handler. Leading edge, 200 ms, so a flick is one request.', at: at(4, 11, 16) },
  { id: 15, from: 'mira', to: 'tomas', body: 'Fifty pixels from the top triggers it. One older request in flight at a time.', at: at(4, 11, 19) },
  { id: 16, from: 'tomas', to: 'mira', body: 'Registration events are wired. New users appear in the sidebar without a refresh.', at: at(5, 9, 30) },
  { id: 17, from: 'mira', to: 'tomas', body: 'Reconnect after two seconds while the session is still valid?', at: at(5, 9, 33) },
  { id: 18, from: 'tomas', to: 'mira', body: 'Yes. The client retries while authorised; the hub supersedes the stale socket.', at: at(5, 9, 36) },
  { id: 19, from: 'mira', to: 'tomas', body: 'The unread badge clears when the conversation opens, not when the frame arrives.', at: at(6, 14, 2) },
  { id: 20, from: 'tomas', to: 'mira', body: 'Keep it that way. A dot that clears on arrival hides the message.', at: at(6, 14, 5) },
  { id: 21, from: 'mira', to: 'tomas', body: 'Typing indicators stay out. The README lists them as future work.', at: at(6, 14, 8) },
  { id: 22, from: 'tomas', to: 'mira', body: 'Agreed. No event on the server, no UI on the client.', at: at(6, 14, 10) },
  { id: 23, from: 'tomas', to: 'mira', body: 'The older page is ready for review when you have a minute.', at: at(7, 9, 12) },
  { id: 24, from: 'tomas', to: 'mira', body: 'Also: offline recipients are rejected before anything is stored.', at: at(7, 9, 14) },
];
