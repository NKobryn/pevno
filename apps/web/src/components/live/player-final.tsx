'use client';

import type { MyScore, ReviewedQuestion } from '@pevno/contract';
import Link from 'next/link';
import { useEffect, useRef } from 'react';
import { pointsWord } from '@/lib/plural';
import { ownMap, toRepeat } from '@/lib/report';
import { OUTCOMES, signed } from '@/lib/stakes';
import { KnowledgeMap, LOOKS } from '../results/knowledge-map';
import { StakeAccuracy } from '../results/stake-accuracy';
import { FallingChips } from './falling-chips';

function Reviewed({ question }: { question: ReviewedQuestion }) {
  const { text, right, explanation, mine } = question;
  const isRight = mine?.option === right;
  return (
    <li className="card p-5">
      <p
        className={`w-fit rounded-lg px-2.5 py-1 text-sm font-semibold ${
          mine
            ? mine.outcome === 'gap'
              ? 'bg-felt text-paper'
              : LOOKS[mine.outcome]
            : 'bg-ink/8'
        }`}
      >
        {mine ? OUTCOMES[mine.outcome].title : 'Без відповіді'}
      </p>
      <h3 className="mt-3 text-lg leading-snug font-semibold wrap-anywhere">
        {text}
      </h3>
      {mine && !isRight && (
        <p className="mt-2 wrap-anywhere text-ink-soft line-through">
          {mine.option}
        </p>
      )}
      <p className="mt-1 font-semibold wrap-anywhere">{right}</p>
      {explanation && <p className="mt-2 wrap-anywhere">{explanation}</p>}
    </li>
  );
}

/** The point of the whole game: what you know and what only seemed so. */
export function PlayerFinal({
  score,
  name,
  review,
  isDemo,
}: {
  score: MyScore;
  name: string;
  review: ReviewedQuestion[];
  isDemo: boolean;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus({ preventScroll: true }), []);

  const { counts, stakes } = ownMap(review);
  const repeat = toRepeat(review);
  const isWinner = score.place === 1;
  return (
    <div className="w-full max-w-md lg:max-w-2xl">
      {isWinner && <FallingChips after={0.3} />}
      <section className="animate-deal text-center">
        <h1
          ref={heading}
          tabIndex={-1}
          className="text-3xl font-bold wrap-anywhere outline-none"
        >
          {name}, {isWinner ? 'перемога!' : `${score.place} місце`}
        </h1>
        <p className="mt-3 text-xl text-mist">
          {signed(score.points)} {pointsWord(score.points)}
          {!isWinner && `, усього гравців: ${score.players}`}
        </p>
      </section>

      <section aria-labelledby="map" className="mt-10">
        <h2 id="map" className="mb-5 text-2xl font-bold">
          Твоя карта знань
        </h2>
        <KnowledgeMap counts={counts} />
        <div className="mt-7">
          <StakeAccuracy stakes={stakes} />
        </div>
      </section>

      <section aria-labelledby="repeat" className="mt-12">
        <h2 id="repeat" className="text-2xl font-bold">
          {repeat.length > 0 ? 'Варто повторити' : 'Повторювати нічого'}
        </h2>
        {repeat.length > 0 ? (
          <ul className="mt-5 space-y-5">
            {repeat.map((question) => (
              <Reviewed key={question.text} question={question} />
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-lg text-mist">
            Усі відповіді правильні й впевнені.
          </p>
        )}
      </section>

      {isDemo ? (
        <div className="mt-12">
          <p className="text-lg text-mist">
            Зі своєю групою питання показуєш на великому екрані, а всі
            відповідають зі своїх телефонів.
          </p>
          <Link href="/quizzes" className="mt-5 btn-main w-full">
            Створити свою вікторину
          </Link>
        </div>
      ) : (
        <Link href="/play" className="mt-12 btn-line w-full">
          Увійти в іншу гру
        </Link>
      )}
    </div>
  );
}
