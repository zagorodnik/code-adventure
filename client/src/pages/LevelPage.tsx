import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import * as Blockly from 'blockly/core';
import { api, session, store } from '../api';
import { buildToolbox, toJs, toPython, analyze, START_XML } from '../game/blocks';
import { World, Level, State, ErrorCode, ERROR_TEXT, Dir } from '../game/sim';
import { Engine } from '../game/engine';
import Field, { dirAngle } from '../components/Field';
import CodeEditor from '../components/CodeEditor';
import { translate, countLines, PySyntaxError } from '../game/py2js';
import { Stars } from './LevelMap';

const SPEED = 380;
const LEFT: Record<Dir, Dir> = { N: 'W', W: 'S', S: 'E', E: 'N' };
type Mode = 'idle' | 'running' | 'stepping' | 'done';
interface Result { success: boolean; text: string; stars?: number; gained?: number; achievements?: any[]; blocks?: number }

export default function LevelPage() {
  const { id = '' } = useParams(); const nav = useNavigate(); const s = session.get();
  const [level, setLevel] = useState<Level | null>(null);
  const [variant, setVariant] = useState(0);
  const [st, setSt] = useState<State | null>(null);
  const [angle, setAngle] = useState(0);
  const [mode, setMode] = useState<Mode>('idle');
  const [msg, setMsg] = useState('');
  const [result, setResult] = useState<Result | null>(null);
  const [py, setPy] = useState('');
  const [count, setCount] = useState(0);
  const [best, setBest] = useState(0);
  const [code, setCode] = useState('');
  const [activeLine, setActiveLine] = useState<number | null>(null);
  const [errorLine, setErrorLine] = useState<number | null>(null);
  const isPy = level?.mode === 'python';
  const [open, setOpen] = useState<string[]>([]);
  const [order, setOrder] = useState<string[]>([]);
  const div = useRef<HTMLDivElement>(null);
  const ws = useRef<Blockly.WorkspaceSvg | null>(null);
  const eng = useRef<Engine | null>(null);
  const timer = useRef<number>();
  const dirRef = useRef<Dir>('E'); const angRef = useRef(0);

  useEffect(() => { api<any[]>('/levels').then(ls => { setOrder(ls.map(l => l.id)); setOpen(ls.filter(l => !l.locked).map(l => l.id)); }).catch(() => {}); }, [id]);
  useEffect(() => { setLevel(null); setResult(null); setMsg(''); api<Level>(`/levels/${id}`).then(l => { setLevel(l); setBest(l.bestStars || 0); }).catch(e => setMsg(e.message)); }, [id]);

  // Python editor
  useEffect(() => {
    if (!level || level.mode !== 'python') return;
    const c = store.get('aq_py_' + level.id) ?? level.starter ?? '';
    setCode(c); setCount(countLines(c)); reset(0);
    return () => clearTimeout(timer.current);
  }, [level]);
  function editCode(v: string) {
    setCode(v); setCount(countLines(v)); setErrorLine(null); store.set('aq_py_' + level!.id, v);
    if (mode !== 'running') { if (mode !== 'idle') reset(); }
  }
  const studentJs = () => isPy ? translate(code) : toJs(ws.current!);
  const programInfo = () => isPy
    ? { count: countLines(code), usedLoop: /\b(for|while)\b/.test(code), usedProcedure: /\bdef\b/.test(code), usedParam: /\bdef\s+\w+\s*\(\s*\w/.test(code) }
    : analyze(ws.current!);

  // Blockly workspace
  useEffect(() => {
    if (!level || level.mode === 'python' || !div.current) return;
    const w = Blockly.inject(div.current, {
      toolbox: buildToolbox(level.toolbox) as any, renderer: 'zelos', trashcan: true, sounds: false, media: '/media/',
      zoom: { controls: true, wheel: true, startScale: 0.85 }, move: { scrollbars: true, drag: true, wheel: false },
      grid: { spacing: 24, length: 24, colour: getComputedStyle(document.documentElement).getPropertyValue('--grid').trim() || '#E5E0FA', snap: true },
    });
    ws.current = w;
    const saved = store.get('aq_ws_' + level.id);
    try { Blockly.serialization.workspaces.load(saved ? JSON.parse(saved) : START_XML, w); }
    catch { Blockly.serialization.workspaces.load(START_XML, w); }
    if (!w.getTopBlocks(false).some(b => b.type === 'robot_start')) Blockly.serialization.workspaces.load(START_XML, w);
    w.addChangeListener(Blockly.Events.disableOrphans);
    const onChange = (e: Blockly.Events.Abstract) => {
      if (e.isUiEvent) return;
      setCount(analyze(w).count);
      if (level.showPython) setPy(toPython(w));
      store.set('aq_ws_' + level.id, JSON.stringify(Blockly.serialization.workspaces.save(w)));
    };
    w.addChangeListener(onChange);
    setCount(analyze(w).count); if (level.showPython) setPy(toPython(w));
    reset(0);
    return () => { clearTimeout(timer.current); w.dispose(); ws.current = null; };
  }, [level]);

  function reset(v = variant) {
    if (!level) return;
    clearTimeout(timer.current); eng.current = null;
    const w = new World(level.maps[v], level.goal);
    setVariant(v); setSt(w.state()); dirRef.current = w.dir; angRef.current = dirAngle(w.dir); setAngle(angRef.current);
    setMode('idle'); setMsg(''); ws.current?.highlightBlock(null); setActiveLine(null);
  }

  function prepare(): boolean {
    if (!level || (!isPy && !ws.current)) return false;
    const a = programInfo();
    if (a.count === 0) { setMsg('Додай блоки під «▶ коли запущено».'); return false; }
    if (level.require?.includes('procedure') && !a.usedProcedure) { setMsg(ERROR_TEXT.missing_block); return false; }
    if (level.require?.includes('procedure_param') && !a.usedParam) { setMsg('Створи команду з параметром (вхід n) і використай її.'); return false; }
    let js: string;
    try { js = studentJs(); }
    catch (e: any) {
      if (e instanceof PySyntaxError) { setMsg(`Рядок ${e.line}: ${e.message}`); setErrorLine(e.line); return false; }
      throw e;
    }
    reset(variant);
    eng.current = new Engine(js, new World(level.maps[variant], level.goal));
    return true;
  }

  function applyAction() {
    const e = eng.current!; const a = e.next(); const w = e.world;
    if (a) {
      if (a.kind === 'turn') {
        angRef.current += LEFT[dirRef.current] === w.dir ? -90 : 90; dirRef.current = w.dir; setAngle(angRef.current);
      }
      setSt(w.state());
      if (a.blockId?.startsWith('L')) setActiveLine(Number(a.blockId.slice(1)));
      else if (a.blockId) ws.current?.highlightBlock(a.blockId);
    }
    return !(a === null || e.done);
  }

  function tick() {
    if (!eng.current) return;
    const more = applyAction();
    if (more) timer.current = window.setTimeout(tick, SPEED);
    else timer.current = window.setTimeout(finish, SPEED);
  }
  function run() { if (mode === 'running') return; if (mode === 'stepping' && eng.current) { setMode('running'); tick(); return; }
    if (prepare()) { setMode('running'); timer.current = window.setTimeout(tick, 150); } }
  function step() {
    if (mode === 'running') return;
    if (mode !== 'stepping' || !eng.current) { if (!prepare()) return; setMode('stepping'); }
    if (!applyAction()) finish();
  }

  async function finish() {
    if (!level || !eng.current || (!isPy && !ws.current)) return;
    const js = studentJs();
    const rtText = eng.current.errorText;
    let r: { success: boolean; error?: ErrorCode | 'other_map' } = eng.current.world.finish();
    let failMap = -1;
    if (r.success) {
      level.maps.forEach((m, i) => {
        if (i === variant || failMap >= 0) return;
        if (!new Engine(js, new World(m, level.goal)).runToEnd().success) failMap = i;
      });
      if (failMap >= 0) r = { success: false, error: 'other_map' };
    }
    eng.current = null; setMode('done'); ws.current?.highlightBlock(null);
    const a = programInfo();
    const undef = rtText.match(/(\S+) is not defined/);
    const text = r.success ? 'Рівень пройдено!' : r.error === 'other_map'
      ? `На цьому полі програма працює, а на полі ${failMap + 1} — ні. Програма має працювати на всіх полях. Перемкнись на поле ${failMap + 1} і перевір.`
      : r.error === 'runtime' && undef ? `Невідома команда «${undef[1]}». Перевір написання.` : ERROR_TEXT[r.error as ErrorCode];
    try {
      const resp = await api('/attempts', { body: { levelId: level.id, success: r.success, blocks: a.count, error: r.error, usedLoop: a.usedLoop, usedProcedure: a.usedProcedure } });
      if (r.success) setBest(resp.bestStars);
      setResult({ success: r.success, text, stars: resp.stars, gained: resp.gained, achievements: resp.achievements, blocks: a.count });
    } catch (e: any) { setResult({ success: r.success, text: text + ' (Результат не збережено: ' + e.message + ')' }); }
  }

  if (!s || s.role !== 'student') return <Navigate to="/" replace />;
  if (!level) return <div className="page notebook" style={{ minHeight: '100vh' }}>
    <div className="center" style={{ paddingTop: 80 }}><p>{msg || 'Завантаження…'}</p>
      {msg && <Link to="/levels" className="btn primary">До маршруту</Link>}</div></div>;
  const idx = order.indexOf(level.id); const nextId = order.slice(idx + 1).find(x => open.includes(x));
  const crashed = mode === 'done' && result && !result.success;

  return (
    <div className="page level-page">
      <header className="top">
        <Link to="/levels" className="btn ghost">До маршруту</Link>
        <h1 className="level-title"><span className="level-num">{level.id}</span>{level.title}</h1>
        <span className="top-sub">{level.concept}</span><span className="sp" />
        <Stars n={best} />
      </header>
      <div className="level-grid">
        <section className="left">
          <div className="task">{level.description}</div>
          {level.maps.length > 1 && <div className="variants">
            {level.maps.map((_, i) => <button key={i} className={'btn small' + (i === variant ? ' primary' : '')} disabled={mode === 'running'} onClick={() => reset(i)}>Поле {i + 1}</button>)}
          </div>}
          <div className="field-wrap">{st && <Field map={level.maps[variant]} state={st} angle={angle} crashed={!!crashed} />}</div>
          <div className="status">
            <span>{isPy ? 'Рядків' : 'Блоків'}: <b>{count}</b></span>
            <span>На 3 зірки: ≤ <b>{level.optimal}</b></span>
            {level.goal.crystals !== 'all' && <span>Кристалів: <b>{st?.collected ?? 0}</b></span>}
          </div>
          <div className="controls">
            <button className="btn go" onClick={run} disabled={mode === 'running'}>▶ Запустити</button>
            <button className="btn" onClick={step} disabled={mode === 'running'}>⏭ Крок</button>
            <button className="btn" onClick={() => reset()}>↺ Скинути</button>
          </div>
          {msg && <div className="error">{msg}</div>}
          {level.tip && <details className="tip"><summary>💡 Підказка</summary>{level.tip}</details>}
          {isPy && <div className="api-help"><b>Команди:</b> <code>move()</code> <code>turn_left()</code> <code>turn_right()</code> <code>collect()</code><br />
            <b>Перевірки:</b> <code>wall_ahead()</code> <code>wall_left()</code> <code>wall_right()</code> <code>crystal_here()</code> <code>at_goal()</code><br />
            Зірки рахуються за кількістю рядків коду.</div>}
          {level.showPython && <div className="python"><div className="python-h">Твоя програма мовою Python</div><pre>{py}</pre></div>}
        </section>
        <section className="right">{isPy
          ? <CodeEditor value={code} onChange={editCode} activeLine={activeLine} errorLine={errorLine} />
          : <div ref={div} className="blockly" />}</section>
      </div>
      {result && <div className="modal-bg" onClick={() => setResult(null)}>
        <div className="modal" onClick={e => e.stopPropagation()}>
          {result.success ? <>
            <div className="big-stars"><Stars n={result.stars || 0} /></div>
            <h2>{result.text}</h2>
            <p>{isPy ? 'Рядків коду' : 'Використано блоків'}: {result.blocks}. {result.stars! < 3 && `Для трьох зірок — не більше ${level.optimal}.`}</p>
            {!!result.gained && <p className="gain">+{result.gained} балів</p>}
            {result.achievements?.map(a => <div key={a.code} className="badge new">🏅 Нове досягнення: {a.title}</div>)}
            <div className="row">
              {result.stars! < 3 && <button className="btn" onClick={() => { setResult(null); reset(); }}>Зробити коротше</button>}
              {nextId ? <button className="btn primary" onClick={() => nav(`/level/${nextId}`)}>Наступний рівень</button>
                : <button className="btn primary" onClick={() => nav('/levels')}>До маршруту</button>}
            </div>
          </> : <>
            <h2>Ще не вийшло</h2>
            <p>{result.text}</p>
            <div className="row"><button className="btn primary" onClick={() => setResult(null)}>Спробувати ще</button></div>
          </>}
        </div>
      </div>}
    </div>
  );
}
