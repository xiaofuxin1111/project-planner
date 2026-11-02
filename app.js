/* ============================================
   团队日程工作台（TeamFlow）- 应用核心逻辑
   ============================================ */

/* ===== 应用版本（v3.0.0 起正式加版本号机制）===== */
window.__APP_VERSION__ = 'v3.10.1';
window.__APP_BUILD_DATE__ = '2026-10-29';

/* ===== 内置云端配置（v3.8.11）=====
   ⚠️ 只有这两项可以内置，邀请码绝对不要写在这里。
     · SUPABASE_URL / SUPABASE_ANON_KEY 是「公开信息」，anon key 本来就随浏览器下发，
       写进前端不增加风险（真正的权限由数据库 RLS + 邀请码 team_code 控制）。
     · 邀请码（accessCode）仍然由团队约定、用户自己输入，不进入代码仓库。

   留空时行为与旧版一致：首次打开弹配置向导，让用户手填。
   填上后：任何新设备打开即自动连上云端，只需输入一次邀请码。 */
/* ===== 唯一团队邀请码（v3.8.15）=====
   存的是邀请码的 SHA-256 摘要，不是明文，所以代码仓库里看不到真实口令。
   校验方式：把用户输入算成摘要后比对，一致才放行；任何其它口令一律拒绝。
   这样团队只有一个入口，不会再因为输错/自创口令而分裂出多份数据。 */
const TEAM_ACCESS_SHA256 = 'd3396a811526fb5656eccaaf34bd811f302ae83cf90ab072017577dbeb8139d9';

const BUILTIN_CLOUD = {
  url: 'https://jalhmhwqvblsxtobqxio.supabase.co',
  key: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImphbGhtaHdxdmJsc3h0b2JxeGlvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODgyNjYxNzIsImV4cCI6MjEwMzg0MjE3Mn0.EfUkqoVV231qocTLaj1BgW3H0ZYoGJ_jwnWpSepqiOM',
};

/* ===== 配置常量 ===== */

// 项目颜色
const COLORS = {
  'p1': '#E8929F', // 项目A - 玫瑰粉
  'p2': '#7EC4A8', // 孵化博主 - 薄荷绿
  'p3': '#E5C088', // 写书 - 琥珀金
};

// 视频项目A 工作流模板 (11步) — 每步固定"第几天"（dayOffset，相对剧集锚定日）
// day 1: 定选题 + 提交大纲
// day 2: AI编程操作
// day 3: 提交文案
// day 4: 修改文案
// day 5: 拍摄 + 粗剪/分镜头整理
// day 6: 精剪
// day 7: 视频审核+修改意见 + 制作封面 + 发布
const WORKFLOW_IP = [
  { step: 1,  name: '定选题',             assigneeId: 'u1', timeOfDay: 'morning',   dependsOn: [],     dayOffset: 1 },
  { step: 2,  name: '提交大纲',           assigneeId: 'u1', timeOfDay: 'afternoon', dependsOn: [1],    dayOffset: 1 },
  { step: 3,  name: 'AI编程操作',         assigneeId: 'u1', timeOfDay: 'all-day',   dependsOn: [2],    dayOffset: 2 },
  { step: 4,  name: '提交文案',           assigneeId: 'u1', timeOfDay: 'afternoon', dependsOn: [3],    dayOffset: 3 },
  { step: 5,  name: '修改文案',           assigneeId: 'u1', timeOfDay: 'afternoon', dependsOn: [4],    dayOffset: 4 },
  { step: 6,  name: '拍摄',               assigneeId: 'u1', timeOfDay: 'morning',   dependsOn: [5],    dayOffset: 5 },
  { step: 7,  name: '粗剪/分镜头整理',    assigneeId: 'u1', timeOfDay: 'afternoon', dependsOn: [6],    dayOffset: 5 },
  { step: 8,  name: '精剪',               assigneeId: 'u5', timeOfDay: 'all-day',   dependsOn: [7],    dayOffset: 6 },
  { step: 9,  name: '视频审核+修改意见',  assigneeId: 'u1', timeOfDay: 'evening',   dependsOn: [8],    dayOffset: 7 },
  { step: 10, name: '制作封面',           assigneeId: 'u1', timeOfDay: 'morning',   dependsOn: [9],    dayOffset: 7 },
  { step: 11, name: '发布',               assigneeId: 'u1', timeOfDay: 'evening',   dependsOn: [9,10], dayOffset: 7 },
];

// 视频项目B 工作流模板 (9步) — 沿用项目A 的天数分配思路
// day 1: 定选题 + 提交大纲
// day 2: 提交文案
// day 3: 修改文案
// day 4: 拍摄
// day 5: 精剪
// day 6: 视频审核+修改意见
// day 7: 制作封面 + 发布
const WORKFLOW_INCUBATE = [
  { step: 1, name: '定选题',             assigneeId: 'u2', timeOfDay: 'morning',   dependsOn: [],    dayOffset: 1 },
  { step: 2, name: '提交大纲',           assigneeId: 'u2', timeOfDay: 'afternoon', dependsOn: [1],   dayOffset: 1 },
  { step: 3, name: '提交文案',           assigneeId: 'u2', timeOfDay: 'morning',   dependsOn: [2],   dayOffset: 2 },
  { step: 4, name: '修改文案',           assigneeId: 'u2', timeOfDay: 'afternoon', dependsOn: [3],   dayOffset: 3 },
  { step: 5, name: '拍摄',               assigneeId: 'u8', timeOfDay: 'all-day',   dependsOn: [4],   dayOffset: 4 },
  { step: 6, name: '精剪',               assigneeId: 'u5', timeOfDay: 'all-day',   dependsOn: [5],   dayOffset: 5 },
  { step: 7, name: '视频审核+修改意见',  assigneeId: 'u1', timeOfDay: 'evening',   dependsOn: [6],   dayOffset: 6 },
  { step: 8, name: '制作封面',           assigneeId: 'u1', timeOfDay: 'morning',   dependsOn: [7],   dayOffset: 7 },
  { step: 9, name: '发布',               assigneeId: 'u8', timeOfDay: 'evening',   dependsOn: [8],   dayOffset: 7 },
];

// 时段选项（任务工期下拉）
const TIME_OF_DAY_OPTIONS = [
  { value: 'morning', label: '🌅 上午', icon: '🌅' },
  { value: 'afternoon', label: '☀️ 下午', icon: '☀️' },
  { value: 'evening', label: '🌙 晚上', icon: '🌙' },
  { value: 'all-day', label: '📌 全天', icon: '📌' },
];
function getTimeOfDayMeta(value) {
  return TIME_OF_DAY_OPTIONS.find(o => o.value === value) || TIME_OF_DAY_OPTIONS[0];
}

/* ===== 工具函数 ===== */
const Utils = {
  uid() { return 'id_' + Math.random().toString(36).substr(2, 9) + Date.now().toString(36); },

  // 日期解析: 'YYYY-MM-DD' -> Date
  parseDate(s) {
    if (!s) return null;
    const d = new Date(s + 'T00:00:00');
    return isNaN(d.getTime()) ? null : d;
  },

  // 日期格式化: Date -> 'YYYY-MM-DD'
  formatDate(d) {
    if (!d) return '';
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  },

  // 格式化为显示: 'YYYY-MM-DD' -> 'MM/DD'
  formatDateShort(s) {
    if (!s) return '';
    const parts = s.split('-');
    return `${parts[1]}/${parts[2]}`;
  },

  // 格式化为中文显示: 'YYYY-MM-DD' -> '8月18日'
  formatDateCN(s) {
    if (!s) return '';
    const d = this.parseDate(s);
    return `${d.getMonth() + 1}月${d.getDate()}日`;
  },

  // 添加天数
  addDays(date, days) {
    const d = new Date(date);
    d.setDate(d.getDate() + days);
    return d;
  },

  // 日期差 (天)
  diffDays(d1, d2) {
    const a = this.parseDate(d1) || new Date();
    const b = this.parseDate(d2) || new Date();
    return Math.round((a - b) / (1000 * 60 * 60 * 24));
  },

  // 判断是否同一天
  isSameDay(d1, d2) {
    return this.formatDate(d1) === this.formatDate(d2);
  },

  // 判断日期范围是否重叠
  rangesOverlap(start1, end1, start2, end2) {
    const s1 = this.parseDate(start1);
    const e1 = this.parseDate(end1);
    const s2 = this.parseDate(start2);
    const e2 = this.parseDate(end2);
    return s1 <= e2 && s2 <= e1;
  },

  // 时段感知的冲突判断：
  // - 日期范围不重叠 → 不冲突
  // - 重叠时遍历每个重叠日：
  //   · 单日任务当天占用其 timeOfDay（上午/下午/晚上/全天）
  //   · 跨天区间任务每天按 all-day 占用
  //   · 规则：all-day 与任意冲突；两个非 all-day 相同时段冲突；两个非 all-day 不同时段不冲突
  // 任一重叠日冲突 → 整体冲突
  tasksTimeConflict(t1, t2) {
    if (!this.rangesOverlap(t1.startDate, t1.endDate, t2.startDate, t2.endDate)) return false;
    const start = new Date(Math.max(this.parseDate(t1.startDate).getTime(), this.parseDate(t2.startDate).getTime()));
    const end = new Date(Math.min(this.parseDate(t1.endDate).getTime(), this.parseDate(t2.endDate).getTime()));
    const todOf = (task, dateStr) => {
      // 单日任务用其 timeOfDay；跨天区间任务每天都是 all-day
      const isSingle = task.startDate === task.endDate;
      if (!isSingle) return 'all-day';
      return task.timeOfDay || task.duration || 'morning';
    };
    let d = new Date(start);
    while (d <= end) {
      const ds = this.formatDate(d);
      const a = todOf(t1, ds);
      const b = todOf(t2, ds);
      const conflict = (a === 'all-day' || b === 'all-day') ? true : (a === b);
      if (conflict) return true;
      d = this.addDays(d, 1);
    }
    return false;
  },

  // 获取周一
  getMonday(date) {
    const d = new Date(date);
    const day = d.getDay();
    const diff = d.getDate() - day + (day === 0 ? -6 : 1);
    return new Date(d.setDate(diff));
  },

  // 获取一周的日期数组
  getWeekDays(date) {
    const monday = this.getMonday(date);
    return Array.from({ length: 7 }, (_, i) => this.addDays(monday, i));
  },

  // 是否周末
  isWeekend(date) {
    const day = (date instanceof Date ? date : this.parseDate(date)).getDay();
    return day === 0 || day === 6;
  },

  // 是否今天
  isToday(date) {
    return this.isSameDay(date, new Date());
  },

  // 获取日期范围内的所有日期
  getDateRangeArray(startStr, endStr) {
    const start = this.parseDate(startStr);
    const end = this.parseDate(endStr);
    if (!start || !end) return [];
    const arr = [];
    let d = new Date(start);
    while (d <= end) {
      arr.push(this.formatDate(d));
      d = this.addDays(d, 1);
    }
    return arr;
  },

  // 创建 DOM 元素
  el(tag, props = {}, children = []) {
    const node = document.createElement(tag);
    for (const key in props) {
      if (key === 'className') node.className = props[key];
      else if (key === 'innerHTML') node.innerHTML = props[key];
      else if (key === 'textContent') node.textContent = props[key];
      else if (key === 'style' && typeof props[key] === 'object') {
        Object.assign(node.style, props[key]);
      } else if (key.startsWith('on') && typeof props[key] === 'function') {
        node.addEventListener(key.slice(2).toLowerCase(), props[key]);
      } else if (key === 'dataset' && typeof props[key] === 'object') {
        Object.assign(node.dataset, props[key]);
      } else {
        node.setAttribute(key, props[key]);
      }
    }
    const kids = Array.isArray(children) ? children : [children];
    kids.forEach(c => {
      if (c == null) return;
      if (typeof c === 'string' || typeof c === 'number') node.appendChild(document.createTextNode(String(c)));
      else node.appendChild(c);
    });
    return node;
  },

  // 显示 Toast
  showToast(msg, type = 'info') {
    const icons = { success: '✓', error: '✕', info: 'ℹ', warning: '⚠' };
    const toast = this.el('div', { className: `toast ${type}` }, [
      this.el('span', { textContent: icons[type] || '' }),
      this.el('span', { textContent: msg }),
    ]);
    document.getElementById('toastContainer').appendChild(toast);
    setTimeout(() => { toast.style.opacity = '0'; setTimeout(() => toast.remove(), 300); }, 3000);
  },

  // 转义 HTML
  escape(s) {
    const div = document.createElement('div');
    div.textContent = s || '';
    return div.innerHTML;
  },
};

/* ===== 云端同步层（Supabase PostgreSQL + 5 秒轮询） =====
   策略：把工作台拆成「逐条实体」存储——每个 user/project/episode/task 各占一行，
   cfg 与「日程（小时）」各占一行；按实体级 updatedAt 做 last-writer-wins 合并。
   这样两人同时改不同条目互不覆盖，改同一条目才按「谁新用谁」解决。
   删除通过「墓碑行」传播，clientId 用来抑制自己的回声。
   API 与 postgREST 完全兼容（Supabase 是 postgREST 鼻祖）。

   ⚠️ 数据库连接信息：优先读 BUILTIN_CLOUD（文件顶部常量）。
   · 若已填写 → 任何新设备打开即自动连上，用户只需输入团队邀请码；
   · 若留空   → 弹配置向导，由使用者在自己的浏览器里填一次（存 localStorage）。
   邀请码永不写进代码：它由团队约定，通过 auth 弹窗输入一次后存在本机。 */
const CloudSync = {
  TABLE: 'workbench',
  LEGACY_ROW_ID: 'state-v1',
  POLL_INTERVAL_MS: 5000,
  CONFIG_KEY: 'teamflow_supabase_config',
  LOCAL_CODE_KEY: 'teamflow_access_code_local',
  SNAPSHOT_KEY: 'teamflow_snapshot_v2',
  app: null, db: null, pollTimer: null,
  status: 'offline',          // offline | connecting | online
  pushTimer: null,
  onRemoteChange: null,
  clientId: null,
  teamCode: null,
  _snapshot: null,
  enabled: typeof window !== 'undefined' && typeof window.supabase !== 'undefined',

  // 读取本地保存的 Supabase 连接配置
  // v3.8.11：本地没有时，回落到代码内置的 BUILTIN_CLOUD，
  // 这样新设备/新浏览器打开即可直连云端，不必再手填 URL 和 key。
  getConfig() {
    const normalize = (u, k) => ({
      url: String(u).trim().replace(/\/+$/, '').replace(/\/rest\/v1.*$/, ''),
      key: String(k).trim(),
    });
    try {
      const raw = localStorage.getItem(this.CONFIG_KEY);
      if (raw) {
        const cfg = JSON.parse(raw);
        if (cfg && cfg.url && cfg.key) {
          // 容错：去掉误粘贴的 /rest/v1 后缀和尾部斜杠
          return normalize(cfg.url, cfg.key);
        }
      }
    } catch (e) { /* ignore */ }

    // 内置配置兜底（同时回写 localStorage，后续读走快路径）
    if (typeof BUILTIN_CLOUD !== 'undefined' && BUILTIN_CLOUD.url && BUILTIN_CLOUD.key) {
      const cfg = normalize(BUILTIN_CLOUD.url, BUILTIN_CLOUD.key);
      try { localStorage.setItem(this.CONFIG_KEY, JSON.stringify(cfg)); } catch (e) {}
      return cfg;
    }
    return null;
  },

  // 当前是否用的是内置配置（用于在配置弹窗/状态栏里提示）
  isBuiltinConfig() {
    return !!(typeof BUILTIN_CLOUD !== 'undefined' && BUILTIN_CLOUD.url && BUILTIN_CLOUD.key);
  },

  // 保存连接配置（开源版：用户自己填自己的 Supabase 项目）
  setConfig(url, key) {
    const cleanUrl = String(url).trim().replace(/\/+$/, '').replace(/\/rest\/v1.*$/, '');
    localStorage.setItem(this.CONFIG_KEY, JSON.stringify({ url: cleanUrl, key: String(key).trim() }));
  },

  clearConfig() {
    try { localStorage.removeItem(this.CONFIG_KEY); } catch (e) {}
  },

  // 团队邀请码（本地缓存，作为云端读写口令的请求头 x-team-code）
  getLocalCode() {
    try {
      const c = localStorage.getItem(this.LOCAL_CODE_KEY);
      if (c) return c;
      // 兼容旧数据：从已同步的本地缓存里读出邀请码并迁移过来
      const metaCode = (Store.data && Store.data.meta && Store.data.meta.accessCode) || '';
      if (metaCode) { this.setLocalCode(metaCode); return metaCode; }
    } catch (e) {}
    return '';
  },
  setLocalCode(code) {
    try { localStorage.setItem(this.LOCAL_CODE_KEY, String(code || '')); } catch (e) {}
  },
  setTeamCode(code) {
    this.teamCode = String(code || '');
    this.setLocalCode(this.teamCode);
  },

  // 本机是否曾经成功同步过（用于判断本地数据是「真实数据」还是「未上云的种子」）
  _everSynced() {
    try { return localStorage.getItem('teamflow_synced_once') === '1'; } catch (e) { return false; }
  },

  now() { return new Date().toISOString(); },
  currentUserName() {
    try { return (Store.getCurrentUser() && Store.getCurrentUser().name) || '未知'; }
    catch (e) { return '未知'; }
  },

  // 验证邀请码：能否用该口令读到云端数据（读到即正确）
  async verifyCode(code) {
    if (!this.enabled) return { ok: true, state: null };   // SDK 未加载：不阻塞，走本机模式
    const cfg = this.getConfig();
    if (!cfg) return { ok: true, state: null };            // 还没配置云端：不阻塞
    this.setTeamCode(code);
    this.app = window.supabase.createClient(cfg.url, cfg.key, {
      auth: { persistSession: true, autoRefreshToken: true },
      global: { headers: { 'x-team-code': this.teamCode } },
    });
    this.db = this.app;
    try {
      const rows = await this.fetchAll();
      if (rows.length > 0) {
        // v3.8.17：本机从未成功同步过 → 本地只是随机种子，
        // 必须以云端为准整体覆盖，否则 11 条种子任务会混进真实数据里。
        if (!this._everSynced()) this._applyAuthoritative(rows);
        else this._applyRemoteRows(rows, false);
      }
      return { ok: rows.length > 0, state: Store.data };
    } catch (e) {
      console.warn('verifyCode error:', e);
      return { ok: false, state: null };
    }
  },

  // 初始化：读取配置 → 匿名登录 → 迁移旧数据 → 拉全量逐条合并 → 推本地差异 → 开 5 秒轮询
  // v3.8.13：支持用「配置链接」自动配置云端。
  // 打开 https://你的域名/?cfg=<编码> 即自动写入配置，之后所有页面都不再需要手填。
  applyConfigFromUrl() {
    try {
      const m = location.search.match(/[?&]cfg=([^&]+)/);
      if (!m) return false;
      const raw = decodeURIComponent(m[1]);
      const json = decodeURIComponent(escape(atob(raw)));   // 兼容中文/特殊字符
      const cfg = JSON.parse(json);
      if (!cfg || !cfg.url || !cfg.key) return false;
      this.setConfig(cfg.url, cfg.key);
      return true;
    } catch (e) {
      console.warn('配置链接解析失败：', e);
      return false;
    }
  },

  // 生成配置链接（给已配置好的设备用，复制后发给自己/同事即可免填）
  buildConfigLink() {
    const cfg = this.getConfig();
    if (!cfg) return null;
    try {
      const enc = btoa(unescape(encodeURIComponent(JSON.stringify(cfg))));
      const base = location.origin + location.pathname;
      return base + '?cfg=' + encodeURIComponent(enc);
    } catch (e) { return null; }
  },

  async init(onRemoteChange) {
    this.onRemoteChange = onRemoteChange;
    // 最优先：尝试从 URL 的配置链接写入（新设备扫码/点开链接即完成配置）
    this.applyConfigFromUrl();
    try {
      this.clientId = localStorage.getItem('teamflow_client_id');
      if (!this.clientId) {
        this.clientId = 'c_' + Utils.uid();
        localStorage.setItem('teamflow_client_id', this.clientId);
      }
    } catch (e) { this.clientId = 'c_' + Utils.uid(); }

    if (!this.enabled) { this.setStatus('offline'); Utils.showToast('Supabase SDK 未加载，请检查网络', 'warning'); return; }

    const cfg = this.getConfig();
    if (!cfg) {
      // v3.8.11：不要用配置弹窗把人拦在外面。
      // 先把页面正常渲染出来（本机可用），再由使用者按需点「连接云端」。
      this.setStatus('offline');
      try {
        if (typeof Views !== 'undefined' && Views.render) Views.render();
      } catch (e) { /* ignore */ }
      Utils.showToast('尚未配置云端数据库，当前为本机模式（点右上角 ☁️ 可连接）', 'info');
      return;
    }

    try {
      this.setStatus('connecting');
      this.teamCode = this.getLocalCode();
      this.app = window.supabase.createClient(cfg.url, cfg.key, {
        auth: { persistSession: true, autoRefreshToken: true },
        global: { headers: this.teamCode ? { 'x-team-code': this.teamCode } : {} },
      });
      this.db = this.app;

      // Supabase 匿名登录
      const { data: sess } = await this.app.auth.getSession().catch(() => ({}));
      if (!sess || !sess.session) {
        try { await this.app.auth.signInAnonymously(); } catch (e2) { /* ignore */ }
      }

      this._snapshot = this._loadSnapshot();

      // 兼容旧数据：老版本「整包单行 state-v1」→ 拆成逐条实体行
      await this._migrateLegacyIfNeeded();

      const rows = await this.fetchAll();
      if (rows.length > 0 && !this._snapshot) {
        // 全新设备且云端已有数据：以云端为准覆盖本地种子（避免两边各自生成随机种子导致重复）
        this._applyAuthoritative(rows);
        this._snapshot = this._buildSnapshot();
      } else {
        if (rows.length > 0) this._applyRemoteRows(rows, false);
        if (!this._snapshot) this._snapshot = {};
      }

      // 幂等改名迁移（旧默认名→新名），在推送前执行，改动会随 pushNow 上云
      Store.applyProjectRenames();

      // 把本地尚未上云的改动（含首次种子数据）推上去
      await this.pushNow();
      try { localStorage.setItem('teamflow_synced_once', '1'); } catch (e) {}
      this.setStatus('online');
      this.startPolling();
    } catch (e) {
      console.error('CloudSync init error:', e);
      this.setStatus('offline');
      const dump = (() => {
        try { return JSON.stringify(e, Object.getOwnPropertyNames(e), 2); }
        catch (_) { try { return String(e); } catch (__) { return '[unserializable]'; } }
      })();
      Utils.showToast('云同步失败：' + dump, 'warning', 9000);
    }
  },

  // 一次性拉取全表（每行 = 一个实体：user/project/episode/task/cfg/hourly）
  async fetchAll() {
    if (!this.db) return [];
    try {
      const { data, error } = await this.db.from(this.TABLE).select('*');
      if (error) {
        const dump = JSON.stringify(error, Object.getOwnPropertyNames(error), 2);
        throw new Error('SELECT 400: ' + dump);
      }
      return (data || []).map(row => ({
        id: row.id,
        data: (row.data && typeof row.data === 'object') ? { ...row.data } : {},
        client_id: row.client_id,
        updated_at: row.updated_at,
        updated_by: row.updated_by,
      }));
    } catch (e) {
      throw e;
    }
  },

  // 兼容迁移：把旧版「整包单行 state-v1」拆成逐条实体行
  async _migrateLegacyIfNeeded() {
    if (!this.db) return;
    let legacy = null;
    try {
      const { data } = await this.db.from(this.TABLE).select('*').eq('id', this.LEGACY_ROW_ID).limit(1);
      if (data && data.length) legacy = data[0];
    } catch (e) { return; }
    if (!legacy) return;
    const old = (legacy.data !== undefined && legacy.data !== null) ? legacy.data : legacy;
    if (!old || typeof old !== 'object') return;
    const ts = this.now();
    const name = (old.meta && old.meta.updatedBy) || '迁移';
    const rows = [];
    const put = (rid, obj) => {
      if (!obj || typeof obj !== 'object') return;
      obj.updatedAt = obj.updatedAt || ts;
      obj.updatedBy = obj.updatedBy || name;
      rows.push({ id: rid, data: obj, team_code: this.teamCode || null, updated_at: obj.updatedAt, updated_by: obj.updatedBy, client_id: this.clientId });
    };
    (old.users || []).forEach(u => put('user:' + u.id, u));
    (old.projects || []).forEach(p => put('project:' + p.id, p));
    (old.episodes || []).forEach(e => put('episode:' + e.id, e));
    (old.tasks || []).forEach(t => put('task:' + t.id, t));
    put('cfg:main', {
      workflowDefaults: old.workflowDefaults || {},
      cascadeHistory: old.cascadeHistory || [],
      accessCode: (old.meta && old.meta.accessCode) || '',
      scheduleWindows: (old.meta && Array.isArray(old.meta.scheduleWindows)) ? old.meta.scheduleWindows : [],
      updatedAt: ts, updatedBy: name,
    });
    if (rows.length) {
      const { error } = await this.db.from(this.TABLE).upsert(rows, { onConflict: 'id' });
      if (error) { console.warn('migrate upsert error:', error); return; }
    }
    await this.db.from(this.TABLE).delete().eq('id', this.LEGACY_ROW_ID);
  },

  // 构建「实体键 → 实体对象」映射（快照与差异对比的基础）
  _buildRecords() {
    const rec = {};
    const d = Store.data || {};
    (d.users || []).forEach(u => { rec['user:' + u.id] = u; });
    (d.projects || []).forEach(p => { rec['project:' + p.id] = p; });
    (d.episodes || []).forEach(e => { rec['episode:' + e.id] = e; });
    (d.tasks || []).forEach(t => { rec['task:' + t.id] = t; });
    rec['cfg:main'] = {
      workflowDefaults: d.workflowDefaults || {},
      cascadeHistory: d.cascadeHistory || [],
      accessCode: (d.meta && d.meta.accessCode) || '',
      scheduleWindows: (d.meta && Array.isArray(d.meta.scheduleWindows)) ? d.meta.scheduleWindows : [],
    };
    const h = (typeof HourlySchedule !== 'undefined' && HourlySchedule.state) || null;
    if (h) rec['hourly:state'] = { containers: h.containers || [], scheduledTasks: h.scheduledTasks || [] };
    // IP 视频发布排期：按月拆实体，冲突粒度控制在单月，不同月份互不覆盖
    const ips = (typeof Store !== 'undefined' && Store.data && Store.data.ipSchedules) || {};
    Object.keys(ips).forEach(ym => {
      const m = ips[ym];
      if (m && m.days && Object.keys(m.days).length > 0) rec['ipschedule:' + ym] = m;
    });
    // 相关人员角色：按项目拆实体（与排期表同一套同步机制）
    const crew = (typeof Store !== 'undefined' && Store.data && Store.data.ipCrew) || {};
    Object.keys(crew).forEach(pid => {
      const c = crew[pid];
      if (c && Array.isArray(c.members) && c.members.length > 0) rec['ipcrew:' + pid] = c;
    });
    // 跟进重要事宜：按项目拆实体（同一套增量推送机制）
    const fu = (typeof Store !== 'undefined' && Store.data && Store.data.followups) || {};
    Object.keys(fu).forEach(pid => {
      const b = fu[pid];
      if (b && Array.isArray(b.items) && b.items.length > 0) rec['followups:' + pid] = b;
    });
    // 选题库：整库一个实体
    const topicsMeta = (typeof Store !== 'undefined' && Store.data && Store.data.topicsMeta) || {};
    const topicList = (typeof Store !== 'undefined' && Store.data && Store.data.topics) || [];
    rec['topics:main'] = {
      items: topicList,
      updatedAt: topicsMeta.updatedAt || '',
      updatedBy: topicsMeta.updatedBy || '',
    };
    return rec;
  },

  // 去掉同步用元数据字段，只比较业务内容
  _stripMeta(obj) {
    if (!obj || typeof obj !== 'object') return obj;
    const out = {};
    for (const k in obj) {
      if (k === 'updatedAt' || k === 'updatedBy' || k === 'rev' || k === 'clientId') continue;
      out[k] = obj[k];
    }
    return out;
  },
  _recStr(obj) { return JSON.stringify(this._stripMeta(obj)); },

  _buildSnapshot() {
    const snap = {};
    const rec = this._buildRecords();
    Object.keys(rec).forEach(k => { snap[k] = this._recStr(rec[k]); });
    return snap;
  },
  _loadSnapshot() {
    try { const raw = localStorage.getItem(this.SNAPSHOT_KEY); return raw ? JSON.parse(raw) : null; }
    catch (e) { return null; }
  },
  _saveSnapshot() {
    try { localStorage.setItem(this.SNAPSHOT_KEY, JSON.stringify(this._snapshot || {})); } catch (e) {}
  },

  _persistHourly() {
    if (typeof HourlySchedule === 'undefined' || !HourlySchedule.state) return;
    try { localStorage.setItem(HourlySchedule.STORAGE_KEY, JSON.stringify(HourlySchedule.state)); } catch (e) {}
  },

  // 全新设备：用云端实体重建本地（丢弃本地种子，避免随机种子重复）
  _applyAuthoritative(rows) {
    const d = Store.data;
    d.users = []; d.projects = []; d.episodes = []; d.tasks = [];
    d.workflowDefaults = {}; d.cascadeHistory = [];
    if (!d.meta) d.meta = {};
    rows.forEach(row => {
      if (!row || !row.data || row.data.deleted) return;
      const rid = row.id || ''; const data = row.data;
      if (rid.indexOf('user:') === 0) d.users.push(data);
      else if (rid.indexOf('project:') === 0) d.projects.push(data);
      else if (rid.indexOf('episode:') === 0) d.episodes.push(data);
      else if (rid.indexOf('task:') === 0) d.tasks.push(data);
      else if (rid === 'cfg:main') {
        d.workflowDefaults = data.workflowDefaults || {};
        d.cascadeHistory = data.cascadeHistory || [];
        if (!d.meta) d.meta = {};
        d.meta.accessCode = data.accessCode || '';
        if (Array.isArray(data.scheduleWindows)) d.meta.scheduleWindows = data.scheduleWindows;
        d.meta.updatedAt = data.updatedAt || '';
        d.meta.updatedBy = data.updatedBy || '';
      }       else if (rid === 'hourly:state' && typeof HourlySchedule !== 'undefined') {
        if (!HourlySchedule.state) HourlySchedule.load();
        HourlySchedule.state.containers = data.containers || [];
        HourlySchedule.state.scheduledTasks = data.scheduledTasks || [];
        HourlySchedule.state.updatedAt = data.updatedAt || '';
        HourlySchedule.state.updatedBy = data.updatedBy || '';
      } else if (rid.indexOf('followups:') === 0) {
        d.followups = (d.followups && typeof d.followups === 'object') ? d.followups : {};
        d.followups[rid.slice(10)] = data;
      } else if (rid.indexOf('ipschedule:') === 0) {
        d.ipSchedules = (d.ipSchedules && typeof d.ipSchedules === 'object') ? d.ipSchedules : {};
        d.ipSchedules[rid.slice(11)] = data;
      } else if (rid.indexOf('ipcrew:') === 0) {
        d.ipCrew = (d.ipCrew && typeof d.ipCrew === 'object') ? d.ipCrew : {};
        d.ipCrew[rid.slice(7)] = data;
      }
    });
    // 云端重建后按 id 排序，避免 select('*') 返回顺序导致成员/项目串位
    Store.sortUsersAndProjects();
    Store.saveLocal();
    this._persistHourly();
  },

  // 逐条合并远端实体到本地（LWW：谁的 updatedAt 新用谁的）。返回是否有实际变化
  _applyRemoteRows(rows, showToast) {
    let changed = false;
    let firstName = null;
    const d = Store.data;
    if (!d) return false;
    const snap = this._snapshot || (this._snapshot = {});
    const note = (name) => { changed = true; if (!firstName) firstName = name || '队友'; };

    const mergeArray = (arr, id, remote, key) => {
      if (!arr) return;
      const remoteTs = remote.updatedAt || '';
      const idx = arr.findIndex(x => x.id === id);
      if (remote.deleted) {
        if (idx >= 0 && ((arr[idx].updatedAt || '') <= remoteTs)) {
          arr.splice(idx, 1);
          delete snap[key];
          note(remote.updatedBy);
        }
        return;
      }
      if (idx < 0) {
        arr.push(remote);
        snap[key] = this._recStr(remote);
        note(remote.updatedBy);
      } else if ((arr[idx].updatedAt || '') < remoteTs) {
        arr[idx] = remote;
        snap[key] = this._recStr(remote);
        note(remote.updatedBy);
      }
    };

    let remoteCfg = null, remoteHourly = null;
    rows.forEach(row => {
      if (!row || !row.data) return;
      // 自己的回声跳过。注意必须同时判断 clientId 非空：
      // 否则 clientId 还没生成（null）时，会把云端 client_id 为空的历史行全部误跳过。
      if (this.clientId && row.client_id && row.client_id === this.clientId) return;
      const rid = row.id || '';
      const data = row.data;
      if (rid.indexOf('user:') === 0) mergeArray(d.users, rid.slice(5), data, rid);
      else if (rid.indexOf('project:') === 0) mergeArray(d.projects, rid.slice(8), data, rid);
      else if (rid.indexOf('episode:') === 0) mergeArray(d.episodes, rid.slice(8), data, rid);
      else if (rid.indexOf('task:') === 0) mergeArray(d.tasks, rid.slice(5), data, rid);
      else if (rid === 'cfg:main') remoteCfg = data;
      else if (rid === 'hourly:state') remoteHourly = data;
      else if (rid.indexOf('ipschedule:') === 0) {
        const ym = rid.slice(11);
        d.ipSchedules = (d.ipSchedules && typeof d.ipSchedules === 'object') ? d.ipSchedules : {};
        // v3.9.1：墓碑必须优先处理。
        // 整月清空时云端留下的是 {deleted:true}，若走下面的 LWW 分支，
        // 这个墓碑会被当成「新数据」写进本地，「已删除」的月份就会在界面上复活。
        if (data.deleted) {
          if (d.ipSchedules[ym] && ((d.ipSchedules[ym].updatedAt || '') <= (data.updatedAt || ''))) {
            delete d.ipSchedules[ym];
            delete snap[rid];
            note(data.updatedBy);
          }
          return;
        }
        const local = d.ipSchedules[ym];
        const remoteTs = data.updatedAt || '';
        const localTs = (local && local.updatedAt) || '';
        // 整月粒度的 last-writer-wins
        if (remoteTs > localTs) {
          d.ipSchedules[ym] = data;
          snap[rid] = this._recStr(data);
          note(data.updatedBy);
        }
      }
      else if (rid === 'topics:main') {
        const remoteTs = (data && data.updatedAt) || '';
        d.topicsMeta = d.topicsMeta || {};
        const localTs = d.topicsMeta.updatedAt || '';
        if (remoteTs > localTs) {
          d.topics = Array.isArray(data.items) ? data.items : [];
          d.topicsMeta = { updatedAt: remoteTs, updatedBy: data.updatedBy || '' };
          snap[rid] = this._recStr(data);
          note(data.updatedBy);
        }
      }
      else if (rid.indexOf('ipcrew:') === 0) {
        const pid = rid.slice(7);
        d.ipCrew = (d.ipCrew && typeof d.ipCrew === 'object') ? d.ipCrew : {};
        const local = d.ipCrew[pid];
        const remoteTs = data.updatedAt || '';
        const localTs = (local && local.updatedAt) || '';
        if (remoteTs > localTs) {
          d.ipCrew[pid] = data;
          snap[rid] = this._recStr(data);
          note(data.updatedBy);
        }
      }
      else if (rid.indexOf('followups:') === 0) {
        const pid = rid.slice(10);
        d.followups = (d.followups && typeof d.followups === 'object') ? d.followups : {};
        const local = d.followups[pid];
        const remoteTs = data.updatedAt || '';
        const localTs = (local && local.updatedAt) || '';
        if (remoteTs > localTs) {
          d.followups[pid] = data;
          snap[rid] = this._recStr(data);
          note(data.updatedBy);
        }
      }
    });

    if (remoteCfg) {
      const localTs = (d.meta && d.meta.updatedAt) || '';
      const remoteTs = remoteCfg.updatedAt || '';
      if (remoteTs > localTs) {
        d.workflowDefaults = remoteCfg.workflowDefaults || {};
        d.cascadeHistory = remoteCfg.cascadeHistory || [];
        if (!d.meta) d.meta = {};
        d.meta.accessCode = remoteCfg.accessCode || '';
        if (Array.isArray(remoteCfg.scheduleWindows)) d.meta.scheduleWindows = remoteCfg.scheduleWindows;
        d.meta.updatedAt = remoteTs; d.meta.updatedBy = remoteCfg.updatedBy;
        snap['cfg:main'] = this._recStr(remoteCfg);
        note(remoteCfg.updatedBy);
      }
    }

    if (remoteHourly && typeof HourlySchedule !== 'undefined') {
      if (!HourlySchedule.state) HourlySchedule.load();
      const localTs = HourlySchedule.state.updatedAt || '';
      const remoteTs = remoteHourly.updatedAt || '';
      if (remoteTs > localTs) {
        HourlySchedule.state.containers = remoteHourly.containers || [];
        HourlySchedule.state.scheduledTasks = remoteHourly.scheduledTasks || [];
        HourlySchedule.state.updatedAt = remoteTs; HourlySchedule.state.updatedBy = remoteHourly.updatedBy;
        snap['hourly:state'] = this._recStr(remoteHourly);
        note(remoteHourly.updatedBy);
      }
    }

    if (changed) {
      Store.sortUsersAndProjects();
      Store.saveLocal();
      this._persistHourly();
      this._saveSnapshot();
      if (showToast) Utils.showToast(`☁️ 已同步 ${firstName} 的改动`, 'info');
    }
    return changed;
  },

  startPolling() {
    if (this.pollTimer) { clearInterval(this.pollTimer); this.pollTimer = null; }
    this.pollTimer = setInterval(() => this.pollOnce(), this.POLL_INTERVAL_MS);
  },

  async pollOnce() {
    if (!this.db) return;
    if (this.status !== 'online') this.setStatus('connecting');
    let rows;
    try { rows = await this.fetchAll(); }
    catch (e) { if (this.status === 'online') this.setStatus('connecting'); return; }
    this.setStatus('online');
    const changed = this._applyRemoteRows(rows, true);
    if (changed && this.onRemoteChange) this.onRemoteChange();
  },

  push() {
    if (!this.enabled || !this.db) return;
    clearTimeout(this.pushTimer);
    this.pushTimer = setTimeout(() => this.pushNow(), 500);
  },

  async pushNow() {
    if (!this.enabled || !this.db || !Store.data) return;
    // v3.8.17：没有团队口令就不写云端。
    // 空口令写入一定会被 RLS 拦下（42501），之前那句「云端写入失败」就是这么来的。
    if (!this.teamCode) { this.setStatus('offline'); return; }
    const rec = this._buildRecords();
    const snap = this._snapshot || {};
    const rows = [];
    const ts = this.now();
    const name = this.currentUserName();

    // 逐条对比：新增/变更 → 打 updatedAt 标记并上传（只上传真正变了的实体）
    Object.keys(rec).forEach(key => {
      const entity = rec[key];
      if (snap[key] !== this._recStr(entity)) {
        entity.updatedAt = ts;
        entity.updatedBy = name;
        rows.push({ id: key, data: entity, team_code: this.teamCode || null, updated_at: ts, updated_by: name, client_id: this.clientId });
        if (key === 'cfg:main') { Store.data.meta = Store.data.meta || {}; Store.data.meta.updatedAt = ts; Store.data.meta.updatedBy = name; }
        if (key === 'hourly:state' && typeof HourlySchedule !== 'undefined' && HourlySchedule.state) { HourlySchedule.state.updatedAt = ts; HourlySchedule.state.updatedBy = name; }
      }
    });
    // 被删除的实体 → 打墓碑，让队友端也删掉
    Object.keys(snap).forEach(key => {
      if (!(key in rec)) {
        rows.push({ id: key, data: { deleted: true, updatedAt: ts, updatedBy: name }, team_code: this.teamCode || null, updated_at: ts, updated_by: name, client_id: this.clientId });
      }
    });

    if (rows.length === 0) return;
    try {
      const { error } = await this.db.from(this.TABLE).upsert(rows, { onConflict: 'id' });
      if (error) {
        const dump = JSON.stringify(error, Object.getOwnPropertyNames(error), 2);
        throw new Error('UPSERT 400: ' + dump);
      }
      this._snapshot = this._buildSnapshot();
      this._saveSnapshot();
      Store.saveLocal();
      this._persistHourly();
      this.setStatus('online');
    } catch (e) {
      console.error('Cloud push error:', e);
      this.setStatus('offline');
      const dump = (() => {
        try { return JSON.stringify(e, Object.getOwnPropertyNames(e), 2); }
        catch (_) { return String(e); }
      })();
      Utils.showToast('云端写入失败：' + dump, 'warning', 9000);
    }
  },

  setStatus(s) {
    if (this.status === s) return;
    this.status = s;
    const el = document.getElementById('syncStatus');
    if (!el) return;
    const map = {
      online:     { icon: '☁️', text: '已同步', cls: 'sync-online' },
      connecting: { icon: '🔄', text: '同步中…', cls: 'sync-connecting' },
      offline:    { icon: '📴', text: '离线', cls: 'sync-offline' },
    };
    const m = map[s] || map.offline;
    el.className = 'sync-status ' + m.cls;
    el.innerHTML = `<span class="sync-dot"></span>${m.icon} ${m.text}`;
  },
};

/* ===== 数据存储层 ===== */
const Store = {
  STORAGE_KEY: 'teamflow_workspace_v1',
  data: null,

  load() {
    try {
      const raw = localStorage.getItem(this.STORAGE_KEY);
      if (raw) {
        this.data = JSON.parse(raw);
        this.sortUsersAndProjects();
        this.ensureScheduleWindows();
        this.ensureIpSchedules();
        this.ensureIpCrew();
        this.ensureTopics();
        if (this.applyProjectRenames()) this.saveLocal();
        return;
      }
    } catch (e) { console.error('Load error:', e); }
    this.initSeedData();
  },

  // 兜底：老数据没有 scheduleWindows 时自动按 users 前两位补一个
  ensureScheduleWindows() {
    if (!this.data.meta) this.data.meta = {};
    if (!Array.isArray(this.data.meta.scheduleWindows) || this.data.meta.scheduleWindows.length === 0) {
      const top2 = this.getUsers().slice(0, 2);
      const colors = ['#88B4D4', '#A998C9'];
      const icons = ['🌸', '🦋'];
      this.data.meta.scheduleWindows = top2.map((u, idx) => ({
        id: 'win_' + u.id,
        name: (u.name || '成员') + '日程',
        assignedUserId: u.id,
        color: colors[idx] || '#88B4D4',
        icon: icons[idx] || '👤',
        createdAt: new Date().toISOString(),
      }));
    }
  },
  /* ===== IP 视频发布排期表（按月存储，随 Store 一起云同步） =====
     结构：data.ipSchedules = { 'YYYY-MM': { updatedAt, updatedBy, days: { 'YYYY-MM-DD': [item] } } }
     每条 item = { id, name, status }                                          */
  ensureIpSchedules() {
    if (!this.data) return {};
    if (!this.data.ipSchedules || typeof this.data.ipSchedules !== 'object') {
      this.data.ipSchedules = {};
    }
    return this.data.ipSchedules;
  },

  // 取某个月的数据容器（不存在则惰性创建）
  getIpScheduleMonth(ym) {
    const all = this.ensureIpSchedules();
    if (!all[ym] || typeof all[ym] !== 'object') all[ym] = { days: {} };
    if (!all[ym].days || typeof all[ym].days !== 'object') all[ym].days = {};
    return all[ym];
  },

  // 取某天的条目数组（只读，不惰性创建月份对象——否则月历首尾补位会产生大量空月份残留）
  getIpScheduleDay(dateStr) {
    const all = this.ensureIpSchedules();
    const m = all[dateStr.slice(0, 7)];
    if (!m || !m.days) return [];
    return m.days[dateStr] || [];
  },

  /* ===== 相关人员的角色配置（按项目，手动指定） =====
     结构：data.ipCrew = { 'p1': { updatedAt, updatedBy, members: [{ userId, role }] } }
     只存「谁 + 角色」，姓名头像仍从 users 实时读取，改名换头像会自动跟随 */
  /* ===== 选题库（v3.8.10） =====
     结构：data.topics = [{ id, title, url, source, shots:[文件名], analysis, progress, createdAt, updatedAt }]
     整库按一个实体同步，选题条目本身手动维护，不与剧集/排期联动 */
  ensureTopics() {
    if (!this.data) return [];
    if (!Array.isArray(this.data.topics)) this.data.topics = [];
    return this.data.topics;
  },

  getTopics() {
    return this.ensureTopics();
  },

  addTopic(topic) {
    const list = this.ensureTopics();
    const now = Date.now();
    const item = Object.assign({
      id: 'tp_' + now + '_' + Math.random().toString(36).slice(2, 6),
      title: '',
      url: '',
      source: '',
      shots: [],
      analysis: '',
      progress: '',
      createdAt: now,
      updatedAt: now,
    }, topic || {});
    list.push(item);
    return item;
  },

  updateTopic(id, patch) {
    const list = this.ensureTopics();
    const idx = list.findIndex(t => t.id === id);
    if (idx < 0) return null;
    list[idx] = Object.assign({}, list[idx], patch, { updatedAt: Date.now() });
    return list[idx];
  },

  deleteTopic(id) {
    const list = this.ensureTopics();
    const idx = list.findIndex(t => t.id === id);
    if (idx < 0) return false;
    list.splice(idx, 1);
    return true;
  },

  ensureIpCrew() {
    if (!this.data) return {};
    if (!this.data.ipCrew || typeof this.data.ipCrew !== 'object') this.data.ipCrew = {};
    return this.data.ipCrew;
  },
  getIpCrew(projectId) {
    const all = this.ensureIpCrew();
    const m = all[projectId];
    return (m && Array.isArray(m.members)) ? m.members : [];
  },
  setIpCrew(projectId, members) {
    const all = this.ensureIpCrew();
    const u = this.getCurrentUser() || {};
    all[projectId] = {
      members: (members || []).filter(x => x && x.userId),
      updatedAt: new Date().toISOString(),
      updatedBy: u.name || '未知',
    };
    this.save();
  },

  /* ===== 跟进重要事宜（v3.10.0） =====
     把「需要强调、需要拉人跟上」的事集中到一处，跨剧集一眼看全。
     手动录入：自己写标题 / 备注 / 跟进人 / 截止日 / 重要度。
     关联剧集任务：从某个剧集里挑一个具体任务拉进来，面板实时显示该任务当前状态。
     结构：data.followups = { '<pid>': { updatedAt, updatedBy, items: [...] } }
     item = { id, title, note, ownerId, due, level, done, source, createdAt, updatedAt }
     source = null（手动） | { episodeId, taskId, episodeName, taskName }（关联） */
  ensureFollowUps() {
    if (!this.data) return {};
    if (!this.data.followups || typeof this.data.followups !== 'object') this.data.followups = {};
    return this.data.followups;
  },
  getFollowUps(projectId) {
    const all = this.ensureFollowUps();
    const b = all[projectId];
    return (b && Array.isArray(b.items)) ? b.items : [];
  },
  // 取桶并打时间戳（每次增删改都要刷新，否则云同步的 LWW 认不出谁更新）
  _touchFollowUps(projectId) {
    const all = this.ensureFollowUps();
    let b = all[projectId];
    if (!b || typeof b !== 'object') b = all[projectId] = { items: [] };
    if (!Array.isArray(b.items)) b.items = [];
    const u = this.getCurrentUser() || {};
    b.updatedAt = new Date().toISOString();
    b.updatedBy = u.name || '未知';
    return b;
  },
  addFollowUp(projectId, patch) {
    const b = this._touchFollowUps(projectId);
    const now = Date.now();
    const item = Object.assign({
      title: '', note: '', ownerId: '', due: '', level: 'normal', done: false,
      source: null, createdAt: now, updatedAt: now,
    }, patch || {});
    item.id = 'fu_' + now + '_' + Math.random().toString(36).slice(2, 6);
    b.items.push(item);
    this.save();
    return item;
  },
  updateFollowUp(projectId, id, patch) {
    const b = this._touchFollowUps(projectId);
    const idx = b.items.findIndex(x => x.id === id);
    if (idx < 0) return null;
    b.items[idx] = Object.assign({}, b.items[idx], patch || {}, { updatedAt: Date.now() });
    this.save();
    return b.items[idx];
  },
  deleteFollowUp(projectId, id) {
    const b = this._touchFollowUps(projectId);
    const before = b.items.length;
    b.items = b.items.filter(x => x.id !== id);
    this.save();
    return b.items.length !== before;
  },

  getScheduleWindows() {
    this.ensureScheduleWindows();
    return this.data.meta.scheduleWindows;
  },
  getScheduleWindow(id) {
    this.ensureScheduleWindows();
    return this.data.meta.scheduleWindows.find(w => w.id === id);
  },
  getDefaultScheduleWindowId() {
    const list = this.getScheduleWindows();
    if (list.length === 0) return null;
    // 若当前 currentUser 有匹配窗口，优先用它
    const match = list.find(w => w.assignedUserId === this.data.currentUser);
    return (match || list[0]).id;
  },
  addScheduleWindow(name, assignedUserId) {
    this.ensureScheduleWindows();
    const maxNum = this.data.meta.scheduleWindows.reduce(
      (m, w) => Math.max(m, parseInt(String(w.id || '').replace(/\D/g, ''), 10) || 0), 0);
    const user = assignedUserId ? this.getUser(assignedUserId) : null;
    const win = {
      id: 'win_' + (maxNum + 1),
      name: (name || (user ? user.name + '日程' : '新日程')),
      assignedUserId: assignedUserId || '',
      color: '#7BB3E0',
      icon: '📅',
      createdAt: new Date().toISOString(),
    };
    this.data.meta.scheduleWindows.push(win);
    this.sortUsersAndProjects();
    this.save();
    return win;
  },
  removeScheduleWindow(id) {
    if (!this.data.meta || !Array.isArray(this.data.meta.scheduleWindows)) return false;
    if (this.data.meta.scheduleWindows.length <= 1) return false;  // 至少保留一个
    this.data.meta.scheduleWindows = this.data.meta.scheduleWindows.filter(w => w.id !== id);
    this.save();
    return true;
  },
  renameScheduleWindow(id, name) {
    const w = this.getScheduleWindow(id);
    if (!w) return;
    w.name = String(name || '').slice(0, 20) || w.name;
    this.save();
  },

  // 只写本地（云端同步、离线缓存共用）
  saveLocal() {
    try {
      localStorage.setItem(this.STORAGE_KEY, JSON.stringify(this.data));
    } catch (e) { console.error('Save error:', e); }
  },

  // 双写：本地 + 云端（云端失败不影响本地）
  save() {
    this.saveLocal();
    CloudSync.push();
  },

  reset() {
    localStorage.removeItem(this.STORAGE_KEY);
    this.initSeedData();
  },

  // 获取数据
  getUsers() { return this.data.users; },
  getProjects() { return this.data.projects; },
  getEpisodes(projectId) {
    return projectId ? this.data.episodes.filter(e => e.projectId === projectId) : this.data.episodes;
  },
  getEpisode(id) { return this.data.episodes.find(e => e.id === id); },
  getTasks(episodeId) {
    return episodeId ? this.data.tasks.filter(t => t.episodeId === episodeId) : this.data.tasks;
  },
  getTask(id) { return this.data.tasks.find(t => t.id === id); },
  getProject(id) { return this.data.projects.find(p => p.id === id); },
  getUser(id) { return this.data.users.find(u => u.id === id); },
  getCurrentUser() { return this.getUser(this.data.currentUser); },
  setCurrentUser(id) { this.data.currentUser = id; this.saveLocal(); },
  // 改用户信息：name / role / avatar。id 不允许改（currentUser 依此定位）。
  updateUser(id, patch) {
    const u = this.getUser(id);
    if (!u) return;
    if (patch.name !== undefined) u.name = String(patch.name).slice(0, 20) || u.name;
    if (patch.role !== undefined) u.role = String(patch.role).slice(0, 20) || u.role;
    if (patch.avatar !== undefined) u.avatar = String(patch.avatar).slice(0, 4) || u.avatar;
    this.save();
  },
  // 按 id 数字排序成员与项目（保证「个人日程」取前两位时稳定，不因云端返回顺序错乱而串位）
  sortUsersAndProjects() {
    const byIdNum = (a, b) => {
      const na = parseInt(String(a.id || '').replace(/\D/g, ''), 10) || 0;
      const nb = parseInt(String(b.id || '').replace(/\D/g, ''), 10) || 0;
      return na - nb;
    };
    if (Array.isArray(this.data.users)) this.data.users.sort(byIdNum);
    if (Array.isArray(this.data.projects)) this.data.projects.sort(byIdNum);
  },
  // 新增成员：自动分配下一个可用 id（uN）
  addUser() {
    const maxNum = this.data.users.reduce((m, u) => Math.max(m, parseInt(String(u.id || '').replace(/\D/g, ''), 10) || 0), 0);
    const u = { id: 'u' + (maxNum + 1), name: '新成员', role: '成员', avatar: '👤' };
    this.data.users.push(u);
    this.save();
    return u;
  },
  // 删除成员：清掉本人 + 任务分配里的引用；至少保留一位。返回是否成功
  removeUser(id) {
    if (this.data.users.length <= 1) return false;
    this.data.users = this.data.users.filter(u => u.id !== id);
    this.data.tasks.forEach(t => {
      if (Array.isArray(t.assigneeIds)) t.assigneeIds = t.assigneeIds.filter(a => a !== id);
      if (t.assigneeId === id) t.assigneeId = null;
    });
    if (this.data.currentUser === id) this.data.currentUser = this.data.users[0].id;
    this.save();
    return true;
  },
  // 改项目信息：name / description / color。id 不允许改（工作流模板依此定位）。
  updateProject(id, patch) {
    const p = this.getProject(id);
    if (!p) return;
    if (patch.name !== undefined) p.name = String(patch.name).slice(0, 30) || p.name;
    if (patch.description !== undefined) p.description = String(patch.description).slice(0, 40);
    if (patch.color !== undefined) p.color = String(patch.color);
    this.save();
  },
  // 幂等改名迁移：把旧默认名（视频项目A/B）统一改成新名（小福馨IP/涛哥IP）。
  // 只对「仍叫旧默认名」的项目生效，用户手动改过的名字不会被覆盖。返回是否有改动。
  applyProjectRenames() {
    let changed = false;
    const rename = (id, from, to) => {
      const p = this.getProject(id);
      if (p && p.name === from) { p.name = to; changed = true; }
    };
    rename('p1', '视频项目A', '小福馨IP');
    rename('p2', '视频项目B', '涛哥IP');
    return changed;
  },
  // 兼容老的单 assigneeId 字段，新数据优先读 assigneeIds 数组
  getTaskAssigneeIds(task) {
    if (!task) return [];
    if (Array.isArray(task.assigneeIds) && task.assigneeIds.length) return task.assigneeIds;
    if (task.assigneeId) return [task.assigneeId];
    return [];
  },

  // 取项目对应工作流模板
  getWorkflow(projectId) {
    if (projectId === 'p1') return WORKFLOW_IP;
    if (projectId === 'p2') return WORKFLOW_INCUBATE;
    return [];
  },

  // 添加剧集（自动生成任务模板，dayOffset 决定每天落在第几天）
  addEpisode(projectId, name, startDateStr) {
    const workflow = this.getWorkflow(projectId);
    const anchorDate = startDateStr || Utils.formatDate(new Date());
    const episode = this.createEpisodeShell(projectId, name, anchorDate, workflow);
    this.createTasksFromWorkflow(episode, workflow, anchorDate, 'todo');
    this.save();
    return episode;
  },

  // 创建剧集壳（含 anchorDate 和 defaultAssignees 覆写）
  createEpisodeShell(projectId, name, anchorDate, workflow) {
    // 复制工作流级默认负责人作为剧集级覆写的初始值
    // 这样每剧集仍可独立微调，不影响其他剧集
    const wfDefaults = this.getWorkflowDefaults(projectId);
    const defaultAssignees = {};
    workflow.forEach(t => {
      defaultAssignees[t.step] = [...(wfDefaults[t.step] || [t.assigneeId])];
    });
    const episode = {
      id: Utils.uid(),
      projectId,
      name,
      progress: 0,
      status: 'planning',
      anchorDate,
      defaultAssignees,
      createdAt: new Date().toISOString(),
    };
    this.data.episodes.push(episode);
    return episode;
  },

  // 按工作流模板生成任务（每个 step 落在 anchorDate + (dayOffset-1)）
  createTasksFromWorkflow(episode, workflow, anchorDate, status) {
    const baseDate = Utils.parseDate(anchorDate);
    const epDefaults = (episode && episode.defaultAssignees) || {};
    const wfDefaults = this.getWorkflowDefaults(episode.projectId);
    workflow.forEach(tmpl => {
      const offsetDays = (tmpl.dayOffset || 1) - 1;
      const taskStart = Utils.addDays(baseDate, offsetDays);
      // 取有效默认负责人（剧集覆写 > 工作流默认 > 模板）
      const eff = (epDefaults[tmpl.step] && epDefaults[tmpl.step].length)
        ? epDefaults[tmpl.step]
        : ((wfDefaults[tmpl.step] && wfDefaults[tmpl.step].length)
            ? wfDefaults[tmpl.step]
            : [tmpl.assigneeId]);
      const task = {
        id: Utils.uid(),
        episodeId: episode.id,
        projectId: episode.projectId,
        step: tmpl.step,
        name: tmpl.name,
        assigneeId: eff[0], // 主负责人取第一个，多人在 assigneeIds
        assigneeIds: [...eff], // 完整多人列表（兼容旧字段）
        startDate: Utils.formatDate(taskStart),
        endDate: Utils.formatDate(taskStart),
        timeOfDay: tmpl.timeOfDay || 'morning',
        duration: tmpl.timeOfDay || 'morning',
        status,
        isParallel: !!tmpl.isParallel,
        dependsOn: [...(tmpl.dependsOn || [])],
      };
      this.data.tasks.push(task);
    });
  },

  // 添加自定义任务（写书项目）
  addCustomTask(episodeId, projectId, name, assigneeId, startDate, endDate, timeOfDay = 'morning') {
    const task = {
      id: Utils.uid(),
      episodeId,
      projectId,
      step: this.data.tasks.filter(t => t.episodeId === episodeId).length + 1,
      name,
      assigneeId,
      startDate,
      endDate,
      timeOfDay,
      duration: timeOfDay, // 兼容旧字段
      status: 'todo',
      isParallel: false,
      dependsOn: [],
    };
    this.data.tasks.push(task);
    this.save();
    return task;
  },

  // 添加写书章节
  addBookChapter(name, startDate) {
    const episode = {
      id: Utils.uid(),
      projectId: 'p3',
      name,
      progress: 0,
      status: 'planning',
      createdAt: new Date().toISOString(),
    };
    this.data.episodes.push(episode);
    this.save();
    return episode;
  },

  // 更新任务
  updateTask(id, updates) {
    const task = this.getTask(id);
    if (!task) return null;
    Object.assign(task, updates);
    this.updateEpisodeProgress(task.episodeId);
    this.save();
    return task;
  },

  // 更新任务日期并自动向后延展：修改任务 T 后，所有 step>T 且 status!='done' 的任务按相同天数延展
  updateTaskAndCascade(taskId, updates) {
    const task = this.getTask(taskId);
    if (!task) return null;
    const beforeStart = task.startDate;
    Object.assign(task, updates);
    this.updateEpisodeProgress(task.episodeId);
    this.cascadeEpisodeDates(task.episodeId, taskId, beforeStart);
    this.save();
    return task;
  },

  // 级联：把 fromTask 之后的未完成任务按 delta 天延展
  cascadeEpisodeDates(episodeId, fromTaskId, beforeStart) {
    const episode = this.getEpisode(episodeId);
    if (!episode) return;
    const workflow = this.getWorkflow(episode.projectId);
    const fromTask = this.getTask(fromTaskId);
    if (!fromTask) return;
    if (!beforeStart) beforeStart = fromTask.startDate;
    const tmpl = workflow.find(w => w.step === fromTask.step);
    if (!tmpl || !episode.anchorDate) {
      // 没找到模板（如写书任务） → 不级联
      return;
    }
    // 计划开始日 = anchorDate + (dayOffset-1)
    const expectedStart = Utils.formatDate(Utils.addDays(Utils.parseDate(episode.anchorDate), (tmpl.dayOffset || 1) - 1));
    const delta = Utils.diffDays(fromTask.startDate, expectedStart);
    if (delta === 0) return;
    // 更新锚定日（这样后续再次修改仍以新锚定日为基准）
    if (tmpl.dayOffset === 1) {
      episode.anchorDate = fromTask.startDate;
    }
    // 后续未完成任务：endDate / startDate 同时延展 delta 天
    this.data.tasks.forEach(t => {
      if (t.episodeId !== episodeId) return;
      if (t.id === fromTaskId) return;
      if (t.step <= fromTask.step) return;
      if (t.status === 'done') return;
      const ws = t.endDate ? Utils.diffDays(t.endDate, t.startDate) : 0;
      const newStart = Utils.formatDate(Utils.addDays(Utils.parseDate(t.startDate), delta));
      const newEnd = Utils.formatDate(Utils.addDays(Utils.parseDate(newStart), ws));
      t.startDate = newStart;
      t.endDate = newEnd;
    });
  },

  // === 工作流级默认负责人（按业务线共享，新建剧集沿用） ===
  getWorkflowDefaults(projectId) {
    if (!this.data.workflowDefaults) this.data.workflowDefaults = {};
    if (!this.data.workflowDefaults[projectId]) this.data.workflowDefaults[projectId] = {};
    return this.data.workflowDefaults[projectId];
  },

  // 读取某 step 的有效默认负责人：剧集级覆写 > 工作流级默认 > 工作流模板
  getEffectiveDefaultAssignee(episodeId, step) {
    const episode = this.getEpisode(episodeId);
    if (!episode) return null;
    if (episode.defaultAssignees && episode.defaultAssignees[step]) {
      return episode.defaultAssignees[step];
    }
    const wf = this.getWorkflowDefaults(episode.projectId);
    if (wf[step]) return wf[step];
    const tmpl = this.getWorkflow(episode.projectId).find(t => t.step === step);
    return tmpl ? [tmpl.assigneeId] : [];
  },

  // 写入工作流级默认负责人；step → [userId, ...]
  // 已有剧集的 defaultAssignees 已存在的覆写值会被保留；未改过的（即等于旧工作流模板）会被一起更新
  setWorkflowDefaultAssignee(projectId, step, assigneeIds, oldTemplateIds) {
    const wf = this.getWorkflowDefaults(projectId);
    wf[step] = [...assigneeIds];
    this.data.episodes.forEach(ep => {
      if (ep.projectId !== projectId) return;
      if (!ep.defaultAssignees) ep.defaultAssignees = {};
      const prev = ep.defaultAssignees[step];
      // 如果之前是空 / 与模板相同 / 与当前工作流默认值相同，认为没改过 → 同步更新
      const prevIds = prev || [];
      const isUnchanged = !prevIds.length
        || (oldTemplateIds && JSON.stringify(prevIds) === JSON.stringify(oldTemplateIds))
        || JSON.stringify(prevIds) === JSON.stringify(wf[step] || []);
      if (isUnchanged) {
        ep.defaultAssignees[step] = [...assigneeIds];
      }
    });
    this.save();
  },

  // 删除任务
  deleteTask(id) {
    const idx = this.data.tasks.findIndex(t => t.id === id);
    if (idx === -1) return;
    const task = this.data.tasks[idx];
    this.data.tasks.splice(idx, 1);
    // 移除其他任务对此任务的依赖
    this.data.tasks.forEach(t => {
      t.dependsOn = t.dependsOn.filter(d => d !== task.step || t.episodeId !== task.episodeId);
    });
    this.updateEpisodeProgress(task.episodeId);
    this.save();
  },

  // 删除剧集
  deleteEpisode(id) {
    const idx = this.data.episodes.findIndex(e => e.id === id);
    if (idx === -1) return;
    this.data.episodes.splice(idx, 1);
    this.data.tasks = this.data.tasks.filter(t => t.episodeId !== id);
    this.save();
  },

  // 标记剧集为已完成
  completeEpisode(id) {
    const episode = this.data.episodes.find(e => e.id === id);
    if (!episode) return;
    episode.status = 'done';
    episode.progress = 100;
    episode.completedAt = new Date().toISOString();
    // 把该剧集所有未完成任务也标记为完成
    this.data.tasks.forEach(t => {
      if (t.episodeId === id && t.status !== 'done') {
        t.status = 'done';
      }
    });
    this.save();
  },

  // 取消完成（重新激活剧集）
  uncompleteEpisode(id) {
    const episode = this.data.episodes.find(e => e.id === id);
    if (!episode) return;
    episode.status = 'in_progress';
    episode.progress = 50;
    episode.completedAt = null;
    this.save();
  },

  // 更新剧集进度
  updateEpisodeProgress(episodeId) {
    const tasks = this.getTasks(episodeId);
    if (tasks.length === 0) return;
    const doneCount = tasks.filter(t => t.status === 'done').length;
    const episode = this.getEpisode(episodeId);
    if (!episode) return;
    episode.progress = Math.round((doneCount / tasks.length) * 100);
    if (episode.progress === 100) episode.status = 'done';
    else if (episode.progress > 0) episode.status = 'in_progress';
    else episode.status = 'planning';
  },

  // 更新剧集名称
  updateEpisodeName(id, name) {
    const episode = this.data.episodes.find(e => e.id === id);
    if (!episode) return;
    const newName = (name || '').trim();
    if (!newName || newName === episode.name) return;
    episode.name = newName;
    this.save();
  },

  // 解析工期字符串为天数
  parseDuration(duration) {
    if (!duration) return 1;
    if (duration.includes('半天')) return 1;
    const match = duration.match(/(\d+)\s*~?\s*(\d+)?\s*天/);
    if (match) {
      if (match[2]) return parseInt(match[2]); // 取上限: "1~2天" -> 2
      return parseInt(match[1]);
    }
    return 1;
  },

  // 获取用户名
  getAssigneeName(task) {
    const user = this.getUser(task.assigneeId);
    return user ? user.name : '未分配';
  },

  /* ===== 初始化种子数据 ===== */
  initSeedData() {
    this.data = {
      users: [
        { id: 'u1', name: '小福馨', role: '负责人', avatar: '🌸' },
        { id: 'u2', name: 'Echo', role: '成员', avatar: '🦋' },
        { id: 'u3', name: 'Annie', role: '成员', avatar: '🌷' },
        { id: 'u4', name: '小张', role: '成员', avatar: '🌿' },
        { id: 'u5', name: '小林', role: '外部协作', avatar: '🎬' },
        { id: 'u6', name: '阿伟', role: '外部协作', avatar: '🎥' },
        { id: 'u7', name: '小王', role: '外部协作', avatar: '📷' },
        { id: 'u8', name: '导演', role: '合作方', avatar: '🎞️' },
      ],
      projects: [
        { id: 'p1', name: '小福馨IP', color: '#E8929F', description: '短视频 / 内容创作主线', type: 'video' },
        { id: 'p2', name: '涛哥IP', color: '#7EC4A8', description: '孵化 / 合作账号内容', type: 'video' },
        { id: 'p3', name: '图书项目', color: '#E5C088', description: '书籍撰写项目', type: 'book' },
      ],
      episodes: [],
      tasks: [],
      currentUser: 'u1',
      cascadeHistory: [],
      ipSchedules: {},
      ipCrew: {},
      followups: {},
      topics: [],
      meta: {
        scheduleWindows: [
          { id: 'win_u1', name: '小福馨日程', assignedUserId: 'u1', color: '#88B4D4', icon: '🌸', createdAt: new Date().toISOString() },
          { id: 'win_u2', name: 'Echo日程',   assignedUserId: 'u2', color: '#A998C9', icon: '🦋', createdAt: new Date().toISOString() },
        ],
      },
    };

    // 生成种子数据
    this.seedEpisodes();
    this.save();
  },

  seedEpisodes() {
    // 一个演示剧集：从今天开始排期，展示工作流模板效果（可在页面中删除）
    this.createSeedEpisode('p1', '示例剧集（可删除）', Utils.formatDate(new Date()), 'progress');
  },

  createSeedEpisode(projectId, name, startDateStr, progressStatus) {
    const workflow = this.getWorkflow(projectId);
    const episode = this.createEpisodeShell(projectId, name, startDateStr, workflow);

    // 根据 progressStatus 给每个 step 设定初始状态
    workflow.forEach((tmpl, idx) => {
      let status = 'todo';
      if (progressStatus === 'done') status = 'done';
      else if (progressStatus === 'progress') {
        const doneCutoff = Math.floor(workflow.length * 0.6);
        if (idx < doneCutoff) status = 'done';
        else if (idx === doneCutoff) status = 'progress';
      }
      // 创建任务并按 dayOffset 计算日期
      const baseDate = Utils.parseDate(startDateStr);
      const taskStart = Utils.addDays(baseDate, (tmpl.dayOffset || 1) - 1);
      this.data.tasks.push({
        id: Utils.uid(),
        episodeId: episode.id,
        projectId,
        step: tmpl.step,
        name: tmpl.name,
        assigneeId: tmpl.assigneeId,
        startDate: Utils.formatDate(taskStart),
        endDate: Utils.formatDate(taskStart),
        timeOfDay: tmpl.timeOfDay || 'morning',
        duration: tmpl.timeOfDay || 'morning',
        status,
        isParallel: !!tmpl.isParallel,
        dependsOn: [...(tmpl.dependsOn || [])],
      });
    });

    this.updateEpisodeProgress(episode.id);
  },

  seedBookChapter(name, startDateStr, endDateStr, status) {
    const episode = {
      id: Utils.uid(),
      projectId: 'p3',
      name,
      progress: status === 'done' ? 100 : status === 'progress' ? 50 : 0,
      status: status === 'done' ? 'done' : status === 'progress' ? 'in_progress' : 'planning',
      createdAt: new Date().toISOString(),
    };
    this.data.episodes.push(episode);

    const start = Utils.parseDate(startDateStr);
    const end = Utils.parseDate(endDateStr);
    const totalDays = Utils.diffDays(endDateStr, startDateStr);
    const editDays = Math.min(10, Math.floor(totalDays * 0.6));
    const editStart = Utils.addDays(end, -editDays);
    const draftEnd = Utils.addDays(editStart, -1);

    // 任务1：初稿撰写
    this.data.tasks.push({
      id: Utils.uid(),
      episodeId: episode.id,
      projectId: 'p3',
      step: 1,
      name: '初稿撰写',
      assigneeId: 'u1',
      startDate: startDateStr,
      endDate: Utils.formatDate(draftEnd),
      timeOfDay: 'all-day',
      duration: 'all-day',
      status: 'done',
      isParallel: false,
      dependsOn: [],
    });

    // 任务2：根据编辑意见修改
    this.data.tasks.push({
      id: Utils.uid(),
      episodeId: episode.id,
      projectId: 'p3',
      step: 2,
      name: '根据编辑意见修改',
      assigneeId: 'u1',
      startDate: Utils.formatDate(editStart),
      endDate: endDateStr,
      timeOfDay: 'all-day',
      duration: 'all-day',
      status: status === 'done' ? 'done' : status === 'progress' ? 'progress' : 'todo',
      isParallel: false,
      dependsOn: [1],
    });

    // 任务3：提交终稿（未完成的章节才有）
    if (status !== 'done') {
      this.data.tasks.push({
        id: Utils.uid(),
        episodeId: episode.id,
        projectId: 'p3',
        step: 3,
        name: '提交终稿',
        assigneeId: 'u1',
        startDate: Utils.formatDate(Utils.addDays(end, 1)),
        endDate: Utils.formatDate(Utils.addDays(end, 1)),
        timeOfDay: 'morning',
        duration: 'morning',
        status: 'todo',
        isParallel: false,
        dependsOn: [2],
      });
    }
  },
};

/* ===== 级联变更检测 ===== */
const Cascade = {
  /**
   * 检测任务时间变更引发的级联影响
   * @param {Object} task - 被修改的任务
   * @param {string} newStart - 新开始日期
   * @param {string} newEnd - 新结束日期
   * @returns {Object} { changes: [...], conflicts: [...] }
   */
  detectChanges(task, newStart, newEnd) {
    const allTasks = Store.getTasks();
    const changes = [];
    const visited = new Set();

    // 计算偏移量
    const oldStart = Utils.parseDate(task.startDate);
    const newStartDate = Utils.parseDate(newStart);
    const delta = Math.round((newStartDate - oldStart) / (1000 * 60 * 60 * 24));

    if (delta === 0 && newEnd === task.endDate) {
      return { changes: [], conflicts: [] };
    }

    // 递归查找依赖任务
    const findDependentTasks = (currentTask, currentDelta) => {
      if (visited.has(currentTask.id)) return;
      visited.add(currentTask.id);

      // 找出直接依赖当前任务的后续任务
      const dependents = allTasks.filter(t =>
        t.episodeId === currentTask.episodeId &&
        t.id !== currentTask.id &&
        (
          // 显式依赖
          t.dependsOn.includes(currentTask.step) ||
          // 隐式依赖：同剧集后续步骤且非并行
          (t.step > currentTask.step && !t.isParallel && !currentTask.isParallel)
        )
      );

      for (const depTask of dependents) {
        if (visited.has(depTask.id)) continue;

        const oldDepStart = depTask.startDate;
        const oldDepEnd = depTask.endDate;
        const newDepStart = Utils.formatDate(Utils.addDays(Utils.parseDate(oldDepStart), currentDelta));
        const newDepEnd = Utils.formatDate(Utils.addDays(Utils.parseDate(oldDepEnd), currentDelta));

        changes.push({
          taskId: depTask.id,
          taskName: depTask.name,
          episodeId: depTask.episodeId,
          projectId: depTask.projectId,
          oldStart: oldDepStart,
          newStart: newDepStart,
          oldEnd: oldDepEnd,
          newEnd: newDepEnd,
          delta: currentDelta,
        });

        // 递归检测更深层依赖
        findDependentTasks(depTask, currentDelta);
      }
    };

    findDependentTasks(task, delta);

    // 检测跨项目冲突
    const conflicts = this.detectCrossProjectConflicts(task, newStart, newEnd, changes);

    return { changes, conflicts };
  },

  // 检测跨项目冲突
  detectCrossProjectConflicts(task, newStart, newEnd, changes) {
    const conflicts = [];
    const allTasks = Store.getTasks();
    const assigneeId = task.assigneeId;

    // 收集所有受影响任务的新日期（包括被修改的任务本身）
    const affectedTasks = [
      { taskId: task.id, taskName: task.name, newStart, newEnd, projectId: task.projectId, assigneeId },
      ...changes.map(c => ({
        taskId: c.taskId,
        taskName: c.taskName,
        newStart: c.newStart,
        newEnd: c.newEnd,
        projectId: c.projectId,
        assigneeId: Store.getTask(c.taskId)?.assigneeId,
      })),
    ];

    // 检查每个受影响任务是否与其他项目的任务冲突
    for (const affected of affectedTasks) {
      const overlapIds = new Set(Store.getTaskAssigneeIds({ assigneeId: affected.assigneeId }));
      // 构造时段感知的伪任务对象（时段沿用原任务）
      const srcTask = allTasks.find(t => t.id === affected.taskId) || task;
      const pseudo = {
        startDate: affected.newStart,
        endDate: affected.newEnd,
        timeOfDay: srcTask?.timeOfDay,
        duration: srcTask?.duration,
      };
      const overlapping = allTasks.filter(t =>
        t.id !== affected.taskId &&
        t.projectId !== affected.projectId &&
        Store.getTaskAssigneeIds(t).some(id => overlapIds.has(id)) &&
        Utils.tasksTimeConflict(pseudo, t)
      );

      for (const other of overlapping) {
        conflicts.push({
          task1: affected.taskName,
          task2: other.name,
          assignee: Store.getUser(affected.assigneeId)?.name || '',
          date: affected.newStart,
        });
      }
    }

    return conflicts;
  },

  // 应用级联变更
  applyChanges(changes) {
    for (const change of changes) {
      Store.updateTask(change.taskId, {
        startDate: change.newStart,
        endDate: change.newEnd,
      });
    }
    // 记录到历史
    Store.data.cascadeHistory.push({
      id: Utils.uid(),
      changes: [...changes],
      createdAt: new Date().toISOString(),
      status: 'confirmed',
    });
    Store.save();
  },
};

/* ===== 冲突检测系统 ===== */
const Conflict = {
  // 检测所有冲突
  detectAll() {
    const tasks = Store.getTasks().filter(t => t.status !== 'done');
    const conflicts = [];

    for (let i = 0; i < tasks.length; i++) {
      for (let j = i + 1; j < tasks.length; j++) {
        const t1 = tasks[i];
        const t2 = tasks[j];
        // 同负责人 + 时间重叠 = 冲突（兼容多选：取交集）
        const ids1 = new Set(Store.getTaskAssigneeIds(t1));
        const ids2 = new Set(Store.getTaskAssigneeIds(t2));
        const common = [...ids1].some(id => ids2.has(id));
        if (common && Utils.tasksTimeConflict(t1, t2)) {
          conflicts.push({
            task1: t1,
            task2: t2,
            assignee: Store.getUser(t1.assigneeId),
            type: t1.projectId !== t2.projectId ? 'cross_project' : 'time',
          });
        }
      }
    }

    return conflicts;
  },

  // 检测单个任务的冲突
  getConflictsForTask(taskId) {
    const task = Store.getTask(taskId);
    if (!task) return [];
    const allTasks = Store.getTasks().filter(t => t.id !== taskId && t.status !== 'done');
    const taskAssigneeIds = Store.getTaskAssigneeIds(task);
    return allTasks
      .filter(t => Store.getTaskAssigneeIds(t).some(id => taskAssigneeIds.includes(id)) && Utils.tasksTimeConflict(task, t))
      .map(t => ({ task1: task, task2: t, assignee: Store.getUser(task.assigneeId) }));
  },

  // 获取冲突任务ID集合
  getConflictTaskIds() {
    const conflicts = this.detectAll();
    const ids = new Set();
    conflicts.forEach(c => { ids.add(c.task1.id); ids.add(c.task2.id); });
    return ids;
  },
};

/* ===== 视图渲染层 ===== */
/* ============================================================
   小福馨IP · 视频发布排期表（v3.8.5 新增）
   ------------------------------------------------------------
   · 纯手动填写，不与剧集/任务/日程做任何联动
   · 月历形态：行=周，列=周一~周日；每格 = 日期 + 若干条视频
   · 每条视频 = 名称 + 状态（待拍摄 / 剪辑中 / 待发布 / 已发布）
   · 数据存在 Store.data.ipSchedules，由 CloudSync 按
     'ipschedule:YYYY-MM' 逐月同步，天然具备本地持久化与团队共享
   · 同一天可排多条；不同月份互不覆盖（冲突粒度 = 单月）
   ============================================================ */
const IpScheduleBoard = {
  STATUS_LIST: [
    { key: 'todo',    label: '待拍摄' },
    { key: 'editing', label: '剪辑中' },
    { key: 'nocover', label: '缺封面' },
    { key: 'ready',   label: '待发布' },
    { key: 'done',    label: '已发布' },
  ],
  WEEK_LABELS: ['周一', '周二', '周三', '周四', '周五', '周六', '周日'],

  _viewYM: null,    // 当前查看月份 'YYYY-MM'；null = 跟随真实当月
  _editing: null,   // { date: 'YYYY-MM-DD', id: null|string }，id=null 表示新增

  /* ---------- 基础工具 ---------- */
  pad2(n) { return String(n).padStart(2, '0'); },
  dateStr(d) {
    return d.getFullYear() + '-' + this.pad2(d.getMonth() + 1) + '-' + this.pad2(d.getDate());
  },
  todayStr() { return this.dateStr(new Date()); },
  statusOf(key) {
    return this.STATUS_LIST.find(s => s.key === key) || this.STATUS_LIST[0];
  },
  viewYM() {
    return this._viewYM || this.todayStr().slice(0, 7);
  },

  // 排期表归属的业务线：小福馨IP（兼容项目被改名的情况，按 id 兜底）
  isOwnerProject(project) {
    return !!project && (project.id === 'p1' || project.name === '小福馨IP');
  },

  /* ---------- 月份切换 ---------- */
  shiftMonth(delta) {
    const parts = this.viewYM().split('-');
    const base = new Date(Number(parts[0]), Number(parts[1]) - 1 + delta, 1);
    this._viewYM = base.getFullYear() + '-' + this.pad2(base.getMonth() + 1);
    this._editing = null;
    Views.render();
  },
  resetMonth() {
    this._viewYM = null;
    this._editing = null;
    Views.render();
  },

  /* ---------- 数据读写 ---------- */
  // 落库：打时间戳 → 清理空日期/空月 → 走 Store.save() 触发云推送
  _commit(dateStr) {
    const ym = dateStr.slice(0, 7);
    const m = Store.getIpScheduleMonth(ym);
    Object.keys(m.days).forEach(d => {
      if (!Array.isArray(m.days[d]) || m.days[d].length === 0) delete m.days[d];
    });
    const u = (typeof Store.getCurrentUser === 'function' && Store.getCurrentUser()) || {};
    m.updatedAt = new Date().toISOString();
    m.updatedBy = u.name || '未知';
    // 整月清空后移除实体，避免云端残留空行、也让队友端同步删除
    if (Object.keys(m.days).length === 0) {
      const all = Store.ensureIpSchedules();
      delete all[ym];
    }
    Store.save();
  },

  startEdit(dateStr, id) {
    this._editing = { date: dateStr, id: id || null };
    Views.render();
  },
  cancelEdit() {
    this._editing = null;
    Views.render();
  },

  /* v3.9.0：排期条目的统一写入口，支撑「备注」与「改期」。
     origDate/id 定位原条目；patch = { date, name, status, note }
     跨月改期时会先从原日期摘掉再写进新日期，并分别对两个月做清理提交。 */
  upsertItem(origDate, id, patch) {
    const nm = String(patch.name || '').trim();
    if (!nm) { this._editing = null; Views.render(); return false; }
    // 上限与输入框 maxlength 保持一致，防止绕过前端粘贴超长内容撑爆格子
    const note = String(patch.note || '').trim().slice(0, 200);
    const status = patch.status || 'todo';
    const newDate = patch.date || origDate;

    let rec = null;
    if (id) {
      const om = Store.getIpScheduleMonth(origDate.slice(0, 7));
      const arr = Array.isArray(om.days[origDate]) ? om.days[origDate] : [];
      const idx = arr.findIndex(x => x.id === id);
      if (idx >= 0) {
        rec = arr[idx];
        if (newDate !== origDate) arr.splice(idx, 1);
      }
    }

    const m = Store.getIpScheduleMonth(newDate.slice(0, 7));
    if (!Array.isArray(m.days[newDate])) m.days[newDate] = [];
    if (rec) {
      rec.name = nm; rec.status = status; rec.note = note;
      if (newDate !== origDate) m.days[newDate].push(rec);
    } else {
      m.days[newDate].push({ id: 'ips_' + Utils.uid(), name: nm, status: status, note: note });
    }

    this._editing = null;
    this._commit(origDate);
    if (newDate !== origDate) this._commit(newDate);
    Views.render();
    return true;
  },

  // 只读取某天的某条排期（不会惰性创建月份对象，避免取消编辑后留下空月）
  findItem(dateStr, id) {
    if (!id) return null;
    return (Store.getIpScheduleDay(dateStr) || []).find(x => x.id === id) || null;
  },

  commitEdit(dateStr, id, name, status, note) {
    return this.upsertItem(dateStr, id, { date: dateStr, name: name, status: status, note: note });
  },

  removeItem(dateStr, id) {
    const m = Store.getIpScheduleMonth(dateStr.slice(0, 7));
    const arr = Array.isArray(m.days[dateStr]) ? m.days[dateStr] : [];
    m.days[dateStr] = arr.filter(x => x.id !== id);
    this._editing = null;
    this._commit(dateStr);
    Views.render();
  },

  /* ---------- 渲染 ---------- */
  // 生成该月的全部格子（含头尾补齐的上/下月日期，保证整周对齐）
  buildMonthCells(ym) {
    const parts = ym.split('-');
    const y = Number(parts[0]), mo = Number(parts[1]);
    const daysInMonth = new Date(y, mo, 0).getDate();
    const lead = (new Date(y, mo - 1, 1).getDay() + 6) % 7;   // 周一为一周起始
    const start = new Date(y, mo - 1, 1 - lead);
    const total = Math.ceil((lead + daysInMonth) / 7) * 7;
    const cells = [];
    for (let i = 0; i < total; i++) {
      cells.push(new Date(start.getFullYear(), start.getMonth(), start.getDate() + i));
    }
    return cells;
  },

  // v3.8.7：总览顶部的月历默认收进折叠层，让「发布排期 / 剧集 / 相关人员」成为首屏
  _collapsed: true,
  toggleCollapse() {
    this._collapsed = !this._collapsed;
    Views.render();
  },

  // 折叠态时给一个极简摘要条，避免用户不知道月历去哪了
  renderCollapsedBar() {
    const ym = this.viewYM();
    const parts = ym.split('-');
    let total = 0;
    const all = Store.ensureIpSchedules();
    Object.keys(all).forEach(k => {
      if (k === ym && all[k].days) {
        Object.keys(all[k].days).forEach(d => { total += (all[k].days[d] || []).length; });
      }
    });
    const bar = Utils.el('div', { className: 'xfx-ips-collapsed' });
    bar.appendChild(Utils.el('span', { className: 'xfx-ips-collapsed-title', textContent: '📅 发布月历' }));
    bar.appendChild(Utils.el('span', {
      className: 'xfx-ips-collapsed-sub',
      textContent: `${parts[0]} 年 ${Number(parts[1])} 月 · 已排 ${total} 条`,
    }));
    bar.appendChild(Utils.el('button', {
      className: 'xfx-ips-collapsed-btn', textContent: '展开月历',
      onclick: () => this.toggleCollapse(),
    }));
    return bar;
  },

  renderPanel() {
    if (this._collapsed) return this.renderCollapsedBar();
    const ym = this.viewYM();
    const parts = ym.split('-');
    const today = this.todayStr();

    const panel = Utils.el('div', { className: 'xfx-ips-panel' });

    /* 标题 + 月份导航 */
    const head = Utils.el('div', { className: 'xfx-ips-head' });
    head.appendChild(Utils.el('div', { className: 'xfx-ips-title' }, [
      Utils.el('span', { textContent: '🎬' }),
      Utils.el('span', { textContent: '小福馨IP · 视频发布排期表' }),
      Utils.el('span', {
        className: 'xfx-ips-hint',
        textContent: '· 手动填写，点格内「＋」排一条视频',
      }),
    ]));

    const nav = Utils.el('div', { className: 'xfx-ips-nav' });
    nav.appendChild(Utils.el('button', {
      className: 'xfx-ips-nav-btn', textContent: '‹', title: '上个月',
      onclick: () => this.shiftMonth(-1),
    }));
    nav.appendChild(Utils.el('span', {
      className: 'xfx-ips-month',
      textContent: parts[0] + ' 年 ' + Number(parts[1]) + ' 月',
    }));
    nav.appendChild(Utils.el('button', {
      className: 'xfx-ips-nav-btn', textContent: '›', title: '下个月',
      onclick: () => this.shiftMonth(1),
    }));
    nav.appendChild(Utils.el('button', {
      className: 'xfx-ips-today-btn', textContent: '本月',
      title: '回到本月',
      onclick: () => this.resetMonth(),
    }));
    nav.appendChild(Utils.el('button', {
      className: 'xfx-ips-collapse-btn', textContent: '收起 ▴',
      title: '收起月历',
      onclick: () => this.toggleCollapse(),
    }));
    head.appendChild(nav);
    panel.appendChild(head);

    /* 星期表头 + 日期网格：放在同一个 7 列容器里，
       保证表头与日期严格对齐（若分成两个容器，最后一行不满 7 格会错位） */
    const body = Utils.el('div', { className: 'xfx-ips-body' });
    this.WEEK_LABELS.forEach((w, i) => {
      body.appendChild(Utils.el('div', {
        className: 'xfx-ips-week-cell' + (i >= 5 ? ' weekend' : ''),
        textContent: w,
      }));
    });
    this.buildMonthCells(ym).forEach(d => body.appendChild(this.renderCell(d, ym, today)));
    panel.appendChild(body);

    return panel;
  },

  renderCell(d, ym, today) {
    const ds = this.dateStr(d);
    const cls = ['xfx-ips-cell'];
    if (ds.slice(0, 7) !== ym) cls.push('other-month');
    if (ds === today) cls.push('today');

    const cell = Utils.el('div', { className: cls.join(' ') });

    const chead = Utils.el('div', { className: 'xfx-ips-cell-head' });
    chead.appendChild(Utils.el('span', { className: 'xfx-ips-daynum', textContent: String(d.getDate()) }));
    if (ds === today) {
      chead.appendChild(Utils.el('span', { className: 'xfx-ips-today-tag', textContent: '今天' }));
    }
    chead.appendChild(Utils.el('button', {
      className: 'xfx-ips-add', textContent: '＋', title: '在这一天排一条视频',
      onclick: (e) => { e.stopPropagation(); this.startEdit(ds, null); },
    }));
    cell.appendChild(chead);

    const items = Store.getIpScheduleDay(ds);
    const list = Utils.el('div', { className: 'xfx-ips-items' });
    items.forEach(it => list.appendChild(this.renderItem(ds, it)));

    const isAdding = this._editing && this._editing.date === ds && this._editing.id === null;
    if (isAdding) list.appendChild(this.renderForm(ds, null));
    if (items.length === 0 && !isAdding) {
      list.appendChild(Utils.el('div', { className: 'xfx-ips-empty', textContent: '无排期' }));
    }
    cell.appendChild(list);
    return cell;
  },

  renderItem(ds, it) {
    const st = this.statusOf(it.status);
    const ed = this._editing;
    if (ed && ed.date === ds && ed.id === it.id) return this.renderForm(ds, it);

    const noteTxt = String(it.note || '').trim();
    const row = Utils.el('div', {
      className: 'xfx-ips-item st-' + st.key + (noteTxt ? ' has-note' : ''),
      title: noteTxt ? `点击编辑\n💬 ${noteTxt}` : '点击编辑',
      onclick: (e) => { e.stopPropagation(); this.startEdit(ds, it.id); },
    });
    row.appendChild(Utils.el('span', { className: 'xfx-ips-item-dot' }));
    row.appendChild(Utils.el('span', { className: 'xfx-ips-item-name', textContent: it.name }));
    row.appendChild(Utils.el('span', { className: 'xfx-ips-item-status', textContent: st.label }));
    // v3.9.0：备注（月历面板折叠在总览里，这里保持一致的数据结构，备注不丢）
    if (noteTxt) row.appendChild(Utils.el('span', { className: 'xfx-ips-item-note', textContent: '💬 ' + noteTxt }));
    row.appendChild(Utils.el('button', {
      className: 'xfx-ips-item-del', textContent: '×', title: '删除这条排期',
      onclick: (e) => { e.stopPropagation(); this.removeItem(ds, it.id); },
    }));
    return row;
  },

  renderForm(ds, item) {
    const st = this.statusOf(item ? item.status : 'todo');
    const form = Utils.el('div', { className: 'xfx-ips-form' });

    const input = Utils.el('input', {
      className: 'xfx-ips-input', type: 'text', placeholder: '视频名称',
      maxlength: '60',
    });
    input.value = item ? item.name : '';      // 显式赋值，规避 setAttribute 只写入 defaultValue

    const sel = Utils.el('select', { className: 'xfx-ips-select' });
    this.STATUS_LIST.forEach(s => sel.appendChild(Utils.el('option', { value: s.key, textContent: s.label })));
    sel.value = st.key;

    // v3.9.0：备注（与两周视图共用同一字段，任一处填写都会同步）
    const noteInput = Utils.el('input', {
      className: 'xfx-ips-note-input', type: 'text', maxlength: '200',
      placeholder: '备注：一句话写清卡点 / 待跟进',
    });
    noteInput.value = item ? (item.note || '') : '';

    const commit = () => this.commitEdit(ds, item ? item.id : null, input.value, sel.value, noteInput.value);
    const onKey = (e) => {
      if (e.key === 'Enter') { e.preventDefault(); commit(); }
      else if (e.key === 'Escape') { e.preventDefault(); this.cancelEdit(); }
    };
    input.addEventListener('keydown', onKey);
    sel.addEventListener('keydown', onKey);
    noteInput.addEventListener('keydown', onKey);

    form.appendChild(input);
    form.appendChild(sel);
    form.appendChild(noteInput);
    form.appendChild(Utils.el('button', {
      className: 'xfx-ips-btn ok', textContent: '✓', title: '保存',
      onclick: (e) => { e.stopPropagation(); commit(); },
    }));
    form.appendChild(Utils.el('button', {
      className: 'xfx-ips-btn cancel', textContent: '✕', title: '取消',
      onclick: (e) => { e.stopPropagation(); this.cancelEdit(); },
    }));

    // 渲染入 DOM 后再聚焦；编辑已有条目时全选便于直接改写
    setTimeout(() => {
      try { input.focus(); if (item) input.select(); } catch (e) { /* ignore */ }
    }, 0);
    return form;
  },
};

/* ============================================================
   小福馨IP · 总览三件套（v3.8.7）
   ------------------------------------------------------------
   1) ReleaseBoard   发布排期：只取「今天 ~ 今天+13 天」共 14 天
   2) EpisodePanel   剧集：按状态分组，点一条可跳到该剧集
   3) FollowUpPanel  跟进重要事宜（v3.10.0）：手动录入 or 关联剧集里的具体任务
   ============================================================ */

const IpStatusMeta = {
  label(key) {
    const s = IpScheduleBoard.STATUS_LIST.find(x => x.key === key);
    return s ? s.label : '待拍摄';
  },
};

/* 定位到某个剧集卡片：处理「被筛选隐藏」「已完成区折叠」「尚未渲染」三种情况 */
const EpisodeFocus = {
  go(episodeId) {
    const find = () => document.querySelector(`[data-episode-id="${episodeId}"]`);

    // 情况一：当前筛选把它藏了 → 自动放宽筛选
    if (!find()) {
      const ep = (Store.getEpisodes() || []).find(e => e.id === episodeId);
      const isDone = ep && (ep.status === 'done' || (ep.progress || 0) >= 100);
      if ((Views.statusFilter === 'todo' && isDone) || (Views.statusFilter === 'done' && !isDone)) {
        Views.statusFilter = 'all';
        Views.render();
      }
    }

    // 情况二：在「已完成」折叠区里 → 展开
    let node = find();
    if (node) {
      const section = node.closest('.episode-section-completed');
      if (section && section.classList.contains('collapsed')) {
        section.classList.remove('collapsed');
      }
    }

    // 情况三：跳转并高亮
    node = find();
    if (!node) {
      Utils.showToast('没找到该剧集，可能已被删除', 'warning');
      return;
    }
    if (node.scrollIntoView) node.scrollIntoView({ behavior: 'smooth', block: 'center' });
    node.classList.add('xfx-ep-flash');
    setTimeout(() => node.classList.remove('xfx-ep-flash'), 2400);
  },
};

/* ---------- ① 未来两周发布排期 ---------- */
const ReleaseBoard = {
  // v3.8.18：只保留「两周视图」，按天列表已移除，不再有视图切换状态

  // 今天的 00:00（避免时分秒影响比较）
  today0() {
    const n = new Date();
    return new Date(n.getFullYear(), n.getMonth(), n.getDate());
  },

  // v3.10.0：双周翻页状态。0 = 包含今天的两周，+1 = 再往后两周，-1 = 往前两周。
  // 有了它才能把选题提前写进「两周以后」的格子。
  weekOffset: 0,

  // v3.8.9：两周窗口改为自然周对齐（本周一 → 下周日，共 14 格），
  // 这样空白的日子也在位，能看清「两次发布之间隔了几天」。
  // v3.10.0：anchor 按 weekOffset 前后平移若干个两周。
  anchorStart() {
    const t = this.today0();
    const dow = (t.getDay() + 6) % 7; // 周一=0 … 周日=6
    return new Date(t.getFullYear(), t.getMonth(), t.getDate() - dow);
  },

  windowStart() {
    const base = this.anchorStart();
    const shift = (this.weekOffset || 0) * 14;
    return new Date(base.getFullYear(), base.getMonth(), base.getDate() + shift);
  },

  // 把任意日期换算成它所在的双周序号（相对本周）
  offsetOfDate(dateStr) {
    const p = String(dateStr || '').split('-');
    if (p.length < 3) return 0;
    const tgt = new Date(+p[0], +p[1] - 1, +p[2]);
    if (isNaN(tgt.getTime())) return 0;
    const anchor = this.anchorStart();
    const diff = Math.round((tgt.getTime() - anchor.getTime()) / 86400000);
    return Math.floor(diff / 14);
  },

  // 相对本周的位置描述，例如「本周」「两周后」「四周前」
  offsetLabel() {
    const off = this.weekOffset || 0;
    if (off === 0) return '本周';
    const weeks = Math.abs(off) * 2;
    return weeks + '周' + (off > 0 ? '后' : '前');
  },

  // 「回到本周」按钮上的区间提示
  _anchorRangeText() {
    const s = this.anchorStart();
    const e = new Date(s.getFullYear(), s.getMonth(), s.getDate() + 13);
    return `${s.getMonth() + 1}月${s.getDate()}日 – ${e.getMonth() + 1}月${e.getDate()}日`;
  },

  // 14 天格子，无论有无内容都返回
  grid() {
    const start = this.windowStart();
    const out = [];
    for (let i = 0; i < 14; i++) {
      const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
      const ds = IpScheduleBoard.dateStr(d);
      out.push({
        date: ds,
        dateObj: d,
        week: ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][d.getDay()],
        weekShort: ['日', '一', '二', '三', '四', '五', '六'][d.getDay()],
        isToday: ds === IpScheduleBoard.dateStr(this.today0()),
        isPast: d < this.today0(),
        offset: i,
        weekIndex: i < 7 ? 0 : 1,       // 第 1 周 / 第 2 周
        dayIndex: i % 7,
        items: Store.getIpScheduleDay(ds) || [],
        label: (d.getMonth() + 1) + '月' + d.getDate() + '日',
        shortLabel: (d.getMonth() + 1) + '/' + d.getDate(),
      });
    }
    return out;
  },

  // 只保留有内容的日期（列表视图用），并计算相邻发布间隔
  collect() {
    return this._computeGaps(this.grid().filter(d => d.items.length > 0));
  },

  // 计算相邻两次发布之间相隔几天，返回 { gapBefore: n }
  _computeGaps(flat) {
    let prev = null;
    flat.forEach(row => {
      if (prev) {
        const a = new Date(prev.date + 'T00:00:00');
        const b = new Date(row.date + 'T00:00:00');
        row.gapBefore = Math.round((b.getTime() - a.getTime()) / 86400000);
      } else {
        row.gapBefore = 0;
      }
      prev = row;
    });
    return flat;
  },

  // 用一个视频名去匹配剧集：名称互相包含即视为相关
  matchEpisodes(projectId, videoName) {
    const key = String(videoName || '').trim();
    if (!key) return [];
    const eps = Store.getEpisodes(projectId) || [];
    return eps.filter(e => {
      const n = String(e.name || '').trim();
      if (!n) return false;
      return n === key || n.indexOf(key) >= 0 || key.indexOf(n) >= 0;
    });
  },

  render(projectId) {
    const fullGrid = this.grid();
    const days = this._computeGaps(fullGrid.filter(d => d.items.length > 0));
    const card = Utils.el('div', { className: 'xfx-rel-card' });

    const startD = fullGrid[0].dateObj;
    const endD = fullGrid[fullGrid.length - 1].dateObj;
    const off = this.weekOffset || 0;
    const rangeTxt = `${startD.getMonth() + 1}月${startD.getDate()}日 – ${endD.getMonth() + 1}月${endD.getDate()}日`;

    const total = days.reduce((s, d) => s + d.items.length, 0);
    const statusStat = this._statusStats(fullGrid);

    // 标题
    const head = Utils.el('div', { className: 'xfx-rel-head' });
    head.appendChild(Utils.el('div', { className: 'xfx-rel-title' }, [
      Utils.el('span', { textContent: '🚀' }),
      Utils.el('span', { textContent: '发布排期' }),
      Utils.el('span', { className: 'xfx-rel-hint', textContent: `· ${rangeTxt}` }),
      Utils.el('span', {
        className: 'xfx-rel-nav-tag' + (off === 0 ? ' on' : ''),
        textContent: this.offsetLabel(),
      }),
    ]));

    // v3.10.0：双周翻页 —— 往后可翻任意多个两周，提前把选题排进去
    const go = (delta) => {
      this.weekOffset = (this.weekOffset || 0) + delta;
      Views.render();
    };
    const nav = Utils.el('div', { className: 'xfx-rel-nav' });
    nav.appendChild(Utils.el('button', {
      className: 'xfx-rel-nav-btn', textContent: '‹', title: '往前两周',
      onclick: () => go(-1),
    }));
    nav.appendChild(Utils.el('button', {
      className: 'xfx-rel-nav-btn' + (off === 0 ? ' cur' : ''),
      textContent: '回到本周', title: `跳回包含今天的两周（${this._anchorRangeText()}）`,
      onclick: () => { this.weekOffset = 0; Views.render(); },
    }));
    nav.appendChild(Utils.el('button', {
      className: 'xfx-rel-nav-btn', textContent: '›', title: '往后两周',
      onclick: () => go(1),
    }));
    // 日期直跳：选某一天，自动定位到它所在的双周
    const jump = Utils.el('input', {
      type: 'date', className: 'xfx-rel-nav-date',
      title: '直接跳到某一天所在的两周（可一路排到几个月后）',
    });
    jump.addEventListener('change', () => {
      if (!jump.value) return;
      const next = this.offsetOfDate(jump.value);
      if (next === (this.weekOffset || 0)) return;
      this.weekOffset = next;
      Views.render();
    });
    nav.appendChild(jump);

    const right = Utils.el('div', { className: 'xfx-rel-head-right' });
    right.appendChild(nav);
    right.appendChild(Utils.el('span', { className: 'xfx-rel-count', textContent: `${total} 条` }));
    head.appendChild(right);
    card.appendChild(head);

    // 状态汇总条（v3.8.12）：把「当前项目状态」放在最显眼位置
    card.appendChild(this._renderStatusStrip(statusStat));

    // v3.8.18：只剩两周视图，整幅宽度都给它（按天列表已删除）
    const cols = Utils.el('div', { className: 'xfx-rel-cols' });

    const calCol = Utils.el('div', { className: 'xfx-rel-col right' });
    calCol.appendChild(Utils.el('div', { className: 'xfx-rel-col-head' }, [
      Utils.el('span', { textContent: '🗓️ 两周视图' }),
      Utils.el('span', {
        className: 'xfx-rel-col-sub',
        textContent: days.length
          ? `${rangeTxt} · ${days.length} 天有安排 · 点条目可编辑，点格内「＋」新增`
          : `${rangeTxt} · 暂无安排，点格内「＋」新增；想去更远的时间就用右上角翻页`,
      }),
    ]));
    calCol.appendChild(this._renderCalendarGrid(fullGrid, projectId));
    cols.appendChild(calCol);

    card.appendChild(cols);
    return card;
  },

  // 两周内所有条目的状态统计（含空态）
  _statusStats(grid) {
    const stat = {};
    ReleaseBoardStatusLegend.forEach(s => { stat[s.key] = 0; });
    grid.forEach(d => d.items.forEach(it => {
      const k = it.status && stat[it.status] !== undefined ? it.status : 'todo';
      stat[k] = (stat[k] || 0) + 1;
    }));
    return stat;
  },

  // 状态汇总条：每个状态一个色块，数字醒目
  _renderStatusStrip(stat) {
    const strip = Utils.el('div', { className: 'xfx-rel-strip' });
    let total = 0;
    ReleaseBoardStatusLegend.forEach(s => { total += (stat[s.key] || 0); });

    if (total === 0) {
      strip.appendChild(Utils.el('span', {
        className: 'xfx-rel-strip-empty',
        textContent: '这两周暂无发布计划 · 需要排更远的话，用标题右侧的 ‹ › 翻到后面两周',
      }));
      return strip;
    }
    ReleaseBoardStatusLegend.forEach(s => {
      const n = stat[s.key] || 0;
      strip.appendChild(Utils.el('div', {
        className: 'xfx-rel-strip-cell st-' + s.key + (n === 0 ? ' zero' : ''),
        title: `${s.label}：${n} 条`,
      }, [
        Utils.el('span', { className: 'xfx-rel-strip-dot' }),
        Utils.el('span', { className: 'xfx-rel-strip-label', textContent: s.label }),
        Utils.el('span', { className: 'xfx-rel-strip-num', textContent: String(n) }),
      ]));
    });
    return strip;
  },

  /* ---------- 两周横版日历（14 格，空格也保留）—— v3.8.18 起是发布排期唯一视图 ---------- */
  _renderCalendarGrid(grid, projectId) {
    const wrap = Utils.el('div', { className: 'xfx-rel-cal' });

    // 星期表头
    const wd = Utils.el('div', { className: 'xfx-rel-cal-week' });
    ['一', '二', '三', '四', '五', '六', '日'].forEach(w => {
      wd.appendChild(Utils.el('div', { className: 'xfx-rel-cal-wd', textContent: w }));
    });
    wrap.appendChild(wd);

    const body = Utils.el('div', { className: 'xfx-rel-cal-grid' });
    let prevReleaseIdx = -1;

    grid.forEach((day, i) => {
      const has = day.items.length > 0;
      const cell = Utils.el('div', {
        className: 'xfx-rel-cal-cell'
          + (has ? ' has' : '')
          + (day.isToday ? ' today' : '')
          + (day.isPast ? ' past' : '')
          + (day.weekIndex === 1 ? ' wk2' : '')
          + (day.dayIndex === 0 ? ' wk-start' : ''),
      });

      const top = Utils.el('div', { className: 'xfx-rel-cal-top' });
      top.appendChild(Utils.el('span', { className: 'xfx-rel-cal-day', textContent: String(day.dateObj.getDate()) }));
      top.appendChild(Utils.el('span', { className: 'xfx-rel-cal-wk', textContent: day.weekShort }));
      if (day.isToday) top.appendChild(Utils.el('span', { className: 'xfx-rel-cal-today', textContent: '今' }));

      // 距上一次发布相隔几天（只在有内容且存在上一次时显示）
      if (has && prevReleaseIdx >= 0) {
        const gap = i - prevReleaseIdx;
        top.appendChild(Utils.el('span', {
          className: 'xfx-rel-cal-gap' + (gap <= 1 ? ' tight' : ''),
          title: `距上一次发布 ${gap} 天`,
          textContent: gap <= 1 ? '连发' : `+${gap}天`,
        }));
      }
      cell.appendChild(top);

      const bodyEl = Utils.el('div', { className: 'xfx-rel-cal-items' });
      day.items.forEach(it => {
        const key = it.status || 'todo';
        const stLabel = IpStatusMeta.label(it.status);
        const note = String(it.note || '').trim();
        const bodyKids = [
          // data-initial：手机端格子只有 44px 宽，用首字做色块标签（见 CSS 媒体查询）
          Utils.el('span', {
            className: 'xfx-rel-cal-chip-name',
            textContent: it.name,
            'data-initial': String(it.name || '?').trim().charAt(0) || '?',
          }),
          // v3.8.12：格内明确标注状态文字，不再只靠颜色
          Utils.el('span', { className: 'xfx-rel-cal-chip-st', textContent: stLabel }),
        ];
        // v3.9.0：备注 —— 一句话写清卡点/待跟进事项，直接显示在格子里的条目下方
        if (note) {
          bodyKids.push(Utils.el('span', { className: 'xfx-rel-cal-chip-note', textContent: note }));
        }
        const chip = Utils.el('div', {
          className: 'xfx-rel-cal-chip st-' + key + (note ? ' has-note' : ''),
          title: note
            ? `${it.name} · ${stLabel}\n💬 ${note}\n（点击可编辑名称/状态/备注）`
            : `${it.name} · ${stLabel}\n（点击可编辑，或补一句备注说明卡点）`,
        }, [
          Utils.el('span', { className: 'xfx-rel-cal-chip-dot' }),
          Utils.el('span', { className: 'xfx-rel-cal-chip-body' }, bodyKids),
        ]);
        // v3.9.0：点击条目打开编辑弹窗（备注、状态、改期、删条都在里面）
        chip.classList.add('editable');
        chip.addEventListener('click', (e) => {
          e.stopPropagation();
          this.openEditor(projectId, day.date, it.id);
        });
        bodyEl.appendChild(chip);
      });
      cell.appendChild(bodyEl);

      // v3.9.0：每格一个「＋」，补回被月历下线带走的录入入口
      cell.appendChild(Utils.el('button', {
        className: 'xfx-rel-cal-add', textContent: '＋',
        title: `在 ${day.label} 新增一条发布排期`,
        onclick: (e) => { e.stopPropagation(); this.openEditor(projectId, day.date, null); },
      }));

      if (has) prevReleaseIdx = i;
      body.appendChild(cell);
    });

    wrap.appendChild(body);

    // v3.10.0：底部图例已删除 —— 卡片顶部的「状态汇总条」已经把每个状态对应什么色块写清楚了，
    // 再在日历下面重复一遍纯属占地方。
    return wrap;
  },

  /* ============================================================
     v3.9.0：排期编辑弹窗（名称 / 状态 / 备注 / 日期 / 删除 / 跳剧集）
     ------------------------------------------------------------
     备注字段的用途：一句话写清这条视频当前卡在哪、要跟进什么，
     例如「封面等设计返图，周四前催一下」「等客户确认口播稿」。
     两周视图格子窄，备注最多两行截断显示，全文在弹窗里编辑查看。
     ============================================================ */
  openEditor(projectId, dateStr, itemId) {
    const item = itemId ? IpScheduleBoard.findItem(dateStr, itemId) : null;
    const isNew = !item;
    const d = Utils.parseDate(dateStr);
    const wk = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][d ? d.getDay() : 0];
    const titleTxt = (d ? (d.getMonth() + 1) + '月' + d.getDate() + '日' : dateStr) + '（' + wk + '）';

    Modals.close();
    const overlay = Utils.el('div', {
      className: 'modal-overlay',
      onclick: (e) => { if (e.target === overlay) Modals.close(); },
    });
    const modal = Utils.el('div', { className: 'modal modal-rel' });
    modal.appendChild(Utils.el('div', { className: 'modal-header' }, [
      Utils.el('div', { className: 'modal-title', textContent: (isNew ? '🚀 新增发布排期 · ' : '✏️ 编辑发布排期 · ') + titleTxt }),
      Utils.el('button', { className: 'modal-close', textContent: '×', onclick: () => Modals.close() }),
    ]));
    const body = Utils.el('div', { className: 'modal-body xfx-rel-form' });

    const dateInput = Utils.el('input', { type: 'date', className: 'xfx-rel-f-date' });
    dateInput.value = dateStr;

    const nameInput = Utils.el('input', {
      type: 'text', className: 'xfx-rel-f-name', maxlength: '60',
      placeholder: '视频名称（带上剧集名才能自动关联到剧集）',
    });
    nameInput.value = item ? (item.name || '') : '';

    const sel = Utils.el('select', { className: 'xfx-rel-f-status' });
    IpScheduleBoard.STATUS_LIST.forEach(s => sel.appendChild(Utils.el('option', { value: s.key, textContent: s.label })));
    sel.value = (item && item.status) || 'todo';

    // 备注：多行输入，Ctrl/Cmd + Enter 直接保存
    const noteInput = Utils.el('textarea', {
      className: 'xfx-rel-f-note', rows: '3', maxlength: '200',
      placeholder: '一句话写清卡点 / 待跟进事项。例：封面等设计返图，周四前催一下',
    });
    noteInput.value = item ? (item.note || '') : '';

    const row = (labelText, ctrl) => Utils.el('label', { className: 'xfx-rel-f-row' }, [
      Utils.el('span', { className: 'xfx-rel-f-label', textContent: labelText }),
      ctrl,
    ]);
    body.appendChild(row('排期日期', dateInput));
    body.appendChild(row('视频名称', nameInput));
    body.appendChild(row('当前状态', sel));
    body.appendChild(row('备注', noteInput));
    body.appendChild(Utils.el('div', {
      className: 'xfx-rel-f-tip',
      textContent: '备注会显示在日历格子里这条视频的下方，方便一眼看出卡在哪。',
    }));

    // 关联剧集（名称互相包含即匹配）
    const linked = Utils.el('div', { className: 'xfx-rel-f-link' });
    const refreshLink = () => {
      linked.innerHTML = '';
      const eps = this.matchEpisodes(projectId, nameInput.value);
      if (eps.length) {
        linked.appendChild(Utils.el('span', { className: 'xfx-rel-f-link-txt', textContent: '已关联剧集：' + eps[0].name }));
        linked.appendChild(Utils.el('button', {
          className: 'xfx-rel-f-link-btn', textContent: '🎬 保存并跳转',
          onclick: (e) => {
            e.preventDefault();
            if (!save()) return;
            EpisodeFocus.go(eps[0].id);
          },
        }));
      } else {
        linked.appendChild(Utils.el('span', {
          className: 'xfx-rel-f-link-none',
          textContent: nameInput.value.trim() ? '未匹配到同名剧集' : '名称带上剧集名后可自动关联剧集',
        }));
      }
    };
    nameInput.addEventListener('input', refreshLink);
    refreshLink();
    body.appendChild(linked);

    const save = () => {
      const nm = nameInput.value.trim();
      if (!nm) { Utils.showToast('请填写视频名称', 'warning'); nameInput.focus(); return false; }
      const nd = dateInput.value || dateStr;
      if (isNew) {
        IpScheduleBoard.upsertItem(nd, null, { date: nd, name: nm, status: sel.value, note: noteInput.value });
      } else {
        IpScheduleBoard.upsertItem(dateStr, itemId, { date: nd, name: nm, status: sel.value, note: noteInput.value });
      }
      Modals.close();
      Utils.showToast(nd !== dateStr ? '排期已改到 ' + Utils.formatDateCN(nd) : '排期已保存', 'success');
      Views.render();
      return true;
    };

    nameInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); save(); }
    });
    noteInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); save(); }
    });

    const foot = Utils.el('div', { className: 'modal-footer xfx-rel-foot' });
    if (!isNew) {
      foot.appendChild(Utils.el('button', {
        className: 'btn btn-danger btn-ghost', textContent: '删除这条',
        onclick: () => {
          Modals.close();
          IpScheduleBoard.removeItem(dateStr, itemId);
          Utils.showToast('排期已删除', 'info');
        },
      }));
    }
    foot.appendChild(Utils.el('div', { style: { flex: '1' } }));
    foot.appendChild(Utils.el('button', {
      className: 'btn btn-ghost', textContent: '取消', onclick: () => Modals.close(),
    }));
    foot.appendChild(Utils.el('button', {
      className: 'btn btn-primary', textContent: isNew ? '添加排期' : '保存', onclick: save,
    }));
    body.appendChild(foot);

    modal.appendChild(body);
    overlay.appendChild(modal);
    document.getElementById('modalContainer').appendChild(overlay);
    setTimeout(() => { try { nameInput.focus(); } catch (e) { /* ignore */ } }, 50);
  },
};

// 日历视图图例（与 IpScheduleBoard 的状态保持一致）
const ReleaseBoardStatusLegend = [
  { key: 'todo', label: '待拍摄' },
  { key: 'editing', label: '剪辑中' },
  { key: 'nocover', label: '缺封面' },
  { key: 'ready', label: '待发布' },
  { key: 'done', label: '已发布' },
];

/* ---------- ⑤ 选题库（v3.8.10） ----------
   形式对齐用户提供的 Excel「选题库」工作表：标题 / 超链接 / 截图 / 来源 / 分析 / 进度
   纯手动维护，不与剧集、排期联动。
   进度三档：'' 未开始 · 进行中 · 已完成（Excel 原表用「进行中 / 已完成」） */
const TOPIC_PROGRESS = [
  { key: '', label: '未开始' },
  { key: '进行中', label: '进行中' },
  { key: '已完成', label: '已完成' },
];

/* ---------- 选题库预置数据（来源：小福馨内容排期（商单+常规内容）.xlsx 的「选题库」表） ----------
   不自动写入，仅在用户点击「导入 Excel 原始选题」时灌入，避免污染已有本地数据。 */
const TOPIC_SEED = [
  {
    "title": "https://x.com/DehumanoaDeus/status/2091558229683626051",
    "url": "https://x.com/DehumanoaDeus/status/2091558229683626051",
    "source": "X",
    "shots": [
      "截屏2026-08-24 16.51.05.png"
    ],
    "analysis": "Andrej Karpathy 的2小时免费讲座（智能体→循环→图→自改进系统）是AI领域顶级干货。价值点：1）权威背书——Karpathy 是前OpenAI/特斯拉核心成员，内容可信度极高；2）信息密度大——对比1万美元训练营仍有过之，制造强烈价值反差；3）趋势前沿——从智能体到自改进系统是当前AI最火的方向，用户关注度高；4）免费属性降低门槛，极易传播。适合做成「大佬免费资源」类干货分享，自带收藏转发属性。",
    "progress": ""
  },
  {
    "title": "https://x.com/DehumanoaDeus/status/2091558229683626051",
    "url": "https://x.com/DehumanoaDeus/status/2091558229683626051",
    "source": "X",
    "shots": [
      "截屏2026-08-24 16.48.44.png"
    ],
    "analysis": "Claude Code 核心工程师发布的28分钟提示词教程视频，含金量极高。价值点：1）身份稀缺——从零创建 Claude Code 的工程师本人讲解，比第三方课程更权威；2）内容硬核——CLAUDE.md、记忆快捷键、并行会话等都是进阶玩家真正需要的技巧；3）价格锚点——对比300美元课程仍更优，制造「免费宝藏内容」传播点；4）普适性强——开发者、新手、老用户都能受益，受众广。适合做「隐藏技巧/进阶玩法」选题，评论区讨论度高。",
    "progress": "进行中"
  },
  {
    "title": "https://x.com/bcherny/status/2077929379661844559",
    "url": "https://x.com/bcherny/status/2077929379661844559",
    "source": "",
    "shots": [
      "4ad428b1273f9518d94a801f68d7e9af.png",
      "4a6de79051af91845a02003516c1703f.png"
    ],
    "analysis": "Boris Cherny 的「AI 采用四阶段模型」是企业级AI落地的实用框架。价值点：1）框架化表达——用阶段+瓶颈+工具+护栏的结构化表格呈现，信息密度高、易传播；2）共鸣性强——「有人用AI提效10倍，但公司其他部门没跟上」精准戳中大量职场人的痛点；3）B端价值——对管理者和技术负责人有直接参考意义，决策层人群愿意收藏分享；4）作者权威性——作者天天和各公司工程师交流，结论来自真实观察而非空想。适合做「认知升级/方法论」类选题，引发用户对自身所处阶段的讨论。",
    "progress": "已完成"
  },
  {
    "title": "学了一堆AI，钱在哪里 你对AI的生意了解多少？",
    "url": "https://www.douyin.com/video/7694689334666005798",
    "source": "抖音",
    "shots": [],
    "analysis": "「学了一堆AI，钱在哪里」直击AI学习者最核心的焦虑——学了但不知道怎么变现。价值点：1）痛点精准——很多人学了各种AI工具却赚不到钱，这个标题直接戳中要害；2）商业价值高——用户对「AI如何赚钱」的话题天然有高兴趣，完播率和互动率都好；3）信息差感强——观众会好奇「AI的生意到底有哪些」，驱动点击；4）与账号AI定位高度契合，且商业向内容更容易吸引有付费意愿的粉丝。适合做成「AI变现/商机盘点」类选题，评论区容易形成讨论。",
    "progress": ""
  },
  {
    "title": "小白如何入门AI及吃上红利（学习路径）",
    "url": "https://www.douyin.com/video/7696474733365374705",
    "source": "抖音",
    "shots": [],
    "analysis": "「小白AI入门学习路径」是经典常青选题，受众基数极大。价值点：1）需求永恒——永远有新入场的小白不知道从哪学起，搜索流量稳定；2）路径感强——给初学者一张清晰地图，降低入门恐惧感，收藏价值高；3）利他属性强——分享给新手朋友的转发率高；4）可以做成系列内容——每一层级展开都是一期新内容。适合做「入门指南/学习路线」类选题，容易涨粉和积累口碑，也方便后续引流到更深度内容。",
    "progress": ""
  },
  {
    "title": "国产AI教程让AI圈集体破防？",
    "url": "https://www.douyin.com/video/7698686948197649727",
    "source": "抖音",
    "shots": [],
    "analysis": "「国产AI教程让AI圈集体破防」自带争议性和民族情绪点。价值点：1）冲突感强——「集体破防」制造强烈好奇心，驱动点击；2）国产AI话题自带流量——国内用户对国产AI进展关注度高，有民族自豪感加持；3）争议性带来互动——支持者和质疑者都会在评论区发言，拉高互动率；4）时效性强——紧跟国产AI工具发布节奏，容易蹭热点。适合做「热点事件/行业观察」类选题，播放量天花板高，但要注意内容客观中立、避免过度吹捧。",
    "progress": ""
  },
  {
    "title": "为了不再剪视频，我做了这个...",
    "url": "https://www.douyin.com/video/7697294486002502975",
    "source": "抖音",
    "shots": [],
    "analysis": "「为了不再剪视频，我做了这个AI工具」是典型的「问题驱动+解决方案」叙事结构。价值点：1）共鸣痛点——剪辑视频费时费力是大量创作者的共同痛点；2）故事感强——「为了解决自己的问题而造工具」的叙事有代入感，观众愿意看到底；3）展示效果直观——AI剪视频的效果可视化强，视频呈现上有冲击力；4）实用性强——观众看完就想上手试试，收藏转发率高。适合做「AI工具测评/效率神器」类选题，容易引导用户试用和关注。",
    "progress": ""
  },
  {
    "title": "不要只用AI聊天",
    "url": "https://www.douyin.com/video/7698135877286310245",
    "source": "抖音",
    "shots": [],
    "analysis": "「不要只用AI聊天」反常识标题，打破用户固有认知。价值点：1）认知冲击——大部分人用AI还停留在聊天阶段，这个标题直接点出误区，制造「我是不是也错了」的好奇心；2）干货属性强——观众预期能学到AI的高阶用法，价值感知明确；3）覆盖面广——几乎所有AI使用者都能从中受益，受众基数大；4）与账号「深度AI应用」的定位契合，有利于建立专业形象。适合做「AI高阶玩法/效率提升」类选题，容易获得用户认可和关注。",
    "progress": ""
  },
  {
    "title": "vibecoding大赏| 养大肥鱼别错过！5个GitHub高星Skill，解决AI读冗余、信息过时、啰嗦、Overload",
    "url": "https://www.douyin.com/video/7698702561587924403",
    "source": "抖音",
    "shots": [],
    "analysis": "「5个GitHub高星Skill解决AI读冗余、信息过时、啰嗦、Overload」精准命中当前AI Agent的核心痛点。价值点：1）痛点具体——读冗余、信息过时、啰嗦、Overload 都是使用AI时的真实体感问题，用户一看就懂；2）工具清单型内容——5个Skill打包推荐，信息密度高、收藏价值强；3）vibecoding 概念新——蹭上潮流热词，吸引技术型用户；4）GitHub高星背书——质量有保障，可信度高。适合做「AI工具推荐/效率提升」类选题，技术向粉丝转化率高。",
    "progress": ""
  },
  {
    "title": "用ai学ai，才是唯一正确路径",
    "url": "https://www.douyin.com/video/7695405692862289573",
    "source": "抖音",
    "shots": [],
    "analysis": "「用AI学AI，才是唯一正确路径」观点鲜明，自带方法论属性。价值点：1）观点性强——「唯一正确路径」这种绝对化表述容易引发讨论，同意的点赞、不同意的评论，互动率高；2）自指循环有趣——用AI来学AI本身就是一个很有吸引力的概念，观众好奇具体怎么做；3）学习类内容常青——想入门AI的人永远在找高效方法，这个选题精准打中；4）可操作性强——观众看完能立即实践，实用价值感知高。适合做「AI学习方法论」类选题，容易建立账号的专业人设。",
    "progress": ""
  },
  {
    "title": "AI时代，如何选电脑？【小白必看】",
    "url": "https://www.douyin.com/video/7698718742766718227",
    "source": "抖音",
    "shots": [],
    "analysis": "「AI时代如何选电脑」是工具选购类经典选题，小白刚需。价值点：1）刚需明确——想买电脑又怕买错、怕过时的大有人在，尤其在AI时代硬件需求变化快；2）决策辅助价值高——用户需要有人帮他理清「跑AI到底需要什么配置」，降低决策成本；3）搜索流量稳定——「AI电脑推荐/配置」是长期搜索热词，视频生命周期长；4）小白标签精准——「小白必看」明确受众，降低用户点击门槛。适合做「AI硬件/选购指南」类选题，容易积累长尾流量，也方便后续接数码类商单。",
    "progress": ""
  },
  {
    "title": "动动嘴我的Ai私人助理帮我轻松完成工作！",
    "url": "https://www.douyin.com/video/7698388593517483259",
    "source": "抖音",
    "shots": [],
    "analysis": "「动动嘴AI私人助理帮我轻松完成工作」展示AI助手的实际应用效果，场景感强。价值点：1）效果直观——「动动嘴就完成工作」的展示极具视觉冲击力，观众容易被种草；2）向往感强——每个人都想有个私人助理帮自己干活，情绪驱动强；3）实用性高——展示具体工作场景（写文档、做表格、安排日程等），用户能直接对应到自己的工作；4）口语化表达——「动动嘴」「轻松完成」接地气，符合短视频语言风格。适合做「AI效率工具/应用场景」类选题，完播率和转化关注效果好。",
    "progress": ""
  }
];

const TopicLibrary = {
  _q: '',          // 搜索关键字
  _filter: 'all',  // all | empty | doing | done
  _editing: null,  // 正在编辑的 id 或 'new'
  _draft: null,    // 编辑中的草稿

  progressMeta(v) {
    const k = String(v || '').trim();
    if (k === '已完成') return { key: 'done', label: '已完成' };
    if (k === '进行中') return { key: 'doing', label: '进行中' };
    return { key: 'todo', label: '未开始' };
  },

  _match(t) {
    const q = this._q.trim().toLowerCase();
    if (q) {
      const hay = [t.title, t.url, t.source, t.analysis].join(' ').toLowerCase();
      if (hay.indexOf(q) < 0) return false;
    }
    const p = this.progressMeta(t.progress).key;
    if (this._filter === 'empty' && p !== 'todo') return false;
    if (this._filter === 'doing' && p !== 'doing') return false;
    if (this._filter === 'done' && p !== 'done') return false;
    return true;
  },

  _startEdit(t) {
    this._editing = t ? t.id : 'new';
    this._draft = t ? Object.assign({}, t) : {
      title: '', url: '', source: '', shots: [], analysis: '', progress: '',
    };
    Views.render();
    setTimeout(() => {
      const node = document.querySelector('.xfx-tp-form input.xfx-tp-in-title');
      if (node) node.focus();
    }, 60);
  },

  _cancelEdit() {
    this._editing = null;
    this._draft = null;
    Views.render();
  },

  _save() {
    const d = this._draft || {};
    const title = String(d.title || '').trim();
    const url = String(d.url || '').trim();
    if (!title && !url) {
      Utils.showToast('标题和链接至少填一个', 'warn');
      return;
    }
    // 链接即标题时（原表大量如此），用链接兜底做标题展示
    const payload = {
      title: title || url,
      url,
      source: String(d.source || '').trim(),
      shots: Array.isArray(d.shots) ? d.shots.slice() : [],
      analysis: String(d.analysis || '').trim(),
      progress: String(d.progress || '').trim(),
    };
    if (this._editing === 'new') {
      Store.addTopic(payload);
    } else {
      Store.updateTopic(this._editing, payload);
    }
    // 打选题库整体时间戳，供云同步 LWW 使用
    Store.data.topicsMeta = { updatedAt: new Date().toISOString(), updatedBy: (Store.getCurrentUser() || {}).name || '' };
    Store.save();
    this._editing = null;
    this._draft = null;
    Views.render();
    Utils.showToast('已保存到选题库', 'success');
  },

  _remove(t) {
    if (!window.confirm(`删除选题「${t.title || t.url}」？此操作不可撤销。`)) return;
    Store.deleteTopic(t.id);
    Store.data.topicsMeta = { updatedAt: new Date().toISOString(), updatedBy: (Store.getCurrentUser() || {}).name || '' };
    Store.save();
    Views.render();
    Utils.showToast('已删除', 'success');
  },

  // 一键导入 Excel 原始选题（仅在空库时提供入口）
  _importSeed() {
    if (typeof TOPIC_SEED === 'undefined' || !TOPIC_SEED.length) return;
    if (!window.confirm(`将把 Excel「选题库」的 ${TOPIC_SEED.length} 条记录导入当前选题库，确定吗？`)) return;
    TOPIC_SEED.forEach(t => Store.addTopic(Object.assign({}, t)));
    Store.data.topicsMeta = { updatedAt: new Date().toISOString(), updatedBy: (Store.getCurrentUser() || {}).name || '' };
    Store.save();
    Views.render();
    Utils.showToast(`已导入 ${TOPIC_SEED.length} 条选题`, 'success');
  },

  _cycleProgress(t) {
    const order = ['', '进行中', '已完成'];
    const cur = String(t.progress || '').trim();
    const i = order.indexOf(cur);
    const next = order[(i + 1) % order.length];
    Store.updateTopic(t.id, { progress: next });
    Store.data.topicsMeta = { updatedAt: new Date().toISOString(), updatedBy: (Store.getCurrentUser() || {}).name || '' };
    Store.save();
    Views.render();
  },

  /* ---------- 渲染 ---------- */
  render(projectId) {
    const card = Utils.el('div', { className: 'xfx-tp-card' });
    const all = Store.getTopics().slice();

    /* 标题栏 */
    const head = Utils.el('div', { className: 'xfx-tp-head' });
    head.appendChild(Utils.el('div', { className: 'xfx-tp-title' }, [
      Utils.el('span', { textContent: '💡' }),
      Utils.el('span', { textContent: '选题库' }),
      Utils.el('span', { className: 'xfx-tp-hint', textContent: '· 收集灵感与对标，确认后再排进发布排期' }),
    ]));

    const right = Utils.el('div', { className: 'xfx-tp-head-right' });
    right.appendChild(Utils.el('span', { className: 'xfx-tp-count', textContent: `共 ${all.length} 条` }));
    if (all.length === 0 && (typeof TOPIC_SEED !== 'undefined' && TOPIC_SEED.length)) {
      right.appendChild(Utils.el('button', {
        className: 'xfx-tp-import', type: 'button',
        title: `把 Excel「选题库」原有的 ${TOPIC_SEED.length} 条选题导入进来`,
        textContent: `导入 Excel 原始选题（${TOPIC_SEED.length}）`,
        onclick: () => this._importSeed(),
      }));
    }
    right.appendChild(Utils.el('button', {
      className: 'xfx-tp-add', type: 'button', textContent: '+ 新增选题',
      onclick: () => this._startEdit(null),
    }));
    head.appendChild(right);
    card.appendChild(head);

    /* 工具条：搜索 + 进度筛选 */
    const bar = Utils.el('div', { className: 'xfx-tp-bar' });
    const search = Utils.el('input', {
      className: 'xfx-tp-search',
      type: 'search',
      placeholder: '搜索标题、链接、来源或分析…',
    });
    search.value = this._q;
    search.addEventListener('input', () => {
      this._q = search.value;
      this._rerenderList();
    });
    bar.appendChild(search);

    const chips = Utils.el('div', { className: 'xfx-tp-chips' });
    const counts = { all: all.length, empty: 0, doing: 0, done: 0 };
    all.forEach(t => { counts[this.progressMeta(t.progress).key === 'todo' ? 'empty' : this.progressMeta(t.progress).key]++; });
    [
      { id: 'all', label: '全部', n: counts.all },
      { id: 'empty', label: '未开始', n: counts.empty },
      { id: 'doing', label: '进行中', n: counts.doing },
      { id: 'done', label: '已完成', n: counts.done },
    ].forEach(f => {
      chips.appendChild(Utils.el('button', {
        className: 'xfx-tp-chip' + (this._filter === f.id ? ' active' : ''),
        type: 'button',
      }, [
        Utils.el('span', { textContent: f.label }),
        Utils.el('span', { className: 'xfx-tp-chip-n', textContent: String(f.n) }),
      ]));
      const btn = chips.lastChild;
      btn.addEventListener('click', () => { this._filter = f.id; Views.render(); });
    });
    bar.appendChild(chips);
    card.appendChild(bar);

    /* 表格 */
    const wrap = Utils.el('div', { className: 'xfx-tp-table-wrap' });
    card.appendChild(wrap);
    this._tableWrap = wrap;
    this._renderTable(wrap);

    return card;
  },

  // 搜索/筛选时只重绘表格，避免输入框失焦
  _rerenderList() {
    if (this._tableWrap && this._tableWrap.isConnected) this._renderTable(this._tableWrap);
  },

  _renderTable(wrap) {
    wrap.innerHTML = '';
    const all = Store.getTopics().slice();
    const rows = all.filter(t => this._match(t));

    // 新增 / 编辑中的表单直接置顶
    if (this._editing === 'new') {
      wrap.appendChild(this._renderForm(null));
    }

    if (all.length === 0 && this._editing !== 'new') {
      wrap.appendChild(Utils.el('div', { className: 'xfx-tp-empty' }, [
        Utils.el('div', { className: 'xfx-tp-empty-icon', textContent: '💡' }),
        Utils.el('div', { textContent: '选题库还是空的' }),
        Utils.el('div', {
          className: 'xfx-tp-empty-sub',
          textContent: '点右上角「+ 新增选题」，把看到的对标内容存进来',
        }),
      ]));
      return;
    }

    if (rows.length === 0 && this._editing !== 'new') {
      wrap.appendChild(Utils.el('div', { className: 'xfx-tp-empty' }, [
        Utils.el('div', { className: 'xfx-tp-empty-icon', textContent: '🔍' }),
        Utils.el('div', { textContent: '没有匹配的选题' }),
      ]));
      return;
    }

    const table = Utils.el('table', { className: 'xfx-tp-table' });

    // 表头（与 Excel 一致）
    const thead = Utils.el('thead');
    const trh = Utils.el('tr');
    [
      { k: 'title', label: '标题', w: '' },
      { k: 'url', label: '超链接', w: 'xfx-tp-col-url' },
      { k: 'shots', label: '截图', w: 'xfx-tp-col-shots' },
      { k: 'source', label: '来源', w: 'xfx-tp-col-source' },
      { k: 'analysis', label: '分析', w: 'xfx-tp-col-analysis' },
      { k: 'progress', label: '进度', w: 'xfx-tp-col-progress' },
      { k: 'ops', label: '操作', w: 'xfx-tp-col-ops' },
    ].forEach(c => {
      trh.appendChild(Utils.el('th', { className: c.w, textContent: c.label }));
    });
    thead.appendChild(trh);
    table.appendChild(thead);

    const tbody = Utils.el('tbody');
    rows.forEach(t => {
      if (this._editing === t.id) {
        tbody.appendChild(this._renderForm(t));
        return;
      }
      tbody.appendChild(this._renderRow(t));
    });
    table.appendChild(tbody);
    wrap.appendChild(table);
  },

  _renderRow(t) {
    const pm = this.progressMeta(t.progress);
    const tr = Utils.el('tr', { className: 'xfx-tp-row' });

    // 标题
    tr.appendChild(Utils.el('td', { className: 'xfx-tp-c-title' }, [
      Utils.el('div', { className: 'xfx-tp-title-text', textContent: t.title || '（未命名）' }),
    ]));

    // 超链接
    const urlTd = Utils.el('td', { className: 'xfx-tp-col-url' });
    if (t.url) {
      let host = '';
      try { host = new URL(t.url).hostname.replace(/^www\./, ''); } catch (e) { host = ''; }
      urlTd.appendChild(Utils.el('a', {
        className: 'xfx-tp-link',
        href: t.url,
        target: '_blank',
        rel: 'noopener noreferrer',
        title: t.url,
        textContent: host || '打开链接',
      }));
    } else {
      urlTd.appendChild(Utils.el('span', { className: 'xfx-tp-muted', textContent: '—' }));
    }
    tr.appendChild(urlTd);

    // 截图
    const shotTd = Utils.el('td', { className: 'xfx-tp-col-shots' });
    const shots = Array.isArray(t.shots) ? t.shots : [];
    if (shots.length) {
      const box = Utils.el('div', { className: 'xfx-tp-shots' });
      shots.slice(0, 3).forEach(name => {
        box.appendChild(Utils.el('span', { className: 'xfx-tp-shot', title: name, textContent: '🖼' }));
      });
      if (shots.length > 3) {
        box.appendChild(Utils.el('span', { className: 'xfx-tp-shot-more', textContent: `+${shots.length - 3}` }));
      }
      shotTd.appendChild(box);
    } else {
      shotTd.appendChild(Utils.el('span', { className: 'xfx-tp-muted', textContent: '—' }));
    }
    tr.appendChild(shotTd);

    // 来源
    tr.appendChild(Utils.el('td', { className: 'xfx-tp-col-source' }, [
      Utils.el('span', {
        className: 'xfx-tp-src' + (t.source ? '' : ' is-empty'),
        textContent: t.source || '—',
      }),
    ]));

    // 分析（可展开/收起）
    const anTd = Utils.el('td', { className: 'xfx-tp-col-analysis' });
    if (t.analysis) {
      const clipped = this._isClipped(t.analysis);
      const txt = Utils.el('div', {
        className: 'xfx-tp-analysis' + (clipped ? ' clipped' : ''),
        textContent: t.analysis,
      });
      anTd.appendChild(txt);
      if (clipped) {
        const more = Utils.el('button', { className: 'xfx-tp-more', type: 'button', textContent: '展开全文' });
        more.addEventListener('click', () => {
          const on = txt.classList.toggle('clipped');
          more.textContent = on ? '展开全文' : '收起';
        });
        anTd.appendChild(more);
      }
    } else {
      anTd.appendChild(Utils.el('span', { className: 'xfx-tp-muted', textContent: '—' }));
    }
    tr.appendChild(anTd);

    // 进度（点击循环切换）
    const pgTd = Utils.el('td', { className: 'xfx-tp-col-progress' });
    pgTd.appendChild(Utils.el('button', {
      className: 'xfx-tp-pg pg-' + pm.key,
      type: 'button',
      title: '点击切换进度：未开始 → 进行中 → 已完成',
      textContent: pm.label,
      onclick: () => this._cycleProgress(t),
    }));
    tr.appendChild(pgTd);

    // 操作
    const opsTd = Utils.el('td', { className: 'xfx-tp-col-ops' });
    const ops = Utils.el('div', { className: 'xfx-tp-ops' });
    ops.appendChild(Utils.el('button', {
      className: 'xfx-tp-op', type: 'button', textContent: '编辑',
      onclick: () => this._startEdit(t),
    }));
    ops.appendChild(Utils.el('button', {
      className: 'xfx-tp-op danger', type: 'button', textContent: '删除',
      onclick: () => this._remove(t),
    }));
    opsTd.appendChild(ops);
    tr.appendChild(opsTd);

    return tr;
  },

  _isClipped(text) {
    return String(text || '').length > 90;
  },

  _renderForm(t) {
    const d = this._draft || {};
    const isNew = !t;
    const tr = Utils.el('tr', { className: 'xfx-tp-form' });

    const td = Utils.el('td', { colspan: '7' });

    const box = Utils.el('div', { className: 'xfx-tp-form-box' });
    box.appendChild(Utils.el('div', {
      className: 'xfx-tp-form-head',
      textContent: isNew ? '新增选题' : '编辑选题',
    }));

    const grid = Utils.el('div', { className: 'xfx-tp-form-grid' });

    const mkField = (label, key, opts) => {
      const o = opts || {};
      const field = Utils.el('div', { className: 'xfx-tp-field' + (o.wide ? ' wide' : '') });
      field.appendChild(Utils.el('label', { className: 'xfx-tp-label', textContent: label }));
      let input;
      if (o.textarea) {
        input = Utils.el('textarea', { className: 'xfx-tp-in xfx-tp-in-' + key, rows: String(o.rows || 4) });
      } else if (o.select) {
        input = Utils.el('select', { className: 'xfx-tp-in xfx-tp-in-' + key });
        o.select.forEach(s => {
          input.appendChild(Utils.el('option', { value: s.value, textContent: s.label }));
        });
      } else {
        input = Utils.el('input', { className: 'xfx-tp-in xfx-tp-in-' + key, type: 'text' });
      }
      input.value = d[key] == null ? '' : d[key];
      const syncDraft = () => {
        // 防御：极端情况下（如渲染中途被外部替换）_draft 可能已被清空
        if (!this._draft) this._draft = {};
        this._draft[key] = input.value;
      };
      input.addEventListener('input', syncDraft);
      input.addEventListener('change', syncDraft);
      field.appendChild(input);
      return field;
    };

    grid.appendChild(mkField('标题', 'title', { wide: true }));
    grid.appendChild(mkField('超链接', 'url', { wide: true }));
    grid.appendChild(mkField('来源', 'source'));
    grid.appendChild(mkField('进度', 'progress', {
      select: TOPIC_PROGRESS.map(p => ({ value: p.key, label: p.label })),
    }));
    grid.appendChild(mkField('截图文件名（多个用逗号分隔）', 'shotsText'));
    grid.appendChild(mkField('分析', 'analysis', { textarea: true, rows: 5, wide: true }));

    // 截图字段单独处理：草稿里存数组，表单里是逗号串
    if (!this._draft) this._draft = {};
    if (this._draft.shotsText === undefined) {
      this._draft.shotsText = (Array.isArray(d.shots) ? d.shots : []).join(',');
    }
    const shotsInput = grid.querySelector('.xfx-tp-in-shotsText');
    if (shotsInput) {
      shotsInput.value = this._draft.shotsText || '';
      shotsInput.addEventListener('input', () => {
        if (!this._draft) this._draft = {};
        this._draft.shotsText = shotsInput.value;
      });
    }

    box.appendChild(grid);

    const foot = Utils.el('div', { className: 'xfx-tp-form-foot' });
    foot.appendChild(Utils.el('button', {
      className: 'xfx-tp-btn ghost', type: 'button', textContent: '取消',
      onclick: () => this._cancelEdit(),
    }));
    foot.appendChild(Utils.el('button', {
      className: 'xfx-tp-btn primary', type: 'button', textContent: '保存',
      onclick: () => {
        if (this._draft && this._draft.shotsText !== undefined) {
          this._draft.shots = String(this._draft.shotsText || '')
            .split(/[,，、\n]/).map(s => s.trim()).filter(Boolean);
        }
        this._save();
      },
    }));
    box.appendChild(foot);

    td.appendChild(box);
    tr.appendChild(td);
    return tr;
  },
};

/* ---------- ② 剧集 ---------- */
const EpisodePanel = {
  render(projectId) {
    const eps = (Store.getEpisodes(projectId) || []).slice();
    const card = Utils.el('div', { className: 'xfx-ep-card' });

    const head = Utils.el('div', { className: 'xfx-rel-head' });
    head.appendChild(Utils.el('div', { className: 'xfx-rel-title' }, [
      Utils.el('span', { textContent: '🎬' }),
      Utils.el('span', { textContent: '剧集' }),
    ]));
    head.appendChild(Utils.el('span', { className: 'xfx-rel-count', textContent: `${eps.length} 个` }));
    card.appendChild(head);

    if (eps.length === 0) {
      card.appendChild(Utils.el('div', { className: 'xfx-rel-empty small' }, [
        Utils.el('div', { textContent: '还没有剧集' }),
        Utils.el('div', { className: 'xfx-rel-empty-sub', textContent: '点右上角「+ 新建剧集」开始' }),
      ]));
      return card;
    }

    // 未完成在前，已完成沉底
    eps.sort((a, b) => {
      const A = (a.status === 'done' || a.progress >= 100) ? 1 : 0;
      const B = (b.status === 'done' || b.progress >= 100) ? 1 : 0;
      if (A !== B) return A - B;
      return String(b.createdAt || '').localeCompare(String(a.createdAt || ''));
    });

    const list = Utils.el('div', { className: 'xfx-ep-list' });
    eps.forEach(ep => {
      const tasks = Store.getTasks(ep.id) || [];
      const done = tasks.filter(t => t.status === 'done').length;
      const pct = tasks.length ? Math.round(done / tasks.length * 100) : (ep.progress || 0);
      const isDone = ep.status === 'done' || pct >= 100;

      const row = Utils.el('div', {
        className: 'xfx-ep-row' + (isDone ? ' done' : ''),
        title: '点击定位到该剧集',
        onclick: () => EpisodeFocus.go(ep.id),
      });

      row.appendChild(Utils.el('span', {
        className: 'xfx-ep-state',
        textContent: isDone ? '已完成' : '进行中',
      }));
      row.appendChild(Utils.el('div', { className: 'xfx-ep-main' }, [
        Utils.el('div', { className: 'xfx-ep-name', textContent: ep.name }),
        Utils.el('div', {
          className: 'xfx-ep-sub',
          textContent: `${done}/${tasks.length} 项 · 起点 ${ep.anchorDate || '—'}`,
        }),
      ]));

      const bar = Utils.el('div', { className: 'xfx-ep-bar' });
      const fill = Utils.el('div', { className: 'xfx-ep-fill' });
      fill.style.width = Math.max(0, Math.min(100, pct)) + '%';
      if (isDone) fill.classList.add('done');
      bar.appendChild(fill);
      row.appendChild(bar);
      row.appendChild(Utils.el('span', { className: 'xfx-ep-pct', textContent: pct + '%' }));

      list.appendChild(row);
    });
    card.appendChild(list);
    return card;
  },
};

/* ---------- ③ 跟进重要事宜（v3.10.0） ----------
   取代原来的「相关人员」：这里只放「需要强调、需要拉人跟上的事」。
   两种来源：
     ① 手动录入 —— 自己写清楚是什么事、卡在哪一步、找谁跟进；
     ② 关联剧集任务 —— 从某个剧集里挑一个具体任务拉进来，
        面板会实时读出这个任务当前做到哪一步，点一下直接跳过去。
   数据结构见 Store.getFollowUps。 */
const FollowUpPanel = {
  LEVELS: [
    { key: 'high', label: '重要且紧急' },
    { key: 'normal', label: '需跟进' },
  ],

  levelMeta(key) {
    return this.LEVELS.find(l => l.key === key) || this.LEVELS[1];
  },

  // 关联任务的实时状态（不落库，每次渲染现读）
  sourceStatus(item) {
    const s = item && item.source;
    if (!s || !s.taskId) return null;
    const t = (Store.data.tasks || []).find(x => x.id === s.taskId);
    if (!t) return { key: 'gone', label: '原任务已删除' };
    const map = {
      todo: { key: 'todo', label: '未开始' },
      progress: { key: 'editing', label: '进行中' },
      done: { key: 'done', label: '已完成' },
    };
    return map[t.status] || { key: 'todo', label: '未开始' };
  },

  // 未完成在前 → 重要且紧急在前 → 有截止日的按日期升序 → 无截止日沉底
  sortItems(list) {
    return (list || []).slice().sort((a, b) => {
      const ad = a.done ? 1 : 0, bd = b.done ? 1 : 0;
      if (ad !== bd) return ad - bd;
      const ah = a.level === 'high' ? 0 : 1, bh = b.level === 'high' ? 0 : 1;
      if (ah !== bh) return ah - bh;
      const adue = a.due || '9999-12-31', bdue = b.due || '9999-12-31';
      if (adue !== bdue) return adue < bdue ? -1 : 1;
      return (b.createdAt || 0) - (a.createdAt || 0);
    });
  },

  dueText(due) {
    if (!due) return '';
    const p = String(due).split('-');
    if (p.length < 3) return due;
    const today = new Date();
    const todayStr = Utils.formatDate(today);
    const same = due.slice(0, 4) === todayStr.slice(0, 4);
    const base = same ? `${+p[1]}月${+p[2]}日` : `${p[0]}年${+p[1]}月${+p[2]}日`;
    if (due === todayStr) return `${base}（今天）`;
    const diff = Math.round((new Date(+p[0], +p[1] - 1, +p[2]) - new Date(today.getFullYear(), today.getMonth(), today.getDate())) / 86400000);
    if (diff < 0) return `${base}（逾期 ${-diff} 天）`;
    if (diff <= 3) return `${base}（还剩 ${diff} 天）`;
    return base;
  },

  render(projectId) {
    const all = this.sortItems(Store.getFollowUps(projectId));
    const open = all.filter(x => !x.done).length;
    const card = Utils.el('div', { className: 'xfx-fu-card' });

    const head = Utils.el('div', { className: 'xfx-rel-head' });
    head.appendChild(Utils.el('div', { className: 'xfx-rel-title' }, [
      Utils.el('span', { textContent: '📌' }),
      Utils.el('span', { textContent: '跟进重要事宜' }),
      Utils.el('span', {
        className: 'xfx-rel-count' + (open ? ' warn' : ''),
        textContent: open ? `${open} 项待跟进` : '全部已跟进',
      }),
    ]));

    const act = Utils.el('div', { className: 'xfx-fu-acts' });
    act.appendChild(Utils.el('button', {
      className: 'xfx-fu-btn ghost', textContent: '🔗 关联剧集任务',
      title: '从某个剧集里挑一个具体任务拉进来跟进',
      onclick: () => this.openLinkPicker(projectId),
    }));
    act.appendChild(Utils.el('button', {
      className: 'xfx-fu-btn primary', textContent: '＋ 手动录入',
      title: '自己写一条需要跟进的事',
      onclick: () => this.openForm(projectId, null),
    }));
    head.appendChild(act);
    card.appendChild(head);

    if (all.length === 0) {
      card.appendChild(Utils.el('div', { className: 'xfx-rel-empty small' }, [
        Utils.el('div', { textContent: '还没有需要重点跟进的事' }),
        Utils.el('div', {
          className: 'xfx-rel-empty-sub',
          textContent: '「＋ 手动录入」自己写一条，或「🔗 关联剧集任务」把某个剧集里的具体任务拉进来',
        }),
      ]));
      return card;
    }

    const list = Utils.el('div', { className: 'xfx-fu-list' });
    all.forEach(item => {
      const owner = item.ownerId ? Store.getUser(item.ownerId) : null;
      const st = this.sourceStatus(item);
      const lv = this.levelMeta(item.level);

      const row = Utils.el('div', {
        className: 'xfx-fu-row lv-' + item.level + (item.done ? ' done' : ''),
      });

      // 完成勾选
      const cb = Utils.el('button', {
        className: 'xfx-fu-check' + (item.done ? ' on' : ''),
        title: item.done ? '标记为未跟进' : '标记为已跟进',
        textContent: item.done ? '✓' : '',
      });
      cb.addEventListener('click', (e) => {
        e.stopPropagation();
        Store.updateFollowUp(projectId, item.id, { done: !item.done });
        Views.render();
      });
      row.appendChild(cb);

      const main = Utils.el('div', { className: 'xfx-fu-main' });

      const topLine = Utils.el('div', { className: 'xfx-fu-top' });
      topLine.appendChild(Utils.el('span', {
        className: 'xfx-fu-level' + (item.level === 'high' ? ' high' : ''),
        textContent: item.level === 'high' ? '🔥' : '·',
        title: lv.label,
      }));
      topLine.appendChild(Utils.el('span', { className: 'xfx-fu-title', textContent: item.title || '（未命名事项）' }));
      if (item.due) {
        topLine.appendChild(Utils.el('span', {
          className: 'xfx-fu-due' + (item.done ? '' : (this._isOverdue(item.due) ? ' over' : '')),
          textContent: '📅 ' + this.dueText(item.due),
        }));
      }
      main.appendChild(topLine);

      if (item.note) {
        main.appendChild(Utils.el('div', { className: 'xfx-fu-note', textContent: item.note }));
      }

      const meta = Utils.el('div', { className: 'xfx-fu-meta' });
      if (item.source) {
        const link = Utils.el('button', {
          className: 'xfx-fu-src',
          title: item.source.taskId ? '点击跳到这个任务所在的剧集' : '关联的剧集',
          onclick: (e) => { e.stopPropagation(); this.jump(item.source); },
        }, [
          Utils.el('span', { textContent: '🔗' }),
          Utils.el('span', {
            className: 'xfx-fu-src-txt',
            textContent: [item.source.episodeName, item.source.taskName].filter(Boolean).join(' · '),
          }),
        ]);
        meta.appendChild(link);
        if (st) {
          meta.appendChild(Utils.el('span', {
            className: 'xfx-fu-st st-' + st.key,
            textContent: st.label,
          }));
        }
      } else {
        meta.appendChild(Utils.el('span', { className: 'xfx-fu-src manual', textContent: '✍️ 手动录入' }));
      }
      if (owner) {
        meta.appendChild(Utils.el('span', { className: 'xfx-fu-owner' }, [
          Utils.el('span', { className: 'xfx-fu-av', textContent: owner.avatar || '👤' }),
          Utils.el('span', { textContent: owner.name }),
        ]));
      }

      const ops = Utils.el('div', { className: 'xfx-fu-ops' });
      ops.appendChild(Utils.el('button', {
        className: 'xfx-fu-op', textContent: '编辑', title: '编辑这条跟进事项',
        onclick: (e) => { e.stopPropagation(); this.openForm(projectId, item.id); },
      }));
      ops.appendChild(Utils.el('button', {
        className: 'xfx-fu-op del', textContent: '删除', title: '删除这条跟进事项',
        onclick: (e) => {
          e.stopPropagation();
          if (!confirm(`删除「${item.title || '未命名事项'}」？`)) return;
          Store.deleteFollowUp(projectId, item.id);
          Utils.showToast('已删除', 'success');
          Views.render();
        },
      }));
      meta.appendChild(ops);

      main.appendChild(meta);
      row.appendChild(main);
      list.appendChild(row);
    });
    card.appendChild(list);
    return card;
  },

  _isOverdue(due) {
    if (!due) return false;
    return due < Utils.formatDate(new Date());
  },

  // 跳到来源剧集
  jump(source) {
    if (!source || !source.episodeId) return;
    Modals.close();
    EpisodeFocus.go(source.episodeId);
    setTimeout(() => Views.render(), 50);
    Utils.showToast(`已定位到《${source.episodeName || '剧集'}》`, 'success');
  },

  /* ---------- 手动录入 / 编辑表单 ---------- */
  openForm(projectId, itemId, preset) {
    const existing = itemId ? (Store.getFollowUps(projectId) || []).find(x => x.id === itemId) : null;
    const isNew = !existing;
    const src = (existing && existing.source) || (preset && preset.source) || null;

    Modals.close();
    const overlay = Utils.el('div', {
      className: 'modal-overlay',
      onclick: (e) => { if (e.target === overlay) Modals.close(); },
    });
    const modal = Utils.el('div', { className: 'modal modal-rel' });
    modal.appendChild(Utils.el('div', { className: 'modal-header' }, [
      Utils.el('div', { className: 'modal-title', textContent: (isNew ? '📌 新增跟进事项' : '📌 编辑跟进事项') }),
      Utils.el('button', { className: 'modal-close', textContent: '×', onclick: () => Modals.close() }),
    ]));

    const body = Utils.el('div', { className: 'modal-body xfx-rel-form xfx-fu-form' });

    const titleInput = Utils.el('input', {
      type: 'text', className: 'xfx-rel-f-name', maxlength: '60',
      placeholder: '要跟进的事，例：第 12 期封面对齐品牌色',
    });
    titleInput.value = existing ? (existing.title || '') : (preset && preset.title) || '';

    const noteInput = Utils.el('textarea', {
      className: 'xfx-rel-f-note', rows: '3', maxlength: '300',
      placeholder: '一句话写清卡在哪、要谁配合。例：等设计返图，周四前没到就换备选封面',
    });
    noteInput.value = existing ? (existing.note || '') : '';

    const ownerSel = Utils.el('select', { className: 'xfx-rel-f-status' });
    ownerSel.appendChild(Utils.el('option', { value: '', textContent: '未指定' }));
    Store.getUsers().forEach(u => {
      ownerSel.appendChild(Utils.el('option', { value: u.id, textContent: `${u.avatar || ''} ${u.name}` }));
    });
    ownerSel.value = (existing && existing.ownerId) || '';

    const dueInput = Utils.el('input', { type: 'date', className: 'xfx-rel-f-date' });
    dueInput.value = (existing && existing.due) || '';

    const levelSel = Utils.el('select', { className: 'xfx-rel-f-status' });
    this.LEVELS.forEach(l => levelSel.appendChild(Utils.el('option', { value: l.key, textContent: l.label })));
    levelSel.value = (existing && existing.level) || (preset && preset.level) || 'normal';

    const row = (labelText, ctrl) => Utils.el('label', { className: 'xfx-rel-f-row' }, [
      Utils.el('span', { className: 'xfx-rel-f-label', textContent: labelText }),
      ctrl,
    ]);

    body.appendChild(row('事项', titleInput));
    body.appendChild(row('备注', noteInput));
    body.appendChild(row('跟进人', ownerSel));
    body.appendChild(row('截止日', dueInput));
    body.appendChild(row('重要度', levelSel));

    // 来源（关联的任务）—— 可以在保存前直接就地解除关联
    let keepSource = !!src;
    const srcBox = Utils.el('div', { className: 'xfx-fu-form-src' });
    const renderSrc = () => {
      srcBox.innerHTML = '';
      srcBox.classList.remove('muted');
      if (keepSource && src) {
        srcBox.appendChild(Utils.el('span', {
          className: 'xfx-fu-src-txt',
          textContent: '🔗 已关联：' + [src.episodeName, src.taskName].filter(Boolean).join(' · '),
        }));
        srcBox.appendChild(Utils.el('button', {
          className: 'xfx-fu-op del', textContent: '取消关联', type: 'button',
          onclick: (e) => { e.preventDefault(); keepSource = false; renderSrc(); },
        }));
      } else {
        srcBox.classList.add('muted');
        srcBox.appendChild(Utils.el('span', {
          textContent: src
            ? '已解除关联，保存后变为纯手动事项'
            : '💡 这是纯手动事项；想关联剧集任务就关掉这里，点「🔗 关联剧集任务」',
        }));
      }
    };
    renderSrc();
    body.appendChild(srcBox);

    const doneCb = Utils.el('input', { type: 'checkbox' });
    doneCb.checked = !!(existing && existing.done);
    if (!isNew) {
      body.appendChild(Utils.el('label', { className: 'xfx-fu-form-done' }, [
        doneCb,
        Utils.el('span', { textContent: '已跟进完成（勾上后会置灰并沉到最后）' }),
      ]));
    }

    const foot = Utils.el('div', { className: 'modal-footer' });
    foot.appendChild(Utils.el('button', {
      className: 'btn btn-ghost', textContent: '取消', onclick: () => Modals.close(),
    }));
    foot.appendChild(Utils.el('button', {
      className: 'btn btn-primary', textContent: isNew ? '添加' : '保存',
      onclick: () => {
        const title = String(titleInput.value || '').trim();
        if (!title) {
          Utils.showToast('先写一句「什么事」再保存', 'warning');
          titleInput.focus();
          return;
        }
        const payload = {
          title: title,
          note: String(noteInput.value || '').trim().slice(0, 300),
          ownerId: ownerSel.value || '',
          due: dueInput.value || '',
          level: levelSel.value,
          source: keepSource ? src : null,
        };
        if (isNew) Store.addFollowUp(projectId, payload);
        else Store.updateFollowUp(projectId, itemId, Object.assign({}, payload, { done: doneCb.checked }));
        Modals.close();
        Utils.showToast(isNew ? '已加入跟进清单' : '已更新', 'success');
        Views.render();
      },
    }));
    body.appendChild(foot);

    modal.appendChild(body);
    overlay.appendChild(modal);
    document.getElementById('modalContainer').appendChild(overlay);
    setTimeout(() => { try { titleInput.focus(); } catch (e) { /* ignore */ } }, 50);
  },

  /* ---------- 从剧集里挑一个任务关联过来 ---------- */
  openLinkPicker(projectId) {
    const eps = (Store.getEpisodes(projectId) || []).slice();

    Modals.close();
    const overlay = Utils.el('div', {
      className: 'modal-overlay',
      onclick: (e) => { if (e.target === overlay) Modals.close(); },
    });
    const modal = Utils.el('div', { className: 'modal modal-rel xfx-fu-picker-modal' });
    modal.appendChild(Utils.el('div', { className: 'modal-header' }, [
      Utils.el('div', { className: 'modal-title', textContent: '🔗 关联剧集里的任务' }),
      Utils.el('button', { className: 'modal-close', textContent: '×', onclick: () => Modals.close() }),
    ]));

    const body = Utils.el('div', { className: 'modal-body xfx-fu-picker' });

    if (eps.length === 0) {
      body.appendChild(Utils.el('div', { className: 'xfx-rel-empty small' }, [
        Utils.el('div', { textContent: '这个项目还没有剧集' }),
        Utils.el('div', { className: 'xfx-rel-empty-sub', textContent: '先去建一个剧集，再回来关联具体任务' }),
      ]));
    } else {
      const hint = Utils.el('div', { className: 'xfx-fu-picker-tip' });
      hint.appendChild(Utils.el('span', { textContent: '点任意一个任务即可拉进跟进清单，会自动带上「剧集 · 任务」的名字。' }));
      body.appendChild(hint);

      // 未完成剧集在前
      eps.sort((a, b) => {
        const A = (a.status === 'done' || a.progress >= 100) ? 1 : 0;
        const B = (b.status === 'done' || b.progress >= 100) ? 1 : 0;
        if (A !== B) return A - B;
        return String(b.createdAt || '').localeCompare(String(a.createdAt || ''));
      });

      eps.forEach(ep => {
        const tasks = Store.getTasks(ep.id) || [];
        const grp = Utils.el('div', { className: 'xfx-fu-pk-grp' });
        grp.appendChild(Utils.el('div', { className: 'xfx-fu-pk-ep' }, [
          Utils.el('span', { className: 'xfx-fu-pk-ep-name', textContent: ep.name }),
          Utils.el('span', { className: 'xfx-fu-pk-ep-cnt', textContent: tasks.length ? `${tasks.length} 项` : '无任务' }),
        ]));

        if (tasks.length === 0) {
          grp.appendChild(Utils.el('div', { className: 'xfx-fu-pk-none', textContent: '这个剧集还没有任务' }));
        }
        tasks.forEach(t => {
          const stMap = { todo: '未开始', progress: '进行中', done: '已完成' };
          const btn = Utils.el('button', { className: 'xfx-fu-pk-task st-' + (t.status === 'done' ? 'done' : t.status === 'progress' ? 'editing' : 'todo') }, [
            Utils.el('span', { className: 'xfx-fu-pk-task-name', textContent: t.name }),
            Utils.el('span', { className: 'xfx-fu-pk-task-st', textContent: stMap[t.status] || '未开始' }),
            Utils.el('span', {
              className: 'xfx-fu-pk-task-who',
              textContent: t.assigneeId ? (Store.getUser(t.assigneeId) || {}).name || '' : '',
            }),
          ]);
          btn.addEventListener('click', () => {
            this.openForm(projectId, null, {
              source: {
                episodeId: ep.id,
                taskId: t.id,
                episodeName: ep.name,
                taskName: t.name,
              },
              title: `${ep.name} · ${t.name}`,
              level: 'normal',
            });
          });
          grp.appendChild(btn);
        });
        body.appendChild(grp);
      });
    }

    const foot = Utils.el('div', { className: 'modal-footer' });
    foot.appendChild(Utils.el('button', {
      className: 'btn btn-ghost', textContent: '关闭', onclick: () => Modals.close(),
    }));
    foot.appendChild(Utils.el('button', {
      className: 'btn btn-primary', textContent: '＋ 改成手动录入',
      onclick: () => this.openForm(projectId, null),
    }));
    body.appendChild(foot);

    modal.appendChild(body);
    overlay.appendChild(modal);
    document.getElementById('modalContainer').appendChild(overlay);
  },
};

const Views = {
  currentView: 'hourly',  // schedule | hourly | gantt | analysis
  currentTab: 'p1',         // p1 | p2 | p3 | schedule_u1 | schedule_u2
  overviewTab: 'release',   // v3.8.8 顶部功能区：release | episodes | crew
  calendarDate: new Date(),
  statusFilter: 'all',
  // 数据分析页：时间维度
  analysisRange: 'week',    // day | week | month | year
  analysisAnchor: new Date(), // 锚定日期（用于计算区间）

  render() {
    try {
      this.renderSidebar();
      this.renderTabBar();
      this.renderContent();
      this.renderConflictBadge();
      this.syncNavActive();
    } catch (err) {
      console.error('Render error:', err);
      const container = document.getElementById('viewContainer');
      if (container) container.innerHTML = `<div class="empty-state"><div class="empty-state-icon">⚠️</div><div class="empty-state-text">页面渲染失败：${err.message}</div></div>`;
    }
  },

  // 同步侧边栏顶部 nav 的 active class
  syncNavActive() {
    document.querySelectorAll('.nav-item').forEach(n => {
      n.classList.toggle('active', n.dataset.view === this.currentView);
    });
  },

  // 渲染侧边栏
  renderSidebar() {
    // 用户选择器
    const select = document.getElementById('currentUserSelect');
    select.innerHTML = '';
    Store.getUsers().forEach(u => {
      const opt = Utils.el('option', { value: u.id, textContent: `${u.avatar} ${u.name} (${u.role})` });
      if (u.id === Store.data.currentUser) opt.selected = true;
      select.appendChild(opt);
    });

    // 工作任务：仅业务项目
    const filters = document.getElementById('projectFilters');
    filters.innerHTML = '';
    Store.getProjects().forEach(p => {
      const item = Utils.el('div', {
        className: 'project-filter-item' + (this.currentTab === p.id ? ' active' : ''),
        onclick: () => { this.currentView = 'schedule'; this.currentTab = p.id; this.render(); },
      }, [
        Utils.el('span', { className: 'project-color-dot', style: { background: p.color } }),
        Utils.el('span', { textContent: p.name }),
      ]);
      filters.appendChild(item);
    });

    // 日程窗口目录（v3.7.0 起读 cfg.scheduleWindows，列出所有「日程（小时）」窗口）
    const calendars = document.getElementById('calendarFilters');
    calendars.innerHTML = '';
    const todayStr = Utils.formatDate(new Date());
    Store.getScheduleWindows().forEach((w) => {
      // 今天还有多少未完成任务（按窗口绑定的用户筛选）
      const userId = w.assignedUserId;
      const assignedIds = new Set(userId ? [userId] : []);
      // 已排任务（HourlySchedule.scheduledTasks，按 ownerUserId 过滤）
      const hourlyState = (typeof HourlySchedule !== 'undefined' && HourlySchedule.state) || null;
      let todayRemain = 0;
      if (hourlyState) {
        todayRemain += (hourlyState.scheduledTasks || []).filter(t =>
          t.date === todayStr && t.status !== 'done' && (t.ownerUserId === userId || (!t.ownerUserId && userId))).length;
      }
      // 容器列表里今天还有未拆完的也计入
      const windowsByUser = (hourlyState ? (hourlyState.containers || []) : []).filter(() => true);
      // 容器过滤按其 ownerUserId 或 关联的任务 assignee 筛
      const containerTodayRemain = windowsByUser.filter(c => {
        if (!hourlyState) return false;
        const taskIds = (c.splitHours || []).filter(sh => sh.date === todayStr);
        return taskIds.length > 0 && c.status !== 'split';
      }).length;
      todayRemain += containerTodayRemain;

      const item = Utils.el('div', {
        className: 'project-filter-item' + (this.currentTab === 'window:' + w.id ? ' active' : ''),
        title: `点击进入「${w.name}」日程窗口`,
        onclick: () => {
          this.currentView = 'hourly';
          this.currentTab = 'window:' + w.id;
          this.render();
        },
      }, [
        Utils.el('span', { className: 'project-color-dot', style: { background: w.color || '#88B4D4' } }),
        Utils.el('span', { className: 'sf-name', textContent: `${w.icon || '📅'} ${w.name}` }),
        Utils.el('span', {
          className: 'sf-count',
          textContent: todayRemain > 0 ? `${todayRemain}` : '·',
          style: { marginLeft: 'auto', fontSize: '11px', color: todayRemain > 0 ? 'var(--color-project-a)' : 'var(--text-tertiary)' },
        }),
      ]);
      calendars.appendChild(item);
    });
    // 目录下方加一行小提示 + 新建按钮
    const hint = Utils.el('div', {
      className: 'sidebar-section-hint',
      style: { fontSize: '11px', color: 'var(--text-tertiary)', marginTop: '6px', paddingLeft: '4px' },
    }, [
      Utils.el('span', { textContent: '点击顶部菜单 ' }),
      Utils.el('strong', { textContent: '+ 新建日程窗口', style: { color: 'var(--color-project-a)' } }),
      Utils.el('span', { textContent: ' 绑定新成员' }),
    ]);
    calendars.appendChild(hint);
  },

  // 渲染标签栏
  // 顶部横向功能区（v3.8.8）
  // 原「项目 / 日程窗口」标签栏与左侧边栏「工作任务 / 个人日程」完全重复，
  // 故改为功能性视图入口：本期排期 / 剧集 / 相关人员。
  renderTabBar() {
    const tabBar = document.getElementById('tabBar');
    tabBar.innerHTML = '';

    const tabs = [
      { id: 'release', name: '发布排期', icon: '🚀' },
      { id: 'episodes', name: '剧集', icon: '🎬' },
      { id: 'followups', name: '跟进重要事宜', icon: '📌' },
      { id: 'topics', name: '选题库', icon: '💡' },
    ];

    // 仅「总览」与小时日程视图显示；流水线总览/数据分析不显示
    const showTabs = ['schedule', 'hourly'].includes(this.currentView);
    if (!showTabs) {
      tabBar.style.display = 'none';
      document.getElementById('addEpisodeBtn').style.display = this.currentView === 'schedule' ? '' : 'none';
      return;
    }
    tabBar.style.display = 'flex';
    document.getElementById('addEpisodeBtn').style.display = '';

    // 只有「小福馨IP」有完整三件套；其它项目退化为「剧集」
    const projId = this._currentProjectId();
    const isIp = IpScheduleBoard.isOwnerProject(Store.getProject(projId));

    // 非 IP 项目时若停留在 release/crew，自动纠正到唯一可用的「剧集」，
    // 避免出现「高亮项却是禁用态」的错位。
    let active = this.overviewTab || 'release';
    if (!isIp && active !== 'episodes') active = 'episodes';

    tabs.forEach(tab => {
      const disabled = !isIp && tab.id !== 'episodes';
      const el = Utils.el('div', {
        className: 'tab ov-tab' + (active === tab.id ? ' active' : '') + (disabled ? ' disabled' : ''),
        title: disabled ? '该功能仅「小福馨IP」可用' : '',
        onclick: () => {
          if (disabled) {
            Utils.showToast('「' + tab.name + '」目前仅「小福馨IP」支持', 'info');
            return;
          }
          this.overviewTab = tab.id;
          // 三个区块都属于「项目总览」：无论当前在小时日程 / 数据分析 / 甘特，
          // 一律切回项目视图，否则点了没有落点。
          if (this.currentView !== 'schedule' || String(this.currentTab).startsWith('window:')) {
            this.currentView = 'schedule';
            this.currentTab = projId;
          }
          this.render();
          this._scrollToOverviewSection(tab.id);
        },
      }, [
        Utils.el('span', { className: 'tab-ico', textContent: tab.icon }),
        Utils.el('span', { textContent: tab.name }),
      ]);
      tabBar.appendChild(el);
    });

    // 右侧保留「+ 新建日程窗口」：侧边栏提示文案指向它，删了会断掉入口
    const addBtn = Utils.el('button', {
      className: 'tab-add-window',
      title: '新建日程窗口（绑定一个团队成员）',
      onclick: () => Modals.showAddScheduleWindow(),
    }, '+ 新建日程窗口');
    tabBar.appendChild(addBtn);
  },

  // 当前处于哪个项目的总览（window:tab 时回退到第一个业务项目）
  _currentProjectId() {
    if (this.currentTab && this.currentTab.startsWith('window:')) {
      const p = Store.getProjects()[0];
      return p ? p.id : 'p1';
    }
    return this.currentTab || 'p1';
  },

  // 点击顶部功能区后滚动到对应区块
  _scrollToOverviewSection(key) {
    const map = {
      release: '.xfx-rel-card',
      // 非 IP 项目没有 xfx-ep-card，退化为常规剧集卡片
      episodes: '.xfx-ep-card, .episode-card, .episodes-section, .project-view',
      followups: '.xfx-fu-card',
      topics: '.xfx-tp-card',
    };
    const sel = map[key];
    if (!sel) return;
    setTimeout(() => {
      const node = document.querySelector(sel);
      if (node && node.scrollIntoView) {
        node.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
      // 兜底：回到主内容顶部
      const box = document.getElementById('viewContainer');
      if (box) box.scrollTop = 0;
    }, 80);
  },

  // 渲染主内容
  renderContent() {
    const container = document.getElementById('viewContainer');
    container.innerHTML = '';

    if (this.currentView === 'schedule') {
      if (this.currentTab.startsWith('window:')) {
        // v3.7.0 起：日历 tab 是「日程窗口」，进入小时视图
        const windowId = this.currentTab.slice('window:'.length);
        this.currentView = 'hourly';
        this.renderContent();
        return;
      } else if (this.currentTab.startsWith('schedule_')) {
        const userId = this.currentTab.split('_')[1];
        container.appendChild(this.renderCalendarView(userId));
      } else {
        container.appendChild(this.renderProjectView(this.currentTab));
      }
    } else if (this.currentView === 'gantt') {
      container.appendChild(this.renderGanttView());
    } else if (this.currentView === 'analysis') {
      container.appendChild(this.renderAnalysisView());
    } else if (this.currentView === 'hourly') {
      // 小福馨 / Echo 等日程窗口：每个窗口可给任意成员用，不限定 u1/u2
      if (this.currentTab && this.currentTab.startsWith('window:')) {
        const windowId = this.currentTab.slice('window:'.length);
        const win = Store.getScheduleWindow(windowId);
        if (!win) {
          container.appendChild(this._hourlyWindowMissingEl());
          return;
        }
        container.appendChild(HourlySchedule.mount(win));
      } else {
        // 未指定窗口：取默认（currentUser 优先），给一个进入入口
        const win = Store.getScheduleWindow(Store.getDefaultScheduleWindowId());
        if (!win) {
          container.appendChild(this._hourlyWindowMissingEl());
          return;
        }
        this.currentTab = 'window:' + win.id;
        container.appendChild(HourlySchedule.mount(win));
      }
    }
  },

  // 「日程（小时）」找不到对应窗口时的占位
  _hourlyWindowMissingEl() {
    return Utils.el('div', { className: 'empty-state' }, [
      Utils.el('div', { className: 'empty-state-icon', textContent: '📅' }),
      Utils.el('div', { className: 'empty-state-text', textContent: '尚未创建任何日程窗口' }),
      Utils.el('div', {
        className: 'empty-state-hint',
        style: { marginTop: '12px', fontSize: '12px', color: 'var(--text-secondary)' },
      }, '点击顶部菜单 「+ 新建日程窗口」 即可创建' ),
    ]);
  },

  // 「日程（小时）」对当前用户不可用时的占位
  _hourlyForbiddenEl() {
    const user = Store.getCurrentUser();
    return Utils.el('div', { className: 'empty-state' }, [
      Utils.el('div', { className: 'empty-state-icon', textContent: '🔒' }),
      Utils.el('div', { className: 'empty-state-text', textContent: `「日程（小时）」模块仅对前两位成员开放，当前用户 ${user ? user.name : ''} 无权限` }),
      Utils.el('div', { className: 'empty-state-hint', textContent: '切换到"成员1（负责人）"或"成员2"后即可使用', style: { marginTop: '12px', fontSize: '12px', color: 'var(--text-secondary)' } }),
    ]);
  },

  // 渲染冲突徽章（v3.7.0 起不再提示冲突，始终隐藏）
  renderConflictBadge() {
    const badge = document.getElementById('conflictBadge');
    if (badge) badge.style.display = 'none';
  },

  /* ---- 项目视图 ---- */
  renderProjectView(projectId) {
    const project = Store.getProject(projectId);
    const episodes = Store.getEpisodes(projectId);
    const wrapper = Utils.el('div', { className: 'project-view' });

    // v3.8.5：取消「工作项默认负责人」面板。
    // v3.8.7：顶部改为「发布排期（两周） + 剧集 + 相关人员」三件套，月历降为可折叠区；
    // 仅「小福馨IP」专属，其他业务线不显示。
    if (IpScheduleBoard.isOwnerProject(project)) {
      const tab = this.overviewTab || 'release';

      // v3.8.10：发布月历已下线（用户反馈与「发布排期」两周视图重复），
      // 排期数据统一由「发布排期」维护；选题库与之并列，同样只在此项目出现。
      if (tab === 'topics') {
        wrapper.appendChild(TopicLibrary.render(project.id));
      } else {
        wrapper.appendChild(ReleaseBoard.render(project.id));

        const duo = Utils.el('div', { className: 'xfx-duo' });
        duo.appendChild(EpisodePanel.render(project.id));
        duo.appendChild(FollowUpPanel.render(project.id));
        wrapper.appendChild(duo);
      }
    }

    // 筛选栏（按剧集完结状态筛选，而非任务状态）
    const filterBar = Utils.el('div', { className: 'filter-bar' });
    ['all', 'todo', 'done'].forEach(status => {
      const labels = { all: '📋 全部', todo: '🚀 进行中', done: '✅ 已完成' };
      const chip = Utils.el('div', {
        className: 'filter-chip' + (this.statusFilter === status ? ' active' : ''),
        textContent: labels[status],
        onclick: () => { this.statusFilter = status; this.render(); },
      });
      filterBar.appendChild(chip);
    });
    wrapper.appendChild(filterBar);

    // 剧集筛选（纯剧集粒度，按整个剧集是否完结，不再按任务状态）：
    // 「全部」→ 进行中 + 已完成都显示
    // 「进行中」→ 只显示未完结剧集
    // 「已完成」→ 只显示已完结剧集
    let activeEpisodes, completedEpisodes;
    if (this.statusFilter === 'done') {
      activeEpisodes = [];
      completedEpisodes = episodes.filter(ep => ep.status === 'done');
    } else if (this.statusFilter === 'todo') {
      activeEpisodes = episodes.filter(ep => ep.status !== 'done');
      completedEpisodes = [];
    } else {
      activeEpisodes = episodes.filter(ep => ep.status !== 'done');
      completedEpisodes = episodes.filter(ep => ep.status === 'done');
    }

    if (episodes.length === 0) {
      wrapper.appendChild(Utils.el('div', { className: 'empty-state' }, [
        Utils.el('div', { className: 'empty-state-icon', textContent: '📋' }),
        Utils.el('div', { className: 'empty-state-text', textContent: '暂无剧集，点击右上角新建' }),
      ]));
      return wrapper;
    }

    // 没有任何剧集匹配筛选条件
    if (activeEpisodes.length === 0 && completedEpisodes.length === 0) {
      wrapper.appendChild(Utils.el('div', { className: 'empty-state' }, [
        Utils.el('div', { className: 'empty-state-icon', textContent: '🔍' }),
        Utils.el('div', { className: 'empty-state-text', textContent: '当前筛选条件下暂无剧集' }),
      ]));
      return wrapper;
    }

    // 激活剧集区
    if (activeEpisodes.length > 0) {
      const activeSection = Utils.el('div', { className: 'episode-section' }, [
        Utils.el('div', { className: 'episode-section-header' }, [
          Utils.el('span', { className: 'episode-section-title', textContent: '🎬 进行中剧集' }),
          Utils.el('span', { className: 'episode-section-count', textContent: `${activeEpisodes.length} 个` }),
        ]),
      ]);
      const activeList = Utils.el('div', { className: 'episode-list' });
      activeEpisodes.forEach(ep => {
        activeList.appendChild(this.renderEpisodeCard(ep, project));
      });
      activeSection.appendChild(activeList);
      wrapper.appendChild(activeSection);
    }

    // 已完成剧集区（折叠展示）
    if (completedEpisodes.length > 0) {
      const completedSection = Utils.el('div', { className: 'episode-section episode-section-completed' });
      const completedHeader = Utils.el('div', {
        className: 'episode-section-header episode-section-toggle',
        onclick: () => {
          completedSection.classList.toggle('collapsed');
        },
      }, [
        Utils.el('span', { className: 'episode-section-title', textContent: '🏆 已完成剧集（点击展开/收起）' }),
        Utils.el('span', { className: 'episode-section-count', textContent: `${completedEpisodes.length} 个` }),
      ]);
      completedSection.appendChild(completedHeader);
      const completedList = Utils.el('div', { className: 'episode-list' });
      completedEpisodes.forEach(ep => {
        completedList.appendChild(this.renderEpisodeCard(ep, project));
      });
      completedSection.appendChild(completedList);
      wrapper.appendChild(completedSection);
    }

    return wrapper;
  },

  renderEpisodeCard(episode, project) {
    const tasks = Store.getTasks(episode.id);
    // 工作项顺序固定：按步骤号排序（不按时间），剧集的工作项顺序不可变
    tasks.sort((a, b) => (a.step || 0) - (b.step || 0));

    const card = Utils.el('div', {
      className: 'episode-card' + (episode.status === 'done' ? ' is-completed' : ''),
      // v3.8.7：供「剧集」「发布排期」面板点击后定位与高亮
      'data-episode-id': episode.id,
    });

    // 卡片头部
    const header = Utils.el('div', { className: 'episode-header' });
    const nameSpan = Utils.el('span', {
      className: 'episode-name editable',
      textContent: episode.name,
      title: '点击修改剧集名称',
    });
    nameSpan.addEventListener('click', (e) => {
      e.stopPropagation();
      e.preventDefault();
      // 已处于编辑态则不再进入
      if (nameSpan.querySelector('input')) return;

      const input = Utils.el('input', {
        type: 'text', value: episode.name,
        className: 'inline-name-input',
        maxlength: 40,
      });
      nameSpan.innerHTML = '';
      nameSpan.appendChild(input);
      input.focus();
      input.select();

      let saved = false;
      const save = () => {
        if (saved) return;
        if (!nameSpan.isConnected) { saved = true; return; }
        const v = input.value.trim();
        saved = true;
        if (v && v !== episode.name) {
          Store.updateEpisodeName(episode.id, v);
          CloudSync.pushNow();
          Utils.showToast(`剧集名称已更新为「${v}」`, 'success');
        }
        Views.render();
      };
      input.addEventListener('blur', () => setTimeout(save, 150));
      input.addEventListener('keydown', (ev) => {
        if (ev.key === 'Enter') { ev.preventDefault(); save(); }
        else if (ev.key === 'Escape') { ev.preventDefault(); saved = true; Views.render(); }
      });
    });
    const titleArea = Utils.el('div', { className: 'episode-title-area' }, [
      Utils.el('div', { className: 'episode-color-bar', style: { background: project.color } }),
      nameSpan,
    ]);

    const statusLabels = { done: '✓ 已完成', in_progress: '◐ 进行中', planning: '○ 计划中' };
    const statusClass = episode.status === 'done' ? 'status-done' : episode.status === 'in_progress' ? 'status-progress' : 'status-planning';

    const meta = Utils.el('div', { className: 'episode-meta' }, [
      Utils.el('span', { className: `status-tag ${statusClass}`, textContent: statusLabels[episode.status] || episode.status }),
      Utils.el('div', { className: 'progress-wrapper' }, [
        Utils.el('div', { className: 'progress-bar' }, [
          Utils.el('div', { className: 'progress-fill', style: { width: episode.progress + '%', background: project.color } }),
        ]),
        Utils.el('span', { className: 'progress-text', textContent: episode.progress + '%' }),
      ]),
    ]);

    const actions = Utils.el('div', { className: 'episode-actions' }, [
      Utils.el('button', {
        className: 'btn btn-ghost btn-sm',
        textContent: '添加任务',
        onclick: () => Modals.showTaskEditor(null, episode.id, episode.projectId),
      }),
    ]);

    // 已完成剧集显示"已完成"徽章 + 取消完成按钮；否则显示 ✅ 完成按钮
    if (episode.status === 'done') {
      actions.insertBefore(Utils.el('span', {
        className: 'badge-completed',
        textContent: '✅ 已完成',
      }), actions.firstChild);
      actions.appendChild(Utils.el('button', {
        className: 'btn btn-ghost btn-sm btn-restore',
        textContent: '撤销',
        title: '撤销完成状态，重新激活此剧集',
        onclick: () => {
          Store.uncompleteEpisode(episode.id);
          Utils.showToast('已撤销完成，可继续编辑', 'success');
          this.render();
        },
      }));
    } else {
      actions.appendChild(Utils.el('button', {
        className: 'btn btn-ghost btn-sm btn-icon btn-complete',
        textContent: '✅',
        title: '标记为已完成',
        onclick: () => {
          Modals.confirm({
            title: '完成剧集',
            message: `确认将「${episode.name}」标记为已完成？该操作会自动将所有未完成任务标记为完成。`,
            confirmText: '标记完成',
            danger: false,
            onConfirm: () => {
              Store.completeEpisode(episode.id);
              Utils.showToast(`「${episode.name}」已完成 🎉`, 'success');
              this.render();
            },
          });
        },
      }));
    }

    actions.appendChild(Utils.el('button', {
      className: 'btn btn-ghost btn-sm btn-icon btn-delete-episode',
      textContent: '🗑',
      title: '删除剧集',
      onclick: () => {
        Modals.confirm({
          title: '删除剧集',
          message: `确认删除「${episode.name}」及其所有任务？此操作不可恢复。`,
          confirmText: '删除',
          danger: true,
          onConfirm: () => {
            Store.deleteEpisode(episode.id);
            Utils.showToast('已删除剧集', 'success');
            this.render();
          },
        });
      },
    }));

    header.appendChild(titleArea);
    header.appendChild(meta);
    header.appendChild(actions);
    card.appendChild(header);

    // 任务表格
    if (tasks.length > 0) {
      const tableWrap = Utils.el('div', { className: 'task-table-wrapper' });
      const table = Utils.el('table', { className: 'task-table' });

      // 表头
      const thead = Utils.el('thead', {}, [
        Utils.el('tr', {}, [
          Utils.el('th', { textContent: '步骤', title: '按工作流步骤编号' }),
          Utils.el('th', { textContent: '工作项' }),
          Utils.el('th', { textContent: '负责人' }),
          Utils.el('th', { textContent: '时间 ↑', title: '列表已按时间升序排序' }),
          Utils.el('th', { textContent: '状态', style: { textAlign: 'center' } }),
          Utils.el('th', { textContent: '操作' }),
        ]),
      ]);
      table.appendChild(thead);

      // 表体
      const tbody = Utils.el('tbody', {});
      tasks.forEach(task => {
        const row = Utils.el('tr', {});

        // 步骤
        const stepClass = task.status === 'done' ? 'done' : task.status === 'progress' ? 'progress' : '';
        row.appendChild(Utils.el('td', {}, [
          Utils.el('span', { className: `task-step ${stepClass}`, textContent: task.step }),
        ]));

        // 工作项名称
        const nameCell = Utils.el('td', { className: 'task-name-cell' });
        nameCell.appendChild(Utils.el('span', { textContent: task.name }));
        row.appendChild(nameCell);

        // 负责人（点击多选/取消）
        const assigneeIds = Store.getTaskAssigneeIds(task);
        const assignees = assigneeIds.map(id => Store.getUser(id)).filter(Boolean);
        const assigneeCell = Utils.el('td', {});
        const chipWrap = Utils.el('div', { className: 'assignee-chips' });

        if (assignees.length === 0) {
          chipWrap.appendChild(Utils.el('span', {
            className: 'assignee-chip clickable empty',
            title: '点击分配负责人',
            textContent: '👤 未分配',
          }));
        } else {
          // 第 1 个完整展示，其余叠加显示（节省横向空间）
          const first = assignees[0];
          chipWrap.appendChild(Utils.el('span', {
            className: 'assignee-chip clickable',
            title: '点击管理负责人（可多选）',
            textContent: `${first.avatar || '👤'} ${first.name}`,
          }));
          if (assignees.length > 1) {
            chipWrap.appendChild(Utils.el('span', {
              className: 'assignee-chip-more',
              title: `共 ${assignees.length} 人：${assignees.map(a => a.name).join('、')}`,
              textContent: `+${assignees.length - 1}`,
            }));
          }
        }
        chipWrap.addEventListener('click', (e) => {
          e.stopPropagation();
          Modals.pickAssignee({
            title: `管理负责人 · ${task.name}`,
            currentAssigneeIds: assigneeIds,
            onPick: (newIds) => {
              // 兼容老数据：保留 assigneeId 为第一个，作为「主负责人」
              const update = { assigneeIds: newIds };
              if (newIds.length) update.assigneeId = newIds[0];
              Store.updateTask(task.id, update);
              Utils.showToast(newIds.length
                ? `已设置 ${newIds.length} 位负责人`
                : `已清空负责人`, 'success');
              this.render();
            },
          });
        });
        assigneeCell.appendChild(chipWrap);
        row.appendChild(assigneeCell);

        // 时间（点击直接修改，无需进编辑页）
        const dateCell = Utils.el('td', {});
        const dateText = task.startDate === task.endDate
          ? Utils.formatDateCN(task.startDate)
          : `${Utils.formatDateCN(task.startDate)} ~ ${Utils.formatDateCN(task.endDate)}`;
        const dateSpan = Utils.el('span', {
          className: 'task-date editable',
          textContent: dateText,
          title: '点击修改日期',
        });
        dateSpan.addEventListener('click', (e) => {
          e.stopPropagation();
          // 替换为快捷按钮 + 日期 input（单日优先，区间单独入口）
          const fmt = (d) => {
            const y = d.getFullYear();
            const m = String(d.getMonth() + 1).padStart(2, '0');
            const day = String(d.getDate()).padStart(2, '0');
            return `${y}-${m}-${day}`;
          };
          const today = new Date();
          const tomorrow = new Date(today); tomorrow.setDate(today.getDate() + 1);
          const dayAfter = new Date(today); dayAfter.setDate(today.getDate() + 2);

          const wrapper = Utils.el('div', { className: 'inline-date-wrap' });

          // 防止多次保存（render 后旧 input 引用还在，blur setTimeout 会被旧 wrapper 引用唤醒，
          // 读到的 value 是 render 之前的值，会把刚保存的「今天」覆盖回旧日期）
          let saved = false;

          // 已是跨天区间任务 → 默认进入区间模式；否则单日模式
          let isRange = task.startDate !== task.endDate;

          const save = () => {
            if (saved) return;
            if (!wrapper.isConnected) { saved = true; return; }
            const startInput = wrapper.querySelector('.inline-date-input[data-role="start"]');
            const singleInput = wrapper.querySelector('.inline-date-input[data-role="single"]');
            if (isRange && startInput) {
              const ns = startInput.value || task.startDate;
              const endInput = wrapper.querySelector('.inline-date-input[data-role="end"]');
              const ne = endInput?.value || task.endDate;
              if (ns > ne) { Utils.showToast('结束日期不能早于开始日期', 'warning'); startInput.focus(); return; }
              saved = true;
              Store.updateTaskAndCascade(task.id, { startDate: ns, endDate: ne });
              CloudSync.pushNow();
              Utils.showToast(`日期已更新为 ${Utils.formatDateCN(ns)}${ns !== ne ? ' ~ ' + Utils.formatDateCN(ne) : ''}`, 'success');
              this.render();
            } else if (singleInput) {
              const ns = singleInput.value || task.startDate;
              saved = true;
              Store.updateTaskAndCascade(task.id, { startDate: ns, endDate: ns });
              CloudSync.pushNow();
              Utils.showToast(`日期已更新为 ${Utils.formatDateCN(ns)}`, 'success');
              this.render();
            }
          };

          const buildEditor = () => {
            wrapper.innerHTML = '';
            if (!isRange) {
              // ===== 单日模式：快捷按钮 + 单个日期 input + 「区间」入口 =====
              const quickBtns = Utils.el('div', { className: 'inline-date-shortcuts' }, [
                Utils.el('button', {
                  className: 'date-shortcut-btn', type: 'button',
                  textContent: '今天',
                  title: '设为今天的日期',
                }),
                Utils.el('button', {
                  className: 'date-shortcut-btn', type: 'button',
                  textContent: '明天',
                  title: '设为明天的日期',
                }),
                Utils.el('button', {
                  className: 'date-shortcut-btn', type: 'button',
                  textContent: '后天',
                  title: '设为后天的日期',
                }),
                Utils.el('button', {
                  className: 'date-shortcut-btn range-toggle-btn', type: 'button',
                  textContent: '📅 区间…',
                  title: '切换为跨天区间设置',
                }),
              ]);
              // 快捷按钮点击：直接保存为单日任务
              const btns = quickBtns.querySelectorAll('.date-shortcut-btn');
              [0, 1, 2].forEach(idx => {
                const btn = btns[idx];
                const target = [today, tomorrow, dayAfter][idx];
                const iso = fmt(target);
                const label = ['今天', '明天', '后天'][idx];
                btn.addEventListener('mousedown', (ev) => ev.preventDefault());
                btn.addEventListener('click', (ev) => {
                  ev.stopPropagation();
                  saved = true;
                  Store.updateTaskAndCascade(task.id, { startDate: iso, endDate: iso });
                  CloudSync.pushNow();
                  Utils.showToast(`日期已设为${label}（${Utils.formatDateCN(iso)}）`, 'success');
                  this.render();
                });
              });
              // 区间切换按钮
              const rangeBtn = btns[3];
              rangeBtn.addEventListener('mousedown', (ev) => ev.preventDefault());
              rangeBtn.addEventListener('click', (ev) => {
                ev.stopPropagation();
                isRange = true;
                buildEditor();
              });

              const singleInput = Utils.el('input', {
                type: 'date', value: task.startDate,
                className: 'inline-date-input',
                'data-role': 'single',
              });
              singleInput.addEventListener('change', save);
              singleInput.addEventListener('blur', () => {
                setTimeout(() => {
                  if (!wrapper.contains(document.activeElement)) save();
                }, 200);
              });

              wrapper.appendChild(quickBtns);
              wrapper.appendChild(singleInput);
              singleInput.focus();
            } else {
              // ===== 区间模式：起止两个日期 input + 「返回单日」按钮 =====
              const startInput = Utils.el('input', {
                type: 'date', value: task.startDate,
                className: 'inline-date-input',
                'data-role': 'start',
              });
              const endInput = Utils.el('input', {
                type: 'date', value: task.endDate,
                className: 'inline-date-input',
                'data-role': 'end',
              });
              const singleToggle = Utils.el('button', {
                className: 'date-shortcut-btn range-toggle-btn', type: 'button',
                textContent: '📅 单日…',
                title: '切换为单日设置',
              });
              singleToggle.addEventListener('mousedown', (ev) => ev.preventDefault());
              singleToggle.addEventListener('click', (ev) => {
                ev.stopPropagation();
                isRange = false;
                buildEditor();
              });

              const quickBtns = Utils.el('div', { className: 'inline-date-shortcuts' }, [singleToggle]);
              wrapper.appendChild(quickBtns);
              wrapper.appendChild(Utils.el('div', { className: 'inline-date-inputs' }, [
                startInput,
                Utils.el('span', { textContent: '~', style: { margin: '0 2px', color: 'var(--text-tertiary)' } }),
                endInput,
              ]));
              startInput.addEventListener('change', save);
              endInput.addEventListener('change', save);
              [startInput, endInput].forEach(inp => {
                inp.addEventListener('blur', (ev) => {
                  setTimeout(() => {
                    if (!wrapper.contains(document.activeElement)) save();
                  }, 200);
                });
              });
              startInput.focus();
            }
          };
          buildEditor();

          dateCell.innerHTML = '';
          dateCell.appendChild(wrapper);
        });
        dateCell.appendChild(dateSpan);
        row.appendChild(dateCell);

        // 状态切换
        const statusMap = {
          done: { label: '✓ 完成', class: 'status-done' },
          progress: { label: '◐ 进行中', class: 'status-progress' },
          todo: { label: '○ 待办', class: 'status-todo' },
        };
        const st = statusMap[task.status] || statusMap.todo;
        row.appendChild(Utils.el('td', { className: 'task-status-cell' }, [
          Utils.el('span', {
            className: `status-tag ${st.class}`,
            textContent: st.label,
            style: { cursor: 'pointer' },
            onclick: () => {
              const next = task.status === 'todo' ? 'progress' : task.status === 'progress' ? 'done' : 'todo';
              Store.updateTask(task.id, { status: next });
              this.render();
            },
            title: '点击切换状态',
          }),
        ]));

        // 操作
        row.appendChild(Utils.el('td', {}, [
          Utils.el('button', {
            className: 'task-action-btn',
            textContent: '编辑',
            onclick: () => Modals.showTaskEditor(task, episode.id, episode.projectId),
          }),
          Utils.el('button', {
            className: 'task-action-btn',
            textContent: '删除',
            onclick: () => {
              Modals.confirm({
                title: '删除任务',
                message: `确认删除任务「${task.name}」？此操作不可恢复。`,
                confirmText: '删除',
                danger: true,
                onConfirm: () => {
                  Store.deleteTask(task.id);
                  Utils.showToast('已删除任务', 'success');
                  this.render();
                },
              });
            },
          }),
        ]));

        tbody.appendChild(row);
      });
      table.appendChild(tbody);
      tableWrap.appendChild(table);
      card.appendChild(tableWrap);
    } else {
      card.appendChild(Utils.el('div', { className: 'empty-state', style: { padding: '30px' } }, [
        Utils.el('div', { className: 'empty-state-text', textContent: '暂无任务' }),
      ]));
    }

    return card;
  },

  // 工作流默认负责人面板（位于冲突面板之下、筛选栏之上）
  // 按业务线/工作流聚合，每条只展示一份，可一行排多个工作项；点击修改后立即写入工作流默认值
  renderDefaultAssigneePanel(project) {
    const workflow = Store.getWorkflow(project.id);
    const episodes = Store.getEpisodes(project.id);
    if (!workflow.length) return Utils.el('div');
    // 该业务线下还没建过剧集时也不显示，避免空荡
    if (episodes.length === 0) return Utils.el('div');

    const panel = Utils.el('div', { className: 'default-assignee-panel' });
    panel.appendChild(Utils.el('div', { className: 'default-assignee-title' }, [
      Utils.el('span', { textContent: '🎬' }),
      Utils.el('span', { textContent: `${project.name} · 工作项默认负责人` }),
      Utils.el('span', {
        className: 'default-assignee-hint',
        textContent: '· 点击负责人可改，设置后新建剧集自动沿用',
        style: { fontWeight: '400', fontSize: '11px', color: 'var(--text-tertiary)', marginLeft: '4px' },
      }),
    ]));

    const wfDefaults = Store.getWorkflowDefaults(project.id);

    // 用 grid 横向铺开每个 step，让一行能容纳多个工作项
    const grid = Utils.el('div', { className: 'default-assignee-grid' });
    workflow.forEach(tmpl => {
      // 当前默认值：先读工作流级默认值，缺失则回退到模板
      const stepDefaults = (wfDefaults[tmpl.step] && wfDefaults[tmpl.step].length)
        ? wfDefaults[tmpl.step]
        : [tmpl.assigneeId];

      const card = Utils.el('div', { className: 'default-assignee-card', title: `步骤 ${tmpl.step} · ${tmpl.name}` });
      card.appendChild(Utils.el('div', {
        className: 'default-assignee-card-label',
        textContent: `${tmpl.step}. ${tmpl.name}`,
      }));

      const chipWrap = Utils.el('div', { className: 'default-assignee-card-chips' });
      const chipsRow = Utils.el('div', {
        className: 'assignee-chip clickable',
        title: `点击修改默认负责人（${stepDefaults.length} 人）`,
      });
      const firstUser = Store.getUser(stepDefaults[0]);
      chipsRow.appendChild(Utils.el('span', {
        textContent: `${firstUser?.avatar || '👤'} ${firstUser?.name || '未分配'}`,
      }));
      if (stepDefaults.length > 1) {
        chipsRow.appendChild(Utils.el('span', {
          className: 'assignee-chip-more',
          textContent: `+${stepDefaults.length - 1}`,
          title: `共 ${stepDefaults.length} 人：${stepDefaults.map(id => Store.getUser(id)?.name || '').join('、')}`,
        }));
      }
      chipsRow.addEventListener('click', (e) => {
        e.stopPropagation();
        Modals.pickAssignee({
          title: `默认负责人 · ${tmpl.name}`,
          currentAssigneeIds: stepDefaults,
          onPick: (newIds) => {
            Store.setWorkflowDefaultAssignee(
              project.id,
              tmpl.step,
              newIds,
              [tmpl.assigneeId]
            );
            Utils.showToast(newIds.length
              ? `「${tmpl.name}」默认负责人已更新（${newIds.length} 人）`
              : `「${tmpl.name}」默认负责人已清空`, 'success');
            this.render();
          },
        });
      });
      chipWrap.appendChild(chipsRow);
      card.appendChild(chipWrap);
      grid.appendChild(card);
    });

    panel.appendChild(grid);
    return panel;
  },

  // 渲染冲突面板
  renderConflictPanel(conflicts) {
    const panel = Utils.el('div', { className: 'conflict-panel' });
    panel.appendChild(Utils.el('div', { className: 'conflict-panel-title' }, [
      Utils.el('span', { textContent: '⚠' }),
      Utils.el('span', { textContent: `检测到 ${conflicts.length} 处日程冲突` }),
    ]));

    const epOfTask = (t) => Store.getEpisode(t.episodeId);
    const prjOfTask = (t) => Store.getProject(t.projectId);

    const list = Utils.el('div', { className: 'conflict-list' });
    conflicts.forEach(c => {
      const ep1 = epOfTask(c.task1);
      const ep2 = epOfTask(c.task2);
      const prj1 = prjOfTask(c.task1);
      const prj2 = prjOfTask(c.task2);

      const item = Utils.el('div', { className: 'conflict-list-item' });
      // 跳转到冲突对端任务（c.task2）的编辑
      item.addEventListener('click', () => {
        Modals.showTaskEditor(c.task2, c.task2.episodeId, c.task2.projectId);
      });

      // 左侧：自己（c.task1） 所在剧集·任务
      item.appendChild(Utils.el('span', {
        className: 'project-color-dot',
        style: { background: prj1?.color },
      }));
      item.appendChild(Utils.el('span', {
        className: 'conflict-ep-name', textContent: ep1?.name || '未命名剧集',
        title: `${prj1?.name || ''} · ${ep1?.name || ''}`,
      }));
      item.appendChild(Utils.el('span', {
        className: 'conflict-task-name', textContent: `· ${c.task1.name}`,
      }));

      item.appendChild(Utils.el('span', {
        className: 'conflict-icon', textContent: '⟷',
      }));

      // 右侧：冲突对端（c.task2） 所在剧集·任务·负责人
      item.appendChild(Utils.el('span', {
        className: 'project-color-dot',
        style: { background: prj2?.color },
      }));
      item.appendChild(Utils.el('span', {
        className: 'conflict-ep-name', textContent: ep2?.name || '未命名剧集',
        title: `${prj2?.name || ''} · ${ep2?.name || ''}`,
      }));
      item.appendChild(Utils.el('span', {
        className: 'conflict-task-name', textContent: `· ${c.task2.name}`,
      }));
      item.appendChild(Utils.el('span', {
        className: 'conflict-assignee', textContent: `· ${c.assignee?.name || ''}`,
        style: { color: 'var(--text-tertiary)' },
      }));
      list.appendChild(item);
    });
    panel.appendChild(list);
    return panel;
  },

  /* ---- 日历视图 ---- */
  renderCalendarView(userId) {
    const user = Store.getUser(userId);
    const wrapper = Utils.el('div', { className: 'calendar-view' });

    // 日历头部
    const header = Utils.el('div', { className: 'calendar-header' });
    const nav = Utils.el('div', { className: 'calendar-nav' });
    nav.appendChild(Utils.el('button', { textContent: '‹', onclick: () => { this.calendarDate = Utils.addDays(this.calendarDate, -7); this.render(); } }));
    nav.appendChild(Utils.el('div', { className: 'calendar-title', textContent: this.getWeekTitle() }));
    nav.appendChild(Utils.el('button', { textContent: '›', onclick: () => { this.calendarDate = Utils.addDays(this.calendarDate, 7); this.render(); } }));
    nav.appendChild(Utils.el('button', { className: 'btn btn-ghost btn-sm', textContent: '本周', onclick: () => { this.calendarDate = new Date(); this.render(); } }));
    header.appendChild(nav);

    // 图例
    const legend = Utils.el('div', { className: 'calendar-legend' });
    Store.getProjects().forEach(p => {
      legend.appendChild(Utils.el('div', { className: 'legend-item' }, [
        Utils.el('span', { className: 'legend-dot', style: { background: p.color } }),
        Utils.el('span', { textContent: p.name }),
      ]));
    });
    legend.appendChild(Utils.el('div', { className: 'legend-item' }, [
      Utils.el('span', { textContent: '⚠', style: { color: 'var(--color-conflict)' } }),
      Utils.el('span', { textContent: '冲突' }),
    ]));
    header.appendChild(legend);
    wrapper.appendChild(header);

    // 日历网格
    const weekDays = Utils.getWeekDays(this.calendarDate);
    const dayNames = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];
    const grid = Utils.el('div', { className: 'calendar-grid' });

    // 日期表头
    weekDays.forEach((day, i) => {
      const isToday = Utils.isToday(day);
      const isWeekend = Utils.isWeekend(day);
      grid.appendChild(Utils.el('div', { className: 'cal-cell cal-header' + (isToday ? ' today' : '') }, [
        Utils.el('div', { className: 'cal-header-day', textContent: dayNames[i] }),
        Utils.el('div', { className: 'cal-header-date', textContent: day.getDate() }),
      ]));
    });

    // 获取该用户本周的任务
    const weekStart = Utils.formatDate(weekDays[0]);
    const weekEnd = Utils.formatDate(weekDays[6]);
    const userTasks = Store.getTasks().filter(t =>
      Store.getTaskAssigneeIds(t).includes(userId) &&
      Utils.rangesOverlap(t.startDate, t.endDate, weekStart, weekEnd)
    );

    const conflictIds = Conflict.getConflictTaskIds();

    // 时段定义：上午 / 下午 / 晚上
    const timeSlots = [
      { key: 'morning', label: '上午', icon: '🌅', short: '上' },
      { key: 'afternoon', label: '下午', icon: '☀️', short: '下' },
      { key: 'evening', label: '晚上', icon: '🌙', short: '晚' },
    ];

    // 按日期+时段索引任务
    function tasksByDayAndSlot() {
      const map = {}; // { 'YYYY-MM-DD': { morning: [], afternoon: [], evening: [] } }
      weekDays.forEach(d => { map[Utils.formatDate(d)] = { morning: [], afternoon: [], evening: [] }; });
      userTasks.forEach(t => {
        const days = Utils.getDateRangeArray(t.startDate, t.endDate);
        const slot = (t.timeOfDay === 'all-day' || !t.timeOfDay) ? 'morning' : (timeSlots.find(s => s.key === t.timeOfDay)?.key || 'morning');
        days.forEach(dStr => {
          if (map[dStr]) map[dStr][slot].push(t);
        });
      });
      return map;
    }
    const daySlotMap = tasksByDayAndSlot();

    function buildCalTask(task, conflictIds) {
      const project = Store.getProject(task.projectId);
      const hasConflict = conflictIds.has(task.id);
      const todMeta = getTimeOfDayMeta(task.timeOfDay || 'morning');
      const epName = Store.getEpisode(task.episodeId)?.name || '';
      return Utils.el('div', {
        className: 'cal-task' + (hasConflict ? ' conflict' : '') + (task.timeOfDay === 'all-day' ? ' all-day' : ''),
        style: {
          background: project.color + '30',
          borderLeftColor: project.color,
        },
        onclick: () => Modals.showTaskEditor(task, task.episodeId, task.projectId),
        title: `${epName} · ${task.name}${hasConflict ? '\n⚠ 与其他任务冲突' : ''}`,
      }, [
        Utils.el('div', { className: 'cal-task-name', textContent: task.name }),
        Utils.el('div', { className: 'cal-task-meta', textContent: `${todMeta.icon} ${epName}` }),
      ].concat(hasConflict ? [Utils.el('span', { className: 'conflict-marker', textContent: '⚠' })] : []));
    }

    // 每天 3 个时段格的日历（全部展开，外层 view-container 可滚动）
    weekDays.forEach((day, dayIdx) => {
      const dayStr = Utils.formatDate(day);
      const dayCell = Utils.el('div', { className: 'cal-cell cal-cell-slots' });
      // 时段子容器
      timeSlots.forEach(slot => {
        const tasksForSlot = daySlotMap[dayStr][slot.key] || [];
        const slotCell = Utils.el('div', { className: `cal-slot cal-slot-${slot.key}` });
        slotCell.appendChild(Utils.el('div', { className: 'cal-slot-label', textContent: `${slot.icon} ${slot.label}` }));
        tasksForSlot.forEach(task => slotCell.appendChild(buildCalTask(task, conflictIds)));
        dayCell.appendChild(slotCell);
      });
      grid.appendChild(dayCell);
    });

    wrapper.appendChild(grid);
    wrapper.appendChild(Utils.el('p', {
      style: { fontSize: '12px', color: 'var(--text-tertiary)', marginTop: '12px', textAlign: 'center' },
      textContent: `显示 ${user.name} 的任务日程 · 点击任务可编辑详情 · 可上下滚动查看全部`,
    }));

    return wrapper;
  },

  getWeekTitle() {
    const monday = Utils.getMonday(this.calendarDate);
    const sunday = Utils.addDays(monday, 6);
    return `${monday.getFullYear()}年 ${monday.getMonth() + 1}月${monday.getDate()}日 - ${sunday.getMonth() + 1}月${sunday.getDate()}日`;
  },

  /* ---- 甘特图视图 ---- */
  renderGanttView() {
    const wrapper = Utils.el('div', { className: 'gantt-view' });

    // 确定时间范围：取所有任务的最早和最晚日期
    const tasks = Store.getTasks();
    if (tasks.length === 0) {
      wrapper.appendChild(Utils.el('div', { className: 'empty-state' }, [
        Utils.el('div', { className: 'empty-state-icon', textContent: '📊' }),
        Utils.el('div', { className: 'empty-state-text', textContent: '暂无任务数据' }),
      ]));
      return wrapper;
    }

    let minDate = Utils.parseDate(tasks[0].startDate);
    let maxDate = Utils.parseDate(tasks[0].endDate);
    tasks.forEach(t => {
      const s = Utils.parseDate(t.startDate);
      const e = Utils.parseDate(t.endDate);
      if (s < minDate) minDate = s;
      if (e > maxDate) maxDate = e;
    });

    // 扩展前后各2天
    minDate = Utils.addDays(minDate, -2);
    maxDate = Utils.addDays(maxDate, 2);

    const totalDays = Math.round((maxDate - minDate) / (1000 * 60 * 60 * 24)) + 1;
    const dayWidth = 40; // 每天宽度

    // 头部
    const headerDiv = Utils.el('div', { className: 'gantt-header' }, [
      Utils.el('div', { className: 'gantt-title', textContent: '流水线总览' }),
      Utils.el('div', { className: 'calendar-legend' }, [
        ...Store.getProjects().map(p => Utils.el('div', { className: 'legend-item' }, [
          Utils.el('span', { className: 'legend-dot', style: { background: p.color } }),
          Utils.el('span', { textContent: p.name }),
        ])),
        Utils.el('div', { className: 'legend-item' }, [
          Utils.el('span', { textContent: '⚠', style: { color: 'var(--color-conflict)' } }),
          Utils.el('span', { textContent: '冲突' }),
        ]),
      ]),
    ]);
    wrapper.appendChild(headerDiv);

    // 甘特图主体
    const body = Utils.el('div', { className: 'gantt-body' });
    const grid = Utils.el('div', { className: 'gantt-grid', style: { minWidth: (200 + totalDays * dayWidth) + 'px' } });

    // 时间轴表头
    const timelineHeader = Utils.el('div', { className: 'gantt-timeline-header', style: { marginLeft: '200px' } });
    for (let i = 0; i < totalDays; i++) {
      const date = Utils.addDays(minDate, i);
      const isWeekend = Utils.isWeekend(date);
      const isToday = Utils.isToday(date);
      timelineHeader.appendChild(Utils.el('div', {
        className: 'gantt-day-header' + (isWeekend ? ' weekend' : '') + (isToday ? ' today' : ''),
        style: { width: dayWidth + 'px' },
      }, [
        Utils.el('span', { textContent: date.getMonth() + 1 + '/' + date.getDate() }),
        Utils.el('span', { className: 'day-num', textContent: date.getDate() }),
      ]));
    }
    grid.appendChild(timelineHeader);

    // 按项目分组渲染任务行
    const conflictIds = Conflict.getConflictTaskIds();
    Store.getProjects().forEach(project => {
      const projectEpisodes = Store.getEpisodes(project.id);
      projectEpisodes.forEach(ep => {
        const epTasks = Store.getTasks(ep.id).sort((a, b) => a.step - b.step);
        epTasks.forEach(task => {
          const row = Utils.el('div', { className: 'gantt-row', style: { position: 'relative' } });

          // 任务标签
          const label = Utils.el('div', {
            className: 'gantt-task-label',
            style: { position: 'sticky', left: '0', width: '200px', background: 'var(--bg-card)', zIndex: 2, borderRight: '2px solid var(--border-color)' },
          }, [
            Utils.el('span', { className: 'project-color-dot', style: { background: project.color, width: '6px', height: '6px' } }),
            Utils.el('span', { textContent: `${ep.name} · ${task.name}`, style: { overflow: 'hidden', textOverflow: 'ellipsis' } }),
          ]);
          row.appendChild(label);

          // 时间轴区域
          const timelineArea = Utils.el('div', { style: { position: 'relative', flex: '1', height: '36px' } });

          // 周末背景
          for (let i = 0; i < totalDays; i++) {
            const date = Utils.addDays(minDate, i);
            if (Utils.isWeekend(date)) {
              timelineArea.appendChild(Utils.el('div', {
                style: {
                  position: 'absolute', left: (i * dayWidth) + 'px', width: dayWidth + 'px',
                  top: '0', bottom: '0', background: 'rgba(0,0,0,0.02)',
                },
              }));
            }
          }

          // 今天指示线
          const todayOffset = Utils.diffDays(Utils.formatDate(new Date()), Utils.formatDate(minDate));
          if (todayOffset >= 0 && todayOffset < totalDays) {
            timelineArea.appendChild(Utils.el('div', {
              className: 'gantt-today-line',
              style: { left: (todayOffset * dayWidth + dayWidth / 2) + 'px' },
            }));
          }

          // 任务条
          const taskStart = Utils.parseDate(task.startDate);
          const taskEnd = Utils.parseDate(task.endDate);
          const startOffset = Math.round((taskStart - minDate) / (1000 * 60 * 60 * 24));
          const duration = Math.round((taskEnd - taskStart) / (1000 * 60 * 60 * 24)) + 1;
          const hasConflict = conflictIds.has(task.id);

          const bar = Utils.el('div', {
            className: 'gantt-bar' + (task.status === 'done' ? ' gantt-bar-done' : '') + (hasConflict ? ' has-conflict' : ''),
            style: {
              left: (startOffset * dayWidth + 2) + 'px',
              width: (duration * dayWidth - 4) + 'px',
              background: project.color,
            },
            textContent: task.name,
            title: `${ep.name} - ${task.name}\n${Utils.formatDateCN(task.startDate)} ~ ${Utils.formatDateCN(task.endDate)}\n负责人: ${Store.getUser(task.assigneeId)?.name}`,
            onclick: () => Modals.showTaskEditor(task, ep.id, project.id),
          });

          // 进行中任务显示进度条
          if (task.status === 'progress') {
            bar.classList.add('gantt-bar-progress');
            bar.style.setProperty('--progress', '50%');
          }

          timelineArea.appendChild(bar);
          row.appendChild(timelineArea);
          grid.appendChild(row);
        });
      });
    });

    body.appendChild(grid);
    wrapper.appendChild(body);
    wrapper.appendChild(Utils.el('p', {
      style: { fontSize: '12px', color: 'var(--text-tertiary)', marginTop: '12px', textAlign: 'center' },
      textContent: '点击任务条可编辑详情 · 竖线为今天',
    }));

    return wrapper;
  },

  /* ---- 数据分析视图 ---- */
  /* 计算选定周期下的时间区间 [start, end] */
  getAnalysisRange() {
    const anchor = new Date(this.analysisAnchor);
    const range = this.analysisRange;
    let start, end, label, prevStart, prevEnd;

    if (range === 'day') {
      start = new Date(anchor); start.setHours(0,0,0,0);
      end = new Date(anchor); end.setHours(23,59,59,999);
      label = `${start.getFullYear()}年${start.getMonth()+1}月${start.getDate()}日`;
      prevStart = Utils.addDays(start, -1); prevEnd = Utils.addDays(end, -1);
    } else if (range === 'week') {
      const weekDays = Utils.getWeekDays(anchor);
      start = weekDays[0]; end = weekDays[6];
      end.setHours(23,59,59,999);
      const endNext = Utils.addDays(start, -1);
      const startPrev = Utils.addDays(start, -7);
      prevStart = startPrev; prevEnd = endNext;
      label = `${Utils.formatDateCN(Utils.formatDate(start))} ~ ${Utils.formatDateCN(Utils.formatDate(end))}`;
    } else if (range === 'month') {
      start = new Date(anchor.getFullYear(), anchor.getMonth(), 1);
      end = new Date(anchor.getFullYear(), anchor.getMonth()+1, 0, 23,59,59,999);
      label = `${start.getFullYear()}年${start.getMonth()+1}月`;
      prevStart = new Date(anchor.getFullYear(), anchor.getMonth()-1, 1);
      prevEnd = new Date(anchor.getFullYear(), anchor.getMonth(), 0, 23,59,59,999);
    } else if (range === 'year') {
      start = new Date(anchor.getFullYear(), 0, 1);
      end = new Date(anchor.getFullYear(), 11, 31, 23,59,59,999);
      label = `${start.getFullYear()}年`;
      prevStart = new Date(anchor.getFullYear()-1, 0, 1);
      prevEnd = new Date(anchor.getFullYear()-1, 11, 31, 23,59,59,999);
    }
    return {
      start: Utils.formatDate(start),
      end: Utils.formatDate(end),
      prevStart: Utils.formatDate(prevStart),
      prevEnd: Utils.formatDate(prevEnd),
      label,
    };
  },

  shiftAnchor(delta) {
    const a = new Date(this.analysisAnchor);
    if (this.analysisRange === 'day') this.analysisAnchor = Utils.addDays(a, delta);
    else if (this.analysisRange === 'week') this.analysisAnchor = Utils.addDays(a, delta * 7);
    else if (this.analysisRange === 'month') this.analysisAnchor = new Date(a.getFullYear(), a.getMonth() + delta, a.getDate());
    else this.analysisAnchor = new Date(a.getFullYear() + delta, a.getMonth(), a.getDate());
    this.render();
  },

  renderAnalysisView() {
    const wrapper = Utils.el('div', { className: 'analysis-view' });

    // ===== 周期切换栏 =====
    const rangeBar = Utils.el('div', { className: 'analysis-range-bar' });
    const ranges = [
      { value: 'day',   icon: '☀️', label: '日' },
      { value: 'week',  icon: '📅', label: '周' },
      { value: 'month', icon: '🗓️', label: '月' },
      { value: 'year',  icon: '📆', label: '年' },
    ];
    ranges.forEach(r => {
      rangeBar.appendChild(Utils.el('button', {
        className: 'range-btn' + (this.analysisRange === r.value ? ' active' : ''),
        innerHTML: `<span>${r.icon}</span> ${r.label}`,
        onclick: () => { this.analysisRange = r.value; this.render(); },
      }));
    });
    // 周期步进
    const stepRow = Utils.el('div', { className: 'range-step-row' }, [
      Utils.el('button', { className: 'btn btn-ghost btn-sm', textContent: '◀ 上一个', onclick: () => this.shiftAnchor(-1) }),
      Utils.el('button', { className: 'btn btn-ghost btn-sm', textContent: '回到今天', onclick: () => { this.analysisAnchor = new Date(); this.render(); } }),
      Utils.el('button', { className: 'btn btn-ghost btn-sm', textContent: '下一个 ▶', onclick: () => this.shiftAnchor(1) }),
    ]);
    wrapper.appendChild(rangeBar);
    wrapper.appendChild(stepRow);

    const { start, end, prevStart, prevEnd, label } = this.getAnalysisRange();

    // ===== 周期标题 =====
    const periodTitle = Utils.el('div', { className: 'analysis-period-title' }, [
      Utils.el('div', { className: 'analysis-period-label', textContent: '📊 当前周期' }),
      Utils.el('div', { className: 'analysis-period-range', textContent: label }),
    ]);
    wrapper.appendChild(periodTitle);

    // ===== 该周期内的剧集与任务 =====
    const tasksInRange = Store.getTasks().filter(t => Utils.rangesOverlap(t.startDate, t.endDate, start, end));
    const episodesInRange = Store.getEpisodes().filter(e => {
      const eTasks = Store.getTasks().filter(t => t.episodeId === e.id);
      if (eTasks.length === 0) return false;
      return eTasks.some(t => Utils.rangesOverlap(t.startDate, t.endDate, start, end));
    });
    const doneInRange = tasksInRange.filter(t => t.status === 'done').length;
    const totalInRange = tasksInRange.length;
    const episodesDone = episodesInRange.filter(e => e.status === 'done').length;
    const rate = totalInRange > 0 ? Math.round(doneInRange / totalInRange * 100) : 0;

    // 上周期同期数据（用于环比对比）
    const tasksPrev = Store.getTasks().filter(t => Utils.rangesOverlap(t.startDate, t.endDate, prevStart, prevEnd));
    const donePrev = tasksPrev.filter(t => t.status === 'done').length;
    const deltaDone = doneInRange - donePrev;
    const deltaTotal = totalInRange - tasksPrev.length;
    const ratePrev = tasksPrev.length > 0 ? Math.round(donePrev / tasksPrev.length * 100) : 0;
    const deltaRate = rate - ratePrev;
    const episodesPrev = Store.getEpisodes().filter(e => {
      const eTasks = Store.getTasks().filter(t => t.episodeId === e.id);
      return eTasks.length > 0 && eTasks.some(t => Utils.rangesOverlap(t.startDate, t.endDate, prevStart, prevEnd));
    });
    const deltaEpisodesDone = episodesDone - episodesPrev.filter(e => e.status === 'done').length;

    // 顶部 4 个核心数字卡（纯任务完成统计，带环比）
    const bigStats = Utils.el('div', { className: 'analysis-bigstats' });
    const bigRows = [
      { label: '完成任务', value: `${doneInRange} / ${totalInRange}`, delta: deltaDone, deltaSuffix: ' 项', icon: '✅', color: 'var(--color-success)' },
      { label: '完成率', value: rate + '%', delta: deltaRate, deltaSuffix: ' pp', icon: '🎯', color: 'var(--color-info)' },
      { label: '任务总数', value: totalInRange, delta: deltaTotal, deltaSuffix: ' 项', icon: '📋', color: 'var(--text-primary)' },
      { label: '完成剧集', value: `${episodesDone} / ${episodesInRange.length}`, delta: deltaEpisodesDone, deltaSuffix: ' 个', icon: '🎬', color: 'var(--color-project-a)' },
    ];
    bigRows.forEach(b => {
      const deltaHtml = b.delta !== undefined
        ? (b.delta >= 0
            ? `<span class="delta-up">↑ ${b.delta}${b.deltaSuffix || ''}</span> 较上周期`
            : `<span class="delta-down">↓ ${Math.abs(b.delta)}${b.deltaSuffix || ''}</span> 较上周期`)
        : '';
      bigStats.appendChild(Utils.el('div', { className: 'bigstat-card' }, [
        Utils.el('div', { className: 'bigstat-label', textContent: b.icon + ' ' + b.label }),
        Utils.el('div', { className: 'bigstat-value', textContent: b.value, style: { color: b.color } }),
        Utils.el('div', { className: 'bigstat-delta', innerHTML: deltaHtml }),
      ]));
    });
    wrapper.appendChild(bigStats);

    // ===== 完成趋势图（按日 / 按周 / 按月 / 按年） =====
    const trendSection = Utils.el('div', { className: 'review-card' }, [
      Utils.el('div', { className: 'review-week', textContent: '📈 完成趋势 · ' + label }),
    ]);
    trendSection.appendChild(this.renderAnalysisTrend());
    wrapper.appendChild(trendSection);

    // ===== 各项目周期贡献 =====
    const projectSection = Utils.el('div', { className: 'review-card' }, [
      Utils.el('div', { className: 'review-week', textContent: '🎯 各项目周期完成情况' }),
    ]);
    Store.getProjects().forEach(p => {
      const pIn = tasksInRange.filter(t => t.projectId === p.id);
      const pDone = pIn.filter(t => t.status === 'done').length;
      const pPct = pIn.length > 0 ? Math.round(pDone / pIn.length * 100) : 0;

      projectSection.appendChild(Utils.el('div', { style: { marginBottom: '14px' } }, [
        Utils.el('div', { style: { display: 'flex', justifyContent: 'space-between', marginBottom: '6px' } }, [
          Utils.el('span', { textContent: `${p.name}`, style: { fontWeight: '600', fontSize: '13px' } }),
          Utils.el('span', { textContent: `${pDone} / ${pIn.length} (${pPct}%)`, style: { fontWeight: '700', color: p.color } }),
        ]),
        Utils.el('div', { className: 'progress-bar' }, [
          Utils.el('div', { className: 'progress-fill', style: { width: pPct + '%', background: p.color } }),
        ]),
      ]));
    });
    wrapper.appendChild(projectSection);

    // ===== 周期剧集明细 =====
    const epListSection = Utils.el('div', { className: 'review-card' }, [
      Utils.el('div', { className: 'review-week', textContent: `🎬 周期内剧集明细 · ${episodesInRange.length} 个` }),
    ]);
    if (episodesInRange.length === 0) {
      epListSection.appendChild(Utils.el('div', { className: 'review-section-content', textContent: '该周期内暂无剧集' }));
    } else {
      episodesInRange.forEach(ep => {
        const p = Store.getProject(ep.projectId);
        const epTasks = tasksInRange.filter(t => t.episodeId === ep.id);
        const epDone = epTasks.filter(t => t.status === 'done').length;
        const epRow = Utils.el('div', { className: 'analysis-ep-row' }, [
          Utils.el('span', { className: 'project-color-dot', style: { background: p?.color || '#999' } }),
          Utils.el('span', { style: { flex: 1, fontWeight: '600' }, textContent: ep.name }),
          Utils.el('span', { style: { color: 'var(--text-tertiary)', fontSize: '12px' }, textContent: p?.name || '' }),
          Utils.el('span', {
            className: 'status-tag ' + (ep.status === 'done' ? 'status-done' : 'status-progress'),
            textContent: ep.status === 'done' ? '✅ 已完成' : '🔄 进行中',
          }),
          Utils.el('span', { style: { color: 'var(--text-primary)', fontWeight: '600' }, textContent: `${epDone} / ${epTasks.length}` }),
        ]);
        epListSection.appendChild(epRow);
      });
    }
    wrapper.appendChild(epListSection);

    // ===== 负责人完成情况（按周期） =====
    const workloadSection = Utils.el('div', { className: 'review-card' }, [
      Utils.el('div', { className: 'review-week', textContent: '👥 团队成员任务完成情况 · 周期内' }),
    ]);
    Store.getUsers().forEach(u => {
      const uIn = tasksInRange.filter(t => Store.getTaskAssigneeIds(t).includes(u.id));
      if (uIn.length === 0) return;
      const uDone = uIn.filter(t => t.status === 'done').length;
      workloadSection.appendChild(Utils.el('div', { className: 'analysis-workload-row' }, [
        Utils.el('span', { style: { fontWeight: '600' }, textContent: `${u.avatar} ${u.name}` }),
        Utils.el('span', { style: { color: 'var(--text-tertiary)', fontSize: '12px' }, textContent: u.role }),
        Utils.el('div', { className: 'workload-bar-wrapper' }, [
          Utils.el('div', { className: 'workload-bar', style: { width: (uDone / uIn.length * 100) + '%' } }),
        ]),
        Utils.el('span', { style: { color: 'var(--text-primary)', fontWeight: '600', fontVariantNumeric: 'tabular-nums' }, textContent: `${uDone} / ${uIn.length}` }),
      ]));
    });
    wrapper.appendChild(workloadSection);

    // ===== 工作日报（每人每天完成了哪些工作） =====
    wrapper.appendChild(this.renderDailyReport(tasksInRange));

    return wrapper;
  },

  /* ---- 工作日报：每人每天完成了哪些工作 ---- */
  renderDailyReport(tasksInRange) {
    const section = Utils.el('div', { className: 'review-card' }, [
      Utils.el('div', { className: 'review-week', textContent: '📋 工作日报 · 每人每天完成了哪些工作' }),
    ]);

    const doneTasks = tasksInRange.filter(t => t.status === 'done');
    if (doneTasks.length === 0) {
      section.appendChild(Utils.el('div', { className: 'review-section-content', textContent: '该周期内暂无已完成的工作。' }));
      return section;
    }

    let anyMember = false;
    Store.getUsers().forEach(u => {
      const mine = doneTasks.filter(t => Store.getTaskAssigneeIds(t).includes(u.id));
      if (mine.length === 0) return;
      anyMember = true;

      // 按日期分组（用任务计划日期归日，已完成的工作记到该天）
      const byDay = {};
      mine.forEach(t => {
        const d = t.startDate || t.endDate;
        (byDay[d] = byDay[d] || []).push(t);
      });
      const days = Object.keys(byDay).sort();

      const memberBlock = Utils.el('div', { className: 'daily-report-member' });
      memberBlock.appendChild(Utils.el('div', { className: 'daily-report-member-head' }, [
        Utils.el('span', { className: 'daily-report-avatar', textContent: u.avatar || '👤' }),
        Utils.el('span', { className: 'daily-report-name', textContent: u.name }),
        Utils.el('span', { className: 'daily-report-role', textContent: u.role || '' }),
        Utils.el('span', { className: 'daily-report-count', textContent: `${mine.length} 项完成` }),
      ]));

      days.forEach(d => {
        const items = byDay[d];
        const dayRow = Utils.el('div', { className: 'daily-report-day' });
        dayRow.appendChild(Utils.el('div', { className: 'daily-report-date', textContent: Utils.formatDateCN(d) }));
        const itemsWrap = Utils.el('div', { className: 'daily-report-items' });
        items.forEach(t => {
          const epName = Store.getEpisode(t.episodeId)?.name || '';
          itemsWrap.appendChild(Utils.el('div', { className: 'daily-report-item' }, [
            Utils.el('span', { className: 'daily-report-check', textContent: '✅' }),
            Utils.el('span', { className: 'daily-report-task', textContent: t.name }),
            Utils.el('span', { className: 'daily-report-ep', textContent: epName ? `· ${epName}` : '' }),
          ]));
        });
        dayRow.appendChild(itemsWrap);
        memberBlock.appendChild(dayRow);
      });

      section.appendChild(memberBlock);
    });

    if (!anyMember) {
      section.appendChild(Utils.el('div', { className: 'review-section-content', textContent: '该周期内暂无已完成的工作。' }));
    }

    return section;
  },

  /* ---- 完成趋势图（按时段） ---- */
  renderAnalysisTrend() {
    const wrap = Utils.el('div', { className: 'analysis-trend' });
    const { start, end } = this.getAnalysisRange();

    // 决定分隔粒度
    // 每个桶携带 filter 函数：日视图按时段（上午/下午/晚上/全天）分桶，其余按日期区间
    const tasks = Store.getTasks();
    const inRange = (t) => Utils.rangesOverlap(t.startDate, t.endDate, start, end);
    let buckets = []; // [{key, label, filter}]
    if (this.analysisRange === 'day') {
      // 按任务时段分桶：上午 / 下午 / 晚上 / 全天
      [
        { label: '上午', key: 'morning' },
        { label: '下午', key: 'afternoon' },
        { label: '晚上', key: 'evening' },
        { label: '全天', key: 'all-day' },
      ].forEach(s => {
        buckets.push({
          key: s.key, label: s.label,
          filter: t => inRange(t) && (t.timeOfDay || 'morning') === s.key,
        });
      });
    } else if (this.analysisRange === 'week') {
      // 按周7天
      const s = Utils.parseDate(start);
      for (let i=0;i<7;i++) {
        const bStart = Utils.formatDate(Utils.addDays(s, i));
        const bEnd = bStart;
        buckets.push({
          key: i, label: ['一','二','三','四','五','六','日'][i],
          filter: t => Utils.rangesOverlap(t.startDate, t.endDate, bStart, bEnd),
        });
      }
    } else if (this.analysisRange === 'month') {
      // 按天（取当月天数）
      const s = Utils.parseDate(start);
      const year = s.getFullYear(), month = s.getMonth();
      const days = new Date(year, month+1, 0).getDate();
      for (let i=1;i<=days;i++) {
        const d = new Date(year, month, i);
        const bStart = Utils.formatDate(d);
        buckets.push({
          key: i, label: String(i),
          filter: t => Utils.rangesOverlap(t.startDate, t.endDate, bStart, bStart),
        });
      }
    } else {
      // 按月
      const s = Utils.parseDate(start);
      const year = s.getFullYear();
      for (let m=0;m<12;m++) {
        const bStart = Utils.formatDate(new Date(year, m, 1));
        const bEnd = Utils.formatDate(new Date(year, m+1, 0));
        buckets.push({
          key: m, label: `${m+1}月`,
          filter: t => Utils.rangesOverlap(t.startDate, t.endDate, bStart, bEnd),
        });
      }
    }

    const bucketStats = buckets.map(b => {
      const inB = tasks.filter(b.filter);
      // 剧集去重统计：有任务落在该桶内的剧集数 / 其中已完成的数量
      const epIds = new Set(inB.map(t => t.episodeId));
      let doneEpisodes = 0;
      epIds.forEach(id => {
        const ep = Store.getEpisode(id);
        if (ep && ep.status === 'done') doneEpisodes++;
      });
      const doneTasks = inB.filter(t => t.status === 'done').length;
      return { ...b, doneEpisodes, totalEpisodes: epIds.size, doneTasks, totalTasks: inB.length };
    });

    // 找出最大值作为纵轴比例尺
    const maxVal = Math.max(1, ...bucketStats.map(b => Math.max(b.doneTasks, b.doneEpisodes)));

    // 柱状条
    const chartArea = Utils.el('div', { className: 'trend-chart' });
    bucketStats.forEach(b => {
      const heightPctTasks = (b.doneTasks / maxVal) * 100;
      const heightPctEpisodes = (b.doneEpisodes / maxVal) * 100;
      const col = Utils.el('div', { className: 'trend-col' });
      const bars = Utils.el('div', { className: 'trend-bars' }, [
        Utils.el('div', {
          className: 'trend-bar trend-bar-ep',
          style: { height: heightPctEpisodes + '%' },
          title: `${b.label}: 完成 ${b.doneEpisodes} / ${b.totalEpisodes} 个剧集`,
        }),
        Utils.el('div', {
          className: 'trend-bar trend-bar-task',
          style: { height: heightPctTasks + '%' },
          title: `${b.label}: 完成 ${b.doneTasks} / ${b.totalTasks} 个任务`,
        }),
      ]);
      col.appendChild(bars);
      col.appendChild(Utils.el('div', { className: 'trend-col-label', textContent: b.label }));
      chartArea.appendChild(col);
    });
    wrap.appendChild(chartArea);

    // 图例
    const legend = Utils.el('div', { className: 'trend-legend' }, [
      Utils.el('div', { className: 'trend-legend-item' }, [
        Utils.el('span', { className: 'trend-legend-dot trend-bar-ep' }),
        Utils.el('span', { textContent: '完成剧集数' }),
      ]),
      Utils.el('div', { className: 'trend-legend-item' }, [
        Utils.el('span', { className: 'trend-legend-dot trend-bar-task' }),
        Utils.el('span', { textContent: '完成任务数' }),
      ]),
    ]);
    wrap.appendChild(legend);

    // 汇总
    const totalDoneT = bucketStats.reduce((s,b)=>s+b.doneTasks, 0);
    const totalDoneE = bucketStats.reduce((s,b)=>s+b.doneEpisodes, 0);
    const totalAllT = bucketStats.reduce((s,b)=>s+b.totalTasks, 0);
    const totalAllE = bucketStats.reduce((s,b)=>s+b.totalEpisodes, 0);
    wrap.appendChild(Utils.el('div', { className: 'trend-summary' }, [
      Utils.el('span', { textContent: `📊 本周期汇总：完成 ${totalDoneT}/${totalAllT} 项任务 · ${totalDoneE}/${totalAllE} 个剧集` }),
    ]));

    return wrap;
  },


  /* ---- 每周复盘视图（已合并到数据分析，本方法保留为占位避免旧调用报错） ---- */
  renderReviewView() {
    return Utils.el('div', { className: 'review-view' }, [
      Utils.el('div', { className: 'review-card' }, [
        Utils.el('div', { className: 'review-week', textContent: '📝 每周复盘已迁至「数据分析」页面底部' }),
      ]),
    ]);
  },
};

/* ===== 模态框管理 ===== */
const Modals = {
  show(content) {
    this.close();
    const overlay = Utils.el('div', { className: 'modal-overlay', onclick: (e) => { if (e.target === overlay) this.close(); } });
    overlay.appendChild(content);
    document.getElementById('modalContainer').appendChild(overlay);
  },

  close() {
    document.getElementById('modalContainer').innerHTML = '';
  },

  // 自定义确认弹窗（替代浏览器原生 confirm，避免嵌入式环境拦截）
  confirm(opts) {
    this.close();
    const { title = '确认操作', message = '', confirmText = '确认', cancelText = '取消', danger = false, onConfirm } = opts || {};
    const overlay = Utils.el('div', {
      className: 'modal-overlay',
      onclick: (e) => { if (e.target === overlay) this.close(); },
    });
    const modal = Utils.el('div', { className: 'modal modal-confirm' });
    modal.appendChild(Utils.el('div', { className: 'modal-header' }, [
      Utils.el('div', { className: 'modal-title', textContent: title }),
    ]));
    const body = Utils.el('div', { className: 'modal-body' });
    if (message) body.appendChild(Utils.el('p', { className: 'modal-confirm-message', textContent: message }));
    modal.appendChild(body);
    const footer = Utils.el('div', { className: 'modal-footer' });
    footer.appendChild(Utils.el('button', {
      className: 'btn btn-ghost',
      textContent: cancelText,
      onclick: () => this.close(),
    }));
    footer.appendChild(Utils.el('button', {
      className: 'btn ' + (danger ? 'btn-danger' : 'btn-primary'),
      textContent: confirmText,
      onclick: () => {
        this.close();
        if (typeof onConfirm === 'function') onConfirm();
      },
    }));
    modal.appendChild(footer);
    overlay.appendChild(modal);
    document.getElementById('modalContainer').appendChild(overlay);
  },

  // 云端数据库配置向导（开源版：连接自己的 Supabase 项目）
  showCloudConfig() {
    this.close();
    const overlay = Utils.el('div', {
      className: 'modal-overlay',
      onclick: (e) => { if (e.target === overlay) this.close(); },
    });
    const modal = Utils.el('div', { className: 'modal' });
    modal.appendChild(Utils.el('div', { className: 'modal-header' }, [
      Utils.el('div', { className: 'modal-title', textContent: '☁️ 连接云端数据库（Supabase）' }),
      Utils.el('button', { className: 'modal-close', textContent: '×', onclick: () => this.close() }),
    ]));
    const body = Utils.el('div', { className: 'modal-body' });

    const existing = CloudSync.getConfig();
    // v3.8.11：若已内置团队配置，明确告诉使用者「不需要再填」
    if (CloudSync.isBuiltinConfig() && existing) {
      body.appendChild(Utils.el('div', {
        style: {
          fontSize: '12px', lineHeight: '1.7', color: '#2E7D32', background: '#E8F5E9',
          border: '1px solid #A5D6A7', borderRadius: '6px', padding: '8px 10px', marginBottom: '10px',
        },
        innerHTML: `✅ 已内置团队云端配置（<b>${Utils.escape(existing.url)}</b>），正常情况下<b>不需要手动填写</b>。<br>直接关闭这个窗口、输入团队邀请码即可同步。只有在更换数据库时才需要改这里。`,
      }));
    }
    const SQL_TEXT = `CREATE TABLE IF NOT EXISTS public.workbench (
  id TEXT PRIMARY KEY,
  data JSONB NOT NULL,
  team_code TEXT,
  updated_at TIMESTAMPTZ DEFAULT now(),
  updated_by TEXT,
  client_id TEXT
);
ALTER TABLE public.workbench ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.workbench TO anon, authenticated;
-- 只有携带正确 x-team-code 请求头（团队邀请码）的请求才能读写
CREATE POLICY "workbench_select" ON public.workbench
  FOR SELECT TO anon, authenticated
  USING (team_code IS NOT NULL AND team_code = current_setting('request.headers', true)::json->>'x-team-code');
CREATE POLICY "workbench_insert" ON public.workbench
  FOR INSERT TO anon, authenticated
  WITH CHECK (team_code IS NOT NULL AND team_code = current_setting('request.headers', true)::json->>'x-team-code');
CREATE POLICY "workbench_update" ON public.workbench
  FOR UPDATE TO anon, authenticated
  USING (team_code IS NOT NULL AND team_code = current_setting('request.headers', true)::json->>'x-team-code')
  WITH CHECK (team_code IS NOT NULL AND team_code = current_setting('request.headers', true)::json->>'x-team-code');
CREATE POLICY "workbench_delete" ON public.workbench
  FOR DELETE TO anon, authenticated
  USING (team_code IS NOT NULL AND team_code = current_setting('request.headers', true)::json->>'x-team-code');`;

    body.appendChild(Utils.el('p', {
      style: { fontSize: '13px', color: 'var(--text-secondary)', lineHeight: '1.7' },
      innerHTML: '连接你自己的 <b>Supabase</b> 项目后，团队成员在任意设备打开本页面都能实时共享日程（约 5 秒同步一次）。<br>三步完成：',
    }));
    body.appendChild(Utils.el('ol', {
      style: { fontSize: '13px', color: 'var(--text-secondary)', lineHeight: '2', paddingLeft: '20px' },
      innerHTML: '<li>到 <a href="https://supabase.com" target="_blank" rel="noopener">supabase.com</a> 免费注册并新建一个项目</li><li>在 SQL Editor 中执行下面的建表语句</li><li>把项目 URL 和 anon key 粘贴到下方（Project Settings → API）</li>',
    }));

    // 建表 SQL（可复制）
    body.appendChild(Utils.el('div', { className: 'modal-section-title', textContent: '建表 SQL（点击复制）', style: { fontSize: '12px', fontWeight: '600', margin: '10px 0 4px', color: 'var(--text-tertiary)' } }));
    const sqlBox = Utils.el('pre', {
      textContent: SQL_TEXT,
      title: '点击复制',
      style: {
        background: 'var(--bg-tag)', padding: '10px', borderRadius: '6px',
        fontSize: '11px', overflow: 'auto', maxHeight: '150px', cursor: 'pointer',
        border: '1px solid var(--border-light)', whiteSpace: 'pre',
      },
      onclick: () => {
        navigator.clipboard.writeText(SQL_TEXT).then(
          () => Utils.showToast('SQL 已复制，去 Supabase SQL Editor 粘贴执行', 'success'),
          () => Utils.showToast('复制失败，请手动选择复制', 'warning')
        );
      },
    });
    body.appendChild(sqlBox);

    // 输入框
    const urlInput = Utils.el('input', {
      className: 'form-input', type: 'text',
      placeholder: 'https://xxxxx.supabase.co',
      value: existing ? existing.url : '',
      style: { width: '100%', marginTop: '12px' },
    });
    const keyInput = Utils.el('input', {
      className: 'form-input', type: 'text',
      placeholder: 'anon public key（eyJhbGciOi...）',
      value: existing ? existing.key : '',
      style: { width: '100%', marginTop: '8px' },
    });
    body.appendChild(urlInput);
    body.appendChild(keyInput);

    const errEl = Utils.el('div', { className: 'auth-err' });
    body.appendChild(errEl);
    modal.appendChild(body);

    const footer = Utils.el('div', { className: 'modal-footer' });
    footer.appendChild(Utils.el('button', {
      className: 'btn btn-ghost', textContent: '跳过（仅本机使用）',
      onclick: () => { this.close(); Utils.showToast('未连接云端，数据仅保存在本机', 'info'); },
    }));
    // v3.8.13：已配置时，提供「复制配置」「生成配置链接」，免去以后每台设备都要手填
    if (existing) {
      const copyVal = (text, okMsg) => {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(
            () => Utils.showToast(okMsg, 'success'),
            () => Utils.showToast('复制失败，请手动选择复制', 'warning')
          );
        } else {
          Utils.showToast('当前浏览器不支持一键复制，请手动选择', 'warning');
        }
      };
      footer.appendChild(Utils.el('button', {
        className: 'btn btn-ghost',
        textContent: '📋 复制配置',
        title: '把 URL 和 key 复制成一段文本，可发给他人或保存备用',
        onclick: () => copyVal(JSON.stringify(CloudSync.getConfig(), null, 2), '配置已复制'),
      }));
      footer.appendChild(Utils.el('button', {
        className: 'btn btn-ghost',
        textContent: '🔗 配置链接',
        title: '生成一个链接，新设备打开它即自动完成配置，不用再手填',
        onclick: () => {
          const link = CloudSync.buildConfigLink();
          if (!link) { Utils.showToast('还没有可用的配置', 'warning'); return; }
          copyVal(link, '配置链接已复制：新设备打开它即可自动配置');
        },
      }));
    }
    footer.appendChild(Utils.el('button', {
      className: 'btn btn-danger', textContent: '清除配置', title: '清除已保存的连接配置',
      onclick: () => {
        CloudSync.clearConfig();
        Utils.showToast('已清除云端配置', 'info');
        this.close();
      },
    }));
    const saveBtn = Utils.el('button', { className: 'btn btn-primary', textContent: '保存并连接' });
    saveBtn.addEventListener('click', async () => {
      const url = urlInput.value.trim();
      const key = keyInput.value.trim();
      if (!/^https:\/\/.+\.supabase\.co/.test(url)) { errEl.textContent = 'URL 格式不对，应为 https://xxxxx.supabase.co'; return; }
      if (key.length < 50) { errEl.textContent = 'anon key 看起来不完整，请到 Project Settings → API 复制完整 key'; return; }
      saveBtn.textContent = '连接中…';
      saveBtn.disabled = true;
      try {
        CloudSync.setConfig(url, key);
        this.close();
        await CloudSync.init(CloudSync.onRemoteChange || (() => Views.render()));
        if (CloudSync.status === 'online') {
          Utils.showToast('云端连接成功 🎉', 'success');
          Views.render();
        } else {
          Utils.showToast('连接失败，请检查 URL / key / 是否已建表', 'warning', 6000);
        }
      } catch (e) {
        saveBtn.textContent = '保存并连接';
        saveBtn.disabled = false;
        errEl.textContent = '连接失败：' + (e.message || e);
      }
    });
    footer.appendChild(saveBtn);
    modal.appendChild(footer);
    overlay.appendChild(modal);
    document.getElementById('modalContainer').appendChild(overlay);
  },

  // 选择负责人（任务表格内联点击切换）
  pickAssignee(opts) {
    const { currentAssigneeIds = [], title = '选择负责人', onPick } = opts || {};
    // 兼容老的 currentAssigneeId 参数
    const initialIds = Array.isArray(currentAssigneeIds) ? [...currentAssigneeIds] : (currentAssigneeIds ? [currentAssigneeIds] : []);
    this.close();
    const overlay = Utils.el('div', {
      className: 'modal-overlay',
      onclick: (e) => { if (e.target === overlay) this.close(); },
    });
    const modal = Utils.el('div', { className: 'modal modal-pick' });

    modal.appendChild(Utils.el('div', { className: 'modal-header' }, [
      Utils.el('div', { className: 'modal-title', textContent: title }),
      Utils.el('button', {
        className: 'modal-close',
        textContent: '×',
        onclick: () => this.close(),
      }),
    ]));

    // 多选状态：每次点 user 行切换选中
    const selected = new Set(initialIds);

    const body = Utils.el('div', { className: 'modal-body pick-list' });
    Store.getUsers().forEach(u => {
      const isCurrent = selected.has(u.id);
      const item = Utils.el('div', {
        className: 'pick-item' + (isCurrent ? ' current' : ''),
        onclick: () => {
          if (selected.has(u.id)) selected.delete(u.id);
          else selected.add(u.id);
          const nowSelected = selected.has(u.id);
          item.classList.toggle('current', nowSelected);
          const check = item.querySelector('.pick-check');
          if (nowSelected && !check) {
            item.appendChild(Utils.el('span', { className: 'pick-check', textContent: '✓' }));
          } else if (!nowSelected && check) {
            check.remove();
          }
          updateConfirmButton();
        },
      }, [
        Utils.el('span', { className: 'pick-avatar', textContent: u.avatar || '👤' }),
        Utils.el('div', { className: 'pick-info' }, [
          Utils.el('div', { className: 'pick-name', textContent: u.name }),
          Utils.el('div', { className: 'pick-role', textContent: u.role || '' }),
        ]),
        isCurrent ? Utils.el('span', { className: 'pick-check', textContent: '✓' }) : null,
      ]);
      body.appendChild(item);
    });

    // 底部确定按钮
    const footer = Utils.el('div', { className: 'modal-footer pick-footer' });
    const confirmBtn = Utils.el('button', {
      className: 'btn btn-primary',
      textContent: `确定（已选 ${initialIds.length} 人）`,
      onclick: () => {
        const ids = Array.from(selected);
        this.close();
        if (typeof onPick === 'function') onPick(ids);
      },
    });
    const clearBtn = Utils.el('button', {
      className: 'btn btn-ghost',
      textContent: '清空',
      onclick: () => {
        this.close();
        if (typeof onPick === 'function') onPick([]);
      },
    });
    function updateConfirmButton() {
      confirmBtn.textContent = `确定（已选 ${selected.size} 人）`;
    }
    footer.appendChild(clearBtn);
    footer.appendChild(confirmBtn);

    modal.appendChild(body);
    modal.appendChild(footer);
    overlay.appendChild(modal);
    document.getElementById('modalContainer').appendChild(overlay);
  },
  showTaskEditor(task, episodeId, projectId) {
    const isNew = !task;
    const episode = Store.getEpisode(episodeId);
    const project = Store.getProject(projectId);

    const modal = Utils.el('div', { className: 'modal' });
    modal.appendChild(Utils.el('div', { className: 'modal-header' }, [
      Utils.el('div', { className: 'modal-title', textContent: isNew ? '添加任务' : '编辑任务' }),
      Utils.el('button', { className: 'modal-close', textContent: '×', onclick: () => this.close() }),
    ]));

    const body = Utils.el('div', { className: 'modal-body' });

    // 任务名称
    body.appendChild(Utils.el('div', { className: 'form-group' }, [
      Utils.el('label', { className: 'form-label', textContent: '任务名称' }),
      Utils.el('input', {
        className: 'form-input', type: 'text', value: task?.name || '', id: 'taskName',
        placeholder: '输入任务名称',
      }),
    ]));

    // 负责人
    body.appendChild(Utils.el('div', { className: 'form-group' }, [
      Utils.el('label', { className: 'form-label', textContent: '负责人' }),
      (() => {
        const select = Utils.el('select', { className: 'form-select', id: 'taskAssignee' });
        Store.getUsers().forEach(u => {
          const opt = Utils.el('option', { value: u.id, textContent: `${u.avatar} ${u.name} (${u.role})` });
          if (task?.assigneeId === u.id) opt.selected = true;
          select.appendChild(opt);
        });
        return select;
      })(),
    ]));

    // 时间
    body.appendChild(Utils.el('div', { className: 'form-row' }, [
      Utils.el('div', { className: 'form-group' }, [
        Utils.el('label', { className: 'form-label', textContent: '开始日期' }),
        Utils.el('input', {
          className: 'form-input', type: 'date', value: task?.startDate || Utils.formatDate(new Date()),
          id: 'taskStart',
        }),
      ]),
      Utils.el('div', { className: 'form-group' }, [
        Utils.el('label', { className: 'form-label', textContent: '结束日期' }),
        Utils.el('input', {
          className: 'form-input', type: 'date', value: task?.endDate || Utils.formatDate(new Date()),
          id: 'taskEnd',
        }),
      ]),
    ]));

    // 时段（上午/下午/晚上）+ 状态
    body.appendChild(Utils.el('div', { className: 'form-row' }, [
      Utils.el('div', { className: 'form-group' }, [
        Utils.el('label', { className: 'form-label', textContent: '时段（工期）' }),
        (() => {
          // 改成 chip 单选组，避免浏览器原生下拉重复渲染图标
          const options = [
            { value: 'morning', icon: '🌅', label: '上午' },
            { value: 'afternoon', icon: '☀️', label: '下午' },
            { value: 'evening', icon: '🌙', label: '晚上' },
            { value: 'all-day', icon: '📌', label: '全天' },
          ];
          const defaultDur = task?.duration || task?.timeOfDay || 'morning';
          const group = Utils.el('div', { className: 'duration-chip-group', id: 'taskDuration' });
          options.forEach(o => {
            const chip = Utils.el('button', {
              type: 'button',
              className: 'duration-chip' + (defaultDur === o.value ? ' active' : ''),
              dataset: { value: o.value },
            }, [
              Utils.el('span', { className: 'duration-chip-icon', textContent: o.icon }),
              Utils.el('span', { textContent: o.label }),
            ]);
            chip.addEventListener('click', () => {
              group.querySelectorAll('.duration-chip').forEach(c => c.classList.remove('active'));
              chip.classList.add('active');
            });
            group.appendChild(chip);
          });
          return group;
        })(),
      ]),
      Utils.el('div', { className: 'form-group' }, [
        Utils.el('label', { className: 'form-label', textContent: '状态' }),
        (() => {
          const select = Utils.el('select', { className: 'form-select', id: 'taskStatus' });
          const options = [
            { value: 'todo', label: '○ 待办' },
            { value: 'progress', label: '◐ 进行中' },
            { value: 'done', label: '✓ 已完成' },
          ];
          options.forEach(o => {
            const opt = Utils.el('option', { value: o.value, textContent: o.label });
            if (task?.status === o.value) opt.selected = true;
            select.appendChild(opt);
          });
          return select;
        })(),
      ]),
    ]));

    // v3.7.0 起不再展示冲突提示
    modal.appendChild(body);

    // 底部按钮
    const footer = Utils.el('div', { className: 'modal-footer' });
    if (!isNew && task) {
      footer.appendChild(Utils.el('button', {
        className: 'btn btn-danger btn-sm',
        textContent: '删除任务',
        onclick: () => {
          Modals.confirm({
            title: '删除任务',
            message: `确认删除任务「${task.name}」？此操作不可恢复。`,
            confirmText: '删除',
            danger: true,
            onConfirm: () => {
              Store.deleteTask(task.id);
              Utils.showToast('已删除任务', 'success');
              Views.render();
            },
          });
        },
      }));
    }
    footer.appendChild(Utils.el('button', { className: 'btn btn-ghost', textContent: '取消', onclick: () => this.close() }));
    footer.appendChild(Utils.el('button', {
      className: 'btn btn-primary',
      textContent: isNew ? '添加' : '保存',
      onclick: () => this.saveTask(task, episodeId, projectId),
    }));
    modal.appendChild(footer);

    this.show(modal);
  },

  // 保存任务（含级联检测）
  saveTask(existingTask, episodeId, projectId) {
    const name = document.getElementById('taskName').value.trim();
    const assigneeId = document.getElementById('taskAssignee').value;
    const startDate = document.getElementById('taskStart').value;
    const endDate = document.getElementById('taskEnd').value;
    // 时段 chip 组：取当前 active 按钮的 dataset.value
    const activeChip = document.querySelector('#taskDuration .duration-chip.active');
    const duration = activeChip ? activeChip.dataset.value : 'morning';
    const status = document.getElementById('taskStatus').value;
    // duration 字段在编辑器中当前代表时段
    const timeOfDay = duration;

    if (!name) { Utils.showToast('请输入任务名称', 'error'); return; }
    if (!startDate || !endDate) { Utils.showToast('请选择日期', 'error'); return; }
    if (Utils.parseDate(startDate) > Utils.parseDate(endDate)) { Utils.showToast('开始日期不能晚于结束日期', 'error'); return; }

    if (existingTask) {
      // 编辑现有任务：日期改动自动级联延展后续未完成任务
      const dateChanged = (startDate !== existingTask.startDate || endDate !== existingTask.endDate);

      Store.updateTask(existingTask.id, { name, assigneeId, timeOfDay, duration: timeOfDay, status });

      if (dateChanged) {
        Store.updateTaskAndCascade(existingTask.id, { startDate, endDate });
        Utils.showToast(`任务已更新${Utils.diffDays(startDate, existingTask.startDate) !== 0 ? '· 后续工作项已自动延展' : ''}`, 'success');
      } else {
        Utils.showToast('任务已更新', 'success');
      }
      this.close();
      Views.render();
    } else {
      // 新建任务
      const newTask = Store.addCustomTask(episodeId, projectId, name, assigneeId, startDate, endDate, timeOfDay);
      if (newTask) Store.updateTask(newTask.id, { timeOfDay, duration: timeOfDay, status });
      this.close();
      Utils.showToast('任务已添加', 'success');
      Views.render();
    }
  },

  // 级联变更确认弹窗
  showCascadeConfirm(task, newStart, newEnd, changes, conflicts) {
    const modal = Utils.el('div', { className: 'modal cascade-modal-content' });

    const header = Utils.el('div', { className: 'modal-header' }, [
      Utils.el('div', { className: 'modal-title', textContent: '日程级联变更' }),
      Utils.el('button', { className: 'modal-close', textContent: '×', onclick: () => this.close() }),
    ]);
    modal.appendChild(header);

    const body = Utils.el('div', { className: 'modal-body' });

    // 触发任务变更信息
    body.appendChild(Utils.el('div', { className: 'cascade-header' }, [
      Utils.el('div', { className: 'cascade-icon', textContent: '⚡' }),
      Utils.el('div', {}, [
        Utils.el('div', { className: 'cascade-title', textContent: task.name }),
        Utils.el('div', { className: 'cascade-subtitle', textContent:
          `${Utils.formatDateCN(task.startDate)} → ${Utils.formatDateCN(newStart)}`
        }),
      ]),
    ]));

    // 级联变更列表
    if (changes.length > 0) {
      const list = Utils.el('div', { className: 'cascade-list' });
      const episode = Store.getEpisode(task.episodeId);

      changes.forEach(c => {
        const item = Utils.el('div', { className: 'cascade-item' });
        item.appendChild(Utils.el('div', { className: 'cascade-item-title', textContent: c.taskName }));

        if (c.oldStart !== c.newStart) {
          item.appendChild(Utils.el('div', { className: 'cascade-change-row' }, [
            Utils.el('span', { className: 'cascade-old', textContent: Utils.formatDateCN(c.oldStart) }),
            Utils.el('span', { className: 'cascade-arrow', textContent: '→' }),
            Utils.el('span', { className: 'cascade-new', textContent: Utils.formatDateCN(c.newStart) }),
          ]));
        }
        if (c.oldEnd !== c.newEnd && c.oldEnd !== c.oldStart) {
          item.appendChild(Utils.el('div', { className: 'cascade-change-row' }, [
            Utils.el('span', { textContent: '结束: ' }),
            Utils.el('span', { className: 'cascade-old', textContent: Utils.formatDateCN(c.oldEnd) }),
            Utils.el('span', { className: 'cascade-arrow', textContent: '→' }),
            Utils.el('span', { className: 'cascade-new', textContent: Utils.formatDateCN(c.newEnd) }),
          ]));
        }

        list.appendChild(item);
      });

      body.appendChild(list);
    }

    // 跨项目冲突
    if (conflicts.length > 0) {
      const conflictBox = Utils.el('div', { className: 'cascade-cross-project', style: { display: 'block' } });
      conflictBox.appendChild(Utils.el('div', { textContent: '⚠ 同时影响其他项目排期：' }));
      conflicts.forEach(c => {
        conflictBox.appendChild(Utils.el('div', { style: { fontSize: '12px', marginTop: '4px' }, textContent:
          `• ${c.task1} ⟷ ${c.task2} (${c.assignee})`
        }));
      });
      body.appendChild(conflictBox);
    }

    modal.appendChild(body);

    // 底部操作
    const footer = Utils.el('div', { className: 'cascade-actions' });
    footer.appendChild(Utils.el('button', {
      className: 'btn btn-ghost',
      textContent: '撤销级联',
      onclick: () => {
        // 撤销：不更新日期，保留原样
        this.close();
        Utils.showToast('已撤销变更', 'info');
        Views.render();
      },
    }));
    footer.appendChild(Utils.el('button', {
      className: 'btn btn-primary',
      textContent: '确认变更',
      onclick: () => {
        // 确认：更新日期并应用级联变更
        Store.updateTask(task.id, { startDate: newStart, endDate: newEnd });
        Cascade.applyChanges(changes);
        this.close();
        Utils.showToast(`已更新任务并级联调整 ${changes.length} 项任务`, 'success');
        Views.render();
      },
    }));
    modal.appendChild(footer);

    this.show(modal);
  },

  // 新建剧集弹窗
  showEpisodeEditor() {
    const modal = Utils.el('div', { className: 'modal' });
    modal.appendChild(Utils.el('div', { className: 'modal-header' }, [
      Utils.el('div', { className: 'modal-title', textContent: '新建剧集/章节' }),
      Utils.el('button', { className: 'modal-close', textContent: '×', onclick: () => this.close() }),
    ]));

    const body = Utils.el('div', { className: 'modal-body' });

    // 项目选择
    body.appendChild(Utils.el('div', { className: 'form-group' }, [
      Utils.el('label', { className: 'form-label', textContent: '所属项目' }),
      (() => {
        const select = Utils.el('select', { className: 'form-select', id: 'epProject' });
        Store.getProjects().forEach(p => {
          const opt = Utils.el('option', { value: p.id, textContent: p.name });
          if (Views.currentTab === p.id) opt.selected = true;
          select.appendChild(opt);
        });
        select.addEventListener('change', () => {
          const isBook = select.value === 'p3';
          document.getElementById('epStartWrap').style.display = isBook ? 'none' : '';
          document.getElementById('epDateLabel').textContent = isBook ? '章节名称' : '开始日期';
        });
        return select;
      })(),
    ]));

    // 名称
    body.appendChild(Utils.el('div', { className: 'form-group' }, [
      Utils.el('label', { className: 'form-label', textContent: '名称', id: 'epDateLabel' }),
      Utils.el('input', {
        className: 'form-input', type: 'text', id: 'epName',
        placeholder: '如：Ep.4、第三章、版本 2.0',
      }),
    ]));

    // 开始日期
    body.appendChild(Utils.el('div', { className: 'form-group', id: 'epStartWrap' }, [
      Utils.el('label', { className: 'form-label', textContent: '开始日期' }),
      Utils.el('input', {
        className: 'form-input', type: 'date', id: 'epStart',
        value: Utils.formatDate(new Date()),
      }),
      Utils.el('div', { className: 'form-hint', textContent: '系统将根据工作流模板自动生成任务步骤' }),
    ]));

    modal.appendChild(body);

    const footer = Utils.el('div', { className: 'modal-footer' });
    footer.appendChild(Utils.el('button', { className: 'btn btn-ghost', textContent: '取消', onclick: () => this.close() }));
    footer.appendChild(Utils.el('button', {
      className: 'btn btn-primary',
      textContent: '创建',
      onclick: () => {
        const projectId = document.getElementById('epProject').value;
        const name = document.getElementById('epName').value.trim();
        const startDate = document.getElementById('epStart').value;

        if (!name) { Utils.showToast('请输入名称', 'error'); return; }
        if (projectId !== 'p3' && !startDate) { Utils.showToast('请选择开始日期', 'error'); return; }

        if (projectId === 'p3') {
          Store.addBookChapter(name, startDate);
        } else {
          Store.addEpisode(projectId, name, startDate);
        }

        this.close();
        Utils.showToast('已创建「' + name + '」', 'success');
        Views.currentTab = projectId;
        Views.render();
      },
    }));
    modal.appendChild(footer);

    this.show(modal);
  },

  // 项目编辑弹窗：可改项目的名称 / 说明 / 颜色
  showProjectsEditor() {
    this.close();
    const overlay = Utils.el('div', {
      className: 'modal-overlay',
      onclick: (e) => { if (e.target === overlay) this.close(); },
    });
    const modal = Utils.el('div', { className: 'modal modal-wide' });

    modal.appendChild(Utils.el('div', { className: 'modal-header' }, [
      Utils.el('div', { className: 'modal-title', textContent: '✎ 编辑项目' }),
      Utils.el('button', { className: 'modal-close', textContent: '×', onclick: () => this.close() }),
    ]));

    const body = Utils.el('div', { className: 'modal-body' });
    body.appendChild(Utils.el('div', {
      className: 'member-edit-hint',
      textContent: '修改项目名称 / 说明 / 颜色后，顶部标签栏和侧边栏会立即同步显示。',
    }));

    const listEl = Utils.el('div', { className: 'member-edit-list' });
    const refresh = () => {
      listEl.innerHTML = '';
      Store.getProjects().forEach(p => {
        const row = Utils.el('div', { className: 'member-edit-row', style: { gridTemplateColumns: '40px 1fr 1fr' } });

        const color = Utils.el('input', {
          type: 'color', value: p.color || '#cccccc',
          title: '颜色',
          style: { width: '32px', height: '32px', padding: '2px', border: '1px solid var(--border-color)', borderRadius: '6px', background: 'var(--bg-card)', cursor: 'pointer' },
        });
        color.oninput = () => Store.updateProject(p.id, { color: color.value });
        row.appendChild(color);

        const name = Utils.el('input', {
          type: 'text', value: p.name, maxLength: '30',
          className: 'member-edit-name', title: '项目名称',
        });
        name.oninput = () => Store.updateProject(p.id, { name: name.value.trim() || p.name });
        row.appendChild(name);

        const desc = Utils.el('input', {
          type: 'text', value: p.description || '', maxLength: '40',
          className: 'member-edit-role', title: '说明',
        });
        desc.oninput = () => Store.updateProject(p.id, { description: desc.value.trim() });
        row.appendChild(desc);

        listEl.appendChild(row);
      });
    };
    refresh();
    body.appendChild(listEl);

    modal.appendChild(body);

    const footer = Utils.el('div', { className: 'modal-footer' });
    footer.appendChild(Utils.el('button', {
      className: 'btn btn-primary',
      textContent: '完成',
      onclick: () => {
        Store.save();
        this.close();
        Views.render();
        Utils.showToast('项目信息已更新', 'success');
      },
    }));
    modal.appendChild(footer);

    overlay.appendChild(modal);
    document.getElementById('modalContainer').appendChild(overlay);
  },

  // 新建日程窗口弹窗（v3.7.0）：绑定到一个团队成员（或不绑）
  showAddScheduleWindow() {
    Modals.close();
    const overlay = Utils.el('div', {
      className: 'modal-overlay',
      onclick: (e) => { if (e.target === overlay) Modals.close(); },
    });
    const modal = Utils.el('div', { className: 'modal' });
    modal.appendChild(Utils.el('div', { className: 'modal-header' }, [
      Utils.el('div', { className: 'modal-title', textContent: '＋ 新建日程窗口' }),
      Utils.el('button', { className: 'modal-close', textContent: '×', onclick: () => this.close() }),
    ]));

    const body = Utils.el('div', { className: 'modal-body' });

    // 窗口名称
    body.appendChild(Utils.el('div', { className: 'form-group' }, [
      Utils.el('label', { className: 'form-label', textContent: '窗口名称（会显示在顶部菜单和侧边栏目录）' }),
      Utils.el('input', {
        type: 'text', className: 'form-input', id: 'newWinName',
        placeholder: '例：小福馨日程 · Echo日程 · 临时测试',
        maxlength: '20',
      }),
    ]));

    // 绑定人员
    const userSelect = Utils.el('select', { className: 'form-select', id: 'newWinUser' });
    userSelect.appendChild(Utils.el('option', { value: '', textContent: '不绑定（暂不指定）' }));
    Store.getUsers().forEach(u => {
      userSelect.appendChild(Utils.el('option', { value: u.id, textContent: `${u.avatar} ${u.name} (${u.role})` }));
    });
    body.appendChild(Utils.el('div', { className: 'form-group' }, [
      Utils.el('label', { className: 'form-label', textContent: '绑定到成员（决定此窗口看哪些任务）' }),
      userSelect,
      Utils.el('div', {
        style: { fontSize: '12px', color: 'var(--text-tertiary)', marginTop: '4px' },
        textContent: '绑定后，项目计划里分配给该成员的任务会自动进入此窗口。',
      }),
    ]));

    // 已有窗口列表（删除按钮）
    body.appendChild(Utils.el('div', { className: 'form-group' }, [
      Utils.el('label', { className: 'form-label', textContent: '已有日程窗口（可删除）' }),
      (() => {
        const listEl = Utils.el('div', { className: 'win-list' });
        const refresh = () => {
          listEl.innerHTML = '';
          const wins = Store.getScheduleWindows();
          if (wins.length === 0) {
            listEl.appendChild(Utils.el('div', { style: { fontSize: '12px', color: 'var(--text-tertiary)' }, textContent: '（暂无）' }));
            return;
          }
          wins.forEach(w => {
            const u = w.assignedUserId ? Store.getUser(w.assignedUserId) : null;
            const row = Utils.el('div', { className: 'win-list-row' }, [
              Utils.el('span', { className: 'win-color', style: { background: w.color } }),
              Utils.el('span', { className: 'win-name', textContent: w.name || '未命名' }),
              Utils.el('span', { className: 'win-user', textContent: u ? `${u.avatar} ${u.name}` : '未绑定' }),
              Utils.el('button', {
                className: 'btn btn-sm btn-danger',
                textContent: '删除',
                onclick: () => {
                  if (wins.length <= 1) {
                    Utils.showToast('至少保留 1 个日程窗口', 'warning');
                    return;
                  }
                  if (!confirm(`确认删除窗口「${w.name}」？\n（窗口里已排的小时任务不会删除，但该窗口不可再访问。）`)) return;
                  Store.removeScheduleWindow(w.id);
                  Utils.showToast(`已删除窗口「${w.name}」`, 'success');
                  refresh();
                  Views.render();
                },
              }),
            ]);
            listEl.appendChild(row);
          });
        };
        refresh();
        return listEl;
      })(),
    ]));

    modal.appendChild(body);

    const footer = Utils.el('div', { className: 'modal-footer' });
    footer.appendChild(Utils.el('button', { className: 'btn btn-ghost', textContent: '关闭', onclick: () => this.close() }));
    footer.appendChild(Utils.el('button', {
      className: 'btn btn-primary',
      textContent: '＋ 创建窗口',
      onclick: () => {
        const name = (document.getElementById('newWinName').value || '').trim();
        const assignedUserId = document.getElementById('newWinUser').value || '';
        const win = Store.addScheduleWindow(name, assignedUserId);
        const winUser = assignedUserId ? Store.getUser(assignedUserId) : null;
        Utils.showToast(`已创建日程窗口「${win.name}」${winUser ? '（绑定：' + winUser.name + '）' : '（未绑定）'}`, 'success');
        Views.currentTab = 'window:' + win.id;
        Views.currentView = 'hourly';
        this.close();
        Views.render();
      },
    }));
    modal.appendChild(footer);

    overlay.appendChild(modal);
    document.getElementById('modalContainer').appendChild(overlay);
  },
};

/* ===== 应用初始化 ===== */
/* ===== 访问门（邀请码口令 + 身份选择） =====
   打开页面先验证团队邀请码，再选择自己的身份进入；
   通过后记住本浏览器，下次免验证（换身份可用顶栏用户切换）。

   ⚠️ 开源版说明：邀请码不再硬编码。首次使用时由第一个打开页面的人设置，
   保存在自己的 Supabase 数据里，团队成员凭此口令进入。 */
const AuthGate = {
  CODE_KEY: 'teamflow_access_code',   // 邀请码保存在云端数据里（团队共享）
  KEY: 'teamflow_access_ok',
  COOKIE_KEY: 'teamflow_access_ok',   // v3.8.15：与 localStorage 双写，降低被清除的概率
  CODE_COOKIE: 'teamflow_code',

  // 读取当前生效的邀请码（来自 Store 数据，随云端同步共享给全团队）
  accessCode() {
    try { return (Store.data && Store.data.meta && Store.data.meta.accessCode) || ''; } catch (e) { return ''; }
  },

  /* ---------- 持久化：localStorage + cookie 双写 ----------
     只写 localStorage 时，换浏览器、无痕模式、Safari 自动清理、
     域名不一致（aixiaofuxin.com / www.aixiaofuxin.com）都会导致掉登录。
     同时写一份长期 cookie 作为兜底，任一命中即视为已登录。 */
  _setCookie(name, value, days) {
    try {
      const d = new Date(Date.now() + days * 86400000).toUTCString();
      // 同时兼容带 www 与不带 www 的域名
      const host = location.hostname.replace(/^www\./, '');
      document.cookie = `${name}=${encodeURIComponent(value)}; expires=${d}; path=/; domain=.${host}; SameSite=Lax`;
      document.cookie = `${name}=${encodeURIComponent(value)}; expires=${d}; path=/; SameSite=Lax`;
    } catch (e) { /* ignore */ }
  },
  _getCookie(name) {
    try {
      const m = document.cookie.match(new RegExp('(?:^|; )' + name + '=([^;]*)'));
      return m ? decodeURIComponent(m[1]) : '';
    } catch (e) { return ''; }
  },
  _delCookie(name) {
    try {
      const host = location.hostname.replace(/^www\./, '');
      document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/; domain=.${host}`;
      document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/`;
    } catch (e) { /* ignore */ }
  },

  /* ---------- 第三重存储：IndexedDB ----------
     清理软件对 IndexedDB 的覆盖不如 localStorage/cookie 彻底，
     留作兜底，三者任一存活就能免登录。全部失败也不影响正常使用。 */
  _db(kv) {
    return new Promise(res => {
      try {
        const req = indexedDB.open('teamflow_kv', 1);
        req.onupgradeneeded = () => { if (!req.result.objectStoreNames.contains('kv')) req.result.createObjectStore('kv'); };
        req.onerror = () => res(null);
        req.onsuccess = () => {
          const db = req.result;
          try {
            const tx = db.transaction('kv', 'readwrite');
            const os = tx.objectStore('kv');
            let out;
            Object.keys(kv).forEach(k => {
              if (kv[k] === undefined) os.get(k); else os.put(kv[k], k);
            });
            // 读取场景
            if (Object.keys(kv).some(k => kv[k] === undefined)) {
              const keys = Object.keys(kv).filter(k => kv[k] === undefined);
              const gets = keys.map(k => os.get(k));
              tx.oncomplete = () => {
                const o = {};
                keys.forEach((k, i) => { o[k] = gets[i].result || ''; });
                db.close(); res(o);
              };
            } else {
              tx.oncomplete = () => { db.close(); res(true); };
            }
            tx.onerror = () => { db.close(); res(null); };
          } catch (e) { try { db.close(); } catch (_) {} res(null); }
        };
      } catch (e) { res(null); }
    });
  },

  async _dbSet(k, v) { try { await this._db({ [k]: v }); } catch (e) {} },
  async _dbGet(k) { try { const r = await this._db({ [k]: undefined }); return (r && r[k]) || ''; } catch (e) { return ''; } },

  // 记住登录：localStorage + cookie + IndexedDB 三写
  remember(code) {
    try { localStorage.setItem(this.KEY, '1'); } catch (e) {}
    this._setCookie(this.COOKIE_KEY, '1', 365);
    if (code) {
      try { localStorage.setItem('teamflow_access_code_local', String(code)); } catch (e) {}
      this._setCookie(this.CODE_COOKIE, String(code), 365);
      this._dbSet('code', String(code));
    }
    this._dbSet('ok', '1');
  },

  forget() {
    try { localStorage.removeItem(this.KEY); } catch (e) {}
    this._delCookie(this.COOKIE_KEY);
    this._delCookie(this.CODE_COOKIE);
  },

  // 已登录：localStorage 或 cookie 任一命中
  passed() {
    try {
      if (localStorage.getItem(this.KEY) === '1') return true;
    } catch (e) {}
    return this._getCookie(this.COOKIE_KEY) === '1';
  },

  /* 生成「登录链接」：清理软件把存储清光时，点收藏的这个链接可直接进入。
     链接里带明文口令，所以只建议在本人设备上收藏，不要外传。 */
  buildLoginLink(code) {
    const c = String(code || this.rememberedCode() || '').trim();
    if (!c) return null;
    return location.origin + location.pathname + '?code=' + encodeURIComponent(c);
  },

  // 从 URL 读取口令（?code=xxx），命中即静默登录
  codeFromUrl() {
    try {
      const m = location.search.match(/[?&]code=([^&]+)/);
      return m ? decodeURIComponent(m[1]) : '';
    } catch (e) { return ''; }
  },

  // 本机记住的邀请码（用于掉登录时静默恢复，避免每次手输）
  rememberedCode() {
    let c = '';
    try { c = localStorage.getItem('teamflow_access_code_local') || ''; } catch (e) {}
    if (!c) c = this._getCookie(this.CODE_COOKIE);
    return c || '';
  },

  // 唯一邀请码校验：把输入算成 SHA-256 后与内置摘要比对
  async verifyUnique(code) {
    const s = String(code || '').trim();
    if (!s) return false;
    if (!window.crypto || !crypto.subtle) {
      // 只有 http 明文打开（非 HTTPS / 非 localhost）才会走到这里
      throw new Error('当前环境不支持安全校验，请通过 HTTPS 访问本站');
    }
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
    const hex = Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
    return hex === TEAM_ACCESS_SHA256;
  },

  show(onPass) {
    const overlay = Utils.el('div', { className: 'auth-gate' });
    const card = Utils.el('div', { className: 'auth-card' });
    overlay.appendChild(card);
    document.body.appendChild(overlay);

    const step2 = this.renderIdentityStep(onPass, overlay);
    card.appendChild(step2);

    // v3.8.15：邀请码已固定为团队唯一口令，永远只走「输入口令」，
    // 不再出现「首次设置」入口（否则任何人都能造一个新口令，数据又分裂）。
    let mode = 'enter';
    let step1 = null;

    const goIdentity = () => {
      if (step1) step1.style.display = 'none';
      step2.style.display = 'block';
    };
    const switchMode = (m) => { mode = m; renderStep(); };

    const renderStep = () => {
      if (step1) step1.remove();
      step1 = (mode === 'enter')
        ? this._renderEnterStep(switchMode, goIdentity, card)
        : this._renderSetStep(switchMode, goIdentity);
      card.insertBefore(step1, step2);
      const inp = step1.querySelector('input');
      if (inp) setTimeout(() => inp.focus(), 100);
    };

    renderStep();
  },

  // 输入邀请码进入（v3.8.15：只认唯一口令，其它一律拒绝）
  _renderEnterStep(switchMode, goIdentity, card) {
    const errEl = Utils.el('div', { className: 'auth-err' });
    const input = Utils.el('input', {
      className: 'auth-input', type: 'password',
      placeholder: '请输入团队邀请码', autocomplete: 'off',
    });
    const btn = Utils.el('button', { className: 'btn btn-primary auth-btn', textContent: '进入工作台' });

    const fail = (msg) => {
      errEl.textContent = msg;
      card.classList.remove('shake');
      void card.offsetWidth;
      card.classList.add('shake');
      input.select();
    };

    const submit = async () => {
      const code = input.value.trim();
      if (!code) { fail('请输入邀请码'); return; }
      btn.disabled = true; btn.textContent = '验证中…';
      try {
        // 先校验是不是团队唯一口令：不是就直接拦下，不再往下走
        const ok = await this.verifyUnique(code);
        if (!ok) {
          fail('邀请码不正确，请向团队管理员索取正确的邀请码');
          return;
        }
        CloudSync.setTeamCode(code);
        const v = await CloudSync.verifyCode(code);
        // 口令正确即放行；读不到数据只是云端暂时为空，不该把人挡在外面
        if (v.state) { Store.data = v.state; Store.saveLocal(); }
        this.remember(code);   // localStorage + cookie 双写，长期记住
        try { localStorage.setItem(this.KEY, '1'); } catch (e) {}
        goIdentity();
      } catch (e) {
        fail('验证失败：' + (e && e.message ? e.message : '请检查网络'));
      } finally {
        btn.disabled = false; btn.textContent = '进入工作台';
      }
    };
    input.addEventListener('keydown', e => { if (e.key === 'Enter') submit(); });
    btn.addEventListener('click', submit);

    // v3.8.15：不再提供「首次使用？设置团队邀请码」入口，避免出现第二个口令
    return Utils.el('div', { className: 'auth-step' }, [
      Utils.el('div', { className: 'auth-logo', textContent: '🌸' }),
      Utils.el('div', { className: 'auth-title', textContent: '团队工作台' }),
      Utils.el('div', { className: 'auth-sub', textContent: '本工具仅限团队内部使用' }),
      input, btn, errEl,
      Utils.el('div', {
        style: { marginTop: '10px', fontSize: '12px', color: 'var(--text-tertiary)', lineHeight: '1.6' },
        textContent: '团队使用统一邀请码，其它口令无法进入',
      }),
    ]);
  },

  // 首个使用者：设置团队邀请码（写入数据并作为云端读写口令）
  _renderSetStep(switchMode, goIdentity) {
    const errEl = Utils.el('div', { className: 'auth-err' });
    const input1 = Utils.el('input', {
      className: 'auth-input', type: 'password',
      placeholder: '设置团队邀请码（至少 4 位）', autocomplete: 'off',
    });
    const input2 = Utils.el('input', {
      className: 'auth-input', type: 'password',
      placeholder: '再输入一次确认', autocomplete: 'off',
    });
    const btn = Utils.el('button', { className: 'btn btn-primary auth-btn', textContent: '保存并进入' });
    const submit = () => {
      const code = input1.value.trim();
      if (code.length < 4) { errEl.textContent = '邀请码至少 4 位'; return; }
      if (code !== input2.value.trim()) { errEl.textContent = '两次输入不一致'; return; }
      if (!Store.data.meta) Store.data.meta = {};
      Store.data.meta.accessCode = code;
      CloudSync.setTeamCode(code);   // 关键：写入本地并作为云端读写请求头
      Store.save();
      CloudSync.pushNow();
      try { localStorage.setItem(this.KEY, '1'); } catch (e) {}
      Utils.showToast(`邀请码已设置，请告知团队成员`, 'success');
      goIdentity();
    };
    input2.addEventListener('keydown', e => { if (e.key === 'Enter') submit(); });
    btn.addEventListener('click', submit);
    const toggle = Utils.el('button', {
      className: 'auth-toggle',
      style: { marginTop: '10px', fontSize: '12px', color: 'var(--text-secondary)', textDecoration: 'underline', cursor: 'pointer' },
      textContent: '已有邀请码？直接进入',
      onclick: () => switchMode('enter'),
    });
    return Utils.el('div', { className: 'auth-step' }, [
      Utils.el('div', { className: 'auth-logo', textContent: '🌸' }),
      Utils.el('div', { className: 'auth-title', textContent: '欢迎使用团队工作台' }),
      Utils.el('div', { className: 'auth-sub', textContent: '首次使用：请设置一个团队邀请码，成员凭此进入' }),
      input1, input2, btn, errEl, toggle,
    ]);
  },

  // ---- 第二步：选择身份 ----
  renderIdentityStep(onPass, overlay) {
    const grid = Utils.el('div', { className: 'auth-user-grid' });
    Store.getUsers().forEach(u => {
      const chip = Utils.el('div', { className: 'auth-user-chip' }, [
        Utils.el('div', { className: 'auth-user-avatar', textContent: u.avatar || '👤' }),
        Utils.el('div', { className: 'auth-user-name', textContent: u.name }),
        Utils.el('div', { className: 'auth-user-role', textContent: u.role || '' }),
      ]);
      chip.addEventListener('click', () => {
        try { localStorage.setItem(this.KEY, '1'); } catch (e) {}
        Store.setCurrentUser(u.id);
        const sel = document.getElementById('currentUserSelect');
        if (sel) sel.value = u.id;
        overlay.remove();
        Utils.showToast(`欢迎，${u.name} 🌸`, 'success');
        if (onPass) onPass();
      });
      grid.appendChild(chip);
    });
    return Utils.el('div', { className: 'auth-step', style: { display: 'none' } }, [
      Utils.el('div', { className: 'auth-title', textContent: '你是谁？' }),
      Utils.el('div', { className: 'auth-sub', textContent: '选择你的身份进入工作台' }),
      grid,
    ]);
  },

  // 成员管理弹窗：可改成员的姓名 / 角色 / 头像（id 不可改，是身份标识）
  showMembersEditor() {
    Modals.close();
    const overlay = Utils.el('div', {
      className: 'modal-overlay',
      onclick: (e) => { if (e.target === overlay) Modals.close(); },
    });
    const modal = Utils.el('div', { className: 'modal modal-wide' });

    modal.appendChild(Utils.el('div', { className: 'modal-header' }, [
      Utils.el('div', { className: 'modal-title', textContent: '✎ 编辑成员' }),
      Utils.el('button', { className: 'modal-close', textContent: '×', onclick: () => Modals.close() }),
    ]));

    const body = Utils.el('div', { className: 'modal-body' });
    body.appendChild(Utils.el('div', {
      className: 'member-edit-hint',
      textContent: '修改姓名 / 角色 / 头像后，侧边栏"个人日程"会立即同步显示。ID 不可改（身份标识）。',
    }));

    const listEl = Utils.el('div', { className: 'member-edit-list' });
    const refresh = () => {
      listEl.innerHTML = '';
      Store.getUsers().forEach(u => {
        const row = Utils.el('div', { className: 'member-edit-row' });
        row.appendChild(Utils.el('div', { className: 'member-edit-id', textContent: u.id }));

        const avatar = Utils.el('input', {
          type: 'text', value: u.avatar || '👤', maxLength: '4',
          className: 'member-edit-avatar', title: '头像（emoji）',
        });
        avatar.oninput = () => Store.updateUser(u.id, { avatar: avatar.value || '👤' });
        row.appendChild(avatar);

        const name = Utils.el('input', {
          type: 'text', value: u.name, maxLength: '20',
          className: 'member-edit-name', title: '姓名',
        });
        name.oninput = () => Store.updateUser(u.id, { name: name.value.trim() || u.name });
        row.appendChild(name);

        const role = Utils.el('input', {
          type: 'text', value: u.role || '', maxLength: '20',
          className: 'member-edit-role', title: '角色',
        });
        role.oninput = () => Store.updateUser(u.id, { role: role.value.trim() || u.role });
        row.appendChild(role);

        const del = Utils.el('button', {
          className: 'btn btn-danger btn-sm member-edit-del',
          textContent: '删除',
          title: '删除该成员（会清空其任务分配）',
        });
        del.onclick = () => {
          if (!window.confirm(`确定删除成员「${u.name}」吗？\n删除后，该成员的任务分配会被清空，且无法撤销。`)) return;
          if (!Store.removeUser(u.id)) { Utils.showToast('至少保留一位成员', 'warning'); return; }
          Utils.showToast(`已删除「${u.name}」`, 'success');
          refresh();
        };
        row.appendChild(del);

        listEl.appendChild(row);
      });
    };
    refresh();
    body.appendChild(listEl);

    // 新增成员按钮
    const addBtn = Utils.el('button', {
      className: 'btn btn-ghost member-edit-add',
      textContent: '＋ 新增成员',
      onclick: () => {
        const u = Store.addUser();
        Utils.showToast(`已新增「${u.name}」，可修改姓名`, 'success');
        refresh();
      },
    });
    body.appendChild(addBtn);

    // 快捷预设：批量把 8 个成员全部填上真名（覆盖式）
    const presetBar = Utils.el('div', { className: 'member-edit-presets' });

    // 「一键全员默认名」按钮 — 把所有 8 个人都填上真名（覆盖当前输入框）
    const allPresetsBtn = Utils.el('button', {
      className: 'btn btn-primary member-edit-preset-btn',
      style: { width: '100%', marginBottom: '12px', height: '34px', fontWeight: 600 },
      textContent: '✨ 一键填好全员默认真名（覆盖）',
      onclick: () => {
        const allPresets = [
          { id: 'u1', name: '小福馨', avatar: '🌸', role: '负责人' },
          { id: 'u2', name: 'Echo', avatar: '🦋', role: '成员' },
          { id: 'u3', name: 'Annie', avatar: '🌷', role: '成员' },
          { id: 'u4', name: '小张', avatar: '🌿', role: '成员' },
          { id: 'u5', name: '小林', avatar: '🎬', role: '外部协作' },
          { id: 'u6', name: '阿伟', avatar: '🎥', role: '外部协作' },
          { id: 'u7', name: '小王', avatar: '📷', role: '外部协作' },
          { id: 'u8', name: '导演', avatar: '🎞️', role: '合作方' },
        ];
        allPresets.forEach(p => Store.updateUser(p.id, p));
        Utils.showToast('全员名字已批量填好', 'success');
        refresh();
      },
    });
    presetBar.appendChild(allPresetsBtn);

    // 单成员预设按钮
    [
      { id: 'u1', name: '小福馨', avatar: '🌸', role: '负责人' },
      { id: 'u2', name: 'Echo', avatar: '🦋', role: '成员' },
      { id: 'u3', name: 'Annie', avatar: '🌷', role: '成员' },
    ].forEach(p => {
      presetBar.appendChild(Utils.el('button', {
        className: 'btn btn-ghost member-edit-preset-btn',
        textContent: `${p.id}→「${p.name}」`,
        onclick: () => {
          Store.updateUser(p.id, { name: p.name, avatar: p.avatar, role: p.role });
          Utils.showToast(`${p.id} → ${p.name}`, 'success');
          refresh();
        },
      }));
    });
    body.appendChild(presetBar);

    modal.appendChild(body);

    const footer = Utils.el('div', { className: 'modal-footer' });
    footer.appendChild(Utils.el('button', {
      className: 'btn btn-primary',
      textContent: '完成',
      onclick: () => {
        Store.save();
        Modals.close();
        Views.render();
        Utils.showToast('成员信息已更新', 'success');
      },
    }));
    modal.appendChild(footer);

    overlay.appendChild(modal);
    document.getElementById('modalContainer').appendChild(overlay);
  },
};

const App = {
  init() {
    Store.load();
    // 提前加载「日程（小时）」数据，使其纳入云端同步（小福馨与 Echo 共享）
    if (typeof HourlySchedule !== 'undefined') HourlySchedule.load();

    // 侧边栏导航
    document.querySelectorAll('.nav-item').forEach(item => {
      item.addEventListener('click', () => {
        document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
        item.classList.add('active');
        Views.currentView = item.dataset.view;
        Views.statusFilter = 'all';
        // 回到总览时，如果当前 tab 是日程窗口，要切回第一个项目 tab，否则 renderContent 会再跳回 hourly
        if (Views.currentView === 'schedule' && Views.currentTab.startsWith('window:')) {
          Views.currentTab = Store.getProjects()[0] ? Store.getProjects()[0].id : 'p1';
        }
        Views.render();
      });
    });

    // 用户切换
    document.getElementById('currentUserSelect').addEventListener('change', (e) => {
      Store.setCurrentUser(e.target.value);
      const user = Store.getCurrentUser();
      Utils.showToast(`已切换到 ${user.name}`, 'info');
    });

    // 新建剧集
    document.getElementById('addEpisodeBtn').addEventListener('click', () => {
      Modals.showEpisodeEditor();
    });

    // 云端数据库设置（开源版：连接自己的 Supabase）
    const cloudConfigBtn = document.getElementById('cloudConfigBtn');
    if (cloudConfigBtn) {
      cloudConfigBtn.addEventListener('click', () => Modals.showCloudConfig());
    }

    // 成员编辑（sidebar 底部按钮）
    const membersEditBtn = document.getElementById('membersEditBtn');
    if (membersEditBtn) {
      membersEditBtn.addEventListener('click', () => AuthGate.showMembersEditor());
    }

    // v3.8.16：生成「登录链接」——清理缓存后点收藏链接即可直接进，无需再输口令
    const loginLinkBtn = document.getElementById('loginLinkBtn');
    if (loginLinkBtn) {
      loginLinkBtn.addEventListener('click', () => {
        const link = AuthGate.buildLoginLink();
        if (!link) { Utils.showToast('还没记住邀请码，请先输入一次', 'warning'); return; }
        const done = () => Utils.showToast('登录链接已复制，收藏它即可免输邀请码', 'success');
        const fail = () => Utils.showToast('复制失败，请手动复制：' + link, 'warning');
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(link).then(done, fail);
        } else fail();
      });
    }

    // 项目编辑（sidebar「工作任务」标题旁的 ✏️ 按钮）
    const editProjectsBtn = document.getElementById('editProjectsBtn');
    if (editProjectsBtn) {
      editProjectsBtn.addEventListener('click', () => Modals.showProjectsEditor());
    }

    // 回到今天
    document.getElementById('todayBtn').addEventListener('click', () => {
      Views.calendarDate = new Date();
      Views.currentView = 'schedule';
      document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
      document.querySelector('.nav-item[data-view="schedule"]').classList.add('active');
      Views.render();
      Utils.showToast('已回到今天', 'info');
    });

    // 移动端汉堡菜单：点击打开抽屉
    const menuToggle = document.getElementById('menuToggle');
    const sidebar = document.getElementById('sidebar');
    const sidebarOverlay = document.getElementById('sidebarOverlay');
    if (menuToggle && sidebar && sidebarOverlay) {
      const openSidebar = () => { sidebar.classList.add('open'); sidebarOverlay.classList.add('show'); };
      const closeSidebar = () => { sidebar.classList.remove('open'); sidebarOverlay.classList.remove('show'); };
      menuToggle.addEventListener('click', () => {
        if (sidebar.classList.contains('open')) closeSidebar(); else openSidebar();
      });
      sidebarOverlay.addEventListener('click', closeSidebar);
      // 点击抽屉内的导航项 / 项目筛选后自动关抽屉（移动端体验）
      sidebar.addEventListener('click', (e) => {
        const t = e.target.closest('.nav-item, .project-filter, .calendar-filter, #currentUserSelect');
        if (t) setTimeout(closeSidebar, 200);
      });
      // 窗口变宽到桌面端时强制关抽屉（避免 layout 切回桌面时残留 .open 类）
      window.addEventListener('resize', () => {
        if (window.innerWidth > 768) closeSidebar();
      });
      // ESC 关闭抽屉
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && sidebar.classList.contains('open')) closeSidebar();
      });
    }

    // 初始渲染（登录门通过前被遮罩盖住，不暴露数据）
    Views.render();

    // 口令通过后才启动云端同步与欢迎提示
    const startAfterLogin = () => {
      CloudSync.init(() => {
        Views.render();
        const sel = document.getElementById('currentUserSelect');
        if (sel && Store.data.currentUser) sel.value = Store.data.currentUser;
      });

      setTimeout(() => {
        const conflicts = Conflict.detectAll();
        if (conflicts.length > 0) {
          Utils.showToast(`检测到 ${conflicts.length} 处日程冲突，请查看`, 'warning');
        }
      }, 500);
    };

    // v3.8.15：三重判断 ——
    // ① 已登录过 → 直接进
    // ② 没登录但本机记住过正确口令 → 静默校验后自动进入，不用再手输
    // ③ 都没有 → 才弹输入框
    const trySilent = async () => {
      // localStorage / cookie 没记住时，再翻 IndexedDB 兜底
      let saved = AuthGate.rememberedCode();
      if (!saved) saved = await AuthGate._dbGet('code');
      // 最后看 URL 上有没有带口令（收藏的登录链接）
      if (!saved) saved = AuthGate.codeFromUrl();
      if (!saved) return false;
      const ok = await AuthGate.verifyUnique(saved);
      if (!ok) return false;
      CloudSync.setTeamCode(saved);
      AuthGate.remember(saved);   // 顺手把三处存储重新补齐
      return true;
    };

    if (AuthGate.passed()) {
      startAfterLogin();
    } else {
      trySilent().then(ok => {
        if (ok) { startAfterLogin(); }
        else { AuthGate.show(startAfterLogin); }
      }).catch(() => AuthGate.show(startAfterLogin));
    }
  },
};
/* ============================================
   日程（小时）模块（HourlySchedule）
   - v3.7.0 起改为「按窗口渲染」：mount(win) 接受一个 scheduleWindow
   - 每个窗口绑定一个 assignedUserId，容器和已排任务均按 ownerUserId 过滤
   - 容器若未配置 ownerUserId，则根据源任务的 assignees 自动继承到对应窗口
   - 入口视图：Views.currentView = 'hourly' + currentTab = 'window:xxx'
   ============================================ */
const HourlySchedule = {
  STORAGE_KEY: 'xfx_hourly_v1',
  HOUR_START: 8,
  HOUR_END: 23, // 时间线最末小时格（含 23 这一行 → 对应 23:00–24:00）
  EOD_HOUR: 19, // 下班参考时间；19–24 点仍允许排任务
  END_MAX: 24, // 弹窗 endHour 选项上限（含 24:00）
  /* v3.8.3：周视图色块按「剧集」分配（同项目不同剧集不同色；同一剧集永远同色）。
     紫 #A998C9 保留给独立任务，不进剧集调色板；超过 6 个剧集时按剧集名散列复用颜色 */
  EPISODE_PALETTE: ['#88B4D4', '#E8A87C', '#7EC4A8', '#E5C088', '#E8929F', '#6FB3B8'],

  state: null,
  _root: null,
  _window: null,            // 当前激活的 scheduleWindow 对象
  _dragContainerId: null,

  /* ---------- 数据持久化 ---------- */
  load() {
    try {
      const raw = localStorage.getItem(this.STORAGE_KEY);
      if (raw) { this.state = JSON.parse(raw); }
      else this.state = this.defaultState();
    } catch (e) { this.state = this.defaultState(); }
    if (!this.state.viewMode) this.state.viewMode = 'day';
  },
  save() {
    try { localStorage.setItem(this.STORAGE_KEY, JSON.stringify(this.state)); }
    catch (e) { console.error('HourlySchedule save error:', e); }
    if (typeof CloudSync !== 'undefined') CloudSync.push();
  },
  defaultState() {
    return {
      viewDate: '2026-08-30',
      viewMode: 'day',
      episodeColors: {},
      containers: [
        { id: 'c1', name: '小福馨IP-部署项目-定选题', projectDeadline: '2026-08-31', totalHours: 10, status: 'partial', ownerUserId: 'u1', splitHours: [{ date: '2026-08-30', hours: [10, 11, 12] }] },
        { id: 'c2', name: '小福馨IP-部署项目-写脚本', projectDeadline: '2026-09-02', totalHours: 8, status: 'pending', ownerUserId: 'u1', splitHours: [] },
        { id: 'c3', name: '孵化博主-账号A-改稿', projectDeadline: '2026-09-01', totalHours: 3, status: 'pending', ownerUserId: 'u2', splitHours: [] },
      ],
      scheduledTasks: [
        { id: 't1', containerId: null, name: '小福馨临时会议', projectDeadline: null, date: '2026-08-30', startHour: 10, endHour: 12, status: 'todo', isIndependent: true, ownerUserId: 'u1' },
        { id: 't2', containerId: null, name: 'Echo 突发：紧急改稿', projectDeadline: null, date: '2026-08-30', startHour: 14, endHour: 16, status: 'todo', isIndependent: true, ownerUserId: 'u2' },
        { id: 't3', containerId: 'c1', name: '定选题', projectDeadline: '2026-08-31', date: '2026-08-30', startHour: 10, endHour: 13, status: 'todo', isIndependent: false, ownerUserId: 'u1' },
      ],
    };
  },
  reset() { localStorage.removeItem(this.STORAGE_KEY); this.state = this.defaultState(); },

  /* ---------- 工具函数 ---------- */
  uid() { return 'hy_' + Math.random().toString(36).slice(2, 9) + Date.now().toString(36); },
  fmt(d) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  },
  parseDate(s) { return new Date(s + 'T00:00:00'); },
  addDays(s, n) { const d = this.parseDate(s); d.setDate(d.getDate() + n); return this.fmt(d); },
  dateLabel(s) {
    const d = this.parseDate(s);
    const w = ['日','一','二','三','四','五','六'][d.getDay()];
    return `${d.getMonth() + 1}月${d.getDate()}日 周${w}`;
  },
  dateLabelShort(s) {
    const d = this.parseDate(s);
    return `${d.getMonth() + 1}月${d.getDate()}日`;
  },
  daysUntil(s) {
    const a = this.parseDate(this.fmt(new Date())), b = this.parseDate(s);
    return Math.round((b - a) / 86400000);
  },
  escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, m => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' })[m]);
  },

  /* v3.9.2：删除已排任务并把它占用的工时还给容器。
     工时未占满时容器会自动回到待拆解列表，不需要手工恢复。 */
  removeScheduledTask(id) {
    const t = this.state.scheduledTasks.find(x => x.id === id);
    if (!t) return false;
    this.state.scheduledTasks = this.state.scheduledTasks.filter(x => x.id !== id);
    if (t.containerId && t.date && t.startHour != null) {
      const c = this.state.containers.find(x => x.id === t.containerId);
      if (c) {
        const entry = c.splitHours.find(s => s.date === t.date);
        if (entry) {
          entry.hours = entry.hours.filter(h => h < t.startHour || h >= t.endHour);
          if (entry.hours.length === 0) c.splitHours = c.splitHours.filter(s => s !== entry);
        }
      }
    }
    this.refreshStatuses(); this.save();
    return true;
  },

  /* ---------- v3.9.2：名称联动 ----------
     容器名是「项目名-剧集名-任务名」拼出来的死字符串，
     所以在项目层改了项目名/剧集名/任务名之后，这里的名字不会跟着变。
     解法：容器记着来源任务 sourceTaskId，每次渲染前按当前数据重算一次。
     有变化才写盘，避免每次渲染都触发云推送。 */
  containerNameOf(c) {
    if (!c) return '';
    if (!c.sourceTaskId || typeof Store === 'undefined' || !Store.data) return c.name || '';
    const t = Store.getTask(c.sourceTaskId);
    if (!t) return c.name || '';
    const proj = Store.getProject(t.projectId);
    const ep = Store.getEpisode(t.episodeId);
    const projName = proj ? proj.name : (t.projectId || '');
    const epName = ep ? ep.name : '';
    return epName ? `${projName}-${epName}-${t.name}` : `${projName}-${t.name}`;
  },
  syncNames() {
    if (!this.state || typeof Store === 'undefined' || !Store.data) return false;
    let changed = false;
    this.state.containers.forEach(c => {
      const nm = this.containerNameOf(c);
      if (nm && nm !== c.name) { c.name = nm; changed = true; }
    });
    this.state.scheduledTasks.forEach(st => {
      if (st.isIndependent) return;   // 独立任务没有来源，名字由用户自定
      const srcId = st.sourceTaskId
        || (st.containerId && (this.state.containers.find(c => c.id === st.containerId) || {}).sourceTaskId);
      if (!srcId) return;
      const t = Store.getTask(srcId);
      if (t && t.name && st.name !== t.name) { st.name = t.name; changed = true; }
      if (!st.sourceTaskId && srcId) st.sourceTaskId = srcId;
    });
    if (changed) this.save();
    return changed;
  },

  /* ---------- 派生 ---------- */
  containerSplits(c) { return (c.splitHours || []).reduce((s, x) => s + x.hours.length, 0); },
  containerRemaining(c) { return Math.max(0, c.totalHours - this.containerSplits(c)); },
  // v3.9.2：工期已拆完（拆解时长 >= 总工期）——排完就该从待拆解区撤下去
  isSplitDone(c) { return c.totalHours > 0 && this.containerSplits(c) >= c.totalHours; },
  // 来源任务是否已在项目层标记为完成（旧容器无 sourceTaskId 时返回 false）
  isSourceDone(c) {
    if (!c.sourceTaskId || typeof Store === 'undefined' || !Store.data) return false;
    const task = Store.getTask(c.sourceTaskId);
    return !!(task && task.status === 'done');
  },
  // v3.10.1：剧集在总览里被标记为「已完成」→ 整个剧集（含其下所有任务）都不必再拆解/导入
  // 判定口径与总览「🏆 已完成剧集」一致：status === 'done'；兼容 progress 为 100 或「已完成」文案
  isEpisodeDone(ep) {
    if (!ep) return false;
    if (ep.status === 'done' || ep.status === '已完成') return true;
    const p = ep.progress;
    if (p === 'done' || p === '已完成') return true;
    return Number(p) >= 100;
  },
  // v3.10.1：容器的来源剧集已完结 → 即使个别任务状态没同步，也不该再出现在待拆解区
  isSourceEpisodeDone(c) {
    if (!c.sourceTaskId || typeof Store === 'undefined' || !Store.data) return false;
    const task = Store.getTask(c.sourceTaskId);
    if (!task) return false;
    const ep = Store.getEpisode(task.episodeId);
    return this.isEpisodeDone(ep);
  },
  // 当前窗口绑定的用户 id；旧数据未配置 ownerUserId 的容器根据 sourceTask 的 assignees 推断
  _currentUserId() {
    if (this._window && this._window.assignedUserId) return this._window.assignedUserId;
    return (Store && Store.data && Store.data.currentUser) || '';
  },
  // 「未分配人」容器在这里直接不显示
  _passesOwner(c) {
    const cur = this._currentUserId();
    if (!cur) return false;
    if (c.ownerUserId) return c.ownerUserId === cur;
    // 旧容器没 ownerUserId 时：根据 sourceTask 的 assignees 推断
    if (c.sourceTaskId && typeof Store !== 'undefined') {
      const t = Store.getTask(c.sourceTaskId);
      if (t) return Store.getTaskAssigneeIds(t).includes(cur);
    }
    return false;
  },
  _passesOwnerTask(t) {
    const cur = this._currentUserId();
    if (!cur) return false;
    if (t.ownerUserId) return t.ownerUserId === cur;
    // 兼容：旧已排任务属于独立任务时，回到其所属容器判断
    if (t.containerId) {
      const c = this.state.containers.find(x => x.id === t.containerId);
      if (c && c.ownerUserId) return c.ownerUserId === cur;
      if (c && c.sourceTaskId && typeof Store !== 'undefined') {
        const task = Store.getTask(c.sourceTaskId);
        if (task) return Store.getTaskAssigneeIds(task).includes(cur);
      }
    }
    return false;
  },
  // 待拆解池中可见的容器：
  // ① 来源任务在项目层已完成 → 不用再拆
  // ② v3.10.1：来源剧集在总览已标记完成 → 整个剧集都不用再拆（即使个别任务状态未同步）
  // ③ v3.9.2：工期已拆完（累计小时 >= 总工期）→ 排完自动撤下，不必手动删除
  // ④ 不属于本窗口成员 → 归别人的日程
  visibleContainers() {
    return this.state.containers.filter(c =>
      !this.isSourceDone(c) && !this.isSourceEpisodeDone(c) && !this.isSplitDone(c) && this._passesOwner(c));
  },
  // 已完成/已完结相关的隐藏原因（用于空态说明，避免重复计数）
  isDoneHidden(c) { return this.isSourceDone(c) || this.isSourceEpisodeDone(c); },
  refreshStatuses() {
    this.state.containers.forEach(c => {
      const split = this.containerSplits(c);
      if (split === 0) c.status = 'pending';
      else if (split >= c.totalHours) c.status = 'split';
      else c.status = 'partial';
    });
  },
  groupKey(name) {
    if (name.startsWith('小福馨IP')) return '小福馨 IP';
    if (name.startsWith('孵化博主')) return '孵化博主';
    if (name.startsWith('写书') || name.startsWith('书籍')) return '写书';
    return '其他';
  },
  colorKey(name) {
    if (name.startsWith('小福馨IP')) return '1';
    if (name.startsWith('孵化博主')) return '3';
    if (name.startsWith('写书') || name.startsWith('书籍')) return '2';
    return '1';
  },

  /* ---------- v3.9.2：按「项目身份」而不是「名字前缀」识别归属 ----------
     原来的 groupKey/colorKey 靠容器名前缀硬判断，项目一改名就掉进「其他」分组、
     配色也会串。这里优先从来源任务反查真实项目 id，再动态取当前项目名与配色。
     没有 sourceTaskId 的老容器仍走原来的前缀兜底，行为不变。 */
  projectIdOf(c) {
    if (!c || !c.sourceTaskId || typeof Store === 'undefined' || !Store.data) return '';
    const t = Store.getTask(c.sourceTaskId);
    return t ? (t.projectId || '') : '';
  },
  groupLabelOf(gid) {
    if (gid && gid[0] !== '_' && typeof Store !== 'undefined' && Store.data) {
      const p = Store.getProject(gid);
      if (p && p.name) return p.name;
    }
    return String(gid || '').replace(/^_/, '') || '其他';
  },
  groupIdOf(c) {
    const pid = this.projectIdOf(c);
    return pid ? pid : '_' + this.groupKey(c.name);
  },
  colorKeyOf(c) {
    const pid = this.projectIdOf(c);
    if (pid) {
      const idx = this._projectOrder().indexOf(pid);
      if (idx >= 0) return String((idx % 3) + 1);
    }
    return this.colorKey(c.name);
  },
  // 分组顺序：跟随 projects 的真实顺序，未知项目排最后
  _projectOrder() {
    try { return (Store.data.projects || []).map(p => p.id); } catch (e) { return []; }
  },
  /* 周视图任务块的项目标识：容器名「项目名-剧集名-任务名」→ 项目名 + 剧集名 + 剧集专属色；
     两段式容器（无剧集）只显示项目名；独立任务无归属（v3.8.3：色块按剧集分配） */
  _projAndEpisode(containerName, container) {
    const parts = containerName.split('-').map(s => s.trim()).filter(Boolean);
    const projName = container
      ? this.groupLabelOf(this.groupIdOf(container))
      : this.groupKey(containerName).replace(' ', '');
    const epName = parts.length >= 3 ? parts[1] : '';
    return { projName, epName, label: epName ? `${projName} · ${epName}` : projName };
  },
  _episodeColorOf(label) {
    const map = this.state.episodeColors || {};
    if (map[label]) return map[label];
    let h = 0; for (const ch of label) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    return this.EPISODE_PALETTE[h % this.EPISODE_PALETTE.length];
  },
  _ensureEpisodeColors() {
    const map = this.state.episodeColors = this.state.episodeColors || {};
    const used = new Set(Object.values(map));
    let changed = false;
    for (const c of this.state.containers) {
      const label = this._projAndEpisode(c.name, c).label;
      if (!label || map[label]) continue;
      let color = this.EPISODE_PALETTE.find(col => !used.has(col));
      if (!color) { // 剧集数超过调色板：按剧集名散列稳定复用
        let h = 0; for (const ch of label) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
        color = this.EPISODE_PALETTE[h % this.EPISODE_PALETTE.length];
      }
      map[label] = color; used.add(color); changed = true;
    }
    if (changed) { try { localStorage.setItem(this.STORAGE_KEY, JSON.stringify(this.state)); } catch (e) {} }
  },
  _taskProjectLabel(t) {
    if (t.isIndependent || !t.containerId) return { label: '独立', color: 'indep' };
    const c = this.state.containers.find(x => x.id === t.containerId);
    if (!c) return { label: '独立', color: 'indep' };
    const label = this._projAndEpisode(c.name, c).label;
    return { label, color: this._episodeColorOf(label) };
  },
  calcConflicts(date) {
    const tasks = this.state.scheduledTasks.filter(t => t.date === date);
    const ids = new Set();
    for (let i = 0; i < tasks.length; i++) {
      for (let j = i + 1; j < tasks.length; j++) {
        const A = tasks[i], B = tasks[j];
        if (A.endHour <= B.startHour || B.endHour <= A.startHour) continue;
        if (Math.min(A.endHour, B.endHour) - Math.max(A.startHour, B.startHour) > 0) {
          ids.add(A.id); ids.add(B.id);
        }
      }
    }
    return ids;
  },
  calcWarnings() {
    const out = [];
    this.visibleContainers().forEach(c => {
      if (!c.projectDeadline) return;
      const tasks = this.state.scheduledTasks.filter(t => t.containerId === c.id);
      if (tasks.length === 0) {
        if (this.daysUntil(c.projectDeadline) <= 0) out.push({ container: c, reason: '未排任何时段，截止日临近' });
        return;
      }
      const latest = tasks.reduce((m, t) => Math.max(m, this.parseDate(t.date).getTime()), 0);
      const lastDate = this.fmt(new Date(latest));
      if (lastDate > c.projectDeadline) out.push({ container: c, lastDate });
    });
    return out;
  },

  /* ---------- 渲染入口 ---------- */
  mount(win) {
    if (!this.state) this.load();
    this._window = win;
    this.refreshStatuses();
    const winUser = win && win.assignedUserId ? Store.getUser(win.assignedUserId) : null;
    const winName = (win && win.name) || '日程';
    const winIcon = (win && win.icon) || '📅';
    const winUserName = (winUser && winUser.name) || '未指定';
    const winAvatar = (winUser && winUser.avatar) || winIcon;
    const root = document.createElement('div');
    root.className = 'xfx-hy-root xfx-hy-view';
    root.innerHTML = `
      <div class="xfx-hy-alert" id="xfxHyAlert" hidden>
        <span class="xfx-hy-alert-ic">⚠️</span>
        <span id="xfxHyAlertText"></span>
        <span class="xfx-hy-alert-detail" id="xfxHyAlertDetail"></span>
      </div>
      <header class="xfx-hy-top">
        <div class="xfx-hy-top-brand">
          <div class="xfx-hy-top-mark">${winAvatar}</div>
          <div>
            <div class="xfx-hy-top-title">${this.escapeHtml(winName)}</div>
            <div class="xfx-hy-top-sub">${this.escapeHtml(winUserName)} · 小时级日程管理</div>
          </div>
        </div>
        <div class="xfx-hy-spacer"></div>
        <div class="xfx-hy-date-nav">
          <div class="xfx-hy-view-toggle" id="xfxHyViewToggle" title="切换日 / 周视图">
            <button data-mode="day">日</button>
            <button data-mode="week">周</button>
          </div>
          <button id="xfxHyPrevDay" title="前一天">‹</button>
          <div class="xfx-hy-date-label" id="xfxHyDateLabel"></div>
          <button id="xfxHyNextDay" title="后一天">›</button>
          <button id="xfxHyToday" title="回到今天" style="margin-left:4px">📍 今天</button>
        </div>
        <div class="xfx-hy-actions">
          <button class="xfx-hy-btn xfx-hy-btn-ghost" id="xfxHyAddBtn">+ 添加任务</button>
          <button class="xfx-hy-btn xfx-hy-btn-primary" id="xfxHyEodBtn">🌙 下班确认</button>
        </div>
      </header>
      <main class="xfx-hy-main">
        <aside class="xfx-hy-containers">
          <div class="xfx-hy-containers-head">
            <h3>待拆解任务容器</h3>
            <button class="xfx-hy-btn xfx-hy-btn-import" id="xfxHyImportBtn" title="从项目层任务导入新容器">+ 从项目层导入</button>
          </div>
          <div id="xfxHyGroups"></div>
        </aside>
        <section class="xfx-hy-tl-area">
          <div class="xfx-hy-tl-head">
            <div>
              <div class="xfx-hy-tl-day" id="xfxHyDayTitle"></div>
              <div class="xfx-hy-tl-meta" id="xfxHyDayMeta"></div>
            </div>
            <div class="xfx-hy-tl-stat" id="xfxHyStat"></div>
          </div>
          <div class="xfx-hy-tl-wrap" id="xfxHyTlWrap">
            <div class="xfx-hy-tl-grid" id="xfxHyTlGrid"></div>
          </div>
        </section>
      </main>
    `;
    this._root = root;
    this._renderAll();
    this._bindEvents();
    return root;
  },

  // v3.9.2：渲染前先把容器/任务名与项目层校准，再算配色，否则改名后碎片 key 会串
  _renderAll() { this.syncNames(); this._syncViewToggle(); this._renderContainers(); this._renderTimeline(); this._renderAlert(); },

  _syncViewToggle() {
    if (!this._root) return;
    this._root.querySelectorAll('#xfxHyViewToggle button').forEach(b => {
      b.classList.toggle('on', b.dataset.mode === (this.state.viewMode || 'day'));
    });
  },

  _renderContainers() {
    if (!this._root) return;
    const root = this._root.querySelector('#xfxHyGroups');
    const groups = {};
    const visible = this.visibleContainers();
    // v3.10.1：来源任务已完成 或 来源剧集已在总览标记完成，都算「已完成」这一类
    const hiddenDone = this.state.containers.filter(c => this.isDoneHidden(c)).length;
    // v3.9.2：已拆完自动隐藏的数量（已排除已完成的那部分，避免重复计数）
    const hiddenSplit = this.state.containers.filter(c => !this.isDoneHidden(c) && this.isSplitDone(c)).length;
    const hiddenOwner = this.state.containers.filter(c => !this.isDoneHidden(c) && !this.isSplitDone(c) && !this._passesOwner(c)).length;
    const hiddenTotal = this.state.containers.length - visible.length;
    visible.forEach(c => {
      const k = this.groupIdOf(c);
      (groups[k] = groups[k] || []).push(c);
    });
    // 顺序：先按 projects 真实次序，兜底再补上「其他」等前缀分组
    const order = this._projectOrder().concat(
      Object.keys(groups).filter(k => k[0] === '_')
    );
    const html = order.filter(g => groups[g] && groups[g].length).map(g => {
      const items = groups[g];
      const label = this.groupLabelOf(g);
      return `
        <div class="xfx-hy-group" data-group="${this.escapeHtml(g)}">
          <div class="xfx-hy-group-head" onclick="HourlySchedule.toggleGroup('${this.escapeHtml(g)}')">
            <span class="xfx-hy-chevron">▼</span>
            <span class="xfx-hy-group-title">${this.escapeHtml(label)}</span>
            <span class="xfx-hy-group-count">${items.length}</span>
          </div>
          <div class="xfx-hy-group-body">${items.map(c => this._containerCard(c)).join('')}</div>
        </div>`;
    }).join('');
    // 把「为什么列表是空的」说清楚，避免让人以为数据丢了
    const reasons = [];
    if (hiddenSplit > 0) reasons.push(`${hiddenSplit} 个容器已拆完工时`);
    if (hiddenDone > 0) reasons.push(`${hiddenDone} 个容器因项目层任务或剧集已完成`);
    if (hiddenOwner > 0) reasons.push(`${hiddenOwner} 个容器未分配到本窗口`);
    const emptyTip = reasons.length
      ? `${reasons.join('、')}，已自动移出待拆解列表`
      : '请确认项目层任务已分配到本窗口成员';
    root.innerHTML = html
      || (hiddenTotal > 0
        ? `<div class="xfx-hy-empty-tip">暂无待拆解任务<div class="xfx-hy-empty-sub">${this.escapeHtml(emptyTip)}</div></div>`
        : '<div class="xfx-hy-empty-tip">暂无待拆解任务</div>');
  },

  toggleGroup(g) {
    const el = this._root && this._root.querySelector(`.xfx-hy-group[data-group="${g}"]`);
    if (el) el.classList.toggle('collapsed');
  },

  _containerCard(c) {
    const split = this.containerSplits(c);
    const remain = this.containerRemaining(c);
    const days = this.daysUntil(c.projectDeadline);
    const overdue = days < 0;
    const progress = Math.min(100, (split / c.totalHours) * 100);
    const color = this.colorKeyOf(c);
    const statusMark = { pending: '待拆解', partial: '拆解中', split: '已排完' }[c.status];
    const deadlineLabel = overdue ? `⚠️ 逾期 ${-days} 天` : `${days} 天后截止`;

    return `
      <div class="xfx-hy-c" data-color="${color}" data-status="${c.status}"
           draggable="true"
           ondragstart="HourlySchedule.onContainerDragStart(event, '${c.id}')"
           ondragend="HourlySchedule.onContainerDragEnd(event)">
        <div class="xfx-hy-c-stripe"></div>
        <div class="xfx-hy-c-status">${statusMark}</div>
        <div class="xfx-hy-c-name">${this.escapeHtml(c.name)}</div>
        <div class="xfx-hy-c-meta">
          <span class="xfx-hy-pill">📅 ${this.dateLabelShort(c.projectDeadline)}</span>
          <span class="xfx-hy-pill" ${overdue ? 'style="color:var(--xfx-conflict)"' : ''}>${deadlineLabel}</span>
        </div>
        <div class="xfx-hy-c-progress"><div class="xfx-hy-bar" style="width:${progress}%"></div></div>
        <div class="xfx-hy-c-meta" style="margin-top:-4px">
          <span class="xfx-hy-pill">⏱ ${split} / ${c.totalHours} h</span>
          <span class="xfx-hy-pill" style="color:${remain === 0 ? 'var(--xfx-accent)' : 'var(--xfx-text-2)'}">剩 ${remain} h</span>
        </div>
        <div class="xfx-hy-c-actions">
          <button class="xfx-hy-btn xfx-hy-btn-ghost" onclick="HourlySchedule.openSplitModal('${c.id}')">拆解为小时</button>
          <button class="xfx-hy-btn xfx-hy-btn-ghost xfx-hy-btn-remove" title="从待拆解列表移除" onclick="HourlySchedule.openContainerDeleteModal('${c.id}')">🗑 移除</button>
        </div>
      </div>`;
  },

  _renderTimeline() {
    if (!this._root) return;
    if ((this.state.viewMode || 'day') === 'week') { this._renderWeekTimeline(); return; }
    const grid = this._root.querySelector('#xfxHyTlGrid');
    const date = this.state.viewDate;
    const tasks = this.state.scheduledTasks.filter(t => t.date === date && this._passesOwnerTask(t));
    const conflicts = this.calcConflicts(date);
    const rows = [];
    // 正常时段 10-18
    for (let h = this.HOUR_START; h < this.EOD_HOUR; h++) {
      rows.push(`
        <div class="xfx-hy-hour-row">
          <div class="xfx-hy-hour-label">${String(h).padStart(2,'0')}:00</div>
          <div class="xfx-hy-hour-cell" data-hour="${h}"
               ondragover="HourlySchedule.onHourDragOver(event)" ondragleave="HourlySchedule.onHourDragLeave(event)"
               ondrop="HourlySchedule.onHourDrop(event, ${h})"></div>
        </div>`);
    }
    // 下班参考线（仅视觉提示，不再拦截任务）
    rows.push(`<div class="xfx-hy-eod"><span class="xfx-hy-pill-eod">🌙 ${this.EOD_HOUR}:00 下班参考 · 仍可加班排任务</span></div>`);
    // 加班时段 EOD_HOUR – HOUR_END
    for (let h = this.EOD_HOUR; h <= this.HOUR_END; h++) {
      rows.push(`
        <div class="xfx-hy-hour-row xfx-hy-hour-row-eod">
          <div class="xfx-hy-hour-label">${String(h).padStart(2,'0')}:00</div>
          <div class="xfx-hy-hour-cell xfx-hy-hour-cell-eod" data-hour="${h}"
               ondragover="HourlySchedule.onHourDragOver(event)" ondragleave="HourlySchedule.onHourDragLeave(event)"
               ondrop="HourlySchedule.onHourDrop(event, ${h})"></div>
        </div>`);
    }

    const blocks = tasks.map(t => {
      // top = grid padding-top (12px) + (startHour offset * hour height) + 4px visual gap
      const top = 12 + (t.startHour - this.HOUR_START) * 56 + 4;
      const height = (t.endHour - t.startHour) * 56 - 8;  // 4px gap top + 4px gap bottom
      const cls = ['xfx-hy-tb'];
      if (t.isIndependent) cls.push('xfx-hy-tb-indep');
      if (t.status === 'done') cls.push('xfx-hy-tb-done');
      if (conflicts.has(t.id)) cls.push('xfx-hy-tb-conflict');
      return `
        <div class="${cls.join(' ')}"
             style="top:${top}px; height:${height}px"
             onclick="HourlySchedule.onTaskClick(event, '${t.id}')"
             title="点击编辑 · ${this.escapeHtml(t.name)}">
          <div class="xfx-hy-tb-name">${this.escapeHtml(t.name)}</div>
          <div class="xfx-hy-tb-time">${String(t.startHour).padStart(2,'0')}:00 — ${String(t.endHour).padStart(2,'0')}:00${t.isIndependent ? ' · 独立' : ''}</div>
        </div>`;
    }).join('');
    grid.innerHTML = rows.join('') + blocks;

    const d = this.parseDate(date);
    this._root.querySelector('#xfxHyDayTitle').textContent = this.dateLabelShort(date);
    this._root.querySelector('#xfxHyDayMeta').textContent = `${['日','一','二','三','四','五','六'][d.getDay()]} · ${d.getFullYear()}`;
    this._root.querySelector('#xfxHyDateLabel').textContent = this.dateLabel(date);
    const total = tasks.reduce((s, t) => s + (t.endHour - t.startHour), 0);
    this._root.querySelector('#xfxHyStat').textContent = tasks.length
      ? `${tasks.length} 个任务 · 共 ${total} 小时${conflicts.size ? ' · ' + conflicts.size + ' 个冲突' : ''}`
      : '今日尚无任务';
  },

  /* ---------- 周视图渲染 ---------- */
  _renderWeekTimeline() {
    if (!this._root) return;
    this._ensureEpisodeColors(); // v3.8.3：剧集色映射（新剧集自动分配未占用的颜色并持久化）
    const grid = this._root.querySelector('#xfxHyTlGrid');
    const date = this.state.viewDate;
    const d = this.parseDate(date);
    const dow = (d.getDay() + 6) % 7; // 周一 = 0
    const weekStart = this.addDays(date, -dow);
    const days = Array.from({ length: 7 }, (_, i) => this.addDays(weekStart, i));
    const today = this.fmt(new Date());
    const wk = ['一', '二', '三', '四', '五', '六', '日'];
    const H = 56; // 与日视图保持一致的小时行高

    let total = 0, cnt = 0;
    const conflictIds = new Set();

    const headCells = days.map(ds => {
      const dd = this.parseDate(ds);
      return `<div class="xfx-hy-wk-day ${ds === today ? 'is-today' : ''}">
        <span class="xfx-hy-wk-dow">周${wk[(dd.getDay() + 6) % 7]}</span>
        <span class="xfx-hy-wk-date">${dd.getMonth() + 1}/${dd.getDate()}</span>
      </div>`;
    }).join('');

    const labels = Array.from({ length: this.HOUR_END - this.HOUR_START + 1 }, (_, i) =>
      `<div>${String(this.HOUR_START + i).padStart(2, '0')}:00</div>`).join('');

    const cols = days.map(ds => {
      const tasks = this.state.scheduledTasks.filter(t => t.date === ds && this._passesOwnerTask(t));
      const conflicts = this.calcConflicts(ds);
      tasks.forEach(t => {
        cnt++;
        total += t.endHour - t.startHour;
        if (conflicts.has(t.id)) conflictIds.add(t.id);
      });
      const cells = Array.from({ length: this.HOUR_END - this.HOUR_START + 1 }, (_, i) => {
        const h = this.HOUR_START + i;
        return `<div class="xfx-hy-hour-cell" data-hour="${h}"
             ondragover="HourlySchedule.onHourDragOver(event)" ondragleave="HourlySchedule.onHourDragLeave(event)"
             ondrop="HourlySchedule.onWeekHourDrop(event, '${ds}')"></div>`;
      }).join('');
      const blocks = tasks.map(t => {
        const top = (t.startHour - this.HOUR_START) * H;
        // 高度只留 1px 呼吸缝，让彩色块边框与小时格线视觉对齐
        const height = Math.max(24, (t.endHour - t.startHour) * H - 2);
        const cls = ['xfx-hy-tb', 'xfx-hy-tb-mini'];
        if (t.isIndependent) cls.push('xfx-hy-tb-indep');
        if (t.status === 'done') cls.push('xfx-hy-tb-done');
        if (conflicts.has(t.id)) cls.push('xfx-hy-tb-conflict');
        // 项目归属：容器 →「项目名 · 剧集名」（v3.8.3：边框色按剧集分配；文字统一深灰）
        const proj = this._taskProjectLabel(t);
        const projLabel = `【${proj.label}】`;
        const timeLabel = `${String(t.startHour).padStart(2, '0')}:00–${String(t.endHour).padStart(2, '0')}:00`;
        const compact = height < 44; // 高度不足时省略项目行（左侧色条仍可辨识）
        // 冲突块保持红色警示、独立任务保持紫色，其余用剧集专属色
        const borderColor = (proj.color !== 'indep' && !conflicts.has(t.id)) ? proj.color : '';
        return `
          <div class="${cls.join(' ')}"
               style="top:${top + 1}px; height:${height}px${borderColor ? `; border-color:${borderColor}` : ''}"
               onclick="HourlySchedule.onTaskClick(event, '${t.id}')"
               title="${this.dateLabelShort(ds)} · ${this.escapeHtml(proj.label)} · ${this.escapeHtml(t.name)} · ${timeLabel} · 点击编辑">
            ${compact ? '' : `<div class="xfx-hy-tb-proj">${this.escapeHtml(projLabel)}</div>`}
            <div class="xfx-hy-tb-name">${this.escapeHtml(t.name)}</div>
            <div class="xfx-hy-tb-time">${timeLabel}</div>
          </div>`;
      }).join('');
      return `<div class="xfx-hy-wk-col ${ds === today ? 'is-today' : ''}" data-date="${ds}">${cells}${blocks}</div>`;
    }).join('');

    grid.innerHTML = `
      <div class="xfx-hy-wk">
        <div class="xfx-hy-wk-head"><div class="xfx-hy-hour-label"></div>${headCells}</div>
        <div class="xfx-hy-wk-body">
          <div class="xfx-hy-wk-labels">${labels}</div>
          <div class="xfx-hy-wk-cols">${cols}</div>
        </div>
      </div>`;

    const weekEnd = days[6];
    const rangeLabel = `${this.dateLabelShort(weekStart)} — ${this.dateLabelShort(weekEnd)}`;
    this._root.querySelector('#xfxHyDayTitle').textContent = rangeLabel;
    this._root.querySelector('#xfxHyDayMeta').textContent = `周视图 · ${d.getFullYear()} 年`;
    this._root.querySelector('#xfxHyDateLabel').textContent = rangeLabel;
    this._root.querySelector('#xfxHyStat').textContent = cnt
      ? `本周 ${cnt} 个任务 · 共 ${total} 小时${conflictIds.size ? ' · ' + conflictIds.size + ' 个冲突' : ''}`
      : '本周尚无任务';
  },

  _renderAlert() {
    if (!this._root) return;
    const warnings = this.calcWarnings();
    const banner = this._root.querySelector('#xfxHyAlert');
    if (warnings.length === 0) { banner.hidden = true; return; }
    banner.hidden = false;
    this._root.querySelector('#xfxHyAlertText').innerHTML = `有 <strong>${warnings.length}</strong> 个项目的预计完成时间已晚于截止日期`;
    const detail = warnings.slice(0, 3).map(w => `${this.escapeHtml(w.container.name)} · 预计 ${this.dateLabelShort(w.lastDate || w.container.projectDeadline)}`).join('；');
    this._root.querySelector('#xfxHyAlertDetail').textContent = detail + (warnings.length > 3 ? '…' : '');
  },

  _bindEvents() {
    if (!this._root) return;
    const step = () => (this.state.viewMode === 'week' ? 7 : 1);
    this._root.querySelector('#xfxHyPrevDay').onclick = () => { this.state.viewDate = this.addDays(this.state.viewDate, -step()); this.save(); this._renderAll(); };
    this._root.querySelector('#xfxHyNextDay').onclick = () => { this.state.viewDate = this.addDays(this.state.viewDate, step()); this.save(); this._renderAll(); };
    this._root.querySelector('#xfxHyToday').onclick = () => { this.state.viewDate = this.fmt(new Date()); this.save(); this._renderAll(); };
    this._root.querySelectorAll('#xfxHyViewToggle button').forEach(b => {
      b.onclick = () => {
        if (this.state.viewMode === b.dataset.mode) return;
        this.state.viewMode = b.dataset.mode;
        this.save();
        this._renderAll();
      };
    });
    this._root.querySelector('#xfxHyAddBtn').onclick = () => this.openAddTaskModal();
    this._root.querySelector('#xfxHyEodBtn').onclick = () => this.openEodModal();
    this._root.querySelector('#xfxHyImportBtn').onclick = () => this.openImportFromProjectModal();
  },

  /* ---------- 拖拽 ---------- */
  onContainerDragStart(e, cid) {
    this._dragContainerId = cid;
    e.target.classList.add('dragging');
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', cid);
  },
  onContainerDragEnd(e) { e.target.classList.remove('dragging'); this._dragContainerId = null; },
  onHourDragOver(e) {
    if (!this._dragContainerId) return;
    e.preventDefault();
    e.currentTarget.classList.add('drop-hover');
  },
  onHourDragLeave(e) { e.currentTarget.classList.remove('drop-hover'); },
  onHourDrop(e, hour) {
    e.preventDefault();
    e.currentTarget.classList.remove('drop-hover');
    if (this._dragContainerId) this.openSplitModal(this._dragContainerId, this.state.viewDate);
  },
  onWeekHourDrop(e, date) {
    e.preventDefault();
    e.currentTarget.classList.remove('drop-hover');
    if (this._dragContainerId) {
      this.state.viewDate = date;
      this.openSplitModal(this._dragContainerId, date);
    }
  },

  /* ---------- 任务块点击 ---------- */
  onTaskClick(e, id) {
    e.stopPropagation();
    this.openTaskEditModal(id);
  },

  /* ---------- 弹窗：移除任务容器 ---------- */
  openContainerDeleteModal(containerId) {
    const c = this.state.containers.find(x => x.id === containerId);
    if (!c) return;
    const scheduled = this.state.scheduledTasks.filter(t => t.containerId === c.id);
    const splitCount = this.containerSplits(c);

    const mask = document.createElement('div');
    mask.className = 'xfx-hy-mask';
    mask.innerHTML = `
      <div class="xfx-hy-modal" style="width:440px" onclick="event.stopPropagation()">
        <div class="xfx-hy-modal-head">
          <div class="xfx-hy-modal-title">移除任务容器</div>
        </div>
        <div class="xfx-hy-modal-body" style="font-size:13px;color:var(--xfx-text-2);line-height:1.8">
          确定要从待拆解列表移除：<br>
          <strong style="color:var(--xfx-text-1)">${this.escapeHtml(c.name)}</strong>
          ${splitCount > 0 ? `<br><span style="color:var(--xfx-conflict)">⚠️ 该容器已拆解 ${splitCount} 小时、日程表上已排 ${scheduled.length} 个小时块，移除后将一并删除。</span>` : '<br>该容器尚未拆解任何小时，移除不影响日程表。'}
          <br><span style="font-size:11px;color:var(--xfx-text-3)">注：移除不会删除项目层的原任务，之后仍可重新导入。</span>
        </div>
        <div class="xfx-hy-modal-foot">
          <button class="xfx-hy-btn xfx-hy-btn-ghost" onclick="HourlySchedule.closeModal()">取消</button>
          <button class="xfx-hy-btn xfx-hy-btn-danger" id="xfxHyDelConfirmBtn">确认移除</button>
        </div>
      </div>`;
    mask.addEventListener('click', e => { if (e.target === mask) this.closeModal(); });
    document.body.appendChild(mask);

    mask.querySelector('#xfxHyDelConfirmBtn').onclick = () => {
      this.state.containers = this.state.containers.filter(x => x.id !== c.id);
      this.state.scheduledTasks = this.state.scheduledTasks.filter(t => t.containerId !== c.id);
      this.refreshStatuses();
      this.save();
      this.closeModal();
      this._renderAll();
      if (typeof Utils !== 'undefined' && Utils.showToast) {
        Utils.showToast('已移除任务容器', 'success');
      }
    };
  },

  /* ---------- 弹窗：拆解任务容器 ---------- */
  openSplitModal(containerId, presetDate) {
    const c = this.state.containers.find(x => x.id === containerId);
    if (!c) return;
    const targetDate = presetDate || this.state.viewDate;
    const alreadySplit = ((c.splitHours.find(s => s.date === targetDate) || {}).hours || []);

    const mask = document.createElement('div');
    mask.className = 'xfx-hy-mask';
    mask.innerHTML = `
      <div class="xfx-hy-modal" onclick="event.stopPropagation()">
        <div class="xfx-hy-modal-head">
          <div class="xfx-hy-modal-title">拆解为小时</div>
          <div class="xfx-hy-modal-sub">${this.escapeHtml(c.name)} · 总工期 ${c.totalHours} h · 截止 ${this.dateLabelShort(c.projectDeadline)}</div>
        </div>
        <div class="xfx-hy-modal-body">
          <div class="xfx-hy-field">
            <label>日期</label>
            <input type="date" id="xfxHySplitDate" value="${targetDate}">
          </div>
          <div class="xfx-hy-field">
            <label>选择小时（10:00 - 19:00，可多选；冲突只警告不禁用）</label>
            <div class="xfx-hy-hours" id="xfxHySplitHoursGrid"></div>
            <div class="xfx-hy-warn" id="xfxHySplitWarn" hidden></div>
          </div>
          <div class="xfx-hy-stats" id="xfxHySplitStats">
            <span>已选 <span class="xfx-hy-num" id="xfxHySplitSelected">0</span> 小时</span>
            <span>剩余待拆 <span class="xfx-hy-num" id="xfxHySplitRemain">${this.containerRemaining(c)}</span> 小时</span>
          </div>
        </div>
        <div class="xfx-hy-modal-foot">
          <button class="xfx-hy-btn xfx-hy-btn-ghost" onclick="HourlySchedule.closeModal()">取消</button>
          <button class="xfx-hy-btn xfx-hy-btn-primary" id="xfxHySplitConfirmBtn">确认拆解</button>
        </div>
      </div>`;
    mask.addEventListener('click', e => { if (e.target === mask) this.closeModal(); });
    document.body.appendChild(mask);

    const grid = mask.querySelector('#xfxHySplitHoursGrid');
    const updateStats = () => {
      const sel = Array.from(grid.querySelectorAll('.xfx-hy-hour-pill.xfx-hy-on')).map(el => +el.dataset.hour);
      mask.querySelector('#xfxHySplitSelected').textContent = sel.length;
      mask.querySelector('#xfxHySplitRemain').textContent = this.containerRemaining(c);
    };
    const updateWarn = () => {
      const date = mask.querySelector('#xfxHySplitDate').value;
      const busy = new Set();
      this.state.scheduledTasks.forEach(t => {
        if (t.date === date) for (let h = t.startHour; h < t.endHour; h++) busy.add(h);
      });
      const sel = Array.from(grid.querySelectorAll('.xfx-hy-hour-pill.xfx-hy-on')).map(el => +el.dataset.hour);
      const conflicts = sel.filter(h => busy.has(h));
      const w = mask.querySelector('#xfxHySplitWarn');
      if (conflicts.length > 0) {
        w.textContent = `⚠️ 已选 ${sel.length} 小时中有 ${conflicts.length} 小时与同日期其他任务冲突（保存后时间轴会标红）`;
        w.hidden = false;
      } else {
        w.hidden = true;
      }
    };

    for (let h = this.HOUR_START; h < this.HOUR_END + 1; h++) {
      const pill = document.createElement('div');
      pill.className = 'xfx-hy-hour-pill';
      pill.dataset.hour = h;
      pill.textContent = `${String(h).padStart(2,'0')}:00 — ${String(h+1).padStart(2,'0')}:00`;
      if (alreadySplit.includes(h)) pill.classList.add('xfx-hy-on');
      pill.onclick = () => { pill.classList.toggle('xfx-hy-on'); updateStats(); updateWarn(); };
      grid.appendChild(pill);
    }
    updateStats(); updateWarn();

    mask.querySelector('#xfxHySplitDate').onchange = () => {
      const newDate = mask.querySelector('#xfxHySplitDate').value;
      const newSplit = ((c.splitHours.find(s => s.date === newDate) || {}).hours || []);
      Array.from(grid.querySelectorAll('.xfx-hy-hour-pill')).forEach(el => {
        el.classList.toggle('xfx-hy-on', newSplit.includes(+el.dataset.hour));
      });
      updateStats(); updateWarn();
    };

    mask.querySelector('#xfxHySplitConfirmBtn').onclick = () => {
      const selected = Array.from(grid.querySelectorAll('.xfx-hy-hour-pill.xfx-hy-on')).map(el => +el.dataset.hour).sort((a, b) => a - b);
      const date = mask.querySelector('#xfxHySplitDate').value;
      if (selected.length === 0) { this.closeModal(); return; }
      const ranges = [];
      let cur = [selected[0], selected[0] + 1];
      for (let i = 1; i < selected.length; i++) {
        if (selected[i] === selected[i - 1] + 1) cur[1] = selected[i] + 1;
        else { ranges.push(cur); cur = [selected[i], selected[i] + 1]; }
      }
      ranges.push(cur);

      const entry = c.splitHours.find(s => s.date === date);
      if (entry) entry.hours = selected;
      else c.splitHours.push({ date, hours: selected });

      this.state.scheduledTasks = this.state.scheduledTasks.filter(t => !(t.containerId === c.id && t.date === date));
      const winUserId = this._currentUserId();
      // v3.9.2：任务显示名直接取来源任务的当前名称（改名后日历会跟着变），
      // 取不到时退回容器名末段，兼容没有 sourceTaskId 的老容器
      const srcTask = c.sourceTaskId && typeof Store !== 'undefined' ? Store.getTask(c.sourceTaskId) : null;
      const displayName = (srcTask && srcTask.name) || String(c.name || '').split('-').pop() || '';
      ranges.forEach(([sh, eh]) => {
        this.state.scheduledTasks.push({
          id: this.uid(), containerId: c.id, sourceTaskId: c.sourceTaskId || '',
          name: displayName,
          projectDeadline: c.projectDeadline, date, startHour: sh, endHour: eh,
          status: 'todo', isIndependent: false,
          ownerUserId: winUserId || c.ownerUserId || '',
        });
      });
      this.refreshStatuses();
      this.save();
      this.closeModal();
      this._renderAll();
    };
  },

  /* ---------- 弹窗：编辑任务（二次编辑） ---------- */
  openTaskEditModal(id) {
    const t = this.state.scheduledTasks.find(x => x.id === id);
    if (!t) return;
    const busyHoursOnDate = (date, excludeId) => {
      const set = new Set();
      this.state.scheduledTasks.forEach(o => {
        if (o.id === excludeId) return;
        if (o.date === date) for (let h = o.startHour; h < o.endHour; h++) set.add(h);
      });
      return set;
    };
    const container = t.containerId ? this.state.containers.find(c => c.id === t.containerId) : null;
    const isIndependent = t.isIndependent;
    const subtitle = isIndependent ? '独立任务' : `来自容器 · ${this.escapeHtml(container ? container.name : '')}`;

    const mask = document.createElement('div');
    mask.className = 'xfx-hy-mask';
    mask.innerHTML = `
      <div class="xfx-hy-modal" onclick="event.stopPropagation()">
        <div class="xfx-hy-modal-head">
          <div class="xfx-hy-modal-title">编辑任务</div>
          <div class="xfx-hy-modal-sub">${subtitle}</div>
        </div>
        <div class="xfx-hy-modal-body">
          <div class="xfx-hy-field">
            <label>任务名称</label>
            <input type="text" id="xfxHyEditName" value="${this.escapeHtml(t.name)}" maxlength="40">
          </div>
          <div class="xfx-hy-field">
            <label>日期</label>
            <input type="date" id="xfxHyEditDate" value="${t.date}">
          </div>
          <div class="xfx-hy-field">
            <label>开始小时</label>
            <select id="xfxHyEditStart"></select>
          </div>
          <div class="xfx-hy-field">
            <label>结束小时（超过 19:00 的部分自动处理）</label>
            <select id="xfxHyEditEnd"></select>
          </div>
          <div class="xfx-hy-field">
            <label>状态</label>
            <select id="xfxHyEditStatus">
              <option value="todo">未完成</option>
              <option value="done">已完成</option>
            </select>
          </div>
          <div class="xfx-hy-warn" id="xfxHyEditWarn" hidden></div>
        </div>
        <div class="xfx-hy-modal-foot xfx-hy-modal-foot-split">
          <button class="xfx-hy-btn xfx-hy-btn-danger" id="xfxHyEditDelete">删除任务</button>
          <div style="display:flex;gap:8px">
            <button class="xfx-hy-btn xfx-hy-btn-ghost" onclick="HourlySchedule.closeModal()">取消</button>
            <button class="xfx-hy-btn xfx-hy-btn-primary" id="xfxHyEditSave">保存</button>
          </div>
        </div>
      </div>`;
    mask.addEventListener('click', e => { if (e.target === mask) this.closeModal(); });
    document.body.appendChild(mask);

    const selS = mask.querySelector('#xfxHyEditStart'), selE = mask.querySelector('#xfxHyEditEnd');
    for (let h = this.HOUR_START; h <= this.END_MAX; h++) {
      const o1 = document.createElement('option'); o1.value = h; o1.textContent = `${String(h).padStart(2,'0')}:00`;
      const o2 = document.createElement('option'); o2.value = h; o2.textContent = `${String(h).padStart(2,'0')}:00`;
      selS.appendChild(o1); selE.appendChild(o2);
    }
    selS.value = t.startHour;
    selE.value = Math.min(t.endHour, this.END_MAX);
    mask.querySelector('#xfxHyEditStatus').value = t.status;

    const updateWarn = () => {
      const date = mask.querySelector('#xfxHyEditDate').value;
      const sh = +selS.value, eh = +selE.value;
      const warn = mask.querySelector('#xfxHyEditWarn');
      if (!(sh < eh)) { warn.textContent = '结束小时必须大于开始小时'; warn.hidden = false; return; }
      const busy = busyHoursOnDate(date, t.id);
      let conflict = false;
      for (let h = sh; h < eh; h++) if (busy.has(h)) { conflict = true; break; }
      if (conflict) warn.textContent = '⚠️ 该时段与同日期其他任务存在重叠（允许保存，会标红提示）';
      else if (isIndependent && sh >= this.EOD_HOUR) {
        warn.textContent = '🌙 19:00 后为晚间加班时段（仍可保存）';
      } else if (!isIndependent && eh > this.EOD_HOUR) {
        warn.textContent = 'ℹ️ 容器任务 19:00 后视为加班（仍可保存到 24:00）';
      } else warn.textContent = '';
      warn.hidden = !warn.textContent;
    };
    selS.onchange = updateWarn;
    selE.onchange = updateWarn;
    mask.querySelector('#xfxHyEditDate').onchange = updateWarn;
    updateWarn();

    mask.querySelector('#xfxHyEditCancel') && (mask.querySelector('#xfxHyEditCancel').onclick = () => this.closeModal());
    mask.querySelector('#xfxHyEditDelete').onclick = () => {
      this.openConfirmModal('删除任务', `确定删除「${t.name}」吗？此操作不可撤销。`, () => {
        // v3.9.2：抽出 removeScheduledTask，删除会把占用的工时还给容器，
        // 于是之前「已排完而自动隐藏」的容器会重新回到待拆解列表
        this.removeScheduledTask(id);
        this._renderAll();
      });
    };
    mask.querySelector('#xfxHyEditSave').onclick = () => {
      const newName = mask.querySelector('#xfxHyEditName').value.trim();
      const newDate = mask.querySelector('#xfxHyEditDate').value;
      const newSh = +selS.value, newEh = +selE.value;
      const newStatus = mask.querySelector('#xfxHyEditStatus').value;
      if (!newName) { mask.querySelector('#xfxHyEditName').focus(); return; }
      if (!(newSh < newEh)) return;

      // v3.7.0+：19–24 点都允许直接排到当天，不再强制拆两段、跨到次日
      const safeEh = Math.min(newEh, this.END_MAX);
      if (t.containerId) {
        const c = this.state.containers.find(x => x.id === t.containerId);
        if (c) {
          const entry = c.splitHours.find(s => s.date === t.date);
          if (entry) {
            entry.hours = entry.hours.filter(h => h < t.startHour || h >= t.endHour);
            if (entry.hours.length === 0) c.splitHours = c.splitHours.filter(s => s !== entry);
          }
          const newEntry = c.splitHours.find(s => s.date === newDate);
          const newHours = [];
          for (let h = newSh; h < safeEh; h++) newHours.push(h);
          if (newHours.length) {
            if (newEntry) {
              const merged = new Set([...newEntry.hours, ...newHours]);
              newEntry.hours = [...merged].sort((a, b) => a - b);
            } else {
              c.splitHours.push({ date: newDate, hours: newHours });
            }
          }
          this.refreshStatuses();
        }
      }
      t.name = newName; t.date = newDate; t.startHour = newSh; t.endHour = safeEh; t.status = newStatus;
      this.save(); this.closeModal(); this._renderAll();
    };
  },

  /* ---------- 弹窗：添加独立任务 ---------- */
  openAddTaskModal(presetDate, presetHour) {
    const targetDate = presetDate || this.state.viewDate;
    const mask = document.createElement('div');
    mask.className = 'xfx-hy-mask';
    mask.innerHTML = `
      <div class="xfx-hy-modal" onclick="event.stopPropagation()">
        <div class="xfx-hy-modal-head">
          <div class="xfx-hy-modal-title">+ 添加任务</div>
          <div class="xfx-hy-modal-sub">独立任务（不属于任何项目层容器）</div>
        </div>
        <div class="xfx-hy-modal-body">
          <div class="xfx-hy-field">
            <label>任务名称</label>
            <input type="text" id="xfxHyAddName" placeholder="例如：临时请假 / 突发会议" maxlength="40">
          </div>
          <div class="xfx-hy-field">
            <label>日期</label>
            <input type="date" id="xfxHyAddDate" value="${targetDate}">
          </div>
          <div class="xfx-hy-field">
            <label>开始小时</label>
            <select id="xfxHyAddStart"></select>
          </div>
          <div class="xfx-hy-field">
            <label>结束小时</label>
            <select id="xfxHyAddEnd"></select>
          </div>
          <div id="xfxHyAddHint" class="xfx-hy-hint"></div>
        </div>
        <div class="xfx-hy-modal-foot">
          <button class="xfx-hy-btn xfx-hy-btn-ghost" onclick="HourlySchedule.closeModal()">取消</button>
          <button class="xfx-hy-btn xfx-hy-btn-primary" id="xfxHyAddConfirmBtn">添加</button>
        </div>
      </div>`;
    mask.addEventListener('click', e => { if (e.target === mask) this.closeModal(); });
    document.body.appendChild(mask);

    const selS = mask.querySelector('#xfxHyAddStart'), selE = mask.querySelector('#xfxHyAddEnd');
    for (let h = this.HOUR_START; h <= this.END_MAX; h++) {
      const o1 = document.createElement('option'); o1.value = h; o1.textContent = `${String(h).padStart(2,'0')}:00`;
      const o2 = document.createElement('option'); o2.value = h; o2.textContent = `${String(h).padStart(2,'0')}:00`;
      selS.appendChild(o1); selE.appendChild(o2);
    }
    selS.value = presetHour || this.HOUR_START;
    selE.value = (presetHour || this.HOUR_START) + 1;

    const updatePreview = () => {
      const sh = +selS.value, eh = +selE.value;
      let hint = '';
      if (!(sh < eh)) hint = '结束小时必须大于开始小时';
      else if (sh >= this.EOD_HOUR) hint = '🌙 晚间加班时段（仍可保存）';
      mask.querySelector('#xfxHyAddConfirmBtn').disabled = /必须/.test(hint || '');
      const h = mask.querySelector('#xfxHyAddHint');
      h.textContent = hint || '';
      h.style.color = /必须/.test(hint || '') ? 'var(--xfx-conflict)' : 'var(--xfx-text-3)';
    };
    selS.onchange = updatePreview;
    selE.onchange = updatePreview;
    updatePreview();

    mask.querySelector('#xfxHyAddConfirmBtn').onclick = () => {
      const name = mask.querySelector('#xfxHyAddName').value.trim();
      const date = mask.querySelector('#xfxHyAddDate').value;
      const sh = +selS.value, eh = +selE.value;
      const ownerUserId = this._currentUserId();
      if (!name) { mask.querySelector('#xfxHyAddName').focus(); return; }
      if (!(sh < eh)) return;
      // v3.7.0+：19–24 点都允许直接排到当天，不再强制拆两段、跨到次日
      this.state.scheduledTasks.push({
        id: this.uid(), containerId: null, name,
        projectDeadline: null,
        date, startHour: sh, endHour: eh,
        status: 'todo', isIndependent: true,
        ownerUserId,
      });
      this.save(); this.closeModal(); this._renderAll();
    };
  },

  /* ---------- 弹窗：下班确认 ---------- */
  openEodModal() {
    const date = this.state.viewDate;
    const tasks = this.state.scheduledTasks.filter(t => t.date === date && this._passesOwnerTask(t)).sort((a, b) => a.startHour - b.startHour);
    if (tasks.length === 0) {
      this.openAlertModal('今日无任务', `${this.dateLabelShort(date)} 没有任何已排任务，无需下班确认。`);
      return;
    }
    const localState = tasks.map(t => ({ ...t }));
    localState.forEach(t => { if (t.status !== 'done') t.status = 'todo'; });

    const mask = document.createElement('div');
    mask.className = 'xfx-hy-mask';
    mask.innerHTML = `
      <div class="xfx-hy-modal xfx-hy-modal-wide" onclick="event.stopPropagation()">
        <div class="xfx-hy-modal-head">
          <div class="xfx-hy-modal-title">🌙 下班确认 · ${this.dateLabelShort(date)}</div>
          <div class="xfx-hy-modal-sub">点击任务右侧方框标记完成 / 未完成</div>
        </div>
        <div class="xfx-hy-modal-body">
          <div class="xfx-hy-eod-summary" id="xfxHyEodSummary"></div>
          <div class="xfx-hy-eod-list" id="xfxHyEodList"></div>
        </div>
        <div class="xfx-hy-modal-foot">
          <button class="xfx-hy-btn xfx-hy-btn-ghost" onclick="HourlySchedule.closeModal()">取消</button>
          <button class="xfx-hy-btn xfx-hy-btn-primary" id="xfxHyEodApplyBtn">应用变更</button>
        </div>
      </div>`;
    mask.addEventListener('click', e => { if (e.target === mask) this.closeModal(); });
    document.body.appendChild(mask);

    const list = mask.querySelector('#xfxHyEodList');
    const summary = mask.querySelector('#xfxHyEodSummary');

    const buildSummary = () => {
      const total = localState.length;
      const done = localState.filter(t => t.status === 'done').length;
      const undone = total - done;
      const willDelay = localState.filter(t => t.status !== 'done' && t.containerId).length;
      const containerIds = [...new Set(localState.filter(t => t.status !== 'done' && t.containerId).map(t => t.containerId))];
      const overdueAfter = [];
      containerIds.forEach(cid => {
        const c = this.state.containers.find(x => x.id === cid);
        if (!c || !c.projectDeadline) return;
        const sameContainerTasks = this.state.scheduledTasks.filter(t => t.containerId === cid);
        const simulated = sameContainerTasks.map(t => {
          const isThisUndone = localState.find(lt => lt.id === t.id && lt.status !== 'done');
          if (isThisUndone) return { ...t, date: this.addDays(t.date, 1) };
          return t;
        });
        simulated.sort((a, b) => (a.date === b.date ? a.startHour - b.startHour : a.date < b.date ? -1 : 1));
        const last = simulated[simulated.length - 1];
        if (last && last.date > c.projectDeadline) overdueAfter.push({ container: c, lastDate: last.date });
      });
      summary.innerHTML = `
        <div class="xfx-hy-row"><span>📋 当日任务总数</span><span class="xfx-hy-num">${total}</span></div>
        <div class="xfx-hy-row"><span>✅ 已完成</span><span class="xfx-hy-num" style="color:var(--xfx-accent)">${done}</span></div>
        <div class="xfx-hy-row"><span>⏳ 未完成</span><span class="xfx-hy-num">${undone}</span></div>
        <div class="xfx-hy-row"><span>↪ 将顺延到次日</span><span class="xfx-hy-num" style="color:var(--xfx-warning)">${willDelay}</span></div>
        ${overdueAfter.length ? `
          <div class="xfx-hy-row xfx-hy-warn-row"><span>⚠️ 顺延后将触发项目预警</span><span class="xfx-hy-num">${overdueAfter.length}</span></div>` : ''}
      `;
      return overdueAfter;
    };

    const buildList = () => {
      list.innerHTML = localState.map((t, idx) => {
        const container = t.containerId ? this.state.containers.find(c => c.id === t.containerId) : null;
        const doneCls = t.status === 'done' ? 'xfx-hy-eod-done' : '';
        return `
          <div class="xfx-hy-eod-item ${doneCls}" onclick="HourlySchedule.eodToggle(${idx})">
            <div class="xfx-hy-check">${t.status === 'done' ? '✓' : ''}</div>
            <div class="xfx-hy-info">
              <div class="xfx-hy-name">${this.escapeHtml(t.name)}${container ? '' : ' · <span style="color:var(--xfx-indep)">独立</span>'}</div>
              <div class="xfx-hy-desc">${container ? `来自「${this.escapeHtml(container.name)}」` : '独立任务'}</div>
              ${t.containerId && t.status !== 'done' ? `<div class="xfx-hy-delay">↪ 将顺延到 ${this.dateLabelShort(this.addDays(this.state.viewDate, 1))}</div>` : ''}
            </div>
            <div class="xfx-hy-time-pill">${String(t.startHour).padStart(2,'0')}:00—${String(t.endHour).padStart(2,'0')}:00</div>
          </div>`;
      }).join('');
    };

    this.eodToggle = (idx) => {
      if (!this._eodCtx) return;
      const ctx = this._eodCtx;
      ctx.localState[idx].status = ctx.localState[idx].status === 'done' ? 'todo' : 'done';
      ctx.buildList(); ctx.buildSummary();
    };

    // 把上下文挂到 HourlySchedule 上，让上面 inline onclick 引用的 HourlySchedule.eodToggle(idx) 能找到
    this._eodCtx = { localState, list, summary, buildList, buildSummary };

    let overdueAfter = buildSummary();
    buildList();

    mask.querySelector('#xfxHyEodApplyBtn').onclick = () => {
      localState.forEach(lt => {
        const t = this.state.scheduledTasks.find(x => x.id === lt.id);
        if (t) {
          t.status = lt.status;
          if (lt.status !== 'done' && t.containerId) t.date = this.addDays(this.state.viewDate, 1);
        }
      });
      this.refreshStatuses(); this.save(); this.closeModal(); this._renderAll();
      if (overdueAfter.length) {
        this.openAlertModal('⚠️ 项目预警触发',
          `以下容器的任务顺延后已超出项目截止日期：<br>${overdueAfter.map(o => `· ${this.escapeHtml(o.container.name)}（预计完成 ${this.dateLabelShort(o.lastDate)}）`).join('<br>')}`);
      }
    };
  },

  /* ---------- 通用弹窗 ---------- */
  openConfirmModal(title, message, onYes, yesText = '确认', danger = false) {
    const mask = document.createElement('div');
    mask.className = 'xfx-hy-mask';
    mask.innerHTML = `
      <div class="xfx-hy-modal" style="width:380px" onclick="event.stopPropagation()">
        <div class="xfx-hy-modal-head"><div class="xfx-hy-modal-title">${this.escapeHtml(title)}</div></div>
        <div class="xfx-hy-modal-body" style="font-size:13px;color:var(--xfx-text-2)">${this.escapeHtml(message)}</div>
        <div class="xfx-hy-modal-foot">
          <button class="xfx-hy-btn xfx-hy-btn-ghost" onclick="HourlySchedule.closeModal()">取消</button>
          <button class="xfx-hy-btn ${danger ? 'xfx-hy-btn-danger' : 'xfx-hy-btn-primary'}" id="xfxHyConfirmYes">${yesText}</button>
        </div>
      </div>`;
    mask.addEventListener('click', e => { if (e.target === mask) this.closeModal(); });
    document.body.appendChild(mask);
    mask.querySelector('#xfxHyConfirmYes').onclick = () => { this.closeModal(); onYes(); };
  },

  openAlertModal(title, html) {
    const mask = document.createElement('div');
    mask.className = 'xfx-hy-mask';
    mask.innerHTML = `
      <div class="xfx-hy-modal" style="width:420px" onclick="event.stopPropagation()">
        <div class="xfx-hy-modal-head"><div class="xfx-hy-modal-title">${title}</div></div>
        <div class="xfx-hy-modal-body" style="font-size:13px;color:var(--xfx-text-2);line-height:1.7">${html}</div>
        <div class="xfx-hy-modal-foot">
          <button class="xfx-hy-btn xfx-hy-btn-primary" onclick="HourlySchedule.closeModal()">知道了</button>
        </div>
      </div>`;
    mask.addEventListener('click', e => { if (e.target === mask) this.closeModal(); });
    document.body.appendChild(mask);
  },

  /* ---------- 弹窗：从项目层导入任务容器 ---------- */
  openImportFromProjectModal() {
    if (typeof Store === 'undefined' || !Store.data) {
      this.openAlertModal('数据不可用', '项目层数据未加载，无法导入');
      return;
    }
    const projects = Store.getProjects();
    if (!projects || projects.length === 0) {
      this.openAlertModal('暂无项目', '请先在原项目层添加剧集和任务，再来导入容器');
      return;
    }
    // v3.10.1：所有剧集都已在总览标记「已完成」时，不再弹出空列表，直接说明原因
    const hasOpenEpisode = projects.some(p =>
      Store.getEpisodes(p.id).some(ep => !this.isEpisodeDone(ep)));
    if (!hasOpenEpisode) {
      this.openAlertModal('没有可导入的剧集',
        '所有剧集都已在总览标记为「已完成」，无需再导入拆解。<br>如需重新拆解，请先到总览取消对应剧集的完成状态。');
      return;
    }

    const mask = document.createElement('div');
    mask.className = 'xfx-hy-mask';
    mask.innerHTML = `
      <div class="xfx-hy-modal xfx-hy-modal-wide" style="width:720px" onclick="event.stopPropagation()">
        <div class="xfx-hy-modal-head">
          <div class="xfx-hy-modal-title">从项目层导入任务容器</div>
          <div class="xfx-hy-modal-sub">勾选项目层任务，每条创建一个日程层容器（默认总工期 1 h，可在弹窗后手动拆解）；已完成的任务置灰不可选；<b>在总览里已标记完成的剧集不再出现</b></div>
        </div>
        <div class="xfx-hy-modal-body" style="padding:0">
          <div class="xfx-hy-imp-tabs" id="xfxHyImpTabs"></div>
          <div class="xfx-hy-imp-list" id="xfxHyImpList"></div>
        </div>
        <div class="xfx-hy-modal-foot xfx-hy-modal-foot-split">
          <span id="xfxHyImpSummary" style="font-size:12px;color:var(--xfx-text-2)">已选 0 项</span>
          <div style="display:flex;gap:8px">
            <button class="xfx-hy-btn xfx-hy-btn-ghost" onclick="HourlySchedule.closeModal()">取消</button>
            <button class="xfx-hy-btn xfx-hy-btn-primary" id="xfxHyImpCreateBtn" disabled>创建容器</button>
          </div>
        </div>
      </div>`;
    mask.addEventListener('click', e => { if (e.target === mask) this.closeModal(); });
    document.body.appendChild(mask);

    const tabsBox = mask.querySelector('#xfxHyImpTabs');
    const listBox = mask.querySelector('#xfxHyImpList');
    const summaryEl = mask.querySelector('#xfxHyImpSummary');
    const createBtn = mask.querySelector('#xfxHyImpCreateBtn');

    const selected = new Set();
    // v3.10.1：可导入剧集 = 未完结剧集。总览里标记「已完成」的剧集整集不再出现，其下任务也不再列出
    const importableEps = (pid) => Store.getEpisodes(pid).filter(ep => !this.isEpisodeDone(ep));
    const firstOpen = projects.find(p => importableEps(p.id).length > 0);
    let activeProject = firstOpen ? firstOpen.id : projects[0].id;
    const collapsedEps = new Set();

    const renderTabs = () => {
      tabsBox.innerHTML = projects.map(p => {
        const eps = importableEps(p.id);
        const epCount = eps.length;
        const finishedEpCount = Store.getEpisodes(p.id).length - epCount;
        const taskCount = eps.reduce((s, ep) => s + Store.getTasks(ep.id).filter(t => t.status !== 'done').length, 0);
        return `
          <div class="xfx-hy-imp-tab ${p.id === activeProject ? 'xfx-hy-imp-tab-on' : ''}" onclick="HourlySchedule._impShowTab('${p.id}')">
            <span class="xfx-hy-imp-dot" style="background:${this.escapeHtml(p.color)}"></span>
            <span>${this.escapeHtml(p.name)}</span>
            <span class="xfx-hy-imp-tab-count">${epCount} 集 / 可导入 ${taskCount} 任务${finishedEpCount ? ` · 已完结 ${finishedEpCount} 集` : ''}</span>
          </div>`;
      }).join('');
    };

    const renderList = () => {
      const episodes = importableEps(activeProject);
      if (episodes.length === 0) {
        const total = Store.getEpisodes(activeProject).length;
        listBox.innerHTML = total === 0
          ? '<div class="xfx-hy-empty-tip" style="padding:32px 12px">该项目暂无剧集<br><span style="font-size:11px;color:var(--xfx-text-3)">先去侧边栏"小福馨IP / 涛哥IP / 图书项目"添加剧集和任务后再来</span></div>'
          : '<div class="xfx-hy-empty-tip" style="padding:32px 12px">该项目的剧集已全部完成<br><span style="font-size:11px;color:var(--xfx-text-3)">这些剧集已在总览标记为「已完成」，无需再导入拆解</span></div>';
        return;
      }
      listBox.innerHTML = episodes.map(ep => {
        const tasks = Store.getTasks(ep.id);
        const isCollapsed = collapsedEps.has(ep.id);
        return `
          <div class="xfx-hy-imp-ep ${isCollapsed ? 'collapsed' : ''}" data-ep="${ep.id}">
            <div class="xfx-hy-imp-ep-head" onclick="HourlySchedule._impToggleEp('${ep.id}')">
              <span class="xfx-hy-imp-ep-chevron">▼</span>
              <span class="xfx-hy-imp-ep-title">${this.escapeHtml(ep.name)}</span>
              <span class="xfx-hy-imp-ep-count">${tasks.length} 个任务</span>
              <button class="xfx-hy-imp-ep-all" onclick="event.stopPropagation(); HourlySchedule._impSelectAllInEp('${ep.id}')">全选该剧集</button>
            </div>
            <div class="xfx-hy-imp-ep-body">
              ${tasks.length === 0 ? '<div class="xfx-hy-empty-tip" style="padding:6px">剧集下暂无任务</div>' : tasks.map(t => {
                const checked = selected.has(t.id);
                const isDone = t.status === 'done';
                return isDone ? `
                  <div class="xfx-hy-imp-task xfx-hy-imp-task-done" title="项目层已标记为完成，无需再拆解">
                    <input type="checkbox" disabled>
                    <span class="xfx-hy-imp-task-name">${this.escapeHtml(t.name)}</span>
                    <span class="xfx-hy-imp-task-meta">✅ 已完成 · 无需拆解</span>
                  </div>` : `
                  <label class="xfx-hy-imp-task ${checked ? 'xfx-hy-imp-task-on' : ''}">
                    <input type="checkbox" ${checked ? 'checked' : ''} onclick="HourlySchedule._impToggleTask('${t.id}', this.checked)">
                    <span class="xfx-hy-imp-task-name">${this.escapeHtml(t.name)}</span>
                    <span class="xfx-hy-imp-task-meta">📅 ${this.dateLabelShort(t.endDate || t.startDate || this.fmt(new Date()))} · Day ${t.step || '-'}</span>
                  </label>`;
              }).join('')}
            </div>
          </div>`;
      }).join('');
    };

    const updateSummary = () => {
      const cnt = selected.size;
      summaryEl.textContent = cnt === 0 ? '已选 0 项' : `已选 ${cnt} 项`;
      createBtn.disabled = cnt === 0;
    };

    const refreshAfterToggle = () => {
      updateSummary();
      listBox.querySelectorAll('.xfx-hy-imp-task').forEach(el => {
        const cb = el.querySelector('input');
        el.classList.toggle('xfx-hy-imp-task-on', cb.checked);
      });
    };

    // 临时挂到 HourlySchedule 上，让 inline onclick 找得到；closeModal 时清掉
    this._impShowTab = (pid) => { activeProject = pid; renderTabs(); renderList(); };
    this._impToggleEp = (epid) => {
      if (collapsedEps.has(epid)) collapsedEps.delete(epid); else collapsedEps.add(epid);
      listBox.querySelector(`[data-ep="${epid}"]`).classList.toggle('collapsed');
    };
    this._impToggleTask = (tid, on) => {
      if (on) selected.add(tid); else selected.delete(tid);
      refreshAfterToggle();
    };
    this._impSelectAllInEp = (epid) => {
      if (this.isEpisodeDone(Store.getEpisode(epid))) return; // 已完结剧集不参与导入
      Store.getTasks(epid).forEach(t => { if (t.status !== 'done') selected.add(t.id); });
      refreshAfterToggle();
      // 重渲染列表以便 checkbox UI 同步
      renderList();
    };

    const origClose = this.closeModal;
    this.closeModal = () => {
      this._impShowTab = null;
      this._impToggleEp = null;
      this._impToggleTask = null;
      this._impSelectAllInEp = null;
      this.closeModal = origClose;
      origClose.call(this);
    };

    renderTabs();
    renderList();
    updateSummary();

    createBtn.onclick = () => {
      if (selected.size === 0) return;
      let added = 0;
      const winUserId = this._currentUserId();
      selected.forEach(taskId => {
        const task = Store.getTask(taskId);
        if (!task) return;
        if (task.status === 'done') return; // 已完成任务不再导入待拆解
        if (this.isEpisodeDone(Store.getEpisode(task.episodeId))) return; // v3.10.1：所属剧集已完结
        const project = Store.getProject(task.projectId);
        const ep = Store.getEpisode(task.episodeId);
        const projName = project ? project.name : (task.projectId || '');
        const epName = ep ? ep.name : '';
        const containerName = epName ? `${projName}-${epName}-${task.name}` : `${projName}-${task.name}`;
        const newContainer = {
          id: 'c_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
          name: containerName,
          sourceTaskId: task.id,
          ownerUserId: winUserId || Store.getTaskAssigneeIds(task)[0] || '',
          projectDeadline: task.endDate || task.startDate || this.fmt(new Date()),
          totalHours: 1,
          status: 'pending',
          splitHours: [],
        };
        this.state.containers.push(newContainer);
        added++;
      });
      this.refreshStatuses();
      this.save();
      this.closeModal();
      this._renderAll();
      if (added > 0 && typeof Utils !== 'undefined' && Utils.showToast) {
        Utils.showToast(`已成功创建 ${added} 个任务容器`, 'success');
      }
    };
  },

  closeModal() {
    const masks = document.querySelectorAll('.xfx-hy-mask');
    masks.forEach(m => m.remove());
  },
};

// 启动应用
document.addEventListener('DOMContentLoaded', () => App.init());
