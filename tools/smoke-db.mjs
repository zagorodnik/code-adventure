// Наскрізна перевірка: застосунок ↔ база (Neon або локальна).
// 1) у першому терміналі:  npm start
// 2) у другому:            node tools/smoke-db.mjs
// Скрипт створює тестового вчителя/клас/учня, проходить рівень 5.1, перевіряє дані
// прямо в базі й видаляє все, що створив.
import { createRequire } from 'node:module';
const require = createRequire(new URL('../server/package.json', import.meta.url));
const dotenv = require('dotenv');
const pg = require('pg');
dotenv.config({ path: [new URL('../.env.local', import.meta.url).pathname, new URL('../server/.env', import.meta.url).pathname], quiet: true });

const BASE = process.env.SMOKE_URL || `http://localhost:${process.env.PORT || 3001}`;
const tag = `smoke-${Date.now()}`;
let teacherId = null;
const ok = (m) => console.log('  ✓', m);
const api = async (path, { method = 'GET', body, token } = {}) => {
  const r = await fetch(BASE + path, { method, headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) }, body: body && JSON.stringify(body) });
  const data = await r.json().catch(() => null);
  if (!r.ok) throw new Error(`${method} ${path} → ${r.status} ${JSON.stringify(data)}`);
  return data;
};
const url = (process.env.DATABASE_URL || '').replace(/sslmode=require\b/, 'sslmode=verify-full');
const db = new pg.Client({ connectionString: url });

try {
  const host = url ? new URL(url).hostname : '(не задано)';
  console.log(`Сервер: ${BASE}\nБаза:   ${host}${host.includes('neon.tech') ? '  ← Neon' : ''}\n`);

  await api('/api/health'); ok('сервер живий (/api/health)');

  const t = await api('/api/teacher/register', { method: 'POST', body: { name: 'Smoke Test', email: `${tag}@example.com`, password: 'smoke-pass-123' } });
  ok('вчителя зареєстровано');
  const cls = await api('/api/teacher/classes', { method: 'POST', token: t.token, body: { name: tag, grade: 5 } });
  ok(`клас створено, код ${cls.code}`);

  const s = await api('/api/student/login', { method: 'POST', body: { code: cls.code, name: 'Тест Учень', pin: '1234' } });
  ok('учень увійшов');
  const levels = await api('/api/levels', { token: s.token });
  ok(`рівнів у базі: ${levels.length}`);
  const lv = await api('/api/levels/5.1', { token: s.token });
  const res = await api('/api/attempts', { method: 'POST', token: s.token, body: { levelId: '5.1', success: true, blocks: lv.optimal, usedLoop: false, usedProcedure: false } });
  ok(`рівень 5.1 зараховано: ${res.stars}★, +${res.gained} балів`);

  const prog = await api(`/api/teacher/classes/${cls.id}/progress`, { token: t.token });
  ok(`кабінет учителя бачить учнів: ${prog.students.length}`);

  await db.connect();
  const [row] = (await db.query(
    `SELECT t.id AS teacher_id, count(a.*)::int AS attempts, max(a.stars) AS stars
       FROM teachers t JOIN classes c ON c.teacher_id=t.id JOIN students st ON st.class_id=c.id
       LEFT JOIN attempts a ON a.student_id=st.id WHERE t.email=$1 GROUP BY t.id`, [`${tag}@example.com`])).rows;
  teacherId = row.teacher_id;
  ok(`у базі напряму: спроб ${row.attempts}, зірок ${row.stars}`);
  console.log('\nУСЕ ПРАЦЮЄ ✅');
} catch (e) {
  console.error('\n✗ ПОМИЛКА:', e.message); process.exitCode = 1;
} finally {
  try {
    if (!db._connected) await db.connect();
    const r = await db.query('DELETE FROM teachers WHERE email=$1', [`${tag}@example.com`]);
    console.log(`Прибрано тестових записів учителя: ${r.rowCount} (клас, учень і спроби — каскадом)`);
  } catch (e) { console.error('Прибирання не вдалося:', e.message); }
  await db.end().catch(() => {});
}
