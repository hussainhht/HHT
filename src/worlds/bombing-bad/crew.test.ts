import { describe, expect, it } from 'vitest';
import { crewReply } from './crew';
import { OPENERS } from './data';

const bots = [
  { id: 'jesse', at: 'counter' },
  { id: 'hank', at: 'tables' },
  { id: 'gus', at: 'tables' },
] as const;
const ask = (text: string, turn = 0) => crewReply(text, bots, turn)!;

describe('the crew’s phrasebook', () => {
  it('answers in the language it was asked in', () => {
    expect(ask('هلا شباب').text).toBe('هلا والله! شخبارك؟');
    expect(ask('hello').text).toBe("Yo! What's up?");
  });

  it('lets a name choose who answers, in either script', () => {
    expect(ask('Gus, where are you?')).toEqual({ speaker: bots[2], text: 'Near the tables.' });
    expect(ask('وينك يا جيسي')).toEqual({ speaker: bots[0], text: 'عند الكاونتر.' });
    expect(ask('hank ready?', 5).speaker.id).toBe('hank');
  });

  it('takes turns when nobody is named', () => {
    expect([0, 1, 2, 3].map((turn) => ask('ready?', turn).speaker.id)).toEqual(['jesse', 'hank', 'gus', 'jesse']);
  });

  it('reads Arabic with vowel marks and stretched letters', () => {
    expect(ask('هَلا').text).toBe('هلا والله! شخبارك؟');
    expect(ask('هـــلا').text).toBe('هلا والله! شخبارك؟');
  });

  it('has something to say to anything', () => {
    expect(ask('asdf').text).toBe("I'm hanging out at the restaurant.");
    expect(crewReply('hello', [], 0)).toBeUndefined();
  });

  it('gives every suggested line a fitting answer', () => {
    expect(OPENERS.map(({ text }) => ask(text).text)).toEqual(['هلا والله! شخبارك؟', 'Near the tables.', '❤️❤️❤️', 'Ready when you are!']);
  });
});
