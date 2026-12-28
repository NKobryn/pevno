const rules = new Intl.PluralRules('uk');

/** plural(3, ['бал', 'бали', 'балів']) → "бали". */
export function plural(
  count: number,
  [one, few, many]: [one: string, few: string, many: string],
): string {
  const rule = rules.select(Math.abs(count));
  return rule === 'one' ? one : rule === 'few' ? few : many;
}

export const playersCount = (count: number) =>
  `${count} ${plural(count, ['гравець', 'гравці', 'гравців'])}`;

export const pointsWord = (points: number) =>
  plural(points, ['бал', 'бали', 'балів']);
