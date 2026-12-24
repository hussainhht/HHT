/** Words and figures for the page. Facts: .project-memory/RESEARCH/projects/bombing-bad.md */
export const GAME = 'https://hussainhht.github.io/bomberman-dom/';
export const REPO = 'https://github.com/hussainhht/bomberman-dom';
export const LOOP = '/worlds/bombing-bad/loop';
export const FILM = {
  path: '/worlds/bombing-bad/film',
  width: 1600,
  height: 1000,
  about: 'Forty-three seconds recorded from the earlier lab-and-desert browser build, no sound: the title screen, the restaurant and its chat, both arenas and the results. The bots play all four characters here, mine included.',
} as const;

/** Where everyone stands in the restaurant picture: feet and height, as a share of the picture. */
export const CREW = [
  { id: 'walter', name: 'You', frames: 6, at: 'counter', x: 44.2, y: 53.3, h: 11.4 },
  { id: 'jesse', name: 'Jesse', frames: 6, at: 'counter', x: 55.4, y: 53.3, h: 11.4 },
  { id: 'hank', name: 'Hank', frames: 1, at: 'tables', x: 44.2, y: 72, h: 11.4 },
  { id: 'gus', name: 'Gus', frames: 6, at: 'tables', x: 55.4, y: 72, h: 11.4 },
] as const;

/** Things worth saying: a greeting, a name, a catchphrase, a question, in both languages the bots know. */
export const OPENERS = [
  { text: 'هلا شباب', lang: 'ar' },
  { text: 'Gus, where are you?', lang: 'en' },
  { text: 'Better Call Saul?', lang: 'en' },
  { text: 'جيسي، كم باقي لك قلوب؟', lang: 'ar' },
] as const;

/** All eight playable characters and their Bad Blood signature moves (src/shared/abilities.ts at 9fa793d). */
export const ROSTER = [
  {
    id: 'walter',
    name: 'Walter White',
    short: 'Walter',
    abilityId: 'remote_reaction',
    ability: 'Remote Reaction',
    cooldown: '12s',
    limit: null,
    summary: 'Plant a bomb with a six-second fuse, then press again to set it off early.',
    counter: 'Its red light gives it away. Any other blast sets it off too.',
  },
  {
    id: 'jesse',
    name: 'Jesse',
    short: 'Jesse',
    abilityId: 'full_send',
    ability: 'Full Send',
    cooldown: '12s',
    limit: null,
    summary: 'Sprint 40% faster for two and a half seconds.',
    counter: 'Bombs still block the way. Close the corridor before the sprint starts.',
  },
  {
    id: 'mike',
    name: 'Mike',
    short: 'Mike',
    abilityId: 'quiet_cleanup',
    ability: 'Quiet Cleanup',
    cooldown: '14s',
    limit: null,
    summary: 'Take the nearest bomb within 2.5 tiles off the board before it blows.',
    counter: 'It removes one bomb. Bring two.',
  },
  {
    id: 'hank',
    name: 'Hank',
    short: 'Hank',
    abilityId: 'search_warrant',
    ability: 'Search Warrant',
    cooldown: '16s',
    limit: null,
    summary: 'Reveal what nearby crates hide, and break open the closest upgrade.',
    counter: 'Everyone sees the markers. Get there first.',
  },
  {
    id: 'gus',
    name: 'Gus Fring',
    short: 'Gus',
    abilityId: 'house_special',
    ability: 'House Special',
    cooldown: '09s',
    limit: null,
    summary: 'Leave a fake bomb for three seconds. It blocks the lane, then ends in smoke.',
    counter: 'The bomb count on the player card doesn’t change for a fake.',
  },
  {
    id: 'saul',
    name: 'Saul Goodman',
    short: 'Saul',
    abilityId: 'fine_print',
    ability: 'Fine Print',
    cooldown: '18s',
    limit: '3 uses',
    summary: 'Call in the upgrade you need most; it drops up to three tiles ahead after 1.5 s.',
    counter: 'Anyone can grab it, and any blast burns it.',
  },
  {
    id: 'tuco',
    name: 'Tuco Salamanca',
    short: 'Tuco',
    abilityId: 'blowout',
    ability: 'Blowout',
    cooldown: '14s',
    limit: null,
    summary: 'The next bomb within six seconds reaches two tiles further and burns through a crate.',
    counter: 'The red glow lasts until the bomb is down. Back away in time.',
  },
  {
    id: 'skyler',
    name: 'Skyler White',
    short: 'Skyler',
    abilityId: 'frozen_assets',
    ability: 'Frozen Assets',
    cooldown: '13s',
    limit: null,
    summary: 'Slow the nearest opponent within four tiles to 60% speed for 2.5 seconds.',
    counter: 'Stay four tiles out. A hit grants six seconds of immunity.',
  },
] as const;

/** All seven arenas offered in the pre-match map vote (src/shared/constants.ts at 9fa793d). */
export const ARENAS = [
  { id: 'super_meth_lab', name: 'Super Meth Lab', note: 'Underground steel pillars and industrial corridors.', kind: 'original' },
  { id: 'desert_rv', name: 'Desert with Cooking RV', note: 'Sun-baked canyon sand and sandstone cover.', kind: 'original' },
  { id: 'car_wash', name: 'A1A Car Wash', note: 'Soapy concrete wash bays and stacked gear.', kind: 'added' },
  { id: 'junkyard', name: "Old Joe's Junkyard", note: 'Crushed car cubes and oil-stained salvage alleys.', kind: 'added' },
  { id: 'night_freight', name: 'Midnight Freight', note: 'A moonlit rail yard with a circling tanker train.', kind: 'vector' },
  { id: 'cash_storage', name: 'The Money Stash', note: 'A storage unit paved with banded cash.', kind: 'vector' },
  { id: 'laundry', name: 'The Laundry', note: 'Spotless tiles, rising steam and yellow suits on a moving rail.', kind: 'vector' },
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
  { href: `${REPO}/blob/main/docs/product/GAME_MODES.md`, label: 'Modes, abilities & ranking' },
  { href: `${REPO}/blob/main/docs/technical/ARCHITECTURE.md`, label: 'Architecture' },
  { href: `${REPO}/blob/main/docs/product/GAME_RULES.md`, label: 'The full rules' },
] as const;

export const SHOTS = [
  { id: 'modes', title: 'Two modes.', caption: 'Classic keeps the original rules. Bad Blood gives each character a signature move on a cooldown.', alt: 'The mode selection screen offering Classic and Bad Blood rule cards' },
  { id: 'chat', title: 'The restaurant.', caption: 'Pick your character, bot level and rules while you talk in Arabic or English.', alt: 'The restaurant lobby with four characters, Bad Blood selected in the top bar, and open Arabic and English chat' },
  { id: 'vote', title: 'Map vote.', caption: 'Three arenas are drawn at random from seven; players vote during the ten-second countdown.', alt: 'Map voting overlay showing Desert with Cooking RV, The Money Stash, and A1A Car Wash with live vote counts' },
  { id: 'freight', title: 'Midnight Freight.', caption: 'One of three original arenas drawn in vector code, here in Bad Blood mode with Saul’s Fine Print on cooldown.', alt: 'Midnight Freight rail-yard arena with four players, explosions, pickups, and the Fine Print ability cooldown at the bottom' },
  { id: 'desert', title: 'The desert.', caption: 'The same rules on sand. Hank has just been hit, so nothing can hurt him for a second and a half.', alt: 'The desert arena with red rock walls and wooden crates, flames along three corridors, and Hank marked as protected' },
  { id: 'results', title: 'Victory and ranking.', caption: 'Each winner gets a short spotlight scene before the server-ranked standings, with replay and rematch one click away.', alt: 'Post-match ranking screen with Tuco on the winner podium and survival, crate and power-up stats for all four players' },
] as const;
