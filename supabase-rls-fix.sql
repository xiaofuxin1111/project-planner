-- ============================================================
-- TeamFlow 云端数据库「万能初始化 / 升级」脚本（幂等，可重复执行）
-- 适用：任何状态都安全——
--   1) 还没建表（自动创建）；
--   2) 旧版全开放表（缺 team_code 列 / workbench_all 策略）；
--   3) 新版缺列或策略不全。
-- 用法：supabase.com → 你的项目 → SQL Editor → 粘贴本文件全部内容 → Run
-- 注意：粘贴时确保是英文（若浏览器开了自动翻译，先把页面切回「显示原文」）。
-- ============================================================

-- 1) 建表（表不存在才建；含 team_code 邀请码列）
CREATE TABLE IF NOT EXISTS public.workbench (
  id TEXT PRIMARY KEY,
  data JSONB NOT NULL,
  team_code TEXT,
  updated_at TIMESTAMPTZ DEFAULT now(),
  updated_by TEXT,
  client_id TEXT
);

-- 2) 老表若缺 team_code 列则补上（幂等）
ALTER TABLE public.workbench ADD COLUMN IF NOT EXISTS team_code TEXT;

-- 3) 把团队邀请码从旧数据自动迁到 team_code 列（幂等）
UPDATE public.workbench
  SET team_code = data->'meta'->>'accessCode'
  WHERE team_code IS NULL
    AND data->'meta'->>'accessCode' IS NOT NULL;

-- 4) 开启行级安全
ALTER TABLE public.workbench ENABLE ROW LEVEL SECURITY;

-- 5) 授权（真正限制由下面的 RLS 决定）
GRANT SELECT, INSERT, UPDATE, DELETE ON public.workbench TO anon, authenticated;

-- 6) 删除旧的全开放策略（隐患所在）
DROP POLICY IF EXISTS "workbench_all" ON public.workbench;

-- 7) 重建严格策略：请求头 x-team-code 必须等于 team_code
DROP POLICY IF EXISTS "workbench_select" ON public.workbench;
CREATE POLICY "workbench_select" ON public.workbench
  FOR SELECT TO anon, authenticated
  USING (team_code IS NOT NULL AND team_code = current_setting('request.headers', true)::json->>'x-team-code');

DROP POLICY IF EXISTS "workbench_insert" ON public.workbench;
CREATE POLICY "workbench_insert" ON public.workbench
  FOR INSERT TO anon, authenticated
  WITH CHECK (team_code IS NOT NULL AND team_code = current_setting('request.headers', true)::json->>'x-team-code');

DROP POLICY IF EXISTS "workbench_update" ON public.workbench;
CREATE POLICY "workbench_update" ON public.workbench
  FOR UPDATE TO anon, authenticated
  USING (team_code IS NOT NULL AND team_code = current_setting('request.headers', true)::json->>'x-team-code')
  WITH CHECK (team_code IS NOT NULL AND team_code = current_setting('request.headers', true)::json->>'x-team-code');

DROP POLICY IF EXISTS "workbench_delete" ON public.workbench;
CREATE POLICY "workbench_delete" ON public.workbench
  FOR DELETE TO anon, authenticated
  USING (team_code IS NOT NULL AND team_code = current_setting('request.headers', true)::json->>'x-team-code');
