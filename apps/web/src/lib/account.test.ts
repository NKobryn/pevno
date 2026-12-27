import { expect, it } from 'vitest';
import { safePath } from './account';

it.each([
  ['/quizzes/1?a=b', '/quizzes/1?a=b'],
  ['//evil.com', '/quizzes'],
  ['/\\evil.com', '/quizzes'],
  ['/\t/evil.com', '/quizzes'],
  ['https://evil.com', '/quizzes'],
  [undefined, '/quizzes'],
])('sends %j to %s', (path, expected) => {
  expect(safePath(path)).toBe(expected);
});
