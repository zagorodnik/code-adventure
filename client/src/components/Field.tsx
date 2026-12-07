import { LevelMap, State } from '../game/sim';

const CELL = 56;
const ANG = { N: 0, E: 90, S: 180, W: 270 } as const;

/** Game board: walls, crystals, flag and the robot. Robot moves with a CSS transition. */
export default function Field({ map, state, angle, crashed }: { map: LevelMap; state: State; angle: number; crashed?: boolean }) {
  const h = map.rows.length, w = map.rows[0].length;
  const crystals = new Set(state.crystals);
  const cells: JSX.Element[] = [];
  map.rows.forEach((row, r) => [...row].forEach((ch, c) => {
    const x = c * CELL, y = r * CELL;
    cells.push(<rect key={`b${r}-${c}`} x={x + 1} y={y + 1} width={CELL - 2} height={CELL - 2} rx={6}
      className={ch === '#' ? 'cell wall' : 'cell'} />);
    if (ch === 'F') cells.push(
      <g key={`f${r}-${c}`} transform={`translate(${x + 18},${y + 10})`}>
        <rect x={0} y={0} width={3.5} height={38} className="f-pole" rx={1} />
        <path d="M3.5 2 L27 10 L3.5 18 Z" className="f-flag" />
      </g>);
    if (crystals.has(`${r},${c}`)) cells.push(
      <polygon key={`c${r}-${c}`} className="crystal" points={`${x + 28},${y + 12} ${x + 42},${y + 26} ${x + 28},${y + 44} ${x + 14},${y + 26}`} />);
  }));
  return (
    <svg className="field" viewBox={`0 0 ${w * CELL} ${h * CELL}`} style={{ maxWidth: w * CELL, aspectRatio: `${w}/${h}` }}>
      <defs>
        <pattern id="hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="8" height="8" className="h-bg" /><line x1="0" y1="0" x2="0" y2="8" className="h-line" strokeWidth="2.4" />
        </pattern>
      </defs>
      {cells}
      <g className="robot" style={{ transform: `translate(${state.c * CELL}px, ${state.r * CELL}px)` }}>
        <g style={{ transform: `rotate(${angle}deg)`, transformOrigin: `${CELL / 2}px ${CELL / 2}px`, transition: 'transform .25s' }}>
          <rect x={11} y={15} width={34} height={30} rx={9} className={'r-body' + (crashed ? ' crashed' : '')} strokeWidth={3} />
          <circle cx={22} cy={29} r={4} className={'r-eye' + (crashed ? ' crashed' : '')} /><circle cx={34} cy={29} r={4} className={'r-eye' + (crashed ? ' crashed' : '')} />
          <path d="M28 3 L37 13 L19 13 Z" className="r-nose" />
        </g>
      </g>
      {crystals.has(`${state.r},${state.c}`) && (
        <polygon className="crystal under" points={`${state.c * CELL + 47},${state.r * CELL + 3} ${state.c * CELL + 54},${state.r * CELL + 10} ${state.c * CELL + 47},${state.r * CELL + 19} ${state.c * CELL + 40},${state.r * CELL + 10}`}>
          <title>Під роботом кристал</title>
        </polygon>)}
    </svg>
  );
}
export const dirAngle = (d: keyof typeof ANG) => ANG[d];
