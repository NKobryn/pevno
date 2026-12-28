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
    <div className="mx-auto max-w-[100rem] xl:grid xl:grid-cols-[minmax(0,1fr)_25rem]">
      <div className="min-w-0">{children}</div>
      <aside
        aria-labelledby="phone"
        className="mx-auto max-w-md px-4 pt-6 pb-16 xl:sticky xl:top-0 xl:w-full xl:self-start xl:pl-0"
      >
        <h2 id="phone" className="text-xl font-bold">
          Твій телефон
        </h2>
        <p className="mt-1 text-mist">
          Тут ти гравець, а на великому екрані ведучий. Введи ім’я і почни гру:
          решту гравців замінюють боти.
        </p>
        <iframe
          src={`/play/${code}`}
          title="Телефон гравця"
          className="mt-4 h-[42rem] w-full rounded-[2rem] border-8 border-felt-deep xl:h-[min(42rem,calc(100dvh-10rem))]"
        />
      </aside>
    </div>
  );
}
