/**
 * Both sides of the game on one screen: the host's and a player's phone. The
 * phone is the real page for players, not a picture of it.
 */
export function DemoStage({
  code,
  children,
}: {
  code: string;
  children: React.ReactNode;
}) {
  return (
    <div className="mx-auto max-w-[100rem]">
      <p className="mx-4 mt-4 rounded-2xl bg-felt-deep px-5 py-4 sm:mx-6">
        <strong>Пробна гра: тут ти і ведучий, і гравець.</strong>{' '}
        <span className="text-mist">
          У справжній грі це різні пристрої: екран ведучого бачать усі, а
          відповідає кожен зі свого телефона.
        </span>
      </p>
      <div className="xl:grid xl:grid-cols-[minmax(0,1fr)_25rem]">
        <section aria-labelledby="host" className="min-w-0 pt-6">
          <h2 id="host" className="px-4 text-xl font-bold sm:px-6">
            Екран ведучого
          </h2>
          <p className="mt-1 px-4 text-mist sm:px-6">
            Його показують на проєкторі або ноутбуці. Тут ти починаєш гру.
          </p>
          {children}
        </section>
        <aside
          aria-labelledby="phone"
          className="mx-auto max-w-md px-4 pt-6 pb-16 xl:sticky xl:top-0 xl:w-full xl:self-start xl:pl-0"
        >
          <h2 id="phone" className="text-xl font-bold">
            Твій телефон
          </h2>
          <p className="mt-1 text-mist">
            Тут ти відповідаєш. Спершу введи ім’я.
          </p>
          <iframe
            src={`/play/${code}`}
            title="Телефон гравця"
            className="mt-4 h-[42rem] w-full rounded-[2rem] border-8 border-felt-deep xl:h-[min(42rem,calc(100dvh-8rem))]"
          />
        </aside>
      </div>
    </div>
  );
}
