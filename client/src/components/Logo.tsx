/** Brand mark: the board robot + handwritten name */
export default function Logo({ size = 30 }: { size?: number }) {
  return (
    <span className="logo" style={{ fontSize: size }}>
      <svg viewBox="0 0 56 56" width={size * 1.1} height={size * 1.1} aria-hidden="true">
        <rect x={10} y={14} width={36} height={32} rx={9} fill="#fff" stroke="currentColor" strokeWidth={3} />
        <circle cx={22} cy={28} r={4.5} fill="currentColor" /><circle cx={34} cy={28} r={4.5} fill="currentColor" />
        <path d="M28 2 L37 12 L19 12 Z" style={{ fill: "var(--accent)" }} />
      </svg>
      КодоПригода
    </span>
  );
}
