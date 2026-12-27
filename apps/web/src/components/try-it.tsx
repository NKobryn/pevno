'use client';

import { useState } from 'react';
import { outcomeOf, OUTCOMES, signed, STAKES, type Stake } from '@/lib/stakes';
import { Chip } from './chip';

const QUESTION = {
  text: 'Яке місто є столицею Австралії?',
  options: ['Сідней', 'Канберра', 'Мельбурн', 'Перт'],
  right: 'Канберра',
  why: 'Сідней найбільший, тому його називають найчастіше. Канберру збудували окремо як столицю, бо Сідней і Мельбурн не могли поступитися одне одному.',
};

const focus = (element: HTMLElement | null) => element?.focus();

/** One question of the game, played right on the page. */
export function TryIt() {
  const [answer, setAnswer] = useState<string>();
  const [stake, setStake] = useState<Stake>();

  const isRight = answer === QUESTION.right;
  const outcome = stake && OUTCOMES[outcomeOf(stake.id, isRight)];

  const restart = () => {
    setAnswer(undefined);
    setStake(undefined);
  };

  return (
    <section
      aria-label="Спробуй одне питання"
      className="rounded-3xl bg-ivory p-5 text-ink shadow-[0_10px_0_var(--color-felt-deep)] sm:p-7"
    >
      <h2 className="text-xl leading-snug font-semibold sm:text-2xl">
        {QUESTION.text}
      </h2>

      <div className="mt-5 grid grid-cols-2 gap-2.5">
        {QUESTION.options.map((option) => {
          const look = !stake
            ? answer === option
              ? 'border-ink bg-ink text-ivory'
              : 'border-ink/25 hover:border-ink'
            : option === QUESTION.right
              ? 'border-felt bg-felt text-ivory'
              : option === answer
                ? 'border-ink/25 line-through'
                : 'border-ink/15 text-ink-soft';
          return (
            <button
              key={option}
              type="button"
              disabled={Boolean(stake)}
              aria-pressed={answer === option}
              onClick={() => setAnswer(option)}
              className={`min-h-13 rounded-xl border-2 px-3 text-left font-medium transition-colors disabled:cursor-default ${look}`}
            >
              {option}
            </button>
          );
        })}
      </div>

      <div className="mt-6 min-h-62">
        {!stake && (
          <>
            <p className="font-medium">
              {answer
                ? 'Яка твоя ставка?'
                : 'Обери відповідь, а потім постав на свою впевненість'}
            </p>
            <div className="mt-4 grid grid-cols-3 gap-2">
              {STAKES.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  disabled={!answer}
                  onClick={() => setStake(item)}
                  className="group flex flex-col items-center gap-2.5 rounded-xl px-1 py-2 text-center text-sm leading-tight font-medium transition-opacity disabled:cursor-default disabled:opacity-45 sm:text-base"
                >
                  <Chip
                    stake={item.id}
                    className="size-20 transition-transform group-enabled:group-hover:-translate-y-1.5 sm:size-24"
                  />
                  {item.label}
                </button>
              ))}
            </div>
          </>
        )}

        {stake && outcome && (
          // The pressed chip is gone, so the focus moves to what replaced it.
          <div ref={focus} tabIndex={-1} className="animate-deal outline-none">
            <p className="flex items-center gap-3 font-display text-2xl font-bold">
              <Chip stake={stake.id} className="size-11" />
              {signed(isRight ? stake.right : stake.wrong)}
              <span className="text-lg font-medium">{outcome.title}</span>
            </p>
            <p className="mt-3">{outcome.text}</p>
            <p className="mt-2 text-ink-soft">{QUESTION.why}</p>
            <button
              type="button"
              onClick={restart}
              className="mt-4 min-h-11 font-semibold underline underline-offset-4"
            >
              Спробувати ще раз
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
