import { problemsOf } from '@pevno/contract/quiz';
import { describe, expect, it } from 'vitest';
import { emptyQuestion, questionsCount, withoutOption } from './quiz';

const question = {
  ...emptyQuestion(),
  text: '?',
  options: ['a', 'b', 'c'],
  right: 1,
};

describe('withoutOption', () => {
  it('keeps the right answer on its text', () => {
    expect(withoutOption(question, 0)).toMatchObject({
      options: ['b', 'c'],
      right: 0,
    });
    expect(withoutOption(question, 2).right).toBe(1);
    expect(withoutOption(question, 1).right).toBeNull();
  });
});

describe('problemsOf', () => {
  it('finds nothing in a finished question', () => {
    expect(problemsOf(question)).toEqual([]);
  });

  it('names what is missing', () => {
    expect(problemsOf(emptyQuestion())).toEqual([
      'no-text',
      'empty-option',
      'no-right',
    ]);
    expect(problemsOf({ ...question, options: ['Так', ' так '] })).toEqual([
      'same-options',
    ]);
  });
});

it('counts questions in Ukrainian', () => {
  expect([1, 3, 5, 11, 21].map(questionsCount)).toEqual([
    '1 питання',
    '3 питання',
    '5 питань',
    '11 питань',
    '21 питання',
  ]);
});
