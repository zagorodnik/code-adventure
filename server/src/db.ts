import pg from 'pg';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Neon дає два рядки: DATABASE_URL (пулований, -pooler) — для запитів застосунку,
// DATABASE_URL_UNPOOLED (пряме з'єднання) — для створення схеми під час старту.
// sslmode=require у pg 8 вже означає повну перевірку сертифіката (verify-full); пишемо це явно,
// щоб прибрати попередження і не послабити захист після оновлення до pg 9.
const strictSsl = (url: string) => url.replace(/sslmode=require\b/, 'sslmode=verify-full');
const DB_URL = strictSsl(process.env.DATABASE_URL || 'postgres://localhost:5432/kodopryhoda');
const DB_URL_DIRECT = strictSsl(process.env.DATABASE_URL_UNPOOLED || DB_URL);
// Якщо sslmode задано в самому рядку (Neon), TLS налаштовує pg; DATABASE_SSL — запасний варіант.
const sslFor = (url: string) =>
  url.includes('sslmode=') ? undefined
  : process.env.DATABASE_SSL === 'true' ? { rejectUnauthorized: false } : undefined;

export const pool = new pg.Pool({ connectionString: DB_URL, ssl: sslFor(DB_URL), max: 10 });

export const q = async <T = any>(text: string, params: any[] = []) => (await pool.query(text, params)).rows as T[];

const SCHEMA = `
CREATE TABLE IF NOT EXISTS teachers (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS classes (
  id SERIAL PRIMARY KEY,
  teacher_id INT NOT NULL REFERENCES teachers(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  grade INT NOT NULL,
  code TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS students (
  id SERIAL PRIMARY KEY,
  class_id INT NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  pin TEXT NOT NULL,
  points INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (class_id, name)
);
CREATE TABLE IF NOT EXISTS levels (
  id TEXT PRIMARY KEY,
  grade INT NOT NULL,
  ord INT NOT NULL,
  title TEXT NOT NULL,
  optimal INT NOT NULL,
  data JSONB NOT NULL
);
CREATE TABLE IF NOT EXISTS attempts (
  id SERIAL PRIMARY KEY,
  student_id INT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  level_id TEXT NOT NULL REFERENCES levels(id) ON DELETE CASCADE,
  success BOOLEAN NOT NULL,
  blocks INT NOT NULL,
  error TEXT,
  stars INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE classes ADD COLUMN IF NOT EXISTS all_levels BOOLEAN NOT NULL DEFAULT false;
CREATE INDEX IF NOT EXISTS attempts_student_level ON attempts(student_id, level_id);
CREATE TABLE IF NOT EXISTS student_achievements (
  student_id INT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (student_id, code)
);
`;

export const LEVELS_DIR = process.env.LEVELS_DIR || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../levels');

export async function initDb() {
  const db = new pg.Client({ connectionString: DB_URL_DIRECT, ssl: sslFor(DB_URL_DIRECT) });
  await db.connect();
  try {
  await db.query(SCHEMA);
  const files = fs.readdirSync(LEVELS_DIR).filter(f => f.endsWith('.json'));
  for (const f of files) {
    const lv = JSON.parse(fs.readFileSync(path.join(LEVELS_DIR, f), 'utf8'));
    await db.query(
      `INSERT INTO levels (id, grade, ord, title, optimal, data) VALUES ($1,$2,$3,$4,$5,$6)
       ON CONFLICT (id) DO UPDATE SET grade=$2, ord=$3, title=$4, optimal=$5, data=$6`,
      [lv.id, lv.grade, lv.order, lv.title, lv.optimal, lv]);
  }
  console.log(`DB ready, ${files.length} levels loaded`);
  } finally { await db.end(); }
}
