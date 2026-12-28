import type { Outcome } from '@pevno/contract/stakes';
import { OUTCOMES } from '@/lib/stakes';

/** One colour for a square of the map, wherever it is shown. */
export const LOOKS: Record<Outcome, string> = {
  known: 'bg-paper text-ink',
  illusion: 'bg-sure text-ink',
  lucky: 'bg-guess text-ink',
  gap: 'bg-felt-line/60 text-paper',
};

/** Sure on top, not sure below; right on the left, wrong on the right. */
const ORDER: Outcome[] = ['known', 'illusion', 'lucky', 'gap'];

/** With counts it is the result of a game, without them it explains the idea. */
export function KnowledgeMap({ counts }: { counts?: Record<Outcome, number> }) {
  return (
    <ul
      className={`grid overflow-hidden rounded-3xl text-left ${counts ? 'grid-cols-2' : 'sm:grid-cols-2'}`}
    >
      {ORDER.map((id) => (
        <li
          key={id}
          className={`${LOOKS[id]} ${counts ? 'p-4 sm:p-6' : 'p-6 sm:p-9'}`}
        >
          {counts && (
            <p className="font-display text-4xl font-bold tabular-nums sm:text-5xl">
              {counts[id]}
            </p>
          )}
          <h3
            className={`font-display font-semibold ${counts ? 'mt-1 sm:text-xl' : 'text-xl sm:text-2xl'}`}
          >
            {OUTCOMES[id].title}
          </h3>
          <p
            className={`mt-2 max-w-sm ${counts ? 'text-sm sm:text-base' : ''}`}
          >
            {OUTCOMES[id].text}
          </p>
        </li>
      ))}
    </ul>
  );
}
