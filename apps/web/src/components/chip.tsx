import type { Stake } from '@/lib/stakes';

const COLORS: Record<Stake['id'], string> = {
  guess: 'text-guess',
  think: 'text-think',
  sure: 'text-sure',
};

/** A betting chip. Its colour is the stake; the text next to it says which. */
export function Chip({
  stake,
  className = '',
}: {
  stake: Stake['id'];
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 100 100"
      aria-hidden="true"
      className={`${COLORS[stake]} ${className}`}
    >
      <circle cx="50" cy="54" r="46" className="fill-ink/35" />
      <circle cx="50" cy="50" r="46" fill="currentColor" />
      <circle
        cx="50"
        cy="50"
        r="36"
        fill="none"
        strokeWidth="11"
        strokeDasharray="18.85 18.85"
        className="stroke-ivory"
      />
      <circle cx="50" cy="50" r="25" className="fill-ivory" />
      <circle cx="50" cy="50" r="19" fill="currentColor" />
    </svg>
  );
}
