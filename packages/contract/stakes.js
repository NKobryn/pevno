export const STAKES = {
  guess: { right: 50, wrong: 0 },
  think: { right: 80, wrong: -30 },
  sure: { right: 100, wrong: -100 },
};

export function outcomeOf(stake, isRight) {
  if (stake === 'guess') return isRight ? 'lucky' : 'gap';
  return isRight ? 'known' : 'illusion';
}
