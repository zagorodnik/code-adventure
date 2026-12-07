import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { api, session } from '../api';
import Logo from '../components/Logo';

interface Cls { id: number; name: string; grade: number; code: string; students: number; all_levels: boolean }
const ERR: Record<string, string> = { crash: 'врізався в стіну', no_crystal: 'збирав там, де немає кристала', not_reached: 'не дійшов до фінішу',
  crystals_left: 'зібрав не всі кристали', wrong_crystals: 'не та кількість кристалів', infinite: 'нескінченний цикл', other_map: 'не працює на іншому полі', runtime: 'помилка програми' };

export default function Teacher() {
  const s = session.get(); const nav = useNavigate();
  const [classes, setClasses] = useState<Cls[]>([]); const [sel, setSel] = useState<number | null>(null);
  const [data, setData] = useState<any>(null); const [form, setForm] = useState({ name: '', grade: '6' }); const [err, setErr] = useState('');
  const [onlyGrade, setOnlyGrade] = useState(false);
  const load = () => api<Cls[]>('/teacher/classes').then(c => { setClasses(c); if (c.length && sel === null) setSel(c[0].id); });
  useEffect(() => { if (s?.role === 'teacher') load(); }, []);
  useEffect(() => { if (sel) api(`/teacher/classes/${sel}/progress`).then(setData); }, [sel]);
  if (!s || s.role !== 'teacher') return <Navigate to="/" replace />;

  async function create(e: React.FormEvent) {
    e.preventDefault(); setErr('');
    try { const c = await api('/teacher/classes', { body: { name: form.name, grade: Number(form.grade) } }); setForm({ ...form, name: '' }); await load(); setSel(c.id); }
    catch (e: any) { setErr(e.message); }
  }
  const stat = (sid: number, lid: string) => data?.stats.find((x: any) => x.student_id === sid && x.level_id === lid);
  const levels = (data?.levels || []).filter((l: any) => !onlyGrade || l.grade === data.class.grade);

  return (
    <div className="page">
      <header className="top">
        <Logo /><span className="top-sub">кабінет учителя</span><span className="sp" />
        <span className="chip">{s.name}</span>
        <Link to="/about" className="btn ghost">Про проєкт</Link>
        <button className="btn ghost" onClick={() => { session.clear(); nav('/'); }}>Вийти</button>
      </header>
      <main className="teacher">
        <aside className="classes">
          <h3>Класи</h3>
          {classes.map(c => <button key={c.id} className={'class-item' + (c.id === sel ? ' on' : '')} onClick={() => setSel(c.id)}>
            <b>{c.name}</b><span className="muted">{c.students} учн.</span></button>)}
          <form onSubmit={create} className="form small">
            <label>Новий клас<input placeholder="напр. 6-А" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} required /></label>
            <label>Рік навчання<select value={form.grade} onChange={e => setForm({ ...form, grade: e.target.value })}>
              {[5, 6, 7, 8, 9, 10, 11, 12].map(g => <option key={g} value={g}>{g} клас</option>)}</select></label>
            {err && <div className="error">{err}</div>}
            <button className="btn primary">Створити клас</button>
          </form>
        </aside>
        <section className="progress">
          {!data ? <p className="muted">Створіть клас, щоб отримати код для учнів.</p> : <>
            <div className="class-head">
              <div><h2>{data.class.name}</h2><span className="muted">{data.class.grade} клас, учнів: {data.students.length}</span></div>
              <div className="code-box">Код для входу учнів<b>{data.class.code}</b></div>
            </div>
            <label className="check"><input type="checkbox" checked={!!data.class.all_levels} onChange={async e => {
              const c = await api(`/teacher/classes/${data.class.id}`, { method: 'PATCH', body: { all_levels: e.target.checked } });
              setData({ ...data, class: { ...data.class, all_levels: c.all_levels } }); }} />
              Відкрити учням рівні старших класів <span className="muted">(рівні свого і молодших класів відкриті завжди)</span></label>
            <label className="check"><input type="checkbox" checked={onlyGrade} onChange={e => setOnlyGrade(e.target.checked)} /> Показувати лише рівні {data.class.grade} класу</label>
            {data.students.length === 0 ? <p className="muted">Учні ще не входили. Дайте їм код класу — вони з’являться тут після першого входу.</p> :
            <div className="table-wrap"><table className="prog">
              <thead><tr><th>Учень</th><th>Бали</th>{levels.map((l: any) => <th key={l.id} title={l.title}>{l.id}</th>)}</tr></thead>
              <tbody>
                {data.students.map((st: any) => <tr key={st.id}><td>{st.name}</td><td>{st.points}</td>
                  {levels.map((l: any) => { const x = stat(st.id, l.id);
                    if (!x) return <td key={l.id} className="none">–</td>;
                    return <td key={l.id} className={x.solved ? 'ok' : 'stuck'} title={`Спроб: ${x.attempts}`}>
                      {x.solved ? '★'.repeat(x.stars) : '✗'}<small>{x.attempts}</small></td>; })}
                </tr>)}
                <tr className="sum"><td>Пройшли</td><td />{levels.map((l: any) => {
                  const xs = data.stats.filter((x: any) => x.level_id === l.id);
                  return <td key={l.id}>{xs.filter((x: any) => x.solved).length}/{data.students.length}</td>; })}</tr>
              </tbody></table></div>}
            <p className="legend muted">★ — пройдено (кількість зірок), ✗ — пробував, але не пройшов, мале число — кількість спроб.</p>
            {data.errors.length > 0 && <><h3>Типові помилки</h3><ul className="errors">
              {[...data.errors].sort((a: any, b: any) => b.n - a.n).slice(0, 8).map((e: any, i: number) =>
                <li key={i}>Рівень {e.level_id}: {ERR[e.error] || e.error} — {e.n} раз(и)</li>)}</ul></>}
          </>}
        </section>
      </main>
    </div>
  );
}
