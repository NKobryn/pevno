import Link from 'next/link';
import { Chip } from '@/components/chip';
import { Connection } from '@/components/connection';
import { Logo } from '@/components/logo';
import { KnowledgeMap } from '@/components/results/knowledge-map';
import { TryIt } from '@/components/try-it';
import { signed, STAKES } from '@/lib/stakes';

export default function HomePage() {
  return (
    <>
      <header className="container-page flex items-center justify-between gap-4 py-6">
        <Logo />
        <nav className="flex flex-wrap items-center justify-end gap-x-6 gap-y-2">
          <Link
            href="/quizzes"
            className="font-semibold underline-offset-4 hover:underline"
          >
            Мої вікторини
          </Link>
          <Link href="/login" className="btn-line">
            Увійти в акаунт
          </Link>
        </nav>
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
                Маю код гри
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
          <div className="mt-10">
            <KnowledgeMap />
          </div>
          <Link
            href="/quizzes"
            className="mt-10 btn-main min-h-14 px-7 text-lg"
          >
            Створити свою вікторину
          </Link>
        </section>
      </main>

      <footer className="border-t-2 border-felt-line">
        <div className="container-page flex flex-wrap items-center justify-between gap-4 py-8 text-mist">
          <p>Склади вікторину або зайди в гру за кодом.</p>
          <Connection />
        </div>
      </footer>
    </>
  );
}
