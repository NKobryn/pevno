import { encode } from 'uqr';

/** Drawn on the server, so the library does not travel to the browser. */
export function QrCode({
  value,
  className = '',
}: {
  value: string;
  className?: string;
}) {
  const { data, size } = encode(value, { border: 2 });
  const path = data
    .flatMap((row, y) => row.map((dark, x) => dark && `M${x} ${y}h1v1h-1z`))
    .filter(Boolean)
    .join('');
  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      role="img"
      aria-label="QR-код зі входом у гру"
      shapeRendering="crispEdges"
      className={className}
    >
      <rect width={size} height={size} fill="#fff" />
      <path d={path} className="fill-ink" />
    </svg>
  );
}
