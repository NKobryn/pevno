'use client';

import { LIMITS, problemsOf } from '@pevno/contract/quiz';
import { ArrowLeft, Play, Plus } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  useTransition,
} from 'react';
import { startGame } from '@/actions/games';
import { saveQuiz } from '@/actions/quizzes';
import { HOME } from '@/lib/account';
import { Autosaver } from '@/lib/autosaver';
import { emptyQuestion, type Question, type QuizDraft } from '@/lib/quiz';
import { QuestionForm } from './question-form';
import { type KeyedQuestion, QuestionList } from './question-list';
import { SaveState } from './save-state';

interface Draft {
  title: string;
  questions: KeyedQuestion[];
}

let lastKey = 0;

/** Keys live only on the screen: React and dragging need a stable identity. */
const withKey = (question: Question): KeyedQuestion => ({
  ...question,
  key: `new-${++lastKey}`,
});

const forServer = ({ title, questions }: Draft): QuizDraft => ({
  title,
  questions: questions.map(
    ({ text, options, right, seconds, explanation, imageId }) => ({
      text,
      options,
      right,
      seconds,
      explanation,
      imageId,
    }),
  ),
});

export function Editor({
  id,
  quiz,
}: {
  id: string;
  quiz: QuizDraft & { version: number };
}) {
  const router = useRouter();
  const [draft, setDraft] = useState<Draft>(() => ({
    title: quiz.title,
    questions: (quiz.questions.length ? quiz.questions : [emptyQuestion()]).map(
      // The same on the server and in the browser, unlike a counter.
      (question, index) => ({ ...question, key: `saved-${index}` }),
    ),
  }));
  const [selectedKey, setSelectedKey] = useState(draft.questions[0].key);
  const [removed, setRemoved] = useState<{
    question: KeyedQuestion;
    index: number;
  }>();
  const [saver] = useState(
    () =>
      new Autosaver<Draft>(quiz.version, (version, next) =>
        saveQuiz(id, version, forServer(next)),
      ),
  );
  const status = useSyncExternalStore(
    saver.subscribe,
    () => saver.status,
    () => 'saved' as const,
  );

  useEffect(() => {
    if (!['waiting', 'saving', 'failed'].includes(status)) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [status]);

  // Always the newest draft: a picture arrives some time after the click, and
  // what was typed meanwhile must stay.
  const latest = useRef(draft);
  const change = (update: (current: Draft) => Draft) => {
    latest.current = update(latest.current);
    setDraft(latest.current);
    saver.push(latest.current);
  };
  const setQuestions = (questions: KeyedQuestion[]) =>
    change((current) => ({ ...current, questions }));

  const { questions } = draft;
  const index = Math.max(
    0,
    questions.findIndex(({ key }) => key === selectedKey),
  );
  const selected = questions[index];
  const isFull = questions.length >= LIMITS.questions;

  const insert = (question: KeyedQuestion, at: number) => {
    setQuestions(questions.toSpliced(at, 0, question));
    setSelectedKey(question.key);
    setRemoved(undefined);
  };
  const remove = () => {
    // There is always a question to write.
    const rest = questions.toSpliced(index, 1);
    const left = rest.length ? rest : [withKey(emptyQuestion())];
    setQuestions(left);
    setSelectedKey(left[Math.min(index, left.length - 1)].key);
    setRemoved({ question: selected, index });
  };

  const goBack = async (event: React.MouseEvent) => {
    if (event.metaKey || event.ctrlKey || status === 'saved') return;
    event.preventDefault();
    // Stay with the message about the problem if saving does not work.
    if ((await saver.flush()) === 'saved') router.push(HOME);
  };

  const [isStarting, startTransition] = useTransition();
  const canPlay = questions.some((item) => problemsOf(item).length === 0);
  const play = () =>
    startTransition(async () => {
      // The game takes the quiz from the server, so the last words go first.
      if ((await saver.flush()) === 'saved') await startGame(id);
    });

  return (
    <>
      <header className="container-page flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-5">
        <Link
          href={HOME}
          onClick={goBack}
          className="inline-flex items-center gap-2 py-2 font-semibold underline-offset-4 hover:underline"
        >
          <ArrowLeft className="size-5" aria-hidden="true" />
          Мої вікторини
        </Link>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <SaveState status={status} path={`/quizzes/${id}`} />
          <button
            type="button"
            disabled={!canPlay || isStarting}
            onClick={play}
            className="btn-main"
          >
            <Play className="size-5" aria-hidden="true" />
            Провести гру
          </button>
        </div>
      </header>

      <main className="container-page pb-20">
        <h1 className="sr-only">Редактор вікторини</h1>
        <input
          aria-label="Назва вікторини"
          placeholder="Назва вікторини"
          value={draft.title}
          maxLength={LIMITS.title}
          onChange={(event) => {
            const title = event.target.value;
            change((current) => ({ ...current, title }));
          }}
          className="w-full border-b-2 border-transparent bg-transparent py-2 font-display text-2xl font-bold placeholder:text-mist/70 hover:border-felt-line focus:border-accent focus:outline-none sm:text-4xl"
        />

        <div className="mt-6 grid gap-6 lg:grid-cols-[17rem_1fr] lg:items-start lg:gap-8">
          <div className="min-w-0 lg:sticky lg:top-6">
            <QuestionList
              questions={questions}
              selectedKey={selected.key}
              onSelect={setSelectedKey}
              onReorder={setQuestions}
            />
            <button
              type="button"
              disabled={isFull}
              onClick={() => insert(withKey(emptyQuestion()), questions.length)}
              className="mt-3 btn-line w-full"
            >
              <Plus className="size-5" aria-hidden="true" />
              Додати питання
            </button>
            {isFull && (
              <p className="mt-2 text-mist">
                Це найбільше: {LIMITS.questions} питань.
              </p>
            )}
            <div role="status">
              {removed && (
                <p className="mt-3 flex flex-wrap items-center gap-x-3">
                  Питання видалено.
                  <button
                    type="button"
                    onClick={() => insert(removed.question, removed.index)}
                    className="py-2 font-semibold underline underline-offset-4"
                  >
                    Повернути
                  </button>
                </p>
              )}
            </div>
          </div>

          <QuestionForm
            key={selected.key}
            number={index + 1}
            question={selected}
            onChange={(patch) =>
              change((current) => ({
                ...current,
                questions: current.questions.map((question) =>
                  question.key === selected.key
                    ? { ...question, ...patch }
                    : question,
                ),
              }))
            }
            onCopy={
              isFull ? undefined : () => insert(withKey(selected), index + 1)
            }
            onRemove={remove}
          />
        </div>
      </main>
    </>
  );
}
