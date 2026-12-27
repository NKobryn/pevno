import { cleanName } from './games.service.js';

it.each([
  ['  Оля   К. ', 'Оля К.'],
  ['О\u200Bля', 'Оля'],
  ['Ann\u0000a\nB', 'Anna B'],
  ['   ', null],
  ['\u200B\u202E', null],
  ['x'.repeat(21), null],
])('turns %j into %j', (name, expected) => {
  expect(cleanName(name)).toBe(expected);
});
