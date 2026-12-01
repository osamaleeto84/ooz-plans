/* Ooz Plans — weekly lesson plans from the school timetable: the teacher's week, the period's plan, the class's weekly
   plan, review and approval, absences that move the lessons on, the timetable, accounts and departments, settings. */
(function () {
'use strict';
const VERSION = '1.1.0';
const API_DEFAULT = 'https://ooz-plans.vercel.app';
const $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => [...(r || document).querySelectorAll(s)];
const E = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const PC = window.PlanCore;
const P = {
  cal: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>', list: '<path d="M4 5h16M4 12h16M4 19h10"/>', user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  dash: '<rect x="3" y="3" width="7" height="9" rx="2"/><rect x="14" y="3" width="7" height="5" rx="2"/><rect x="14" y="12" width="7" height="9" rx="2"/><rect x="3" y="16" width="7" height="5" rx="2"/>',
  check: '<path d="M5 12l5 5 9-10"/>', abs: '<circle cx="12" cy="12" r="9"/><path d="M8 8l8 8"/>', grid: '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M3 9h18M3 15h18M9 3v18M15 3v18"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2 20a7 7 0 0 1 14 0"/><circle cx="17" cy="9" r="2.5"/><path d="M16 14a5 5 0 0 1 6 5"/>',
  set: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/>',
  next: '<path d="M9 6l6 6-6 6"/>', prev: '<path d="M15 6l-6 6 6 6"/>', plus: '<path d="M12 5v14M5 12h14"/>', pdf: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6"/>',
  up: '<path d="M12 20V8M7 13l5-5 5 5M5 4h14"/>', dl: '<path d="M12 4v12M7 11l5 5 5-5M5 20h14"/>', key: '<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M17 6l3 3"/>', more: '<circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/>', trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>', out: '<path d="M15 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4M10 17l-5-5 5-5M5 12h11"/>',
  send: '<path d="M4 12l16-8-6 16-3-7z"/>', undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>', warn: '<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18h.01"/>',
  moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3 7 7 0 0 0 21 12.8z"/>', globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3.5 3 14.5 0 18M12 3c-3 3.5-3 14.5 0 18"/>', copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/>',
  flask: '<path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-9V3"/>',
};
const ic = (n, c) => '<svg class="i' + (c ? ' ' + c : '') + '" viewBox="0 0 24 24" aria-hidden="true">' + (P[n] || '') + '</svg>';

/* ---------- state ---------- */
const D = window.D = { version: VERSION, cfg: { api: API_DEFAULT, token: '', code: '', lang: 'ar', theme: 'light', user: '' }, me: null, W: null, wk: '', view: { name: '', params: {} }, stack: [] };
try { Object.assign(D.cfg, JSON.parse(localStorage.getItem('ooz-plans') || '{}')); } catch (e) {}
const save = () => { try { localStorage.setItem('ooz-plans', JSON.stringify(D.cfg)); } catch (e) {} };
const WEB = !window.OozNative && /^https?:$/.test(location.protocol);
if (WEB) D.cfg.api = location.origin;
try { const sc = (new URLSearchParams(location.search).get('s') || '').trim().toUpperCase();
  if (/^[A-Z0-9]{4,12}$/.test(sc)) { if (D.cfg.code && D.cfg.code !== sc) D.cfg.token = ''; D.cfg.code = sc; save(); history.replaceState(null, '', location.pathname); } } catch (e) {}
const webLink = code => D.cfg.api.replace(/\/+$/, '') + '/?s=' + encodeURIComponent(code);
const ar = () => D.cfg.lang === 'ar';
const t = (a, e) => ar() ? a : e;
function applyLook() {
  document.documentElement.lang = D.cfg.lang; document.documentElement.dir = ar() ? 'rtl' : 'ltr';
  document.documentElement.dataset.theme = D.cfg.theme; N.appearance(D.cfg.theme === 'dark');
  document.documentElement.dataset.motion = (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) ? 'off' : 'on';
}
const ERR = {
  past: ['انتهى وقت هذه الحصة، فلا يمكن تعديل خطتها', 'This lesson has passed; its plan can no longer be changed'], not_sent: ['لم تُرسل هذه الخطة بعد', 'This plan has not been sent yet'],
  login: ['رمز المدرسة أو اسم الدخول أو كلمة المرور غير صحيحة', 'School code, username or password is wrong'], too_many: ['محاولات كثيرة. انتظر 15 دقيقة', 'Too many attempts. Wait 15 minutes'],
  username: ['اسم الدخول: 3 أحرف إنجليزية صغيرة أو أرقام على الأقل', 'Username: at least 3 lowercase letters or digits'], password: ['كلمة المرور 8 أحرف على الأقل', 'Password must be at least 8 characters'],
  required: ['أكمل الحقول المطلوبة', 'Fill in the required fields'], username_taken: ['اسم الدخول مستخدم', 'That username is taken'], old_password: ['كلمة المرور الحالية غير صحيحة', 'Current password is wrong'],
  expired: ['انتهت التجربة: النظام للعرض فقط حتى التفعيل', 'Trial ended: view only until activated'], submitted: ['أُرسلت خطة هذا الأسبوع وهي بانتظار الاعتماد', 'This week was sent and is awaiting approval'],
  approved: ['اعتُمدت خطة هذا الأسبوع', 'This week’s plan is approved'], not_yours: ['هذه الحصة ليست لك', 'This lesson is not yours'], title: ['اكتب عنوان الدرس', 'Write the lesson title'],
  slot: ['هذه الحصة غير موجودة في هذا الأسبوع', 'This lesson is not in this week'], note: ['اكتب ملاحظة للمعلم', 'Write a note for the teacher'], scope: ['هذا المعلم خارج صلاحياتك', 'This teacher is outside your scope'],
  role: ['ليس من صلاحياتك', 'Not allowed for your account'], no_lessons: ['لا توجد حصص لهذا الاختيار', 'No lessons for this choice'], date: ['تاريخ غير صحيح', 'Not a valid date'], days: ['اختر يوماً دراسياً واحداً على الأقل', 'Pick at least one school day'],
  self: ['لا يمكنك تعطيل حسابك أو تغيير دوره', 'You cannot disable your own account or change its role'], owner: ['مفتاح المالك غير صحيح', 'Owner key is wrong'], licence: ['رمز التفعيل غير صحيح أو منتهٍ', 'Activation key is wrong or expired'],
  logo: ['صورة الشعار غير صالحة', 'Logo image is not valid'],
  network: ['تعذّر الاتصال بالخادم. تأكد من الإنترنت', 'Cannot reach the server. Check the internet'], server: ['خطأ في الخادم، حاول بعد قليل', 'Server error, try again shortly'],
};
const errText = e => { const k = e && (e.code || e.message); const m = ERR[k]; return m ? t(m[0], m[1]) : String(k || t('حدث خطأ', 'Something went wrong')); };
let toastT;
const toast = (m, err) => { $$('.toast').forEach(x => x.remove()); const d = document.createElement('div'); d.className = 'toast' + (err ? ' err' : ''); d.setAttribute('role', 'status'); d.textContent = m; document.body.appendChild(d); clearTimeout(toastT); toastT = setTimeout(() => d.remove(), err ? 4500 : 2600); };
const busy = on => { let b = $('.busy'); if (on && !b) { b = document.createElement('div'); b.className = 'busy'; b.innerHTML = '<i></i>'; document.body.appendChild(b); } else if (!on && b) b.remove(); };
async function api(op, body) {
  let r;
  try { r = await fetch(D.cfg.api.replace(/\/+$/, '') + '/api', { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, D.cfg.token ? { Authorization: 'Bearer ' + D.cfg.token } : {}, body && body.__owner ? { 'X-Owner-Key': body.__owner } : {}), body: JSON.stringify(Object.assign({ op }, body || {}, { __owner: undefined })) }); }
  catch (e) { throw Object.assign(new Error('network'), { code: 'network' }); }
  let j = {}; try { j = await r.json(); } catch (e) {}
  if (r.status === 401 && j.error === 'auth') { D.cfg.token = ''; save(); D.me = null; showAuth(); throw Object.assign(new Error('auth'), { code: 'auth', silent: true }); }
  if (r.status === 403 && j.error === 'must_change') { D.me && (D.me.user.mustChange = true); showPassword(true); throw Object.assign(new Error('must_change'), { code: 'must_change', silent: true }); }
  if (!r.ok) throw Object.assign(new Error(j.error || 'server'), { code: j.error || 'server', status: r.status });
  return j;
}
async function run(fn, okMsg) { busy(true); try { const r = await fn(); busy(false); if (okMsg) toast(okMsg); return r; } catch (e) { busy(false); if (!e.silent) toast(errText(e), true); throw e; } }

/* ---------- the week and what follows from it ---------- */
const DAYS = [['الأحد', 'Sunday', 'أحد', 'Sun'], ['الاثنين', 'Monday', 'اثنين', 'Mon'], ['الثلاثاء', 'Tuesday', 'ثلاثاء', 'Tue'], ['الأربعاء', 'Wednesday', 'أربعاء', 'Wed'], ['الخميس', 'Thursday', 'خميس', 'Thu'], ['الجمعة', 'Friday', 'جمعة', 'Fri'], ['السبت', 'Saturday', 'سبت', 'Sat']];
const MONTHS = [['يناير', 'Jan'], ['فبراير', 'Feb'], ['مارس', 'Mar'], ['أبريل', 'Apr'], ['مايو', 'May'], ['يونيو', 'Jun'], ['يوليو', 'Jul'], ['أغسطس', 'Aug'], ['سبتمبر', 'Sep'], ['أكتوبر', 'Oct'], ['نوفمبر', 'Nov'], ['ديسمبر', 'Dec']];
const dayName = d => t(DAYS[d][0], DAYS[d][1]);
const dm = s => { const [, m, d] = s.split('-').map(Number); return d + ' ' + t(MONTHS[m - 1][0], MONTHS[m - 1][1]); };
const dateLong = s => dayName(PC.weekday(s)) + ' ' + dm(s);
async function loadWeek(wk) { D.W = await api('week', { wk: wk || D.wk || undefined }); D.wk = D.W.wk; index(); }
function index() {
  const W = D.W; W.ws = W.settings.weekStart;
  W.cls = new Map(W.classes.map(c => [c.id, c])); W.sub = new Map(W.subjects.map(s => [s.id, s])); W.usr = new Map(W.users.map(u => [u.id, u]));
  W.schoolDays = W.settings.days.slice().sort((a, b) => PC.order(a, W.ws) - PC.order(b, W.ws)).map(d => ({ day: d, date: PC.dateIn(W.wk, d, W.ws) }));
  W.lastDay = W.schoolDays.length ? W.schoolDays[W.schoolDays.length - 1].date : PC.addDays(W.wk, 6);
  W.tracks = new Map();
  for (const l of W.lessons) { const k = PC.trackKey(l.classId, l.subjectId); if (!W.tracks.has(k)) W.tracks.set(k, { classId: l.classId, subjectId: l.subjectId }); }
  W.slotsOf = new Map();
  for (const [k, tr] of W.tracks) {
    const all = PC.allSlots(W.lessons, tr.classId, tr.subjectId, W.wk, W.ws, W.absences); let pos = 0;
    for (const s of all) { if (s.absent) continue; s.pos = pos++; s.plan = W.plans.find(p => p.classId === s.classId && p.subjectId === s.subjectId && p.pos === s.pos) || null; }
    W.slotsOf.set(k, all);
  }
  W.all = [].concat(...W.slotsOf.values());
}
const meId = () => D.me.user.id;
const isAdmin = () => D.me.user.role === 'admin';   // the system administrator: the school, the timetable, the accounts
const scope = () => PC.scopeOf(D.me.user);
const isPrincipal = () => scope().principal;
const sees = () => isAdmin() || isPrincipal() || scope().supervisor;   // every class and teacher
const cName = id => (D.W.cls.get(id) || {}).name || '—', sName = id => (D.W.sub.get(id) || {}).name || '—', uName = id => (D.W.usr.get(id) || {}).name || t('بلا معلم', 'No teacher');
const weekState = tid => { const w = D.W.weeks.find(w => w.teacherId === tid); return w ? Object.assign({}, w, { state: PC.normState(w.state) }) : { state: 'draft', note: '' }; };
const STATE = { draft: ['t-no', 'لم تُرسل بعد', 'Not sent yet'], returned: ['t-bad', 'أُعيدت للمعلم', 'Returned to the teacher'], hod: ['t-in', 'عند رئيس الشعبة', 'With the head of department'],
  director: ['t-wa', 'عند المدير الأكاديمي', 'With the academic director'], principal: ['t-sh', 'عند المدير', 'With the principal'], approved: ['t-ok', 'معتمدة', 'Approved'] };
const stateTag = st => { const s = STATE[st] || STATE.draft; return '<span class="tag ' + s[0] + '">' + t(s[1], s[2]) + '</span>'; };
const weekRange = () => { const W = D.W; return dm(W.schoolDays.length ? W.schoolDays[0].date : W.wk) + ' – ' + dm(W.lastDay); };
const teaches = tid => D.W.lessons.some(l => l.teacherId === tid);
const slotsOfTeacher = tid => D.W.all.filter(s => s.teacherId === tid);
const progress = list => { const live = list.filter(s => !s.absent); return { n: live.length, done: live.filter(s => s.plan).length }; };
/* who reviews a teacher's week, and the level this account holds it at now (null when it is not its turn) */
const who = tid => PC.reviewers({ users: D.W.users, lessons: D.W.lessons, subjects: D.W.subjects, classes: D.W.classes, approval: D.W.settings.approval }, tid);
const myLevel = tid => { const st = weekState(tid).state, lv = st === 'approved' ? 'principal' : st; return PC.LEVELS.includes(lv) && who(tid)[lv].includes(meId()) ? lv : null; };
const reviews = tid => tid !== meId() && PC.LEVELS.some(l => who(tid)[l].includes(meId()));
/* may this account change a lesson's plan: its teacher while the week is theirs and the lesson has not passed;
   whoever holds the sent week */
function editRule(s) {
  const tid = s.teacherId, st = weekState(tid).state;
  if (tid === meId() && ['draft', 'returned'].includes(st)) return s.date < D.W.today ? { ok: false, why: 'past' } : { ok: true };
  if (st !== 'approved' && myLevel(tid)) return { ok: true, as: myLevel(tid) };
  return { ok: false, why: tid === meId() ? (st === 'approved' ? 'approved' : 'sent') : 'view' };
}
const teachersIn = () => {   // the teachers whose weeks this account sees in Review
  const W = D.W, ids = new Set(), all = sees();
  for (const l of W.lessons) if (l.teacherId && (all ? l.teacherId !== meId() || isAdmin() : reviews(l.teacherId))) ids.add(l.teacherId);
  return [...ids].map(id => W.usr.get(id)).filter(Boolean).sort((a, b) => a.name.localeCompare(b.name, 'ar'));
};
const canAbsence = () => isAdmin() || isPrincipal() || scope().supervisor || scope().stages.length > 0;
const subjIcon = (id, label) => { const n = D.W.subjects.findIndex(s => s.id === id); return '<span class="ico i' + ((n < 0 ? 0 : n) % 7) + '">' + E((label || '').replace(/^ال/, '').trim().charAt(0) || '•') + '</span>'; };
const planLine = p => [p.unit, p.exercises && t('تمارين: ', 'Exercises: ') + p.exercises, p.homework && t('واجب: ', 'Homework: ') + p.homework].filter(Boolean).map(E).join(' · ');
const movedNote = s => s.plan && s.plan.carriedFrom ? t('انتقل من الأسبوع الماضي', 'Moved from last week') : s.plan && s.plan.moved ? t('انتقل إلى هذه الحصة بسبب غياب', 'Moved here after an absence') : '';

/* ---------- shell ---------- */
function navItems() {
  const a = isAdmin(), sc = scope(), n = [];
  if (a || sc.principal) n.push(['dash', 'dash', 'الرئيسية', 'Home']);
  if (!a || teaches(meId())) n.push(['week', 'cal', 'أسبوعي', 'My week']);
  n.push(['classes', 'list', 'خطط الصفوف', 'Class plans']);
  if (a || sc.principal || sc.hod.length || sc.stages.length || sc.supervisor) n.push(['review', 'check', 'المراجعة', 'Review']);
  if (canAbsence()) n.push(['absence', 'abs', 'الغياب', 'Absences']);
  if (a) n.push(['timetable', 'grid', 'الجدول والأسابيع', 'Timetable'], ['people', 'users', 'المعلمون والأقسام', 'Staff'], ['settings', 'set', 'الإعدادات', 'Settings']);
  else n.push(['account', 'user', 'حسابي', 'Account']);
  return n;
}
function go(name, params, push) { if (push !== false && D.view.name) D.stack.push(D.view); D.view = { name, params: params || {} }; render(true); }
function tab(name) { D.stack = []; D.view = { name, params: {} }; render(true); }
D.back = () => { const o = $('.ov'); if (o) { o.remove(); return true; } if (D.stack.length) { D.view = D.stack.pop(); render(true); return true; } return false; };
const weekNav = () => '<div class="weeknav"><button class="bk" data-wk="-7" aria-label="' + t('الأسبوع السابق', 'Previous week') + '">' + ic('next', 'flip') + '</button><b>' + weekRange() + (D.W.wk === PC.wkOf(D.W.today, D.W.ws) ? '' : ' <span class="tag t-wa" data-wk="0" style="cursor:pointer">' + t('هذا الأسبوع', 'This week') + '</span>') + '</b><button class="bk" data-wk="7" aria-label="' + t('الأسبوع التالي', 'Next week') + '">' + ic('prev', 'flip') + '</button></div>';
function shell(out) {
  const items = navItems(), st = D.me.school.status, v = D.view.name, cur = k => k === v || (v === 'plan' && k === 'week') || (v === 'teacher' && k === 'review');
  const side = '<aside><div class="brand"><img src="img/emblem.png" alt=""><span class="ltr">Ooz Plans</span></div>' +
    items.map(([k, i, a, e]) => '<button class="nav' + (cur(k) ? ' on' : '') + '" data-tab="' + k + '">' + ic(i) + '<span>' + t(a, e) + '</span></button>').join('') +
    (st.state !== 'licensed' || st.daysLeft < 30 ? '<div class="lic">' + ic('key', 's') + ' ' + (st.state === 'expired' ? t('انتهت التجربة', 'Trial ended') : st.state === 'trial' ? t('نسخة تجريبية: باقٍ ' + st.daysLeft + ' يوماً', 'Trial: ' + st.daysLeft + ' days left') : t('الترخيص: باقٍ ' + st.daysLeft + ' يوماً', 'Licence: ' + st.daysLeft + ' days left')) + '<span>' + (st.state === 'expired' ? t('النظام للعرض فقط حتى التفعيل', 'View only until activated') : t('بعدها للعرض فقط حتى الترخيص', 'Then view only until licensed')) + '</span></div>' : '') + '</aside>';
  const ph = items.length > 4 ? items.slice(0, 3).concat([['more', 'more', 'المزيد', 'More']]) : items;
  const bot = '<nav class="bot">' + ph.map(([k, i, a, e]) => '<button data-tab="' + k + '" class="' + (cur(k) || (k === 'more' && !ph.some(x => cur(x[0]))) ? 'on' : '') + '">' + ic(i) + '<span>' + t(a, e) + '</span></button>').join('') + '</nav>';
  const top = '<header class="top">' + (D.stack.length ? '<button class="bk" data-back aria-label="' + t('رجوع', 'Back') + '">' + ic('next', 'flip') + '</button>' : '') + '<div class="tt"><h1>' + out.title + '</h1>' + (out.sub ? '<p>' + out.sub + '</p>' : '') + '</div>' + (out.actions || (D.stack.length ? '' : '<img class="em" src="img/emblem.png" alt="">')) + '</header>';
  return side + '<main>' + top + '<div class="content rise">' + out.body + '</div></main>' + bot;
}
async function render(anim) {
  if (!D.me) return;
  const s = SCREENS[D.view.name]; if (!s) return tab(navItems()[0][0]);
  const app = $('#app'), keep = $('main', app) && D.keepScroll ? $('main', app).scrollTop : 0;
  try {
    const out = await s(D.view.params || {});
    app.innerHTML = shell(out);
    if (!anim) $$('.rise', app).forEach(x => x.classList.remove('rise'));
    if (keep) $('main', app).scrollTop = keep; D.keepScroll = false;
    $$('[data-tab]').forEach(b => b.onclick = () => b.dataset.tab === 'more' ? moreSheet() : tab(b.dataset.tab));
    $$('[data-back]').forEach(b => b.onclick = () => D.back());
    $$('[data-wk]').forEach(b => b.onclick = async e => { e.stopPropagation(); const n = +b.dataset.wk; await run(() => loadWeek(n ? PC.addDays(D.W.wk, n) : PC.wkOf(D.W.today, D.W.ws))); render(true); });
    if (out.bind) out.bind($('main', app));
    requestAnimationFrame(() => $$('.prog i[data-w]', app).forEach(i => i.style.width = i.dataset.w + '%'));
  } catch (e) { if (!e.silent) { app.innerHTML = '<main style="flex:1"><div class="content"><div class="empty-box">' + ic('warn') + '<p><b>' + E(errText(e)) + '</b></p><button class="btn g" id="retry">' + t('إعادة المحاولة', 'Try again') + '</button></div></div></main>'; $('#retry').onclick = () => render(); } }
}
function moreSheet() {
  const items = navItems().slice(3);
  dialog('<h2>' + t('المزيد', 'More') + '</h2><div>' + items.map(([k, i, a, e]) => '<button class="li" data-go="' + k + '">' + ic(i) + '<span class="mid"><b>' + t(a, e) + '</b></span></button>').join('') + '</div>', (o, close) => $$('[data-go]', o).forEach(b => b.onclick = () => { close(); tab(b.dataset.go); }), true);
}
function dialog(html, bind, sheet) {
  const o = document.createElement('div'); o.className = 'ov' + (sheet ? ' sheet' : ''); o.innerHTML = '<div class="dlg" role="dialog" aria-modal="true">' + html + '</div>';
  const close = () => o.remove(); o.addEventListener('click', e => { if (e.target === o) close(); }); document.body.appendChild(o);
  if (bind) bind(o, close); return o;
}
const confirmBox = (msg, yes) => new Promise(res => dialog('<p style="margin:0;font-size:15px;line-height:1.7">' + msg + '</p><div class="acts"><button class="btn g" data-no>' + t('إلغاء', 'Cancel') + '</button><button class="btn" data-yes>' + (yes || t('تأكيد', 'Confirm')) + '</button></div>', (o, close) => { $('[data-no]', o).onclick = () => { close(); res(false); }; $('[data-yes]', o).onclick = () => { close(); res(true); }; }));
const askText = (title, label, value, area) => new Promise(res => dialog('<h2>' + title + '</h2><div class="f"><label for="ask">' + label + '</label>' + (area ? '<textarea id="ask">' + E(value || '') + '</textarea>' : '<input id="ask" value="' + E(value || '') + '">') + '</div><div class="acts"><button class="btn g" data-no>' + t('إلغاء', 'Cancel') + '</button><button class="btn" data-yes>' + t('متابعة', 'Continue') + '</button></div>', (o, close) => { setTimeout(() => $('#ask', o).focus(), 60); $('[data-no]', o).onclick = () => { close(); res(null); }; $('[data-yes]', o).onclick = () => { const v = $('#ask', o).value.trim(); close(); res(v); }; }));
const empty = (msg, btn) => '<div class="c empty-box"><img src="img/emblem.png" alt=""><p><b>' + msg + '</b></p>' + (btn || '') + '</div>';
const daysBar = (sel, has) => '<div class="days">' + D.W.schoolDays.map(d => '<button class="day' + (d.date === sel ? ' on' : '') + (d.date === D.W.today ? ' today' : '') + '" data-day="' + d.date + '"><small>' + dayName(d.day) + '</small><b>' + +d.date.slice(8) + '</b><i class="' + (has && has(d.date) ? 'has' : '') + '"></i></button>').join('') + '</div>';
const pickDay = p => { const ds = D.W.schoolDays.map(d => d.date); return ds.includes(p.day) ? p.day : ds.includes(D.W.today) ? D.W.today : ds[0]; };
const toB64 = s => btoa(unescape(encodeURIComponent(s)));
async function savePdf(doc, name) {
  doc.logo = D.me.logo || 'img/emblem.png'; doc.rtl = ar(); doc.foot = 'Ooz Plans · ' + t('تصميم م. أسامة أبو الحسن', 'Designed by Eng. Osama Abu Elhassan');
  doc.right = doc.right || [D.me.settings.schoolName || D.me.school.name];
  const b64 = await run(() => OozPdf.make(doc)); const r = await N.saveFile({ name: name.replace(/[\\/:*?"<>|]+/g, '-') + '.pdf', mime: 'application/pdf', base64: b64 });
  if (r) toast(r === 'download' ? t('تم تنزيل الملف', 'Downloaded') : t('تم الحفظ', 'Saved'));
}

/* ---------- screens ---------- */
const SCREENS = {};
function periodCard(s, opts) {
  const p = s.plan, o = opts || {};
  const tag = s.absent ? '<span class="tag t-sh">' + t('غياب', 'Absent') + '</span>' : p ? (p.moved || p.carriedFrom ? '<span class="tag t-sh">' + t('نُقل إليها', 'Moved here') + '</span>' : '<span class="tag t-ok">' + t('مكتملة', 'Done') + '</span>') : '<span class="tag t-no">' + t('بلا خطة', 'No plan') + '</span>';
  const head = o.byClass ? E(sName(s.subjectId)) : E(cName(s.classId)) + (o.subject ? ' · ' + E(sName(s.subjectId)) : '');
  const l2 = s.absent ? '<div class="l3">' + t('لم تُعقد الحصة، وانتقلت دروسها إلى ما بعدها', 'The lesson did not take place; its plans moved on') + '</div>'
    : p ? '<div class="l2">' + (p.unit ? E(p.unit) + ' · ' : '') + '<b>' + E(p.title) + '</b></div><div class="l3">' + (movedNote(s) || [p.exercises && t('تمارين ', 'Exercises ') + E(p.exercises), p.homework && t('واجب ', 'Homework ') + E(p.homework)].filter(Boolean).join(' · ')) + '</div>'
    : '<div class="l3">' + (o.readonly ? t('لم يكتب المعلم خطة بعد', 'No plan written yet') : t('اضغط لإضافة خطة الحصة', 'Tap to add the plan')) + '</div>';
  const attr = s.absent || !(o.open || editRule(s).ok) ? '' : ' data-slot="' + s.classId + ':' + s.subjectId + ':' + s.pos + '"';
  return '<button class="c per' + (s.absent ? ' abs' : p ? '' : ' empty') + '"' + attr + ' style="color:var(--ink)"><div class="tm"><b>' + (s.start || '—') + '</b><small>' + (s.end || '') + '</small></div><div class="grow"><div class="row" style="gap:8px"><span class="pn">' + s.period + '</span><b>' + head + '</b><span class="grow"></span>' + tag + '</div>' + l2 + '</div></button>';
}
SCREENS.week = async p => {
  const W = D.W, mine = slotsOfTeacher(meId()), pr = progress(mine), ws = weekState(meId()), day = pickDay(p);
  const subjects = [...new Set(mine.map(s => s.subjectId))].map(sName).join('، ');
  if (!mine.length && !W.lessons.length) return { title: t('أسبوعي', 'My week'), sub: E(D.me.user.name), body: weekNav() + empty(t('لم يُرفع الجدول المدرسي بعد. يرفعه مدير النظام.', 'The school timetable has not been uploaded yet. The administrator uploads it.')) };
  const pct = pr.n ? Math.round(pr.done / pr.n * 100) : 0, carried = W.carried.filter(c => mine.some(s => s.classId === c.classId && s.subjectId === c.subjectId)).reduce((a, c) => a + c.n, 0);
  const today = mine.filter(s => s.date === day).sort((a, b) => a.period - b.period);
  const hero = '<div class="hero"><div class="row"><div class="grow"><div class="sub">' + t('خطط هذا الأسبوع', 'This week’s plans') + '</div><div class="big"><span class="n">' + pr.done + '</span> ' + t('من', 'of') + ' <span class="n">' + pr.n + '</span> ' + t('حصة', 'lessons') + '</div></div>' +
    '<span class="tag" style="background:rgba(255,255,255,.16);color:#fff">' + t(STATE[ws.state][1], STATE[ws.state][2]) + '</span></div><div class="prog"><i data-w="' + pct + '"></i></div>' +
    (carried ? '<div class="sub" style="margin-top:8px">' + t(carried + ' درس انتقل إلى الأسبوع القادم بسبب الغياب', carried + ' lesson(s) moved to next week after absences') + '</div>' : '') + '</div>';
  const note = ws.state === 'returned' && ws.note ? '<div class="note bad">' + ic('warn', 's') + '<span><b>' + t('أُعيدت الخطة: ', 'Returned: ') + '</b>' + E(ws.note) + '</span></div>' : '';
  const send = ['draft', 'returned'].includes(ws.state) && pr.n ? '<button class="btn wide" id="send"' + (pr.done < pr.n ? ' data-part="1"' : '') + '>' + ic('send', 's') + t('إرسال خطة الأسبوع للاعتماد', 'Send the week for approval') + '</button>' : '';
  return { title: t('أسبوعي', 'My week'), sub: E(D.me.user.name) + (subjects ? ' · ' + E(subjects) : ''),
    body: weekNav() + hero + note + daysBar(day, d => mine.some(s => s.date === d && !s.absent)) + '<div class="col rise flipin" style="gap:10px">' + (today.length ? today.map(s => periodCard(s, { open: true })).join('') : empty(t('لا حصص لك في هذا اليوم', 'No lessons for you on this day'))) + '</div>' + send,
    bind(m) {
      $$('[data-day]', m).forEach(b => b.onclick = () => { D.view.params.day = b.dataset.day; render(true); });
      $$('[data-slot]', m).forEach(b => b.onclick = () => { const [c, s, pos] = b.dataset.slot.split(':').map(Number); go('plan', { classId: c, subjectId: s, pos, day }); });
      const sb = $('#send', m); if (sb) sb.onclick = async () => {
        if (sb.dataset.part && !await confirmBox(t('بعض الحصص بلا خطة (' + (pr.n - pr.done) + '). إرسال الخطة كما هي؟', (pr.n - pr.done) + ' lesson(s) have no plan. Send anyway?'), t('إرسال', 'Send'))) return;
        await run(() => api('submitWeek', { wk: W.wk }), t('أُرسلت للاعتماد', 'Sent for approval')); await loadWeek(); render(); };
    } };
};
SCREENS.plan = async p => {
  const W = D.W, list = W.slotsOf.get(PC.trackKey(p.classId, p.subjectId)) || [], s = list.find(x => !x.absent && x.pos === p.pos);
  if (!s) { D.stack.pop(); D.view = { name: 'week', params: {} }; return SCREENS.week({}); }
  const rule = editRule(s), pl = s.plan || {}, ro = !rule.ok, res = W.settings.resources || [], chosen = new Set(pl.resources || []);
  const extra = [...chosen].filter(r => !res.includes(r));
  const mineNext = slotsOfTeacher(s.teacherId || meId()).filter(x => !x.absent).sort((a, b) => a.date.localeCompare(b.date) || a.period - b.period);
  const nx = mineNext[mineNext.indexOf(s) + 1];
  const fld = (id, label, val, area, req) => '<div class="f"><label for="' + id + '"' + (req ? ' class="req"' : '') + '>' + label + (req ? ' *' : ' <small>' + t('(اختياري)', '(optional)') + '</small>') + '</label>' + (area ? '<textarea id="' + id + '"' + (ro ? ' readonly' : '') + '>' + E(val) + '</textarea>' : '<input id="' + id + '" value="' + E(val) + '"' + (ro ? ' readonly' : '') + '>') + '</div>';
  const why = { past: t('انتهى وقت هذه الحصة، فلا يمكن تعديل خطتها.', 'This lesson has passed, so its plan can no longer be changed.'), sent: t('أُرسلت خطة هذا الأسبوع، فالتعديل مقفل حتى تُعاد إليك.', 'This week was sent, so editing is locked until it comes back to you.'),
    approved: t('اعتُمدت خطة هذا الأسبوع.', 'This week’s plan is approved.'), view: t('للعرض فقط.', 'View only.') };
  const as = { hod: t('رئيس الشعبة', 'head of department'), director: t('المدير الأكاديمي', 'academic director'), principal: t('المدير', 'principal') };
  const body = (ro ? '<div class="note wa">' + ic('warn', 's') + why[rule.why] + '</div>' : rule.as ? '<div class="note">' + ic('edit', 's') + t('تعدّل خطة ', 'You are editing ') + E(uName(s.teacherId)) + t(' بصفتك ', ' as the ') + as[rule.as] + '</div>' : '') +
    (movedNote(s) ? '<div class="note">' + ic('undo', 's') + movedNote(s) + '</div>' : '') +
    '<div class="c pad col">' + fld('unit', t('الوحدة', 'Unit'), pl.unit || '') + fld('title', t('عنوان الدرس', 'Lesson title'), pl.title || '', false, true) + fld('objectives', t('الأهداف', 'Objectives'), pl.objectives || '', true) +
    fld('exercises', t('التمارين', 'Exercises'), pl.exercises || '') + fld('homework', t('الواجب المنزلي', 'Homework'), pl.homework || '') +
    '<div class="f"><label>' + t('الوسائل', 'Resources') + ' <small>' + t('(اختياري)', '(optional)') + '</small></label><div class="row wrap" style="gap:6px" id="res">' +
    res.concat(extra).map(r => '<button class="chip' + (chosen.has(r) ? ' on' : '') + '" data-r="' + E(r) + '">' + (chosen.has(r) ? '✓ ' : '') + E(r) + '</button>').join('') + (ro ? '' : '<button class="chip add" id="addr">' + ic('plus', 's') + t('أخرى', 'Other') + '</button>') + '</div></div></div>' +
    (ro ? '' : '<div class="bar-actions"><button class="btn grow" id="save">' + t('حفظ', 'Save') + '</button>' + (nx ? '<button class="btn g" id="next">' + t('الحصة التالية', 'Next lesson') + ' ' + ic('prev', 'flip s') + '</button>' : '') + (s.plan ? '<button class="btn g red" id="del" aria-label="' + t('حذف', 'Delete') + '">' + ic('trash', 's') + '</button>' : '') + '</div>');
  return { title: E(sName(s.subjectId)) + ' · ' + E(cName(s.classId)), sub: dateLong(s.date) + ' · ' + t('الحصة ', 'Period ') + s.period + (s.start ? ' · <span class="n">' + s.start + ' – ' + s.end + '</span>' : ''), body,
    bind(m) {
      const sel = new Set(chosen);
      const chipBind = () => $$('[data-r]', m).forEach(b => b.onclick = () => { if (ro) return; const r = b.dataset.r; sel.has(r) ? sel.delete(r) : sel.add(r); b.classList.toggle('on', sel.has(r)); b.textContent = (sel.has(r) ? '✓ ' : '') + r; });
      chipBind();
      const ad = $('#addr', m); if (ad) ad.onclick = async () => { const v = await askText(t('وسيلة أخرى', 'Another resource'), t('اسم الوسيلة', 'Resource')); if (!v) return; sel.add(v); const b = document.createElement('button'); b.className = 'chip on'; b.dataset.r = v; b.textContent = '✓ ' + v; ad.before(b); chipBind(); };
      const doSave = async () => {
        const body = { wk: W.wk, classId: s.classId, subjectId: s.subjectId, pos: s.pos, resources: [...sel] };
        ['unit', 'title', 'objectives', 'exercises', 'homework'].forEach(k => body[k] = $('#' + k, m).value.trim());
        if (!body.title) { $('#title', m).focus(); toast(errText({ code: 'title' }), true); return false; }
        await run(() => api('savePlan', body), t('حُفظت الخطة', 'Plan saved')); await loadWeek(); return true; };
      const sv = $('#save', m); if (sv) sv.onclick = async () => { if (await doSave()) D.back(); };
      const n = $('#next', m); if (n) n.onclick = async () => { if (await doSave()) { D.view = { name: 'plan', params: { classId: nx.classId, subjectId: nx.subjectId, pos: nx.pos, day: nx.date } }; render(true); } };
      const dl = $('#del', m); if (dl) dl.onclick = async () => { if (!await confirmBox(t('حذف خطة هذه الحصة؟', 'Delete this lesson’s plan?'), t('حذف', 'Delete'))) return;
        await run(() => api('savePlan', { wk: W.wk, classId: s.classId, subjectId: s.subjectId, pos: s.pos, remove: true }), t('حُذفت', 'Deleted')); await loadWeek(); D.back(); };
    } };
};
/* The classes' weekly plans for printing: every subject, a page per day of each class; only what the principal has
   approved (finally) shows. Detailed: every field; brief: the lesson, the exercises and the homework. */
function classDoc(cids, form) {
  const W = D.W, full = form !== 'brief', ok = s => weekState(s.teacherId).state === 'approved';
  const cols = [{ label: t('الحصة', 'Period'), w: 8 }, { label: t('المادة', 'Subject'), w: 13 }, { label: t('الدرس', 'Lesson'), w: full ? 21 : 33 }].concat(full ? [{ label: t('الأهداف', 'Objectives'), w: 24 }] : [])
    .concat([{ label: t('التمارين', 'Exercises'), w: full ? 13 : 24 }, { label: t('الواجب', 'Homework'), w: full ? 12 : 22 }]).concat(full ? [{ label: t('الوسائل', 'Resources'), w: 9 }] : []);
  const blank = n => Array(n).fill('');
  const cells = s => s.absent ? [{ text: t('غياب', 'Absent'), color: '#C9472E' }].concat(blank(cols.length - 3))
    : !ok(s) ? [{ text: t('بانتظار الاعتماد', 'Awaiting approval'), color: '#A9A5C3' }].concat(blank(cols.length - 3))
    : !s.plan ? [{ text: '—', color: '#A9A5C3' }].concat(blank(cols.length - 3))
    : [{ text: (s.plan.unit ? s.plan.unit + '\n' : '') + s.plan.title, bold: true }].concat(full ? [s.plan.objectives] : []).concat([s.plan.exercises, s.plan.homework]).concat(full ? [(s.plan.resources || []).join('، ')] : []);
  const groups = [];
  for (const cid of cids) for (const d of W.schoolDays) {
    const rows = W.all.filter(s => s.classId === cid && s.date === d.date).sort((a, b) => a.period - b.period);
    if (rows.length) groups.push({ page: true, head: cName(cid) + ' — ' + dateLong(d.date), headSide: rows.length + ' ' + t('حصص', 'lessons'), rows: rows.map(s => [{ text: s.period + (s.start ? '\n' + s.start : ''), bold: true }, { text: sName(s.subjectId), bold: true }].concat(cells(s))) });
  }
  const pending = W.all.filter(s => cids.includes(s.classId) && !s.absent && !ok(s)).length;
  return { doc: { title: t('الخطة الأسبوعية', 'Weekly plan') + (cids.length === 1 ? ' — ' + cName(cids[0]) : ''), sub: weekRange() + ' · ' + (full ? t('مفصّلة', 'detailed') : t('مختصرة', 'brief')), columns: cols, groups }, pending };
}
function classPdf(cid, visible) {
  let form = 'full', which = 'one';
  const pend = c => classDoc(c, form).pending;
  dialog('<h2>' + t('خطة الصف PDF', 'Class plan PDF') + '</h2><p class="mu" style="margin:0;font-size:13px">' + t('كل يوم في صفحة، بكل المواد. تظهر فقط الخطط المعتمدة نهائياً من المدير.', 'A page per day, every subject. Only plans the principal has approved show.') + '</p>' +
    '<div class="seg"><button data-f="full" class="on">' + t('مفصّلة', 'Detailed') + '</button><button data-f="brief">' + t('مختصرة', 'Brief') + '</button></div>' +
    (visible.length > 1 ? '<div class="seg"><button data-w="one" class="on">' + E(cName(cid)) + '</button><button data-w="all">' + t('كل الصفوف', 'All classes') + ' (' + visible.length + ')</button></div>' : '') +
    '<div id="pend"></div><div class="acts"><button class="btn g" data-x>' + t('إلغاء', 'Cancel') + '</button><button class="btn" data-ok>' + ic('pdf', 's') + t('تصدير', 'Export') + '</button></div>', (o, close) => {
    const ids = () => which === 'all' ? visible.map(c => c.id) : [cid];
    const upd = () => { $$('[data-f]', o).forEach(b => b.classList.toggle('on', b.dataset.f === form)); $$('[data-w]', o).forEach(b => b.classList.toggle('on', b.dataset.w === which));
      const n = pend(ids()); $('#pend', o).innerHTML = n ? '<div class="note wa">' + ic('warn', 's') + t(n + ' حصة لم تُعتمد نهائياً بعد، وتظهر «بانتظار الاعتماد».', n + ' lesson(s) are not finally approved yet; they show “Awaiting approval”.') + '</div>' : '<div class="note ok">' + ic('check', 's') + t('كل الخطط معتمدة نهائياً.', 'Every plan is finally approved.') + '</div>'; };
    $$('[data-f]', o).forEach(b => b.onclick = () => { form = b.dataset.f; upd(); }); $$('[data-w]', o).forEach(b => b.onclick = () => { which = b.dataset.w; upd(); }); upd();
    $('[data-x]', o).onclick = close;
    $('[data-ok]', o).onclick = () => { close(); const r = classDoc(ids(), form); savePdf(r.doc, (which === 'all' ? t('خطط الصفوف', 'Class plans') : t('خطة ', 'Plan ') + cName(cid)) + ' ' + W0().wk + (form === 'brief' ? t(' مختصرة', ' brief') : '')); };
  }, true);
}
const W0 = () => D.W;
function teacherDoc(tid, mode) {
  const W = D.W, sl = slotsOfTeacher(tid);
  const cells = s => s.absent ? [{ text: t('غياب — انتقل الدرس', 'Absent — moved on'), color: '#C9472E' }, '', '', ''] : s.plan ? [{ text: (s.plan.unit ? s.plan.unit + '\n' : '') + s.plan.title, bold: true }, s.plan.objectives, [s.plan.exercises, s.plan.homework && t('واجب: ', 'HW: ') + s.plan.homework].filter(Boolean).join('\n'), (s.plan.resources || []).join('، ')] : [{ text: t('لم تُكتب بعد', 'Not written yet'), color: '#A9A5C3' }, '', '', ''];
  const cols = [{ label: mode === 'day' ? t('الحصة', 'Period') : t('اليوم', 'Day'), w: 11 }, { label: mode === 'day' ? t('الصف والمادة', 'Class') : t('الحصة', 'Period'), w: mode === 'day' ? 15 : 8 }, { label: t('الدرس', 'Lesson'), w: 24 }, { label: t('الأهداف', 'Objectives'), w: 24 }, { label: t('التمارين والواجب', 'Exercises & homework'), w: 17 }, { label: t('الوسائل', 'Resources'), w: 11 }];
  const groups = mode === 'day'
    ? W.schoolDays.map(d => ({ head: dateLong(d.date), rows: sl.filter(s => s.date === d.date).sort((a, b) => a.period - b.period).map(s => [{ text: s.period + (s.start ? '\n' + s.start : ''), bold: true }, { text: cName(s.classId) + '\n' + sName(s.subjectId), bold: true }].concat(cells(s))) })).filter(g => g.rows.length)
    : [...new Set(sl.map(s => PC.trackKey(s.classId, s.subjectId)))].map(k => { const x = sl.filter(s => PC.trackKey(s.classId, s.subjectId) === k); return { head: cName(x[0].classId) + ' · ' + sName(x[0].subjectId), rows: x.map(s => [{ text: dayName(PC.weekday(s.date)) + '\n' + dm(s.date), bold: true }, { text: String(s.period), bold: true }].concat(cells(s))) }; });
  return { title: t('خطة المعلم الأسبوعية', 'Teacher’s weekly plan'), sub: uName(tid) + ' · ' + weekRange(), columns: cols, groups };
}
SCREENS.classes = async p => {
  const W = D.W, mineCls = [...new Set(slotsOfTeacher(meId()).map(s => s.classId))], visible = sees() ? W.classes : W.classes.filter(c => mineCls.includes(c.id) || scope().stages.includes(c.stageId) || W.plans.some(x => x.classId === c.id) || W.lessons.some(l => l.classId === c.id && scope().hod.includes((W.sub.get(l.subjectId) || {}).deptId)));
  if (!visible.length) return { title: t('خطط الصفوف', 'Class plans'), body: weekNav() + empty(t('لا توجد صفوف بعد', 'No classes yet')) };
  const cid = visible.some(c => c.id === +p.classId) ? +p.classId : visible.some(c => c.id === D.lastClass) ? D.lastClass : (mineCls[0] && visible.some(c => c.id === mineCls[0]) ? mineCls[0] : visible[0].id);
  D.lastClass = cid;
  const mode = p.mode || 'day', sl = W.all.filter(s => s.classId === cid), subs = [...new Set(sl.map(s => s.subjectId))];
  const live = sl.filter(s => !s.absent), done = live.filter(s => s.plan).length;
  let inner;
  if (mode === 'day') {
    const day = pickDay(p), list = sl.filter(s => s.date === day).sort((a, b) => a.period - b.period);
    inner = daysBar(day, d => sl.some(s => s.date === d && s.plan)) + '<div class="col flipin" style="gap:10px">' + (list.length ? list.map(s => periodCard(s, { byClass: true, readonly: true })).join('') : empty(t('لا حصص في هذا اليوم', 'No lessons on this day'))) + '</div>';
  } else inner = subs.map(sb => { const x = sl.filter(s => s.subjectId === sb), w = x.filter(s => !s.absent), d = w.filter(s => s.plan);
    return '<div class="c pad"><div class="row">' + subjIcon(sb, sName(sb)) + '<div class="grow"><b>' + E(sName(sb)) + '</b><div class="mu sm">' + E(uName((x[0] || {}).teacherId)) + '</div></div>' + (d.length === w.length ? '<span class="tag t-ok">' + t('مكتملة', 'Complete') + '</span>' : '<span class="tag t-wa">' + d.length + '/' + w.length + '</span>') + '</div>' +
      x.map(s => '<div class="lsn"><div class="row"><span class="pn">' + t(DAYS[PC.weekday(s.date)][2], DAYS[PC.weekday(s.date)][3]) + '</span><b class="grow">' + (s.absent ? '<span class="mu">' + t('غياب', 'Absent') + '</span>' : s.plan ? E(s.plan.title) : '<span class="mu">' + t('لم تُكتب بعد', 'Not written yet') + '</span>') + '</b><span class="n mu sm">' + t('ح', 'P') + s.period + '</span></div>' + (s.plan ? '<div class="sub">' + planLine(s.plan) + '</div>' : '') + '</div>').join('') + '</div>'; }).join('') || empty(t('لا حصص لهذا الصف', 'No lessons for this class'));
  return { title: E(cName(cid)), sub: weekRange() + ' · ' + subs.length + ' ' + t('مواد', 'subjects') + ' · <span class="n">' + done + '/' + live.length + '</span> ' + t('حصة مكتوبة', 'planned'),
    actions: '<button class="btn g sm" id="pdf">' + ic('pdf', 's') + 'PDF</button>',
    body: weekNav() + '<div class="row wrap"><div class="f grow" style="min-width:180px"><select id="cls" aria-label="' + t('الصف', 'Class') + '">' + visible.map(c => '<option value="' + c.id + '"' + (c.id === cid ? ' selected' : '') + '>' + E(c.name) + '</option>').join('') + '</select></div></div>' +
      '<div class="seg"><button data-mode="day" class="' + (mode === 'day' ? 'on' : '') + '">' + t('حسب اليوم', 'By day') + '</button><button data-mode="subject" class="' + (mode === 'subject' ? 'on' : '') + '">' + t('حسب المادة', 'By subject') + '</button></div>' + inner,
    bind(m) {
      $('#cls', m).onchange = e => { D.view.params = { classId: +e.target.value, mode }; render(true); };
      $$('[data-mode]', m).forEach(b => b.onclick = () => { D.view.params = Object.assign({}, D.view.params, { mode: b.dataset.mode, classId: cid }); render(true); });
      $$('[data-day]', m).forEach(b => b.onclick = () => { D.view.params = Object.assign({}, D.view.params, { day: b.dataset.day, classId: cid }); render(true); });
      $('#pdf').onclick = () => classPdf(cid, visible);
    } };
};
const pdfChoice = (fn, mode, labels) => dialog('<h2>' + t('تصدير PDF', 'Export PDF') + '</h2><p class="mu" style="margin:0">' + t('ترتيب الخطة', 'Order the plan') + '</p><div class="col" style="gap:8px">' +
  [['day', t('حسب اليوم', 'By day')], ['subject', (labels && labels[1]) || t('حسب المادة', 'By subject')]].map(([k, l]) => '<button class="btn ' + (k === mode ? '' : 'g') + ' wide" data-m="' + k + '">' + ic('pdf', 's') + l + '</button>').join('') + '</div>',
  (o, close) => $$('[data-m]', o).forEach(b => b.onclick = () => { close(); fn(b.dataset.m); }), true);
SCREENS.review = async () => {
  const W = D.W, ts = teachersIn();
  const rows = ts.map(u => { const pr = progress(slotsOfTeacher(u.id)), ws = weekState(u.id), lv = myLevel(u.id); return { u, pr, ws, mine: !!lv && ws.state !== 'approved', pct: pr.n ? Math.round(pr.done / pr.n * 100) : 0 }; });
  const order = { principal: 0, director: 1, hod: 2, returned: 3, draft: 4, approved: 5 }; rows.sort((a, b) => (b.mine - a.mine) || order[a.ws.state] - order[b.ws.state] || a.pct - b.pct);
  const waiting = rows.filter(r => r.mine).length;
  return { title: t('المراجعة', 'Review'), sub: waiting ? t(waiting + ' بانتظار مراجعتك', waiting + ' waiting for you') : t('خطط المعلمين هذا الأسبوع', 'Teachers’ plans this week'),
    body: weekNav() + (rows.length ? '<div class="col" style="gap:10px">' + rows.map((r, i) => '<button class="c pad row" data-t="' + r.u.id + '" style="color:var(--ink);text-align:start;width:100%' + (r.mine ? ';border-color:var(--pri2);box-shadow:0 0 0 2px rgba(91,75,209,.18),var(--shadow)' : '') + '"><span class="ico i' + (i % 7) + '">' + ic('user') + '</span><div class="grow"><b>' + E(r.u.name) + '</b><div class="mu sm">' + E([...new Set(slotsOfTeacher(r.u.id).map(s => sName(s.subjectId)))].join('، ')) + '</div><div class="row sm" style="margin-top:6px"><span class="bar"><i style="width:' + r.pct + '%"></i></span><span class="n">' + r.pr.done + '/' + r.pr.n + '</span></div></div><div class="col" style="gap:4px;align-items:flex-end">' + stateTag(r.ws.state) + (r.mine ? '<span class="tag t-in">' + t('بانتظارك', 'Your turn') + '</span>' : '') + '</div></button>').join('') + '</div>'
      : empty(t('لا يوجد معلمون في نطاق مراجعتك', 'No teachers in your review scope'))),
    bind(m) { $$('[data-t]', m).forEach(b => b.onclick = () => go('teacher', { id: +b.dataset.t })); } };
};
/* the path a teacher's week takes, with where it is now */
function chainBar(tid) {
  const w = who(tid), st = weekState(tid).state, steps = [['teacher', t('المعلم', 'Teacher')]].concat([['hod', t('رئيس الشعبة', 'Head of dept.')], ['director', t('المدير الأكاديمي', 'Academic director')], ['principal', t('المدير', 'Principal')]].filter(([k]) => w[k].length));
  const at = st === 'approved' ? steps.length : ['draft', 'returned'].includes(st) ? 0 : steps.findIndex(x => x[0] === st);
  return '<div class="c pad row wrap" style="gap:6px;justify-content:center">' + steps.map(([k, l], i) => '<span class="tag ' + (i < at ? 't-ok' : i === at ? 't-in' : 't-no') + '" style="padding:6px 12px">' + (i < at ? '✓ ' : '') + l + '</span>' + (i < steps.length - 1 ? '<span class="mu">' + (ar() ? '←' : '→') + '</span>' : '')).join('') + (st === 'approved' ? '<span class="tag t-ok" style="padding:6px 12px">' + t('معتمدة نهائياً', 'Final approval') + '</span>' : '') + '</div>';
}
SCREENS.teacher = async p => {
  const W = D.W, id = p.id, sl = slotsOfTeacher(id), ws = weekState(id), mode = p.mode || 'day', lv = myLevel(id), w = who(id);
  const open = s => !s.absent && editRule(s).ok;
  const days = W.schoolDays.map(d => { const x = sl.filter(s => s.date === d.date).sort((a, b) => a.period - b.period); if (!x.length) return '';
    return '<div class="daybar"><span>' + dateLong(d.date) + '</span><span class="n">' + x.length + ' ' + t('حصص', 'lessons') + '</span></div><div class="c" style="padding:4px 16px">' + x.map(s => lsnRow(s)).join('') + '</div>'; }).join('');
  const byCls = [...new Set(sl.map(s => PC.trackKey(s.classId, s.subjectId)))].map(k => { const x = sl.filter(s => PC.trackKey(s.classId, s.subjectId) === k);
    return '<div class="daybar"><span>' + E(cName(x[0].classId)) + ' · ' + E(sName(x[0].subjectId)) + '</span><span class="n">' + x.filter(s => s.plan).length + '/' + x.filter(s => !s.absent).length + '</span></div><div class="c" style="padding:4px 16px">' + x.map(s => lsnRow(s, true)).join('') + '</div>'; }).join('');
  function lsnRow(s, withDay) {
    return '<div class="lsn"' + (open(s) ? ' data-slot="' + s.classId + ':' + s.subjectId + ':' + s.pos + '" style="cursor:pointer"' : '') + '><div class="row"><span class="pn">' + (withDay ? t(DAYS[PC.weekday(s.date)][2], DAYS[PC.weekday(s.date)][3]) : s.period) + '</span><b class="grow">' + (withDay ? '' : E(cName(s.classId)) + ' · ') + (s.absent ? '<span class="mu">' + t('غياب', 'Absent') + '</span>' : s.plan ? E(s.plan.title) : '<span class="mu">' + t('بلا خطة', 'No plan') + '</span>') + '</b>' + (s.absent ? '<span class="tag t-sh">' + t('غياب ← نُقل', 'Absent → moved') + '</span>' : open(s) ? ic('edit', 's') : '') + '</div>' +
      (s.plan ? '<div class="sub">' + [s.plan.objectives && t('الأهداف: ', 'Objectives: ') + E(s.plan.objectives), planLine(s.plan), (s.plan.resources || []).length && t('الوسائل: ', 'Resources: ') + E(s.plan.resources.join('، ')), movedNote(s)].filter(Boolean).join(' · ') + '</div>' : '') + '</div>';
  }
  const nextName = { hod: w.director.length ? t('المدير الأكاديمي', 'the academic director') : t('المدير', 'the principal'), director: t('المدير', 'the principal') };
  const back = lv === 'principal' ? (w.director.length ? t('المدير الأكاديمي', 'the academic director') : w.hod.length ? t('رئيس الشعبة', 'the head of department') : t('المعلم', 'the teacher')) : t('المعلم', 'the teacher');
  const acts = !lv ? '' : ws.state === 'approved' ? '<button class="btn g red grow" id="ret">' + ic('undo', 's') + t('إعادة إلى ', 'Return to ') + back + t(' مع ملاحظة', ' with a note') + '</button>'
    : '<button class="btn g red grow" id="ret">' + t('إعادة إلى ', 'Return to ') + back + '</button><button class="btn grow" id="ok">' + ic('check', 's') + (lv === 'principal' ? t('اعتماد نهائي', 'Final approval') : t('اعتماد وإرسال إلى ', 'Approve and send to ') + nextName[lv]) + '</button>';
  const noteBy = ws.by ? uName(ws.by) : '';
  return { title: E(uName(id)), sub: E([...new Set(sl.map(s => sName(s.subjectId)))].join('، ')) + ' · ' + weekRange(), actions: '<div class="row">' + stateTag(ws.state) + '<button class="btn g sm" id="pdf">' + ic('pdf', 's') + 'PDF</button></div>',
    body: chainBar(id) + (ws.note && ws.state !== 'approved' ? '<div class="note bad">' + ic('warn', 's') + '<span>' + (noteBy ? '<b>' + E(noteBy) + ': </b>' : '') + E(ws.note) + '</span></div>' : '') +
      (lv && ws.state !== 'approved' ? '<div class="note">' + ic('edit', 's') + t('الخطة عندك الآن: اضغط أي حصة لتعديلها، ثم اعتمدها أو أعدها مع ملاحظة.', 'The plan is with you: tap a lesson to correct it, then approve it or return it with a note.') + '</div>' : '') +
      '<div class="seg"><button data-mode="day" class="' + (mode === 'day' ? 'on' : '') + '">' + t('حسب اليوم', 'By day') + '</button><button data-mode="class" class="' + (mode === 'class' ? 'on' : '') + '">' + t('حسب الصف', 'By class') + '</button></div>' +
      (sl.length ? (mode === 'day' ? days : byCls) : empty(t('لا حصص لهذا المعلم', 'No lessons for this teacher'))) + (acts ? '<div class="bar-actions">' + acts + '</div>' : ''),
    bind(m) {
      $$('[data-mode]', m).forEach(b => b.onclick = () => { D.view.params = Object.assign({}, p, { mode: b.dataset.mode }); render(true); });
      $$('[data-slot]', m).forEach(b => b.onclick = () => { const [c, s2, pos] = b.dataset.slot.split(':').map(Number); go('plan', { classId: c, subjectId: s2, pos }); });
      $('#pdf').onclick = () => pdfChoice(m2 => savePdf(teacherDoc(id, m2 === 'day' ? 'day' : 'class'), t('خطة ', 'Plan ') + uName(id) + ' ' + W.wk), mode === 'day' ? 'day' : 'subject', [0, t('حسب الصف', 'By class')]);
      const act = async (action, note) => { const r = await run(() => api('reviewWeek', { wk: W.wk, teacherId: id, action, note }), action === 'approve' ? t('تم الاعتماد', 'Approved') : t('أُعيدت مع ملاحظتك', 'Returned with your note')); await loadWeek(); if (action === 'approve' || r.state === 'returned') D.back(); else render(); };
      const ok = $('#ok', m); if (ok) ok.onclick = () => act('approve');
      const rt = $('#ret', m); if (rt) rt.onclick = async () => { const n = await askText(t('إعادة الخطة إلى ', 'Return the plan to ') + back, t('ملاحظتك', 'Your note'), '', true); if (n) act('return', n); else if (n === '') toast(errText({ code: 'note' }), true); };
    } };
};
/* What an absence will do, before it is recorded: per lesson, the chain of plans that moves one lesson on. */
function preview(tid, date, periods) {
  const W = D.W, out = [];
  for (const per of periods) {
    const s = W.all.find(x => x.teacherId === tid && x.date === date && x.period === per && !x.absent); if (!s) continue;
    const list = W.slotsOf.get(PC.trackKey(s.classId, s.subjectId)).filter(x => !x.absent);
    const i = list.indexOf(s), nm = cName(s.classId);
    if (!s.plan) { out.push([nm + ': ' + t('حصة بلا خطة', 'a lesson with no plan'), t('لا شيء ينتقل', 'nothing moves')]); continue; }
    const next = list[i + 1];
    out.push([nm + ': <b>' + E(s.plan.title) + '</b>', next ? dayName(PC.weekday(next.date)) + ' · ' + t('الحصة ', 'period ') + next.period : '<span style="color:var(--coral);font-weight:700">' + t('الأسبوع القادم', 'next week') + '</span>']);
    let k = i + 1; while (k < list.length && list[k].plan) k++;
    if (k > i + 1) { const moved = k - i - 1; out.push([t('بقية دروس ', 'The rest of ') + nm + ' (' + moved + ')', t('حصة واحدة للأمام', 'one lesson on')]); }
    if (k === list.length && k > i + 1) out.push([t('آخر درس: ', 'Last lesson: ') + '<b>' + E(list[k - 1].plan.title) + '</b>', '<span style="color:var(--coral);font-weight:700">' + t('الأسبوع القادم', 'next week') + '</span>']);
  }
  return out;
}
SCREENS.absence = async p => {
  const W = D.W, ts = W.users.filter(u => teaches(u.id)).sort((a, b) => a.name.localeCompare(b.name, 'ar'));
  if (!ts.length) return { title: t('تسجيل غياب', 'Record an absence'), body: empty(t('لم يُرفع الجدول المدرسي بعد', 'The timetable has not been uploaded yet')) };
  const tid = ts.some(u => u.id === p.tid) ? p.tid : ts[0].id, day = pickDay(p), mine = W.all.filter(s => s.teacherId === tid && s.date === day).sort((a, b) => a.period - b.period);
  const sel = new Set((p.sel || []).filter(n => mine.some(s => s.period === n && !s.absent)));
  const pv = preview(tid, day, [...sel]);
  const absList = W.absences.slice().sort((a, b) => a.date.localeCompare(b.date) || a.period - b.period);
  return { title: t('تسجيل غياب', 'Record an absence'), sub: t('تنتقل دروس الحصص الغائبة إلى ما بعدها', 'The absent lessons’ plans move on'),
    body: weekNav() + '<div class="c pad row"><span class="ico i1">' + ic('user') + '</span><div class="f grow"><select id="tch" aria-label="' + t('المعلم', 'Teacher') + '">' + ts.map(u => '<option value="' + u.id + '"' + (u.id === tid ? ' selected' : '') + '>' + E(u.name) + '</option>').join('') + '</select></div></div>' +
      daysBar(day, d => W.absences.some(a => a.teacherId === tid && a.date === d)) +
      '<div class="c" style="padding:6px 16px">' + (mine.length ? mine.map(s => '<label class="shift" style="cursor:' + (s.absent ? 'default' : 'pointer') + '"><input type="checkbox" data-p="' + s.period + '"' + (sel.has(s.period) || s.absent ? ' checked' : '') + (s.absent ? ' disabled' : '') + ' style="width:20px;height:20px;accent-color:#5B4BD1"><span class="pn">' + s.period + '</span><span class="grow">' + E(cName(s.classId)) + ' · ' + (s.absent ? t('مسجّل غياب', 'already absent') : s.plan ? E(s.plan.title) : '<span class="mu">' + t('بلا خطة', 'no plan') + '</span>') + '</span><span class="n mu sm">' + (s.start || '') + '</span></label>').join('') : '<p class="mu">' + t('لا حصص لهذا المعلم في هذا اليوم', 'No lessons for this teacher on this day') + '</p>') + '</div>' +
      (pv.length ? '<b style="font-size:14px">' + t('ما سيحدث', 'What will happen') + '</b><div class="c" style="padding:6px 16px">' + pv.map(([a, b]) => '<div class="shift"><span class="grow">' + a + '</span><span class="arrow">' + (ar() ? '←' : '→') + '</span><span>' + b + '</span></div>').join('') + '</div>' : '') +
      '<div class="f"><label for="why">' + t('السبب', 'Reason') + ' <small>' + t('(اختياري)', '(optional)') + '</small></label><input id="why"></div>' +
      '<button class="btn co wide" id="go"' + (sel.size ? '' : ' disabled') + '>' + t('تسجيل الغياب ونقل الدروس', 'Record the absence and move the lessons') + '</button>' +
      (absList.length ? '<b style="font-size:14px;margin-top:8px">' + t('غياب هذا الأسبوع', 'This week’s absences') + '</b><div class="c">' + absList.map(a => '<div class="li"><span class="pn">' + a.period + '</span><span class="mid"><b>' + E(uName(a.teacherId)) + ' · ' + E(cName(a.classId)) + '</b><small>' + dateLong(a.date) + ' · ' + E(sName(a.subjectId)) + (a.reason ? ' · ' + E(a.reason) : '') + '</small></span><button class="btn g sm" data-un="' + a.id + '">' + ic('undo', 's') + t('إلغاء', 'Undo') + '</button></div>').join('') + '</div>' : ''),
    bind(m) {
      const set = o => { D.keepScroll = true; D.view.params = Object.assign({ tid, day, sel: [...sel] }, o); render(); };
      $('#tch', m).onchange = e => set({ tid: +e.target.value, sel: [] });
      $$('[data-day]', m).forEach(b => b.onclick = () => set({ day: b.dataset.day, sel: [] }));
      $$('[data-p]', m).forEach(b => b.onchange = () => { const n = +b.dataset.p; b.checked ? sel.add(n) : sel.delete(n); set({}); });
      $('#go', m).onclick = async () => { const r = await run(() => api('absence', { teacherId: tid, date: day, periods: [...sel], reason: $('#why', m).value.trim() }), t('سُجّل الغياب ونُقلت الدروس', 'Recorded; the lessons moved on')); await loadWeek(); set({ sel: [] }); return r; };
      $$('[data-un]', m).forEach(b => b.onclick = async () => { if (!await confirmBox(t('إلغاء هذا الغياب؟ تعود الحصة فارغة، وتبقى بقية الخطط في حصصها.', 'Undo this absence? The lesson comes back empty; the other plans stay where they are.'), t('إلغاء الغياب', 'Undo'))) return;
        await run(() => api('removeAbsence', { id: +b.dataset.un }), t('أُلغي الغياب', 'Undone')); await loadWeek(); set({}); });
    } };
};
SCREENS.dash = async () => {
  const W = D.W, ts = W.users.filter(u => teaches(u.id)), pr = progress(W.all), appr = true;
  if (!W.lessons.length) return { title: t('الرئيسية', 'Home'), sub: E(D.me.settings.schoolName || D.me.school.name),
    body: '<div class="hero"><div class="big">' + t('ابدأ برفع الجدول المدرسي', 'Start by uploading the school timetable') + '</div><div class="sub" style="margin-top:6px">' + t('من ملف Ooz Timetable Studio ‏(.oozschool) أو من ملف Excel. تُنشأ حسابات المعلمين تلقائياً.', 'From an Ooz Timetable Studio file (.oozschool) or an Excel file. Teachers’ accounts are made for you.') + '</div></div><button class="btn wide" data-goto="timetable">' + ic('up', 's') + t('رفع الجدول', 'Upload the timetable') + '</button>' + schoolCodeCard(),
    bind(m) { $('[data-goto]', m).onclick = () => tab('timetable'); } };
  const rows = ts.map(u => ({ u, pr: progress(slotsOfTeacher(u.id)), ws: weekState(u.id) })).sort((a, b) => (a.pr.n ? a.pr.done / a.pr.n : 1) - (b.pr.n ? b.pr.done / b.pr.n : 1));
  const full = rows.filter(r => r.pr.n && r.pr.done === r.pr.n).length, waiting = rows.filter(r => PC.LEVELS.includes(r.ws.state)).length, done = rows.filter(r => r.ws.state === 'approved').length;
  const kpi = (l, v, s) => '<div class="c kpi"><small>' + l + '</small><b>' + v + '</b><span>' + s + '</span></div>';
  return { title: t('الرئيسية', 'Home'), sub: E(D.me.settings.schoolName || D.me.school.name) + ' · ' + weekRange(),
    body: weekNav() + '<div class="kpis">' + kpi(t('حصص الأسبوع', 'Lessons this week'), pr.n, W.absences.length + ' ' + t('غياب', 'absences')) + kpi(t('الخطط المكتوبة', 'Plans written'), (pr.n ? Math.round(pr.done / pr.n * 100) : 0) + '%', pr.done + ' / ' + pr.n) +
      kpi(t('معلمون أكملوا', 'Teachers complete'), full, t('من ', 'of ') + ts.length) + (appr ? kpi(t('قيد الاعتماد', 'Being approved'), waiting, done + ' ' + t('معتمدة نهائياً', 'fully approved')) : kpi(t('الصفوف', 'Classes'), W.classes.length, W.subjects.length + ' ' + t('مادة', 'subjects'))) + '</div>' +
      '<div class="c"><div class="pad row"><b class="grow">' + t('المعلمون هذا الأسبوع', 'Teachers this week') + '</b></div><div class="scroll-x"><table class="tb"><thead><tr><th>' + t('المعلم', 'Teacher') + '</th><th>' + t('المواد', 'Subjects') + '</th><th>' + t('الخطط', 'Plans') + '</th>' + (appr ? '<th>' + t('الحالة', 'State') + '</th>' : '') + '</tr></thead><tbody>' +
      rows.map(r => '<tr class="click" data-t="' + r.u.id + '"><td><b>' + E(r.u.name) + '</b></td><td class="mu sm">' + E([...new Set(slotsOfTeacher(r.u.id).map(s => sName(s.subjectId)))].join('، ')) + '</td><td><span class="bar"><i style="width:' + (r.pr.n ? Math.round(r.pr.done / r.pr.n * 100) : 0) + '%"></i></span> <span class="n sm">' + r.pr.done + '/' + r.pr.n + '</span></td>' + (appr ? '<td>' + stateTag(r.ws.state) + '</td>' : '') + '</tr>').join('') + '</tbody></table></div></div>' + schoolCodeCard(),
    bind(m) { $$('[data-t]', m).forEach(b => b.onclick = () => go('teacher', { id: +b.dataset.t })); bindCode(m); } };
};
const schoolCodeCard = () => '<div class="c pad row wrap"><span class="ico i0">' + ic('key') + '</span><div class="grow"><div class="mu sm">' + t('رمز المدرسة (يكتبه المعلمون عند الدخول)', 'School code (teachers type it to sign in)') + '</div><b class="n" style="font-size:22px;letter-spacing:3px">' + E(D.me.school.code) + '</b><div class="mu sm ltr" style="text-align:start">' + E(webLink(D.me.school.code)) + '</div></div><button class="btn g sm" id="cplink">' + ic('copy', 's') + t('نسخ رابط المتصفح', 'Copy the browser link') + '</button></div>';
const bindCode = m => { const b = $('#cplink', m); if (b) b.onclick = async () => { await N.copy(webLink(D.me.school.code)); toast(t('نُسخ الرابط', 'Link copied')); }; };

/* ---------- the timetable: from Ooz Timetable Studio or Excel ---------- */
const XL_HEAD = { class: ['الصف', 'الفصل', 'class'], subject: ['المادة', 'subject'], teacher: ['المعلم', 'teacher'], day: ['اليوم', 'day'], period: ['الحصة', 'period'], start: ['من', 'البداية', 'start', 'from'], end: ['إلى', 'الى', 'النهاية', 'end', 'to'], stage: ['المرحلة', 'stage'], teacherEn: ['الاسم بالإنجليزية', 'teacher (english)', 'english name'] };
const dayOf = v => { const s = String(v == null ? '' : v).trim().toLowerCase().replace(/[أإآ]/g, 'ا'); if (/^[0-6]$/.test(s)) return +s;
  const i = DAYS.findIndex(d => [d[0], d[1], d[2], d[3]].some(n => n.toLowerCase().replace(/[أإآ]/g, 'ا') === s || s === 'ال' + n.replace(/[أإآ]/g, 'ا'))); return i; };
const timeOf = v => { if (typeof v === 'number' && v < 1) { const m = Math.round(v * 1440); return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); }
  const m = /^(\d{1,2})[:.](\d{2})/.exec(String(v || '').trim()); return m ? m[1].padStart(2, '0') + ':' + m[2] : ''; };
function fromExcel(b64) {
  const wb = XLSX.read(b64, { type: 'base64' }), rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: true, defval: '' });
  const hi = rows.findIndex(r => r.some(c => XL_HEAD.class.includes(String(c).trim().toLowerCase())) && r.some(c => XL_HEAD.period.includes(String(c).trim().toLowerCase())));
  if (hi < 0) throw new Error(t('لم أجد أعمدة الصف والحصة في الملف. استخدم القالب.', 'The file has no Class and Period columns. Use the template.'));
  const col = {}; rows[hi].forEach((c, i) => { const v = String(c).trim().toLowerCase(); for (const [k, ns] of Object.entries(XL_HEAD)) if (col[k] == null && ns.includes(v)) col[k] = i; });
  const T = { stages: [], classes: [], subjects: [], teachers: [], lessons: [] }, seen = { stages: new Set(), classes: new Set(), subjects: new Set(), teachers: new Set() }, bad = [];
  rows.slice(hi + 1).forEach((r, i) => {
    const g = k => col[k] == null ? '' : r[col[k]], cl = String(g('class')).trim(), sb = String(g('subject')).trim(), te = String(g('teacher')).trim(), st = String(g('stage')).trim();
    if (!cl && !sb) return;
    const day = dayOf(g('day')), per = parseInt(g('period'), 10);
    if (!cl || !sb || day < 0 || !(per >= 1 && per <= 20)) { bad.push(hi + i + 2); return; }
    if (st && !seen.stages.has(st)) { seen.stages.add(st); T.stages.push({ name: st, key: st }); }
    if (!seen.classes.has(cl)) { seen.classes.add(cl); T.classes.push({ name: cl, key: cl, stage: st }); }
    if (!seen.subjects.has(sb)) { seen.subjects.add(sb); T.subjects.push({ name: sb, key: sb }); }
    if (te && !seen.teachers.has(te)) { seen.teachers.add(te); T.teachers.push({ name: te, key: te, nameEn: String(g('teacherEn')).trim() }); }
    T.lessons.push({ class: cl, subject: sb, teacher: te, day, period: per, start: timeOf(g('start')), end: timeOf(g('end')) });
  });
  return { T, bad };
}
function fromOozschool(text) {
  const S = window.OozSchoolSync, f = S.parse(text);
  if (!f.timetable || !f.timetable.lessons.length) throw new Error(t('الملف لا يحتوي على جدول حصص. صدّره من Ooz Timetable Studio ‏1.42 أو أحدث.', 'The file has no timetable. Export it from Ooz Timetable Studio 1.42 or later.'));
  const k = r => ({ name: r.name, uid: r.uid, key: r.uid });
  return { T: { stages: f.stages.map(k), classes: f.classes.map(c => Object.assign(k(c), { stage: c.stage || '' })), subjects: f.subjects.map(k), teachers: f.teachers.map(x => Object.assign(k(x), { nameEn: x.nameEn || '' })),
    lessons: f.timetable.lessons, days: f.timetable.days }, bad: [], school: f.school };
}
function template() {
  const rows = [['المرحلة', 'الصف', 'المادة', 'المعلم', 'الاسم بالإنجليزية', 'اليوم', 'الحصة', 'من', 'إلى'],
    ['المتوسطة', 'السابع (أ)', 'الرياضيات', 'عمر حسن', 'Omar Hassan', 'الأحد', 1, '07:45', '08:30'], ['المتوسطة', 'السابع (أ)', 'العلوم', 'سارة علي', 'Sara Ali', 'الأحد', 2, '08:30', '09:15'],
    ['المتوسطة', 'الثامن (ب)', 'الرياضيات', 'عمر حسن', 'Omar Hassan', 'الاثنين', 1, '07:45', '08:30']];
  const ws = XLSX.utils.aoa_to_sheet(rows); ws['!cols'] = rows[0].map(() => ({ wch: 16 })); ws['!views'] = [{ RTL: true }];
  const wb = XLSX.utils.book_new(); wb.Workbook = { Views: [{ RTL: true }] }; XLSX.utils.book_append_sheet(wb, ws, 'الجدول');
  return XLSX.write(wb, { type: 'base64', bookType: 'xlsx' });
}
function accountsDialog(accounts, title) {
  dialog('<h2>' + (title || t('حسابات المعلمين الجديدة', 'New teachers’ accounts')) + '</h2><p class="mu" style="margin:0">' + t('كلمات مرور مؤقتة، يغيّرها كل معلم عند أول دخول. احفظها الآن أو صدّرها PDF، فلن تظهر مرة أخرى.', 'Temporary passwords; each teacher changes it at first sign-in. Save them now or export a PDF: they will not show again.') + '</p>' +
    '<div class="c" style="max-height:300px;overflow:auto">' + accounts.map(a => '<div class="li"><span class="mid"><b>' + E(a.name) + '</b><small class="n ltr" style="text-align:start">' + E(a.username) + '</small></span><b class="n">' + E(a.password) + '</b></div>').join('') + '</div>' +
    '<div class="acts"><button class="btn g" data-copy>' + ic('copy', 's') + t('نسخ', 'Copy') + '</button><button class="btn g" data-pdf>' + ic('pdf', 's') + 'PDF</button><button class="btn" data-x>' + t('تم', 'Done') + '</button></div>', (o, close) => {
    $('[data-x]', o).onclick = close;
    $('[data-copy]', o).onclick = async () => { await N.copy(accounts.map(a => a.name + ' — ' + a.username + ' — ' + a.password).join('\n') + '\n' + t('رمز المدرسة: ', 'School code: ') + D.me.school.code + '\n' + webLink(D.me.school.code)); toast(t('نُسخت', 'Copied')); };
    $('[data-pdf]', o).onclick = () => savePdf({ title: t('حسابات الدخول', 'Sign-in accounts'), sub: t('رمز المدرسة: ', 'School code: ') + D.me.school.code, right: [D.me.settings.schoolName || D.me.school.name, webLink(D.me.school.code)],
      columns: [{ label: t('الاسم', 'Name'), w: 45 }, { label: t('اسم الدخول', 'Username'), w: 30 }, { label: t('كلمة المرور المؤقتة', 'Temporary password'), w: 25 }],
      groups: [{ rows: accounts.map(a => [{ text: a.name, bold: true }, a.username, a.password]) }] }, t('حسابات المعلمين', 'Teacher accounts'));
  });
}
SCREENS.timetable = async () => {
  const W = D.W, st = W.settings;
  return { title: t('الجدول والأسابيع', 'Timetable and weeks'), sub: t('الجدول المدرسي وأيام الدراسة', 'The school timetable and school days'),
    body: '<div class="kpis">' + [[t('الصفوف', 'Classes'), W.classes.length], [t('المواد', 'Subjects'), W.subjects.length], [t('المعلمون', 'Teachers'), W.users.filter(u => teaches(u.id)).length], [t('حصص الأسبوع', 'Weekly lessons'), W.lessons.length]].map(([l, v]) => '<div class="c kpi"><small>' + l + '</small><b>' + v + '</b></div>').join('') + '</div>' +
      '<div class="c pad col"><div class="row"><span class="ico i0">' + ic('up') + '</span><div class="grow"><b>' + t('رفع الجدول المدرسي', 'Upload the school timetable') + '</b><div class="mu sm">' + t('يستبدل الحصص الحالية. الخطط المكتوبة تبقى لأنها مرتبطة بالصف والمادة.', 'Replaces the current lessons. Written plans stay: they belong to a class and subject.') + '</div></div></div>' +
      '<div class="row wrap"><button class="btn grow" id="ooz">' + ic('up', 's') + t('من Ooz Timetable Studio', 'From Ooz Timetable Studio') + '</button><button class="btn g grow" id="xl">' + ic('up', 's') + t('من ملف Excel', 'From an Excel file') + '</button></div>' +
      '<button class="btn g sm" id="tpl" style="align-self:flex-start">' + ic('dl', 's') + t('تنزيل قالب Excel', 'Download the Excel template') + '</button></div>' +
      '<div class="c pad col"><b>' + t('أيام الدراسة', 'School days') + '</b><div class="f"><label for="wsd">' + t('أول يوم في الأسبوع', 'First day of the week') + '</label><select id="wsd">' + DAYS.map((d, i) => '<option value="' + i + '"' + (i === st.weekStart ? ' selected' : '') + '>' + dayName(i) + '</option>').join('') + '</select></div>' +
      '<div class="row wrap" style="gap:6px">' + DAYS.map((d, i) => '<button class="chip' + (st.days.includes(i) ? ' on' : '') + '" data-d="' + i + '">' + dayName(i) + '</button>').join('') + '</div>' +
      '<div class="f"><label for="ts">' + t('بداية الفصل الدراسي', 'Term start') + ' <small>' + t('(اختياري)', '(optional)') + '</small></label><input id="ts" type="date" value="' + E(st.termStart || '') + '"></div><button class="btn" id="savedays" style="align-self:flex-start">' + t('حفظ', 'Save') + '</button></div>',
    bind(m) {
      const days = new Set(st.days);
      $$('[data-d]', m).forEach(b => b.onclick = () => { const d = +b.dataset.d; days.has(d) ? days.delete(d) : days.add(d); b.classList.toggle('on', days.has(d)); });
      $('#savedays', m).onclick = async () => { await run(() => api('saveSettings', { settings: { weekStart: +$('#wsd', m).value, days: [...days], termStart: $('#ts', m).value } }), t('تم الحفظ', 'Saved')); D.me = await api('me'); await loadWeek(PC.today()); render(); };
      $('#tpl', m).onclick = async () => { const r = await N.saveFile({ name: 'Ooz-Plans-timetable-template.xlsx', mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', base64: template() }); if (r) toast(t('تم الحفظ', 'Saved')); };
      const doImport = async parsed => {
        const { T, bad } = parsed;
        if (!T.lessons.length) return toast(t('لا توجد حصص في الملف', 'No lessons in the file'), true);
        const ok = await confirmBox('<b>' + t('سيُرفع الجدول:', 'The timetable to upload:') + '</b><br>' + T.classes.length + ' ' + t('صف', 'classes') + ' · ' + T.subjects.length + ' ' + t('مادة', 'subjects') + ' · ' + T.teachers.length + ' ' + t('معلم', 'teachers') + ' · ' + T.lessons.length + ' ' + t('حصة أسبوعياً', 'weekly lessons') +
          (bad.length ? '<br><span style="color:var(--red)">' + t('صفوف ناقصة تُتجاهل: ', 'Incomplete rows skipped: ') + bad.slice(0, 12).join('، ') + (bad.length > 12 ? '…' : '') + '</span>' : '') + '<br><span class="mu">' + t('تُستبدل الحصص الحالية، وتبقى الخطط.', 'Current lessons are replaced; plans stay.') + '</span>', t('رفع الجدول', 'Upload'));
        if (!ok) return;
        const r = await run(() => api('importTimetable', { timetable: T }), t('رُفع الجدول', 'Timetable uploaded'));
        D.me = await api('me'); await loadWeek(); render();
        if (r.accounts.length) accountsDialog(r.accounts);
      };
      $('#ooz', m).onclick = async () => { const f = await N.pickFile('.oozschool,application/json'); if (!f) return; let p; try { p = fromOozschool(new TextDecoder().decode(Uint8Array.from(atob(f.base64), c => c.charCodeAt(0)))); } catch (e) { const T = window.OozSchoolSync.TEXT[ar() ? 'ar' : 'en'].errors; return toast(T[e.code] || e.message, true); } doImport(p); };
      $('#xl', m).onclick = async () => { const f = await N.pickFile('.xlsx,.xls,.csv'); if (!f) return; let p; try { p = fromExcel(f.base64); } catch (e) { return toast(e.message, true); } doImport(p); };
    } };
};

/* ---------- accounts and departments ---------- */
SCREENS.people = async p => {
  const W = D.W, q = (p.q || '').trim().toLowerCase(), us = W.users.filter(u => !q || u.name.toLowerCase().includes(q) || (u.username || '').includes(q));
  const scopeTags = u => [u.role === 'admin' ? '<span class="tag t-in">' + t('مدير النظام', 'System admin') + '</span>' : '', PC.scopeOf(u).principal ? '<span class="tag t-sh">' + t('مدير المدرسة', 'Principal') + '</span>' : '', ...(u.scope.hod || []).map(id => '<span class="tag t-ok">' + t('رئيس شعبة ', 'Head of ') + E((W.depts.find(d => d.id === id) || {}).name || '') + '</span>'),
    ...(u.scope.stages || []).map(id => '<span class="tag t-wa">' + t('مدير أكاديمي ', 'Director ') + E((W.stages.find(d => d.id === id) || {}).name || '') + '</span>'), u.scope.supervisor ? '<span class="tag t-sh">' + t('مشرف', 'Supervisor') + '</span>' : '', u.active ? '' : '<span class="tag t-bad">' + t('معطّل', 'Disabled') + '</span>'].join(' ');
  return { title: t('المعلمون والأقسام', 'Staff and departments'), sub: W.users.length + ' ' + t('حساب', 'accounts') + ' · ' + W.depts.length + ' ' + t('شعبة', 'departments'),
    body: '<div class="c"><div class="pad row wrap"><b class="grow">' + t('الحسابات', 'Accounts') + '</b><div class="f"><input id="q" placeholder="' + t('بحث', 'Search') + '" value="' + E(p.q || '') + '" style="min-height:40px;width:160px"></div><button class="btn sm" id="addu">' + ic('plus', 's') + t('حساب', 'Account') + '</button></div>' +
      us.map(u => '<button class="li" data-u="' + u.id + '"><span class="mid"><b>' + E(u.name) + '</b><small class="n ltr" style="text-align:start">' + E(u.username) + '</small><span class="row wrap" style="gap:4px;margin-top:4px">' + scopeTags(u) + '</span></span>' + ic('edit', 's') + '</button>').join('') + '</div>' +
      '<div class="c"><div class="pad row"><b class="grow">' + t('الشُّعب (الأقسام)', 'Departments') + '</b><button class="btn sm g" id="addd">' + ic('plus', 's') + t('شعبة', 'Department') + '</button></div>' +
      (W.depts.length ? W.depts.map(d => '<button class="li" data-d="' + d.id + '"><span class="mid"><b>' + E(d.name) + '</b><small>' + E(W.subjects.filter(s => s.deptId === d.id).map(s => s.name).join('، ') || t('بلا مواد', 'No subjects')) + '</small></span>' + ic('edit', 's') + '</button>').join('') : '<p class="mu pad" style="margin:0">' + t('أنشئ الشعب (الرياضيات، العلوم…) واربط بها المواد، ثم عيّن رئيس كل شعبة من حسابه.', 'Make departments (Maths, Science…), link their subjects, then set each head from their account.') + '</p>') + '</div>',
    bind(m) {
      const q2 = $('#q', m); q2.oninput = () => { clearTimeout(q2.t); q2.t = setTimeout(() => { D.view.params = { q: q2.value }; render(); setTimeout(() => { const n = $('#q'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }); }, 300); };
      $('#addu', m).onclick = () => userDialog(null); $$('[data-u]', m).forEach(b => b.onclick = () => userDialog(W.users.find(u => u.id === +b.dataset.u)));
      $('#addd', m).onclick = () => deptDialog(null); $$('[data-d]', m).forEach(b => b.onclick = () => deptDialog(W.depts.find(d => d.id === +b.dataset.d)));
    } };
};
function userDialog(u) {
  const W = D.W, sc = u ? PC.scopeOf(u) : { principal: false, hod: [], stages: [], supervisor: false };
  const box = (name, id, on, label) => '<label class="chk"><input type="checkbox" data-' + name + '="' + id + '"' + (on ? ' checked' : '') + '>' + E(label) + '</label>';
  dialog('<h2>' + (u ? t('تعديل الحساب', 'Edit account') : t('حساب جديد', 'New account')) + '</h2>' +
    '<div class="f"><label for="un">' + t('الاسم', 'Name') + '</label><input id="un" value="' + E(u ? u.name : '') + '"></div><div class="f"><label for="uu">' + t('اسم الدخول', 'Username') + '</label><input id="uu" dir="ltr" class="n" autocapitalize="off" value="' + E(u ? u.username : '') + '"></div>' +
    '<div class="f"><label for="ur">' + t('الدور', 'Role') + '</label><select id="ur"><option value="teacher">' + t('معلم', 'Teacher') + '</option><option value="admin"' + (u && u.role === 'admin' ? ' selected' : '') + '>' + t('مدير النظام', 'System administrator') + '</option></select><small class="mu">' + t('مدير النظام يدير الحسابات والجدول والإعدادات. الصلاحيات التالية اختيارية لأي حساب.', 'The system administrator manages accounts, the timetable and settings. The permissions below are optional for any account.') + '</small></div>' +
    '<b>' + t('صلاحيات إضافية', 'Extra permissions') + '</b>' +
    box('pr', 1, sc.principal, t('مدير المدرسة (يرى كل شيء، ويعطي الاعتماد النهائي أو يعيد للمدير الأكاديمي)', 'Principal (sees everything; final approval, or returns to the academic director)')) +
    (W.depts.length ? '<div class="mu sm">' + t('رئيس شعبة (يرى خطط معلميها، يعدّلها أو يعيدها، ويعتمدها للمدير الأكاديمي)', 'Head of department (sees its teachers’ plans; corrects, returns, or approves on)') + '</div>' + W.depts.map(d => box('hod', d.id, sc.hod.includes(d.id), d.name)).join('') : '<div class="mu sm">' + t('لا توجد شعب بعد لتعيين رئيس لها', 'No departments yet') + '</div>') +
    (W.stages.length ? '<div class="mu sm">' + t('المدير الأكاديمي / مدير المرحلة (يرى خطط صفوفها، يعدّلها أو يعيدها، ويعتمدها للمدير)', 'Academic / stage director (sees its classes; corrects, returns, or approves on to the principal)') + '</div>' + W.stages.map(s => box('st', s.id, sc.stages.includes(s.id), s.name)).join('') : '') +
    box('sup', 1, sc.supervisor, t('مشرف (يسجّل الغياب ويرى كل الخطط)', 'Supervisor (records absences, sees every plan)')) +
    (u ? box('act', 1, u.active, t('الحساب مفعّل', 'Account active')) : '') +
    '<div class="acts">' + (u ? '<button class="btn g" data-reset>' + ic('key', 's') + t('كلمة مرور جديدة', 'New password') + '</button>' : '') + '<button class="btn g" data-x>' + t('إلغاء', 'Cancel') + '</button><button class="btn" data-ok>' + t('حفظ', 'Save') + '</button></div>', (o, close) => {
    $('[data-x]', o).onclick = close;
    $('[data-ok]', o).onclick = async () => {
      const ids = k => $$('[data-' + k + ']', o).filter(x => x.checked).map(x => +x.dataset[k]);
      const body = { id: u ? u.id : undefined, name: $('#un', o).value.trim(), username: $('#uu', o).value.trim(), role: $('#ur', o).value, scope: { principal: ids('pr').length > 0, hod: ids('hod'), stages: ids('st'), supervisor: ids('sup').length > 0 } };
      if (u) body.active = ids('act').length > 0;
      const r = await run(() => api('saveUser', body), t('تم الحفظ', 'Saved')); close(); await loadWeek(); render();
      if (r.password) accountsDialog([{ name: r.user.name, username: r.user.username, password: r.password }], t('الحساب الجديد', 'The new account'));
    };
    const rs = $('[data-reset]', o); if (rs) rs.onclick = async () => { if (!await confirmBox(t('إنشاء كلمة مرور مؤقتة جديدة لـ ', 'Make a new temporary password for ') + E(u.name) + '؟')) return;
      const r = await run(() => api('resetPassword', { id: u.id })); close(); accountsDialog([{ name: u.name, username: u.username, password: r.password }], t('كلمة المرور الجديدة', 'The new password')); };
  });
}
function deptDialog(d) {
  const W = D.W;
  dialog('<h2>' + (d ? t('تعديل الشعبة', 'Edit department') : t('شعبة جديدة', 'New department')) + '</h2><div class="f"><label for="dn">' + t('اسم الشعبة', 'Name') + '</label><input id="dn" value="' + E(d ? d.name : '') + '" placeholder="' + t('الرياضيات', 'Mathematics') + '"></div><div class="mu sm">' + t('موادها', 'Its subjects') + '</div>' +
    '<div style="max-height:260px;overflow:auto">' + W.subjects.map(s => '<label class="chk"><input type="checkbox" data-s="' + s.id + '"' + (d && s.deptId === d.id ? ' checked' : '') + '>' + E(s.name) + (s.deptId && (!d || s.deptId !== d.id) ? ' <span class="mu sm">(' + E((W.depts.find(x => x.id === s.deptId) || {}).name || '') + ')</span>' : '') + '</label>').join('') + '</div>' +
    '<div class="acts">' + (d ? '<button class="btn g red" data-del>' + ic('trash', 's') + t('حذف', 'Delete') + '</button>' : '') + '<button class="btn g" data-x>' + t('إلغاء', 'Cancel') + '</button><button class="btn" data-ok>' + t('حفظ', 'Save') + '</button></div>', (o, close) => {
    $('[data-x]', o).onclick = close;
    $('[data-ok]', o).onclick = async () => { await run(() => api('saveDept', { id: d ? d.id : undefined, name: $('#dn', o).value.trim(), subjects: $$('[data-s]', o).filter(x => x.checked).map(x => +x.dataset.s) }), t('تم الحفظ', 'Saved')); close(); await loadWeek(); render(); };
    const dl = $('[data-del]', o); if (dl) dl.onclick = async () => { if (!await confirmBox(t('حذف الشعبة «' + E(d.name) + '»؟ تبقى المواد والخطط.', 'Delete «' + E(d.name) + '»? Subjects and plans stay.'), t('حذف', 'Delete'))) return; await run(() => api('deleteDept', { id: d.id })); close(); await loadWeek(); render(); };
  });
}

/* ---------- settings and account ---------- */
const accountCard = () => '<div class="c pad col"><div class="row"><span class="ico i0">' + ic('user') + '</span><div class="grow"><b style="font-size:17px">' + E(D.me.user.name) + '</b><div class="mu sm"><span class="n">' + E(D.me.user.username) + '</span> · ' + E(D.me.school.name) + '</div></div></div>' +
  '<div class="row wrap"><button class="btn g sm" id="lang">' + ic('globe', 's') + (ar() ? 'English' : 'العربية') + '</button><button class="btn g sm" id="theme">' + ic('moon', 's') + (D.cfg.theme === 'dark' ? t('الوضع الفاتح', 'Light mode') : t('الوضع الداكن', 'Dark mode')) + '</button><button class="btn g sm" id="pw">' + ic('key', 's') + t('تغيير كلمة المرور', 'Change password') + '</button><button class="btn g sm red" id="out">' + ic('out', 's') + t('خروج', 'Sign out') + '</button></div>' +
  '<div class="mu sm" style="text-align:center" data-own>Ooz Plans ' + VERSION + ' · ' + t('تصميم م. أسامة أبو الحسن', 'Designed by Eng. Osama Abu Elhassan') + ' · ooz85@outlook.com</div></div>';
function bindAccount(m) {
  $('#lang', m).onclick = () => { D.cfg.lang = ar() ? 'en' : 'ar'; save(); applyLook(); render(); };
  $('#theme', m).onclick = () => { D.cfg.theme = D.cfg.theme === 'dark' ? 'light' : 'dark'; save(); applyLook(); render(); };
  $('#pw', m).onclick = () => showPassword(false); $('#out', m).onclick = logout;
  ownerTaps($('[data-own]', m));
}
SCREENS.account = async () => ({ title: t('حسابي', 'Account'), body: accountCard(), bind: bindAccount });
SCREENS.settings = async () => {
  const st = D.me.settings, sts = D.me.school.status, res = (st.resources || []).slice();
  return { title: t('الإعدادات', 'Settings'), sub: E(st.schoolName || D.me.school.name),
    body: '<div class="c pad col"><b>' + t('المدرسة', 'School') + '</b><div class="f"><label for="sn">' + t('اسم المدرسة (يظهر على الخطط المطبوعة)', 'School name (shown on printed plans)') + '</label><input id="sn" value="' + E(st.schoolName || '') + '"></div>' +
      '<div class="row"><div style="width:64px;height:64px;border-radius:14px;border:1px solid var(--line);display:flex;align-items:center;justify-content:center;overflow:hidden;background:#fff">' + (D.me.logo ? '<img src="' + D.me.logo + '" style="max-width:100%;max-height:100%">' : '<img src="img/emblem.png" style="width:44px;opacity:.5">') + '</div><button class="btn g sm" id="logo">' + ic('up', 's') + t('شعار المدرسة', 'School logo') + '</button>' + (D.me.logo ? '<button class="btn g sm red" id="nologo">' + ic('trash', 's') + '</button>' : '') + '</div></div>' +
      '<div class="c pad col"><label class="row" style="cursor:pointer"><span class="grow"><b>' + t('مرور الخطط على رئيس الشعبة', 'Plans go through the head of department') + '</b><div class="mu sm">' + t('يرسل المعلم خطة أسبوعه فتمر على رئيس الشعبة، ثم المدير الأكاديمي (مدير المرحلة)، ثم المدير للاعتماد النهائي. كلٌّ منهم يعدّلها أو يعيدها بملاحظة. إن أطفأت هذا الخيار تذهب الخطة مباشرة إلى المدير الأكاديمي.', 'The teacher sends the week: head of department, then the academic director (stage director), then the principal’s final approval. Each may correct it or return it with a note. Switched off, the week goes straight to the academic director.') + '</div></span><span class="sw"><input type="checkbox" id="appr"' + (st.approval ? ' checked' : '') + '><i></i></span></label></div>' +
      '<div class="c pad col"><b>' + t('الوسائل التعليمية (اختيارات جاهزة للمعلم)', 'Teaching resources (ready choices for teachers)') + '</b><div class="row wrap" style="gap:6px" id="rl">' + res.map(r => '<button class="chip on" data-r="' + E(r) + '">' + E(r) + ' ×</button>').join('') + '<button class="chip add" id="addr">' + ic('plus', 's') + t('إضافة', 'Add') + '</button></div></div>' +
      '<button class="btn" id="save" style="align-self:flex-start">' + t('حفظ الإعدادات', 'Save settings') + '</button>' + schoolCodeCard() +
      '<div class="c pad col" style="background:var(--side);border-color:var(--side);color:#EEEBFF"><b style="color:#CFC7FF">' + t('الترخيص', 'Licence') + '</b><span>' + (sts.state === 'licensed' ? t('مفعّل حتى ', 'Active until ') + new Date(sts.until).toLocaleDateString(ar() ? 'ar-EG-u-nu-latn' : 'en-GB') : sts.state === 'trial' ? t('نسخة تجريبية كاملة: باقٍ ' + sts.daysLeft + ' يوماً من 30', 'Full trial: ' + sts.daysLeft + ' of 30 days left') : t('انتهت التجربة: النظام للعرض فقط', 'Trial ended: view only')) + '</span>' +
      '<div class="row"><div class="f grow"><input id="lk" class="n ltr" placeholder="20271231-XXXXXXXXXX" style="background:#16133A;color:#EEEBFF;border-color:#2F2A66"></div><button class="btn" id="act">' + ic('key', 's') + t('تفعيل', 'Activate') + '</button></div></div>' + accountCard(),
    bind(m) {
      const list = new Set(res);
      const chipBind = () => $$('[data-r]', m).forEach(b => b.onclick = () => { list.delete(b.dataset.r); b.remove(); });
      chipBind();
      $('#addr', m).onclick = async () => { const v = await askText(t('وسيلة جديدة', 'New resource'), t('الاسم', 'Name')); if (!v || list.has(v)) return; list.add(v); const b = document.createElement('button'); b.className = 'chip on'; b.dataset.r = v; b.textContent = v + ' ×'; $('#addr', m).before(b); chipBind(); };
      $('#save', m).onclick = async () => { await run(() => api('saveSettings', { settings: { schoolName: $('#sn', m).value.trim(), approval: $('#appr', m).checked, resources: [...list] } }), t('تم الحفظ', 'Saved')); D.me = await api('me'); await loadWeek(); render(); };
      $('#logo', m).onclick = async () => { const f = await N.pickImage(); if (!f) return; const url = await shrink(f.dataURL); await run(() => api('saveSettings', { settings: {}, logo: url }), t('تم الحفظ', 'Saved')); D.me = await api('me'); render(); };
      const nl = $('#nologo', m); if (nl) nl.onclick = async () => { await run(() => api('saveSettings', { settings: {}, logo: '' })); D.me = await api('me'); render(); };
      $('#act', m).onclick = async () => { const k = $('#lk', m).value.trim(); if (!k) return; await run(() => api('activate', { key: k }), t('تم التفعيل', 'Activated')); D.me = await api('me'); render(); };
      bindAccount(m); bindCode(m);
    } };
};
const shrink = url => new Promise(res => { const i = new Image(); i.onload = () => { const s = Math.min(1, 400 / Math.max(i.width, i.height)), c = document.createElement('canvas'); c.width = Math.round(i.width * s); c.height = Math.round(i.height * s); c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); res(c.toDataURL('image/png')); }; i.onerror = () => res(url); i.src = url; });

/* ---------- signing in ---------- */
function ownerTaps(el) { if (!el) return; let taps = 0, tt; el.onclick = () => { taps++; clearTimeout(tt); tt = setTimeout(() => taps = 0, 2000); if (taps >= 5) { taps = 0; ownerTools(); } }; }
function authShell(inner) {
  $('#app').innerHTML = '<div class="auth"><div class="in"><div class="lg"><img src="img/logo.png" alt="Ooz Plans"><span class="mu">' + t('خطط الدروس الأسبوعية للمدرسة', 'The school’s weekly lesson plans') + '</span></div>' + inner +
    '<div class="foot"><div class="row" style="justify-content:center;gap:18px"><button data-l>' + (ar() ? 'English' : 'العربية') + '</button><button data-t>' + (D.cfg.theme === 'dark' ? t('الوضع الفاتح', 'Light mode') : t('الوضع الداكن', 'Dark mode')) + '</button><button data-srv>' + t('الخادم', 'Server') + '</button></div><span data-own>' + t('تصميم م. أسامة أبو الحسن · Ooz apps', 'Designed by Eng. Osama Abu Elhassan · Ooz apps') + '</span></div></div></div>';
  $('[data-l]').onclick = () => { D.cfg.lang = ar() ? 'en' : 'ar'; save(); applyLook(); showAuth(D.authTab); };
  $('[data-t]').onclick = () => { D.cfg.theme = D.cfg.theme === 'dark' ? 'light' : 'dark'; save(); applyLook(); showAuth(D.authTab); };
  $('[data-srv]').onclick = () => dialog('<h2>' + t('عنوان الخادم', 'Server address') + '</h2><div class="f"><label for="srv">' + t('يعطيك إياه مزوّد النظام', 'Given by your provider') + '</label><input id="srv" dir="ltr" value="' + E(D.cfg.api) + '"></div><div class="acts"><button class="btn g" data-x>' + t('إلغاء', 'Cancel') + '</button><button class="btn" data-ok>' + t('حفظ', 'Save') + '</button></div>', (o, close) => { $('[data-x]', o).onclick = close; $('[data-ok]', o).onclick = () => { let v = $('#srv', o).value.trim().replace(/\/+$/, ''); if (v && !/^https?:\/\//.test(v)) v = 'https://' + v; D.cfg.api = v || API_DEFAULT; save(); close(); toast(t('تم الحفظ', 'Saved')); }; });
  if (WEB) $('[data-srv]').hidden = true;
  ownerTaps($('[data-own]'));
}
function showAuth(which) {
  D.authTab = which || D.authTab || 'login';
  const L = D.authTab === 'login';
  authShell('<div class="card"><div class="tabs2"><button class="' + (L ? 'on' : '') + '" data-tabx="login">' + t('دخول', 'Sign in') + '</button><button class="' + (L ? '' : 'on') + '" data-tabx="reg">' + t('مدرسة جديدة', 'New school') + '</button></div>' +
    (L ? '<div class="f"><label for="sc">' + t('رمز المدرسة', 'School code') + '</label><input id="sc" dir="ltr" class="n" autocapitalize="characters" maxlength="12" value="' + E(D.cfg.code) + '" placeholder="ABC234" style="letter-spacing:3px;font-weight:700"></div><div class="f"><label for="su">' + t('اسم الدخول', 'Username') + '</label><input id="su" dir="ltr" class="n" autocapitalize="off" autocomplete="username" value="' + E(D.cfg.user) + '"></div><div class="f"><label for="sp">' + t('كلمة المرور', 'Password') + '</label><input id="sp" type="password" autocomplete="current-password"></div><button class="btn" id="go" style="min-height:52px;font-size:16px;margin-top:6px">' + t('دخول', 'Sign in') + '</button>'
      : '<p class="mu" style="margin:0;font-size:13px;line-height:1.7">' + t('أنشئ حساب مدرستك كمدير للنظام. تجربة كاملة 30 يوماً، ثم للعرض فقط حتى الترخيص.', 'Create your school as its administrator. Full 30-day trial, then view only until licensed.') + '</p><div class="f"><label for="rn">' + t('اسم المدرسة', 'School name') + '</label><input id="rn"></div><div class="f"><label for="ra">' + t('اسمك', 'Your name') + '</label><input id="ra"></div><div class="f"><label for="ru">' + t('اسم الدخول', 'Username') + '</label><input id="ru" dir="ltr" class="n" autocapitalize="off" placeholder="admin"></div><div class="f"><label for="rp">' + t('كلمة المرور (8 أحرف على الأقل)', 'Password (8+ characters)') + '</label><input id="rp" type="password" autocomplete="new-password"></div><button class="btn" id="reg" style="min-height:52px;font-size:16px">' + t('إنشاء المدرسة وبدء التجربة', 'Create the school and start the trial') + '</button>') + '</div>');
  $$('[data-tabx]').forEach(b => b.onclick = () => showAuth(b.dataset.tabx));
  if (L) { const go2 = async () => { const code = $('#sc').value.trim().toUpperCase(), user = $('#su').value.trim().toLowerCase();
      const r = await run(() => api('login', { code, username: user, password: $('#sp').value })); D.cfg.token = r.token; D.cfg.code = code; D.cfg.user = user; save(); start(); };
    $('#go').onclick = go2; $('#sp').onkeydown = e => { if (e.key === 'Enter') go2(); }; }
  else $('#reg').onclick = async () => { const r = await run(() => api('register', { schoolName: $('#rn').value, adminName: $('#ra').value, username: $('#ru').value, password: $('#rp').value }));
    D.cfg.token = r.token; D.cfg.code = r.schoolCode; D.cfg.user = $('#ru').value.trim().toLowerCase(); save(); await start();
    dialog('<h2>' + t('أهلاً بك في Ooz Plans', 'Welcome to Ooz Plans') + '</h2><p style="margin:0;line-height:1.8">' + t('رمز مدرستك:', 'Your school code:') + ' <b class="n" style="font-size:22px;color:var(--pri);letter-spacing:3px">' + E(r.schoolCode) + '</b><br>' + t('ابدأ برفع الجدول المدرسي: تُنشأ الصفوف والمواد وحسابات المعلمين منه.', 'Start by uploading the school timetable: classes, subjects and teachers’ accounts come from it.') + '</p><div class="acts"><button class="btn" data-x>' + t('رفع الجدول', 'Upload the timetable') + '</button></div>', (o, close) => { $('[data-x]', o).onclick = () => { close(); tab('timetable'); }; }); };
}
function showPassword(forced) {
  if (forced && $('.ov #pn')) return;   // already asking
  $$('.ov').forEach(o => o.remove());
  dialog('<h2>' + (forced ? t('اختر كلمة مرور جديدة', 'Choose a new password') : t('تغيير كلمة المرور', 'Change password')) + '</h2>' + (forced ? '<p class="mu" style="margin:0">' + t('هذا أول دخول لك بكلمة مؤقتة.', 'This is your first sign-in with a temporary password.') + '</p>' : '') +
    '<div class="f"><label for="po">' + t('كلمة المرور الحالية', 'Current password') + '</label><input id="po" type="password" autocomplete="current-password"></div><div class="f"><label for="pn">' + t('الجديدة (8 أحرف على الأقل)', 'New (8+ characters)') + '</label><input id="pn" type="password" autocomplete="new-password"></div><div class="f"><label for="pc">' + t('أعد كتابتها', 'Repeat it') + '</label><input id="pc" type="password" autocomplete="new-password"></div>' +
    '<div class="acts">' + (forced ? '<button class="btn g" data-out>' + t('خروج', 'Sign out') + '</button>' : '<button class="btn g" data-x>' + t('إلغاء', 'Cancel') + '</button>') + '<button class="btn" data-ok>' + t('حفظ', 'Save') + '</button></div>', (o, close) => {
    const x = $('[data-x]', o); if (x) x.onclick = close; const out = $('[data-out]', o); if (out) out.onclick = () => { close(); logout(); };
    if (forced) o.onclick = null;
    $('[data-ok]', o).onclick = async () => { if ($('#pn', o).value !== $('#pc', o).value) return toast(t('كلمتا المرور غير متطابقتين', 'Passwords do not match'), true);
      await run(() => api('changePassword', { old: $('#po', o).value, password: $('#pn', o).value }), t('تم تغيير كلمة المرور', 'Password changed')); close(); if (forced) start(); };
  });
}
async function ownerTools() {
  const key = await askText(t('أدوات المالك', 'Owner tools'), t('مفتاح المالك (OWNER_KEY)', 'Owner key (OWNER_KEY)')); if (!key) return;
  let r; try { r = await run(() => api('owner.schools', { __owner: key })); } catch (e) { return; }
  dialog('<h2>' + t('المدارس', 'Schools') + ' (' + r.schools.length + ')</h2><div>' + r.schools.map(s => '<div class="li"><span class="mid"><b>' + E(s.name) + ' · <span class="n">' + E(s.code) + '</span></b><small>' + E(s.status.state) + ' · ' + s.status.daysLeft + 'd · ' + s.users + ' users · ' + s.plans + ' plans</small></span><button class="btn g sm" data-lic="' + E(s.code) + '">' + ic('key', 's') + t('ترخيص', 'Licence') + '</button></div>').join('') + '</div><div class="acts"><button class="btn" data-x>' + t('إغلاق', 'Close') + '</button></div>', (o, close) => {
    $('[data-x]', o).onclick = close;
    $$('[data-lic]', o).forEach(b => b.onclick = async () => { const until = await askText(t('ترخيص ', 'Licence for ') + b.dataset.lic, t('ساري حتى (YYYY-MM-DD)', 'Valid until (YYYY-MM-DD)'), (new Date().getFullYear() + 1) + '-08-31'); if (!until) return;
      const k = await run(() => api('owner.licence', { __owner: key, code: b.dataset.lic, until })); await N.copy(k.key); dialog('<h2>' + t('رمز التفعيل', 'Activation key') + '</h2><b class="n ltr" style="font-size:20px;color:var(--pri)">' + E(k.key) + '</b><p class="mu" style="margin:0">' + t('نُسخ. أرسله للمدرسة لتكتبه في الإعدادات ← الترخيص.', 'Copied. Send it to the school for Settings → Licence.') + '</p><div class="acts"><button class="btn" data-x>' + t('تم', 'Done') + '</button></div>', (o2, c2) => { $('[data-x]', o2).onclick = c2; }); });
  });
}
async function logout() { try { await api('logout'); } catch (e) {} D.cfg.token = ''; save(); D.me = null; D.W = null; D.stack = []; showAuth('login'); }
async function start() {
  applyLook();
  if (!D.cfg.token) return showAuth();
  $('#app').innerHTML = '<div class="auth"><div class="in" style="align-items:center;justify-content:center"><div class="lg"><img src="img/logo.png" alt="Ooz Plans"></div></div></div>';
  try { D.me = await api('me'); } catch (e) { if (!e.silent) { authShell('<div class="card"><div class="note bad">' + ic('warn', 's') + E(errText(e)) + '</div><button class="btn" id="again">' + t('إعادة المحاولة', 'Try again') + '</button><button class="btn g" id="lo">' + t('خروج', 'Sign out') + '</button></div>'); $('#again').onclick = start; $('#lo').onclick = logout; } return; }
  if (D.me.user.mustChange) return showPassword(true);
  try { await loadWeek(D.me.today); } catch (e) { if (!e.silent) toast(errText(e), true); return; }
  D.stack = []; D.view = { name: navItems()[0][0], params: {} }; render(true);
}
window.addEventListener('unhandledrejection', e => { if (e.reason && (e.reason.code || e.reason.silent)) e.preventDefault(); });
D.start = start; D.tab = tab; D.go = go;
let started = false; const boot = () => { if (started) return; started = true; start(); };
try { Promise.all([document.fonts.load('400 16px A', 'عربي'), document.fonts.load('600 16px S', 'Aa1')]).then(boot, boot); } catch (e) { boot(); } setTimeout(boot, 1500);
})();
