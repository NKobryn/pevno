import type { HostState } from '@pevno/contract';
import { Countdown } from './countdown';
import { QuestionPicture } from './question-picture';

export function HostQuestion({
  state: { index, total, question, endsAt, answered },
  playerCount,
  onNext,
}: {
  state: Extract<HostState, { phase: 'question' }>;
  playerCount: number;
  onNext: () => void;
}) {
  return (
    <>
      <Countdown endsAt={endsAt} seconds={question.seconds} />
      <section className="mt-6 animate-deal card p-6 sm:p-10">
        <p className="text-ink-soft">
          Питання {index + 1} з {total}
        </p>
        <h1 className="mt-2 text-2xl leading-snug font-bold wrap-anywhere sm:text-4xl">
          {question.text}
        </h1>
        <QuestionPicture imageId={question.imageId} className="mt-6 max-h-80" />
        <ul className="mt-7 grid gap-3 sm:grid-cols-2">
          {question.options.map((option) => (
            <li
              key={option}
              className="rounded-xl border-2 border-ink/25 px-5 py-4 text-lg font-semibold wrap-anywhere sm:text-xl"
            >
              {option}
            </li>
          ))}
        </ul>
      </section>
      <div className="mt-8 flex flex-wrap items-center justify-between gap-4">
        <p className="text-xl">
          Відповіли{' '}
          <span className="font-display font-bold text-accent">{answered}</span>{' '}
          з {playerCount}
        </p>
        <button type="button" onClick={onNext} className="btn-line">
          Показати відповідь
        </button>
      </div>
    </>
  );
}
