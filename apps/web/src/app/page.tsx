import Link from 'next/link';
import { Chip } from '@/components/chip';
import { Connection } from '@/components/connection';
import { Logo } from '@/components/logo';
import { TryIt } from '@/components/try-it';
import { type Outcome, OUTCOMES, signed, STAKES } from '@/lib/stakes';

/** The map: sure on top, not sure below; right on the left, wrong on the right. */
const MAP: { id: Outcome; look: string }[] = [
  { id: 'known', look: 'bg-ivory text-ink' },
  { id: 'illusion', look: 'bg-sure text-ink' },
  { id: 'lucky', look: 'bg-guess text-ink' },
  { id: 'gap', look: 'bg-felt text-ivory' },
];

export default function HomePage() {
  return (
    <>
      <header className="container-page flex items-center justify-between gap-4 py-6">
        <Logo />
        <Link
          href="/quizzes"
          className="font-semibold underline-offset-4 hover:underline"
        >
          Мої вікторини
        </Link>
      </header>

      <main>
        <div className="container-page grid items-center gap-10 pt-6 pb-20 lg:grid-cols-[1.1fr_1fr] lg:gap-14 lg:pt-12 lg:pb-28">
          <div>
            <h1 className="text-4xl leading-[1.08] font-bold sm:text-6xl lg:text-[4.1rem]">
              Знаєш чи здається?
            </h1>
            <p className="mt-6 max-w-lg text-lg leading-relaxed text-mist sm:text-xl">
              Вікторина наживо, де швидкість не дає балів. Ти відповідаєш і
              ставиш на власну впевненість: що сміливіша ставка, то більший
              виграш або втрата.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/quizzes" className="btn-main min-h-14 px-7 text-lg">
                Створити вікторину
              </Link>
              <Link href="/play" className="btn-line min-h-14 px-7 text-lg">
                Увійти в гру
              </Link>
            </div>
          </div>
          <TryIt />
        </div>

        <section className="bg-felt-deep py-16 sm:py-24">
          <div className="container-page">
            <h2 className="max-w-2xl text-3xl font-bold sm:text-4xl">
              Найвигідніше бути чесним
            </h2>
            <p className="mt-4 max-w-xl text-lg text-mist">
              Бали підібрано так, що завищувати чи занижувати впевненість
              невигідно.
            </p>
            <ul className="mt-10 grid gap-8 sm:grid-cols-3">
              {STAKES.map((stake) => (
                <li key={stake.id} className="flex items-center gap-4">
                  <Chip stake={stake.id} className="size-20 shrink-0" />
                  <div>
                    <p className="text-lg font-semibold">{stake.label}</p>
                    <p className="text-mist">правильно {signed(stake.right)}</p>
                    <p className="text-mist">помилка {signed(stake.wrong)}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="container-page py-16 sm:py-24">
          <h2 className="max-w-2xl text-3xl font-bold sm:text-4xl">
            Після гри лишається карта знань
          </h2>
          <p className="mt-4 max-w-xl text-lg text-mist">
            Кожна відповідь потрапляє в одну з чотирьох клітинок.
          </p>
          <ul className="mt-10 grid overflow-hidden rounded-3xl border-2 border-felt-line sm:grid-cols-2">
            {MAP.map(({ id, look }) => (
              <li key={id} className={`p-6 sm:p-9 ${look}`}>
                <h3 className="font-display text-xl font-semibold sm:text-2xl">
                  {OUTCOMES[id].title}
                </h3>
                <p className="mt-2 max-w-sm">{OUTCOMES[id].text}</p>
              </li>
            ))}
          </ul>
        </section>
      </main>

      <footer className="border-t-2 border-felt-line">
        <div className="container-page flex flex-wrap items-center justify-between gap-4 py-8 text-mist">
          <p>
            Вікторини й кімнати для гри вже працюють. Саму гру ще створюємо.
          </p>
          <Connection />
        </div>
      </footer>
    </>
  );
}
