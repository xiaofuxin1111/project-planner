/* ==========================================================================
   TeamFlow 工作台 · 应用逻辑
   v4.0.0 / 零构建原生 JS

   数据流：Store.data（一个 JSON）
     ├─ localStorage: tf4_state        本机兜底，断网照常用
     └─ Supabase 单行: workbench_v4     团队同步，5 秒轮询
   旧版 V3.10.1 的 workbench 行、以及它拆出来的 user:/project:/episode: 实体行
   一律不读不写，随时可以退回去。
   ========================================================================== */

const VERSION = '4.0.0';
const ROW_ID = 'workbench_v4';            // 上线时改成 'workbench'
const TEAM_CODE = 'v4-preview';           // v4 独立口令，与正式数据物理隔离；上线时换成真实邀请码
const LS_KEY = 'tf4_state';
const LS_CODE = 'tf4_team_code';

window.TF_ROW_ID = ROW_ID;   // supabase.js 在运行时读这个值

/* ---------- 小工具 ---------- */
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const pad2 = n => String(n).padStart(2, '0');
const P = s => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, m - 1, d); };
const S = dt => `${dt.getFullYear()}-${pad2(dt.getMonth() + 1)}-${pad2(dt.getDate())}`;
const todayISO = () => S(new Date());
const addDays = (s, n) => { const d = P(s); d.setDate(d.getDate() + n); return S(d); };
const fmtMD = s => { const d = P(s); return `${d.getMonth() + 1}/${pad2(d.getDate())}`; };
const WD = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
const wdOf = s => WD[P(s).getDay()];
const daysBetween = (a, b) => Math.round((P(b) - P(a)) / 864e5);
const weekStart = s => { const d = P(s); const off = (d.getDay() + 6) % 7; d.setDate(d.getDate() - off); return S(d); };
const nowStamp = () => new Date().toISOString();
const uid = p => p + Math.random().toString(36).slice(2, 7) + Date.now().toString(36).slice(-4);
const clockHTML = () => { const d = new Date(); return `${d.getMonth() + 1}月${d.getDate()}日 ${WD[d.getDay()]}<b>${pad2(d.getHours())}:${pad2(d.getMinutes())}</b>`; };

const ICON = {
  check: '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.500 4.500L19 7.500"/></svg>',
  x: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  chev: '<svg viewBox="0 0 24 24"><path d="M5 9l7 7 7-7"/></svg>',
  chevR: '<svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg>',
  plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
  undo: '<svg viewBox="0 0 24 24"><path d="M7 11H15.5a4.500 4.500 0 010 9H12M7 11l4-4M7 11l4 4"/></svg>',
  left: '<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>',
  right: '<svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg>'
};
const toast = m => {
  const t = document.getElementById('toast');
  t.textContent = m; t.classList.add('show');
  clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove('show'), 2600);
};

/* ==========================================================================
   Store
   ========================================================================== */
const COLORS = ['rose', 'sage', 'mist', 'sand', 'ochre'];
const SLOT = { am: '上午', pm: '下午', eve: '晚上', all: '全天' };
const SLOT_ORDER = { am: 0, all: 1, pm: 2, eve: 3 };

const DEFAULT_PROJECTS = [
  { id: 'ip', name: '小福馨IP', color: 'rose', target: 80, enabled: true, steps: [
    { name: '定选题', day: 1, assigneeId: 'u1', slot: 'am' }, { name: '提交大纲', day: 1, assigneeId: 'u1', slot: 'pm' },
    { name: 'AI 编程操作', day: 2, assigneeId: 'u1', slot: 'all' }, { name: '提交文案', day: 3, assigneeId: 'u1', slot: 'pm' },
    { name: '修改文案', day: 4, assigneeId: 'u1', slot: 'pm' }, { name: '拍摄', day: 5, assigneeId: 'u3', slot: 'am' },
    { name: '粗剪 / 分镜头整理', day: 5, assigneeId: 'u1', slot: 'pm' }, { name: '精剪', day: 6, assigneeId: 'u4', slot: 'all' },
    { name: '视频审核 + 修改意见', day: 7, assigneeId: 'u1', slot: 'eve' }, { name: '制作封面', day: 7, assigneeId: 'u1', slot: 'am' },
    { name: '发布', day: 7, assigneeId: 'u1', slot: 'eve' }
  ] },
  { id: 'inc', name: '孵化博主', color: 'sage', target: 80, enabled: true, steps: [
    { name: '定选题', day: 1, assigneeId: 'u1', slot: 'am' }, { name: '提交大纲', day: 1, assigneeId: 'u1', slot: 'pm' },
    { name: '提交文案', day: 2, assigneeId: 'u1', slot: 'am' }, { name: '修改文案', day: 3, assigneeId: 'u1', slot: 'pm' },
    { name: '拍摄', day: 4, assigneeId: 'u3', slot: 'all' }, { name: '精剪', day: 5, assigneeId: 'u4', slot: 'all' },
    { name: '视频审核 + 修改意见', day: 6, assigneeId: 'u1', slot: 'eve' }, { name: '制作封面', day: 7, assigneeId: 'u1', slot: 'am' },
    { name: '发布', day: 7, assigneeId: 'u3', slot: 'eve' }
  ] }
];

const DEFAULT_MEMBERS = [
  { id: 'u1', name: '小福馨', short: '福', role: '内容主理 · 创始人', type: 'internal', enabled: true },
  { id: 'u2', name: 'Echo', short: 'E', role: '联合创始人', type: 'internal', enabled: true },
  { id: 'u3', name: '阿卓', short: '卓', role: '拍摄', type: 'external', enabled: true },
  { id: 'u4', name: '小林', short: '林', role: '精剪', type: 'external', enabled: true }
];

function defaultData() {
  return {
    projects: JSON.parse(JSON.stringify(DEFAULT_PROJECTS)),
    episodes: [],
    members: JSON.parse(JSON.stringify(DEFAULT_MEMBERS)),
    todos: [],
    focus: null,
    settings: {},
    meta: { updatedAt: '', updatedBy: '', clientId: '' }
  };
}

const Store = {
  data: defaultData(),
  ready: false,

  normalize(obj) {
    const d = obj && typeof obj === 'object' ? obj : {};
    const base = defaultData();
    return {
      projects: Array.isArray(d.projects) && d.projects.length ? d.projects : base.projects,
      episodes: Array.isArray(d.episodes) ? d.episodes : [],
      members: Array.isArray(d.members) && d.members.length ? d.members : base.members,
      todos: Array.isArray(d.todos) ? d.todos : [],
      focus: d.focus && typeof d.focus === 'object' ? d.focus : null,
      settings: d.settings && typeof d.settings === 'object' ? d.settings : {},
      meta: d.meta && typeof d.meta === 'object' ? d.meta : { updatedAt: '', updatedBy: '', clientId: '' }
    };
  },

  local() {
    try { return JSON.parse(localStorage.getItem(LS_KEY) || 'null'); } catch (e) { return null; }
  },

  persistLocal() {
    try { localStorage.setItem(LS_KEY, JSON.stringify(this.data)); } catch (e) {}
  },

  save(opts) {
    this.data.meta = this.data.meta || {};
    this.data.meta.updatedAt = nowStamp();
    this.data.meta.updatedBy = '小福馨';
    this.data.meta.clientId = Supa.clientId();
    this.persistLocal();
    if (!opts || opts.push !== false) Supa.schedulePush(() => Store.data);
  },

  replace(obj, opts) {
    this.data = this.normalize(obj);
    this.persistLocal();
    if (!opts || opts.push !== false) Supa.schedulePush(() => Store.data);
  }
};

const D = () => Store.data;
const projOf = id => D().projects.find(p => p.id === id) || { name: '未知项目', color: 'mist', steps: [] };
const memOf = id => D().members.find(m => m.id === id) || { name: id, short: '?', role: '', type: 'external' };
const epShort = e => String(e.name || '').split(' · ')[0];

/* ==========================================================================
   派生
   ========================================================================== */
function epStatus(e) {
  if (e.stopped || e.status === 'stopped') return 'stopped';
  if (e.status === 'done') return 'done';
  const total = e.steps.length;
  const done = e.steps.filter(s => s.status === 'done').length;
  if (total && done === total) return 'done';
  if (e.steps.some(s => s.status !== 'done')) {
    if (e.steps.some(s => s.status === 'doing') || done > 0) return 'active';
    return 'planning';
  }
  return 'planning';
}
const STATUS_LABEL = { active: '进行中', planning: '计划中', done: '已完成', stopped: '已终止' };
const STATUS_ORDER = { active: 0, planning: 1, done: 2, stopped: 3 };

function epInfo(e) {
  const total = e.steps.length;
  const done = e.steps.filter(s => s.status === 'done').length;
  const status = epStatus(e);
  const cur = e.steps.find(s => s.status !== 'done');
  const left = daysBetween(todayISO(), e.anchorDate);
  return {
    total, done, status, cur, left,
    leftTxt: status === 'stopped' ? '已终止' : status === 'done' ? '已完成' : (left < 0 ? `已过 ${-left} 天` : left === 0 ? '今天' : `还有 ${left} 天`),
    conf: status !== 'stopped' && status !== 'done' && e.steps.some((s, i) => s.status !== 'done' && !!conflictOf(e, i))
  };
}

const ovl = (a, b) => !!a && !!b && (a === b || a === 'all' || b === 'all');

/* 冲突：同一人 + 同一天 + 时段重叠，只标跨剧集的。
   每次渲染算一张表，不往步骤上挂临时字段——挂上去会被一起写进库里。 */
let CF = { map: {}, list: [] };
const liveEpisodes = () => D().episodes.filter(e => !['stopped', 'done'].includes(epStatus(e)));

function computeConflicts() {
  const map = {}, list = [], all = [];
  liveEpisodes().forEach(e => e.steps.forEach((s, i) => { if (s.status !== 'done') all.push({ e, s, i }); }));
  for (let x = 0; x < all.length; x++) for (let y = x + 1; y < all.length; y++) {
    const A = all[x], B = all[y];
    if (A.e === B.e) continue;
    const da = A.s.weekPlan ? A.s.weekPlan.date : A.s.date;
    const db = B.s.weekPlan ? B.s.weekPlan.date : B.s.date;
    const sa = A.s.weekPlan ? A.s.weekPlan.slot : A.s.slot;
    const sb = B.s.weekPlan ? B.s.weekPlan.slot : B.s.slot;
    if (A.s.assigneeId === B.s.assigneeId && da === db && ovl(sa, sb)) {
      const ka = A.e.id + ':' + A.i, kb = B.e.id + ':' + B.i;
      (map[ka] = map[ka] || []).push(`${epShort(B.e)}「${B.s.name}」`);
      (map[kb] = map[kb] || []).push(`${epShort(A.e)}「${A.s.name}」`);
      list.push({ date: da, who: A.s.assigneeId, a: `${epShort(A.e)}「${A.s.name}」`, b: `${epShort(B.e)}「${B.s.name}」` });
    }
  }
  CF = { map, list };
  return CF;
}
const conflictOf = (e, i) => (CF.map[e.id + ':' + i] || null);

/* 我自己负责、未完成、还没排进周计划的步骤 */
function pendingPlan() {
  const out = [];
  D().episodes.forEach(e => {
    if (epStatus(e) === 'stopped' || epStatus(e) === 'done') return;
    e.steps.forEach(s => { if (s.assigneeId === MY_ID && s.status !== 'done' && !s.weekPlan) out.push({ e, s }); });
  });
  return out;
}

const MY_ID = 'u1';

function tasksOn(date) {
  const out = [];
  D().episodes.forEach(e => {
    if (epStatus(e) === 'stopped') return;
    e.steps.forEach((s, i) => { if (s.weekPlan && s.weekPlan.date === date) out.push({ e, s, i }); });
  });
  return out.sort((a, b) => (SLOT_ORDER[a.s.weekPlan.slot] ?? 9) - (SLOT_ORDER[b.s.weekPlan.slot] ?? 9));
}

function epTarget() {
  const list = D().projects.filter(p => p.enabled !== false);
  if (!list.length) return 80;
  return Math.round(list.reduce((n, p) => n + (Number(p.target) || 80), 0) / list.length);
}

/* 近 4 周的看板数据 */
function dashData() {
  const today = todayISO();
  const eps = D().episodes.filter(e => epStatus(e) !== 'stopped');
  const windowStart = addDays(weekStart(today), -21);

  const onTime = eps.filter(e => epStatus(e) === 'done').length;
  const late = eps.filter(e => epStatus(e) !== 'done' && e.anchorDate < today).length;
  const producing = eps.filter(e => epStatus(e) !== 'done' && e.anchorDate >= today).length;
  const total = onTime + late + producing;
  const pct = total ? Math.round(onTime / total * 100) : 0;

  const weeks = [];
  for (let i = 3; i >= 0; i--) {
    const ws = addDays(weekStart(today), -7 * i);
    const we = addDays(ws, 6);
    const inWeek = eps.filter(e => e.anchorDate >= ws && e.anchorDate <= we);
    const doneCnt = inWeek.filter(e => epStatus(e) === 'done').length;
    const now = i === 0;
    weeks.push({
      label: now ? '第 4 周（本周）' : `第 ${4 - i} 周`,
      range: `${fmtMD(ws)}–${fmtMD(we)}`,
      n: now ? null : doneCnt,
      isNow: now,
      plan: inWeek.length,
      rate: now ? null : (inWeek.length ? Math.round(doneCnt / inWeek.length * 100) : null)
    });
  }
  const past = weeks.filter(w => w.rate != null);
  const avgRate = past.length ? Math.round(past.reduce((n, w) => n + w.rate, 0) / past.length) : null;
  const avgPerWeek = past.length ? (past.reduce((n, w) => n + (w.n || 0), 0) / past.length) : 0;

  const live = eps.filter(e => epStatus(e) !== 'done');
  const newThisWeek = eps.filter(e => e.createdAt && e.createdAt.slice(0, 10) >= weekStart(today)).length;

  return {
    target: epTarget(), onTime, late, producing, total, pct, weeks,
    avgRate, avgPerWeek: avgPerWeek.toFixed(1),
    producingNow: live.length, producingSub: newThisWeek ? `本周新增 ${newThisWeek} 条` : '本周还没有新增',
    pending: pendingPlan().length,
    conflicts: CF.list,
    windowStart
  };
}

/* ==========================================================================
   顶栏
   ========================================================================== */
function syncPill() {
  const s = Supa.status;
  const map = { online: ['on', '已同步'], connecting: ['busy', '同步中'], offline: ['off', '未连接'] };
  const [cls, label] = map[s] || map.offline;
  return `<button class="sync ${cls}" id="syncBtn" aria-live="polite" title="点开看云端设置"><i></i><span id="syncTxt">${label}</span></button>`;
}

function topBar(opts) {
  const o = opts || {};
  const ws = weekStart(todayISO());
  // 周切换只在需要��页面出现；它贴着日期，不再单独占一个盒子
  const week = o.week
    ? `<div class="wknav"><button aria-label="上一周">${ICON.left}</button><span>${fmtMD(ws)} – ${fmtMD(addDays(ws, 6))}</span><button aria-label="下一周">${ICON.right}</button></div>`
    : '';
  // 同步状态本身可点，点开就是云端设置——低频操作不再常驻顶栏
  const status = o.sync ? syncPill() : '';
  return `<header class="top">
      <span class="tdate">${clockHTML()}</span>
      ${week}
      <span class="sp"></span>
      <button class="icobtn" aria-label="搜索"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="6"/><path d="M20 20l-4.200-4.200"/></svg></button>
      <button class="icobtn" aria-label="通知"><svg viewBox="0 0 24 24"><path d="M6 17v-6a6 6 0 0112 0v6l1.500 2h-15zM10 21h4"/></svg></button>
      ${status ? '<span class="tsep"></span>' + status : ''}
      <button class="tusr" aria-label="当前用户"><span class="av">福</span><span class="nm">小福馨</span><svg viewBox="0 0 24 24"><path d="M5 9l7 7 7-7"/></svg></button>
    </header>`;
}

/* ==========================================================================
   1 数据概览
   ========================================================================== */
function donutSVG(d) {
  const r = 80.5, len = 2 * Math.PI * r, cx = 89, cy = 89, gap = 2.5;
  const total = d.total || 1;
  const segs = [[d.onTime / total, '#1F766D'], [d.late / total, '#B94435'], [d.producing / total, '#B58A3C']];
  let off = 0;
  let s = `<svg viewBox="0 0 178 178" role="img" aria-label="按期达成率 ${d.pct}%，目标 ${d.target}%"><circle class="trk" cx="${cx}" cy="${cy}" r="${r}"/><g transform="rotate(-90 ${cx} ${cy})">`;
  if (d.total) segs.forEach(([v, c]) => {
    const L = len * v;
    if (L <= 0) return;
    s += `<circle cx="${cx}" cy="${cy}" r="${r}" stroke="${c}" stroke-dasharray="${Math.max(L - gap, 1)} ${len}" stroke-dashoffset="${-off}"/>`;
    off += L;
  });
  s += '</g>';
  const a = (d.target / 100) * 2 * Math.PI - Math.PI / 2;
  const px = k => cx + Math.cos(a) * k, py = k => cy + Math.sin(a) * k;
  s += `<line class="tick" x1="${px(69)}" y1="${py(69)}" x2="${px(93)}" y2="${py(93)}"/></svg>`;
  return s;
}

function chartHTML(d) {
  const scale = Math.max(4, ...d.weeks.map(w => Math.max(w.n || 0, w.plan || 0)));
  const pct = v => (v / scale * 100) + '%';
  const gridlines = [];
  for (let v = scale; v >= scale / 2; v -= scale / 2) gridlines.push(v);
  const plot = `<div class="plot">` +
    gridlines.map(g => `<div class="gl" style="bottom:${pct(g)}"><span>${Math.round(g)}</span></div>`).join('') +
    `<div class="base"></div><div class="cols">` +
    d.weeks.map(w => {
      const n = w.n != null ? w.n : (w.plan || 0);
      return `<div class="col"><div class="bar ${w.n == null ? 'plan' : ''}" style="height:${pct(n)}"></div>` +
        `<div class="val ${w.n == null ? 'mut' : ''}" style="bottom:${pct(n)}">${w.n == null ? (w.plan ? `计划 ${w.plan} 条` : '未安排') : w.n}</div></div>`;
    }).join('') + `</div></div>`;
  const labels = `<div class="labels">` + d.weeks.map(w =>
    `<div>${w.label}<div class="d">${w.range}</div>${w.rate == null
      ? (w.isNow ? '<div class="r mut">进行中</div>' : '<div class="r mut">暂无</div>')
      : `<div class="r ${w.rate < d.target ? 'low' : ''}">${w.rate}%</div>`}</div>`
  ).join('') + `</div>`;
  return plot + labels;
}

function weekGrid() {
  const today = todayISO();
  const ws = weekStart(today);
  const days = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];
  const eps = D().episodes.filter(e => epStatus(e) !== 'stopped');
  const byDay = {};
  eps.forEach(e => {
    const idx = daysBetween(ws, e.anchorDate);
    if (idx >= 0 && idx <= 6) (byDay[idx] = byDay[idx] || []).push(e);
  });
  const todayIdx = daysBetween(ws, today);
  const cols = days.map((_, i) => {
    const has = byDay[i] && byDay[i].length;
    if (has) return i === todayIdx ? '1.45fr' : '1.35fr';
    return i < todayIdx ? '.62fr' : '1fr';
  }).join(' ');

  const cells = days.map((d, i) => {
    const list = byDay[i] || [];
    const inner = list.length ? list.map(e => {
      const p = projOf(e.projectId);
      const st = epStatus(e);
      const stage = st === 'done' ? '已发布' : st === 'planning' ? '待开始' : (e.steps.find(s => s.status !== 'done') || {}).name || '进行中';
      return `<div class="blk pub ${p.color}"><small>${esc(p.name)} · ${esc(epShort(e) || '新剧集')}</small><b>${esc(e.name)}</b><span class="stg">${esc(stage)}</span></div>`;
    }).join('') : (i > todayIdx ? `<button class="addpub" data-act="newEpOnDay" data-day="${addDays(ws, i)}" aria-label="在 ${d} 添加发布">${ICON.plus}</button>` : '');
    return `<div class="day ${i < todayIdx ? 'past' : ''} ${i === todayIdx ? 'today' : ''}"><div class="dh num"><b>${i === todayIdx ? '今天' : d}</b>${fmtMD(addDays(ws, i))}</div>${inner}</div>`;
  }).join('');
  return `<div class="week" style="grid-template-columns:${cols}">${cells}</div>`;
}

function planSlotsHTML() {
  const today = todayISO();
  const tasks = tasksOn(today);
  const groups = { 上午: [], 下午: [], 晚上: [] };
  tasks.forEach(t => {
    const slot = t.s.weekPlan.slot;
    const key = slot === 'pm' ? '下午' : slot === 'eve' ? '晚上' : '上午';
    groups[key].push(t);
  });
  const ranges = { 上午: '9–12 点', 下午: '12–18 点', 晚上: '18 点后' };
  const nowKey = (() => { const h = new Date().getHours(); return h < 12 ? '上午' : h < 18 ? '下午' : '晚上'; })();
  let total = 0, done = 0;

  const html = Object.keys(groups).map(g => {
    const list = groups[g];
    const open = list.filter(t => t.s.status !== 'done');
    const closed = list.filter(t => t.s.status === 'done');
    total += list.length; done += closed.length;
    const item = t => {
      const p = projOf(t.e.projectId);
      const isDone = t.s.status === 'done';
      const label = `${SLOT[t.s.weekPlan.slot] || ''} · ${p.name}`;
      return `<div class="item ${isDone ? 'isdone' : ''}"><div class="blk ${p.color}"><b>${esc(t.s.name)}</b><span class="num">${esc(label)}</span></div>` +
        `<button class="ck" data-ep="${t.e.id}" data-i="${t.i}" aria-pressed="${isDone}" aria-label="${isDone ? '撤销完成' : '完成'}：${esc(t.s.name)}">${ICON.check}</button></div>`;
    };
    return `<div class="slot ${g === nowKey ? 'now' : ''}"><h3>${g}<small>${ranges[g]}</small></h3>` +
      open.map(item).join('') +
      (closed.length ? `<button class="dsum" data-tog="${g}" aria-expanded="false">已完成 ${closed.length} 项${ICON.chev}</button>` +
        `<div class="donebox" data-box="${g}" hidden>${closed.map(item).join('')}</div>` : '') +
      (!list.length ? '<div class="empty">留空</div>' : '') + `</div>`;
  }).join('');

  return { html, subtitle: `小福馨 · 今天 ${total} 项，已完成 ${done} 项`, total, done };
}

function pageHome() {
  const d = dashData();
  const plan = planSlotsHTML();
  const today = todayISO();
  const focus = resolveFocus();

  const focusHTML = focus ? `
      <div class="fitem ${focus.done ? 'isdone' : ''}" id="fitem">
        <div class="tile"><b class="num">${esc(focus.slotLabel)}</b><span>完成</span></div>
        <div class="body"><div class="meta">${esc(focus.project)} · ${esc(focus.ep)}</div><div class="ttl">${esc(focus.title)}</div><span class="st" id="fst">${focus.done ? '已完成' : '进行中'}</span></div>
        <button class="fbtn" id="fbtn">${ICON.check}<span id="fbtxt">${focus.done ? '撤销完成' : '标记完成'}</span></button>
      </div>` : `
      <div class="fitem" id="fitem"><div class="body" style="padding:22px 20px"><div class="ttl" style="font-size:16px;font-weight:400;color:var(--muted)">今天还没有聚焦的事。从下面的每日计划里挑一件，或者在项目计划里把步骤排进本周。</div></div></div>`;

  const openTodos = D().todos.filter(t => !t.done).length;
  const doneTodos = D().todos.length - openTodos;

  return `${topBar({ week: true, sync: true })}
<div id="pg-home" class="pg">
  <div class="label"><span><b>数据看板</b>近 4 周 · 有改动就刷新</span><span class="num">统计到 ${fmtMD(today)} ${pad2(new Date().getHours())}:${pad2(new Date().getMinutes())}</span></div>

  <section class="card dash" aria-label="数据看板">
    <div class="pane">
      <div class="card-h"><div><h2>发布达成率</h2><div class="sub">${d.total} 条计划 · 目标 ${d.target}%</div></div></div>
      <div class="donut-wrap">
        <div class="donut">${donutSVG(d)}
          <div class="mid"><b class="num" style="color:${!d.total ? 'var(--faint)' : d.pct < d.target ? 'var(--red-ink)' : 'var(--ink)'}">${d.total ? d.pct : '—'}${d.total ? '<i>%</i>' : ''}</b><span>按期达成<br>目标 ${d.target}%</span></div></div>
        <div class="lg">
          <div class="row" style="--c:#1F766D"><i></i>按期上线<span class="v num">${d.onTime}</span></div>
          <div class="row bad" style="--c:var(--red)"><i></i>延后发布<span class="v num">${d.late}</span></div>
          <div class="row" style="--c:var(--ochre)"><i></i>制作中<span class="v num">${d.producing}</span></div>
        </div>
      </div>
      <div class="foot"><span class="${d.total && d.pct < d.target ? 'red num' : 'num'}">${d.total ? (d.pct < d.target ? `低于目标 ${d.target - d.pct} 个点` : '已达目标') : '还没有可统计的发布'}</span><span class="num">近 4 周共 ${d.total} 条</span></div>
    </div>

    <div class="pane">
      <div class="card-h"><div><h2>产出节奏</h2><div class="sub">每周按期发布条数，下方为当周达成率</div></div></div>
      <div class="chart" id="chart" role="img" aria-label="近 4 周按期发布条数与达成率">${chartHTML(d)}</div>
      <div class="foot"><span>周均按期发布<b class="num">${d.avgPerWeek}</b>条 · 周达成率均值<b class="num">${d.avgRate == null ? '—' : d.avgRate + '%'}</b></span><span class="num">本周计划 <b>${d.weeks[3].plan}</b> 条</span></div>
    </div>

    <div class="pane">
      <div class="card-h"><div><h2>进度汇总</h2><div class="sub">今日实时</div></div></div>
      <div class="sumlist">
        <div class="sumrow"><div><div class="t">在制剧集</div><div class="s">${d.producingSub}</div></div><div class="n num">${d.producingNow}<small>条</small></div></div>
        <div class="sumrow"><div><div class="t">待排入周计划</div><div class="s">我自己负责 · 未完成</div></div><div class="n num">${d.pending}<small>步</small></div></div>
        <div class="sumrow ${d.conflicts.length ? 'bad' : ''}"><div><div class="t">排期冲突</div><div class="s ${d.conflicts.length ? 'red' : ''}">${d.conflicts.length ? '同一人同一天时段重叠' : '目前没有撞车'}</div></div><div class="n num">${d.conflicts.length}<small>处</small></div></div>
      </div>
    </div>
  </section>

  <div class="r2">
    <section class="card" aria-labelledby="h4">
      <div class="card-h"><div><h2 id="h4">本周发布计划</h2><div class="sub">标签是当前制作进度</div></div></div>
      ${weekGrid()}
      <div class="foot"><span>本周<b class="num">${d.weeks[3].plan}</b>条对外发布</span><a class="link" href="#/plan">查看完整排期 →</a></div>
    </section>

    <section class="card" aria-labelledby="h5">
      <div class="card-h">
        <div><h2 id="h5">今日聚焦</h2><div class="sub">今天最重要的一件事</div></div>
        <div class="fcnt num"><span id="fcnt">${focus ? (focus.done ? '1/1' : '0/1') : '0/0'}</span><small>今日完成</small></div>
      </div>
      ${focusHTML}
      <div class="foot"><span>今天还有 ${Math.max(plan.total - plan.done, 0)} 项计划</span><a class="link" href="#/plan">查看我的一周 →</a></div>
    </section>
  </div>

  <div class="r3">
    <section class="card" aria-labelledby="h6">
      <div class="card-h"><div><h2 id="h6">每日计划</h2><div class="sub num">${esc(plan.subtitle)}</div></div></div>
      <div class="plan" id="plan">${plan.html}</div>
    </section>
    <section class="card" aria-labelledby="h7">
      <div class="card-h"><div><h2 id="h7">待办事项</h2><div class="sub">不在计划里的零碎事</div></div><span class="pend num">待处理 ${openTodos}</span></div>
      <label class="tin"><svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg><input id="todoInput" type="text" placeholder="随手记一条，按回车添加" aria-label="添加待办事项"></label>
      <div class="tscroll"><div id="todos">${todoListHTML()}</div>${doneTodos ? `<div class="dhead">已完成 ${doneTodos}</div><div id="todoDone">${todoDoneHTML()}</div>` : '<div id="todoDone"></div>'}</div>
    </section>
  </div>
</div>`;
}

function todoRow(t) {
  const i = D().todos.indexOf(t);
  return `<div class="todo ${t.done ? 'isdone' : ''}"><button class="ck" data-todo="${i}" aria-pressed="${!!t.done}" aria-label="完成：${esc(t.text)}">${ICON.check}</button><span class="tt">${esc(t.text)}</span><button class="del" data-del="${i}" aria-label="删除：${esc(t.text)}">${ICON.x}</button></div>`;
}
function todoListHTML() {
  const open = D().todos.filter(t => !t.done);
  return open.length ? open.map(todoRow).join('') : '<div class="empty">没有待办了。想到什么，随手记在上面。</div>';
}
function todoDoneHTML() {
  return D().todos.filter(t => t.done).map(todoRow).join('');
}

function resolveFocus() {
  const today = todayISO();
  if (!D().focus || D().focus.date !== today) {
    const first = tasksOn(today).find(t => t.s.status !== 'done');
    if (!first) return null;
    const idx = first.e.steps.indexOf(first.s);
    D().focus = { date: today, episodeId: first.e.id, taskIndex: idx };   // 只记在内存里，跟着用户的操作走
    return {
      episodeId: first.e.id, taskIndex: idx, taskName: first.s.name, slot: first.s.weekPlan.slot,
      done: first.s.status === 'done', project: projOf(first.e.projectId).name, ep: epShort(first.e),
      title: first.s.name, slotLabel: SLOT[first.s.weekPlan.slot] || '今天'
    };
  }
  const e = D().episodes.find(x => x.id === D().focus.episodeId);
  const s = e && e.steps[D().focus.taskIndex];
  if (!e || !s) return null;
  return {
    episodeId: e.id, taskIndex: D().focus.taskIndex, taskName: s.name,
    done: s.status === 'done', project: projOf(e.projectId).name, ep: epShort(e),
    title: s.name, slotLabel: SLOT[(s.weekPlan && s.weekPlan.slot) || s.slot] || '今天'
  };
}

function bindHome() {
  const view = document.getElementById('pg-home');

  view.addEventListener('click', ev => {
    const t = ev.target;

    const ck = t.closest('#plan .ck');
    if (ck) {
      const ep = D().episodes.find(e => e.id === ck.dataset.ep);
      if (!ep) return;
      const step = ep.steps[+ck.dataset.i];
      if (!step) return;
      step.status = step.status === 'done' ? 'todo' : 'done';
      Store.save(); render();
      return;
    }

    const tog = t.closest('.dsum');
    if (tog) {
      const box = document.querySelector(`.donebox[data-box="${tog.dataset.tog}"]`);
      const open = tog.getAttribute('aria-expanded') === 'true';
      tog.setAttribute('aria-expanded', String(!open));
      if (box) box.hidden = open;
      return;
    }

    const todo = t.closest('[data-todo]');
    if (todo) { const x = D().todos[+todo.dataset.todo]; if (x) { x.done = !x.done; Store.save(); render(); } return; }

    const del = t.closest('[data-del]');
    if (del) { D().todos.splice(+del.dataset.del, 1); Store.save(); render(); return; }

    const fbtn = t.closest('#fbtn');
    if (fbtn) {
      const f = resolveFocus();
      if (!f) return;
      if (f.taskIndex != null) {
        const e = D().episodes.find(x => x.id === f.episodeId);
        const s = e && e.steps[f.taskIndex];
        if (s) { s.status = s.status === 'done' ? 'todo' : 'done'; }
        Store.save(); render();
      }
      return;
    }

    const add = t.closest('[data-act="newEpOnDay"]');
    if (add) {
      const p = D().projects.find(x => x.enabled !== false) || D().projects[0];
      const ep = makeEpisode(p.id, add.dataset.day, '');
      D().episodes.push(ep);
      Store.save();
      toast(`已在 ${fmtMD(add.dataset.day)}（${wdOf(add.dataset.day)}）建了「${ep.name}」，日期已按发布日倒推`);
      location.hash = '#/plan';
      return;
    }

    const open = t.closest('#openCloud');
    if (open) document.getElementById('dlgCloud').showModal();
  });

  const input = document.getElementById('todoInput');
  input.addEventListener('keydown', e => {
    if (e.key === 'Enter' && !e.isComposing && e.target.value.trim()) {
      D().todos.unshift({ id: uid('t'), text: e.target.value.trim(), done: false, createdAt: nowStamp() });
      Store.save(); render();
      const again = document.getElementById('todoInput');
      if (again) { again.focus(); }
    }
  });

}

/* 云端设置弹窗 */
function cloudDialog() {
  const code = Supa.getTeamCode() || '';
  return `<dialog id="dlgCloud" aria-labelledby="cloudT">
  <div class="ch">
    <h3 id="cloudT"><svg viewBox="0 0 24 24"><path d="M7.500 18.500a4 4 0 01-.500-7.970 5.500 5.500 0 0110.600-1.400A3.750 3.750 0 0118 18.500z"/></svg>云端同步</h3>
    <button class="x" id="cfX" aria-label="关闭">✕</button>
  </div>
  <div class="cnote">
    <b>V4 用独立的一份记录。</b>行标识 <code>${esc(ROW_ID)}</code>，团队口令 <code>${esc(code || '（未设置）')}</code>。<br>
    正式版用的是 <code>workbench</code> 这一行和你们原来的邀请码，两者互不可见，所以在预览版里怎么点都不会影响正在用的数据。断网时数据存在本机，联网后自动补齐。
  </div>
  <div class="cfld"><label for="cfUrl">项目 URL</label><input id="cfUrl" value="${esc(Supa.getConfig().url)}" spellcheck="false"></div>
  <div class="cfld"><label for="cfKey">anon key</label><input id="cfKey" value="${esc(Supa.getConfig().key)}" spellcheck="false"></div>
  <div class="cfld"><label for="cfCode">团队口令（x-team-code）</label><input id="cfCode" value="${esc(code)}" spellcheck="false"></div>
  <div class="cfoot">
    <button class="btn" id="cfLocal">仅本机使用</button>
    <button class="btn" id="cfCopyCfg">复制配置</button>
    <button class="btn dgr" id="cfClear">清除配置</button>
    <button class="btn pri" id="cfSave">保存并连接</button>
  </div>
</dialog>`;
}

function bindCloudDialog() {
  const dlg = document.getElementById('dlgCloud');
  if (!dlg) return;
  const close = () => dlg.close();
  document.getElementById('cfX').onclick = close;
  document.getElementById('cfSave').onclick = async () => {
    Supa.setConfig(document.getElementById('cfUrl').value, document.getElementById('cfKey').value);
    const code = document.getElementById('cfCode').value.trim();
    localStorage.setItem(LS_CODE, code);
    if (!code) { toast('没有口令，只能本机使用'); close(); updateSyncUI(); return; }
    const r = await Supa.verifyCode(code);
    close();
    if (r.ok) {
      toast('已连接云端');
      if (r.row && r.row.data) { Store.replace(r.row.data, { push: false }); render(); }
      else { Store.save(); }
    } else {
      toast('连接失败：' + (r.reason || '口令不正确'));
    }
    updateSyncUI();
  };
  document.getElementById('cfLocal').onclick = () => {
    localStorage.setItem(LS_CODE, '');
    Supa.setTeamCode('');
    Supa.stopPolling();
    close(); updateSyncUI(); toast('已切换为仅本机，云端不再读写');
  };
  document.getElementById('cfClear').onclick = () => {
    Supa.clearConfig(); Supa.setTeamCode(''); localStorage.setItem(LS_CODE, '');
    close(); updateSyncUI(); toast('已清除云端配置');
  };
  document.getElementById('cfCopyCfg').onclick = async () => {
    const txt = `URL: ${Supa.getConfig().url}\nKEY: ${Supa.getConfig().key}\nCODE: ${Supa.getTeamCode()}`;
    try { await navigator.clipboard.writeText(txt); toast('配置已复制'); } catch (e) { toast('复制失败，请手动选中'); }
  };
  const btn = document.getElementById('syncBtn');
  if (btn) btn.onclick = () => dlg.showModal();
}

function updateSyncUI() {
  const btn = document.getElementById('syncBtn');
  if (!btn) return;
  const map = { online: ['on', '已同步'], connecting: ['busy', '同步中'], offline: ['off', '未连接'] };
  const [cls, label] = map[Supa.status] || map.offline;
  btn.className = 'sync ' + cls;
  const txt = document.getElementById('syncTxt');
  if (txt) txt.textContent = label;
}

/* ==========================================================================
   2 项目计划
   ========================================================================== */
const openEp = {};
const showDone = {};
let planFilter = 'all';

function makeEpisode(projectId, publishDate, name) {
  const p = projOf(projectId);
  const maxDay = Math.max(...p.steps.map(s => s.day), 1);
  const steps = p.steps.map(s => ({
    name: s.name,
    date: addDays(publishDate, -(maxDay - s.day)),
    assigneeId: s.assigneeId,
    slot: s.slot || 'am',
    status: 'todo',
    weekPlan: null
  }));
  return {
    id: uid('e'), projectId, name: (name || '').trim() || `${p.name} · 选题待定`,
    anchorDate: publishDate, steps, status: 'planning', stopped: false, createdAt: nowStamp()
  };
}

function pagePlan() {
  return `${topBar({ sync: true })}
<div id="pg-plan" class="pg">
  <div class="phead">
    <div><h1>项目计划</h1><div class="sum" id="sum">${planSumHTML()}</div></div>
    <div class="tools">
      <div class="tabs" role="group" aria-label="筛选">
        ${[['all', '全部'], ['active', '进行中'], ['planning', '计划中'], ['done', '已完成'], ['stopped', '已终止']]
          .map(([f, label]) => `<button data-act="filter" data-f="${f}" aria-pressed="${planFilter === f}">${label}</button>`).join('')}
      </div>
      <button class="btn" data-act="openWk"><svg viewBox="0 0 24 24" style="width:15px;height:15px;stroke-width:2"><rect x="4" y="5.5" width="16" height="14.5" rx="1.5"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4M12 13v5M9.5 15.5h5"/></svg>导入周计划</button>
      <button class="btn pri" data-act="newEp">+ 新建项目</button>
    </div>
  </div>
  <div class="grps" id="list">${planListHTML()}</div>
</div>` + planDialogs();
}

function planSumHTML() {
  const eps = D().episodes;
  const live = eps.filter(e => ['active', 'planning'].includes(epStatus(e))).length;
  const wk = weekStart(todayISO()), we = addDays(wk, 6);
  const thisWeek = eps.filter(e => epStatus(e) !== 'stopped' && e.anchorDate >= wk && e.anchorDate <= we).length;
  const conf = CF.list.length;
  const pend = pendingPlan().length;
  return `<span>在制项目<b class="num">${live}</b></span><span>本周对外发布<b class="num">${thisWeek}</b></span>` +
    `<span class="${conf ? 'bad' : ''}">排期冲突<b class="num">${conf}</b>处</span>` +
    `<span>待排入周计划<b class="num">${pend}</b>步</span>`;
}

const ST_LABEL = { todo: '待办', doing: '进行中', done: '已完成' };
let statusEdit = null;      // { epId, index } —— 正在改状态的那一行

function stepsHTML(e) {
  const done = e.steps.filter(s => s.status === 'done');
  const rest = e.steps.filter(s => s.status !== 'done');
  const ST = ST_LABEL;
  const row = s => {
    const i = e.steps.indexOf(s);
    const cfList = conflictOf(e, i);
    const conf = s.status !== 'done' && cfList
      ? `<span class="cf" title="与 ${esc(cfList.join('、'))} 撞车：同一人、同一天、时段重叠">冲突</span>` : '';
    const date = s.weekPlan ? s.weekPlan.date : s.date;
    const slot = s.weekPlan ? SLOT[s.weekPlan.slot] : SLOT[s.slot];
    const editing = statusEdit && statusEdit.epId === e.id && statusEdit.index === i;
    return `<div class="sr ${s.status}${editing ? ' editing' : ''}"><span class="ix num">${i + 1}</span>` +
      `<span class="nm">${esc(s.name)}${conf}</span>` +
      `<span class="meta"><span class="who"><span class="av">${memOf(s.assigneeId).short}</span>${esc(memOf(s.assigneeId).name)}</span>` +
      `<span class="tm num"><span class="num">${fmtMD(date)} ${wdOf(date)}</span>${date === todayISO() ? ' <span style="color:var(--teal)">今天</span>' : ''}<span class="sl">${esc(slot || '')}</span></span></span>` +
      `<span class="c">${editing
        ? `<span class="stpick">${['todo', 'doing', 'done'].map(k =>
            `<button type="button" data-act="setStatus" data-e="${e.id}" data-i="${i}" data-s="${k}" aria-pressed="${s.status === k}">${ST[k]}</button>`).join('')}</span>`
        : `<button type="button" class="pill ${s.status}" data-act="openStatus" data-e="${e.id}" data-i="${i}" title="点一下改状态">${ST[s.status]}</button>`}</span>` +
      `<span class="ops"><button type="button" data-act="editStep" data-e="${e.id}" data-i="${i}">编辑</button><button type="button" class="del" data-act="delStep" data-e="${e.id}" data-i="${i}">删除</button></span></div>`;
  };
  return `<div class="steps">` +
    (done.length ? `<div class="dbar"><button class="dtog" data-act="doneTog" data-e="${e.id}" aria-expanded="${!!showDone[e.id]}">已完成 ${done.length} 步${ICON.chevR}</button></div>` : '') +
    `<div class="sh"><span>步骤</span><span>工作项</span><span>负责人</span><span>时间</span><span class="c">状态</span><span>操作</span></div>` +
    (showDone[e.id] ? done.map(row).join('') : '') + rest.map(row).join('') + `</div>`;
}

function epActs(e, inf) {
  if (inf.status === 'stopped') return `<button class="ibtn" data-act="restore" data-e="${e.id}" aria-label="撤销终止">${ICON.undo}<em>撤销终止</em></button>`;
  return `<button class="ibtn" data-act="addStep" data-e="${e.id}" aria-label="添加步骤">${ICON.plus}<em>添加步骤</em></button>` +
    (inf.status === 'done'
      ? `<button class="ibtn" data-act="restore" data-e="${e.id}" aria-label="撤销完结">${ICON.undo}<em>撤销完结</em></button>`
      : `<button class="ibtn fin" data-act="finish" data-e="${e.id}" aria-label="完结整个项目">${ICON.check}<em>完结</em></button>` +
        `<button class="ibtn stp" data-act="stop" data-e="${e.id}" aria-label="终止整个项目"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/><path d="M6.500 6.500l11 11"/></svg><em>终止</em></button>`);
}

function epHTML(e) {
  const inf = epInfo(e), isOpen = !!openEp[e.id], p = projOf(e.projectId);
  const pips = e.steps.map(s => `<i class="${s.status}"></i>`).join('');
  const cur = inf.status === 'stopped' ? '已终止，未完成的步骤不再排期'
    : inf.cur ? `现在：${esc(inf.cur.name)} · ${memOf(inf.cur.assigneeId).short}` : '全部完成';
  const people = [...new Set(e.steps.map(s => s.assigneeId))];
  return `<section class="ep ${isOpen ? 'open' : ''} ${inf.status === 'stopped' ? 'stopped' : ''}">
    <div class="eh" role="button" tabindex="0" aria-expanded="${isOpen}" aria-label="${esc(e.name)}" data-act="tog" data-e="${e.id}">
      <svg class="chev" viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg>
      <div class="en"><b>${esc(e.name)}${inf.status === 'stopped' ? '<span class="tagx">已终止</span>' : ''}${inf.conf ? '<span class="cf">冲突</span>' : ''}</b><span>${cur}</span></div>
      <div class="pg-col"><div class="pips" aria-hidden="true">${pips}</div><small class="num">已完成 ${inf.done} / ${inf.total} 步</small></div>
      <div class="pb ${inf.left >= 0 && inf.left <= 1 && inf.status !== 'done' && inf.status !== 'stopped' ? 'soon' : ''}"><div class="d num">发布 ${fmtMD(e.anchorDate)} ${wdOf(e.anchorDate)}</div><small>${inf.leftTxt}</small></div>
      <div class="avs">${people.map(id => `<span class="av" title="${esc(memOf(id).name)}">${memOf(id).short}</span>`).join('')}</div>
      <div class="acts">${epActs(e, inf)}</div>
    </div>
    ${isOpen ? stepsHTML(e) : ''}
  </section>`;
}

function planListHTML() {
  const f = planFilter;
  const known = new Set(D().projects.map(p => p.id));
  const orphans = D().episodes.filter(e => !known.has(e.projectId));
  const html = D().projects.map(p => {
    const eps = D().episodes.filter(e => e.projectId === p.id && (f === 'all' || epStatus(e) === f))
      .sort((x, y) => STATUS_ORDER[epStatus(x)] - STATUS_ORDER[epStatus(y)] || (x.anchorDate || '').localeCompare(y.anchorDate || ''));
    if (!eps.length) return '';
    return `<section class="grp"><h2><i class="sq ${p.color}"></i>${esc(p.name)}<small>${eps.length} 个项目</small></h2><div class="eps">${eps.map(epHTML).join('')}</div></section>`;
  }).join('');
  const orphanEps = orphans.filter(e => f === 'all' || epStatus(e) === f)
    .sort((x, y) => STATUS_ORDER[epStatus(x)] - STATUS_ORDER[epStatus(y)] || (x.anchorDate || '').localeCompare(y.anchorDate || ''));
  const orphanHTML = orphanEps.length
    ? `<section class="grp"><h2><i class="sq mist"></i>未归组<small>${orphanEps.length} 个项目 · 所属项目已删除</small></h2><div class="eps">${orphanEps.map(epHTML).join('')}</div></section>`
    : '';
  const any = D().episodes.length;
  return (html + orphanHTML) || `<div class="empty">${any ? '这个分类下没有项目。' : '还没有项目。点右上角「新建项目」，选好项目和发布日，步骤日期会自动倒推。'}</div>`;
}

function planDialogs() {
  const enabledProjects = D().projects.filter(p => p.enabled !== false);
  const proj = enabledProjects[0] || D().projects[0] || { id: 'ip', name: '未命名', color: 'rose' };
  return `
<dialog id="dlgWk" aria-labelledby="wkT">
  <div class="wkh"><h3 id="wkT">导入周计划</h3><span class="wkc num" id="wkCnt"></span></div>
  <p class="hint">勾上的步骤会进入首页「每日计划」的那一天，只带日期和上午 / 下午 / 晚上，具体几点、做多久，到当天自己定。已经导入过的会显示在最前面，取消勾选就移出周计划。这里只列你自己负责的步骤。</p>
  <div class="wklist" id="wkList"></div>
  <div class="dfoot"><button type="button" class="btn" id="wkCancel">取消</button><button type="button" class="btn pri" id="wkOk">保存</button></div>
</dialog>
<dialog id="dlgNev" aria-labelledby="nevT">
  <h3 id="nevT">新建项目</h3>
  <p class="hint">选好项目和发布日，各步骤的日期会从发布日往前倒推，创建后可以逐步修改。</p>
  <div class="field"><span class="lb">所属</span>
    <div class="seg2" id="nevProj">
      ${enabledProjects.map((p, i) => `<button type="button" data-p="${p.id}" aria-pressed="${i === 0}"><i class="sq ${p.color}"></i>${esc(p.name)}</button>`).join('')}
    </div></div>
  <div class="field"><span class="lb">工作流模板</span><div id="nevTpl" style="font-size:14px;color:var(--ink)"></div></div>
  <div class="field"><label for="nevName">项目名称</label><input class="inp" id="nevName" placeholder="例如：EP 33 · 选题名（可先留空）"></div>
  <div class="field"><label for="nevDate" id="nevPubLb">发布日</label><input class="inp" id="nevDate" type="date" style="max-width:200px"></div>
  <div class="field"><span class="lb">自动倒推的步骤日期</span><div class="pv" id="nevPv"></div></div>
  <div class="dfoot"><button type="button" class="btn" id="nevCancel">取消</button><button type="button" class="btn pri" id="nevOk">创建项目</button></div>
</dialog>
<dialog id="dlgStep" aria-labelledby="stT">
  <h3 id="stT">添加步骤</h3>
  <p class="hint" id="stH"></p>
  <div class="field"><label for="stName">步骤名称</label><input class="inp" id="stName" placeholder="例如：补拍镜头"></div>
  <div class="field"><label for="stDate">日期</label><input class="inp" id="stDate" type="date" style="max-width:200px"></div>
  <div class="field"><span class="lb">负责人</span><div class="seg2" id="stWho"></div></div>
  <div class="dfoot"><button type="button" class="btn" id="stCancel">取消</button><button type="button" class="btn pri" id="stOk">添加</button></div>
</dialog>
<dialog id="dlgCf" aria-labelledby="cfT">
  <h3 id="cfT"></h3>
  <p class="hint" id="cfM"></p>
  <div class="dfoot"><button type="button" class="btn" id="cfCancel">取消</button><button type="button" class="btn pri" id="cfOk"></button></div>
</dialog>`;
}

let nev = { projectId: '', date: '', name: '' };
let stEpId = null, stWho = 'u1', cfCb = null, stepMode = { type: 'add' };

function nevSteps() {
  const p = projOf(nev.projectId);
  const maxDay = Math.max(...p.steps.map(s => s.day), 1);
  return p.steps.map(s => ({ name: s.name, date: addDays(nev.date, -(maxDay - s.day)), assigneeId: s.assigneeId, slot: s.slot }));
}

function renderNev() {
  document.querySelectorAll('#nevProj button').forEach(b => b.setAttribute('aria-pressed', b.dataset.p === nev.projectId));
  const p = projOf(nev.projectId);
  document.getElementById('nevTpl').textContent = nev.noProjects
    ? '没有启用的项目。去项目设置里把「小福馨IP」之类的项目重新启用，或者先新建一个项目。'
    : `${p.name}标准流程 · ${p.steps.length} 步`;
  document.getElementById('nevPv').innerHTML = nevSteps().map((s, i) =>
    `<div><span class="mut num">${i + 1}</span><span>${esc(s.name)}</span><span class="num">${fmtMD(s.date)} ${wdOf(s.date)}</span><span>${memOf(s.assigneeId).short}</span></div>`).join('');
}

function openNewEpisodeDialog() {
  const live = D().projects.filter(x => x.enabled !== false);
  const p = live[0] || D().projects[0];
  if (!p) { toast('先在项目设置里建一个项目'); return; }
  nev = { projectId: p.id, date: addDays(todayISO(), 7), name: '', noProjects: live.length === 0 };
  document.getElementById('nevName').value = '';
  document.getElementById('nevDate').value = nev.date;
  renderNev();
  document.getElementById('dlgNev').showModal();
}

function bindPlan() {
  document.getElementById('sum').innerHTML = planSumHTML();

  const ask = (title, msg, okLabel, danger, cb) => {
    document.getElementById('cfT').textContent = title;
    document.getElementById('cfM').textContent = msg;
    const ok = document.getElementById('cfOk'); ok.textContent = okLabel; ok.className = 'btn ' + (danger ? 'stp' : 'pri');
    cfCb = cb; document.getElementById('dlgCf').showModal();
  };
  document.getElementById('cfCancel').onclick = () => document.getElementById('dlgCf').close();
  document.getElementById('cfOk').onclick = () => { document.getElementById('dlgCf').close(); cfCb && cfCb(); };

  document.getElementById('nevProj').onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    nev.projectId = b.dataset.p; renderNev();
  };
  document.getElementById('nevDate').onchange = e => { if (e.target.value) { nev.date = e.target.value; renderNev(); } };
  document.getElementById('nevName').oninput = e => { nev.name = e.target.value; };
  document.getElementById('nevCancel').onclick = () => document.getElementById('dlgNev').close();
  document.getElementById('nevOk').onclick = () => {
    if (nev.noProjects) { toast('没有启用的项目，先去项目设置里启用一个'); return; }
    if (!nev.date) { toast('先选一个发布日'); return; }
    const ep = makeEpisode(nev.projectId, nev.date, nev.name);
    D().episodes.push(ep);
    openEp[ep.id] = true;
    Store.save();
    document.getElementById('dlgNev').close();
    toast(`已创建「${ep.name}」，${ep.steps.length} 个步骤已按发布日倒推`);
    render();
  };

  document.getElementById('stCancel').onclick = () => document.getElementById('dlgStep').close();
  const drawWho = () => {
    document.getElementById('stWho').innerHTML = D().members.filter(m => m.enabled !== false)
      .map(m => `<button type="button" data-k="${m.id}" aria-pressed="${m.id === stWho}">${esc(m.name)}</button>`).join('');
  };
  document.getElementById('stWho').onclick = e => { const b = e.target.closest('button'); if (b) { stWho = b.dataset.k; drawWho(); } };
  document.getElementById('stOk').onclick = () => {
    const n = document.getElementById('stName').value.trim();
    if (!n) { document.getElementById('stName').focus(); return; }
    const e = D().episodes.find(x => x.id === (stepMode.epId || stEpId));
    if (!e) return;
    const date = document.getElementById('stDate').value || todayISO();
    if (stepMode.type === 'edit' && stepMode.index != null) {
      const st = e.steps[stepMode.index];
      if (!st) return;
      st.name = n; st.date = date; st.assigneeId = stWho;
      toast('已保存这一步');
    } else {
      e.steps.push({ name: n, date, assigneeId: stWho, slot: 'am', status: 'todo', weekPlan: null });
      toast(`已在「${e.name}」添加步骤「${n}」`);
    }
    openEp[e.id] = true;
    Store.save();
    document.getElementById('dlgStep').close();
    render();
  };

  document.getElementById('list').addEventListener('click', ev => {
    if (statusEdit && !ev.target.closest('.stpick') && !ev.target.closest('[data-act="openStatus"]')) {
      statusEdit = null; render();
    }
  });

  document.getElementById('list').addEventListener('keydown', ev => {
    const el = ev.target.closest('.eh');
    if (el && (ev.key === 'Enter' || ev.key === ' ')) {
      ev.preventDefault();
      openEp[el.dataset.e] = !openEp[el.dataset.e];
      render();
    }
  });

  document.getElementById('list').addEventListener('click', ev => {
    const el = ev.target.closest('[data-act]');
    if (!el) return;
    const act = el.dataset.act;
    const e = D().episodes.find(x => x.id === el.dataset.e);
    if (!e) return;

    if (act === 'tog') { openEp[e.id] = !openEp[e.id]; render(); }
    else if (act === 'doneTog') { showDone[e.id] = !showDone[e.id]; render(); }
    else if (act === 'openStatus') { statusEdit = { epId: e.id, index: +el.dataset.i }; render(); }
    else if (act === 'setStatus') {
      const i = +el.dataset.i, st = el.dataset.s;
      const step = e.steps[i];
      if (step) {
        step.status = st;
        // 改成已完成时把折叠区打开，不然这一行会「消失」，看着像没生效
        if (st === 'done') showDone[e.id] = true;
      }
      statusEdit = null;
      openEp[e.id] = true;
      Store.save(); render();
    }
    else if (act === 'finish') {
      const n = e.steps.filter(s => s.status !== 'done').length;
      ask(`完结「${e.name}」`, (n ? `还有 ${n} 步没完成，会一并标为已完成。` : '所有步骤都已完成。') + '项目会移到「已完成」，之后可以撤销。', '完结', false, () => {
        e.prevStatuses = e.steps.map(s => s.status);
        e.steps.forEach(s => { s.status = 'done'; });
        e.status = 'done';
        Store.save(); toast(`已完结「${e.name}」`); render();
      });
    } else if (act === 'stop') {
      ask(`终止「${e.name}」`, '终止后项目移到「已终止」，没完成的步骤不再排期，也不再参与冲突检查。之后可以撤销终止。', '终止', true, () => {
        e.stopped = true; e.status = 'stopped';
        Store.save(); toast(`已终止「${e.name}」`); render();
      });
    } else if (act === 'restore') {
      if (e.stopped) { e.stopped = false; e.status = 'active'; toast(`已撤销终止「${e.name}」`); }
      else {
        if (Array.isArray(e.prevStatuses) && e.prevStatuses.length === e.steps.length) {
          // 一键完结时记下的快照，按原样还原
          e.steps.forEach((s, i) => { s.status = e.prevStatuses[i] || 'todo'; });
        } else {
          // 用户自己一步步勾完成的：只退回最后一步，不要把整条线打回待办
          for (let i = e.steps.length - 1; i >= 0; i--) {
            if (e.steps[i].status === 'done') { e.steps[i].status = 'todo'; break; }
          }
        }
        e.status = 'active'; delete e.prevStatuses;
        toast(`已撤销完结「${e.name}」`);
      }
      Store.save(); render();
    } else if (act === 'addStep') {
      stEpId = e.id; stWho = MY_ID; stepMode = { type: 'add' };
      document.getElementById('stT').textContent = '添加步骤';
      document.getElementById('stH').textContent = `加到「${e.name}」的最后一步。只需要名称、日期和负责人。`;
      document.getElementById('stName').value = '';
      const last = e.steps.map(s => s.date).sort().pop() || todayISO();
      document.getElementById('stDate').value = last;
      drawWho();
      document.getElementById('dlgStep').showModal();
      document.getElementById('stName').focus();
    } else if (act === 'editStep') {
      const i = +el.dataset.i;
      const s = e.steps[i];
      stEpId = e.id; stWho = s.assigneeId;
      document.getElementById('stT').textContent = '编辑步骤';
      document.getElementById('stH').textContent = `改「${e.name}」的第 ${i + 1} 步。`;
      document.getElementById('stName').value = s.name;
      document.getElementById('stDate').value = s.date;
      drawWho();
      stepMode = { type: 'edit', epId: e.id, index: i };
      document.getElementById('dlgStep').showModal();
    } else if (act === 'delStep') {
      const i = +el.dataset.i;
      ask(`删除「${e.name}」的第 ${i + 1} 步`, '删掉后这一步不会再出现在周计划里。', '删除', true, () => {
        e.steps.splice(i, 1); Store.save(); toast('已删除这一步'); render();
      });
    }
  });

  document.querySelector('.phead').addEventListener('click', ev => {
    const el = ev.target.closest('[data-act]');
    if (!el) return;
    if (el.dataset.act === 'filter') {
      planFilter = el.dataset.f;
      document.querySelectorAll('.tabs button').forEach(b => b.setAttribute('aria-pressed', b.dataset.f === planFilter));
      document.getElementById('list').innerHTML = planListHTML();
    } else if (el.dataset.act === 'openWk') openWk();
    else if (el.dataset.act === 'newEp') openNewEpisodeDialog();
  });

  document.getElementById('wkCancel').onclick = () => document.getElementById('dlgWk').close();
  document.getElementById('wkOk').onclick = () => {
    let add = 0, rm = 0;
    document.querySelectorAll('.wkrow').forEach(r => {
      const [eid, i] = r.dataset.s.split(':');
      const e = D().episodes.find(x => x.id === eid);
      if (!e) return;
      const s = e.steps[+i];
      if (!s) return;
      const on = r.querySelector('input[type=checkbox]').checked;
      if (on) {
        const dv = r.querySelector('.dt').value || s.date;
        if (!s.weekPlan) add++;
        s.weekPlan = { date: dv, slot: r.querySelector('.sl2').value };
      } else if (s.weekPlan) { rm++; s.weekPlan = null; }
    });
    Store.save();
    document.getElementById('dlgWk').close();
    const parts = [];
    if (add) parts.push(`导入 ${add} 步`);
    if (rm) parts.push(`移出 ${rm} 步`);
    toast(parts.length ? `周计划已更新：${parts.join('，')}。具体几点、做多久，到当天自己定` : '没有变化');
    render();
  };
}

function openWk() {
  const items = [];
  D().episodes.forEach(e => {
    if (epStatus(e) === 'stopped' || epStatus(e) === 'done') return;
    e.steps.forEach((s, i) => { if (s.assigneeId === MY_ID && s.status !== 'done') items.push({ e, s, i }); });
  });
  items.sort((a, b) => (a.s.weekPlan ? 0 : 1) - (b.s.weekPlan ? 0 : 1) || a.s.date.localeCompare(b.s.date) || a.e.id.localeCompare(b.e.id));

  const box = document.getElementById('wkList'), ok = document.getElementById('wkOk');
  if (!items.length) {
    box.innerHTML = '<div class="empty">没有待安排的步骤了。先去项目计划里建一个项目。</div>';
    ok.disabled = true; document.getElementById('dlgWk').showModal(); return;
  }
  ok.disabled = false;
  let html = '', cur = null;
  items.forEach(({ e, s, i }) => {
    if (e !== cur) { cur = e; html += `<div class="wkg"><i class="sq ${projOf(e.projectId).color}"></i> ${esc(e.name)}</div>`; }
    const on = !!s.weekPlan;
    const d = on ? s.weekPlan.date : s.date;
    const sl = on ? s.weekPlan.slot : (s.slot || 'am');
    const slots = Object.keys(SLOT).map(k => `<option value="${k}" ${k === sl ? 'selected' : ''}>${SLOT[k]}</option>`).join('');
    html += `<label class="wkrow ${on ? 'on' : ''}" data-s="${e.id}:${i}"><input type="checkbox" ${on ? 'checked' : ''}>` +
      `<span class="nm">${esc(s.name)}${on ? '<em class="imp">已导入</em>' : ''}</span>` +
      `<span class="dtw"><input type="date" class="dt" value="${d}"><select class="sl2">${slots}</select></span></label>`;
  });
  box.innerHTML = html;
  const cnt = document.getElementById('wkCnt');
  const upd = () => { const on = box.querySelectorAll('input:checked').length; cnt.textContent = `${items.length} 步 · 已导入 ${on} 步`; };
  box.querySelectorAll('.wkrow').forEach(r => r.querySelector('input[type=checkbox]').onchange = ev => {
    r.classList.toggle('on', ev.target.checked); upd();
  });
  upd();
  document.getElementById('dlgWk').showModal();
}

/* ==========================================================================
   3 成员与分工
   ========================================================================== */
let memberSel = 'u1';

function memberData() {
  const today = todayISO();
  const ws = weekStart(today), we = addDays(ws, 6);
  return D().members.filter(m => m.enabled !== false).map(m => {
    const all = [];
    D().episodes.forEach(e => {
      if (epStatus(e) === 'stopped') return;
      e.steps.forEach((s, i) => { if (s.assigneeId === m.id) all.push({ e, s, i }); });
    });
    const open = all.filter(x => x.s.status !== 'done');
    const done = all.filter(x => x.s.status === 'done');
    const inWeek = open.filter(x => (x.s.weekPlan ? x.s.weekPlan.date : x.s.date) >= ws && (x.s.weekPlan ? x.s.weekPlan.date : x.s.date) <= we);
    const rest = open.filter(x => !inWeek.includes(x));
    open.sort((a, b) => (a.s.weekPlan ? a.s.weekPlan.date : a.s.date).localeCompare(b.s.weekPlan ? b.s.weekPlan.date : b.s.date));
    return { m, due: inWeek.length, todo: rest.length, done: done.length, tasks: open };
  });
}

function pageMembers() {
  const rows = memberData();
  const out = D().members.filter(m => m.type === 'external' && m.enabled !== false).length;
  const due = rows.reduce((n, r) => n + r.due, 0);
  return `${topBar({ sync: true })}
<div id="pg-members" class="pg">
  <div class="phead">
    <div><h1>成员与分工</h1><div class="sum"><span>成员<b class="num">${D().members.filter(m => m.enabled !== false).length}</b>位</span><span>外部协作<b class="num">${out}</b>位</span><span>本周在办<b class="num">${due}</b>项</span></div></div>
    <div class="tools"><button class="btn" id="invite"><svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>邀请成员</button></div>
  </div>
  <div class="split">
    <aside class="card roster" id="roster">${rosterHTML(rows)}</aside>
    <section class="card prof" id="prof">${profHTML(rows)}</section>
  </div>
</div>` + memberDialog();
}

function rosterHTML(rows) {
  const groups = [['内部成员', 'internal', 'in'], ['外部协作', 'external', 'out']];
  return groups.map(([label, type, cls]) => {
    const list = rows.filter(r => r.m.type === type);
    if (!list.length) return '';
    return `<div class="rg ${cls}">${label}</div>` + list.map(({ m, due }) =>
      `<button class="ritem ${cls}" data-k="${m.id}" aria-current="${m.id === memberSel}">
        <span class="av ${cls}" style="width:34px;height:34px;font-size:14px">${esc(m.short)}</span>
        <span><b>${esc(m.name)}</b><small>${esc(m.role)}</small></span>
        <span class="cnt num ${cls}">${due} 项</span></button>`).join('');
  }).join('');
}

function profHTML(rows) {
  const row = rows.find(r => r.m.id === memberSel) || rows[0];
  if (!row) return '<p class="empty">还没有成员。</p>';
  const { m, due, todo, done, tasks } = row;
  const cls = m.type === 'external' ? 'out' : 'in';
  const ST = { done: '已完成', doing: '进行中', todo: '待办' };
  const list = tasks.slice(0, 12);
  const table = list.length
    ? `<div class="tlist"><table class="ttab">` + list.map(({ e, s }) => {
        const p = projOf(e.projectId);
        const date = s.weekPlan ? s.weekPlan.date : s.date;
        return `<tr><td class="n">${esc(s.name)}</td><td class="p"><em class="pchip ${p.color}">${esc(p.name)} · ${esc(epShort(e))}</em></td><td class="d num">${fmtMD(date)} ${wdOf(date)}</td><td class="s"><span class="pill ${s.status}">${ST[s.status] || '待办'}</span></td></tr>`;
      }).join('') + `</table></div>`
    : `<p class="empty">手头没有排着的事。</p>`;

  return `<div class="ph"><span class="av avL ${cls}">${esc(m.short)}</span>
      <div class="who"><h2>${esc(m.name)}${m.type === 'external' ? '<span class="tag out">外部</span>' : '<span class="tag in">内部</span>'}</h2><div class="rl">${esc(m.role)}</div></div>
      <div class="acts"><button class="btn" data-act="edit">编辑资料</button></div></div>
    <div class="pstat"><div style="--dot:#1F766D"><b class="num">${due}</b><span>本周在办</span></div><div style="--dot:#B58A3C"><b class="num">${todo}</b><span>待办</span></div><div class="hot" style="--dot:#4F8470"><b class="num">${done}</b><span>已完成</span></div></div>
    <div class="psec"><h3>当前在办</h3>${table}</div>`;
}

function memberDialog() {
  return `<dialog id="dlgMem" aria-labelledby="memT">
  <h3 id="memT">编辑成员</h3>
  <p class="hint" id="memH">名字改完，项目计划、每日计划里所有地方都会跟着变。</p>
  <div class="field"><label for="memName">名字</label><input class="inp" id="memName" placeholder="例如：小福馨"></div>
  <div class="field"><label for="memShort">头像里的字</label><input class="inp" id="memShort" maxlength="2" style="max-width:120px" placeholder="一个字，如「福」"></div>
  <div class="field"><label for="memRole">角色</label><input class="inp" id="memRole" placeholder="例如：内容主理 · 创始人"></div>
  <div class="field"><span class="lb">分组</span>
    <div class="seg2" id="memType">
      <button type="button" data-t="internal">内部成员</button>
      <button type="button" data-t="external">外部协作</button>
    </div></div>
  <div class="dfoot">
    <button type="button" class="btn dgr" id="memDel" style="margin-right:auto">删除这个成员</button>
    <button type="button" class="btn" id="memCancel">取消</button>
    <button type="button" class="btn pri" id="memOk">保存</button>
  </div>
</dialog>`;
}

let memMode = { type: 'edit', id: '' };

function openMemberDialog(mode, id) {
  memMode = { type: mode, id: id || '' };
  const isNew = mode === 'new';
  const m = isNew
    ? { name: '', short: '', role: '', type: 'internal' }
    : (D().members.find(x => x.id === id) || { name: '', short: '', role: '', type: 'internal' });

  document.getElementById('memT').textContent = isNew ? '邀请成员' : '编辑资料';
  document.getElementById('memH').textContent = isNew
    ? '填个名字就行，头像里的字不填会自动取名字第一个字。'
    : '名字改完，项目计划、每日计划里所有地方都会跟着变。';
  document.getElementById('memName').value = m.name;
  document.getElementById('memShort').value = m.short;
  document.getElementById('memRole').value = m.role;
  document.querySelectorAll('#memType button').forEach(b => b.setAttribute('aria-pressed', b.dataset.t === m.type));
  document.getElementById('memDel').style.display = isNew ? 'none' : '';
  document.getElementById('dlgMem').showModal();
  document.getElementById('memName').focus();
}

function bindMembers() {
  document.getElementById('roster').addEventListener('click', e => {
    const b = e.target.closest('.ritem'); if (!b) return;
    memberSel = b.dataset.k;
    const rows = memberData();
    document.getElementById('roster').innerHTML = rosterHTML(rows);
    document.getElementById('prof').innerHTML = profHTML(rows);
  });
  document.getElementById('prof').addEventListener('click', e => {
    if (e.target.closest('[data-act=edit]')) openMemberDialog('edit', memberSel);
  });
  document.getElementById('invite').onclick = () => openMemberDialog('new');

  document.getElementById('memType').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    document.querySelectorAll('#memType button').forEach(x => x.setAttribute('aria-pressed', x === b));
  });
  document.getElementById('memCancel').onclick = () => document.getElementById('dlgMem').close();

  document.getElementById('memOk').onclick = () => {
    const name = document.getElementById('memName').value.trim();
    if (!name) { document.getElementById('memName').focus(); return; }
    const short = document.getElementById('memShort').value.trim() || name.slice(0, 1);
    const role = document.getElementById('memRole').value.trim();
    const type = (document.querySelector('#memType button[aria-pressed="true"]') || {}).dataset
      ? document.querySelector('#memType button[aria-pressed="true"]').dataset.t : 'internal';

    if (memMode.type === 'new') {
      const m = { id: uid('u'), name, short, role, type, enabled: true };
      D().members.push(m);
      memberSel = m.id;
      toast(`已添加「${name}」`);
    } else {
      const m = D().members.find(x => x.id === memMode.id);
      if (m) { m.name = name; m.short = short; m.role = role; m.type = type; toast('已保存，相关的地方都跟着改了'); }
    }
    Store.save();
    document.getElementById('dlgMem').close();
    render();
  };

  document.getElementById('memDel').onclick = () => {
    const m = D().members.find(x => x.id === memMode.id);
    if (!m) return;
    if (D().members.length <= 1) { toast('至少留一个成员'); return; }
    let used = 0;
    D().episodes.forEach(e => e.steps.forEach(s => { if (s.assigneeId === m.id) used++; }));
    D().projects.forEach(pr => pr.steps.forEach(s => { if (s.assigneeId === m.id) used++; }));
    const msg = used ? `还有 ${used} 处任务或模板指着他，删掉后会显示成「未知」。` : '删掉后不能恢复。';
    if (!confirm(`删除「${m.name}」？\n${msg}`)) return;
    D().members.splice(D().members.indexOf(m), 1);
    if (memberSel === m.id) memberSel = (D().members[0] || {}).id || '';
    Store.save();
    document.getElementById('dlgMem').close();
    render();
    toast(`已删除「${m.name}」`);
  };
}

/* ==========================================================================
   4 项目设置
   ========================================================================== */
let projSel = '';

function pageSettings() {
  if (!projSel || !D().projects.some(p => p.id === projSel)) projSel = (D().projects[0] || {}).id || '';
  const total = D().projects.reduce((n, p) => n + p.steps.length, 0);
  return `${topBar({ sync: true })}
<div id="pg-settings" class="pg">
  <div class="phead">
    <div><h1>项目设置</h1><div class="sum"><span>项目<b class="num">${D().projects.length}</b>个</span><span>工作流模板<b class="num">${D().projects.length}</b>套</span><span>共<b class="num">${total}</b>步</span></div></div>
    <div class="tools"><button class="btn pri" id="newProj"><svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>新建项目</button></div>
  </div>
  <div class="split">
    <aside class="card plist" id="plist">${plistHTML()}</aside>
    <section class="card pdet" id="pdet">${pdetHTML()}</section>
  </div>
</div>` + settingsDialogs();
}

const colorHex = c => ({ rose: '#B87683', sage: '#4F8470', mist: '#7894A8', sand: '#B59467', ochre: '#B58A3C' })[c] || '#B87683';

function plistHTML() {
  return D().projects.map(p => `
    <button class="pitem" data-k="${p.id}" aria-current="${p.id === projSel}">
      <i class="av" style="width:30px;height:30px;font-size:12px;background:${colorHex(p.color)};border:0;color:#fff">${esc(p.name.slice(0, 1))}</i>
      <span><b>${esc(p.name)}${p.enabled === false ? '<span class="off">已停用</span>' : ''}</b><small>${p.steps.length} 步 · 目标 ${p.target}%</small></span>
      <span class="cnt">${p.steps.length}</span>
    </button>`).join('') +
    `<button class="newp" id="newProj2"><svg viewBox="0 0 24 24" style="width:15px;height:15px;stroke-width:2"><path d="M12 5v14M5 12h14"/></svg>新建项目</button>`;
}

function pdetHTML() {
  const p = D().projects.find(x => x.id === projSel);
  if (!p) return '<p class="empty">还没有项目。</p>';
  const maxDay = Math.max(...p.steps.map(s => s.day), 0);
  const rows = p.steps.map((s, i) => {
    const opts = D().members.filter(m => m.enabled !== false).map(m => `<option value="${m.id}" ${m.id === s.assigneeId ? 'selected' : ''}>${esc(m.name)}</option>`).join('');
    return `<tr>
      <td class="ixd"><span class="ix num">${i + 1}</span></td>
      <td class="nm"><input class="mini" value="${esc(s.name)}" data-i="${i}" data-f="n" aria-label="第 ${i + 1} 步名称"></td>
      <td class="dayt"><input class="mini day num" type="number" min="1" max="60" value="${s.day}" data-i="${i}" data-f="d" aria-label="第 ${i + 1} 步是第几天"></td>
      <td class="whot"><span class="who"><i class="av" style="width:24px;height:24px;font-size:11px">${memOf(s.assigneeId).short}</i>
        <select class="mini" data-i="${i}" data-f="w" aria-label="第 ${i + 1} 步负责人">${opts}</select></span></td>
      <td class="ops">
        <button data-mv="-1" data-i="${i}" aria-label="上移" ${i === 0 ? 'disabled style="opacity:.3"' : ''}><svg viewBox="0 0 24 24"><path d="M6 14l6-6 6 6"/></svg></button>
        <button data-mv="1" data-i="${i}" aria-label="下移" ${i === p.steps.length - 1 ? 'disabled style="opacity:.3"' : ''}><svg viewBox="0 0 24 24"><path d="M6 10l6 6 6-6"/></svg></button>
        <button class="dl" data-del="${i}" aria-label="删除这一步"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
      </td></tr>`;
  }).join('');

  return `<div class="dh"><h2>${esc(p.name)}</h2><span class="tag">${p.enabled === false ? '已停用' : '启用中'}</span>
      <div class="acts"><button class="btn dgr" id="delProj">删除这个项目</button></div></div>

    <div class="sect"><h3>基本信息</h3>
      <div class="frowd"><label for="pName">项目名称</label><input class="inp" id="pName" value="${esc(p.name)}"></div>
      <div class="frowd"><span class="lb">颜色</span><div class="sw">${COLORS.map(k => `<button class="${k}" data-c="${k}" aria-pressed="${p.color === k}" aria-label="${k}"></button>`).join('')}</div></div>
      <div class="frowd"><label for="pTarget">发布目标</label><span class="suffix"><input class="inp numin" id="pTarget" type="number" min="0" max="100" value="${p.target}"><span>%</span><span class="mut" style="color:var(--faint);font-size:13px">首页「发布达成率」按这个判断是否达标</span></span></div>
      <div class="frowd"><span class="lb">状态</span><div class="seg2" id="pState">
        <button data-on="1" aria-pressed="${p.enabled !== false}">启用</button><button data-on="0" aria-pressed="${p.enabled === false}">停用</button></div></div>
    </div>

    <div class="sect"><h3>工作流模板</h3>
      <div class="hint">新建项目时按这里的步骤和天数自动排日期。改模板只影响之后新建的项目，已经在跑的项目保持原来的日期。</div>
      <table class="stab">
        <thead><tr><th style="width:56px">步骤</th><th>步骤名称</th><th style="width:104px">第几天</th><th style="width:168px">默认负责人</th><th style="width:112px"></th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
      <div class="sfoot">
        <span class="note">共 ${p.steps.length} 步，第 ${maxDay} 天完成（发布）</span>
        <button class="btn dashed" id="addStep"><svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>添加步骤</button>
      </div>
    </div>`;
}

function settingsDialogs() {
  return `<dialog id="dlgNew" aria-labelledby="nvT">
  <h3 id="nvT">新建项目</h3>
  <p class="hint">项目就是一条内容线。建好后可以在下面继续调整它的工作流模板。</p>
  <div class="fld"><label for="nvName">项目名称</label><input class="inp" id="nvName" placeholder="例如：第二本书"></div>
  <div class="fld"><span class="lb" style="display:block;font-size:13.5px;color:var(--muted);margin-bottom:7px">颜色</span><div class="sw" id="nvSw"></div></div>
  <div class="fld"><label for="nvTpl">工作流模板</label>
    <select class="inp" id="nvTpl">
      ${D().projects.map(p => `<option value="${p.id}">复制「${esc(p.name)}」的 ${p.steps.length} 步</option>`).join('')}
      <option value="">空白，从 1 步开始</option>
    </select></div>
  <div class="dfoot"><button class="btn" id="nvCancel">取消</button><button class="btn pri" id="nvOk">创建项目</button></div>
</dialog>`;
}

function openNewProj() {
  newColor = 'mist';
  document.getElementById('nvName').value = '';
  drawSw();
  document.getElementById('dlgNew').showModal();
  document.getElementById('nvName').focus();
}
let newColor = 'mist';
function drawSw() {
  const box = document.getElementById('nvSw');
  if (!box) return;
  box.innerHTML = COLORS.map(k => `<button class="${k}" data-c="${k}" aria-pressed="${newColor === k}" aria-label="${k}"></button>`).join('');
}

function bindSettings() {
  document.getElementById('newProj').onclick = openNewProj;
  document.getElementById('plist').addEventListener('click', e => {
    const b = e.target.closest('.pitem'); if (!b) return;
    projSel = b.dataset.k;
    document.getElementById('plist').innerHTML = plistHTML();
    document.getElementById('pdet').innerHTML = pdetHTML();
  });

  document.getElementById('nvSw').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    newColor = b.dataset.c; drawSw();
  });
  document.getElementById('nvCancel').onclick = () => document.getElementById('dlgNew').close();
  document.getElementById('nvOk').onclick = () => {
    const name = document.getElementById('nvName').value.trim() || '未命名项目';
    const tplId = document.getElementById('nvTpl').value;
    const from = D().projects.find(p => p.id === tplId);
    const steps = from ? from.steps.map(s => ({ ...s })) : [{ name: '定选题', day: 1, assigneeId: MY_ID, slot: 'am' }];
    const p = { id: uid('p'), name, color: newColor, target: 80, enabled: true, steps };
    D().projects.push(p);
    projSel = p.id;
    Store.save();
    document.getElementById('dlgNew').close();
    render();
    toast(`已新建「${name}」${from ? `，复制了 ${from.name} 的 ${steps.length} 步模板` : '，模板是空的'}`);
  };

  const pdet = document.getElementById('pdet');
  pdet.addEventListener('click', e => {
    const p = D().projects.find(x => x.id === projSel);
    if (!p) return;
    const sw = e.target.closest('.sw button');
    if (sw) { p.color = sw.dataset.c; Store.save(); render(); toast('颜色已更新'); return; }
    const st = e.target.closest('#pState button');
    if (st) { p.enabled = st.dataset.on === '1'; Store.save(); render(); toast(p.enabled ? '项目已启用' : '项目已停用'); return; }
    const mv = e.target.closest('[data-mv]');
    if (mv) {
      const i = +mv.dataset.i, j = i + (+mv.dataset.mv);
      if (j < 0 || j >= p.steps.length) return;
      [p.steps[i], p.steps[j]] = [p.steps[j], p.steps[i]];
      Store.save(); render(); return;
    }
    const dl = e.target.closest('[data-del]');
    if (dl) { p.steps.splice(+dl.dataset.del, 1); Store.save(); render(); toast('已删除这一步'); return; }
    if (e.target.closest('#addStep')) {
      p.steps.push({ name: '新步骤', day: Math.max(...p.steps.map(s => s.day), 1), assigneeId: MY_ID, slot: 'am' });
      Store.save(); render(); toast('已添加一步，记得改名和天数'); return;
    }
    if (e.target.closest('#delProj')) {
      if (D().projects.length <= 1) return toast('至少保留一个项目');
      const used = D().episodes.filter(e => e.projectId === p.id).length;
      D().projects.splice(D().projects.indexOf(p), 1);
      projSel = D().projects[0].id;
      Store.save(); render();
      toast(used ? `已删除「${p.name}」，它的 ${used} 个剧集在项目计划里归到「未归组」，没有丢` : `已删除「${p.name}」`);
      return;
    }
  });

  pdet.addEventListener('change', e => {
    const p = D().projects.find(x => x.id === projSel);
    if (!p) return;
    const t = e.target;
    if (t.id === 'pName') { p.name = t.value.trim() || p.name; Store.save(); render(); return; }
    if (t.id === 'pTarget') { p.target = Math.max(0, Math.min(100, +t.value || 0)); Store.save(); render(); return; }
    const f = t.dataset && t.dataset.f;
    if (f && t.dataset.i !== undefined) {
      const s = p.steps[+t.dataset.i];
      if (!s) return;
      if (f === 'n') s.name = t.value.trim() || s.name;
      if (f === 'd') s.day = Math.max(1, Math.min(60, +t.value || 1));
      if (f === 'w') s.assigneeId = t.value;
      Store.save(); render();
    }
  });
}

/* ==========================================================================
   5 数据分析（占位）
   ========================================================================== */
function pageAnalysis() {
  return `${topBar({ sync: true })}
<div id="pg-analysis" class="pg">
  <div class="phead"><div><h1>数据分析</h1><div class="sum"><span>功能开发中</span></div></div></div>
  <section class="card" style="align-items:flex-start;padding:32px 28px">
    <div style="font-size:15px;color:var(--ink);font-weight:700;margin-bottom:8px">这里之后会有什么</div>
    <div style="font-size:13.5px;color:var(--muted);line-height:1.8;max-width:640px">
      发布达成率的趋势曲线、选题命中率（哪类选题真的带来了播放）、以及每个项目投入产出的对比。等这几周的数据攒够，这一页才会开始有东西看，现在先留白。
    </div>
  </section>
</div>`;
}

/* ==========================================================================
   路由与启动
   ========================================================================== */
const ROUTES = {
  home: { title: '数据概览', render: pageHome, bind: bindHome },
  plan: { title: '项目计划', render: pagePlan, bind: bindPlan },
  analysis: { title: '数据分析', render: pageAnalysis, bind: () => {} },
  members: { title: '成员与分工', render: pageMembers, bind: bindMembers },
  settings: { title: '项目设置', render: pageSettings, bind: bindSettings }
};

function currentRoute() {
  const h = (location.hash || '').replace(/^#\/?/, '').split('?')[0];
  return ROUTES[h] ? h : 'home';
}

function render() {
  computeConflicts();
  const key = currentRoute();
  const r = ROUTES[key];
  document.querySelectorAll('.nav a').forEach(a => {
    if (a.dataset.nav === key) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
  document.getElementById('view').innerHTML = r.render();
  document.getElementById('dlgSlot').innerHTML = cloudDialog();
  try { r.bind(); } catch (e) { console.error('bind failed', e); }
  bindCloudDialog();
  document.title = `TeamFlow · ${r.title}`;
}

/* 云端来的数据：比本地新才覆盖 */
function onRemote(data) {
  const localAt = (D().meta && D().meta.updatedAt) || '';
  const remoteAt = (data.meta && data.meta.updatedAt) || '';
  if (remoteAt && remoteAt > localAt) {
    Store.replace(data, { push: false });
    render();
    toast('已同步队友的改动');
  }
}

async function boot() {
  // 1. 先读本机
  const local = Store.local();
  if (local) Store.data = Store.normalize(local);

  // 2. 第一次打开：给一份独立口令，跟正式数据分开
  if (localStorage.getItem(LS_CODE) === null) {
    localStorage.setItem(LS_CODE, TEAM_CODE);
    Supa.setTeamCode(TEAM_CODE);
  }

  // 3. 先渲染，别让用户对着白屏等网络
  render();

  // 4. 连云端
  const res = await Supa.init({ onRemote, onStatus: () => updateSyncUI() });

  if (res.row && res.row.data) {
    const remote = Store.normalize(res.row.data);
    const remoteAt = (remote.meta && remote.meta.updatedAt) || '';
    const localAt = (local && local.meta && local.meta.updatedAt) || '';
    if (!local || remoteAt > localAt) {
      Store.replace(remote, { push: false });
      render();
    } else if (localAt > remoteAt) {
      Store.save();         // 本机更新，推上去
    }
  } else if (res.ok) {
    // 云端还没有这一行：把本机（或默认）写上去
    Store.save();
  } else {
    // 连不上就纯本机
    if (!local) { Store.data = defaultData(); render(); }
    updateSyncUI();
  }
}

document.getElementById('ver').textContent = 'v' + VERSION;
window.addEventListener('hashchange', render);
boot();
