import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { api, session } from '../api';
import Logo from '../components/Logo';

interface Lv { id: string; grade: number; ord: number; title: string; concept: string; stars: number; solved: boolean; locked: boolean }
export const Stars = ({ n }: { n: number }) =>
  <span className="stars" aria-label={`${n} з 3 зірок`}>{[1, 2, 3].map(i => <span key={i} className={i <= n ? 'on' : ''}>★</span>)}</span>;

const STEP = 132, TOP = 70;

/** Level route drawn in pen across a notebook page; grades are noted in the red margin. */
export default function LevelMap() {
  const s = session.get(); const nav = useNavigate();
  const [levels, setLevels] = useState<Lv[]>([]); const [me, setMe] = useState<any>(null);
  const mine = useRef<HTMLDivElement>(null);
  useEffect(() => { if (s?.role === 'student') { api('/levels').then(setLevels); api('/me').then(setMe); } }, []);
  useEffect(() => { mine.current?.scrollIntoView({ block: 'center' }); }, [levels.length]);
  if (!s || s.role !== 'student') return <Navigate to="/" replace />;

  const pts = levels.map((_, i) => ({ x: i % 2 === 0 ? 30 : 70, y: TOP + i * STEP }));
  const height = TOP * 2 + Math.max(0, levels.length - 1) * STEP;
  const d = pts.map((p, i) => i === 0 ? `M${p.x} ${p.y}` : `C${pts[i - 1].x} ${(pts[i - 1].y + p.y) / 2} ${p.x} ${(pts[i - 1].y + p.y) / 2} ${p.x} ${p.y}`).join(' ');
  const firstOfGrade = (i: number) => i === 0 || levels[i - 1].grade !== levels[i].grade;
  const solvedCount = levels.filter(l => l.solved).length;

  return (
    <div className="page notebook">
      <header className="top">
        <Logo />
        <span className="sp" />
        {me && <span className="chip">{me.points} балів</span>}
        <span className="chip who">{s.name}, {s.className}</span>
        <Link to="/about" className="btn ghost">Про проєкт</Link>
        <button className="btn ghost" onClick={() => { session.clear(); nav('/'); }}>Вийти</button>
      </header>
      <main className="route-page">
        <div className="route-intro">
          <h1>Твій маршрут</h1>
          <p>Пройдено {solvedCount} з {levels.length} рівнів. Рівні твого класу і молодших відкриті, старші відкриває вчитель.</p>
          {me?.achievements?.length > 0 && <div className="ach-row">
            {me.achievements.map((a: any) => <span key={a.code} className="badge" title={a.description}>{a.title}</span>)}
          </div>}
        </div>
        <div className="route" style={{ height }}>
          <svg className="route-line" viewBox={`0 0 100 ${height}`} preserveAspectRatio="none" aria-hidden="true">
            <path d={d} />
          </svg>
          {levels.map((l, i) => (
            <div key={l.id}>
              {firstOfGrade(i) && <div className={'margin-note' + (l.grade === s.grade ? ' mine' : '')} style={{ top: pts[i].y - 14 }}
                ref={l.grade === s.grade ? mine : undefined} title={l.grade === s.grade ? 'Твій клас' : undefined}>{l.grade} клас</div>}
              {l.locked
                ? <div className="stop locked" style={{ left: `${pts[i].x}%`, top: pts[i].y }} title="Цей рівень відкриє вчитель">
                    <span className="stop-num">{l.id}</span><span className="stop-title">{l.title}</span><span className="stop-concept">Закрито</span>
                  </div>
                : <Link to={`/level/${l.id}`} className={'stop' + (l.solved ? ' solved' : '')} style={{ left: `${pts[i].x}%`, top: pts[i].y }}>
                    {l.solved && <span className="stop-check" aria-label="Пройдено" title="Пройдено">✓</span>}
                    <span className="stop-num">{l.id}</span><span className="stop-title">{l.title}</span>
                    <span className="stop-concept">{l.concept}</span><Stars n={l.stars} />
                  </Link>}
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
