import { type StakeId, STAKES } from '@/lib/stakes';
import { Chip } from './chip';

/** Three chips: the bet on one's own confidence. */
export function StakePicker({
  disabled,
  onPick,
}: {
  disabled: boolean;
  onPick: (stake: StakeId) => void;
}) {
  return (
    <div className="mt-4 grid grid-cols-3 gap-2">
      {STAKES.map(({ id, label }) => (
        <button
          key={id}
          type="button"
          disabled={disabled}
          onClick={() => onPick(id)}
          className="group flex flex-col items-center gap-2.5 rounded-xl px-1 py-2 text-center text-sm leading-tight font-medium transition-opacity disabled:cursor-default disabled:opacity-45 sm:text-base"
        >
          <Chip
            stake={id}
            className="size-20 transition-transform group-enabled:group-hover:-translate-y-1.5 sm:size-24"
          />
          {label}
        </button>
      ))}
    </div>
  );
}
