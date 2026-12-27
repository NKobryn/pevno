import type { Standing } from '@pevno/contract';
import { signed } from '@/lib/stakes';

export function StandingsTable({ standings }: { standings: Standing[] }) {
  return (
    <table className="w-full text-lg">
      <thead className="sr-only">
        <tr>
          <th>Місце</th>
          <th>Гравець</th>
          <th>Бали</th>
        </tr>
      </thead>
      <tbody>
        {standings.map(({ id, name, points, place }) => (
          <tr key={id} className="border-ink/10 not-first:border-t-2">
            <td className="w-10 py-2.5 font-display font-bold">{place}</td>
            <td className="py-2.5 font-semibold wrap-anywhere">{name}</td>
            <td className="py-2.5 pl-3 text-right font-display font-semibold whitespace-nowrap tabular-nums">
              {signed(points)}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
