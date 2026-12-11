/* ==========================================================================
   TeamFlow · 云端同步层
   v4.0.0

   设计要点（跟 V3.10.1 的差别写在注释里）：
   1. 旧版把状态拆成 user: / project: / episode: / task: / cfg:main … 一整排实体行；
      V4 的全部状态序列化成一个 JSON，只写自己这一行 workbench_v4。
      永远不碰 'workbench' 这一行，旧版随时可以退回去。
   2. 团队口令走独立的一串（x-team-code 请求头），跟正式数据物理隔离：
      RLS 认的是 team_code 字段，口令不同就读不到彼此的记录。
   3. 5 秒轮询 + 覆盖前先比对 updatedAt + client_id 回声抑制，小团队够用。
   4. 不走 Supabase SDK：直接用 fetch 打 PostgREST，省掉 200KB 的依赖，
      子目录里也能跑，断网时照常走 localStorage。
   ========================================================================== */

const Supa = (() => {
  const TABLE = 'workbench';
  // 注意：本文件在 app.js 之前加载，此刻 window.TF_ROW_ID 还没赋值。
  // 所以这里不能缓存成常量，必须每次现读，否则改 app.js 里的 ROW_ID 不生效。
  const rowId = () => window.TF_ROW_ID || 'workbench_v4';
  const POLL_MS = 5000;
  const LS_CFG = 'tf4_cloud_cfg';        // v3 用 teamflow_supabase_config，这里另起一套
  const LS_CODE = 'tf4_team_code';
  const LS_CLIENT = 'tf4_client_id';
  const LS_CACHED = 'tf4_cached_state';

  const state = {
    status: 'offline', timer: null, pushTimer: null,
    teamCode: '', clientId: '', onRemote: null, onStatus: null, inflight: false
  };

  /* ---------- 本机身份 ---------- */
  function clientId() {
    if (state.clientId) return state.clientId;
    let id = '';
    try { id = localStorage.getItem(LS_CLIENT) || ''; } catch (e) {}
    if (!id) {
      id = 'c4_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
      try { localStorage.setItem(LS_CLIENT, id); } catch (e) {}
    }
    state.clientId = id;
    return id;
  }

  /* ---------- 连接配置 ----------
     URL / anon key 是公开信息，内置在代码里；真正拦人的是 RLS + 团队口令。
     V3 把这两项放在 app.js 的 BUILTIN_CLOUD，V4 挪到这里。 */
  const BUILTIN = {
    url: 'https://jalhmhwqvblsxtobqxio.supabase.co',
    key: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImphbGhtaHdxdmJsc3h0b2JxeGlvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODgyNjYxNzIsImV4cCI6MjEwMzg0MjE3Mn0.EfUkqoVV231qocTLaj1BgW3H0ZYoGJ_jwnWpSepqiOM'
  };

  function getConfig() {
    let cfg = null;
    try { cfg = JSON.parse(localStorage.getItem(LS_CFG) || 'null'); } catch (e) {}
    if (cfg && cfg.url && cfg.key) return cfg;
    return { url: BUILTIN.url, key: BUILTIN.key };
  }
  function setConfig(url, key) {
    try { localStorage.setItem(LS_CFG, JSON.stringify({ url: String(url||'').trim(), key: String(key||'').trim() })); } catch (e) {}
  }
  function clearConfig() {
    try { localStorage.removeItem(LS_CFG); } catch (e) {}
  }

  function getTeamCode() {
    if (state.teamCode) return state.teamCode;
    try { state.teamCode = localStorage.getItem(LS_CODE) || ''; } catch (e) {}
    return state.teamCode;
  }
  function setTeamCode(code) {
    state.teamCode = String(code || '');
    try { localStorage.setItem(LS_CODE, state.teamCode); } catch (e) {}
  }

  /* ---------- 本地兜底 ---------- */
  function cacheState(obj) {
    try { localStorage.setItem(LS_CACHED, JSON.stringify(obj)); } catch (e) {}
  }
  function readCache() {
    try { return JSON.parse(localStorage.getItem(LS_CACHED) || 'null'); } catch (e) { return null; }
  }

  /* ---------- 请求 ---------- */
  async function req(path, opts) {
    if (!getTeamCode()) throw new Error('没有团队口令');
    const cfg = getConfig();
    if (!cfg.url || !cfg.key) throw new Error('没有云端配置');
    const o = opts || {};
    const res = await fetch(cfg.url.replace(/\/+$/, '') + '/rest/v1/' + path, {
      method: o.method || 'GET',
      headers: {
        'apikey': cfg.key,
        'Authorization': 'Bearer ' + cfg.key,
        'Content-Type': 'application/json',
        'x-team-code': getTeamCode(),
        ...(o.headers || {})
      },
      body: o.body
    });
    const txt = await res.text();
    if (!res.ok) throw new Error('HTTP ' + res.status + ' ' + txt.slice(0, 160));
    return txt ? JSON.parse(txt) : null;
  }

  function setStatus(s) {
    if (state.status === s) return;
    state.status = s;
    if (typeof state.onStatus === 'function') state.onStatus(s);
  }

  /* ---------- 读写：只碰自己这一行 ---------- */
  async function fetchRow() {
    clientId();
    const rows = await req(`${TABLE}?select=id,data,client_id,updated_at&id=eq.${encodeURIComponent(rowId())}&limit=1`);
    return (rows && rows[0]) || null;
  }

  async function push(payload) {
    const row = {
      id: rowId(),
      data: payload,
      team_code: getTeamCode(),
      updated_at: (payload.meta && payload.meta.updatedAt) || new Date().toISOString(),
      updated_by: (payload.meta && payload.meta.updatedBy) || 'V4',
      client_id: clientId()
    };
    // 写正式行要显式开闸：光把 ROW_ID 改成 'workbench' 不够，
    // 还要在控制台执行 localStorage.setItem('tf4_allow_production','1')，或者改代码时一并打开。
    // 目的是防止误改一行常量就把预览数据写进正在用的那一行。
    if (rowId() === 'workbench') {
      let allow = false;
      try { allow = localStorage.getItem('tf4_allow_production') === '1'; } catch (e) {}
      if (!allow) {
        console.warn('已阻止写入正式行 workbench：确认要正式上线时，先执行 localStorage.setItem("tf4_allow_production","1")');
        return false;
      }
    }
    await req(`${TABLE}?on_conflict=id`, {
      method: 'POST',
      headers: { 'Prefer': 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify([row])
    });
    setStatus('online');
    return true;
  }

  /* ---------- 轮询 ---------- */
  async function pollOnce() {
    if (state.inflight) return;
    state.inflight = true;
    try {
      const row = await fetchRow();
      setStatus('online');
      if (row && row.client_id !== clientId() && row.data && typeof state.onRemote === 'function') {
        await state.onRemote(row.data);
      }
    } catch (e) {
      setStatus('connecting');
    } finally {
      state.inflight = false;
    }
  }

  function startPolling() {
    stopPolling();
    state.timer = setInterval(pollOnce, POLL_MS);
    setTimeout(pollOnce, 600);
  }
  function stopPolling() {
    if (state.timer) { clearInterval(state.timer); state.timer = null; }
  }

  /* 500ms 合并写入，避免连续操作打出一串请求 */
  function schedulePush(getState) {
    if (!getTeamCode()) return;            // 只本机模式：不写云端
    if (state.pushTimer) clearTimeout(state.pushTimer);
    state.pushTimer = setTimeout(() => {
      const s = getState();
      cacheState(s);
      push(s).catch(err => { console.warn('push failed', err); setStatus('connecting'); });
    }, 500);
  }

  async function verifyCode(code) {
    const prev = getTeamCode();
    setTeamCode(code);
    try {
      const row = await fetchRow();
      setStatus('online');
      startPolling();
      return { ok: true, row };
    } catch (e) {
      setTeamCode(prev);
      setStatus('offline');
      return { ok: false, reason: e.message || '读取失败' };
    }
  }

  async function init(opts) {
    state.onRemote = (opts && opts.onRemote) || null;
    state.onStatus = (opts && opts.onStatus) || null;
    const cached = readCache();
    if (!getTeamCode()) { setStatus('offline'); return { ok: false, row: null, cached, reason: 'no-code' }; }
    setStatus('connecting');
    try {
      const row = await fetchRow();
      setStatus('online');
      startPolling();
      return { ok: true, row, cached };
    } catch (e) {
      setStatus('offline');
      return { ok: false, row: null, cached, error: e.message };
    }
  }

  return {
    init, verifyCode, setTeamCode, getTeamCode, setConfig, getConfig, clearConfig,
    schedulePush, pollOnce, startPolling, stopPolling, cacheState, readCache,
    clientId, push,
    get ROW_ID() { return rowId(); },
    TABLE,
    get status() { return state.status; }
  };
})();

window.Supa = Supa;
