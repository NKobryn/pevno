import { STAKES } from '@/lib/stakes';
import { Chip } from '../chip';

/** Fixed, not random: the server and the browser must draw the same. */
const CHIPS = Array.from({ length: 18 }, (_, i) => ({
  stake: STAKES[i % 3].id,
  left: `${(i * 37) % 100}%`,
  size: 28 + ((i * 11) % 28),
  delay: `${((i * 53) % 100) / 60}s`,
}));

/** A shower of chips for the winner. */
export function FallingChips({ after = 0 }: { after?: number }) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 overflow-hidden"
    >
      {CHIPS.map(({ stake, left, size, delay }) => (
        <span
          key={left}
          className="absolute -top-16 animate-fall opacity-0"
          style={{
            left,
            width: size,
            animationDelay: `calc(${after}s + ${delay})`,
          }}
        >
          <Chip stake={stake} />
        </span>
      ))}
    </div>
  );
}
