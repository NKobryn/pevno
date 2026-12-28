import type { GameReport, QuestionReport } from '@pevno/contract';
import type { Outcome } from '@pevno/contract/stakes';
import { hardestFirst, sumOutcomes } from '@/lib/report';
import { OUTCOMES } from '@/lib/stakes';
import { StandingsTable } from '../live/standings-table';
import { KnowledgeMap, LOOKS } from './knowledge-map';
import { StakeAccuracy } from './stake-accuracy';

const BAR: Outcome[] = ['known', 'lucky', 'gap', 'illusion'];

function QuestionBar({ outcomes, silent }: QuestionReport) {
  return (
    <ul className="mt-3 flex h-9 gap-0.5 overflow-hidden rounded-lg bg-felt-deep">
      {BAR.map(
        (id) =>
          outcomes[id] > 0 && (
            <li
              key={id}
              style={{ flexGrow: outcomes[id] }}
              className={`grid basis-0 place-items-center font-display font-semibold ${LOOKS[id]}`}
            >
              <span className="sr-only">{OUTCOMES[id].title}: </span>
              {outcomes[id]}
            </li>
          ),
      )}
      {silent > 0 && (
        <li
          style={{ flexGrow: silent }}
          className="grid basis-0 place-items-center font-display text-mist"
        >
          <span className="sr-only">Без відповіді: </span>
          {silent}
        </li>
      )}
    </ul>
  );
}

/** What the group knows and where it only thinks so. */
export function GroupReport({ report }: { report: GameReport }) {
  const { questions, stakes, standings } = report;
  const isSilent = questions.some(({ silent }) => silent > 0);
  return (
    <div className="space-y-14">
      <section aria-labelledby="map">
        <h2 id="map" className="text-2xl font-bold sm:text-3xl">
          Карта знань групи
        </h2>
        <p className="mt-2 text-lg text-mist">
          Скільки відповідей де опинилося.
        </p>
        <div className="mt-6">
          <KnowledgeMap counts={sumOutcomes(questions)} />
        </div>
        <div className="mt-8 max-w-xl">
          <StakeAccuracy stakes={stakes} />
        </div>
      </section>

      <div className="grid items-start gap-14 lg:grid-cols-[1.5fr_1fr] lg:gap-10">
        <section aria-labelledby="questions">
          <h2 id="questions" className="text-2xl font-bold sm:text-3xl">
            З чого почати розбір
          </h2>
          <p className="mt-2 text-lg text-mist">
            Спершу питання, де найбільше людей були певні й помилилися.
          </p>
          <ol className="mt-7 space-y-7">
            {hardestFirst(questions).map((question) => (
              <li key={question.text}>
                <h3 className="text-lg leading-snug font-semibold wrap-anywhere">
                  {question.text}
                </h3>
                <p className="mt-1 wrap-anywhere text-mist">{question.right}</p>
                <QuestionBar {...question} />
              </li>
            ))}
          </ol>
          <ul
            aria-hidden="true"
            className="mt-7 flex flex-wrap gap-x-5 gap-y-2 text-mist"
          >
            {BAR.map((id) => (
              <li key={id} className="flex items-center gap-2">
                <span className={`size-4 rounded ${LOOKS[id]}`} />
                {OUTCOMES[id].title}
              </li>
            ))}
            {isSilent && (
              <li className="flex items-center gap-2">
                <span className="size-4 rounded bg-felt-deep" />
                Без відповіді
              </li>
            )}
          </ul>
        </section>

        <section aria-labelledby="table">
          <h2 id="table" className="text-2xl font-bold sm:text-3xl">
            Усі гравці
          </h2>
          <div className="mt-6 card p-5">
            <StandingsTable standings={standings} />
          </div>
        </section>
      </div>
    </div>
  );
}
