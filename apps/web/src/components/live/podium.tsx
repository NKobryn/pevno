import type { Standing } from '@pevno/contract';
import { signed } from '@/lib/stakes';

/** The winner in the middle, and appears last. */
const SPOTS = [
  { order: 'order-2', delay: 1.7 },
  { order: 'order-1', delay: 0.9 },
  { order: 'order-3', delay: 0.2 },
];
/** Players with equal points share a place, so they stand equally high. */
const STEPS: Record<number, string> = {
  1: 'h-44 bg-accent text-ink sm:h-60',
  2: 'h-32 bg-paper text-ink sm:h-44',
  3: 'h-22 bg-felt-line/60 text-paper sm:h-30',
};

/** When the winner is on the podium, in seconds. */
export const PODIUM_TIME = 2.2;

export function Podium({ standings }: { standings: Standing[] }) {
  return (
    <ol className="mx-auto flex max-w-3xl items-end justify-center gap-2 overflow-hidden sm:gap-4">
      {standings.slice(0, 3).map(({ id, name, points, place }, i) => (
        <li
          key={id}
          className={`max-w-56 min-w-0 flex-1 animate-rise text-center ${SPOTS[i].order}`}
          style={{ animationDelay: `${SPOTS[i].delay}s` }}
        >
          <p className="line-clamp-2 text-lg leading-tight font-semibold wrap-anywhere sm:text-2xl">
            {name}
          </p>
          <p className="mt-1 mb-3 font-display text-mist tabular-nums sm:text-lg">
            {signed(points)}
          </p>
          <div className={`rounded-t-2xl pt-4 ${STEPS[place]}`}>
            <span className="font-display text-5xl font-bold sm:text-7xl">
              {place}
            </span>
            <span className="sr-only"> місце</span>
          </div>
        </li>
      ))}
    </ol>
  );
}
