// Plain JavaScript with types next to it, so there is still nothing to build.

export const LIMITS = {
  quizzes: 50,
  questions: 50,
  title: 80,
  text: 200,
  option: 80,
  explanation: 300,
  minOptions: 2,
  maxOptions: 4,
  players: 100,
  playerName: 20,
};

export const SECONDS = [10, 15, 20, 30, 45, 60, 90];

export function problemsOf({ text, options, right }) {
  const filled = options.map((option) => option.trim().toLowerCase());
  const problems = [];
  if (!text.trim()) problems.push('no-text');
  if (filled.includes('')) problems.push('empty-option');
  else if (new Set(filled).size < filled.length) problems.push('same-options');
  if (right === null) problems.push('no-right');
  return problems;
}
