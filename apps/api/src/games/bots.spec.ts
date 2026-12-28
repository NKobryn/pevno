import { LIMITS } from '@pevno/contract/quiz';
import { BOT_NAMES, botAnswer, botDelay } from './bots.js';
import { cleanName } from './games.service.js';

const question = {
  text: '',
  options: ['tempting', 'right', 'other'],
  right: 1,
  seconds: 10,
  explanation: '',
  imageId: null,
};

describe('bots', () => {
  it('give an answer that exists, in time, whatever the luck', () => {
    for (const luck of [0, 0.3, 0.6, 0.999999]) {
      const { option } = botAnswer(question, () => luck);
      expect(question.options[option]).toBeDefined();
      expect(botDelay(question, () => luck)).toBeLessThan(10_000);
    }
    expect(botAnswer(question, () => 0)).toEqual({ option: 0, stake: 'guess' });
  });

  it('have names the game accepts', () => {
    expect(BOT_NAMES.length).toBeLessThan(LIMITS.players);
    expect(BOT_NAMES.map(cleanName)).toEqual(BOT_NAMES);
  });
});
