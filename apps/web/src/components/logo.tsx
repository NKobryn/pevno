import Link from 'next/link';
import { Chip } from './chip';

export function Logo() {
  return (
    <Link
      href="/"
      className="inline-flex items-center gap-2.5 font-display text-xl font-bold"
    >
      <Chip stake="sure" className="size-8" />
      Певно
    </Link>
  );
}
