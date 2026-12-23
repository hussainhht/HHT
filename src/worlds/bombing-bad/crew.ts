/**
 * The bots' phrasebook, copied from the game: src/client/local/chat.ts in hussainhht/bomberman-dom at 3e5f276.
 * Same patterns, same lines. Only the match half is left out, because on this page the crew never leaves the restaurant.
 */
export interface Speaker {
  id: string;
  /** Which part of the room they stand in; the game reads it from their position. */
  at: 'counter' | 'tables';
}

const names: Record<string, RegExp> = {
  jesse: /\b(?:jesse|jessie)\b|جيسي|جسي/u,
  hank: /\bhank\b|هانك/u,
  gus: /\b(?:gus|fring)\b|غاس|غوس|قاس|جاس|فرينغ/u,
};

export interface Reply<S extends Speaker = Speaker> {
  speaker: S;
  text: string;
}

export function crewReply<S extends Speaker>(text: string, bots: readonly S[], turn: number): Reply<S> | undefined {
  const words = text.toLowerCase().normalize('NFD').replace(/[\p{M}ـ]/gu, '');
  const arabic = /\p{Script=Arabic}/u.test(words);
  const speaker = bots.find((bot) => names[bot.id]?.test(words)) ?? bots[turn % bots.length];
  if (!speaker) return undefined;
  const say = (ar: string, en: string) => ({ speaker, text: arabic ? ar : en });
  const line = (lines: readonly (readonly [string, string])[]) => say(...lines[turn % lines.length]!);

  if (/السلام عليكم|سلام عليكم/u.test(words)) return say('وعليكم السلام، حيّاك!', 'Hey there!');
  if (/وينك|وينكم|وين انت|\bwhere\b/u.test(words)) {
    return speaker.at === 'counter' ? say('عند الكاونتر.', 'By the counter.') : say('قريب من الطاولات.', 'Near the tables.');
  }
  if (/قلوب|قلب|حيات|\b(lives|hearts|hp)\b/u.test(words)) return say('❤️❤️❤️', '3 lives left!');
  if (/خريط|ماب|\b(map|arena)\b/u.test(words)) return say('الخريطة؟ Super Meth Lab', 'Super Meth Lab');
  if (/شلون|شخبار|كيف حال|\bhow are you\b/u.test(words)) return say('بخير، إنت شخبارك؟', 'Doing good! You?');
  if (/هلا|مرحبا|سلام|هاي|\b(hello|hi|hey|yo)\b/u.test(words)) {
    return line([['هلا والله! شخبارك؟', "Yo! What's up?"], ['يا هلا، نورت!', 'Hey, good to see you!'], ['حياك معانا.', 'Welcome to the crew.']]);
  }
  if (/جاهز|يلا|ستارت|ابدا|\b(ready|start|go)\b/u.test(words)) return say('جاهزين، توكل على الله!', 'Ready when you are!');
  if (/هههه|\b(lol|haha+|lmao)\b|😂/u.test(words)) return say('ههههه ضحكتني 😂', 'Haha, fair 😂');
  if (/كفو|عاش|مبروك|\b(gg|nice|wp)\b/u.test(words)) return say('كفو عليك، لعبك حلو!', 'GG, well played!');
  if (/قنبل|بوم|\bbombs?\b/u.test(words)) return say('خل لك مخرج قبل ما تحطها!', 'Leave yourself a way out!');
  return line([
    ['أنا بانتظارك عند المطعم.', "I'm hanging out at the restaurant."],
    ['شنو رايك نلعب في الصحراء؟', 'How about a desert round?'],
    ['خذ راحتك، إحنا جاهزين.', "Take your time. We're ready."],
  ]);
}
