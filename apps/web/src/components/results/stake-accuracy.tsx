import type { GameReport } from '@pevno/contract';
import { STAKES } from '@/lib/stakes';
import { Chip } from '../chip';

/** How often each stake came true: do people know when they know? */
export function StakeAccuracy({ stakes }: { stakes: GameReport['stakes'] }) {
  return (
    <ul className="grid grid-cols-3 gap-3 text-center">
      {STAKES.map(({ id, label }) => {
        const { right, total } = stakes[id];
        return (
          <li key={id} className="flex flex-col items-center">
            <Chip stake={id} className="size-12" />
            <p className="mt-2 font-semibold">{label}</p>
            <p className="text-mist">
              {total === 0
                ? 'не було'
                : `правильно ${right}\u00a0з\u00a0${total}`}
            </p>
          </li>
        );
      })}
    </ul>
  );
}
