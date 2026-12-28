import type { HostState } from '@pevno/contract';
import { Check } from 'lucide-react';
import { STAKES, type StakeId } from '@/lib/stakes';
import { Chip } from '../chip';
import { StandingsTable } from './standings-table';

const COLORS: Record<StakeId, string> = {
  guess: 'bg-guess',
  think: 'bg-think',
  sure: 'bg-sure',
};

const TOP = 5;

/** The right answer, and how sure people were of every option. */
export function HostReveal({
  state: { index, total, question, right, explanation, votes, standings },
  onNext,
}: {
  state: Extract<HostState, { phase: 'reveal' }>;
  onNext: () => void;
}) {
  const totals = votes.map(({ guess, think, sure }) => guess + think + sure);
  const most = Math.max(1, ...totals);
  const sureButWrong = votes.reduce(
    (sum, { sure }, option) => (option === right ? sum : sum + sure),
    0,
  );

  return (
    <>
      <div className="grid items-start gap-8 lg:grid-cols-[1.5fr_1fr]">
        <section className="card p-6 sm:p-9">
          <p className="text-ink-soft">
            Питання {index + 1} з {total}
          </p>
          <h1 className="mt-2 text-2xl leading-snug font-bold wrap-anywhere sm:text-3xl">
            {question.text}
          </h1>
          <ul className="mt-7 space-y-5">
            {question.options.map((option, i) => (
              <li key={option}>
                <p className="flex items-center gap-2.5 text-lg font-semibold">
                  {i === right && (
                    <span className="grid size-7 shrink-0 place-items-center rounded-full bg-felt text-paper">
                      <Check className="size-4" strokeWidth={3.5} aria-hidden />
                      <span className="sr-only">Правильна відповідь:</span>
                    </span>
                  )}
                  <span
                    className={`wrap-anywhere ${i === right ? '' : 'text-ink-soft'}`}
                  >
                    {option}
                  </span>
                  <span className="ml-auto font-display tabular-nums">
                    {totals[i]}
                  </span>
                </p>
                <div className="mt-2 flex h-5 overflow-hidden rounded-full bg-ink/8">
                  <div className="flex w-full origin-left animate-grow">
                    {STAKES.map(
                      ({ id, label }) =>
                        votes[i][id] > 0 && (
                          <span
                            key={id}
                            className={COLORS[id]}
                            style={{ width: `${(votes[i][id] / most) * 100}%` }}
                          >
                            <span className="sr-only">
                              {label}: {votes[i][id]}.
                            </span>
                          </span>
                        ),
                    )}
                  </div>
                </div>
              </li>
            ))}
          </ul>
          <ul
            aria-hidden="true"
            className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-ink-soft"
          >
            {STAKES.map(({ id, label }) => (
              <li key={id} className="flex items-center gap-2">
                <Chip stake={id} className="size-6" />
                {label}
              </li>
            ))}
          </ul>
          {explanation && (
            <p className="mt-6 text-lg wrap-anywhere">{explanation}</p>
          )}
          {sureButWrong > 0 && (
            <p className="mt-6 rounded-xl bg-sure/35 px-4 py-3 text-lg font-semibold">
              Були певні, але помилилися: {sureButWrong}
            </p>
          )}
        </section>

        <section aria-labelledby="leaders">
          <h2 id="leaders" className="text-2xl font-bold">
            Лідери
          </h2>
          <div className="mt-5 card p-5">
            <StandingsTable standings={standings.slice(0, TOP)} />
          </div>
        </section>
      </div>
      <button
        type="button"
        onClick={onNext}
        className="mt-10 btn-main min-h-14 px-8 text-lg"
      >
        {index + 1 < total ? 'Наступне питання' : 'Показати підсумки'}
      </button>
    </>
  );
}
