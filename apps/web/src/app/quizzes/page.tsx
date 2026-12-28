import type { Metadata } from 'next';
import Link from 'next/link';
import { startGame } from '@/actions/games';
import { createQuiz, deleteQuiz } from '@/actions/quizzes';
import { Header } from '@/components/account/header';
import { DeleteButton } from '@/components/delete-button';
import { SubmitButton } from '@/components/submit-button';
import { HOME, loginHref } from '@/lib/account';
import { api } from '@/lib/api';
import { dateTime, day } from '@/lib/dates';
import { getRunningGame } from '@/lib/game';
import { playersCount } from '@/lib/plural';
import { questionsCount, type QuizSummary, UNTITLED } from '@/lib/quiz';
import { getResults } from '@/lib/results';
import { requireUser } from '@/lib/session';

export const metadata: Metadata = { title: 'Мої вікторини' };

export default async function QuizzesPage() {
  const { user, token } = await requireUser(HOME);
  const [quizzes, running, results] = await Promise.all([
    api<QuizSummary[]>('/quizzes', { token }),
    getRunningGame(token),
    getResults(token),
  ]);

  return (
    <>
      <Header user={user} />
      <main className="container-page pt-6 pb-20 sm:pt-10">
        <div className="flex flex-wrap items-center justify-between gap-5">
          <h1 className="text-3xl font-bold sm:text-5xl">Мої вікторини</h1>
          {quizzes.length > 0 && (
            <form action={createQuiz}>
              <SubmitButton className="btn-main">Нова вікторина</SubmitButton>
            </form>
          )}
        </div>

        {running && (
          <p className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-xl bg-paper px-5 py-4 text-lg text-ink">
            <span className="min-w-0 wrap-anywhere">
              Гра «{running.title || UNTITLED}» ще триває.
            </span>
            <Link href={`/host/${running.code}`} className="btn-card">
              Повернутися до гри
            </Link>
          </p>
        )}

        {user.isGuest && quizzes.length > 0 && (
          <p className="mt-5 max-w-2xl text-mist">
            Ці вікторини відкриваються лише в цьому браузері.{' '}
            <Link
              href={loginHref(HOME)}
              className="font-semibold text-paper underline underline-offset-4"
            >
              Увійди
            </Link>
            , щоб не втратити їх.
          </p>
        )}

        {quizzes.length === 0 ? (
          <section className="mt-10 max-w-2xl card p-6 sm:p-10">
            <h2 className="text-xl font-semibold sm:text-2xl">
              Тут ще порожньо
            </h2>
            <p className="mt-3 max-w-lg text-ink-soft">
              Найкращі питання для «Певно» ті, де багато хто впевнений і
              помиляється. У прикладі вже є чотири таких.
            </p>
            <form action={createQuiz} className="mt-7 flex flex-wrap gap-3">
              <SubmitButton className="btn-main">Нова вікторина</SubmitButton>
              <SubmitButton
                name="sample"
                value="1"
                className="btn-card min-h-12"
              >
                Відкрити приклад
              </SubmitButton>
            </form>
          </section>
        ) : (
          <ul className="mt-10 grid gap-x-6 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
            {quizzes.map((quiz) => (
              <li key={quiz.id} className="relative flex flex-col card p-6">
                <h2 className="text-xl leading-snug font-semibold wrap-anywhere">
                  {/* The link covers the whole card. */}
                  <Link
                    href={`/quizzes/${quiz.id}`}
                    className="after:absolute after:inset-0 after:rounded-3xl"
                  >
                    {quiz.title || UNTITLED}
                  </Link>
                </h2>
                <p className="mt-3">
                  {questionsCount(quiz.questionCount)}
                  {quiz.unfinished > 0 && (
                    <span className="text-ink-soft">
                      , не готово: {quiz.unfinished}
                    </span>
                  )}
                </p>
                {quiz.questionCount > quiz.unfinished && (
                  // `relative` lifts it above the link that covers the card.
                  <form
                    action={startGame.bind(null, quiz.id)}
                    className="relative mt-5 w-fit"
                  >
                    <SubmitButton className="btn-card">
                      Провести гру
                    </SubmitButton>
                  </form>
                )}
                <div className="mt-auto flex min-h-11 flex-wrap items-center justify-between gap-2 pt-5">
                  <time dateTime={quiz.updatedAt} className="text-ink-soft">
                    {day.format(new Date(quiz.updatedAt))}
                  </time>
                  <DeleteButton
                    label={`Видалити «${quiz.title || UNTITLED}»`}
                    action={deleteQuiz.bind(null, quiz.id)}
                  />
                </div>
              </li>
            ))}
          </ul>
        )}

        {results.length > 0 && (
          <section aria-labelledby="results" className="mt-16">
            <h2 id="results" className="text-2xl font-bold sm:text-3xl">
              Проведені ігри
            </h2>
            <ul className="mt-5 divide-y-2 divide-felt-line/40 border-y-2 border-felt-line/40">
              {results.map(({ id, title, playerCount, finishedAt }) => (
                <li key={id}>
                  <Link
                    href={`/results/${id}`}
                    className="group flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 py-4"
                  >
                    <span className="min-w-0 text-lg font-semibold wrap-anywhere underline-offset-4 group-hover:underline">
                      {title || UNTITLED}
                    </span>
                    <span className="text-mist">
                      {playersCount(playerCount)},{' '}
                      <time dateTime={finishedAt}>
                        {dateTime.format(new Date(finishedAt))}
                      </time>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>
    </>
  );
}
