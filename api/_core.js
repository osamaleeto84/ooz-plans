/* Ooz Plans — the calendar rules shared by the server and the app (the app's copy is web/js/plancore.js, kept identical
   by tools/sync-core.sh). Dates are 'YYYY-MM-DD' strings in the school's own calendar; a week is named by the date of its
   first day (settings.weekStart: 0 = Sunday … 6 = Saturday). A "track" is one subject in one class: its lessons in a week
   are the timetable's periods for that class and subject, in order, without the ones cancelled by an absence. A plan sits
   at a position in that list (0 = the track's first lesson of the week). */
(function (root) {
'use strict';
const pad = n => String(n).padStart(2, '0');
const toDate = s => { const [y, m, d] = String(s).split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)); };
const fromDate = d => d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate());
const addDays = (s, n) => { const d = toDate(s); d.setUTCDate(d.getUTCDate() + n); return fromDate(d); };
const weekday = s => toDate(s).getUTCDay();
const isDate = s => /^\d{4}-\d{2}-\d{2}$/.test(String(s || '')) && fromDate(toDate(s)) === s;
/** the week (its first day) that a date falls in */
const wkOf = (s, ws) => addDays(s, -((weekday(s) - (ws || 0) + 7) % 7));
/** a weekday's place in the school week */
const order = (day, ws) => (day - (ws || 0) + 7) % 7;
const dateIn = (wk, day, ws) => addDays(wk, order(day, ws));
const today = () => (typeof globalThis === 'object' && globalThis.__OOZ_TODAY__) || fromDate(new Date());   // tests set the day
/** every timetable lesson of a track in a week, in order; absent ones flagged */
function allSlots(lessons, classId, subjectId, wk, ws, absences) {
  const abs = new Set((absences || []).filter(a => a.classId === classId && a.subjectId === subjectId).map(a => a.date + '#' + a.period));
  return lessons.filter(l => l.classId === classId && l.subjectId === subjectId)
    .map(l => ({ lessonId: l.id, classId, subjectId, teacherId: l.teacherId, day: l.day, period: l.period, start: l.start, end: l.end, date: dateIn(wk, l.day, ws) }))
    .sort((a, b) => order(a.day, ws) - order(b.day, ws) || a.period - b.period)
    .map(s => Object.assign(s, { absent: abs.has(s.date + '#' + s.period) }));
}
/** the lessons that take place (a plan at position k is taught in the k-th of these) */
const slots = (lessons, classId, subjectId, wk, ws, absences) => allSlots(lessons, classId, subjectId, wk, ws, absences).filter(s => !s.absent);
const trackKey = (classId, subjectId) => classId + ':' + subjectId;
/* ----- who approves a teacher's week (1.1) -----
   An account is a teacher or the system administrator; besides teaching it may be the principal, the academic director
   of some stages (stage director), the head of some departments, or a supervisor (absences). The system administrator
   made before 1.1 is also the principal. */
const ids = a => (Array.isArray(a) ? a : []).map(n => Math.trunc(+n)).filter(n => n > 0);
function scopeOf(u) { const x = (u && u.scope) || {};
  return { principal: x.principal == null ? !!(u && u.role === 'admin') : !!x.principal, stages: ids(x.stages), hod: ids(x.hod), supervisor: !!x.supervisor }; }
/* The levels a week climbs after the teacher sends it: head of department (when the school asks for it), academic
   director, principal. A level with nobody to review it (for this teacher) is skipped. */
const LEVELS = ['hod', 'director', 'principal'];
const STATES = ['draft', 'returned', 'hod', 'director', 'principal', 'approved'];
const normState = s => s === 'submitted' ? 'hod' : STATES.includes(s) ? s : 'draft';
/** data: {users:[{id, role, active, scope}], lessons:[{teacherId, classId, subjectId}], subjects:[{id, deptId}], classes:[{id, stageId}], approval} */
function reviewers(data, tid) {
  const dept = new Map((data.subjects || []).map(s => [s.id, s.deptId])), stage = new Map((data.classes || []).map(c => [c.id, c.stageId]));
  const depts = new Set(), stages = new Set();
  for (const l of data.lessons || []) if (l.teacherId === tid) { depts.add(dept.get(l.subjectId)); stages.add(stage.get(l.classId)); }
  const who = { hod: [], director: [], principal: [] };
  for (const u of data.users || []) { if (!u.active || u.id === tid) continue; const sc = scopeOf(u);
    if (data.approval !== false && sc.hod.some(d => depts.has(d))) who.hod.push(u.id);
    if (sc.stages.some(x => stages.has(x))) who.director.push(u.id);
    if (sc.principal) who.principal.push(u.id); }
  return who;
}
/** the state a week goes to when it leaves a level (or the teacher, from = null) */
function nextLevel(who, from) { for (let k = from ? LEVELS.indexOf(from) + 1 : 0; k < LEVELS.length; k++) if (who[LEVELS[k]].length) return LEVELS[k]; return 'approved'; }
/** where the principal's return goes: the academic director, else the head of department, else the teacher */
const principalReturn = who => who.director.length ? 'director' : who.hod.length ? 'hod' : 'returned';
const api = { addDays, weekday, wkOf, order, dateIn, isDate, today, allSlots, slots, trackKey, scopeOf, LEVELS, STATES, normState, reviewers, nextLevel, principalReturn };
if (typeof module === 'object' && module.exports) module.exports = api; else root.PlanCore = api;
})(this);
