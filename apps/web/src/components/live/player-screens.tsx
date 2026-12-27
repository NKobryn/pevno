'use client';

import type { Answer, MyScore, PlayerState } from '@pevno/contract';
import { useState, useTransition } from 'react';
import { pointsWord } from '@/lib/plural';
import { ask } from '@/lib/socket';
import {
  outcomeOf,
  OUTCOMES,
  signed,
  type StakeId,
  STAKES,
} from '@/lib/stakes';
import { Chip } from '../chip';
import { StakePicker } from '../stake-picker';
import { Countdown } from './countdown';
import { QuestionPicture } from './question-picture';

type StateOf<Phase> = Extract<PlayerState, { phase: Phase }>;

/** Screens replace each other, so the focus follows to the new heading. */
const focus = (element: HTMLElement | null) => element?.focus();

const labelOf = (stake: StakeId) =>
  STAKES.find(({ id }) => id === stake)!.label;

export function PlayerQuestion({
  state: { index, total, question, endsAt, mine },
  onAnswered,
}: {
  state: StateOf<'question'>;
  onAnswered: (index: number, answer: Answer) => void;
}) {
  const [option, setOption] = useState<number>();
  const [error, setError] = useState('');
  const [isPending, startTransition] = useTransition();

  const send = (stake: StakeId) =>
    startTransition(async () => {
      if (option === undefined) return;
      setError('');
      try {
        const answer = { option, stake };
        const result = await ask('player:answer', { index, ...answer });
        if (result.ok) onAnswered(index, answer);
        else if (result.error === 'too-late') setError('Час уже вийшов.');
      } catch {
        setError('Відповідь не дійшла. Спробуй ще раз.');
      }
    });

  const chosen = mine?.option ?? option;
  return (
    <div className="w-full max-w-md">
      <Countdown endsAt={endsAt} seconds={question.seconds} />
      <section className="mt-5 card p-5 sm:p-7">
        <p className="text-ink-soft">
          Питання {index + 1} з {total}
        </p>
        <h1
          ref={focus}
          tabIndex={-1}
          className="mt-1 text-xl leading-snug font-semibold wrap-anywhere outline-none"
        >
          {question.text}
        </h1>
        <QuestionPicture imageId={question.imageId} className="mt-4 max-h-44" />
        <div className="mt-5 grid grid-cols-2 gap-2.5">
          {question.options.map((text, i) => (
            <button
              key={text}
              type="button"
              disabled={Boolean(mine) || isPending}
              aria-pressed={chosen === i}
              onClick={() => setOption(i)}
              className={`min-h-14 rounded-xl border-2 px-3 py-2 text-left font-medium wrap-anywhere transition-colors disabled:cursor-default ${
                chosen === i
                  ? 'border-ink bg-ink text-ivory'
                  : mine
                    ? 'border-ink/15 text-ink-soft'
                    : 'border-ink/25'
              }`}
            >
              {text}
            </button>
          ))}
        </div>
        <div className="mt-6 min-h-44">
          {mine ? (
            <div
              role="status"
              className="flex animate-deal flex-col items-center gap-3 text-center"
            >
              <Chip stake={mine.stake} className="size-20" />
              <p className="font-semibold">
                {labelOf(mine.stake)}. Чекаємо на інших.
              </p>
            </div>
          ) : (
            <>
              <p className="font-medium">
                {option === undefined
                  ? 'Обери відповідь, а потім постав на свою впевненість'
                  : 'Яка твоя ставка?'}
              </p>
              <StakePicker
                disabled={option === undefined || isPending}
                onPick={send}
              />
            </>
          )}
          {error && (
            <p role="alert" className="mt-3 font-medium">
              {error}
            </p>
          )}
        </div>
      </section>
    </div>
  );
}

const placeOf = ({ place, players }: MyScore) => `${place} місце з ${players}`;

export function PlayerReveal({ state }: { state: StateOf<'reveal'> }) {
  const { question, right, explanation, mine, isRight, gained, score } = state;
  const outcome = mine && OUTCOMES[outcomeOf(mine.stake, isRight)];
  return (
    <div className="w-full max-w-md">
      <section className="animate-deal card p-6 sm:p-8">
        <h1
          ref={focus}
          tabIndex={-1}
          className="flex flex-wrap items-center gap-x-3 gap-y-1 text-3xl font-bold outline-none"
        >
          {mine && <Chip stake={mine.stake} className="size-12" />}
          {signed(gained)}
          <span className="text-lg font-semibold">
            {outcome ? outcome.title : 'Без відповіді'}
          </span>
        </h1>
        {outcome && <p className="mt-3">{outcome.text}</p>}
        <p className="mt-5 rounded-xl bg-felt px-4 py-3 font-semibold wrap-anywhere text-ivory">
          <span className="block text-sm font-normal text-mist">
            Правильна відповідь
          </span>
          {question.options[right]}
        </p>
        {mine && !isRight && (
          <p className="mt-3 wrap-anywhere text-ink-soft">
            Твоя: {question.options[mine.option]}
          </p>
        )}
        {explanation && <p className="mt-4 wrap-anywhere">{explanation}</p>}
      </section>
      <p className="mt-8 text-center text-lg">
        <span className="font-display text-2xl font-bold">
          {signed(score.points)}
        </span>{' '}
        {pointsWord(score.points)}, {placeOf(score)}
      </p>
    </div>
  );
}

export function PlayerFinal({ score, name }: { score: MyScore; name: string }) {
  return (
    <section className="flex w-full max-w-md flex-col items-center text-center">
      <Chip
        stake={score.place === 1 ? 'think' : 'guess'}
        className="size-28 animate-deal"
      />
      <h1
        ref={focus}
        tabIndex={-1}
        className="mt-6 text-3xl font-bold wrap-anywhere outline-none"
      >
        {name}, {score.place === 1 ? 'перемога!' : placeOf(score)}
      </h1>
      <p className="mt-4 text-xl text-mist">
        {signed(score.points)} {pointsWord(score.points)}
      </p>
    </section>
  );
}
