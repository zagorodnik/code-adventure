import './env.js';
import { fileURLToPath } from 'node:url';
import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import path from 'node:path';
import fs from 'node:fs';
import { q, initDb } from './db.js';

const app = express();
app.use(cors());
app.use(express.json({ limit: '200kb' }));
const SECRET = process.env.JWT_SECRET || 'dev-secret-change-me';
if (process.env.NODE_ENV === 'production' && !process.env.JWT_SECRET) {
  console.error('JWT_SECRET не задано: на сервері це обов’язково'); process.exit(1);
}

type Auth = { role: 'teacher' | 'student'; id: number };
declare global { namespace Express { interface Request { auth?: Auth } } }

const sign = (a: Auth) => jwt.sign(a, SECRET, { expiresIn: '30d' });
const need = (role: Auth['role']) => (req: Request, res: Response, next: NextFunction) => {
  try {
    const t = (req.headers.authorization || '').replace('Bearer ', '');
    const a = jwt.verify(t, SECRET) as Auth;
    if (a.role !== role) return res.status(403).json({ error: 'Немає доступу' });
    req.auth = a; next();
  } catch { res.status(401).json({ error: 'Потрібно увійти' }); }
};
const wrap = (fn: (req: Request, res: Response) => Promise<any>) => (req: Request, res: Response) =>
  fn(req, res).catch(e => { console.error(e); res.status(500).json({ error: 'Помилка сервера' }); });

// ---------- stars & achievements ----------
export function starsFor(blocks: number, optimal: number) {
  if (blocks <= optimal) return 3;
  if (blocks <= optimal + 2) return 2;
  return 1;
}
export const ACHIEVEMENTS: Record<string, { title: string; description: string }> = {
  first_win: { title: 'Перша перемога', description: 'Пройти перший рівень' },
  first_loop: { title: 'Перший цикл', description: 'Пройти рівень з циклом' },
  no_errors: { title: 'Без помилок', description: 'Пройти рівень з першої спроби' },
  shortest: { title: 'Найкоротший код', description: 'Отримати три зірки' },
  own_command: { title: 'Своя команда', description: 'Пройти рівень з власною процедурою' },
  grade_done: { title: 'Клас пройдено', description: 'Пройти всі рівні свого класу на три зірки' },
};

// ---------- teacher ----------
app.post('/api/teacher/register', wrap(async (req, res) => {
  const { name, email, password } = req.body || {};
  if (!name || !email || !password || String(password).length < 6)
    return res.status(400).json({ error: 'Вкажіть ім’я, e-mail і пароль (мінімум 6 символів)' });
  const ex = await q('SELECT id FROM teachers WHERE email=$1', [String(email).toLowerCase()]);
  if (ex.length) return res.status(400).json({ error: 'Такий e-mail уже зареєстровано' });
  const [t] = await q('INSERT INTO teachers (name,email,password_hash) VALUES ($1,$2,$3) RETURNING id,name',
    [name, String(email).toLowerCase(), await bcrypt.hash(password, 10)]);
  res.json({ token: sign({ role: 'teacher', id: t.id }), name: t.name });
}));

app.post('/api/teacher/login', wrap(async (req, res) => {
  const { email, password } = req.body || {};
  const [t] = await q('SELECT * FROM teachers WHERE email=$1', [String(email || '').toLowerCase()]);
  if (!t || !(await bcrypt.compare(String(password || ''), t.password_hash)))
    return res.status(400).json({ error: 'Невірний e-mail або пароль' });
  res.json({ token: sign({ role: 'teacher', id: t.id }), name: t.name });
}));

const genCode = () => Array.from({ length: 6 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 32)]).join('');

app.get('/api/teacher/classes', need('teacher'), wrap(async (req, res) => {
  res.json(await q(`SELECT c.id, c.name, c.grade, c.code, c.all_levels, (SELECT count(*)::int FROM students s WHERE s.class_id=c.id) AS students
    FROM classes c WHERE teacher_id=$1 ORDER BY c.grade, c.name`, [req.auth!.id]));
}));

app.post('/api/teacher/classes', need('teacher'), wrap(async (req, res) => {
  const { name, grade } = req.body || {};
  const g = Number(grade);
  if (!name || !(g >= 5 && g <= 12)) return res.status(400).json({ error: 'Вкажіть назву класу і рік навчання (5–12)' });
  let code = genCode();
  while ((await q('SELECT 1 FROM classes WHERE code=$1', [code])).length) code = genCode();
  const [c] = await q('INSERT INTO classes (teacher_id,name,grade,code) VALUES ($1,$2,$3,$4) RETURNING *', [req.auth!.id, name, g, code]);
  res.json(c);
}));

app.get('/api/teacher/classes/:id/progress', need('teacher'), wrap(async (req, res) => {
  const [c] = await q('SELECT * FROM classes WHERE id=$1 AND teacher_id=$2', [req.params.id, req.auth!.id]);
  if (!c) return res.status(404).json({ error: 'Клас не знайдено' });
  const levels = await q('SELECT id, grade, ord, title, optimal FROM levels ORDER BY grade, ord');
  const students = await q('SELECT id, name, points FROM students WHERE class_id=$1 ORDER BY name', [c.id]);
  const stats = await q(`SELECT a.student_id, a.level_id, count(*)::int AS attempts,
      max(a.stars)::int AS stars, bool_or(a.success) AS solved,
      max(a.created_at) AS last_at
    FROM attempts a JOIN students s ON s.id=a.student_id WHERE s.class_id=$1
    GROUP BY a.student_id, a.level_id`, [c.id]);
  const errors = await q(`SELECT a.level_id, a.error, count(*)::int AS n FROM attempts a JOIN students s ON s.id=a.student_id
    WHERE s.class_id=$1 AND NOT a.success AND a.error IS NOT NULL GROUP BY a.level_id, a.error`, [c.id]);
  res.json({ class: c, levels, students, stats, errors });
}));

app.patch('/api/teacher/classes/:id', need('teacher'), wrap(async (req, res) => {
  const [c] = await q('UPDATE classes SET all_levels=$1 WHERE id=$2 AND teacher_id=$3 RETURNING *', [!!req.body?.all_levels, req.params.id, req.auth!.id]);
  if (!c) return res.status(404).json({ error: 'Клас не знайдено' });
  res.json(c);
}));

app.delete('/api/teacher/students/:id', need('teacher'), wrap(async (req, res) => {
  await q(`DELETE FROM students s USING classes c WHERE s.id=$1 AND s.class_id=c.id AND c.teacher_id=$2`, [req.params.id, req.auth!.id]);
  res.json({ ok: true });
}));

// ---------- student ----------
app.post('/api/student/login', wrap(async (req, res) => {
  const code = String(req.body?.code || '').trim().toUpperCase();
  const name = String(req.body?.name || '').trim().replace(/\s+/g, ' ');
  const pin = String(req.body?.pin || '').trim();
  if (!code || !name || !/^\d{4}$/.test(pin)) return res.status(400).json({ error: 'Вкажіть код класу, ім’я та PIN із 4 цифр' });
  const [c] = await q('SELECT * FROM classes WHERE code=$1', [code]);
  if (!c) return res.status(400).json({ error: 'Клас з таким кодом не знайдено' });
  let [s] = await q('SELECT * FROM students WHERE class_id=$1 AND lower(name)=lower($2)', [c.id, name]);
  if (s && s.pin !== pin) return res.status(400).json({ error: 'Невірний PIN. Якщо ти забув PIN, звернись до вчителя' });
  if (!s) [s] = await q('INSERT INTO students (class_id,name,pin) VALUES ($1,$2,$3) RETURNING *', [c.id, name, pin]);
  res.json({ token: sign({ role: 'student', id: s.id }), name: s.name, className: c.name, grade: c.grade });
}));

// level access: own grade and below; all grades if the teacher opened them
async function access(sid: number) {
  const [c] = await q('SELECT c.grade, c.all_levels FROM students s JOIN classes c ON c.id=s.class_id WHERE s.id=$1', [sid]);
  return (grade: number) => !!c && (c.all_levels || grade <= c.grade);
}
const LOCKED = 'Цей рівень поки закритий. Попроси вчителя відкрити його.';

async function studentInfo(id: number) {
  const [s] = await q(`SELECT s.id, s.name, s.points, c.name AS class_name, c.grade FROM students s JOIN classes c ON c.id=s.class_id WHERE s.id=$1`, [id]);
  const ach = await q('SELECT code FROM student_achievements WHERE student_id=$1', [id]);
  return { ...s, achievements: ach.map(a => ({ code: a.code, ...ACHIEVEMENTS[a.code] })) };
}

app.get('/api/me', need('student'), wrap(async (req, res) => res.json(await studentInfo(req.auth!.id))));

app.get('/api/levels', need('student'), wrap(async (req, res) => {
  const levels = await q(`SELECT l.id, l.grade, l.ord, l.title, l.data->>'concept' AS concept,
      coalesce(max(a.stars),0)::int AS stars, coalesce(bool_or(a.success),false) AS solved
    FROM levels l LEFT JOIN attempts a ON a.level_id=l.id AND a.student_id=$1
    GROUP BY l.id ORDER BY l.grade, l.ord`, [req.auth!.id]);
  const can = await access(req.auth!.id);
  res.json(levels.map((l: any) => ({ ...l, locked: !can(l.grade) })));
}));

app.get('/api/levels/:id', need('student'), wrap(async (req, res) => {
  const [l] = await q('SELECT data FROM levels WHERE id=$1', [req.params.id]);
  if (!l) return res.status(404).json({ error: 'Рівень не знайдено' });
  if (!(await access(req.auth!.id))(l.data.grade)) return res.status(403).json({ error: LOCKED });
  const [best] = await q('SELECT coalesce(max(stars),0)::int AS stars FROM attempts WHERE student_id=$1 AND level_id=$2', [req.auth!.id, req.params.id]);
  res.json({ ...l.data, bestStars: best.stars });
}));

app.post('/api/attempts', need('student'), wrap(async (req, res) => {
  const sid = req.auth!.id;
  const { levelId, success, blocks, error, usedLoop, usedProcedure } = req.body || {};
  const [l] = await q('SELECT * FROM levels WHERE id=$1', [levelId]);
  if (!l) return res.status(404).json({ error: 'Рівень не знайдено' });
  if (!(await access(sid))(l.grade)) return res.status(403).json({ error: LOCKED });
  const nBlocks = Math.max(0, Number(blocks) || 0);
  const stars = success ? starsFor(nBlocks, l.optimal) : 0;
  const [prev] = await q('SELECT coalesce(max(stars),0)::int AS stars, count(*)::int AS n FROM attempts WHERE student_id=$1 AND level_id=$2', [sid, levelId]);
  await q('INSERT INTO attempts (student_id, level_id, success, blocks, error, stars) VALUES ($1,$2,$3,$4,$5,$6)',
    [sid, levelId, !!success, nBlocks, success ? null : String(error || 'unknown').slice(0, 40), stars]);
  // points: 10 per star, only for improvement
  const gained = Math.max(0, stars - prev.stars) * 10;
  if (gained) await q('UPDATE students SET points=points+$1 WHERE id=$2', [gained, sid]);
  const newAch: string[] = [];
  if (success) {
    const give = async (code: string) => {
      const r = await q('INSERT INTO student_achievements (student_id, code) VALUES ($1,$2) ON CONFLICT DO NOTHING RETURNING code', [sid, code]);
      if (r.length) newAch.push(code);
    };
    await give('first_win');
    if (usedLoop) await give('first_loop');
    if (prev.n === 0) await give('no_errors');
    if (stars === 3) await give('shortest');
    if (usedProcedure) await give('own_command');
    const [me] = await q('SELECT c.grade FROM students s JOIN classes c ON c.id=s.class_id WHERE s.id=$1', [sid]);
    const [g] = await q(`SELECT count(*)::int AS total, count(*) FILTER (WHERE best=3)::int AS done FROM (
        SELECT l.id, coalesce(max(a.stars),0) AS best FROM levels l LEFT JOIN attempts a ON a.level_id=l.id AND a.student_id=$1
        WHERE l.grade=$2 GROUP BY l.id) t`, [sid, me.grade]);
    if (g.total > 0 && g.total === g.done) await give('grade_done');
  }
  res.json({ stars, bestStars: Math.max(stars, prev.stars), gained, achievements: newAch.map(c => ({ code: c, ...ACHIEVEMENTS[c] })) });
}));

// ---------- health check (Fly.io) ----------
app.get('/api/health', (_req, res) => res.json({ ok: true }));

// ---------- static client ----------
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const clientDist = process.env.CLIENT_DIST || path.join(ROOT, 'client/dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get(/^\/(?!api).*/, (_req, res) => res.sendFile(path.join(clientDist, 'index.html')));
}

const PORT = Number(process.env.PORT || 3001);
initDb().then(() => app.listen(PORT, '0.0.0.0', () => console.log(`КодоПригода API: http://localhost:${PORT}`)))
  .catch(e => { console.error('DB init failed:', e.message); process.exit(1); });
