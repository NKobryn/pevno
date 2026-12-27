import { STAKES as POINTS, type StakeId } from '@pevno/contract/stakes';

/** How sure a player says they are. The bigger the claim, the bigger the risk. */
export const STAKES = [
  { id: 'guess', label: 'Вгадую', ...POINTS.guess },
  { id: 'think', label: 'Здається, так', ...POINTS.think },
  { id: 'sure', label: 'Точно знаю', ...POINTS.sure },
] satisfies { id: StakeId; label: string; right: number; wrong: number }[];

export type { StakeId };

export const OUTCOMES = {
  known: {
    title: 'Знання',
    text: 'Впевненість і правильна відповідь. На це можна спиратися.',
  },
  lucky: {
    title: 'Удача',
    text: 'Відповідь правильна, але навмання. Тему варто повторити.',
  },
  gap: {
    title: 'Прогалина',
    text: 'Помилка без зайвої впевненості. Зрозуміло, що вчити далі.',
  },
  illusion: {
    title: 'Хибна певність',
    text: 'Здавалося, що знаєш, а виявилося ні. Найцінніша знахідка гри.',
  },
} as const;

export type Outcome = keyof typeof OUTCOMES;

/** Which square of the knowledge map an answer falls into. */
export function outcomeOf(stake: StakeId, isRight: boolean): Outcome {
  if (stake === 'guess') return isRight ? 'lucky' : 'gap';
  return isRight ? 'known' : 'illusion';
}

/** 80 → "+80", -30 → "−30" with a real minus. */
export function signed(points: number): string {
  if (points === 0) return '0';
  return points > 0 ? `+${points}` : `−${-points}`;
}
