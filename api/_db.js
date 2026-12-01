// Database access. Production: Neon over HTTP (DATABASE_URL). Tests: an in-memory Postgres (global.__OOZ_DB__).
let impl = null, ready = null;
function db() {
  if (impl) return impl;
  if (global.__OOZ_DB__) return (impl = global.__OOZ_DB__);
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is not set');
  const { neon } = require('@neondatabase/serverless');
  const sql = neon(process.env.DATABASE_URL);
  return (impl = { q: (text, params = []) => sql.query(text, params) });
}
const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS schools (id SERIAL PRIMARY KEY, code TEXT UNIQUE NOT NULL, name TEXT NOT NULL, settings JSONB NOT NULL DEFAULT '{}',
     logo TEXT NOT NULL DEFAULT '', trial_ends TIMESTAMPTZ NOT NULL, license_until TIMESTAMPTZ, created_at TIMESTAMPTZ NOT NULL DEFAULT now())`,
  `CREATE TABLE IF NOT EXISTS users (id SERIAL PRIMARY KEY, school_id INT NOT NULL REFERENCES schools(id) ON DELETE CASCADE, username TEXT NOT NULL, name TEXT NOT NULL,
     role TEXT NOT NULL, pass_hash TEXT NOT NULL, must_change BOOLEAN NOT NULL DEFAULT false, active BOOLEAN NOT NULL DEFAULT true, scope JSONB NOT NULL DEFAULT '{}'::jsonb,
     uid TEXT NOT NULL DEFAULT '', created_at TIMESTAMPTZ NOT NULL DEFAULT now(), UNIQUE (school_id, username))`,
  `CREATE TABLE IF NOT EXISTS sessions (token_hash TEXT PRIMARY KEY, user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires TIMESTAMPTZ NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS login_fails (key TEXT NOT NULL, at TIMESTAMPTZ NOT NULL DEFAULT now())`,
  // the school's structure, from the timetable (Ooz Timetable Studio's .oozschool file, or an Excel file)
  `CREATE TABLE IF NOT EXISTS stages (id SERIAL PRIMARY KEY, school_id INT NOT NULL REFERENCES schools(id) ON DELETE CASCADE, name TEXT NOT NULL, uid TEXT NOT NULL DEFAULT '', sort INT NOT NULL DEFAULT 0)`,
  `CREATE TABLE IF NOT EXISTS depts (id SERIAL PRIMARY KEY, school_id INT NOT NULL REFERENCES schools(id) ON DELETE CASCADE, name TEXT NOT NULL, sort INT NOT NULL DEFAULT 0)`,
  `CREATE TABLE IF NOT EXISTS classes (id SERIAL PRIMARY KEY, school_id INT NOT NULL REFERENCES schools(id) ON DELETE CASCADE, name TEXT NOT NULL, stage_id INT REFERENCES stages(id) ON DELETE SET NULL,
     uid TEXT NOT NULL DEFAULT '', sort INT NOT NULL DEFAULT 0)`,
  `CREATE TABLE IF NOT EXISTS subjects (id SERIAL PRIMARY KEY, school_id INT NOT NULL REFERENCES schools(id) ON DELETE CASCADE, name TEXT NOT NULL, dept_id INT REFERENCES depts(id) ON DELETE SET NULL,
     uid TEXT NOT NULL DEFAULT '', sort INT NOT NULL DEFAULT 0)`,
  `CREATE TABLE IF NOT EXISTS lessons (id SERIAL PRIMARY KEY, school_id INT NOT NULL REFERENCES schools(id) ON DELETE CASCADE, class_id INT NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
     subject_id INT NOT NULL REFERENCES subjects(id) ON DELETE CASCADE, teacher_id INT REFERENCES users(id) ON DELETE SET NULL, day INT NOT NULL, period INT NOT NULL,
     start_t TEXT NOT NULL DEFAULT '', end_t TEXT NOT NULL DEFAULT '')`,
  // a plan: one lesson of a track (class + subject) in a week, at its position among the week's lessons
  `CREATE TABLE IF NOT EXISTS plans (id SERIAL PRIMARY KEY, school_id INT NOT NULL REFERENCES schools(id) ON DELETE CASCADE, class_id INT NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
     subject_id INT NOT NULL REFERENCES subjects(id) ON DELETE CASCADE, wk TEXT NOT NULL, pos INT NOT NULL, unit TEXT NOT NULL DEFAULT '', title TEXT NOT NULL,
     objectives TEXT NOT NULL DEFAULT '', exercises TEXT NOT NULL DEFAULT '', homework TEXT NOT NULL DEFAULT '', resources JSONB NOT NULL DEFAULT '[]'::jsonb,
     carried_from TEXT NOT NULL DEFAULT '', moved BOOLEAN NOT NULL DEFAULT false, by_user INT, updated_at TIMESTAMPTZ NOT NULL DEFAULT now())`,
  `CREATE UNIQUE INDEX IF NOT EXISTS plans_slot ON plans (class_id, subject_id, wk, pos)`,
  `CREATE INDEX IF NOT EXISTS plans_wk ON plans (school_id, wk)`,
  // a lesson that did not take place (the teacher was away): its plan and the ones after it move on
  `CREATE TABLE IF NOT EXISTS absences (id SERIAL PRIMARY KEY, school_id INT NOT NULL REFERENCES schools(id) ON DELETE CASCADE, teacher_id INT, class_id INT NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
     subject_id INT NOT NULL REFERENCES subjects(id) ON DELETE CASCADE, date TEXT NOT NULL, period INT NOT NULL, reason TEXT NOT NULL DEFAULT '', by_user INT, at TIMESTAMPTZ NOT NULL DEFAULT now(),
     UNIQUE (class_id, subject_id, date, period))`,
  // a teacher's week: sent, approved by the head of department, or returned with a note
  `CREATE TABLE IF NOT EXISTS weeks (school_id INT NOT NULL REFERENCES schools(id) ON DELETE CASCADE, teacher_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE, wk TEXT NOT NULL,
     state TEXT NOT NULL, note TEXT NOT NULL DEFAULT '', by_user INT, at TIMESTAMPTZ NOT NULL DEFAULT now(), PRIMARY KEY (teacher_id, wk))`,
  `CREATE TABLE IF NOT EXISTS audit (id BIGSERIAL PRIMARY KEY, school_id INT NOT NULL REFERENCES schools(id) ON DELETE CASCADE, user_id INT, at TIMESTAMPTZ NOT NULL DEFAULT now(),
     action TEXT NOT NULL, detail JSONB NOT NULL DEFAULT '{}')`,
  `CREATE INDEX IF NOT EXISTS lessons_school ON lessons (school_id)`,
  `CREATE INDEX IF NOT EXISTS absences_school ON absences (school_id, date)`,
];
async function q(text, params) { await ensure(); return db().q(text, params || []); }
function ensure() {
  if (!ready) ready = (async () => { for (const s of SCHEMA) await db().q(s, []); })().catch(e => { ready = null; throw e; });
  return ready;
}
module.exports = { q, ensure, _reset: () => { impl = null; ready = null; } };
