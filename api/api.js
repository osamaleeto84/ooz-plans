// Ooz Plans — every call is POST /api with {op, ...}. Signed-in calls carry "Authorization: Bearer <token>".
// Each school sees only its own rows: every query below is bound to the caller's school_id.
const { q } = require('./_db');
const H = require('./_http');
const C = require('./_core');
const { Fail } = H;

const TRIAL_DAYS = 30, SESSION_DAYS = 30;
const ROLES = ['admin', 'teacher'];
const RESOURCES = ['السبورة', 'جهاز العرض', 'أوراق عمل', 'كتاب الطالب', 'وسائل حسية', 'مختبر'];
const DEFAULTS = { schoolName: '', weekStart: 0, days: [0, 1, 2, 3, 4], termStart: '', approval: true, resources: RESOURCES };

// ---------- small helpers ----------
const str = (v, max) => String(v == null ? '' : v).trim().slice(0, max);
const int = v => (Number.isFinite(+v) ? Math.trunc(+v) : 0);
const bad = (code, msg) => new Fail(400, code, msg);
async function one(sql, p) { const r = await q(sql, p); return r[0] || null; }
function status(s) {
  const now = Date.now(), lic = s.license_until ? new Date(s.license_until).getTime() : 0, trial = new Date(s.trial_ends).getTime();
  if (lic > now) return { state: 'licensed', until: s.license_until, daysLeft: Math.ceil((lic - now) / 864e5) };
  if (trial > now) return { state: 'trial', until: s.trial_ends, daysLeft: Math.ceil((trial - now) / 864e5) };
  return { state: 'expired', until: lic ? s.license_until : s.trial_ends, daysLeft: 0 };
}
function settingsOf(s) { const st = Object.assign({}, DEFAULTS, s.settings || {}); if (!st.schoolName) st.schoolName = s.name; return st; }
/* What an account may see and do besides its own teaching: principal (sees everything, the last approval), stages it
   directs as academic director, departments it heads, supervisor (absences). The system administrator (role admin)
   manages the school, the timetable and the accounts. */
const scopeOf = u => C.scopeOf(u);
const userOut = u => ({ id: u.id, username: u.username, name: u.name, role: u.role, active: u.active, mustChange: u.must_change, scope: scopeOf(u) });
async function audit(ctx, action, detail) { await q('INSERT INTO audit (school_id, user_id, action, detail) VALUES ($1,$2,$3,$4::jsonb)', [ctx.school.id, ctx.user.id, action, JSON.stringify(detail || {})]); }
async function session(user) {
  const t = H.token();
  await q(`INSERT INTO sessions (token_hash, user_id, expires) VALUES ($1, $2, now() + interval '${SESSION_DAYS} days')`, [H.sha(t), user.id]);
  await q('DELETE FROM sessions WHERE expires < now()', []);
  return t;
}
const isAdmin = ctx => ctx.user.role === 'admin';
const canAbsence = ctx => { const sc = scopeOf(ctx.user); return isAdmin(ctx) || sc.principal || sc.supervisor || sc.stages.length > 0; };
/* who reviews a teacher's weeks, from the school's accounts and timetable */
async function chainData(sid, st) {
  const [users, lessons, subjects, classes] = await Promise.all([q('SELECT id, role, active, scope FROM users WHERE school_id=$1', [sid]), lessonsOf(sid),
    q('SELECT id, dept_id FROM subjects WHERE school_id=$1', [sid]), q('SELECT id, stage_id FROM classes WHERE school_id=$1', [sid])]);
  return { users, lessons, subjects: subjects.map(x => ({ id: x.id, deptId: x.dept_id })), classes: classes.map(x => ({ id: x.id, stageId: x.stage_id })), approval: st.approval };
}
async function weekOf(tid, wk) { const w = await one('SELECT state, note FROM weeks WHERE teacher_id=$1 AND wk=$2', [tid, wk]); return { state: C.normState(w && w.state), note: (w && w.note) || '' }; }
async function setWeek(ctx, tid, wk, state, note) {
  await q(`INSERT INTO weeks (school_id, teacher_id, wk, state, note, by_user) VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT (teacher_id, wk) DO UPDATE SET state=EXCLUDED.state, note=EXCLUDED.note, by_user=EXCLUDED.by_user, at=now()`, [ctx.school.id, tid, wk, state, note || '', ctx.user.id]);
}
function cleanSettings(b, old) {
  const s = Object.assign({}, old);
  if (b.schoolName != null) s.schoolName = str(b.schoolName, 200);
  if (b.weekStart != null) { const w = int(b.weekStart); if (w >= 0 && w <= 6) s.weekStart = w; }
  if (Array.isArray(b.days)) { const d = [...new Set(b.days.map(int).filter(x => x >= 0 && x <= 6))]; if (!d.length) throw bad('days'); s.days = d.sort((a, c) => C.order(a, s.weekStart) - C.order(c, s.weekStart)); }
  if (b.termStart != null) { const t = str(b.termStart, 10); if (t && !C.isDate(t)) throw bad('date'); s.termStart = t; }
  if (b.approval != null) s.approval = !!b.approval;
  if (Array.isArray(b.resources)) s.resources = b.resources.slice(0, 30).map(x => str(x, 40)).filter(Boolean);
  return s;
}
const wkParam = (ctx, b) => { const st = settingsOf(ctx.school); const d = C.isDate(b.wk) ? b.wk : C.today(); return C.wkOf(d, st.weekStart); };

// ---------- the school's lessons, and the plans that sit on them ----------
async function lessonsOf(sid) {
  return (await q('SELECT id, class_id, subject_id, teacher_id, day, period, start_t, end_t FROM lessons WHERE school_id=$1', [sid]))
    .map(l => ({ id: l.id, classId: l.class_id, subjectId: l.subject_id, teacherId: l.teacher_id, day: l.day, period: l.period, start: l.start_t, end: l.end_t }));
}
async function absencesIn(sid, wk, ws) {
  const r = await q('SELECT id, teacher_id, class_id, subject_id, date, period, reason FROM absences WHERE school_id=$1 AND date >= $2 AND date <= $3', [sid, wk, C.addDays(wk, 6)]);
  return r.map(a => ({ id: a.id, teacherId: a.teacher_id, classId: a.class_id, subjectId: a.subject_id, date: a.date, period: a.period, reason: a.reason }));
}
const planOut = p => ({ id: p.id, classId: p.class_id, subjectId: p.subject_id, wk: p.wk, pos: p.pos, unit: p.unit, title: p.title, objectives: p.objectives, exercises: p.exercises,
  homework: p.homework, resources: p.resources || [], carriedFrom: p.carried_from, moved: p.moved, updatedAt: p.updated_at });
async function plansOf(cid, sbid, wk) { return q('SELECT * FROM plans WHERE class_id=$1 AND subject_id=$2 AND wk=$3 ORDER BY pos', [cid, sbid, wk]); }
/* New positions for some plans, without breaking the one-plan-per-position rule on the way. */
async function place(moves) {
  if (!moves.length) return;
  for (const m of moves) await q('UPDATE plans SET pos=$1 WHERE id=$2', [-1000000 - m.id, m.id]);
  for (const m of moves) await q('UPDATE plans SET pos=$1, wk=$2, carried_from=$3, moved=$4 WHERE id=$5', [m.pos, m.wk, m.carried || '', !!m.moved, m.id]);
}
/* A plan comes into a week at its first lesson: the plans from there on move one lesson later until an empty lesson
   takes them; when the week is full, its last plan goes on to the next week the same way. */
async function pushFront(sid, cid, sbid, wk, incoming, lessons, ws, depth) {
  if (depth > 52) return;
  const cap = C.slots(lessons, cid, sbid, wk, ws, await absencesIn(sid, wk, ws)).length;
  const ps = await plansOf(cid, sbid, wk), at = new Map(ps.map(p => [p.pos, p]));
  if (!cap) return pushFront(sid, cid, sbid, C.addDays(wk, 7), incoming, lessons, ws, depth + 1);   // a week without this lesson (a holiday)
  let c = 0; while (c < cap && at.has(c)) c++;
  const moves = [];
  for (let k = 0; k < c; k++) { const p = at.get(k); if (k + 1 < cap) moves.push({ id: p.id, pos: k + 1, wk, carried: p.carried_from, moved: true }); }
  moves.push({ id: incoming.id, pos: 0, wk, carried: incoming.carried_from || incoming.wk, moved: true });
  const over = c === cap ? at.get(cap - 1) : null;
  if (over) await q('UPDATE plans SET pos=$1 WHERE id=$2', [-2000000 - over.id, over.id]);
  await place(moves);
  if (over) await pushFront(sid, cid, sbid, C.addDays(wk, 7), Object.assign({}, over, { wk }), lessons, ws, depth + 1);
}
/* A lesson did not take place (index a among the week's lessons, before the absence was recorded). */
async function dropLesson(sid, cid, sbid, wk, a, capBefore, lessons, ws) {
  const ps = await plansOf(cid, sbid, wk), at = new Map(ps.map(p => [p.pos, p])), moves = [];
  if (!at.has(a)) { for (const p of ps) if (p.pos > a) moves.push({ id: p.id, pos: p.pos - 1, wk, carried: p.carried_from, moved: p.moved }); await place(moves); return 0; }
  let c = a; while (c < capBefore && at.has(c)) c++;
  // a … c−1 keep their numbers (each now names the next lesson); after the empty lesson c, plans stay where they were
  for (let k = a; k < c; k++) { const p = at.get(k); if (k < capBefore - 1) moves.push({ id: p.id, pos: k, wk, carried: p.carried_from, moved: true }); }
  for (const p of ps) if (p.pos > c) moves.push({ id: p.id, pos: p.pos - 1, wk, carried: p.carried_from, moved: p.moved });
  const over = c === capBefore ? at.get(capBefore - 1) : null;
  if (over) await q('UPDATE plans SET pos=$1 WHERE id=$2', [-2000000 - over.id, over.id]);
  await place(moves);
  let n = c - a;
  if (over) { await pushFront(sid, cid, sbid, C.addDays(wk, 7), Object.assign({}, over, { wk }), lessons, ws, 0); }
  return n;
}
/* The lesson takes place after all (the absence is removed): it comes back empty; the other plans keep their lessons. */
async function restoreLesson(cid, sbid, wk, a) {
  const ps = await plansOf(cid, sbid, wk), moves = [];
  for (const p of ps) if (p.pos >= a) moves.push({ id: p.id, pos: p.pos + 1, wk, carried: p.carried_from, moved: p.moved });
  moves.sort((x, y) => y.pos - x.pos); await place(moves);
}

// ---------- signing in ----------
const PUBLIC = {
  async register(b) {
    const name = str(b.schoolName, 120), admin = str(b.adminName, 80), username = str(b.username, 40).toLowerCase(), pw = String(b.password || '');
    if (!name || !admin) throw bad('required');
    if (!/^[a-z0-9._-]{3,40}$/.test(username)) throw bad('username');
    if (pw.length < 8) throw bad('password');
    let school = null;
    for (let i = 0; i < 6 && !school; i++) {
      try { school = await one(`INSERT INTO schools (code, name, settings, trial_ends) VALUES ($1, $2, $3::jsonb, now() + interval '${TRIAL_DAYS} days') RETURNING *`, [H.code(6), name, JSON.stringify({ schoolName: name, termStart: C.today() })]); }
      catch (e) { if (!/duplicate|unique/i.test(e.message)) throw e; }
    }
    const user = await one(`INSERT INTO users (school_id, username, name, role, pass_hash, scope) VALUES ($1,$2,$3,'admin',$4,$5::jsonb) RETURNING *`, [school.id, username, admin, H.hashPassword(pw), JSON.stringify({ principal: true })]);
    return { token: await session(user), schoolCode: school.code };
  },
  async login(b) {
    const codeIn = str(b.code, 12).toUpperCase(), username = str(b.username, 40).toLowerCase(), key = codeIn + '/' + username;
    const fails = await one(`SELECT count(*)::int AS n FROM login_fails WHERE key=$1 AND at > now() - interval '15 minutes'`, [key]);
    if (fails.n >= 8) throw new Fail(429, 'too_many');
    const u = await one(`SELECT u.* FROM users u JOIN schools s ON s.id=u.school_id WHERE s.code=$1 AND u.username=$2 AND u.active`, [codeIn, username]);
    if (!u || !H.checkPassword(String(b.password || ''), u.pass_hash)) {
      await q('INSERT INTO login_fails (key) VALUES ($1)', [key]);
      await q(`DELETE FROM login_fails WHERE at < now() - interval '1 day'`, []);
      throw new Fail(401, 'login');
    }
    await q('DELETE FROM login_fails WHERE key=$1', [key]);
    return { token: await session(u) };
  },
};

// ---------- signed-in operations ----------
// roles: who may call; write: blocked when the trial is over and there is no licence.
const OPS = {
  me: { roles: ROLES, async run(ctx) {
    return { user: userOut(ctx.user), school: { code: ctx.school.code, name: ctx.school.name, status: status(ctx.school) }, settings: settingsOf(ctx.school), logo: ctx.school.logo, today: C.today() };
  } },
  logout: { roles: ROLES, async run(ctx) { await q('DELETE FROM sessions WHERE token_hash=$1', [ctx.tokenHash]); return { ok: true }; } },
  changePassword: { roles: ROLES, async run(ctx, b) {
    if (!H.checkPassword(String(b.old || ''), ctx.user.pass_hash)) throw new Fail(400, 'old_password');
    if (String(b.password || '').length < 8) throw bad('password');
    await q('UPDATE users SET pass_hash=$1, must_change=false WHERE id=$2', [H.hashPassword(b.password), ctx.user.id]);
    await q('DELETE FROM sessions WHERE user_id=$1 AND token_hash<>$2', [ctx.user.id, ctx.tokenHash]);
    return { ok: true };
  } },
  /* One week of the school: the structure, the timetable, the absences, the plans the caller may see and the weeks' states.
     A teacher sees the plans of the classes they teach (their own and their colleagues', for the class's weekly plan);
     a head of department also those of its subjects; a stage director those of its classes; the principal and the
     supervisors everything. */
  week: { roles: ROLES, async run(ctx, b) {
    const sid = ctx.school.id, st = settingsOf(ctx.school), wk = wkParam(ctx, b), sc = scopeOf(ctx.user), me = ctx.user.id;
    const [stages, depts, classes, subjects, lessons, users, absences] = await Promise.all([
      q('SELECT id, name, sort FROM stages WHERE school_id=$1 ORDER BY sort, id', [sid]), q('SELECT id, name, sort FROM depts WHERE school_id=$1 ORDER BY sort, id', [sid]),
      q('SELECT id, name, stage_id, sort FROM classes WHERE school_id=$1 ORDER BY sort, id', [sid]), q('SELECT id, name, dept_id, sort FROM subjects WHERE school_id=$1 ORDER BY sort, id', [sid]),
      lessonsOf(sid), q('SELECT * FROM users WHERE school_id=$1 ORDER BY name', [sid]), absencesIn(sid, wk, st.weekStart)]);
    const all = isAdmin(ctx) || sc.principal || sc.supervisor;
    const deptSubs = new Set(subjects.filter(s => sc.hod.includes(s.dept_id)).map(s => s.id)), stageCls = new Set(classes.filter(c => sc.stages.includes(c.stage_id)).map(c => c.id));
    const myClasses = new Set(lessons.filter(l => l.teacherId === me).map(l => l.classId));
    const sees = (cid, sbid) => all || myClasses.has(cid) || deptSubs.has(sbid) || stageCls.has(cid);
    const plans = (await q('SELECT * FROM plans WHERE school_id=$1 AND wk=$2', [sid, wk])).filter(p => sees(p.class_id, p.subject_id)).map(planOut);
    const weeks = (await q('SELECT teacher_id, state, note, by_user, at FROM weeks WHERE school_id=$1 AND wk=$2', [sid, wk])).map(w => ({ teacherId: w.teacher_id, state: C.normState(w.state), note: w.note, by: w.by_user, at: w.at }));
    // the next week's carried plans: how many lessons each track has already moved on
    const carried = (await q(`SELECT class_id, subject_id, count(*)::int AS n FROM plans WHERE school_id=$1 AND wk=$2 AND carried_from=$3 GROUP BY class_id, subject_id`, [sid, C.addDays(wk, 7), wk]))
      .map(r => ({ classId: r.class_id, subjectId: r.subject_id, n: r.n }));
    return { wk, today: C.today(), settings: st,
      stages: stages.map(x => ({ id: x.id, name: x.name })), depts: depts.map(x => ({ id: x.id, name: x.name })),
      classes: classes.map(c => ({ id: c.id, name: c.name, stageId: c.stage_id })), subjects: subjects.map(s => ({ id: s.id, name: s.name, deptId: s.dept_id })),
      lessons, absences, plans, weeks, carried,
      users: users.map(u => isAdmin(ctx) ? userOut(u) : { id: u.id, name: u.name, role: u.role, scope: scopeOf(u), active: u.active }) };
  } },
  // ----- a teacher's plans -----
  savePlan: { roles: ROLES, write: true, async run(ctx, b) {
    const sid = ctx.school.id, st = settingsOf(ctx.school), wk = wkParam(ctx, b), cid = int(b.classId), sbid = int(b.subjectId), pos = int(b.pos);
    const lessons = await lessonsOf(sid), sl = C.slots(lessons, cid, sbid, wk, st.weekStart, await absencesIn(sid, wk, st.weekStart));
    if (!sl.length || pos < 0 || pos >= sl.length) throw new Fail(404, 'slot');
    /* The teacher writes while the week is theirs (not sent, or returned), and not for a lesson that has passed; once
       sent, whoever holds the week (head of department, academic director, principal) may correct it. */
    const tid = sl[pos].teacherId || (lessons.find(l => l.classId === cid && l.subjectId === sbid && l.teacherId) || {}).teacherId;
    const w = tid ? await weekOf(tid, wk) : { state: 'draft' };
    if (tid === ctx.user.id && ['draft', 'returned'].includes(w.state)) { if (sl[pos].date < C.today()) throw new Fail(409, 'past'); }
    else if (C.LEVELS.includes(w.state) && C.reviewers(await chainData(sid, st), tid)[w.state].includes(ctx.user.id)) { /* the reviewer who holds it */ }
    else if (tid === ctx.user.id) throw new Fail(409, w.state === 'approved' ? 'approved' : 'submitted');
    else throw new Fail(403, 'not_yours');
    const title = str(b.title, 200);
    if (b.remove) { await q('DELETE FROM plans WHERE class_id=$1 AND subject_id=$2 AND wk=$3 AND pos=$4 AND school_id=$5', [cid, sbid, wk, pos, sid]); return { ok: true }; }
    if (!title) throw bad('title');
    const res = Array.isArray(b.resources) ? b.resources.slice(0, 12).map(x => str(x, 40)).filter(Boolean) : [];
    const v = [str(b.unit, 120), title, str(b.objectives, 1500), str(b.exercises, 1000), str(b.homework, 600), JSON.stringify(res), ctx.user.id];
    const r = await one(`INSERT INTO plans (school_id, class_id, subject_id, wk, pos, unit, title, objectives, exercises, homework, resources, by_user) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11::jsonb,$12)
      ON CONFLICT (class_id, subject_id, wk, pos) DO UPDATE SET unit=EXCLUDED.unit, title=EXCLUDED.title, objectives=EXCLUDED.objectives, exercises=EXCLUDED.exercises, homework=EXCLUDED.homework,
      resources=EXCLUDED.resources, by_user=EXCLUDED.by_user, updated_at=now() RETURNING *`, [sid, cid, sbid, wk, pos, ...v]);
    return { plan: planOut(r) };
  } },
  /* The teacher sends the week; it climbs head of department → academic director → principal (a level with nobody for
     this teacher is skipped). Each may correct it, approve it on, or return it with a note: the head of department and
     the director to the teacher, the principal to the director. The principal's approval is the last. */
  submitWeek: { roles: ROLES, write: true, async run(ctx, b) {
    const wk = wkParam(ctx, b), w = await weekOf(ctx.user.id, wk);
    if (!['draft', 'returned'].includes(w.state)) throw new Fail(409, w.state === 'approved' ? 'approved' : 'submitted');
    const to = C.nextLevel(C.reviewers(await chainData(ctx.school.id, settingsOf(ctx.school)), ctx.user.id), null);
    await setWeek(ctx, ctx.user.id, wk, to, '');
    return { state: to };
  } },
  reviewWeek: { roles: ROLES, write: true, async run(ctx, b) {
    const sid = ctx.school.id, wk = wkParam(ctx, b), t = await one('SELECT id FROM users WHERE id=$1 AND school_id=$2', [int(b.teacherId), sid]);
    if (!t) throw new Fail(404, 'user');
    const w = await weekOf(t.id, wk), who = C.reviewers(await chainData(sid, settingsOf(ctx.school)), t.id), me = ctx.user.id;
    const level = w.state === 'approved' ? 'principal' : w.state;
    if (!C.LEVELS.includes(level) || !who[level].includes(me)) throw new Fail(403, C.LEVELS.includes(level) ? 'scope' : 'not_sent');
    const note = str(b.note, 400);
    let to;
    if (b.action === 'approve') { if (w.state === 'approved') throw new Fail(409, 'approved'); to = C.nextLevel(who, level); }
    else if (b.action === 'return') { if (!note) throw bad('note'); to = level === 'principal' ? C.principalReturn(who) : 'returned'; }
    else throw bad('action');
    await setWeek(ctx, t.id, wk, to, b.action === 'return' ? note : '');
    await audit(ctx, 'week', { teacher: t.id, wk, from: w.state, to });
    return { state: to };
  } },
  // ----- absences: the lessons move on -----
  absence: { roles: ROLES, write: true, async run(ctx, b) {
    if (!canAbsence(ctx)) throw new Fail(403, 'role');
    const sid = ctx.school.id, st = settingsOf(ctx.school), date = str(b.date, 10), tid = int(b.teacherId), periods = (Array.isArray(b.periods) ? b.periods : []).map(int);
    if (!C.isDate(date)) throw bad('date');
    const wk = C.wkOf(date, st.weekStart), day = C.weekday(date), lessons = await lessonsOf(sid);
    const hit = lessons.filter(l => l.teacherId === tid && l.day === day && periods.includes(l.period));
    if (!hit.length) throw bad('no_lessons');
    const moved = [];
    for (const l of hit) {
      const before = C.slots(lessons, l.classId, l.subjectId, wk, st.weekStart, await absencesIn(sid, wk, st.weekStart));
      const a = before.findIndex(s => s.date === date && s.period === l.period); if (a < 0) continue;   // already absent
      await q('INSERT INTO absences (school_id, teacher_id, class_id, subject_id, date, period, reason, by_user) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT DO NOTHING', [sid, tid, l.classId, l.subjectId, date, l.period, str(b.reason, 120), ctx.user.id]);
      const n = await dropLesson(sid, l.classId, l.subjectId, wk, a, before.length, lessons, st.weekStart);
      moved.push({ classId: l.classId, subjectId: l.subjectId, period: l.period, moved: n });
    }
    await audit(ctx, 'absence', { teacher: tid, date, periods });
    return { moved };
  } },
  removeAbsence: { roles: ROLES, write: true, async run(ctx, b) {
    if (!canAbsence(ctx)) throw new Fail(403, 'role');
    const sid = ctx.school.id, st = settingsOf(ctx.school), a = await one('SELECT * FROM absences WHERE id=$1 AND school_id=$2', [int(b.id), sid]);
    if (!a) throw new Fail(404, 'absence');
    const wk = C.wkOf(a.date, st.weekStart), lessons = await lessonsOf(sid);
    await q('DELETE FROM absences WHERE id=$1', [a.id]);
    const after = C.slots(lessons, a.class_id, a.subject_id, wk, st.weekStart, await absencesIn(sid, wk, st.weekStart));
    const i = after.findIndex(s => s.date === a.date && s.period === a.period);
    if (i >= 0) await restoreLesson(a.class_id, a.subject_id, wk, i);
    await audit(ctx, 'absenceRemoved', { teacher: a.teacher_id, date: a.date, period: a.period });
    return { ok: true };
  } },

  // ----- the principal: school, timetable, accounts, departments -----
  saveSettings: { roles: ['admin'], write: true, async run(ctx, b) {
    const s = cleanSettings(b.settings || {}, settingsOf(ctx.school));
    await q('UPDATE schools SET settings=$1::jsonb WHERE id=$2', [JSON.stringify(s), ctx.school.id]);
    if (b.logo != null) {
      const logo = String(b.logo);
      if (logo && (!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(logo) || logo.length > 700000)) throw bad('logo');
      await q('UPDATE schools SET logo=$1 WHERE id=$2', [logo, ctx.school.id]);
    }
    return { settings: s };
  } },
  /* The timetable, from Ooz Timetable Studio's .oozschool file or an Excel file (read by the app). Stages, classes,
     subjects and teachers are matched by uid, then by name, and added when new (teachers get an account with a
     temporary password); the lessons are replaced. Plans stay: they belong to a class and a subject. */
  importTimetable: { roles: ['admin'], write: true, async run(ctx, b) {
    const sid = ctx.school.id, T = b.timetable || {};
    const list = (k, n) => (Array.isArray(T[k]) ? T[k] : []).slice(0, n);
    const lessonsIn = list('lessons', 6000);
    if (!lessonsIn.length) throw bad('no_lessons');
    const norm = s => String(s || '').trim().replace(/\s+/g, ' ').replace(/[إأآ]/g, 'ا').replace(/ة\b/g, 'ه').replace(/ى\b/g, 'ي').toLowerCase();
    const res = { added: { stages: 0, classes: 0, subjects: 0, teachers: 0 }, accounts: [], lessons: 0 };
    async function match(table, rows, extra) {
      const have = await q(`SELECT * FROM ${table} WHERE school_id=$1`, [sid]), byUid = new Map(have.filter(r => r.uid).map(r => [r.uid, r])), byName = new Map(have.map(r => [norm(r.name), r]));
      const map = new Map();
      for (const [i, x] of rows.entries()) {
        const name = str(x.name, 120), uid = str(x.uid, 120); if (!name) continue;
        let r = (uid && byUid.get(uid)) || byName.get(norm(name));
        if (!r) { r = await extra.add(name, uid, i); res.added[extra.kind]++; byName.set(norm(name), r); }
        else if (uid && !r.uid) await q(`UPDATE ${table} SET uid=$1 WHERE id=$2`, [uid, r.id]);
        map.set(str(x.key || uid || name, 120), r.id);
      }
      return map;
    }
    const stages = await match('stages', list('stages', 50), { kind: 'stages', add: async (n, u, i) => one('INSERT INTO stages (school_id, name, uid, sort) VALUES ($1,$2,$3,$4) RETURNING *', [sid, n, u, i]) });
    const classes = await match('classes', list('classes', 300), { kind: 'classes', add: async (n, u, i) => one('INSERT INTO classes (school_id, name, uid, sort, stage_id) VALUES ($1,$2,$3,$4,$5) RETURNING *', [sid, n, u, i, null]) });
    for (const x of list('classes', 300)) { const id = classes.get(str(x.key || x.uid || x.name, 120)), stg = x.stage ? stages.get(str(x.stage, 120)) : null; if (id && stg) await q('UPDATE classes SET stage_id=$1 WHERE id=$2', [stg, id]); }
    const subjects = await match('subjects', list('subjects', 300), { kind: 'subjects', add: async (n, u, i) => one('INSERT INTO subjects (school_id, name, uid, sort) VALUES ($1,$2,$3,$4) RETURNING *', [sid, n, u, i]) });
    // teachers: accounts
    const users = await q('SELECT * FROM users WHERE school_id=$1', [sid]), taken = new Set(users.map(u => u.username));
    const slug = (x, i) => { let base = String(x.nameEn || '').toLowerCase().replace(/[^a-z0-9]+/g, '.').replace(/^\.|\.$/g, '').slice(0, 20); if (base.length < 3) base = 't' + (101 + i); let u = base, k = 2; while (taken.has(u)) u = base + k++; taken.add(u); return u; };
    const teachers = await match('users', list('teachers', 400), { kind: 'teachers', add: async (n, u, i) => {
      const x = list('teachers', 400)[i] || {}, pw = H.code(8), username = slug(x, users.length + i);
      const r = await one(`INSERT INTO users (school_id, username, name, role, pass_hash, must_change, uid) VALUES ($1,$2,$3,'teacher',$4,true,$5) RETURNING *`, [sid, username, n, H.hashPassword(pw), u]);
      res.accounts.push({ name: n, username, password: pw }); return r; } });
    await q('DELETE FROM lessons WHERE school_id=$1', [sid]);
    const okTime = t => /^([01]\d|2[0-3]):[0-5]\d$/.test(String(t || '')) ? t : '';
    const rows = [];
    for (const l of lessonsIn) {
      const c = classes.get(str(l.class, 120)), s = subjects.get(str(l.subject, 120)), t = l.teacher ? teachers.get(str(l.teacher, 120)) || null : null, day = int(l.day), period = int(l.period);
      if (!c || !s || day < 0 || day > 6 || period < 1 || period > 20) continue;
      rows.push([c, s, t, day, period, okTime(l.start), okTime(l.end)]);
    }
    for (let i = 0; i < rows.length; i += 200) {
      const part = rows.slice(i, i + 200);
      await q('INSERT INTO lessons (school_id, class_id, subject_id, teacher_id, day, period, start_t, end_t) SELECT $1, * FROM unnest($2::int[], $3::int[], $4::int[], $5::int[], $6::int[], $7::text[], $8::text[])',
        [sid, ...[0, 1, 2, 3, 4, 5, 6].map(k => part.map(r => r[k]))]);
    }
    res.lessons = rows.length;
    // the school days follow the timetable when it brings them
    if (Array.isArray(T.days) && T.days.length) { const st = settingsOf(ctx.school); const s2 = cleanSettings({ days: T.days }, st); await q('UPDATE schools SET settings=$1::jsonb WHERE id=$2', [JSON.stringify(s2), sid]); }
    await audit(ctx, 'timetable', { lessons: rows.length, added: res.added });
    return res;
  } },
  saveDept: { roles: ['admin'], write: true, async run(ctx, b) {
    const sid = ctx.school.id, name = str(b.name, 80); if (!name) throw bad('required');
    let id = int(b.id);
    if (id) { const r = await one('UPDATE depts SET name=$1 WHERE id=$2 AND school_id=$3 RETURNING id', [name, id, sid]); if (!r) throw new Fail(404, 'dept'); }
    else id = (await one('INSERT INTO depts (school_id, name, sort) VALUES ($1,$2,(SELECT count(*) FROM depts WHERE school_id=$1)) RETURNING id', [sid, name])).id;
    if (Array.isArray(b.subjects)) { const ids = b.subjects.map(int); await q('UPDATE subjects SET dept_id=NULL WHERE dept_id=$1 AND school_id=$2', [id, sid]); if (ids.length) await q('UPDATE subjects SET dept_id=$1 WHERE school_id=$2 AND id = ANY($3::int[])', [id, sid, ids]); }
    return { id };
  } },
  deleteDept: { roles: ['admin'], write: true, async run(ctx, b) { await q('DELETE FROM depts WHERE id=$1 AND school_id=$2', [int(b.id), ctx.school.id]); return { ok: true }; } },
  saveUser: { roles: ['admin'], write: true, async run(ctx, b) {
    const sid = ctx.school.id, name = str(b.name, 80), username = str(b.username, 40).toLowerCase(), role = ROLES.includes(b.role) ? b.role : 'teacher';
    if (!name) throw bad('required');
    if (!/^[a-z0-9._-]{3,40}$/.test(username)) throw bad('username');
    const scope = scopeOf({ role, scope: Object.assign({ principal: false }, b.scope || {}) });
    try {
      if (b.id) {
        const id = int(b.id);
        if (id === ctx.user.id && (role !== 'admin' || b.active === false)) throw bad('self');
        const r = await one('UPDATE users SET name=$1, username=$2, role=$3, active=$4, scope=$5::jsonb WHERE id=$6 AND school_id=$7 RETURNING *', [name, username, role, b.active !== false, JSON.stringify(scope), id, sid]);
        if (!r) throw new Fail(404, 'user');
        if (b.active === false) await q('DELETE FROM sessions WHERE user_id=$1', [id]);
        return { user: userOut(r) };
      }
      const pw = H.code(8);
      const r = await one('INSERT INTO users (school_id, username, name, role, pass_hash, must_change, scope) VALUES ($1,$2,$3,$4,$5,true,$6::jsonb) RETURNING *', [sid, username, name, role, H.hashPassword(pw), JSON.stringify(scope)]);
      return { user: userOut(r), password: pw };
    } catch (e) { if (/duplicate|unique/i.test(e.message)) throw new Fail(409, 'username_taken'); throw e; }
  } },
  resetPassword: { roles: ['admin'], write: true, async run(ctx, b) {
    const u = await one('SELECT id FROM users WHERE id=$1 AND school_id=$2', [int(b.id), ctx.school.id]); if (!u) throw new Fail(404, 'user');
    const pw = H.code(8); await q('UPDATE users SET pass_hash=$1, must_change=true WHERE id=$2', [H.hashPassword(pw), u.id]); await q('DELETE FROM sessions WHERE user_id=$1', [u.id]);
    return { password: pw };
  } },
  auditLog: { roles: ['admin'], async run(ctx) {
    const r = await q(`SELECT a.at, a.action, a.detail, u.name FROM audit a LEFT JOIN users u ON u.id=a.user_id WHERE a.school_id=$1 ORDER BY a.at DESC LIMIT 200`, [ctx.school.id]);
    return { items: r.map(x => ({ at: x.at, action: x.action, detail: x.detail, by: x.name })) };
  } },
  activate: { roles: ['admin'], async run(ctx, b) {
    const r = verifyLicence(ctx.school.code, b.key);
    if (!r) throw new Fail(400, 'licence');
    await q('UPDATE schools SET license_until=$1 WHERE id=$2', [r, ctx.school.id]);
    return { until: r };
  } },
};

// ---------- licences: "<YYYYMMDD>-<10 chars>", signed for one school code with LICENCE_SECRET ----------
const crypto = require('crypto');
function licenceKey(code, ymd) {
  const sig = crypto.createHmac('sha256', process.env.LICENCE_SECRET || '').update('plans|' + code + '|' + ymd).digest('base64url').replace(/[^A-Za-z0-9]/g, '').slice(0, 10).toUpperCase();
  return ymd + '-' + sig;
}
function verifyLicence(code, key) {
  if (!process.env.LICENCE_SECRET || process.env.LICENCE_SECRET.length < 16) return null;
  const m = /^(\d{8})-([A-Z0-9]{10})$/.exec(String(key || '').trim().toUpperCase());
  if (!m || !H.same(licenceKey(code, m[1]), m[0])) return null;
  const d = new Date(m[1].slice(0, 4) + '-' + m[1].slice(4, 6) + '-' + m[1].slice(6) + 'T23:59:59Z');
  return d.getTime() > Date.now() ? d.toISOString() : null;
}
// Owner tools (Osama): list schools, make a licence key. Header X-Owner-Key = OWNER_KEY.
const OWNER = {
  async schools() {
    const r = await q(`SELECT s.id, s.code, s.name, s.trial_ends, s.license_until, s.created_at,
      (SELECT count(*) FROM users u WHERE u.school_id=s.id)::int AS users, (SELECT count(*) FROM plans p WHERE p.school_id=s.id)::int AS plans FROM schools s ORDER BY s.id DESC`, []);
    return { schools: r.map(s => ({ code: s.code, name: s.name, created: s.created_at, users: s.users, plans: s.plans, status: status(s) })) };
  },
  async licence(b) {
    const s = await one('SELECT code FROM schools WHERE code=$1', [str(b.code, 12).toUpperCase()]);
    if (!s) throw new Fail(404, 'school');
    const ymd = String(b.until || '').replace(/-/g, '');
    if (!/^\d{8}$/.test(ymd)) throw bad('date');
    if (!process.env.LICENCE_SECRET || process.env.LICENCE_SECRET.length < 16) throw new Fail(500, 'no_secret');
    return { key: licenceKey(s.code, ymd) };
  },
};

module.exports = async (req, res) => {
  if (req.method === 'OPTIONS') return H.send(res, 204, '');
  if (req.method === 'GET') return H.send(res, 200, { app: 'Ooz Plans API', ok: true });
  if (req.method !== 'POST') return H.send(res, 405, { error: 'method' });
  const b = req.body && typeof req.body === 'object' ? req.body : {};
  const op = String(b.op || '');
  try {
    if (Object.prototype.hasOwnProperty.call(PUBLIC, op)) return H.send(res, 200, await PUBLIC[op](b));
    if (op.startsWith('owner.')) {
      if (!process.env.OWNER_KEY || process.env.OWNER_KEY.length < 12 || !H.same(req.headers['x-owner-key'], process.env.OWNER_KEY)) throw new Fail(401, 'owner');
      const fn = OWNER[op.slice(6)]; if (!fn || !Object.prototype.hasOwnProperty.call(OWNER, op.slice(6))) throw new Fail(404, 'op');
      return H.send(res, 200, await fn(b));
    }
    const def = Object.prototype.hasOwnProperty.call(OPS, op) ? OPS[op] : null;
    if (!def) throw new Fail(404, 'op');
    const m = /^Bearer\s+([A-Za-z0-9_-]{20,})$/.exec(String(req.headers.authorization || ''));
    if (!m) throw new Fail(401, 'auth');
    const th = H.sha(m[1]);
    const row = await one(`SELECT u.*, s.id AS sid, s.code, s.name AS sname, s.settings, s.logo, s.trial_ends, s.license_until
      FROM sessions x JOIN users u ON u.id=x.user_id JOIN schools s ON s.id=u.school_id WHERE x.token_hash=$1 AND x.expires > now() AND u.active`, [th]);
    if (!row) throw new Fail(401, 'auth');
    const ctx = { tokenHash: th, user: row, school: { id: row.sid, code: row.code, name: row.sname, settings: row.settings, logo: row.logo, trial_ends: row.trial_ends, license_until: row.license_until } };
    if (!def.roles.includes(row.role)) throw new Fail(403, 'role');
    if (def.write && status(ctx.school).state === 'expired') throw new Fail(402, 'expired');
    if (row.must_change && !['me', 'logout', 'changePassword'].includes(op)) throw new Fail(403, 'must_change');
    H.send(res, 200, await def.run(ctx, b));
  } catch (e) {
    if (e instanceof Fail) return H.send(res, e.status, { error: e.code, detail: e.message !== e.code ? e.message : undefined });
    console.error(e);
    H.send(res, 500, { error: 'server' });
  }
};
module.exports._licenceKey = licenceKey;
