/** Words and figures for the page. Facts: .project-memory/RESEARCH/projects/bombing-bad.md */
export const GAME = 'https://hussainhht.github.io/bomberman-dom/';
export const REPO = 'https://github.com/hussainhht/bomberman-dom';
export const LOOP = '/worlds/bombing-bad/loop';
export const FILM = {
  path: '/worlds/bombing-bad/film',
  width: 1600,
  height: 1000,
  about: 'Forty-three seconds of the browser version, no sound: the title screen, the restaurant and its chat, both arenas and the results. The bots play all four characters here, mine included.',
} as const;

/** Where everyone stands in the restaurant picture: feet and height, as a share of the picture. */
export const CREW = [
  { id: 'walter', name: 'You', frames: 6, at: 'counter', x: 44.2, y: 53.3, h: 10.5 },
  { id: 'jesse', name: 'Jesse', frames: 6, at: 'counter', x: 55.4, y: 53.3, h: 10.5 },
  { id: 'hank', name: 'Hank', frames: 1, at: 'tables', x: 44.2, y: 72, h: 10.5 },
  { id: 'gus', name: 'Gus', frames: 6, at: 'tables', x: 55.4, y: 72, h: 10.5 },
] as const;

/** Things worth saying: a greeting, a name, a question, in both languages the bots know. */
export const OPENERS = [
  { text: 'هلا شباب', lang: 'ar' },
  { text: 'Gus, where are you?', lang: 'en' },
  { text: 'جيسي، كم باقي لك قلوب؟', lang: 'ar' },
  { text: 'Ready?', lang: 'en' },
] as const;

export const JOURNEY: readonly { title: string; body: string; wire?: string }[] = [
  { title: 'You press Space', body: 'Your browser asks for a bomb, once. If it asked again after a hiccup, you could end up standing next to two.', wire: 'player:bomb' },
  { title: 'The server checks', body: 'Who you are comes from your connection, never from the message. Repeats and anything with the wrong shape stop here.', wire: 'requestId, matchId' },
  { title: 'The rules decide', body: 'Are you alive? Do you have a bomb left? Is the tile free? If so, the fuse starts: three seconds.', wire: 'explodeAtMs = now + 3000' },
  { title: 'One answer goes out', body: 'Everyone gets the same picture of the match, at once when something explodes. It is numbered, so a late one can’t undo a newer one.', wire: 'game:update, seq' },
  { title: 'Four browsers draw it', body: 'The same flames on the same tiles, each one an element on the page.' },
];

export const STACK = 'TypeScript on both sides, Node.js and WebSockets for the server, and Rel3c, a small framework by Bader, for everything on screen.';

export const LINKS = [
  { href: REPO, label: 'GitHub repository' },
  { href: `${REPO}/blob/main/docs/technical/ARCHITECTURE.md`, label: 'Architecture' },
  { href: `${REPO}/blob/main/docs/product/GAME_RULES.md`, label: 'The full rules' },
] as const;

export const SHOTS = [
  { id: 'lab', title: 'The lab.', caption: 'A chain reaction: one bomb’s flame sets off the next.', alt: 'The lab arena with flames crossing several corridors and players running between crates' },
  { id: 'desert', title: 'The desert.', caption: 'The same rules on sand. Hank has just been hit, so nothing can hurt him for a second and a half.', alt: 'The desert arena with red rock walls and wooden crates, flames along three corridors, and Hank marked as protected' },
  { id: 'chat', title: 'The restaurant.', caption: 'Chat works in Arabic and English, before the match and during it.', alt: 'The restaurant lobby with four characters and an open chat in Arabic and English' },
  { id: 'results', title: 'The results.', caption: 'Play again with the same crew, or watch the whole match back.', alt: 'The results screen with the final standings and buttons to play again or watch the replay' },
] as const;
